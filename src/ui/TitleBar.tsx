import { Bell, ChevronDown, Minus, Plus, Search, X } from 'lucide-react'
import type { Skin } from '../themes/skin'

export function TitleBar({ skin }: { skin: Skin }) {
  const shell = window.desktop
  return (
    <header className="titlebar">
      <div role="group" aria-label="窗口控制" className="window-buttons">
        <button className="close" aria-label="关闭" onClick={shell?.close}><X /></button>
        <button className="minimize" aria-label="最小化" onClick={shell?.minimize}><Minus /></button>
        <button className="zoom" aria-label="最大化或还原" onClick={shell?.zoom}><Plus /></button>
      </div>
      <div className="searchbox" role="search" aria-disabled="true">
        <Search />
        <span>搜索对话、项目、记忆、资源…</span>
        <div className="shortcut"><kbd>{shell?.isMac ? '⌘' : 'Ctrl'}</kbd><kbd>K</kbd></div>
      </div>
      <button className="quick-add" disabled><Plus />快速添加<ChevronDown /></button>
      <button className="notifications" disabled aria-label="通知"><Bell /></button>
      <div className="profile"><img src={skin.art.avatar} alt={skin.agentName} /></div>
    </header>
  )
}
