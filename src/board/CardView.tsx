import { useEffect, useState, type PointerEvent } from 'react'
import {
  ArrowDownToLine,
  BookMarked,
  CopyPlus,
  Expand,
  File,
  FileText,
  GripHorizontal,
  Image as Picture,
  Lightbulb,
  SquareCheck,
  Trash2,
  X,
} from 'lucide-react'
import { bytes, describeCard, download, type Card } from '../model'
import { tones } from './document'
import { Dialog } from '../ui/Shared'
import { modifier } from '../shortcuts/clipboard'

interface Props {
  card: Card
  selected: boolean
  multiple: boolean
  select: () => void
  changed: (patch: Partial<Card>) => void
  remove: () => void
  duplicate: () => void
  collect: (section: 'tasks' | 'ideas' | 'knowledge') => void
  begin: (event: PointerEvent, resize: boolean) => void
}

function useArtwork(file?: File) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!file) return
    const src = URL.createObjectURL(file)
    setUrl(src)
    return () => URL.revokeObjectURL(src)
  }, [file])
  return url
}

export default function CardView({
  card,
  selected,
  multiple,
  changed,
  remove,
  duplicate,
  collect,
  begin,
  select,
}: Props) {
  const [expanded, setExpanded] = useState(false)
  const [failed, setFailed] = useState(false)
  const src = useArtwork(card.kind === 'image' ? card.file : undefined)
  const Icon = card.kind === 'image' ? Picture : card.kind === 'file' ? File : FileText
  const label = describeCard(card)
  const primaryText = card.kind === 'note'
  const sticky = primaryText && !card.file
  const media = card.kind === 'image' && !failed
  const showImage = src && <img draggable={false} src={src} alt={label} onError={() => setFailed(true)} />
  const save = () => card.file && download(card.file, card.file.name)
  const body = (
    <textarea
      spellCheck={false}
      aria-label={primaryText ? '便签正文' : '卡片备注'}
      value={card.body}
      placeholder={primaryText ? '写点东西…' : '添加备注…'}
      onChange={(event) => changed({ body: event.target.value })}
    />
  )
  return (
    <article
      className={'board-card ' + card.kind}
      data-tone={card.color}
      data-card={card.id}
      aria-label={label}
      data-selected={selected}
      data-sticky={sticky}
      tabIndex={sticky ? 0 : undefined}
      onPointerDown={(e) => {
        if (sticky && e.target === e.currentTarget) begin(e, false)
      }}
      onDoubleClick={(e) => {
        if (sticky && e.target === e.currentTarget) {
          e.currentTarget.querySelector('textarea')?.focus({ preventScroll: true })
        }
      }}
      style={{ left: card.x, top: card.y, width: card.width, height: card.height }}
      onFocus={(e) => {
        if (!selected || e.target instanceof HTMLTextAreaElement) select()
      }}
      onPointerDownCapture={(e) => {
        if (!sticky && !(e.target as Element).closest('.handle') && !e.shiftKey && !e.ctrlKey && !e.metaKey)
          select()
      }}
    >
      {!sticky && (
        <header
          className="handle"
          tabIndex={0}
          aria-label={'选中卡片 ' + label}
          title={'点击选中，按住 ' + modifier + ' 点击多选，拖动可移动'}
          onPointerDown={(e) => begin(e, false)}
        >
          <GripHorizontal />
          <Icon />
          <span title={label}>{card.file?.name || card.title}</span>
          {card.file && (
            <button title="另存原文件" onClick={save}>
              <ArrowDownToLine />
            </button>
          )}
          <button title="展开卡片" onClick={() => setExpanded(true)}>
            <Expand />
          </button>
          <button title="移除卡片 (Delete)" onClick={remove}>
            <X />
          </button>
        </header>
      )}
      {media && (
        <button className="image-body" title="查看原图" onClick={() => setExpanded(true)}>
          {showImage}
        </button>
      )}
      {(card.kind === 'file' || failed) && card.file && (
        <button className="file-body" onClick={() => setExpanded(true)} title={label}>
          <FileText />
          <span>
            <b>{card.file.name}</b>
            <small>
              {bytes(card.file.size)}
              {failed && ' · 暂无预览'}
            </small>
          </span>
        </button>
      )}
      {body}
      {selected && !multiple && (
        <div className="swatches">
          {Object.entries(tones).map(([color, name]) => (
            <button
              key={color}
              aria-pressed={card.color === color}
              data-tone={color}
              title={name}
              onClick={() => changed({ color: color as Card['color'] })}
            />
          ))}
          <i />
          <button title={'创建副本 (' + modifier + '+D)'} onClick={duplicate}>
            <CopyPlus />
          </button>
          <button title="文字转为待办" onClick={() => collect('tasks')}>
            <SquareCheck />
          </button>
          <button title="文字记为灵感" onClick={() => collect('ideas')}>
            <Lightbulb />
          </button>
          <button title="文字收录到知识整理" onClick={() => collect('knowledge')}>
            <BookMarked />
          </button>
          {sticky && (
            <>
              <i />
              <button title="展开便签" onClick={() => setExpanded(true)}>
                <Expand />
              </button>
              <button title="移除便签 (Delete)" onClick={remove}>
                <Trash2 />
              </button>
            </>
          )}
        </div>
      )}
      <button title="拖动调整大小" className="resize" onPointerDown={(e) => begin(e, true)} />
      {expanded && (
        <Dialog
          title={card.file?.name || '编辑便签'}
          className="card-dialog"
          close={() => setExpanded(false)}
        >
          {media && <div className="full-image">{showImage}</div>}
          {card.file && (
            <div className="attachment">
              <File />
              {bytes(card.file.size)}
              <button className="text-link" onClick={save}>
                <ArrowDownToLine />
                另存原文件
              </button>
            </div>
          )}
          {body}
          <footer className="actions">
            <button className="delete" onClick={remove}>
              <Trash2 />
              移除卡片
            </button>
            <button className="gold-button" onClick={() => setExpanded(false)}>
              完成
            </button>
          </footer>
        </Dialog>
      )}
    </article>
  )
}
