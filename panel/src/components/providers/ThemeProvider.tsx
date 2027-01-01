'use client'

import { MantineProvider } from '@mantine/core'
import { cssVariablesResolver, theme } from '@/theme'

/** Mantine with the app's theme. A client component, because the theme holds functions. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="light">
      {children}
    </MantineProvider>
  )
}
