const { app, shell } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const name = 'The Cabinet Workspace'
const appId = 'local.cabinet.workspace'
// Chromium exposes positional arguments in launchItems[].args, excluding switches.
const loginFlag = 'cabinet-start-at-login'
const args = [loginFlag]

function ownsDesktopLink(link, home) {
  return (
    link.appUserModelId === appId &&
    /^app-[a-f0-9]{16}[\\/]The Cabinet Workspace\.exe$/i.test(path.relative(home, link.target))
  )
}

// The running Electron binary of a portable build lives in a temporary directory.
// Use the actual portable launcher, preferring the latest managed desktop version.
function windowsLauncher() {
  const desktop = path.join(app.getPath('desktop'), name + '.lnk')
  const home = path.join(process.env.LOCALAPPDATA, 'Programs', name)
  if (fs.existsSync(desktop)) {
    const link = shell.readShortcutLink(desktop)
    if (ownsDesktopLink(link, home) && fs.existsSync(link.target)) return link.target
  }
  const launcher = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath
  if (!path.isAbsolute(launcher) || !fs.existsSync(launcher)) throw Error('启动程序不存在')
  return launcher
}

function windowsOptions(launcher) {
  // Electron parses this field as a Windows command line when enumerating
  // launchItems. Keep the full path together, including "The Cabinet.exe".
  return { path: '"' + launcher + '"', args }
}

function windowsItem(launcher) {
  const state = app.getLoginItemSettings(windowsOptions(launcher))
  return state.launchItems.find(
    (item) =>
      item.scope === 'user' &&
      item.name === name &&
      path.resolve(item.path).toLowerCase() === path.resolve(launcher).toLowerCase() &&
      item.args.length === 1 &&
      item.args[0] === loginFlag,
  )
}

function setWindowsItem(launcher, openAtLogin, enabled) {
  app.setLoginItemSettings({ name, ...windowsOptions(launcher), openAtLogin, enabled })
  const updated = windowsItem(launcher)
  if (openAtLogin ? updated?.enabled !== enabled : !!updated) throw Error('Windows 启动项未更新')
}

// Called by the packaging helper before it retires a versioned desktop copy.
// A missing entry stays missing. Preserve a user's Task Manager override.
function migrateLogin(oldLauncher, nextLauncher) {
  if (process.platform !== 'win32' || !oldLauncher || oldLauncher === nextLauncher) return
  const previous = windowsItem(oldLauncher)
  if (previous) setWindowsItem(nextLauncher, true, previous.enabled)
}

function startupState() {
  if (!app.isPackaged) return 'development'
  if (process.platform === 'win32') {
    const item = windowsItem(windowsLauncher())
    return item ? (item.enabled ? 'on' : 'disabled') : 'off'
  }
  if (process.platform === 'darwin') {
    const info = app.getLoginItemSettings()
    if (info.status === 'requires-approval') return 'approval'
    return info.openAtLogin ? 'on' : 'off'
  }
  return 'unsupported'
}

function setStartup(value) {
  if (!app.isPackaged || typeof value !== 'boolean') throw Error('当前环境不支持开机自启')
  if (process.platform === 'win32') setWindowsItem(windowsLauncher(), value, value)
  else if (process.platform === 'darwin') app.setLoginItemSettings({ openAtLogin: value })
  else throw Error('当前平台不支持开机自启')
}

function trayLaunch(argv) {
  if (argv.includes('--tray') || argv.includes(loginFlag)) return true
  return process.platform === 'darwin' && argv === process.argv && app.getLoginItemSettings().wasOpenedAtLogin
}

module.exports = { name, appId, ownsDesktopLink, migrateLogin, startupState, setStartup, trayLaunch }
