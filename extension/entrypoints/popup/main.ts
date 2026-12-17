/**
 * The popup: status and kill switch, this tab (allow it, diagnose it), connected apps,
 * allowed sites, "Ready to post", and the activity view. The popup itself never talks to a server:
 * the background fetches "Ready to post" from the CompeteR panel only (core/ready.ts).
 */
import { browser } from 'wxt/browser';
import type { AuditEntry } from '../../core/audit';
import type { AppEntry, Session, UserSettings } from '../../core/policy/evaluate';
import type { EffectiveRule } from '../../core/policy/site-policy';
import type { ReadyState } from '../../core/ready';
import { originPermission } from '../../core/app/registry';
import { toOriginPattern } from '../../core/policy/hostname';

interface View {
  settings: UserSettings; sessions: Session[]; audit: AuditEntry[]; registry: AppEntry[];
  policy: { bundledVersion: number; liveVersion: number | null; liveFetchedAt: number | null; liveIgnored: number };
}
interface TabInfo { host: string | null; allowed?: boolean; permitted?: boolean; rule?: EffectiveRule }
interface DiagField { label: string; kind: string; maxChars: number | null; maxWords: number | null; maxCharsSource: string | null }
interface Diag {
  ok: boolean; detail?: string; host?: string; rule?: EffectiveRule;
  result?: { adapterId: string; meta: { title: string; community: string | null; path: string }; rules: { text: string; source: string; url?: string } | null; fields: DiagField[]; context?: { title: string; text: string }; signals?: Record<string, unknown>; fixture?: string };
}

const app = document.getElementById('app')!;
const send = <T>(msg: Record<string, unknown>) => browser.runtime.sendMessage(msg) as Promise<T>;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, cls?: string) => {
  const e = document.createElement(tag);
  if (text) e.textContent = text; // textContent only: page text is never parsed as HTML
  if (cls) e.className = cls;
  return e;
};
const row = (...kids: Node[]) => {
  const r = el('div', undefined, 'row');
  r.style.justifyContent = 'space-between';
  r.style.alignItems = 'center';
  r.append(...kids);
  return r;
};
const GRADE = ['G0 read only', 'G1 prefill (you click Post)', 'G2 approved send'];
const limitText = (f: DiagField) => (f.maxChars ? `${f.maxChars} chars` : f.maxWords ? `${f.maxWords} words` : 'no limit found');

function report(d: Diag): string {
  const r = d.result!;
  const lines = [
    `C4br diagnostics · ${new Date().toISOString()}`,
    `Page: ${d.host}${r.meta.path}`,
    `Adapter: ${r.adapterId}${r.meta.community ? ` · community: ${r.meta.community}` : ''}`,
    `Site rule: ${GRADE[d.rule?.maxGrade ?? 0]}, ${d.rule?.dailyCap}/day, ${d.rule?.minSpacingSeconds}s apart`,
    `Boxes found: ${r.fields.length}`,
    ...r.fields.map((f, i) => `  ${i + 1}. "${f.label}" · ${f.kind} · ${limitText(f)}${f.maxCharsSource ? ` (from ${f.maxCharsSource})` : ''}`),
    r.rules ? `Rules (${r.rules.source}${r.rules.url ? ', ' + r.rules.url : ''}): ${r.rules.text.slice(0, 200).replace(/\n/g, ' / ')}${r.rules.text.length > 200 ? '…' : ''}` : 'Rules: none found',
    r.context ? `Thread found: "${r.context.title.slice(0, 120)}" (${r.context.text.length} chars of text)` : 'Thread: none found',
    r.signals ? `Signals: ${Object.entries(r.signals).filter(([, v]) => v !== null).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}` : 'Signals: none found',
    'What is wrong or missing: ',
  ];
  return lines.join('\n');
}

async function copy(btn: HTMLButtonElement, text: string) {
  await navigator.clipboard.writeText(text);
  const old = btn.textContent;
  btn.textContent = 'Copied';
  setTimeout(() => (btn.textContent = old), 1500);
}

