# Original AEO clarification record — 2026-12-04

This file preserves the 16 questions and the answers selected in the clarification dialogs. Custom answers are retained verbatim. Later decisions can refine these answers; the later records explain those refinements.

## Round 1: general outcome, UI, funding, and autonomy

### 1. What is the main outcome you want Phase 1 to prove?

**Answer:** “Validate AEO demand, and Automate AEO actions or propose actions as soon as possible”

**Resulting decision:** validate demand through useful proposed or automated actions rather than beginning with another dashboard.

### 2. Where should users manage AEO priorities and approve resulting actions?

**Answer:** “Existing ext panel (Recommended)”

**Resulting decision:** extend `ext.competer.xyz` and its outbound-action/approval model; the extension remains the executor.

### 3. Who should pay for AI-engine queries and AEO data in the first release?

**Answer:** “CompeteR pays everything”

**Resulting decision:** begin with centrally funded validation and centralized limits. The 2026-12-05 follow-up refined this into free validation first, ordinary-waiver BYOK, extended-waiver CompeteR funding for selected users, and later credit metering.

### 4. How much autonomy should AEO-driven extension actions have initially?

**Answer:** “G2 approved sending”

**Resulting decision:** G2 is the target, but only with C4br's signed-approval controls for exact text and destination. Interim execution remains G1 with the user clicking Post/Submit.

## Round 2: pilot, success measurement, Limelit, and evaluation commitment

### 5. Which Phase 1 success metric should gate further investment?

**Answer:** “We don't need to measure success metrics and usage by our users yet. This is a topic for Phase 3.”

**Resulting decision:** defer product usage/success analytics to Phase 3. Security audit, technical health, and spending safeguards still apply.

### 6. Who should the first AEO release serve?

**Answer:** “Small multi-user pilot (Recommended)”

**Resulting decision:** pilot with CompeteR and a few design partners using tenant-isolated data and centralized cost controls.

### 7. If Limelit's free account does not expose an API or MCP access, what Phase 1 fallback is acceptable?

**Answer:** “The browser could read the dashboard, copy the proposed tasks like Brand visibility in %, Citation share in %, Failing checks, and Start this week from limelit.co/reports/geo first, and then help our users to find sources from limelit.co/sources matching the channels we propose (such as Reddit, Bluesky) as well as the next forums I will add into this section of the ext.competer.xyz UI”

**Resulting decision:** use a user-authorized G0 browser adapter for those two dashboard areas when supported API/MCP access is unavailable; normalize evidence and match sources to curated destinations.

### 8. When should Phase 2's independent alternative become a build commitment?

**Answer:** “Time-boxed evaluation (Recommended)”

**Resulting decision:** evaluate before committing. The 2026-12-07 follow-up additionally clarifies that no Limelit/openAEOx or other base has been selected.

## Round 3: PDF profiles, visible workflow, cloro, and budget

### 9. How should the AEO onboarding use CompeteR's company and personal brand profiles?

**Answer:** “User selects either (Recommended)”

**Resulting decision:** map either profile, let an agent propose missing answers, and require review before saving or filling.

### 10. What should Phase 2 reproduce from the visible Site → Brand profile → Topics → Prompts onboarding?

**Answer:** “Visible workflow only and the browser extension should be able to read it and be able to fill similar answers into other AEO platforms”

**Resulting decision:** reproduce visible functionality with original generation logic, not hidden prompts. Approved profile answers may prefill equivalent forms on other AEO platforms.

### 11. How should cloro be evaluated against direct APIs and other providers?

**Answer:** “Provider-neutral adapter sounds good and i think such integrations could also be move to phase 2, but let me know what you think please”

**Resulting decision:** keep provider integrations behind a CompeteR-owned adapter. Research moved into Phase 1; implementation remains a later decision. Cloro is not ruled out.

### 12. What centralized spending boundary should the first pilot have?

**Answer:** “Free validation only and I still need to review a Pro contra list that tells me if and why i should integrate cloro”

**Resulting decision:** begin with free validation, document pros/cons, and use hard provider-cost ceilings before paid runs.

## Round 4: fork maintenance, service boundary, and Phase 3 Q&A

### 13. How should your independent fork handle upstream changes and security fixes?

**Answer:** “Pin fork; review security (Recommended)”

**Resulting decision:** if a fork is selected, pin it and disable automatic upstream migrations while retaining manual security-advisory and dependency review.

### 14. If Phase 2 self-hosts an AEO tracker, where should its backend live?

**Answer:** “Separate AEO service (Recommended)”

**Resulting decision:** keep any future tracker outside the extension, behind a stable CompeteR adapter. The separate `C4AEO` repository is a possible future home, not a Phase 1 dependency.

### 15. What should own the approved Q&A knowledge in Phase 3?

**Answer:** “Ext owns; learner syncs (Recommended)”

**Resulting decision:** ext owns tenant-scoped approved answers and provenance; competer-learner receives final-text events through the app server.

### 16. How should prior approved answers be reused for similar questions?

**Answer:** “Suggest with provenance (Recommended)”

**Resulting decision:** retrieve similar approved answers with visible provenance, adapt them to context, and require fresh approval. Never reuse across tenants or auto-submit an old answer.

## Related records

- [First 12 Phase 1 follow-up answers](2026-12-05-phase-1-decisions.md)
- [Five platform/provider research follow-ups](2026-12-07-research-decisions.md)
- [Current Phase 1 plan](phase-1-plan.md)
