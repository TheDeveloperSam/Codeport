import { createHash } from "node:crypto";
import type { UniversalProject } from "@codeport/universal-ir";
import type { ExtractedDocument } from "./parse-html";
import { websiteToUniversalIr } from "./website-to-ir";
import { analyzeStyles } from "@codeport/style-processing";

export type WebsiteCrawlResult = { project: UniversalProject; warnings: string[] };

function stableId(prefix: string, value: string) {
  return `${prefix}_${createHash("sha256").update(value).digest("hex").slice(0, 24)}`;
}

function routeFor(url: string) {
  const pathname = new URL(url).pathname;
  const segments = pathname.split("/").filter(Boolean).map((segment) => {
    try { return decodeURIComponent(segment); } catch { return segment; }
  });
  if (segments.some((segment) => segment === "." || segment === ".." || !/^[\p{L}\p{N}_-]+$/u.test(segment))) return undefined;
  return segments.length ? `/${segments.join("/")}` : "/";
}

/** Merge independently extracted website pages into one route-aware Universal IR project. */
export function websitePagesToUniversalIr(documents: ExtractedDocument[], rootUrl: string, extractedAt = new Date().toISOString()): WebsiteCrawlResult {
  if (documents.length === 0) throw new Error("At least one successfully extracted page is required.");
  const warnings: string[] = [];
  const routes = new Set<string>();
  const pages: UniversalProject["pages"] = [];
  const assets = new Map<string, UniversalProject["assets"][number]>();
  const forms: UniversalProject["forms"] = [];
  const navigation: UniversalProject["navigation"] = [];
  const stylesheetUrls = new Set<string>();
  const inlineStyles = new Set<string>();
  let firstProject: UniversalProject | undefined;

  for (const document of documents) {
    const route = routeFor(document.url);
    if (!route) {
      warnings.push(`Skipped a page whose path cannot be represented safely: ${new URL(document.url).pathname}`);
      continue;
    }
    if (routes.has(route)) {
      warnings.push(`Skipped duplicate route '${route}'.`);
      continue;
    }
    const sourceProject = websiteToUniversalIr(document, extractedAt);
    firstProject ??= sourceProject;
    routes.add(route);
    const sourcePage = sourceProject.pages[0]!;
    const pageId = stableId("page", document.url);
    const nodeIds = new Map<string, string>();
    const rekeyNode = (node: UniversalProject["pages"][number]["root"]): typeof node => {
      const id = stableId("node", `${document.url}#${node.id}`);
      nodeIds.set(node.id, id);
      return {
        ...node,
        id,
        ...(node.componentId ? { componentId: stableId("component", node.componentId) } : {}),
        children: node.children.map(rekeyNode),
      };
    };
    pages.push({ ...sourcePage, id: pageId, route, root: rekeyNode(sourcePage.root) });
    for (const asset of sourceProject.assets) assets.set(asset.id, asset);
    for (const form of sourceProject.forms) forms.push({ ...form, id: stableId("form", `${document.url}#${form.id}`), pageId, nodeId: nodeIds.get(form.nodeId) ?? stableId("node", `${document.url}#${form.nodeId}`) });
    for (const link of sourceProject.navigation) navigation.push({ ...link, id: stableId("link", `${document.url}#${link.id}`), pageId });
    for (const href of document.stylesheetUrls) stylesheetUrls.add(href);
    for (const css of document.inlineStyles) inlineStyles.add(css);
  }

  if (!firstProject || pages.length === 0) throw new Error("No discovered pages had routes that can be represented safely.");
  const project: UniversalProject = {
    ...firstProject,
    source: {
      ...firstProject.source,
      url: rootUrl,
      metadata: { ...firstProject.source.metadata, discoveredPageCount: documents.length, stylesheetUrls: [...stylesheetUrls], inlineStyles: [...inlineStyles] },
    },
    pages,
    assets: [...assets.values()],
    tokens: analyzeStyles([...inlineStyles].map((css) => ({ css, sourceId: rootUrl }))).tokens,
    forms,
    navigation,
    provenance: { ...firstProject.provenance, sourceId: rootUrl },
  };
  return { project, warnings };
}
