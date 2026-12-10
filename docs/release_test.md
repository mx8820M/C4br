# Release test: the gate around every deploy

The short list to run **around a deploy** of the panel (`ext.competer.xyz`) or a new extension
build. Each line is something that has broken before or would hurt users if it did.
[full_test.md](full_test.md) is the exhaustive matrix; this is the minimum.

**Where things run:** the panel is the `ext_panel` service in CompeteR-2's production compose
(`/home/CompeteR-Deployment`). The extension is a browser artifact: built by CI, loaded by hand
until it is listed on AMO. [../deploy/README.md](../deploy/README.md) has the deploy steps.

---

## 1. Pre-deploy

### 1.1 CI is green on the merge commit

| Check | Where | ☐ |
|---|---|---|
| **Panel image** run is green (it builds and pushes `l1toshareip/c4br`; its first step names any missing build value) | C4br → Actions → Panel image | ☐ |
| **CI** run is green: `extension` (typecheck, tests, both builds), `panel` (lint, typecheck, tests, build, image build), `migrations` | C4br → Actions → CI | ☐ |

Deploy once **Panel image** is green: that run is the image on Docker Hub. CI only re-checks.

### 1.2 Migrations

Applied **by hand** in CompeteR-2's Supabase SQL editor (shared project). Each file is idempotent:
running one twice is harmless.

