import { useState } from 'react'

export interface Changes<T> {
  before: T[][]
  now: T[]
  after: T[][]
}
export const initial = <T>(now: T[] = []): Changes<T> => ({ before: [], now, after: [] })

export function push<T>(history: Changes<T>, next: T[]): Changes<T> {
  if (next === history.now) return history
  return { before: [...history.before.slice(-39), history.now], now: next, after: [] }
}

export function step<T>(history: Changes<T>, back: boolean): Changes<T> {
  const from = back ? history.before : history.after
  const next = from.at(-1)
  if (!next) return history
  return {
    now: next,
    before: back ? history.before.slice(0, -1) : [...history.before, history.now],
    after: back ? [...history.after, history.now] : history.after.slice(0, -1),
  }
}

// Each collection has its own history. Undoing a deletion in Ideas never rewinds
// a task, conversation or unrelated edit made on another page.
export function useJournal<T, K extends string>(seed?: Partial<Record<K, Changes<T>>>) {
  const [log, set] = useState<Partial<Record<K, Changes<T>>>>(seed ?? {})
  function change(area: K, updater: (items: T[]) => T[]) {
    set((old) => {
      const history = old[area] ?? initial<T>()
      return { ...old, [area]: push(history, updater(history.now)) }
    })
  }
  function undo(area: K, back = true) {
    set((old) => {
      const history = old[area]
      if (!history) return old
      return { ...old, [area]: step(history, back) }
    })
  }
  const items = (Object.values(log) as Changes<T>[]).flatMap((page) => page.now)
  return { items, change, undo, log }
}
