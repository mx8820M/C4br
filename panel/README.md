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
| `/extension` | Finds the extension in this browser, connects (its consent window), shows the session and allowed sites | anyone |
| `/dashboard` | Overview | signed in |
| `/channels` | X, Reddit and Bluesky settings: CompeteR-2's `channel_settings` rows, edited with the user's own session (CompeteR-2 #100) | signed in |
| `/actions/new?kind=priority\|seed&id=…` | "Promote this post" from CompeteR-2: the post, and per channel a copy button and the site's compose page (CompeteR-2 #101). Drafting per channel comes with #6 | signed in |
| `/admin/site-policy` | The live site policy: entries and their change history | `ADMIN_EMAILS` |
| `/api/public/site-policy` | What the extension fetches every 48 hours: tighten-only, no user data | public |
| `/api/admin/site-policy[/id]` | Create, update, delete entries; every change records who, when and why | `ADMIN_EMAILS` |
| `/api/channels` | GET/PUT the user's X, Reddit and Bluesky rows; LinkedIn is refused | signed in |
| `/api/posts/[kind]/[id]` | The text of the user's own post priority or saved draft (RLS) | signed in |
| `/api/health` | Which runtime settings are present (never their values) | public |

| File | What |
|---|---|
| `src/lib/c4br/client.ts` | Talks to the extension through its gateway (`postMessage`, replies paired by id) |
| `src/lib/site-policy/` | Input validation and the public document; a test parses it with the extension's own parser |
| `src/middleware.ts`, `src/lib/supabase/*`, `src/lib/auth/*`, `src/components/layout/*` | Copied from CompeteR-TG (headers say so) |

## Deploy

See [../deploy/README.md](../deploy/README.md): the values to collect, the order, and the
`ext_panel` service in CompeteR-2's production compose. The image is `l1toshareip/c4br`
(private), published by `.github/workflows/panel-image.yml`.
