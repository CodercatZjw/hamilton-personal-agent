interface Window {
  desktop?: {
    readonly isMac: boolean
    close: () => void
    minimize: () => void
    zoom: () => void
    openLink: (href: string) => Promise<boolean>
    mountCard: (html: string) => Promise<string | null>
    unmountCard: (url: string) => void
    onMaximized: (handle: (maximized: boolean) => void) => () => void
    onBoardExport: (handle: (status: string) => void) => () => void
  }
}
