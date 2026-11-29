/**
 * The permission checklist (docs/PLAN.md, Permission engine), as one pure function.
 *
 * Deny fast, every action, no exceptions. Any thrown error denies (INTERNAL_ERROR): the
 * engine never fails open. Browser facts (does the browser still hold the permission? is the
 * target tab in scope?) are looked up by the caller and passed in, so this stays pure and
 * exhaustively testable.
 */
import {
  REQUIRED_GRADE,
  checkEnvelope,
  type Capability,
  type DenyCode,
  type Grade,
  type Request,
} from '../protocol';
import { isValidHost, matchHost, parseHost } from './hostname';
import { effectiveRule, type BundledPolicy, type EffectiveRule, type LivePolicy, type UserRule } from './site-policy';
import { checkLimit, type LimitAction, type LimitState } from './limits';

/** One app the extension knows, from the bundled registry. */
export interface AppEntry {
  appId: string;
  /** Exact origins, e.g. `https://ext.competer.xyz`. */
  origins: string[];
  /** The most this app may ever ask for. */
  capabilities: Capability[];
}

export interface Session {
  sessionId: string;
  appId: string;
  /** The tab that opened the session (the requesting tab). */
  tabId: number;
  expiresAt: number;
  /** What the user granted this app in the consent window. */
  capabilities: Capability[];
}

export interface UserSettings {
  enabled: boolean;
  /** Exact host patterns the user allowed (mirrors the browser's own permissions). */
  allowedHosts: string[];
  /** The user's own maximum grade across all sites. */
  maxGrade: Grade;
  rules: UserRule[];
}

export interface EvaluateInput {
  now: number;
  raw: unknown;
  sender: { origin: string | undefined; tabId: number | undefined };
  registry: readonly AppEntry[];
  sessions: readonly Session[];
  settings: UserSettings;
  capability: Capability;
  /** The URL of the target tab (or the URL to open, for page.navigate). */
  targetUrl: string;
  /** Looked up by the caller: `browser.permissions.contains` for the target origin. */
  browserHasPermission: boolean;
  /** Looked up by the caller: the target tab is within the user's tab scope. */
  tabInScope: boolean;
  bundled: BundledPolicy;
  live: LivePolicy | null;
  limits: LimitState;
}

export type Decision =
  | { allow: true; request: Request; host: string; rule: EffectiveRule; session: Session }
  | { allow: false; code: DenyCode; detail?: string };

const ACTION: Record<Capability, LimitAction> = {
  'page.read': 'read',
  'page.navigate': 'read',
  'page.fill': 'fill',
  'page.submit': 'submit',
};

const deny = (code: DenyCode, detail?: string): Decision => ({ allow: false, code, detail });

export function evaluate(input: EvaluateInput): Decision {
  try {
    return evaluateUnsafe(input);
  } catch (e) {
    return deny('INTERNAL_ERROR', e instanceof Error ? e.message : String(e));
  }
}

function evaluateUnsafe(i: EvaluateInput): Decision {
  // 1. Kill switch.
  if (i.settings.enabled !== true) return deny('KILL_SWITCH');

  // 2. Envelope shape, version, freshness.
  const env = checkEnvelope(i.raw, i.now);
  if (!env.ok) return deny(env.code);
  const req = env.request;

  // 3. The claimed appId must own the browser-stamped sender origin.
  const app = i.registry.find((a) => a.appId === req.appId);
  if (!app) return deny('APP_UNKNOWN');
  if (!i.sender.origin || !app.origins.includes(i.sender.origin)) return deny('APP_ORIGIN_MISMATCH');

  // 4. A live session, opened by this app, from this very tab.
  const session = i.sessions.find((s) => s.sessionId === req.sessionId);
  if (!session || session.appId !== app.appId) return deny('SESSION_MISSING');
  if (session.expiresAt <= i.now) return deny('SESSION_EXPIRED');
  if (i.sender.tabId === undefined || session.tabId !== i.sender.tabId) return deny('SESSION_WRONG_TAB');

  // 5–6. The registry ceiling AND the user's grant both include the capability.
  if (!app.capabilities.includes(i.capability)) return deny('CAPABILITY_DENIED', 'registry');
  if (!session.capabilities.includes(i.capability)) return deny('CAPABILITY_DENIED', 'user');

  // Target hostname, parsed by the URL parser, never matched as text.
  const host = parseHost(i.targetUrl);
  if (!host || !isValidHost(host)) return deny('BAD_TARGET');

  // 7. Blocked by any layer (hard, bundled, live, user).
  const rule = effectiveRule(host, i.bundled, i.live, i.settings.rules);
  if (rule.blocked) return deny('HOST_BLOCKED', rule.blockedBy ?? undefined);

  // 8. In the user's own allowlist.
  if (!i.settings.allowedHosts.some((p) => matchHost(p, host))) return deny('HOST_DENIED');

  // 9. The browser still holds the permission (the user may have revoked it there).
  if (!i.browserHasPermission) return deny('BROWSER_PERMISSION_MISSING');

  // 10. The target tab is within the user's tab scope.
  if (!i.tabInScope) return deny('TAB_OUT_OF_SCOPE');

  // 11. The grade this action needs is allowed by the site, the user and the release.
  const allowedGrade = Math.min(rule.maxGrade, i.settings.maxGrade);
  if (REQUIRED_GRADE[i.capability] > allowedGrade) return deny('GRADE_TOO_HIGH');

  // 12. Daily cap and spacing.
  const verdict = checkLimit(i.limits, ACTION[i.capability], host, rule, i.now);
  if (!verdict.ok) return deny(verdict.code);

  // 13 (G2 approvals) arrives in R2; page.submit can never pass step 11 in R1.
  return { allow: true, request: req, host, rule, session };
}
