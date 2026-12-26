import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  BookMarked,
  Calendar,
  ChevronRight,
  Download,
  FileText,
  History,
  MessageSquarePlus,
  MessagesSquare,
  Paperclip,
  Plus,
  Search,
  SendHorizontal,
  Sparkles,
  StickyNote,
  X,
} from 'lucide-react'
import type { Skin } from '../themes/skin'
import { htmlFile } from '../misc/content'
import { bytes, clockText, download, stamp, uid, type Message, type Thread } from '../model'
import { draftText, modifier, readPaste, type Paste } from '../shortcuts/clipboard'
import { primary, useCommands, useSelection } from '../shortcuts/useCommands'
import type { Draft } from '../shortcuts/useChats'
import { PageHeader } from './Shared'

interface ConversationProps {
  skin: Skin
  thread?: Thread
  draft: Draft
  update: (data: Draft) => void
  send: () => void
  pin: (message: Message) => void
  collect: (message: Message) => void
  newChat: () => void
  history: () => void
  notify: (text: string) => void
  removeMessages: (ids: Set<string>) => void
  undoMessages: (back: boolean) => void
  full?: boolean
}

function pasteDraft({ draft, update }: ConversationProps, data: Paste, field?: HTMLTextAreaElement | null) {
  const text = draftText(data)
  const start = field?.selectionStart ?? draft.text.length
  const end = field?.selectionEnd ?? start
  const added = !field && draft.text && text ? '\n' + text : text
  update({
    text: added ? draft.text.slice(0, start) + added + draft.text.slice(end) : draft.text,
    files: [...draft.files, ...data.files],
  })
  const caret = start + added.length
  requestAnimationFrame(() => {
    const target = field ?? document.querySelector<HTMLTextAreaElement>('.composer textarea')
    if (!target || document.querySelector('dialog[open]')) return
    target.focus()
    target.setSelectionRange(caret, caret)
  })
}
const shortcuts = [
  { title: '梳理今天的待办', icon: Calendar },
  { title: '整理白板上的素材', icon: StickyNote },
  { title: '从对话中提炼知识', icon: BookMarked },
]

