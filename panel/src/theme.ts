import {
  ActionIcon, Badge, Button, Checkbox, createTheme, defaultVariantColorsResolver,
  type CSSVariablesResolver, type MantineColorsTuple, type MantineSize, type VariantColorsResolver,
} from '@mantine/core'

/**
 * The look of the app: every radius, space and colour comes from here or from
 * src/app/globals.css. The rules behind the numbers: .claude/rules/ui.md,
 * checked by src/lib/ui/design-rules.test.ts.
 *
 * Mounted by src/components/providers/ThemeProvider.tsx, a client component:
 * the functions below cannot be handed over from a server component.
 */

// Signal green (#38d399), the brand primary.
const brand: MantineColorsTuple = [
  '#e9fbf3',
  '#c9f4e1',
  '#9feccb',
  '#6fe3b3',
  '#4dd9a3',
  '#38d399', // 5: brand anchor, and the filled shade in dark mode (dark text on it)
  '#22b07e',
  '#178a63',
  '#127a57', // 8: filled shade and links in light mode (white text on it, 5.3:1)
  '#0b5a40',
]

// Electric cyan (#4cc9f0), the secondary / info accent.
const brandCyan: MantineColorsTuple = [
  '#e7f9ff',
  '#c9f0fd',
  '#9ce3f9',
  '#6bd6f5',
  '#4cc9f0', // 4: cyan anchor
  '#2fb6e0',
  '#1e93bd',
  '#166f90',
  '#0e4d64',
  '#052c3a',
]

/** Text on a filled button or tag: white, or near-black where white is unreadable. */
export const INK = '#0b1512'

/**
 * Light mode: shades for text on white and on the colour's own light tint,
 * where Mantine's shade is too pale to read (orange tags were 2.7:1). All are
 * at least 4.5:1. A colour not listed is readable at shade 8 as it is.
 */
export const READABLE: Record<string, string> = {
  red:    '#b92525',
  pink:   '#b01e58',
  orange: '#b34700',
  yellow: '#8a5a00',
  lime:   '#4c7a08',
  green:  '#237032',
  teal:   '#0a6e53',
  cyan:   '#0b6b7c',
  blue:   '#1864ab',
  gray:   '#52606a',
}

/**
 * Side windows and pop-ups whose title or text comes from a user (a Telegram
 * name, a file name, a pasted link). A long word without spaces would push the
 * close button out of the window, or make the window scroll sideways.
 */
const WINDOW = {
  styles: {
    header: { gap: 'var(--mantine-spacing-sm)' },
    title:  { minWidth: 0, overflowWrap: 'anywhere', fontSize: 'var(--mantine-font-size-md)', fontWeight: 600 },
    body:   { overflowWrap: 'break-word' },
  },
} as const
const CLOSE = { closeButtonProps: { 'aria-label': 'Close' } }

/** Small controls get a small radius: 8px on an 18px button would be a circle. */
const smallRadius = (small: MantineSize[] | string[], size: unknown, radius: unknown, to: string) =>
  radius === undefined && (small as string[]).includes(String(size)) ? to : undefined

