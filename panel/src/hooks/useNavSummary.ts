'use client'

import { useEffect, useRef } from 'react'
import useSWR from 'swr'
import { usePathname } from 'next/navigation'
import type { NavSummary } from '@/lib/nav/summary'

export const NAV_SUMMARY_KEY = '/api/nav/summary'

/** Every 3 minutes while the tab is open. */
const REFRESH_MS = 180_000
/** A page change or a return to the tab refreshes too, but at most this often. */
const MIN_GAP_MS = 30_000

const fetcher = async (url: string): Promise<NavSummary | null> => {
  const res = await fetch(url).catch(() => null)
  return res?.ok ? res.json() : null
}

// Shared by every caller, so the menu and its footer refresh once per page change.
let lastPageRefresh = 0

/**
 * The side menu's counts and connections (GET /api/nav/summary). Undefined
 * while loading, null when it could not be read: the menu then shows no
 * numbers, and never waits for it. C422's hook, and the same file in C4tg,
 * C4br's panel and C4ext.
 */
export function useNavSummary(): NavSummary | null | undefined {
  const pathname = usePathname()
  const { data, mutate } = useSWR(NAV_SUMMARY_KEY, fetcher, {
    refreshInterval: REFRESH_MS,
    dedupingInterval: MIN_GAP_MS,
    focusThrottleInterval: MIN_GAP_MS,
    shouldRetryOnError: false,
    keepPreviousData: true,
  })

  const first = useRef(true)
  useEffect(() => {
    // The first render's request is SWR's own.
    if (first.current) { first.current = false; lastPageRefresh = Math.max(lastPageRefresh, Date.now()); return }
    if (Date.now() - lastPageRefresh < MIN_GAP_MS) return
    lastPageRefresh = Date.now()
    void mutate()
  }, [pathname, mutate])

  return data
}
