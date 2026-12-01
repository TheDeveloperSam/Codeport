# Codeport MCP server

The first Codeport MCP server runs over local STDIO and calls the Codeport API through `@codeport/sdk`. It does not connect to Postgres or call providers directly.

Set `CODEPORT_API_URL` and a scoped `CODEPORT_API_KEY` in the MCP host's server environment, then launch `bun run packages/mcp/src/index.ts` from the monorepo root. The API key remains in the host environment and is not stored by the server.

Tools currently available: `list_export_targets`, `list_projects`, `create_project`, `inspect_source`, `crawl_source`, `analyze_styles`, `validate_project`, `create_export`, `get_export_status`, and `get_export_download`. Export, source inspection, style analysis, and validation tools call the API; they do not perform conversion or crawling in the MCP server. Hosted Streamable HTTP transport, OAuth onboarding, project history, cancellation, and usage tools are future work.
