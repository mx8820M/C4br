'use client'

import { useEffect, useState } from 'react'
import { Button, Group, Modal, SegmentedControl, Stack, Text, TextInput, Textarea } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { mutate } from 'swr'
import { hostOf } from '@/lib/outbound'

export interface ProposeDraft { kind: 'add_site' | 'removed_post'; host: string; url: string; note: string }

/** "Add this site" or "my post was removed here". An admin decides; nothing changes until then. */
export function ProposeModal({ draft, onClose }: { draft: ProposeDraft | null; onClose: () => void }) {
  const [f, setF] = useState<ProposeDraft | null>(draft)
  const [saving, setSaving] = useState(false)
  useEffect(() => setF(draft), [draft])

  async function send() {
    if (!f) return
    setSaving(true)
    const res = await fetch('/api/proposals', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: f.kind, host: f.host.trim().toLowerCase(), url: f.url.trim() || null, note: f.note.trim() || null }),
    })
    setSaving(false)
    if (!res.ok) { notifications.show({ color: 'red', message: (await res.json()).error ?? 'Failed' }); return }
    notifications.show({ color: 'green', message: 'Thanks: an admin will look at it.' })
    void mutate('/api/proposals')
    onClose()
  }

  return (
    <Modal opened={!!draft} onClose={onClose} title={f?.kind === 'removed_post' ? 'Report a removed post' : 'Propose a site'}>
      {f && (
        <Stack>
          <SegmentedControl fullWidth value={f.kind} onChange={(v) => setF({ ...f, kind: v as ProposeDraft['kind'] })} data={[{ value: 'add_site', label: 'Add this site' }, { value: 'removed_post', label: 'My post was removed' }]} />
          <TextInput
            label={f.kind === 'removed_post' ? 'Address of the removed post' : 'Address'}
            placeholder="https://forum.example.org/c/show-and-tell"
            value={f.url}
            onChange={(e) => { const url = e.currentTarget.value; const h = hostOf(url.trim()); setF({ ...f, url, host: h ?? f.host }) }}
          />
          <TextInput label="Hostname" placeholder="forum.example.org" value={f.host} onChange={(e) => setF({ ...f, host: e.currentTarget.value })} />
          <Textarea
            label={f.kind === 'removed_post' ? 'What happened' : 'Why it is a good place'}
            description={f.kind === 'removed_post' ? 'The reason the moderators gave, if any. Reports help us lower the limits for a site.' : 'Who reads it, and what its rules say about posting your own work.'}
            autosize minRows={3} maxLength={1000} value={f.note} onChange={(e) => setF({ ...f, note: e.currentTarget.value })}
          />
          <Text size="xs" c="dimmed">Admins see your email with the proposal, so they can ask you about it.</Text>
          <Group justify="flex-end"><Button loading={saving} onClick={() => void send()}>Send</Button></Group>
        </Stack>
      )}
    </Modal>
  )
}
