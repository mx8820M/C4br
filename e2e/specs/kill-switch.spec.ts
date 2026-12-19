// A-4: the popup's kill switch stops every action, and turning it back on restores them.
import { test, expect } from '../fixtures/extension.ts';

test('A-4 Turn off denies actions with KILL_SWITCH; Turn on restores them', async ({ openPopup, openPanel, approveConsent }) => {
  const panel = await openPanel();
  expect((await panel.call('session.open', { capabilities: ['page.read'] }))?.ok).toBe(true);
  await approveConsent();
  const sid = (await panel.call('hello'))?.result?.session?.sessionId;
  expect(sid).toBeTruthy();

  const popup = await openPopup();
  await popup.getByRole('button', { name: 'Turn off (kill switch)' }).click();
  await expect(popup.locator('h1')).toHaveText('C4br is off');

  const denied = await panel.call('page.navigate', { url: 'https://forum.c4br-e2e.test/t/1' }, { sessionId: sid });
  expect(denied?.ok).toBe(false);
  expect(denied?.code).toBe('KILL_SWITCH');

  await popup.getByRole('button', { name: 'Turn on' }).click();
  await expect(popup.locator('h1')).toHaveText('C4br is on');
  const after = await panel.call('page.navigate', { url: 'https://forum.c4br-e2e.test/t/1' }, { sessionId: sid });
  expect(after?.code).not.toBe('KILL_SWITCH');
});
