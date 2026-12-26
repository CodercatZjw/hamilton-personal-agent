import { useEffect, useState } from 'react'
import { ArrowUpRight, CodeXml, Download, ExternalLink, Monitor, MonitorCog, Play } from 'lucide-react'
import { download, type RecordItem } from '../model'
import { Dialog } from '../ui/Shared'
import { isMonitor, uiType, webUrl } from './content'

function DataView({ body }: { body: string }) {
  const lines = body.trim().split(/\r?\n/).filter(Boolean)
  if (!body.trim()) return null
  if (lines[0].includes('\t') && lines.length > 1) {
    const cells = lines.slice(0, 10).map((line) => line.split('\t'))
    return (
      <div className="data-table">
        <table>
          <tbody>
            {cells.map((row, i) => (
              <tr key={i}>
                {row.slice(0, 10).map((value, j) => (
                  <td key={j}>{value}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {(lines.length > 10 || cells.some((row) => row.length > 10)) && (
          <small>共 {lines.length} 行 · 编辑查看完整表格</small>
        )}
      </div>
    )
  }
  const values = lines.slice(0, 10).map((line) => /^([^:：\t=]{1,42})\s*[:：\t=]\s*(.+)$/.exec(line))
  if (!values.every(Boolean)) return <p>{body}</p>
  const parsed = values.map((row) => /^([-+]?[\d,]+(?:\.\d+)?)\s*([^\d]*)$/.exec(row![2]))
  const numeric = parsed.map((row) => Number(row?.[1].replaceAll(',', '')))
  const max = Math.max(0, ...numeric)
  const bars =
    values.length > 1 &&
    max > 0 &&
    parsed.every((row, i) => row && row[2] === parsed[0]?.[2] && numeric[i] >= 0)
  return (
    <dl className="data-rows">
      {values.map((value, i) => (
        <div key={i}>
          <dt>{value![1]}</dt>
          <dd>{value![2]}</dd>
          {bars && (
            <div className="data-bar">
              <i style={{ width: (numeric[i] / max) * 100 + '%' }} />
            </div>
          )}
        </div>
      ))}
      {lines.length > 10 && (
        <div>
          <dt>共 {lines.length} 项 · 编辑查看全部</dt>
        </div>
      )}
    </dl>
  )
}

function Preview({ entry, close }: { entry: RecordItem; close: () => void }) {
  const [url, set] = useState<string | null>()
  const html = entry.ui!.html
  useEffect(() => {
    let disposed = false
    let mounted: string | null = null
    const host = window.desktop
    if (!host) {
      set(null)
      return
    }
    host
      .mountCard(html)
      .then((value) => {
        mounted = value
        if (!disposed) set(value)
        else if (value) host.unmountCard(value)
      })
      .catch(() => {
        if (!disposed) set(null)
      })
    return () => {
      disposed = true
      if (mounted) host.unmountCard(mounted)
    }
  }, [html])
  return (
    <Dialog title={entry.title} close={close} className="misc-preview">
      {url ? (
        <iframe sandbox="allow-scripts" referrerPolicy="no-referrer" src={url} title={entry.title} />
      ) : (
        <p>{url === null ? '无法载入，请检查 HTML 文件。' : '正在载入…'}</p>
      )}
      <footer className="actions">
        <small>本地隔离运行 · 关闭后重置交互状态</small>
        <button className="outline-button" onClick={close}>
          关闭
        </button>
      </footer>
    </Dialog>
  )
}

export function saveSource(record: RecordItem) {
  if (!record.ui?.html) return
  const filename = isMonitor(record)
    ? 'desktop-monitor-direct'
    : record.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 90)
  download(new Blob([record.ui.html], { type: 'text/html;charset=utf-8' }), filename + '.html')
}

export function CardContent({ entry: r, notify }: { entry: RecordItem; notify: (text: string) => void }) {
  const [preview, open] = useState(false)
  const url = webUrl(r.detail)
  const monitor = isMonitor(r)
  const direct = monitor && url === 'https://127.0.0.1:37691/'
  async function openLink() {
    if (!url) return
    try {
      if (!(await window.desktop?.openLink(url))) throw Error()
    } catch {
      notify('无法调用浏览器，可在编辑卡片中复制地址')
    }
  }
  if (r.tag === uiType)
    return (
      <>
        {r.body && <p>{r.body}</p>}
        {direct && (
          <div className="monitor-mark">
            <svg viewBox="0 0 260 62" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 32H42L50 28L60 37L69 32H89L97 18L107 49L118 5L131 57L143 24L151 34L156 32H183L191 26L199 37L206 32H260" />
            </svg>
            <span>
              <Monitor />
              本机直连 · 0 Token
            </span>
          </div>
        )}
        {!direct && url && (
          <div className="source-line" title={url}>
            <ExternalLink />
            {new URL(url).host}
          </div>
        )}
        <div className="widget-actions">
          {r.ui?.html && (!monitor || !url) && (
            <button className="run-card" onClick={() => open(true)}>
              <Play />
              运行卡片
            </button>
          )}
          {url && (
            <button title={url} className="run-card" onClick={openLink}>
              {r.ui?.label || '打开链接'}
              <ArrowUpRight />
            </button>
          )}
        </div>
        {preview && <Preview entry={r} close={() => open(false)} />}
      </>
    )
  return (
    <>
      {r.tag === '数据' ? <DataView body={r.body} /> : r.body && <p>{r.body}</p>}
      {url ? (
        <button title={url} className="source-line" onClick={openLink}>
          <ExternalLink />
          {new URL(url).host}
        </button>
      ) : (
        r.detail && <div className="detail">{r.detail}</div>
      )}
    </>
  )
}

export function WidgetIcon({ entry }: { entry: RecordItem }) {
  return isMonitor(entry) ? (
    <svg
      viewBox="0 0 26 26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="4" width="22" height="16" rx="4" />
      <path d="M5 12h4l2-5 3.5 10 2-5H21M9 23h8" />
    </svg>
  ) : entry.ui?.html ? (
    <CodeXml />
  ) : (
    <MonitorCog />
  )
}

export function SourceButton({ entry }: { entry: RecordItem }) {
  return entry.ui?.html ? (
    <button className="icon-button" title="另存原始 HTML" onClick={() => saveSource(entry)}>
      <Download />
    </button>
  ) : null
}
