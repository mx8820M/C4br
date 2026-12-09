import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    // A test-only secret for the copied encrypt/decrypt helper (never a real one).
    env: { ENCRYPTION_SECRET: 'test-encryption-secret-0123456789-abcdef' }, environment: 'node', include: ['src/**/*.test.ts'] },
})
