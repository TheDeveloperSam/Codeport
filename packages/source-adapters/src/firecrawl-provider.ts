import { validatePublicSourceUrl } from "./url-safety";

const apiOrigin = "https://api.firecrawl.dev";

export type ScrapedPage = {
  url: string;
  title?: string;
  description?: string;
  html: string;
  markdown: string;
};

export type MappedPage = { url: string; title?: string; description?: string };

type UrlValidator = (input: string) => Promise<URL>;
type FirecrawlFetch = (input: string, init?: RequestInit) => Promise<Response>;

export class FirecrawlProvider {
  constructor(
    private readonly apiKey = process.env.FIRECRAWL_API_KEY,
    private readonly request: FirecrawlFetch = fetch,
    private readonly validateUrl: UrlValidator = validatePublicSourceUrl,
  ) {}

  async scrape(inputUrl: string): Promise<ScrapedPage> {
    const url = await this.validateUrl(inputUrl);
    if (!this.apiKey) throw new Error("FIRECRAWL_API_KEY is required to use the Firecrawl provider.");

    const response = await this.request(`${apiOrigin}/v2/scrape`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ url: url.href, formats: ["markdown", "html"], onlyMainContent: true }),
      signal: AbortSignal.timeout(45_000),
    });

    const body: unknown = await response.json().catch(() => undefined);
    if (!response.ok) throw new Error(`Firecrawl request failed with status ${response.status}.`);

    const root = asRecord(body);
    const data = asRecord(root?.data) ?? root;
    const markdown = typeof data?.markdown === "string" ? data.markdown : undefined;
    if (!markdown) throw new Error("Firecrawl returned no markdown content.");
    if (markdown.length > 3_000_000) throw new Error("Firecrawl content exceeded the response size limit.");
    const html = typeof data?.html === "string" ? data.html : undefined;
    if (!html) throw new Error("Firecrawl returned no HTML content.");
    if (html.length > 5_000_000) throw new Error("Firecrawl HTML exceeded the response size limit.");
    const metadata = asRecord(data?.metadata);
    const responseUrl = typeof metadata?.sourceURL === "string" ? metadata.sourceURL : url.href;
    const finalUrl = await this.validateUrl(responseUrl);

    return {
      url: finalUrl.href,
      title: typeof metadata?.title === "string" ? metadata.title : undefined,
      description: typeof metadata?.description === "string" ? metadata.description : undefined,
      html,
      markdown,
    };
  }

  async map(inputUrl: string, limit = 20): Promise<MappedPage[]> {
    const url = await this.validateUrl(inputUrl);
    if (!this.apiKey) throw new Error("FIRECRAWL_API_KEY is required to use the Firecrawl provider.");
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("Firecrawl map limit must be an integer between 1 and 100.");
    const response = await this.request(`${apiOrigin}/v2/map`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ url: url.href, limit, sitemap: "include", includeSubdomains: false }),
      signal: AbortSignal.timeout(30_000),
    });
    const body: unknown = await response.json().catch(() => undefined);
    if (!response.ok) throw new Error(`Firecrawl map failed with status ${response.status}.`);
    const root = asRecord(body);
    const links = Array.isArray(root?.links) ? root.links : [];
    const mapped: MappedPage[] = [];
    const seen = new Set<string>();
    for (const link of links) {
      const record = asRecord(link);
      const rawUrl = typeof link === "string" ? link : typeof record?.url === "string" ? record.url : undefined;
      if (!rawUrl) continue;
      let safeUrl: URL;
      try {
        safeUrl = await this.validateUrl(rawUrl);
      } catch {
        continue;
      }
      if (safeUrl.hostname !== url.hostname || url.protocol === "https:" && safeUrl.protocol !== "https:") continue;
      if (seen.has(safeUrl.href)) continue;
      seen.add(safeUrl.href);
      mapped.push({
        url: safeUrl.href,
        ...(typeof record?.title === "string" ? { title: record.title } : {}),
        ...(typeof record?.description === "string" ? { description: record.description } : {}),
      });
      if (mapped.length >= limit) break;
    }
    return mapped;
  }
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}
