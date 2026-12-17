/**
 * The wire protocol between a web app (through the gateway) and the background.
 *
 * A LEAF module: it imports nothing from the rest of the extension, so both sides build
 * against one fixed contract. Every field arriving from a page is attacker-controlled,
 * so everything is validated with zod and bounded in size (docs/PLAN.md, Wire protocol).
 */
import { z } from 'zod';

export const CHANNEL = 'c4br.v1' as const;
export const PROTOCOL_VERSION = 1 as const;

/** Messages older or newer than this are rejected (clock skew allowance). */
export const MAX_SKEW_MS = 30_000;

export const CAPABILITIES = ['page.read', 'page.fill', 'page.submit', 'page.navigate'] as const;
export type Capability = (typeof CAPABILITIES)[number];

/** G0 read · G1 prefill (the user clicks Post) · G2 approved send. */
export type Grade = 0 | 1 | 2;

/** The highest grade this release can ever use. R1 ships G0 and G1 only. */
export const RELEASE_MAX_GRADE: Grade = 1;

/** The grade an action needs. */
export const REQUIRED_GRADE: Record<Capability, Grade> = {
  'page.read': 0,
  'page.navigate': 0,
  'page.fill': 1,
  'page.submit': 2,
};

const id = z.string().min(1).max(128);

export const EnvelopeSchema = z.object({
  channel: z.literal(CHANNEL),
  v: z.literal(PROTOCOL_VERSION),
  msgId: id,
  ts: z.number().int().nonnegative(),
});
export type Envelope = z.infer<typeof EnvelopeSchema>;

export const RequestSchema = EnvelopeSchema.extend({
  dir: z.literal('p2e'),
  kind: z.string().min(1).max(64),
  /** CLAIMED by the page. Only trusted after it matches the browser-stamped sender origin. */
  appId: id,
  sessionId: id.optional(),
  nonce: id,
  payload: z.unknown(),
});
export type Request = z.infer<typeof RequestSchema>;

export const FIELD_KINDS = ['textarea', 'text', 'contenteditable', 'select'] as const;
export const MAX_CHARS_SOURCES = ['attr', 'counter', 'describedby', 'label', 'adapter'] as const;

export const DetectedFieldSchema = z.object({
  /** Opaque handle minted by an adapter. NEVER a CSS selector. */
  fieldKey: id,
  label: z.string().max(500),
  kind: z.enum(FIELD_KINDS),
  required: z.boolean(),
  maxChars: z.number().int().positive().nullable(),
  maxWords: z.number().int().positive().nullable(),
  maxCharsSource: z.enum(MAX_CHARS_SOURCES).nullable(),
});
export type DetectedField = z.infer<typeof DetectedFieldSchema>;

/**
 * What a discussion page shows about itself (0.2.0, `readSignals`): numbers and yes/no only, no
 * text and no names. Sent with `page.read`'s `context`, so it needs the same data permission.
 * Every field may be null: an adapter reports only what its page shows. Bounded, so a hostile page
 * cannot make the reply large.
 */
export const PageSignalsSchema = z.object({
  postedAt: z.string().datetime({ offset: true }).max(40).nullable(),
  comments: z.number().int().min(0).max(10_000_000).nullable(),
  score: z.number().int().min(-10_000_000).max(10_000_000).nullable(),
  locked: z.boolean().nullable(),
  archived: z.boolean().nullable(),
  replyBox: z.boolean().nullable(),
  authorIsModerator: z.boolean().nullable(),
}).strict();
export type PageSignals = z.infer<typeof PageSignalsSchema>;

/** Every way a request can be refused. Codes are stable: the audit log and the apps use them. */
export const DENY_CODES = [
  'KILL_SWITCH',
  'BAD_ENVELOPE',
  'STALE',
  'APP_UNKNOWN',
  'APP_ORIGIN_MISMATCH',
  'SESSION_MISSING',
  'SESSION_EXPIRED',
  'SESSION_WRONG_TAB',
  'CAPABILITY_DENIED',
  'BAD_TARGET',
  'HOST_BLOCKED',
  'HOST_DENIED',
  'BROWSER_PERMISSION_MISSING',
  'TAB_OUT_OF_SCOPE',
  'GRADE_TOO_HIGH',
  'LIMIT_EXCEEDED',
  'COOLDOWN',
  'APPROVAL_INVALID',
  'CONSENT_DENIED',
  'NOT_AVAILABLE',
  'INTERNAL_ERROR',
] as const;
export type DenyCode = (typeof DENY_CODES)[number];

/** Parse an envelope and check it is fresh. Never throws. */
export function checkEnvelope(
  raw: unknown,
  now: number,
): { ok: true; request: Request } | { ok: false; code: 'BAD_ENVELOPE' | 'STALE' } {
  const parsed = RequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'BAD_ENVELOPE' };
  if (Math.abs(now - parsed.data.ts) > MAX_SKEW_MS) return { ok: false, code: 'STALE' };
  return { ok: true, request: parsed.data };
}

/** Handshake and housekeeping kinds, handled before the permission checklist. */
export const CONTROL_KINDS = ['hello', 'session.open', 'session.status', 'session.close', 'host.request', 'data.request', 'rules.set', 'activity.get'] as const;

/** How many hostnames one host.request may ask for (restoring saved sites asks for several at once). */
export const MAX_HOSTS_PER_REQUEST = 20;

/** Boxes one `page.fill` may fill for one item (title, body, tags, links…); it counts as one fill. */
export const MAX_FILLS = 10;
export type ControlKind = (typeof CONTROL_KINDS)[number];

/** The reply the gateway posts back to the page. */
export type Reply =
  | { channel: typeof CHANNEL; v: 1; dir: 'e2p'; replyTo: string; ok: true; result: unknown; auditId?: string }
  | { channel: typeof CHANNEL; v: 1; dir: 'e2p'; replyTo: string; ok: false; code: DenyCode; detail?: string };

/** Unsolicited events (e.g. a consent decision), pushed from the background to the page. */
export interface PushEvent {
  channel: typeof CHANNEL;
  v: 1;
  dir: 'e2p';
  event: 'ready' | 'consent.decided';
  data: unknown;
}

export const ok = (replyTo: string, result: unknown, auditId?: string): Reply => ({
  channel: CHANNEL, v: 1, dir: 'e2p', replyTo, ok: true, result, ...(auditId ? { auditId } : {}),
});
export const fail = (replyTo: string, code: DenyCode, detail?: string): Reply => ({
  channel: CHANNEL, v: 1, dir: 'e2p', replyTo, ok: false, code, ...(detail ? { detail } : {}),
});
