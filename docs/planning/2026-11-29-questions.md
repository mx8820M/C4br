# C4br planning: questions and answers (2026-11-24 to 2026-11-29)

These questions were asked while re-targeting C4br from CompeteR-Jobs to CompeteR-2 and CompeteR-TG.
Answers chosen in the question dialog are recorded as given; "(Other)" means the maintainer typed
their own answer. The resulting decisions are C1–C12 in [../PLAN.md](../PLAN.md#decisions).

**Risk tags:** **[T]** platform terms · **[S]** single purpose · **[Sp]** spam rule · **[D]**
third-party data · **[A]** app-side approval.

## Dialog rounds

**Round 1 (2026-11-24)**
- **Where must the final approval for automatic submitting happen?**
  - *Options:* Extension window · In CompeteR or the Mini App · No autopilot yet.
  - **Answer: In CompeteR or the Mini App.** [A][Sp]
- **Where should the panel and the site policy live?**
  - *Options:* Static page + policy in the repo · Container on your server · A page inside
    CompeteR-2.
  - **Answer: Container on your server.** [A]
- **What should the in-tab component and the panel be called?**
  - *Options:* relay · c4br.competer.xyz / gateway · ext.competer.xyz / doorway ·
    panel.competer.xyz.
  - **Answer: gateway · ext.competer.xyz.** [S]
- **What should v0.1 do?**
  - *Options:* Promote kit · Promote kit + LinkedIn · LinkedIn first · Telegram Web first.
  - **Answer: Promote kit.** [T]

**Round 2 (2026-11-29)**
- **Where should the ext.competer.xyz code live?**
  - *Options:* New private repo · Inside C4br (public) · Inside CompeteR-2.
  - **Answer (Other):** "Inside C4br sounds good. Only a few features and a simple UI component will
    become public. We won't need to publish other components or secrets, just the C4br repo,
    correct? And I can add Supabase migrations to the same project where the other components live,
    right?"
  - → Yes to both. Secrets stay in the server's `env_file`; the `ext_` migrations go into the shared
    project (PLAN § Database). [D]
- **G2 approved send in R1?**
  - *Options:* R2, after the first listing · Include in R1.
  - **Answer: R2.** [Sp][A]
- **refhub's citation clipper?**
  - *Options:* Keep the code but not in the store build · Drop it entirely · Keep it in the store
    build.
  - **Answer: Drop it entirely.** [S]
- **How does the extension get per-site limits?**
  - *Options:* Bundled + tighten-only · Signed remote list.
  - **Answer (Other):** "Bundled and tighten sound good, but ask me a few more questions. We could
    feature an additional, updated list on a public app component, like app. or ext., that helps
    improve the list quickly, and the extension could read it without a redeploy. We will have to
    make the list trustworthy too." [T]

**Round 3 (2026-11-29)**
- **What may the live list change?** (multiple choice)
  - **Answer: Block a site / lower caps, and add recommended destinations.** Raising limits needs
    a release. [T]
- **Who can improve it?**
  - **Answer: Users propose, admins approve.** [T]
- **How should it prove it is trustworthy?**
  - **Answer (Other):** "I will figure that out myself later in another change. I already have some
    ideas of my own." → Open item in C9. [T]
- **Where does the extension read it from?**
  - **Answer: ext.competer.xyz.** [T]

## Review notes on plan v2 (2026-11-29), answered

1. **Q:** Users whitelist exact hostnames (not text strings like “google.com” that could appear in a malicious URL), and the extension can ONLY access those. Highlight this further.
   **A:** **Hostname allowlist.** Yes, and it becomes a headline promise: exact parsed hostnames, the
   browser's own permission per host, and nothing else reachable. [S][D]
2. **Q:** The extension shouldn't become a prerequisite. Signed approvals should only be for text prefilled on sites other than Telegram, LinkedIn, Instagram (and later WhatsApp, X, Facebook).
   **A:** **The extension is never a prerequisite.** Signed approvals apply only to sites outside the
   native providers, which the extension never posts on. [A][T]
3. **Q:** Can this be added to the same Supabase project?
   **A:** **Same Supabase project?** Yes: `ext_`-prefixed, idempotent migrations, applied by hand, the
   same rules as CompeteR-TG (and CompeteR-2 gotcha 15's REVOKE rule). [D]
4. **Q:** Will automatic submitting be a problem for the Chrome or Firefox listing?
   **A:** **Is automatic submitting a listing problem?** Not in itself. Chrome requires that content and
   recipients are confirmed (approvals do that), and reviewers can reject tools built to break a
   site's terms. That's why the native providers stay at G0 and G2 waits for R2. [Sp][T]
5. **Q:** File issue drafts for the other repos under a C4br tracker in each repo's issues.
   **A:** **Trackers per repo and release.** Planned (Work §2). [A]
6. **Q:** The stale extension/ in CompeteR-2 could be deleted entirely; create an issue.
   **A:** **Delete CompeteR-2's `extension/`.** Issue under the R1 tracker. [S]
7. **Q:** Is a UI planned for the visible queue (badge, popup)? Even a basic view where a user can watch the agent work would be nice.
   **A:** **A UI to watch the agent:** the popup activity view in R1 and a live page on ext; the cancel
   window arrives with G2. [A]
8. **Q:** What do you mean by Limits? How do per-site maximum grades and caps work: read from signed policy pages, or configured by admins?
   **A:** **How limits work:** each site has a maximum grade, a daily cap and a minimum spacing.
   - They ship bundled in each release and can be tightened live from ext Admin.
   - The background checks them before every action. Users can set stricter limits of their own.
   - [T][Sp]
9. **Q:** How could anyone get hold of a user's CompeteR session? And which “steps 3–5 bound the damage”?
   **A:** **How a session gets stolen:**
   - a leaked or reused password;
   - phishing;
   - **infostealer malware copying browser cookies** (common);
   - an XSS bug in CompeteR;
   - an unlocked shared computer;
   - a malicious extension.

   "Steps 3–5" meant the cancel window, the caps and kill switch, and "approve only in Telegram".
   Device checks and 2FA are possible later across the ecosystem. [A]
10. **Q:** So we meet Chrome's spam rule because the user confirms content and recipients in CompeteR? And what does “replying to a chat message is not an approval” mean?
   **A:** **The spam rule** is met: yes, through confirmation in ext. "A chat reply is not an approval"
    means typing "ok" to the bot never counts, because messages can be forwarded, spoofed or
    read on a lock screen. Only the Approve button counts. [Sp][A]
11. **Q:** What are the default maximum grades? I assume zero for LinkedIn, X, Discord and Telegram. And how do tools like HeyReach do it?
   **A:** **Defaults:**
    - **G0** for LinkedIn, X, Discord, Telegram, Instagram, WhatsApp and Facebook.
    - **G1** for Reddit, Product Hunt, forums and directories in R1.
    - **HeyReach-type tools** usually take the user's LinkedIn session cookie through their
      extension and act from cloud servers. That is the "server-side use of logins" we exclude.
      Unipile works similarly, which is why it stays the only path there. [T]
12. **Q:** Dashboards are hard (screenshots, JavaScript-rendered pages); start with manual KPIs, start logging Qwoted/Featured, compare tools like Ahrefs, Semrush, AlsoAsked, Substack, beehiiv Boosts, SparkLoop, GTM repos. File an issue; not building every D use case; defer Capture and context to R3.
   **A:** **Dashboards:** manual KPIs first. Logging and curating Qwoted, Featured and the tools list
    becomes an issue. D* is not built in this plan. Capture moves to R3. [D][T]
13. **Q:** For D5 rather partner with an AEO company, or integrate/build on limelit-co/open (forked as openAEOx). Write short integration notes; the choice is still open.
   **A:** **AEO:** a partner company or openAEOx. Notes are written, and the choice stays open. [T]
14. **Q:** Where would “save any page as source” be saved: CompeteR-2 or ext.competer.xyz?
   **A:** **Where "save as source" goes:** CompeteR-2, where posts are drafted. [D]
15. **Q:** Explain each item of the “never” list.
   **A:** **The "never" list, explained:**
    - **text nobody approved:** nothing is posted that a person hasn't seen word for word;
    - **bulk DMs:** never many messages in one go; one at a time within the caps;
    - **account pools:** no using many (bought or shared) accounts to look like many people;
    - **asking for votes:** no "please upvote" posts or vote rings, which Reddit, Product Hunt and
      HN all ban;
    - **auto-joining groups:** never joining communities by itself;
    - **cookie forwarding:** never sending a site's login cookie to a server;
    - **server-side use of logins:** no server acting as the user with their session.

    [T][Sp]
16. **Q:** What was net.send intended for?
   **A:** **`net.send`:** the extension's background posting results straight to the app's API (path
    only, pinned to the app's origin) when no app tab is open. Not needed in R1; it may be needed
    for scheduled G2 reports in R2. [A]
17. **Q:** Let users create outbound channel settings like DM templates; curate tested, safe forums; split /channels (LinkedIn → /voice, Reddit/X/Bluesky/new ones → ext, Telegram → CompeteR-TG account settings); new issues and a tracker per release.
   **A:** **Outbound channels:**
    - user-created channels plus a curated or community list in ext (R1);
    - LinkedIn settings move to `/voice`, and Reddit, X and Bluesky move to ext;
    - a Telegram channel in CompeteR-TG (R2);
    - each becomes an issue under the trackers.

    [T]
18. **Q:** Outbound actions in a new priorities-like tab, in ext.competer.xyz? Good for R1, linked to CompeteR-2 issues under the R1 tracker.
   **A:** **Outbound actions tab in ext:** agreed, in R1 as `ext_actions`, plus a CompeteR-2 "Promote"
    link under the R1 tracker. [A]
19. **Q:** What is the K1 handoff?
   **A:** **K1 handoff:** the popup reads the page and gives the text to the CompeteR tab, which saves
    it. Now in R3. [D]
20. **Q:** Should anything move to CompeteR-Jobs now, or just comment out Jobs topics for now?
   **A:** **CompeteR-Jobs:** nothing to move. Its topics go to an appendix, and it can be triaged later
    in another session. [S]
21. **Q:** Explain every Panel item: which add a new UI component, a risk, or something to be aware of.
   **A:** **Panel items** (new UI · risk):
    - **outbound channels:** new UI, low risk;
    - **actions and approve:** new UI; the risk is app-side approval [A];
    - **live activity:** new UI, low risk;
    - **Admin curation and proposals:** new UI; the risk is a poisoned list, which can only
      tighten;
    - **public policy endpoint:** no UI; it can only tighten;
    - **the container:** about 512 MB on the 4 GB server;
    - **`ENCRYPTION_SECRET`:** needed for the users' AI keys, with the same no-rotation caveat
      (CompeteR-2 gotcha 8).

    [A][D]
22. **Q:** Put /policy and /privacy on the public website; does that remove the need for POLICY_SIGNING_KEY?
   **A:** **Texts on the website:** yes. That removes the need for a signing key for those texts; the
    live list's trust is handled later by you (C9). [D]
23. **Q:** What is the “exit check and the clipper” in R1?
   **A:** **"Exit check and the clipper":** this meant proving refhub's citation clipper still worked
    after the toolchain switch. It is now void, because the clipper is dropped (C8). [S]
24. **Q:** Explain “agents and adapters” in R1; which subreddit rules come from reddit_scraper.js; standard connectors for Product Hunt and Discourse?
   **A:** **Agent and adapters:**
    - the agent is a script injected only into tabs on allowed hosts;
    - each adapter knows one site's compose box, its counter and its rules text;
    - `generic` covers any `textarea` or `contenteditable` field;
    - `discourse` covers every forum running Discourse;
    - Product Hunt and Indie Hackers get small adapters of their own;
    - **correction:** CompeteR-2's `reddit_scraper.js` only reads posts. Reading subreddit rules
      is new work.

    [T]
25. **Q:** How much more work to include G2 approved send in R1? LinkedIn, X and Telegram Web adapters can move to R2 or R3.
   **A:** **G2 in R1:** about +40–60% more work. It is deferred to R2. [Sp][A]
26. **Q:** Move the D and O use cases out of this plan, after R3; focus on technology (e.g. capturing tasks from AEO tools to execute via the extension).
   **A:** **Use cases parked after R3,** and R3 focuses on technology (task intake). [S]
27. **Q:** What is browser_specific_settings.gecko.data_collection_permissions?
   **A:** **`data_collection_permissions`:** the manifest key in which a Firefox extension declares
    what personal data it sends off the device. Firefox shows it at install, and AMO refuses
    extensions that lack it. [D]
28. **Q:** What are personallyIdentifyingInfo, personalCommunications, websiteActivity? Requirements? Why “later”?
   **A:** **The three data types** are Mozilla's names for personal data: identity data such as names
    and profiles, messages, and activity on sites. They are declared only if we actually send
    them, so "later" means the features that send them come later. R1 sends only
    `websiteContent` (thread and rules text). [D]
29. **Q:** What does “don't minify the Firefox build” mean?
   **A:** **Minifying** compresses code into unreadable one-liners. Reviewers must read the code, so
    the Firefox build stays readable and the source is uploaded with a build script. [S]
30. **Q:** Can we just link the privacy policy in the GitHub project for the reviews?
   **A:** **A GitHub link as the privacy policy:** it works technically (Chrome asks for a URL; AMO
    takes the policy text). Use `competer.xyz/privacy` as the published URL, with `PRIVACY.md`
    as its source. [D]
31. **Q:** Is this a good single-purpose statement: “This extension was built for Competer.xyz to interact with the app, its partners' apps and other webpages a user specifically allows; a strict, code-enforced hostname check and user whitelists avoid accessing unverified third-party pages.”
   **A:** **Your purpose statement** is too broad ("other webpages") and describes security rather
    than purpose. Suggested instead: "Helps you publish your own content on websites you choose:
    it fills in drafts you approved in CompeteR, only on sites you allow, and shows you
    everything it did." [S]
32. **Q:** Explain the remaining Chrome items (privacy practices and Limited Use, permission justifications, spam rule, no remote code, trademarks) and a way forward for each.
   **A:** **The Chrome checklist:**
    - **Privacy practices and Limited Use:** fill them in from `PRIVACY.md`, and certify that
      data is used only for that purpose and never sold or used for ads.
    - **A one-line reason for each permission** (storage, scripting, tabs, alarms, optional
      hosts). Never ship an unused permission.
    - **The spam rule:** met.
    - **No remote code:** all code is in the package; lists are JSON data only.
    - **Trademarks:** no platform logos or names in the extension's name or icon, and no claim of
      partnership.

    [S][Sp][T][D]
33. **Q:** Do we meet the opt-in rule for context gathering because users declare the webpages manually?
   **A:** **Opt-in:** allowing a host is consent to *access*. Sending data needs the Firefox
    declaration plus a clear, user-started action, and R1's "draft a reply for this thread" is
    exactly that. [D]
34. **Q:** What changes with “the ladder and G2 enforcement steps in place of low/high grades”?
   **A:** **The ladder change:** PLAN.md says Submit can never be clicked at any setting, with low/high
    covering only navigation. That becomes G0/G1/G2 plus the approval rule. [Sp][A]
35. **Q:** If the Mini App were the only approval channel we'd need a proposals UI, since not every user has it, and reviewers may want to see the flow.
   **A:** **The approval UI** is ext's actions tab, always available. The Mini App is optional.
    Reviewers get a test account and a short video. [A][Sp]
36. **Q:** Log all my questions and your answers, each connected to at least one of the five risks.
   **A:** This file.
