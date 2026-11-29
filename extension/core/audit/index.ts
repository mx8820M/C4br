/**
 * The audit log: a capped ring buffer of everything the extension decided and did.
 * It converts "I think the extension did something" into "here is exactly what it did,
 * when, and on which host" (docs/THREAT-MODEL.md §3).
 */
export const AUDIT_CAP = 500;

export interface AuditEntry {
  id: string;
  at: number;
  appId: string | null;
  origin: string | null;
  kind: string;
  host: string | null;
  outcome: 'allowed' | 'denied' | 'done' | 'failed';
  code?: string;
  detail?: string;
}

export function appendAudit(log: readonly AuditEntry[], entry: AuditEntry, cap: number = AUDIT_CAP): AuditEntry[] {
  const next = [...log, entry];
  return next.length > cap ? next.slice(next.length - cap) : next;
}

let counter = 0;
/** A short unique id. Not security-relevant. */
export function newId(prefix: string, now: number = Date.now()): string {
  counter = (counter + 1) % 1_000_000;
  const rand = Math.floor(Math.random() * 1e9).toString(36);
  return `${prefix}_${now.toString(36)}${counter.toString(36)}${rand}`;
}
