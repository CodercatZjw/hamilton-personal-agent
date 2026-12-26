import { useEffect, useRef, useState } from 'react'
import { Maximize2, Minimize2, RefreshCw } from 'lucide-react'
import type { RecordItem } from '../model'

export function ExpandCard({ notify }: { notify: (text: string) => void }) {
  const button = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    const sync = () => setExpanded(!!document.fullscreenElement?.contains(button.current))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  async function toggle() {
    const tile = button.current?.closest('article')
    if (!tile) return
    try {
      if (document.fullscreenElement === tile) await document.exitFullscreen()
      else await tile.requestFullscreen()
    } catch {
      notify('无法切换全屏')
    }
  }
  return (
    <button
      className="icon-button expand-widget"
      ref={button}
      title={expanded ? '退出全屏 (Esc)' : '全屏查看'}
      onClick={toggle}
    >
      {expanded ? <Minimize2 /> : <Maximize2 />}
    </button>
  )
}

// Keep one browsing context in the tile, including while expanding and
// collapsing it. A normal React render should never restart a running scene.
export function InlineCard({ entry }: { entry: RecordItem }) {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [url, setUrl] = useState<string | null>()
  const [retry, setRetry] = useState(0)
  const html = entry.ui!.html

  useEffect(() => {
    const host = window.desktop
    const parent = box.current
    if (!host || !parent) {
      setUrl(null)
      return
    }
    let disposed = false
    let mounted: string | null = null
    setUrl(undefined)
    parent.style.removeProperty('--widget-height')
    parent.removeAttribute('data-scene')
    const observer = new IntersectionObserver(
      (changes) => {
        if (disposed || !changes.some((change) => change.isIntersecting)) return
        observer.disconnect()
        host
          .mountCard(html)
          .then((value) => {
            if (disposed) {
              if (value) host.unmountCard(value)
              return
            }
            mounted = value
            setUrl(value)
          })
          .catch(() => {
            if (!disposed) setUrl(null)
          })
      },
      { rootMargin: '180px 0px' },
    )
    observer.observe(parent)
    return () => {
      disposed = true
      observer.disconnect()
      if (mounted) host.unmountCard(mounted)
    }
  }, [html, retry])

  function syncSize() {
    frame.current?.contentWindow?.postMessage(
      {
        type: 'cabinet:expanded',
        expanded: !!document.fullscreenElement?.contains(frame.current),
      },
      '*',
    )
  }
  useEffect(() => {
    let task = 0
    let scroll = 0
    let desired = 0
    let scene = false
    function measure(event: MessageEvent) {
      const child = frame.current?.contentWindow
      if (!child || event.source !== child || event.origin !== 'null') return
      if (event.data?.type !== 'cabinet:height' || !Number.isFinite(event.data.size)) return
      if (document.fullscreenElement?.contains(frame.current)) return
      desired = Math.max(80, Math.min(720, Math.ceil(event.data.size)))
      scene = event.data.scene === true
      if (!task)
        task = requestAnimationFrame(() => {
          task = 0
          const host = box.current
          if (!host) return
          host.style.setProperty('--widget-height', desired + 'px')
          if (!host.closest('[data-garden]') || host.hasAttribute('data-scene') === scene) return
          host.toggleAttribute('data-scene', scene)
          // The same frame can change columns when the immersive view opens.
          // Follow it only if the user is currently interacting with this card.
          if (document.activeElement !== frame.current) return
          cancelAnimationFrame(scroll)
          scroll = requestAnimationFrame(() => {
            if (document.activeElement === frame.current && !document.fullscreenElement)
              host.closest('article')?.scrollIntoView({ block: scene ? 'start' : 'nearest' })
          })
        })
    }
    window.addEventListener('message', measure)
    document.addEventListener('fullscreenchange', syncSize)
    return () => {
      cancelAnimationFrame(task)
      cancelAnimationFrame(scroll)
      window.removeEventListener('message', measure)
      document.removeEventListener('fullscreenchange', syncSize)
    }
  }, [])

  return (
    <div className="inline-widget" ref={box} aria-busy={url === undefined}>
      {url ? (
        <iframe
          ref={frame}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          src={url}
          title={entry.title}
          onLoad={syncSize}
        />
      ) : url === null ? (
        <button className="text-link" onClick={() => setRetry((v) => v + 1)}>
          <RefreshCw /> 加载失败，重试
        </button>
      ) : (
        <span>正在载入…</span>
      )}
    </div>
  )
}
