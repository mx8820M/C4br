// The panel's real /extension page driving the dev extension, in Chromium. Start the panel
// first (npx next start -p 3000 in panel/); signed out, /extension needs no account.
const { chromium } = require('playwright');
const EXT = process.argv[2];
const assert = (c, m) => { if (!c) { console.error('FAIL:', m); process.exitCode = 1; } else console.log('ok  ', m); };
(async () => {
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
  for (let i = 0; i < 50; i++) { if ((await sw.evaluate(() => chrome.scripting.getRegisteredContentScripts())).length) break; await new Promise((r) => setTimeout(r, 100)); }
  const page = await ctx.newPage();
  await page.goto('http://localhost:3000/extension');
  await page.getByText('C4br 0.1.0').waitFor({ timeout: 10000 });
  assert(true, 'the page found the extension (C4br 0.1.0)');
  assert(await page.getByText("This panel isn't connected").isVisible(), 'not connected yet');
  await page.getByRole('button', { name: 'Connect' }).click();
  let consent;
  for (let i = 0; i < 50 && !consent; i++) { consent = ctx.pages().find((p) => p.url().includes('consent.html')); if (!consent) await page.waitForTimeout(100); }
  assert(!!consent, 'the extension opened its consent window');
  await consent.waitForSelector('button.primary');
  assert((await consent.innerText('body')).includes('http://localhost:3000'), 'the consent window shows the origin');
  await consent.click('button.primary');
  await page.getByText('Connected until').waitFor({ timeout: 10000 });
  assert(true, 'the page shows the session after approval');
  const caps = await page.locator('li').allInnerTexts();
  assert(caps.some((c) => c.includes('fill boxes')), `capabilities listed (${caps.join(' / ')})`);
  await page.goto('http://localhost:3000/dashboard');
  assert(page.url().endsWith('/extension'), 'signed out, the dashboard sends you to /extension');
  await page.screenshot({ path: process.argv[3] || '/dev/null', fullPage: true }).catch(() => {});
  await ctx.close();
})().catch((e) => { console.error(e); process.exit(1); });
