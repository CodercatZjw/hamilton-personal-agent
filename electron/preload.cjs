const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktop', {
  isMac: process.platform === 'darwin',
  close: () => ipcRenderer.send('window:command', 'close'),
  minimize: () => ipcRenderer.send('window:command', 'minimize'),
  zoom: () => ipcRenderer.send('window:command', 'zoom'),
})
