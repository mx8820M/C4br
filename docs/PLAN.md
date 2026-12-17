# C4br: a permission-scoped browser extension for CompeteR

**Plan version 3, 2026-11-29.** It replaces the first plan, which was written for CompeteR-Jobs.
The decisions and the questions behind them are logged in
[planning/2026-11-29-questions.md](planning/2026-11-29-questions.md).

## Context

C4br is **one** browser extension in **one** open-source repository. The CompeteR apps can drive
it, and the user keeps hard control over which hostnames it may touch and what it may do there.
Trustworthiness is the product. Permissions, limits and an audit trail are enforced in one
auditable place, and the code is public, so the claims can be checked rather than believed.

This repository holds two things:

| Part | What it is | Where |
|---|---|---|
| **The extension** | WXT + TypeScript, built for Firefox and Chrome (MV3) | `extension/` |
| **The panel, `ext.competer.xyz`** | The CompeteR module that drives the extension: outbound channels, outbound actions and approvals, live activity, admin curation, and the public site-policy endpoint | `panel/` |

**The extension is never a prerequisite.** Every CompeteR feature keeps a manual path: copy the
text, or open the site's own compose link. The extension saves clicks and adds checks; it never
gates a feature.

### Decisions

| # | Decision |
|---|---|
| C1 | **Apps:** CompeteR-2 (`app.competer.xyz`) and CompeteR-TG (`tg.competer.xyz`), plus the panel itself. CompeteR-Jobs is on hold (appendix A) |
| C2 | **Unipile is complemented, never replaced.** The extension never posts on providers CompeteR integrates natively or plans to: LinkedIn, Telegram, Instagram, and later WhatsApp, X and Facebook. On those it is read-only (G0), and only from R3 |
| C3 | **Publication:** open source, then a Firefox listing on AMO (R1), then the Chrome Web Store (R3). See [PUBLISHING.md](PUBLISHING.md) |
| C4 | **Grades:** G0 read · G1 prefill (the user clicks Post) · G2 approved send (from R2). See [§ Autonomy grades](#autonomy-grades) |
| C5 | **Approvals happen in `ext.competer.xyz`**, in its web UI, which is always available. The Telegram Mini App is an optional second channel (R2) |
| C6 | **The panel is a Next.js container** behind CompeteR's `nginx_proxy`, with the shared CompeteR login and `ext_` tables in the shared Supabase project |
| C7 | **Names:** **gateway** (the in-tab component), **`ext.competer.xyz`** (the panel), **`c4br.v1`** (the wire channel), **`ext_panel`** (the compose service). "Bridge" is avoided: in CompeteR it means the Telegram bot container |
| C8 | **Fresh start.** refhub's citation clipper is dropped. C4br is a new WXT project and ports only useful patterns, such as refhub's build-time config templating. GPL-3.0 by choice |
| C9 | **Site policy:** a list bundled with each release is the ceiling. A live list from `ext.competer.xyz/api/public/site-policy` may only **block a site, lower its caps, or add recommended destinations**. Raising a limit needs a release. Users propose changes and admins approve them. *How the live list proves it is trustworthy is an open item, owned by the maintainer* |
| C10 | **`/privacy` and `/policy` texts go on the public website**, competer.xyz. [../PRIVACY.md](../PRIVACY.md) is their source |
| C11 | **Use cases are kept small.** R1 covers P1, P2 and P4 ([USE-CASES.md](USE-CASES.md)); dashboards and outcomes are parked in [IDEAS.md](IDEAS.md) |
| C12 | **No cookie forwarding, no server-side use of the user's logins, no remote code** |

---

## Install experience: no permission prompt at all

| Manifest approach | What the user sees at install |
|---|---|
| `host_permissions: ["https://*/*"]` | "Read and change all your data on all websites" |
| `host_permissions: [<a few named sites>]` | A smaller list of those sites |
| **`optional_host_permissions`** ← ours | **Nothing.** No permission prompt whatsoever |

Prompts arrive later, **in context**, one hostname at a time, when the user already understands
why. For example: "you clicked *Open and prefill* for r/SaaS, so allow `www.reddit.com`?"

The curated list of recommended destinations lives in the **panel**, not in the manifest. Each
entry is a one-click enable that triggers the browser's prompt for that one hostname.

## The hostname allowlist: the headline promise

> **The extension can touch only the hostnames you allowed, and nothing else.**

- **Matching is on the parsed hostname,** never on text. `new URL(u).hostname` is compared with
  the allowed entry, so `https://evil.com/?q=reddit.com` and `https://reddit.com.evil.com/` never
  match `reddit.com`. See
  [THREAT-MODEL.md](THREAT-MODEL.md#a-pattern-worth-internalising-sloppy-matching-as-a-security-hole).
- **The browser enforces it, not only our code.** Each hostname needs the browser's own
  permission prompt (`optional_host_permissions`). The user can revoke it in the browser at any
  time, and the extension asks the browser before every action.
- **Wildcards only where the user chose them.** An entry such as `*.discourse.example.org` is
  shown as exactly that in the panel and in the consent window.

## Acting across tabs, and why no cookies are involved

The framework uses granted host permissions rather than `activeTab`, because they allow:

1. **Acting on any open tab** on an allowed hostname, in any window. The extension runs code
   *inside* that tab, which is already logged in.
2. **Reading a page that isn't open** on an allowed hostname. The browser attaches the user's
   cookies itself; the extension never reads them.

**Cookie forwarding is out, permanently.** It is only needed when a third-party server must
impersonate the user, and this design never does that. That is the line between C4br and
cloud-automation tools that take the user's session cookie and act from a server.

> Keep these apart: *acting when the user triggers it* is in scope. *Acting on a schedule* is G2
> (R2), which needs a signed approval and an open browser, never a server holding the user's login.

---

## Architecture

### The four components

1. **The web app** (the panel at `ext.competer.xyz`, later `app.competer.xyz` and
   `tg.competer.xyz`) is an ordinary website. It *asks* for things. **It is never trusted.**
2. **The gateway** is a tiny piece of the extension *inside the web app's tab*. It is the only door
   between a website and the extension. It passes notes through and adds nothing.
3. **The brain** (background service worker) lives outside any tab, where no website can reach it.
   It holds every rule, checks every request and keeps the log. Nothing happens without its say.
4. **The agent** is a piece of the extension *inside the target site's tab* (a subreddit, a forum,
   a directory form). It reads the page and fills fields, and only what the brain instructs.

One sentence: **websites ask, the brain decides, the browser confirms, the agent acts, everything
is logged.**

```mermaid
flowchart LR
    subgraph AppTab["Your app's tab, e.g. ext.competer.xyz"]
        App["Web app<br/>(asks for things)"]
        Gateway["Gateway<br/>(the only door)"]
        App -- "postMessage" --> Gateway
    end

    subgraph Ext["Extension: no website can reach this"]
        Brain["Brain<br/>rules · limits · audit log"]
        Consent["Consent window<br/>(real browser window)"]
        Brain <--> Consent
    end

    subgraph Target["Target site's tab, e.g. a subreddit"]
        Agent["Agent<br/>reads page · mints fieldKeys"]
        Page["The page"]
        Agent --> Page
    end

    Gateway -- "runtime.sendMessage" --> Brain
    Brain -- "only if every check passes" --> Agent
    Agent -- "results" --> Brain
    Brain -- "results + audit id" --> Gateway
```

### A prefill, end to end

```mermaid
sequenceDiagram
    participant U as User
    participant App as ext.competer.xyz
    participant Gw as Gateway
    participant Brain as Brain
    participant Ch as Browser
    participant Ag as Agent (subreddit tab)

    U->>App: clicks "Open and prefill" on an outbound action
    App->>Gw: request: page.read + page.fill on www.reddit.com
    Gw->>Brain: forwards + browser-stamped origin
    Brain->>Brain: permission checklist
    alt first time on this hostname
        Brain->>Ch: permissions.request
        Ch->>U: browser's own prompt
        U->>Ch: Allow
    end
    Brain->>Ag: read the compose box
    Ag->>Brain: [{fieldKey, label, maxChars, maxCharsSource}] + rules text
    Brain->>Gw: fields and rules
    Gw->>App: fields and rules
    App->>Gw: page.fill(fieldKey, approved text)
    Gw->>Brain: forwards
    Brain->>Ag: fill, then read back
    Ag->>Brain: filled, hash matches
    Brain->>Brain: count + log
    Brain->>Gw: done + audit id
    U->>Ag: reads the box and clicks the site's own Post button
```

### Transport: a postMessage gateway, not `externally_connectable`

`externally_connectable.matches` is **static in the manifest**, so every new app origin would need
a new extension release. The transport is therefore:

```
web page  ──window.postMessage──▶  gateway content script  ──runtime.sendMessage──▶  background
```

The gateway is registered **at runtime** with `scripting.registerContentScripts()`, after the user
grants that app's origin through `permissions.request()`. The browser's own per-origin prompt
becomes the outermost enforcement layer.

### Repo layout

```
c4br/                                  GPL-3.0
├─ LICENSE · README.md · PRIVACY.md · SECURITY.md · CONTRIBUTING.md
├─ extension/                          WXT + TypeScript
│  ├─ entrypoints/
│  │  ├─ background/                   router · sessions · policy · sole network egress
│  │  ├─ gateway.content.ts            DYNAMIC: injected only into granted app origins
│  │  ├─ agent.content.ts              DYNAMIC: injected only into allowed target hostnames
│  │  ├─ consent/                      real extension window (anti-clickjacking)
│  │  └─ popup/                        status · kill switch · activity view
│  ├─ core/
│  │  ├─ protocol/                     envelope, capabilities, zod schemas: a LEAF, written first
│  │  ├─ policy/                       evaluate · grants · limits · site policy · classify
│  │  ├─ storage/                      versioned schema + migrations + write mutex
│  │  ├─ audit/                        capped ring buffer
│  │  └─ adapters/                     registry + sites/ + fixtures/
│  └─ site-policy.json                 the bundled ceiling (C9)
├─ panel/                              ext.competer.xyz: Next.js 14 + Mantine v7, like the CompeteR apps
│  ├─ Dockerfile                       multi-stage standalone, non-root
│  └─ src/
├─ supabase/migrations/                ext_ tables, applied by hand (§ Database)
├─ deploy/                             compose snippet + nginx server block template
└─ .github/workflows/                  ci.yml · deploy.yml · release.yml
```

### Wire protocol

```ts
export const CHANNEL = "c4br.v1";

export type Capability =
  | "page.read"      // extract structured data, read-only           (G0)
  | "page.fill"      // set a field value, never submits             (G1)
  | "page.submit"    // click an adapter-declared submit button      (G2, from R2)
  | "page.navigate"; // open or focus a tab on an allowed hostname

export type Grade = 0 | 1 | 2;

interface Envelope {
  channel: typeof CHANNEL;
  v: 1;
  msgId: string;
  ts: number;                  // reject if |now - ts| > 30_000
}

export interface Request<P> extends Envelope {
  dir: "p2e";
  kind: string;
  appId: string;               // CLAIMED: verified against the sender's origin
  sessionId?: string;
  nonce: string;
  payload: P;                  // EVERY field here is attacker-controlled
}

export interface DetectedField {
  fieldKey: string;            // opaque handle, NEVER a selector
  label: string;
  kind: "textarea" | "text" | "contenteditable" | "select";
  required: boolean;
  maxChars: number | null;
  maxWords: number | null;
  maxCharsSource: "attr" | "counter" | "describedby" | "label" | "adapter" | null;
}
```

`net.send` from the first plan is **deferred**. It was a way for the background to post results to
the app's own API (path only, pinned to the app's origin) when no app tab is open. In R1 every
request starts in an open app tab, so the page saves results through its own session. It may
return in R2 for reporting scheduled G2 sends.

