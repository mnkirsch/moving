import { getSetting } from './settings'

const ESPN = 'https://site.api.espn.com/apis/site/v2/sports'

// `path` is the ESPN sport/league path. College leagues use the per-team
// schedule endpoint, because ESPN's college scoreboards reject date ranges
// (that was the source of the 4xx errors) and only list featured games
// unless you pass a conference group.
export const LEAGUES = {
  nfl:     { path: 'football/nfl',                         teams: ['Giants'],                                        soccer: false },
  nba:     { path: 'basketball/nba',                       teams: ['Celtics'],                                       soccer: false },
  nhl:     { path: 'hockey/nhl',                           teams: ['Bruins', 'Stars'],                               soccer: false },
  mlb:     { path: 'baseball/mlb',                         teams: ['Red Sox'],                                       soccer: false },
  epl:     { path: 'soccer/eng.1',                         teams: ['Manchester United', 'Man United', 'Aston Villa'], soccer: true  },
  league2: { path: 'soccer/eng.4',                         teams: ['Notts County'],                                  soccer: true  },
  f1:      { path: 'racing/f1',                            teams: null,                                              soccer: false },
  cfb:     { path: 'football/college-football',            teams: ['Indiana', 'Texas'],       college: true, group: 80 },
  cbb:     { path: 'basketball/mens-college-basketball',   teams: ['Indiana', 'Texas'],       college: true, group: 50 },
  wcbb:    { path: 'basketball/womens-college-basketball', teams: ['Texas Longhorns'],        college: true, group: 50 },
  cbase:   { path: 'baseball/college-baseball',            teams: ['Texas Longhorns'],        college: true },
}

for (const league of Object.values(LEAGUES)) {
  league.url = `${ESPN}/${league.path}/scoreboard`
}

function teamMatches(name, teamList) {
  if (!teamList) return true
  return teamList.some(t => name.toLowerCase().includes(t.toLowerCase()))
}

// ESPN returns scores as strings on scoreboards and as { value, displayValue }
// on team schedules, and logos as `logo` or a `logos` array.
function scoreOf(c) {
  const s = c?.score
  if (s == null) return null
  return typeof s === 'object' ? (s.displayValue ?? s.value ?? null) : s
}

function logoOf(team) {
  return team?.logo || team?.logos?.[0]?.href || null
}

function parseEvent(event) {
  const comp        = event.competitions?.[0]
  const competitors = comp?.competitors || []
  const home        = competitors.find(c => c.homeAway === 'home')
  const away        = competitors.find(c => c.homeAway === 'away')
  const status      = comp?.status?.type
  const side = c => c ? {
    name:   c.team?.shortDisplayName || c.team?.displayName,
    logo:   logoOf(c.team),
    score:  scoreOf(c),
    winner: c.winner,
  } : null
  return {
    id:        event.id,
    name:      event.name,
    shortName: event.shortName,
    date:      event.date,
    state:     status?.state,
    detail:    status?.shortDetail || status?.detail || status?.description,
    home:      side(home),
    away:      side(away),
  }
}

