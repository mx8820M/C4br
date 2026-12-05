# Testing C4br by hand (Chrome and Firefox)

What you can test today: loading the extension, allowing a site, and **Diagnostics** (what
C4br finds on a page: the boxes, their character limits and the community rules), and
connecting to the panel at `ext.competer.xyz`. Prefill is started from the panel's outbound
actions, which come next.

## 1. Load it

Use a **build**, never GitHub's "Download ZIP" of the repository (that's the source code; the
browser answers "Manifest file is missing or unreadable"). Get one from **Actions → CI** → the
latest green run on `main` → **Artifacts**; it holds a Chrome zip and a Firefox zip.

### Chrome (and Edge, Brave)

1. Unzip `c4br-extension-<version>-chrome.zip` into a new folder.
2. `chrome://extensions` → turn on **Developer mode** → **Load unpacked** → the folder with
   `manifest.json` directly inside.
3. Pin it: puzzle-piece icon → the pin next to C4br.

In the steps below, Chrome asks whether C4br may read and change your data on that one site
(e.g. `www.reddit.com`); click **Allow**. Everything else works as described for Firefox.

### Firefox

1. You need Firefox 140 or newer.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…** and pick `c4br-extension-0.1.0-firefox.zip` (or, if you
   unzipped it, the `manifest.json` inside).
4. Nothing is asked at install: C4br has no access to any site yet.

A *temporary* add-on is removed when Firefox closes; load it again next time. (Installing
permanently needs Mozilla's signature, which comes with the AMO step.)

**Pin it:** puzzle-piece icon in the toolbar → the gear next to C4br → **Pin to Toolbar**.

## 2. Allow a site

1. Open a page, e.g. `https://www.reddit.com/r/SaaS/submit`.
2. Click the C4br icon. Under **This tab** you see the hostname, its grade and its limits.
3. Click **Allow this site**. Firefox asks whether C4br may access your data for
   `www.reddit.com`: click **Allow**.
4. The site now appears under **Sites you allowed**. Only that exact hostname is allowed:
   `old.reddit.com` would be a separate choice.

Some sites can't be allowed at all (sign-in pages, payment, password managers, extension
stores, government sites). LinkedIn, X, Telegram, Instagram, WhatsApp, Facebook, Discord and
Hacker News can be allowed but stay **read only** (G0).

## 3. Diagnose

Try it on two kinds of pages per site:

- **A submit page** (writing a new post).
- **A thread** (a post with comments). Click "Reply" or "Add a comment" first, so the box
  exists, then diagnose.

Click the C4br icon, then **Diagnose this tab**. You'll see:

- the **adapter**: which site helper matched (`reddit`, `discourse`, `producthunt`,
  `indiehackers`, or `generic`);
- every **box** found: its label, its kind, its **character limit** and where the limit came
  from (`attr` = the box itself, `counter` = a "0/300" counter, `describedby`/`label` = text
  near the box, `adapter` = what C4br knows about the site);
- the **rules** it found.

Then click **Copy report** and paste it into the chat. Add what's wrong or missing, for example
"the title box wasn't found", "it found the search box too", or "the limit should be 300".

## 4. The test fixture (optional)

**Copy page as test fixture** copies a snapshot of the page's HTML with scripts removed. I can
turn it into an automated test, so the site helper keeps working when the site changes.

It can contain your username and other people's posts and names. Look it over or trim it
before sending, or just send the report.

## 5. Sites worth trying

| Site | Pages |
|---|---|
| `www.reddit.com` | a subreddit's submit page; a thread with the comment box open |
| a Discourse forum, e.g. `meta.discourse.org` | a topic with the reply box open |
| `www.producthunt.com` | a product page's comment box; a discussion |
| `www.indiehackers.com` | a post's comment box; the new-post page |

## 6. Clean up

- **Remove** next to a site in the popup (this also removes Firefox's permission).
- The kill switch at the top turns everything off.
- `about:debugging` → **Remove** unloads the extension.

## Not testable yet

- **Prefill** (fill the box with an approved draft): needs the panel, because only a connected
  CompeteR page sends text to fill.
- **Firefox's data-consent dialog**: it appears when the panel first asks to read a page.
  Diagnostics stays inside the extension, so it needs no data consent.
