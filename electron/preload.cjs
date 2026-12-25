const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktop', {
  isMac: process.platform === 'darwin',
  close: () => ipcRenderer.send('window:command', 'close'),
  minimize: () => ipcRenderer.send('window:command', 'minimize'),
  zoom: () => ipcRenderer.send('window:command', 'zoom'),
  onBoardExport: (callback) => {
    const listener = (_, state) => callback(state)
    ipcRenderer.on('board:export', listener)
    return () => ipcRenderer.removeListener('board:export', listener)
  },
})
