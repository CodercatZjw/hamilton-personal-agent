import { useState } from 'react'
import {
  ArrowDownAZ,
  ArrowUpDown,
  CalendarDays,
  Check,
  CheckSquare2,
  Clock3,
  Copy,
  Grid2X2,
  List,
  NotebookPen,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Square,
  Star,
  StickyNote,
  Trash2,
} from 'lucide-react'
import type { LibrarySection } from '../themes/skin'
import { createRecord, detailText, localDay, recordTypes, stamp, type RecordItem } from '../model'
import { navigation } from './sections'
import { Dialog, Empty, PageHeader } from './Shared'

interface Props {
  section: LibrarySection
  entries: RecordItem[]
  edit: (item: RecordItem) => void
  save: (item: RecordItem) => void
  pin: (body: string) => void
  notify: (msg: string) => void
}

export function RecordEditor({
  item,
  save,
  close,
  remove,
  existing,
}: {
  item: RecordItem
  save: (item: RecordItem) => void
  close: () => void
  remove: (id: string) => void
  existing: boolean
}) {
  const [draft, set] = useState(item)
  const [deleting, confirmDelete] = useState(false)
  const type = recordTypes[item.section]
  const change = (patch: Partial<RecordItem>) => {
    set((d) => ({ ...d, ...patch }))
    confirmDelete(false)
  }
  const optionalTitle = item.section === 'ideas' || item.section === 'knowledge' || item.section === 'memory'
  return (
    <Dialog title={(existing ? '编辑' : '添加') + type.name} close={close} className="record-editor">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const title =
            draft.title.trim() || (optionalTitle ? draft.body.trim().split('\n')[0].slice(0, 50) : '')
          if (!title) return
          save({ ...draft, title, updated: Date.now() })
          close()
        }}
      >
        <label>
          {item.section === 'network' ? '姓名' : '标题'}
          {optionalTitle && <small>可留空，自动取正文首行</small>}
          <input
            data-initial
            required={!optionalTitle}
            value={draft.title}
            maxLength={160}
            placeholder={type.title}
            onChange={(e) => change({ title: e.target.value })}
          />
        </label>
        <div className="form-row">
          <label>
            {type.mode === 'timer'
              ? '重复'
              : type.mode === 'task'
                ? '优先级'
                : type.mode === 'project'
                  ? '项目状态'
                  : '分类'}
            <select
              value={draft.tag}
              onChange={(e) => {
                const tag = e.target.value
                change({
                  tag,
                  ...(type.mode === 'project'
                    ? { progress: tag === '已完成' ? 100 : Math.min(99, draft.progress) }
                    : {}),
                })
              }}
            >
              {type.tags.map((tag) => (
                <option key={tag}>{tag}</option>
              ))}
            </select>
          </label>
          {type.date && (
            <label>
              {type.date}
              <input
                required={type.mode === 'timer'}
                type={type.mode === 'timer' ? 'datetime-local' : 'date'}
                value={draft.date}
                onChange={(e) => change({ date: e.target.value })}
              />
            </label>
          )}
        </div>
        {type.detail && (
          <label>
            {type.detail}
            <input
              placeholder="选填"
              value={draft.detail}
              onChange={(e) => change({ detail: e.target.value })}
            />
          </label>
        )}
        {type.mode === 'project' && (
          <label>
            项目进度 · {draft.progress}%
            <input
              type="range"
              value={draft.progress}
              onChange={(e) => {
                const progress = Number(e.target.value)
                change({
                  progress,
                  tag: progress === 100 ? '已完成' : draft.tag === '已完成' ? '进行中' : draft.tag,
                })
              }}
            />
          </label>
        )}
        <label>
          {type.mode ? '说明' : '内容'}
          <textarea
            value={draft.body}
            placeholder={type.description}
            required={optionalTitle && !draft.title.trim()}
            onChange={(e) => change({ body: e.target.value })}
          />
        </label>
        <p className="help">
          {type.mode === 'timer' ? '实验版仅记录安排，不会后台执行或推送提醒。' : '记录仅在本次会话中保留。'}
        </p>
        <footer className="actions">
          {existing && (
            <button
              className="delete"
              type="button"
              onClick={() => {
                if (!deleting) confirmDelete(true)
                else {
                  remove(draft.id)
                  close()
                }
              }}
            >
              <Trash2 />
              {deleting ? '确认删除' : '删除'}
            </button>
          )}
          <button className="outline-button" type="button" onClick={close}>
            取消
          </button>
          <button
            className="gold-button"
            type="submit"
            disabled={!draft.title.trim() && !(optionalTitle && draft.body.trim())}
          >
            <Check />
            保存
          </button>
        </footer>
      </form>
    </Dialog>
  )
}

