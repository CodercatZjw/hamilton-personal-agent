import { useState } from 'react'

export const palettes = {
  original: '原色',
  light: '白色',
  black: '黑色',
} as const

export type Palette = keyof typeof palettes

/** Preferences are independent of the active skin and never include workspace content. */
export function usePreference<T extends string>(
  key: string,
  choices: Record<T, string>,
  fallback: NoInfer<T>,
) {
  const name = 'cabinet.' + key
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(name)
      return stored && Object.hasOwn(choices, stored) ? (stored as T) : fallback
    } catch {
      return fallback
    }
  })
  function choose(next: T) {
    setValue(next)
    try {
      localStorage.setItem(name, next)
    } catch {
      /* Keep the preference in memory when storage is unavailable. */
    }
  }
  return [value, choose] as const
}
