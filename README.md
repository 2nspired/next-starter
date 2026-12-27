# Next Starter

A Next.js template with sign-in, a database, a type-safe API and UI components already working
together. It includes one small example feature, a to-do list, that shows how the pieces connect.

It is server-first: pages load their data on the server, and forms work before JavaScript arrives. tRPC
is ready for the screens that need more.

| Part      | What it uses                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------- |
| Framework | [Next.js 16](https://nextjs.org) with Cache Components and Partial Prefetching, React 19                       |
| Sign-in   | [Supabase Auth](https://supabase.com/docs/guides/auth), email and password, with an account page               |
| Database  | [Prisma 8](https://www.prisma.io/docs) on Supabase Postgres                                                    |
| API       | [tRPC 11](https://trpc.io) with [TanStack Query 5](https://tanstack.com/query)                                 |
| UI        | [Tailwind CSS 4](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) on Base UI, dark mode            |
| Checks    | TypeScript 7, [Biome](https://biomejs.dev), [Vitest](https://vitest.dev), [Playwright](https://playwright.dev) |

## Get started

You need [Docker](https://docs.docker.com/get-docker/) running and Node.js 26. Node 24.15 or later and
22.22.2 or later work too. You don't need a Supabase account until you deploy.

1. Click **Use this template** on GitHub and clone your new repository. Or use the GitHub CLI:

   ```bash
   gh repo create my-app --template 2nspired/next-starter --private --clone
   cd my-app
   ```

2. Set it up with the name you want, then start it:

   ```bash
   npm run setup my-app
   npm run dev
   ```

Setup puts the name in place, installs the packages, starts Supabase on your computer, writes
`.env.local` and creates the tables. The first time also downloads a few images. If it stops, fix what
it says and run it again.

Open http://localhost:3000 and sign up with any address. The email doesn't leave your computer: open it
at http://127.0.0.1:54324 and follow the link to choose a password.

### Make it yours

- Write your own introduction in this file and at the top of `AGENTS.md`, and change `description` in
  `src/app/layout.tsx`.
- Build your first feature by copying `item`, the example. When you no longer need it, delete it.
- `LICENSE` lets anyone reuse the code. If that isn't what you want for your project, change it, and the
  `license` in `package.json` too.

### Good to know

**Joining a project, or in a new worktree?** Run `npm run setup` without a name.

**Several projects at once?** They all use the same ports, so stop one before you start the next, with
`npm run supabase:stop` in its folder. To run them side by side, give each its own ports in
`supabase/config.jsonc` and use the same ones in `.env.example` and `.env.local`. Commit the first two, so
that new clones and worktrees don't end up in another project's database.

## Commands

| Command                                           | What it does                                                                                            |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `npm run setup`                                   | Gets a fresh copy ready to run. With a name, it also names the project                                  |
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
2. Run `npm run db:emit`, then `npm run db:plan -- --name add-projects`. When you drop or rename something,
   add `--delete Item` or `--rename Item:Task`.
3. Read the new file in `migrations/app/`.
4. Run `npm run db:migrate` and commit everything that changed.

**Prisma skips row-level security.** It connects as the owner of the tables, so the policies in
`contract.prisma` don't limit it. They protect the Supabase API that browsers can reach. In your own
server code, filter every query by the user's id, like `src/server/services/item-service.ts` does.

Browsers can't reach a new table until you allow it, and neither can the tests. See
[A new table](docs/architecture.md#a-new-table).

## On GitHub

Every pull request runs lint, types, unit tests and browser tests, see `.github/workflows/checks.yml`.
To block merging while one fails, require the checks **Code** and **Browser** in the branch rules.

Dependabot opens a pull request each week with new package versions. Major versions come separately.

## Working with AI agents

This project is set up for Claude Code and Codex. Other tools that read `AGENTS.md` get the project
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

## License

[MIT](LICENSE)
