import { useState } from 'react'
import {
  BookOpen,
  Brain,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  Layers,
  Lightbulb,
  MessageCircleMore,
  SquareCheck,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { Section, Skin } from '../themes/skin'
import { localDay, stamp, type RecordItem, type Thread } from '../model'
import { modifier, type Objects } from '../shortcuts/clipboard'
import { primary, useCommands } from '../shortcuts/useCommands'

interface Panel {
  id: Section
  title: string
  unit: string
  icon: LucideIcon
  empty: string
}
const panels: readonly Panel[] = [
  { id: 'tasks', title: '今日待办', unit: '项', icon: SquareCheck, empty: '今日暂无待办' },
  { id: 'chats', title: '最近对话', unit: '条', icon: MessageCircleMore, empty: '暂无对话记录' },
  { id: 'projects', title: '活跃项目', unit: '个', icon: Layers, empty: '暂无活跃项目' },
  { id: 'ideas', title: '灵感草稿', unit: '条', icon: Lightbulb, empty: '还没有灵感草稿' },
  { id: 'network', title: '联系人', unit: '位', icon: Users, empty: '还没有联系人' },
  { id: 'memory', title: '记忆更新', unit: '条', icon: Brain, empty: '暂无记忆更新' },
]
const metrics = [
  { title: '待办', icon: SquareCheck, id: 'tasks' },
  { title: '活跃项目', icon: Layers, id: 'projects' },
  { title: '新增记忆', icon: BookOpen, id: 'memory' },
  { title: '联系人', icon: Users, id: 'network' },
] as const

interface Props {
  skin: Skin
  entries: RecordItem[]
  threads: Thread[]
  onSelect: (page: Section) => void
  edit: (r: RecordItem) => void
  openThread: (id: string) => void
  notify: (text: string) => void
}

export function Overview({ skin, onSelect, entries, threads, edit, openThread, notify }: Props) {
  const [selection, setSelection] = useState<Objects>()
  useCommands('overview', { selection, notify, clear: () => setSelection(undefined) })
  const today = localDay()
  const forPanel = (id: Section) =>
    id === 'chats'
      ? threads
      : entries.filter((r) => {
          if (r.section !== id) return false
          if (id === 'tasks') return !r.marked && r.date === today
          if (id === 'projects') return r.tag === '进行中'
          return true
        })
  return (
    <main className="overview" data-keys="overview">
      <header className="masthead">
        {skin.art.masthead && <img className="masthead-scene" src={skin.art.masthead} alt="" />}
        {skin.art.heading && <img className="masthead-ornament" src={skin.art.heading} alt="" />}
        <div className="heading">
          <h1>{skin.title}</h1>
          <p>{skin.subtitle}</p>
        </div>
      </header>
      <section className="summary" aria-label="今日总览">
        <h2>
          <ChartNoAxesColumnIncreasing />
          今日总览
        </h2>
        {metrics.map(({ title, icon: Icon, id }) => (
          <button key={title} onClick={() => onSelect(id)}>
            <Icon />
            <span>{title}</span>
            <b>{forPanel(id).length}</b>
          </button>
        ))}
      </section>
      <div className="panels">
        {panels.map(({ title, icon: Icon, empty, id, unit }) => {
          const rows = forPanel(id)
          const illustration = skin.art.empty[id]
          return (
            <section className="panel" key={id}>
              <header>
                <Icon />
                <h2>{title}</h2>
                <small>
                  {rows.length} {unit}
                </small>
                <button className="text-link" onClick={() => onSelect(id)}>
                  查看全部
                  <ChevronRight />
                </button>
              </header>
              {rows.length ? (
                <div className="mini-list">
                  {rows.map((item) => (
                    <button
                      key={item.id}
                      title={modifier + '+点击选中，' + modifier + '+C 复制'}
                      data-selected={selection?.items[0]?.id === item.id}
                      onFocus={() =>
                        setSelection(
                          'messages' in item
                            ? { kind: 'threads', items: [item] }
                            : { kind: 'records', items: [item] },
                        )
                      }
                      onBlur={() => setSelection(undefined)}
                      onClick={(e) => {
                        if (primary(e)) return
                        if ('messages' in item) openThread(item.id)
                        else edit(item)
                      }}
                    >
                      <span>{item.title}</span>
                      <small>{'messages' in item ? stamp(item.updated) : item.tag}</small>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="empty-panel">
                  {illustration ? <img src={illustration} alt="" /> : <Icon />}
                  <span>{empty}</span>
                </div>
              )}
            </section>
          )
        })}
      </div>
      {skin.art.footer && <img className="overview-illustration" src={skin.art.footer} alt="" />}
    </main>
  )
}
