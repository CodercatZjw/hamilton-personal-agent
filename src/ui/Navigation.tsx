import { navigation } from './sections'
import type { Section, Skin } from '../themes/skin'

interface Props {
  skin: Skin
  active: Section
  onSelect: (id: Section) => void
  cardCount: number
  tasks: number
}

export function Navigation({ skin, active, onSelect, cardCount, tasks }: Props) {
  return (
    <aside className="sidebar">
      <div className="brand">
        {skin.art.brand && <img src={skin.art.brand} alt="" />}
        <span>{skin.title}</span>
      </div>
      <nav aria-label="主导航">
        {navigation.map(({ id, name, icon: Icon, groupStart }) => (
          <button
            type="button"
            className="nav-item"
            key={id}
            data-group={groupStart ? 'start' : undefined}
            onClick={() => onSelect(id)}
            aria-current={active === id ? 'page' : undefined}
          >
            <Icon />
            <span>{name}</span>
            {id === 'workspace' && <span className="nav-count">{cardCount}</span>}
            {id === 'tasks' && tasks > 0 && <span className="nav-count">{tasks}</span>}
          </button>
        ))}
      </nav>
      <div className="sidebar-art" aria-hidden="true">
        {skin.art.sidebar && <img className="sidebar-illustration" src={skin.art.sidebar} alt="" />}
      </div>
      {skin.sidebarMotto && (
        <div aria-hidden className="motto">
          <i />
          {skin.sidebarMotto.slice(0, 2).join(' ')}
          <i />
        </div>
      )}
    </aside>
  )
}
