# Publishing

Open source first, then Firefox (addons.mozilla.org, "AMO") and the Chrome Web Store, both with the
G0/G1 release (0.1.x). G2 (approved send, #9) follows as 0.2, on Firefox first. Being open source and listed in both stores is part of the trust story: the claims in the README
can be checked in the code, and two store reviews have looked at them.

## What needs a store review, and what never does

The stores review only the package built from `extension/` and its source archive. The panel
ships as a Docker image and never goes to a store.

| Needs a new store review (a new extension version) | Never needs one |
|---|---|
| The app registry (`extension/core/app/registry.ts`): apps, origins, capabilities, pinned keys | Anything in `panel/`: pages, inputs, destinations, drafting, approval flows, the Mini App |
| Adapters (`extension/core/adapters/`) | The **live** site policy (admin → Site policy): it can only tighten the bundled ceiling |
| The bundled ceiling (`extension/site-policy.json`) | Database migrations (`supabase/`), deploy files, docs |
| Protocol, router, policy engine, storage (`extension/core/`) | Tests and e2e fixtures under `extension/` |
| Popup, consent window, background, content scripts (`extension/entrypoints/`) | |
| The manifest (`extension/wxt.config.ts`), icons (`extension/public/`), dependencies | |

CI's **store-impact** job says on every pull request which side it is on.

**Keeping reviews short:**
- **Small, focused diffs:** one feature per extension release, explained in the reviewer notes.
- **No new manifest permissions.** A new permission means a longer review and, for existing users,
  a new browser prompt before the update installs.
- **No remote code, no minifying:** only JSON data is fetched; reviewers read the real code.
- **Put the ceiling in early:** the live policy can only tighten, so whatever a site may *ever* do
  must be in the ceiling of a reviewed release. The live list can then hold it back per site and
  release it later without a review.
- There is no fast lane on either store: a small diff without new permissions is what makes an
  update quick.

## P0: open-source readiness (before any listing)

- [x] `LICENSE` (GPL-3.0), `README.md` with the promises, [`SECURITY.md`](../SECURITY.md) (private
      reporting), [`CONTRIBUTING.md`](../CONTRIBUTING.md), and [`PRIVACY.md`](../PRIVACY.md).
- [x] **A transparency table:** [TRANSPARENCY.md](TRANSPARENCY.md), with every permission, why it is
      needed, and where data goes.
- [x] **Reproducible builds:** `npm run build-for-amo` rebuilds the Firefox package byte for byte
      from the source archive, wherever it is unpacked; CI checks it on every push. Releases carry
      `SHA256SUMS` (`.github/workflows/release.yml`).
- [x] CI runs the policy-engine tests, including the property tests, and Mozilla's linter (0
      errors, 0 warnings).
- [x] The bundled `site-policy.json` is in the repo, so every change to the ceiling has a history.
- [ ] **Repository settings (you):** Settings → Security → *Private vulnerability reporting* →
      Enable, so SECURITY.md's route works.
