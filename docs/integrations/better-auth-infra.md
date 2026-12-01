# Better Auth Infrastructure

`@better-auth/infra@0.4.31` is installed in the auth workspace. The app now runs its own Better Auth server backed by Codeport's Neon PostgreSQL database through Drizzle.

The global `better-auth` MCP connection is the official documentation MCP at `https://mcp.better-auth.com/mcp`. It searches and returns documentation; it does not modify a Better Auth account or configure a production instance remotely.

Infrastructure plugins such as `dash()` are not enabled yet. The API key pasted into chat is not stored in source or `.env`; rotate it before using it and then store the replacement in local environment configuration. Enable plugins only after checking the current version's docs and verifying the key is accepted.

The app has email/password sign-up and sign-in. OAuth providers, email verification, and password-reset delivery remain unconfigured. Keep provider credentials server-side.