### Three load-bearing security rules

**1. Origin is never read from the payload.** The gateway checks
`event.source === window && event.origin === location.origin`. The background takes the true
origin from `sender.origin` / `sender.tab.id`. An app cannot claim to be someone else, because it
never gets to state who it is.

**2. No CSS selectors on the wire, ever.** The app receives an opaque `fieldKey`. `page.fill` and
`page.submit` accept only a key an adapter itself minted, and the agent holds the
`Map<fieldKey, WeakRef<Element>>` per tab. A compromised app can only aim at elements an adapter
already classified. **If you ever add a selector parameter, that is the moment this becomes a
bot.**

**3. No general fetch for pages.** The extension never fetches an arbitrary URL on an app's
behalf. Otherwise it would be a general-purpose CORS bypass.

---

## Permission engine

Enforcement lives **entirely in the background worker**. Content scripts and page-side code can be
tampered with by whatever compromised the page, so any check there is a UX convenience, never a
guarantee.

Deny fast, every action, no exceptions. **Any thrown error means deny. Never fail open.**

```
 1. settings.enabled                                 -> KILL_SWITCH
 2. envelope shape + version + |now-ts| < 30s        -> BAD_ENVELOPE / STALE
 3. registry[appId].origins includes sender.origin   -> APP_ORIGIN_MISMATCH
 4. session live + belongs to the REQUESTING tab     -> SESSION_*
 5. registry ceiling allows capability               -> CAPABILITY_DENIED
 6. user grant includes capability                   -> CAPABILITY_DENIED
 7. site policy: TARGET hostname blocked?            -> HOST_BLOCKED
 8. TARGET hostname in the user's allowlist          -> HOST_DENIED
 9. permissions.contains({origins:[target]})         -> BROWSER_PERMISSION_MISSING
10. TARGET tab in scope                              -> TAB_OUT_OF_SCOPE
11. grade needed <= min(site maxGrade, user maxGrade) -> GRADE_TOO_HIGH
12. limits.check(hostname, action)                   -> LIMIT_EXCEEDED / COOLDOWN
13. G2 only: approval signature, text hash, destination, window   -> APPROVAL_INVALID
14. execute, then limits.commit() + audit.append()
```

