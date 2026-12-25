export type Section = 'tasks' | 'chats' | 'projects' | 'ideas' | 'people' | 'memory'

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
    readonly empty: Partial<Record<Section, string>>
  }
}
