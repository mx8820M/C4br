# A multipurpose, permission-scoped browser extension framework

## Context

The goal is one browser extension, maintained in **one open-source repository**, that many apps can
drive — while the end user keeps hard control over which domains it may touch and what it may do
there. Trustworthiness is the product: the reason to use this rather than a bespoke extension per app
is that permissions, limits, and an audit trail are enforced in one auditable place.

[CompeteR-Jobs/extension/](../CompeteR-Jobs/extension/) is **deprecated** once parity is reached —
frozen, not deleted, with its useful code ported into the new repo.

### Decisions taken

| Decision | Choice |
|---|---|
| Repository | **An entirely new repository** — not a GitHub fork, not a branch. Seeded with refhub's source so its citation functionality keeps working, with a `NOTICE` recording the GPL-3.0 origin. **No deletion of existing features.** |
| Control UI | Hosted on a **dedicated subdomain** (`bridge.competer.xyz`), deployed as one more service in the existing Caddy + Docker Compose setup. No app-repo changes needed. |
| SDK / React components | **Deferred.** The panel is the first and only protocol consumer for now. |
| App-repo changes | **All backlogged** — implement after the extension side is settled. |
| Licensing | **GPL-3.0 throughout**, deliberately: forks must open-source, so improvements stay visible. |
| Store listing | **Not optimizing for Chrome review yet.** Dev-mode load in Chrome; attempt a Firefox listing first. |
| Unipile | **Explicitly out of scope.** No dependency, no account, no per-user cost. |
| Cron / background automation | **Deferred.** |
| App #2 | Details to come later. |

### What already exists, and what gets reused

**refhub (GPL-3.0), seeded into the new repo:** ~2,450 lines of vanilla JS ES modules, MV3, no build
tooling (`cp -r src dist`), no TypeScript, no tests. A citation clipper. **It keeps working.** Its
`translators/` directory is the seed of the adapter idea; `scripts/build.mjs`'s build-time config
templating with an `allowCustomUrls` production lock is a pattern worth generalizing.

**Ported from [CompeteR-Jobs/extension/](../CompeteR-Jobs/extension/) (WXT + TypeScript):**

