# Transparency: what C4br may do, and where data goes

Every permission the extension asks for, why, and what leaves your browser. This table is kept in
step with the manifest (`extension/wxt.config.ts`), [PRIVACY.md](../PRIVACY.md) and the store
declarations; a change to one is a change to all.

## Permissions

| Permission | When it is asked | Why | What it can't do |
|---|---|---|---|
| `storage` | at install, silently | keeps your settings, allowed sites, limits and audit log in your browser | reach anything outside the extension |
| `scripting` | at install, silently | puts the gateway on CompeteR's pages you connected, and the agent on a page only after an action you started was allowed | run on a site you haven't allowed: the browser enforces host permissions |
| `tabs` | at install, silently | reads the address of the tab an action targets, so the hostname can be checked; opens a page for "Open and prefill" and an item from "Ready to post" | read page content |
| `alarms` | at install, silently | refreshes the site policy every 48 hours, and "Ready to post" every 15 minutes | anything else |
| Each hostname (`optional_host_permissions`) | **one site at a time, by the browser's own prompt**, when you click Allow | lets C4br read and fill boxes on that site | touch any other site; you can revoke each one in the browser |
| Firefox: `websiteContent` (optional data collection) | **when a feature first needs it**, by Firefox's own prompt | sends a page's text (a thread, a community's rules, a box's limit) to your CompeteR account | anything when you decline: features that don't send page text keep working |

**Nothing is asked at install.** A fresh C4br has access to no website at all.

## Where data goes

| Data | Leaves your browser? | To where |
|---|---|---|
| Settings, allowed sites, limits, the audit log | **no** | stays in `browser.storage` |
| A page's text, a community's rules, a box's limit | only when you start an action on an allowed site, and on Firefox only with `websiteContent` | to **your own** CompeteR account at `ext.competer.xyz`, in the tab where you started it |
| A thread's signals (0.2.0): when it was posted, how many comments, its score, whether it is locked or archived, whether its author is a moderator, whether it has a reply box | with the thread's text, on the same click (**Scan** on Sources, **Read it with C4br**), and on Firefox only with `websiteContent`. Numbers and yes/no only: no names, no text. Reddit and Discourse report them from their own JSON (`/comments/<id>.json`, `/t/<id>.json`), fetched in your tab from the same site | your own CompeteR account, which scores the thread with **your** AI key |
| The text it filled in, and the result | on each action | your CompeteR account (the item's status and the extension's audit id) |
| Your allowed hostnames | only when you click **Save my sites** | your CompeteR account |
| Your post or a thread, for **Draft with AI** | on that click, from the panel's server | the AI provider **you** chose in CompeteR, with **your** API key |
| The live site policy | **downloaded**, never uploaded | from `ext.competer.xyz/api/public/site-policy`; public JSON, no cookies sent |
| "Ready to post": how many approved items wait, each with an id, a short title and a hostname | **downloaded**, never uploaded: every 15 minutes and when you open the popup, only after you connected the panel | from `ext.competer.xyz/api/ext/ready`, your own account. The browser attaches your CompeteR login cookie to this one request; C4br never reads it. Shown on the toolbar badge and in the popup, kept in `browser.storage`, cleared when you sign out |

**Never:** your browsing history, cookies, passwords, pages of sites you didn't allow, or anything
for advertising. No analytics, no telemetry.

## What a website can and cannot ask

| A CompeteR page can… | …only if |
|---|---|
| ask to connect | you clicked **Connect** in the popup for that origin, then confirmed in C4br's own window |
| ask for a site | a C4br window shows it and the browser's own prompt confirms it |
| read or fill a page | the site is allowed, the site policy and your limits permit it, and the action is in this release's grade (R1: read and fill; never Post) |
| see the activity log | its session is live, and then only its own entries |

Any other website can't talk to C4br at all: the gateway only exists on origins you connected.

## Checking these claims

- The code: [extension/](../extension/), starting with `core/policy/evaluate.ts` (the checklist) and
  `core/router.ts` (every message).
- The build: rebuild the Firefox package from the release's source archive and compare it with
  `SHA256SUMS` ([extension/README.md](../extension/README.md), "Build from source").
- The attacks it is designed to withstand: [THREAT-MODEL.md](THREAT-MODEL.md).
