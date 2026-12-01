import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { FirecrawlProvider, parseSourceHtml, SourceUrlError, validatePublicSourceUrl, websitePagesToUniversalIr } from "@codeport/source-adapters";
import { universalProjectSchema } from "@codeport/universal-ir";
import { websiteToUniversalIr } from "@codeport/source-adapters";
import { requireCodeportAccess } from "../auth/user-session";

const inspectRequest = z.object({ url: z.string().url().max(2048) });
const errorResponse = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
const inspectResponse = z.object({
  project: universalProjectSchema,
  markdown: z.string(),
});
const crawlRequest = z.object({ url: z.string().url().max(2048), maxPages: z.number().int().min(1).max(10).default(5) });
const crawlResponse = z.object({ project: universalProjectSchema, pages: z.array(z.object({ url: z.string().url(), markdown: z.string() })), warnings: z.array(z.string()) });
const toFastifySchema = (schema: z.ZodType) => z.toJSONSchema(schema, { target: "draft-7" });

function representableRoute(url: URL) {
  try {
    return url.pathname.split("/").filter(Boolean).every((segment) => /^[\p{L}\p{N}_-]+$/u.test(decodeURIComponent(segment)));
  } catch {
    return false;
  }
}

export const sourceRoutes: FastifyPluginAsync = async (app) => {
  app.post("/v1/sources/crawl", {
    schema: {
      tags: ["sources"],
      security: [{ codeportBearer: [] }],
      body: toFastifySchema(crawlRequest),
      response: {
        200: toFastifySchema(crawlResponse),
        400: toFastifySchema(errorResponse),
        401: toFastifySchema(errorResponse),
        502: toFastifySchema(errorResponse),
        503: toFastifySchema(errorResponse),
      },
    },
  }, async (request, reply) => {
    const ownerId = await requireCodeportAccess(request, reply, "sources:inspect");
    if (!ownerId) return reply;
    const parsed = crawlRequest.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: { code: "invalid_request", message: "Provide a public HTTP or HTTPS URL and maxPages between 1 and 10." } });
    if (!process.env.FIRECRAWL_API_KEY) return reply.code(503).send({ error: { code: "source_provider_unavailable", message: "Source crawling is not configured." } });

    try {
      const rootUrl = await validatePublicSourceUrl(parsed.data.url);
      const provider = new FirecrawlProvider();
      const mapped = await provider.map(rootUrl.href, parsed.data.maxPages * 3);
      const candidateUrls = [rootUrl.href, ...mapped.map((page) => page.url)];
      const routes = new Set<string>();
      const urls: string[] = [];
      for (const value of candidateUrls) {
        let url: URL;
        try {
          url = await validatePublicSourceUrl(value);
        } catch {
          continue;
        }
        if (url.hostname !== rootUrl.hostname) continue;
        if (rootUrl.protocol === "https:" && url.protocol !== "https:") continue;
        if (!representableRoute(url)) continue;
        const route = url.pathname.split("/").filter(Boolean).join("/");
        const key = route ? `/${route}` : "/";
        if (routes.has(key)) continue;
        routes.add(key);
        urls.push(url.href);
        if (urls.length >= parsed.data.maxPages) break;
      }

      const pages: Array<{ url: string; markdown: string; document: ReturnType<typeof parseSourceHtml> } | undefined> = [];
      const warnings: string[] = [];
      let nextIndex = 0;
      const worker = async () => {
        while (true) {
          const index = nextIndex++;
          if (index >= urls.length) return;
          const pageUrl = urls[index]!;
          try {
            const scraped = await provider.scrape(pageUrl);
            pages[index] = { url: scraped.url, markdown: scraped.markdown, document: parseSourceHtml(scraped.html, scraped.url) };
          } catch {
            warnings.push("One or more discovered pages could not be fetched or normalized.");
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(3, urls.length) }, worker));
      const successful = pages.filter((page): page is { url: string; markdown: string; document: ReturnType<typeof parseSourceHtml> } => page !== undefined);
      if (!successful.length) return reply.code(502).send({ error: { code: "source_crawl_failed", message: "No discovered pages could be inspected." } });
      const merged = websitePagesToUniversalIr(successful.map((page) => page.document), rootUrl.href);
      return {
        project: merged.project,
        pages: successful.map(({ url, markdown }) => ({ url, markdown })),
        warnings: [...new Set([...warnings, ...merged.warnings])],
      };
    } catch (error) {
      if (error instanceof SourceUrlError) return reply.code(400).send({ error: { code: "invalid_source_url", message: error.message } });
      return reply.code(502).send({ error: { code: "source_crawl_failed", message: "The source pages could not be discovered or inspected." } });
    }
  });

  app.post("/v1/sources/inspect", {
    schema: {
      tags: ["sources"],
      security: [{ codeportBearer: [] }],
      body: toFastifySchema(inspectRequest),
      response: {
        200: toFastifySchema(inspectResponse),
        400: toFastifySchema(errorResponse),
        401: toFastifySchema(errorResponse),
        502: toFastifySchema(errorResponse),
        503: toFastifySchema(errorResponse),
      },
    },
  }, async (request, reply) => {
    const ownerId = await requireCodeportAccess(request, reply, "sources:inspect");
    if (!ownerId) return reply;
    const parsed = inspectRequest.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: { code: "invalid_request", message: "Provide a valid public HTTP or HTTPS URL." } });
    if (!process.env.FIRECRAWL_API_KEY) {
      return reply.code(503).send({ error: { code: "source_provider_unavailable", message: "Source inspection is not configured." } });
    }

    try {
      const url = await validatePublicSourceUrl(parsed.data.url);
      const page = await new FirecrawlProvider().scrape(url.href);
      const structure = parseSourceHtml(page.html, page.url);
      const project = websiteToUniversalIr({
        ...structure,
        title: page.title ?? structure.title,
        description: page.description ?? structure.description,
      });
      return {
        project,
        markdown: page.markdown,
      };
    } catch (error) {
      if (error instanceof SourceUrlError) {
        return reply.code(400).send({ error: { code: "invalid_source_url", message: error.message } });
      }
      return reply.code(502).send({ error: { code: "source_inspection_failed", message: "The source could not be inspected." } });
    }
  });
};
