# Parked ideas (after R3)

These came up while planning on 2026-11-24 and 2026-11-29 and are **not** part of releases R1–R3.
Revisit them once the technology from R3 exists: the task intake, read-only adapters and G2.

## Read dashboards that recommend things

Many dashboards are rendered with complex JavaScript, so reading them reliably is real work. **Start
with manual entry:** users type their KPIs into CompeteR. Automate one dashboard at a time later.

| # | Idea | Notes |
|---|---|---|
| D1 | Platform suggestion screens (creator analytics, "who viewed", similar communities, Quora's Answer tab, Product Hunt upcoming, trends) become priorities | Read-only; native providers stay with CompeteR |
| D2 | Journalist-request boards (Qwoted, Featured and similar): score requests against the brand profile, draft a pitch, prefill the form | **Logging and curating these platforms starts now** as a separate issue |
| D3 | Growth marketplaces: newsletter recommendation swaps (Substack, beehiiv Boosts, SparkLoop), podcast-guest matching, sponsorships | Part of the same curation issue |
| D4 | SEO tool screens the user is logged into (Search Console, Ahrefs, Semrush, AlsoAsked) become topic ideas | No OAuth app review and no per-tool API fees |
| D5 | AI-answer visibility (AEO): which brands and sources AI answers cite | **Preferred path:** a partner AEO company, or an open-source tracker such as the openAEOx fork (Limelit Open). The extension's later role would be task intake (for example "answer this thread") |
| D6 | Competitor watch from public ad libraries and competitor pages | Read-only |

## Outcomes (the basis for outcome-based deals)

| # | Idea | Notes |
|---|---|---|
| O1 | **Placement ledger:** record where each item went; when the user opens notifications, read replies, votes and removals. A "what worked" summary plus proof of delivery | Needs `websiteActivity` / `personalCommunications` declarations |
| O2 | **Removal watch:** a moderator removal teaches that community's rule and tightens the live policy | Feeds user proposals in the panel |
| O3 | **Final-text capture** for competer-learner's `draft.saved`, relayed by the app server | Waits for the learner deploy and its consent text (CompeteR-2 #69) |

## More promotion ideas

| # | Idea |
|---|---|
| P3 | Turn the user's best comments into posts or replies elsewhere |
| P5 | Team amplification: each teammate gets a suggestion, prefilled and approved in their own browser (within CompeteR-TG #3's limits) |
| P6 | Reply to reviews on G2, Capterra, Trustpilot and Google Business Profile |
