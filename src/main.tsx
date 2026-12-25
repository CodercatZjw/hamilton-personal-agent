import { createRoot } from 'react-dom/client'
import { skin } from './themes/active'
import { TitleBar } from './ui/TitleBar'
import { Navigation } from './ui/Navigation'
import { Overview } from './ui/Overview'
import { AgentPane } from './ui/AgentPane'
import './layout.css'

document.title = skin.title + ' · ' + skin.agentName
createRoot(document.getElementById('root')!).render(
  <div className="workspace" data-skin={skin.id}>
    <TitleBar skin={skin} />
    <Navigation skin={skin} />
    <Overview skin={skin} />
    <AgentPane skin={skin} />
  </div>,
)
