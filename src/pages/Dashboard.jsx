import { useState, useEffect } from 'react'
import GridLayout, { verticalCompactor } from 'react-grid-layout'
import 'react-grid-layout/css/styles.css'
import 'react-resizable/css/styles.css'
import { supabase } from '../lib/supabase'
import { getSetting, updateSetting, subscribeSettings } from '../lib/settings'
import { getClimate, getScenes, triggerScene, isReady } from '../lib/ha'
import { DEFAULT_LAYOUT, savedLayout, layoutSetting, isWidgetVisible, stackLayout } from '../lib/dashboardDefaults'
import { weatherInfo, sceneIcon } from '../lib/iconMap'
import SportsCarousel from '../components/SportsCarousel'
import CalendarWidget from '../components/CalendarWidget'
import StickyNote from '../components/StickyNote'
import DoorbellWidget from '../components/DoorbellWidget'
import Widget, { Empty } from '../components/ui/Widget'
import Icon from '../components/ui/Icon'

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const ROW_HEIGHT = 40
const GAP = 14
const STACK_BELOW = 760   // px; narrower screens get one column

function greeting(hour) {
  if (hour < 5)  return 'Good night'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  if (hour < 22) return 'Good evening'
  return 'Good night'
}

function Clock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 10000)
    return () => clearInterval(t)
  }, [])
  const parts = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
    .formatToParts(now)
  const time   = parts.filter(p => p.type !== 'dayPeriod').map(p => p.value).join('').trim()
  const period = parts.find(p => p.type === 'dayPeriod')?.value
  const date   = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  return (
    <section className="widget clock">
      <div className="clock-time">
        <span className="clock-digits">{time}</span>
        {period && <span className="clock-period">{period}</span>}
      </div>
      <div className="clock-side">
        <div className="clock-greeting">{greeting(now.getHours())}</div>
        <div className="clock-date">{date}</div>
      </div>
    </section>
  )
}

function Weather() {
  const [weather, setWeather] = useState(null)
  const [error, setError]     = useState(false)
  const [city, setCity]       = useState('Austin, TX')

  useEffect(() => {
    async function load() {
      try {
        const general  = await getSetting('general')
        const lat      = general?.location?.lat  || 30.2672
        const lon      = general?.location?.lon  || -97.7431
        setCity(general?.location?.city || 'Austin, TX')

        const url =
          'https://api.open-meteo.com/v1/forecast' +
          `?latitude=${lat}&longitude=${lon}` +
          '&current=temperature_2m,weathercode,windspeed_10m,relativehumidity_2m,apparent_temperature,is_day' +
          '&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
          '&temperature_unit=fahrenheit&windspeed_unit=mph' +
          '&timezone=America%2FChicago&forecast_days=5'

        const res  = await fetch(url)
        if (!res.ok) throw new Error(`weather ${res.status}`)
        setWeather(await res.json())
        setError(false)
      } catch { setError(true) }
    }
    load()
    const t = setInterval(load, 10 * 60 * 1000)
    return () => clearInterval(t)
  }, [])

  if (error && !weather) return <Widget icon="sun" title="Weather"><Empty>Weather unavailable</Empty></Widget>
  if (!weather)          return <Widget icon="sun" title="Weather"><Empty>Loading…</Empty></Widget>

  const c   = weather.current
  const d   = weather.daily
  const now = weatherInfo(c.weathercode, c.is_day !== 0)

  return (
    <Widget icon="sun" title="Weather" meta={city} className="weather">
      <div className="weather-now">
        <Icon name={now.icon} size={56} strokeWidth={1.4} className="weather-now-icon" />
        <div className="weather-now-temp">{Math.round(c.temperature_2m)}°</div>
        <div className="weather-now-meta">
          <div className="weather-now-label">{now.label}</div>
          <div className="muted">Feels like {Math.round(c.apparent_temperature)}°</div>
          <div className="weather-now-chips">
            <span className="chip"><Icon name="drop" size={13} />{c.relativehumidity_2m}%</span>
            <span className="chip"><Icon name="wind" size={13} />{Math.round(c.windspeed_10m)} mph</span>
          </div>
        </div>
      </div>
      <div className="forecast">
        {d.time.map((dateStr, i) => {
          const day = i === 0 ? 'Today' : DAY_NAMES[new Date(dateStr + 'T12:00:00').getDay()]
          const w   = weatherInfo(d.weathercode[i])
          const pop = d.precipitation_probability_max[i]
          return (
            <div className={`forecast-day ${i === 0 ? 'today' : ''}`} key={dateStr}>
              <span className="forecast-name">{day}</span>
              <Icon name={w.icon} size={22} strokeWidth={1.5} />
              <span className="forecast-hi">{Math.round(d.temperature_2m_max[i])}°</span>
              <span className="forecast-lo">{Math.round(d.temperature_2m_min[i])}°</span>
              <span className="forecast-pop">{pop > 20 ? `${pop}%` : ''}</span>
            </div>
          )
        })}
      </div>
    </Widget>
  )
}

function QuickLinks({ setView }) {
  const links = [
    { id: 'home',     label: 'Controls', icon: 'sliders' },
    { id: 'sports',   label: 'Sports',   icon: 'trophy' },
    { id: 'settings', label: 'Settings', icon: 'gear' },
  ]
  return (
    <Widget icon="link" title="Go to">
      <div className="link-list">
        {links.map(l => (
          <button key={l.id} className="link-row" onClick={() => setView(l.id)}>
            <Icon name={l.icon} size={18} />
            <span>{l.label}</span>
            <Icon name="arrowRight" size={16} className="link-row-arrow" />
          </button>
        ))}
      </div>
    </Widget>
  )
}

