'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { C4brClient, type Hello } from './client'

export type ExtensionState =
  | { status: 'checking' }
  | { status: 'missing' }
  | { status: 'off'; hello: Hello }
  | { status: 'ready'; hello: Hello }

/**
 * The extension as seen from this page: missing (not installed, or this site not connected in
 * its popup), turned off (kill switch), or ready, with or without a session.
 */
export function useExtension() {
  const client = useRef<C4brClient | null>(null)
  const [state, setState] = useState<ExtensionState>({ status: 'checking' })
  const [connecting, setConnecting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const c = client.current
    if (!c) return
    const r = await c.hello()
    if (!r.ok || !r.result) setState({ status: 'missing' })
    else setState({ status: r.result.enabled ? 'ready' : 'off', hello: r.result })
  }, [])

  useEffect(() => {
    const c = new C4brClient()
    client.current = c
    const off = c.onEvent((e) => {
      if (e.event === 'ready' || e.event === 'consent.decided') void refresh()
    })
    void refresh()
    return () => { off(); c.dispose(); client.current = null }
  }, [refresh])

  /** Ask the extension for a session: it opens its own consent window. */
  const connect = useCallback(async () => {
    const c = client.current
    if (!c) return
    setConnecting(true)
    setMessage(null)
    const r = await c.send<{ status: string; consentId?: string }>('session.open', { capabilities: ['page.read', 'page.fill', 'page.navigate'] })
    setConnecting(false)
    if (r.ok) setMessage('Confirm in the C4br window that just opened.')
    else setMessage(r.code === 'LIMIT_EXCEEDED' ? 'There are already open requests: answer them in the C4br windows first.' : `Could not connect (${r.code}).`)
  }, [])

  return { state, refresh, connect, connecting, message, client }
}
