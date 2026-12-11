# C4br

The CompeteR browser extension: open source, so its trust can be checked.

C4br helps you publish your own content on the websites you choose. It fills in drafts you approved
in CompeteR, **only on the hostnames you allowed**, and shows you everything it did. Permissions,
limits and an audit trail are enforced in one auditable place, and the code is public, so the claims
can be checked rather than believed.

> **Install:** [docs/INSTALL.md](docs/INSTALL.md), one page with both download links. C4br is under
> review on the Firefox and Chrome stores; the panel runs at `ext.competer.xyz`. The plan:
> [docs/PLAN.md](docs/PLAN.md).

This repository holds two parts:

- **the extension** (`extension/`, for Firefox first, then Chrome);
- **the panel at `ext.competer.xyz`** (`panel/`), the CompeteR module that drives it.

The extension is **never required**. Every CompeteR feature works without it; it saves clicks and
adds checks.

---

## Our promises

1. **It can touch only the hostnames you allowed.** It matches the parsed hostname, never text, so
   `evil.com/?q=reddit.com` is not `reddit.com`. The browser's own permission prompt guards each
   hostname, and you can revoke it in the browser at any time.
2. **Nothing is posted that you didn't approve word for word, for that exact place.** In the first
   release the extension only fills the box, and you click the site's own Post button.
3. **No permission prompt at install.** Access is requested one hostname at a time, when you
   already understand why.
