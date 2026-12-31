interface DesktopSettings {
  startup: 'on' | 'off' | 'development' | 'disabled' | 'approval' | 'unsupported' | 'unavailable'
  tray: boolean
  keepOpen: boolean
}

interface Window {
  desktop?: {
    readonly isDemo: boolean
    readonly isMac: boolean
    close: () => void
    minimize: () => void
    zoom: () => void
    readSettings: () => Promise<DesktopSettings>
    writeSetting: (key: 'startup' | 'keepOpen', value: boolean) => Promise<DesktopSettings>
    onOpenPage: (callback: (page: 'settings' | 'misc') => void) => () => void
    openLink: (href: string) => Promise<boolean>
    mountCard: (html: string) => Promise<string | null>
    unmountCard: (url: string) => void
    onMaximized: (handle: (maximized: boolean) => void) => () => void
    onBoardExport: (handle: (status: string) => void) => () => void
  }
}
