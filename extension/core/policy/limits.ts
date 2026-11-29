/**
 * Per-hostname quotas (docs/PLAN.md, Quotas). Pure functions over a plain state object, so
 * they are testable and survive the MV3 service worker being killed (the caller stores the
 * state in browser.storage).
 *
 * - Window keys are DERIVED from the clock, never reset by a timer: a new day simply has a
 *   new key and the old counter stops mattering.
 * - Counters increment on SUCCESS (commit); the spacing stamp is set on ATTEMPT, so failures
 *   cannot be retried for free in a tight loop.
 */
import type { Limits } from './site-policy';

export const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;
/** Runaway guard for page reads (docs/PLAN.md, Quotas). */
export const READS_PER_HOUR = 120;

export interface LimitState {
  /** `${action}|${host}|${windowStart}` → count of successful actions in that window. */
  counts: Record<string, number>;
  /** `${action}|${host}` → time of the last attempt (ms). */
  lastAttempt: Record<string, number>;
}

export type LimitAction = 'read' | 'fill' | 'submit';

export const emptyLimitState = (): LimitState => ({ counts: {}, lastAttempt: {} });

export function windowStart(now: number, windowMs: number = DAY_MS): number {
  return Math.floor(now / windowMs) * windowMs;
}

const countKey = (action: LimitAction, host: string, now: number) =>
  `${action}|${host}|${windowStart(now, action === 'read' ? HOUR_MS : DAY_MS)}`;
const attemptKey = (action: LimitAction, host: string) => `${action}|${host}`;

export type LimitVerdict =
  | { ok: true }
  | { ok: false; code: 'LIMIT_EXCEEDED'; used: number; cap: number }
  | { ok: false; code: 'COOLDOWN'; retryInMs: number };

/**
 * Reads: at most READS_PER_HOUR per host, no spacing. Fills and submits: the site's daily
 * cap and minimum spacing.
 */
export function checkLimit(state: LimitState, action: LimitAction, host: string, limits: Limits, now: number): LimitVerdict {
  if (action === 'read') {
    const used = state.counts[countKey('read', host, now)] ?? 0;
    return used >= READS_PER_HOUR ? { ok: false, code: 'LIMIT_EXCEEDED', used, cap: READS_PER_HOUR } : { ok: true };
  }
  const used = state.counts[countKey(action, host, now)] ?? 0;
  if (used >= limits.dailyCap) return { ok: false, code: 'LIMIT_EXCEEDED', used, cap: limits.dailyCap };
  const last = state.lastAttempt[attemptKey(action, host)];
  if (last !== undefined) {
    const wait = last + limits.minSpacingSeconds * 1000 - now;
    if (wait > 0) return { ok: false, code: 'COOLDOWN', retryInMs: wait };
  }
  return { ok: true };
}

/** Stamp an attempt (call before executing). Returns a new state. */
export function stampAttempt(state: LimitState, action: LimitAction, host: string, now: number): LimitState {
  if (action === 'read') return state;
  return { ...state, lastAttempt: { ...state.lastAttempt, [attemptKey(action, host)]: now } };
}

/** Count a success (call after executing). Returns a new state. */
export function commitSuccess(state: LimitState, action: LimitAction, host: string, now: number): LimitState {
  const key = countKey(action, host, now);
  return { ...state, counts: { ...state.counts, [key]: (state.counts[key] ?? 0) + 1 } };
}

/** Drop counters from windows that ended before `now - keepMs`, so storage stays small. */
export function pruneLimitState(state: LimitState, now: number, keepMs: number = 2 * DAY_MS): LimitState {
  const cutoff = windowStart(now) - keepMs;
  const counts: Record<string, number> = {};
  for (const [k, v] of Object.entries(state.counts)) {
    const start = Number(k.slice(k.lastIndexOf('|') + 1));
    if (start >= cutoff) counts[k] = v;
  }
  return { ...state, counts };
}
