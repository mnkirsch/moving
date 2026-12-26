// Shared by the dashboard and the settings page, so "Reset layout"
// puts back the same layout the dashboard starts with.
export const DEFAULT_LAYOUT = [
  { i: 'clock',    x: 0, y: 0,  w: 12, h: 3 },
  { i: 'weather',  x: 0, y: 3,  w: 7,  h: 5 },
  { i: 'home',     x: 7, y: 3,  w: 5,  h: 5 },
  { i: 'sports',   x: 0, y: 8,  w: 7,  h: 5 },
  { i: 'calendar', x: 7, y: 8,  w: 5,  h: 5 },
  { i: 'notes',    x: 0, y: 13, w: 5,  h: 6 },
  { i: 'doorbell', x: 5, y: 13, w: 4,  h: 6 },
  { i: 'links',    x: 9, y: 13, w: 3,  h: 6 },
]

export const WIDGET_KEYS = DEFAULT_LAYOUT.map(l => l.i)

// Bumped when the grid's row height or the widget set changes enough that
// an older saved layout would look wrong. Older saves fall back to the default.
export const LAYOUT_VERSION = 2

export function layoutSetting(layout) {
  return { version: LAYOUT_VERSION, layout: layout.map(({ i, x, y, w, h }) => ({ i, x, y, w, h })) }
}

// Reads the saved 'dashboard_layout' setting value.
export function savedLayout(value) {
  if (!value || value.version !== LAYOUT_VERSION) return DEFAULT_LAYOUT
  return mergeLayout(value.layout)
}

// A saved layout from before a widget existed won't mention it, and an
// older one may still list widgets that are gone (like the move-in tracker).
// Keep the saved positions of known widgets and add any missing ones.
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

// Heights (in grid rows) each widget needs when it gets a full-width column.
const STACK_HEIGHT = { clock: 4, weather: 6, home: 7, sports: 6, calendar: 5, notes: 7, doorbell: 7, links: 5 }

// On a phone-width screen the grid becomes one column, in reading order.
export function stackLayout(layout) {
  let y = 0
  return [...layout]
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map(l => {
      const h = Math.max(l.h, STACK_HEIGHT[l.i] || 0)
      const item = { ...l, x: 0, w: 1, y, h, static: true }
      y += h
      return item
    })
}