export const theme = createTheme({
  primaryColor: 'brand',
  // Users who ask their system for less motion get no transitions (collapses,
  // drawers, dropdowns open at once). The browser tests ask for it too
  // (playwright.config.ts), so they never click an element mid-animation.
  respectReducedMotion: true,
  // Dark mode uses the brighter #38d399; light mode the deeper #127a57 for contrast.
  primaryShade: { light: 8, dark: 5 },
  colors: { brand, brandCyan },
  black: INK,

  fontFamily: 'var(--font-sans), -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
  fontFamilyMonospace: 'var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
  // Section titles are sans; page titles (h1, h2) get the serif in globals.css.
  headings: {
    fontFamily: 'var(--font-sans), -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
    fontWeight: '600',
    sizes: {
      h2: { fontSize: '1.75rem', lineHeight: '1.25', fontWeight: '400' },
      h3: { fontSize: '1.25rem', lineHeight: '1.35' },
      h4: { fontSize: '1rem',    lineHeight: '1.5' },
      h5: { fontSize: '0.875rem', lineHeight: '1.5' },
      h6: { fontSize: '0.8125rem', lineHeight: '1.5' },
    },
  },

  // xs checkboxes and items inside a menu, sm tags and inner boxes, md buttons and
  // inputs, lg cards, xl windows.
  radius:  { xs: '4px', sm: '6px', md: '8px', lg: '12px', xl: '16px' },
  defaultRadius: 'md',
  // With 4 and 48 written as numbers, the whole spacing scale.
  spacing: { xs: '8px', sm: '12px', md: '16px', lg: '24px', xl: '32px' },

  /** Mantine always writes white on a filled colour; see `on-*` below. */
  variantColorResolver: ((input) => {
    const resolved = defaultVariantColorsResolver(input)
    if (input.variant !== 'filled') return resolved
    const name = input.color || input.theme.primaryColor
    return name in input.theme.colors ? { ...resolved, color: `var(--on-${name})` } : resolved
  }) satisfies VariantColorsResolver,

  components: {
    Paper:    { defaultProps: { radius: 'lg' } },
    Card:     { defaultProps: { radius: 'lg' } },
    Alert:    { defaultProps: { radius: 'md' } },
    Skeleton: { defaultProps: { radius: 'lg' } },
    Modal:    { ...WINDOW, defaultProps: { radius: 'xl', ...CLOSE } },
    Drawer:   { ...WINDOW, defaultProps: { radius: 0, ...CLOSE } },
    Chip:     { defaultProps: { radius: 'sm' } },
    Progress: { defaultProps: { radius: 'xl' } },
    Tooltip:  { defaultProps: { radius: 'sm' } },
    Checkbox: Checkbox.extend({ defaultProps: { radius: 'xs' } }),
    Badge: Badge.extend({
      vars: (_, p) => ({ root: { '--badge-radius': p.radius === undefined && !p.circle
        ? smallRadius(['xs', 'sm'], p.size, p.radius, 'var(--mantine-radius-xs)') ?? 'var(--mantine-radius-sm)'
        : undefined } }),
    }),
    Button: Button.extend({
      vars: (_, p) => ({ root: { '--button-radius': smallRadius(['compact-xs', 'compact-sm'], p.size, p.radius, 'var(--mantine-radius-sm)') } }),
    }),
    ActionIcon: ActionIcon.extend({
      vars: (_, p) => ({ root: { '--ai-radius': smallRadius(['xs', 'sm'], p.size, p.radius, 'var(--mantine-radius-sm)') } }),
    }),
  },
})

export const cssVariablesResolver: CSSVariablesResolver = (t) => {
  const light: Record<string, string> = {}
  const dark: Record<string, string> = {}
  for (const name of Object.keys(t.colors)) {
    light[`--on-${name}`] = name === 'yellow' || name === 'lime' ? INK : '#fff'
    dark[`--on-${name}`] = INK
    const hex = READABLE[name]
    if (!hex) continue
    light[`--mantine-color-${name}-light-color`] = hex
    light[`--mantine-color-${name}-text`] = hex
    light[`--mantine-color-${name}-outline`] = hex
    if (name !== 'yellow' && name !== 'lime') light[`--mantine-color-${name}-filled`] = hex
  }
  return {
    variables: {},
    light: {
      ...light,
      '--mantine-color-body':           '#f6f8f8',
      '--mantine-color-dimmed':         '#5d6e7a',
      '--mantine-color-placeholder':    '#66757f',
      '--mantine-color-default-border': '#d5dcdf',
      '--mantine-color-error':          READABLE.red,
      '--surface':                      '#ffffff',
      '--surface-sunken':               '#eef2f2',
      '--surface-border':               '#e1e7e9',
    },
    dark: {
      ...dark,
      '--mantine-color-dimmed': '#97a3ad',
      '--mantine-color-placeholder': '#8f9aa3',
      '--surface':              '#2e2e2e',
      '--surface-sunken':       '#1d1d1d',
      '--surface-border':       '#424242',
    },
  }
}
