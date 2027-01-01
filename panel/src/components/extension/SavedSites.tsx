'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Alert, Button, Card, Code, Group, Stack, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconCloudDownload, IconCloudUpload } from '@tabler/icons-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { batches } from '@/lib/outbound'
import type { C4brClient } from '@/lib/c4br/client'

/** The extension allows at most 3 open requests per app, so one click restores up to 3 batches. */
const MAX_WINDOWS = 3

/**
 * Save the sites you allowed to your CompeteR account, and allow them again after a reinstall
 * or in another browser. Saving happens only when you click; restoring still goes through the
 * extension's own window and the browser's prompt, once for up to 20 sites.
 */
export function SavedSites({ client, allowedHosts, sessionLive }: { client: C4brClient | null; allowedHosts: string[]; sessionLive: boolean }) {
  const { data, error, mutate } = useSWR<Array<{ host: string; saved_at: string }>>('/api/sites', async (u: string) => {
    const r = await fetch(u)
    if (r.status === 401) return null as never
    if (!r.ok) throw new Error((await r.json()).error ?? r.statusText)
    return r.json()
  })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  if (data === null) return <Text size="sm" c="dimmed">Sign in to CompeteR to save the sites you allowed to your account.</Text>
  const saved = data ?? []
  const missing = saved.map((s) => s.host).filter((h) => !allowedHosts.includes(h))

  async function save() {
    setBusy(true)
    const res = await fetch('/api/sites', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hosts: allowedHosts }) })
    setBusy(false)
    if (!res.ok) { notifications.show({ color: 'red', message: (await res.json()).error ?? 'Failed' }); return }
    void mutate()
    notifications.show({ color: 'teal', message: `Saved ${allowedHosts.length} ${allowedHosts.length === 1 ? 'site' : 'sites'} to your account.` })
  }

  async function forget() {
    if (!window.confirm('Delete the saved list from your account? Your browser keeps the sites it allows.')) return
    setBusy(true)
    const res = await fetch('/api/sites', { method: 'DELETE' })
    setBusy(false)
    if (!res.ok) { notifications.show({ color: 'red', message: (await res.json()).error ?? 'Failed' }); return }
    void mutate()
  }

  async function restore() {
    if (!client) return
    setBusy(true)
    setMessage(null)
    const parts = batches(missing).slice(0, MAX_WINDOWS)
    let opened = 0
    for (const hosts of parts) {
      const r = await client.requestHosts(hosts)
      if (r.ok) opened++
      else { setMessage(`The extension refused (${r.code}).`); break }
    }
    setBusy(false)
    if (opened) {
      const rest = missing.length - parts.flat().length
      setMessage(`Confirm in the ${opened === 1 ? 'C4br window' : `${opened} C4br windows`} that opened.${rest > 0 ? ` Then click Restore again for the other ${rest}.` : ''}`)
    }
  }

  return (
    <Card withBorder p="lg">
      <Stack gap="sm">
        <SectionHeader
          title="Saved to your account"
          description="So you needn't allow each site again after a reinstall or in another browser. Only the hostnames are saved, and only when you click Save."
        />
        {error && <Alert color="red">{String(error.message ?? error)}</Alert>}
        {saved.length ? <Group gap="xs">{saved.map((s) => <Code key={s.host} c={allowedHosts.includes(s.host) ? undefined : 'dimmed'}>{s.host}</Code>)}</Group> : <Text size="sm" c="dimmed">Nothing saved yet.</Text>}
        <Group>
          <Button variant="default" leftSection={<IconCloudUpload size={16} />} loading={busy} disabled={!allowedHosts.length} onClick={() => void save()}>Save my sites</Button>
          <Button leftSection={<IconCloudDownload size={16} />} loading={busy} disabled={!missing.length || !sessionLive} onClick={() => void restore()}>
            {missing.length ? `Restore ${missing.length} ${missing.length === 1 ? 'site' : 'sites'}` : 'All restored'}
          </Button>
          {saved.length > 0 && <Button variant="subtle" color="gray" loading={busy} onClick={() => void forget()}>Forget</Button>}
        </Group>
        {missing.length > 0 && !sessionLive && <Text size="xs" c="dimmed">Connect the extension above to restore.</Text>}
        {message && <Text size="sm" c="dimmed">{message}</Text>}
      </Stack>
    </Card>
  )
}
