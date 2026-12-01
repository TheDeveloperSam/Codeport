import type { UniversalNode, UniversalProject } from "@codeport/universal-ir";

export type GeneratedFile = { path: string; content: string };

export type StaticHtmlGeneration = {
  files: GeneratedFile[];
  warnings: string[];
};

const safeTags = new Set([
  "a", "article", "aside", "blockquote", "br", "button", "caption", "code", "dd", "del", "details", "div", "dl", "dt",
  "em", "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr",
  "i", "img", "input", "label", "legend", "li", "main", "nav", "ol", "option", "p", "picture", "pre", "section", "select",
  "small", "source", "span", "strong", "sub", "summary", "sup", "svg", "table", "tbody", "td", "textarea", "tfoot", "th",
  "thead", "time", "tr", "u", "ul", "video", "circle", "clippath", "defs", "desc", "ellipse", "g", "line",
  "lineargradient", "path", "polygon", "polyline", "radialgradient", "rect", "stop", "use",
]);
const voidTags = new Set(["br", "hr", "img", "input", "source"]);
const safeAttributeNames = new Set([
  "alt", "autoplay", "checked", "class", "controls", "decoding", "disabled", "dir", "for", "height", "href", "id", "lang",
  "loading", "loop", "max", "method", "min", "muted", "name", "placeholder", "poster", "rel", "required", "role", "selected",
  "action", "src", "step", "tabindex", "target", "title", "type", "value", "width", "cx", "cy", "d", "fill", "fill-opacity",
  "fill-rule", "offset", "points", "preserveaspectratio", "r", "rx", "ry", "stroke", "stroke-dasharray", "stroke-linecap",
  "stroke-linejoin", "stroke-opacity", "stroke-width", "transform", "viewbox", "x", "x1", "x2", "y", "y1", "y2", "stop-color", "stop-opacity",
]);
const unsafeCss = /[{}<>;]|url\s*\(|expression\s*\(|@import/i;

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}

function safeUrl(value: unknown) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return undefined;
  if (/^(https?:|mailto:|tel:)/i.test(trimmed) || trimmed.startsWith("/") && !trimmed.startsWith("//") || trimmed.startsWith("./") || trimmed.startsWith("../") || trimmed.startsWith("#")) return trimmed;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  return undefined;
}

function cssValue(property: string, value: string | number | undefined) {
  if (value === undefined || typeof value === "string" && unsafeCss.test(value)) return undefined;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return undefined;
    return ["opacity", "font-weight", "line-height", "z-index", "flex-grow", "flex-shrink", "order"].includes(property) ? String(value) : `${value}px`;
  }
  return value.trim() || undefined;
}

function kebabCase(value: string) {
  return value.replace(/[A-Z]/g, (character) => `-${character.toLowerCase()}`);
}

function stylesFor(node: UniversalNode) {
  const declarations = new Map<string, string>();
  const add = (name: string, value: string | number | undefined) => {
    const safeValue = cssValue(name, value);
    if (safeValue !== undefined) declarations.set(name, safeValue);
  };
  const layout = node.layout;
  if (layout) {
    for (const name of ["display", "position", "width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight", "flexDirection", "flexWrap", "alignItems", "justifyContent", "gridTemplateColumns", "gridTemplateRows", "gridArea", "overflow"] as const) add(kebabCase(name), layout[name]);
    for (const name of ["gap", "rowGap", "columnGap", "zIndex"] as const) add(kebabCase(name), layout[name]);
    for (const name of ["margin", "padding", "inset"] as const) {
      const box = layout[name];
      if (box) for (const side of ["top", "right", "bottom", "left"] as const) add(name === "inset" ? side : `${name}-${side}`, box[side]);
    }
  }
  const style = node.style;
  if (style) {
    for (const name of ["color", "backgroundColor", "opacity", "borderColor", "borderWidth", "borderStyle", "borderRadius", "boxShadow"] as const) add(kebabCase(name), style[name]);
    if (style.typography) for (const [name, value] of Object.entries(style.typography)) add(kebabCase(name), value as string | number | undefined);
    for (const [name, value] of Object.entries(style.customProperties ?? {})) {
      if (/^--[a-zA-Z0-9_-]+$/.test(name)) add(name, value);
    }
  }
  return [...declarations].map(([name, value]) => `${name}:${value}`).join(";");
}

function nodeTag(node: UniversalNode) {
  const requested = node.kind === "image" ? "img" : node.kind === "video" ? "video" : node.kind === "link" ? "a" : node.kind === "form" ? "form" : node.tag?.toLowerCase();
  return requested && safeTags.has(requested) ? requested : "div";
}

function renderNode(node: UniversalNode, assetUrls: Map<string, string>, nodeClasses: Map<UniversalNode, string>): string {
  if (node.kind === "text") return escapeHtml(node.text ?? "");
  const tag = nodeTag(node);
  const className = nodeClasses.get(node)!;
  const attributes: Record<string, string | number | boolean> = { ...node.attributes, class: [node.attributes.class, className].filter(Boolean).join(" ") };
  if (node.assetId && !attributes.src) attributes.src = assetUrls.get(node.assetId) ?? "";
  const renderedAttributes: string[] = [];
  for (const [name, value] of Object.entries(attributes)) {
    const normalizedName = name.toLowerCase();
    if (normalizedName.startsWith("on") || !safeAttributeNames.has(normalizedName) && !/^aria-[a-z0-9-]+$/.test(normalizedName) && !/^data-[a-z0-9-]+$/.test(normalizedName)) continue;
    if (value === false || value === undefined || value === null || value === "") continue;
    if (["href", "src", "action", "poster"].includes(normalizedName)) {
      const url = safeUrl(value);
      if (!url) continue;
      renderedAttributes.push(`${normalizedName}="${escapeHtml(url)}"`);
      continue;
    }
    if (typeof value === "boolean") {
      if (value) renderedAttributes.push(normalizedName);
      continue;
    }
    renderedAttributes.push(`${normalizedName}="${escapeHtml(String(value))}"`);
  }
  const children = node.children.map((child) => renderNode(child, assetUrls, nodeClasses)).join("");
  const content = node.text ? `${escapeHtml(node.text)}${children}` : children;
  return voidTags.has(tag) ? `<${tag}${renderedAttributes.length ? ` ${renderedAttributes.join(" ")}` : ""}>` : `<${tag}${renderedAttributes.length ? ` ${renderedAttributes.join(" ")}` : ""}>${content}</${tag}>`;
}

