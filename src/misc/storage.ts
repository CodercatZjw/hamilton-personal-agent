import { useEffect, useRef, useState } from 'react'
import { recordTypes, type RecordItem } from '../model'
import { syncConnections } from '../connections'
import { initial, useJournal, type Changes } from '../shortcuts/useJournal'
import type { LibrarySection } from '../themes/skin'

type Group = Exclude<LibrarySection, 'resources'>
type Seed = Partial<Record<Group, Changes<RecordItem>>>
export type LibraryStore = { db?: IDBDatabase; seed: Seed }
export type StorageStatus = 'saving' | 'saved' | 'failed'

const group = (section: LibrarySection): Group => section === 'resources' ? 'network' : section
const key = (area: Group) => area === 'knowledge' ? 'cards' : area
const groups = (Object.keys(recordTypes) as LibrarySection[]).filter((s): s is Group => s !== 'resources')

function valid(item: RecordItem, area: Group) {
  return (
    item && Object.hasOwn(recordTypes, item.section) && group(item.section) === area &&
    typeof item.id === 'string' && item.id.length > 0 &&
    recordTypes[item.section].tags.includes(item.tag) &&
    [item.title, item.detail, item.body, item.date].every((v) => typeof v === 'string') &&
    Number.isFinite(item.updated) && Number.isFinite(item.progress) &&
    typeof item.marked === 'boolean' &&
    (item.ui == null || (typeof item.ui.html === 'string' && typeof item.ui.label === 'string')) &&
    (item.ideaId === undefined || typeof item.ideaId === 'string') &&
    (item.links === undefined || (Array.isArray(item.links) &&
      item.links.every((l) => l && typeof l.target === 'string' && typeof l.label === 'string')))
  )
}

function split(records: RecordItem[]): Seed {
  return Object.fromEntries(groups.map((area) => [area, initial(records.filter((r) => group(r.section) === area))]))
}

// Use the existing cards key so older collections still load. A saved empty
// array is meaningful. Abort the whole transaction on malformed storage.
export async function openLibrary(examples: RecordItem[] = []): Promise<LibraryStore> {
  try {
    return await new Promise<LibraryStore>((resolve, reject) => {
      const request = indexedDB.open('cabinet-misc', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('library')
      request.onerror = request.onblocked = () => reject(Error('无法打开本地存储'))
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => db.close()
        if (!db.objectStoreNames.contains('library')) {
          db.close()
          reject(Error('本地记录库缺失'))
          return
        }
        const seed = split(examples)
        const tx = db.transaction('library', 'readwrite')
        const table = tx.objectStore('library')
        const ids = new Set<string>()
        for (const area of groups) {
          const read = table.get(key(area))
          read.onsuccess = () => {
            if (read.result === undefined) {
              if (examples.length) table.put(seed[area]!.now, key(area))
              return
            }
            const rows = read.result
            if (!Array.isArray(rows) || !rows.every((item) =>
              valid(item, area) && !ids.has(item.id) && ids.add(item.id)
            )) {
              tx.abort()
              return
            }
            seed[area] = initial(rows)
          }
        }
        tx.onabort = () => {
          db.close()
          reject(Error('无法读取本地记录'))
        }
        tx.oncomplete = () => resolve({ db, seed })
      }
    })
  } catch {
    return { seed: split(examples) }
  }
}

export function useLibrary({ db, seed }: LibraryStore) {
  const journal = useJournal<RecordItem, Group>(seed)
  const log = journal.log
  const [attempt, setAttempt] = useState(0)
  const [storage, update] = useState<StorageStatus>(db ? 'saved' : 'failed')
  const queued = useRef<Seed>({ ...seed })
  const pending = useRef(new Set<Group>())
  const failed = useRef(new Set<Group>())
  useEffect(() => {
    if (!db) return
    function refresh() {
      update(failed.current.size ? 'failed' : pending.current.size ? 'saving' : 'saved')
    }
    // Never rewrite large HTML blobs just because a task was checked off.
    for (const area of groups) {
      const history = log[area]!
      if (history.now === queued.current[area]?.now && !failed.current.has(area)) continue
      queued.current[area] = history
      pending.current.add(area)
      failed.current.delete(area)
      function finish(ok: boolean) {
        if (queued.current[area] !== history) return
        pending.current.delete(area)
        if (!ok) failed.current.add(area)
        refresh()
      }
      try {
        const tx = db.transaction('library', 'readwrite')
        tx.objectStore('library').put(history.now, key(area))
        tx.oncomplete = () => finish(true)
        tx.onabort = () => finish(false)
      } catch {
        finish(false)
      }
    }
    refresh()
  }, [db, log, attempt])

  function change(section: LibrarySection, updater: (old: RecordItem[]) => RecordItem[]) {
    const area = group(section)
    journal.change(area, (old) => {
      if (area !== 'network') return updater(old)
      const next = updater(old.filter((r) => r.section === section))
      return syncConnections(old, [...next, ...old.filter((r) => r.section !== section)])
    })
  }
  return {
    entries: journal.items, storage, change,
    retry: () => setAttempt((value) => value + 1),
    undo: (section: LibrarySection, back: boolean) => journal.undo(group(section), back),
  }
}
