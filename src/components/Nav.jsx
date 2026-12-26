import { useHub } from '../context/useHub'
import Icon from './ui/Icon'

const TABS = [
  { id: 'dashboard', label: 'Home',     icon: 'home' },
  { id: 'home',      label: 'Controls', icon: 'sliders' },
  { id: 'sports',    label: 'Sports',   icon: 'trophy' },
  { id: 'settings',  label: 'Settings', icon: 'gear' },
]

const SYNC_LABEL = { live: 'Live', error: 'Offline', connecting: 'Connecting' }

export default function Nav({ view, setView, editMode, setEditMode }) {
  const { syncState } = useHub()

  return (
    <nav className="nav">
      <div className="nav-brand">
        <span className="nav-mark"><Icon name="home" size={16} /></span>
        <span className="nav-name">Marc <span className="amp">&amp;</span> Shelby</span>
      </div>

      <div className="nav-tabs" role="tablist">
        {TABS.map(tab => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={view === tab.id}
            className={`nav-tab ${view === tab.id ? 'active' : ''}`}
            onClick={() => setView(tab.id)}
          >
            <Icon name={tab.icon} size={18} />
            <span className="nav-tab-label">{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="nav-right">
        {view === 'dashboard' && (
          <button
            className={`btn btn-ghost btn-sm ${editMode ? 'active' : ''}`}
            onClick={() => setEditMode(e => !e)}
          >
            <Icon name={editMode ? 'lock' : 'pencil'} size={15} />
            <span>{editMode ? 'Done' : 'Edit layout'}</span>
          </button>
        )}
        <span className={`sync ${syncState}`} title={`Sync: ${SYNC_LABEL[syncState] || syncState}`}>
          <span className="sync-dot" />
          <span className="sync-label">{SYNC_LABEL[syncState] || syncState}</span>
        </span>
      </div>
    </nav>
  )
}
