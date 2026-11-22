# C4br

Competer browser extension — open-source for trust — inspired by refhub.io

A multipurpose, permission-scoped browser extension framework: **one** extension, maintained in
**one** open-source repository, that many web apps can drive — while the end user keeps hard control
over which domains it may touch and what it may do there.

Trustworthiness is the point. The reason to use this rather than a bespoke extension per app is that
permissions, limits, and an audit trail are enforced in one auditable place — and the code is open,
so the claims can be checked rather than believed.

> **Status:** planning. No framework code yet. See [docs/PLAN.md](docs/PLAN.md).

---

## How it works

There are four places code runs. Each has exactly one job.

1. **The web app** — an ordinary website. It *asks* for things. **It is never trusted.**
2. **The bridge** — a tiny piece of the extension living *inside the web app's tab*. The only door
   between a website and the extension. It passes notes through and adds nothing.
3. **The brain** (background worker) — lives outside any tab, where no website can reach it. Holds
   every rule, checks every request, keeps the log. **Nothing happens without its say-so.**
4. **The agent** — a piece of the extension living *inside the target site's tab*. Reads the page
   and, later, fills fields. Does only what the brain instructs.

In one sentence: **websites ask, the brain decides, the browser confirms, the agent acts, everything
is logged.**

```mermaid
flowchart LR
    subgraph AppTab["Your app's tab"]
        App["Web app<br/>(asks for things)"]
        Bridge["Bridge<br/>(the only door)"]
        App -- "postMessage" --> Bridge
    end

    subgraph Ext["Extension — no website can reach this"]
        Brain["Brain<br/>rules · limits · audit log"]
        Consent["Consent window<br/>(real browser window)"]
        Brain <--> Consent
    end

    subgraph Target["Target site's tab"]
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

### A request, end to end

```mermaid
sequenceDiagram
    participant U as User
    participant App as Web app
    participant Br as Bridge
    participant Brain as Brain
    participant Ch as Browser
    participant Ag as Agent (target tab)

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

---

## The security model, briefly

**No permission prompt at install.** The extension ships `optional_host_permissions` and requests
access one domain at a time, in context, when you already understand why. Nothing is granted up
front — there is no "read and change all your data on all websites" gate.

**Three domain lists, three owners** — and only one of them can *add*:

| List | Owner | Can it… |
|---|---|---|
| Hard blocklist (banking, login pages, browser-internal) | compiled in, nobody overrides | only remove |
| Admin blocklist | the distributor, via the control panel | only remove |
| User allowlist | **the user**, via the browser's own prompt | **the only list that adds** |

An administrator can only ever take domains away, never grant them. Only the user grants, and only
through the browser's own dialog — which they can revoke at any time without telling this code.
That asymmetry is what makes the claim credible: it isn't our promise, it's the browser's.

**No CSS selectors cross the wire.** Apps receive opaque `fieldKey` handles, never element
addresses, so a compromised app can only aim at elements an adapter already classified as form
fields. Submit buttons are unreachable.

**Committing actions are never autonomous.** Clicks are classified as *navigational* (Next, Preview,
Continue) or *committing* (Submit, Confirm, Delete, Buy, Send). Autonomy can promote navigation to
automatic; **it never unlocks the committing class.** Anything unclassified fails closed to
committing.

Full reasoning, with concrete attack scenarios: **[docs/THREAT-MODEL.md](docs/THREAT-MODEL.md)**.

---

## Documentation

| Document | What's in it |
|---|---|
| [docs/PLAN.md](docs/PLAN.md) | Architecture, permission engine, adapters, deployment, build order, backlog, risks |
| [docs/THREAT-MODEL.md](docs/THREAT-MODEL.md) | Six concrete attack scenarios and the defences |
| [docs/GLOSSARY.md](docs/GLOSSARY.md) | Plain-language reference for the core web and extension concepts |

## Licence

GPL-3.0 — chosen deliberately. Anyone who forks and ships must publish their changes, so
improvements stay visible to everyone.

This project builds on **refhub-extensions** (GPL-3.0), whose per-site "translator" pattern is the
ancestor of the adapter contract described in the plan.
