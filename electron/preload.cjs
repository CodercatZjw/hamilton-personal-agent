const { contextBridge, ipcRenderer } = require('electron')

// The initial state can arrive before React mounts the title bar.
let maximized = false
const subscribers = new Set()
let pendingPage
let onPage
ipcRenderer.on('window:open', (_, page) => {
  if (page !== 'settings' && page !== 'misc') return
  if (onPage) onPage(page)
  else pendingPage = page
})
ipcRenderer.on('window:maximized', (_, value) => {
  maximized = value
  for (const notify of subscribers) notify(value)
})

contextBridge.exposeInMainWorld('desktop', {
  isDemo: process.argv.includes('--cabinet-demo'),
  isMac: process.platform === 'darwin',
  close: () => ipcRenderer.send('window:command', 'close'),
  minimize: () => ipcRenderer.send('window:command', 'minimize'),
  zoom: () => ipcRenderer.send('window:command', 'zoom'),
  readSettings: () => ipcRenderer.invoke('settings:read'),
  writeSetting: (key, value) => ipcRenderer.invoke('settings:write', key, value),
  onOpenPage: (callback) => {
    onPage = callback
    if (pendingPage) {
      callback(pendingPage)
      pendingPage = undefined
    }
    return () => {
      if (onPage === callback) onPage = undefined
    }
  },
  openLink: (href) => ipcRenderer.invoke('misc:open-link', href),
  mountCard: (html) => ipcRenderer.invoke('misc:mount', html),
  unmountCard: (url) => ipcRenderer.send('misc:unmount', url),
  onMaximized: (callback) => {
    subscribers.add(callback)
    callback(maximized)
    return () => subscribers.delete(callback)
  },
  onBoardExport: (callback) => {
    const listener = (_, state) => callback(state)
    ipcRenderer.on('board:export', listener)
    return () => ipcRenderer.removeListener('board:export', listener)
  },
})
