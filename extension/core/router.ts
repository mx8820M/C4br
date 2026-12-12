/**
 * The background router: every message from a gateway lands here.
 *
 * Control kinds (hello, session.open/status/close, host.request, data.request, rules.set) set up trust: they check
 * the envelope and the sender's browser-stamped origin, and anything that grants something
 * goes through the consent window, a real extension window no page can draw over.
 * Action kinds (page.read, page.fill, page.navigate, page.submit) go through `evaluate`,
 * the full checklist, and are then executed by the injected executor.
 *
 * Browser APIs are injected (`RouterDeps`), so the whole flow is testable without a browser.
 */
import {
  CAPABILITIES,
  CONTROL_KINDS,
  MAX_HOSTS_PER_REQUEST,
  MAX_FILLS,
  checkEnvelope,
  fail,
  ok,
  type Capability,
  type ControlKind,
  type Reply,
  type Request,
} from './protocol';
export type { Request };
import { evaluate, type AppEntry, type Decision, type Session } from './policy/evaluate';
import { isValidPattern, parseHost, toOriginPattern } from './policy/hostname';
import { isHardBlocked } from './policy/blocklist';
import { commitSuccess, pruneLimitState, stampAttempt, type LimitAction } from './policy/limits';
import { appendAudit, newId, type AuditEntry } from './audit';
import type { Store } from './storage/store';
import type { PendingConsent, State } from './storage/state';
import { UserRuleSchema, type BundledPolicy } from './policy/site-policy';
import { z } from 'zod';

export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const CONSENT_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_CONSENTS = 3;

export interface Sender {
  origin: string | undefined;
  tabId: number | undefined;
}

export interface ExecResult {
  ok: boolean;
  result?: unknown;
  code?: 'NOT_AVAILABLE' | 'INTERNAL_ERROR' | 'BAD_TARGET';
  detail?: string;
}

export interface RouterDeps {
  now(): number;
  store: Store;
  registry: readonly AppEntry[];
  bundled: BundledPolicy;
  version: string;
  /** Open the consent window for a pending consent. */
  openConsent(consentId: string): Promise<void>;
  /** `browser.permissions.contains` for one origin pattern. */
  hasPermission(originPattern: string): Promise<boolean>;
  /** The URL of a tab, or null if it doesn't exist. */
  tabUrl(tabId: number): Promise<string | null>;
  /** Push an event to the page in a tab (through its gateway). */
  pushToTab(tabId: number, event: string, data: unknown): Promise<void>;
  /** Firefox: has the user granted the optional `websiteContent` data permission? Chrome: true. */
  hasDataConsent(): Promise<boolean>;
  /** Run an allowed action in the target tab, with its validated payload. */
  execute(capability: Capability, payload: ActionPayload, target: { tabId: number | null; url: string }): Promise<ExecResult>;
}

const tabId = z.number().int().nonnegative();
export const ActionPayloads = {
  'page.read': z.object({ tabId, include: z.array(z.enum(['context'])).max(1).optional() }),
  /** One box, or a few boxes of the same item (a title and its body): one fill for the limits. */
  'page.fill': z.union([
    z.object({ tabId, fieldKey: z.string().min(1).max(128), text: z.string().min(1).max(40_000) }),
    z.object({ tabId, fills: z.array(z.object({ fieldKey: z.string().min(1).max(128), text: z.string().min(1).max(40_000) })).min(1).max(MAX_FILLS) }),
  ]),
  'page.navigate': z.object({ url: z.string().max(4096) }),
  'page.submit': z.object({ tabId, fieldKey: z.string().min(1).max(128) }),
} as const;
export type ActionPayload = z.infer<(typeof ActionPayloads)[Capability]>;

const SessionOpenPayload = z.object({ capabilities: z.array(z.enum(CAPABILITIES)).min(1).max(CAPABILITIES.length) });
const SessionStatusPayload = z.object({ consentId: z.string().max(128) });
/** One hostname (`host`) or several at once (`hosts`, e.g. restoring saved sites): one window, one browser prompt. */
const HostRequestPayload = z.union([
  z.object({ host: z.string().max(253) }),
  z.object({ hosts: z.array(z.string().max(253)).min(1).max(MAX_HOSTS_PER_REQUEST) }),
]);
/** The app's copy of the user's own caps. They are merged strictest-wins, so they can only tighten. */
export const MAX_USER_RULES = 200;
/** How many audit entries `activity.get` returns. */
export const ACTIVITY_MAX = 50;
const RulesSetPayload = z.object({ rules: z.array(UserRuleSchema).max(MAX_USER_RULES) });

const ACTION_OF: Record<Capability, LimitAction> = { 'page.read': 'read', 'page.navigate': 'read', 'page.fill': 'fill', 'page.submit': 'submit' };

