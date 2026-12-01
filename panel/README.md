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
| `/admin/site-policy` | The live site policy: entries and their change history | `ADMIN_EMAILS` |
| `/api/public/site-policy` | What the extension fetches every 48 hours: tighten-only, no user data | public |
| `/api/admin/site-policy[/id]` | Create, update, delete entries; every change records who, when and why | `ADMIN_EMAILS` |
| `/api/health` | Which runtime settings are present (never their values) | public |

| File | What |
|---|---|
| `src/lib/c4br/client.ts` | Talks to the extension through its gateway (`postMessage`, replies paired by id) |
| `src/lib/site-policy/` | Input validation and the public document; a test parses it with the extension's own parser |
| `src/middleware.ts`, `src/lib/supabase/*`, `src/lib/auth/*`, `src/components/layout/*` | Copied from CompeteR-TG (headers say so) |

## Deploy

1. **Database:** apply `../supabase/migrations/001_ext_site_policy.sql` in CompeteR-2's Supabase SQL
   editor (by hand, like every CompeteR migration).
2. **GitHub (this repo):** secrets `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (CompeteR-2's project), `NEXT_PUBLIC_APP_URL`
   (`https://ext.competer.xyz`); variables `NEXT_PUBLIC_AUTH_COOKIE_DOMAIN` (`.competer.xyz`),
   `NEXT_PUBLIC_COMPETER_URL` (`https://app.competer.xyz`), `NEXT_PUBLIC_COMPETER_TG_URL`
   (`https://tg.competer.xyz`). A push to main then publishes `l1toshareip/c4br-panel`.
3. **Server:** `../deploy/docker-compose.ext.yml` with `.env.ext` (`SUPABASE_SERVICE_ROLE_KEY`,
   `ADMIN_EMAILS`), the nginx block `../deploy/nginx-ext.competer.xyz.conf`, a certbot certificate,
   and a DNS record. Then `docker compose … up -d` and `docker exec nginx_proxy nginx -s reload`.
4. **CompeteR-2:** add `https://ext.competer.xyz` to `AUTH_NEXT_ORIGINS`, so sign-in returns here;
   set `NEXT_PUBLIC_EXT_URL` in CompeteR-2 and CompeteR-TG for the puzzle-piece icon.
