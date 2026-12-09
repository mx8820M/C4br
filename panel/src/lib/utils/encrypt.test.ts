import { describe, it, expect } from 'vitest'
import { createCipheriv, randomBytes } from 'crypto'
import { encrypt, decrypt, safeDecrypt, isLegacyCiphertext } from './encrypt'

/**
 * Reproduces the pre-upgrade (v1) ciphertext format and key derivation exactly:
 * `iv:tag:data` with the key from Buffer.alloc(32, secret, 'utf8').
 *
 * Building it here rather than hardcoding a blob keeps the fixture readable and
 * still exercises the real thing — decrypt() has to recognise the v1 format AND
 * reproduce the old derivation, with no help from encrypt().
 */
function encryptLegacyV1(plaintext: string): string {
  const key = Buffer.alloc(32, process.env.ENCRYPTION_SECRET!, 'utf8')
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const data = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  return [
    iv.toString('base64'),
    cipher.getAuthTag().toString('base64'),
    data.toString('base64'),
  ].join(':')
}

describe('encrypt/decrypt', () => {
  it('round-trips a value back to the original plaintext', () => {
    const secret = 'sk-ant-super-secret-api-key-value'
    const ciphertext = encrypt(secret)
    expect(ciphertext).not.toBe(secret)
    expect(decrypt(ciphertext)).toBe(secret)
  })

  it('produces a different ciphertext each time (random IV)', () => {
    const a = encrypt('same plaintext')
    const b = encrypt('same plaintext')
    expect(a).not.toBe(b)
    expect(decrypt(a)).toBe('same plaintext')
    expect(decrypt(b)).toBe('same plaintext')
  })

  it('rejects a malformed ciphertext', () => {
    expect(() => decrypt('not-a-valid-ciphertext')).toThrow()
  })

  it('writes the versioned v2 format', () => {
    const ciphertext = encrypt('anything')
    expect(ciphertext.startsWith('v2:')).toBe(true)
    expect(ciphertext.split(':')).toHaveLength(4)
    expect(isLegacyCiphertext(ciphertext)).toBe(false)
  })

  it('round-trips unicode and long values', () => {
    const value = '🔐 clé — ключ '.repeat(200)
    expect(decrypt(encrypt(value))).toBe(value)
  })
})

describe('legacy (v1) compatibility', () => {
  // The regression guard that matters: rows written before the HKDF upgrade must
  // keep opening. If this breaks, every existing user's stored keys are orphaned.
  it('still decrypts ciphertext written with the old derivation', () => {
    const plaintext = 'sk-legacy-key-written-before-the-upgrade'
    const legacy = encryptLegacyV1(plaintext)

    expect(isLegacyCiphertext(legacy)).toBe(true)
    expect(legacy.startsWith('v2:')).toBe(false)
    expect(decrypt(legacy)).toBe(plaintext)
  })

  it('upgrades a legacy value to v2 when it is re-encrypted', () => {
    const legacy = encryptLegacyV1('rotate-me')
    const upgraded = encrypt(decrypt(legacy))

    expect(upgraded.startsWith('v2:')).toBe(true)
    expect(decrypt(upgraded)).toBe('rotate-me')
  })
})

describe('safeDecrypt', () => {
  it('returns the plaintext for a valid ciphertext', () => {
    expect(safeDecrypt(encrypt('hello'))).toBe('hello')
  })

  it('returns null instead of throwing on absent or malformed input', () => {
    expect(safeDecrypt(null)).toBeNull()
    expect(safeDecrypt(undefined)).toBeNull()
    expect(safeDecrypt('')).toBeNull()
    expect(safeDecrypt('garbage')).toBeNull()
    expect(safeDecrypt('v2:a:b:c')).toBeNull()
  })

  it('returns null for a value sealed under a different secret', () => {
    // Tamper with the auth tag — equivalent to a wrong-key/rotated-secret read.
    const [prefix, iv, , data] = encrypt('secret').split(':')
    const wrongTag = randomBytes(16).toString('base64')
    expect(safeDecrypt([prefix, iv, wrongTag, data].join(':'))).toBeNull()
  })
})
