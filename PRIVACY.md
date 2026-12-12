# Privacy policy: C4br browser extension and ext.competer.xyz

> **Draft for legal review, 2026-11-29.** This file is the source text; the published version lives
> on the public website (`competer.xyz/privacy`). Placeholders are marked ⟨…⟩.

**Who we are.** C4br is the browser extension of CompeteR, operated by ⟨legal entity, address,
contact email⟩. The extension's code is open source in this repository.

## What the extension does

It helps you publish your own content on websites you choose. It fills in drafts you approved in
CompeteR, only on the hostnames you allowed in your browser, and keeps a log of everything it did.

## What data it handles

| Data | When | Where it goes | Why |
|---|---|---|---|
| **Your settings, allowed hostnames, limits and audit log** | always | **stays in your browser** (`browser.storage`) | to enforce your rules and show you what happened |
| **Page content of a page you chose**: the text of a thread, a community's rules, the fields and character limits of a form | only when you start an action such as "Open and prefill" on an allowed hostname | to your signed-in CompeteR account at `ext.competer.xyz`, in the tab where you started it | to draft text that fits that place, and to fill it in |
| **The hostnames you allowed**, only if you click **Save my sites** on `ext.competer.xyz/extension` | when you click it | your CompeteR account | so you can allow them again after a reinstall or in another browser; **Forget** deletes them |
| **The post or thread you draft from**, when you click **Draft with AI** in the panel | on that click | to **the AI provider you chose in CompeteR** (Anthropic, OpenAI or DeepSeek), with **your own API key**, from the panel's server | to write the draft. Your own post stays with the item until you delete it; a thread's text is deleted after 30 days (below) |
| **The text it filled in, and the result** | on each action | your CompeteR account (outbound actions, activity) | so you can see and review what was placed where |
| **"Ready to post"**: the number of items you approved and haven't filled in yet, each with a short title and a hostname | every 15 minutes and when you open the popup, once you connected `ext.competer.xyz` | **received** from your CompeteR account and kept in your browser; nothing is sent except the request itself, which carries your CompeteR login so that only your own items come back | to show the count on the toolbar icon and the list in the popup. Signing out clears it |

The extension **never**:
- reads hostnames you haven't allowed;
- collects your browsing history;
- reads cookies or passwords (your browser attaches your CompeteR login to requests to `ext.competer.xyz` only; C4br never sees it);
- sells data or uses it for advertising;
- sends data to anyone except your own CompeteR account.

## Other people's data

Pages you act on can contain other people's names and words (for example the authors of a thread).
We send only what the feature needs to draft your text. A thread you paste or let C4br read for
"Answer a thread" is kept with that item for **30 days**, so you can redraft the answer, and then
deleted automatically (every hour, the panel clears thread text older than 30 days), the same limit
CompeteR uses for matched messages. After that, only the text you wrote and its destination remain.
A community's rules and a box's character limit are shown to you while you fill it in and are not
stored.

## Your choices

- **Allow or revoke** any hostname in your browser's extension settings at any time.
- **Turn everything off** with the extension's kill switch.
- **Decline the data permission:** Firefox shows its own consent dialog the first time a feature
  needs to send page content. If you decline, the extension can still be used where nothing needs
  to be sent.
- **See, export or delete your data** in CompeteR's settings, or by writing to ⟨contact email⟩.
  Deleting your CompeteR account deletes the panel's data about you.

## Legal basis (EU/EEA)

⟨To be confirmed by counsel: performance of the contract for your own data; legitimate interest,
with minimization, for the limited third-party content needed to draft a reply.⟩

## Changes

Changes to this policy are versioned in the public repository and announced in the extension's
release notes.
