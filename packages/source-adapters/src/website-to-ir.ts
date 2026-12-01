import { createHash } from "node:crypto";
import { validateUniversalProject, type Asset, type Provenance, type UniversalNode, type UniversalProject } from "@codeport/universal-ir";
import { analyzeStyles } from "@codeport/style-processing";
import type { ExtractedDocument, ExtractedNode } from "./parse-html";

export function websiteToUniversalIr(document: ExtractedDocument, extractedAt = new Date().toISOString()): UniversalProject {
  const projectId = stableId("source", document.url);
  const pageId = stableId("page", `${document.url}#/`);
  const baseProvenance: Provenance = { origin: "extracted", sourceId: document.url };
  const assets = new Map<string, Asset>();
  const styleTokens = analyzeStyles(document.inlineStyles.map((css) => ({ css, sourceId: document.url }))).tokens;

  for (const asset of document.assets) {
    const id = stableId("asset", asset.url);
    assets.set(asset.url, {
      id,
      kind: asset.kind === "video" ? "video" : asset.kind === "audio" ? "file" : "image",
      sourceUrl: asset.url,
      fileName: fileNameFromUrl(asset.url),
      metadata: {},
      provenance: { ...baseProvenance, sourcePath: asset.url },
    });
  }

  function convert(node: ExtractedNode): UniversalNode {
    if (node.kind === "text") {
      return {
        id: node.id,
        kind: "text",
        text: node.text ?? "",
        attributes: {},
        responsive: [],
        interactions: [],
        fieldProvenance: { text: { ...baseProvenance, sourcePath: node.id } },
        sourceMetadata: {},
        children: [],
      };
    }

    const tag = node.tag ?? "div";
    const nodeKind = tag === "img" ? "image" : tag === "video" ? "video" : tag === "svg" ? "svg" : tag === "a" ? "link" : tag === "form" ? "form" : "element";
    const attributes = node.attributes ?? {};
    const src = attributes.src ?? (tag === "video" ? attributes.poster : undefined);
    const resolvedAsset = typeof src === "string" ? resolveUrl(src, document.url) : undefined;
    const assetId = resolvedAsset ? assets.get(resolvedAsset)?.id : undefined;
    const fieldProvenance = Object.fromEntries(
      Object.keys(attributes).map((field) => [field, { ...baseProvenance, sourcePath: `${node.id}/@${field}` }]),
    );

    return {
      id: node.id,
      kind: nodeKind,
      tag,
      attributes,
      ...(assetId ? { assetId } : {}),
      responsive: [],
      interactions: [],
      fieldProvenance,
      sourceMetadata: attributes.style ? { inlineStyle: attributes.style } : {},
      children: (node.children ?? []).map(convert),
    };
  }

  const root = convert(document.root);
  const page = {
    id: pageId,
    route: "/",
    title: document.title,
    metadata: { description: document.description },
    root,
    provenance: { ...baseProvenance, sourcePath: document.url },
  };
  const project = {
    irVersion: "1.0" as const,
    id: projectId,
    name: document.title || new URL(document.url).hostname,
    source: {
      platform: "website",
      url: document.url,
      extractedAt,
      metadata: { stylesheetUrls: document.stylesheetUrls, inlineStyles: document.inlineStyles },
    },
    pages: [page],
    components: [],
    assets: [...assets.values()],
    tokens: styleTokens,
    dataModels: [],
    forms: collectForms(root, pageId, baseProvenance),
    navigation: collectNavigation(root),
    provenance: baseProvenance,
  };

  const parsed = validateUniversalProject(project);
  if (!parsed.success) throw new Error(`Website extraction could not be normalized to Universal IR: ${parsed.error.issues[0]?.message ?? "invalid project"}`);
  return parsed.data;
}

function collectForms(root: UniversalNode, pageId: string, provenance: Provenance) {
  const forms: UniversalProject["forms"] = [];
  function visit(node: UniversalNode) {
    if (node.kind === "form") {
      const fields: Array<{ id: string; name: string; type: string; required: boolean }> = [];
      function collectFields(child: UniversalNode) {
        if (["input", "select", "textarea"].includes(child.tag ?? "") && typeof child.attributes.name === "string") {
          fields.push({
            id: child.id,
            name: child.attributes.name,
            type: typeof child.attributes.type === "string" ? child.attributes.type : child.tag!,
            required: "required" in child.attributes,
          });
        }
        child.children.forEach(collectFields);
      }
      node.children.forEach(collectFields);
      const method = typeof node.attributes.method === "string" ? node.attributes.method.toLowerCase() : undefined;
      forms.push({
        id: node.id,
        pageId,
        nodeId: node.id,
        ...(method && ["get", "post", "put", "patch", "delete"].includes(method) ? { method: method as "get" | "post" | "put" | "patch" | "delete" } : {}),
        ...(typeof node.attributes.action === "string" ? { action: node.attributes.action } : {}),
        fields,
      });
    }
    node.children.forEach(visit);
  }
  visit(root);
  return forms;
}

function collectNavigation(root: UniversalNode) {
  const links: UniversalProject["navigation"] = [];
  function textOf(node: UniversalNode): string {
    return node.kind === "text" ? node.text ?? "" : node.children.map(textOf).join("");
  }
  function visit(node: UniversalNode) {
    if (node.kind === "link" && typeof node.attributes.href === "string") {
      links.push({ id: node.id, label: textOf(node).trim(), href: node.attributes.href });
    }
    node.children.forEach(visit);
  }
  visit(root);
  return links;
}

function resolveUrl(value: string, base: string) {
  try {
    const url = new URL(value, base);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function fileNameFromUrl(value: string) {
  const filename = new URL(value).pathname.split("/").at(-1);
  return filename || undefined;
}

function stableId(prefix: string, value: string) {
  const digest = createHash("sha256").update(value).digest("hex").slice(0, 24);
  return `${prefix}_${digest}`;
}
