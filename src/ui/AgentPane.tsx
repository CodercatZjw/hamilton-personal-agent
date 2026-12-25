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
import { bytes, clockText, download, stamp, type Message, type Thread } from '../model'
import { PageHeader } from './Shared'

export interface Draft {
  text: string
  files: File[]
}
interface ConversationProps {
  skin: Skin
  thread?: Thread
  draft: Draft
  update: (data: Draft) => void
  send: () => void
  pin: (message: Message) => void
  collect: (text: string) => void
  newChat: () => void
  history: () => void
  full?: boolean
}
const shortcuts = [
  { title: '梳理今天的待办', icon: Calendar },
  { title: '整理白板上的素材', icon: StickyNote },
  { title: '从对话中提炼知识', icon: BookMarked },
]

export function AgentPane(props: ConversationProps) {
  const { skin, thread, draft, update, send, history, newChat, collect, pin, full } = props
  const input = useRef<HTMLTextAreaElement>(null)
  const upload = useRef<HTMLInputElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const count = thread?.messages.length || 0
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
    <aside className={full ? 'agent full' : 'agent'} aria-label="个人 AI 参谋">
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
        <span>{thread?.title || '新对话'}</span>
        {!full && (
          <button onClick={history} title="查看全部对话">
            <History />
            全部对话
            <ChevronRight />
          </button>
        )}
      </div>
      <div className={'conversation' + (count ? '' : ' empty-chat')} ref={body}>
        {!count ? (
          <button className="welcome" onClick={focus}>
            {skin.art.conversation && <img src={skin.art.conversation} alt="" />}
            <h3>与 {skin.agentName} 开始对话</h3>
            <p>消息只留在本次会话中</p>
          </button>
        ) : (
          thread!.messages.map((m) => (
            <article key={m.id} className="message">
              <div className="bubble">
                {m.text && <p>{m.text}</p>}
                {m.attachments.map((file, i) => (
                  <button
                    title="另存原文件"
                    className="chat-file"
                    key={i}
                    onClick={() => download(file, file.name)}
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
                {m.text && (
                  <button title="摘录为知识条目" onClick={() => collect(m.text)}>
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
          value={draft.text}
          placeholder={'与 ' + skin.agentName + ' 对话…'}
          onChange={(e) => update({ ...draft, text: e.target.value })}
          onPaste={(e) => {
            if (e.clipboardData.files.length) {
              e.preventDefault()
              add(Array.from(e.clipboardData.files))
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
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
  ...props
}: ConversationProps & {
  threads: Thread[]
  selectThread: (id: string) => void
}) {
  const [q, setQ] = useState('')
  const filtered = threads.filter((t) =>
    [t.title, ...t.messages.map((m) => m.text)].join(' ').toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <main className="chats-page">
      <div className="history">
        <PageHeader title="对话" description={'全部对话 · ' + threads.length} />
        <div className="local-search">
          <Search />
          <input type="search" placeholder="搜索对话内容" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="outline-button" onClick={props.newChat}>
          <Plus />
          新对话
        </button>
        <div className="history-list">
          {!filtered.length && (
            <div className="no-history">
              <MessagesSquare />
              {q ? '未找到相关对话' : '暂无对话记录'}
            </div>
          )}
          {filtered.map((t) => (
            <button key={t.id} aria-pressed={t.id === props.thread?.id} onClick={() => selectThread(t.id)}>
              <div>
                <strong>{t.title}</strong>
                <small>{stamp(t.updated)}</small>
              </div>
              <p>{t.messages.at(-1)?.text || '附件'}</p>
            </button>
          ))}
        </div>
      </div>
      <AgentPane {...props} full />
    </main>
  )
}
