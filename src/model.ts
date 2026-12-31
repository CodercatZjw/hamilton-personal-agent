import type { LibrarySection } from './themes/skin'

export const uid = () => crypto.randomUUID()
export function localDay(time = new Date()) {
  return [
    time.getFullYear(),
    String(time.getMonth() + 1).padStart(2, '0'),
    String(time.getDate()).padStart(2, '0'),
  ].join('-')
}
export const clockText = (time: number) =>
  new Date(time).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
export const stamp = (time: number) =>
  localDay(new Date(time)) === localDay() ? clockText(time) : localDay(new Date(time)).slice(5)
export function bytes(size: number) {
  const unit = Math.min(Math.floor(Math.log(Math.max(1, size)) / Math.log(1024)), 4)
  return (size / 1024 ** unit).toFixed(unit ? 1 : 0) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB'][unit]
}
export function download(blob: Blob, name: string) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
}
export interface Connection {
  target: string
  label: string
}
export interface RecordItem {
  id: string
  section: LibrarySection
  title: string
  body: string
  tag: string
  detail: string
  date: string
  progress: number
  marked: boolean
  updated: number
  ui?: { html: string; label: string }
  links?: Connection[]
  ideaId?: string
}
type Settings = {
  name: string
  title: string
  description: string
  tags: readonly string[]
  detail?: string
  date?: string
  mode?: 'task' | 'timer' | 'project'
}
export const recordTypes: Record<LibrarySection, Settings> = {
  tasks: {
    name: '待办',
    title: '要完成什么？',
    description: '补充步骤或需要的材料…',
    tags: ['普通', '重要', '紧急'],
    date: '截止日期',
    mode: 'task',
  },
  schedule: {
    name: '定时任务',
    title: '任务名称',
    description: '到时需要做什么？',
    tags: ['单次', '每天', '每周', '每月'],
    date: '首次执行时间',
    mode: 'timer',
  },
  memory: {
    name: '记忆',
    title: '希望记住什么？',
    description: '写下具体的事实、习惯或偏好…',
    tags: ['偏好', '事实', '目标', '背景'],
  },
  projects: {
    name: '项目',
    title: '项目名称',
    description: '目标、范围和下一步…',
    tags: ['进行中', '筹备中', '已暂停', '已完成'],
    date: '目标日期',
    mode: 'project',
  },
  ideas: {
    name: '想法',
    title: '给想法起个标题',
    description: '哪怕只是一句话…',
    tags: ['灵感', '问题', '假设', '思考'],
  },
  network: {
    name: '联系人',
    title: '姓名或昵称',
    description: '最近聊了什么，下一次怎么跟进？',
    tags: ['朋友', '同事', '合作伙伴', '其他'],
    detail: '机构、角色或联系方式',
  },
  resources: {
    name: '渠道',
    title: '资源名称',
    description: '为什么值得关注？',
    tags: ['网站', '订阅源', '社群', '工具', '其他'],
    detail: '链接或访问方式',
  },
  knowledge: {
    name: '收藏卡片',
    title: '卡片标题',
    description: '收录交互界面、数据、摘录和对话洞见…',
    tags: ['Intelligent UI', '数据', '摘录', '对话洞见', '其他'],
    detail: '来源、链接或出处',
  },
}
export function createRecord(section: LibrarySection, initial?: Partial<RecordItem>): RecordItem {
  const time = new Date(Date.now() + 3600_000)
  return {
    id: uid(),
    section,
    title: '',
    body: '',
    detail: '',
    tag: recordTypes[section].tags[0],
    date:
      section === 'schedule'
        ? localDay(time) + 'T' + clockText(time.getTime())
        : section === 'tasks'
          ? localDay()
          : '',
    marked: false,
    updated: Date.now(),
    progress: 0,
    ...initial,
  }
}
export function displayTitle(item: RecordItem) {
  if (item.section === 'knowledge' && item.title === item.body.trim().split(/\r?\n/, 1)[0].slice(0, 48))
    return ''
  return item.title
}
export function detailText(item: RecordItem) {
  return [displayTitle(item), item.detail, item.body, item.date?.replace('T', ' ')].filter(Boolean).join('\n')
}
export interface Message {
  id: string
  text: string
  time: number
  attachments: File[]
}
export interface Thread {
  id: string
  title: string
  messages: Message[]
  updated: number
}
export type BoardIntent =
  | { type: 'focus'; id: string }
  | { type: 'note'; body?: string }
  | { type: 'import' }
  | { type: 'cards'; cards: Card[] }
export type Card = {
  id: string
  kind: 'note' | 'image' | 'file' | 'ink'
  stroke?: Stroke
  color: 'gold' | 'blue' | 'green' | 'violet' | 'rose'
  x: number
  y: number
  width: number
  height: number
  title: string
  body: string
  file?: File
}
export type Point = { x: number; y: number }
export type Stroke = { points: Point[]; size: number; neutral: boolean }
export const describeCard = (card: Card) =>
  card.file?.name || card.title.trim() || card.body.trim().split('\n')[0] || '空白便签'
