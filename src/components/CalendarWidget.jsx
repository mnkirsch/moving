import { useState, useEffect } from 'react'
import {
  initGoogle, signIn, signOut,
  isSignedIn, getTodaysEvents, formatEventTime,
} from '../lib/googleCalendar'
import Widget, { Empty } from './ui/Widget'

export default function CalendarWidget() {
  const [events,  setEvents]  = useState([])
  const [signedIn, setSignedIn] = useState(false)
  const [loading,  setLoading]  = useState(true)
  const [ready,    setReady]    = useState(false)

  useEffect(() => {
    initGoogle().then(ok => {
      setReady(ok)
      setLoading(false)
    })
  }, [])

  async function handleSignIn() {
    setLoading(true)
    const ok = await signIn()
    if (ok) {
      setSignedIn(true)
      const ev = await getTodaysEvents()
      setEvents(ev || [])
    }
    setLoading(false)
  }

  function handleSignOut() {
    signOut()
    setSignedIn(false)
    setEvents([])
  }

  async function refresh() {
    if (!isSignedIn()) return
    const ev = await getTodaysEvents()
    if (ev === null) {
      // Token expired: show the sign-in button again instead of "No events today".
      setSignedIn(false)
      setEvents([])
      return
    }
    setEvents(ev)
  }

  // Sign-in already loads today's events; this keeps them fresh afterwards.
  useEffect(() => {
    if (!signedIn) return
    const t = setInterval(refresh, 5 * 60 * 1000)
    return () => clearInterval(t)
  }, [signedIn])

  const today = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

  return (
    <Widget
      icon="calendar"
      title="Today"
      meta={today}
      className="calendar"
      action={signedIn && (
        <button className="btn btn-ghost btn-sm" onClick={handleSignOut}>Sign out</button>
      )}
    >
      {!ready && <Empty>{loading ? 'Loading…' : 'Calendar unavailable'}</Empty>}

      {ready && !signedIn && (
        <div className="calendar-connect">
          <p className="muted">Connect Google Calendar to see today's plans here.</p>
          <button className="btn btn-primary" onClick={handleSignIn}>Sign in with Google</button>
        </div>
      )}

      {signedIn && loading && <Empty>Loading events…</Empty>}

      {signedIn && !loading && events.length === 0 && <Empty>Nothing on the calendar today</Empty>}

      {signedIn && !loading && events.length > 0 && (
        <ul className="event-list">
          {events.map(event => (
            <li className="event" key={event.id}>
              <span className="event-time">{formatEventTime(event.start, event.allDay)}</span>
              <span className="event-title">{event.title}</span>
            </li>
          ))}
        </ul>
      )}
    </Widget>
  )
}
