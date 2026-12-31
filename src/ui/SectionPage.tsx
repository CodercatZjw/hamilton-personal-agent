import { useRef, useState } from 'react'
import {
  ArrowDownAZ,
  ArrowUpDown,
  ArrowRight,
  CalendarDays,
  Check,
  CheckSquare2,
  Clock3,
  Copy,
  Grid2X2,
  List,
  Network as NetworkIcon,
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
import { createRecord, detailText, localDay, recordTypes, stamp, uid, type RecordItem } from '../model'
import { linesOf, modifier, putObjects, splitText, type Paste } from '../shortcuts/clipboard'
import { primary, useCommands, useSelection } from '../shortcuts/useCommands'
import { navigation } from './sections'
import { Dialog, Empty, PageHeader } from './Shared'
import type { StorageStatus } from '../misc/storage'
import { MiscGrid, ImportButton } from '../misc/MiscGrid'
import { htmlFile, readHtml, miscText, uiType, maxHtmlBytes } from '../misc/content'
import { ConnectionEditor, Network, OpenResource, Related } from './Network'
import { indexRecords } from '../connections'

interface Props {
  section: LibrarySection
  storage: StorageStatus
  entries: RecordItem[]
  edit: (item: RecordItem) => void
  save: (item: RecordItem) => void
  change: (updater: (items: RecordItem[]) => RecordItem[]) => void
  undo: (back: boolean) => void
  pin: (body: string) => void
  notify: (msg: string) => void
}

export interface RecordEditorProps {
  entries: RecordItem[]
  item: RecordItem
  save: (item: RecordItem) => void
  close: () => void
  remove: (id: string) => void
  existing: boolean
}
export function RecordEditor({ item, entries, save, close, remove, existing }: RecordEditorProps) {
  const [draft, set] = useState(item)
  const [deleting, confirmDelete] = useState(false)
  const type = recordTypes[item.section]
  const change = (patch: Partial<RecordItem>) => {
    set((d) => ({ ...d, ...patch }))
    confirmDelete(false)
  }
  const optionalTitle = item.section === 'ideas' || item.section === 'memory'
  return (
    <Dialog title={(existing ? '编辑' : '添加') + type.name} close={close} className="record-editor">
      <form
        onKeyDown={(e) => {
          if (
            primary(e) &&
            !e.altKey &&
            e.key === 'Enter' &&
            !e.nativeEvent.isComposing &&
            e.nativeEvent.keyCode !== 229
          ) {
            e.preventDefault()
            if (!e.repeat) e.currentTarget.requestSubmit()
          }
        }}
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
        {(item.section === 'network' || item.section === 'resources') &&
          <ConnectionEditor draft={draft} entries={entries} change={(links) => change({ links })} />}
        <p className="help">
          {type.mode === 'timer' ? '仅记录安排，不会后台执行或推送提醒。'
            : window.desktop?.isDemo ? '演示数据仅用于试用，退出演示后重置。' : '记录保存在本机。'}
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
            title={'保存 (' + modifier + '+Enter)'}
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

export function SectionPage({ section, entries, edit, save, change, undo, pin, notify, storage }: Props) {
  const item = navigation.find((entry) => entry.id === section)!
  const Icon = item.icon
  const [filter, setFilter] = useState('全部')
  const [q, setQ] = useState('')
  const [alpha, sort] = useState(false)
  const [view, setView] = useState(section === 'network' ? 'map' :
    ['projects', 'ideas', 'resources', 'knowledge'].includes(section) ? 'grid' : 'list')
  const grid = view === 'grid'
  const directory = section === 'network' || section === 'resources'
  const index = indexRecords(entries)
  const page = useRef<HTMLElement>(null)
  const type = recordTypes[section]
  const tasks = type.mode === 'task'
  const timer = type.mode === 'timer'
  const misc = section === 'knowledge'
  const [dropping, setDropping] = useState(false)
  const [starred, showStarred] = useState(false)
  const tags = tasks
    ? ['未完成', '已完成']
    : timer
      ? ['已安排', '已暂停']
      : misc
        ? [uiType, ...type.tags.filter((t) => t !== uiType)]
        : type.tags
  const rows = entries.filter((r) => r.section === section)
  const filtered = rows
    .filter((r) => {
      const kind = tasks || timer ? tags[Number(r.marked)] : r.tag
      return (
        (!starred || r.marked) &&
        (filter === '全部' || filter === kind) &&
        [detailText(r), r.tag, kind, index.terms(r)].join(' ').toLocaleLowerCase().includes(q.trim().toLocaleLowerCase())
      )
    })
    .sort((a, b) => {
      if (alpha) return a.title.localeCompare(b.title, 'zh-CN')
      const mark = Number(b.marked) - Number(a.marked)
      if (tasks || timer)
        return -mark || (a.date || 'z').localeCompare(b.date || 'z') ||
          type.tags.indexOf(b.tag) - type.tags.indexOf(a.tag) || b.updated - a.updated
      return mark || b.updated - a.updated
    })
  const add = () => edit(createRecord(section, filter !== '全部' && !tasks && !timer ? { tag: filter } : {}))
  const selection = useSelection(filtered)
  const { selected, clear } = selection
  function append(values: RecordItem[]) {
    if (!values.length) return false
    if (misc && values.some((r) => r.ui?.html && new Blob([r.ui.html]).size > maxHtmlBytes)) {
      notify('单张卡片的 HTML 不能超过 8 MiB，未添加')
      return false
    }
    change((old) => [...values, ...old])
    setQ('')
    showStarred(false)
    setFilter('全部')
    if (view !== 'map') selection.set(values.map((r) => r.id))
    page.current?.focus({ preventScroll: true })
    requestAnimationFrame(() =>
      page.current?.querySelector('.entry[data-selected="true"]')?.scrollIntoView({ block: 'nearest' }),
    )
    notify('已添加 ' + values.length + ' 条记录 · ' + modifier + '+Z 撤销')
    return true
  }
  function duplicate(items: RecordItem[]) {
    // Remap links inside a copied group without disturbing external links.
    const ids = new Map(items.map((r) => [r.id, uid()]))
    return append(items.map((r) => ({
      ...r, id: ids.get(r.id)!, updated: Date.now(),
      links: r.links?.map((link) => ({ ...link, target: ids.get(link.target) ?? link.target })),
    })))
  }
  async function importHTML(files: File[]) {
    if (!files.length) return
    try {
      const cards = await Promise.all(files.map(readHtml))
      append(cards)
    } catch (error) {
      notify(error instanceof Error ? error.message : '无法读取 HTML 卡片')
    }
  }
  function paste({ objects, text, files }: Paste) {
    if (objects?.kind === 'records' && objects.items.every((r) => r.section === section)) {
      duplicate(objects.items)
      return
    }
    if (misc && files.some(htmlFile)) {
      void importHTML(files.filter(htmlFile))
      return
    }
    const lines = objects ? linesOf(objects) : files.length ? files.map((file) => file.name) : [text]
    if (misc) {
      append(lines.filter((t) => t.trim()).map((t) => miscText(t, filter)))
      if (files.length) notify('已收录文件名。可直接导入 HTML 作为交互卡片。')
      return
    }
    const values = lines
      .filter((line) => line.trim())
      .map((line) =>
        createRecord(section, {
          ...splitText(line),
          ...(filter !== '全部' && !tasks && !timer ? { tag: filter } : {}),
          ...(section === 'resources' && /^https?:\/\/\S+$/i.test(line.trim())
            ? { detail: line.trim() }
            : {}),
        }),
      )
    append(values)
    if (files.length) notify('已粘贴文字和文件名 · 原附件可粘贴到白板')
  }
  useCommands('records', {
    selection: { kind: 'records', items: selected },
    notify,
    clear,
    paste,
    all: view === 'map' ? undefined : selection.all,
    duplicate: () => duplicate(selected),
    undo: (back) => {
      clear()
      undo(back)
    },
    discard: (cut) => {
      const ids = new Set(selected.map((r) => r.id))
      change((old) => old.filter((r) => !ids.has(r.id)))
      clear()
      page.current?.focus({ preventScroll: true })
      notify((cut ? '已剪切 ' : '已删除 ') + ids.size + ' 条记录 · ' + modifier + '+Z 撤销')
    },
    extra: (e) => {
      if (e.repeat || primary(e) || e.shiftKey) return
      if (e.key.toLowerCase() === 'n') {
        add()
        return true
      }
      if (e.key === 'Enter' && !(e.target as Element).closest('button')) {
        const current = (e.target as Element).closest<HTMLElement>('[data-entry]')?.dataset.entry
        const entry = current
          ? filtered.find((r) => r.id === current)
          : selected.length === 1
            ? selected[0]
            : undefined
        if (entry) {
          edit(entry)
          return true
        }
      }
    },
  })
  return (
    <main
      className={misc ? 'collection misc' : 'collection'}
      data-dropping={dropping}
      onDragOver={(e) => {
        if (!misc) return
        if (!e.dataTransfer.types.includes('Files') && (e.target as Element).closest('input,textarea')) {
          setDropping(false)
          return
        }
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        setDropping(true)
      }}
      onDragLeave={(e) => {
        if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
          setDropping(false)
      }}
      onDrop={(e) => {
        setDropping(false)
        if (!misc || (!e.dataTransfer.files.length && (e.target as Element).closest('input,textarea'))) return
        e.preventDefault()
        const files = Array.from(e.dataTransfer.files)
        const text = e.dataTransfer.getData('text/plain')
        if (files.length) void importHTML(files)
        else if (text.trim()) paste({ text, files: [] })
      }}
      data-keys="records"
      ref={page}
      tabIndex={-1}
      onClick={(e) => {
        if (!(e.target as Element).closest('.entry,button,input')) clear()
      }}
    >
      <PageHeader
        title={item.name}
        description={
          storage !== 'saved' ? (
            <span className="store-state" data-status={storage}>
              {storage === 'saving'
                  ? '正在保存…'
                  : '本机存储失败，仅本次会话可用'}
            </span>
          ) : (
            item.description
          )
        }
      >
        {misc && <ImportButton load={importHTML} />}
        <button className="gold-button" onClick={add} title={item.action + ' (N)'}>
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
              placeholder={misc ? '搜索卡片、数据和来源' : directory ? '搜索姓名、渠道或关系' : '搜索本页'}
              value={q}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) {
                  e.preventDefault()
                  page.current?.focus({ preventScroll: true })
                }
              }}
              onChange={(e) => {
                clear()
                setQ(e.target.value)
              }}
            />
          </div>
          <span className={selected.length ? 'selection-count' : ''} aria-live="polite">
            {selected.length ? '已选 ' + selected.length + ' / ' : '共 '}
            {filtered.length} {section === 'network' ? '位' : misc ? '张' : '条'}
          </span>
          {!tasks && !timer && (
            <button
              className="icon-button"
              title="只看星标"
              aria-pressed={starred}
              onClick={() => {
                clear()
                showStarred(!starred)
              }}
            >
              <Star />
            </button>
          )}
          <button
            className="icon-button"
            title={alpha ? '按更新时间排序' : '按标题排序'}
            aria-pressed={alpha}
            onClick={() => sort(!alpha)}
          >
            {alpha ? <ArrowDownAZ /> : <ArrowUpDown />}
          </button>
          <i />
          {directory && (
            <button className="icon-button" title="关系图" aria-pressed={view === 'map'}
              onClick={() => { clear(); setView('map') }}>
              <NetworkIcon />
            </button>
          )}
          <button
            className="icon-button"
            title="列表视图"
            aria-pressed={view === 'list'}
            onClick={() => setView('list')}
          >
            <List />
          </button>
          <button className="icon-button" title="卡片视图" aria-pressed={grid} onClick={() => setView('grid')}>
            <Grid2X2 />
          </button>
        </div>
        <div className="filters">
          {['全部', ...tags].map((t) => (
            <button
              key={t}
              aria-pressed={filter === t}
              onClick={() => {
                clear()
                setFilter(t)
              }}
            >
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
        {misc && dropping && <div className="drop-veil">松开导入 HTML 或文字</div>}
        {misc && (filtered.length > 0 || !rows.length) ? (
          <MiscGrid
            items={filtered}
            selection={selection}
            grid={grid}
            save={save}
            edit={edit}
            pin={pin}
            remove={(id) => {
              change((old) => old.filter((r) => r.id !== id))
              clear()
              page.current?.focus({ preventScroll: true })
              notify('已删除卡片 · ' + modifier + '+Z 撤销')
            }}
            notify={notify}
            quickAdd={(value) => append([value])}
            filter={filter}
          />
        ) : !filtered.length ? (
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
                  showStarred(false)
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
        ) : view === 'map' ? (
          <Network contacts={filtered} index={index} edit={edit} notify={notify} />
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
                  data-entry={r.id}
                  {...selection.itemProps(r)}
                  onDoubleClick={(e) => {
                    if (!(e.target as Element).closest('button,p,.detail') && !primary(e) && !e.shiftKey)
                      edit(r)
                  }}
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
                    <button
                      className="entry-title"
                      onClick={(e) => {
                        if (primary(e) || e.shiftKey) {
                          e.currentTarget.closest('article')?.focus({ preventScroll: true })
                          selection.select(r, e)
                        } else edit(r)
                      }}
                      title={r.title}
                    >
                      {r.title}
                    </button>
                    <span className="pill">{r.tag}</span>
                  </header>
                  {r.detail && <div className="detail">{r.detail}</div>}
                  {r.body && <p>{r.body}</p>}
                  <Related record={r} index={index} edit={edit} />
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
                    {section === 'ideas' && <button className="text-link" title="从这条想法创建待办"
                      onClick={() => edit(createRecord('tasks', { title: r.title, body: r.body, ideaId: r.id }))}>
                      <ArrowRight /> 转待办
                    </button>}
                    <OpenResource item={r} notify={notify} />
                    <button
                      className="icon-button"
                      title={'复制记录 (' + modifier + '+C)'}
                      onClick={() => {
                        notify(
                          putObjects({ kind: 'records', items: [r] })
                            ? '已复制记录'
                            : '复制未成功，可选中文字手动复制',
                        )
                      }}
                    >
                      <Copy />
                    </button>
                    <button className="icon-button" title="放到白板" onClick={() => pin(detailText(r))}>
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
