// C-1: the gateway (the page-side bridge) runs only on connected app origins.
import { test, expect, PANEL } from '../fixtures/extension.ts';

test('C-1 the gateway is registered only on the connected panel origin', async ({ sw, ctx, openPanel }) => {
  const scripts = await sw.evaluate(() => chrome.scripting.getRegisteredContentScripts());
  const matches = scripts.flatMap((s) => s.matches ?? []);
  // A development build grants only the localhost panel; ext.competer.xyz is not connected here.
  expect(matches).toEqual([`${PANEL}/*`]);

  // The panel page gets the gateway's "ready" event and an answer to hello.
  const panel = await openPanel();
  const hello = await panel.call('hello');
  expect(hello?.ok).toBe(true);

  // A target site the extension may act on still gets no gateway: nothing answers there.
  const other = await ctx.newPage();
  await other.goto('https://forum.c4br-e2e.test/t/1');
  await other.evaluate(() => {
    (window as any).got = [];
    window.addEventListener('message', (e) => {
      if (e.data?.dir === 'e2p') (window as any).got.push(e.data);
    });
    window.postMessage({ channel: 'c4br.v1', v: 1, msgId: 'x1', ts: Date.now(), dir: 'p2e', kind: 'hello', appId: 'competer-ext', nonce: 'n1', payload: {} }, location.origin);
  });
  await other.waitForTimeout(1000);
  expect(await other.evaluate(() => (window as any).got)).toEqual([]);
});
