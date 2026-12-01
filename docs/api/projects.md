# Projects API

Projects are private to the Better Auth user whose ID is stored as `owner_id` in Codeport's `projects` table. Browser requests use the Better Auth session cookie; developer clients use scoped Codeport API keys.

## Endpoints

- `GET /v1/projects` lists the signed-in user's projects, newest updates first.
- `POST /v1/projects` accepts `{ "name": "My project", "description": "Optional" }` and returns the created project with status 201.
- `GET /v1/projects/{id}` returns a project only when it belongs to the signed-in user; unknown and foreign IDs both return 404.

Requests without a valid Better Auth session cookie or scoped API key return 401. Request bodies cannot set an owner ID.

The API-key authentication path, exports, jobs, integrations and full conversion pipeline are still being built; this project CRUD foundation is not a claim that those parts are complete.
