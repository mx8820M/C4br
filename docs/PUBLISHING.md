# Publishing

Open source first, then Firefox (addons.mozilla.org, "AMO") with R1, then the Chrome Web Store with
R3. Being open source and listed in both stores is part of the trust story: the claims in the README
can be checked in the code, and two store reviews have looked at them.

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
3. **Signed build for testers (unlisted):** Actions → *AMO sign (unlisted)* → Run workflow. It runs
   the tests, builds, uploads the package and its source archive, waits for the automatic signing
   (up to 15 minutes) and attaches the signed `.xpi` as the run's artifact. Testers open the
   `.xpi` in Firefox and it stays installed. Each run needs a **new version number** in
   `extension/package.json`: AMO never accepts the same version twice.
4. **A release:** bump the version, merge, then tag it (`git tag v0.1.1 && git push origin v0.1.1`).
   *Extension release* publishes the packages, the source archive and `SHA256SUMS` on GitHub.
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
>
> Test account: ⟨email⟩ / ⟨password⟩. Video: ⟨link⟩.
>
> Data: only on the user's click, from allowed sites, to the user's own account at
> ext.competer.xyz (docs/TRANSPARENCY.md). No analytics, no remote code; the only download is the
> JSON site policy.

## P2: Chrome Web Store, R3

| Item | What it means | What to do |
|---|---|---|
| **Single purpose** | The extension must have one narrow, easy-to-understand purpose | Use this statement: *"Helps you publish your own content on websites you choose: it fills in drafts you approved in CompeteR, only on sites you allow, and shows you everything it did."* Describe the security mechanisms in the description and the permission justifications, not in the purpose |
| **Privacy practices tab** | A form in the developer dashboard listing which data types are collected and why | Fill it in from `PRIVACY.md`: the same data types as the Firefox declaration |
| **Limited Use certification** | You certify that data is used only for the stated purpose: never sold, never used for ads or credit decisions, and not read by people except with consent, for security, or by law | Tick it, and keep the policy text consistent with it |
| **A justification for each permission** | One sentence per permission, shown to reviewers | Write it in the dashboard, for example: `storage`, "keeps your settings, limits and audit log on your device"; `scripting`, "fills the box you chose on a site you allowed"; `tabs`, "finds your open tab on an allowed site"; `alarms`, "refreshes the site policy every 48 hours"; optional hosts, "you allow each site one at a time" |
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
