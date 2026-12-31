import { useEffect, useState, type MouseEvent } from 'react'
import {
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  CodeXml,
  Layers,
  Lightbulb,
  MessageCircleMore,
  Plus,
  Radio,
  SquareCheck,
  Star,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { createRecord, localDay, stamp, type RecordItem, type Thread } from '../model'
import type { LibrarySection, Section, Skin } from '../themes/skin'
import { modifier, type Objects } from '../shortcuts/clipboard'
import { primary, useCommands } from '../shortcuts/useCommands'
import { InlineCard, ExpandCard } from '../misc/InlineCard'
import { CardContent } from '../misc/CardContent'
import { isInline, uiType } from '../misc/content'
import './overview.css'

interface Props {
  skin: Skin
  entries: RecordItem[]
  threads: Thread[]
  onSelect: (page: Section) => void
  edit: (r: RecordItem) => void
  save: (r: RecordItem) => void
  openThread: (id: string) => void
  notify: (text: string) => void
}

const labels = {
  tasks: ['我的待办', '添加待办', SquareCheck],
  ideas: ['想法与思考', '记下想法', Lightbulb],
  network: ['联系人', '添加联系人', Users],
  resources: ['资源渠道', '添加资源', Radio],
  knowledge: ['Intelligent UI', '收藏交互界面', CodeXml],
  projects: ['项目', '新建项目', Layers],
} as const satisfies Partial<Record<LibrarySection, [string, string, LucideIcon]>>
type Shelf = keyof typeof labels

function dayLabel(date: string, today: string) {
  if (!date) return '未设日期'
  if (date === today) return '今天'
  const short = date.startsWith(today.slice(0, 4)) ? date.slice(5) : date
  return date < today ? '逾期 · ' + short : short
}

function useToday() {
  const [date, setDate] = useState(() => new Date())
  useEffect(() => {
    const refresh = () => setDate(new Date())
    const next = new Date(date)
    next.setHours(24, 0, 0, 0)
    const timer = window.setTimeout(refresh, Math.max(100, next.getTime() - Date.now() + 100))
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [date])
  return date
}

export function Overview({ skin, onSelect, entries, threads, edit, save, openThread, notify }: Props) {
  const date = useToday()
  const today = localDay(date)
  const [selection, setSelection] = useState<Objects>()
  const [cardId, setCardId] = useState('')
  useCommands('overview', { selection, notify, clear: () => setSelection(undefined) })

  const shelf = (section: LibrarySection) =>
    entries.filter((item) => item.section === section)
      .sort((a, b) => Number(b.marked) - Number(a.marked) || b.updated - a.updated)
  const tasks = entries.filter((item) => item.section === 'tasks').sort((a, b) =>
    Number(a.marked) - Number(b.marked) ||
    (a.date || 'z').localeCompare(b.date || 'z') ||
    b.updated - a.updated,
  )
  const remaining = tasks.filter((r) => !r.marked).length
  const ideas = shelf('ideas')
  const widgets = shelf('knowledge').filter((r) => r.tag === uiType)
  const current = widgets.find((item) => item.id === cardId) ?? widgets.find(isInline) ?? widgets[0]
  const index = widgets.indexOf(current)
  const projects = shelf('projects')
  const project = projects.find((r) => r.tag === '进行中') ?? projects[0]
  const memories = shelf('memory')

  function open(item: RecordItem | Thread) {
    return {
      title: item.title + ' · ' + modifier + '+点击选中，' + modifier + '+C 复制',
      'data-selected': selection?.items[0]?.id === item.id,
      onFocus: () => setSelection('messages' in item
        ? { kind: 'threads', items: [item] }
        : { kind: 'records', items: [item] }),
      onBlur: () => setSelection(undefined),
      onClick: (e: MouseEvent) => {
        if (primary(e)) return
        if ('messages' in item) openThread(item.id)
        else edit(item)
      },
    }
  }

  function add(id: Shelf) {
    edit(createRecord(id, id === 'knowledge' ? { tag: uiType } : {}))
  }

  function heading(id: Shelf, count: string | number) {
    const [title, action, Icon] = labels[id]
    return (
      <header className="desk-title">
        <h2>
          <button onClick={() => onSelect(id)} title={'查看全部 · ' + title}>
            <Icon aria-hidden />{title}<ChevronRight />
          </button>
        </h2>
        <small>{count}</small>
        <button className="icon-button" title={action} aria-label={action} onClick={() => add(id)}>
          <Plus />
        </button>
      </header>
    )
  }

  function empty(id: Shelf, hint?: string) {
    const [, action, Icon] = labels[id]
    const art = skin.art.empty[id]
    return (
      <button className="desk-empty" onClick={() => add(id)}>
        {art ? <img src={art} alt="" /> : <Icon aria-hidden />}
        <span>{action}{hint && <small>{hint}</small>}</span>
      </button>
    )
  }

  function directory(id: 'network' | 'resources') {
    const list = shelf(id)
    return (
      <section className="desk-panel desk-directory" data-group={id}>
        {heading(id, list.length)}
        {list.length ? (
          <div className="desk-list">
            {list.slice(0, 3).map((r) => (
              <button key={r.id} {...open(r)} data-entry={r.id}>
                {id === 'network'
                  ? <span className="desk-avatar">{Array.from(r.title)[0]}</span>
                  : <span className="desk-source">{r.tag}</span>}
                <span className="desk-text">{r.title}</span>
                {id === 'network' && <small>{r.tag}</small>}
              </button>
            ))}
          </div>
        ) : empty(id)}
      </section>
    )
  }

  return (
    <main className="overview cabinet-home" data-keys="overview">
      <div className="desk">
        <header className="desk-banner">
          {skin.art.masthead && <img className="masthead-scene" src={skin.art.masthead} alt="" />}
          {skin.art.heading && <img className="desk-laurel" src={skin.art.heading} alt="" />}
          <div>
            <h1>{skin.title}</h1>
            <p>个人工作台 <i /> <time dateTime={today}>
              {date.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })}
            </time></p>
          </div>
        </header>
        <section className="desk-project" aria-label="项目">
          {heading('projects', projects.length)}
          {project ? (
            <button className="desk-project-link" {...open(project)} data-entry={project.id}>
              <small>{project.tag}</small>
              <span className="desk-text">{project.title}</span>
              <progress aria-label="项目进度" value={project.progress} max={100} />
              <b>{project.progress}%</b>
            </button>
          ) : (
            <button className="text-link" onClick={() => add('projects')}>新建第一个项目</button>
          )}
        </section>
        <div className="desk-grid">
          <div className="desk-notes">
            <section className="desk-panel desk-tasks" data-group="tasks">
              {heading('tasks', remaining + ' 项未完成')}
              {tasks.length ? (
                <div className="desk-list">
                  {tasks.slice(0, 5).map((r) => (
                    <div className="desk-task" key={r.id} data-entry={r.id} data-done={r.marked}>
                      <button
                        className="desk-check"
                        role="checkbox"
                        aria-label={r.title}
                        aria-checked={r.marked}
                        title={r.marked ? '标为未完成' : '完成'}
                        onClick={() => save({ ...r, marked: !r.marked, updated: Date.now() })}
                      >
                        <span>{r.marked && <Check />}</span>
                      </button>
                      <button className="desk-task-name" {...open(r)}>
                        <span className="desk-text">{r.title}</span>
                        {!r.marked && r.tag !== '普通' && (
                          <small className="desk-priority" data-urgent={r.tag === '紧急'}>{r.tag}</small>
                        )}
                        <small data-late={!!r.date && r.date < today && !r.marked}>
                          {r.marked ? '已完成' : dayLabel(r.date, today)}
                        </small>
                      </button>
                    </div>
                  ))}
                </div>
              ) : empty('tasks', '记录下一件想做的事')}
            </section>

            <section className="desk-panel desk-ideas" data-group="ideas">
              {heading('ideas', ideas.length)}
              {ideas.length ? (
                <div className="desk-list">
                  {ideas.slice(0, 3).map((r) => (
                    <button className="desk-idea" key={r.id} {...open(r)} data-entry={r.id}>
                      <small className="desk-topic" data-topic={r.tag}>{r.tag}</small>
                      <span className="desk-text">
                        {r.title}
                        {r.body.trim() && r.body.trim() !== r.title && <small>{r.body}</small>}
                      </span>
                      {r.marked ? <Star className="desk-star" /> : <small>{stamp(r.updated)}</small>}
                    </button>
                  ))}
                </div>
              ) : empty('ideas', '写下一句灵感或一段思考')}
              {skin.art.footer && <img className="overview-illustration" src={skin.art.footer} alt="" />}
            </section>
          </div>

          <div className="desk-tools">
            <article className="desk-panel desk-widget" data-group="knowledge">
              <div className="desk-widget-bar">
                {heading('knowledge', '')}
                {current && (
                  <>
                    <button className="desk-text" {...open(current)}>{current.title}</button>
                    {widgets.length > 1 && (
                      <div className="desk-pages">
                        <button
                          className="icon-button"
                          title="上一张"
                          onClick={() => setCardId(widgets[(index + widgets.length - 1) % widgets.length].id)}
                        ><ChevronLeft /></button>
                        <small>{index + 1} / {widgets.length}</small>
                        <button
                          className="icon-button"
                          title="下一张"
                          onClick={() => setCardId(widgets[(index + 1) % widgets.length].id)}
                        ><ChevronRight /></button>
                      </div>
                    )}
                    {isInline(current) && <ExpandCard notify={notify} />}
                  </>
                )}
              </div>
              {!current ? empty('knowledge', '导入单文件 HTML，或粘贴 AI 生成的源码') : (
                <div className="desk-stage" key={current.id} data-entry={current.id}>
                  {isInline(current)
                    ? <InlineCard entry={current} />
                    : <CardContent entry={current} notify={notify} />}
                </div>
              )}
            </article>
            <div className="desk-connections">
              {directory('network')}
              {directory('resources')}
            </div>
          </div>
        </div>
        <footer className="desk-footer">
          <button onClick={() => onSelect('memory')}><Brain />记忆 <small>{memories.length}</small></button>
          {memories[0] && <button className="desk-text" {...open(memories[0])}>{memories[0].title}</button>}
          <i />
          <button onClick={() => onSelect('chats')}><MessageCircleMore />对话草稿 <small>{threads.length}</small></button>
          {threads[0] && <button className="desk-text" {...open(threads[0])}>{threads[0].title}</button>}
        </footer>
      </div>
    </main>
  )
}
