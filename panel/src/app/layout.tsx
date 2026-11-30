import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { ColorSchemeScript, MantineProvider } from '@mantine/core'
import { Notifications } from '@mantine/notifications'
import { ModalsProvider } from '@mantine/modals'
import { theme } from '@/theme'
import './globals.css'

// Geist and Geist Mono, self-hosted (as CompeteR-TG). No Google font: the panel makes no third-party requests.
const geist = localFont({ src: './fonts/GeistVF.woff', variable: '--font-sans', display: 'swap' })
const geistMono = localFont({ src: './fonts/GeistMonoVF.woff', variable: '--font-mono', display: 'swap' })

export const metadata: Metadata = {
  title: 'CompeteR · Browser extension',
  description: 'Promote your posts on the sites you choose, with the open-source C4br browser extension.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`}>
      <head>
        <ColorSchemeScript defaultColorScheme="light" />
      </head>
      <body>
        <MantineProvider theme={theme} defaultColorScheme="light">
          <ModalsProvider>
            <Notifications position="top-right" />
            {children}
          </ModalsProvider>
        </MantineProvider>
      </body>
    </html>
  )
}
