import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { Check, Contrast, Eraser, PenLine } from 'lucide-react'
import type { Card } from '../model'
import { tones } from './document'
import { inkPath, widths, type BrushColor } from './ink'

export const papers = { follow: '跟随应用', original: '原色深蓝', light: '柔白纸张' }
export type Paper = keyof typeof papers
export function PaperMenu({ paper, change }: { paper: Paper; change: (next: Paper) => void }) {
  const [open, setOpen] = useState(false)
  const holder = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const dismiss = (e: globalThis.PointerEvent) => {
      if (!holder.current?.contains(e.target as Node)) setOpen(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setOpen(false)
        holder.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', dismiss, true)
    document.addEventListener('keydown', escape, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss, true)
      document.removeEventListener('keydown', escape, true)
    }
  }, [open])
  return (
    <div className="paper-picker" ref={holder}>
      <button
        title={'白板背景 · ' + papers[paper]}
        aria-label="白板背景"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Contrast />
      </button>
      {open && (
        <div className="menu palette-menu" role="group" aria-label="白板背景">
          <h3>白板背景</h3>
          {(Object.keys(papers) as Paper[]).map((key) => (
            <button
              key={key}
              aria-pressed={key === paper}
              onClick={() => {
                change(key)
                setOpen(false)
                holder.current?.querySelector('button')?.focus()
              }}
            >
              <i data-palette={key} />
              {papers[key]}
              {key === paper && <Check />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function BrushOptions({
  color,
  setColor,
  size,
  setSize,
  erasing,
  toggle,
}: {
  color: BrushColor
  setColor: (color: BrushColor) => void
  size: number
  setSize: (size: number) => void
  erasing: boolean
  toggle: () => void
}) {
  const colors = { neutral: '墨色', ...tones }
  return (
    <div className="tools brush-options" role="toolbar" aria-label="画笔设置">
      {(Object.keys(colors) as BrushColor[]).map((key) => (
        <button
          key={key}
          title={colors[key]}
          aria-pressed={!erasing && color === key}
          className="ink-swatch"
          data-tone={key}
          onClick={() => setColor(key)}
        >
          <span />
        </button>
      ))}
      <i />
      {widths.map((value, i) => (
        <button
          key={value}
          title={['细笔', '中笔', '粗笔'][i]}
          aria-pressed={!erasing && size === value}
          className="ink-width"
          onClick={() => setSize(value)}
        >
          <span style={{ height: value }} />
        </button>
      ))}
      <i />
      <button
        title={erasing ? '返回画笔 (B)' : '橡皮擦，整笔擦除 (E)'}
        aria-pressed={erasing}
        onClick={toggle}
      >
        {erasing ? <PenLine /> : <Eraser />}
      </button>
    </div>
  )
}

export function InkView({
  card,
  selected,
  begin,
  select,
  scale,
}: {
  card: Card
  selected: boolean
  begin: (e: PointerEvent) => void
  select: () => void
  scale: number
}) {
  const stroke = card.stroke!
  const path = useMemo(() => inkPath(stroke.points), [stroke.points])
  return (
    <svg
      className="ink-stroke"
      data-card={card.id}
      data-tone={stroke.neutral ? 'neutral' : card.color}
      data-selected={selected}
      aria-label="画笔笔迹"
      tabIndex={0}
      onFocus={select}
      onPointerDown={begin}
      style={{ left: card.x, top: card.y, width: card.width, height: card.height }}
    >
      <path d={path} stroke="var(--tone)" strokeWidth={stroke.size} />
      <path d={path} stroke="transparent" strokeWidth={stroke.size + 8 / scale} className="ink-hit" />
    </svg>
  )
}
