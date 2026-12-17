/**
 * The adapter contract (docs/PLAN.md, Adapter contract). An adapter knows one site, or one
 * kind of forum software: where its boxes are, what its rules say, and limits it declares.
 * Adapters are kept thin: stable facts only; the generic detection finds the boxes.
 */
import type { Limit } from '../agent/limits';
import type { PageSignals } from '../protocol';

export interface PageMeta {
  title: string;
  /** Subreddit, forum or community name, when known. */
  community: string | null;
  /** Path only, never the query string (it can carry tokens). */
  path: string;
}

export interface Rules {
  text: string;
  source: 'page' | 'api' | 'link';
  url?: string;
}

export interface AdapterContext {
  doc: Document;
  url: URL;
  fetch: typeof fetch;
}

export interface Adapter {
  readonly id: string;
  readonly version: number;
  /** Matched against the parsed hostname. Empty for detector-only adapters. */
  readonly hosts: readonly string[];
  /** For forum software that runs on any hostname (Discourse). */
  detect?(doc: Document): boolean;
  readMeta?(ctx: AdapterContext): Partial<PageMeta>;
  readRules?(ctx: AdapterContext): Promise<Rules | null>;
  /** Extra boxes the generic scan would miss, or a root to scan instead of the whole page. */
  fieldRoot?(ctx: AdapterContext): Element | null;
  /** A declared limit for a box, used only when the page shows none. */
  declaredLimit?(el: Element, ctx: AdapterContext): Partial<Limit> | null;
  /** The thread being answered (P2): title and main text. */
  readContext?(ctx: AdapterContext): { title: string; text: string } | null;
  /**
   * Facts about the discussion (0.2.0): when it was posted, how many comments, its score, locked
   * or archived. Read only with `context`. Without one, the generic reader looks for a date.
   */
  readSignals?(ctx: AdapterContext): Promise<Partial<PageSignals> | null>;
}