export async function route(deps: RouterDeps, raw: unknown, sender: Sender): Promise<Reply> {
  const msgId = typeof (raw as { msgId?: unknown })?.msgId === 'string' ? ((raw as { msgId: string }).msgId) : 'unknown';
  try {
    const kind = (raw as { kind?: unknown })?.kind;
    if (typeof kind === 'string' && (CONTROL_KINDS as readonly string[]).includes(kind)) {
      return await control(deps, kind as ControlKind, raw, sender, msgId);
    }
    if (typeof kind === 'string' && (CAPABILITIES as readonly string[]).includes(kind)) {
      return await action(deps, kind as Capability, raw, sender, msgId);
    }
    return fail(msgId, 'BAD_ENVELOPE', 'unknown kind');
  } catch (e) {
    return fail(msgId, 'INTERNAL_ERROR', e instanceof Error ? e.message : String(e));
  }
}

// ── control ──────────────────────────────────────────────────────────────────────────

function identify(deps: RouterDeps, raw: unknown, sender: Sender, now: number):
  | { ok: true; req: Request; app: AppEntry; origin: string; tabId: number }
  | { ok: false; reply: Reply } {
  const msgId = (raw as { msgId?: string })?.msgId ?? 'unknown';
  const env = checkEnvelope(raw, now);
  if (!env.ok) return { ok: false, reply: fail(msgId, env.code) };
  const app = deps.registry.find((a) => a.appId === env.request.appId);
  if (!app) return { ok: false, reply: fail(msgId, 'APP_UNKNOWN') };
  if (!sender.origin || !app.origins.includes(sender.origin)) return { ok: false, reply: fail(msgId, 'APP_ORIGIN_MISMATCH') };
  if (sender.tabId === undefined) return { ok: false, reply: fail(msgId, 'SESSION_WRONG_TAB') };
  return { ok: true, req: env.request, app, origin: sender.origin, tabId: sender.tabId };
}

