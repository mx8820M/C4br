# Phase 1 follow-up decisions — 2026-12-05

This record preserves the first 12 numbered follow-up questions and their answers. It also records the decision to deliver one phase at a time through manually reviewed pull requests.

## 1. What could create the highest costs? Are costs simply AI calls, and can waivers/BYOK control them?

Usually the largest variable cost is repeated answer acquisition:

```text
prompts × engines × repeated samples × markets × run frequency
```

Requests can be billed as scraping/API calls, model tokens, web-search/tool calls, or a combination. Secondary costs include content generation, judge models, page fetching/proxies, storage, backups, and workers.

The existing CompeteR-2 waiver model supports three modes:

- Ordinary waiver with the user's own key.
- Extended waiver allowing selected users without keys to use CompeteR's separate waiver key.
- Later credit metering.

Central run and budget enforcement remains necessary. Relevant current code is `CompeteR-2/src/components/admin/WaiversTab.tsx` and `CompeteR-2/supabase/migrations/036_ai_metering_credits.sql`.

## 2. Can the copied repository be private, and is Limelit notification required?

An Apache-2.0 fork can remain private. There is no general obligation to notify Limelit about modifications.

Hosted backend access generally does not trigger Apache redistribution obligations when users receive no backend source or executable. Distribution of source, binaries, containers, packages, or derivative works requires the licence, retained applicable notices/`NOTICE`, and prominent modified-file notices. It still does not require a public fork.

C4br's GPL-3.0 distribution obligations are separate. This is practical technical guidance, not legal advice.

## 3. Should the fork remain minimally modified with CompeteR frontend/integration elsewhere?

Yes. Preserve upstream files and notices, pin the commit, record local changes, and keep CompeteR-specific orchestration separate. This simplifies provenance and change tracking. It is a preference, not an Apache requirement. Avoid implying Limelit endorsement or using its branding beyond appropriate attribution.

## 4. Can a user improve Limelit proposals directly or ask the extension to improve inputs?

Yes. Reuse CompeteR's profile-assistant pattern: source-grounded proposals, draft/improve modes, per-field differences and checkboxes, empty fields preselected, existing user text unchecked, and review before applying. The extension should fill only approved values into an AEO platform, not silently invent or overwrite them.

## 5. Why was exact buyer-prompt wording called a “measurement contract,” and what is the 288-run warning?

Different prompts measure different buyer questions, and wording changes can affect answers. However, requiring CompeteR users to judge, version, or trace an AEO platform's prompts was too strong for Phase 1 and was removed.

The PDF's 288 planned runs remained useful only as a cost-scale example. The 2026-12-07 record documents the exact source and illustrative calculations.

## 6. Can users simply consume Limelit's generated topics and prompts without review/versioning/traceability?

Yes. Phase 1 consumes the platform's insights and turns them into prioritized actions. CompeteR does not need another prompt-governance subsystem for this purpose.

## 7. Can CompeteR create prompts for website blockers and articles?

Yes. Define two action types:

- Technical remediation prompts for architecture, crawlability, indexing, and structured-data blockers.
- Content/article drafts for content-related Failing checks and Start this week items.

Ground drafts in the selected brand profile and supplemental AEO fields. Preserve source findings and require review. Never automatically change a website or publish content.

## 8. Were the new AEO fields already added to the extension?

No. Description, Industry, Brand identity, Products & services, Target market, ICP, Positioning, and Competitor hints were conceptual items, not implemented C4br fields.

They should become supplemental ext-owned profile data mapped to existing CompeteR fields where practical. The browser extension should fill forms, not become the primary profile database.

## 9. What are provider-cost ceilings?

Configurable safety limits such as:

- Runs per tenant/day/month.
- Credits or estimated cost per run.
- Concurrent jobs.
- CompeteR-wide monthly spend.
- Refusal before enqueueing work that would exceed a limit.

They are spending safeguards, not usage analytics.

## 10. Can openAEOx be compared with TypeScript/MIT alternatives in Phase 1, with criteria explained?

Yes. Compare openAEOx, Elmo, and Ansvisor. Explain:

- **Coverage:** available answer engines.
- **Fidelity:** real consumer UI versus vendor API with search.
- **Citations:** URLs, classifications, citation pills, and query fan-out.
- **Multi-tenancy:** organizations, authorization, and tenant isolation.
- **Scheduling:** queues, cadence, retries, and limits.
- **API/MCP:** operations, authentication, and brand scoping.
- **Persistence:** raw answers, database, exports, backups, and migrations.

The initial research identified Elmo as a strong TypeScript/MIT candidate. The 2026-12-07 comparison adds Ansvisor's expanded action/MCP functionality and keeps all candidates unselected.

## 11. Is a separate AEO service behind a CompeteR-owned provider-neutral adapter the long-term plan, with C4AEO as its repository?

Yes. The newly created `C4AEO` repository is a possible future Phase 2 home. No URL contents, local clone, or implementation are assumed. The initial Limelit/dashboard integration does not require deploying that backend.

## 12. Should cloro receive a deeper evaluation as a six-surface evidence provider with sources?

Yes. Current docs cover ChatGPT, Gemini, Google AI Overview, Google AI Mode, Bing AI Mode, and Meta AI, plus Google/Bing search. Claude is not currently documented. Older references to Perplexity, Copilot, and Grok are inconsistent with current docs.

Useful evidence includes `sources[]`, `citationPills[]`, `searchQueries`, geographic targeting, async tasks/webhooks, SDKs, and hosted MCP. Cloro supplies data, not CompeteR's tracker, scheduler, approvals, actions, or Q&A.

The Standard terms contain own-purpose/third-party commercialization and resale restrictions, plus restrictions on competing-product use and benchmarking/competitive analysis. Written clarification or an appropriate enterprise agreement is needed before multi-tenant CompeteR use or the proposed comparative benchmark. This is a diligence gate, not a rejection of cloro. See [Terms](https://cloro.dev/terms/), [Privacy](https://cloro.dev/privacy/), and [ChatGPT sources](https://cloro.dev/chatgpt/sources/).

## Delivery workflow refinement

**Feedback:** develop one phase after another so each phase produces a pull request that the user can review and merge manually.

**Decision:** Phase 1 is a standalone documentation PR. Do not merge it automatically, edit the GitHub issue, deploy services, or begin Phase 2/3 in the same branch.

**GitHub access confirmed:** GitHub CLI is authenticated as `mx8820M` with `repo` and `workflow` scopes. `mx8820M/C4br` and private `mx8820M/C4AEO` are accessible. A fresh C4br clone and dedicated `docs/aeo-phase-1` branch are used because the supplied local reference folders were not Git working copies.

## Related records

- [Original 16 answers](2026-12-04-questions.md)
- [Five later research answers](2026-12-07-research-decisions.md)
- [Current Phase 1 plan](phase-1-plan.md)
