import { describe, expect, it } from "vitest";
import { validateUniversalProject } from "@codeport/universal-ir";
import { generateReactRouter } from "../src/react-router";

function project() {
  const parsed = validateUniversalProject({ irVersion: "1.0", id: "rr-demo", name: "React Router demo", source: { platform: "test", extractedAt: "2026-11-30T12:00:00.000Z" }, pages: ["/", "/docs/start"].map((route, index) => ({ id: `p${index}`, route, root: { id: `r${index}`, kind: "element", tag: "main", attributes: {}, responsive: [], interactions: [], fieldProvenance: {}, sourceMetadata: {}, children: [] }, provenance: { origin: "user-authored" } })), assets: [], provenance: { origin: "user-authored" } });
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

describe("generateReactRouter", () => {
  it("generates framework route modules and static prerender config", () => {
    const output = generateReactRouter(project());
    const file = (path: string) => output.files.find((item) => item.path === path)?.content;
    expect(file("app/routes.ts")).toContain('index("./routes/home.tsx")');
    expect(file("app/routes.ts")).toContain('route("docs/start", "./routes/route-002.tsx")');
    expect(file("app/root.tsx")).toContain("<Outlet />");
    expect(file("react-router.config.ts")).toContain('ssr: false');
    expect(JSON.parse(file("package.json")!).dependencies["react-router"]).toBe("^8.5.3");
  });

  it("rejects local asset packaging until it is supported", () => {
    expect(() => generateReactRouter(project(), { assetMode: "local" })).toThrow("Local asset bundling is not available");
  });
});
