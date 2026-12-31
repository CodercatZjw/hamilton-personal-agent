import { useEffect, useRef, useState } from 'react'
import { AppWindow, MousePointerClick, Power, type LucideIcon } from 'lucide-react'
import { Dialog } from './Shared'
import './settings.css'

type Key = 'startup' | 'keepOpen'

export function useDesktopSettings(visible: boolean) {
  const [state, setState] = useState<DesktopSettings>()
  const [busy, setBusy] = useState<Key>()
  const [error, setError] = useState('')
  const generation = useRef(0)

  useEffect(() => {
    if (!window.desktop) return
    async function refresh() {
      const ticket = ++generation.current
      try {
        const settings = await window.desktop!.readSettings()
        if (ticket === generation.current) {
          setState(settings)
          setError('')
        }
      } catch {
        if (ticket === generation.current) setError('无法读取设置，请稍后重试。')
      }
    }
    void refresh()
    if (visible) window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [visible])

  async function change(key: Key, value: boolean) {
    if (busy || !window.desktop) return
    setBusy(key)
    setError('')
    const ticket = ++generation.current
    try {
      const updated = await window.desktop.writeSetting(key, value)
      if (ticket !== generation.current) return
      setState(updated)
      const saved = key === 'startup' ? updated.startup === 'on' : updated.keepOpen
      if (saved !== value && updated.startup !== 'approval') setError('系统未接受此次更改，请检查系统设置。')
    } catch {
      setError(key === 'startup' ? '开机自启未能更新，请检查系统启动项权限。' : '无法保存托盘设置，请重试。')
    } finally {
      setBusy(undefined)
    }
  }
  return { state, busy, error, change }
}

function SwitchRow({
  label,
  description,
  icon: Icon,
  checked,
  disabled,
  onChange,
}: {
  label: string
  description: string
  icon: LucideIcon
  checked: boolean
  disabled: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <button
      type="button"
      className="settings-row"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      aria-description={description}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="setting-icon">
        <Icon aria-hidden="true" />
      </span>
      <span className="setting-copy">
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <span className="setting-toggle" aria-hidden="true" />
    </button>
  )
}

function loginDescription(state?: DesktopSettings) {
  if (window.desktop?.isDemo) return '演示模式不支持开机自启。'
  if (!window.desktop) return '请在桌面应用中设置。'
  if (!state) return '正在读取系统设置…'
  switch (state.startup) {
    case 'development':
      return '请在打包后的应用中设置。'
    case 'disabled':
      return '已在 Windows 启动应用中禁用，打开开关可重新启用。'
    case 'approval':
      return '请在 macOS 系统设置的“登录项”中允许启动。'
    case 'unsupported':
      return '请在当前系统的启动应用设置中添加 The Cabinet。'
    case 'unavailable':
      return '暂时无法读取系统启动项。'
    default: {
      if (!state.tray) return '登录系统后自动打开主窗口。'
      return window.desktop.isMac
        ? '登录后在菜单栏启动，不弹出窗口。'
        : '登录 Windows 后在系统托盘启动，不弹出窗口。'
    }
  }
}

export function SettingsDialog({
  close,
  preferences,
}: {
  close: () => void
  preferences: ReturnType<typeof useDesktopSettings>
}) {
  const { state, change, busy, error } = preferences
  const place = window.desktop?.isMac ? '菜单栏' : '系统托盘'
  const editable = state && ['on', 'off', 'disabled', 'approval'].includes(state.startup)
  return (
    <Dialog title="设置" close={close} className="settings-dialog">
      <section aria-labelledby="settings-group" aria-busy={!!busy}>
        <h3 id="settings-group">启动与窗口</h3>
        <div className="settings-list">
          <SwitchRow
            label="开机自启"
            icon={Power}
            description={loginDescription(state)}
            checked={state?.startup === 'on'}
            disabled={!editable || !!busy}
            onChange={(value) => change('startup', value)}
          />
          <SwitchRow
            label={'关闭窗口时收起到' + place}
            icon={AppWindow}
            description={
              state && !state.tray
                ? place + '不可用，关闭窗口将退出应用。'
                : '保留当前白板和对话，随时可以继续。'
            }
            checked={!!state?.keepOpen}
            disabled={!state?.tray || !!busy}
            onChange={(value) => change('keepOpen', value)}
          />
        </div>
      </section>
      {error && (
        <p className="settings-error" role="alert">
          {error}
        </p>
      )}
      {state?.tray && (
        <footer className="tray-help">
          <MousePointerClick aria-hidden="true" />
          <span>
            {window.desktop?.isMac
              ? '点按菜单栏图标可显示主窗口或退出应用。'
              : '单击托盘图标恢复窗口，右键选择“退出 The Cabinet Workspace”可完全退出。'}
          </span>
        </footer>
      )}
    </Dialog>
  )
}
