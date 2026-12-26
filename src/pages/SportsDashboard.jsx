import { useState, useEffect, useCallback } from 'react'
import { fetchLeague } from '../lib/sports'
import Icon from '../components/ui/Icon'

const LEAGUE_LABELS = {
  nfl:     'NFL',
  nba:     'NBA',
  nhl:     'NHL',
  mlb:     'MLB',
  epl:     'Premier League',
  league2: 'League Two',
  f1:      'Formula 1',
  cfb:     'College Football',
  cbb:     'College Basketball',
  wcbb:    "Women's Basketball",
  cbase:   'College Baseball',
}

function GameRow({ game }) {
  const isLive = game.state === 'in'
  const isDone = game.state === 'post'

  return (
    <div className="sport-game">
      <div className="sport-game-teams">
        {game.away && (
          <div className={`sport-team ${isDone && game.away.winner ? 'winner' : ''}`}>
            {game.away.logo && <img src={game.away.logo} alt="" className="sport-logo" />}
            <span className="sport-team-name">{game.away.name}</span>
            {(isLive || isDone) && <span className="sport-score">{game.away.score}</span>}
          </div>
        )}
        {game.home && (
          <div className={`sport-team ${isDone && game.home.winner ? 'winner' : ''}`}>
            {game.home.logo && <img src={game.home.logo} alt="" className="sport-logo" />}
            <span className="sport-team-name">{game.home.name}</span>
            {(isLive || isDone) && <span className="sport-score">{game.home.score}</span>}
          </div>
        )}
      </div>
      <div className={`sport-game-status ${isLive ? 'live' : ''}`}>
        {isLive && <span className="live-dot" />}
        {game.detail}
      </div>
    </div>
  )
}

function SportWidget({ leagueKey, onHide }) {
  const [result, setResult] = useState({ games: [], status: 'loading' })

  const load = useCallback(() => {
    return fetchLeague(leagueKey).then(setResult)
  }, [leagueKey])

  useEffect(() => {
    let cancelled = false
    const run = () => fetchLeague(leagueKey).then(data => { if (!cancelled) setResult(data) })
    run()
    const t = setInterval(run, 5 * 60 * 1000)
    return () => { cancelled = true; clearInterval(t) }
  }, [leagueKey])

  const { games, status } = result

  function bodyContent() {
    if (status === 'loading') return <div className="empty">Loading…</div>
    if (status === 'error')   return <div className="empty">Unavailable right now</div>
    if (status === 'none')    return <div className="empty">Off-season</div>
    if (games.length === 0)   return <div className="empty">No games today</div>
    return (
      <>
        {status === 'upcoming' && (
          <div className="sport-next-label">Next game</div>
        )}
        {games.map(g => <GameRow key={g.id} game={g} />)}
      </>
    )
  }

  return (
    <section className="widget sport-widget">
      <div className="widget-header">
        <div className="widget-title">{LEAGUE_LABELS[leagueKey]}</div>
        <div className="widget-action">
          <button className="icon-btn" onClick={load} title="Refresh" aria-label="Refresh"><Icon name="refresh" size={15} /></button>
          <button className="icon-btn" onClick={() => onHide(leagueKey)} title="Hide" aria-label="Hide"><Icon name="close" size={15} /></button>
        </div>
      </div>
      <div className="widget-body sport-widget-body">
        {bodyContent()}
      </div>
    </section>
  )
}

const HIDDEN_KEY = 'sports-hidden'

function readHidden() {
  try { return JSON.parse(localStorage.getItem(HIDDEN_KEY)) || [] } catch { return [] }
}

// One card per league in a responsive grid. Leagues you hide stay hidden
// on this screen and can be brought back from the header.
export default function SportsDashboard() {
  const [hidden, setHidden] = useState(readHidden)

  function save(next) {
    setHidden(next)
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(next))
  }

  const visibleKeys = Object.keys(LEAGUE_LABELS).filter(k => !hidden.includes(k))

  return (
    <div className="page-wrap">
      <header className="page-header">
        <div>
          <h1 className="page-title">Sports</h1>
          <p className="page-sub">Today's games and what's next for your teams.</p>
        </div>
        {hidden.length > 0 && (
          <div className="pill-row">
            {hidden.map(key => (
              <button key={key} className="pill" onClick={() => save(hidden.filter(k => k !== key))}>
                <Icon name="plus" size={13} /> {LEAGUE_LABELS[key]}
              </button>
            ))}
            <button className="btn btn-ghost btn-sm" onClick={() => save([])}>Show all</button>
          </div>
        )}
      </header>
      <div className="sports-grid">
        {visibleKeys.map(key => (
          <SportWidget key={key} leagueKey={key} onHide={k => save([...hidden, k])} />
        ))}
      </div>
    </div>
  )
}
