// Loads the development build of the extension into Chromium, next to a fake panel on
// http://localhost:3000 (extension/e2e/app.html) and fake target sites *.c4br-e2e.test
// (extension/e2e/target.html). Development builds grant both at install; a store build never does.
import { test as base, chromium, expect, type BrowserContext, type Page, type Worker } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const EXT_E2E = path.resolve(here, '../../extension/e2e');
export const EXT_DIR = process.env.C4BR_EXT_DIR || path.resolve(here, '../../extension/.output/chrome-mv3-dev');
export const PANEL = 'http://localhost:3000';

type Reply = { ok: boolean; code?: string; detail?: string; result?: any } | null;

export type Panel = {
  page: Page;
  /** Sends one gateway message as the panel and waits for its reply (null = no reply). */
  call(kind: string, payload?: object, extra?: object): Promise<Reply>;
};

type Fixtures = {
  ctx: BrowserContext;
  sw: Worker;
  extId: string;
  errors: string[];
  openPopup(): Promise<Page>;
  openPanel(): Promise<Panel>;
  approveConsent(): Promise<void>;
  state(): Promise<any>;
};

function servePanel(): Promise<Server> {
  const srv = createServer((q, r) => {
    if (q.url === '/api/public/site-policy') {
      r.statusCode = 404;
      return r.end();
    }
    r.setHeader('content-type', 'text/html');
    r.end(readFileSync(path.join(EXT_E2E, 'app.html')));
  });
  return new Promise((ok) => srv.listen(3000, () => ok(srv)));
}

export const test = base.extend<Fixtures>({
  ctx: async ({}, use) => {
    if (!existsSync(path.join(EXT_DIR, 'manifest.json'))) {
      throw new Error(`No development build at ${EXT_DIR}: run "npm run build:ext" first`);
    }
    const srv = await servePanel();
    const ctx = await chromium.launchPersistentContext('', {
      headless: true,
      channel: 'chromium',
      args: [`--disable-extensions-except=${EXT_DIR}`, `--load-extension=${EXT_DIR}`],
    });
    await ctx.route(/^https:\/\/[a-z0-9-]+\.c4br-e2e\.test\//, (route) =>
      route.fulfill({ contentType: 'text/html', body: readFileSync(path.join(EXT_E2E, 'target.html')) }),
    );
    await use(ctx);
    await ctx.close();
    await new Promise((ok) => srv.close(ok));
  },
  sw: async ({ ctx }, use) => {
    const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'));
    // The gateway is registered when the extension installs; wait for it.
    await expect.poll(() => sw.evaluate(() => chrome.scripting.getRegisteredContentScripts().then((s) => s.length)), { timeout: 10_000 }).toBeGreaterThan(0);
    await use(sw);
  },
  extId: async ({ sw }, use) => {
    await use(new URL(sw.url()).host);
  },
  // Console errors and uncaught exceptions on every extension page and the panel.
  errors: async ({ ctx }, use) => {
    const errors: string[] = [];
    const watch = (p: Page) => {
      p.on('pageerror', (e) => errors.push(`${p.url()}: ${e.message}`));
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(`${p.url()}: ${m.text()}`);
      });
    };
    ctx.pages().forEach(watch);
    ctx.on('page', watch);
    await use(errors);
  },
  openPopup: async ({ ctx, extId }, use) => {
    await use(async () => {
      const p = await ctx.newPage();
      await p.goto(`chrome-extension://${extId}/popup.html`);
      await expect(p.locator('h1')).toBeVisible();
      return p;
    });
  },
  approveConsent: async ({ ctx }, use) => {
    await use(async () => {
      let c: Page | undefined;
      await expect.poll(() => (c = ctx.pages().find((p) => p.url().includes('consent.html') && !p.isClosed())), { timeout: 5_000 }).toBeTruthy();
      await c!.locator('button.primary').click();
      await c!.waitForEvent('close').catch(() => undefined);
    });
  },
  openPanel: async ({ ctx, sw: _sw }, use) => {
    await use(async () => {
      const page = await ctx.newPage();
      await page.goto(`${PANEL}/`);
      const call: Panel['call'] = async (kind, payload = {}, extra = {}) => {
        const id = await page.evaluate(([k, p, e]) => (window as any).send(k, p, e), [kind, payload, extra] as const);
        for (let i = 0; i < 50; i++) {
          const r = await page.evaluate((x) => (window as any).reply(x), id);
          if (r) return r;
          await page.waitForTimeout(100);
        }
        return null;
      };
      // The gateway's "ready" event can fire before the page listens (slow CI machines), so
      // wait for it to answer instead: a hello that gets a reply.
      await expect.poll(async () => (await call('hello')) !== null, { timeout: 15_000, intervals: [200] }).toBe(true);
      return { page, call };
    });
  },
  state: async ({ sw }, use) => {
    await use(() => sw.evaluate(async () => (await chrome.storage.local.get('c4br.state'))['c4br.state']));
  },
});

export { expect };
