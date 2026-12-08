/**
 * The consent window: a real browser window that no web page can draw over or read
 * (docs/THREAT-MODEL.md §5). It shows the requesting ORIGIN, never a name the app supplied.
 * For a hostname, the browser's own permission prompt is requested from the user's click
 * here, which is what makes `permissions.request` legal.
 */
import { browser } from 'wxt/browser';
import type { PendingConsent } from '../../core/storage/state';
import { toOriginPattern } from '../../core/policy/hostname';

const LABELS: Record<string, string> = {
  'page.read': 'Read the page you send it to (text, form fields, character limits)',
  'page.fill': 'Fill a box you chose with text you approved. You still click Post yourself',
  'page.navigate': 'Open pages on sites you allowed',
  'page.submit': 'Click Post for items you approved word for word',
};

const app = document.getElementById('app')!;
const id = new URLSearchParams(location.search).get('id') ?? '';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, cls?: string) {
  const e = document.createElement(tag);
  if (text) e.textContent = text; // textContent only: nothing from the app is ever parsed as HTML
  if (cls) e.className = cls;
  return e;
}

async function decide(approve: boolean, extra: { capabilities?: string[]; granted?: boolean } = {}) {
  await browser.runtime.sendMessage({ type: 'c4br.consent.decide', consentId: id, approve, ...extra });
  window.close();
}

async function render() {
  const c = (await browser.runtime.sendMessage({ type: 'c4br.consent.get', consentId: id })) as PendingConsent | null;
  app.replaceChildren();
  if (!c || c.status !== 'pending') {
    app.append(el('p', 'This request is no longer pending.'));
    return;
  }
  app.append(el('p', 'This website is asking:', 'muted'), el('h1', c.origin, 'origin'));

  if (c.type === 'session') {
    app.append(el('p', 'to connect to C4br and be allowed to:'));
    const list = el('ul', undefined, 'caps');
    const boxes: HTMLInputElement[] = [];
    for (const cap of c.capabilities ?? []) {
      const li = el('li');
      const label = el('label');
      const box = el('input');
      box.type = 'checkbox';
      box.checked = true;
      box.value = cap;
      boxes.push(box);
      label.append(box, document.createTextNode(' ' + (LABELS[cap] ?? cap)));
      li.append(label);
      list.append(li);
    }
    app.append(list, el('p', 'It can only ever act on sites you allow, one at a time.', 'muted'));
    const row = el('div', undefined, 'row');
    const allow = el('button', 'Connect', 'primary');
    const deny = el('button', 'Deny');
    allow.onclick = () => decide(true, { capabilities: boxes.filter((b) => b.checked).map((b) => b.value) });
    deny.onclick = () => decide(false);
    row.append(deny, allow);
    app.append(row);
  } else if (c.type === 'data') {
    app.append(el('p', 'to receive text from pages you act on:'));
    app.append(el('p', 'When you use “Open and prefill” or “Answer this thread”, C4br sends the community’s rules, the box’s character limit and, if asked, the thread you are answering to your CompeteR account, so the draft fits. Only from sites you allowed, only when you start it.'));
    app.append(el('p', 'Firefox will ask you to confirm. You can turn it off any time in about:addons.', 'muted'));
    const row = el('div', undefined, 'row');
    const allow = el('button', 'Allow', 'primary');
    const deny = el('button', 'Not now');
    allow.onclick = async () => {
      let granted = false;
      try {
        granted = await browser.permissions.request({ data_collection: ['websiteContent'] } as never);
      } catch {
        granted = false;
      }
      await decide(granted, { granted });
    };
    deny.onclick = () => decide(false);
    row.append(deny, allow);
    app.append(row);
  } else {
    const hosts = c.hosts ?? (c.host ? [c.host] : []);
    if (hosts.length === 1) {
      app.append(el('p', 'to let C4br work on this site:'), el('h2', hosts[0], 'origin'));
    } else {
      app.append(el('p', `to let C4br work on these ${hosts.length} sites:`));
      const list = el('ul', undefined, 'caps');
      for (const h of hosts) list.append(el('li', h, 'origin'));
      app.append(list);
    }
    app.append(el('p', 'Your browser will ask you to confirm, once for all of them. You can revoke any of them at any time in the browser’s extension settings.', 'muted'));
    const row = el('div', undefined, 'row');
    const allow = el('button', hosts.length === 1 ? 'Allow this site' : 'Allow these sites', 'primary');
    const deny = el('button', 'Deny');
    allow.onclick = async () => {
      let granted = false;
      try {
        granted = await browser.permissions.request({ origins: hosts.map(toOriginPattern) });
      } catch {
        granted = false;
      }
      await decide(granted, { granted });
    };
    deny.onclick = () => decide(false);
    row.append(deny, allow);
    app.append(row);
  }
}

void render();