async function renderThisTab(): Promise<HTMLElement> {
  const box = el('section');
  box.append(el('h2', 'This tab'));
  const t = await send<TabInfo>({ type: 'c4br.tab.info' });
  if (!t.host) {
    box.append(el('p', 'Not a website C4br can work on.', 'muted'));
    return box;
  }
  const status = t.rule?.blocked ? `blocked (${t.rule.blockedBy})` : t.allowed && t.permitted ? 'allowed' : t.allowed ? 'allowed, but the browser permission was removed' : 'not allowed';
  box.append(row(el('span', t.host, 'origin'), el('span', status, t.allowed && t.permitted && !t.rule?.blocked ? 'ok' : 'no')));
  if (t.rule && !t.rule.blocked) box.append(el('p', `${GRADE[t.rule.maxGrade]} · up to ${t.rule.dailyCap} per day · ${t.rule.minSpacingSeconds}s apart`, 'muted'));

  if (!t.rule?.blocked && !(t.allowed && t.permitted)) {
    const allow = el('button', 'Allow this site', 'primary');
    allow.onclick = async () => {
      // Asked from this click: the browser shows its own prompt for exactly this hostname.
      const granted = await browser.permissions.request({ origins: [toOriginPattern(t.host!)] }).catch(() => false);
      if (granted) await send({ type: 'c4br.host.allow', host: t.host });
      void render();
    };
    box.append(allow);
  }

  if (t.allowed && t.permitted && !t.rule?.blocked) {
    const diag = el('button', 'Diagnose this tab');
    const out = el('div');
    diag.onclick = async () => {
      out.replaceChildren(el('p', 'Reading…', 'muted'));
      const d = await send<Diag>({ type: 'c4br.diagnose' });
      out.replaceChildren();
      if (!d.ok || !d.result) {
        out.append(el('p', d.detail ?? 'Not available here.', 'no'));
        return;
      }
      const r = d.result;
      out.append(el('p', `Adapter ${r.adapterId}${r.meta.community ? ' · ' + r.meta.community : ''}`));
      if (r.fields.length) {
        const tbl = el('table');
        for (const f of r.fields) {
          const tr = el('tr');
          tr.append(el('td', f.label), el('td', f.kind), el('td', limitText(f)), el('td', f.maxCharsSource ?? ''));
          tbl.append(tr);
        }
        out.append(tbl);
      } else out.append(el('p', 'No boxes found. On a thread, click "Reply" or "Add a comment" first, then diagnose again.', 'muted'));
      out.append(el('p', r.rules ? `Rules: ${r.rules.text.slice(0, 160)}${r.rules.text.length > 160 ? '…' : ''}` : 'No rules found.', 'muted'));
      const copyReport = el('button', 'Copy report', 'primary');
      copyReport.onclick = () => copy(copyReport, report(d));
      out.append(row(copyReport));
      if (r.fixture) {
        out.append(el('p', 'Optional: the page snapshot (HTML without scripts) lets me add an automated test for this site. It can contain your username and other people’s posts, so look it over before sending it.', 'muted'));
        const copyFixture = el('button', 'Copy page as test fixture');
        copyFixture.onclick = () => copy(copyFixture, r.fixture!);
        out.append(copyFixture);
      }
    };
    box.append(diag, out);
  }
  return box;
}

/** "Ready to post": approved items waiting in the panel. Each opens there; that page fills the form. */
function renderReady(): HTMLElement {
  const box = el('section');
  box.append(el('h2', 'Ready to post'));
  const body = el('div');
  body.append(el('p', 'Checking CompeteR…', 'muted'));
  box.append(body);
  void send<{ ready: ReadyState | null; panel: string }>({ type: 'c4br.ready.get' }).then(({ ready, panel }) => {
    body.replaceChildren();
    if (!ready) {
      body.append(el('p', `Connect the CompeteR panel and sign in at ${new URL(panel).host} to see approved items here.`, 'muted'));
      return;
    }
    if (!ready.count) {
      body.append(el('p', 'Nothing approved and waiting. Approve an item in CompeteR, on any device.', 'muted'));
      return;
    }
    for (const item of ready.items) {
      const open = el('button', 'Open');
      open.onclick = () => void send({ type: 'c4br.ready.open', id: item.id }).then(() => window.close());
      const label = el('span', item.title);
      label.title = item.host;
      body.append(row(label, open));
    }
    if (ready.count > ready.items.length) body.append(el('p', `and ${ready.count - ready.items.length} more in CompeteR.`, 'muted'));
  }, () => body.replaceChildren(el('p', 'Could not check CompeteR.', 'muted')));
  return box;
}

async function render() {
  const v = await send<View>({ type: 'c4br.state.get' });
  app.replaceChildren();

  const toggle = el('button', v.settings.enabled ? 'Turn off (kill switch)' : 'Turn on', v.settings.enabled ? '' : 'primary');
  toggle.onclick = async () => {
    await send({ type: 'c4br.settings.enabled', enabled: !v.settings.enabled });
    void render();
  };
  app.append(row(el('h1', v.settings.enabled ? 'C4br is on' : 'C4br is off'), toggle));

  app.append(renderReady());
  app.append(await renderThisTab());

  app.append(el('h2', 'Sites you allowed'));
  if (!v.settings.allowedHosts.length) app.append(el('p', 'None yet. You add sites one at a time.', 'muted'));
  for (const h of v.settings.allowedHosts) {
    const rm = el('button', 'Remove');
    rm.onclick = async () => {
      await browser.permissions.remove({ origins: [toOriginPattern(h)] }).catch(() => false);
      await send({ type: 'c4br.host.remove', host: h });
      void render();
    };
    app.append(row(el('span', h, 'origin'), rm));
  }

  const p = v.policy;
  app.append(el('p', `Site list: built-in v${p.bundledVersion}` + (p.liveVersion !== null
    ? ` · live v${p.liveVersion}, updated ${new Date(p.liveFetchedAt!).toLocaleDateString()}` + (p.liveIgnored ? ` (${p.liveIgnored} value${p.liveIgnored === 1 ? '' : 's'} ignored: a live list can only tighten)` : '')
    : ' · no live list yet (it arrives once you connect the CompeteR panel)'), 'muted'));

  app.append(el('h2', 'Apps'));
  for (const a of v.registry) {
    for (const origin of a.origins) {
      const connected = await browser.permissions.contains({ origins: [originPermission(origin)] });
      if (connected) app.append(row(el('span', origin, 'origin'), el('span', 'connected', 'ok')));
      else {
        const b = el('button', 'Connect', 'primary');
        b.onclick = async () => {
          if (await browser.permissions.request({ origins: [originPermission(origin)] })) {
            await send({ type: 'c4br.gateway.sync' });
            void render();
          }
        };
        app.append(row(el('span', origin, 'origin'), b));
      }
    }
  }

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
