# Source inspection

`POST /v1/sources/inspect` validates a public website URL, uses Firecrawl v2 to retrieve its main content as Markdown and HTML, parses the HTML with Cheerio, and normalizes a single page into Universal IR. It requires a Better Auth browser session or an API key scoped to `sources:inspect`, plus `FIRECRAWL_API_KEY`.

The URL validator accepts HTTP(S) on standard web ports, rejects embedded credentials, local/reserved IP ranges, local hostnames, and hostnames whose DNS results include any non-public address. The Firecrawl client has a 45-second request timeout, a 3 MB Markdown limit and a 5 MB HTML limit. It revalidates Firecrawl's reported source URL before normalization.

The normalizer captures the source DOM hierarchy, text, safe attributes, image/video/audio references, stylesheets, forms, navigation and provenance. It does not yet fetch linked stylesheets, compute responsive styles, infer reusable components, or generate target code. Firecrawl's API key is not present in this workspace's environment, so source endpoints currently return 503 until it is configured. The connected Firecrawl MCP is an agent tool and does not supply a runtime API key to the Codeport API.

## Bounded multi-page crawl

`POST /v1/sources/crawl` maps a public site with Firecrawl v2, scrapes up to `maxPages` pages on the same hostname, and combines them into one multi-page Universal IR project. The request body accepts `url` and optional `maxPages` (default 5, maximum 10). Query strings and fragments do not create duplicate routes. Routes with unsafe or unrepresentable path segments are skipped; pages that fail to scrape produce a generic warning while successful pages are retained. The endpoint runs up to three page fetches at once and requires the same `sources:inspect` permission and `FIRECRAWL_API_KEY` as single-page inspection.

```json
{
  "url": "https://example.com",
  "maxPages": 5
}
```

The response contains `project` (multi-page Universal IR), `pages` (the inspected URLs and Markdown), and `warnings`. Firecrawl map and scrape calls are bounded, but this endpoint is synchronous; durable crawl jobs, explicit provider quota accounting and retry controls remain future work.
