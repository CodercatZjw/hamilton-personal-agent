import {
  BookOpen, Brain, House, Inbox, Layers, Lightbulb, MessagesSquare,
  Radio, Share2, SquareCheck, type LucideIcon,
} from 'lucide-react'
import type { Skin } from '../themes/skin'

const navigation: { name: string; icon: LucideIcon; selected?: true; count?: number }[] = [
  { name: '总览', icon: House, selected: true },
  { name: '工作台', icon: Inbox, count: 0 },
  { name: '待办与定时任务', icon: SquareCheck },
  { name: '对话', icon: MessagesSquare },
  { name: '项目', icon: Layers },
  { name: 'Ideas & 思考', icon: Lightbulb },
  { name: '记忆', icon: Brain },
  { name: '社交网络', icon: Share2 },
  { name: '资源渠道', icon: Radio },
  { name: '知识整理', icon: BookOpen },
]

export function Navigation({ skin }: { skin: Skin }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        {skin.art.brand && <img aria-hidden src={skin.art.brand} alt="" />}
        我的 AI Agent
      </div>
      <nav aria-label="主导航">
        {navigation.map(({ name, icon: Icon, selected, count }) => (
          <button type="button" disabled className="nav-item" key={name}
            aria-current={selected ? 'page' : undefined}>
            <Icon /><span>{name}</span>
            {count !== undefined && <span className="nav-count">{count}</span>}
          </button>
        ))}
      </nav>
      <div className="sidebar-art" aria-hidden="true">
        {skin.art.sidebar && <img className="sidebar-illustration" src={skin.art.sidebar} alt="" />}
        {skin.sidebarMotto && (
          <div className="motto">
            {skin.sidebarMotto.map((part) => <span key={part}>{part}</span>)}
          </div>
        )}
      </div>
    </aside>
  )
}