| Migration | Contains | ☐ |
|---|---|---|
| `001_ext_site_policy.sql` | `ext_policy_entries`, append-only `ext_policy_history` (its newest id is the list's version). Service role only: RLS with no policies, privileges revoked from `anon`/`authenticated` | ☐ |
| `002_ext_channels.sql` | `ext_destinations` (users read active ones), `ext_channels` and `ext_user_sites` (own rows), `ext_proposals` (users file pending ones, admins decide). **Run before the deploy** that adds Channels → Your channels | ☐ |
| `003_ext_actions.sql` | `ext_actions` (own rows) and the trigger that keeps the approval: it records the exact text, title and address, forgets it on any edit, and refuses "prefilled" without one. **Run before the deploy** that adds Outbound | ☐ |

A new migration in a release is listed here, with "run before / after the deploy".

### 1.3 Runtime values on the server

| Check | Command (on the server) | ☐ |
|---|---|---|
| `.env.ext` exists and is owner-only | `ls -l /home/CompeteR-Deployment/.env.ext` → `-rw-------` | ☐ |
| It holds `SUPABASE_SERVICE_ROLE_KEY` and `ADMIN_EMAILS` (names only, never print values) | `cut -d= -f1 .env.ext` | ☐ |
| `AUTH_NEXT_ORIGINS` in `.env.production` includes `https://ext.competer.xyz` | `grep -c ext.competer.xyz .env.production` → 1 | ☐ |
| For "Draft with AI": `ENCRYPTION_SECRET` in `.env.ext` equals CompeteR-2's (compare hashes, never print it) | `diff <(grep ^ENCRYPTION_SECRET= .env.ext \| sha256sum) <(grep ^ENCRYPTION_SECRET= .env.production \| sha256sum) && echo same` | ☐ |

A missing `.env.ext` makes `docker compose up -d` refuse to start **every** service.

---

## 2. Deploy

```bash
docker compose pull ext_panel && docker compose up -d && docker exec nginx_proxy nginx -s reload
```

The nginx reload every time (CompeteR-2 `DEPLOYMENT.md` §5, "no 502 after a deploy").

---

## 3. Post-deploy

### 3.1 The panel

| # | Check | Expected | ☐ |
|---|---|---|---|
| 1 | `curl -s http://127.0.0.1:3300/api/health` on the server | `{"ok":true,…}`, every check `true` | ☐ |
| 2 | `https://ext.competer.xyz/api/public/site-policy` | JSON with `version`, `issuedAt`, `rules`, `recommended` | ☐ |
| 3 | `https://ext.competer.xyz/dashboard`, signed out | redirects to CompeteR's login, and back here after signing in | ☐ |
| 4 | `/extension`, signed out | loads (it needs no account) | ☐ |
| 5 | `/admin/site-policy` as an `ADMIN_EMAILS` user | the list and the change history load (a 500 here means migration 001 is missing) | ☐ |
| 6 | `/admin/site-policy` as any other user | redirected to `/dashboard`; `/api/admin/site-policy` answers 403 | ☐ |
| 7 | `/channels` | X, Reddit and Bluesky tabs load the saved values; **Save** shows "Channel settings saved." | ☐ |
| 8 | CompeteR-2 → a post in the queue → **Promote** | opens `/actions/new` with the post and the places to tick | ☐ |
| 9 | The app switch in all three apps | the puzzle piece links to the panel, highlighted here | ☐ |
| 10 | `/channels` → **Add a channel** → Save, then Edit and Remove it | listed, then gone (a 500 here means migration 002 is missing) | ☐ |
| 11 | `/admin/destinations` and `/admin/proposals` as an admin | both load; an active destination shows in `/api/public/site-policy` → `recommended` | ☐ |
| 12 | `/extension` → **Save my sites** | the saved list appears under "Saved to your account" | ☐ |
| 13 | CompeteR-2 → **Promote** → tick X and Reddit (a subreddit) → **Create drafts** | two items under **Outbound** (a 500 here means migration 003 is missing) | ☐ |
| 14 | An item → **Draft with AI** | a draft for that place (a 503 "not set up" means `ENCRYPTION_SECRET` is missing; "needs your own AI API key" means the account has none) | ☐ |
| 15 | **Approve**, edit one word | the approval is gone; approve again | ☐ |
| 16 | **Open and prefill** (extension connected, site allowed) | a new tab with the box filled; the status turns "Filled in"; **Activity** lists `page.navigate`, `page.read`, `page.fill` | ☐ |

### 3.2 The extension (when a new build ships)

Load the build from the CI run's artifact (README → "Install for testing").

| # | Check | Expected | ☐ |
|---|---|---|---|
| 1 | Load it | no errors on the extension card; the popup opens ("C4br is on") | ☐ |
| 2 | Popup → **Apps** → **Connect** `https://ext.competer.xyz`, then `/extension` → **Connect** | the extension's own consent window shows `https://ext.competer.xyz`; after **Connect**, the page shows "Connected until …" | ☐ |
| 3 | Popup → "Site list" line | `live vN, updated …` after connecting (the 48-hour fetch ran) | ☐ |
| 4 | A Reddit page → **Allow this site** → browser prompt → Allow | listed under "Sites you allowed" | ☐ |
| 5 | **Diagnose this tab** on a Reddit submit page | adapter `reddit`, the title box with 300 chars, rules found | ☐ |
| 6 | **Turn off (kill switch)**, then `/extension` → **Check again** | "C4br is turned off" | ☐ |
| 7 | `accounts.google.com` → popup | "blocked (hard)", no Allow button | ☐ |

### 3.3 An extension release

| # | Check | Expected | ☐ |
|---|---|---|---|
| 1 | `version` in `extension/package.json` is new | AMO never accepts the same version twice | ☐ |
| 2 | Tag `v<version>` on the merge commit, push the tag | **Extension release** is green; the release has both zips, the source archive and `SHA256SUMS` | ☐ |
| 3 | Actions → **AMO sign (unlisted)** | green; the signed `.xpi` installs and survives a Firefox restart | ☐ |
| 4 | §3.2 on the signed build | as listed there | ☐ |

### 3.4 Rollback

Every image is also pushed as `l1toshareip/c4br:sha-<7 chars>` (the merge commit). To go back,
point the service at the previous one in `docker-compose.yml` (`image: l1toshareip/c4br:sha-…`,
the short SHA of the last good commit on main), then
`docker compose pull ext_panel && docker compose up -d ext_panel && docker exec nginx_proxy nginx -s reload`.
Set it back to `:latest` with the next good release. Migrations are additive; none needs rolling
back for an image rollback.
