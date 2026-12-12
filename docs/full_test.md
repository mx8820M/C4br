# Full test: the per-surface matrix

The exhaustive register. [release_test.md](release_test.md) is the short gate around a deploy;
this is what you work through when you want to know the whole of C4br is sound, or before you
touch one area and want to know what "still working" means for it.

**Priority:** P0 blocks a release · P1 blocks the feature · P2 cosmetic.
**Automated:** a test file means CI proves it on every push. *Manual* says why it can't be.

---

## How to run the automated half

```bash
cd extension && npm test            # policy engine, site policy, limits, router, agent, adapters (happy-dom)
cd panel && npm test                # site policy document, gateway client, channels
scripts/check-migrations.sh         # needs a Postgres: PGHOST=… PGUSER=… (CI runs it on Postgres 16)
```

The browser checks drive a real Chromium with the **development** build (it grants
`http://localhost` and the test hosts `*.c4br-e2e.test` at install; store builds never do):

```bash
cd extension && npx wxt build -b chrome --mode development
node e2e/run.cjs "$PWD/.output/chrome-mv3-dev"         # handshake against a fake panel
node e2e/run-fill.cjs "$PWD/.output/chrome-mv3-dev"    # prefill flow + live policy (fake panel and forums)
node e2e/run-panel.cjs "$PWD/.output/chrome-mv3-dev"   # the real panel's /extension page (start it first)
```

They need Playwright with Chromium and aren't in CI yet. `run-fill.cjs` and `run-panel.cjs` assert (`ok` / `FAIL:` lines, exit code 1 on a failure); `run.cjs` only prints what happened. `extension/e2e/README.md` has the details.

---

## A — Install and popup

| ID | Case | Pri | Steps | Expected | Automated |
|---|---|---|---|---|---|
| A-1 | Loads in Chrome | P0 | `chrome://extensions` → Developer mode → Load unpacked → the unzipped Chrome build | no errors; C4br card shown | *Manual* (the e2e scripts load the dev build headless) |
| A-2 | Loads in Firefox | P0 | `about:debugging` → Load Temporary Add-on → the Firefox zip | no errors | *Manual* |
| A-3 | Nothing asked at install | P0 | Install | no permission prompt; manifest has no `host_permissions` | `web-ext lint` + manifest review |
| A-4 | Kill switch | P0 | Popup → Turn off; any action | every action denied `KILL_SWITCH`; page shows "turned off" | `tests/evaluate.test.ts`, `tests/router.test.ts` (UI *Manual*) |
| A-5 | Activity view | P1 | Do anything, open popup | the last entries with time, kind, host, outcome | *Manual* (`e2e/run.cjs` prints it) |
| A-6 | Site-list line | P2 | Popup | "built-in v1", then "live vN" once connected | *Manual* |

## B — Sites: allowlist, blocklist, site policy

