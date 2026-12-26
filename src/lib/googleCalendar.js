/* global google */
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID
const SCOPES     = 'https://www.googleapis.com/auth/calendar.readonly'

let tokenClient = null
let accessToken = null

export function isSignedIn() {
  return !!accessToken
}

// Load Google's sign-in script once, even if the widget mounts twice
// (React StrictMode does that in dev). Resolves false if it can't load.
let initPromise = null

export function initGoogle() {
  if (initPromise) return initPromise
  initPromise = new Promise(resolve => {
    if (!CLIENT_ID) {
      console.warn('VITE_GOOGLE_CLIENT_ID is not set; calendar sign-in is disabled')
      resolve(false)
      return
    }
    const script = document.createElement('script')
    script.src   = 'https://accounts.google.com/gsi/client'
    script.onload = () => {
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope:     SCOPES,
        callback:  response => {
          if (response.access_token) {
            accessToken = response.access_token
          }
        },
      })
      resolve(true)
    }
    script.onerror = () => {
      initPromise = null
      resolve(false)
    }
    document.head.appendChild(script)
  })
  return initPromise
}

export function signIn() {
  return new Promise(resolve => {
    if (!tokenClient) { resolve(false); return }
    tokenClient.callback = response => {
      if (response.access_token) {
        accessToken = response.access_token
        resolve(true)
      } else {
        resolve(false)
      }
    }
    tokenClient.requestAccessToken()
  })
}

export function signOut() {
  if (accessToken) {
    google.accounts.oauth2.revoke(accessToken)
    accessToken = null
  }
}

export async function getTodaysEvents() {
  if (!accessToken) return []

  const now       = new Date()
  const startOfDay = new Date(now)
  startOfDay.setHours(0, 0, 0, 0)
  const endOfDay   = new Date(now)
  endOfDay.setHours(23, 59, 59, 999)

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events` +
      `?timeMin=${startOfDay.toISOString()}` +
      `&timeMax=${endOfDay.toISOString()}` +
      `&singleEvents=true` +
      `&orderBy=startTime` +
      `&maxResults=10`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    )
    if (res.status === 401) {
      // Google tokens last about an hour; after that, ask to sign in again.
      accessToken = null
      return null
    }
    const data = await res.json()
    return (data.items || []).map(event => ({
      id:      event.id,
      title:   event.summary || 'Untitled',
      start:   event.start?.dateTime || event.start?.date,
      end:     event.end?.dateTime   || event.end?.date,
      allDay:  !event.start?.dateTime,
      color:   event.colorId,
    }))
  } catch {
    return []
  }
}

export function formatEventTime(start, allDay) {
  if (allDay) return 'All day'
  return new Date(start).toLocaleTimeString('en-US', {
    hour:   'numeric',
    minute: '2-digit',
    hour12: true,
  })
}