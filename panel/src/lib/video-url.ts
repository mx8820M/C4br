/**
 * C4vid at video.competer.xyz: AI characters and short videos for Instagram
 * (mx8820M/C4vid). CompeteR only links to it, from the app switch.
 *
 * Build-time (NEXT_PUBLIC_): baked into the image, so the variable is read by its
 * literal name for Next to inline it.
 */

/** C4vid's base URL without a trailing slash, or null until it is configured. */
export function videoUrl(raw: string | undefined = process.env.NEXT_PUBLIC_VIDEO_URL): string | null {
  const v = raw?.trim().replace(/\/+$/, '')
  return v && /^https?:\/\/[^/\s]+/i.test(v) ? v : null
}
