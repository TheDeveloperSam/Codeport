# Authentication setup checkpoint

Codeport uses app-owned Better Auth with Neon PostgreSQL + Drizzle. Neon Auth is not used by the Codeport application. This does not disable or delete the separate Neon Auth service or accounts in the hosted Neon project.

## Implemented locally

- Better Auth 1.7 with the Drizzle PostgreSQL adapter, using the shared `user`, `session`, `account`, and `verification` tables in `packages/database/src/schema.ts`.
- Email/password signup and sign-in are mounted in the Next.js auth route and backed by the same Better Auth instance used by API session checks.
- Browser API-key management sends the Better Auth session cookie to the API. Public API access supports scoped `cp_live_` keys.
- OAuth is deferred. Email verification and password-reset email are not enabled because Codeport does not yet have a configured email sender. The corresponding pages state this instead of pretending to send mail.
- The Better Auth schema migration in `packages/database/drizzle/20261130213955_thick_sharon_ventura` has been applied to the `codeport` database.
- A real email/password signup and signed-in current-user readback both returned success. The temporary test account was then removed, so no test account remains.

## Remaining account work

- Configure email delivery before enabling verification or password-reset delivery; configure a verified production origin before deployment.
- Google, GitHub, Figma and Framer integrations need to be implemented with their correct provider/API authorization flows when that stage begins. Framer plugin OAuth and Framer Server API key authentication are distinct.
- Neon Auth accounts and passwords are separate and have not been copied.
- `@better-auth/infra` remains installed but is not configured. The previously pasted Infrastructure API key is not in the repository or local environment.

## Better Auth MCP

The global Codex MCP entry is configured at `https://mcp.better-auth.com/mcp`. It provides Better Auth documentation lookup; it does not directly edit the user's Better Auth account, project, or production configuration. Implementations still happen in this repository.
