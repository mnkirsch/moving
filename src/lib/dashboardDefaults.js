// Shared by the dashboard and the settings page, so "Reset layout"
// puts back the same layout the dashboard starts with.
export const DEFAULT_LAYOUT = [
  { i: 'clock',    x: 0, y: 0,  w: 12, h: 2 },
  { i: 'weather',  x: 0, y: 4,  w: 6,  h: 4 },
  { i: 'home',     x: 6, y: 4,  w: 6,  h: 4 },
  { i: 'movein',   x: 0, y: 10, w: 6,  h: 4 },
  { i: 'links',    x: 6, y: 10, w: 6,  h: 4 },
  { i: 'sports',   x: 0, y: 16, w: 12, h: 4 },
  { i: 'calendar', x: 0, y: 22, w: 6,  h: 4 },
  { i: 'notes',    x: 6, y: 22, w: 6,  h: 4 },
  { i: 'doorbell', x: 6, y: 28, w: 6,  h: 4 },
]

export const WIDGET_KEYS = DEFAULT_LAYOUT.map(l => l.i)

// A saved layout from before a widget existed won't mention it.
// Keep the saved positions and add any missing widgets at their defaults.
export function mergeLayout(saved) {
  if (!Array.isArray(saved) || saved.length === 0) return DEFAULT_LAYOUT
  const known = saved.filter(l => WIDGET_KEYS.includes(l.i))
  const have  = new Set(known.map(l => l.i))
  return [...known, ...DEFAULT_LAYOUT.filter(l => !have.has(l.i))]
}

// Widgets are visible unless settings explicitly hide them.
export function isWidgetVisible(widgets, key) {
  return widgets?.[key]?.visible !== false
}
