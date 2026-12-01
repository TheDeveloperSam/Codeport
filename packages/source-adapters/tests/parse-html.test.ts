import { describe, expect, it } from "vitest";
import { parseSourceHtml } from "../src/parse-html";

describe("parseSourceHtml", () => {
  it("extracts a hierarchy, safe attributes, stylesheets, inline styles, and assets", () => {
    const document = parseSourceHtml(`<!doctype html>
      <html><head><title>  Example   site </title>
        <meta name="description" content="A useful site">
        <link rel="stylesheet" href="/styles/site.css">
        <style>body { color: red; }</style>
      </head><body>
        <main id="main"><h1>Welcome <strong>home</strong>!</h1>
          <a href="javascript:alert(1)" onclick="alert(2)">Click</a>
          <img src="/assets/hero.png"><script>window.secret = true</script>
        </main>
      </body></html>`, "https://example.com/page");

    expect(document.title).toBe("Example site");
    expect(document.description).toBe("A useful site");
    expect(document.stylesheetUrls).toEqual(["https://example.com/styles/site.css"]);
    expect(document.inlineStyles).toEqual(["body { color: red; }"]);
    expect(document.assets).toEqual([{ url: "https://example.com/assets/hero.png", kind: "image" }]);
    expect(JSON.stringify(document.root)).not.toContain("window.secret");
    expect(JSON.stringify(document.root)).not.toContain("javascript:");
    expect(JSON.stringify(document.root)).not.toContain("onclick");
    expect(JSON.stringify(document.root)).toContain("Welcome ");
    expect(JSON.stringify(document.root)).toContain("home");
  });

  it("rejects oversized HTML and unsupported base URLs", () => {
    expect(() => parseSourceHtml("x".repeat(5_000_001), "https://example.com")).toThrow(/size limit/);
    expect(() => parseSourceHtml("<main />", "file:///etc/passwd")).toThrow(/HTTP or HTTPS/);
  });
});
