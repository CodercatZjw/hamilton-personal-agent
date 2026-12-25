const { app, BrowserWindow, ipcMain, Menu, screen } = require('electron')
const path = require('node:path')

const createWindow = () => {
  const area = screen.getPrimaryDisplay().workArea
  const width = Math.min(1448, area.width - (area.width > 1200 ? 52 : 16))
  const height = Math.min(1086, area.height - (area.height > 780 ? 36 : 16))
  const win = new BrowserWindow({
    width, height,
    minWidth: Math.min(width, 1040),
    minHeight: Math.min(height, 624),
    frame: false,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#040c16',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  })

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  win.once('ready-to-show', () => win.show())
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
}

// The only native bridge is for the standard controls in the custom title bar.
ipcMain.on('window:command', (event, command) => {
  const target = BrowserWindow.fromWebContents(event.sender)
  if (!target || event.senderFrame !== event.sender.mainFrame) return
  switch (command) {
    case 'close': target.close(); break
    case 'minimize': target.minimize(); break
    case 'zoom': target.isMaximized() ? target.unmaximize() : target.maximize(); break
  }
})

app.whenReady().then(() => {
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