- **Two different tabs, deliberately.** The **requesting tab** (step 4) is where the app and the
  gateway live. Binding the session there answers *"is this really the app that opened this
  session?"* The **target tab** (steps 8–10) is where the action happens, and it may be any tab on
  an allowed hostname.
- **Step 9 is not redundant with step 8.** The user can revoke a permission in the browser at any
  time without touching our storage. Always ask the browser.
- **Counters increment on success (14); cooldowns stamp on attempt (12).**
- **Merge rule:** `hosts = intersect(...)`, `grade = min(...)`, `cap = min(...)`. Write
  `intersect` and `min` as the *only* combiners; no code path may union or relax.
- **Tested exhaustively.** The engine is a handful of pure functions with an enumerable input
  space. Test every combination, plus a property test: **for any inputs, the effective grant is a
  subset of the user's grant.**

### Site policy (C9)

| Layer | Who sets it | May it loosen? | Where it lives |
|---|---|---|---|
| **Hard blocklist:** non-web schemes (`about:`, `chrome:`, `moz-extension:`, `file:` …), identity-provider sign-in pages, payment, password managers, extension stores, government suffixes (`*.gov` …). Banks can't be listed one by one: they are protected by the allowlist itself plus live blocks | compiled in | never | `core/policy/blocklist.ts` |
| **Bundled site policy:** per hostname, `maxGrade`, `dailyCap`, `minSpacingSeconds`, notes | each release, reviewed in this public repo | it *is* the ceiling | `extension/site-policy.json` |
| **Live site policy:** blocked hostnames, lower caps, recommended destinations | admins in the panel, from user proposals | **no**: tighten-only | `ext.competer.xyz/api/public/site-policy` |
| **User settings:** the hostname allowlist, the user's own stricter caps | the user | only within the layers above | browser permissions + `chrome.storage` |

