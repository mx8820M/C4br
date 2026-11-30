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
| `core/storage/` | The versioned state document, migrations, the mutex |
| `core/audit/` | The audit log (capped ring buffer) |
| `core/app/registry.ts` | Which app origins may talk to the extension at all |
| `core/live-policy.ts` | The live site policy from the panel, every 48 hours; tighten-only, never rolled back |
| `core/router.ts` | Every gateway message: handshake, consent, then the checklist and execution |
| `core/agent/` | Inside the target page: find boxes (open shadow roots too), name them, detect limits, fill, read back |
| `core/adapters/` | Site adapters: `generic`, `reddit` (rules from Reddit's JSON), `discourse` (detected on any host), `producthunt`, `indiehackers` |
| `entrypoints/agent.content.ts` | The agent, injected into a tab only after an action was allowed. Never clicks |
| `entrypoints/gateway.content.ts` | The in-tab door, registered at runtime on connected app origins only |
| `entrypoints/consent/` | The consent window (shows the origin, asks the browser for each hostname) |
| `entrypoints/popup/` | Status, kill switch, apps, allowed sites, activity |
| `e2e/` | Chromium checks: handshake, the full prefill flow and the live policy (fake panel), and the real panel's `/extension` page |
| `site-policy.json` | The bundled per-site ceiling, reviewed in this repo |

See [../docs/PLAN.md](../docs/PLAN.md) for the design, and [TESTING.md](TESTING.md) to try it in Firefox by hand.
