import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cssVariablesResolver, READABLE, theme } from '@/theme'
import { DEFAULT_THEME, mergeMantineTheme } from '@mantine/core'

/**
 * The part of .claude/rules/ui.md a machine can check, over every component
 * and stylesheet. A failure names the file and line. An exception needs a
 * reason, written here.
 */

const SRC = join(process.cwd(), 'src')

/** Files that may break a rule, and why. */
const EXCEPTIONS: Record<string, { rules: Rule[]; why: string }> = {
  'app/globals.css': { rules: ['decoration'], why: 'the logo mark is the one gradient' },
}
type Rule = 'radius' | 'spacing' | 'icon' | 'decoration' | 'nested' | 'type' | 'tap'

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? filesUnder(path) : /\.(tsx|css)$/.test(name) ? [path] : []
  })
}

const FILES = filesUnder(SRC).map((path) => ({ name: relative(SRC, path), text: readFileSync(path, 'utf8') }))

/** Every place `pattern` matches and `ok` does not accept, as "file:line  text". */
function offenders(rule: Rule, only: RegExp, pattern: RegExp, ok: (m: RegExpMatchArray) => boolean = () => false): string[] {
  return FILES.filter((f) => only.test(f.name) && !EXCEPTIONS[f.name]?.rules.includes(rule)).flatMap(({ name, text }) =>
    Array.from(text.matchAll(pattern)).filter((m) => !ok(m))
      .map((m) => `${name}:${text.slice(0, m.index).split('\n').length}  ${m[0].trim().replace(/\s+/g, ' ').slice(0, 90)}`))
}

/** A JSX tag from its `<` to its own `>`, whatever arrows and objects its props hold. */
function openingTag(text: string, from: number): string {
  let depth = 0
  for (let i = from; i < text.length; i++) {
    if (text[i] === '{') depth++
    else if (text[i] === '}') depth--
    else if (text[i] === '>' && depth === 0) return text.slice(from, i + 1)
  }
  return text.slice(from)
}

describe('design rules (.claude/rules/ui.md)', () => {
  it('1. corner radii come from the scale, and nothing is a pill', () => {
    expect(offenders('radius', /\.tsx$/, / radius=(?:"([^"]*)"|\{([^}]*)\})/g, (m) => /^(xs|sm|md|lg|xl|50%|0)$/.test(m[1] ?? m[2]))).toEqual([])
    expect(offenders('radius', /\.tsx$/, /borderRadius: *([^,}\n]+)/g, (m) => /^(0|4|6|8|12|16|'50%'|'var\(--mantine-radius-(xs|sm|md|lg|xl)\)')$/.test(m[1].trim()))).toEqual([])
    expect(offenders('radius', /\.css$/, /border-radius: *([^;]+);/g, (m) => /^(0|4px|6px|8px|12px|16px|50%|var\(--mantine-radius-(xs|sm|md|lg|xl)\))$/.test(m[1].trim()))).toEqual([])
  })

  it('2. spacing comes from the scale: 4, 8, 12, 16, 24, 32, 48', () => {
    const PROPS = 'gap|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|spacing|verticalSpacing|horizontalSpacing'
    expect(offenders('spacing', /\.tsx$/, new RegExp(` (?:${PROPS})=\\{(-?\\d+)\\}`, 'g'), (m) => ['0', '4', '48'].includes(m[1]))).toEqual([])
    expect(theme.spacing).toEqual({ xs: '8px', sm: '12px', md: '16px', lg: '24px', xl: '32px' })
  })

  it('3. icons are 12, 14, 16, 20 or 24', () => {
    expect(offenders('icon', /\.tsx$/, /<Icon[A-Za-z0-9]*\b[^<>]*?size=\{(\d+)\}/g, (m) => ['12', '14', '16', '20', '24'].includes(m[1]))).toEqual([])
  })

  it('4. no text under 12px, and no bold beyond semibold', () => {
    expect(offenders('type', /\.css$/, /font-size: *(\d+)px/g, (m) => Number(m[1]) >= 12)).toEqual([])
    expect(offenders('type', /\.tsx$/, /fontSize: *(\d+)|fz=\{(\d+)\}/g, (m) => Number(m[1] ?? m[2]) >= 12)).toEqual([])
    expect(offenders('type', /\.tsx$/, /fw=\{(\d+)\}|fontWeight: *(\d+)/g, (m) => Number(m[1] ?? m[2]) <= 600)).toEqual([])
  })

  it('5. no gradients, no glow, no hand-made shadows', () => {
    expect(offenders('decoration', /\.(tsx|css)$/, /(?:linear|radial|conic)-gradient|box-shadow:|boxShadow:/g)).toEqual([])
  })

  it('5.3 no card in a card', () => {
    const nested: string[] = []
    for (const { name, text } of FILES) {
      if (!name.endsWith('.tsx') || EXCEPTIONS[name]?.rules.includes('nested')) continue
      const open: boolean[] = []
      for (const m of Array.from(text.matchAll(/<(\/?)(?:Paper|Card)(?![\w.])/g))) {
        if (m[1]) { open.pop(); continue }
        const tag = openingTag(text, m.index!)
        const bordered = /\bwithBorder\b/.test(tag)
        if (bordered && open.some(Boolean)) nested.push(`${name}:${text.slice(0, m.index).split('\n').length}`)
        if (!tag.endsWith('/>')) open.push(bordered)
      }
    }
    expect(nested).toEqual([])
  })

  it('7. a tooltip that should open on a tap is TapTip or InfoTip', () => {
    // Mantine's own touch event shows nothing on a tap.
    expect(offenders('tap', /\.tsx$/, /events=\{\{[^}]*\btouch: *true[^}]*\}\}/g)).toEqual([])
  })

  it('every exception still exists and says why', () => {
    for (const [name, { why }] of Object.entries(EXCEPTIONS)) {
      expect(FILES.some((f) => f.name === name), name).toBe(true)
      expect(why.length).toBeGreaterThan(20)
    }
  })
})

