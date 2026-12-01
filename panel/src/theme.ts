import { createTheme, type MantineColorsTuple } from '@mantine/core'

// Signal green (#38d399) — the brand primary, replacing Mantine's violet.
const brand: MantineColorsTuple = [
  '#e9fbf3',
  '#c9f4e1',
  '#9feccb',
  '#6fe3b3',
  '#4dd9a3',
  '#38d399', // 5 — brand anchor
  '#22b07e', // 6 — default filled shade (good contrast on white)
  '#178a63',
  '#0f6449',
  '#053f2d',
]

// Electric cyan (#4cc9f0) — secondary / info accent.
const brandCyan: MantineColorsTuple = [
  '#e7f9ff',
  '#c9f0fd',
  '#9ce3f9',
  '#6bd6f5',
  '#4cc9f0', // 4 — cyan anchor
  '#2fb6e0',
  '#1e93bd', // 6
  '#166f90',
  '#0e4d64',
  '#052c3a',
]

export const theme = createTheme({
  primaryColor: 'brand',
  // Dark mode uses the brighter #38d399; light mode the deeper #22b07e for contrast.
  primaryShade: { light: 6, dark: 5 },
  colors: { brand, brandCyan },

  fontFamily: 'var(--font-sans), -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
  fontFamilyMonospace: 'var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
  headings: {
    fontFamily: 'var(--font-sans), -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
    fontWeight: '400',
  },

  radius: { sm: '6px', md: '14px', lg: '22px' },
  defaultRadius: 'md',

  components: {
    Paper:  { defaultProps: { radius: 'md' } },
    Card:   { defaultProps: { radius: 'md' } },
    Modal:  { defaultProps: { radius: 'md' } },
    Drawer: { defaultProps: { radius: 0 } },
  },
})
