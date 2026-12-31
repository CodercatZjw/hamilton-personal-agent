const { app, BrowserWindow, ipcMain, Menu, screen, session } = require('electron')
const path = require('node:path')
const guardFrames = require('./widgets.cjs')
const createTray = require('./tray.cjs')
const { appId, name, trayLaunch } = require('./startup.cjs')

// Keep preview settings and temporary Chromium files separate from the main app.
const demo = process.argv.includes('--demo')
app.setName(name + (demo ? ' Demo' : ''))
app.setPath('userData', path.join(app.getPath('appData'), app.getName()))
app.setPath('sessionData', app.getPath('userData'))
if (process.platform === 'win32') app.setAppUserModelId(appId + (demo ? '.demo' : ''))

let mainWindow = null
let tray = null
let quitting = false

function requestedPage(argv) {
  if (argv.includes('--settings')) return 'settings'
  if (argv.includes('--misc')) return 'misc'
  return ''
}

function show(page = '') {
  if (quitting) return
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow(page)
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
  if (page) mainWindow.webContents.send('window:open', page)
}

function createWindow(page) {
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
      ...(demo && { additionalArguments: ['--cabinet-demo'], partition: 'cabinet-demo' }),
    },
  })
  mainWindow = win
  win.on('close', (event) => {
    if (quitting || !tray?.keepOpen()) return
    event.preventDefault()
    win.hide()
  })
  win.once('closed', () => {
    if (mainWindow === win) mainWindow = null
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
  win.once('ready-to-show', () => {
    if (!quitting && !win.isDestroyed()) win.show()
  })
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: page })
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

function start() {
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
  const current = demo ? session.fromPartition('cabinet-demo') : session.defaultSession
  current.on('will-download', (event, item, sender) => {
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
  if (demo) {
    ipcMain.handle('settings:read', () => ({ startup: 'unsupported', tray: false, keepOpen: false }))
    show()
    return
  }
  tray = createTray({ show, getWindow: () => mainWindow })
  const page = requestedPage(process.argv)
  // A login launch only needs the tray. Create the renderer on first open.
  if (page || !tray.available() || !trayLaunch(process.argv)) show(page)
  app.on('activate', () => show())
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', (_event, argv) => {
    const page = requestedPage(argv)
    if (!page && trayLaunch(argv)) return
    show(page)
  })
  app.on('before-quit', () => {
    quitting = true
  })
  app.on('window-all-closed', () => {
    if (!quitting && (demo || process.platform !== 'darwin' || tray?.available())) app.quit()
  })
  app.whenReady().then(start)
}
