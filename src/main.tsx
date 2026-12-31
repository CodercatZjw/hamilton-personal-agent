import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { skin } from './themes/active'
import { palettes, usePreference } from './themes/appearance'
import type { Section } from './themes/skin'
import { openLibrary, useLibrary, type LibraryStore } from './misc/storage'
import { htmlCard, isHtml, readHtml, htmlFile, sourceOf, miscText } from './misc/content'
import { MiscEditor } from './misc/MiscEditor'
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
import { SettingsDialog, useDesktopSettings } from './ui/SettingsDialog'
import { primary } from './shortcuts/useCommands'
import { createRecord, type BoardIntent, type Card, type Message, type RecordItem } from './model'
import { fileCard, makeNote } from './board/document'
import './layout.css'
import './ui/sections.css'
import './ui/conversation.css'

document.title = skin.title + ' · 个人工作台'
function App({ store }: { store: LibraryStore }) {
  const [palette, setPalette] = usePreference('palette', palettes, 'original')
  const [active, setActive] = useState<Section>(location.hash === '#misc' ? 'knowledge' : 'overview')
  const [side, setSide] = useState(false)
  const [focus, setFocus] = useState(false)
  const [cards, setCards] = useState<Card[]>([])
  const [intent, setIntent] = useState<BoardIntent | null>(null)
  const library = useLibrary(store)
  const { entries, storage } = library
  const [editor, edit] = useState<RecordItem | null>(null)
  const Editor = editor?.section === 'knowledge' ? MiscEditor : RecordEditor
  const [search, openSearch] = useState(false)
  const [help, openHelp] = useState(false)
  const [settings, openSettings] = useState(location.hash === '#settings')
  const preferences = useDesktopSettings(settings)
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
      if (
        document.fullscreenElement ||
        e.defaultPrevented ||
        e.isComposing ||
        e.keyCode === 229 ||
        e.altKey ||
        e.shiftKey
      )
        return
      const key = e.key.toLowerCase()
      const dialog = document.querySelector('dialog[open]')
      if (primary(e) && (key === ',' || e.code === 'Comma')) {
        if (dialog && !dialog.matches('.settings-dialog')) return
        e.preventDefault()
        if (!e.repeat) openSettings((old) => !old)
      } else if ((primary(e) && (key === '/' || e.code === 'Slash')) || key === 'f1') {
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
    const unsubscribe = window.desktop?.onOpenPage((page) => {
      if (page === 'settings') openSettings(true)
      else if (page === 'misc') navigate('knowledge')
    })
    window.addEventListener('drop', prevent)
    window.addEventListener('dragover', prevent)
    return () => {
      unsubscribe?.()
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
    collect: (m: Message) => {
      const html = m.attachments.find(htmlFile)
      if (html)
        void readHtml(html)
          .then(edit)
          .catch((error) => notify(error.message))
      else if (isHtml(m.text)) edit(htmlCard(sourceOf(m.text)))
      else edit(createRecord('knowledge', { body: m.text, tag: '对话洞见', detail: '本地对话草稿' }))
    },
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
      data-storage={storage}
      data-rail={showSide}
      data-focus={focus}
    >
      <TitleBar
        skin={skin}
        palette={palette}
        setPalette={setPalette}
        localSearch={() => openSearch(true)}
        help={() => openHelp(true)}
        settings={() => openSettings(true)}
        keepOpen={!!preferences.state?.keepOpen}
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
        collect={(target, card) => {
          if (target === 'knowledge' && card.file && htmlFile(card.file)) {
            void readHtml(card.file)
              .then(edit)
              .catch((error) => notify(error.message))
          } else if (target === 'knowledge' && card.body.trim()) {
            const entry = miscText(card.body)
            edit(entry.ui ? entry : { ...entry, detail: card.file?.name || '白板便签' })
          } else
            edit(
              createRecord(target, {
                title: (card.title || card.body.trim().split('\n')[0]).slice(0, 100),
                body: card.body,
                detail: target === 'knowledge' ? card.file?.name || '白板便签' : '',
              }),
            )
        }}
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
          save={save}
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
          storage={storage}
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
        <Editor
          key={editor.id}
          item={editor}
          entries={entries}
          existing={entries.some((e) => e.id === editor.id)}
          save={(r) => {
            save(r)
            notify(entries.some((e) => e.id === r.id) ? '已更新记录' : '已添加记录')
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
      {settings && <SettingsDialog close={() => openSettings(false)} preferences={preferences} />}
      {storage === 'failed' ? (
        <div className="toast storage-warning" role="alert">
          {store.db ? '保存失败，请先重试再退出。' : '读取本机记录失败，已停止写入。请保留本次修改后重启。'}
          {store.db && <button className="text-link" onClick={library.retry}>重试保存</button>}
        </div>
      ) : note && (
        <div className="toast" role="status">
          {note}
        </div>
      )}
    </div>
  )
}
const demo = window.desktop?.isDemo ? (await import('./demo')).exampleRecords() : []
const store = await openLibrary(demo)
createRoot(document.getElementById('root')!).render(<App store={store} />)
