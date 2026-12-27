# Supabase

Settings for local Supabase, plus the emails it sends.

- `config.jsonc`: ports, sign-up and password rules. Hosted projects don't read this file, so make
  the same changes there. See [docs/deployment.md](../docs/deployment.md).
- `templates/`: the emails for signing up, signing in, and resetting or changing a password.

Database changes don't go here. Prisma owns the schema: see `src/prisma/contract.prisma` and
`migrations/`.
