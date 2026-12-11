/**
 * Everything the extension persists, in one versioned document in browser.storage.local.
 *
 * The MV3 service worker is killed after ~30 s idle, so nothing important may live in
 * module variables. A migration runner exists from day one: v2 code must never read a
 * v1-shaped field and treat `undefined` as "no limit".
 */
import { z } from 'zod';
import { CAPABILITIES } from '../protocol';
import { emptyLimitState, type LimitState } from '../policy/limits';
import { LivePolicySchema, UserRuleSchema, type LivePolicy } from '../policy/site-policy';
import type { Session, UserSettings } from '../policy/evaluate';
import type { AuditEntry } from '../audit';
import { isValidPattern } from '../policy/hostname';
import { ReadySchema, type ReadyState } from '../ready';

export const SCHEMA_VERSION = 1;
export const STATE_KEY = 'c4br.state';

export interface PendingConsent {
  consentId: string;
  type: 'session' | 'host' | 'data';
  appId: string;
  origin: string;
  tabId: number;
  createdAt: number;
  /** session: requested capabilities. */
  capabilities?: string[];
  /** host: the hostname pattern to allow (the first one, when several were asked for). */
  host?: string;
  /** host: every hostname pattern asked for in this one consent (1–MAX_HOSTS_PER_REQUEST). */
  hosts?: string[];
  status: 'pending' | 'approved' | 'denied';
  sessionId?: string;
}

export interface State {
  schemaVersion: number;
  settings: UserSettings;
  sessions: Session[];
  consents: PendingConsent[];
  limits: LimitState;
  audit: AuditEntry[];
  live: LivePolicy | null;
  liveFetchedAt: number | null;
  /** Live values ignored because they tried to loosen the bundled ceiling. */
  liveIgnored: number;
  /** "Ready to post" from the panel (core/ready.ts); null when unknown or signed out. */
  ready: ReadyState | null;
}

export const defaultState = (): State => ({
  schemaVersion: SCHEMA_VERSION,
  settings: { enabled: true, allowedHosts: [], maxGrade: 1, rules: [] },
  sessions: [],
  consents: [],
  limits: emptyLimitState(),
  audit: [],
  live: null,
  liveFetchedAt: null,
  liveIgnored: 0,
  ready: null,
});

const SettingsSchema = z.object({
  enabled: z.boolean(),
  allowedHosts: z.array(z.string().refine(isValidPattern)).max(1000),
  maxGrade: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  rules: z.array(UserRuleSchema).max(1000),
});
const SessionSchema = z.object({
  sessionId: z.string(),
  appId: z.string(),
  tabId: z.number().int(),
  expiresAt: z.number(),
  capabilities: z.array(z.enum(CAPABILITIES)),
});

const ReadyStateSchema = ReadySchema.extend({ fetchedAt: z.number() });

/** One function per version step: MIGRATIONS[n] turns a v(n) document into v(n+1). */
const MIGRATIONS: Record<number, (doc: Record<string, unknown>) => Record<string, unknown>> = {};

/**
 * Load whatever is stored into a valid current-version State. Unknown or corrupt data falls
 * back to safe defaults field by field: a broken settings object becomes "nothing allowed",
 * never "everything allowed".
 */
export function loadState(raw: unknown): State {
  const fresh = defaultState();
  if (!raw || typeof raw !== 'object') return fresh;
  let doc = { ...(raw as Record<string, unknown>) };
  let v = typeof doc.schemaVersion === 'number' ? doc.schemaVersion : 1;
  if (v > SCHEMA_VERSION) return fresh; // written by a newer version: don't guess
  while (v < SCHEMA_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) return fresh;
    doc = step(doc);
    v += 1;
  }
  const settings = SettingsSchema.safeParse(doc.settings);
  const sessions = z.array(SessionSchema).safeParse(doc.sessions);
  const live = LivePolicySchema.nullable().safeParse(doc.live ?? null);
  return {
    ...fresh,
    settings: settings.success ? settings.data : { ...fresh.settings, allowedHosts: [] },
    sessions: sessions.success ? sessions.data : [],
    consents: Array.isArray(doc.consents) ? (doc.consents as PendingConsent[]) : [],
    limits: isLimitState(doc.limits) ? doc.limits : fresh.limits,
    audit: Array.isArray(doc.audit) ? (doc.audit as AuditEntry[]) : [],
    live: live.success ? live.data : null,
    liveFetchedAt: typeof doc.liveFetchedAt === 'number' ? doc.liveFetchedAt : null,
    liveIgnored: typeof doc.liveIgnored === 'number' ? doc.liveIgnored : 0,
    // Added in 0.1.1 without a schema bump: absent or invalid simply means "nothing known".
    ready: ReadyStateSchema.safeParse(doc.ready).success ? (doc.ready as ReadyState) : null,
  };
}

function isLimitState(x: unknown): x is LimitState {
  return !!x && typeof x === 'object' && typeof (x as LimitState).counts === 'object' && typeof (x as LimitState).lastAttempt === 'object';
}

/** Minimal key-value storage, so the store can be tested without a browser. */
export interface KV {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}
