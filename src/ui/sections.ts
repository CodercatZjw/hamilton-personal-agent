import {
  LayoutDashboard,
  Brain,
  CalendarClock,
  House,
  PanelsTopLeft,
  Layers,
  Lightbulb,
  MessagesSquare,
  Radio,
  Share2,
  SquareCheck,
  type LucideIcon,
} from 'lucide-react'
import type { Section } from '../themes/skin'

export interface NavItem {
  id: Section
  name: string
  icon: LucideIcon
  groupStart?: boolean
  description: string
  action?: string
  empty?: string
}

export const navigation: readonly NavItem[] = [
  { id: 'overview', name: '总览', icon: House, description: '今天的事项与近期活动' },
  { id: 'workspace', name: '白板', icon: PanelsTopLeft, description: '自由白板' },
  {
    id: 'tasks',
    name: '待办',
    icon: SquareCheck,
    groupStart: true,
    description: '按日期和优先级安排下一步',
    action: '添加待办',
    empty: '还没有待办事项',
  },
  {
    id: 'ideas',
    name: '想法与思考',
    icon: Lightbulb,
    description: '记住灵感，也可以把它变成一项待办',
    action: '记下想法',
    empty: '还没有想法',
  },
  {
    id: 'knowledge',
    name: '卡片库',
    icon: LayoutDashboard,
    description: '收藏 Intelligent UI、数据与摘录',
    action: '添加卡片',
    empty: '还没有卡片',
  },
  {
    id: 'projects',
    name: '项目',
    icon: Layers,
    description: '记录项目进度和下一步计划',
    action: '新建项目',
    empty: '还没有项目',
  },
  {
    id: 'network',
    name: '人际关系',
    icon: Share2,
    groupStart: true,
    description: '记录彼此的关系，找到相关的资源渠道',
    action: '添加联系人',
    empty: '还没有联系人',
  },
  {
    id: 'resources',
    name: '资源渠道',
    icon: Radio,
    description: '收藏网站、工具与社群，记下推荐它们的人',
    action: '添加资源',
    empty: '还没有资源',
  },
  {
    id: 'chats',
    name: 'Personal Agent',
    icon: MessagesSquare,
    groupStart: true,
    description: 'Hamilton 对话草稿 · AI 待开发',
    action: '新对话',
    empty: '还没有对话',
  },
  {
    id: 'memory',
    name: '记忆',
    icon: Brain,
    description: '手动记下习惯、偏好和目标',
    action: '添加记忆',
    empty: '还没有记忆',
  },
  {
    id: 'schedule',
    name: '定时任务',
    icon: CalendarClock,
    description: '预览指定时间或周期性的任务',
    action: '新建定时任务',
    empty: '还没有定时任务',
  },
]
