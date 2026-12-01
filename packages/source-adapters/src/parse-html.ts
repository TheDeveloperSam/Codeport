import { load } from "cheerio";
import type { AnyNode, Element } from "domhandler";

const excludedTags = new Set(["script", "style", "noscript", "template"]);
const urlAttributes = new Set(["href", "src", "action", "formaction", "poster", "xlink:href"]);
const maxHtmlCharacters = 5_000_000;
const maxExtractedNodes = 100_000;

export type ExtractedNode = {
  id: string;
  kind: "element" | "text";
  tag?: string;
  text?: string;
  attributes?: Record<string, string>;
  children?: ExtractedNode[];
};

export type ExtractedDocument = {
  url: string;
  title?: string;
  description?: string;
  root: ExtractedNode;
  stylesheetUrls: string[];
  inlineStyles: string[];
  assets: Array<{ url: string; kind: "image" | "video" | "audio" }>;
};

export function parseSourceHtml(html: string, sourceUrl: string): ExtractedDocument {
  if (html.length > maxHtmlCharacters) throw new Error("Source HTML exceeded the parser size limit.");
  let baseUrl: URL;
  try {
    baseUrl = new URL(sourceUrl);
  } catch {
    throw new Error("The source URL is invalid.");
  }
  if (baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") throw new Error("The source URL must use HTTP or HTTPS.");

  const $ = load(html);
  const title = cleanText($("title").first().text()) || undefined;
  const description = $("meta[name='description']").attr("content")?.trim() || undefined;
  const stylesheetUrls = uniqueUrls($("link[rel~='stylesheet'][href]").toArray()
    .map((element) => resolveWebUrl($(element).attr("href"), baseUrl))
    .filter((value): value is string => !!value));
  const inlineStyles = $("style").toArray()
    .map((element) => $(element).text().trim())
    .filter(Boolean);

  const assetEntries: ExtractedDocument["assets"] = [];
  for (const element of $("img[src], video[src], video[poster], audio[src], source[src]").toArray()) {
    const tag = element.tagName.toLowerCase();
    const kind = tag === "video" ? "video" : tag === "audio" ? "audio" : "image";
    const attributes = $(element).attr() ?? {};
    for (const attributeName of tag === "video" ? ["src", "poster"] : ["src"]) {
      const value = resolveWebUrl(attributes[attributeName], baseUrl);
      if (value) assetEntries.push({ url: value, kind });
    }
  }

  let nodeCount = 0;
  function convert(node: AnyNode, path: string): ExtractedNode | undefined {
    nodeCount += 1;
    if (nodeCount > maxExtractedNodes) throw new Error("Source HTML exceeded the extracted node limit.");
    if (node.type === "text") {
      const text = node.data.replace(/\s+/g, " ");
      return text.trim() ? { id: path, kind: "text", text } : undefined;
    }
    if (node.type !== "tag" && node.type !== "script" && node.type !== "style") return undefined;

    const element = node as Element;
    const tag = element.name.toLowerCase();
    if (excludedTags.has(tag)) return undefined;
    const attributes = Object.fromEntries(
      Object.entries(element.attribs)
        .filter(([name, value]) => isSafeAttribute(name, value))
        .map(([name, value]) => [name.toLowerCase(), value.slice(0, 20_000)]),
    );
    const children = element.children
      .map((child, index) => convert(child, `${path}.${index}`))
      .filter((child): child is ExtractedNode => !!child);
    return { id: path, kind: "element", tag, attributes, children };
  }

  const body = $("body").get(0);
  if (!body) throw new Error("Source HTML did not contain a body element.");
  const children = body.children
    .map((child, index) => convert(child, `node.${index}`))
    .filter((child): child is ExtractedNode => !!child);
  const root: ExtractedNode = { id: "root", kind: "element", tag: "body", children };

  return {
    url: baseUrl.href,
    title,
    description,
    root,
    stylesheetUrls,
    inlineStyles,
    assets: dedupeAssets(assetEntries),
  };
}

function cleanText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function isSafeAttribute(name: string, value: string) {
  const normalizedName = name.toLowerCase();
  const normalizedValue = value.trim().toLowerCase();
  if (normalizedName.startsWith("on")) return false;
  if (urlAttributes.has(normalizedName) && /^(?:javascript|vbscript|data:text\/html):/i.test(normalizedValue)) return false;
  return true;
}

function resolveWebUrl(input: string | undefined, baseUrl: URL): string | undefined {
  if (!input || input.length > 16_384) return;
  try {
    const url = new URL(input, baseUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    url.hash = "";
    return url.href;
  } catch {
    return;
  }
}

function uniqueUrls(values: Array<string | undefined>) {
  return [...new Set(values.filter((value): value is string => !!value))];
}

function dedupeAssets(assets: ExtractedDocument["assets"]) {
  const seen = new Set<string>();
  return assets.filter((asset) => {
    if (seen.has(asset.url)) return false;
    seen.add(asset.url);
    return true;
  });
}