| ID | Case | Pri | Steps | Expected | Automated |
|---|---|---|---|---|---|
| B-1 | Allow this site | P0 | A page → Allow this site → browser prompt → Allow | listed; audit `host.allow` | `tests/hosts.test.ts` (prompt itself *Manual*: can't be clicked headless) |
| B-2 | Deny the browser prompt | P0 | Allow this site → Deny | not listed; nothing changes | `tests/hosts.test.ts` |
| B-3 | Remove a site | P1 | Remove | gone from the list and from the browser's permissions | `tests/hosts.test.ts` |
| B-4 | Exact hostnames only | P0 | Allow `www.reddit.com`; act on `old.reddit.com`, `evil.com/?q=www.reddit.com`, `www.reddit.com.evil.com` | all denied `HOST_DENIED` | `tests/hostname.test.ts`, `tests/evaluate.test.ts` |
| B-5 | Hard blocklist | P0 | `accounts.google.com`, `paypal.com`, `addons.mozilla.org`, any `*.gov` | "blocked (hard)", no Allow button, every action denied | `tests/site-policy.test.ts`, `tests/router.test.ts` |
| B-6 | Native providers read-only | P0 | LinkedIn, X, Telegram Web, Instagram, WhatsApp, Facebook, Discord | grade G0: fill denied `GRADE_TOO_HIGH` | `tests/site-policy.test.ts`, `tests/evaluate.test.ts` |
| B-7 | Revoked in the browser | P0 | Remove the permission in the browser's own settings; act | `BROWSER_PERMISSION_MISSING`, though still listed | `tests/router.test.ts` |
| B-8 | Live list tightens | P0 | Admin blocks a host the user allowed | denied `HOST_BLOCKED` (`live`) after the next fetch | `tests/live-policy.test.ts`, `e2e/run-fill.cjs` |
| B-9 | Live list can't loosen | P0 | Admin entry with a cap above the bundled one | ignored and counted in the popup | `tests/site-policy.test.ts` (property), `e2e/run-fill.cjs` |
| B-10 | Older list refused | P1 | Serve a lower version | last good copy kept | `tests/live-policy.test.ts` |
| B-11 | Fetch only when connected | P1 | No panel permission | nothing fetched; bundled list applies | `tests/live-policy.test.ts` |
| B-12 | Every 48 hours | P2 | — | not fetched again within 48 h unless forced | `tests/live-policy.test.ts` |

## C — Connecting an app (gateway, consent window)

| ID | Case | Pri | Steps | Expected | Automated |
|---|---|---|---|---|---|
| C-1 | Gateway only on connected origins | P0 | Popup → Connect `ext.competer.xyz` | gateway registered on that origin only | *Manual* (`e2e/run.cjs` prints the registration) |
| C-2 | Session through the consent window | P0 | `/extension` → Connect → consent window → Connect | window shows the **origin**; page shows the session | `tests/router.test.ts`, `e2e/run-panel.cjs` |
| C-3 | Untick a capability | P1 | Untick "fill" in the consent window | session without `page.fill`; fills denied | `tests/router.test.ts` |
| C-4 | Spoofed app id | P0 | Page posts another `appId` | `APP_UNKNOWN` | `tests/evaluate.test.ts` (`e2e/run.cjs` prints the reply) |
| C-5 | Wrong origin | P0 | Same message from another site | `APP_ORIGIN_MISMATCH` | `tests/router.test.ts`, `tests/evaluate.test.ts` |
| C-6 | Session bound to its tab | P0 | Use a session id from another tab | `SESSION_WRONG_TAB` | `tests/router.test.ts` |
| C-7 | Prompt flooding | P1 | 4 `session.open` without answering | the 4th `LIMIT_EXCEEDED` | `tests/router.test.ts` |
| C-8 | Several sites in one prompt | P0 | `host.request` with `hosts` (≤ 20), one hard-blocked | one window lists the others; one browser prompt; all added on Allow; 21 hosts or an invalid one → `BAD_TARGET` | `tests/router.test.ts` |
| C-10 | `activity.get` | P1 | Without a session; with one, after another app acted | `SESSION_MISSING`; only this app's entries, newest first | `tests/router.test.ts` |
| C-11 | Title and body in one fill | P0 | `page.fill` with `fills` (2 boxes); with 5 | one fill counted (spacing doesn't stop the second box); `BAD_ENVELOPE` | `tests/router.test.ts` |
| C-9 | `rules.set` | P0 | Without a session; with an invalid host; with caps | `SESSION_MISSING`; `BAD_ENVELOPE`; replaces the user rules, logged | `tests/router.test.ts` |
| C-8 | Expired or decided consent | P1 | Answer after 10 min, or twice | no session created | `tests/router.test.ts` |

## D — Agent: read, limits, fill

| ID | Case | Pri | Steps | Expected | Automated |
|---|---|---|---|---|---|
| D-1 | Boxes found, labelled | P0 | Diagnose a page with text boxes | each box with its accessible name; hidden, disabled, password skipped | `tests/dom.test.ts` |
| D-2 | Shadow DOM | P1 | Page with an open shadow root | the box inside is found | `tests/dom.test.ts` |
| D-3 | Limits and their source | P0 | `maxlength`, `0/300` counter, "Maximum 160 characters", "Up to 50 words" | 500 attr · 300 counter · 160 describedby · 50 words label | `tests/dom.test.ts` |
| D-4 | A neighbour's counter isn't used | P1 | Two boxes in one form, one counter | only its own box gets the limit | `tests/dom.test.ts` |
| D-5 | No selector leaves the page | P0 | Read | opaque `fk_…` keys only | `tests/dom.test.ts`, `e2e/run-fill.cjs` |
| D-6 | Fill a textarea | P0 | Fill | exact text, `input`/`change` fired, read-back `exact` | `tests/dom.test.ts`, `e2e/run-fill.cjs` |
| D-7 | Fill a rich-text editor | P0 | Fill multi-line text | read back exactly (real Chromium `insertText`) | `tests/dom.test.ts`, `e2e/run-fill.cjs` |
| D-8 | Never clicks | P0 | Fill with a click counter on Post | 0 clicks, no submit | `tests/dom.test.ts`, `e2e/run-fill.cjs` |
| D-9 | Over the limit | P0 | Text longer than the limit | refused `too_long` | `tests/dom.test.ts` |
| D-10 | Page rewrites the text | P1 | Site changes the value on input | `readback_mismatch`, not counted | `tests/dom.test.ts` |
| D-11 | Spacing and daily cap | P0 | Two fills in a row; then the cap | `COOLDOWN`; then `LIMIT_EXCEEDED` | `tests/limits.test.ts`, `tests/router.test.ts`, `e2e/run-fill.cjs` |
| D-12 | Reads per hour | P2 | 121 reads in an hour | the 121st denied | `tests/limits.test.ts` |
| D-13 | Firefox data consent | P0 | First read in Firefox | `CONSENT_DENIED` until the user allows `websiteContent` in Firefox's dialog | `tests/router.test.ts` (dialog *Manual*: Firefox only) |

## E — Site adapters (on the real sites)

Real sites change; these are *Manual* by nature. Use **Diagnose this tab → Copy report**, and save
real pages with **Copy page as test fixture** to turn them into tests.

| ID | Site | Pri | Page | Expected | Automated |
|---|---|---|---|---|---|
| E-1 | Reddit | P0 | `/r/<sub>/submit` | adapter `reddit`, community `r/<sub>`, title box (300), body box, rules from `rules.json` | synthetic in `tests/dom.test.ts` |
| E-2 | Reddit | P1 | a thread, reply box open | the comment box (10,000) | *Manual* |
| E-3 | Discourse | P1 | a topic, reply open (e.g. `meta.discourse.org`) | adapter `discourse`, the composer, rules link `/guidelines`, thread context | synthetic in `tests/dom.test.ts` |
| E-4 | Product Hunt | P2 | a product's comments | adapter `producthunt`, the comment box, the no-votes note | *Manual* |
| E-5 | Indie Hackers | P2 | a post's comments; new post | adapter `indiehackers`, the boxes | *Manual* |
| E-6 | Anything else | P2 | any allowed page with a form | adapter `generic`, the boxes with limits | `tests/dom.test.ts` |

## F — Panel (`ext.competer.xyz`)

| ID | Case | Pri | Steps | Expected | Automated |
|---|---|---|---|---|---|
| F-1 | Shared login | P0 | Open `/dashboard` signed out | CompeteR's login, then back here signed in | *Manual* (needs the real Supabase) |
| F-2 | Signing out | P1 | User menu → Sign out | signed out of all three apps | *Manual* |
| F-3 | `/extension` without an account | P1 | Signed out | loads; finds the extension or explains how to connect | `e2e/run-panel.cjs` |
| F-4 | Health | P0 | `/api/health` | which settings are present, never their values | *Manual* |
| F-5 | App switch | P2 | Side menu | LinkedIn, Telegram, puzzle piece (here, highlighted) | *Manual* |
| F-6 | Channels: load and save | P0 | `/channels` → change X's tone → Save | saved; CompeteR-2 drafts for X with it | `src/lib/channels/index.test.ts` (UI *Manual*) |
| F-7 | Channels: LinkedIn refused | P0 | PUT `{ linkedin: … }` to `/api/channels` | 400 | `src/lib/channels/index.test.ts` |
| F-8 | Channels: only sent fields written | P1 | Save one field | the others keep their values | `src/lib/channels/index.test.ts` |
| F-9 | Promote page | P0 | CompeteR-2 → Promote on a post | `/actions/new` with the post and the places to tick | *Manual* |
| F-10 | Promote: someone else's post | P0 | `/actions/new?kind=priority&id=<another user's id>` | "Post not found" (RLS) | *Manual* |
| F-11 | Over the limit | P2 | An X item over 280 chars | the counter is red and Approve is disabled | *Manual* |
| F-12 | Your channels | P0 | `/channels` → Add a channel with an address → Save; Edit; Remove | the hostname fills in from the address; listed; edited; gone | `src/lib/outbound/index.test.ts` (inputs; UI *Manual*) |
| F-13 | Channel on another host refused | P0 | Hostname `www.reddit.com`, address `https://evil.com/…` | "The address must be on the hostname you entered" | `src/lib/outbound/index.test.ts` |
| F-14 | Limits card | P1 | Add a channel: the Limits card is collapsed; open it, set 2/day, Save with the extension connected | the extension's rules hold the cap (`rules.set` in the popup's log) | `tests/router.test.ts`, `src/lib/outbound/index.test.ts` (UI *Manual*) |
| F-15 | Limits only tighten | P0 | Set 10 000/day and 0 minutes | the effective limit stays at the site policy's | `src/lib/outbound/index.test.ts`, `tests/router.test.ts` |
| F-16 | Pick from curated | P1 | `/channels` → Pick from curated → Add | the form opens filled in; after saving the card says "Added" | *Manual* |
| F-17 | Propose a site / report a removed post | P1 | Propose `forum.example.org`; "Post removed?" on a channel | listed under "Your proposals" as pending | *Manual* |
| F-18 | Other users' rows | P0 | As user A: read, change or create user B's channels, sites or proposals | nothing; refused | `scripts/check-migrations.sh` (`rls_check.sql`) |
| F-19 | Save my sites | P1 | `/extension` → Save my sites | the saved list shows the allowed hostnames; nothing is saved without the click | *Manual* |
| F-20 | Restore my sites | P0 | Remove the extension, reinstall, connect, `/extension` → Restore | one C4br window listing all (≤ 20) sites, one browser prompt; all allowed after "Allow" | `tests/router.test.ts` (UI *Manual*) |

### F2 — Outbound actions and activity (#6)

| ID | Case | Pri | Steps | Expected | Automated |
|---|---|---|---|---|---|
| F-21 | Promote creates drafts | P0 | CompeteR-2 → Promote → tick places → Create | one item per place, each a draft with the post's text | `src/lib/actions/index.test.ts` (inputs; UI *Manual*) |
| F-22 | Hostname from the address | P0 | POST an action with a `host` field | refused; the host is always the address's | `src/lib/actions/index.test.ts` |
| F-23 | Approval kept by the database | P0 | Insert as approved; set `approved_text` directly; edit after approving; prefill a draft | draft; unchanged; approval forgotten; refused | `rls_check.sql` |
| F-24 | Draft with AI | P0 | An item with the user's Claude/OpenAI/DeepSeek key in CompeteR | a draft in the channel's style, under the limit, with a title only for a new Reddit/forum post | `src/lib/actions/index.test.ts` (prompt, parsing; the call *Manual*) |
| F-25 | No key, no secret | P1 | A user without a key; a server without `ENCRYPTION_SECRET` | "needs your own AI API key"; 503 "not set up"; the rest works | *Manual* |
| F-26 | Answer a thread | P1 | New → Answer a thread → **Read it with C4br** (or paste) → Create → Draft | the thread's text is taken only on the click; the answer has no title | *Manual* |
| F-27 | Open and prefill | P0 | An approved item, site allowed | new tab, title and body filled in one fill, rules and limit shown, status "Filled in", audit id stored | `src/lib/actions/index.test.ts` (box picking; flow *Manual*) |
| F-28 | Prefill refusals | P1 | Site not allowed; Firefox data permission off; limit reached | a C4br window to allow it; the data window; "Today's limit … is reached" | *Manual* |
| F-29 | Copy is always there | P0 | No extension | Copy text and Open the site work; nothing needs C4br | *Manual* |
| F-30 | Posted and removed | P1 | Mark as posted with its address; Report removal | status and times; a removed-post proposal reaches `/admin/proposals` | *Manual* |
| F-31 | Other users' items | P0 | As user A: read or change user B's actions | nothing | `rls_check.sql` |
| F-32 | Activity | P1 | `/activity` with the extension connected, then prefill elsewhere | the new entries appear within a few seconds; only this panel's | `tests/router.test.ts` (UI *Manual*) |

## G — Site policy admin and the public list

| ID | Case | Pri | Steps | Expected | Automated |
|---|---|---|---|---|---|
| G-1 | Admin only | P0 | Non-admin opens `/admin/site-policy`, calls `/api/admin/site-policy` | redirect; 403 | *Manual* (`requireAdmin` copied from CompeteR-TG) |
| G-2 | Add, edit, remove with a reason | P0 | Add `*.example.org` blocked, edit, remove | each change in the history with who and why; version grows | *Manual* |
| G-3 | Input bounded | P0 | Grade 2, cap −1, empty reason, `https://x.com` as host | refused | `src/lib/site-policy/index.test.ts` |
| G-4 | Public document | P0 | `/api/public/site-policy` | the extension's own parser accepts it | `src/lib/site-policy/index.test.ts` |
| G-5 | Tables closed to users | P0 | As `authenticated`/`anon`: read, write | `insufficient_privilege` | `scripts/check-migrations.sh` (`supabase/tests/rls_check.sql`) |
| G-6 | CompeteR-2 untouched | P0 | Apply in a CompeteR-2-like database | its profiles, policies, sign-up function unchanged; only `ext_` tables added | `scripts/check-migrations.sh` (`shared_check.sql`) |
| G-7 | Idempotent | P0 | Apply every migration twice | no error | `scripts/check-migrations.sh` |
| G-8 | Destinations | P1 | `/admin/destinations` → add, deactivate, remove | users see active ones only; each change is in the site-policy history and the version grows | `rls_check.sql` (visibility; UI *Manual*) |
| G-9 | Recommended in the live list | P0 | `/api/public/site-policy` with an active destination | listed in `recommended`; the extension's parser accepts it | `src/lib/outbound/index.test.ts` |
| G-10 | Proposals | P1 | `/admin/proposals` → approve an "add this site" with "list it" | the proposal is approved and the destination exists; a second decision answers "Already decided" | *Manual* |
| G-11 | Users cannot decide | P0 | As a user: insert a proposal as `approved`, update one | refused | `rls_check.sql` |

## H — CompeteR-2 integration

| ID | Case | Pri | Steps | Expected | Automated |
|---|---|---|---|---|---|
| H-1 | Promote button | P1 | Queue → a post; Social Posts → saved drafts | **Promote** opens the panel; hidden without `NEXT_PUBLIC_EXT_URL` | CompeteR-2 `PromoteLink.test.ts` |
| H-2 | Channel settings tab | P1 | Social Posts → Channel settings | links to My Voice and the panel; without the panel, the Reddit/X/Bluesky form | *Manual* |
| H-3 | LinkedIn settings | P0 | My Voice → LinkedIn settings → Save | saved; Reddit/X/Bluesky values unchanged | *Manual* |
| H-4 | Sign-in returns to the panel | P0 | Sign in from the panel | back on `ext.competer.xyz` (needs `AUTH_NEXT_ORIGINS`) | *Manual* |

## I — Build and publication

| ID | Case | Pri | Steps | Expected | Automated |
|---|---|---|---|---|---|
| I-1 | Store builds clean | P0 | Search the Chrome and Firefox manifests | no `localhost`, no `c4br-e2e` | CI |
| I-2 | Mozilla's linter | P0 | `npx web-ext lint --source-dir .output/firefox-mv3` | 0 errors, 0 warnings | CI (`--warnings-as-errors`) |
| I-3 | Readable code | P1 | Open the Firefox build's JS | not minified | `wxt.config.ts` (`minify: false`) |
| I-4 | Data declaration | P0 | Firefox manifest | `data_collection_permissions`: required `none`, optional `websiteContent`; `strict_min_version` 140 | manifest review |
| I-5 | Artifacts | P2 | CI run on main | `c4br-extension-<sha>` artifact with both zips | CI |
| I-7 | Reproducible | P0 | Unpack the source archive anywhere, `npm ci && npm run build-for-amo` | the same Firefox zip, byte for byte | CI |
| I-8 | Release | P1 | Tag `v<version>` | a GitHub release with both packages, the source archive and `SHA256SUMS`; a tag that doesn't match the version fails | `release.yml` |
| I-9 | Signed for testers | P0 | Actions → AMO sign (unlisted) | a signed `.xpi` artifact that stays installed in Firefox 140+ | *Manual* (needs the AMO key) |
| I-10 | Gateway sync | P1 | Load the extension, click Connect at once | no "Duplicate script ID" error on the card (#22) | `tests/gateway-sync.test.ts` |
| I-11 | Thread text retention | P1 | An "Answer a thread" item older than 30 days | its thread text is cleared within the hour; the answer stays | `src/lib/retention/index.test.ts` (cutoff; the sweep *Manual*) |
| I-12 | Ready to post: badge and popup | P1 | Connect the panel, approve an item (any device), open the popup | badge shows the count; the popup lists it, **Open** shows it in the panel; after Open and prefill the badge drops; signed out, the badge is empty. **Firefox and Chrome both** (the cookie must reach `/api/ext/ready`) | `tests/ready.test.ts`, `src/lib/actions/ready.test.ts` (cookie path *Manual*) |
| I-13 | Up to 10 boxes per fill | P2 | `page.fill` with 10 `fills`, then 11 | 10 fill as one action (one count against the cap); 11 is refused | `tests/router.test.ts` |
| I-6 | Panel image | P0 | Panel image run | missing values named in its first step; otherwise `l1toshareip/c4br` pushed | CI |
