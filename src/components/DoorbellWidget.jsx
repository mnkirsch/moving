import { useState } from 'react'
import Widget from './ui/Widget'
import Icon from './ui/Icon'

// Mock data — replace with real Ring/HA calls when hardware is installed
const MOCK = {
  lastRing: new Date(Date.now() - 1000 * 60 * 23), // 23 minutes ago
  lastMotion: new Date(Date.now() - 1000 * 60 * 8), // 8 minutes ago
  status: 'online',
  batteryLevel: 84,
}

function timeAgo(date) {
  const mins = Math.floor((Date.now() - date) / 60000)
  if (mins < 1)    return 'Just now'
  if (mins < 60)   return `${mins}m ago`
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`
  return `${Math.floor(mins / 1440)}d ago`
}

export default function DoorbellWidget() {
  const [alert, setAlert] = useState(null)

  // Simulate a ring for testing
  function simulateRing() {
    setAlert('ring')
    setTimeout(() => setAlert(null), 4000)
  }

  function simulateMotion() {
    setAlert('motion')
    setTimeout(() => setAlert(null), 4000)
  }

  return (
    <Widget
      icon="bell"
      title="Front door"
      className="doorbell"
      action={
        <span className={`status-pill ${MOCK.status}`}>
          <span className="status-dot" />{MOCK.status}
        </span>
      }
    >
      <div className={`doorbell-view ${alert || ''}`}>
        {alert === 'ring' && (
          <div className="doorbell-alert"><Icon name="bell" size={22} /> Someone's at the door</div>
        )}
        {alert === 'motion' && (
          <div className="doorbell-alert"><Icon name="motion" size={22} /> Motion detected</div>
        )}
        {!alert && (
          <div className="doorbell-placeholder">
            <Icon name="camera" size={28} strokeWidth={1.5} />
            <span>Live view</span>
            <span className="muted small">Connect Ring to turn this on</span>
          </div>
        )}
      </div>

      <div className="doorbell-stats">
        <div className="mini-stat"><Icon name="bell" size={15} /><span className="muted">Ring</span><strong>{timeAgo(MOCK.lastRing)}</strong></div>
        <div className="mini-stat"><Icon name="motion" size={15} /><span className="muted">Motion</span><strong>{timeAgo(MOCK.lastMotion)}</strong></div>
        <div className="mini-stat"><Icon name="battery" size={15} /><span className="muted">Battery</span><strong>{MOCK.batteryLevel}%</strong></div>
      </div>

      {/* Test buttons — remove when real Ring is connected */}
      <div className="doorbell-tests">
        <button className="btn btn-ghost btn-sm" onClick={simulateRing}>Test ring</button>
        <button className="btn btn-ghost btn-sm" onClick={simulateMotion}>Test motion</button>
      </div>
    </Widget>
  )
}