| Asset | Location | Use |
|---|---|---|
| `inferLabel()` — accessible-name resolution | [utils/fields.ts:29-58](../CompeteR-Jobs/extension/utils/fields.ts#L29-L58) | Question extraction. The best code in either repo. |
| `detectFields()` | [utils/fields.ts:60-80](../CompeteR-Jobs/extension/utils/fields.ts#L60-L80) | **Seed of the generic ATS adapter** — already finds textareas and question-like inputs on any page |
| `setFieldValue()` — framework-safe fill | [utils/fields.ts:83-92](../CompeteR-Jobs/extension/utils/fields.ts#L83-L92) | **Written and never imported.** Phase-2 autofill is already solved. |
| LinkedIn card scraper | [utils/linkedin.ts](../CompeteR-Jobs/extension/utils/linkedin.ts) | Becomes a LinkedIn adapter |
| Background RPC envelope | [utils/messages.ts](../CompeteR-Jobs/extension/utils/messages.ts) | Informs the protocol design |

**Deployment conventions from [CompeteR-Jobs/deploy/](../CompeteR-Jobs/deploy/) and
[DEPLOYMENT.md](../CompeteR-Jobs/DEPLOYMENT.md), matched exactly:** Caddy 2 with auto-HTTPS · one
compose stack per service under `/opt/<name>/` · GitHub Actions → Docker Hub (`l1toshareip/*`) → SSH
`docker compose pull && up -d` · Cloudflare DNS · multi-stage Next.js standalone Dockerfile running
non-root · build-time `NEXT_PUBLIC_*` args, runtime secrets in a server-side `.env`.

---

## Approach: new repo, additive, nothing removed

**Toolchain:** WXT with `allowJs: true` and a non-strict `tsconfig` for legacy files. This is what
makes "keep functionality without a rewrite" work — refhub's existing `.js` modules run untouched,
WXT takes over the MV3/Firefox dual build (replacing the hand-rolled manifest generation in
`build.mjs`), and every *new* file is TypeScript. Migration is file-by-file and optional.

### Install experience: no permission prompt at all

| Manifest approach | What the user sees at install |
|---|---|
| `host_permissions: ["https://*/*"]` (refhub today) | "Read and change all your data on all websites" |
| `host_permissions: [<a few named sites>]` | A smaller list of those sites |
| **`optional_host_permissions`** ← ours | **Nothing.** No permission prompt whatsoever |

Prompts arrive later, **in context**, one domain at a time, when the user already understands why
("you clicked Scan on a Greenhouse page → allow on `boards.greenhouse.io`?"). Contextual prompts
convert far better than install-time walls of warning.

The curated list of known-good sites lives in the **panel UI**, not the manifest: a "Recommended
sites" section where each entry is a one-click enable that triggers the browser prompt for that one
domain. Same reassurance, no scary gate, and users can still add their own.

> ⚠️ **Pre-submission blocker (not now):** refhub ships
> `host_permissions: ["https://*/*","http://*/*"]` unconditionally. The framework must ship
> `optional_host_permissions` instead.
>
> The citation feature then uses **`activeTab` for click-to-clip** (the clicked tab, at the moment of
> the click — no prompt, no permanent grant). Its **background enrichment fetches of *other* pages
> are not dropped**: they run against publisher domains the user has granted, exactly like any other
> framework capability. Earlier drafts said enrichment "gets dropped or needs an on-demand request";
> that is superseded by the cross-tab decision below.

### Acting across tabs — and why no cookies are involved

Granted host permissions (not `activeTab`) are what the framework uses, because they allow:

1. **Acting on any open tab** on a granted domain, in any window — the extension runs code *inside*
   that tab, which is already logged in.
2. **Background-fetching** a granted domain that isn't open anywhere — `fetch(url, {credentials:
   "include"})` and **the browser attaches the user's cookies automatically**.

Neither reads a cookie. Cookie *forwarding* is only needed when a **third-party server** must
impersonate the user, which this design never does. Requires the `tabs` permission to enumerate
targets.

> Keep distinct: *acting across tabs when the user triggers it* is in scope. *Acting on a schedule
> with nobody present* is the deferred cron question — same plumbing, different trust question.

### Cookie forwarding: deleted, and nothing breaks

refhub has **two** PDF paths and only one uses cookies:

- `uploadPdfViaBrowserFetch` (`src/js/background.js:412`) — browser fetches with
  `credentials: "include"` (line 417), PUTs bytes straight to Drive. **No cookie access.** Already
  the path used for Cloudflare-protected and presigned URLs, i.e. the more robust one.
- `uploadPdfBySourceUrl` (line 475) — ships `cookie_header` to the backend so *it* can download.

**Action:** make `fetchAndUploadPdf` always take the browser-fetch branch; delete
`uploadPdfBySourceUrl`, `buildCookieHeader`, `isSessionBoundPdfUrl`, and the `cookies` permission.
The citation PDF feature keeps working. Removed code is preserved verbatim in
`orphaned/cookie-forwarding/` with a **`cookie_forward_rewire.md`** documenting the backend contract
(`POST …/pdf` with `source_url` / `cookie_header` / `referer`) and the exact steps to reinstate it.

> **Firefox note:** even self-distributed ("unlisted") extensions must be **signed by Mozilla** to
> install permanently on release Firefox — unsigned builds only load temporarily via
> `about:debugging`. Unlisted AMO signing is quick and involves no public listing.

---

## Architecture

### The four components (README content)

1. **The web app** (the panel, or `jobs.competer.xyz`) — an ordinary website. It *asks* for things.
   It is never trusted.
2. **The bridge** — a tiny piece of the extension living *inside the web app's tab*. The only door
   between a website and the extension. It passes notes through and adds nothing.
3. **The brain** (background worker) — lives outside any tab, where no website can reach it. Holds
   every rule, checks every request, keeps the log. Nothing happens without its say-so.
4. **The agent** — a piece of the extension living *inside the target site's tab* (Greenhouse,
   LinkedIn). Reads the page and, later, fills fields. Does only what the brain instructs.

One sentence for a slide: **Websites ask, the brain decides, the browser confirms, the agent acts,
everything is logged.**

```mermaid
flowchart LR
    subgraph AppTab["Your app's tab — e.g. bridge.competer.xyz"]
        App["Web app<br/>(asks for things)"]
        Bridge["Bridge<br/>(the only door)"]
        App -- "postMessage" --> Bridge
    end

    subgraph Ext["Extension — no website can reach this"]
        Brain["Brain<br/>rules · limits · audit log"]
        Consent["Consent window<br/>(real browser window)"]
        Brain <--> Consent
    end

    subgraph Target["Target site's tab — e.g. Greenhouse"]
        Agent["Agent<br/>reads page · mints fieldKeys"]
        Page["The page"]
        Agent --> Page
    end

    Bridge -- "runtime.sendMessage" --> Brain
    Brain -- "only if every check passes" --> Agent
    Agent -- "results" --> Brain
    Brain -- "results + audit id" --> Bridge
    Brain -- "net.send: path only,<br/>pinned to app origin" --> AppAPI["Your app's API"]
```

```mermaid
sequenceDiagram
    participant U as User
    participant App as Web app
    participant Br as Bridge
    participant Brain as Brain
    participant Ch as Browser
    participant Ag as Agent (Greenhouse tab)

    U->>App: clicks "Scan questions"
    App->>Br: request: page.read on greenhouse.io
    Br->>Brain: forwards + browser-stamped origin
    Brain->>Brain: 14-step checklist
    alt first time on this site
        Brain->>Ch: chrome.permissions.request
        Ch->>U: browser's own prompt
        U->>Ch: Allow
    end
    Brain->>Ag: read fields
    Ag->>Ag: find questions + char limits, mint fieldKeys
    Ag->>Brain: [{fieldKey, label, maxChars}]
    Brain->>Brain: count + log
    Brain->>Br: results
    Br->>App: results
    App->>U: questions with limits
```

### Transport: a postMessage bridge, not `externally_connectable`

`externally_connectable.matches` is **static in the manifest**, so using it means every new
integrating origin requires a new extension release. The transport is therefore:

```
web page  ──window.postMessage──▶  bridge content script  ──runtime.sendMessage──▶  background
```

with the bridge registered **at runtime** via `scripting.registerContentScripts()` after the user
grants host permission through `chrome.permissions.request()`.

This is also the security story: Chrome's own per-origin permission prompt becomes the outermost
enforcement layer, so "it cannot touch a domain you didn't approve" is a claim the browser backs.
The first consumer is the panel — the protocol is dogfooded against your own UI before any third
party sees it.

### Repo layout

```
<new-repo>/                            GPL-3.0
├─ LICENSE.md · NOTICE                 NOTICE: "Contains code derived from refhub-extensions (GPL-3.0)"
├─ README.md                           four components + both Mermaid diagrams
├─ src/                                ← refhub's existing code. UNTOUCHED, still works.
│  ├─ js/background.js                 (citation clipper — cookie path removed, rest left alone)
│  └─ js/translators/                  (scholarly adapters — left alone, ported later)
├─ framework/                          ← all new extension work, TypeScript
│  ├─ entrypoints/
│  │  ├─ background/                   router · sessions · policy · sole network egress
│  │  ├─ bridge.content.ts             DYNAMIC — injected only into granted app origins
│  │  ├─ agent.content.ts              DYNAMIC — injected only into granted target hosts
│  │  ├─ consent/                      real extension window — anti-clickjacking
│  │  └─ popup/                        status · kill switch · Diagnostics (always local)
│  ├─ core/
│  │  ├─ protocol/                     envelope, capabilities, zod schemas — a LEAF, write first
│  │  ├─ policy/                       evaluate · grants · limits · blocklist · classify
│  │  ├─ storage/                      versioned schema + migrations + write mutex
│  │  ├─ audit/                        capped ring buffer
│  │  └─ adapters/                     registry + sites/ + fixtures/
├─ panel/                              ← control panel (Next.js + Mantine, matches your apps)
│  ├─ Dockerfile                       same multi-stage standalone pattern as CompeteR-Jobs
│  └─ src/
├─ orphaned/cookie-forwarding/         removed code + cookie_forward_rewire.md
├─ deploy/                             compose + Caddy
└─ .github/workflows/                  ci.yml · deploy.yml · release.yml
```

### Wire protocol

Two programs sharing no memory, exchanging plain data. The **envelope** is the standard wrapper; the
**payload** is the content.

```ts
export const CHANNEL = "bridge.v1";

export type Capability =
  | "page.read"      // extract structured data — read-only
  | "page.fill"      // set a form field value — never submits
  | "page.click"     // activate an element — see classification
  | "page.navigate"  // open or navigate a tab
  | "net.send";      // post results back to the app's own API

export type Tier = "auto" | "confirm" | "draft-only";
export type Autonomy = "low" | "high";

interface Envelope {
  channel: typeof CHANNEL;
  v: 1;
  msgId: string;
  ts: number;                  // reject if |now - ts| > 30_000
}

export interface Request<P> extends Envelope {
  dir: "p2e";
  kind: string;
  appId: string;               // CLAIMED — must be verified against sender origin
  sessionId?: string;
  nonce: string;
  payload: P;                  // EVERY field here is attacker-controlled
}

export interface DetectedField {
  fieldKey: string;            // opaque handle — NEVER a selector
  label: string;
  kind: "textarea" | "text" | "select" | "checkbox" | "radio";
  required: boolean;
  maxChars: number | null;
  maxWords: number | null;
  maxCharsSource: "attr" | "counter" | "describedby" | "label" | "adapter" | null;
}
```

### Three load-bearing security rules

**1. Origin is never read from the payload.** The bridge validates
`event.source === window && event.origin === location.origin`; the background derives the true origin
from `sender.origin` / `sender.tab.id`. An app cannot claim to be someone else because it never gets
to state who it is.

**2. No CSS selectors on the wire — ever.** The app receives an opaque `fieldKey`; `page.fill` and
`page.click` accept only a `fieldKey` an adapter itself minted. The agent holds the
`Map<fieldKey, WeakRef<Element>>` per tab. A compromised app can only aim at elements an adapter
already classified — Submit and "Confirm Trade" are unreachable. **If you ever add
`page.click.selector`, that is the moment this becomes a bot.**

**3. `net.send` takes a `path`, never a URL.** The base is pinned to the app's registered origin at
handshake. Without this you have shipped a general-purpose CORS bypass.

---

## Permission engine

Enforcement lives **entirely in the background worker**. Content scripts and page-side code can be
tampered with by whatever compromised the page, so any check there is a UX convenience, never a
guarantee. *If the page-side enforces a limit and the background doesn't, the limit does not exist.*

Deny-fast, every action, no exceptions. **Any thrown error → deny. Never fail open.**

```
 1. settings.enabled                                 -> KILL_SWITCH
 2. envelope shape + version + |now-ts| < 30s        -> BAD_ENVELOPE / STALE
 3. registry[appId].origins includes sender.origin   -> APP_ORIGIN_MISMATCH
 4. session live + belongs to the REQUESTING tab     -> SESSION_*
 5. registry ceiling allows capability               -> CAPABILITY_DENIED
 6. user grant includes capability                   -> CAPABILITY_DENIED
 7. hard + admin blocklist on TARGET host            -> HOST_BLOCKLISTED
 8. TARGET host in effective.hosts                   -> HOST_DENIED
 9. chrome.permissions.contains({origins:[target]})  -> BROWSER_PERMISSION_MISSING
10. TARGET tab in scope                              -> TAB_OUT_OF_SCOPE
11. for page.click: classify target -> committing?   -> always needs confirmation
12. limits.check(appId, key, threadId)               -> LIMIT_EXCEEDED / COOLDOWN
13. tier + autonomy: auto -> run | confirm -> prompt | draft-only -> proposal
14. execute, then limits.commit() + audit.append()
```

**Two different tabs, deliberately.** The **requesting tab** (step 4) is where the app and bridge
live — binding the session there answers *"is this really the app that opened this session?"* The
**target tab** (steps 8-10) is where the action happens, and may be **any tab on a granted domain,
in any window**. Tab scope is a user setting: *any granted tab anywhere* (default) / *this window
only* / *an explicit tab group* / *active tab only*.

Three details that are easy — and expensive — to get wrong:

- **Step 9 is not redundant with step 8.** A user can revoke a host permission from
  `chrome://extensions` at any time without touching your storage. Always ask the browser.
- **Counters increment on *success* (14); cooldowns stamp on *attempt* (12).** A failed action
  doesn't burn quota, but it does start the cooldown, so failures can't be retried free in a loop.
- **Merge rule:** `hosts = intersect(...)`, `tier = strictest(...)`, `max = min(...)`. Write
  `intersect` and `strictest` as the *only* mutators — no code path may union or relax.

**Why this component is tested exhaustively** — a bug here is not an inconvenience, it is a false
security guarantee: the UI still says "protected" while an app quietly holds a permission the user
never granted. Three real failure shapes: *the wrong set operation* (`union` where `intersect` was
meant → the extension reads Gmail because of a typo), *the wrong ordering*
(`strictest("auto","confirm")` returning `"auto"` → a write executes without asking), and *failing
open* (a storage error mid-evaluation resolving to "allow"). The engine is a handful of pure
functions with an enumerable input space, so test every combination, plus one property test for the
invariant that matters most: **for any inputs, the effective grant ⊆ the user's grant.**

### Three domain lists, three owners

| List | Owner | Effect | Where it lives |
|---|---|---|---|
| **Hard blocklist** — `chrome://*`, `chrome-extension://*`, `about:*`, `file://*`, `accounts.google.com`, `login.microsoftonline.com`, password managers, banking/gov | compiled in; nobody overrides | remove only | `core/policy/blocklist.ts` |
| **Admin blocklist** — competitors, anything the official build must never touch | you, via the panel's Admin UI | remove only | fetched as signed data; bundled snapshot as fail-safe fallback |
| **User allowlist** — sites the user granted via the browser prompt | the user | **the only list that adds** | `chrome.permissions` + `sc.grants` |

`effective.hosts = userAllowlist − adminBlocklist − hardBlocklist`. **An administrator can only ever
remove access, never grant it.** Only the user grants, and only through the browser's own prompt.
Because the repo is open source, the admin list binds the *official distributed build* — that is the
promise being made, and it's the right one.

Admin blocklist mechanics: the panel exposes an Admin UI (CRUD over a `blocked_hosts` list, same
Mantine pattern as `BlocklistAdmin()` in CompeteR-Jobs); the panel serves it as a signed JSON
document at `/api/policy/blocklist`; the extension fetches on startup and every 6h via
`chrome.alarms`, verifies the signature, stores it under `sc.adminBlocklist`. A fetch failure keeps
the last good copy, falling back to the bundled snapshot. Remote data may **shrink** what the
extension does; it can never **expand** what the browser permits.

### Click classification and autonomy grades

What makes `page.click` safe enough to ship. Every clickable target is classified into one of two
classes, and the class determines what autonomy can do with it:

| Class | Examples (classification is multi-language) | Rule |
|---|---|---|
| **Committing** | Submit · Confirm · Delete · Book · Buy · Pay · Send · Apply · Accept<br/>*Absenden · Bestätigen · Löschen · Senden · Buchen* | **Never autonomous at any grade.** Always a human confirmation. |
| **Navigational** | Next · Next Page · Continue · Preview · Show more · Expand<br/>*Weiter · Nächste · Vorschau* | Governed by the autonomy grade |

**Autonomy grade**, set per app in the control panel:

- **Low** — even navigational clicks stop and ask. A pending approval appears in the panel, with a
  Telegram notification if configured.
- **High** — navigational clicks execute automatically. **Committing clicks still always confirm.**

> **Invariant, permanent:** high autonomy promotes *navigation* to automatic. It never unlocks the
> committing class. No setting makes "Submit" autonomous.

Three implementation rules:

- **Unclassified fails closed** — any target we cannot confidently classify is treated as
  *committing*. Unknown → most restrictive.
- **Classification happens in the extension**, from the live element's text, `aria-label`,
  `type=submit`, and form association, plus explicit per-site declarations in adapters which
  override the heuristics. The app never influences a target's class, for the same reason it never
  receives a selector.
- **Opening other extensions is blocked outright** — `chrome-extension://` is in the hard blocklist.

**Telegram is a notifier, not an approval channel.** It says something needs attention and
deep-links to the panel; approval happens in the panel or the extension's consent window. Approving
by replying to a chat message would be a security downgrade — messages are forwarded, spoofed, and
read on locked screens. Per the integration rule, the bot credential lives on the panel's server,
never in the extension.

> Known-hard: the multi-language classifier. Wordlists alone are not enough — icon-only buttons,
> ambiguous labels, `<div role="button">`. This is exactly why unclassified fails closed to
> *committing*, and why adapter declarations override heuristics on the sites you care about most.

### Quotas

Per-capability counters. The machinery matters more than the numbers at MVP.

| Quota | Window | Purpose |
|---|---|---|
| messages per conversation | per thread, **never resets** | the app-#2 handoff rule |
| clicks | per hour | blast-radius cap |
| page reads | per hour | runaway-loop protection (**the only one live at MVP**) |
| `net.send` requests | per minute | stops an app spamming its own API via the extension |
| pending approvals | concurrent | stops a compromised app flooding the user with prompts |

### Storage under MV3

The service worker is killed after ~30s idle and can die mid-`await`, so **module-level variables
silently reset**. All state lives in `chrome.storage`; credentials in `chrome.storage.session`
(memory-only, cleared on browser restart — the right lifetime for a bearer token).

- **Versioned schema with a migration runner from day one.** A *migration* converts v1-shaped stored
  data to v2. Without one, v2 code reading a v1 field gets `undefined` — which may be treated as *no
  limit*. refhub has no version number and no migrations, so its first schema change either breaks
  existing installs or wipes settings.
- **Window keys are derived, never scheduled:** `windowStart = floor(now/windowMs)*windowMs`. A
  scheduled reset timer can't be trusted when the worker is dead; a derived key means a new window
  simply has a new key and the old counter becomes irrelevant. No timer to miss.
- **Every counter mutation goes through a promise-chained mutex** — two tabs both reading 5 and both
  writing 6 loses an action. The mutex serializes writes.
- **`thread` windows never reset** — that's the point of "max 2 messages, then a human takes over".

---

## Adapter contract

Generalizes refhub's `translators/`, with one critical fix. refhub uses
`matches: (url) => /\bdl\.acm\.org\b/i.test(url)` — a substring test over the *whole URL*, which also
matches `https://evil.com/?ref=dl.acm.org` and `https://dl.acm.org.evil.com/`. Harmless for a
citation clipper; disqualifying once a *permission* depends on it. Match on the parsed hostname.

```ts
export interface Adapter {
  readonly id: string;
  readonly version: number;
  readonly match: {
    hosts: string[];            // "boards.greenhouse.io" | "*.greenhouse.io" — vs URL.hostname
    pathPrefixes?: string[];
    pathExclude?: string[];
  };
  readonly provides: readonly Capability[];   // policy engine intersects with the grant

  readMeta?(ctx: AdapterContext): PageMeta | null;
  readFields?(ctx: AdapterContext): DetectedField[];    // the MVP surface
  resolveField?(ctx: AdapterContext, fieldKey: string): HTMLElement | null;  // phase 2
  clickTargets?(ctx: AdapterContext): Array<{ clickKey: string; label: string; class: ClickClass }>;
}
```

Dispatch is **specificity-ranked** (host label count desc, then path-prefix length desc), so
`job-boards.greenhouse.io` beats `*.greenhouse.io` regardless of import order.

**`generic.ts` is the fallback for any site without a specific adapter.** Most of "find the
questions and their character limits" is site-independent — a textarea is a textarea, `maxlength` is
`maxlength`, label-finding is universal. That's ~80% everywhere. A site adapter adds only the three
things that genuinely vary: **where the form is** (form root), **how each question is wrapped**
(field container, so labels map to the right box), and **where the live "0/300" counter sits**
(counter selector). Twenty lines takes a known site to ~100%. Bonus: when a site changes its HTML
and the specific adapter breaks, you fall back to generic and still get most questions instead of
nothing.

**Remote updates (later):** Chrome forbids remotely-hosted *code*. Imperative adapter logic ships in
the bundle; a **declarative selector pack** (pure data) may be fetched, zod-validated and
version-pinned. Rule: *new control flow → release; "the class name changed" → data update.* Remote
data may only ever **shrink** what the extension does; it can never expand what the browser permits.

**Authoring loop — how an ATS adapter gets curated:**

1. Open a real posting → **Diagnostics** in the popup runs the generic adapter and shows what it
   found, what it missed, and where each limit came from (`maxCharsSource`).
2. Save that page's HTML as a test fixture in `framework/core/adapters/fixtures/`.
3. Add or adjust the three site-specific selectors.
4. `vitest` asserts the expected questions and limits come out of the fixture.
5. Ship as a selector pack, or as a release if logic changed.

The fixtures are what stop a fix for Greenhouse silently breaking Lever.

### Character-limit detection

Same constraint, expressed differently per site — check in priority order, first reliable hit wins:

1. `maxlength` attribute where `> 0` — authoritative
2. `aria-describedby` target text → `/max(?:imum)?\s+(\d+)\s+(characters?|words?)/i`
3. Sibling counter elements — `0/200`, `200 characters remaining`
4. Label or placeholder prose
5. `contenteditable` rich-text editors — locate the counter node

Track `maxChars` and `maxWords` separately. Always report `maxCharsSource` so the UI can show *why*
it thinks the limit is 200 — and so the user can correct it in the app's optional limit field.

---

## Deployment — the subdomain as one more microservice

### The structural change: one shared edge proxy

Today [CompeteR-Jobs/deploy/docker-compose.yml](../CompeteR-Jobs/deploy/docker-compose.yml) runs
**its own Caddy bound to 80/443**. Only one process can own those ports, so a second subdomain on the
same server cannot follow that pattern. The fix is one **edge** stack owning the ports plus a shared
Docker network; services join it without exposing ports; Caddy routes by hostname. Adding a service
becomes one Caddyfile block + joining the network.

**`/opt/edge/docker-compose.yml`** — one per server, shared by every service:

```yaml
services:
  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
      - caddy_config:/config
    networks: [edge]

networks:
  edge:
    name: edge          # fixed name so other stacks can reference it as external

volumes:
  caddy_data:
  caddy_config:
```

**`/opt/edge/Caddyfile`** — one block per subdomain. Service names must be unique across the network:

```
(common) {
	header Strict-Transport-Security "max-age=31536000; includeSubDomains"
	encode gzip zstd
}

jobs.competer.xyz {
	import common
	reverse_proxy jobs-app:3000
}

bridge.competer.xyz {
	import common
	reverse_proxy bridge-panel:3000
}
```

**Migration for the jobs stack** (3 changes): rename service `app` → `jobs-app`, delete its `caddy`
service and volumes, add `networks: [edge]` + `networks: { edge: { external: true } }`. Its
`deploy.yml` needs no change.

### This repo's `deploy/docker-compose.yml`

```yaml
services:
  bridge-panel:
    image: l1toshareip/competer-bridge-panel:latest
    restart: unless-stopped
    env_file: .env
    expose:
      - "3000"
    networks: [edge]
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:3000/api/health"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 15s

networks:
  edge:
    external: true
```

Plus `deploy/docker-compose.standalone.yml` — the same service with its own Caddy, identical in shape
to the current jobs file — for a dedicated server or local testing via `bridge.localhost` (Caddy
issues a local cert for `*.localhost` automatically).

**`deploy/.env.example`:** `PANEL_ORIGIN=https://bridge.competer.xyz` (the extension's registry pins
this origin), `EXTENSION_ID=` (for the install deep link), `BLOCKLIST_SIGNING_KEY=` (signs the admin
blocklist document), and later `TELEGRAM_BOT_TOKEN=`.

### The panel service

**Next.js + Mantine, standalone output, the same multi-stage Dockerfile as CompeteR-Jobs** (non-root
`nextjs` user, `NEXT_PUBLIC_*` as build args). Chosen over a static SPA because it needs API routes
— the signed admin blocklist, pending approvals, later `/download/` for extension zips — without a
second container.

Not in Docker: the extension itself is a browser artifact. `release.yml` builds the Chrome and
Firefox zips and attaches them as GitHub release assets; the panel can serve them from `/download/`.

### CI/CD — three workflows, mirroring the existing ones

- **`ci.yml`** — lint, typecheck, `vitest` (policy engine, adapters against fixtures), `wxt build`
  for both browsers.
- **`deploy.yml`** — on push to `main`: checks → build & push `l1toshareip/competer-bridge-panel`
  `:latest` + `:<sha>` → SSH `cd /opt/competer-bridge && docker compose pull && up -d`. Same secrets
  scheme: `DOCKERHUB_*`, `DEPLOY_*`.
- **`release.yml`** — on tag `v*`: `wxt zip` for Chrome + Firefox, unlisted AMO signing, attach to a
  GitHub release.

### DNS

Cloudflare → `competer.xyz` → add `A` record `bridge` → server IP, **DNS only (grey cloud)** until
Caddy obtains its certificate, then optionally proxied with SSL mode **Full (strict)** — exactly the
procedure in DEPLOYMENT.md §5.

---

## Build order — extension repo only

1. **New repo + toolchain.** Seed with refhub source + `NOTICE`. WXT with `allowJs: true`; existing
   `.js` runs untouched. Vitest. Port build-time config templating and `allowCustomUrls`
   (→ `allowUnverifiedApps`). Remove cookie forwarding and orphan it with
   `cookie_forward_rewire.md`.
   **Exit criterion: the citation clipper still works, including PDF upload via browser-fetch.**

   **Docs written in this step** — these exist today only in chat and must be captured in the repo:
   - `README.md` — the four components (web app · bridge · brain · agent) + both Mermaid diagrams
     + the one-line summary: *websites ask, the brain decides, the browser confirms, the agent acts,
     everything is logged.*
   - `docs/THREAT-MODEL.md` — the six scenarios: impersonation · compromised app (XSS) · money &
     subscriptions · research aggregation · clickjacking · confused deputy / recipient swap. Plus
     *"content scripts and page-side code are untrusted conveniences"* and the full-URL-regex trap.
   - `docs/GLOSSARY.md` — the vibe-coding training list: hostname · CSS selector · regex (and regex
     source strings, incl. the ReDoS length cap) · zod validation · DOM · content script · service
     worker.
   - `docs/PLAN.md` — this plan, versioned in git so it stops living in a volatile scratch directory.
2. **`core/protocol/`** — envelope, capabilities, zod schemas, `matchHost()`. A leaf: imports
   nothing. Write first so both sides build against a fixed contract.
3. **Bridge + background router + consent window.** Prove `hello` → `session.open` → consent →
   `permissions.request` → `registerContentScripts` end to end with a hardcoded single-capability
   grant and **no** policy engine. Riskiest integration — do it before the policy code. Consent is
   `chrome.windows.create({type:"popup"})`, never an in-page overlay; shows the **origin** as
   identity, never an app-supplied name.
4. **Policy engine** — steps 1-10, kill switch, three domain lists, versioned storage + migration
   runner. `intersect`/`strictest` exhaustively tested + the subset property test, before first use.
5. **Agent content script + adapter registry + `generic.ts` + `greenhouse.ts` + `page.read`
   executor** + cross-tab targeting. Port `inferLabel()`/`detectFields()` from
   [utils/fields.ts](../CompeteR-Jobs/extension/utils/fields.ts).
6. **`net.send` executor** (origin-pinned) + limits + audit log.
7. **Popup** — status, kill switch, connected apps, audit log, Diagnostics. Always local.
8. **Panel** — grants, per-capability tiers, autonomy grade, domain allowlist + Recommended sites,
   limits, audit history. **Admin UI** for the admin blocklist, served signed at
   `/api/policy/blocklist`; the extension's fetch + verify + fallback path lands in the same step.
9. **Deploy** — `deploy/` files, three workflows, edge stack on the server, jobs-stack migration,
   DNS record, unlisted AMO signing.

### Verification

Load unpacked → connect from `bridge.competer.xyz` → expect Chrome's own host-permission prompt →
**deny once and confirm the action fails closed** → open a real Greenhouse posting with a
character-limited question → scan → confirm questions and limits extracted with correct
`maxCharsSource` → repeat with the posting in a **background tab in another window** → flip the kill
switch and confirm everything fails closed → add a host to the admin blocklist and confirm it is
removed even though the user granted it → force service-worker termination in
`chrome://serviceworker-internals` mid-flow and confirm nothing is lost → `vitest` green including
the subset property test and adapter fixtures → `docker compose up` on the edge stack serves both
subdomains with valid certificates.

---

## Backlog

**App-repo changes (CompeteR-Jobs), deferred:**
- Migration: `qa_answers.max_chars`, `max_words`, `field_key`, `source`, plus a dedup unique index —
  today a second scan of the same page duplicates rows.
- `POST /api/ext/qa` accepts limits per question (it *already* accepts `job_id` and batch
  `questions[]` — the client simply never sends them).
- `draftQaAnswer()` ([src/lib/claude/qa.ts](../CompeteR-Jobs/src/lib/claude/qa.ts)): options-object
  refactor + `maxChars`; hard limit appended *after* the question; `maxTokens` budgeted from the
  limit; one shrink-retry then sentence-boundary truncate. Delete the conflicting `"max 200 words"`
  clause from `SYSTEM_PROMPT`.
- Optional, user-editable "character / word limit" field in the Q&A UI, auto-filled by the extension.
- Jobs stack joins the shared edge network (3-line compose change).
- **Token hardening in the consuming app** — add scope, expiry and revocation to extension tokens.
  Tracked privately; details omitted here because this repository is public.

**Deferred features:** `page.fill` (wire up the already-written `setFieldValue`); `page.click` with
the classifier + autonomy grades; Telegram notifier on the panel server; tab-group scoping; signed
selector packs; React SDK and in-app embedded panels; third-party app registry; Chrome Web Store
submission; **any cron/background automation**; app #2's messaging surface.

**Promising second vertical — read-only research aggregation.** Grant `page.read` across trusted
sources, never grant write, aggregate into the app. High value for information overload, needs none
of the dangerous capabilities, no ToS exposure.

**Unipile: explicitly out of scope.** No dependency, no account, no per-user cost. Noting the flip
side: **avoiding per-seat API fees is a genuine argument for the extension approach** — it rides the
user's existing logged-in sessions, so there is no third-party per-user charge.

**Where integrations belong**, when that question returns: *if a server holding a credential can do
it, it's a backend integration and belongs to the app. If it needs the user's own authenticated
browser session and the live DOM, it's a browser capability and belongs here.* The Telegram bot
credential is the former — panel server, never the extension.

---

## Risks

| Risk | Severity | Mitigation |
|---|---|---|
| **Toolchain breaks the citation feature** | Medium | `allowJs: true` leaves existing `.js` untouched; citation flow incl. PDF upload verified as step 1's exit criterion |
| **Policy-engine bug = privilege escalation** — a wrong `union`, a reversed tier order, or a fail-open `catch` silently grants what the user never allowed, while the UI still says "protected" | High | `intersect`/`strictest` as sole mutators; exhaustive combination tests + the subset property test; any error → deny; all before first use |
| **Click misclassification** — a committing button read as navigational and auto-clicked | High | Unclassified fails closed to *committing*; adapter declarations override heuristics; committing never autonomous at any grade |
| **Port 80/443 collision** when the panel lands on the jobs server | Medium | Shared edge stack; jobs compose migrated in the same change |
| **Pre-submission blocker** — unconditional `<all_urls>` inherited from refhub | Medium (High at submission) | Recorded above; not blocking dev-mode or Firefox work |
| **MV3 service-worker lifecycle** — silent state loss | Medium | All state in `chrome.storage`; never module globals; force SW termination as routine dev practice |
| **Firefox signing** — unsigned builds only load temporarily | Low | Unlisted AMO signing in `release.yml` |
| **No tests in the base repo** | Medium | Vitest from commit one on policy, `matchHost`, limits, migrations, adapter fixtures |
| **LinkedIn ToS** | Low–Medium | Foreground-only, user-initiated, low caps. Lower risk than background automation, which stays deferred |
| **Chrome Web Store single-purpose policy** | Deferred | When it matters: narrow purpose statement, zero `host_permissions`, demo consent + audit, publish source. Budget two weeks; never couple a launch to review |
