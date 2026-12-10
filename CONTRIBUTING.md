# Contributing to C4br

Thank you for looking. C4br is open source so its claims can be checked; reviews, bug reports and
questions are as welcome as code.

## Before you start

- **Bugs and ideas:** open an issue. For anything security-related, read [SECURITY.md](SECURITY.md)
  first and report it privately.
- **Bigger changes:** open an issue first. Some things are deliberately not built (the "never"
  list in [docs/USE-CASES.md](docs/USE-CASES.md#never)), and a pull request adding one of them will
  be declined however good the code is.

## The parts

| Folder | What | Checks |
|---|---|---|
| `extension/` | The browser extension (WXT, TypeScript, Manifest V3) | `npm run typecheck`, `npm test`, `npm run build` |
| `panel/` | `ext.competer.xyz` (Next.js 14, Mantine, Supabase) | `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build` |
| `supabase/` | `ext_` migrations, applied by hand | `scripts/check-migrations.sh` (needs PostgreSQL 16) |

CI runs all of them on every pull request. Node 22 (`extension/.nvmrc`).

## Rules that keep the promises true

These are reviewed on every change, because the README's promises depend on them:

1. **Websites are never trusted.** Everything arriving from a page is validated (zod) and bounded.
   The sender's origin comes from the browser, never from the message.
2. **Hostnames are parsed, never matched as text.** Use `core/policy/hostname.ts`.
3. **Limits only tighten.** A live or user rule may lower a limit or block; nothing may raise one
   above the bundled `site-policy.json`. Raising a limit is a change to that file, reviewed here.
4. **Nothing is clicked or posted** without the grade allowing it; R1 never submits.
5. **No remote code.** Only JSON data is fetched, and it is validated before use.
6. **No new permission** without updating [docs/TRANSPARENCY.md](docs/TRANSPARENCY.md),
   [PRIVACY.md](PRIVACY.md) and the store declarations.
7. **Every action is audited.**
8. **Migrations** are idempotent, `ext_`-prefixed, revoke from `anon` and `authenticated` before
   granting, and never touch CompeteR-2's objects (see the header of
   `supabase/migrations/001_ext_site_policy.sql`).

## Pull requests

- One topic per pull request, with tests for the behaviour it changes.
- Conventional commit messages (`feat:`, `fix:`, `docs:`, `test:`).
- By contributing you agree that your contribution is licensed under the GPL-3.0, like the rest of
  the project.
