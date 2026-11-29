/**
 * The popup: status, the kill switch, connected apps, allowed sites, and the activity view
 * (the latest audit entries). Everything here is local; it never talks to a server.
 */
import { browser } from 'wxt/browser';
import type { AuditEntry } from '../../core/audit';
import type { AppEntry, Session, UserSettings } from '../../core/policy/evaluate';
import { originPermission } from '../../core/app/registry';

interface View { settings: UserSettings; sessions: Session[]; audit: AuditEntry[]; registry: AppEntry[] }

const app = document.getElementById('app')!;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, cls?: string) => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

async function render() {
  const v = (await browser.runtime.sendMessage({ type: 'c4br.state.get' })) as View;
  app.replaceChildren();

  const head = el('div', undefined, 'row');
  head.style.justifyContent = 'space-between';
  head.append(el('h1', v.settings.enabled ? 'C4br is on' : 'C4br is off'));
  const toggle = el('button', v.settings.enabled ? 'Turn off (kill switch)' : 'Turn on', v.settings.enabled ? '' : 'primary');
  toggle.onclick = async () => {
    await browser.runtime.sendMessage({ type: 'c4br.settings.enabled', enabled: !v.settings.enabled });
    void render();
  };
  head.append(toggle);
  app.append(head);

  app.append(el('h2', 'Apps'));
  for (const a of v.registry) {
    for (const origin of a.origins) {
      const row = el('div', undefined, 'row');
      row.style.justifyContent = 'space-between';
      const connected = await browser.permissions.contains({ origins: [originPermission(origin)] });
      row.append(el('span', origin, 'origin'));
      if (connected) row.append(el('span', 'connected', 'ok'));
      else {
        const b = el('button', 'Connect', 'primary');
        b.onclick = async () => {
          if (await browser.permissions.request({ origins: [originPermission(origin)] })) {
            await browser.runtime.sendMessage({ type: 'c4br.gateway.sync' });
            void render();
          }
        };
        row.append(b);
      }
      app.append(row);
    }
  }

  app.append(el('h2', 'Sites you allowed'));
  app.append(v.settings.allowedHosts.length ? el('p', v.settings.allowedHosts.join(', '), 'origin') : el('p', 'None yet. Sites are added one at a time, when you first use them.', 'muted'));

  app.append(el('h2', 'Activity'));
  if (!v.audit.length) app.append(el('p', 'Nothing yet.', 'muted'));
  else {
    const t = el('table');
    for (const e of v.audit.slice(0, 20)) {
      const tr = el('tr');
      tr.append(
        el('td', new Date(e.at).toLocaleTimeString()),
        el('td', `${e.kind}${e.host ? ' · ' + e.host : ''}`),
        el('td', e.outcome + (e.code ? ` (${e.code})` : ''), e.outcome === 'done' || e.outcome === 'allowed' ? 'ok' : 'no'),
      );
      t.append(tr);
    }
    app.append(t);
  }
}

void render();
