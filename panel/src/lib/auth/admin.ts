/**
 * CompeteR-TG's admins: the emails in ADMIN_EMAILS (comma-separated) in
 * .env.competer-tg. Entirely separate from CompeteR-2's admins: CompeteR-2
 * has its own ADMIN_EMAILS and mirrors it into profiles.is_admin, which this
 * app shares and therefore never reads or writes. Being an admin here gives
 * nothing in CompeteR-2, and the other way round.
 */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false
  return adminEmails().includes(email.trim().toLowerCase())
}
