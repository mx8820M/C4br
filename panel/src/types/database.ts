/**
 * The tables the panel reads or writes. `profiles` is CompeteR-2's (shared project):
 * read only, and only the shared columns. Everything the panel owns is `ext_`-prefixed.
 */
export type Profile = {
  id: string
  email: string | null
  display_name: string | null
  avatar_url: string | null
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
      ext_policy_entries: Table<PolicyEntry, 'host'>
      ext_policy_history: Table<PolicyHistory, 'host' | 'action' | 'reason' | 'changed_by'>
    }
    Views: { [_ in never]: never }
    Functions: { [_ in never]: never }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
