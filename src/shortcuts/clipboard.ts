import { detailText, uid, type Card, type Message, type RecordItem, type Thread } from '../model'

export type Objects =
  | { kind: 'cards'; items: Card[] }
  | { kind: 'records'; items: RecordItem[] }
  | { kind: 'messages'; items: Message[] }
  | { kind: 'threads'; items: Thread[] }

export type Paste = { objects?: Objects; text: string; files: File[] }
export const modifier = window.desktop?.isMac ? '⌘' : 'Ctrl'
const flavor = 'application/x-cabinet-item-reference'
let recent: { token: string; objects: Objects } | undefined

function messageText(m: Message) {
  return [m.text, ...m.attachments.map((file) => file.name)].filter(Boolean).join('\n')
}

// The system clipboard gets readable text and a short-lived reference, never serialized
// file handles or object JSON. Object snapshots are immutable and local to this renderer.
export function linesOf(data: Objects): string[] {
  switch (data.kind) {
    case 'cards':
      return data.items.map(
        (card) => [card.file?.name || card.title, card.body].filter(Boolean).join('\n') || '空白便签',
      )
    case 'records':
      return data.items.map(detailText)
    case 'messages':
      return data.items.map(messageText)
    case 'threads':
      return data.items.map((thread) => thread.messages.map(messageText).join('\n\n') || thread.title)
  }
}

export function attachmentsOf(data: Objects): File[] {
  switch (data.kind) {
    case 'cards':
      return data.items.flatMap((item) => (item.file ? [item.file] : []))
    case 'messages':
      return data.items.flatMap((m) => m.attachments)
    case 'threads':
      return data.items.flatMap((t) => t.messages.flatMap((m) => m.attachments))
    case 'records':
      return []
  }
}

export function fillClipboard(data: DataTransfer | null, objects: Objects): boolean {
  if (!data || !objects.items.length) return false
  try {
    const token = uid()
    data.setData('text/plain', linesOf(objects).join('\n\n'))
    data.setData(flavor, token)
    if (data.getData(flavor) !== token) return false
    recent = { token, objects }
    return true
  } catch {
    return false
  }
}

export function putObjects(objects: Objects): boolean {
  let written = false
  const populate = (event: ClipboardEvent) => {
    event.preventDefault()
    event.stopImmediatePropagation()
    written = fillClipboard(event.clipboardData, objects)
  }
  // The synchronous, user-initiated Chromium copy event can write custom formats without
  // requesting clipboard read access. Never remove a selection on a failed cut.
  document.addEventListener('copy', populate, { capture: true, once: true })
  try {
    return document.execCommand('copy') && written
  } catch {
    return false
  } finally {
    document.removeEventListener('copy', populate, true)
  }
}

export function readPaste(data: DataTransfer): Paste {
  const ref = data.getData(flavor)
  const objects = recent && ref === recent.token ? recent.objects : undefined
  const text = data.getData('text/plain') || data.getData('text/uri-list')
  return { objects, text, files: objects ? attachmentsOf(objects) : Array.from(data.files) }
}

// A chat draft can hold real attachments, so file names need not be repeated in the message.
export function draftText({ objects, text, files }: Paste): string {
  if (!objects) return files.length ? '' : text
  switch (objects.kind) {
    case 'messages':
      return objects.items
        .map((m) => m.text)
        .filter(Boolean)
        .join('\n\n')
    case 'threads':
      return objects.items
        .flatMap((t) => t.messages.map((m) => m.text))
        .filter(Boolean)
        .join('\n\n')
    case 'cards':
      return objects.items
        .map((c) => [c.file ? '' : c.title, c.body].filter(Boolean).join('\n'))
        .filter(Boolean)
        .join('\n\n')
    case 'records':
      return text
  }
}

export function splitText(text: string) {
  const [first, ...rest] = text.trim().split(/\r?\n/)
  return { title: first.slice(0, 160), body: first.length > 160 ? text : rest.join('\n').trimStart() }
}
