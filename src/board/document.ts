import { uid, type Card, type Point } from '../model'
import { readStroke } from './ink'

export const tones = { gold: '琥珀', blue: '雾蓝', green: '玉绿', violet: '丁香', rose: '玫瑰' } as const
export const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
export const makeNote = (body = ''): Card => ({
  id: uid(),
  kind: 'note',
  title: '',
  body,
  x: 0,
  y: 0,
  color: 'gold',
  width: 250,
  height: 186,
})

export async function fileCard(file: File): Promise<Card> {
  const common = { ...makeNote(), file, title: file.name }
  if (/^image\//.test(file.type) || /\.(png|webp|jpe?g|svg|gif|avif|bmp)$/i.test(file.name)) {
    return { ...common, kind: 'image', color: 'blue', width: 280, height: 253 }
  }
  if (
    (/^text\//.test(file.type) || /\.(txt|md|csv|json|log|tsv|yaml|yml)$/i.test(file.name)) &&
    file.size <= 512 * 1024
  ) {
    return { ...common, body: await file.text(), color: 'green', width: 276, height: 215 }
  }
  return { ...common, kind: 'file', color: 'violet', height: 188 }
}

export interface View extends Point {
  scale: number
}
export const home: View = { x: 0, y: 0, scale: 1 }
export function inBoard(view: View, at: Point) {
  return { x: (at.x - view.x) / view.scale, y: (at.y - view.y) / view.scale }
}
export function magnify(old: View, scale: number, at: Point) {
  const pos = inBoard(old, at)
  const next = clamp(scale, 0.015, 3)
  return { scale: next, x: at.x - pos.x * next, y: at.y - pos.y * next }
}
export function bounds(cards: readonly Card[]) {
  const b = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
  for (const card of cards) {
    b.left = Math.min(b.left, card.x)
    b.top = Math.min(b.top, card.y)
    b.right = Math.max(b.right, card.x + card.width)
    b.bottom = Math.max(b.bottom, card.y + card.height)
  }
  return b
}
export function frame(cards: readonly Card[], width: number, height: number): View {
  if (!cards.length) return home
  const { left, top, right, bottom } = bounds(cards)
  const scale = clamp(Math.min((width - 66) / (right - left), (height - 148) / (bottom - top)), 0.015, 1)
  return { x: (width - (right + left) * scale) / 2, y: (height - (top + bottom) * scale) / 2, scale }
}

// A board document is a small UTF-8 index followed by the original file blobs.
// Only an explicit user save creates one. Never interpret attachment contents as HTML.
const signature = 'CABINET/1\n'
export function pack(cards: Card[]) {
  const files: Blob[] = []
  const entries = cards.map(({ file, ...card }) => {
    if (!file) return card
    files.push(file)
    return { ...card, attachment: { size: file.size, name: file.name, type: file.type } }
  })
  const index = new TextEncoder().encode(JSON.stringify(entries))
  if (cards.length > 10000 || index.byteLength + 24 > 128 * 1024 * 1024) {
    throw Error('白板条目过多，请拆分后再保存')
  }
  return new Blob([signature, index.byteLength + '\n', index, ...files], { type: 'application/octet-stream' })
}
export async function unpack(input: File): Promise<Card[]> {
  const head = await input.slice(0, 48).text()
  const match = /^CABINET\/1\n(\d+)\n/.exec(head)
  if (!match) throw Error('不是有效的白板文件')
  const start = match[0].length
  let offset = start + Number(match[1])
  if (offset > input.size || offset > 128 * 1024 * 1024) throw Error('白板索引过大或已损坏')
  const entries = JSON.parse(await input.slice(start, offset).text())
  if (!Array.isArray(entries) || !entries.length || entries.length > 10000)
    throw Error('白板内没有可读取的卡片')
  const cards = entries.map((entry): Card => {
    const { kind, title, body, color, width, height, x, y, attachment } = entry
    if (
      !['file', 'note', 'image', 'ink'].includes(kind) ||
      typeof color !== 'string' ||
      !Object.hasOwn(tones, color) ||
      ![x, y, width, height].every(Number.isFinite) ||
      Math.abs(x) > 1e8 ||
      Math.abs(y) > 1e8 ||
      typeof title !== 'string' ||
      typeof body !== 'string' ||
      ((kind === 'file' || kind === 'image') && !attachment)
    ) {
      throw Error('有卡片无法读取')
    }
    if (kind === 'ink') {
      if (attachment) throw Error('画笔数据损坏')
      return readStroke(entry.stroke, x, y, color as Card['color'])
    }
    let file: File | undefined
    if (attachment) {
      const { name, size, type } = attachment
      if (
        !Number.isSafeInteger(size) ||
        size < 0 ||
        offset + size > input.size ||
        typeof name !== 'string' ||
        typeof type !== 'string'
      ) {
        throw Error('附件信息损坏')
      }
      file = new File([input.slice(offset, offset + size)], name.replace(/[\\/]/g, '_'), { type })
      offset += size
    }
    return {
      id: uid(),
      // Fold old optional captions into the note instead of dropping their content.
      title: file ? title : '',
      body: !file && title ? [title, body].filter(Boolean).join('\n') : body,
      kind,
      color: color as Card['color'],
      file,
      x,
      y,
      width: clamp(width, 186, 1400),
      height: clamp(height, 132, 1500),
    }
  })
  if (offset !== input.size) throw Error('白板文件不完整')
  return cards
}
