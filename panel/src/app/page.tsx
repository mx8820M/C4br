import { redirect } from 'next/navigation'

/** The middleware sends visitors on; this is only the fallback. In production nginx sends / to C4ext. */
export default function Home() {
  redirect('/extension')
}
