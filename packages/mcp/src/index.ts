#!/usr/bin/env bun
import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { universalProjectSchema } from "@codeport/universal-ir";
import { createCodeportClient, getV1ExportsByExportId, getV1ExportsByExportIdDownload, getV1Frameworks, getV1Projects, postV1AssetsAnalyze, postV1ComponentsInfer, postV1Exports, postV1Projects, postV1SourcesCrawl, postV1SourcesInspect, postV1StylesAnalyze, postV1Validation } from "@codeport/sdk";

const client = createCodeportClient({
  baseUrl: process.env.CODEPORT_API_URL,
  apiKey: process.env.CODEPORT_API_KEY,
});

const server = new McpServer({ name: "codeport", version: "0.1.0" });

function toolResult(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function apiFailure(operation: string, status?: number) {
  return { isError: true, content: [{ type: "text" as const, text: `${operation} failed${status ? ` (HTTP ${status})` : " (network error)"}. Check CODEPORT_API_URL and CODEPORT_API_KEY.` }] };
}

server.registerTool("list_export_targets", {
  description: "List the framework and output targets currently supported by Codeport.",
  inputSchema: {},
}, async () => {
  const result = await getV1Frameworks({ client });
  return result.error ? apiFailure("Loading export targets", result.response?.status) : toolResult(result.data);
});

server.registerTool("list_projects", {
  description: "List projects available to the authenticated Codeport account.",
  inputSchema: {},
}, async () => {
  const result = await getV1Projects({ client });
  return result.error ? apiFailure("Listing projects", result.response?.status) : toolResult(result.data);
});

server.registerTool("create_project", {
  description: "Create a Codeport project for the authenticated account.",
  inputSchema: { name: z.string().trim().min(1).max(120), description: z.string().trim().max(1000).optional() },
}, async ({ name, description }) => {
  const result = await postV1Projects({ client, body: { name, description } });
  return result.error ? apiFailure("Creating project", result.response?.status) : toolResult(result.data);
});

server.registerTool("inspect_source", {
  description: "Inspect one public website and return the extracted Universal IR and Markdown. Requires an API key with sources:inspect permission and a configured source provider.",
  inputSchema: { url: z.string().url().max(2048) },
}, async ({ url }) => {
  const result = await postV1SourcesInspect({ client, body: { url } });
  return result.error ? apiFailure("Inspecting source", result.response?.status) : toolResult(result.data);
});

server.registerTool("crawl_source", {
  description: "Map and inspect a bounded set of same-host public website pages into one multi-page Universal IR project. Requires an API key with sources:inspect permission and a configured source provider.",
  inputSchema: { url: z.string().url().max(2048), maxPages: z.number().int().min(1).max(10).default(5) },
}, async ({ url, maxPages }) => {
  const result = await postV1SourcesCrawl({ client, body: { url, maxPages } });
  return result.error ? apiFailure("Crawling source", result.response?.status) : toolResult(result.data);
});

server.registerTool("validate_project", {
  description: "Validate a Universal IR project and return structural metrics plus errors, warnings, and informational diagnostics. Requires an API key with exports:write permission.",
  inputSchema: { project: z.record(z.string(), z.unknown()) },
}, async ({ project }) => {
  const result = await postV1Validation({ client, body: { project } });
  return result.error ? apiFailure("Validating project", result.response?.status) : toolResult(result.data);
});

server.registerTool("analyze_styles", {
  description: "Extract design color, spacing, typography, and breakpoint tokens from CSS. Returns source provenance and parse warnings. Requires an API key with exports:write permission.",
  inputSchema: { styles: z.array(z.object({ css: z.string(), sourceId: z.string().max(2048).optional() })).max(50) },
}, async ({ styles }) => {
  const result = await postV1StylesAnalyze({ client, body: { styles } });
  return result.error ? apiFailure("Analyzing styles", result.response?.status) : toolResult(result.data);
});

server.registerTool("analyze_asset", {
  description: "Inspect a base64-encoded image up to 512 KB, returning format, dimensions, channels, alpha metadata, and optimized SVG content when the asset is SVG. Requires an API key with exports:write permission.",
  inputSchema: { dataBase64: z.string().min(4).max(699_052) },
}, async ({ dataBase64 }) => {
  const result = await postV1AssetsAnalyze({ client, body: { dataBase64 } });
  return result.error ? apiFailure("Analyzing asset", result.response?.status) : toolResult(result.data);
});

server.registerTool("infer_components", {
  description: "Find exactly repeated subtrees in Universal IR and return reusable-component suggestions with source node IDs and confidence. This is advisory and does not rewrite the project. Requires an API key with exports:write permission.",
  inputSchema: { project: z.record(z.string(), z.unknown()), minOccurrences: z.number().int().min(2).max(20).optional(), minNodes: z.number().int().min(2).max(100).optional() },
}, async ({ project, minOccurrences, minNodes }) => {
  const result = await postV1ComponentsInfer({ client, body: { project, minOccurrences, minNodes } });
  return result.error ? apiFailure("Inferring components", result.response?.status) : toolResult(result.data);
});

server.registerTool("create_export", {
  description: "Queue a static HTML, Vite, React, Astro, Vue + Vite, or Next.js export from a Universal IR project. Returns export and job IDs; poll get_export_status for progress.",
  inputSchema: {
    project: universalProjectSchema,
    target: z.enum(["static-html", "vite", "react", "astro", "vue-vite", "nextjs", "nuxt", "react-router", "svelte", "angular"]).default("static-html"),
    projectId: z.string().uuid().optional(),
  },
}, async ({ project, projectId, target }) => {
  const result = await postV1Exports({ client, body: { target, project, projectId, options: { assetMode: "cdn" } } });
  return result.error ? apiFailure("Queueing export", result.response?.status) : toolResult(result.data);
});

server.registerTool("get_export_status", {
  description: "Get the status and latest job progress for an export owned by the authenticated account.",
  inputSchema: { exportId: z.string().uuid() },
}, async ({ exportId }) => {
  const result = await getV1ExportsByExportId({ client, path: { exportId } });
  return result.error ? apiFailure("Loading export status", result.response?.status) : toolResult(result.data);
});

server.registerTool("get_export_download", {
  description: "Create a short-lived, five-minute download URL for a completed export owned by the authenticated account.",
  inputSchema: { exportId: z.string().uuid() },
}, async ({ exportId }) => {
  const result = await getV1ExportsByExportIdDownload({ client, path: { exportId } });
  return result.error ? apiFailure("Creating export download URL", result.response?.status) : toolResult(result.data);
});

const transport = new StdioServerTransport();
await server.connect(transport);
