/**
 * The agent: runs inside the target site's tab, only after the background allowed an action
 * and injected it. It reads the page and fills one box. It never clicks, never submits, and
 * never answers anyone but the extension's own background.
 */
import { browser } from 'wxt/browser';
import { AgentSession } from '../core/agent/session';

declare global {
  interface Window { __c4brAgent?: AgentSession }
}

export default defineContentScript({
  registration: 'runtime',
  matches: [],
  main() {
    if (window.__c4brAgent) return; // already installed in this page
    const session = new AgentSession(document, new URL(location.href), window.fetch.bind(window));
    window.__c4brAgent = session;

    browser.runtime.onMessage.addListener((msg: unknown, sender) => {
      const m = msg as { type?: string; op?: string; include?: string[]; fieldKey?: string; text?: string; diagnose?: boolean };
      // Only the extension's background may talk to the agent (no tab = not from a page).
      if (m?.type !== 'c4br.agent' || sender.tab) return undefined;
      if (m.op === 'read') {
        return session.read(m.include ?? []).then(
          (result) => ({ ok: true, result: m.diagnose ? { ...result, fixture: fixtureHtml() } : result }),
          (e) => ({ ok: false, reason: 'read_failed', detail: String(e) }),
        );
      }
      if (m.op === 'fill' && typeof m.fieldKey === 'string' && typeof m.text === 'string') {
        return session.fill(m.fieldKey, m.text).then((r) => (r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, detail: r.detail }));
      }
      return undefined;
    });
  },
});

/** The page as a test fixture for Diagnostics: scripts, styles and inline handlers removed. */
function fixtureHtml(): string {
  const clone = document.documentElement.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('script, style, link[rel="stylesheet"], iframe, noscript').forEach((n) => n.remove());
  clone.querySelectorAll('*').forEach((el) => {
    for (const a of Array.from(el.attributes)) if (a.name.startsWith('on')) el.removeAttribute(a.name);
  });
  return ('<!doctype html>\n' + clone.outerHTML).slice(0, 500_000);
}
