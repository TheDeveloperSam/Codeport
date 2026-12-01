import { describe, expect, it } from "vitest";
import { validateUniversalProject } from "@codeport/universal-ir";
import { generateVueVite } from "../src/vue-vite";

function project() {
  const parsed = validateUniversalProject({
    irVersion: "1.0",
    id: "vue-demo",
    name: "Vue demo",
    source: { platform: "test", extractedAt: "2026-11-30T12:00:00.000Z" },
    pages: ["/", "/docs/start"].map((route, index) => ({
      id: `page-${index}`,
      route,
      title: index ? "Docs" : "Home",
      root: {
        id: `root-${index}`,
        kind: "element",
        tag: "main",
        attributes: { class: "layout", onclick: "alert(1)" },
        layout: { display: "flex" },
        responsive: [],
        interactions: [],
        fieldProvenance: {},
        sourceMetadata: {},
        children: [{ id: `text-${index}`, kind: "text", text: "Hello Vue", attributes: {}, responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {}, children: [] }],
      },
      provenance: { origin: "user-authored" },
    })),
    assets: [],
    provenance: { origin: "user-authored" },
  });
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

describe("generateVueVite", () => {
  it("creates a Vue SFC app with route factories and shared CSS", () => {
    const output = generateVueVite(project());
    const file = (path: string) => output.files.find((item) => item.path === path)?.content;
    const app = file("src/App.vue")!;
    expect(app).toContain('"/docs/start": () => h("main"');
    expect(app).toContain('"class":"layout cp-node-00001"');
    expect(app).toContain('"Hello Vue"');
    expect(app).not.toContain("onclick");
    expect(file("src/main.js")).toContain("createApp(App).mount(\"#app\")");
    expect(file("styles.css")).toContain(".cp-node-00001{display:flex}");
    expect(file("vite.config.js")).toContain("@vitejs/plugin-vue");
    expect(JSON.parse(file("package.json")!)).toMatchObject({
      dependencies: { vue: "^3.5.46" },
      devDependencies: { "@vitejs/plugin-vue": "^6.0.11", vite: "^8.4.0" },
    });
  });

  it("rejects local asset mode until local asset packaging is supported", () => {
    expect(() => generateVueVite(project(), { assetMode: "local" })).toThrow("Local asset bundling is not available");
  });
});
