# Extension e2e (Playwright)

The **development** build of the extension in a real Chromium, next to a fake panel on
`http://localhost:3000` and fake target sites `*.c4br-e2e.test` (both from `extension/e2e/`;
development builds grant them at install, store builds never do).

This folder has its own `package.json` on purpose: anything in `extension/package.json` is bundled
code and needs a store review (`CLAUDE.md`, "Store impact"). Nothing here is shipped.

```bash
cd e2e
npm ci
npx playwright install chromium
npm run e2e          # builds extension/.output/chrome-mv3-dev, then runs the specs
```

`C4BR_EXT_DIR` points the specs at another unpacked build. One worker only: the fake panel needs
port 3000.

| Spec | Row (`docs/full_test.md`) | What it proves |
|---|---|---|
| `specs/load.spec.ts` | A-1 | the worker starts (MV3) and the popup opens with no console error |
| `specs/kill-switch.spec.ts` | A-4 | popup **Turn off** → an action is denied `KILL_SWITCH`; **Turn on** lifts it |
| `specs/allow-site.spec.ts` | B-1 | popup **Allow this site** lists the host and audits `host.allow` (the browser prompt itself can't be clicked headless) |
| `specs/gateway.spec.ts` | C-1 | the gateway is registered on the connected panel origin only; another site gets no answer |

The older `extension/e2e/*.cjs` scripts (prefill flow, live policy, the real panel) still run by
hand; `extension/e2e/README.md` has them.
