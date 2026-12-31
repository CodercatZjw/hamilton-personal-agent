import { useState, type CSSProperties } from 'react'
import { ArrowUpRight, Check, ExternalLink, Link2, Pencil, Plus, Radio, UserRound, X } from 'lucide-react'
import { createRecord, type Connection, type RecordItem } from '../model'
import { indexRecords } from '../connections'
import { webUrl } from '../misc/content'
import './network.css'

type Edit = (item: RecordItem) => void

function Badge({ item }: { item: RecordItem }) {
  return <span className="connection-badge" data-resource={item.section === 'resources'}>
    {item.section === 'resources' ? <Radio /> : Array.from(item.title.trim())[0] || <UserRound />}
  </span>
}

export function ConnectionEditor({
  draft, entries, change,
}: {
  draft: RecordItem
  entries: RecordItem[]
  change: (links: Connection[]) => void
}) {
  const item = draft
  const candidates = entries.filter((r) =>
    (r.section === 'network' || r.section === 'resources') && r.id !== item.id
  )
  const chosen = item.links ?? []
  const choices = candidates.filter((c) => !chosen.some((l) => l.target === c.id))
  return <div className="connection-editor">
    <label>关联联系人或渠道
      <small>双方都能查看和编辑</small>
      <select
        value=""
        aria-label="关联联系人或渠道"
        disabled={!choices.length}
        onChange={(e) => {
          const target = e.target.value
          if (target) change([...chosen, { target, label: '' }])
        }}>
        <option value="" disabled>
          {!candidates.length ? '请先添加其他联系人或资源渠道' : choices.length ? '选择要关联的记录…' : '已全部关联'}
        </option>
        {choices.map((r) => (
          <option value={r.id} key={r.id}>
            {r.section === 'network' ? '联系人' : '渠道'} · {r.title} {r.detail && '／' + r.detail}
          </option>
        ))}
      </select>
    </label>
    {chosen.map(({ target, label }) => {
      const other = candidates.find((r) => r.id === target)
      if (!other) return null
      return <div className="edit-connection" key={target}>
        <Badge item={other} />
        <span title={other.title}>{other.title}</span>
        <input
          aria-label={'与' + other.title + '的关系'}
          value={label}
          placeholder="关系，如共同拍摄、器材借用"
          maxLength={40}
          onChange={(e) => change(chosen.map((link) => link.target === target ? { target, label: e.target.value } : link))}
        />
        <button type="button" className="icon-button" title={'解除关联 · ' + other.title}
          onClick={() => change(chosen.filter((link) => link.target !== target))}><X /></button>
      </div>
    })}
  </div>
}

export function OpenResource({ item, notify }: {item: RecordItem; notify: (value: string) => void}) {
  const url = webUrl(item.detail)
  if (item.section !== 'resources' || !url) return null
  return <button className="text-link open-resource" title={'在浏览器打开 ' + url}
    onClick={async () => {
      try {
        if (!await window.desktop?.openLink(url)) throw Error()
      } catch {
        notify('无法打开浏览器，可在记录中复制网址')
      }
    }}>
    <ExternalLink /> 打开链接
  </button>
}

export function Related({
  record, index, edit,
}: {record: RecordItem; index: ReturnType<typeof indexRecords>; edit: Edit}) {
  const related = index.related(record)
  if (!related.length) return null
  return <div className="related-items">
    {related.map(({ record: r, label }) => (
      <button key={r.id} title={(label || '关联') + ' · ' + r.title} onClick={() => edit(r)}>
        {r.section === 'tasks' && r.marked ? <Check /> : <Link2 />}
        <span>{label && label + ' · '}{r.title}</span><ArrowUpRight />
      </button>
    ))}
  </div>
}

export function Network({
  contacts, index, edit, notify,
}: { contacts: RecordItem[]; index: ReturnType<typeof indexRecords>; edit: Edit; notify: (text: string) => void }) {
  const [focus, setFocus] = useState('')
  const root = contacts.find((r) => r.id === focus) ?? contacts[0]
  const connections = index.related(root)
  const people = connections.filter((c) => c.record.section === 'network')
  const channels = connections.filter((c) => c.record.section === 'resources')
  const count = Math.max(people.length, channels.length, 1)
  function lane(items: typeof connections, side: 'left' | 'right') {
    return <div className={'lane ' + side}>
      <h3>{side === 'left' ? '认识的人' : '资源渠道'} <small>{items.length}</small></h3>
      {items.map(({ record, label }, i) =>
        <button className="contact-node" key={record.id}
          style={{ top: (i + .5) / items.length * 100 + '%' }}
          onClick={() => {
            if (contacts.some((r) => r.id === record.id)) setFocus(record.id)
            else edit(record)
          }}
          title={record.title + ' · ' + label}
        >
          <span className="node-data">
            <Badge item={record} />
            <span><strong>{record.title}</strong><small>{record.tag}</small></span>
          </span>
          <span className="edge-label">{label || '关联'}</span>
        </button>
      )}
      {!items.length && <button className="add-node" onClick={() =>
        edit(createRecord(side === 'left' ? 'network' : 'resources', {links: [{target: root.id, label: ''}]}))
      }><Plus />{side === 'left' ? '新建联系人' : '新建资源'}</button>}
    </div>
  }
  return <div className="network-view">
    <div className="contact-index">
      {contacts.map((r) =>
        <button key={r.id} aria-pressed={r.id === root.id} title={r.title} onClick={() => setFocus(r.id)}>
          <Badge item={r} />
          <span><strong>{r.title}</strong><small>{r.detail || r.tag}</small></span>
          <small>{r.links?.length || 0}</small>
        </button>
      )}
    </div>
    <div className="network-scroll">
      <div className="network-map" style={{'--rows': count} as CSSProperties}>
        <svg className="edges" viewBox="0 0 1000 500" preserveAspectRatio="none" aria-hidden>
          {[people, channels].map((set, side) => set.map(({record}, i) => {
            const y = 500 * (i + .5) / set.length
            return <path key={record.id}
              d={side ? 'M 565 250 C 720 250, 620 ' + y + ', 800 ' + y : 'M 435 250 C 280 250, 380 ' + y + ', 200 ' + y}
              vectorEffect="non-scaling-stroke"
            />
          }))}
        </svg>
        {lane(people, 'left')}
        <button className="center-node" title={'编辑关联 · ' + root.title} onClick={() => edit(root)}>
          <Badge item={root} />
          <strong>{root.title}</strong>
          <small>{root.tag}</small>
          <span><Link2 /> 编辑关联</span>
        </button>
        {lane(channels, 'right')}
      </div>
    </div>
    <div className="connection-detail">
      <div>
        <strong>{root.title}</strong><span>{root.detail}</span>
        <p>{root.body || '在编辑中补充交流记录和联系方式。'}</p>
      </div>
      <OpenResource item={root} notify={notify} />
      <button className="outline-button" onClick={() => edit(root)}><Pencil />编辑</button>
    </div>
  </div>
}