- **Effective policy:** `min(bundled, live, user)` for every number, `blocked = any layer blocks`,
  and `allowed = userAllowlist − blocked`.
- **Remote data can only shrink** what the extension does. A forged or broken live list can at
  worst block things. A live entry that tries to raise a value is ignored and logged.
- **Recommended destinations grant nothing by themselves.** They are suggestions in the panel; the
  user still allows each hostname through the browser's prompt.
- **Fetching:** at startup, when the panel is connected, and every **48 hours** via `alarms`, without
  cookies, and only if the browser already holds the panel origin's permission. Validated with
  zod; a list with a lower version than the stored one is refused (no rolling back a block). A failed fetch keeps
  the last good copy, then falls back to the bundled list alone.
- **Open item:** how the live list proves it is trustworthy (C9). Until then, admins publish only
  tighten-only changes, so the worst case is over-blocking.

**Default grades in the bundled policy (R1):**

| Hostnames | maxGrade | Why |
|---|---|---|
| `www.reddit.com`, `old.reddit.com` | G1 | Self-promotion rules differ per subreddit; automated posting risks bans |
| `www.producthunt.com` | G1 | Comments and discussions only; never vote requests |
| `www.indiehackers.com` | G1 | Community posting |
| Discourse forums the user adds | G1 | Per-forum rules |
| Directories and submission forms the user adds | G1 (G2 candidate in R2) | Forms meant to be submitted |
| `www.linkedin.com`, `x.com`, `discord.com`, `web.telegram.org`, `www.instagram.com`, `web.whatsapp.com`, `www.facebook.com` | **G0**, and no adapter before R3 | Native providers (C2) or platforms that ban self-bots |
| `news.ycombinator.com` | G0 | Promotion is against its guidelines |

### Autonomy grades

