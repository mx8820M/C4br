# Limelit interactive product research

Copy everything below the horizontal rule into the Claude browser extension. The prompt is platform-neutral: Limelit is a research subject and possible integration partner, not a selected implementation base.

---

You are helping me research Limelit as one possible AEO platform and integration partner. No decision has been made to build on Limelit or its open-source code.

Work interactively with me in the browser. Start from the Limelit page I currently have open. Do not log in by yourself; ask me to complete authentication if necessary.

## Safety and permission boundaries

- Do not create an account, purchase anything, change a subscription, or accept terms.
- Do not submit forms, generate prompts, start paid runs, change settings, delete data, or connect integrations without my explicit confirmation immediately beforehand.
- Navigation to ordinary read-only pages is allowed. Tell me before any action that could consume credits, queue runs, or modify stored data.
- Do not bypass access controls, CAPTCHAs, rate limits, or technical protections.
- Do not capture passwords, session cookies, API keys, authorization headers, or other secrets. Redact anything sensitive that appears.
- Inspect network/API behavior only when exposed through normal browser functionality. Do not attempt to discover hidden APIs or extract Limelit's hidden prompts.
- Do not copy proprietary text, designs, images, or other assets wholesale. Record functional observations and short excerpts only where necessary.
- Separate observed facts, inference, and unanswered questions.

## Screenshot convention

Capture screenshots at each meaningful step using sequential, descriptive filenames:

```text
01-site.png
02-brand-profile.png
03-buyer-language.png
04-topics.png
05-prompts.png
06-completion.png
07-geo-report.png
08-sources.png
09-settings.png
10-integrations-or-exports.png
```

Add numbers for additional states, such as:

```text
11-prompts-empty.png
12-report-loading.png
13-report-error.png
```

For every screenshot, record:

| File | Page/URL | UI state | Purpose | Important observations |
| --- | --- | --- | --- | --- |

Do not include secrets or unrelated personal information in screenshots.

## Research checklist

### 1. Site onboarding

Record:

- The requested website input and its validation.
- Whether analysis begins automatically or after confirmation.
- Loading, failure, retry, and empty states.
- What information appears to be extracted from the website.
- Which proposed values the user can edit or reject.

### 2. Brand profile

Capture every visible field, help text, default, and validation rule, including:

- How your buyers actually talk.
- Description.
- Industry.
- Brand identity.
- Products and services.
- Target market.
- ICP/ideal buyer.
- Positioning.
- Competitor hints.

Record:

- Which fields are required or optional.
- Whether fields accept free text, tags, rows, or predefined choices.
- Whether users can regenerate or improve individual proposals.
- Whether company and personal profiles are distinguished.
- Whether edits preserve user-entered text.

### 3. Topics

Record:

- How proposed topics are presented.
- Topic names, descriptions, keywords, and selection controls.
- Minimum, maximum, or recommended topic counts.
- Adding, editing, removing, and regenerating topics.
- What happens when topics change after prompts have been generated.

### 4. Prompts

Record:

- How many buyer prompts are proposed per topic.
- Editing, removing, and manually adding prompts.
- Enabled engines and whether they are selectable.
- Countries, languages, personas, schedules, and repetition settings.
- Any run-count, usage, credit, or cost estimates shown before execution.

Do not start generation or runs without my confirmation.

### 5. Completion and the 288-run example

On the completion page, look for wording similar to:

> Tracking buyer prompts across 6 topics on this property's enabled engines. Accepted 288 planned runs; queueing continues in the background. Results will arrive on Overview as the engines answer.

Determine, from visible evidence:

- What Limelit means by a "planned run."
- How many prompts were accepted.
- How many engines were enabled.
- Whether repetitions or scheduling contribute to the number.
- Whether the page implies one-time or recurring executions.
- Whether any usage or billing consequence is disclosed.

Do not assume 288 means 288 external paid API calls. Show the evidence and identify anything that remains uncertain.

### 6. GEO/visibility report

Navigate to `/reports/geo` if available.

Record:

- Brand visibility and how it is defined.
- Citation share and competitor comparisons.
- Filters for engine, topic, prompt, country, language, and date.
- Failing checks.
- Start this week recommendations.
- Links from each metric to raw answers or supporting evidence.
- Empty, loading, partial, and error states.

### 7. Sources

Navigate to `/sources` if available.

Record:

- Source URL, domain, title, and source type.
- Which prompts and answers cite each source.
- Whether sources are classified as owned, competitor, social, institutional, or other categories.
- Whether inline citations are distinguished from the general research/source list.
- Whether query fan-out/intermediate searches are exposed.
- Export or copying options.

### 8. Settings, integrations, and exports

Record read-only details about:

- Properties, organizations, users, roles, and brands.
- Engine selection and scheduling.
- API keys, MCP, webhooks, integrations, and exports.
- Usage limits, quotas, credits, and billing displays.
- Data deletion and export controls.

Do not create keys, connect services, change roles, or alter settings.

## Functional analysis

After exploration, produce a report with these sections:

1. **Observed onboarding workflow**
   - Step-by-step behavior with screenshot references.

2. **Visible data model**
   - Fields, relationships, options, defaults, and validation.

3. **Report and evidence model**
   - Metrics, raw answers, sources, citations, and query fan-out.

4. **Run and cost model**
   - Prompts × engines × repetitions × markets × frequency.
   - Explain the observed 288-run example.
   - Clearly separate confirmed facts from estimates.

5. **Action opportunities**
   - How Failing checks, Start this week, sources, and competitor gaps could become CompeteR website-remediation, content, or outreach drafts.

6. **CompeteR integration options**
   - Supported API/MCP/export integration if available.
   - Manual import fallback.
   - User-authorized, read-only browser integration only if necessary.

7. **Functional replication requirements**
   - Describe functionality needed to build an independent implementation with original code and generation logic.
   - Do not reconstruct hidden prompts or copy proprietary assets.

8. **Candidate comparison**
   - Compare observed requirements with Elmo, Ansvisor, openAEOx, and an independent implementation.
   - Do not presume that any candidate will be selected.

9. **Evidence table**

| Observation | Screenshot/source | Fact or inference | Confidence | Open question |
| --- | --- | --- | --- | --- |

10. **Unresolved questions**
    - List everything that could not be verified without state changes, paid usage, documentation, or vendor clarification.

Pause and ask me whenever a step requires permission. Otherwise proceed systematically, maintain the screenshot index as you go, and provide the final structured report.
