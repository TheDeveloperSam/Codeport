# Codeport

Codeport is a design-to-code API and developer platform. Its central API owns source adapters, Universal IR, framework generation, validation, jobs and export delivery. SDK, CLI, MCP and editor integrations use that API rather than implementing conversion independently.

## Repository map

| Path | Responsibility |
| --- | --- |
| `apps/api` | Fastify REST API and OpenAPI |
| `apps/web` | Minimal Next.js app with local app-owned Better Auth and API-key scaffolding; production auth setup and expanded UI are deferred until after GitHub publication and Netlify deployment |
| `apps/vscode` | VS Code extension client for API-key setup, generator discovery, website inspection, and Universal IR validation |
| `packages/database` | Drizzle schema and connection for Codeport-owned records |
| `packages/sdk` | Hey API generated TypeScript client from the API OpenAPI schema |
| `packages/cli` | Early Codeport command line client for targets, projects, source inspection/crawling, validation and exports |
| `packages/mcp` | Local STDIO MCP server backed by the Codeport SDK/API |
| `packages/source-adapters` | Public URL security validation, Firecrawl v2 map/scrape provider, and multi-page website to Universal IR normalization |
| `packages/style-processing` | Lightning CSS-based extraction of CSS color, spacing, typography, and breakpoint tokens |
| `packages/asset-processing` | Bounded image inspection and accessible SVG optimization |
| `packages/component-processing` | Exact repeated-subtree discovery for reusable Universal IR component suggestions |
| `packages/universal-ir` | Versioned, provenance-aware platform-neutral project schema |
| `packages/generators` | Universal IR to target output; static HTML, Vite, React, Astro, Vue + Vite, Next.js, Nuxt, React Router, SvelteKit, and Angular are implemented |
| `packages/target-registry` | The ten planned export target definitions |

Codeport uses Better Auth directly for identity, backed by tables in the `codeport` Neon PostgreSQL database through Drizzle. Neon Auth is not used by the Codeport application. Existing Neon Auth accounts are separate and have not been migrated. The `codeport` database also stores projects, API keys, exports and jobs.

The API currently provides health checks, discovery of all ten planned targets and implemented generators, Better Auth/API-key protected project and API-key routes, protected single-page inspection and bounded same-host crawling, CSS token analysis, image metadata/SVG optimization, repeated-component inference, Universal IR validation and analysis, ten generators, and asynchronous exports. Async exports use Inngest and Neon Object Storage. See [API key management](docs/api/api-keys.md), [Projects API](docs/api/projects.md), [source inspection and crawling](docs/api/source-inspection.md), [style analysis](docs/api/style-analysis.md), [asset analysis](docs/api/asset-analysis.md), [component inference](docs/api/component-inference.md), [validation](docs/api/validation.md), [generation targets](docs/api/generations.md), and [async exports](docs/api/exports.md). Source operations need `FIRECRAWL_API_KEY`; hosted jobs need Inngest credentials and the Neon bucket provisioned. All ten planned generators are now implemented as initial CDN-asset exports; local asset packaging and framework-specific refinements remain in progress.

Generate the SDK's OpenAPI contract and client with `bun run sdk:generate`. Run the command line app with `bun run packages/cli/src/index.ts --help`; launch the local MCP server with `bun run --cwd packages/mcp start`. The VS Code extension is in `apps/vscode`; set `codeport.apiUrl` and run **Codeport: Configure API Key** to save its key in VS Code SecretStorage. Set `CODEPORT_API_URL` and `CODEPORT_API_KEY` for the CLI/MCP. Keep keys in host secret storage and do not commit them.

Better Auth's optional Infrastructure integration is installed but not configured; production auth work is deferred. Neon Object Storage is selected for files, with its bucket declared in `neon.ts` pending `neon deploy`. Netlify is the selected first edge-protection option; account-level rules are not configured. Historical Cloudflare readiness findings remain in [Cloudflare readiness](docs/integrations/cloudflare-readiness.md).

## Development

```bash
bun install
bun run dev
bun run typecheck
bun run test
bun run build
```

The web app has only the account flows needed for authentication and API-key access; dashboard design remains deferred. Set `NEXT_PUBLIC_CODEPORT_API_URL` to the running API base URL. See [project decision notes](docs/decisions/project-notes.md) and [agent instructions](AGENTS.md).