/* ---- Contrast (WCAG AA: 4.5:1) ---- */

const rgb = (hex: string) => { const h = hex.length === 4 ? hex.slice(1).split('').map((c) => c + c).join('') : hex.slice(1); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) }
const luminance = (c: number[]) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a: number[], b: number[]) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const over = (fg: number[], alpha: number, bg: number[]) => fg.map((v, i) => v * alpha + bg[i] * (1 - alpha))

describe('contrast', () => {
  const full = mergeMantineTheme(DEFAULT_THEME, theme)
  const vars = cssVariablesResolver(full)
  const shade = full.primaryShade as { light: number; dark: number }
  /** The colours tags, notices and buttons use (src/lib/ui/tone.ts, and the channels' own). */
  const USED = ['brand', 'teal', 'orange', 'red', 'blue', 'gray', 'cyan', 'pink', 'yellow']

  it('grey text is readable on the page and on a card', () => {
    for (const [mode, page, card] of [[vars.light, vars.light['--mantine-color-body'], vars.light['--surface']], [vars.dark, '#242424', vars.dark['--surface']]] as const) {
      for (const bg of [page, card]) expect(contrast(rgb(mode['--mantine-color-dimmed']), rgb(bg))).toBeGreaterThanOrEqual(4.5)
    }
    expect(contrast(rgb(vars.light['--mantine-color-placeholder']), [255, 255, 255])).toBeGreaterThanOrEqual(4.5)
    expect(contrast(rgb(vars.dark['--mantine-color-placeholder']), rgb(vars.dark['--surface']))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(rgb(vars.light['--mantine-color-dimmed']), rgb(vars.light['--surface-sunken']))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(USED)('%s: text on a filled button, as text, and on its own tint', (name) => {
    const colors = full.colors[name]
    const filled = { light: vars.light[`--mantine-color-${name}-filled`] ?? colors[shade.light], dark: colors[shade.dark] }
    expect(contrast(rgb(vars.light[`--on-${name}`]), rgb(filled.light))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(rgb(vars.dark[`--on-${name}`]), rgb(filled.dark))).toBeGreaterThanOrEqual(4.5)
    const text = rgb(READABLE[name] ?? colors[shade.light])
    const tint = over(rgb(colors[shade.light]), 0.1, [255, 255, 255])
    expect(contrast(text, tint)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(text, rgb(vars.light['--mantine-color-body']))).toBeGreaterThanOrEqual(4.5)
  })
})
