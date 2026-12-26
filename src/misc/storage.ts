import { useEffect, useRef, useState } from 'react'
import { recordTypes, type RecordItem } from '../model'
import { monitorCard } from './content'

export type MiscStore = { db?: IDBDatabase; items: RecordItem[] }
export type StorageStatus = 'saving' | 'saved' | 'failed'

function valid(item: RecordItem) {
  return (
    item &&
    item.section === 'knowledge' &&
    typeof item.id === 'string' &&
    recordTypes.knowledge.tags.includes(item.tag) &&
    [item.title, item.detail, item.body, item.date].every((v) => typeof v === 'string') &&
    Number.isFinite(item.updated) &&
    typeof item.marked === 'boolean' &&
    (item.ui == null || (typeof item.ui.html === 'string' && typeof item.ui.label === 'string'))
  )
}

// A missing key means a new library. A saved empty array means the user cleared it.
export async function openMisc(): Promise<MiscStore> {
  try {
    return await new Promise<MiscStore>((resolve, reject) => {
      const request = indexedDB.open('cabinet-misc', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('library')
      request.onerror = request.onblocked = () => reject(Error('无法打开本地存储'))
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => db.close()
        if (!db.objectStoreNames.contains('library')) {
          db.close()
          reject(Error('本地卡片库缺失'))
          return
        }
        const tx = db.transaction('library', 'readwrite')
        const store = tx.objectStore('library')
        const read = store.get('cards')
        let items: RecordItem[] = []
        read.onsuccess = () => {
          if (read.result === undefined) {
            items = [monitorCard()]
            store.put(items, 'cards')
          } else if (Array.isArray(read.result) && read.result.every(valid)) {
            items = read.result
          } else tx.abort()
        }
        tx.onabort = () => {
          db.close()
          reject(Error('无法读取本地卡片'))
        }
        tx.oncomplete = () => resolve({ db, items })
      }
    })
  } catch {
    // A read failure must never overwrite a previously saved collection.
    return { items: [monitorCard()] }
  }
}

export function useMiscStorage(store: MiscStore, items: RecordItem[]) {
  const [status, update] = useState<StorageStatus>(store.db ? 'saved' : 'failed')
  const last = useRef(store.items)
  useEffect(() => {
    if (!store.db || items === last.current) return
    last.current = items
    update('saving')
    try {
      const tx = store.db.transaction('library', 'readwrite')
      tx.objectStore('library').put(items, 'cards')
      tx.oncomplete = () => {
        if (last.current === items) update('saved')
      }
      tx.onabort = () => {
        if (last.current === items) update('failed')
      }
    } catch {
      update('failed')
    }
  }, [items, store])
  return status
}
