// Full G1 flow in Chromium against a fake panel (localhost:3000) and a fake forum
// (https://forum.c4br-e2e.test, served by Playwright, granted only in development builds).
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const EXT = process.argv[2];
const assert = (c, m) => { if (!c) { console.error('FAIL:', m); process.exitCode = 1; } else console.log('ok  ', m); };
(async () => {
  // The fake panel also serves a live site policy: one test forum blocked, and one value that
  // tries to loosen a bundled limit (the extension must ignore it).
  const POLICY = { version: 2, issuedAt: new Date().toISOString(), rules: [{ host: 'forum3.c4br-e2e.test', blocked: true, note: 'e2e block' }, { host: 'forum.c4br-e2e.test', dailyCap: 500 }], recommended: [] };
  const srv = http.createServer((q, r) => {
    if (q.url === '/api/public/site-policy') { r.setHeader('content-type', 'application/json'); return r.end(JSON.stringify(POLICY)); }
    r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync(path.join(__dirname, 'app.html')));
  }).listen(3000);
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  await ctx.route(/^https:\/\/[a-z0-9-]+\.c4br-e2e\.test\//, (route) => route.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, 'target.html')) }));
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
  // The gateway is registered when the extension installs; wait for it before loading the panel.
  for (let i = 0; i < 50; i++) { if ((await sw.evaluate(() => chrome.scripting.getRegisteredContentScripts())).length) break; await new Promise((r) => setTimeout(r, 100)); }
  const app = await ctx.newPage(); await app.goto('http://localhost:3000/'); await app.waitForTimeout(800);
  const call = async (kind, payload = {}, extra = {}) => {
    const id = await app.evaluate(([k, p, e]) => window.send(k, p, e), [kind, payload, extra]);
    for (let i = 0; i < 40; i++) { const r = await app.evaluate((x) => window.reply(x), id); if (r) return r; await app.waitForTimeout(100); }
    return null;
  };
  const pageFor = async (prefix) => {
    for (let i = 0; i < 50; i++) {
      const p = ctx.pages().find((x) => x.url().startsWith(prefix));
      if (p) { await p.waitForLoadState('domcontentloaded'); return p; }
      await app.waitForTimeout(100);
    }
    throw new Error('tab never opened: ' + prefix);
  };
  const approve = async () => {
    let c; for (let i = 0; i < 30 && !c; i++) { c = ctx.pages().find((p) => p.url().includes('consent.html') && !p.isClosed()); if (!c) await app.waitForTimeout(100); }
    await c.waitForSelector('button.primary'); await c.click('button.primary'); await app.waitForTimeout(800);
  };
  assert((await call('session.open', { capabilities: ['page.read', 'page.fill', 'page.navigate'] })).ok, 'session.open pending'); await approve();
  const sid = (await call('hello')).result.session.sessionId; assert(!!sid, 'session approved');
  const S = { sessionId: sid };
  let r = await call('page.navigate', { url: 'https://forum.c4br-e2e.test/t/pricing/1' }, S);
  assert(!r.ok && r.code === 'HOST_DENIED', `navigate before allowing the site is refused (${r.code})`);
  assert((await call('host.request', { host: 'forum.c4br-e2e.test' })).ok, 'host.request pending'); await approve();
  assert((await call('hello')).result.allowedHosts.includes('forum.c4br-e2e.test'), 'site allowed after consent');
  r = await call('page.navigate', { url: 'https://forum.c4br-e2e.test/t/pricing/1' }, S);
  assert(r.ok && r.result.tabId, 'navigate opens the forum'); const tabId = r.result.tabId;
  await app.waitForTimeout(1200);
  const forum = await pageFor('https://forum.c4br-e2e.test');
  r = await call('page.read', { tabId, include: ['context'] }, S);
  assert(r.ok, `page.read ok ${r.ok ? '' : r.code + ' ' + r.detail}`);
  if (r.ok) {
    const res = r.result;
    assert(res.adapterId === 'discourse', `adapter ${res.adapterId}`);
    assert(res.rules && res.rules.url === 'https://forum.c4br-e2e.test/guidelines', 'rules link');
    assert(res.context && res.context.text.includes('price per seat'), 'thread context');
    const reply = res.fields.find((f) => f.label === 'Reply');
    assert(reply && reply.maxChars === 2000 && reply.maxCharsSource === 'attr', 'reply box with limit 2000 (attr)');
    assert(!JSON.stringify(res.fields).includes('d-editor-input'), 'no selector leaves the page');
    r = await call('page.fill', { tabId, fieldKey: reply.fieldKey, text: 'Per seat works if usage grows with team size.\nHappy to share our numbers.' }, S);
    assert(r.ok && r.result.readBack === 'exact', `fill + exact read-back (${JSON.stringify(r.result || r.code)})`);
    assert(await forum.evaluate(() => document.querySelector('.d-editor-input').value.startsWith('Per seat works')), 'the box holds the text');
    assert(await forum.evaluate(() => window.clicks) === 0, 'Post was never clicked');
    const rich = res.fields.find((f) => f.label === 'Rich reply');
    r = await call('page.fill', { tabId, fieldKey: rich.fieldKey, text: 'second' }, S);
    assert(!r.ok && r.code === 'COOLDOWN', `second fill within spacing refused (${r.code})`);
    r = await call('page.fill', { tabId, fieldKey: reply.fieldKey, text: 'x'.repeat(2001) }, S);
    assert(!r.ok, `another fill is refused while cooling down (${r.code}); length rules are unit-tested`);

    // A second forum host: rich-text editor fill through the real browser's insertText.
    assert((await call('host.request', { host: 'forum2.c4br-e2e.test' })).ok, 'second host requested'); await approve();
    r = await call('page.navigate', { url: 'https://forum2.c4br-e2e.test/t/pricing/2' }, S); const tab2 = r.result.tabId;
    await app.waitForTimeout(1200);
    const forum2 = await pageFor('https://forum2.c4br-e2e.test');
    const read2 = await call('page.read', { tabId: tab2 }, S);
    if (!read2.ok) console.log('     read2:', JSON.stringify(read2), 'nav:', JSON.stringify(r));
    const rich2 = read2.result.fields.find((f) => f.label === 'Rich reply');
    r = await call('page.fill', { tabId: tab2, fieldKey: rich2.fieldKey, text: 'First line\nSecond line' }, S);
    assert(r.ok && r.result.readBack !== 'mismatch', `rich-text fill read back (${JSON.stringify(r.result || r.code + ' ' + r.detail)})`);
    console.log('     rich editor HTML:', await forum2.evaluate(() => document.querySelector('[contenteditable]').innerHTML));
    assert(await forum2.evaluate(() => window.clicks) === 0, 'Post was never clicked on the second forum');
  }
  // Live site policy, fetched when the extension was installed.
  const st = await sw.evaluate(async () => (await chrome.storage.local.get('c4br.state'))['c4br.state']);
  assert(st.live && st.live.version === 2, `live policy v2 fetched (${st.live && st.live.version})`);
  assert(st.liveIgnored === 1, `one loosening value ignored (${st.liveIgnored})`);
  assert((await call('host.request', { host: 'forum3.c4br-e2e.test' })).ok, 'forum3 requested'); await approve();
  r = await call('page.navigate', { url: 'https://forum3.c4br-e2e.test/t/1' }, S);
  assert(!r.ok && r.code === 'HOST_BLOCKED' && r.detail === 'live', `live-blocked site refused (${r.code} ${r.detail})`);

  const audit = await sw.evaluate(async () => (await chrome.storage.local.get('c4br.state'))['c4br.state'].audit.map((a) => `${a.kind}:${a.outcome}${a.code ? ':' + a.code : ''}`));
  console.log('audit:', audit.join(' | '));
  assert(audit.includes('page.fill:done'), 'fill is in the audit log');
  await ctx.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
