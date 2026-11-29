# C4br extension

WXT + TypeScript, built for Firefox (first) and Chrome, Manifest V3.

```bash
npm install
npm test          # policy engine, site policy, limits, property tests
npm run typecheck
npm run build     # .output/firefox-mv3 and .output/chrome-mv3 (not minified)
npm run dev:firefox
```

| Path | What it is |
|---|---|
| `core/protocol/` | The wire contract (`c4br.v1`), capabilities, grades, deny codes. A leaf: imports nothing |
| `core/policy/hostname.ts` | Hostname parsing and matching: the primitive the allowlist rests on |
| `core/policy/blocklist.ts` | The compiled-in hard blocklist |
| `core/policy/site-policy.ts` | Bundled ceiling + live tighten-only + user rules → the effective rule |
| `core/policy/limits.ts` | Daily caps and spacing, with derived windows |
| `core/policy/evaluate.ts` | The permission checklist as one pure function; any error denies |
| `core/storage/mutex.ts` | One writer at a time for counters |
| `site-policy.json` | The bundled per-site ceiling, reviewed in this repo |

See [../docs/PLAN.md](../docs/PLAN.md) for the design.