- [ ] **`PRIVACY.md` placeholders (you, with counsel):** the legal entity, the contact email and the
      legal basis. Then publish it at `competer.xyz/privacy` (Sentiment-trader/competer-website#1).

## P1: Firefox (AMO), R1

### Already in the package

| Item | State |
|---|---|
| **Data declaration** | `data_collection_permissions`: `required: ["none"]`, `optional: ["websiteContent"]`. Requested when "Open and prefill" or "Read it with C4br" first needs it; Firefox shows its own consent dialog |
| **Minimum version** | `strict_min_version: "140.0"`, so Firefox's built-in consent screen covers the declaration |
| **Readable code** | Not minified; the source archive goes with every upload, and rebuilding it gives the same bytes |
| **No remote code** | Everything executable is in the package. The live site policy is JSON data, validated with zod |
| **Permissions** | Only `storage`, `scripting`, `tabs`, `alarms` and `optional_host_permissions`, each justified in TRANSPARENCY.md |
| **Icons** | `extension/public/icon/` (16–128 px). A placeholder mark: replace it before the listing if you have a designed one |
| **Linter** | `web-ext lint`: 0 errors, 0 warnings, 0 notices (CI) |

### Step by step

1. **Developer account:** sign in at addons.mozilla.org → Developer Hub with the account that will
   own C4br (use a shared team address, not a personal one). Accept the distribution agreement.
2. **API key:** Developer Hub → Tools → Manage API Keys → generate. Add them as **repository
   secrets** in C4br: `AMO_JWT_ISSUER` (the "JWT issuer") and `AMO_JWT_SECRET`. They only sign
   add-ons; they never reach the extension or the panel.
3. **A release:** bump the version, merge, then tag it (`git tag v0.1.1 && git push origin v0.1.1`).
   *Extension release* publishes the packages, the source archive and `SHA256SUMS` on GitHub, plus
   `c4br-chrome.zip` under a fixed name for [INSTALL.md](INSTALL.md).
4. **Signed build for testers (unlisted):** Actions → *AMO sign (unlisted)* → Run workflow. It runs
   the tests, builds, uploads the package and its source archive, waits for the automatic signing
   (up to 15 minutes), keeps the signed `.xpi` as the run's artifact and attaches it to the
   release as `c4br-firefox.xpi`. Users install it from [INSTALL.md](INSTALL.md) and it stays
   installed. Each run needs a **new version number**: AMO never accepts the same version twice.
   **So the listed submission is the next number:** 0.1.1 unlisted for testers now, then bump to
   0.1.2 (same code), release it, and submit 0.1.2 as listed (step 6).
5. **Before listing:** PRIVACY.md finalized and live at `competer.xyz/privacy`; a test account and
   a short video (below).
6. **The listed submission, by hand, once:** Developer Hub → *Submit a New Add-on* → *On this site*
   → upload the release's `…-firefox.zip` → *Yes*, it needs source code → upload `…-sources.zip`.
   Then fill in the listing from [§ Listing text](#listing-text): name, summary, description,
   categories, the licence (the repository is **GPL-3.0-only**: pick the matching GPL-3.0 entry,
   or a custom licence with the `LICENSE` text if only "or later" is offered), the privacy policy
   (paste PRIVACY.md), the support site (`https://github.com/mx8820M/C4br/issues`) and the reviewer
   notes. Later versions can reuse the same form, or the signing workflow with `--channel listed`.

### Listing text

- **Name:** C4br
- **Summary (≤ 250 characters):** Helps you publish your own content on websites you choose: it
  fills in drafts you approved in CompeteR, only on sites you allow, and shows you everything it did.
- **Description:**

  > C4br is the browser extension of CompeteR. When you have approved a text for a community, a
  > forum or a directory in CompeteR, C4br opens the page, finds the right box, checks the
  > community's rules and the character limit, and fills in your text. **You click Post yourself.**
  >
  > - Works only on sites you allow, one at a time, through Firefox's own prompt. Nothing is
  >   asked at install.
  > - Fills only text you approved, exactly as approved, for that exact place.
  > - Never posts, votes, sends messages in bulk or reads your cookies.
  > - Keeps limits per site, a kill switch and an audit log of everything it did.
  > - Open source (GPL-3.0): github.com/mx8820M/C4br
  >
  > Requires a CompeteR account. C4br is optional: everything in CompeteR also works without it.

- **Categories:** Social & Communication; Productivity (or the closest AMO offers).
- **Tags:** publishing, communities, privacy.

### Reviewer notes (template)

Paste in the version's "Notes to reviewer". Put the test account's password **only there**, never
in this repository.

> C4br fills text the user approved into a box on a site the user allowed; it never clicks Post in
> this version. Source: the attached archive; `npm ci && npm run build-for-amo` (Node 22) rebuilds
> the package byte for byte. Code map: `extension/README.md`.
>
> To try it:
> 1. Sign in at https://ext.competer.xyz with the test account below.
> 2. In the C4br popup → Apps → Connect `https://ext.competer.xyz`; then open
>    https://ext.competer.xyz/extension → Connect, and confirm in the C4br window.
> 3. Outbound → New → Write a post → tick Reddit, subreddit ⟨a test subreddit⟩ → Create →
>    Approve → Open and prefill. C4br asks for www.reddit.com (Firefox's prompt) and for the
>    optional data permission (Firefox's prompt), opens the submit page and fills title and text.
> 4. Activity shows each step; the popup shows the full log.
> 5. Ready to post: approve another item and leave it. Within 15 minutes, or when the popup opens,
>    the toolbar badge shows 1 and the popup lists it; Open shows it in the panel. This is a GET
>    to `https://ext.competer.xyz/api/ext/ready` (`extension/core/ready.ts`) with the user's own
>    login cookie, made only after the user connected that origin. Nothing is uploaded: it
>    receives a count, ids, short titles and hostnames, validated with zod.
> 6. **New in 0.2.0, thread signals:** on https://ext.competer.xyz/sources add a Reddit thread
>    and click **Scan**. C4br opens it and reads it (the same `page.read` with `context` as before)
>    and now also returns `signals`: when it was posted, comments, score, locked, archived, a
>    reply box, a moderator author. Numbers and yes/no only (`PageSignalsSchema`,
>    `extension/core/protocol/index.ts`). Reddit's come from `/comments/<id>.json` fetched in the
>    tab from the same site, as Reddit's rules already are (`core/adapters/reddit.ts`). No new
>    permission and no new data type: `websiteContent` already covers it.
>
> Test account: ⟨email⟩ / ⟨password⟩. Video: ⟨link⟩.
>
> Data: only on the user's click, from allowed sites, to the user's own account at
> ext.competer.xyz (docs/TRANSPARENCY.md). No analytics, no remote code; the only downloads are
> the JSON site policy and the "Ready to post" list from the same origin.

## P2: Chrome Web Store, with 0.1.x (G0/G1)

### Step by step

1. **Developer account:** chrome.google.com/webstore/devconsole, with the account that will own
   C4br (a shared team address), and pay the one-time registration fee.
2. **Upload:** *New item* → upload `c4br-chrome.zip` from the release (the same version as the
   listed Firefox submission).
3. **Store listing:** the name, summary and description from [§ Listing text](#listing-text), the
   icon (128 px from `extension/public/icon/`), at least one screenshot (1280×800), the category
   *Productivity* (or *Social & Communication*), and the support site.
4. **Privacy practices:** the single purpose, the permission justifications and the data answers
   below, plus the privacy policy URL (`competer.xyz/privacy`) and the Limited Use certification.
5. **Test instructions:** the same steps as the AMO reviewer notes, with the test account.
6. Submit. During the review, users load the same zip unpacked ([INSTALL.md](INSTALL.md)).

**Single purpose:** "Fills in posts the user approved in CompeteR on websites they choose; the
user always clicks Post."

**Permission justifications** (one field each in the dashboard):

| Permission | Justification |
|---|---|
| `storage` | Saves the user's settings, the sites they allowed, posting limits and a local activity log on their device. |
| `scripting` | Injects the form-filling script only into tabs on sites the user allowed, when they press Open and prefill in CompeteR. |
| `tabs` | Opens the chosen destination in a new tab and reads the active tab's address to show whether the site is allowed. |
| `alarms` | Refreshes the site safety list every 48 hours and the ready-to-post count every 15 minutes. |
| Host permissions (optional `https://*/*`) | Nothing is granted at install; the user grants one site at a time, only sites they choose to post on. |
| Remote code | No. All code is in the package; only JSON data is downloaded and validated. |

**Data usage:** *Website content* (the text of a thread, a community's rules, a box's limit, sent
to the user's own CompeteR account when they start an action). Nothing else: no personal
communications, location, web history, user activity or authentication information is collected.

### Rules that apply

| Item | What it means | What to do |
|---|---|---|
| **Single purpose** | The extension must have one narrow, easy-to-understand purpose | Use this statement: *"Helps you publish your own content on websites you choose: it fills in drafts you approved in CompeteR, only on sites you allow, and shows you everything it did."* Describe the security mechanisms in the description and the permission justifications, not in the purpose |
| **Privacy practices tab** | A form in the developer dashboard listing which data types are collected and why | Fill it in from `PRIVACY.md`: the same data types as the Firefox declaration |
| **Limited Use certification** | You certify that data is used only for the stated purpose: never sold, never used for ads or credit decisions, and not read by people except with consent, for security, or by law | Tick it, and keep the policy text consistent with it |
| **Spam rule** | Extensions may not send messages on the user's behalf without letting them confirm the content and the recipients | Met: in G1 the user clicks Post; in G2 the user approves the exact text and destination in the panel |
| **No remote code** | MV3 forbids running code downloaded at runtime | The same rule as on Firefox: only JSON data is fetched |
| **Trademarks** | Don't suggest a platform endorses you | No LinkedIn, Reddit or other platform names or logos in the extension's name or icon, and no "official" or "partner" wording. "Works on sites you choose" instead |
| **Timing** | Reviews of extensions with broad optional host permissions can take longer | Budget two weeks; never couple a launch date to a review |

## Context gathering: why it is fine

Allowing a hostname is consent to *access* it. Sending data off the device needs more, and C4br has
it:

- **Declared:** the manifest (Firefox), the privacy-practices tab (Chrome) and `PRIVACY.md`.
- **Opt-in:** each optional data type is requested when its feature is first used.
- **User-started:** data is sent only on a clear action, such as "draft a reply for this thread".
- **Limited:** used only for that feature, with retention limits.

The extra duty is **other people's data** (thread text, usernames): send only what the feature
needs, and say so in the policy.
