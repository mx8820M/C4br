/**
 * Runs once when the panel's server starts. It schedules the retention sweep (src/lib/retention):
 * once shortly after start, then hourly. Without the service role (local development) it does
 * nothing. A failed sweep is logged and retried at the next hour.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { missingServiceRoleConfig, getSupabaseAdmin } = await import('@/lib/supabase/admin')
  if (missingServiceRoleConfig().length) return
  const { SWEEP_EVERY_MS, sweepThreadText } = await import('@/lib/retention')
  const run = () =>
    sweepThreadText(getSupabaseAdmin()).then(
      (n) => { if (n) console.log(`[retention] cleared thread text of ${n} item(s)`) },
      (e) => console.warn('[retention] sweep failed', e instanceof Error ? e.message : e),
    )
  setTimeout(run, 60_000)
  setInterval(run, SWEEP_EVERY_MS).unref?.()
}
