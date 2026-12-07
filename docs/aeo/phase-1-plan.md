# Phase 1 AEO research and integration plan

- **Status:** research and design only
- **Research checked:** 2026-12-07
- **Scope:** C4br issue #11, Phase 1 only
- **Decision:** no AEO application or evidence provider has been selected

## Immediate next step

Use the standalone [Limelit browser-research prompt](prompts/limelit-browser-research.md) to collect screenshots and observable product behavior. Limelit is one candidate and possible partner, not the presumed code base. Elmo, Ansvisor, openAEOx, other platforms, and an independent implementation remain open.

## 1. Recommended Phase 1 outcome

Validate whether AEO findings produce useful CompeteR actions quickly:

```text
AEO evidence
  -> normalized findings and cited sources
  -> prioritized CompeteR destinations and actions
  -> user-reviewed website, content, or outreach drafts
  -> exact-text approval
  -> extension execution
```

Use the existing `ext.competer.xyz` panel for priorities and approvals. Start with a small multi-user pilot. Do not build another dashboard merely to reproduce charts that an integrated AEO platform already supplies.

Phase 1 does not include:

- Selecting or committing to an open-source foundation.
- Automatically changing a user's website or publishing content.
- Recovering a vendor's hidden prompts or proprietary implementation.
- Product usage/success analytics or reusable Q&A learning; those remain Phase 3 concerns.
- Automatic upstream migrations or dependency compatibility work for a fork.

Technical audit logs, tenant isolation, approvals, and spending safeguards are still required from the beginning.

## 2. What the PDF establishes

The attached PDF documents the visible onboarding sequence:

```text
Site -> Brand profile -> Topics -> Prompts -> You're all set
```

The brand-profile workflow asks for buyer language, Description, Industry, Brand identity, Products & services, Target market, ICP, Positioning, and optional Competitor hints. Topics are selectable research areas. Buyer prompts are then generated from the selected topics.

The PDF also says that generation takes approximately 15–30 seconds per topic and runs in parallel. That is an observed onboarding statement, not a performance requirement for CompeteR.

### Brand-profile product insights

- Real buyer language from calls, tickets, and objections is more useful than generic marketing taglines.
- Company and personal profiles should both be supported; the user selects which one to use.
- CompeteR's example company profile mixes several industries, products, and audiences. An assistant should propose clearer, more specific inputs without silently discarding the user's wording.
- The personal profile has broader verticals and different geographic targets from the company profile. They should not be merged automatically.
- Competitor hints should be structured separately from narrative positioning.
- The assistant should identify missing or conflicting inputs and explain which source text supports each proposal.

### Proposed profile mapping

| Supplemental AEO field | CompeteR source to consider | Assistant behavior |
| --- | --- | --- |
| How buyers actually talk | Pain points, problem statement, real customer wording | Request authentic examples; do not manufacture quotations |
| Description | Mission, value proposition, elevator pitch | Propose a concise buyer-recognizable description |
| Industry | Industries and verticals | Separate primary market from broad interests |
| Brand identity | Personality traits, positioning, power phrases | Suggest concrete, copyable descriptors |
| Products & services | Offerings, main products, main features | Use named offerings rather than feature slogans |
| Target market | Geographic focus, audiences, target users | Preserve country/persona pairs |
| ICP | Target audiences and users | Distinguish buyer, user, and beneficiary |
| Positioning | Brand positioning and differentiators | Ground claims in supplied profile evidence |
| Competitor hints | Existing competitor data where available | Normalize names; leave uncertain entries for review |

These fields are **not implemented in C4br yet**. They should become supplemental ext-owned AEO profile data, mapped to existing fields rather than blindly duplicated. The browser extension should fill approved values into external forms; it should not become the primary profile database.

Reuse the interaction pattern from CompeteR-2's profile assistant:

- Draft and improve modes.
- Source-grounded proposals.
- Per-field differences and checkboxes.
- Empty fields preselected.
- Existing user text unchecked by default.
- Explicit review before applying or filling anything.

## 3. Application candidates

### Comparison criteria

