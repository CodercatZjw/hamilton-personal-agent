import { uid, type Card, type Point, type Stroke } from '../model'

export type Tool = 'select' | 'hand' | 'pen' | 'eraser'
export type BrushColor = Card['color'] | 'neutral'
export const widths = [2, 4, 8] as const

// Ink shares the same world coordinates, history and clipboard as ordinary cards.
// Each stroke stores local points so moving a selection never rewrites its curves.
export function makeStroke(points: Point[], size: number, color: BrushColor): Card {
  let x = Infinity,
    y = Infinity,
    right = -Infinity,
    bottom = -Infinity
  for (const p of points) {
    x = Math.min(x, p.x)
    y = Math.min(y, p.y)
    right = Math.max(right, p.x)
    bottom = Math.max(bottom, p.y)
  }
  x -= size / 2
  y -= size / 2
  return {
    id: uid(),
    kind: 'ink',
    title: '画笔笔迹',
    body: '',
    color: color === 'neutral' ? 'gold' : color,
    x,
    y,
    width: right - x + size / 2,
    height: bottom - y + size / 2,
    stroke: { points: points.map((p) => ({ x: p.x - x, y: p.y - y })), size, neutral: color === 'neutral' },
  }
}

export function readStroke(value: Stroke | undefined, x: number, y: number, color: Card['color']): Card {
  if (
    !value ||
    !Array.isArray(value.points) ||
    !value.points.length ||
    !Number.isFinite(value.size) ||
    value.size <= 0 ||
    value.size > 1024 ||
    typeof value.neutral !== 'boolean' ||
    value.points.some(
      (p) =>
        !p ||
        !Number.isFinite(p.x) ||
        !Number.isFinite(p.y) ||
        Math.abs(x + p.x) > 1e8 ||
        Math.abs(y + p.y) > 1e8,
    )
  )
    throw Error('画笔数据损坏')
  return makeStroke(
    value.points.map((p) => ({ x: x + p.x, y: y + p.y })),
    value.size,
    value.neutral ? 'neutral' : color,
  )
}

// Quadratic segments join sample midpoints with continuous tangents.
export function inkPath(points: Point[]) {
  if (!points.length) return ''
  const first = points[0]
  let d = 'M' + first.x + ' ' + first.y
  if (points.length === 1) return d + 'h0'
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i],
      b = points[i + 1]
    d += 'Q' + a.x + ' ' + a.y + ' ' + (a.x + b.x) / 2 + ' ' + (a.y + b.y) / 2
  }
  const end = points[points.length - 1]
  return d + 'L' + end.x + ' ' + end.y
}

function distanceSquared(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return (p.x - a.x - t * dx) ** 2 + (p.y - a.y - t * dy) ** 2
}

function side(a: Point, b: Point, c: Point) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
}

// Test the full eraser sweep so a quick swipe also hits thin lines between events.
export function hitsStroke(card: Card, from: Point, to: Point, radius: number) {
  const stroke = card.stroke
  if (
    !stroke ||
    Math.max(from.x, to.x) + radius < card.x ||
    Math.min(from.x, to.x) - radius > card.x + card.width ||
    Math.max(from.y, to.y) + radius < card.y ||
    Math.min(from.y, to.y) - radius > card.y + card.height
  )
    return false
  const a = { x: from.x - card.x, y: from.y - card.y },
    b = { x: to.x - card.x, y: to.y - card.y }
  const tolerance = (radius + stroke.size / 2) ** 2
  let prev = stroke.points[0]
  for (const p of stroke.points) {
    if (
      distanceSquared(p, a, b) <= tolerance ||
      distanceSquared(a, prev, p) <= tolerance ||
      distanceSquared(b, prev, p) <= tolerance ||
      (side(a, b, prev) * side(a, b, p) < 0 && side(prev, p, a) * side(prev, p, b) < 0)
    )
      return true
    prev = p
  }
  return false
}
