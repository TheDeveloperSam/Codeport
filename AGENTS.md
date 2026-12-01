# Codeport agent instructions

## Product boundary and priorities

- Build Codeport's API and developer tooling. Keep `apps/web` limited to its existing auth/account scaffolding; do not expand the UI or production auth setup until after the user publishes to GitHub and deploys on Netlify.
- Follow the dependency order in `docs/decisions/project-notes.md`; the API and shared conversion engine are the product core.
- Do not rebuild Frameport or Figport. Platform adapters may be added only as Codeport API capabilities, based on current official platform documentation.
- Do not build the browser extension, Penpot, or Webflow integration in this phase.
- SDK, CLI, MCP, editors, and agent integrations call the Codeport API; they must not implement a duplicate conversion engine.

## Engineering rules

- Bun is the runtime and package manager; Turborepo orchestrates the monorepo.
- Keep reusable database, auth, IR, adapters, generators, assets, jobs, storage, validation, and types in separate packages.
- Fastify REST + OpenAPI + Zod is the selected API stack. Keep route handlers modular and contracts synchronized.
- Neon PostgreSQL + Drizzle store Codeport-owned records. Use app-owned Better Auth directly; Neon Auth is not the identity provider for Codeport. Local Better Auth routes/session checks and a signup/readback are implemented and were verified, but production auth, OAuth providers, email delivery, and expanded account UI are deferred until after GitHub publication and Netlify deployment. Do not remove the existing implementation or put secrets in source, logs, or committed config.
- Use Neon Object Storage for files and exports. Its private `codeport-exports` bucket is declared in `neon.ts`; `neon deploy` is still needed to provision it. Do not use Cloudflare R2 unless the user changes direction.
- Use official current documentation before implementing integrations. Do not invent endpoints or provider capabilities.
- Preserve the difference between selected tools and research candidates in `docs/decisions/project-notes.md`.
- Do not silently add paid services, change selected providers, publish packages, or deploy paid infrastructure.
- Generated projects must be target-specific and buildable; ZIPs must not include `node_modules`.
- A feature is done only when it works, is tested, and documented. Report tests and integrations accurately.

## Drizzle setup

The Drizzle agent setup is already installed in this project. Preserve the project-scoped Drizzle skill and local Kit MCP setup. Do not replace them with global entries or rerun installers over custom files. For future changes, use the installed skill and verify the package versions in the lockfile before following version-sensitive instructions. Database migrations are application work and must be reviewed and run only as required by the feature.
