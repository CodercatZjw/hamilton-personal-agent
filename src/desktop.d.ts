interface Window {
  desktop?: {
    readonly isMac: boolean
    close: () => void
    minimize: () => void
    zoom: () => void
    onBoardExport: (handle: (status: string) => void) => () => void
  }
}
