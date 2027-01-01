# CLAUDE.md

This file **routes**; it does not explain (same convention as CompeteR-2 and CompeteR-TG). One
line per row, plus a pointer to where the detail lives.

C4br is the CompeteR browser extension (`extension/`: WXT, TypeScript, MV3, zod, vitest) and its
panel at `ext.competer.xyz` (`panel/`: Next.js 14, Mantine 7, Supabase with RLS, SWR). GPL-3.0,
public. The extension is reviewed by addons.mozilla.org and the Chrome Web Store; the panel is not.
This `panel/` holds only the **extension controls** (`/extension`, the site policy); every other page
on `ext.competer.xyz` is the private **C4ext** app, on the same origin.

## Every plan starts with "Store impact"

Before any plan, list every change to **bundled code or data**, as a table, or write "None". These
need a new extension version and a store review: the app registry (`extension/core/app/registry.ts`),
adapters, the ceiling (`extension/site-policy.json`), protocol, router, policy engine and storage
(`extension/core/`), popup, consent window, background and content scripts
(`extension/entrypoints/`), the manifest (`extension/wxt.config.ts`), icons and dependencies. CI's
`store-impact` job checks the same list on every PR. Detail: `docs/PUBLISHING.md` §"What needs a store review".

## Keep store reviews short

| Rule | Why |
|---|---|
| Small, focused extension diffs: one feature per release, reviewer notes updated in the same PR | Reviewers read the diff; a small one is approved sooner |
| **No new manifest permissions** | A new permission means a longer review and a new browser prompt before existing users get the update |
| No remote code, no minifying, reproducible build | Required by both stores; reviewers read the real code (`extension/README.md` "Build from source") |
| The live site policy is **tighten-only** against the bundled ceiling | Whatever a site may *ever* do must be in the ceiling of a reviewed release; the live list then holds it back per site, with no review (`extension/core/live-policy.ts`) |
| Prefer the panel: new inputs, destinations, approval flows and per-site rules live there (product UI in **C4ext**) | Panel changes ship as a Docker image and never go to a store |

## Start here

| If this session is… | Start with | Then read |
|---|---|---|
| **Changing the extension** | `docs/PLAN.md` (checklist, grades, adapters) | `docs/THREAT-MODEL.md`, `docs/PUBLISHING.md` |
| **Shipping a release** | `docs/PUBLISHING.md` | `docs/release_test.md`, `docs/INSTALL.md` |
| **Testing** | `docs/release_test.md`, `docs/full_test.md`, `docs/e2e_test.md` | `extension/TESTING.md`, `e2e/README.md`; the product app's rows are in C4ext's docs |
| **Touching the panel's UI** | `.claude/rules/ui.md` (copied from C422) | `panel/src/lib/ui/design-rules.test.ts` fails CI; mirrored files: gotcha 8 |
| **Data or privacy wording** | `docs/TRANSPARENCY.md` | `PRIVACY.md` |

## Gotchas

| # | The gotcha | Detail in |
|---|---|---|
| 1 | Migrations live in **CompeteR-2's** Supabase project, applied **by hand**: every object `ext_`-prefixed, never touching CompeteR-2's objects, no `storage.*`, and every server-only function `REVOKE ALL … FROM PUBLIC, anon, authenticated` | `scripts/check-migrations.sh`, `supabase/tests/` |
| 2 | Enforcement lives **only in the background worker**; page-side checks are conveniences. Any thrown error means deny | `docs/PLAN.md` "Permission checklist" |
| 3 | AMO never accepts a version number twice: an unlisted tester build and the listed submission need different versions | `docs/PUBLISHING.md` P1 step 4 |
| 4 | Shapes the panel and the extension share are mirrored; the panel's tests (and C4ext's) import the extension's schemas, so change both in one PR (`site-policy`, `ready`, `PageSignalsSchema`; `ready` and the signals are read by C4ext) | `panel/src/lib/outbound/index.test.ts`, C4ext `src/lib/actions/ready.test.ts`, `src/lib/sources/score.ts` |
| 5 | Secrets (`SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAILS`, `ENCRYPTION_SECRET`) live only in `.env.ext` on the server; `ENCRYPTION_SECRET` has no rotation path and never goes through CI. AMO keys are repository secrets only | `deploy/.env.ext.example` |
| 6 | G2 (approved send) is **R2**: `page.submit` is denied until a release ships signed approvals | `docs/PLAN.md` "How G2 is enforced", issue #9 |
| 7 | **Two apps, one origin:** nginx sends `C4BR_PREFIXES` to this `panel/` (`ext_panel`, assets under `/_c4br`) and everything else to C4ext (`ext_app`). A link to the other app's page needs a full load (`PanelLink`). A new C4br route needs a prefix there and a `location` in the nginx config (a test checks both) | `panel/src/lib/panel-apps.ts`, `deploy/nginx-ext.competer.xyz.conf` |
| 8 | **Mirrored code:** files listed in `panel/README.md` "Mirrored in C4ext" are byte-for-byte copies in C4ext, whose CI diffs them against this `main`. Change both in one pair of PRs, C4br first | `panel/README.md` |
| 9 | Curated destinations may carry kinds the extension does not parse (`social_media`, `startup_program`, C4ext); `/api/public/site-policy` publishes them as `other`, so no store review is needed | `panel/src/lib/outbound/index.ts` |
