import { describe, expect, it } from 'vitest'
import { competerAuthPage, competerLoginUrl, competerUrl, publicUrl } from './competer'

describe('competerUrl', () => {
  it('reads a base URL without a trailing slash', () => {
    expect(competerUrl(' https://app.competer.xyz/ ')).toBe('https://app.competer.xyz')
  })
  it('is null when unset or not a URL, so CompeteR-TG uses its own login', () => {
    expect(competerUrl(undefined)).toBeNull()
    expect(competerUrl('')).toBeNull()
    expect(competerUrl('app.competer.xyz')).toBeNull()
  })
})

describe('module-mode redirects', () => {
  const base = 'https://app.competer.xyz'
  it('sends sign-in to CompeteR-2 with an encoded return address', () => {
    expect(competerLoginUrl(base, 'https://tg.competer.xyz/groups?x=1'))
      .toBe('https://app.competer.xyz/login?next=https%3A%2F%2Ftg.competer.xyz%2Fgroups%3Fx%3D1')
  })
  it('maps this app’s auth pages to CompeteR-2’s', () => {
    expect(competerAuthPage(base, '/login', 'https://tg.competer.xyz/dashboard'))
      .toBe('https://app.competer.xyz/login?next=https%3A%2F%2Ftg.competer.xyz%2Fdashboard')
    expect(competerAuthPage(base, '/register', 'x')).toBe('https://app.competer.xyz/register')
    expect(competerAuthPage(base, '/reset-password', 'x')).toBe('https://app.competer.xyz/reset-password')
    expect(competerAuthPage(base, '/groups', 'x')).toBeNull()
  })
  it('builds the return address from the public app URL, not the container’s', () => {
    expect(publicUrl('/groups', 'http://0.0.0.0:3000', 'https://tg.competer.xyz/')).toBe('https://tg.competer.xyz/groups')
    expect(publicUrl('/groups', 'http://localhost:3000', '')).toBe('http://localhost:3000/groups')
  })
})
