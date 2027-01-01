# Deploying the panel (ext.competer.xyz)

`ext.competer.xyz` is **two containers on one origin** in CompeteR-2's production compose
(`deploy/docker-compose.production.yml` in mx8820M/CompeteR-2), next to `app_competer_service`
and `competer_tg_service`:

| Service | Image | Serves |
|---|---|---|
| `ext_panel` | `l1toshareip/c4br` (this repository's `panel/`) | the extension controls: `C4BR_PREFIXES` in `panel/src/lib/panel-apps.ts` |
| `ext_app` | `l1toshareip/c4ext` (mx8820M/C4ext) | every other page and API; its own `deploy/README.md` |

nginx routes by path (`nginx-ext.competer.xyz.conf`). Both use the same `.env.ext`. This folder
holds the pieces that belong to C4br:

| File | What |
|---|---|
| `.env.ext.example` | The runtime secrets template for `.env.ext` on the server |
| `nginx-ext.competer.xyz.conf` | The server block for nginx_proxy's `conf.d/` (resolver + variable `proxy_pass`, no 502 after deploys): the C4br paths to `ext_panel`, everything else to `ext_app` |

## Collect the values

| Name | Where it goes | Secret? | Where to find it | Example |
|---|---|---|---|---|
| `DOCKERHUB_USERNAME` | C4br → GitHub **secret** | no, but kept with the token | your Docker Hub user | `l1toshareip` |
| `DOCKERHUB_TOKEN` | C4br → GitHub **secret** | **yes** | Docker Hub → Account settings → Personal access tokens (Read & Write) | |
| `NEXT_PUBLIC_SUPABASE_URL` | C4br → GitHub **secret** | no (public in every browser) | CompeteR-2's Supabase → Project settings → API | `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | C4br → GitHub **secret** | no (public in every browser) | the same page, "anon" / publishable key: the same value CompeteR-2 uses | |
| `NEXT_PUBLIC_APP_URL` | C4br → GitHub **secret** | no | this panel's address | `https://ext.competer.xyz` |
| `NEXT_PUBLIC_AUTH_COOKIE_DOMAIN` | C4br → GitHub **variable** | no | **the same** value as in CompeteR-2 and CompeteR-TG | `.competer.xyz` |
| `NEXT_PUBLIC_COMPETER_URL` | C4br → GitHub **variable** | no | CompeteR-2's address (sign-in happens there) | `https://app.competer.xyz` |
| `NEXT_PUBLIC_COMPETER_TG_URL` | C4br → GitHub **variable** (optional) | no | CompeteR-TG's address (app switch) | `https://tg.competer.xyz` |
| `NEXT_PUBLIC_VIDEO_URL` | C4br → GitHub **variable** (optional) | no | C4vid's address (the camera in the app switch) | `https://video.competer.xyz` |
| `SUPABASE_SERVICE_ROLE_KEY` | server, `.env.ext` | **yes** | Supabase → API keys → service_role (as in `.env.production`) | |
| `ADMIN_EMAILS` | server, `.env.ext` | no | who may edit the site policy | `you@example.com` |
| `ENCRYPTION_SECRET` | server, `.env.ext` | **yes** | optional, for "Draft with AI": **exactly** CompeteR-2's value from `.env.production` (no rotation path) | |

GitHub: **Settings → Secrets and variables → Actions**, tab *Secrets* or *Variables*. Secrets are
encrypted and never shown, not even in this public repository's logs; pull requests from forks
get none. The `service_role` key, `ENCRYPTION_SECRET` and `.env.ext` never go to GitHub.

## Order

1. **Database:** apply `../supabase/migrations/001_ext_site_policy.sql` in CompeteR-2's Supabase
   SQL editor (by hand; running it twice is harmless).
2. **Image:** set the GitHub values above, then **Actions → Panel image → Run workflow**. A
   missing value fails the first step and names it. Success pushes the private image
   `l1toshareip/c4br:latest` (and `:sha-…`).
3. **DNS:** an `A` record `ext` → the server (Cloudflare), then a certbot certificate for
   `ext.competer.xyz`, as for the other subdomains (CompeteR-2 `DEPLOYMENT.md` §5).
4. **Server files** in `/home/CompeteR-Deployment/`:
   - `.env.ext` from `.env.ext.example`;
   - `conf.d/ext.conf` from `nginx-ext.competer.xyz.conf`. It sends every path that is not
     C4br's to `ext_app`, so start `ext_app` (C4ext's `deploy/README.md`) before reloading nginx,
     or those pages answer 502.
5. **Docker Hub login** (the image is private), once, if the server isn't logged in yet:
   `docker login -u l1toshareip` with a **read-only** access token.
6. **Start it**, after the CompeteR-2 PR with the `ext_panel` block (mx8820M/CompeteR-2#107) is
   merged and its compose file is on the server, in `/home/CompeteR-Deployment` as usual:
   ```bash
   docker compose pull ext_panel ext_app && docker compose up -d && docker exec nginx_proxy nginx -s reload
   ```
   **Create `.env.ext` first** (step 4). A missing `env_file` makes `up -d` refuse to start *every*
   service, not just the panel.
7. **CompeteR-2:** add `https://ext.competer.xyz` to `AUTH_NEXT_ORIGINS` in `.env.production`
   (then `up -d`, a restart is not enough), so sign-in returns to the panel; set the GitHub
   secret/variable `NEXT_PUBLIC_EXT_URL` in CompeteR-2 and CompeteR-TG for the puzzle icon.
8. **Check:**
   - `curl -s http://127.0.0.1:3300/api/health` on the server: every check `true`;
   - `https://ext.competer.xyz/api/public/site-policy`: `{"version":0,"rules":[],…}`;
   - sign in, open `https://ext.competer.xyz/admin/site-policy`.
