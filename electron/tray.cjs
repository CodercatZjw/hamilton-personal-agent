const { app, ipcMain, Menu, nativeImage, Tray } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { name, startupState, setStartup } = require('./startup.cjs')

function createTray({ show, getWindow }) {
  const settingsFile = path.join(app.getPath('userData'), 'tray.json')
  let keepOpen = true
  try {
    const saved = JSON.parse(fs.readFileSync(settingsFile, 'utf8'))
    if (typeof saved.keepOpen === 'boolean') keepOpen = saved.keepOpen
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('无法读取托盘设置', error.message)
  }

  let tray = null
  try {
    const size = process.platform === 'darwin' ? 18 : 32
    const icon = nativeImage.createFromPath(path.join(__dirname, 'icon.png'))
    if (icon.isEmpty()) throw Error('应用图标不可用')
    tray = new Tray(icon.resize({ width: size, height: size, quality: 'best' }))
    tray.setToolTip(name + ' · 个人工作台')
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: '显示主窗口', click: () => show() },
        { label: '设置…', click: () => show('settings') },
        { type: 'separator' },
        { label: '退出 ' + name, click: () => app.quit() },
      ]),
    )
    if (process.platform !== 'darwin') tray.on('click', () => show())
  } catch (error) {
    tray?.destroy()
    tray = null
    console.warn('系统托盘不可用，将保留普通窗口操作', error.message)
  }

  function available() {
    return !!tray && !tray.isDestroyed()
  }
  function state() {
    let startup
    try {
      startup = startupState()
    } catch {
      startup = 'unavailable'
    }
    return { startup, tray: available(), keepOpen: available() && keepOpen }
  }
  function checkHost(event) {
    const host = getWindow()?.webContents
    if (!host || event.sender !== host || !event.senderFrame || event.senderFrame !== host.mainFrame)
      throw Error('无效的设置请求')
  }
  ipcMain.handle('settings:read', (event) => {
    checkHost(event)
    return state()
  })
  ipcMain.handle('settings:write', (event, key, value) => {
    checkHost(event)
    if (typeof value !== 'boolean') throw Error('无效的设置值')
    if (key === 'startup') {
      setStartup(value)
    } else if (key === 'keepOpen' && available()) {
      const temp = settingsFile + '.tmp'
      fs.writeFileSync(temp, JSON.stringify({ keepOpen: value }))
      fs.renameSync(temp, settingsFile)
      keepOpen = value
    } else throw Error('无效的设置项')
    return state()
  })

  app.once('will-quit', () => {
    if (available()) tray.destroy()
  })
  return { available, keepOpen: () => available() && keepOpen }
}
module.exports = createTray
