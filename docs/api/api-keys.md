# API key management

The API-key endpoints are implemented by `apps/api` and persist metadata in Codeport's Postgres database through the database package. Better Auth provides account identity.

## Authentication

Management requests from the browser use the Better Auth session cookie:

```ts
const { data, error } = await neonAuthClient.token();
if (error || !data?.token) throw new Error("Sign in before managing API keys.");

const response = await fetch(`${apiBaseUrl}/v1/api-keys`, {
  headers: { Authorization: `Bearer ${data.token}` },
});
```

The API resolves the session through Better Auth and uses its user ID as the owner ID. It never accepts an owner ID from the request body. Authorization, cookies, and API-key credentials are redacted from Fastify request logs.

## Endpoints

- `POST /v1/api-keys` with `{ "name": "Laptop" }` creates a key. The response includes the raw `secret` once; save it securely. The database stores only its SHA-256 digest and a display prefix.
- `GET /v1/api-keys` lists active keys and metadata. It never returns key secrets or digests.
- `DELETE /v1/api-keys/{id}` revokes a key owned by the signed-in user. Revocation is idempotent only in effect; a missing or already-revoked key returns 404.

New keys receive `projects:read`, `projects:write`, `sources:inspect`, `exports:read`, and `exports:write` permission labels. Project and source routes accept Codeport bearer keys and enforce their respective scopes. Export permissions are reserved for the export routes, which are not implemented yet.

Use a Codeport key as a bearer token:

```sh
curl "$CODEPORT_API_URL/v1/projects" \
  -H "Authorization: Bearer $CODEPORT_API_KEY"
```

A missing required permission returns `403 insufficient_scope`; a revoked or expired key returns a generic `401`.

## Local configuration

The API needs `BETTER_AUTH_SECRET`, `DATABASE_URL_POOLED`, and the web origin in `CODEPORT_WEB_ORIGINS`. Copy the required values into a local ignored `.env` file; never commit them. `DATABASE_URL_UNPOOLED` is reserved for Drizzle migrations.