| Grade | What happens | Who confirms |
|---|---|---|
| **G0 Read** | Read the page; send structured data to the app tab | The browser's permission prompt, per hostname |
| **G1 Prefill** | Fill the box, read it back. **The user clicks the site's own Post or Send button** | The user, on the page |
| **G2 Approved send** (R2) | The extension clicks the adapter-declared submit button, now or at a scheduled time while the browser is open, for an item the user approved in `ext.competer.xyz` (or, optionally, in the Mini App) | The user, ahead of time, word for word |
| *never* | Content nobody approved, chosen and posted by AI | Not offered |

> **Invariant, permanent:** the extension clicks a committing button only for an item that carries
> a **valid approval of exactly this text for exactly this destination**. Unclassified buttons are
> never clicked. A chat reply ("ok") to a bot is never an approval; only the Approve button in the
> panel or a Mini App card counts.

**How G2 is enforced (R2):**
1. **Signed approvals.** The panel server signs each approval (Ed25519) over the user id, the item
   id, `sha256(text)`, the destination (hostname plus the adapter-resolved target, such as a
   subreddit or thread) and a time window. The public keys (the current one and the next, so the
   key can be rotated) are pinned in the bundled app registry. A page script cannot forge one.
2. **Live checks before submit.** The extension verifies the signature, fills the text, reads the
   box back and compares the hash, and reads the real destination from the page (the
   recipient-swap rule). Only then does it click the adapter-declared submit button.
3. **A visible queue with a cancel window.** The popup's activity view and the panel's live page
   show what is about to go out, by default two minutes before each send.
4. **Limits.** The per-site maximum grade and caps, a daily G2 cap, stop on the first error or
   removal, the kill switch, and one audit entry per send carrying the approval id.
5. **"Approve only in Telegram"**, an optional user setting. Mini App approvals are authenticated
   by Telegram's initData, so script injected into the panel's site (XSS) cannot fake them.

Residual risk: anyone holding the user's CompeteR session can approve. Steps 3–5 bound the damage
([THREAT-MODEL.md](THREAT-MODEL.md) §7).

**Click classification** still decides what may ever be clicked:

| Class | Examples (multi-language) | Rule |
|---|---|---|
| **Committing** | Post · Submit · Send · Reply · Confirm · Delete · Buy · Pay<br/>*Absenden · Senden · Antworten · Bestätigen · Löschen* | Only through `page.submit` with a valid approval (G2), and only if the adapter declared it |
| **Navigational** | Next · Continue · Preview · Show more<br/>*Weiter · Vorschau* | Adapter-declared only; never needed in R1 |
| **Unclassified** | anything else | **Never clicked** |

### Quotas

| Quota | Window | Purpose |
|---|---|---|
| fills per hostname | per day (`dailyCap`) + `minSpacingSeconds` | platform safety and blast-radius cap |
| submits per hostname (R2) | per day, plus the global G2 cap | the same, for G2 |
| page reads | per hour | runaway-loop protection |
| pending prompts | concurrent | stops a compromised app from flooding the user with prompts |

### Storage under MV3

The service worker is killed after about 30 s idle and can die mid-`await`, so **module-level
variables silently reset**. All state lives in `chrome.storage`.

- **A versioned schema with a migration runner from day one.**
- **Window keys are derived, never scheduled:** `windowStart = floor(now/windowMs)*windowMs`.
- **Every counter mutation goes through a promise-chained mutex.**

---

## Adapter contract

```ts
export interface Adapter {
  readonly id: string;
  readonly version: number;
  readonly match: {
    hosts: string[];            // "www.reddit.com" | "*.example-forum.org": compared with URL.hostname
    pathPrefixes?: string[];
    pathExclude?: string[];
  };
  readonly provides: readonly Capability[];   // the engine intersects this with the grant
  detect?(doc: Document): boolean;            // forum software on any hostname (Discourse)

  readMeta?(ctx: AdapterContext): PageMeta | null;            // community name, thread title
  readRules?(ctx: AdapterContext): CommunityRules | null;     // the rules text shown on the page
  readSignals?(ctx: AdapterContext): Promise<Partial<PageSignals> | null>;  // 0.2.0: posted at, comments, score, locked, archived (numbers and yes/no only)
  readFields?(ctx: AdapterContext): DetectedField[];          // compose box(es) + limits
  resolveField?(ctx: AdapterContext, fieldKey: string): HTMLElement | null;
  submitTarget?(ctx: AdapterContext): { submitKey: string; label: string } | null;  // R2
}
```

Dispatch is **ranked by specificity**: more host labels first, then a longer path prefix.

**R1 adapters:**

