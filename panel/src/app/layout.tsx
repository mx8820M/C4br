import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { ColorSchemeScript } from '@mantine/core'
import { Notifications } from '@mantine/notifications'
import { ModalsProvider } from '@mantine/modals'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import './globals.css'

// Geist, Geist Mono and, for page titles, Instrument Serif (SIL OFL, fonts/InstrumentSerif-LICENSE.txt), all
// self-hosted: the panel makes no third-party requests.
const geist = localFont({ src: './fonts/GeistVF.woff', variable: '--font-sans', display: 'swap' })
const geistMono = localFont({ src: './fonts/GeistMonoVF.woff', variable: '--font-mono', display: 'swap' })
const instrumentSerif = localFont({ src: './fonts/InstrumentSerif-Regular.woff2', variable: '--font-display', weight: '400', display: 'swap' })

export const metadata: Metadata = {
  title: 'CompeteR · Browser extension',
  description: 'Promote your posts on the sites you choose, with the open-source C4br browser extension.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${instrumentSerif.variable}`}>
      <head>
        <ColorSchemeScript defaultColorScheme="light" />
      </head>
      <body>
        <ThemeProvider>
          <ModalsProvider>
            <Notifications position="top-right" />
            {children}
          </ModalsProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