async function control(deps: RouterDeps, kind: ControlKind, raw: unknown, sender: Sender, msgId: string): Promise<Reply> {
  const now = deps.now();
  const id = identify(deps, raw, sender, now);
  if (!id.ok) return id.reply;
  const { req, app, origin, tabId } = id;

  if (kind === 'hello') {
    const state = await deps.store.read();
    const session = liveSession(state, app.appId, tabId, now);
    return ok(msgId, {
      version: deps.version,
      enabled: state.settings.enabled,
      session: session ? { sessionId: session.sessionId, capabilities: session.capabilities, expiresAt: session.expiresAt } : null,
      allowedHosts: state.settings.allowedHosts,
    });
  }

  if (kind === 'session.close') {
    await deps.store.update((s) => ({
      state: { ...s, sessions: s.sessions.filter((x) => !(x.appId === app.appId && x.tabId === tabId)) },
      result: null,
    }));
    return ok(msgId, { closed: true });
  }

  if (kind === 'rules.set') {
    // Replaces the user's own caps with the app's copy. Only an app the user connected may do
    // this; a rule can only make a site stricter (effectiveRule), never allow anything.
    const p = RulesSetPayload.safeParse(req.payload);
    if (!p.success) return fail(msgId, 'BAD_ENVELOPE', 'payload');
    const rules = p.data.rules.map((r) => ({ ...r, host: r.host.toLowerCase() }));
    const applied = await deps.store.update((s) => {
      if (!liveSession(s, app.appId, tabId, now)) return { state: s, result: false };
      return { state: { ...s, settings: { ...s.settings, rules } }, result: true };
    });
    if (!applied) return fail(msgId, 'SESSION_MISSING');
    const auditId = await audit(deps, { appId: app.appId, origin, kind, host: null, outcome: 'done', detail: `${rules.length} rule(s)` });
    return ok(msgId, { count: rules.length }, auditId);
  }

  if (kind === 'activity.get') {
    // The panel's live activity: this app's own audit entries only (never another app's),
    // and only for an app the user connected in this tab.
    const state = await deps.store.read();
    if (!liveSession(state, app.appId, tabId, now)) return fail(msgId, 'SESSION_MISSING');
    const entries = state.audit.filter((e) => e.appId === app.appId).slice(-ACTIVITY_MAX).reverse();
    return ok(msgId, { enabled: state.settings.enabled, entries });
  }

  if (kind === 'session.status') {
    const p = SessionStatusPayload.safeParse(req.payload);
    if (!p.success) return fail(msgId, 'BAD_ENVELOPE', 'payload');
    const state = await deps.store.read();
    const c = state.consents.find((x) => x.consentId === p.data.consentId && x.appId === app.appId && x.tabId === tabId);
    if (!c) return fail(msgId, 'SESSION_MISSING', 'unknown consent');
    return ok(msgId, { status: c.status, sessionId: c.sessionId ?? null, host: c.host ?? null, hosts: c.hosts ?? (c.host ? [c.host] : []) });
  }

  // session.open, host.request and data.request create a pending consent and open the window.
  let consent: PendingConsent;
  if (kind === 'data.request') {
    const state = await deps.store.read();
    if (!liveSession(state, app.appId, tabId, now)) return fail(msgId, 'SESSION_MISSING');
    if (await deps.hasDataConsent()) return ok(msgId, { status: 'approved' });
    consent = { consentId: newId('cs', now), type: 'data', appId: app.appId, origin, tabId, createdAt: now, status: 'pending' };
  } else if (kind === 'session.open') {
    const p = SessionOpenPayload.safeParse(req.payload);
    if (!p.success) return fail(msgId, 'BAD_ENVELOPE', 'payload');
    // Never ask the user for more than the registry allows this app.
    const caps = p.data.capabilities.filter((c) => app.capabilities.includes(c));
    if (caps.length === 0) return fail(msgId, 'CAPABILITY_DENIED', 'registry');
    consent = { consentId: newId('cs', now), type: 'session', appId: app.appId, origin, tabId, createdAt: now, capabilities: caps, status: 'pending' };
  } else {
    const p = HostRequestPayload.safeParse(req.payload);
    if (!p.success) return fail(msgId, 'BAD_TARGET', 'host pattern');
    const asked = [...new Set(('host' in p.data ? [p.data.host] : p.data.hosts).map((h) => h.toLowerCase()))];
    if (asked.some((h) => !isValidPattern(h))) return fail(msgId, 'BAD_TARGET', 'host pattern');
    // Hard-blocked hostnames are dropped; asking only for those is refused.
    const hosts = asked.filter((h) => !isHardBlocked(h.startsWith('*.') ? h.slice(2) : h));
    if (hosts.length === 0) return fail(msgId, 'HOST_BLOCKED', 'hard');
    // Only an app with a live session may even ask.
    const state = await deps.store.read();
    if (!liveSession(state, app.appId, tabId, now)) return fail(msgId, 'SESSION_MISSING');
    consent = { consentId: newId('cs', now), type: 'host', appId: app.appId, origin, tabId, createdAt: now, host: hosts[0], hosts, status: 'pending' };
  }

  const accepted = await deps.store.update((s) => {
    const fresh = s.consents.filter((c) => c.status !== 'pending' || now - c.createdAt < CONSENT_TTL_MS);
    const pendingForApp = fresh.filter((c) => c.status === 'pending' && c.appId === app.appId).length;
    // Stops a compromised app from flooding the user with prompts.
    if (pendingForApp >= MAX_PENDING_CONSENTS) return { state: { ...s, consents: fresh }, result: false };
    return { state: { ...s, consents: [...fresh.slice(-50), consent] }, result: true };
  });
  if (!accepted) return fail(msgId, 'LIMIT_EXCEEDED', 'too many pending prompts');
  await deps.openConsent(consent.consentId);
  await audit(deps, { appId: app.appId, origin, kind, host: consent.host ?? null, outcome: 'allowed', detail: consent.hosts && consent.hosts.length > 1 ? `consent opened (${consent.hosts.length} hosts)` : 'consent opened' });
  return ok(msgId, { status: 'pending', consentId: consent.consentId });
}

function liveSession(state: State, appId: string, tabId: number, now: number): Session | undefined {
  return state.sessions.find((s) => s.appId === appId && s.tabId === tabId && s.expiresAt > now);
}

/**
 * Called by the consent window (an extension page) with the user's decision. For a host
 * consent, the window itself has already called `permissions.request` in the user's click;
 * `granted` is what the browser answered.
 */
