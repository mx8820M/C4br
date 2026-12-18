// A-1: the build loads in Chromium; the background worker starts and the popup opens without errors.
import { test, expect } from '../fixtures/extension.ts';

test('A-1 the extension loads and its popup opens without errors', async ({ sw, extId, openPopup, errors }) => {
  expect(sw.url()).toContain(`chrome-extension://${extId}/`);
  const manifest = await sw.evaluate(() => chrome.runtime.getManifest());
  expect(manifest.manifest_version).toBe(3);
  const popup = await openPopup();
  await expect(popup.locator('h1')).toHaveText('C4br is on');
  await expect(popup.getByRole('button', { name: 'Turn off (kill switch)' })).toBeVisible();
  await expect(popup.getByRole('heading', { name: 'Sites you allowed' })).toBeVisible();
  expect(errors).toEqual([]);
});
