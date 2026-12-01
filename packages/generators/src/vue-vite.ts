import type { UniversalNode, UniversalProject } from "@codeport/universal-ir";
import { generateStaticHtml, type GeneratedFile } from "./static-html";

export type VueViteGeneration = { files: GeneratedFile[]; warnings: string[] };

const safeTags = new Set([
  "a", "article", "aside", "blockquote", "br", "button", "caption", "code", "dd", "del", "details", "div", "dl", "dt",
  "em", "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr",
  "i", "img", "input", "label", "legend", "li", "main", "nav", "ol", "option", "p", "picture", "pre", "section", "select",
  "small", "source", "span", "strong", "sub", "summary", "sup", "svg", "table", "tbody", "td", "textarea", "tfoot", "th",
  "thead", "time", "tr", "u", "ul", "video", "circle", "clippath", "defs", "desc", "ellipse", "g", "line",
  "lineargradient", "path", "polygon", "polyline", "radialgradient", "rect", "stop", "use",
]);
const safeAttributes = new Set([
  "alt", "autoplay", "checked", "class", "controls", "decoding", "disabled", "dir", "for", "height", "href", "id", "lang",
  "loading", "loop", "max", "method", "min", "muted", "name", "placeholder", "poster", "rel", "required", "role",
  "selected", "action", "src", "step", "tabindex", "target", "title", "type", "value", "width", "cx", "cy", "d", "fill",
  "fill-opacity", "fill-rule", "offset", "points", "preserveaspectratio", "r", "rx", "ry", "stroke", "stroke-dasharray",
  "stroke-linecap", "stroke-linejoin", "stroke-opacity", "stroke-width", "transform", "viewbox", "x", "x1", "x2", "y", "y1",
  "y2", "stop-color", "stop-opacity",
]);
const voidTags = new Set(["br", "hr", "img", "input", "source"]);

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

function tagFor(node: UniversalNode) {
  const tag = (node.kind === "image" ? "img" : node.kind === "video" ? "video" : node.kind === "link" ? "a" : node.kind === "form" ? "form" : node.tag)?.toLowerCase();
  return tag && safeTags.has(tag) ? tag : "div";
}

/** Generate a Vue 3 application using Vite and the official Vue SFC plugin. */
export function generateVueVite(project: UniversalProject, options: { assetMode?: "cdn" | "local" } = {}): VueViteGeneration {
  if (options.assetMode === "local") throw new Error("Local asset bundling is not available in the Vue generator yet; use assetMode 'cdn'.");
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
    if (node.kind === "text") return JSON.stringify(node.text ?? "");
    const tag = tagFor(node);
    const props: Record<string, string | number | boolean> = {};
    for (const [rawName, value] of Object.entries(node.attributes)) {
      const name = rawName.toLowerCase();
      if (name.startsWith("on") || !safeAttributes.has(name) && !/^aria-[a-z0-9-]+$/.test(name) && !/^data-[a-z0-9-]+$/.test(name)) continue;
      if (["href", "src", "action", "poster"].includes(name)) {
        const url = safeUrl(value);
        if (!url) continue;
        props[name] = url;
      } else {
        props[name === "class" ? "class" : name] = value;
      }
    }
    if (node.assetId && !props.src) {
      const source = assetUrls.get(node.assetId);
      if (source && /^https?:\/\//i.test(source) && !/[\u0000-\u001f\u007f]/.test(source)) props.src = source;
    }
    const existingClass = typeof props.class === "string" ? props.class : "";
    props.class = [existingClass, nodeClasses.get(node)].filter(Boolean).join(" ");
    const children = [node.text ? JSON.stringify(node.text) : undefined, ...node.children.map(renderNode)].filter(Boolean);
    return `h(${JSON.stringify(tag)}, ${JSON.stringify(props)}${voidTags.has(tag) ? "" : `, [${children.join(", ")}]`})`;
  };

  const pageFactories = project.pages.map((page) => `  ${JSON.stringify(page.route)}: () => ${renderNode(page.root)},`).join("\n");
  const files: GeneratedFile[] = [
    { path: "index.html", content: `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="UTF-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n<title>${escapeHtml(project.name)}</title>\n</head>\n<body>\n<div id="app"></div>\n<script type="module" src="/src/main.js"></script>\n</body>\n</html>\n` },
    { path: "src/App.vue", content: `<script>\nimport { h } from "vue";\n\nconst pages = {\n${pageFactories}\n};\n\nfunction normalizePath(path) {\n  const normalized = path.replace(/\\/+$/, "");\n  return normalized || "/";\n}\n\nexport default {\n  name: "CodeportGeneratedApp",\n  render() {\n    const route = normalizePath(window.location.pathname);\n    return pages[route]?.() ?? h("main", null, "Page not found");\n  },\n};\n</script>\n` },
    { path: "src/main.js", content: `import { createApp } from "vue";\nimport App from "./App.vue";\nimport "../styles.css";\n\ncreateApp(App).mount("#app");\n` },
    { path: "styles.css", content: generated.files.find((file) => file.path === "styles.css")!.content },
    { path: "vite.config.js", content: `import vue from "@vitejs/plugin-vue";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({ plugins: [vue()] });\n` },
    { path: "package.json", content: `${JSON.stringify({
      name: project.id.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "codeport-vue-export",
      private: true,
      type: "module",
      scripts: { dev: "vite", build: "vite build", preview: "vite preview" },
      dependencies: { vue: "^3.5.46" },
      devDependencies: { "@vitejs/plugin-vue": "^6.0.11", vite: "^8.4.0" },
    }, null, 2)}\n` },
    { path: "README.md", content: `# ${project.name}\n\nGenerated by Codeport as a Vue 3 application with Vite.\n\n## Development\n\n~~~sh\nbun install\nbun run dev\n~~~\n\n## Production build\n\n~~~sh\nbun run build\nbun run preview\n~~~\n\nThe app selects the generated page from the browser path. Configure your production host to serve the index page for application routes. Assets currently use CDN URLs; local asset bundling is not supported.\n${generated.warnings.length ? `\n## Limitations\n\n${generated.warnings.map((warning) => `- ${warning}`).join("\n")}\n` : ""}` },
  ];
  return { files, warnings: generated.warnings };
}
