import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { skin } from './themes/active'
import type { Section } from './themes/skin'
import { TitleBar } from './ui/TitleBar'
import { Navigation } from './ui/Navigation'
import { Overview } from './ui/Overview'
import { AgentPane, AllChats, type Draft } from './ui/AgentPane'
import { Workbench } from './ui/Workbench'
import { RecordEditor, SectionPage } from './ui/SectionPage'
import { SearchDialog } from './ui/SearchDialog'
import {
  createRecord,
  uid,
  type BoardIntent,
  type Card,
  type Message,
  type RecordItem,
  type Thread,
} from './model'
import { fileCard, makeNote } from './board/document'
import './layout.css'
import './ui/sections.css'
import './ui/conversation.css'

document.title = skin.title + ' · Codex Vibe 实验版'
function App() {
  const [active, setActive] = useState<Section>('workspace')
  const [side, setSide] = useState(true)
  const [focus, setFocus] = useState(false)
  const [cards, setCards] = useState<Card[]>([])
  const [intent, setIntent] = useState<BoardIntent | null>(null)
  const [entries, setEntries] = useState<RecordItem[]>([])
  const [editor, edit] = useState<RecordItem | null>(null)
  const [search, openSearch] = useState(false)
  const [note, message] = useState('')
  const timeout = useRef<number | undefined>(undefined)
  const [threads, setThreads] = useState<Thread[]>([])
  const [chatId, setChatId] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const draftKey = chatId ?? 'new'
  const draft = drafts[draftKey] ?? { text: '', files: [] }
  const update = (data: Draft) => setDrafts((old) => ({ ...old, [draftKey]: data }))
  const showSide = active !== 'chats' && side && !focus
  function notify(text: string) {
    message(text)
    window.clearTimeout(timeout.current)
    timeout.current = window.setTimeout(() => message(''), 2300)
  }
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault()
        openSearch(true)
      }
    }
    const prevent = (e: DragEvent) => e.preventDefault()
    document.addEventListener('keydown', shortcut)
    window.addEventListener('drop', prevent)
    window.addEventListener('dragover', prevent)
    return () => {
      document.removeEventListener('keydown', shortcut)
      window.removeEventListener('drop', prevent)
      window.removeEventListener('dragover', prevent)
      clearTimeout(timeout.current)
    }
  }, [])
  function navigate(section: Section) {
    if (section !== 'workspace') setFocus(false)
    setActive(section)
  }
  function board(action: BoardIntent) {
    navigate('workspace')
    setIntent(action)
  }
  function create(target: Section | 'file') {
    if (target === 'file') board({ type: 'import' })
    else if (target === 'workspace') board({ type: 'note' })
    else if (target === 'chats') {
      setChatId(null)
      navigate('chats')
    } else if (target !== 'overview') edit(createRecord(target))
  }
  function save(item: RecordItem) {
    setEntries((old) => [item, ...old.filter((entry) => entry.id !== item.id)])
  }
  function openThread(id: string) {
    setChatId(id)
    navigate('chats')
  }
  function send() {
    const text = draft.text.trim()
    if (!text && !draft.files.length) return
    const time = Date.now()
    const msg: Message = { id: uid(), text, time, attachments: draft.files }
    const thread = threads.find((t) => t.id === chatId) || {
      id: uid(),
      title: (text.split('\n')[0] || draft.files[0]?.name || '新对话').slice(0, 54),
      messages: [],
      updated: time,
    }
    const updated = { ...thread, updated: time, messages: [...thread.messages, msg] }
    setThreads((old) => [updated, ...old.filter((t) => t.id !== updated.id)])
    update({ text: '', files: [] })
    setChatId(updated.id)
  }
  const conversation = {
    skin,
    draft,
    update,
    send,
    thread: threads.find((t) => t.id === chatId),
    history: () => navigate('chats'),
    newChat: () => setChatId(null),
    collect: (text: string) =>
      edit(createRecord('knowledge', { body: text, tag: '对话洞见', detail: '本地对话草稿' })),
    pin: async (m: Message) => {
      try {
        const linked = await Promise.all(m.attachments.map(fileCard))
        if (m.text) linked.unshift(makeNote(m.text))
        board({ type: 'cards', cards: linked })
      } catch {
        notify('附件无法读取，原消息仍保留在对话中')
      }
    },
  }
  return (
    <div
      className="workspace"
      data-skin={skin.id}
      data-section={active}
      data-rail={showSide}
      data-focus={focus}
    >
      <TitleBar
        skin={skin}
        localSearch={() => openSearch(true)}
        side={showSide}
        create={create}
        navigate={navigate}
        schedule={entries
          .filter((r) => r.section === 'schedule' && !r.marked)
          .sort((a, b) => a.date.localeCompare(b.date))}
        toggleSide={() => {
          if (active === 'chats') {
            navigate('workspace')
            setSide(true)
          } else {
            setFocus(false)
            setSide(!showSide)
          }
        }}
      />
      {!focus && (
        <Navigation
          skin={skin}
          active={active}
          onSelect={navigate}
          cardCount={cards.length}
          tasks={entries.filter((r) => r.section === 'tasks' && !r.marked).length}
        />
      )}
      <Workbench
        visible={active === 'workspace'}
        cards={cards}
        setCards={setCards}
        collect={(target, card) =>
          edit(
            createRecord(target, {
              title: (card.title || card.body.trim().split('\n')[0]).slice(0, 100),
              body: card.body,
              detail: target === 'knowledge' ? card.file?.name || '工作台便签' : '',
            }),
          )
        }
        intent={intent}
        handled={() => setIntent(null)}
        focus={focus}
        toggleFocus={() => setFocus(!focus)}
        notify={notify}
      />
      {active === 'overview' && (
        <Overview
          skin={skin}
          entries={entries}
          threads={threads}
          onSelect={navigate}
          openThread={openThread}
          edit={edit}
        />
      )}
      {active === 'chats' && <AllChats {...conversation} threads={threads} selectThread={setChatId} />}
      {active !== 'overview' && active !== 'workspace' && active !== 'chats' && (
        <SectionPage
          key={active}
          section={active}
          entries={entries}
          edit={edit}
          save={save}
          notify={notify}
          pin={(body) => board({ type: 'note', body })}
        />
      )}
      {showSide && <AgentPane {...conversation} />}
      {editor && (
        <RecordEditor
          key={editor.id}
          item={editor}
          existing={entries.some((e) => e.id === editor.id)}
          save={(r) => {
            save(r)
            notify('已保留在本次会话中')
          }}
          close={() => edit(null)}
          remove={(id) => setEntries((old) => old.filter((r) => r.id !== id))}
        />
      )}
      {search && (
        <SearchDialog
          cards={cards}
          entries={entries}
          threads={threads}
          navigate={navigate}
          edit={edit}
          openThread={openThread}
          focusCard={(id) => board({ type: 'focus', id })}
          close={() => openSearch(false)}
        />
      )}
      {note && (
        <div className="toast" role="status">
          {note}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