export function AgentPane(props: ConversationProps) {
  const { skin, thread, draft, update, send, history, newChat, collect, pin, full, notify } = props
  const input = useRef<HTMLTextAreaElement>(null)
  const upload = useRef<HTMLInputElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const count = thread?.messages.length || 0
  const selection = useSelection(thread?.messages ?? [])
  const { selected, clear } = selection
  useEffect(() => {
    clear()
  }, [thread?.id])
  useCommands('messages', {
    selection: { kind: 'messages', items: selected },
    notify,
    all: selection.all,
    clear,
    undo: (back) => {
      clear()
      props.undoMessages(back)
    },
    discard: (cut) => {
      body.current?.focus({ preventScroll: true })
      props.removeMessages(new Set(selected.map((m) => m.id)))
      clear()
      notify((cut ? '已剪切 ' : '已删除 ') + selected.length + ' 条消息 · ' + modifier + '+Z 撤销')
    },
    paste: (data) => pasteDraft(props, data),
    extra: (e) => {
      if (!primary(e) && !e.shiftKey && !e.repeat && e.key.toLowerCase() === 'n') {
        newChat()
        focus()
        return true
      }
    },
  })
  useEffect(() => {
    const host = body.current!
    host.scrollTop = host.scrollHeight
  }, [thread?.id, count])
  function focus() {
    requestAnimationFrame(() => input.current?.focus())
  }
  const submit = () => {
    if (draft.text.trim() || draft.files.length) {
      send()
      focus()
    }
  }
  const prompt = (title: string) => {
    update({ ...draft, text: [draft.text, title].filter(Boolean).join('\n') })
    focus()
  }
  function add(files: File[]) {
    update({ ...draft, files: [...draft.files, ...files] })
    focus()
  }
  return (
    <aside
      className={full ? 'agent full' : 'agent'}
      aria-label="个人 AI 参谋"
      data-keys="messages"
      tabIndex={-1}
      onClick={(e) => {
        if (!(e.target as Element).closest('.message,button')) clear()
      }}
    >
      <header className="identity">
        <img className="portrait" src={skin.art.portrait} alt="" />
        <div>
          <h2>{skin.agentName}</h2>
          <p>{skin.agentRole}</p>
          <span className="offline">本地草稿 · 未连接 AI</span>
        </div>
        <button
          className="icon-button"
          title="新对话"
          onClick={() => {
            newChat()
            focus()
          }}
        >
          <MessageSquarePlus />
        </button>
      </header>
      <div className="chat-head">
        <span aria-live="polite">
          {selected.length ? '已选 ' + selected.length + ' 条消息' : thread?.title || '新对话'}
        </span>
        {!full && (
          <button onClick={history} title="查看全部对话">
            <History />
            全部对话
            <ChevronRight />
          </button>
        )}
      </div>
      <div className={'conversation' + (count ? '' : ' empty-chat')} ref={body} tabIndex={-1}>
        {!count ? (
          <button className="welcome" onClick={focus}>
            {skin.art.conversation && <img src={skin.art.conversation} alt="" />}
            <h3>与 {skin.agentName} 开始对话</h3>
            <p>消息只留在本次会话中</p>
          </button>
        ) : (
          thread!.messages.map((m) => (
            <article key={m.id} className="message" {...selection.itemProps(m)}>
              <div className="bubble">
                {m.text && <p>{m.text}</p>}
                {m.attachments.map((file, i) => (
                  <button
                    title="另存原文件"
                    className="chat-file"
                    key={i}
                    onClick={(e) => {
                      if (primary(e) || e.shiftKey) {
                        e.currentTarget.closest('article')?.focus({ preventScroll: true })
                        selection.select(m, e)
                      } else download(file, file.name)
                    }}
                  >
                    <FileText />
                    <span>
                      {file.name}
                      <small>{bytes(file.size)}</small>
                    </span>
                    <Download />
                  </button>
                ))}
              </div>
              <div className="message-actions">
                {(m.text || m.attachments.some(htmlFile)) && (
                  <button title="摘录到 Misc" onClick={() => collect(m)}>
                    <BookMarked />
                  </button>
                )}
                <button title="放到工作台" onClick={() => pin(m)}>
                  <StickyNote />
                </button>
                <span>草稿 · {clockText(m.time)}</span>
              </div>
            </article>
          ))
        )}
      </div>
      {!count && !full && (
        <section className="suggestions">
          <h3>
            <Sparkles />
            快捷提问
          </h3>
          {shortcuts.map(({ title, icon: Icon }) => (
            <button key={title} onClick={() => prompt(title)}>
              <Icon />
              <span>{title}</span>
              <ArrowUpRight />
            </button>
          ))}
        </section>
      )}
      <div className="composer">
        {draft.files.length > 0 && (
          <div className="attachments">
            {draft.files.map((file, i) => (
              <button
                key={i}
                title={'移除 ' + file.name}
                onClick={() => update({ ...draft, files: draft.files.filter((_, index) => i !== index) })}
              >
                <FileText />
                <span>{file.name}</span>
                <X />
              </button>
            ))}
          </div>
        )}
        <textarea
          aria-label="对话草稿"
          ref={input}
          onFocus={clear}
          value={draft.text}
          placeholder={'与 ' + skin.agentName + ' 对话…'}
          onChange={(e) => update({ ...draft, text: e.target.value })}
          onPaste={(e) => {
            const payload = readPaste(e.clipboardData)
            if (payload.files.length) {
              e.preventDefault()
              pasteDraft(props, payload, e.currentTarget)
            }
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
            if (e.key === 'Escape') {
              e.preventDefault()
              body.current?.focus({ preventScroll: true })
            } else if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              if (!e.repeat) submit()
            }
          }}
        />
        <footer>
          <input
            ref={upload}
            multiple
            hidden
            type="file"
            onChange={(e) => {
              add(Array.from(e.target.files ?? []))
              e.target.value = ''
            }}
          />
          <button className="icon-button" title="附加文件" onClick={() => upload.current?.click()}>
            <Paperclip />
          </button>
          <span>Enter 记入对话</span>
          <button aria-label="记入本地对话" title="记入本地对话" className="send" onClick={submit}>
            <SendHorizontal />
          </button>
        </footer>
      </div>
    </aside>
  )
}

