import { useState } from 'react'
import { ArrowUpRight, FileText, MessagesSquare, Search, StickyNote } from 'lucide-react'
import { describeCard, detailText, type Card, type RecordItem, type Thread } from '../model'
import type { Section } from '../themes/skin'
import { Dialog } from './Shared'
import { navigation } from './sections'
import { indexRecords } from '../connections'

interface Props {
  entries: RecordItem[]
  cards: Card[]
  threads: Thread[]
  navigate: (section: Section) => void
  edit: (r: RecordItem) => void
  focusCard: (id: string) => void
  openThread: (id: string) => void
  close: () => void
}
export function SearchDialog({
  entries,
  cards,
  threads,
  navigate,
  edit,
  focusCard,
  openThread,
  close,
}: Props) {
  const [q, setQ] = useState('')
  const [index, choose] = useState(0)
  const term = q.trim().toLowerCase()
  const records = indexRecords(entries)
  const matches = [
    ...cards.map((c) => ({
      title: describeCard(c),
      terms: c.body,
      icon: StickyNote,
      kind: '白板卡片',
      run: () => focusCard(c.id),
    })),
    ...entries.map((r) => ({
      title: r.title,
      terms: detailText(r) + ' ' + r.tag + ' ' + records.terms(r),
      icon: FileText,
      kind: navigation.find((n) => n.id === r.section)!.name,
      run: () => edit(r),
    })),
    ...threads.map((t) => ({
      title: t.title,
      terms: t.messages.map((m) => m.text + ' ' + m.attachments.map((a) => a.name).join(' ')).join(' '),
      icon: MessagesSquare,
      kind: '对话',
      run: () => openThread(t.id),
    })),
    ...navigation.map((n) => ({
      title: n.name,
      terms: n.description,
      kind: '前往',
      icon: n.icon,
      run: () => navigate(n.id),
    })),
  ].filter((r) =>
    !term ? r.kind === '前往' : (r.title + ' ' + r.terms + ' ' + r.kind).toLowerCase().includes(term),
  )
  function run(position: number) {
    const result = matches[position]
    if (result) {
      close()
      result.run()
    }
  }
  return (
    <Dialog title="搜索工作区" close={close} className="search-dialog">
      <div className="local-search">
        <Search />
        <input
          data-initial
          type="search"
          value={q}
          placeholder="查找白板卡片、对话、页面和记录"
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter') run(index)
            if (matches.length && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
              e.preventDefault()
              const next = (index + (e.key === 'ArrowUp' ? -1 : 1) + matches.length) % matches.length
              choose(next)
              e.currentTarget
                .closest('dialog')
                ?.querySelectorAll('.results button')
                [next]?.scrollIntoView({ block: 'nearest' })
            }
          }}
          onChange={(e) => {
            setQ(e.target.value)
            choose(0)
          }}
        />
      </div>
      <div className="results">
        {matches.map(({ title, icon: Icon, kind }, i) => (
          <button key={i} onMouseMove={() => choose(i)} aria-pressed={index === i} onClick={() => run(i)}>
            <Icon />
            <span>{title}</span>
            <small>{kind}</small>
            <ArrowUpRight />
          </button>
        ))}
        {!matches.length && <p>没有找到相关内容</p>}
      </div>
    </Dialog>
  )
}
