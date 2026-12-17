/**
 * Discussion signals (0.2.0): when a thread was posted, its comments and score, and whether it can
 * still be answered. Read only when the app asked for the thread (`include: ['context']`), so the
 * same consent covers it. Only numbers and yes/no leave the page; anything that fails the schema
 * is dropped, and any error means "no signals", never a failed read.
 */
import { PageSignalsSchema, type DetectedField, type PageSignals } from '../protocol';
import type { Adapter, AdapterContext } from '../adapters/types';

export const SIGNALS_TIMEOUT_MS = 4_000;

const EMPTY: PageSignals = { postedAt: null, comments: null, score: null, locked: null, archived: null, replyBox: null, authorIsModerator: null };

/** A date the page itself declares: the article's published time, else the first <time datetime> in the main content. */
export async function genericSignals({ doc }: AdapterContext): Promise<Partial<PageSignals> | null> {
  const meta = doc.querySelector('meta[property="article:published_time"]')?.getAttribute('content');
  const main = doc.querySelector('article, main, [role="main"]') ?? doc.body;
  const time = main?.querySelector('time[datetime]')?.getAttribute('datetime');
  const postedAt = toIso(meta ?? time ?? null);
  return postedAt ? { postedAt } : null;
}

/** An ISO time with an offset, or null. Unix seconds are accepted too (APIs use them). */
export function toIso(v: string | number | null | undefined): string | null {
  if (v === null || v === undefined || v === '') return null;
  const d = typeof v === 'number' ? new Date(v * 1000) : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** A count from the page: an integer, or null. */
export function toCount(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? Math.trunc(n) : null;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

export async function readSignals(adapter: Adapter, ctx: AdapterContext, fields: readonly DetectedField[]): Promise<PageSignals | null> {
  let raw: Partial<PageSignals> | null = null;
  try {
    raw = await withTimeout((adapter.readSignals ?? genericSignals)(ctx), SIGNALS_TIMEOUT_MS);
  } catch {
    raw = null;
  }
  // A box to write in is a reply box; no box may only mean the page is still loading: unknown.
  const box = fields.some((f) => f.kind === 'textarea' || f.kind === 'contenteditable') ? true : null;
  const parsed = PageSignalsSchema.safeParse({ ...EMPTY, ...(raw ?? {}), replyBox: raw?.replyBox ?? box });
  if (!parsed.success) return null;
  return Object.values(parsed.data).some((v) => v !== null) ? parsed.data : null;
}
