import { redirect } from 'next/navigation'

/** The middleware sends visitors on; this is only the fallback. */
export default function Home() {
  redirect('/dashboard')
}
