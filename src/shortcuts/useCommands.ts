import { useEffect, useState, type KeyboardEvent as ReactKeyEvent, type MouseEvent } from 'react'
import { fillClipboard, putObjects, readPaste, type Objects, type Paste } from './clipboard'

export type Area = 'board' | 'records' | 'messages' | 'history' | 'overview'
export const primary = (e: { metaKey: boolean; ctrlKey: boolean }) => e.metaKey || e.ctrlKey
export const editor = (target: EventTarget | null) =>
  target instanceof Element &&
  !!target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])')

function eventElement(event: Event) {
  const el = event.target
  return el instanceof Element && el !== document.body && el !== document.documentElement
    ? el
    : document.activeElement
}

export function inArea(event: Event, area: Area) {
  if (document.fullscreenElement) return false
  if (event.defaultPrevented || document.querySelector('dialog[open], .titlebar .menu, .paper-picker .menu'))
    return false
  const el = eventElement(event)
  if (el?.closest('.titlebar,dialog')) return false
  const local = el?.closest<HTMLElement>('[data-keys]')?.dataset.keys
  if (local) return local === area
  // The current page also owns shortcuts while its sidebar item is focused, or
  // immediately after a selected object disappears and the body receives focus.
  return document.querySelector<HTMLElement>('main:not([hidden])')?.dataset.keys === area
}

interface Commands {
  selection?: Objects
  notify: (text: string) => void
  paste?: (data: Paste) => void
  discard?: (cut: boolean) => void
  all?: () => void
  clear?: () => void
  duplicate?: () => void
  undo?: (back: boolean) => void
  extra?: (e: KeyboardEvent) => boolean | void
  blocked?: boolean
  acceptFileInCard?: boolean
}

export function useCommands(area: Area, commands: Commands) {
  useEffect(() => {
    if (commands.blocked) return
    function copy(cut: boolean, event?: ClipboardEvent) {
      const { selection, discard, notify } = commands
      if (!selection?.items.length || (cut && !discard)) return
      event?.preventDefault()
      const written = event ? fillClipboard(event.clipboardData, selection) : putObjects(selection)
      if (!written) notify('复制未成功，原内容已保留')
      else if (cut) discard?.(true)
      else notify('已复制 ' + selection.items.length + ' 项')
    }
    // Native Edit menus on macOS may dispatch clipboard events directly.
    function nativeCopy(e: ClipboardEvent) {
      if (!e.isTrusted || !inArea(e, area) || editor(eventElement(e)) || window.getSelection()?.toString())
        return
      copy(e.type === 'cut', e)
    }
    function focus(e: FocusEvent) {
      if (!commands.selection?.items.length || !(e.target instanceof Element) || e.target.closest('dialog'))
        return
      const other = e.target.closest<HTMLElement>('[data-keys]')?.dataset.keys
      if (other && other !== area) commands.clear?.()
    }
    function down(e: KeyboardEvent) {
      if (e.isComposing || e.keyCode === 229 || e.altKey || !inArea(e, area) || editor(e.target)) return
      const { selection, discard, clear, all, duplicate, undo } = commands
      const key = e.key.toLowerCase()
      const selected = selection && selection.items.length > 0
      const mod = primary(e)
      if (key === 'escape' && !mod && clear) {
        if (!window.getSelection()?.isCollapsed) window.getSelection()?.removeAllRanges()
        else clear()
        e.preventDefault()
        return
      }
      if (window.getSelection()?.toString()) return
      if (mod && key === 'a' && !e.shiftKey && all) {
        e.preventDefault()
        all()
      } else if (mod && (key === 'z' || (key === 'y' && !e.shiftKey)) && undo) {
        e.preventDefault()
        undo(key === 'z' && !e.shiftKey)
      } else if (selected && mod && !e.shiftKey && (key === 'c' || (key === 'x' && discard))) {
        e.preventDefault()
        if (!e.repeat) copy(key === 'x')
      } else if (selected && mod && !e.shiftKey && key === 'd' && duplicate) {
        e.preventDefault()
        if (!e.repeat) duplicate()
      } else if (selected && !mod && !e.shiftKey && (key === 'delete' || key === 'backspace') && discard) {
        e.preventDefault()
        if (!e.repeat) discard(false)
      } else if (commands.extra?.(e)) e.preventDefault()
    }
    function paste(e: ClipboardEvent) {
      if (!commands.paste || !e.clipboardData || !inArea(e, area)) return
      const target = eventElement(e)
      if (editor(target)) {
        if (!commands.acceptFileInCard || !e.clipboardData.files.length || !target?.closest('[data-card]'))
          return
      }
      const payload = readPaste(e.clipboardData)
      if (!payload.objects && !payload.text.trim() && !payload.files.length) return
      e.preventDefault()
      commands.paste(payload)
    }
    document.addEventListener('keydown', down)
    document.addEventListener('focusin', focus)
    document.addEventListener('copy', nativeCopy)
    document.addEventListener('cut', nativeCopy)
    document.addEventListener('paste', paste)
    return () => {
      document.removeEventListener('keydown', down)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('copy', nativeCopy)
      document.removeEventListener('cut', nativeCopy)
      document.removeEventListener('paste', paste)
    }
  }, [area, commands])
}

export function useSelection<T extends { id: string }>(items: T[]) {
  const [ids, set] = useState<string[]>([])
  const chosen = new Set(ids)
  const selected = items.filter((item) => chosen.has(item.id))
  const all = () => set(items.map((item) => item.id))
  const clear = () => set([])
  function select(item: T, e: MouseEvent | ReactKeyEvent) {
    if (e.shiftKey && ids.length) {
      const start = items.findIndex((r) => r.id === ids[0])
      const end = items.findIndex((r) => r.id === item.id)
      if (start !== -1 && end !== -1) {
        const range = items.slice(Math.min(start, end), Math.max(start, end) + 1).map((value) => value.id)
        set(start > end ? range.reverse() : range)
        return
      }
    }
    if (primary(e)) set(chosen.has(item.id) ? ids.filter((id) => id !== item.id) : [...ids, item.id])
    else set([item.id])
  }
  function itemProps(item: T) {
    return {
      tabIndex: 0,
      'data-selected': chosen.has(item.id),
      onMouseDown(e: MouseEvent<HTMLElement>) {
        if (primary(e) || e.shiftKey) e.preventDefault()
      },
      onClick(e: MouseEvent<HTMLElement>) {
        if ((e.target as Element).closest('button,dialog,iframe,a')) {
          if (!primary(e) && !e.shiftKey) clear()
          return
        }
        if (window.getSelection()?.toString() && !primary(e) && !e.shiftKey) return
        window.getSelection()?.removeAllRanges()
        e.currentTarget.focus({ preventScroll: true })
        select(item, e)
      },
      onKeyDown(e: ReactKeyEvent<HTMLElement>) {
        if (e.target !== e.currentTarget || e.nativeEvent.isComposing || e.key !== ' ') return
        e.preventDefault()
        if (!e.repeat) select(item, e)
      },
    }
  }
  return { selected, chosen, select, set, all, clear, itemProps }
}
