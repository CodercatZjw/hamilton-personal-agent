import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowUp,
  ChartNoAxesColumn,
  Copy,
  FileText,
  FileUp,
  MessageCircle,
  PenLine,
  Quote,
  Star,
  StickyNote,
  Trash2,
} from 'lucide-react'
import { createRecord, detailText, displayTitle, stamp, type RecordItem } from '../model'
import { modifier, putObjects } from '../shortcuts/clipboard'
import { primary, type useSelection } from '../shortcuts/useCommands'
import { CardContent, ExternalButton, SourceButton, WidgetIcon } from './CardContent'
import { ExpandCard } from './InlineCard'
import { isGarden, isInline, miscText, uiType } from './content'
import './misc.css'

export function ImportButton({ load }: { load: (files: File[]) => void }) {
  const picker = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        type="file"
        hidden
        multiple
        ref={picker}
        accept=".htm,.html,text/html"
        onChange={(e) => {
          load(Array.from(e.currentTarget.files ?? []))
          e.currentTarget.value = ''
        }}
      />
      <button
        className="outline-button"
        title="导入 Intelligent UI 文件"
        onClick={() => picker.current?.click()}
      >
        <FileUp />
        导入 HTML
      </button>
    </>
  )
}

type Props = {
  items: RecordItem[]
  grid: boolean
  selection: ReturnType<typeof useSelection<RecordItem>>
  save: (record: RecordItem) => void
  edit: (record: RecordItem) => void
  pin: (text: string) => void
  notify: (text: string) => void
  quickAdd: (record: RecordItem) => boolean
  filter: string
  remove: (id: string) => void
}
const tones: Record<string, string> = {
  [uiType]: 'green',
  数据: 'blue',
  摘录: 'gold',
  对话洞见: 'violet',
  其他: 'rose',
}

function Capture({ quickAdd, filter, edit, items }: Pick<Props, 'quickAdd' | 'filter' | 'edit' | 'items'>) {
  const [text, set] = useState('')
  const pending = useRef<string | null>(null)
  useEffect(() => {
    if (pending.current && items.some((r) => r.id === pending.current)) {
      pending.current = null
      set('')
    }
  }, [items])
  function expand(tag: string) {
    const parsed = tag === uiType && text.trim() ? miscText(text, tag) : undefined
    const item = parsed?.ui ? parsed : createRecord('knowledge', { tag, body: text.trim() })
    pending.current = item.id
    edit(item)
  }
  function store() {
    if (!text.trim()) return
    if (quickAdd(miscText(text, filter))) set('')
  }
  return (
    <div className="quick-misc">
      <header>
        <PenLine />
        随手记
      </header>
      <textarea
        aria-label="随手记"
        placeholder="写点东西，或粘贴数据、链接、HTML…"
        value={text}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
          if (e.key === 'Enter' && primary(e)) {
            e.preventDefault()
            if (!e.repeat) store()
          }
          if (e.key === 'Escape') e.currentTarget.blur()
        }}
      />
      <div>
        <button className="text-link" onClick={() => expand(uiType)}>
          + Intelligent UI
        </button>
        <button className="text-link" onClick={() => expand('数据')}>
          + 数据
        </button>
        <button
          className="save-quick"
          title={'保存到 Misc (' + modifier + '+Enter)'}
          disabled={!text.trim()}
          onClick={store}
        >
          <ArrowUp />
        </button>
      </div>
    </div>
  )
}

