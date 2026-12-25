import {
  BookOpen, Brain, ChartNoAxesColumnIncreasing, ChevronRight,
  Layers, Lightbulb, MessageCircleMore, SquareCheck, Users,
  type LucideIcon,
} from 'lucide-react'
import type { Section, Skin } from '../themes/skin'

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
  { id: 'people', title: '关键联系人', unit: '位', icon: Users, empty: '还没有联系人' },
  { id: 'memory', title: '记忆更新', unit: '条', icon: Brain, empty: '暂无记忆更新' },
]

const metrics = [
  { title: '待办', icon: SquareCheck },
  { title: '活跃项目', icon: Layers },
  { title: '新增记忆', icon: BookOpen },
  { title: '关键联系人', icon: Users },
]

function Summary() {
  return (
    <section className="summary metal-rim" aria-label="今日总览">
      <h2><ChartNoAxesColumnIncreasing />今日总览</h2>
      {metrics.map(({ title, icon: Icon }) => (
        <div key={title} className="metric"><Icon /><span>{title}</span><b>0</b></div>
      ))}
    </section>
  )
}

function OverviewCard({ panel, skin }: { panel: Panel; skin: Skin }) {
  const Icon = panel.icon
  const art = skin.art.empty[panel.id]
  return (
    <section className="panel metal-rim" aria-labelledby={panel.id} data-panel={panel.id}>
      <header>
        <Icon />
        <h2 id={panel.id}>{panel.title}</h2>
        <span className="count">0 {panel.unit}</span>
        <button disabled>查看全部<ChevronRight /></button>
      </header>
      <div className="empty-panel">
        {art && <img className="panel-illustration" src={art} alt="" />}
        <p>{panel.empty}</p>
      </div>
    </section>
  )
}

export function Overview({ skin }: { skin: Skin }) {
  return (
    <main className="overview">
      <header className="masthead">
        {skin.art.masthead && <img className="masthead-scene" src={skin.art.masthead} alt="" />}
        {skin.art.heading && <img className="masthead-ornament" src={skin.art.heading} alt="" />}
        <div className="heading">
          <h1>{skin.title}</h1>
          <p>{skin.subtitle}</p>
        </div>
      </header>
      <Summary />
      <div className="panels">
        {panels.map(panel => <OverviewCard key={panel.id} skin={skin} panel={panel} />)}
      </div>
      {skin.art.footer && <img className="overview-illustration" src={skin.art.footer} alt="" />}
    </main>
  )
}
