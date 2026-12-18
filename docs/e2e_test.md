# E2E test: what runs in a browser, and what stays by hand

[full_test.md](full_test.md) is the full list of rows; each row's Automated cell names its test.
This page says which of them run in a real browser, by whom, and why the rest need a person.
The product app on `ext.competer.xyz` is C4ext: its rows are in C4ext's own `docs/e2e_test.md`.

## Checked automatically

| What | By | Rows |
|---|---|---|
| The development build in Chromium: loads, kill switch, Allow this site, gateway only on the connected origin | `e2e/` (Playwright), CI job `e2e` and every C4PO run | A-1, A-4, B-1, C-1 |
| Policy engine, router, site policy, limits, adapters (happy-dom) | `cd extension && npm test`, CI | most of A–E, I-10, I-13 |
| Panel: site policy document, gateway client, outbound inputs | `cd panel && npm test`, CI | G-3, G-4, G-9 |
| Row-level security and idempotent migrations | `scripts/check-migrations.sh`, CI | G-5, G-6, G-7 |
| Store builds: no development hosts, Mozilla's linter, reproducible Firefox zip | CI job `extension` | I-1, I-2, I-7 |
| `https://ext.competer.xyz/extension`'s headers | C4PO `catalog/webchecks.yaml` | (P2/P3 findings in the C4PO report) |

## Run by hand, with a script

`extension/e2e/run-fill.cjs` (prefill flow, live policy: B-8, B-9, D rows) and
`extension/e2e/run-panel.cjs` (the real panel's `/extension`: C-2, F-3) assert, but need a local
panel build; `extension/e2e/README.md` has the commands.

## By hand, and why

| Reason | Rows |
|---|---|
| **The browser's own permission prompt** can't be clicked in automation | B-1 (the prompt), B-2 in a real browser, F-20 |
| **Firefox**: Playwright can't load an MV3 add-on there | A-2, I-4, I-9 |
| **Real sites**, signed in as the user (adapters, limits on the live page) | E rows |
| **Signed in on the real panel** (save and restore sites, admin site policy) | F-19, G-1, G-2 |
| **Server** (health with values present) | F-4 |
| **Stores** (AMO signing, release) | I-8, I-9 |
