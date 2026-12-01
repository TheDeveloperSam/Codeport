import { afterAll, describe, expect, it } from "vitest";
import { app } from "./index";

describe("Codeport API foundation", () => {
  afterAll(async () => app.close());

  it("exposes a health check and OpenAPI UI", async () => {
    const health = await app.inject({ method: "GET", url: "/health" });
    expect(health.statusCode).toBe(200);
    expect(health.json()).toEqual({ ok: true, service: "codeport-api" });

    const docs = await app.inject({ method: "GET", url: "/docs/" });
    expect(docs.statusCode).toBe(200);
  });

  it("lists the agreed export targets through the versioned API", async () => {
    const response = await app.inject({ method: "GET", url: "/v1/frameworks" });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.targets).toHaveLength(10);
    expect(body.targets[6].id).toBe("react-router");
    expect(body.targets[9].id).toBe("static-html");
  });

  it("reports only implemented generators separately from planned targets", async () => {
    const response = await app.inject({ method: "GET", url: "/v1/generators" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      generators: [
        { target: "static-html", assetModes: ["cdn"], delivery: "file-set" },
        { target: "vite", assetModes: ["cdn"], delivery: "project" },
        { target: "react", assetModes: ["cdn"], delivery: "project" },
        { target: "astro", assetModes: ["cdn"], delivery: "project" },
        { target: "vue-vite", assetModes: ["cdn"], delivery: "project" },
        { target: "nextjs", assetModes: ["cdn"], delivery: "project" },
        { target: "nuxt", assetModes: ["cdn"], delivery: "project" },
        { target: "react-router", assetModes: ["cdn"], delivery: "project" },
        { target: "svelte", assetModes: ["cdn"], delivery: "project" },
        { target: "angular", assetModes: ["cdn"], delivery: "project" },
      ],
    });
  });

  it("requires export permission before invoking a generator", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/v1/generations",
      payload: {
        target: "static-html",
        project: {
          irVersion: "1.0",
          id: "test-project",
          name: "Test project",
          source: { platform: "test", extractedAt: "2026-11-30T12:00:00.000Z" },
          pages: [
            {
              id: "home",
              route: "/",
              root: {
                id: "root",
                kind: "element",
                tag: "main",
                attributes: {},
                responsive: [],
                interactions: [],
                fieldProvenance: {},
                sourceMetadata: {},
                children: [],
              },
              provenance: { origin: "user-authored" },
            },
          ],
          provenance: { origin: "user-authored" },
        },
      },
    });
    expect(response.statusCode).toBe(401);
  });

  it("requires export permission to analyze a Universal IR project", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/v1/validation",
      payload: { project: { irVersion: "1.0" } },
    });
    expect(response.statusCode).toBe(401);
  });

  it("requires export permission before creating an asynchronous export", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/v1/exports",
      payload: {
        target: "static-html",
        project: {
          irVersion: "1.0",
          id: "test-project",
          name: "Test project",
          source: { platform: "test", extractedAt: "2026-11-30T12:00:00.000Z" },
          pages: [
            {
              id: "home",
              route: "/",
              root: {
                id: "root",
                kind: "element",
                tag: "main",
                attributes: {},
                responsive: [],
                interactions: [],
                fieldProvenance: {},
                sourceMetadata: {},
                children: [],
              },
              provenance: { origin: "user-authored" },
            },
          ],
          provenance: { origin: "user-authored" },
        },
      },
    });
    expect(response.statusCode).toBe(401);
  });

  it("requires an authenticated owner to read an export status or download", async () => {
    const [status, download] = await Promise.all([
      app.inject({
        method: "GET",
        url: "/v1/exports/00000000-0000-4000-8000-000000000000",
      }),
      app.inject({
        method: "GET",
        url: "/v1/exports/00000000-0000-4000-8000-000000000000/download",
      }),
    ]);
    expect(status.statusCode).toBe(401);
    expect(download.statusCode).toBe(401);
  });

  it("requires a Codeport account session to manage API keys", async () => {
    const [list, create, revoke] = await Promise.all([
      app.inject({ method: "GET", url: "/v1/api-keys" }),
      app.inject({
        method: "POST",
        url: "/v1/api-keys",
        payload: { name: "test" },
      }),
      app.inject({
        method: "DELETE",
        url: "/v1/api-keys/00000000-0000-4000-8000-000000000000",
      }),
    ]);

    expect(list.statusCode).toBe(401);
    expect(create.statusCode).toBe(401);
    expect(revoke.statusCode).toBe(401);
  });

  it("requires a Codeport account session to read or create projects", async () => {
    const [list, create] = await Promise.all([
      app.inject({ method: "GET", url: "/v1/projects" }),
      app.inject({
        method: "POST",
        url: "/v1/projects",
        payload: { name: "private" },
      }),
    ]);

    expect(list.statusCode).toBe(401);
    expect(create.statusCode).toBe(401);
  });

  it("requires a Codeport account session before inspecting or crawling a source URL", async () => {
    const [inspect, crawl] = await Promise.all([app.inject({
      method: "POST",
      url: "/v1/sources/inspect",
      payload: { url: "https://example.com" },
    }), app.inject({ method: "POST", url: "/v1/sources/crawl", payload: { url: "https://example.com" } })]);
    expect(inspect.statusCode).toBe(401);
    expect(crawl.statusCode).toBe(401);
  });

  it("requires a Codeport account session before analyzing styles", async () => {
    const response = await app.inject({ method: "POST", url: "/v1/styles/analyze", payload: { styles: [{ css: ":root { --brand: red }" }] } });
    expect(response.statusCode).toBe(401);
  });

  it("requires a Codeport account session before analyzing assets", async () => {
    const response = await app.inject({ method: "POST", url: "/v1/assets/analyze", payload: { dataBase64: Buffer.from("image").toString("base64") } });
    expect(response.statusCode).toBe(401);
  });

  it("requires a Codeport account session before inferring components", async () => {
    const response = await app.inject({ method: "POST", url: "/v1/components/infer", payload: { project: { irVersion: "1.0" } } });
    expect(response.statusCode).toBe(401);
  });
});
