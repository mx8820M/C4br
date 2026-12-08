import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth/require-admin'
import { badRequest, readBody } from '@/lib/auth/session'
import { DecisionInput } from '@/lib/outbound'
import { DESTINATION_COLUMNS, recordDestinationChange } from '@/lib/server/site-policy'
import type { Destination, Proposal } from '@/types/database'

export const dynamic = 'force-dynamic'

const Id = z.string().uuid()

/**
 * Approve or reject a pending proposal. Approving "add this site" can list it as a curated
 * destination in the same step. A removed-post report changes nothing by itself: the admin
 * tightens the site policy if the reports show a pattern.
 */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const a = await requireAdmin()
  if (!a.ok) return a.response
  if (!Id.safeParse(params.id).success) return badRequest('Unknown proposal')
  const body = await readBody(request)
  if (!body.ok) return body.response
  const parsed = DecisionInput.safeParse(body.body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  const { data: p } = await a.admin.from('ext_proposals').select('*').eq('id', params.id).maybeSingle()
  if (!p) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const proposal = p as Proposal
  if (proposal.status !== 'pending') return NextResponse.json({ error: 'Already decided.' }, { status: 409 })
  const { status, admin_note, destination } = parsed.data
  if (destination && (status !== 'approved' || proposal.kind !== 'add_site')) return badRequest('Only an approved "add this site" proposal can become a destination.')

  let created: Destination | null = null
  if (destination) {
    const { data, error } = await a.admin
      .from('ext_destinations')
      .insert({ name: destination.name, kind: destination.kind, host: proposal.host, url: proposal.url, notes: proposal.note })
      .select(DESTINATION_COLUMNS)
      .single()
    if (error) return NextResponse.json({ error: error.code === '23505' ? 'That destination exists already: approve without listing it.' : error.message }, { status: error.code === '23505' ? 409 : 500 })
    created = data as Destination
    await recordDestinationChange(a.admin, 'create', null, created, a.email)
  }
  const { data, error } = await a.admin
    .from('ext_proposals')
    .update({ status, admin_note, decided_by: a.email, decided_at: new Date().toISOString() })
    .eq('id', params.id)
    .eq('status', 'pending')
    .select('*')
    .maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Already decided.' }, { status: 409 })
  return NextResponse.json({ proposal: data, destination: created })
}