- **Engine coverage:** which answer engines are available.
- **Fidelity:** whether the result comes from a real consumer interface or a vendor model API with search. These measurements should be labelled separately, not averaged as equivalent experiences.
- **Citations:** raw URLs, classifications, inline citation pills, and query fan-out.
- **Multi-tenancy:** organizations, users, brands, authorization, and actual tenant isolation—not just multiple prompt sets.
- **Scheduling:** worker/queue, cadence, retries, concurrency, and run ceilings.
- **API/MCP:** read/write surface, transport, authentication, and brand scoping.
- **Persistence:** raw answers, database ownership, exports, backups, and migration path.

### Elmo and Ansvisor in detail

| Area | Elmo | Ansvisor |
| --- | --- | --- |
| Primary strength | Auditable measurement: visibility, citations, sentiment, position, query fan-out, and raw responses | Broader marketing workflow: tracking, Action Center, Content Agent, scheduled agents, AI traffic/revenue, shopping, and action history |
| Licence and stack | MIT; TypeScript, TanStack Start, PostgreSQL, pg-boss | MIT; TypeScript, Next.js 16, Express, Supabase/Postgres, Supabase Auth and RLS |
| Engine acquisition | Real consumer scrapers plus direct Anthropic, OpenAI, Mistral, OpenRouter, and DataForSEO APIs | Advertises broad platform coverage; documents cloro or Anakin for consumer-platform acquisition and AI providers for other functions |
| Evidence | Raw answers, citations, and fan-out stored in PostgreSQL; a judge model confirms mentions, sentiment, and supporting passages | Visibility, mentions, citations, position, competitor/source gaps, fan-out-informed content, and action evidence |
| Actions | Opportunities describing what to create, pitch, seed, or fix | Built-in Action Center, content drafts/fixes, scheduled agents, approvals, and action history |
| Scheduling | Worker with pg-boss and repeated engine runs | Daily tracking and scheduled agents; exact queue, retry, and run-ceiling behavior requires code verification |
| API/MCP | REST, TypeScript/Python SDKs, OAuth/API-key MCP, brand-scoped read-only keys, and prompt writes | OAuth/API-key MCP; reads visibility, citations, traffic, and actions, and can create content drafts/actions |
| Multi-tenancy | Multi-brand/agency features and scoped keys; self-hosted tenant isolation still needs an audit | Organizations, Auth, and RLS align well with CompeteR; policy coverage and server-side authorization still need an audit |
| Cost drivers | Scraper plus model API for onboarding/opportunities and judge analysis | Scraper plus AI provider for tracking/content; per-user BYO LLM keys remains an open roadmap item |
| CompeteR fit | Cleaner candidate for a measurement/evidence component | More ready-made action functionality, but greater overlap with the ext approval/action UI |

