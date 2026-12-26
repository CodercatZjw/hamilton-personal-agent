import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { skin } from './themes/active'
import { palettes, usePreference } from './themes/appearance'
import type { LibrarySection, Section } from './themes/skin'
import { useJournal } from './shortcuts/useJournal'
import { modifier } from './shortcuts/clipboard'
import { TitleBar } from './ui/TitleBar'
import { Navigation } from './ui/Navigation'
import { Overview } from './ui/Overview'
import { AgentPane, AllChats } from './ui/AgentPane'
import { useChats } from './shortcuts/useChats'
import { Workbench } from './ui/Workbench'
import { RecordEditor, SectionPage } from './ui/SectionPage'
import { SearchDialog } from './ui/SearchDialog'
import { ShortcutsDialog } from './ui/ShortcutsDialog'
import { primary } from './shortcuts/useCommands'
import { createRecord, type BoardIntent, type Card, type Message, type RecordItem } from './model'
import { fileCard, makeNote } from './board/document'
import './layout.css'
import './ui/sections.css'
import './ui/conversation.css'

document.title = skin.title + ' · Codex Vibe 实验版 · 快捷键'
function App() {
  const [palette, setPalette] = usePreference('palette', palettes, 'original')
  const [active, setActive] = useState<Section>('workspace')
  const [side, setSide] = useState(true)
  const [focus, setFocus] = useState(false)
  const [cards, setCards] = useState<Card[]>([])
  const [intent, setIntent] = useState<BoardIntent | null>(null)
  const library = useJournal<RecordItem, LibrarySection>()
  const entries = library.items
  const [editor, edit] = useState<RecordItem | null>(null)
  const [search, openSearch] = useState(false)
  const [help, openHelp] = useState(false)
  const [note, message] = useState('')
  const timeout = useRef<number | undefined>(undefined)
  const { threads, selectThread, addThreads, removeThreads, undoThreads, ...chat } = useChats()
  const showSide = active !== 'chats' && side && !focus
  function notify(text: string) {
    message(text)
    window.clearTimeout(timeout.current)
    timeout.current = window.setTimeout(() => message(''), 2300)
  }
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.altKey || e.shiftKey) return
      const key = e.key.toLowerCase()
      const dialog = document.querySelector('dialog[open]')
      if ((primary(e) && (key === '/' || e.code === 'Slash')) || key === 'f1') {
        if (dialog && !dialog.matches('.shortcuts-dialog')) return
        e.preventDefault()
        if (!e.repeat) openHelp((old) => !old)
      } else if (primary(e) && !dialog && (key === 'k' || key === 'f')) {
        e.preventDefault()
        if (e.repeat) return
        const local =
          key === 'f' && document.querySelector<HTMLInputElement>('main:not([hidden]) .local-search input')
        if (local) {
          local.focus()
          local.select()
        } else openSearch(true)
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
      selectThread(null)
      navigate('chats')
    } else if (target !== 'overview') edit(createRecord(target))
  }
  function save(item: RecordItem) {
    library.change(item.section, (old) => [item, ...old.filter((entry) => entry.id !== item.id)])
  }
  function openThread(id: string) {
    selectThread(id)
    navigate('chats')
  }
  const conversation = {
    skin,
    ...chat,
    notify,
    history: () => navigate('chats'),
    newChat: () => selectThread(null),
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
      data-palette={palette}
      data-section={active}
      data-rail={showSide}
      data-focus={focus}
    >
      <TitleBar
        skin={skin}
        palette={palette}
        setPalette={setPalette}
        localSearch={() => openSearch(true)}
        help={() => openHelp(true)}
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
          cardCount={cards.filter((c) => !c.stroke).length}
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
          notify={notify}
          entries={entries}
          threads={threads}
          onSelect={navigate}
          openThread={openThread}
          edit={edit}
        />
      )}
      {active === 'chats' && (
        <AllChats
          {...conversation}
          threads={threads}
          selectThread={selectThread}
          addThreads={addThreads}
          removeThreads={removeThreads}
          undoThreads={undoThreads}
        />
      )}
      {active !== 'overview' && active !== 'workspace' && active !== 'chats' && (
        <SectionPage
          key={active}
          section={active}
          entries={entries}
          edit={edit}
          save={save}
          change={(updater) => library.change(active, updater)}
          undo={(back) => library.undo(active, back)}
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
          remove={(id) => {
            library.change(editor.section, (old) => old.filter((r) => r.id !== id))
            notify('已删除 · 在对应列表按 ' + modifier + '+Z 撤销')
          }}
        />
      )}
      {help && <ShortcutsDialog close={() => openHelp(false)} />}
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
