/**
 * The tables the panel reads or writes. `profiles` is CompeteR-2's (shared project):
 * read only, and only the shared columns. Everything the panel owns is `ext_`-prefixed.
 */
export type Profile = {
  id: string
  email: string | null
  display_name: string | null
  avatar_url: string | null
  /** Shared AI columns (CompeteR-2 writes them, encrypted with its ENCRYPTION_SECRET). Read only. */
  ai_provider?: string | null
  claude_api_key?: string | null
  openai_api_key?: string | null
  deepseek_api_key?: string | null
}

export type PolicyEntry = {
  id: string
  host: string
  blocked: boolean
  max_grade: number | null
  daily_cap: number | null
  min_spacing_seconds: number | null
  note: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export type PolicyHistory = {
  id: number
  host: string
  action: 'create' | 'update' | 'delete'
  before: Partial<PolicyEntry> | null
  after: Partial<PolicyEntry> | null
  reason: string
  changed_by: string
  changed_at: string
}

/** CompeteR-2's channel_settings (shared project, RLS own rows). The panel edits x/reddit/bluesky only. */
export type ChannelSettings = {
  id: string
  user_id: string
  channel: 'x' | 'linkedin' | 'reddit' | 'bluesky'
  tone: string | null
  personality: string | null
  posting_style: string | null
  extra_notes: string | null
  language: string | null
  max_word_count: number | null
  custom_system_prompt: string | null
  emoji_enabled: boolean | null
  emoji_max: number | null
  emoji_palette: string[] | null
  created_at: string
  updated_at: string
}

/** CompeteR-2's priorities, read only (RLS own rows): the columns "Promote this post" needs. */
export type Priority = { id: string; user_id: string; type: string; draft: string | null; done_at: string | null; executed_at: string | null }

/** CompeteR-2's post_seeds (saved post drafts), read only (RLS own rows). */
export type PostSeed = { id: string; user_id: string; text: string; created_at: string }

export type DestinationKind = 'community' | 'forum' | 'directory' | 'other'

/** A curated place to post (migration 002). Admins edit it with the service role; users read active rows. */
export type Destination = {
  id: string
  name: string
  /** C4ext may store kinds the extension does not know; `toRecommended` publishes those as `other`. */
  kind: DestinationKind | (string & {})
  host: string
  url: string | null
  notes: string | null
  rules_summary: string | null
  tested_by: string | null
  tested_at: string | null
  active: boolean
  created_at: string
  updated_at: string
}

/** One of the user's own outbound channels (RLS own rows). Caps are optional and only tighten. */
export type OutboundChannel = {
  id: string
  user_id: string
  destination_id: string | null
  name: string
  kind: DestinationKind
  host: string
  url: string | null
  language: string | null
  tone: string | null
  notes: string | null
  daily_cap: number | null
  min_spacing_seconds: number | null
  created_at: string
  updated_at: string
}

/** "Add this site" or "my post was removed here". Users file pending ones; admins decide. */
export type Proposal = {
  id: string
  user_id: string
  kind: 'add_site' | 'removed_post'
  host: string
  url: string | null
  note: string | null
  status: 'pending' | 'approved' | 'rejected'
  admin_note: string | null
  decided_by: string | null
  decided_at: string | null
  created_at: string
}

/** A hostname the user saved, to restore after a reinstall (RLS own rows). */
export type UserSite = { user_id: string; host: string; saved_at: string }

export type ActionStatus = 'draft' | 'approved' | 'prefilled' | 'posted' | 'removed' | 'cancelled'
export type ActionSource = 'competer2_priority' | 'competer2_seed' | 'thread' | 'manual'
export type ActionChannel = 'x' | 'reddit' | 'bluesky' | 'own'

/** One item to place (migration 003). The approved_* columns are written by a trigger only. */
export type Action = {
  id: string
  user_id: string
  source: ActionSource
  source_id: string | null
  source_text: string | null
  channel: ActionChannel
  channel_id: string | null
  host: string
  target_url: string
  community: string | null
  title: string | null
  text: string
  status: ActionStatus
  approved_title: string | null
  approved_text: string | null
  approved_url: string | null
  approved_at: string | null
  prefilled_at: string | null
  posted_at: string | null
  posted_url: string | null
  removed_at: string | null
  note: string | null
  audit_id: string | null
  created_at: string
  updated_at: string
}

/** Insert: columns with a database default become optional. (Type aliases, not interfaces: supabase-js needs them.) */
type Table<Row, Required extends keyof Row> = {
  Row: Row
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>
  Update: Partial<Row>
  Relationships: []
}

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, 'id'>
      channel_settings: Table<ChannelSettings, 'user_id' | 'channel'>
      priorities: Table<Priority, 'user_id' | 'type'>
      post_seeds: Table<PostSeed, 'user_id' | 'text'>
      ext_policy_entries: Table<PolicyEntry, 'host'>
      ext_policy_history: Table<PolicyHistory, 'host' | 'action' | 'reason' | 'changed_by'>
      ext_destinations: Table<Destination, 'name' | 'host'>
      ext_channels: Table<OutboundChannel, 'user_id' | 'name' | 'host'>
      ext_proposals: Table<Proposal, 'user_id' | 'kind' | 'host'>
      ext_user_sites: Table<UserSite, 'user_id' | 'host'>
      ext_actions: Table<Action, 'user_id' | 'channel' | 'host' | 'target_url'>
    }
    Views: { [_ in never]: never }
    Functions: { [_ in never]: never }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