| Adapter | Covers | Notes |
|---|---|---|
| `generic` | any `textarea` or `contenteditable` box on an allowed hostname | the fallback: labels, `maxlength`, live counters |
| `reddit` | post and comment boxes on `www.reddit.com`; the community's rules from Reddit's own `/r/<sub>/about/rules.json`, fetched same-origin in the user's tab | new work: CompeteR-2's old `extension/content/reddit_scraper.js` only *reads posts* |
| `discourse` | every forum running Discourse, **detected** by its generator meta tag on any hostname the user allowed | one adapter, many forums |
| `producthunt` | comment and discussion boxes | no voting, ever |
| `indiehackers` | post and comment boxes | |

`setFieldValue()` (the framework-safe fill that writes through the native value setter and
dispatches `input`/`change`) and `inferLabel()` (accessible-name resolution) are re-implemented
here with tests. Rich-text editors (`contenteditable`) get a fill path per adapter, because a
plain value write doesn't reach them.

**Authoring loop:** open a real page, and **Diagnostics** in the popup runs the generic adapter
and shows what it found. Save the page's HTML as a fixture, adjust the site adapter, and let
`vitest` assert the expected fields and limits.

**Remote updates (later):** Chrome forbids remotely hosted *code*. Adapter logic ships in the
bundle. A declarative selector pack (pure data, validated with zod, version-pinned) may be fetched
later, and like the site policy it may only shrink what the extension does.

### Character-limit detection

Part of the prefill technology in R1. The first reliable hit wins:

1. a `maxlength` attribute `> 0` (authoritative);
2. the text of the `aria-describedby` target, matched against `/max(?:imum)?\s+(\d+)\s+(characters?|words?)/i`;
3. sibling counter elements (`0/300`, `300 characters remaining`): the **live counter** reflects
   the user's real account limit;
4. label or placeholder prose;
5. an adapter declaration.

`maxChars` and `maxWords` are tracked separately, and `maxCharsSource` is always reported, so the
panel can show *why* it thinks the limit is 300.

---

## The panel: `ext.competer.xyz`

A CompeteR module like CompeteR-TG: the shared login, and its own tables in the shared Supabase
project. Since the C4ext split it is **two apps on one origin**: this repository's `panel/` keeps the
extension controls (`/extension`, the site policy admin and `/api/public/site-policy`), so what the
extension trusts stays public and auditable; the private **C4ext** app serves everything else in
the table below. nginx routes by path (`panel/src/lib/panel-apps.ts`), so the extension's gateway
works on every page with no extension change.

| Area | What it does | New UI? | Risk / note |
|---|---|---|---|
| **Outbound channels** | The user creates and edits channels (a subreddit, a forum, a directory) with tone, rules, limits and language, like DM templates. Seeded from curated destinations. Reddit, X and Bluesky settings move here from CompeteR-2's `/channels` (UI move only; same Supabase project) | yes | low |
| **Outbound actions** (`ext_actions`) | One row per post or comment to place: the draft, the destination, a status, **Approve** (ready for G2), and **Open and prefill** | yes | the approval is app-side (THREAT-MODEL §7) |
| **Live activity** | What the extension is doing now and the last actions, read through the gateway | yes | low |
| **Admin** | The live site policy, destination curation, and the review queue for user proposals ("add this site", "my post was removed") | yes | a poisoned list can only tighten (C9) |
| **`/api/public/site-policy`** | The live list for the extension: no session, cacheable, excluded from middleware | no | tighten-only |
| **Drafting** | Per-destination drafts with the user's AI provider and keys (shared `profiles` columns), following CompeteR's pipeline | partly | needs CompeteR-2's `ENCRYPTION_SECRET`; same no-rotation caveat |

Links in from CompeteR: a "Promote this post" link in CompeteR-2 opens the panel with the post
preselected, and the panel's side menu gets the same app switch as CompeteR-2 and CompeteR-TG.

### Database

- **Shared Supabase project.** Tables, indexes, constraints and functions are all `ext_`-prefixed
  (`ext_channels`, `ext_destinations`, `ext_actions`, `ext_policy_entries`, `ext_proposals`).
  The panel never alters another module's objects.
- **Migrations** live in `supabase/migrations/`, are idempotent, and are applied **by hand** in
  the Supabase SQL editor, like CompeteR-2 and CompeteR-TG.
  - No `storage.*` statements (CompeteR-2 gotcha 2).
  - Every server-only function gets `REVOKE ALL … FROM PUBLIC, anon, authenticated` (gotcha 15).
