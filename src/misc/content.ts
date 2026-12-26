import { createRecord, type RecordItem } from '../model'
import monitorSource from './desktop-monitor-direct.html?raw'

export const uiType = 'Intelligent UI'
export const htmlFile = (file: File) => file.type === 'text/html' || /\.html?$/i.test(file.name)
export const maxHtmlBytes = 8 * 1024 * 1024
export const isMonitor = (r: RecordItem) => r.tag === uiType && r.ui?.html.trim() === monitorSource.trim()
export const isInline = (r: RecordItem) =>
  r.tag === uiType && !!r.ui?.html && (!isMonitor(r) || !webUrl(r.detail))
export const isGarden = (r: RecordItem) =>
  !!r.ui && /\bid\s*=\s*["']hlm-local-garden["']/i.test(r.ui.html.slice(0, 16384))

export function webUrl(text: string) {
  try {
    const url = new URL(text.trim())
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return ''
    return url.href
  } catch {
    return ''
  }
}

export function sourceOf(text: string) {
  return text
    .trim()
    .replace(/^```(?:html)?\s*\n([\s\S]*?)\n```$/i, '$1')
    .trim()
}
export function isHtml(text: string) {
  return /^\s*(?:<!doctype\s+html|<!--|<(?:html|body|head|div|section|article|main|svg|style|script|canvas|button|form|a|span|h[1-6])\b)/i.test(
    sourceOf(text),
  )
}

// Read metadata in an inert template. Never insert saved markup into the desktop DOM.
export function htmlCard(html: string, filename = '') {
  const template = document.createElement('template')
  template.innerHTML = html
  const root = template.content
  const title =
    root.querySelector('title,h1,h2,h3')?.textContent?.trim() || filename.replace(/\.html?$/i, '') || uiType
  const anchor = root.querySelector('a[href]')
  const link = webUrl(anchor?.getAttribute('href') ?? '')
  const label = anchor?.textContent?.trim() || '打开链接'
  const description = root.querySelector('.text-small, p')?.textContent?.trim() || ''
  return createRecord('knowledge', {
    title: title.slice(0, 160),
    tag: uiType,
    detail: link,
    body: description.slice(0, 320),
    ui: { html, label: label.slice(0, 42) },
  })
}

export function monitorCard() {
  return { ...htmlCard(monitorSource), id: 'desktop-llm-entry', marked: true }
}

export async function readHtml(file: File) {
  if (!htmlFile(file)) throw Error('请选择 HTML 文件')
  if (file.size > maxHtmlBytes) throw Error('HTML 文件需小于或等于 8 MiB')
  const html = await file.text()
  if (!html.trim()) throw Error('HTML 文件为空')
  return htmlCard(html, file.name)
}

export function miscText(text: string, preferredType = '全部') {
  if (isHtml(text)) return htmlCard(sourceOf(text))
  const url = webUrl(text)
  if (url && (preferredType === '全部' || preferredType === uiType))
    return createRecord('knowledge', {
      title: new URL(url).hostname,
      tag: uiType,
      detail: url,
      ui: { label: '打开链接', html: '' },
    })
  const body = text.trim()
  const tag =
    preferredType === '全部' || preferredType === uiType
      ? /\d/.test(body) && /[:：,\t]/.test(body)
        ? '数据'
        : '摘录'
      : preferredType
  return createRecord('knowledge', { title: body.split(/\r?\n/)[0].slice(0, 48), tag, body })
}
