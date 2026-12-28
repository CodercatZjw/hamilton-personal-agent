// Run via Electron to use Windows' native known folders and Shell Link API.
const { app, shell } = require('electron')
const { createHash, randomUUID } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { name, appId: id, ownsDesktopLink, migrateLogin } = require('../electron/startup.cjs')

const [source, home, action] = process.argv.slice(2)

async function digest(file) {
  const hash = createHash('sha256')
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

async function install() {
  const desktop = app.getPath('desktop')
  const shortcut = path.join(desktop, name + '.lnk')
  const old = fs.existsSync(shortcut) ? shell.readShortcutLink(shortcut) : null
  if (old && !ownsDesktopLink(old, home)) throw Error('已有同名的其他快捷方式，未覆盖。')
  if (!old && action !== '--install') return
  if (!fs.existsSync(source)) throw Error('请先运行 npm run package:win 生成 Windows 程序。')

  // A running portable launcher may lock its file. Each successful build gets
  // its own copy, so updating the desktop never requires stopping the old app.
  const hash = await digest(source)
  const folder = path.join(home, 'app-' + hash.slice(0, 16))
  const target = path.join(folder, name + '.exe')
  fs.mkdirSync(folder, { recursive: true })
  if (!fs.existsSync(target)) {
    const partial = path.join(folder, randomUUID() + '.tmp')
    try {
      fs.copyFileSync(source, partial, fs.constants.COPYFILE_EXCL)
      if ((await digest(partial)) !== hash) throw Error('新版文件校验失败，已保留原快捷方式。')
      fs.renameSync(partial, target)
    } finally {
      if (fs.existsSync(partial)) fs.unlinkSync(partial)
    }
  } else if ((await digest(target)) !== hash) {
    throw Error('桌面程序副本与对应的打包文件不符，已保留原文件。')
  }

  // Create and resolve a temporary .lnk before replacing the live one.
  const staged = path.join(desktop, '.' + name + '-' + randomUUID() + '.lnk')
  try {
    const ok = shell.writeShortcutLink(staged, 'create', {
      target,
      cwd: folder,
      args: '',
      appUserModelId: id,
      description: 'The Cabinet · 个人工作台',
      icon: target,
      iconIndex: 0,
    })
    const checked = ok && shell.readShortcutLink(staged)
    if (!checked || !ownsDesktopLink(checked, home) || checked.target !== target)
      throw Error('快捷方式校验失败。')
    const previous = old?.target ?? source
    migrateLogin(previous, target)
    try {
      fs.renameSync(staged, shortcut)
    } catch (error) {
      migrateLogin(target, previous)
      throw error
    }
  } finally {
    if (fs.existsSync(staged)) fs.unlinkSync(staged)
  }
  console.log(shortcut + ' -> ' + target)

  // Retire only our own unchanged cache files. Skip running copies and retry
  // on the next successful build. Never touch exports, user data or shortcuts.
  for (const entry of fs.readdirSync(home, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^app-[a-f0-9]{16}$/.test(entry.name)) continue
    const dir = path.join(home, entry.name)
    if (dir === folder) continue
    const file = path.join(dir, name + '.exe')
    try {
      if (!fs.lstatSync(file).isFile() || !(await digest(file)).startsWith(entry.name.slice(4))) continue
      fs.unlinkSync(file)
      fs.rmdirSync(dir)
    } catch {
      // In-use copies and non-empty directories are safe to leave alone.
    }
  }
}

app
  .whenReady()
  .then(install)
  .then(() => app.exit(0))
  .catch((error) => {
    console.error(error)
    app.exit(1)
  })
