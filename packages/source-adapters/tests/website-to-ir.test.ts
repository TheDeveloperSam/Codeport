import { describe, expect, it } from "vitest";
import { validateUniversalProject } from "@codeport/universal-ir";
import { parseSourceHtml } from "../src/parse-html";
import { websiteToUniversalIr } from "../src/website-to-ir";

describe("websiteToUniversalIr", () => {
  it("normalizes an extracted page, assets, navigation, and forms with provenance", () => {
    const extracted = parseSourceHtml(`<!doctype html><html><head><title>Demo</title></head><body>
      <main><h1>Hello <em>world</em></h1><a href="/about">About</a>
        <img src="/images/hero.png" alt="Hero">
        <form action="/contact" method="post"><input name="email" type="email" required></form>
      </main>
    </body></html>`, "https://example.com/");

    const project = websiteToUniversalIr(extracted, "2026-11-30T12:00:00.000Z");
    const parsed = validateUniversalProject(project);

    expect(parsed.success).toBe(true);
    expect(project.source.platform).toBe("website");
    expect(project.pages[0]?.title).toBe("Demo");
    expect(project.assets).toHaveLength(1);
    expect(project.navigation[0]).toMatchObject({ label: "About", href: "/about" });
    expect(project.forms[0]?.fields).toEqual([{ id: expect.any(String), name: "email", type: "email", required: true }]);
    expect(project.pages[0]?.provenance.origin).toBe("extracted");
  });
});
