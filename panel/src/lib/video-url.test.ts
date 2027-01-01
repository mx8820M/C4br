import { describe, expect, it } from 'vitest'
import { videoUrl } from './video-url'

describe('videoUrl', () => {
  it('returns the base URL without trailing slashes', () => {
    expect(videoUrl('https://video.competer.xyz/')).toBe('https://video.competer.xyz')
  })
  it('is null until it is set to an http(s) URL, so the icon stays hidden', () => {
    for (const v of [undefined, '', '   ', 'video.competer.xyz', 'javascript:alert(1)']) expect(videoUrl(v)).toBeNull()
  })
})
