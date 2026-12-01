import { describe, expect, it, vi } from "vitest";
import { FirecrawlProvider } from "../src/firecrawl-provider";

const validate = async (url: string) => new URL(url);

describe("FirecrawlProvider", () => {
  it("requests the documented v2 scrape endpoint and maps markdown metadata", async () => {
    const request = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>().mockResolvedValue(new Response(JSON.stringify({
      data: { markdown: "# Page", html: "<main>Page</main>", metadata: { sourceURL: "https://example.com/", title: "Example" } },
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    const provider = new FirecrawlProvider("test-key", request, validate);

    const page = await provider.scrape("https://example.com");

    expect(request).toHaveBeenCalledWith("https://api.firecrawl.dev/v2/scrape", expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({ Authorization: "Bearer test-key" }),
    }));
    expect(page).toEqual({ url: "https://example.com/", title: "Example", description: undefined, html: "<main>Page</main>", markdown: "# Page" });
  });

  it("does not include provider error response text in thrown errors", async () => {
    const request = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>().mockResolvedValue(new Response("private upstream detail", { status: 500 }));
    const provider = new FirecrawlProvider("test-key", request, validate);
    await expect(provider.scrape("https://example.com")).rejects.toThrow("Firecrawl request failed with status 500.");
  });

  it("maps only validated same-host links from the documented v2 map endpoint", async () => {
    const request = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>().mockResolvedValue(new Response(JSON.stringify({
      success: true,
      links: [
        { url: "https://example.com/one", title: "One" },
        { url: "https://other.example/two", title: "External" },
        { url: "http://127.0.0.1/private" },
      ],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    const provider = new FirecrawlProvider("test-key", request, validate);
    const pages = await provider.map("https://example.com", 5);

    expect(request).toHaveBeenCalledWith("https://api.firecrawl.dev/v2/map", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ url: "https://example.com/", limit: 5, sitemap: "include", includeSubdomains: false }),
    }));
    expect(pages).toEqual([{ url: "https://example.com/one", title: "One" }]);
  });

  it("skips unsafe map results and refuses to downgrade HTTPS sites", async () => {
    const request = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>().mockResolvedValue(new Response(JSON.stringify({
      links: ["https://example.com/good", "https://example.com/private", "http://example.com/downgrade"],
    }), { status: 200 }));
    const safeValidate = async (value: string) => {
      if (value.includes("private")) throw new Error("unsafe");
      return new URL(value);
    };
    const provider = new FirecrawlProvider("test-key", request, safeValidate);
    await expect(provider.map("https://example.com", 3)).resolves.toEqual([{ url: "https://example.com/good" }]);
  });

  it("enforces a bounded integer map limit", async () => {
    const provider = new FirecrawlProvider("test-key", vi.fn(), validate);
    await expect(provider.map("https://example.com", 101)).rejects.toThrow("between 1 and 100");
  });
});