4. **Everything is logged** in an audit log you can read in the popup.
5. **It never does any of these:**
   - post text nobody approved;
   - send bulk DMs;
   - use pools of accounts;
   - ask for votes or upvotes;
   - join groups by itself;
   - forward your cookies;
   - let a server use your logins.

   Each is explained in [docs/USE-CASES.md](docs/USE-CASES.md#never).
6. **It never posts on LinkedIn, Telegram, Instagram, WhatsApp, X or Facebook.** CompeteR
   integrates those natively.

---

## Install for testing

**Users:** follow [docs/INSTALL.md](docs/INSTALL.md). This section is for testers who want a
development build.

The extension isn't on the stores yet, so testers load it by hand. **Don't use GitHub's "Download
ZIP" of this repository**: that is the source code, and the browser answers "Manifest file is
missing or unreadable". Use a **build** instead:

1. **Get a build.** Either a **release** (this repository → Releases: the zips, the source archive and
   `SHA256SUMS`), or the newest development build: **Actions → CI** → the latest green run on
   `main` → **Artifacts** → `c4br-extension-<sha>`. That download contains two more zips:
   `c4br-extension-<version>-chrome.zip` and `…-firefox.zip`; unzip it first.
2. **Chrome** (and Edge, Brave):
   1. Unzip the Chrome zip into a new folder. Chrome can't load the zip itself.
   2. Open `chrome://extensions`, turn on **Developer mode** (top right), click **Load unpacked**,
      and pick the folder that has `manifest.json` directly inside it.
   3. Pin it: the puzzle-piece icon in the toolbar → the pin next to C4br.
   4. **A newer build:** unzip it over the same folder, then click the reload arrow on the C4br
      card in `chrome://extensions`.
3. **Firefox** (140 or newer): a **signed `.xpi`** (from the *AMO sign (unlisted)* run) installs
   for good: open it in Firefox. Otherwise `about:debugging#/runtime/this-firefox` → **Load
   Temporary Add-on…** → pick the Firefox zip as it is; a temporary add-on is removed when Firefox
   closes.
4. **Connect it to CompeteR:** in the C4br popup, under **Apps**, click **Connect** next to
   `https://ext.competer.xyz`; then open `https://ext.competer.xyz/extension` and click **Connect**
   there. The extension opens its own window to confirm.

Nothing is asked at install: C4br starts with access to no site at all. What to try next, and what
to send back: [extension/TESTING.md](extension/TESTING.md).

---

## How it works

There are four places code runs, and each has exactly one job.

1. **The web app** (`ext.competer.xyz`, later the other CompeteR apps) is an ordinary website. It
   *asks* for things. **It is never trusted.**
2. **The gateway** is a tiny piece of the extension *inside the web app's tab*. It is the only door
   between a website and the extension. It passes notes through and adds nothing.
3. **The brain** (background worker) lives outside any tab, where no website can reach it. It holds
   every rule, checks every request and keeps the log. **Nothing happens without its say-so.**
4. **The agent** is a piece of the extension *inside the target site's tab*. It reads the page and
   fills fields, and only what the brain instructs.

In one sentence: **websites ask, the brain decides, the browser confirms, the agent acts, everything
is logged.**

```mermaid
flowchart LR
    subgraph AppTab["Your app's tab"]
        App["Web app<br/>(asks for things)"]
        Gateway["Gateway<br/>(the only door)"]
        App -- "postMessage" --> Gateway
    end

    subgraph Ext["Extension: no website can reach this"]
        Brain["Brain<br/>rules · limits · audit log"]
        Consent["Consent window<br/>(real browser window)"]
        Brain <--> Consent
    end

    subgraph Target["Target site's tab"]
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
    participant Ag as Agent (target tab)

    U->>App: "Open and prefill" on an outbound action
    App->>Gw: page.read + page.fill on www.reddit.com
    Gw->>Brain: forwards + browser-stamped origin
    Brain->>Brain: permission checklist
    alt first time on this hostname
        Brain->>Ch: permissions.request
        Ch->>U: browser's own prompt
        U->>Ch: Allow
    end
    Brain->>Ag: read the box, then fill it
    Ag->>Brain: filled, read back, limit 10000 (counter)
    Brain->>Gw: done + audit id
    U->>Ag: checks the text, clicks the site's own Post
```

---

## The security model, briefly

**Four layers decide where it may act, and only you can add a site:**

| Layer | Owner | Can it… |
|---|---|---|
| Hard blocklist (browser-internal pages, login pages, banking, payment, government) | compiled in, nobody overrides | only remove |
| Bundled site policy: a maximum grade and caps per hostname | each release, reviewed in this repo | sets the ceiling |
| Live site policy: blocks, lower caps, recommended destinations | admins, from user proposals | only tighten |
| Your allowlist | **you**, via the browser's own prompt | **the only layer that adds** |

**Grades:** **G0** reads, **G1** fills the box (you click Post), **G2** posts an item you approved
word for word (from the second release). Nothing unclassified is ever clicked.

**No CSS selectors cross the wire.** Apps receive opaque `fieldKey` handles, never element
addresses, so a compromised app can only aim at boxes an adapter already found.

The full reasoning, with concrete attack scenarios, is in
**[docs/THREAT-MODEL.md](docs/THREAT-MODEL.md)**.

---

## Documentation

| Document | What's in it |
|---|---|
| [docs/PLAN.md](docs/PLAN.md) | Decisions, architecture, permission engine, site policy, grades, adapters, panel, deployment, build order, risks |
| [docs/USE-CASES.md](docs/USE-CASES.md) | What the releases do, and the "never" list explained |
| [docs/INTEGRATION.md](docs/INTEGRATION.md) | What changes in CompeteR-2, CompeteR-TG and Competer-TG-bot, by release |
| [docs/release_test.md](docs/release_test.md) | The gate around every deploy of the panel or a new extension build |
| [docs/full_test.md](docs/full_test.md) | The per-surface test matrix, with what is automated and how to run it |
| [docs/PUBLISHING.md](docs/PUBLISHING.md) | Open source, then Firefox (AMO), then the Chrome Web Store: the checklist, the listing text and the reviewer notes |
| [docs/TRANSPARENCY.md](docs/TRANSPARENCY.md) | Every permission, why, and where data goes |
| [SECURITY.md](SECURITY.md) | Reporting a vulnerability privately |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to contribute, and the rules that keep the promises true |
| [docs/THREAT-MODEL.md](docs/THREAT-MODEL.md) | Nine concrete attack scenarios and the defences |
| [docs/GLOSSARY.md](docs/GLOSSARY.md) | A plain-language reference for the core concepts |
| [docs/IDEAS.md](docs/IDEAS.md) | Parked ideas to revisit after the third release |
| [docs/planning/](docs/planning/) | Question logs behind the decisions |
| [PRIVACY.md](PRIVACY.md) | The privacy policy (draft) |

## Licence

GPL-3.0, chosen deliberately. Anyone who forks and ships must publish their changes, so
improvements stay visible to everyone.

The adapter idea descends from **refhub-extensions** (GPL-3.0) and its per-site "translators".
C4br is a fresh codebase and does not ship refhub's citation clipper.
