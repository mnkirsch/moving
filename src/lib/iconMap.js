// Open-Meteo weather codes to an icon and a label.
export function weatherInfo(code, isDay = true) {
  if (code === 0)  return { label: 'Clear',         icon: isDay ? 'sun' : 'moon' }
  if (code <= 2)   return { label: 'Partly cloudy', icon: 'partly' }
  if (code === 3)  return { label: 'Overcast',      icon: 'cloud' }
  if (code <= 49)  return { label: 'Foggy',         icon: 'fog' }
  if (code <= 59)  return { label: 'Drizzle',       icon: 'drizzle' }
  if (code <= 69)  return { label: 'Rain',          icon: 'rain' }
  if (code <= 79)  return { label: 'Snow',          icon: 'snow' }
  if (code <= 82)  return { label: 'Showers',       icon: 'rain' }
  if (code <= 86)  return { label: 'Snow showers',  icon: 'snow' }
  if (code <= 99)  return { label: 'Thunderstorm',  icon: 'storm' }
  return { label: 'Unknown', icon: 'cloud' }
}

// Scene ids to icons, so scenes keep a consistent look.
const SCENE_ICONS = {
  'scene.good_morning': 'sunrise',
  'scene.good_night':   'moon',
  'scene.movie':        'film',
  'scene.dinner':       'dinner',
  'scene.away':         'shield',
}
export function sceneIcon(id) {
  return SCENE_ICONS[id] || 'bulb'
}
