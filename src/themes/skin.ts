export type Section =
  | 'overview'
  | 'workspace'
  | 'tasks'
  | 'schedule'
  | 'chats'
  | 'projects'
  | 'ideas'
  | 'memory'
  | 'network'
  | 'resources'
  | 'knowledge'
export type LibrarySection = Exclude<Section, 'workspace' | 'overview' | 'chats'>

/** Visual identity only. Dashboard structure and future user data stay in the UI layer. */
export interface Skin {
  readonly id: string
  readonly title: string
  readonly subtitle: string
  readonly agentName: string
  readonly agentRole: string
  readonly sidebarMotto?: readonly string[]
  readonly art: {
    readonly avatar: string
    readonly portrait: string
    readonly brand?: string
    readonly heading?: string
    readonly masthead?: string
    readonly sidebar?: string
    readonly footer?: string
    readonly conversation?: string
    readonly board?: string
    readonly empty: Partial<Record<Section, string>>
  }
}