- **RLS on every table.** Users see their own channels and actions. Curated destinations and the
  published policy are readable by all signed-in users and written only with the service role.
- **Admin** is the panel's own `ADMIN_EMAILS` list, as in CompeteR-TG (`requireAdmin()` on every
  `/api/admin` route), never by hiding UI. CompeteR-2's `profiles.is_admin` is not read.
- **Site policy tables** (`001_ext_site_policy.sql`): `ext_policy_entries` and the append-only
  `ext_policy_history`, whose newest id is the list's version. Service role only: RLS with no
  policies, and table privileges revoked from `anon`/`authenticated`.
- **Checked in CI:** `scripts/check-migrations.sh` applies every migration twice in a plain
  database and in one with a CompeteR-2 stub, then runs `supabase/tests/rls_check.sql` and
  `shared_check.sql`.
- **Public repo, public schema.** The schema and the RLS policies are visible, which is fine,
  because security rests on RLS, not on secrecy. Secrets live only in the server's `env_file`.

### Deployment

It follows CompeteR-2's `DEPLOYMENT.md`.

- **Image:** `.github/workflows/panel-image.yml` builds the private `l1toshareip/c4br` (`:latest`
  and `:<sha>`) from `panel/` and pushes it to Docker Hub, on main, `v*` tags or by hand. Its
  first step names any missing build value.
- **Service:** `ext_panel` in CompeteR-2's `deploy/docker-compose.production.yml` (CompeteR-2 #103),
  on `shared_competer_network` with `mem_limit: 512m` like `competer_tg_service` and
  `env_file: .env.ext` (template: `deploy/.env.ext.example`). Step by step: `deploy/README.md`.
- **nginx:** `deploy/nginx-ext.competer.xyz.conf` is the server block for `conf.d/` on the server,
  with the resolver and variable `proxy_pass` CompeteR-2 uses against 502s after a deploy, plus a
  certbot certificate and a Cloudflare DNS record.
- **Deploy:** `docker compose pull ext_panel && docker compose up -d && docker exec nginx_proxy
  nginx -s reload`. Run the nginx reload every time.
- **Build-time values:** `NEXT_PUBLIC_AUTH_COOKIE_DOMAIN=.competer.xyz` (the same value as in the
  other apps), `NEXT_PUBLIC_SUPABASE_*`.