function HomeWidget({ setView }) {
  const [climate, setClimate] = useState(null)
  const [active, setActive]   = useState(null)
  const scenes = getScenes()

  useEffect(() => {
    let cancelled = false
    const load = () => getClimate().then(c => { if (!cancelled) setClimate(c) })
    load()
    const t = setInterval(load, 30000)
    return () => { cancelled = true; clearInterval(t) }
  }, [])

  async function trigger(scene) {
    setActive(scene.id)
    await triggerScene(scene.id)
    setTimeout(() => setActive(null), 3000)
  }

  return (
    <Widget
      icon="thermo"
      title="Home"
      meta={!isReady() ? 'Sample data' : null}
      action={
        <button className="btn btn-ghost btn-sm" onClick={() => setView('home')}>
          All controls <Icon name="arrowRight" size={14} />
        </button>
      }
      className="home-widget"
    >
      {climate && (
        <div className="home-climate">
          <div className="home-climate-temp">{climate.current}°</div>
          <div className="home-climate-meta">
            <span className="muted">Inside</span>
            <span className={`mode-pill mode-${climate.mode}`}>
              {climate.mode} · set {climate.target}°
            </span>
          </div>
        </div>
      )}
      <div className="scene-row">
        {scenes.map(s => (
          <button
            key={s.id}
            className={`scene-chip ${active === s.id ? 'active' : ''}`}
            onClick={() => trigger(s)}
            title={s.label}
          >
            <Icon name={sceneIcon(s.id)} size={20} />
            <span>{s.label}</span>
          </button>
        ))}
      </div>
    </Widget>
  )
}

// Edit mode adds a drag handle and an outline to each widget.
function WidgetCell({ editMode, children }) {
  return (
    <div className={`cell ${editMode ? 'editing' : ''}`}>
      {editMode && (
        <div className="drag-handle" title="Drag to move">
          <span className="drag-grip" />
        </div>
      )}
      {children}
    </div>
  )
}

export default function Dashboard({ setView, editMode }) {
  const [layout, setLayout]   = useState(DEFAULT_LAYOUT)
  const [widgets, setWidgets] = useState({})
  const [width, setWidth]     = useState(() => document.documentElement.clientWidth)

  // Load the saved layout and widget visibility, and follow changes made on
  // another screen or on the Settings page.
  useEffect(() => {
    getSetting('dashboard_layout').then(v => setLayout(savedLayout(v)))
    getSetting('dashboard').then(v => { if (v?.widgets) setWidgets(v.widgets) })
    const layoutSub  = subscribeSettings('dashboard_layout', v => setLayout(savedLayout(v)))
    const widgetsSub = subscribeSettings('dashboard', v => setWidgets(v?.widgets || {}))
    return () => {
      supabase.removeChannel(layoutSub)
      supabase.removeChannel(widgetsSub)
    }
  }, [])

  useEffect(() => {
    const onResize = () => setWidth(document.documentElement.clientWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const stacked   = width < STACK_BELOW
  const padding   = stacked ? 16 : 28
  const gridWidth = Math.min(width, 1680) - padding * 2

  async function onLayoutChange(newLayout) {
    if (!editMode || stacked) return
    setLayout(newLayout)
    await updateSetting('dashboard_layout', layoutSetting(newLayout))
  }

  const WIDGETS = {
    clock:    <Clock />,
    weather:  <Weather />,
    home:     <HomeWidget setView={setView} />,
    links:    <QuickLinks setView={setView} />,
    sports:   <Widget icon="trophy" title="Sports" className="sports-widget"><SportsCarousel /></Widget>,
    calendar: <CalendarWidget />,
    notes:    <StickyNote />,
    doorbell: <DoorbellWidget />,
  }

  const visible = layout.filter(l => isWidgetVisible(widgets, l.i) && WIDGETS[l.i])
  const shown   = stacked
    ? stackLayout(visible)
    : visible.map(l => ({ ...l, static: !editMode }))

  return (
    <div className="dashboard" style={{ '--dash-pad': `${padding}px` }}>
      {editMode && !stacked && (
        <div className="edit-banner">
          <Icon name="pencil" size={15} />
          Drag a widget by its handle or resize it from the corner. Tap Done when you're finished.
        </div>
      )}
      {editMode && stacked && (
        <div className="edit-banner">
          Rearranging works on a wider screen. On this one, widgets stack in order.
        </div>
      )}
      <GridLayout
        layout={shown}
        width={gridWidth}
        gridConfig={{ cols: stacked ? 1 : 12, rowHeight: ROW_HEIGHT, margin: [GAP, GAP], containerPadding: [0, 0] }}
        dragConfig={{ enabled: editMode && !stacked, handle: '.drag-handle' }}
        resizeConfig={{ enabled: editMode && !stacked, handles: ['se'] }}
        compactor={verticalCompactor}
        onLayoutChange={onLayoutChange}
      >
        {shown.map(l => (
          <div key={l.i}>
            <WidgetCell editMode={editMode && !stacked}>
              {WIDGETS[l.i]}
            </WidgetCell>
          </div>
        ))}
      </GridLayout>
    </div>
  )
}
