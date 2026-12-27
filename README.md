# Next Starter

A Next.js template with sign-in, a database, a type-safe API and UI components already working
together. It includes one small example feature, a to-do list, that shows how the pieces connect.

It is server-first: pages load their data on the server, and forms work before JavaScript arrives. tRPC
is ready for the screens that need more.

| Part      | What it uses                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------- |
| Framework | [Next.js 16](https://nextjs.org) with Cache Components and Partial Prefetching, React 19                       |
| Sign-in   | [Supabase Auth](https://supabase.com/docs/guides/auth), email and password                                     |
| Database  | [Prisma 8](https://www.prisma.io/docs) on Supabase Postgres                                                    |
| API       | [tRPC 11](https://trpc.io) with [TanStack Query 5](https://tanstack.com/query)                                 |
| UI        | [Tailwind CSS 4](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) on Base UI, dark mode            |
| Checks    | TypeScript 7, [Biome](https://biomejs.dev), [Vitest](https://vitest.dev), [Playwright](https://playwright.dev) |

## Get started

You need [Docker](https://docs.docker.com/get-docker/) running and Node.js 26. Node 24.15 or later and
22.22.2 or later work too. You don't need a Supabase account until you deploy.

1. Click **Use this template** on GitHub, clone your new repository, then install:

   ```bash
   npm install
   npm run skills:sync
   ```

2. Start Supabase on your computer. The first time downloads a few images.

   ```bash
   npm run supabase:start
   ```

3. Create your settings file, then paste in the publishable key and the secret key that the last
   command printed. `npx supabase status` prints them again.

   ```bash
   cp .env.example .env.local
   ```

4. Create the tables and start the app:

   ```bash
   npm run db:migrate
   npm run dev
   ```

Open http://localhost:3000 and sign up with any address. The email doesn't leave your computer: open it
at http://127.0.0.1:54324 and follow the link to choose a password.

### Make it yours

- Change `name` in `package.json` and `project_id` in `supabase/config.jsonc`. Two projects with the
  same `project_id` share one local database.
- Replace "Next Starter" in `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/(main)/layout.tsx` and
  `AGENTS.md`.
- Build your first feature by copying `item`, the example. When you no longer need it, delete it.

Running several projects at once? Give each its own ports in `supabase/config.jsonc` and `.env.local`.

## Commands

| Command                                           | What it does                                                                                            |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                     | Starts the app for development                                                                          |
| `npm run build`, `npm start`                      | Builds and runs the production version                                                                  |
| `npm run lint`, `npm run lint:fix`                | Checks code style, or fixes it                                                                          |
| `npm run type-check`                              | Checks types                                                                                            |
| `npm test`                                        | Runs the unit tests                                                                                     |
| `npm run test:e2e`                                | Runs the app in a real browser against local Supabase. Run `npx playwright install chromium` once first |
| `npm run supabase:start`, `npm run supabase:stop` | Starts or stops local Supabase                                                                          |
| `npm run db:emit`                                 | Updates the generated types after you edit `contract.prisma`                                            |
| `npm run db:plan -- --name <change>`              | Writes a migration for your edits                                                                       |
| `npm run db:migrate`                              | Applies migrations                                                                                      |
| `npm run db:verify`                               | Checks that the database matches the code                                                               |
| `npm run db:studio`                               | Opens a database browser                                                                                |
| `npm run skills:sync`                             | Copies Prisma's agent skills out of `node_modules`. Run it after updating Prisma                        |

## Change the database

1. Edit `src/prisma/contract.prisma`.
2. Run `npm run db:emit`, then `npm run db:plan -- --name add-projects`.
3. Read the new file in `migrations/app/`.
4. Run `npm run db:migrate` and commit everything that changed.

**Prisma skips row-level security.** It connects as the owner of the tables, so the policies in
`contract.prisma` don't limit it. They protect the Supabase API that browsers can reach. In your own
server code, filter every query by the user's id, like `src/server/services/item-service.ts` does.

Browsers can't reach a new table until you allow it. If you want them to, add `@@rls` and a policy in
`contract.prisma`, copy the grants step from the `init` migration into yours, and run that file with `node`.

## Working with AI agents

The template is set up for Claude Code and Codex. Other tools that read `AGENTS.md` get the project
rules too.

- **`AGENTS.md`** has the project's rules and tells agents where the current docs are. Next.js
  maintains the marked blocks at the end. `CLAUDE.md` imports the same file.
- **MCP servers** are in `.mcp.json` for Claude Code and `.codex/config.toml` for Codex. Both tools ask
  before they use them.
  - `next-devtools` reads errors and routes from the running dev server.
  - `shadcn` finds and adds components.
  - `supabase` works on your local database only. To use a hosted project, see
    [the deployment guide](docs/deployment.md#let-an-agent-use-the-hosted-project).
- **Skills** are in `.agents/skills/`, with links in `.claude/skills/`. They come from Vercel, Supabase
  and shadcn. Update them with `npx skills update`, and read the changes before you commit: agents
  follow these files. The shadcn skill lets Claude Code run `npx shadcn@latest` without asking.

## More

- [How it works](docs/architecture.md): sign-in, data access, rendering, errors and tests.
- [Going live](docs/deployment.md): hosted Supabase, Vercel and a checklist.
