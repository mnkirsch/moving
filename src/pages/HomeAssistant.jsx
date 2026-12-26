import { useState, useEffect } from 'react'
import {
  isReady, getRooms, getLiveRooms, getScenes, getClimate,
  setClimateTemp, setClimateMode,
  toggleLight, setBrightness, togglePlug,
  triggerScene,
} from '../lib/ha'
import { sceneIcon } from '../lib/iconMap'
import Icon from '../components/ui/Icon'

// ── Thermostat ──
function Thermostat() {
  const [climate, setClimate] = useState(null)

  useEffect(() => {
    async function load() {
      const data = await getClimate()
      setClimate(data)
    }
    load()
    const t = setInterval(load, 30000)
    return () => clearInterval(t)
  }, [])

  async function adjustTemp(delta) {
    const next = { ...climate, target: climate.target + delta }
    setClimate(next)
    await setClimateTemp(next.target)
  }

  async function changeMode(mode) {
    setClimate(c => ({ ...c, mode }))
    await setClimateMode(mode)
  }

  if (!climate) return <div className="widget ha-card"><div className="empty">Loading…</div></div>

  const modes = ['heat', 'cool', 'auto', 'off']

  return (
    <div className="widget ha-card ha-thermostat">
      <div className="widget-header">
        <span className="widget-title"><span className="widget-icon"><Icon name="thermo" size={16} /></span>Thermostat</span>
        {!isReady() && <span className="badge">Sample data</span>}
      </div>
      <div className="ha-thermo-body">
        <div className="ha-thermo-current">
          <span className="ha-thermo-current-num">{climate.current}&deg;</span>
          <span className="ha-thermo-current-lbl">Current</span>
        </div>
        <div className="ha-thermo-target">
          <button className="ha-thermo-btn" onClick={() => adjustTemp(1)} aria-label="Warmer"><Icon name="plus" size={18} /></button>
          <div className="ha-thermo-target-num">{climate.target}&deg;</div>
          <button className="ha-thermo-btn" onClick={() => adjustTemp(-1)} aria-label="Cooler"><Icon name="minus" size={18} /></button>
        </div>
        <div className="ha-thermo-meta">
          <span>{climate.humidity}% humidity</span>
        </div>
      </div>
      <div className="ha-thermo-modes">
        {modes.map(m => (
          <button
            key={m}
            className={`ha-mode-btn ${climate.mode === m ? 'active' : ''}`}
            onClick={() => changeMode(m)}
          >
            {m}
          </button>
        ))}
      </div>
    </div>
  )
}