function pagePath(route: string) {
  if (route === "/") return "index.html";
  const segments = route.split("/").filter(Boolean);
  if (!segments.length || segments.some((segment) => segment === "." || segment === ".." || !/^[\p{L}\p{N}_-]+$/u.test(segment))) {
    throw new Error(`The route '${route}' cannot be represented safely as a static file path.`);
  }
  return `${segments.join("/")}/index.html`;
}

function mediaQuery(rule: UniversalNode["responsive"][number], breakpoints: Record<string, { value: number; provenance: unknown }>) {
  const min = rule.minWidth ?? breakpoints[rule.breakpoint]?.value;
  const max = rule.maxWidth;
  const clauses = [min !== undefined ? `(min-width: ${min}px)` : undefined, max !== undefined ? `(max-width: ${max}px)` : undefined].filter(Boolean);
  return clauses.length ? `@media ${clauses.join(" and ")}` : undefined;
}

export function generateStaticHtml(project: UniversalProject, options: { assetMode?: "cdn" | "local" } = {}): StaticHtmlGeneration {
  if (options.assetMode === "local") throw new Error("Local asset bundling is not available in this generator yet; use assetMode 'cdn'.");
  if (!project.pages.length) throw new Error("A static HTML export needs at least one page.");
  const paths = project.pages.map((page) => pagePath(page.route));
  if (new Set(paths).size !== paths.length) throw new Error("Each page must have a unique static route.");

  const assetUrls = new Map(project.assets.flatMap((asset) => asset.sourceUrl ? [[asset.id, asset.sourceUrl] as const] : []));
  const warnings = new Set<string>();
  const rules: string[] = [];
  const mediaRules = new Map<string, string[]>();
  let nodeIndex = 0;
  const nodeClasses = new Map<UniversalNode, string>();
  const assignClasses = (node: UniversalNode) => {
    nodeClasses.set(node, `cp-node-${String(++nodeIndex).padStart(5, "0")}`);
    for (const child of node.children) assignClasses(child);
  };
  for (const page of project.pages) assignClasses(page.root);
  const collect = (node: UniversalNode) => {
    const className = nodeClasses.get(node)!;
    const css = stylesFor(node);
    if (css) rules.push(`.${className}{${css}}`);
    if (node.style?.backgroundImage) warnings.add("Background images are omitted until the asset pipeline can verify and bundle them safely.");
    if (node.interactions.length) warnings.add("Some source interactions or animations are not represented in static HTML yet.");
    for (const responsive of node.responsive) {
      const style = responsive.style;
      const layout = responsive.visible === false ? { ...responsive.layout, display: "none" as const } : responsive.layout;
      const overrideNode: UniversalNode = {
        ...node,
        style: style ? { ...node.style, ...style, customProperties: { ...node.style?.customProperties, ...style.customProperties } } : node.style,
        layout: layout ? { ...node.layout, ...layout } : node.layout,
      };
      const declarations = stylesFor(overrideNode);
      const query = mediaQuery(responsive, project.tokens.breakpoints);
      if (declarations && query) mediaRules.set(query, [...(mediaRules.get(query) ?? []), `.${className}{${declarations}}`]);
    }
    for (const child of node.children) collect(child);
  };
  for (const page of project.pages) collect(page.root);
  const responsiveCss = [...mediaRules].map(([query, selectors]) => `${query}{${selectors.join(";")}}`).join("\n");
  const css = `/* Generated by Codeport. Source-derived values retain their original meaning where supported. */\n${rules.join("\n")}\n${responsiveCss}\n`;

  const files: GeneratedFile[] = [{ path: "styles.css", content: css }];
  for (let index = 0; index < project.pages.length; index++) {
    const page = project.pages[index]!;
    const filePath = paths[index]!;
    const depth = filePath.split("/").length - 1;
    const stylesheet = `${"../".repeat(depth)}styles.css`;
    const rendered = renderNode(page.root, assetUrls, nodeClasses);
    const description = typeof page.metadata.description === "string" ? `<meta name="description" content="${escapeHtml(page.metadata.description)}">\n` : "";
    const html = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n${description}<title>${escapeHtml(page.title ?? project.name)}</title>\n<link rel="stylesheet" href="${stylesheet}">\n</head>\n<body>\n${rendered}\n</body>\n</html>\n`;
    files.push({ path: filePath, content: html });
  }
  files.push({
    path: "README.md",
    content: `# ${project.name}\n\nGenerated as a static HTML/CSS project by Codeport.\n\nOpen index.html in a browser or serve this directory with any static file server.\n\n${warnings.size ? `## Limitations\n\n${[...warnings].map((warning) => `- ${warning}`).join("\n")}\n` : ""}`,
  });
  return { files, warnings: [...warnings] };
}
