'use client'

import { useAuthContext } from '@/components/providers/AuthProvider'

// Thin wrapper kept for backwards compatibility — all auth state now comes from a
// single AuthProvider (see AuthProvider.tsx) so consumers no longer each open their
// own getUser()/onAuthStateChange and contend for the auth-token navigator lock.
export function useCurrentUser() {
  return useAuthContext()
}
