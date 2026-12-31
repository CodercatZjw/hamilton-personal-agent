import { useRef, useState } from 'react'
import { Check, CodeXml, FileUp, Trash2 } from 'lucide-react'
import { recordTypes, type RecordItem } from '../model'
import { Dialog } from '../ui/Shared'
import type { RecordEditorProps } from '../ui/SectionPage'
import { primary } from '../shortcuts/useCommands'
import { modifier } from '../shortcuts/clipboard'
import { htmlCard, maxHtmlBytes, readHtml, sourceOf, uiType, webUrl } from './content'

export function MiscEditor({ item, save, close, remove, existing }: RecordEditorProps) {
  const [draft, setDraft] = useState(item)
  const [deleting, confirm] = useState(false)
  const [error, setError] = useState('')
  const source = useRef('')
  const picker = useRef<HTMLInputElement>(null)
  const ui = draft.tag === uiType
  const html = draft.ui?.html ?? ''
  const label = draft.ui?.label ?? ''
  const url = webUrl(draft.detail)
  const canSave = ui ? !!(html.trim() || url) : !!(draft.title.trim() || draft.body.trim())
  function patch(changes: Partial<RecordItem>) {
    setDraft((previous) => ({ ...previous, ...changes }))
    confirm(false)
    setError('')
  }
  function load(data: RecordItem) {
    patch({
      tag: uiType,
      ui: data.ui,
      title: draft.title || data.title,
      body: draft.body || data.body,
      detail: data.detail,
    })
  }
  function changeType(tag: string) {
    if (tag === uiType && draft.detail && !url) {
      source.current = draft.detail
      patch({ tag, detail: '' })
    } else if (ui && tag !== uiType && !draft.detail) {
      patch({ tag, detail: source.current })
    } else patch({ tag })
  }
  function submit() {
    if (!canSave) {
      setError(ui ? '请粘贴 HTML 或填写有效的网页地址。' : '请填写标题或正文。')
      return
    }
    if (ui && draft.detail.trim() && !url) {
      setError('请填写 http 或 https 开头的链接，或清空链接。')
      return
    }
    if (ui && new Blob([html]).size > maxHtmlBytes) {
      setError('HTML 内容超过 8 MiB。')
      return
    }
    const parsed = ui && html.trim() ? htmlCard(sourceOf(html)) : undefined
    const title =
      draft.title.trim() ||
      parsed?.title ||
      (url && ui ? new URL(url).hostname : '') ||
      draft.body.trim().split('\n')[0].slice(0, 48)
    const final = { ...draft, title, updated: Date.now() }
    if (ui) {
      final.ui = {
        html: html.trim().startsWith('```') ? sourceOf(html) : html,
        label: label.trim() || '打开链接',
      }
      final.detail = url
    } else delete final.ui
    save(final)
    close()
  }
  return (
    <Dialog title={existing ? '编辑卡片' : '添加到卡片库'} close={close} className="misc-editor">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        onKeyDown={(e) => {
          if (
            primary(e) &&
            e.key === 'Enter' &&
            !e.nativeEvent.isComposing &&
            e.nativeEvent.keyCode !== 229 &&
            !e.altKey
          ) {
            e.preventDefault()
            if (!e.repeat) submit()
          }
        }}
      >
        <div className="misc-kinds" role="group" aria-label="卡片类型">
          {recordTypes.knowledge.tags.map((tag) => (
            <button key={tag} type="button" aria-pressed={tag === draft.tag} onClick={() => changeType(tag)}>
              {tag}
            </button>
          ))}
        </div>
        <label>
          标题<small>留空时自动提取</small>
          <input
            data-initial
            value={draft.title}
            maxLength={160}
            placeholder={ui ? '例如，月相模拟器' : '给这张卡片起个名字'}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        {ui && (
          <>
            <div className="form-row">
              <label>
                打开地址
                <input
                  type="url"
                  placeholder="https://…"
                  value={draft.detail}
                  onChange={(e) => patch({ detail: e.target.value })}
                />
              </label>
              <label>
                按钮文字
                <input
                  value={label}
                  placeholder="打开链接"
                  maxLength={42}
                  onChange={(e) => patch({ ui: { html, label: e.target.value } })}
                />
              </label>
            </div>
            <div className="html-label">
              <span>
                <CodeXml /> HTML 源码
              </span>
              <button type="button" className="text-link" onClick={() => picker.current?.click()}>
                <FileUp />
                选择文件
              </button>
              <input
                hidden
                type="file"
                ref={picker}
                accept=".html,.htm,text/html"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  try {
                    load(await readHtml(file))
                  } catch (reason) {
                    setError(reason instanceof Error ? reason.message : '文件读取失败')
                  }
                }}
              />
            </div>
            <textarea
              aria-label="HTML 源码"
              spellCheck={false}
              className="html-source"
              value={html}
              placeholder="粘贴单文件 HTML，或只填写上方的打开地址"
              onChange={(e) => patch({ ui: { html: e.target.value, label } })}
              onPaste={(e) => {
                const raw = e.clipboardData.getData('text/plain')
                if (!html && raw.trim().length && raw.trim().match(/^(?:<|```)/)) {
                  e.preventDefault()
                  const entry = htmlCard(sourceOf(raw))
                  load({ ...entry, detail: entry.detail || draft.detail })
                }
              }}
            />
          </>
        )}
        <label className="misc-body-label">
          {ui ? '描述' : '内容'}
          <textarea
            value={draft.body}
            placeholder={
              ui
                ? '简单介绍这个交互界面…'
                : draft.tag === '数据'
                  ? '每行一项，例如「首字延迟：2.4 秒」。也可以粘贴表格。'
                  : '写下值得保留的内容…'
            }
            onChange={(e) => patch({ body: e.target.value })}
          />
        </label>
        {!ui && (
          <label>
            来源
            <input
              value={draft.detail}
              placeholder="出处或网页地址（选填）"
              onChange={(e) => patch({ detail: e.target.value })}
            />
          </label>
        )}
        {error ? (
          <p role="alert" className="help">
            {error}
          </p>
        ) : (
          <p className="help">
            {ui
              ? '地址和 HTML 至少填一项。HTML 会在卡片内自动运行，仅支持内嵌资源。'
              : draft.ui?.html
                ? '改为普通卡片后，保存时会移除 HTML 源码。'
                : window.desktop?.isDemo ? '演示内容退出后重置。' : '保存到本机卡片库。'}
          </p>
        )}
        <footer className="actions">
          {existing && (
            <button
              className="delete"
              type="button"
              onClick={() => {
                if (!deleting) confirm(true)
                else {
                  remove(item.id)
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
            disabled={!canSave}
          >
            <Check />
            保存
          </button>
        </footer>
      </form>
    </Dialog>
  )
}
