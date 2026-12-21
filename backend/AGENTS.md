# AGENTS.md

NestJS 12 API with Supabase as the database, deployed to Cloudflare Workers. Commands and layout are in README.md.

This NestJS version is likely newer than what you know. https://docs.nestjs.com/llms.txt indexes the docs. The skills in `.claude/skills` and `.agents/skills` cover common mistakes; update them with `npx @nestjs/skills add --agent all`.

## Must also work on Workers

- There are two entry points: `src/main.ts` (Node) and `src/worker.ts` (Workers). Put shared setup in `src/setup-app.ts`.
- Nest boots in the Worker's global scope, where network calls, timers and random values are not allowed. Do not do I/O in constructors, `onModuleInit` or provider factories.
- No files from disk at run time, no in-memory state that must outlive a request, no background timers.
- After adding a dependency, run `npx wrangler deploy --dry-run` and `npm run dev:worker`. If the bundler cannot resolve an optional Nest package, alias it to `worker-missing-package.js` in `wrangler.jsonc`; if you install one that is aliased there, remove its alias.

## Conventions

- Imports are ESM and end in `.js`. Tests use Vitest. Never `import type` a class that Nest injects.
- Throw `AppException` with a stable `code` for errors the client should handle. The message says what is wrong and what to do next, because an LLM reads it too.
- Supabase does not throw by default: end queries with `.throwOnError()`.
- supabase-js has no transactions. A write that touches several rows or tables together goes in a Postgres function called with `.rpc()`.
- New tables: enable RLS, revoke from `anon` and `authenticated`, grant to `service_role`. Only the backend talks to the database.
- Never edit a migration that has been pushed; add a new one. Run `npm run db:types` after a schema change.
