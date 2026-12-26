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
  { id: 'workspace', name: '工作台', icon: PanelsTopLeft, description: '自由白板' },
  {
    id: 'tasks',
    name: '待办',
    icon: SquareCheck,
    groupStart: true,
    description: '梳理行动项与下一步',
    action: '添加待办',
    empty: '还没有待办事项',
  },
  {
    id: 'schedule',
    name: '定时任务',
    icon: CalendarClock,
    description: '安排指定时间或周期性任务',
    action: '新建定时任务',
    empty: '还没有定时任务',
  },
  {
    id: 'memory',
    name: '记忆',
    icon: Brain,
    description: '管理希望助手长期记住的事实与偏好',
    action: '添加记忆',
    empty: '还没有记忆',
  },
  {
    id: 'chats',
    name: '对话',
    icon: MessagesSquare,
    groupStart: true,
    description: '与个人 Agent 的所有对话',
    action: '新对话',
    empty: '还没有对话',
  },
  {
    id: 'projects',
    name: '项目',
    icon: Layers,
    groupStart: true,
    description: '把目标、材料和行动项组织在一起',
    action: '新建项目',
    empty: '还没有项目',
  },
  {
    id: 'ideas',
    name: 'Ideas & 思考',
    icon: Lightbulb,
    description: '先记下零散的灵感，稍后继续思考',
    action: '记下想法',
    empty: '还没有想法',
  },
  {
    id: 'network',
    name: '社交网络',
    icon: Share2,
    groupStart: true,
    description: '整理联系人的背景、关系与交流记录',
    action: '添加联系人',
    empty: '还没有联系人',
  },
  {
    id: 'resources',
    name: '资源渠道',
    icon: Radio,
    description: '收藏常用的信息源和资源入口',
    action: '添加资源',
    empty: '还没有资源',
  },
  {
    id: 'knowledge',
    name: 'Misc',
    icon: LayoutDashboard,
    groupStart: true,
    description: '收藏 Intelligent UI、数据与摘录',
    action: '添加卡片',
    empty: '还没有卡片',
  },
]