export function SectionPage({ section, entries, edit, save, pin, notify }: Props) {
  const item = navigation.find((entry) => entry.id === section)!
  const Icon = item.icon
  const [filter, setFilter] = useState('全部')
  const [q, setQ] = useState('')
  const [alpha, sort] = useState(false)
  const [grid, setGrid] = useState(['projects', 'ideas', 'network', 'knowledge'].includes(section))
  const type = recordTypes[section]
  const tasks = type.mode === 'task'
  const timer = type.mode === 'timer'
  const tags = tasks ? ['未完成', '已完成'] : timer ? ['已安排', '已暂停'] : type.tags
  const rows = entries.filter((r) => r.section === section)
  const filtered = rows
    .filter((r) => {
      const kind = tasks || timer ? tags[Number(r.marked)] : r.tag
      return (
        (filter === '全部' || filter === kind) &&
        (detailText(r) + ' ' + kind).toLocaleLowerCase().includes(q.trim().toLocaleLowerCase())
      )
    })
    .sort((a, b) => {
      if (alpha) return a.title.localeCompare(b.title, 'zh-CN')
      const mark = Number(b.marked) - Number(a.marked)
      if (tasks || timer)
        return -mark || (a.date || 'z').localeCompare(b.date || 'z') || b.updated - a.updated
      return mark || b.updated - a.updated
    })
  const add = () => edit(createRecord(section, filter !== '全部' && !tasks && !timer ? { tag: filter } : {}))
  return (
    <main className="collection">
      <PageHeader title={item.name} description={item.description}>
        <button className="gold-button" onClick={add}>
          <Plus />
          {item.action}
        </button>
      </PageHeader>
      <div className="collection-body">
        <div className="collection-toolbar">
          <div className="local-search">
            <Search />
            <input
              type="search"
              aria-label="筛选本页"
              placeholder="搜索本页"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <span>
            共 {filtered.length} {section === 'network' ? '位' : '条'}
          </span>
          <button
            className="icon-button"
            title={alpha ? '按更新时间排序' : '按标题排序'}
            aria-pressed={alpha}
            onClick={() => sort(!alpha)}
          >
            {alpha ? <ArrowDownAZ /> : <ArrowUpDown />}
          </button>
          <i />
          <button
            className="icon-button"
            title="列表视图"
            aria-pressed={!grid}
            onClick={() => setGrid(false)}
          >
            <List />
          </button>
          <button className="icon-button" title="卡片视图" aria-pressed={grid} onClick={() => setGrid(true)}>
            <Grid2X2 />
          </button>
        </div>
        <div className="filters">
          {['全部', ...tags].map((t) => (
            <button key={t} aria-pressed={filter === t} onClick={() => setFilter(t)}>
              {t}
            </button>
          ))}
        </div>
        {timer && (
          <div className="info-line">
            <Clock3 />
            仅预览任务安排，暂不执行或提醒
          </div>
        )}
        {!filtered.length ? (
          <Empty
            icon={<Icon />}
            title={rows.length ? '没有符合条件的记录' : item.empty!}
            description={rows.length ? '可以切换分类，或试试其他关键词。' : type.description.replace('…', '')}
          >
            {rows.length ? (
              <button
                className="outline-button"
                onClick={() => {
                  setQ('')
                  setFilter('全部')
                }}
              >
                清空筛选
              </button>
            ) : (
              <button className="text-link" onClick={add}>
                <NotebookPen />
                {item.action}
              </button>
            )}
          </Empty>
        ) : (
          <div className={'records ' + (grid ? 'grid' : 'list')}>
            {filtered.map((r) => {
              const stateTitle = tasks
                ? r.marked
                  ? '标为未完成'
                  : '完成'
                : timer
                  ? r.marked
                    ? '恢复安排'
                    : '暂停安排'
                  : r.marked
                    ? '取消星标'
                    : '星标'
              return (
                <article
                  className="entry"
                  key={r.id}
                  data-complete={tasks && r.marked}
                  data-tone={['blue', 'gold', 'rose', 'green', 'violet'][type.tags.indexOf(r.tag)]}
                >
                  <header>
                    <button
                      className="icon-button marker"
                      title={stateTitle}
                      aria-pressed={r.marked}
                      onClick={() => save({ ...r, marked: !r.marked, updated: Date.now() })}
                    >
                      {tasks ? (
                        r.marked ? (
                          <CheckSquare2 />
                        ) : (
                          <Square />
                        )
                      ) : timer ? (
                        r.marked ? (
                          <Play />
                        ) : (
                          <Pause />
                        )
                      ) : (
                        <Star />
                      )}
                    </button>
                    <button className="entry-title" onClick={() => edit(r)} title={r.title}>
                      {r.title}
                    </button>
                    <span className="pill">{r.tag}</span>
                  </header>
                  {r.detail && <div className="detail">{r.detail}</div>}
                  {r.body && <p>{r.body}</p>}
                  {type.mode === 'project' && (
                    <div className="progress">
                      <progress value={r.progress} max={100} /> {r.progress}%
                    </div>
                  )}
                  <footer>
                    {r.date ? (
                      <span className={tasks && r.date < localDay() && !r.marked ? 'overdue' : ''}>
                        <CalendarDays />
                        {r.date.replace('T', ' ')}
                        {timer && r.marked && ' · 已暂停'}
                      </span>
                    ) : (
                      <span>{stamp(r.updated)}</span>
                    )}
                    <button
                      className="icon-button"
                      title="复制为文字"
                      onClick={() => {
                        navigator.clipboard
                          .writeText(detailText(r))
                          .then(() => notify('已复制'))
                          .catch(() => notify('复制未成功，可选中文字手动复制'))
                      }}
                    >
                      <Copy />
                    </button>
                    <button className="icon-button" title="放到工作台" onClick={() => pin(detailText(r))}>
                      <StickyNote />
                    </button>
                    <button className="icon-button" title="编辑" onClick={() => edit(r)}>
                      <Pencil />
                    </button>
                  </footer>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