export function MiscGrid({
  items,
  grid,
  selection,
  edit,
  save,
  notify,
  pin,
  remove,
  quickAdd,
  filter,
}: Props) {
  const host = useRef<HTMLDivElement>(null)
  const layoutKey = items.map((item) => item.id).join(' ')
  // Size each item from its own border box. Using short grid rows preserves
  // reading order, focus and Shift-selection when the number of columns changes.
  useLayoutEffect(() => {
    const container = host.current
    if (!container || !grid) return
    const measure = (el: HTMLElement, height: number) => {
      if (el === document.fullscreenElement) return
      const span = 'span ' + Math.ceil((height + 14) / 2)
      if (el.style.gridRowEnd !== span) el.style.gridRowEnd = span
    }
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) measure(entry.target as HTMLElement, entry.borderBoxSize[0].blockSize)
    })
    const children = Array.from(container.children) as HTMLElement[]
    const heights = children.map((el) => el.getBoundingClientRect().height)
    children.forEach((child, i) => {
      measure(child, heights[i])
      observer.observe(child)
    })
    return () => {
      observer.disconnect()
      children.forEach((child) => child.style.removeProperty('grid-row-end'))
    }
  }, [grid, layoutKey])
  return (
    <div ref={host} className={'records misc-grid ' + (grid ? 'waterfall' : 'list')}>
      {items.map((r) => {
        const KindIcon =
          r.tag === '数据'
            ? ChartNoAxesColumn
            : r.tag === '摘录'
              ? Quote
              : r.tag === '对话洞见'
                ? MessageCircle
                : FileText
        const widget = r.tag === uiType
        const inline = isInline(r)
        const garden = inline && isGarden(r)
        return (
          <article
            key={r.id}
            className="entry misc-card"
            data-entry={r.id}
            data-tone={tones[r.tag]}
            data-kind={r.tag}
            data-inline={inline || undefined}
            data-garden={garden || undefined}
            aria-label={inline ? r.title : undefined}
            {...selection.itemProps(r)}
            onDoubleClick={(e) => {
              if (
                !(e.target as Element).closest(
                  'button,dialog,p,.detail,dl,table,.inline-widget,:fullscreen',
                ) &&
                !primary(e) &&
                !e.shiftKey
              )
                edit(r)
            }}
          >
            <header>
              <span className="kind-name">
                {widget ? <WidgetIcon entry={r} /> : <KindIcon />}
                {r.tag}
              </span>
              {inline && (
                <span className="widget-title" title={r.title}>
                  {r.title}
                </span>
              )}
              {inline && <ExpandCard notify={notify} />}
              <button
                className="icon-button marker"
                title={r.marked ? '取消星标' : '星标'}
                aria-pressed={r.marked}
                onClick={() => save({ ...r, marked: !r.marked, updated: Date.now() })}
              >
                <Star />
              </button>
            </header>
            {!garden && displayTitle(r) && (
              <button
                className="entry-title"
                title={r.title}
                onClick={(e) => {
                  if (primary(e) || e.shiftKey) {
                    e.currentTarget.closest('article')?.focus({ preventScroll: true })
                    selection.select(r, e)
                  } else edit(r)
                }}
              >
                {r.title}
              </button>
            )}
            <CardContent entry={r} notify={notify} />
            <footer className="misc-actions">
              <span title={new Date(r.updated).toLocaleString('zh-CN')}>{stamp(r.updated)}</span>
              <ExternalButton entry={r} notify={notify} />
              <SourceButton entry={r} />
              <button
                className="icon-button"
                title={'复制卡片 (' + modifier + '+C)'}
                onClick={() =>
                  notify(putObjects({ kind: 'records', items: [r] }) ? '已复制卡片' : '无法复制卡片')
                }
              >
                <Copy />
              </button>
              <button className="icon-button" title="文字放到工作台" onClick={() => pin(detailText(r))}>
                <StickyNote />
              </button>
              <button className="icon-button" title="编辑卡片" onClick={() => edit(r)}>
                <PenLine />
              </button>
              <button className="icon-button remove-misc" title="删除卡片" onClick={() => remove(r.id)}>
                <Trash2 />
              </button>
            </footer>
          </article>
        )
      })}
      <Capture quickAdd={quickAdd} filter={filter} edit={edit} items={items} />
    </div>
  )
}