Sources: [Elmo repository](https://github.com/elmohq/elmo), [Elmo provider guide](https://www.elmohq.com/docs/user-guide/providers), [Ansvisor repository](https://github.com/ansvisor/ansvisor), and [Ansvisor MCP guide](https://docs.ansvisor.com/guides/mcp-server).

**Interpretation, not a selection:** Elmo currently looks cleaner when CompeteR needs a measurement component. Ansvisor offers more of the action/content workflow out of the box but duplicates more of ext. Both require a code-level audit of tenant isolation, scheduling, provider implementations, persistence, and exports before any build commitment.

### openAEOx as another candidate

[openAEOx](https://github.com/mx8820M/openAEOx) is a Go/Apache-2.0 application with an embedded dashboard, SQLite storage, onboarding/configuration, a provider registry, scheduling and run ceilings, answer/brand/citation measurement, competitor metrics, JSON/CSV export, MCP, Docker/release tooling, tests, and upgrade/cloud-sync code.

It advertises ChatGPT, Claude, Perplexity, Gemini, AI Overview, AI Mode, and Bing Copilot, while deliberately separating API and scraped measurements. Its simplicity and Limelit-compatible workflow are useful. The main CompeteR limitation is that self-hosting supports one property per instance; portfolio/multi-brand functionality is positioned as hosted functionality.

A provider catalog entry is not proof of an implementation. The inspected fork lists cloro but does not contain a verified `internal/provider/cloro.go` adapter. Provider paths must be tested rather than inferred from documentation.

### Independent implementation

An independent service remains a valid option when:

- Only a narrow evidence/action subset is needed.
- Existing candidates impose too much UI or workflow overlap.
- Tenant and budget controls would require extensive modification.
- A provider-neutral CompeteR adapter can be built without reproducing an entire marketing suite.

The trade-off is that CompeteR would own scheduling, provider maintenance, measurement logic, evidence storage, migrations, and operational reliability.

## 4. Evidence providers and query fan-out

### What query fan-out means

An answer engine may decompose a buyer prompt into several intermediate web searches before answering. For example:

```text
Buyer prompt:
"What is the best LinkedIn outreach platform with lead scoring and Telegram approvals?"

Possible observed searches:
"LinkedIn outreach platforms lead scoring"
"LinkedIn automation Telegram approval integration"
"CompeteR vs HeyReach"
```

These searches can reveal topics, comparison pages, and source opportunities. They are different from:

- **Sources:** pages in the engine's source list.
- **Citation pills:** sources attached to statements in the visible answer.
- **Hidden reasoning:** fan-out exposes observed searches, not private chain-of-thought.

Not every engine/provider combination returns fan-out.

### Why cloro remains a strong candidate

[Cloro's ChatGPT source documentation](https://cloro.dev/chatgpt/sources/) exposes:

- `sources[]`: source URL, title/label, snippet, position, and publication date when available.
- `citationPills[]`: inline citations linked back to the source list.
- `searchQueries`: ChatGPT query fan-out when requested.
- Geographic targeting and structured answer formats.

Its broader documentation also describes asynchronous tasks, webhooks, SDKs, and hosted MCP. These capabilities fit CompeteR's cited-source-to-action loop well.

Current documentation lists six AI answer surfaces: ChatGPT, Gemini, Google AI Overview, Google AI Mode, Bing AI Mode, and Meta AI, plus Google/Bing search. Claude is not currently documented. Older material mentioning Perplexity, Copilot, and Grok is inconsistent with the current surface list and should not be treated as confirmed support.

### Cloro costs and commercial diligence

Prices and credits below were checked on 2026-12-07 and can change:

- ChatGPT web search: 5 base credits; query fan-out and other add-ons can add 2 credits.
- Gemini, Google AI Mode, and Bing AI Mode: documented at 4 credits in Elmo's provider guide.
- Free tier: 500 credits/month, one concurrent job and one seat.
- Lite: $30/month for 37,500 credits and 10 concurrent jobs.

Source: [cloro ChatGPT sources and pricing](https://cloro.dev/chatgpt/sources/).

Cloro remains viable, but its [Terms](https://cloro.dev/terms/) require clarification before use in multi-tenant CompeteR:

- Section 1.1 restricts Standard Services to the customer's own purposes and excludes commercializing access/use by or for third parties.
- Section 2.3 restricts resale/making services available to third parties and use for a competing product or benchmarking/competitive analysis.

Therefore, do not embed Standard cloro calls into multi-tenant CompeteR or run the proposed comparative benchmark until cloro provides written clarification or an appropriate enterprise agreement. This is a commercial diligence gate, **not a decision to rule out cloro**.

The [privacy terms](https://cloro.dev/privacy/) also require review: prompts/configuration and usage data may be processed, with possible US/international transfers.

### Alternatives behind the same adapter

| Provider | Current path | Important limitation or diligence item |
| --- | --- | --- |
| Anakin | Documented Ansvisor alternative through `PLATFORM_PROVIDER` | Verify citation/fan-out fields, reliability, and commercial terms |
| BrightData | Elmo | Surface/fan-out limitations; Elmo reports weaker AI Overview behavior |
| DataForSEO | Elmo | Consumer scraping and direct model APIs; behavior varies by target |
| SearchApi | Elmo | Broad ChatGPT/Google/Gemini/Bing coverage; no Meta AI |
| Oxylabs | Elmo | No Gemini in the documented matrix; lower reliability in Elmo's tests |
| Olostep | Elmo | Higher cost and slower responses in Elmo's reported testing |
| Official model APIs | Elmo or independent adapter | Appropriate for model-level measurement, but not the real consumer product |

Elmo publishes provider comparisons and discloses affiliate relationships. Treat its rankings as useful test evidence, not neutral proof. ScrapeLLM is on Ansvisor's roadmap and is not currently an available alternative.

Every provider needs a commercial and platform-ToS review. Replacing cloro does not automatically remove resale, multi-tenant, privacy, or scraping risk.

## 5. Phase 1 CompeteR integration

### Input and read paths

Use this order of preference:

1. Supported API, MCP, webhook, or export.
2. Manual import/copy as a reliable fallback.
3. User-authorized read-only browser adapter when the first two are unavailable.

For Limelit, the proposed G0 browser adapter would read `/reports/geo` and `/sources` and normalize:

- Brand visibility.
- Citation share.
- Failing checks.
- Start this week.
- Cited source URLs and classifications where available.
- Source timestamps and originating report/prompt identifiers where exposed.

The user initiates reads from the ext panel. Limelit credentials, cookies, and AEO provider secrets must not be forwarded into CompeteR or held by the extension.

### Conceptual ext-owned records

Final names should follow existing migration conventions. The design needs records for:

- AEO platform and property/brand.
- Snapshot and source report.
- Finding type, text, severity/priority, and observed timestamp.
- Raw or referenced evidence and cited source URLs.
- Proposed action and destination.
- Draft text, approval state, and audit references.
- Provenance linking every draft back to its finding and selected brand profile.

The current `panel/src/app/(app)/actions/new/page.tsx` is a manual “Promote this post” UI, not a completed AEO action system. The new AEO work should extend the panel's concepts rather than assume that this screen already provides the required workflow.

### Action generation

Create two Phase 1 draft types:

1. **Technical website remediation**
   - Architecture, crawlability, indexing, and structured-data blockers.
   - Output a reviewable remediation prompt or task with the originating finding and evidence.

2. **Content/article drafts**
   - Content-related Failing checks and Start this week recommendations.
   - Ground the draft in the selected company/personal profile and supplemental AEO inputs.

Cited sources can also become proposed outreach actions matched to curated destinations such as Reddit, Bluesky, and user-configured forums. The destination must support the proposed action; a cited source alone is not permission to post.

No automatic website changes or publishing are allowed.

### Approval and extension boundaries

The extension protocol currently supports page read/fill/submit/navigate operations and limits release autonomy to G1. The app registry trusts `https://ext.competer.xyz` as `competer-ext` and localhost only in development.

Consequently:

- Interim execution remains G1: prefill approved text and let the user click Post/Submit.
- G2 approved sending is the target only when C4br's R2 signed-approval controls protect the exact text and destination.
- Do not bypass hostname consent, site policy, per-site grades, audit logging, or manual copy/paste.
- Do not add arbitrary selectors to the network protocol or trust a new web origin without registry review.

Relevant current implementation points are `extension/core/protocol/index.ts` and `extension/core/app/registry.ts`.

## 6. Costs, BYOK, waivers, and ceilings

The main variable cost is usually answer acquisition:

```text
prompts × engines × repeated samples × markets × run frequency
```

Secondary costs include judge/content-generation models, page fetching/proxies, storage, backups, and workers.

### What the PDF's 288 runs mean

The PDF's “You're all set,” Step 4 of 4 page states:

> Tracking buyer prompts across 6 topics on this property's enabled engines. Accepted 288 planned runs; queueing continues in the background. Results will arrive on Overview as the engines answer.

A plausible interpretation is 48 prompts × 6 enabled engine executions = 288 runs. The PDF does not provide a definitive billing breakdown, so this remains a hypothesis for browser verification. It is not evidence of 288 cloro charges or of a CompeteR invoice.

If each planned run corresponded to one provider request, the multiplication would look like this:

| Illustrative charge | One 288-run batch | Same batch daily for 30 days |
| ---: | ---: | ---: |
| 4 credits | 1,152 | 34,560 |
| 5 credits | 1,440 | 43,200 |
| 7 credits | 2,016 | 60,480 |

These examples explain scale only. Actual provider costs depend on surface, add-ons, failures, repeated samples, and plan.

### Funding modes

CompeteR-2 already distinguishes:

- **Ordinary waiver:** users bring their own AI key.
- **Extended waiver:** selected users without keys use CompeteR's separate waiver key.
- **Later:** credit metering and paid usage.

An LLM BYOK credential does not automatically pay a separate scraping/evidence provider. Each credential and budget must be represented separately.

Provider-cost ceilings are hard safety limits, not product analytics:

- Runs per tenant per day/month.
- Credits or estimated cost per run.
- Concurrency per tenant/provider.
- CompeteR-wide monthly spend.
- Refusal before enqueueing work that would exceed a ceiling.

## 7. Licence and hosted-use boundary

This section is practical technical guidance, not legal advice.

### If openAEOx is used

Apache-2.0 permits private modification and private/hosted use. There is no general obligation to notify Limelit about changes or publish a private fork.

“Users receive none of its source or binaries” means users interact with a backend running on CompeteR infrastructure and receive ordinary UI/API output, while the backend's source and executable remain on that infrastructure. Distribution includes supplying source archives, repositories, executables, container images, installable packages, appliances, or deployment bundles.

Modified client-side JavaScript sent to a browser can itself be distributed client-side code; that does not automatically publish a separate backend. An independent CompeteR frontend makes this boundary easier to reason about.

When redistributing Apache-licensed works or derivative works:

- Provide the Apache licence.
- Retain relevant copyright notices and `NOTICE` information.
- Prominently mark modified files.
- Preserve applicable third-party dependency notices.
- Avoid implying Limelit endorsement or using its branding beyond appropriate attribution.

Keeping a fork public and minimally modified is a sound maintenance preference, not an Apache requirement. Record the pinned commit and local changes.

C4br's GPL-3.0-only distribution obligations are separate. Running a separate Apache- or MIT-licensed AEO service does not relicense C4br or make that service GPL by itself. Resolve uncertain distributions with legal review.

## 8. Systems required for Phase 1

For the initial Limelit/dashboard integration, CompeteR needs:

- Supplemental ext-owned AEO profile fields and mapping.
- A normalized finding/source snapshot schema.
- Read/import integration and provenance.
- Priority/action UI in `ext.competer.xyz`.
- Draft generation using the selected profile.
- Existing extension consent and approval paths.
- Technical audit and spending limits.

It does **not** need a new central AEO tracker backend immediately. The newly created private `C4AEO` repository is a possible future home for a separate provider-neutral AEO service, not a Phase 1 dependency. No repository contents or implementation are assumed.

## 9. Proposed Issue #11 Phase 1 checklist

This checklist is for review; it has not been posted to GitHub.

- [ ] Run the browser-research prompt and attach the sanitized screenshot index/report.
- [ ] Verify the 288-run composition and whether executions recur.
- [ ] Confirm supported Limelit API/MCP/export options and partnership terms.
- [ ] Compare observed requirements with Elmo, Ansvisor, openAEOx, and independent implementation.
- [ ] Audit shortlisted candidates for tenant isolation, scheduling, provider fidelity, raw evidence, exports, and backups.
- [ ] Keep cloro on the evidence-provider shortlist; obtain written multi-tenant/benchmark clarification.
- [ ] Review equivalent commercial terms for Anakin and other alternatives.
- [ ] Define the provider-neutral evidence schema and adapter boundary.
- [ ] Design supplemental AEO profile mapping without implementing it in this documentation PR.
- [ ] Prototype normalized Failing checks, Start this week, and cited-source findings.
- [ ] Generate reviewable website-remediation and content/article drafts with provenance.
- [ ] Match cited sources to curated CompeteR destinations and proposed actions.
- [ ] Preserve G1 execution until signed G2 approvals are available.
- [ ] Add tenant/provider run and spending ceilings before any paid pilot.

## 10. Research record

- [Original clarification questions and answers](2026-12-04-questions.md)
- [First Phase 1 follow-up decisions](2026-12-05-phase-1-decisions.md)
- [Platform/provider research follow-up](2026-12-07-research-decisions.md)
- [Standalone Limelit browser-research prompt](prompts/limelit-browser-research.md)
