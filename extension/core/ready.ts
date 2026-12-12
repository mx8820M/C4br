/**
 * "Ready to post" (0.1.1): how many approved items wait in the user's CompeteR panel, for the
 * toolbar badge and the popup's list.
 *
 * - Fetched from the panel only (`READY_PATH`), every 15 minutes and when the popup opens, and
 *   only while the browser holds permission for the panel's origin (the user connected it).
 * - It is read-only: the extension sends nothing but the request with the shared login cookie.
 * - Each item is an id, a short title and a hostname; the text itself never comes here.
 * - Signed out, invalid data or any error clears the list, so a stale count is never shown.
 *
 * The shape is mirrored by the panel's `toReady` (panel/src/lib/actions/ready.ts).
 */
import { z } from 'zod';
import type { Store } from './storage/store';

export const READY_PATH = '/api/ext/ready';
export const READY_ALARM = 'c4br-ready';
export const READY_INTERVAL_MINUTES = 15;

export const ReadySchema = z
  .object({
    count: z.number().int().min(0).max(100_000),
    items: z
      .array(z.object({ id: z.string().uuid(), title: z.string().max(80), host: z.string().min(1).max(253) }).strict())
      .max(20),
  })
  .strict();
export type Ready = z.infer<typeof ReadySchema>;
export interface ReadyState extends Ready { fetchedAt: number }

export interface ReadyDeps {
  now(): number;
  store: Store;
  /** The panel origin, e.g. https://ext.competer.xyz. */
  origin: string;
  hasPermission(originPattern: string): Promise<boolean>;
  /** GET with the login cookie; resolves to the HTTP status and the parsed body (null if none). */
  fetchJson(url: string): Promise<{ status: number; body: unknown }>;
  setBadge(text: string): Promise<void>;
}

export type ReadyResult =
  | { status: 'ok'; count: number }
  | { status: 'cleared'; reason: 'no_permission' | 'signed_out' | 'invalid' | 'error' };

/** The badge text: empty at 0, "99+" above 99. */
export const badgeText = (count: number): string => (count <= 0 ? '' : count > 99 ? '99+' : String(count));

export async function refreshReady(deps: ReadyDeps): Promise<ReadyResult> {
  let next: ReadyState | null = null;
  let result: ReadyResult;
  if (!(await deps.hasPermission(`${deps.origin}/*`))) {
    result = { status: 'cleared', reason: 'no_permission' };
  } else {
    try {
      const res = await deps.fetchJson(`${deps.origin}${READY_PATH}`);
      const parsed = res.status === 200 ? ReadySchema.safeParse(res.body) : null;
      if (res.status === 401 || res.status === 403) result = { status: 'cleared', reason: 'signed_out' };
      else if (!parsed?.success) result = { status: 'cleared', reason: 'invalid' };
      else {
        next = { ...parsed.data, fetchedAt: deps.now() };
        result = { status: 'ok', count: next.count };
      }
    } catch {
      result = { status: 'cleared', reason: 'error' };
    }
  }
  await deps.store.update((s) => ({ state: { ...s, ready: next }, result: undefined }));
  await deps.setBadge(badgeText(next?.count ?? 0)).catch(() => undefined);
  return result;
}
