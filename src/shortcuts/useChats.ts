import { useState } from 'react'
import { uid, type Message, type Thread } from '../model'
import { initial, push, step, type Changes } from './useJournal'

export interface Draft {
  text: string
  files: File[]
}
type Chat = { messages: Changes<Message>; created: number; draft: Draft }
interface Store {
  ids: Changes<string>
  chats: Record<string, Chat>
}
const blank = (): Draft => ({ text: '', files: [] })

// Only the list of IDs is journaled at the top level. Restoring a removed thread
// never rolls back newer messages in other threads, or an unsent draft.
function revise(old: Store, ids: string[], additions: Record<string, Chat> = {}): Store {
  const history = push(old.ids, ids)
  const live = new Set([...history.before.flat(), ...ids])
  const chats = { ...old.chats, ...additions }
  for (const id of Object.keys(chats)) if (!live.has(id)) delete chats[id]
  return { ids: history, chats }
}

export function useChats() {
  const [store, set] = useState<Store>({ ids: initial<string>(), chats: {} })
  const [current, selectThread] = useState<string | null>(null)
  const [newDraft, setNewDraft] = useState<Draft>(blank)
  const threads: Thread[] = store.ids.now
    .map((id) => {
      const chat = store.chats[id]
      const messages = chat.messages.now
      const first = messages[0]
      return {
        id,
        messages,
        title: (first?.text.split('\n')[0] || first?.attachments[0]?.name || '空白对话').slice(0, 54),
        updated: messages.at(-1)?.time ?? chat.created,
      }
    })
    .sort((a, b) => b.updated - a.updated)
  const thread = threads.find((t) => t.id === current)
  const draft = thread ? store.chats[thread.id].draft : newDraft

  function amend(change: (chat: Chat) => Chat) {
    if (!thread) return
    const id = thread.id
    set((old) => ({ ...old, chats: { ...old.chats, [id]: change(old.chats[id]) } }))
  }
  function update(value: Draft) {
    if (thread) amend((chat) => ({ ...chat, draft: value }))
    else setNewDraft(value)
  }
  function addThreads(groups: Message[][]) {
    const created = Date.now()
    const ids = groups.map(() => uid())
    const added: Record<string, Chat> = {}
    ids.forEach((id, i) => {
      added[id] = { created, messages: initial(groups[i]), draft: blank() }
    })
    set((old) => revise(old, [...ids, ...old.ids.now], added))
    selectThread(ids[0])
    return ids
  }
  function send() {
    const text = draft.text.trim()
    if (!text && !draft.files.length) return
    const msg: Message = { id: uid(), text, time: Date.now(), attachments: draft.files }
    if (thread)
      amend((chat) => ({
        ...chat,
        draft: blank(),
        messages: push(chat.messages, [...chat.messages.now, msg]),
      }))
    else {
      addThreads([[msg]])
      setNewDraft(blank())
    }
  }
  function removeMessages(ids: Set<string>) {
    amend((chat) => ({
      ...chat,
      messages: push(
        chat.messages,
        chat.messages.now.filter((m) => !ids.has(m.id)),
      ),
    }))
  }
  function removeThreads(ids: Set<string>) {
    set((old) =>
      revise(
        old,
        old.ids.now.filter((id) => !ids.has(id)),
      ),
    )
  }
  const undoMessages = (back: boolean) => amend((chat) => ({ ...chat, messages: step(chat.messages, back) }))
  const undoThreads = (back: boolean) => set((old) => ({ ...old, ids: step(old.ids, back) }))
  return {
    threads,
    thread,
    draft,
    update,
    send,
    selectThread,
    addThreads,
    removeThreads,
    removeMessages,
    undoMessages,
    undoThreads,
  }
}
