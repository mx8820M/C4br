'use client'

import { forwardRef, type AnchorHTMLAttributes } from 'react'
import Link from 'next/link'
import { servedHere } from '@/lib/panel-apps'

/**
 * A link that works across the two apps on ext.competer.xyz (src/lib/panel-apps.ts): client-side
 * navigation for this app's pages, a full page load for the other app's (Next's router only
 * knows this app's routes and would show a 404). Mirrored byte for byte in C4br and C4ext.
 */
export const PanelLink = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }>(
  function PanelLink({ href, ...rest }, ref) {
    return servedHere(href) ? <Link ref={ref} href={href} {...rest} /> : <a ref={ref} href={href} {...rest} />
  },
)
