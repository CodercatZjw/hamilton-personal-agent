import { useEffect, useState } from 'react'
import {
  Bell,
  Check,
  ChevronDown,
  FilePlus2,
  Keyboard,
  Palette as PaletteIcon,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Search,
  Settings,
  StickyNote,
} from 'lucide-react'
import type { Section, Skin } from '../themes/skin'
import { palettes, type Palette } from '../themes/appearance'
import { navigation } from './sections'
import type { RecordItem } from '../model'
import { modifier } from '../shortcuts/clipboard'

interface Props {
  skin: Skin
  palette: Palette
  setPalette: (value: Palette) => void
  side: boolean
  localSearch: () => void
  help: () => void
  settings: () => void
  keepOpen: boolean
  toggleSide: () => void
  create: (target: Section | 'file') => void
  navigate: (target: Section) => void
  schedule: RecordItem[]
}

function WindowButtons({ keepOpen }: { keepOpen: boolean }) {
  const shell = window.desktop
  const [maximized, setMaximized] = useState(false)
  useEffect(() => shell?.onMaximized(setMaximized), [shell])
  const zoomLabel = maximized ? '向下还原' : '最大化'
  return (
    <div role="group" aria-label="窗口控制" className="window-buttons">
      <button title="最小化" aria-label="最小化" onClick={shell?.minimize}>
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M1 6.5h10" />
        </svg>
      </button>
      <button title={zoomLabel} aria-label={zoomLabel} onClick={shell?.zoom}>
        <svg viewBox="0 0 12 12" aria-hidden="true">
          {maximized ? (
            <path d="M3.5 3.5v-2h7v7h-2 M1.5 3.5h7v7h-7z" />
          ) : (
            <rect x="1.5" y="1.5" width="9" height="9" />
          )}
        </svg>
      </button>
      <button
        className="window-close"
        title={keepOpen ? '关闭到系统托盘' : '关闭'}
        aria-label="关闭"
        onClick={shell?.close}
      >
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M1 1l10 10M11 1 1 11" />
        </svg>
      </button>
    </div>
  )
}

export function TitleBar({
  skin,
  localSearch,
  help,
  settings,
  keepOpen,
  toggleSide,
  create,
  side,
  schedule,
  navigate,
  palette,
  setPalette,
}: Props) {
  const [popup, setPopup] = useState<'add' | 'alerts' | 'palette' | null>(null)
  useEffect(() => {
    function dismiss(e: PointerEvent) {
      if (!(e.target as Element).closest('.dropdown')) setPopup(null)
    }
    function escape(e: KeyboardEvent) {
      if (
        e.key === 'Escape' ||
        e.key === 'F1' ||
        ((e.ctrlKey || e.metaKey) && ['k', 'f', '/', ','].includes(e.key.toLowerCase()))
      )
        setPopup(null)
    }
    window.addEventListener('pointerdown', dismiss)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('pointerdown', dismiss)
      window.removeEventListener('keydown', escape)
    }
  }, [])
  function choose(target: Section | 'file') {
    setPopup(null)
    create(target)
  }
  return (
    <header className="titlebar">
      <span className="edition">
        个人工作台 <i /> {window.desktop?.isDemo ? '演示 · 退出重置' : '本机'}
      </span>
      <button className="searchbox" onClick={localSearch}>
        <Search />
        <span>搜索待办、想法、卡片、联系人…</span>
        <kbd>{modifier} K</kbd>
      </button>
      <div className="dropdown">
        <button
          className="gold-button"
          aria-expanded={popup === 'add'}
          onClick={() => setPopup(popup === 'add' ? null : 'add')}
        >
          <Plus />
          快速添加
          <ChevronDown />
        </button>
        {popup === 'add' && (
          <div className="menu quick-menu">
            <button onClick={() => choose('workspace')}>
              <StickyNote />
              白板便签
            </button>
            <button onClick={() => choose('file')}>
              <FilePlus2 />
              导入到白板
            </button>
            <hr />
            {navigation
              .filter((item) => item.action)
              .map(({ id, icon: Icon, action }) => (
                <button key={id} onClick={() => choose(id)}>
                  <Icon />
                  {action}
                </button>
              ))}
          </div>
        )}
      </div>
      <div className="dropdown">
        <button
          className="icon-button"
          title={'背景颜色 · ' + palettes[palette]}
          aria-label="背景颜色"
          aria-expanded={popup === 'palette'}
          onClick={() => setPopup(popup === 'palette' ? null : 'palette')}
        >
          <PaletteIcon />
        </button>
        {popup === 'palette' && (
          <div className="menu palette-menu" role="group" aria-label="应用背景">
            <h3>应用背景</h3>
            {(Object.keys(palettes) as Palette[]).map((key) => (
              <button
                key={key}
                aria-pressed={key === palette}
                onClick={() => {
                  setPalette(key)
                  setPopup(null)
                }}
              >
                <i data-palette={key} />
                {palettes[key]}
                {key === palette && <Check />}
              </button>
            ))}
          </div>
        )}
      </div>
      <button
        className="icon-button"
        aria-label="键盘快捷键"
        title={'键盘快捷键 (' + modifier + '+/ 或 F1)'}
        onMouseDown={(e) => e.preventDefault()}
        onClick={help}
      >
        <Keyboard />
      </button>
      <div className="dropdown">
        <button
          className="icon-button alerts"
          title="任务安排"
          aria-label="任务安排"
          aria-expanded={popup === 'alerts'}
          onClick={() => setPopup(popup === 'alerts' ? null : 'alerts')}
        >
          <Bell />
          {schedule.length > 0 && <i />}
        </button>
        {popup === 'alerts' && (
          <div className="menu alerts-menu">
            <h3>定时任务</h3>
            {!schedule.length ? (
              <p>暂无已安排的任务</p>
            ) : (
              schedule.slice(0, 5).map((item) => (
                <div key={item.id}>
                  <b>{item.title}</b>
                  <small>
                    {item.date.replace('T', ' ')} · {item.tag}
                  </small>
                </div>
              ))
            )}
            <hr />
            <button
              onClick={() => {
                setPopup(null)
                navigate('schedule')
              }}
            >
              查看全部安排
            </button>
          </div>
        )}
      </div>
      <button
        className="icon-button"
        title={'设置 (' + modifier + '+,)'}
        aria-label="设置"
        onClick={settings}
      >
        <Settings />
      </button>
      <button
        className="profile"
        onClick={toggleSide}
        title={side ? '收起参谋栏' : '展开参谋栏'}
        aria-expanded={side}
      >
        <img src={skin.art.avatar} alt={skin.agentName} />
        {side ? <PanelRightClose /> : <PanelRightOpen />}
      </button>
      <WindowButtons keepOpen={keepOpen} />
    </header>
  )
}
