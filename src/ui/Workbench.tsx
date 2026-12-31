import {
  useEffect,
  useRef,
  useState,
  useLayoutEffect,
  type CSSProperties,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import {
  Check,
  FilePlus2,
  Focus,
  Hand,
  ImagePlus,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  Paperclip,
  PenLine,
  Plus,
  Redo2,
  Save,
  StickyNote,
  Undo2,
  Upload,
} from 'lucide-react'
import { download, localDay, uid, type BoardIntent, type Card, type Point } from '../model'
import { skin } from '../themes/active'
import { usePreference } from '../themes/appearance'
import { BrushOptions, InkView, papers, PaperMenu } from '../board/Drawing'
import { makeStroke, hitsStroke, type BrushColor, type Tool } from '../board/ink'
import { PageHeader } from './Shared'
import { linesOf, modifier, type Paste } from '../shortcuts/clipboard'
import { inArea, primary, useCommands } from '../shortcuts/useCommands'
import CardView from '../board/CardView'
import {
  bounds,
  clamp,
  fileCard,
  frame,
  home,
  inBoard,
  magnify,
  makeNote,
  pack,
  unpack,
  type View,
} from '../board/document'
import '../board/board.css'

type Gesture = {
  action: 'pan' | 'move' | 'size' | 'pen' | 'eraser'
  points: Point[]
  pointer: number
  start: Point
  view: View
  before: Card[]
  group: Set<string>
  card?: Card
  moved: boolean
}
interface Props {
  visible: boolean
  cards: Card[]
  setCards: (list: Card[]) => void
  intent: BoardIntent | null
  handled: () => void
  focus: boolean
  toggleFocus: () => void
  notify: (text: string) => void
  collect: (target: 'tasks' | 'ideas' | 'knowledge', card: Card) => void
}

const editing = (el: EventTarget | null) =>
  el instanceof Element && !!el.closest('input, textarea, select, dialog, [contenteditable]')
const closestCard = (el: EventTarget | null) => el instanceof Element && el.closest('[data-card]')

export function Workbench({
  visible,
  cards,
  setCards,
  intent,
  handled,
  focus,
  toggleFocus,
  notify,
  collect,
}: Props) {
  const [view, updateView] = useState<View>(home)
  const [selected, select] = useState<string[]>([])
  const chosen = new Set(selected)
  const selection = cards.filter((card) => chosen.has(card.id))
  const [tool, setTool] = useState<Tool>('select')
  const [color, setColor] = useState<BrushColor>('neutral')
  const [size, setSize] = useState(4)
  const [paper, setPaper] = usePreference('board.paper', papers, 'follow')
  const preview = useRef<SVGPolylineElement>(null)
  const [space, holdSpace] = useState(false)
  const [dropping, setDropping] = useState(false)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [past, setPast] = useState<Card[][]>([])
  const [future, setFuture] = useState<Card[][]>([])
  const [saved, setSaved] = useState<Card[] | null>(null)
  const exporting = useRef<Card[] | null>(null)
  const lastEdit = useRef('')
  const canvas = useRef<HTMLDivElement>(null)
  const moving = useRef<Gesture | null>(null)
  const picker = useRef<HTMLInputElement>(null)
  const pictures = useRef<HTMLInputElement>(null)
  const latest = useRef(cards)
  const camera = useRef(view)
  const fitOnReturn = useRef(false)
  const incoming = useRef(0)
  const currentPosition = useRef<Point | null>(null)
  const panTool = tool === 'hand' || space
  const drawing = tool === 'pen' || tool === 'eraser'
  const strokeCount = cards.filter((card) => card.kind === 'ink').length
  const single = selection.length === 1 ? selection[0] : undefined
  useLayoutEffect(() => {
    const el = canvas.current
    const bar = el?.querySelector<HTMLElement>('.swatches')
    if (!visible || !el || !bar || !single) return
    const position = () => {
      const x = single.x * view.scale + view.x
      const y = single.y * view.scale + view.y
      const below = y + single.height * view.scale + 9
      bar.hidden = x + single.width * view.scale < 0 || x > el.clientWidth || below < 9 || y > el.clientHeight
      if (bar.hidden) return
      const target = clamp(x, 8, el.clientWidth - bar.offsetWidth - 8)
      const limit = el.clientHeight - bar.offsetHeight - 10
      const top = below > limit ? clamp(y - bar.offsetHeight - 9, 64, limit) : below
      bar.style.left = (target - x) / view.scale + 'px'
      bar.style.top = (top - y) / view.scale + 'px'
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(el)
    return () => observer.disconnect()
  }, [visible, view, single])
  function chooseTool(next: Tool) {
    if (moving.current) return
    setTool(next)
    if (next === 'pen' || next === 'eraser') select([])
    canvas.current?.focus({ preventScroll: true })
  }
  const commit = (list: Card[]) => {
    latest.current = list
    setCards(list)
  }
  const look = (value: View) => {
    camera.current = value
    updateView(value)
  }
  function record(snapshot: Card[] = latest.current) {
    setPast((old) => [...old.slice(-39), snapshot])
    setFuture([])
    lastEdit.current = ''
  }
  function undo(back: boolean) {
    const pool = back ? past : future
    if (!pool.length || moving.current) return
    const push = back ? setFuture : setPast
    const pop = back ? setPast : setFuture
    push((old) => [...old, cards])
    pop((old) => old.slice(0, -1))
    commit(pool[pool.length - 1])
    lastEdit.current = ''
    select([])
  }
  function edit(id: string, patch: Partial<Card>) {
    const field = Object.keys(patch)[0]
    const key = id + field
    if (lastEdit.current !== key || field === 'color') record()
    lastEdit.current = key
    commit(latest.current.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }
  function remove(ids: string[], cut = false) {
    const deleting = new Set(ids)
    if (!deleting.size) return
    record()
    commit(latest.current.filter((item) => !deleting.has(item.id)))
    select([])
    canvas.current?.focus({ preventScroll: true })
    notify((cut ? '已剪切 ' : '已删除 ') + deleting.size + ' 项 · ' + modifier + '+Z 撤销')
  }
  function zoom(factor: number, at?: Point) {
    const board = canvas.current!
    look(magnify(camera.current, factor, at ?? { x: board.clientWidth / 2, y: board.clientHeight / 2 }))
  }
  function fit(list = latest.current) {
    const board = canvas.current!
    look(frame(list, board.clientWidth, board.clientHeight))
  }
  function reveal(id: string, writing: boolean) {
    select([id])
    requestAnimationFrame(() => {
      if (!canvas.current) return
      const el = canvas.current.querySelector<HTMLElement>('[data-card="' + id + '"]')
      if (writing) el?.querySelector('textarea')?.focus({ preventScroll: true })
      else canvas.current.focus({ preventScroll: true })
    })
  }
  function insert(additions: Card[], options: { point?: Point; write?: boolean; restore?: boolean } = {}) {
    if (!additions.length) return
    setTool('select')
    const old = latest.current
    const board = canvas.current!
    const w = board.clientWidth || 800,
      h = board.clientHeight || 600
    let v = camera.current
    const first = additions[0]
    if ((v.scale < 0.5 || v.scale > 1.7) && options.write) {
      const anchor = options.point
        ? { x: options.point.x * v.scale + v.x, y: options.point.y * v.scale + v.y }
        : { x: w / 2, y: h / 2 }
      v = magnify(v, 1, anchor)
      look(v)
    }
    const center = inBoard(v, { x: w / 2, y: h / 2 })
    const cols = Math.max(
      1,
      Math.min(
        additions.length,
        Math.ceil(Math.sqrt(additions.length * 1.3)),
        Math.floor((w - 30) / 295 / v.scale),
      ),
    )
    const rows = Math.ceil(additions.length / cols)
    const list = additions.map((item, i) => {
      if (options.restore) return item
      const multi = additions.length > 1
      let x = options.point?.x ?? center.x - (multi ? (cols * 298 - 18) / 2 : first.width / 2)
      let y = options.point?.y ?? center.y - (multi ? (rows * 271 - 18) / 2 : first.height / 2)
      if (multi) {
        x += (i % cols) * 298
        y += Math.floor(i / cols) * 271
      } else if (!options.point && old.length) {
        // Prefer a free area, then cascade while keeping the title reachable.
        const spots = [
          [0, 0],
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ]
        const candidates = spots.map(([dx, dy]) => ({
          x: clamp(x + dx * (item.width + 18), (14 - v.x) / v.scale, (w - 14 - v.x) / v.scale - item.width),
          y: clamp(y + dy * (item.height + 18), (66 - v.y) / v.scale, (h - 60 - v.y) / v.scale - item.height),
        }))
        const free = candidates.find((p) =>
          old.every(
            (c) =>
              p.x + item.width + 5 < c.x ||
              c.x + c.width + 5 < p.x ||
              p.y + item.height + 5 < c.y ||
              c.y + c.height + 5 < p.y,
          ),
        )
        if (free) {
          x = free.x
          y = free.y
        } else {
          const n = old.length % 6
          x += n * 22
          y += n * 20
        }
      }
      return { ...item, x: Math.round(x), y: Math.round(y) }
    })
    record()
    const result = [...old, ...list]
    commit(result)
    if (options.restore || list.length > 1) {
      if (board.clientWidth) fit(result)
      else fitOnReturn.current = true
    } else {
      const card = list[0]
      const left = card.x * v.scale + v.x
      const top = card.y * v.scale + v.y
      const dx = clamp(left, 12, Math.max(12, w - card.width * v.scale - 12)) - left
      const dy = clamp(top, 66, Math.max(66, h - card.height * v.scale - 64)) - top
      if (dx || dy) look({ ...v, x: v.x + dx, y: v.y + dy })
    }
    if (board.clientWidth) reveal(list[list.length - 1].id, !!options.write)
    else fitOnReturn.current = true
  }
  function addNote(body = '', point?: Point) {
    insert([makeNote(body)], { point, write: true })
  }
  function duplicate(group: Card[], here?: Point) {
    if (!group.length) return
    const board = canvas.current!
    const view = camera.current
    const box = bounds(group)
    const center = inBoard(view, { x: board.clientWidth / 2, y: board.clientHeight / 2 })
    const offscreen =
      box.right * view.scale + view.x < 0 ||
      box.left * view.scale + view.x > board.clientWidth ||
      box.bottom * view.scale + view.y < 0 ||
      box.top * view.scale + view.y > board.clientHeight
    const step = 24 / view.scale
    let dx = here ? here.x - box.left : offscreen ? center.x - (box.left + box.right) / 2 : step
    let dy = here ? here.y - box.top : offscreen ? center.y - (box.top + box.bottom) / 2 : step
    // Consecutive pastes at an unmoved cursor should not cover one another.
    for (let i = 0; i < 20; i++) {
      if (
        !latest.current.some(
          (c) => Math.abs(c.x - group[0].x - dx) < 2 && Math.abs(c.y - group[0].y - dy) < 2,
        )
      )
        break
      dx += step
      dy += step
    }
    const copies = group.map((c) => ({ ...c, id: uid(), x: c.x + dx, y: c.y + dy }))
    const newBox = bounds(copies)
    record()
    commit([...latest.current, ...copies])
    setTool('select')
    select(copies.map((c) => c.id))
    if (
      (newBox.right - newBox.left) * view.scale > board.clientWidth - 32 ||
      (newBox.bottom - newBox.top) * view.scale > board.clientHeight - 140
    )
      fit(copies)
    else {
      const left = newBox.left * view.scale + view.x
      const top = newBox.top * view.scale + view.y
      const adjustX =
        clamp(left, 14, board.clientWidth - 14 - (newBox.right - newBox.left) * view.scale) - left
      const adjustY =
        clamp(top, 65, board.clientHeight - 65 - (newBox.bottom - newBox.top) * view.scale) - top
      if (adjustX || adjustY) look({ ...view, x: view.x + adjustX, y: view.y + adjustY })
    }
    board.focus({ preventScroll: true })
  }
  async function pasteSelection({ objects, text, files }: Paste) {
    const cursor = currentPosition.current && inBoard(camera.current, currentPosition.current)
    const point = cursor ? { x: cursor.x - 50, y: cursor.y - 20 } : undefined
    if (objects?.kind === 'cards') {
      duplicate(objects.items, point)
    } else if (objects) {
      const notes = linesOf(objects).filter(Boolean).map(makeNote)
      try {
        const attached = await Promise.all(files.map(fileCard))
        insert([...notes, ...attached], { point })
      } catch {
        notify('附件无法读取，未粘贴')
      }
    } else if (files.length) await importFiles(files, point)
    else if (text.trim()) insert([makeNote(text)], { point })
  }
  function local(x: number, y: number) {
    const rect = canvas.current!.getBoundingClientRect()
    return { x: x - rect.left, y: y - rect.top }
  }
  async function importFiles(files: File[], point?: Point) {
    if (!files.length) return
    setBusy(true)
    try {
      const added: Card[] = []
      const ordinary: Card[] = []
      const existing = latest.current
      let right = existing.reduce((edge, c) => Math.max(edge, c.x + c.width), -Infinity)
      let failures = 0
      for (const file of files) {
        try {
          if (/\.cabinet$/i.test(file.name)) {
            const doc = await unpack(file)
            const firstX = doc.reduce((edge, c) => Math.min(edge, c.x), Infinity)
            const shift = Number.isFinite(right) ? right + 36 - firstX : 0
            for (const c of doc) {
              const x = c.x + shift
              added.push({ ...c, x })
              right = Math.max(right, x + c.width)
            }
          } else ordinary.push(await fileCard(file))
        } catch {
          failures++
        }
      }
      if (added.length) {
        ordinary.forEach((card, i) =>
          added.push({ ...card, x: right + 36 + Math.floor(i / 3) * 300, y: (i % 3) * 275 }),
        )
        insert(added, { restore: true })
      } else if (ordinary.length) insert(ordinary, { point })
      if (failures) notify('有 ' + failures + ' 个文件无法读取，请检查文件内容')
      else notify('已导入 ' + (added.length || ordinary.length) + ' 张卡片')
    } finally {
      setBusy(false)
    }
  }
  function dragOver(e: DragEvent) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    setDropping(true)
  }
  function drop(e: DragEvent) {
    e.preventDefault()
    setDropping(false)
    incoming.current = 0
    const p = inBoard(camera.current, local(e.clientX, e.clientY))
    const point = { x: p.x - 60, y: p.y - 19 }
    if (e.dataTransfer.files.length) void importFiles(Array.from(e.dataTransfer.files), point)
    else {
      const text = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text/uri-list')
      if (text.trim()) addNote(text, point)
    }
  }
  function saveBoard() {
    if (!cards.length) {
      notify('先在白板上添加卡片或笔迹')
      return
    }
    if (exporting.current) {
      notify('正在另存白板')
      return
    }
    let document: Blob
    try {
      document = pack(cards)
    } catch (error) {
      notify(error instanceof Error ? error.message : '未能生成白板文件')
      return
    }
    if (window.desktop) exporting.current = cards
    download(document, '白板-' + localDay() + '.cabinet')
    if (!window.desktop) notify('已请求下载白板文件')
  }
  useEffect(
    () =>
      window.desktop?.onBoardExport((status) => {
        const saving = exporting.current
        exporting.current = null
        if (status === 'completed') {
          setSaved(saving)
          notify('已另存白板和附件')
        } else if (status !== 'cancelled') notify('未能导出，请检查附件和可用空间')
      }),
    [],
  )
  function sample(g: Gesture, point: Point) {
    const previous = g.points.at(-1)
    if (previous && Math.hypot(previous.x - point.x, previous.y - point.y) * g.view.scale < 0.65) return
    if (g.action === 'eraser') {
      const retained = latest.current.filter(
        (c) => !hitsStroke(c, previous ?? point, point, 8 / g.view.scale),
      )
      if (retained.length !== latest.current.length) commit(retained)
    } else {
      const line = preview.current
      if (line?.ownerSVGElement) {
        const samplePoint = line.ownerSVGElement.createSVGPoint()
        samplePoint.x = point.x
        samplePoint.y = point.y
        line.points.appendItem(samplePoint)
      }
    }
    g.points.push(point)
  }
  function begin(e: ReactPointerEvent, card?: Card, resize = false) {
    const target = e.target as Element
    if (moving.current || !e.isPrimary || (e.button !== 0 && e.button !== 1)) return
    if (target.closest('dialog,.tools,.swatches') || (target.closest('button') && !resize && e.button !== 1))
      return
    if (!card && closestCard(target) && e.button !== 1 && !panTool) return
    e.preventDefault()
    e.stopPropagation()
    const board = canvas.current!
    board.focus({ preventScroll: true })
    window.getSelection()?.removeAllRanges()
    const action =
      e.button === 1 || panTool ? 'pan' : drawing ? tool : !card ? 'pan' : resize ? 'size' : 'move'
    if (action === 'move' && (primary(e) || e.shiftKey)) {
      const id = card!.id
      select(chosen.has(id) ? selected.filter((key) => key !== id) : [...selected, id])
      return
    }
    const ids =
      action === 'pan'
        ? panTool || e.button === 1
          ? selected
          : []
        : !card
          ? []
          : action === 'move' && chosen.has(card.id)
            ? selected
            : [card!.id]
    select(ids)
    lastEdit.current = ''
    moving.current = {
      card,
      action,
      points: [],
      pointer: e.pointerId,
      start: { x: e.clientX, y: e.clientY },
      view: camera.current,
      before: latest.current,
      group: new Set(ids),
      moved: false,
    }
    if (action === 'pen' || action === 'eraser') {
      preview.current?.points.clear()
      sample(moving.current, inBoard(camera.current, local(e.clientX, e.clientY)))
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
  }
  function move(e: ReactPointerEvent) {
    currentPosition.current = local(e.clientX, e.clientY)
    const g = moving.current
    if (!g || g.pointer !== e.pointerId) return
    if (g.action === 'pen' || g.action === 'eraser') {
      const events = e.nativeEvent.getCoalescedEvents?.() ?? []
      const rect = canvas.current!.getBoundingClientRect()
      for (const event of events.length ? events : [e.nativeEvent]) {
        sample(g, inBoard(g.view, { x: event.clientX - rect.left, y: event.clientY - rect.top }))
      }
      return
    }
    const dx = e.clientX - g.start.x,
      dy = e.clientY - g.start.y
    if (!g.moved && Math.abs(dx) + Math.abs(dy) < 2) return
    g.moved = true
    if (g.action === 'pan') {
      look({ ...g.view, x: g.view.x + dx, y: g.view.y + dy })
      return
    }
    const card = g.card!
    if (g.action === 'size') {
      const delta = {
        width: clamp(card.width + dx / g.view.scale, 186, 1400),
        height: clamp(
          card.height + dy / g.view.scale,
          card.kind === 'image' ? 167 : card.kind === 'file' ? 156 : 132,
          1500,
        ),
      }
      commit(g.before.map((c) => (c.id === card.id ? { ...card, ...delta } : c)))
    } else {
      // Keep captured nodes mounted in place until the pointer is released.
      commit(
        g.before.map((c) =>
          g.group.has(c.id)
            ? {
                ...c,
                x: c.x + dx / g.view.scale,
                y: c.y + dy / g.view.scale,
              }
            : c,
        ),
      )
    }
  }
  function end(e: ReactPointerEvent) {
    const g = moving.current
    if (!g || e.pointerId !== g.pointer) return
    moving.current = null
    setDragging(false)
    if (g.action === 'pen' || g.action === 'eraser') {
      if (e.type === 'pointerup') sample(g, inBoard(g.view, local(e.clientX, e.clientY)))
      preview.current?.points.clear()
      if (g.action === 'pen') {
        record(g.before)
        commit([...latest.current, makeStroke(g.points, size / g.view.scale, color)])
      } else if (latest.current !== g.before) record(g.before)
    } else if (g.moved && g.action !== 'pan') {
      record(g.before)
      const list = latest.current
      commit([...list.filter((c) => !g.group.has(c.id)), ...list.filter((c) => g.group.has(c.id))])
    }
    if (!g.moved && g.action === 'move' && g.group.size > 1 && e.type === 'pointerup') select([g.card!.id])
    if (canvas.current?.hasPointerCapture(e.pointerId)) canvas.current.releasePointerCapture(e.pointerId)
  }
  useEffect(() => {
    if (!visible || !intent) return
    handled()
    if (intent.type === 'note') addNote(intent.body)
    else if (intent.type === 'focus') {
      const card = latest.current.find((c) => c.id === intent.id)
      if (card) {
        fit([card])
        reveal(card.id, false)
      }
    } else if (intent.type === 'cards') insert(intent.cards)
    else picker.current?.click()
  }, [visible, intent])
  useEffect(() => {
    if (!visible) {
      holdSpace(false)
      select([])
      currentPosition.current = null
      return
    }
    if (fitOnReturn.current && !intent) {
      fitOnReturn.current = false
      fit()
    }
  }, [visible])
  useCommands('board', {
    blocked: !visible || dragging,
    notify,
    selection: { kind: 'cards', items: selection },
    discard: (cut) =>
      remove(
        selection.map((c) => c.id),
        cut,
      ),
    paste: pasteSelection,
    acceptFileInCard: true,
    all: () => {
      select(cards.map((c) => c.id))
      canvas.current?.focus({ preventScroll: true })
      setTool('select')
      if (cards.length) notify('已选中 ' + cards.length + ' 项')
    },
    clear: () => {
      if (selection.length) select([])
      else if (tool !== 'select') chooseTool('select')
      else if (focus) toggleFocus()
    },
    duplicate: () => duplicate(selection),
    undo,
    extra: (e) => {
      if (e.repeat || primary(e) || e.shiftKey) return
      if (
        e.key === 'Enter' &&
        selection.length === 1 &&
        !selection[0].stroke &&
        !(e.target as Element).closest('button')
      ) {
        reveal(selection[0].id, true)
        return true
      }
      if (e.key === ' ' && !(e.target as Element).closest('button')) {
        holdSpace(true)
        return true
      }
      switch (e.key.toLowerCase()) {
        case 'n':
          addNote()
          return true
        case 'v':
          chooseTool('select')
          return true
        case 'h':
          chooseTool('hand')
          return true
        case 'b':
          chooseTool('pen')
          return true
        case 'e':
          chooseTool('eraser')
          return true
        case '0':
          fit()
          return true
      }
    },
  })
  useEffect(() => {
    if (!visible) return
    const board = canvas.current!
    const isBusy = () => !!document.querySelector('dialog[open]')
    const onDown = (e: KeyboardEvent) => {
      if (!inArea(e, 'board') || e.isComposing || e.keyCode === 229 || moving.current || e.altKey) return
      if (primary(e) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (!e.repeat) saveBoard()
      } else if (editing(e.target) && e.key === 'Escape') {
        e.preventDefault()
        board.focus({ preventScroll: true })
      }
    }
    const reset = () => holdSpace(false)
    function onUp(e: KeyboardEvent) {
      if (e.key === ' ') reset()
    }
    function wheel(e: WheelEvent) {
      if (isBusy() || (editing(e.target) && !e.ctrlKey && !e.metaKey) || moving.current) return
      e.preventDefault()
      const v = camera.current
      if (e.metaKey || e.ctrlKey) zoom(v.scale * Math.exp(-e.deltaY * 0.008), local(e.clientX, e.clientY))
      else
        look({ ...v, x: v.x - e.deltaX - (e.shiftKey ? e.deltaY : 0), y: v.y - (e.shiftKey ? 0 : e.deltaY) })
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', reset)
    board.addEventListener('wheel', wheel, { passive: false })
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', reset)
      board.removeEventListener('wheel', wheel)
    }
  })
  return (
    <main hidden={!visible} className="workbench" data-keys="board">
      <PageHeader
        title="白板"
        description={
          <>
            <span>另存为 .cabinet 可保留白板和附件</span>
            <i />
            {selection.length
              ? '已选 ' + selection.length + ' / ' + cards.length + ' 项'
              : cards.length - strokeCount + ' 张卡片' + (strokeCount ? ' · ' + strokeCount + ' 笔' : '')}
          </>
        }
      >
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            void importFiles(Array.from(e.target.files ?? []))
            e.target.value = ''
          }}
        />
        <input
          ref={pictures}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            void importFiles(Array.from(e.target.files ?? []))
            e.target.value = ''
          }}
        />
        <button className="outline-button" onClick={() => picker.current?.click()}>
          <Upload />
          导入文件
        </button>
        <button className="gold-button" onClick={() => addNote()}>
          <Plus />
          新建便签
        </button>
      </PageHeader>
      <div
        ref={canvas}
        className="canvas"
        data-palette={paper === 'follow' ? undefined : paper}
        data-paper={paper}
        data-tool={panTool ? 'hand' : tool}
        aria-label="自由白板"
        tabIndex={0}
        data-panning={panTool}
        data-moving={dragging}
        data-dropping={dropping}
        style={{
          backgroundSize: Math.max(10, 24 * view.scale) + 'px ' + Math.max(10, 24 * view.scale) + 'px, cover',
          backgroundPosition: view.x + 'px ' + view.y + 'px, center',
        }}
        onDragEnter={(e) => {
          incoming.current++
          dragOver(e)
        }}
        onDragOver={dragOver}
        onDragLeave={() => {
          incoming.current = Math.max(0, incoming.current - 1)
          if (!incoming.current) setDropping(false)
        }}
        onDrop={drop}
        onPointerDown={(e) => begin(e)}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={() => {
          currentPosition.current = null
        }}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onDoubleClick={(e) => {
          if (drawing || panTool || (e.target as Element).closest('button, .tools, [data-card], dialog'))
            return
          const p = inBoard(camera.current, local(e.clientX, e.clientY))
          addNote('', { x: p.x - 86, y: p.y - 45 })
        }}
      >
        <div className="tools edit-tools" role="toolbar" aria-label="白板工具">
          <button
            aria-pressed={!panTool && tool === 'select'}
            title="选择 (V)"
            onClick={() => chooseTool('select')}
          >
            <MousePointer2 />
          </button>
          <button aria-pressed={panTool} title="抓手 (H)" onClick={() => chooseTool('hand')}>
            <Hand />
          </button>
          <button
            aria-pressed={drawing && !panTool}
            title="画笔 (B)"
            onClick={() => chooseTool(tool === 'pen' ? 'select' : 'pen')}
          >
            <PenLine />
          </button>
          <i />
          <button title="新建便签 (N)" onClick={() => addNote()}>
            <StickyNote />
          </button>
          <button title="添加图片" onClick={() => pictures.current?.click()}>
            <ImagePlus />
          </button>
          <button title="添加附件或载入白板" onClick={() => picker.current?.click()}>
            <Paperclip />
          </button>
          <i />
          <button title={'撤销 (' + modifier + '+Z)'} disabled={!past.length} onClick={() => undo(true)}>
            <Undo2 />
          </button>
          <button
            title={'重做 (' + modifier + '+Shift+Z)'}
            disabled={!future.length}
            onClick={() => undo(false)}
          >
            <Redo2 />
          </button>
        </div>
        {drawing && (
          <BrushOptions
            color={color}
            size={size}
            erasing={tool === 'eraser'}
            setColor={(value) => {
              setColor(value)
              chooseTool('pen')
            }}
            setSize={(value) => {
              setSize(value)
              chooseTool('pen')
            }}
            toggle={() => chooseTool(tool === 'pen' ? 'eraser' : 'pen')}
          />
        )}
        <div className="tools focus-tools">
          <PaperMenu paper={paper} change={setPaper} />
          <i />
          <button title={'另存白板，包含原文件 (' + modifier + '+S)'} onClick={saveBoard}>
            {saved === cards ? <Check /> : <Save />}
          </button>
          <i />
          <button title={focus ? '退出专注模式 (Esc)' : '专注模式'} onClick={toggleFocus}>
            {focus ? <Minimize2 /> : <Maximize2 />}
          </button>
        </div>
        {cards.length === 0 && !drawing && (
          <div className="canvas-empty">
            {skin.art.board && <img src={skin.art.board} alt="" draggable={false} />}
            <h2>从一张卡片开始</h2>
            <p>双击空白处写便签，或把文件、图片和文字拖到这里</p>
            <div className="paste-hint">
              <kbd>{window.desktop?.isMac ? '⌘' : 'Ctrl'}</kbd>
              <span>+</span>
              <kbd>V</kbd>直接粘贴
            </div>
          </div>
        )}
        <div
          className="world"
          style={
            {
              transform: 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.scale + ')',
              '--ui-scale': 1 / view.scale,
            } as CSSProperties
          }
        >
          {cards.map((card) =>
            card.stroke ? (
              <InkView
                card={card}
                key={card.id}
                selected={chosen.has(card.id)}
                scale={view.scale}
                begin={(e) => begin(e, card)}
                select={() => select([card.id])}
              />
            ) : (
              <CardView
                key={card.id}
                card={card}
                selected={chosen.has(card.id)}
                multiple={selected.length > 1}
                collect={(target) => collect(target, card)}
                select={() => select([card.id])}
                changed={(patch) => edit(card.id, patch)}
                remove={() => remove([card.id])}
                duplicate={() => duplicate([card])}
                begin={(e, size) => begin(e, card, size)}
              />
            ),
          )}
          <svg className="ink-preview" data-tone={color} aria-hidden="true">
            <polyline ref={preview} strokeWidth={size / view.scale} stroke="var(--tone)" />
          </svg>
        </div>
        <div className="board-status">
          {busy
            ? '导入中…'
            : tool === 'eraser'
              ? '整笔擦除 · B 返回画笔'
              : tool === 'pen'
                ? '画笔 · E 擦除 · Esc 退出'
                : saved === cards
                  ? '已导出白板'
                  : '仅本次会话'}
        </div>
        <div className="tools zoom-tools">
          <button title="缩小" onClick={() => zoom(view.scale / 1.2)}>
            <Minus />
          </button>
          <button className="ratio" title="实际大小" onClick={() => zoom(1)}>
            {Math.round(view.scale * 100)}%
          </button>
          <button title="放大" onClick={() => zoom(view.scale * 1.2)}>
            <Plus />
          </button>
          <i />
          <button title="适应全部卡片 (0)" onClick={() => fit()}>
            <Focus />
          </button>
        </div>
        {dropping && (
          <div className="drop-veil">
            <FilePlus2 />
            松开放到白板上
          </div>
        )}
      </div>
    </main>
  )
}
