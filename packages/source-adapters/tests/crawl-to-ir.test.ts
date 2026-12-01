import { describe, expect, it } from "vitest";
import { parseSourceHtml } from "../src/parse-html";
import { websitePagesToUniversalIr } from "../src/crawl-to-ir";

function page(url: string, title: string) {
  return parseSourceHtml(`<!doctype html><html><head><title>${title}</title></head><body><main><h1>${title}</h1><img src="/shared.png"></main></body></html>`, url);
}

describe("websitePagesToUniversalIr", () => {
  it("merges routes, assets and navigation into a uniquely identified multi-page project", () => {
    const result = websitePagesToUniversalIr([
      page("https://example.com/", "Home"),
      page("https://example.com/docs/start", "Start"),
    ], "https://example.com/", "2026-11-30T12:00:00.000Z");
    const [home, docs] = result.project.pages;
    expect(result.project.pages.map((item) => item.route)).toEqual(["/", "/docs/start"]);
    expect(home!.id).not.toBe(docs!.id);
    expect(home!.root.id).not.toBe(docs!.root.id);
    expect(result.project.assets).toHaveLength(1);
    expect(result.project.source.url).toBe("https://example.com/");
    expect(result.project.source.metadata.discoveredPageCount).toBe(2);
    expect(result.warnings).toEqual([]);
  });

  it("skips duplicate paths and unsafe route segments", () => {
    const result = websitePagesToUniversalIr([
      page("https://example.com/docs/start?one=1", "First"),
      page("https://example.com/docs/start?two=2", "Second"),
      page("https://example.com/files/a%2Fb", "Encoded slash"),
    ], "https://example.com/");
    expect(result.project.pages).toHaveLength(1);
    expect(result.project.pages[0]!.route).toBe("/docs/start");
    expect(result.warnings).toHaveLength(2);
  });
});