// ── Scenes ──
function Scenes() {
  const [active, setActive] = useState(null)
  const scenes = getScenes()

  async function trigger(scene) {
    setActive(scene.id)
    await triggerScene(scene.id)
    setTimeout(() => setActive(null), 3000)
  }

  return (
    <div className="widget ha-card">
      <div className="widget-header">
        <span className="widget-title"><span className="widget-icon"><Icon name="sunrise" size={16} /></span>Scenes</span>
      </div>
      <div className="ha-scenes">
        {scenes.map(s => (
          <button
            key={s.id}
            className={`ha-scene-btn ${active === s.id ? 'active' : ''}`}
            onClick={() => trigger(s)}
          >
            <span className="ha-scene-icon"><Icon name={sceneIcon(s.id)} size={22} /></span>
            <span className="ha-scene-label">{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// ── Light control ──
function LightControl({ light, onToggle, onBrightness }) {
  return (
    <div className={`ha-device ${light.on ? 'on' : ''}`}>
      <div className="ha-device-row">
        <span className="ha-device-label">
          <Icon name="bulb" size={16} className="ha-device-icon" />
          {light.label}
          {light.missing && <span className="ha-mock-badge" title={light.id}> not in HA</span>}
        </span>
        <button
          className={`ha-toggle ${light.on ? 'on' : ''}`}
          onClick={() => onToggle(light.id, !light.on, light.brightness)}
        >
          <span className="ha-toggle-thumb" />
        </button>
      </div>
      {light.on && (
        <input
          type="range"
          min="1"
          max="100"
          value={light.brightness}
          className="ha-brightness"
          onChange={e => onBrightness(light.id, parseInt(e.target.value))}
        />
      )}
    </div>
  )
}

// ── Plug control ──
function PlugControl({ plug, onToggle }) {
  return (
    <div className={`ha-device ${plug.on ? 'on' : ''}`}>
      <div className="ha-device-row">
        <span className="ha-device-label">
          <Icon name="plug" size={16} className="ha-device-icon" />
          {plug.label}
          {plug.missing && <span className="ha-mock-badge" title={plug.id}> not in HA</span>}
        </span>
        <button
          className={`ha-toggle ${plug.on ? 'on' : ''}`}
          onClick={() => onToggle(plug.id, !plug.on)}
        >
          <span className="ha-toggle-thumb" />
        </button>
      </div>
    </div>
  )
}

// ── Room card ──
function RoomCard({ room }) {
  const [lights, setLights] = useState(room.lights)
  const [plugs,  setPlugs]  = useState(room.plugs)

  const anyOn    = lights.some(l => l.on)

  async function handleToggleLight(id, on, brightness) {
    setLights(ls => ls.map(l => l.id === id ? { ...l, on } : l))
    await toggleLight(id, on, brightness)
  }

  async function handleBrightness(id, brightness) {
    setLights(ls => ls.map(l => l.id === id ? { ...l, brightness } : l))
    await setBrightness(id, brightness)
  }

  async function handleTogglePlug(id, on) {
    setPlugs(ps => ps.map(p => p.id === id ? { ...p, on } : p))
    await togglePlug(id, on)
  }

  async function toggleAll() {
    const next = !anyOn
    setLights(ls => ls.map(l => ({ ...l, on: next })))
    await Promise.all(lights.map(l => toggleLight(l.id, next, l.brightness)))
  }

  return (
    <div className="widget ha-card">
      <div className="widget-header">
        <span className="widget-title">{room.label}</span>
        <button
          className={`ha-all-toggle ${anyOn ? 'on' : ''}`}
          onClick={toggleAll}
        >
          {anyOn ? 'All off' : 'All on'}
        </button>
      </div>

      {lights.length > 0 && (
        <div className="ha-device-group">
          <div className="ha-device-group-label">Lights</div>
          {lights.map(l => (
            <LightControl
              key={l.id}
              light={l}
              onToggle={handleToggleLight}
              onBrightness={handleBrightness}
            />
          ))}
        </div>
      )}

      {plugs.length > 0 && (
        <div className="ha-device-group">
          <div className="ha-device-group-label">Plugs</div>
          {plugs.map(p => (
            <PlugControl
              key={p.id}
              plug={p}
              onToggle={handleTogglePlug}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Main page ──
export default function HomeAssistant() {
  const [rooms, setRooms]     = useState(getRooms())
  const [version, setVersion] = useState(0)
  const [status, setStatus]   = useState('loading')

  // Read live device states from HA every 30 seconds. Bumping `version`
  // remounts the room cards so they show HA's state, not stale local toggles.
  useEffect(() => {
    let cancelled = false
    const run = () => getLiveRooms()
      .then(r => { if (cancelled) return; setRooms(r); setVersion(v => v + 1); setStatus(isReady() ? 'live' : 'mock') })
      .catch(e => { if (!cancelled) { console.error(e); setStatus('error') } })
    run()
    const t = setInterval(run, 30000)
    return () => { cancelled = true; clearInterval(t) }
  }, [])

  return (
    <div className="page-wrap">
      <header className="page-header page-header-stack">
        <div>
          <h1 className="page-title">Controls</h1>
          <p className="page-sub">Thermostat, scenes and every light in the house.</p>
        </div>
        {status === 'mock' && (
          <div className="ha-offline-banner">
            Running on sample data. Add your Home Assistant URL and token in Settings to go live.
          </div>
        )}
        {status === 'error' && (
          <div className="ha-offline-banner">
            Can't reach Home Assistant. Check the URL and token in Settings.
          </div>
        )}
      </header>

      <div className="ha-top-row">
        <Thermostat />
        <Scenes />
      </div>

      <div className="ha-rooms-grid">
        {rooms.map(room => (
          <RoomCard key={`${room.id}-${version}`} room={room} />
        ))}
      </div>
    </div>
  )
}
