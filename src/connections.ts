import type { Connection, RecordItem } from './model'

// Contacts and channels share one history. Each end carries the same label so
// either end can edit the association and a single undo restores both ends.
export function syncConnections(previous: RecordItem[], next: RecordItem[]) {
  const originals = new Map(previous.map((r) => [r.id, r]))
  const links = new Map(next.map((r) => [r.id, new Map<string, string>()]))
  const changed = new Set(next.filter((r) => r.links !== originals.get(r.id)?.links).map((r) => r.id))
  for (const r of next) {
    for (const { target, label } of r.links ?? []) {
      if (r.id === target || !links.has(target)) continue
      if (!changed.has(r.id) && changed.has(target)) continue
      links.get(r.id)!.set(target, label)
      links.get(target)!.set(r.id, label)
    }
  }
  return next.map((item) => {
    const map = links.get(item.id)!
    if ((item.links?.length ?? 0) === map.size && item.links?.every((l) => map.get(l.target) === l.label))
      return item
    return { ...item, links: Array.from(map, ([target, label]): Connection => ({ target, label })) }
  })
}

export function indexRecords(entries: RecordItem[]) {
  const byId = new Map(entries.map((r) => [r.id, r]))
  const tasks = new Map<string, RecordItem[]>()
  for (const entry of entries) {
    if (entry.section === 'tasks' && entry.ideaId) {
      const rows = tasks.get(entry.ideaId) ?? []
      rows.push(entry)
      tasks.set(entry.ideaId, rows)
    }
  }
  function related(item: RecordItem) {
    const rows = []
    if (item.ideaId) {
      const idea = byId.get(item.ideaId)
      if (idea) rows.push({ record: idea, label: '原想法' })
    }
    for (const task of tasks.get(item.id) ?? []) rows.push({ record: task, label: '待办' })
    for (const { target, label } of item.links ?? []) {
      const record = byId.get(target)
      if (record) rows.push({ record, label })
    }
    return rows
  }
  return { related, terms: (r: RecordItem) => related(r).map(({ record, label }) => label + ' ' + record.title).join(' ') }
}
