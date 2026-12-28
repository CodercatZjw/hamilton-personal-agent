import { ClipboardCopy, Layers, MousePointer2, Keyboard, type LucideIcon } from 'lucide-react'
import { modifier as mod } from '../shortcuts/clipboard'
import { Dialog } from './Shared'
import './shortcuts.css'

function KeyGroup({
  title,
  icon: Icon,
  rows,
}: {
  title: string
  icon: LucideIcon
  rows: [string, string][]
}) {
  return (
    <section>
      <h3>
        <Icon />
        {title}
      </h3>
      <dl>
        {rows.map(([action, keys]) => (
          <div key={action}>
            <dt>{action}</dt>
            <dd>
              {keys
                .split(' ')
                .map((key, i) => (key === '或' ? <span key={i}>或</span> : <kbd key={i}>{key}</kbd>))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function ShortcutsDialog({ close }: { close: () => void }) {
  return (
    <Dialog title="键盘快捷键" close={close} className="shortcuts-dialog">
      <div className="shortcut-groups">
        <KeyGroup
          title="编辑"
          icon={ClipboardCopy}
          rows={[
            ['复制', mod + ' C'],
            ['剪切', mod + ' X'],
            ['粘贴', mod + ' V'],
            ['删除所选项', 'Delete 或 Backspace'],
            ['复制卡片、记录或整个对话', mod + ' D'],
            ['撤销', mod + ' Z'],
            ['重做', mod + ' Shift Z' + (window.desktop?.isMac ? '' : ' 或 Ctrl Y')],
          ]}
        />
        <KeyGroup
          title="选择与搜索"
          icon={MousePointer2}
          rows={[
            ['逐个多选', mod + ' 点击'],
            ['列表连续多选', 'Shift 点击'],
            ['全选当前区域', mod + ' A'],
            ['取消选择或退出编辑', 'Esc'],
            ['搜索本页', mod + ' F'],
            ['全局搜索', mod + ' K'],
            ['打开设置', mod + ' ,'],
            ['查看快捷键', mod + ' / 或 F1'],
          ]}
        />
        <KeyGroup
          title="工作台"
          icon={Layers}
          rows={[
            ['新建便签', 'N'],
            ['选择工具 / 抓手', 'V 或 H'],
            ['画笔 / 橡皮擦', 'B 或 E'],
            ['平移白板', '空格 拖动'],
            ['适应全部卡片', '0'],
            ['另存白板与附件', mod + ' S'],
          ]}
        />
        <KeyGroup
          title="记录与对话"
          icon={Keyboard}
          rows={[
            ['新建记录或对话', 'N'],
            ['编辑选中的记录或卡片', 'Enter'],
            ['保存记录', mod + ' Enter'],
            ['记入对话', 'Enter'],
            ['在草稿内换行', 'Shift Enter'],
          ]}
        />
      </div>
      <footer>拖动便签可移动，双击可编辑。输入框内保留文字编辑快捷键，粘贴到消息区只会填入草稿。</footer>
    </Dialog>
  )
}
