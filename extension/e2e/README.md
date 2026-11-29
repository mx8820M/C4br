# Handshake check (manual, Chromium)

Loads the **development** build (which grants `http://localhost/*` at install, never in a
store build), serves a fake panel on `http://localhost:3000`, and walks through
`ready` → `hello` → `session.open` → consent window → `consent.decided` → session, plus a
spoofed `appId`.

```bash
npx wxt build -b chrome --mode development
node e2e/run.cjs "$PWD/.output/chrome-mv3-dev"   # needs Playwright with Chromium
```

The browser's own host-permission prompt can't be clicked in automation, so `host.request`
and the actions on target sites are covered by `tests/router.test.ts` and checked by hand.

## Full prefill flow

```bash
npx wxt build -b chrome --mode development
node e2e/run-fill.cjs "$PWD/.output/chrome-mv3-dev"
```

Connect, a refused navigate before allowing the site, `host.request`, navigate, read (adapter,
rules link, thread context, the box and its limit), fill with an exact read-back, no click on
Post, the cooldown, and a rich-text fill on a second host. Test hosts `*.c4br-e2e.test` are
served by Playwright and granted only in development builds.
