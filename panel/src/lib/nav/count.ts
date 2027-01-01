/** A number next to a menu item, with what it counts (src/components/layout/SideMenu.tsx). */
export interface NavCount {
  value: number
  /** The tooltip: what the number counts, in a sentence. */
  hint: string
  /** Waiting on the user: drawn boxed, and as a dot on the collapsed rail. */
  attention?: boolean
}

/** 1–99 as is, then "99+". */
export function formatNavCount(n: number): string {
  return n > 99 ? '99+' : String(n)
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Null at 0, so the menu stays quiet where nothing waits. */
export const navCount = (value: number, hint: string, attention = false): NavCount | null =>
  value > 0 ? { value, hint, ...(attention ? { attention } : {}) } : null
