# Integration with the CompeteR apps

How C4br and `ext.competer.xyz` connect to CompeteR-2, CompeteR-TG, Competer-TG-bot and
competer-learner, and which change belongs to which repo and release. Every item is an issue under a
**C4br tracker** in its repo (the links are in [§ Trackers](#trackers)).

## How the pieces talk

- **The panel drives the extension.** `ext.competer.xyz` is signed in with the shared CompeteR
  session (cookie domain `.competer.xyz`) and talks to the extension through the gateway in its own
  tab. Results come back to that page, which saves them through its own API.
- **No extension tokens and no `net.send` in R1.** The extension never holds a CompeteR credential.
- **Shared Supabase project.** The panel's tables are `ext_`-prefixed. It reads the shared `profiles`
  columns (name, AI provider and keys) and the brand profile, as CompeteR-TG does.
- **The other apps link to the panel** ("Promote this post", the app switch). From R3 they may also
  talk to the gateway on their own origins.
- **competer-learner** is reached only through an app server, never by the extension.

## By release

### R1

| Repo | Change |
|---|---|
| **C4br** | The extension (protocol, gateway, policy engine, site policy, R1 adapters, G1 prefill, popup with activity view) |
| **C4br** | Panel: outbound channels and curated destinations, with user proposals and admin approval |
| **C4br** | Panel: the outbound actions tab (`ext_actions`) with Approve and "Open and prefill", plus the live activity page |
| **C4br** | Panel: the live site policy at `/api/public/site-policy` (tighten-only), with Admin |
| **C4br** | `ext_` migrations, the panel image and its deploy; open-source readiness and the AMO listing |
| **CompeteR-2** | **Delete the stale `extension/` folder.** Nothing in `src/` references it, and C4br replaces it |
| **CompeteR-2** | **Split `/channels`:** LinkedIn channel settings move into `/voice`; the Reddit, X and Bluesky settings are handed to `ext.competer.xyz`. This is a UI move: the `channel_settings` rows stay in the same Supabase project |
| **CompeteR-2** | **"Promote this post"** on a published post opens `ext.competer.xyz` with the post preselected (8c); the app switch gets the puzzle-piece icon (mx8820M/CompeteR-2#105) |
| **CompeteR-TG** | The app switch gets the puzzle-piece icon (#26, mx8820M/CompeteR-TG#27) |
| **CompeteR-2** | **Public `/privacy` and `/policy` texts** through Admin → Website content and `/api/public`, for the marketing site (its own repo) to show |
| **CompeteR-2** | **Deploy:** add `ext_panel` to `deploy/docker-compose.production.yml`, `https://ext.competer.xyz` to `AUTH_NEXT_ORIGINS`, and the nginx server block, certificate and DNS record on the server |

### R2

| Repo | Change |
|---|---|
| **C4br** | G2 approved send: signed approvals, live checks, cancel window, caps |
| **Competer-TG-bot** | **Approval cards for ext actions.** `ext.competer.xyz` becomes another backend of the Mini App (the pattern of `APP_TG_URL` in #8). Only the Approve button approves; a chat reply never does |
| **CompeteR-TG** | **A Telegram channel style** (tone, language, limits) in the account settings, the CompeteR-TG counterpart of the outbound channels |

### R3

| Repo | Change |
|---|---|
| **CompeteR-2** | K1 "save page as source" into `/api/ai/posts-from-article`; K3 comment drafts from a LinkedIn post read by the extension; K5 save a profile or company as a lead or competitor; revisit #46 |
| **CompeteR-TG** | K6 Telegram Web reads: folders, address book, channels |
| **C4br** | Task intake for other modules and tools; the Chrome Web Store |
| **competer-learner** | (after its deploy and consent) final text and outcomes relayed by the app server as `draft.saved` events |

## Trackers

| Repo | R1 | R2 | R3 |
|---|---|---|---|
| C4br | [#1](https://github.com/mx8820M/C4br/issues/1) | [#2](https://github.com/mx8820M/C4br/issues/2) | [#3](https://github.com/mx8820M/C4br/issues/3) |
| CompeteR-2 | [#97](https://github.com/mx8820M/CompeteR-2/issues/97) | — | [#98](https://github.com/mx8820M/CompeteR-2/issues/98) |
| CompeteR-TG | [#25](https://github.com/mx8820M/CompeteR-TG/issues/25) | [#21](https://github.com/mx8820M/CompeteR-TG/issues/21) | [#22](https://github.com/mx8820M/CompeteR-TG/issues/22) |
| Competer-TG-bot | — | [#12](https://github.com/mx8820M/Competer-TG-bot/issues/12) | — |

The app trackers are also sub-issues of the matching C4br tracker. Outside the releases:
[C4br #12](https://github.com/mx8820M/C4br/issues/12) (curate growth tools and platforms) and
[C4br #11](https://github.com/mx8820M/C4br/issues/11) (AEO base, under R3).
