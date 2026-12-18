// B-1: "Allow this site" adds one host: it is listed in the popup and written to the audit log.
// The browser's own permission prompt can't be clicked in automation; a development build
// already holds the permission for *.c4br-e2e.test, so the click goes straight through.
import { test, expect } from '../fixtures/extension.ts';

const HOST = 'forum.c4br-e2e.test';

test('B-1 Allow this site lists the host and audits host.allow', async ({ ctx, extId, state, errors }) => {
  const site = await ctx.newPage();
  await site.goto(`https://${HOST}/t/1`);
  // The popup reads the active tab, so open it in the background and keep the site in front.
  const popup = await ctx.newPage();
  await site.bringToFront();
  await popup.goto(`chrome-extension://${extId}/popup.html`);
  await expect(popup.locator('.origin', { hasText: HOST }).first()).toBeVisible();
  await popup.getByRole('button', { name: 'Allow this site' }).click();

  await expect(popup.getByText('allowed', { exact: true })).toBeVisible();
  const s = await state();
  expect(s.settings.allowedHosts).toContain(HOST);
  expect(s.audit.some((a: any) => a.kind === 'host.allow' && a.host === HOST && a.outcome === 'done')).toBe(true);
  await expect(popup.getByRole('button', { name: 'Remove' })).toBeVisible();
  expect(errors).toEqual([]);
});
