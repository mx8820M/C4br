import { defineConfig } from 'wxt';

/**
 * C4br manifest. No `host_permissions` at all: every site is requested one hostname
 * at a time through `optional_host_permissions` (docs/PLAN.md, "Install experience").
 */
export default defineConfig({
  manifestVersion: 3,
  // Reviewers must be able to read the Firefox build (docs/PUBLISHING.md).
  vite: () => ({ build: { minify: false } }),
  manifest: ({ browser, mode }) => ({
    name: 'C4br',
    description:
      'Helps you publish your own content on websites you choose: it fills in drafts you approved in CompeteR, only on sites you allow, and shows you everything it did.',
    permissions: ['storage', 'scripting', 'tabs', 'alarms'],
    optional_host_permissions: ['https://*/*'],
    // Development builds only: the panel on http://localhost:3000 and the e2e test sites are
    // granted at install, so automated tests need no prompt. Never in a store build.
    ...(mode === 'development' ? { host_permissions: ['http://localhost/*', 'https://*.c4br-e2e.test/*'] } : {}),
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'c4br@competer.xyz',
              strict_min_version: '140.0',
              data_collection_permissions: {
                required: ['none'],
                optional: ['websiteContent'],
              },
            },
          },
        }
      : {}),
  }),
});
