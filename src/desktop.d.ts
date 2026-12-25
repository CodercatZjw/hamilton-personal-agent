interface Window {
  desktop?: {
    readonly isMac: boolean
    close: () => void
    minimize: () => void
    zoom: () => void
    onMaximized: (handle: (maximized: boolean) => void) => () => void
    onBoardExport: (handle: (status: string) => void) => () => void
  }
}
