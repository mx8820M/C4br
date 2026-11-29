/**
 * The gateway: the only door between a CompeteR web app and the extension.
 *
 * It is registered AT RUNTIME, only on app origins the user connected (popup → Connect),
 * so an unknown site has no door at all. It adds nothing: it checks that a message really
 * comes from this page's own window and origin, forwards it to the background, and posts
 * the reply back. The background derives the true origin itself (sender.origin); nothing
 * the page claims about who it is is trusted.
 */
import { browser } from 'wxt/browser';
import { CHANNEL } from '../core/protocol';

export default defineContentScript({
  registration: 'runtime',
  matches: [],
  runAt: 'document_start',
  main() {
    const post = (data: unknown) => window.postMessage(data, location.origin);

    window.addEventListener('message', (event) => {
      if (event.source !== window || event.origin !== location.origin) return;
      const data = event.data as { channel?: unknown; dir?: unknown } | null;
      if (!data || data.channel !== CHANNEL || data.dir !== 'p2e') return;
      browser.runtime
        .sendMessage({ type: 'c4br.gateway', data })
        .then(post)
        .catch(() => post({ channel: CHANNEL, v: 1, dir: 'e2p', replyTo: (data as { msgId?: string }).msgId ?? 'unknown', ok: false, code: 'INTERNAL_ERROR' }));
    });

    // Events pushed by the background (e.g. a consent decision).
    browser.runtime.onMessage.addListener((msg: unknown) => {
      const m = msg as { type?: string; event?: string; data?: unknown };
      if (m?.type === 'c4br.push' && typeof m.event === 'string') post({ channel: CHANNEL, v: 1, dir: 'e2p', event: m.event, data: m.data });
    });

    post({ channel: CHANNEL, v: 1, dir: 'e2p', event: 'ready', data: { version: browser.runtime.getManifest().version } });
  },
});