export function AllChats({
  threads,
  selectThread,
  addThreads,
  removeThreads,
  undoThreads,
  ...props
}: ConversationProps & {
  threads: Thread[]
  selectThread: (id: string) => void
  addThreads: (groups: Message[][]) => string[]
  removeThreads: (ids: Set<string>) => void
  undoThreads: (back: boolean) => void
}) {
  const [q, setQ] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const filtered = threads.filter((t) =>
    [t.title, ...t.messages.map((m) => m.text)].join(' ').toLowerCase().includes(q.toLowerCase()),
  )
  const selection = useSelection(filtered)
  const { selected, clear } = selection
  function duplicate(items: Thread[]) {
    const copies = items.map((t) => t.messages.map((m) => ({ ...m, id: uid() })))
    const ids = addThreads(copies)
    setQ('')
    selection.set(ids)
    list.current?.focus({ preventScroll: true })
    requestAnimationFrame(() =>
      list.current?.querySelector('[data-selected="true"]')?.scrollIntoView({ block: 'nearest' }),
    )
    props.notify('已添加 ' + ids.length + ' 个对话 · ' + modifier + '+Z 撤销')
  }
  useCommands('history', {
    selection: { kind: 'threads', items: selected },
    notify: props.notify,
    all: selection.all,
    clear,
    undo: (back) => {
      clear()
      undoThreads(back)
    },
    discard: (cut) => {
      list.current?.focus({ preventScroll: true })
      removeThreads(new Set(selected.map((t) => t.id)))
      clear()
      props.notify((cut ? '已剪切 ' : '已删除 ') + selected.length + ' 个对话 · ' + modifier + '+Z 撤销')
    },
    duplicate: () => duplicate(selected),
    paste: (data) => {
      if (data.objects?.kind === 'threads') duplicate(data.objects.items)
      else pasteDraft(props, data)
    },
    extra: (e) => {
      if (!primary(e) && !e.repeat && !e.shiftKey && e.key.toLowerCase() === 'n') {
        clear()
        props.newChat()
        requestAnimationFrame(() =>
          document.querySelector<HTMLTextAreaElement>('.composer textarea')?.focus(),
        )
        return true
      }
    },
  })
  return (
    <main className="chats-page" data-keys="history">
      <div
        className="history"
        tabIndex={-1}
        onClick={(e) => {
          if (!(e.target as Element).closest('.history-list button')) clear()
        }}
      >
        <PageHeader
          title="对话"
          description={
            selected.length
              ? '已选 ' + selected.length + ' / ' + filtered.length + ' 个对话'
              : '全部对话 · ' + threads.length
          }
        />
        <div className="local-search">
          <Search />
          <input
            type="search"
            aria-label="搜索对话内容"
            placeholder="搜索对话内容"
            value={q}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) {
                e.preventDefault()
                list.current?.focus({ preventScroll: true })
              }
            }}
            onChange={(e) => {
              clear()
              setQ(e.target.value)
            }}
          />
        </div>
        <button className="outline-button" onClick={props.newChat}>
          <Plus />
          新对话
        </button>
        <div className="history-list" tabIndex={-1} ref={list}>
          {!filtered.length && (
            <div className="no-history">
              <MessagesSquare />
              {q ? '未找到相关对话' : '暂无对话记录'}
            </div>
          )}
          {filtered.map((t) => (
            <button
              key={t.id}
              aria-current={t.id === props.thread?.id ? 'true' : undefined}
              data-selected={selection.chosen.has(t.id)}
              aria-pressed={selection.chosen.has(t.id)}
              onClick={(e) => {
                selection.select(t, e)
                if (!primary(e) && !e.shiftKey) selectThread(t.id)
              }}
            >
              <div>
                <strong>{t.title}</strong>
                <small>{stamp(t.updated)}</small>
              </div>
              <p>{t.messages.at(-1)?.text || (t.messages.length ? '附件' : '暂无消息')}</p>
            </button>
          ))}
        </div>
      </div>
      <AgentPane {...props} full />
    </main>
  )
}
