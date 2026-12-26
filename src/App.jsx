import { useState, useEffect } from 'react'
import Nav from './components/Nav'
import Dashboard from './pages/Dashboard'
import SportsDashboard from './pages/SportsDashboard'
import HomeAssistant from './pages/HomeAssistant'
import Settings from './pages/Settings'
import Icon from './components/ui/Icon'
import { loadHAConfig } from './lib/ha'
import { useHub } from './context/useHub'

export default function App() {
  const [view, setView]         = useState('dashboard')
  const [editMode, setEditMode] = useState(false)
  const { notification, clearNotification } = useHub()

  useEffect(() => {
    loadHAConfig()
  }, [])

  // Leaving the dashboard locks it again.
  function goTo(next) {
    setView(next)
    if (next !== 'dashboard') setEditMode(false)
  }

  const pages = {
    dashboard: <Dashboard setView={goTo} editMode={editMode} />,
    sports:    <SportsDashboard />,
    home:      <HomeAssistant />,
    settings:  <Settings />,
  }

  return (
    <div className="app">
      <Nav view={view} setView={goTo} editMode={editMode} setEditMode={setEditMode} />
      {notification && (
        <button className="toast" onClick={clearNotification}>
          <span className="toast-icon"><Icon name="note" size={16} /></span>
          <span className="toast-body">
            <span className="toast-author">{notification.author}</span>
            <span className="toast-message">{notification.message}</span>
          </span>
          <Icon name="close" size={16} className="toast-close" />
        </button>
      )}
      <main className="page" key={view}>
        {pages[view] || pages.dashboard}
      </main>
    </div>
  )
}
