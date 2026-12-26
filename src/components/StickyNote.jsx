import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { getSetting } from '../lib/settings'
import Widget, { Empty } from './ui/Widget'
import Icon from './ui/Icon'

export default function StickyNote() {
  const [notes,   setNotes]   = useState([])
  const [message, setMessage] = useState('')
  const [author,  setAuthor]  = useState('Marc')
  const [names,   setNames]   = useState(['Marc', 'Shelby'])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Load author name from settings
    getSetting('general').then(v => {
      const p1 = v?.names?.person1
      const p2 = v?.names?.person2
      if (p1 || p2) setNames([p1 || 'Marc', p2 || 'Shelby'])
      if (p1) setAuthor(p1)
    })

    // Load recent notes
    async function load() {
      const { data } = await supabase
        .from('notes')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5)
      if (data) setNotes(data)
      setLoading(false)
    }
    load()

    // Realtime subscription
    const channel = supabase
      .channel('notes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notes' }, () => load())
      .subscribe()

    return () => supabase.removeChannel(channel)
  }, [])

  async function sendNote() {
    const msg = message.trim()
    if (!msg) return
    await supabase.from('notes').insert({ message: msg, author })
    setMessage('')
  }

  async function deleteNote(id) {
    await supabase.from('notes').delete().eq('id', id)
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendNote()
    }
  }

  function formatTime(ts) {
    const d = new Date(ts)
    const now = new Date()
    const diffMs = now - d
    const diffMins = Math.floor(diffMs / 60000)
    if (diffMins < 1)  return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  return (
    <Widget icon="note" title="Notes" className="notes">
      <div className="note-list">
        {loading && <Empty>Loading…</Empty>}
        {!loading && notes.length === 0 && <Empty>No notes yet. Leave one below.</Empty>}
        {notes.map(note => (
          <div key={note.id} className={`note-item author-${names.indexOf(note.author) === 1 ? 'b' : 'a'}`}>
            <div className="note-message">{note.message}</div>
            <div className="note-meta">
              <span className="note-author">{note.author}</span>
              <span>{formatTime(note.created_at)}</span>
              <button className="icon-btn note-delete" onClick={() => deleteNote(note.id)} aria-label="Delete note">
                <Icon name="close" size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="note-compose">
        <select
          className="note-author-select"
          value={author}
          onChange={e => setAuthor(e.target.value)}
          aria-label="Note from"
        >
          {names.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
        <input
          className="input note-input"
          placeholder="Leave a note…"
          value={message}
          onChange={e => setMessage(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button className="btn btn-primary btn-icon" onClick={sendNote} aria-label="Send note">
          <Icon name="send" size={16} />
        </button>
      </div>
    </Widget>
  )
}
