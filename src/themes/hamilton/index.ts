import type { Skin } from '../skin'
import './skin.css'
import avatar from './art/cameo.webp'
import portrait from './art/hamilton.webp'
import brand from './art/wreath.webp'
import heading from './art/laurel.webp'
import masthead from './art/federal-hall.webp'
import sidebar from './art/inkwell.webp'
import footer from './art/manuscript.webp'
import conversation from './art/seal.svg'
import tasks from './art/tasks.svg'
import chats from './art/chats.svg'
import projects from './art/projects.svg'
import ideas from './art/ideas.svg'
import network from './art/people.svg'
import board from './art/stationery.svg'
import memory from './art/memory.svg'

const hamilton: Skin = {
  id: 'hamilton',
  title: 'The Cabinet',
  subtitle: '个人工作台',
  agentName: 'Hamilton',
  agentRole: 'Personal Agent · AI 待开发',
  sidebarMotto: ['THE', 'CABINET', 'OF MY', 'AI AGENT'],
  art: {
    avatar,
    portrait,
    brand,
    heading,
    masthead,
    sidebar,
    footer,
    conversation,
    board,
    empty: { tasks, chats, projects, ideas, network, memory },
  },
}

export default hamilton
