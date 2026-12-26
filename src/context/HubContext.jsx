import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { HubContext } from './useHub'

// Keeps one realtime connection open for the whole app. Its status drives
// the Live dot in the nav, and new sticky notes raise the banner.
export function HubProvider({ children }) {
  const [syncState, setSyncState]       = useState('connecting')
  const [notification, setNotification] = useState(null)

  const clearNotification = useCallback(() => setNotification(null), [])

  useEffect(() => {
    const channel = supabase
      .channel('hub')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notes' }, payload => {
        setNotification(payload.new)
      })
      .subscribe(status => {
        if (status === 'SUBSCRIBED') setSyncState('live')
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setSyncState('error')
        else if (status === 'CLOSED') setSyncState('connecting')
      })
    return () => { supabase.removeChannel(channel) }
  }, [])

  return (
    <HubContext.Provider value={{ syncState, notification, clearNotification }}>
      {children}
    </HubContext.Provider>
  )
}
