# ext.competer.xyz: the C4br panel

The CompeteR module that drives the C4br browser extension. Built like CompeteR-TG: its own
container, CompeteR-2's login (the session cookie is shared on `.competer.xyz`), and its own
`ext_` tables in CompeteR-2's Supabase project. Next.js 14, Mantine 7, SWR, zod.

```bash
npm install
npm run dev        # http://localhost:3000; without NEXT_PUBLIC_COMPETER_URL, only /extension works signed out
npm test && npm run typecheck && npm run lint && npm run build
```

## Pages and routes

| Path | What | Who |
|---|---|---|
| `/extension` | Finds the extension in this browser, connects (its consent window), shows the session and allowed sites; signed in: **Save my sites** / **Restore** / **Forget** (`ext_user_sites`) | anyone |
| `/dashboard` | Overview | signed in |
| `/channels` | **Your channels** (`ext_channels`: subreddits, forums, directories with tone, notes and optional limits handed to the extension with `rules.set`), **Pick from curated**, **Propose a site** / **Post removed?**, your proposals; then X, Reddit and Bluesky writing style (CompeteR-2's `channel_settings`, CompeteR-2 #100) | signed in |
| `/actions/new?kind=priority\|seed&id=…` | "Promote this post" from CompeteR-2: the post, and per channel a copy button and the site's compose page (CompeteR-2 #101). Drafting per channel comes with #6 | signed in |
| `/admin/site-policy` | The live site policy: entries and their change history | `ADMIN_EMAILS` |
| `/admin/destinations` | Curated places to post; active ones are shown to users and published as `recommended`. Each change goes into the site-policy history (the version grows) | `ADMIN_EMAILS` |
| `/admin/proposals` | Approve or reject users' proposals; approving "add this site" can list it as a destination | `ADMIN_EMAILS` |
| `/api/public/site-policy` | What the extension fetches every 48 hours: tighten-only, no user data | public |
| `/api/admin/site-policy[/id]` | Create, update, delete entries; every change records who, when and why | `ADMIN_EMAILS` |
| `/api/channels` | GET/PUT the user's X, Reddit and Bluesky rows; LinkedIn is refused | signed in |
| `/api/outbound[/id]`, `/api/destinations`, `/api/proposals`, `/api/sites` | The user's channels, active destinations, own proposals, saved sites (all RLS, the user's own session) | signed in |
| `/api/admin/destinations[/id]`, `/api/admin/proposals[/id]` | Destinations CRUD; proposal decisions | `ADMIN_EMAILS` |
| `/api/posts/[kind]/[id]` | The text of the user's own post priority or saved draft (RLS) | signed in |
| `/api/health` | Which runtime settings are present (never their values) | public |

| File | What |
|---|---|
| `src/lib/c4br/client.ts` | Talks to the extension through its gateway (`postMessage`, replies paired by id) |
| `src/lib/outbound/` | Inputs for channels, destinations, proposals and saved sites; the caps handed to the extension and the `recommended` list (tests use the extension's own parsers) |
| `src/lib/site-policy/` | Input validation and the public document; a test parses it with the extension's own parser |
| `src/middleware.ts`, `src/lib/supabase/*`, `src/lib/auth/*`, `src/components/layout/*` | Copied from CompeteR-TG (headers say so) |

## Deploy

See [../deploy/README.md](../deploy/README.md): the values to collect, the order, and the
`ext_panel` service in CompeteR-2's production compose. The image is `l1toshareip/c4br`
(private), published by `.github/workflows/panel-image.yml`.
