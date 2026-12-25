const { contextBridge, ipcRenderer } = require('electron')

// The initial state can arrive before React mounts the title bar.
let maximized = false
const subscribers = new Set()
ipcRenderer.on('window:maximized', (_, value) => {
  maximized = value
  for (const notify of subscribers) notify(value)
})

contextBridge.exposeInMainWorld('desktop', {
  isMac: process.platform === 'darwin',
  close: () => ipcRenderer.send('window:command', 'close'),
  minimize: () => ipcRenderer.send('window:command', 'minimize'),
  zoom: () => ipcRenderer.send('window:command', 'zoom'),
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
