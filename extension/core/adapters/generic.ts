import type { Adapter } from './types';

/** The fallback for any allowed page: the generic scan does all the work. */
export const generic: Adapter = {
  id: 'generic',
  version: 1,
  hosts: [],
  readContext({ doc }) {
    const main = doc.querySelector('article, main, [role="main"]') ?? doc.body;
    const title = doc.querySelector('h1')?.textContent ?? doc.title;
    return { title: title.trim(), text: (main as HTMLElement).innerText ?? main.textContent ?? '' };
  },
};
