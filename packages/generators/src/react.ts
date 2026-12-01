import type { UniversalNode, UniversalProject } from "@codeport/universal-ir";
import { generateStaticHtml, type GeneratedFile } from "./static-html";

export type ReactGeneration = { files: GeneratedFile[]; warnings: string[] };

const safeTags = new Set([
  "a", "article", "aside", "blockquote", "br", "button", "caption", "code", "dd", "del", "details", "div", "dl", "dt",
  "em", "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr",
  "i", "img", "input", "label", "legend", "li", "main", "nav", "ol", "option", "p", "picture", "pre", "section", "select",
  "small", "source", "span", "strong", "sub", "summary", "sup", "svg", "table", "tbody", "td", "textarea", "tfoot", "th",
  "thead", "time", "tr", "u", "ul", "video", "circle", "clippath", "defs", "desc", "ellipse", "g", "line",
  "lineargradient", "path", "polygon", "polyline", "radialgradient", "rect", "stop", "use",
]);
const voidTags = new Set(["br", "hr", "img", "input", "source"]);
const safeAttributes = new Set([
  "alt", "autoplay", "checked", "class", "controls", "decoding", "disabled", "dir", "for", "height", "href", "id", "lang",
  "loading", "loop", "max", "method", "min", "muted", "name", "placeholder", "poster", "rel", "required", "role",
  "selected", "action", "src", "step", "tabindex", "target", "title", "type", "value", "width", "cx", "cy", "d", "fill",
  "fill-opacity", "fill-rule", "offset", "points", "preserveaspectratio", "r", "rx", "ry", "stroke", "stroke-dasharray",
  "stroke-linecap", "stroke-linejoin", "stroke-opacity", "stroke-width", "transform", "viewbox", "x", "x1", "x2", "y", "y1",
  "y2", "stop-color", "stop-opacity",
]);
const reactAttributeNames: Record<string, string> = {
  class: "className",
  for: "htmlFor",
  tabindex: "tabIndex",
  readonly: "readOnly",
  autofocus: "autoFocus",
  maxlength: "maxLength",
  colspan: "colSpan",
  rowspan: "rowSpan",
  viewbox: "viewBox",
  preserveaspectratio: "preserveAspectRatio",
};

function tagFor(node: UniversalNode) {
  const tag = (node.kind === "image" ? "img" : node.kind === "video" ? "video" : node.kind === "link" ? "a" : node.kind === "form" ? "form" : node.tag)?.toLowerCase();
  return tag && safeTags.has(tag) ? tag : "div";
}

function reactLiteral(value: unknown) {
  return JSON.stringify(value);
}

function safeUrl(value: unknown) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return undefined;
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  if (trimmed.startsWith("/") || trimmed.startsWith("./") || trimmed.startsWith("../") || trimmed.startsWith("#")) return trimmed;
  return undefined;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}

