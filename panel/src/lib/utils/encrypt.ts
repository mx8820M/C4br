// Copied from CompeteR-TG src/lib/utils/encrypt.ts (itself CompeteR-2's). Same ENCRYPTION_SECRET as CompeteR-2:
// the panel only DECRYPTS the shared profiles' AI keys; it never writes one.
// AES-256-GCM encryption for storing sensitive user data at rest.
// Uses Node.js crypto module (server-side only).
//
// Protects, in the `profiles` table: LLM API keys (claude/openai/deepseek),
// the Apify API key, and the Telegram bot token.
//
// ── Ciphertext formats ───────────────────────────────────────────────────────
//   v2 (current):  "v2:<iv>:<tag>:<ciphertext>"   key = HKDF-SHA256(secret)
//   v1 (legacy):      "<iv>:<tag>:<ciphertext>"   key = Buffer.alloc(32, secret)
//
// v1 is decrypt-only. Its derivation was flawed: Buffer.alloc repeats a short
// fill string cyclically (so a 16-char secret gave 16 bytes of entropy smeared
// over 32) and silently truncates anything past 32 bytes (so the tail of a long
// secret was ignored entirely). v2 runs the secret through a real KDF, so its
// full length and entropy contribute regardless of encoding.
//
// Both formats are unambiguous to tell apart: a v1 ciphertext begins with the
// base64 of a 12-byte IV, which is always exactly 16 characters, so its first
// segment can never equal the literal "v2".
//
// ⚠️  Rotating ENCRYPTION_SECRET orphans every existing value in BOTH formats —
//     AES-GCM authentication fails and decryption throws. See DEPLOYMENT.md.

import { createCipheriv, createDecipheriv, randomBytes, hkdfSync } from 'crypto'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12   // 96-bit IV for GCM
const KEY_LENGTH = 32  // 256-bit key

const V2_PREFIX = 'v2'
const HKDF_SALT = 'competer.encryption.v2'
const HKDF_INFO = 'aes-256-gcm-key'

/** Shorter than this and the secret is too weak to be worth deriving from. */
export const MIN_SECRET_LENGTH = 32

function readSecret(): string {
  const secret = process.env.ENCRYPTION_SECRET
  if (!secret) {
    throw new Error(
      'ENCRYPTION_SECRET is not set. Generate one with `openssl rand -base64 32` ' +
      'and set it at runtime (docker run --env-file / compose env_file). See DEPLOYMENT.md.'
    )
  }
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `ENCRYPTION_SECRET is too short (${secret.length} chars, minimum ${MIN_SECRET_LENGTH}). ` +
      'Generate one with `openssl rand -base64 32`.'
    )
  }
  return secret
}

/** Current derivation. The whole secret contributes — no padding, no truncation. */
function getKeyV2(): Buffer {
  return Buffer.from(hkdfSync('sha256', readSecret(), HKDF_SALT, HKDF_INFO, KEY_LENGTH))
}

/** Legacy derivation — decrypt-only, kept so pre-upgrade rows still open. */
function getKeyV1(): Buffer {
  return Buffer.alloc(KEY_LENGTH, readSecret(), 'utf8')
}

export function encrypt(plaintext: string): string {
  const key = getKeyV2()
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, key, iv)

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ])
  const tag = cipher.getAuthTag()

  return [
    V2_PREFIX,
    iv.toString('base64'),
    tag.toString('base64'),
    encrypted.toString('base64'),
  ].join(':')
}

export function decrypt(ciphertext: string): string {
  const parts = ciphertext.split(':')

  let key: Buffer
  let ivB64: string, tagB64: string, dataB64: string

  if (parts.length === 4 && parts[0] === V2_PREFIX) {
    ;[, ivB64, tagB64, dataB64] = parts
    key = getKeyV2()
  } else if (parts.length === 3) {
    ;[ivB64, tagB64, dataB64] = parts
    key = getKeyV1()
  } else {
    throw new Error('Invalid ciphertext format')
  }

  if (!ivB64 || !tagB64 || !dataB64) throw new Error('Invalid ciphertext format')

  const iv = Buffer.from(ivB64, 'base64')
  const tag = Buffer.from(tagB64, 'base64')
  const data = Buffer.from(dataB64, 'base64')

  const decipher = createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(tag)

  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
}

/**
 * Decrypt without throwing. Returns null when the value is absent, malformed, or
 * was sealed under a different ENCRYPTION_SECRET.
 *
 * Use this at call sites where a stale ciphertext should degrade to "no key set"
 * instead of 500-ing the request — which is every call site that reads a user's
 * stored key. Reserve bare decrypt() for paths that genuinely cannot continue.
 */
export function safeDecrypt(ciphertext: string | null | undefined): string | null {
  if (!ciphertext) return null
  try {
    return decrypt(ciphertext)
  } catch {
    return null
  }
}

/**
 * True when the stored value is still in the legacy v1 format. Any write through
 * encrypt() upgrades it, so this is only useful for reporting/telemetry.
 */
export function isLegacyCiphertext(ciphertext: string): boolean {
  const parts = ciphertext.split(':')
  return parts.length === 3
}