- **Runtime secrets:** `SUPABASE_SERVICE_ROLE_KEY` and `ADMIN_EMAILS` (8a); `ENCRYPTION_SECRET`
  (CompeteR-2's) from 8c, for drafting; in R2 `C4BR_APPROVAL_KEY` (plus its next key).
- **`AUTH_NEXT_ORIGINS` in CompeteR-2** gets `https://ext.competer.xyz`, so sign-in can return
  there.

The extension itself is not in Docker: `release.yml` builds the Firefox and Chrome zips on a `v*`
tag and attaches them to a GitHub release.

### CI

- **`ci.yml`:** three jobs. `extension`: typecheck, `vitest`, both builds, the zips as artifacts.
  `panel`: lint, typecheck, `vitest`, `next build`, and a Docker image build (not pushed).
  `migrations`: `scripts/check-migrations.sh` on Postgres 16.
- **`panel-image.yml`:** on main (panel changes) and `v*` tags, build and push the panel image.
- **`release.yml`:** on a `v*` tag, `npm run build-for-amo` (unminified Firefox build), zips, AMO
  signing, and a GitHub release.

---

## Build order by release

**R1, v0.1, the first AMO listing**

1. **Repo and toolchain:** WXT + TypeScript + Vitest, the panel skeleton, CI.
2. **`core/protocol/`:** `c4br.v1`, capabilities, grades, zod schemas. A leaf, written first.
3. **Gateway, router and consent window:** prove `hello` → `session.open` → consent →
   `permissions.request` → `registerContentScripts` end to end against the panel. The riskiest
   integration, done before the policy code.
4. **Policy engine and site policy:** checklist steps 1–12, the kill switch, the bundled policy,
   the live tighten-only merge, versioned storage. Exhaustive tests and the subset property test
   before first use.
5. **Agent, adapter registry and the R1 adapters,** with `page.read`.
6. **`page.fill` (G1)** with read-back and character limits.
7. **Popup:** status, kill switch, activity view, Diagnostics.
8. **Panel**, in three PRs:
   - **8a:** the module skeleton (shared login, app switch with the puzzle piece), `/extension`,
     the site policy (public endpoint, admin page, `ext_` migration), the extension's 48-hour
     fetch, CI and deploy files;
   - **8b:** outbound channels, curated destinations, propose and approve;
   - **8c:** outbound actions with drafting, Approve, "Open and prefill", live activity.
9. **Publication P0 and P1** ([PUBLISHING.md](PUBLISHING.md)): open-source readiness, then an AMO
   unlisted beta, then AMO listed v0.1.

**R2**

10. **G2 approved send:** signing in the panel, steps 13–14, `page.submit`, the cancel window,
    caps.
11. **Mini App approval cards** (Competer-TG-bot) and the "approve only in Telegram" setting.
12. **CompeteR-TG channel settings** in its account settings.

**R3**

13. **Capture and context** (K1, K3–K6 in [USE-CASES.md](USE-CASES.md)), with read-only (G0)
    adapters for LinkedIn, X and Telegram Web.
14. **Task intake:** a generic way for other CompeteR modules or tools (for example an AEO
    tracker) to hand tasks to the extension.
15. **Chrome Web Store** submission (budget two weeks).

Every step is tracked under the `C4br R1`, `C4br R2` and `C4br R3` tracker issues; the app-side
work is in [INTEGRATION.md](INTEGRATION.md).

### Verification (R1)

1. Load unpacked in Firefox and connect from `ext.competer.xyz`. Expect the browser's own prompt
   for the panel origin.
2. **Deny once and confirm the action fails closed.**
3. Open and prefill a comment on a real subreddit. Confirm the box holds the exact text (hash
   read-back), the limit and its `maxCharsSource` are shown, and the extension does **not** click
   Post.
4. Repeat with the target in a background tab in another window.
5. Flip the kill switch and confirm everything fails closed.
6. Publish a live block for a hostname the user allowed, and confirm it is blocked within one
   fetch.
7. Publish a live entry that *raises* a cap, and confirm it is ignored and logged.
8. Kill the service worker mid-flow (`about:debugging` / `chrome://serviceworker-internals`) and
   confirm nothing is lost.
9. `vitest` is green, including the subset property test and the adapter fixtures.

---

## Risks

| Risk | Severity | Mitigation |
|---|---|---|
| **Policy-engine bug = privilege escalation** | High | `intersect`/`min` as the only combiners; exhaustive tests plus the subset property test; any error denies |
| **Platform terms and account bans** (self-promotion rules, automation bans) | High for users | Native providers at G0; G1 by default elsewhere; per-site caps and spacing; community rules shown before prefill; "never" list ([USE-CASES.md](USE-CASES.md)) |
| **App-side approval** (G2): a stolen CompeteR session can approve posts | Medium (R2) | Signed approvals, live checks, cancel window, caps, kill switch, "approve only in Telegram" |
| **Chrome single-purpose policy** | Medium (R3) | One stated purpose; no unrelated features (the clipper is dropped); see [PUBLISHING.md](PUBLISHING.md) |
| **Chrome spam rule** | Low | The user confirms content and destination (G1 on the page; G2 in the panel) |
| **Other people's data** (thread text, usernames) | Medium | Only what a feature needs, sent on a user action; retention limits; declared in [../PRIVACY.md](../PRIVACY.md) |
| **Rich-text editors resist fills** | Medium | Per-adapter fill paths; read-back verification; fall back to copy-to-clipboard |
| **MV3 service-worker lifecycle** | Medium | All state in `chrome.storage`; kill the worker routinely in development |
| **Panel memory on the 4 GB server** | Low | `mem_limit: 512m`; watch `docker stats` per CompeteR-2's `docs/scalability.md` |
| **Live site policy trustworthiness** | Low (tighten-only) | Open item C9; until then the worst case is over-blocking |

---

## Appendix A: CompeteR-Jobs (on hold)

The first plan targeted CompeteR-Jobs (job applications on Greenhouse and other applicant-tracking
systems). That work is paused, and none of it is in R1–R3. Kept for later triage:

- **Its own extension** (`CompeteR-Jobs/extension/`, WXT + TypeScript) has `inferLabel()`,
  `detectFields()` and an unused `setFieldValue()` in `utils/fields.ts`. C4br re-implements these
  ideas with tests and may compare against them once that repo is attached to a session again.
- **App-side backlog** if Jobs ever uses C4br:
  - store `max_chars`/`max_words` per Q&A answer and dedupe rescans;
  - accept limits per question in its extension API;
  - budget the answer drafting to the detected limit;
  - scoped, expiring, revocable extension tokens.
- **Deployment note:** `jobs_competer_service` runs in the same production compose; nothing in this
  plan changes it.