/** Generate a React SPA whose tree and CSS are derived from the shared Universal IR. */
export function generateReact(project: UniversalProject, options: { assetMode?: "cdn" | "local" } = {}): ReactGeneration {
  if (options.assetMode === "local") throw new Error("Local asset bundling is not available in the React generator yet; use assetMode 'cdn'.");
  const generated = generateStaticHtml(project, { assetMode: "cdn" });
  const nodeClasses = new Map<UniversalNode, string>();
  let nodeIndex = 0;
  const assignClasses = (node: UniversalNode) => {
    nodeClasses.set(node, `cp-node-${String(++nodeIndex).padStart(5, "0")}`);
    node.children.forEach(assignClasses);
  };
  project.pages.forEach((page) => assignClasses(page.root));
  const assetUrls = new Map(project.assets.flatMap((asset) => asset.sourceUrl ? [[asset.id, asset.sourceUrl] as const] : []));

  const renderNode = (node: UniversalNode): string => {
    if (node.kind === "text") return reactLiteral(node.text ?? "");
    const tag = tagFor(node);
    const props: Record<string, string | number | boolean> = {};
    for (const [rawName, value] of Object.entries(node.attributes)) {
      const name = rawName.toLowerCase();
      if (name.startsWith("on") || !safeAttributes.has(name) && !/^aria-[a-z0-9-]+$/.test(name) && !/^data-[a-z0-9-]+$/.test(name)) continue;
      if (["href", "src", "action", "poster"].includes(name)) {
        const url = safeUrl(value);
        if (!url) continue;
        props[reactAttributeNames[name] ?? name] = url;
      } else {
        props[reactAttributeNames[name] ?? name] = value;
      }
    }
    if (node.assetId && !props.src) {
      const source = assetUrls.get(node.assetId);
      if (source && /^https?:\/\//i.test(source) && !/[\u0000-\u001f\u007f]/.test(source)) props.src = source;
    }
    const existingClass = typeof props.className === "string" ? props.className : typeof props.class === "string" ? props.class : "";
    delete props.class;
    props.className = [existingClass, nodeClasses.get(node)].filter(Boolean).join(" ");
    const children = [node.text ? reactLiteral(node.text) : undefined, ...node.children.map(renderNode)].filter(Boolean);
    return `createElement(${reactLiteral(tag)}, ${reactLiteral(props)}${voidTags.has(tag) ? "" : children.map((child) => `, ${child}`).join("")})`;
  };

  const routeEntries = project.pages.map((page) => `  ${reactLiteral(page.route)}: ${renderNode(page.root)},`).join("\n");
  const titleEntries = project.pages.map((page) => `  ${reactLiteral(page.route)}: ${reactLiteral(page.title ?? project.name)},`).join("\n");
  const files: GeneratedFile[] = [
    { path: "index.html", content: `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="UTF-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n<title>${escapeHtml(project.name)}</title>\n</head>\n<body>\n<div id="root"></div>\n<script type="module" src="/src/main.jsx"></script>\n</body>\n</html>\n` },
    { path: "src/pages.js", content: `import { createElement } from "react";\n\nexport const pageTitles = {\n${titleEntries}\n};\n\nexport const pages = {\n${routeEntries}\n};\n` },
    { path: "src/App.jsx", content: `import { createElement, useEffect } from "react";\nimport { pages, pageTitles } from "./pages.js";\n\nfunction normalizePath(path) {\n  const normalized = path.replace(/\\/+$/, "");\n  return normalized || "/";\n}\n\nexport default function App() {\n  const route = normalizePath(window.location.pathname);\n  useEffect(() => { document.title = pageTitles[route] ?? "Page not found"; }, [route]);\n  return pages[route] ?? createElement("main", null, "Page not found");\n}\n` },
    { path: "src/main.jsx", content: `import { createElement } from "react";\nimport { createRoot } from "react-dom/client";\nimport App from "./App.jsx";\nimport "../styles.css";\n\ncreateRoot(document.getElementById("root")).render(createElement(App));\n` },
    { path: "styles.css", content: generated.files.find((file) => file.path === "styles.css")!.content },
    { path: "vite.config.js", content: `import react from "@vitejs/plugin-react";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({ plugins: [react()] });\n` },
    { path: "package.json", content: `${JSON.stringify({
      name: project.id.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "codeport-react-export",
      private: true,
      type: "module",
      scripts: { dev: "vite", build: "vite build", preview: "vite preview" },
      dependencies: { react: "^19.3.1", "react-dom": "^19.3.1" },
      devDependencies: { "@vitejs/plugin-react": "^6.3.0", vite: "^8.4.0" },
    }, null, 2)}\n` },
    { path: "README.md", content: `# ${project.name}\n\nGenerated by Codeport as a React application with Vite.\n\n## Development\n\n~~~sh\nbun install\nbun run dev\n~~~\n\n## Production build\n\n~~~sh\nbun run build\nbun run preview\n~~~\n\nThe app selects the generated page from the browser path. Configure your production host to serve the index page for application routes. Assets currently use CDN URLs; local asset bundling is not supported.\n${generated.warnings.length ? `\n## Limitations\n\n${generated.warnings.map((warning) => `- ${warning}`).join("\n")}\n` : ""}` },
  ];
  return { files, warnings: generated.warnings };
}