function fmt(d) {
  const y  = d.getFullYear()
  const m  = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}${m}${dd}`
}

function futureDateRange(daysAhead) {
  const start = new Date()
  const end   = new Date()
  end.setDate(end.getDate() + daysAhead)
  return `${fmt(start)}-${fmt(end)}`
}

function startOfToday() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

function isSameLocalDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

async function getJSON(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`ESPN ${res.status} for ${url}`)
  return res.json()
}

async function fetchEvents(url, dateParam) {
  const sep     = url.includes('?') ? '&' : '?'
  const fullUrl = dateParam ? `${url}${sep}dates=${dateParam}&limit=100` : `${url}${sep}limit=100`
  const data    = await getJSON(fullUrl)
  return data.events || []
}

function filterToMyTeams(events, teams) {
  if (!teams) return events
  return events.filter(e =>
    (e.competitions?.[0]?.competitors || []).some(c =>
      teamMatches(c.team.displayName, teams)
    )
  )
}

function getNextGamePerTeam(events, teams) {
  const cutoff   = startOfToday()
  const upcoming = events.filter(e => new Date(e.date) >= cutoff)
  const seen     = new Set()
  const result   = []

  for (const team of teams) {
    const next = upcoming
      .filter(e =>
        (e.competitions?.[0]?.competitors || []).some(c =>
          c.team.displayName.toLowerCase().includes(team.toLowerCase())
        )
      )
      .sort((a, b) => new Date(a.date) - new Date(b.date))[0]

    if (next && !seen.has(next.id)) {
      seen.add(next.id)
      result.push(next)
    }
  }

  return result
}

// ── College: resolve team names to ESPN ids, then read each team's schedule ──

const teamIndexCache = {}

async function getTeamIndex(path) {
  if (!teamIndexCache[path]) {
    teamIndexCache[path] = getJSON(`${ESPN}/${path}/teams?limit=1000`)
      .then(data => (data.sports?.[0]?.leagues?.[0]?.teams || []).map(t => t.team))
      .catch(e => { delete teamIndexCache[path]; throw e })
  }
  return teamIndexCache[path]
}

// Exact matches first, so "Indiana" means the Hoosiers and not Indiana State,
// and "Texas" means the Longhorns and not Texas Tech or North Texas.
function findTeam(index, name) {
  const n = name.trim().toLowerCase()
  const fields = t => [t.displayName, t.shortDisplayName, t.location, t.abbreviation, `${t.location} ${t.name}`]
  return (
    index.find(t => fields(t).some(f => f && f.toLowerCase() === n)) ||
    index.find(t => t.displayName?.toLowerCase().includes(n)) ||
    null
  )
}

async function fetchCollege(league) {
  const index  = await getTeamIndex(league.path)
  const ids    = [...new Set(league.teams.map(n => findTeam(index, n)?.id).filter(Boolean))]
  if (ids.length === 0) return { games: [], status: 'none' }

  const schedules = await Promise.all(ids.map(id =>
    getJSON(`${ESPN}/${league.path}/teams/${id}/schedule`)
      .then(d => d.events || [])
      .catch(() => [])
  ))

  const today  = new Date()
  const cutoff = startOfToday()
  const seen   = new Set()
  const todays = []
  const next   = []

  for (const events of schedules) {
    const sorted   = [...events].sort((a, b) => new Date(a.date) - new Date(b.date))
    const todayEv  = sorted.find(e => isSameLocalDay(new Date(e.date), today))
    const upcoming = sorted.find(e => new Date(e.date) >= cutoff && e.competitions?.[0]?.status?.type?.state !== 'post')
    if (todayEv && !seen.has(todayEv.id)) { seen.add(todayEv.id); todays.push(todayEv) }
    else if (upcoming && !seen.has(upcoming.id)) { seen.add(upcoming.id); next.push(upcoming) }
  }

  if (todays.length > 0) {
    // The schedule feed lags during games; use today's scoreboard for live scores when we can.
    try {
      const group  = league.group ? `&groups=${league.group}` : ''
      const board  = await getJSON(`${league.url}?dates=${fmt(today)}${group}&limit=400`)
      const byId   = new Map((board.events || []).map(e => [e.id, e]))
      const merged = todays.map(e => byId.get(e.id) || e)
      return { games: merged.map(parseEvent), status: 'today' }
    } catch {
      return { games: todays.map(parseEvent), status: 'today' }
    }
  }

  if (next.length > 0) return { games: next.map(parseEvent), status: 'upcoming' }
  return { games: [], status: 'none' }
}

export async function fetchLeague(key) {
  const base = LEAGUES[key]

  // Try to load teams from settings, fall back to hardcoded defaults
  let teams = base.teams
  try {
    const sportSettings = await getSetting('sports')
    if (sportSettings?.teams?.[key] && sportSettings.teams[key].length > 0) {
      teams = sportSettings.teams[key]
    }
  } catch { /* use defaults */ }

  const league = { ...base, teams }

  try {
    if (league.college && league.teams) return await fetchCollege(league)

    const todayEvents  = await fetchEvents(league.url)
    const myGamesToday = filterToMyTeams(todayEvents, league.teams)

    if (myGamesToday.length > 0) {
      return { games: myGamesToday.map(parseEvent), status: 'today' }
    }

    const lookahead    = league.soccer ? 45 : 14
    const futureEvents = await fetchEvents(league.url, futureDateRange(lookahead))
    const myFuture     = filterToMyTeams(futureEvents, league.teams)

    if (myFuture.length > 0) {
      const nextGames = league.teams
        ? getNextGamePerTeam(myFuture, league.teams)
        : myFuture.filter(e => new Date(e.date) >= new Date()).slice(0, 3)

      if (nextGames.length > 0) {
        return { games: nextGames.map(parseEvent), status: 'upcoming' }
      }
    }

    return { games: [], status: 'none' }

  } catch (e) {
    console.error(`fetchLeague error for ${key}:`, e)
    return { games: [], status: 'error' }
  }
}
