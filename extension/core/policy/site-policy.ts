/**
 * Site policy: the per-hostname rules the extension follows (docs/PLAN.md, Site policy C9).
 *
 *   bundled  — ships with each release, reviewed in the public repo. It is the CEILING.
 *   live     — fetched from ext.competer.xyz. It may only block, lower a value, or recommend.
 *   user     — the user's own stricter settings.
 *
 * Effective = the strictest value over every layer (lower grade and cap, longer spacing);
 * blocked if ANY layer blocks. A live value looser than the ceiling is ignored and
 * reported, never applied. No code path in this file can relax a value.
 */
import { z } from 'zod';
import { RELEASE_MAX_GRADE, type Grade } from '../protocol';
import { allMatching, isValidPattern, mostSpecific } from './hostname';
import { isHardBlocked } from './blocklist';

const pattern = z.string().max(253).refine(isValidPattern, 'invalid host pattern');
const grade = z.union([z.literal(0), z.literal(1), z.literal(2)]);
const cap = z.number().int().min(0).max(10_000);
const spacing = z.number().int().min(0).max(86_400);
const note = z.string().max(1000).optional();

export const LimitsSchema = z.object({
  maxGrade: grade,
  dailyCap: cap,
  minSpacingSeconds: spacing,
});
export type Limits = z.infer<typeof LimitsSchema>;

export const BundledRuleSchema = LimitsSchema.extend({
  host: pattern,
  blocked: z.boolean().optional(),
  note,
});

export const BundledPolicySchema = z.object({
  version: z.number().int().positive(),
  /** Applies to any allowed hostname without its own rule. */
  defaults: LimitsSchema,
  rules: z.array(BundledRuleSchema).max(5000),
});
export type BundledPolicy = z.infer<typeof BundledPolicySchema>;

export const LiveRuleSchema = z.object({
  host: pattern,
  blocked: z.boolean().optional(),
  maxGrade: grade.optional(),
  dailyCap: cap.optional(),
  minSpacingSeconds: spacing.optional(),
  note,
});
export type LiveRule = z.infer<typeof LiveRuleSchema>;

export const RecommendationSchema = z.object({
  host: pattern,
  name: z.string().min(1).max(200),
  kind: z.enum(['community', 'forum', 'directory', 'other']),
  note,
});
export type Recommendation = z.infer<typeof RecommendationSchema>;

export const LivePolicySchema = z.object({
  version: z.number().int().positive(),
  issuedAt: z.string().datetime(),
  rules: z.array(LiveRuleSchema).max(5000),
  /** Suggestions only: a recommendation grants nothing; the user still allows the hostname. */
  recommended: z.array(RecommendationSchema).max(5000),
});
export type LivePolicy = z.infer<typeof LivePolicySchema>;

export const UserRuleSchema = LiveRuleSchema;
export type UserRule = LiveRule;

export interface Ignored {
  host: string;
  field: 'maxGrade' | 'dailyCap' | 'minSpacingSeconds' | 'blocked';
  reason: 'above_ceiling' | 'cannot_unblock';
  value: number | boolean;
}

export interface EffectiveRule extends Limits {
  blocked: boolean;
  /** Which layer blocked it, for the UI and the audit log. */
  blockedBy: 'hard' | 'bundled' | 'live' | 'user' | null;
  /** Live values that tried to loosen the ceiling and were ignored. */
  ignored: Ignored[];
}

const LIMIT_FIELDS = ['maxGrade', 'dailyCap', 'minSpacingSeconds'] as const;
type LimitField = (typeof LIMIT_FIELDS)[number];

/**
 * Is `value` at least as strict as `than` for this field?
 * A lower grade or cap is stricter; a LONGER spacing is stricter.
 */
function isStricterOrEqual(field: LimitField, value: number, than: number): boolean {
  return field === 'minSpacingSeconds' ? value >= than : value <= than;
}

/** The stricter of two values for this field. */
function stricter(field: LimitField, a: number, b: number): number {
  return field === 'minSpacingSeconds' ? Math.max(a, b) : Math.min(a, b);
}

/**
 * Apply a tighten-only layer. A value looser than the ceiling is never applied; when
 * `ignored` is given it is reported there (live layer), otherwise silently dropped.
 */
function tighten(current: Limits, rules: readonly LiveRule[], ceiling: Limits, ignored: Ignored[] | null): Limits {
  const out: Limits = { ...current };
  for (const rule of rules) {
    for (const field of LIMIT_FIELDS) {
      const value = rule[field];
      if (value === undefined) continue;
      if (!isStricterOrEqual(field, value, ceiling[field])) {
        ignored?.push({ host: rule.host, field, reason: 'above_ceiling', value });
        continue;
      }
      (out as Record<LimitField, number>)[field] = stricter(field, out[field], value);
    }
  }
  return out;
}

/** The effective rule for an already-parsed hostname. Never loosens the ceiling. */
export function effectiveRule(
  host: string,
  bundled: BundledPolicy,
  live: LivePolicy | null,
  user: readonly UserRule[] = [],
): EffectiveRule {
  const ignored: Ignored[] = [];
  const bundledRule = mostSpecific(bundled.rules, host);
  const base: Limits = bundledRule
    ? { maxGrade: bundledRule.maxGrade, dailyCap: bundledRule.dailyCap, minSpacingSeconds: bundledRule.minSpacingSeconds }
    : { ...bundled.defaults };
  // The release itself is a ceiling too (R1 never goes above G1).
  const ceiling: Limits = { ...base, maxGrade: Math.min(base.maxGrade, RELEASE_MAX_GRADE) as Grade };

  const liveRules = live ? allMatching(live.rules, host) : [];
  const userRules = allMatching(user, host);
  let limits = tighten(ceiling, liveRules, ceiling, ignored);
  limits = tighten(limits, userRules, ceiling, null);

  let blockedBy: EffectiveRule['blockedBy'] = null;
  if (isHardBlocked(host)) blockedBy = 'hard';
  else if (allMatching(bundled.rules, host).some((r) => r.blocked)) blockedBy = 'bundled';
  else if (liveRules.some((r) => r.blocked)) blockedBy = 'live';
  else if (userRules.some((r) => r.blocked)) blockedBy = 'user';

  if (blockedBy === 'hard' || blockedBy === 'bundled') {
    for (const r of liveRules) {
      if (r.blocked === false) ignored.push({ host: r.host, field: 'blocked', reason: 'cannot_unblock', value: false });
    }
  }

  return { ...limits, blocked: blockedBy !== null, blockedBy, ignored };
}

/** Parse a fetched live policy. Invalid data is rejected whole, never partially applied. */
export function parseLivePolicy(raw: unknown): LivePolicy | null {
  const parsed = LivePolicySchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
