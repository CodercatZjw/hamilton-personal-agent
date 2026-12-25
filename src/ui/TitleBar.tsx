import { useEffect, useState } from 'react'
import {
  Bell,
  ChevronDown,
  FilePlus2,
  Keyboard,
  Minus,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Search,
  StickyNote,
  X,
} from 'lucide-react'
import type { Section, Skin } from '../themes/skin'
import { navigation } from './sections'
import type { RecordItem } from '../model'
import { modifier } from '../shortcuts/clipboard'

interface Props {
  skin: Skin
  side: boolean
  localSearch: () => void
  help: () => void
  toggleSide: () => void
  create: (target: Section | 'file') => void
  navigate: (target: Section) => void
  schedule: RecordItem[]
}

export function TitleBar({ skin, localSearch, help, toggleSide, create, side, schedule, navigate }: Props) {
  const shell = window.desktop
  const [popup, setPopup] = useState<'add' | 'alerts' | null>(null)
  useEffect(() => {
    function dismiss(e: PointerEvent) {
      if (!(e.target as Element).closest('.dropdown')) setPopup(null)
    }
    function escape(e: KeyboardEvent) {
      if (
        e.key === 'Escape' ||
        e.key === 'F1' ||
        ((e.ctrlKey || e.metaKey) && ['k', 'f', '/'].includes(e.key.toLowerCase()))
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
      <div role="group" aria-label="窗口控制" className="window-buttons">
        <button className="close" aria-label="关闭" onClick={shell?.close}>
          <X />
        </button>
        <button className="minimize" aria-label="最小化" onClick={shell?.minimize}>
          <Minus />
        </button>
        <button className="zoom" aria-label="最大化或还原" onClick={shell?.zoom}>
          <Plus />
        </button>
      </div>
      <span className="edition">
        Codex Vibe <i /> 实验版
      </span>
      <button className="searchbox" onClick={localSearch}>
        <Search />
        <span>搜索卡片、对话、项目、记忆…</span>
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
        className="profile"
        onClick={toggleSide}
        title={side ? '收起参谋栏' : '展开参谋栏'}
        aria-expanded={side}
      >
        <img src={skin.art.avatar} alt={skin.agentName} />
        {side ? <PanelRightClose /> : <PanelRightOpen />}
      </button>
    </header>
  )
}
