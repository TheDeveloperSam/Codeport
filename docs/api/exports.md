# Asynchronous exports

The API accepts a validated Universal IR project, saves an export and job record, and queues `codeport/export.created` with Inngest. It returns HTTP 202 with the export and job IDs. The current worker supports `static-html`, `vite`, `react`, `astro`, `vue-vite`, `nextjs`, `nuxt`, `react-router`, `svelte`, and `angular`; it generates a ZIP and stores it in the private Neon Object Storage bucket.

## Create an export

`POST /v1/exports` requires a Better Auth session or an API key with `exports:write`.

```json
{
  "target": "static-html",
  "project": { "irVersion": "1.0", "id": "...", "name": "..." },
  "options": { "assetMode": "cdn" }
}
```

The project must satisfy the full Universal IR schema. `projectId` is optional; when supplied, it must belong to the authenticated user.

## Poll status

`GET /v1/exports/{exportId}` returns the export state and most recent job state. Status values include `queued`, `processing`, `completed`, and `failed`.

## Download

`GET /v1/exports/{exportId}/download` returns a five-minute signed URL after completion. The URL grants temporary read access to that single archive. Do not log or persist it.

## Runtime requirements and current limits

- `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` are required for hosted Inngest. For local development, run the Inngest dev server and set `INNGEST_DEV=1`.
- `neon deploy` must provision `codeport-exports` and put the S3-compatible Neon Object Storage credentials into the local environment before export execution can finish.
- The worker stores the submitted Universal IR in the Neon export record. Avoid very large IR payloads; moving source payloads to object storage is a follow-up.
- `static-html`, `vite`, `react`, `astro`, `vue-vite`, `nextjs`, `nuxt`, `react-router`, `svelte`, and `angular` targets with CDN asset mode are supported today. Requests using an unsupported target or asset mode are rejected before a job is queued.
