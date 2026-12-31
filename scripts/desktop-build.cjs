const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const artifactName = 'The Cabinet Workspace.exe'
function sync(artifact, install) {
  if (process.platform !== 'win32') {
    if (install) throw Error('请在 Windows 上创建桌面快捷方式。')
    return
  }
  const home = path.join(process.env.LOCALAPPDATA, 'Programs', 'The Cabinet Workspace')
  if (!install && !fs.existsSync(home)) return
  const args = [path.join(__dirname, 'desktop-link.cjs'), path.resolve(artifact), home]
  if (install) args.push('--install')
  execFileSync(require('electron'), args, { windowsHide: true, stdio: 'inherit' })
}

// Only an explicit install creates a new shortcut. On subsequent builds use
// the artifact reported by this build, never a timestamp scan of old packages.
if (require.main === module) {
  sync(path.resolve(__dirname, '..', 'release', 'experiment', artifactName), true)
}

module.exports = ({ artifactPaths, configuration }) => {
  const name = configuration.portable?.artifactName || artifactName
  const executable = artifactPaths.find((file) => path.basename(file) === name)
  if (executable) sync(executable, false)
  return []
}
