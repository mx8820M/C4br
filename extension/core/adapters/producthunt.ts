import type { Adapter } from './types';

/** Product Hunt: comments and discussions only. C4br never asks anyone for votes. */
export const producthunt: Adapter = {
  id: 'producthunt',
  version: 1,
  hosts: ['www.producthunt.com'],
  async readRules() {
    return { text: 'Comments and discussions only. Never ask for upvotes: Product Hunt forbids vote requests.', source: 'link', url: 'https://www.producthunt.com/community-guidelines' };
  },
};
