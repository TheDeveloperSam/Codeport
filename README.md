<div align="center">
  <img src="docs/assets/codeport-mark.svg" alt="Codeport mark" width="88" height="88">
  <h1>Codeport</h1>
  <p><strong>From a source interface to a working project.</strong></p>
  <p>One API for inspecting, modeling, generating, and validating design-to-code projects.</p>
  <p>
    <a href="#quick-start">Quick start</a> ·
    <a href="#how-it-works">How it works</a> ·
    <a href="#self-hosting">Self-hosting</a> ·
    <a href="docs/api/">API reference</a>
  </p>
</div>

---

Codeport is an open-source API and developer toolkit for turning website inputs and project data into framework-specific project files. A shared API and conversion pipeline power the TypeScript SDK, CLI, local MCP server, and VS Code extension.

The project is in active development. The API and generated output are evolving, and some operations need external services to be configured. The web app is a small account and API-key surface; Codeport is built around its API and developer tools.

## Contents

- [What Codeport does](#what-codeport-does)
- [How it works](#how-it-works)
- [Repository layout](#repository-layout)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Development](#development)
- [Self-hosting](#self-hosting)
- [API and integrations](#api-and-integrations)
- [Current scope](#current-scope)
- [License](#license)

## What Codeport does

Codeport provides a common workflow for:

- Inspecting a public website and extracting its structure into a versioned, platform-neutral project model called Universal IR.
- Analyzing styles, assets, and repeated component patterns.
- Validating Universal IR and generating target-specific project files.
- Creating asynchronous exports, checking their status, and downloading completed archives.
- Accessing the same capabilities through the REST API, TypeScript SDK, CLI, local MCP server, and VS Code extension.

The API exposes current generator capabilities at `GET /v1/generators`. `GET /v1/frameworks` lists the broader target registry, which can include targets whose output is still being refined. Generated output is best treated as a starting point that may need project-specific review.

The target registry covers static HTML, Vite, React, Astro, Vue + Vite, Next.js, Nuxt, React Router, Svelte, and Angular. Output depth varies by target; current generators use CDN asset references, and local asset packaging is not available yet.

## How it works

```mermaid
flowchart LR
    Input["Website or project input"] --> Adapter["Source adapters"]
    Adapter --> IR["Universal IR"]
    IR --> Process["Analysis and validation"]
    Process --> Generator["Target generator"]
    Generator --> Export["Files or ZIP export"]

    API["Codeport REST API"] --> Adapter
    API --> Process
    API --> Generator
    SDK["TypeScript SDK"] --> API
    CLI["CLI"] --> API
    MCP["Local MCP server"] --> API
    VSCode["VS Code extension"] --> API
```

The API owns conversion behavior. Client tools call the API instead of maintaining separate conversion implementations.

## Repository layout

| Path | Purpose |
| --- | --- |
| `apps/api` | Fastify REST API and OpenAPI documentation |
| `apps/web` | Next.js account and API-key scaffolding |
| `apps/vscode` | VS Code extension client |
| `packages/universal-ir` | Versioned project model and validation schema |
| `packages/source-adapters` | URL safety, page inspection, crawling, and source normalization |
| `packages/generators` | Framework-specific project generation |
| `packages/style-processing` | CSS analysis using Lightning CSS |
| `packages/asset-processing` | Image metadata and SVG processing |
| `packages/component-processing` | Repeated component pattern inference |
| `packages/database` | PostgreSQL schema and Drizzle access |
| `packages/auth` | Shared Better Auth configuration |
| `packages/job-system` | Inngest client and export worker |
| `packages/storage` | Neon Object Storage helpers |
| `packages/sdk` | OpenAPI-derived TypeScript client |
| `packages/cli` | Codeport command-line client |
| `packages/mcp` | Local STDIO MCP server |

## Quick start

### Requirements

- Git
- [Bun 1.4.5](https://bun.com/docs/installation), the version declared by this repository
- A PostgreSQL database for authenticated API and account features

Install Bun if it is not already available:

**macOS or Linux**

```sh
curl -fsSL https://bun.com/install | bash
```

On Linux, install `unzip` first if your distribution does not include it.

**Windows PowerShell**

```powershell
powershell -c "irm bun.sh/install.ps1 | iex"
```

**Windows with Scoop**

```powershell
scoop install bun
```

Open a new terminal and confirm the installation:

```sh
bun --version
```

### Get the code

```sh
git clone https://github.com/TheDeveloperSam/Codeport.git
cd Codeport
bun install
```

Create a local environment file from the example:

**macOS or Linux**

```sh
cp .env.example .env
```

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

Edit `.env` with the database connection and Better Auth values described below. The example file contains placeholders, not working credentials.

If the database has not been migrated yet, apply the checked-in Drizzle migrations:

```sh
bun run --cwd packages/database drizzle-kit migrate
```

Start the API and web app:

```sh
bun run dev
```

The API listens on `http://localhost:4000`; its health endpoint is `/health` and the interactive OpenAPI page is `/docs`. The Next.js app listens on `http://localhost:3000`.

## Configuration

At minimum, configure the database and app-owned Better Auth before using authenticated features:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL_POOLED` or `DATABASE_URL` | PostgreSQL connection used by the API and web app |
| `DATABASE_URL_UNPOOLED` | Direct database connection used by Drizzle migrations |
| `BETTER_AUTH_SECRET` | Private signing secret for Better Auth; use a long, randomly generated value |
| `BETTER_AUTH_URL` | Better Auth server URL, such as `http://localhost:3000` |
| `NEXT_PUBLIC_BETTER_AUTH_URL` | Better Auth URL used by the web client |
| `CODEPORT_WEB_ORIGINS` | Comma-separated browser origins allowed by the API |
| `NEXT_PUBLIC_CODEPORT_API_URL` | API URL used by the web client |

Optional integrations use separate credentials:

| Variable | Used for |
| --- | --- |
| `FIRECRAWL_API_KEY` | Website mapping and scraping |
| `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | Hosted background export jobs |
| `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET` | Neon Object Storage for export archives |
| `SENTRY_DSN` | Error reporting |

Keep `.env` private. Do not put credentials in source files, issues, screenshots, or commits. The repository's `.gitignore` excludes local environment files.

## Development

The root scripts use Turborepo to run the workspace tasks:

```sh
bun run dev
bun run typecheck
bun run test
bun run build
```

Useful focused commands:

```sh
bun run --cwd apps/api typecheck
bun run --cwd apps/api test
bun run api:openapi
bun run sdk:generate
bun run packages/cli/src/index.ts --help
bun run --cwd packages/mcp start
```

The local MCP server uses STDIO. Set `CODEPORT_API_URL` and `CODEPORT_API_KEY` in the MCP host's environment before launching it. The CLI uses the same variables for protected API calls. Keep API keys in the host's secret store or environment rather than saving them in a project file.

The API reference is maintained in [`docs/api`](docs/api/). The web app's Better Auth handler is mounted at `/api/auth`.

## Self-hosting

Codeport can be run as separate API and web services. A self-hosted deployment needs:

1. A Bun runtime matching the repository's package manager version.
2. PostgreSQL and the applied migrations.
3. The API and Next.js web app deployed as separate services, with the web app configured to call the API.
4. A reverse proxy or platform routing that serves each service over HTTPS and forwards the configured public origins.
5. Provider services only for the features that use them: Firecrawl for source inspection, Inngest for hosted background jobs, and Neon Object Storage for export archives.

Set production environment variables in the hosting platform's secret manager. Configure `BETTER_AUTH_URL`, `NEXT_PUBLIC_BETTER_AUTH_URL`, `CODEPORT_WEB_ORIGINS`, and `NEXT_PUBLIC_CODEPORT_API_URL` with the deployed HTTPS origins. Use a pooled database URL for application traffic and a direct URL for migrations where the database provider supports both.

For a basic single-machine deployment, build the API and web app, then run them as separate processes:

```sh
bun run --cwd apps/api build
bun apps/api/dist/index.js
```

In a second process:

```sh
bun run --cwd apps/web build
bun run --cwd apps/web start
```

Set `PORT` for the API process if port 4000 is not available. Put both services behind an HTTPS reverse proxy and restrict database and provider credentials to the services that need them.

Local email delivery and OAuth providers are not configured in this repository yet. Configure and verify those services before relying on production account recovery or social sign-in. The repository does not currently include a Docker Compose deployment.

## API and integrations

The REST API is the primary interface. Its interactive schema is served at `/docs` when the API is running. Endpoint guides cover:

- [API keys](docs/api/api-keys.md) and [projects](docs/api/projects.md)
- [Source inspection and crawling](docs/api/source-inspection.md)
- [Styles](docs/api/style-analysis.md), [assets](docs/api/asset-analysis.md), and [component inference](docs/api/component-inference.md)
- [Universal IR validation](docs/api/validation.md)
- [Generation targets](docs/api/generations.md)
- [Asynchronous exports](docs/api/exports.md)

The source inspection and export workflows rely on external provider credentials. Check each guide for its prerequisites and current limitations.

## Current scope

Codeport is not a pixel-perfect copier and does not recover the private source files of a website. Source inspection works from content the supplied provider can access. Generated projects preserve supported structure and styling; unsupported interactions and details may be reported as warnings or need manual work.

The REST API, SDK, CLI, MCP server, generators, and account scaffolding are under active development. Check `GET /v1/generators` on the API you are using for the output capabilities available in that deployment.

## License

Codeport is released under the [MIT License](LICENSE).
