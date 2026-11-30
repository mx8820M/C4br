# Publishing

Open source first, then Firefox (addons.mozilla.org, "AMO") with R1, then the Chrome Web Store with
R3. Being open source and listed in both stores is part of the trust story: the claims in the README
can be checked in the code, and two store reviews have looked at them.

## P0: open-source readiness (before any listing)

- [ ] `LICENSE` (GPL-3.0), `README.md` with the promises, `SECURITY.md` (how to report a
      vulnerability privately), `CONTRIBUTING.md`, and `PRIVACY.md`.
- [ ] **A transparency table** in the README or the docs: every permission, why it is needed, and
      where data goes.
- [ ] **Reproducible builds:** `npm run build-for-amo` produces exactly the uploaded Firefox
      package from the source; release zips carry checksums.
- [ ] CI runs the policy-engine tests, including the subset property test.
- [ ] The bundled `site-policy.json` is in the repo, so every change to the ceiling has a history.

## P1: Firefox (AMO), R1

| Item | What to do |
|---|---|
| **Data declaration** | In the manifest, `browser_specific_settings.gecko.data_collection_permissions`: `required: ["none"]`, and `optional: ["websiteContent"]` for R1 (thread and rules text sent to the panel for drafting). The extension requests the optional type when the user first uses "Open and prefill", and Firefox shows its own consent dialog. Later features add `personallyIdentifyingInfo` (leads), `personalCommunications` (messages) and `websiteActivity` (outcomes), only if and when they send that data. Check the exact runtime request API at build time |
| **Minimum version** | `strict_min_version: "140.0"`, so Firefox's built-in consent screen covers the declaration (older versions would need our own consent screen right after install) |
| **Readable code** | The Firefox build is **not minified**. Upload the source with the build script (`build-for-amo`), so reviewers can rebuild and compare |
| **No remote code** | Everything executable is in the package. The live site policy is JSON data, validated with zod |
| **Privacy policy** | AMO takes the policy text in the listing. Paste it from `PRIVACY.md`, and link the published page (`competer.xyz/privacy`) |
| **Permissions** | Only `storage`, `scripting`, `tabs`, `alarms` and `optional_host_permissions`. Remove anything unused before submitting |
| **Reviewer notes** | A test account for `ext.competer.xyz`, a short video of "Open and prefill" on a test subreddit, and a note that the extension never clicks Post in v0.1 |
| **Order** | Unlisted signing for testers first, then the listed version |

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
