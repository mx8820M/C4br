# AEO platform/provider research decisions — 2026-12-07

This record preserves the latest five follow-up questions and answers. The main decision is that Limelit/openAEOx is **not** the presumed implementation base, while cloro remains a viable evidence-provider candidate subject to commercial clarification.

## 1. What does “if users merely receive none of its source or binaries” mean?

It distinguishes hosted use from giving users their own copy of software.

If a modified backend runs on CompeteR infrastructure, users may interact with CompeteR's UI and receive ordinary HTML, reports, JSON, and API responses while the backend source and executable stay on that infrastructure. That is generally hosted use, not distribution of the backend.

Distribution includes supplying:

- Source archives or repository copies.
- Compiled executables.
- Docker images.
- Installable packages.
- Appliances or deployment bundles installed on customer infrastructure.

If modified JavaScript or other client-side code from a fork is sent to browsers, that client-side portion can itself be distributed. It does not automatically require publication of a separate backend. An independent CompeteR frontend keeps this boundary clearer.

Apache-2.0 has no general Limelit-notification requirement. Redistribution brings licence, notice, and modified-file obligations. This is practical technical guidance, not legal advice.

## 2. What are the PDF's 288 planned runs, and where was the number found?

The number appears verbatim in the attached PDF under **About limelit.co → Onboarding → You're all set → Step 4 of 4**:

> Tracking buyer prompts across 6 topics on this property's enabled engines. Accepted 288 planned runs; queueing continues in the background. Results will arrive on Overview as the engines answer.

It is Limelit's displayed number, not an estimate created during this research.

A plausible interpretation is:

- 6 topics.
- Approximately 8 prompts per topic = 48 prompts.
- 6 enabled engine executions per prompt.
- 48 × 6 = 288 prompt-engine runs.

The PDF does not show a definitive billing breakdown, so this is a hypothesis for browser verification. It is not proof of 288 external paid API calls.

If each run corresponded to one provider request, the scale would be:

| Illustrative charge | 288-run batch | Daily for 30 days |
| ---: | ---: | ---: |
| 4 credits | 1,152 | 34,560 |
| 5 credits | 1,440 | 43,200 |
| 7 credits | 2,016 | 60,480 |

For comparison, [cloro documents](https://cloro.dev/chatgpt/sources/) ChatGPT web search at 5 base credits and query fan-out as a 2-credit add-on. These calculations illustrate multiplication only; they are not Limelit or CompeteR charges.

BYOK for Anthropic/OpenAI does not automatically pay a separate evidence/scraping provider. Budgets must distinguish those credentials.

## 3. Compare Ansvisor and Elmo in more detail. What could replace cloro, without ruling cloro out?

### Application comparison

| Area | Elmo | Ansvisor |
| --- | --- | --- |
| Primary strength | Auditable visibility, citations, sentiment, position, fan-out, and raw responses | Tracking plus Action Center, Content Agent, agents, AI traffic/revenue, shopping, and action history |
| Stack | TypeScript, MIT, TanStack Start, PostgreSQL, pg-boss | TypeScript, MIT, Next.js, Express, Supabase/Postgres, Auth and RLS |
| Acquisition | Consumer scrapers and direct model APIs | Cloro or Anakin for consumer-platform acquisition; AI providers for other functionality |
| Evidence | Raw answers/citations/fan-out with judge-model mention and sentiment analysis | Visibility, citations, competitor/source gaps, fan-out-informed content and action evidence |
| Actions | Opportunities | Broader built-in action/content loop and approvals |
| Scheduling | pg-boss worker and repeated runs | Daily tracking/agents; queue/retry/ceilings need code verification |
| API/MCP | REST, TypeScript/Python SDKs, OAuth/API keys, brand-scoped read-only keys, prompt writes | OAuth/API-key MCP with visibility/citation/traffic/action reads and content/action writes |
| Tenancy | Multi-brand/agency features and scoped keys; self-hosted isolation needs audit | Organizations/Auth/RLS are attractive; policy and server authorization need audit |
| Costs | Scraper plus onboarding/opportunity and judge models | Scraper plus AI provider; per-user BYO LLM keys remains roadmap work |
| CompeteR fit | Cleaner measurement/evidence component | More ready-made actions but more overlap with ext |

Sources: [Elmo](https://github.com/elmohq/elmo), [Ansvisor](https://github.com/ansvisor/ansvisor), and [Ansvisor MCP](https://docs.ansvisor.com/guides/mcp-server).

No candidate is selected. Elmo currently looks cleaner for measurement; Ansvisor offers more built-in action/content functionality.

### Evidence-provider alternatives

Cloro stays on the shortlist because structured source lists, citation pills, and query fan-out fit the evidence-to-action loop. The intended path is a provider-neutral adapter plus written clarification for multi-tenant use.

Alternatives include:

- **Anakin:** already documented as an Ansvisor alternative via `PLATFORM_PROVIDER`.
- **BrightData:** Elmo integration; note AI Overview and fan-out limitations.
- **DataForSEO:** Elmo integration covering consumer scraping and direct model APIs.
- **SearchApi:** Elmo integration for ChatGPT, Google, Gemini, and Bing surfaces; no Meta AI.
- **Oxylabs:** lower estimated cost, but no Gemini and weaker reliability in Elmo's reported testing.
- **Olostep:** several consumer surfaces, with higher estimated cost and latency in Elmo's testing.
- **Official model APIs:** useful for model-level measurements but not equivalent to real consumer products.

[Elmo's provider guide](https://www.elmohq.com/docs/user-guide/providers) documents surface and fan-out coverage and discloses affiliate relationships. Its rankings require independent verification.

ScrapeLLM remains roadmap work in Ansvisor, not a current alternative. Every provider needs its own commercial/multi-tenant, privacy, and platform-ToS review.

## 4. What is query fan-out?

An answer engine may run several web searches before answering a prompt. A buyer question such as:

> What is the best LinkedIn outreach platform for a startup that needs lead scoring and Telegram approvals?

could produce searches such as:

- `LinkedIn outreach platforms lead scoring`
- `LinkedIn automation Telegram approval integration`
- `CompeteR vs HeyReach`
- `best founder-led sales engagement tools`

Those observed intermediate searches are query fan-out. They help identify content topics, comparison pages, competitors, and potential source opportunities.

Fan-out differs from:

- **Sources:** pages in the engine's source list.
- **Citation pills:** sources attached to particular visible statements.
- **Hidden reasoning:** fan-out does not expose private chain-of-thought.

Not all engines and providers expose fan-out.

## 5. Do not assume a Limelit/openAEOx base, but provide the browser-research prompt anyway

Accepted. Limelit is a research subject and possible integration partner only. Elmo, Ansvisor, openAEOx, other platforms, and independent implementation remain open.

The standalone prompt is available at [prompts/limelit-browser-research.md](prompts/limelit-browser-research.md). It covers safe interactive exploration, screenshots, Site/Brand profile/Topics/Prompts, completion, GEO reports, sources, settings/integrations, the 288-run question, and a functional replication specification.

The prompt explicitly prohibits account creation, purchases, unconfirmed submissions/runs, secret/cookie capture, bypassing protections, hidden-prompt extraction, and wholesale copying of proprietary assets. It also requires observed facts to be separated from inference.

## Related records

- [Current Phase 1 plan](phase-1-plan.md)
- [Original 16 answers](2026-12-04-questions.md)
- [First 12 follow-up answers](2026-12-05-phase-1-decisions.md)
