# Next Starter

A full-stack template: Next.js 16 (App Router, Cache Components), Supabase Auth, Prisma 8 on Supabase
Postgres, tRPC 11 with TanStack Query, Tailwind 4 and shadcn/ui on Base UI. TypeScript 7, Biome, npm.

Most of these had breaking releases in 2026. Look things up before you write code:

| Library   | Where to look                                                   |
| --------- | --------------------------------------------------------------- |
| Next.js   | `node_modules/next/dist/docs/`, search `llms.txt` there         |
| Prisma 8  | the `prisma-8` skill (`npm run skills:sync` if it is missing)   |
| Supabase  | the `supabase` skill, or add `.md` to any supabase.com/docs URL |
| shadcn/ui | the `shadcn` skill, or `npx shadcn@latest docs <component>`     |
| tRPC      | https://trpc.io/llms.txt                                        |

## Commands

```bash
npm run setup            # fresh clone or worktree: installs, starts Supabase, creates the tables
npm run supabase:start   # local Supabase, needs Docker
npm run dev              # http://localhost:3000
npm run lint:fix && npm run type-check && npm test   # run after every change
npm run test:e2e         # real browser, real database. Needs local Supabase and a free port 3000
```

Emails sent by local Supabase show up at http://127.0.0.1:54324.

## Where things go

- `src/app/(main)/`: signed-in pages, each with its Server Actions in `actions.ts` next to it.
- `src/app/(auth)/`: sign-in, sign-up and password pages.
- `src/server/services/`: business logic and every database query. Returns `ServiceResult<T>`.
- `src/server/api/routers/`: tRPC procedures. Validate input, call a service, `unwrap()` the result.
- `src/lib/schemas/`: Zod schemas for everything that comes from the browser.
- `src/lib/auth/session.ts`: the only place that decides who is signed in.
- `src/prisma/contract.prisma`: tables, relations and row-level security.
- `src/env.ts`: every environment variable. Add new ones here and in `.env.example`.

`item` is the worked example. Follow it from `contract.prisma` to `src/app/(main)/dashboard/`. For
settings, passwords and deleting things for good, look at `src/app/(main)/account/`.

## Rules

**Server first**

- Load data in a Server Component that calls a service. Change data in a Server Action that calls a
  service and then `refresh()`.
- Add `"use client"` to the smallest component that needs it, and pass it only what it shows.
- Use tRPC only when a screen needs live updates, infinite scroll or a client other than this site. Wrap
  that screen in `<TRPCReactProvider>`, see [docs/architecture.md](docs/architecture.md#screens-that-need-trpc).

**Access control**

- Prisma bypasses row-level security. Every query on user data must filter by `userId`.
- Start every Server Action, and every component that loads a user's data, with `requireUser()`. Validate
  the arguments too: anyone can call an action with anything. tRPC uses `protectedProcedure`, and Route
  Handlers call `getSessionUser()`. `src/proxy.ts` only redirects, it does not protect anything.
- `getCurrentUser()` is cached and for showing who is signed in. Never decide about data with it.
- Never call `supabase.auth.getSession()` on the server: it does not verify the token.
- Row-level security still matters, because browsers can reach tables through the Supabase API. A new
  table needs `@@rls`. It stays private until a migration grants access.

**Rendering**

- Pages are static by default. Anything that reads cookies, `params`, `searchParams` or the database
  goes in a component inside `<Suspense>`, so the page around it shows immediately.
- Cache data only when it is the same for every visitor: `"use cache"` with `cacheLife()` and `cacheTag()`,
  and `updateTag()` in the action that changes it. Never put a user's own data in it. See
  [docs/architecture.md](docs/architecture.md#data-that-is-the-same-for-everyone).
- Fix "blocking route" and "unstable value" errors at the cause. `export const instant = false` only
  hides them.

**Database changes**

1. Edit `src/prisma/contract.prisma`.
2. `npm run db:emit`, then `npm run db:plan -- --name <change>`. When you drop or rename a table or column,
   add `--delete Item` or `--rename Item:Task`. Without it the command refuses.
3. Read the new `migrations/app/<dir>/migration.ts`. For SQL the contract can't express (grants,
   triggers), add a `rawSql` step, then run the file with `node`. A new table needs its grants, see
   [docs/architecture.md](docs/architecture.md#a-new-table).
4. `npm run db:migrate`, then commit the contract, `contract.json`, `contract.d.ts` and `migrations/`.

Never edit `ops.json`, `contract.json`, `contract.d.ts`, or a migration that is already deployed. Never
change the schema through the Supabase dashboard or the Supabase MCP server.

**UI**

- Add components with `npx shadcn@latest add <name>`. They use Base UI, so it is `render`, not `asChild`.
- Use `ButtonLink` for links that look like buttons, and `TextLink` for links in a sentence.

More background: [docs/architecture.md](docs/architecture.md). Going live:
[docs/deployment.md](docs/deployment.md).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