export async function decideConsent(
  deps: RouterDeps,
  consentId: string,
  decision: { approve: boolean; capabilities?: Capability[]; granted?: boolean },
): Promise<PendingConsent | null> {
  const now = deps.now();
  const decided = await deps.store.update((s) => {
    const c = s.consents.find((x) => x.consentId === consentId);
    if (!c || c.status !== 'pending' || now - c.createdAt >= CONSENT_TTL_MS) return { state: s, result: null };
    let next: State = s;
    let updated: PendingConsent;
    if (!decision.approve) {
      updated = { ...c, status: 'denied' };
    } else if (c.type === 'session') {
      // The user may untick capabilities; they can never add one that wasn't requested.
      const caps = (decision.capabilities ?? (c.capabilities as Capability[])).filter((x) => (c.capabilities ?? []).includes(x));
      if (caps.length === 0) {
        updated = { ...c, status: 'denied' };
      } else {
        const session: Session = { sessionId: newId('ss', now), appId: c.appId, tabId: c.tabId, expiresAt: now + SESSION_TTL_MS, capabilities: caps };
        next = { ...next, sessions: [...next.sessions.filter((x) => !(x.appId === c.appId && x.tabId === c.tabId) && x.expiresAt > now), session] };
        updated = { ...c, status: 'approved', sessionId: session.sessionId };
      }
    } else if (c.type === 'data') {
      updated = { ...c, status: decision.granted === true ? 'approved' : 'denied' };
    } else {
      const asked = c.hosts ?? (c.host ? [c.host] : []);
      if (decision.granted !== true || asked.length === 0) {
        updated = { ...c, status: 'denied' };
      } else {
        // The browser grants all the origins of one prompt or none of them.
        const hosts = [...next.settings.allowedHosts, ...asked.filter((h) => !next.settings.allowedHosts.includes(h))];
        next = { ...next, settings: { ...next.settings, allowedHosts: hosts } };
        updated = { ...c, status: 'approved' };
      }
    }
    next = { ...next, consents: next.consents.map((x) => (x.consentId === consentId ? updated : x)) };
    return { state: next, result: updated };
  });
  if (decided) {
    await audit(deps, { appId: decided.appId, origin: decided.origin, kind: `consent.${decided.type}`, host: decided.host ?? null, outcome: decided.status === 'approved' ? 'done' : 'denied' });
    await deps.pushToTab(decided.tabId, 'consent.decided', { consentId, status: decided.status, sessionId: decided.sessionId ?? null, host: decided.host ?? null, hosts: decided.hosts ?? (decided.host ? [decided.host] : []) }).catch(() => undefined);
  }
  return decided;
}

// ── actions ──────────────────────────────────────────────────────────────────────────

async function action(deps: RouterDeps, capability: Capability, raw: unknown, sender: Sender, msgId: string): Promise<Reply> {
  const now = deps.now();
  const payload = ActionPayloads[capability].safeParse((raw as { payload?: unknown })?.payload ?? {});
  if (!payload.success) return fail(msgId, 'BAD_ENVELOPE', 'payload');

  // page.navigate targets a URL to open; every other action targets an existing tab.
  let targetUrl: string | null;
  let tabId: number | null = null;
  if ('url' in payload.data) {
    targetUrl = payload.data.url;
  } else {
    tabId = payload.data.tabId;
    targetUrl = await deps.tabUrl(tabId);
  }
  if (!targetUrl) return fail(msgId, 'BAD_TARGET');
  const host = parseHost(targetUrl);

  const state = await deps.store.read();
  const decision: Decision = evaluate({
    now,
    raw,
    sender,
    registry: deps.registry,
    sessions: state.sessions,
    settings: state.settings,
    capability,
    targetUrl,
    browserHasPermission: host ? await deps.hasPermission(toOriginPattern(host)) : false,
    // R1 tab scope: any tab, any window. Narrower scopes are a later setting.
    tabInScope: true,
    bundled: deps.bundled,
    live: state.live,
    limits: state.limits,
  });

  const appId = (raw as { appId?: string })?.appId ?? null;
  if (!decision.allow) {
    const auditId = await audit(deps, { appId, origin: sender.origin ?? null, kind: capability, host, outcome: 'denied', code: decision.code, detail: decision.detail });
    return { ...fail(msgId, decision.code, decision.detail), auditId } as Reply;
  }

  // Reading sends page text to the app: Firefox's optional data permission must be granted.
  if (capability === 'page.read' && !(await deps.hasDataConsent())) {
    const auditId = await audit(deps, { appId, origin: sender.origin ?? null, kind: capability, host: decision.host, outcome: 'denied', code: 'CONSENT_DENIED', detail: 'data_websiteContent' });
    return { ...fail(msgId, 'CONSENT_DENIED', 'data_websiteContent'), auditId } as Reply;
  }

  const act = ACTION_OF[capability];
  await deps.store.update((s) => ({ state: { ...s, limits: stampAttempt(s.limits, act, decision.host, now) }, result: null }));
  const res = await deps.execute(capability, payload.data, { tabId, url: targetUrl });
  if (res.ok) {
    await deps.store.update((s) => ({ state: { ...s, limits: pruneLimitState(commitSuccess(s.limits, act, decision.host, now), now) }, result: null }));
  }
  const auditId = await audit(deps, {
    appId, origin: sender.origin ?? null, kind: capability, host: decision.host,
    outcome: res.ok ? 'done' : 'failed', code: res.code, detail: res.detail,
  });
  return res.ok ? ok(msgId, res.result ?? null, auditId) : ({ ...fail(msgId, res.code ?? 'INTERNAL_ERROR', res.detail), auditId } as Reply);
}

async function audit(deps: RouterDeps, e: Omit<AuditEntry, 'id' | 'at'>): Promise<string> {
  const now = deps.now();
  const entry: AuditEntry = { id: newId('au', now), at: now, ...e };
  await deps.store.update((s) => ({ state: { ...s, audit: appendAudit(s.audit, entry) }, result: null }));
  return entry.id;
}
