import {
  BookOpen, CalendarDays, Compass, Paperclip, Search,
  SendHorizontal, Sparkles, Tag, Zap,
} from 'lucide-react'
import type { Skin } from '../themes/skin'

const skills = [
  { title: '规划', icon: CalendarDays },
  { title: '记忆', icon: BookOpen },
  { title: '研究', icon: Search },
  { title: '执行', icon: Zap },
  { title: '洞察', icon: Compass },
]

function Identity({ skin }: { skin: Skin }) {
  return (
    <header className="identity">
      <img className="portrait" src={skin.art.portrait} alt="" />
      <div className="agent-info">
        <h2><strong>{skin.agentName}</strong><span> – {skin.agentRole}</span></h2>
        <p className="agent-status">未连接</p>
        <div className="skills-title"><Tag />能力标签</div>
        <ul className="skills">
          {skills.map(({ title, icon: Icon }) => <li key={title}><Icon />{title}</li>)}
        </ul>
      </div>
    </header>
  )
}

export function AgentPane({ skin }: { skin: Skin }) {
  return (
    <aside className="agent-rail" aria-label="个人 AI 参谋">
      <div className="agent metal-rim">
        <Identity skin={skin} />
        <div className="date-rule">今天</div>
        <div className="conversation" aria-disabled="true">
          {skin.art.conversation && <img src={skin.art.conversation} alt="" />}
          <p>与 {skin.agentName} 开始对话</p>
        </div>
        <section className="suggestions metal-rim">
          <header><Sparkles /><h2>主动建议</h2><span>0</span></header>
          <div className="no-suggestions">暂无建议</div>
        </section>
        <div className="composer metal-rim" aria-disabled="true">
          <Paperclip />
          <span>与 {skin.agentName} 对话…</span>
          <button aria-label="发送" disabled><SendHorizontal /></button>
        </div>
      </div>
    </aside>
  )
}
