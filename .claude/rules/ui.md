---
paths:
  - "panel/src/**/*.tsx"
  - "panel/src/**/*.css"
  - "panel/src/theme.ts"
---

# UI rules

Copied from C422 (`.claude/rules/ui.md` there), where the style is decided: change it there first.

For every new page and every change to one. The values live in `panel/src/theme.ts` and
`panel/src/app/globals.css`; `panel/src/lib/ui/design-rules.test.ts` fails CI on the ones a machine can check
(marked ✔). Read this before writing markup, not after.

## 1. Corner radius

| Part | Radius | How |
|---|---|---|
| Checkbox, item in a menu, `xs`/`sm` tag | 4 | theme default |
| Tag, chip, button under 30px | 6 | theme default |
| Button, input, quiet box (`sunken`) | 8 | theme default |
| Card (`Paper`, `Card`) | 12 | theme default |
| Window (`Modal`) | 16 | theme default |

- 1.1 Leave `radius` out: the theme gives each part its own. Only `xs`…`xl`, `0` or `50%` otherwise ✔
- 1.2 A corner inside a corner: outer radius minus the padding between them, at least 4.
- 1.3 No pills. Round is for avatars, step numbers and progress bars only ✔
- 1.4 The same part has the same radius everywhere.

## 2. Spacing

- 2.1 The scale is 4, 8, 12, 16, 24, 32, 48: `{4}`, `xs`, `sm`, `md`, `lg`, `xl`, `{48}` ✔
- 2.2 Inside a group 4–12, between groups 16–24. A page is `<Stack gap="lg">`; a card is `p="lg"` (`p="md"` for one of many).
- 2.3 Text never touches a card's edge.
- 2.4 No empty bands: a card that is mostly empty goes beside another one (`Grid`), or loses its frame.

## 3. Alignment and layout

- 3.1 Fields side by side get `className="field-row"`, so their boxes line up. Text first, buttons at the right; on a phone the buttons move below (`SectionHeader` does this). Text beside a button needs `flex: 1 1 280px`, never a fixed squeeze.
- 3.2 Icons: 12 in a tag, 14 in a small button, 16 everywhere else, 20 in the menu bar, 24 in an empty state ✔. Never set `stroke`: one width is set globally.
- 3.3 Menu levels are told apart by indentation (`.nav-tree`).
- 3.4 Not everything is a card. A list inside a card is `.list-row` (hairlines); a list of links is `.row-link`; an aside is `sunken`.

## 4. Type and hierarchy

- 4.1 One focal point per section: one filled button, or one `.key-number`, or the draft text. Everything else steps back.
- 4.2 Bold is for the title and the one thing that matters. Never a whole row, never a paragraph.
- 4.3 Secondary text is `c="dimmed"` (readable by design), never opacity and never under 12px (capital letters in a tag: 10). A help text is one plain sentence; the rest goes into `<InfoTip>`. **Always visible, never only in a tooltip:** costs, account risk, "goes out by itself", what gets deleted or shared, errors.
- 4.4 The number a card is about is `.key-number`. Numbers in a table: right-aligned (`ta="right"`), equal-width digits (automatic in tables, else `.tabular`).
- Page title: `PageHeader` (h2, serif). Card title: `SectionHeader` (h4, sans). Part of a card: `order={5}`. A title is a `Title`, never bold `Text`.
- What is worth knowing but not a state goes on one `.meta-line`, not into more tags.

## 5. Colour and decoration

- 5.1 No gradients, no glow ✔ (the logo mark is the only gradient).
- 5.2 An icon gets no coloured tile behind it. A step number may.
- 5.3 No card in a card, no border next to a border ✔
- 5.4 Shadows only on what floats (menus, windows): `shadow="md"`.
- 5.5 One colour per meaning, from `src/lib/ui/tone.ts`: good `teal`, warning `orange`, bad `red`, info `blue`, everything else `gray`. `brand` is for actions and the selected item. A category (a type, a source) is grey with an icon. A colour never stands alone: the tag says it in words.
- Contrast is at least 4.5:1 ✔ Use `var(--mantine-color-<name>-text)` for coloured text and icons, never a shade number, and look at dark mode too: `gray.0` or `#fff` as a background breaks it.

## 6. Identity

- 6.1 No template look: no hero with three equal cards, no decoration that says nothing.
- 6.2 **The style is decided**: Geist, Instrument Serif page titles, Geist Mono menu, brand green, white cards on light grey. Choose *layout and density* by what the page is for (a queue is dense, a form is calm). Never bring in a new font, palette, illustration style or component library.
- 6.3 Only real content. No made-up numbers, features, testimonials or decorative charts.
- 6.4 Reuse `PageHeader`, `SectionHeader`, `InfoTip`, `TapTip` before writing a new one.

## 7. Check before you say it is done

Reading the code is not enough.

1. Open the page in a browser with real-looking data (filled, empty, long names) at **1440, 768 and 390px**, light and dark, and take screenshots.
2. Go through: radius, spacing, alignment, focal point, decoration, density, colour, screen sizes, identity. Fix, photograph again, and show the user before and after.
3. On the phone: nothing scrolls sideways, nothing overlaps, every ⓘ and every explained tag opens on tap (`InfoTip` and `TapTip` do; a plain `Tooltip`, even with `touch: true`, does not ✔).
4. Nothing slower: no new package, font, image or animation for looks; `next build` stays within 2 kB per page.

After the deploy, C4PO photographs every page in production at four sizes and reports hidden buttons
and sideways scrolling. It does not replace the steps above.
