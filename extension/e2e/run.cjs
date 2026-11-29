const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const EXT = process.argv[2];
(async () => {
  const srv = http.createServer((q, r) => { r.setHeader('content-type','text/html'); r.end(fs.readFileSync(path.join(__dirname,'app.html'))); }).listen(3000);
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  let sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
  const id = sw.url().split('/')[2]; console.log('extension id', id);



  const popup = await ctx.newPage(); await popup.goto(`chrome-extension://${id}/popup.html`);
  await popup.waitForTimeout(500); console.log('popup text:', (await popup.innerText('body')).slice(0, 200).replace(/\n/g,' | '));
  const btn = popup.locator('button', { hasText: 'Connect' });
  await popup.waitForTimeout(300);
  console.log('has permission now:', await sw.evaluate(() => chrome.permissions.contains({ origins: ['http://localhost:3000/*'] })));
  console.log('registered:', JSON.stringify(await sw.evaluate(() => chrome.scripting.getRegisteredContentScripts())));
  const page = await ctx.newPage(); await page.goto('http://localhost:3000/'); await page.waitForTimeout(800);
  console.log('ready event:', JSON.stringify(await page.evaluate(() => window.log.find(x => x.event === 'ready'))));
  const h = await page.evaluate(() => window.send('hello')); await page.waitForTimeout(500);
  console.log('hello reply:', JSON.stringify(await page.evaluate(id => window.reply(id), h)));
  const pagesBefore = ctx.pages().length;
  const o = await page.evaluate(() => window.send('session.open', { capabilities: ['page.read', 'page.fill', 'page.navigate'] })); await page.waitForTimeout(1500);
  console.log('session.open reply:', JSON.stringify(await page.evaluate(id => window.reply(id), o)));
  const consent = ctx.pages().find(p => p.url().includes('consent.html'));
  console.log('consent window opened:', !!consent, ctx.pages().length - pagesBefore);
  if (consent) { await consent.waitForTimeout(500); console.log('consent text:', (await consent.innerText('body')).replace(/\n/g,' | ')); await consent.click('button.primary'); await page.waitForTimeout(1000); }
  console.log('consent.decided event:', JSON.stringify(await page.evaluate(() => window.log.find(x => x.event === 'consent.decided'))));
  const h2 = await page.evaluate(() => window.send('hello')); await page.waitForTimeout(500);
  const hr = await page.evaluate(id => window.reply(id), h2); console.log('hello after consent, session:', JSON.stringify(hr && hr.result.session));
  const sid = hr && hr.result.session && hr.result.session.sessionId;
  const f = await page.evaluate(([sid]) => window.send('page.read', { tabId: 1 }, { sessionId: sid }), [sid]); await page.waitForTimeout(500);
  console.log('page.read on a tab without permission:', JSON.stringify(await page.evaluate(id => window.reply(id), f)));
  const spoof = await page.evaluate(() => { window.postMessage({ channel:'c4br.v1', v:1, msgId:'x1', ts:Date.now(), dir:'p2e', kind:'hello', appId:'someone-else', nonce:'z', payload:{} }, location.origin); return 'x1'; }); await page.waitForTimeout(400);
  console.log('claimed other appId:', JSON.stringify(await page.evaluate(id => window.reply(id), spoof)));
  await popup.reload(); await popup.waitForTimeout(500); console.log('popup activity:', (await popup.innerText('body')).replace(/\n/g,' | ').slice(0, 600));
  await ctx.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
