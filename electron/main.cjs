const { app, BrowserWindow, ipcMain, Menu, screen, session } = require('electron')
const path = require('node:path')
const guardFrames = require('./widgets.cjs')

// Keep preview settings and temporary Chromium files separate from the main app.
app.setName('The Cabinet - Codex Vibe')
app.setPath('userData', path.join(app.getPath('appData'), app.getName()))

const createWindow = () => {
  const area = screen.getPrimaryDisplay().workArea
  const width = Math.min(1448, area.width - (area.width > 1200 ? 52 : 16))
  const height = Math.min(1086, area.height - (area.height > 780 ? 36 : 16))
  const win = new BrowserWindow({
    width,
    height,
    minWidth: Math.min(width, 1040),
    minHeight: Math.min(height, 624),
    frame: false,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#040c16',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  })

  // OS shortcuts and double-clicking the title bar can also change the window state.
  const reportMaximized = () => win.webContents.send('window:maximized', win.isMaximized())
  win.on('maximize', reportMaximized)
  win.on('unmaximize', reportMaximized)
  win.webContents.on('did-finish-load', reportMaximized)
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  guardFrames(win.webContents)
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  win.webContents.on('will-attach-webview', (event) => event.preventDefault())
  win.once('ready-to-show', () => win.show())
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), {
    hash: process.argv.includes('--misc') ? 'misc' : '',
  })
}

// Only the standard controls in the custom title bar accept renderer commands.
ipcMain.on('window:command', (event, command) => {
  const target = BrowserWindow.fromWebContents(event.sender)
  if (!target || event.senderFrame !== event.sender.mainFrame) return
  switch (command) {
    case 'close':
      target.close()
      break
    case 'minimize':
      target.minimize()
      break
    case 'zoom':
      target.isMaximized() ? target.unmaximize() : target.maximize()
      break
  }
})

app.whenReady().then(() => {
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
  session.defaultSession.on('will-download', (event, item, sender) => {
    if (!item.getURL().startsWith('blob:')) {
      event.preventDefault()
      return
    }
    const filename = item.getFilename()
    const board = /^白板-\d{4}-\d{2}-\d{2}\.cabinet$/.test(filename)
    item.setSaveDialogOptions({
      title: board ? '另存白板和附件' : '另存文件',
      defaultPath: path.join(app.getPath('downloads'), path.basename(filename)),
    })
    if (board)
      item.once('done', (_, state) => {
        if (!sender.isDestroyed()) sender.send('board:export', state)
      })
  })
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
