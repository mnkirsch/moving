// ─────────────────────────────────────────
// Home Assistant API
// The HA URL lives in Supabase settings so every screen shares it.
// The access token is kept only on this device (localStorage), because
// anyone who can open the site can read the shared settings table.
// Until both are set, mock data is returned.
// ─────────────────────────────────────────

import { getSetting, updateSetting } from './settings'

const TOKEN_KEY = 'ha-token'

let HA_URL   = import.meta.env.VITE_HA_URL   || ''
let HA_TOKEN = import.meta.env.VITE_HA_TOKEN || ''
let READY    = !!(HA_URL && HA_TOKEN)
let configPromise = null

function readLocalToken() {
  try { return localStorage.getItem(TOKEN_KEY) || '' } catch { return '' }
}

// Loads once; every API call waits for it, so nothing runs on mock data
// just because the settings hadn't arrived yet.
export function loadHAConfig() {
  if (!configPromise) {
    configPromise = (async () => {
      try {
        const config = await getSetting('ha')
        const token  = readLocalToken() || config?.token || ''  // config.token: older saves
        if (config?.url && token) {
          HA_URL   = config.url.replace(/\/+$/, '')
          HA_TOKEN = token
          READY    = true
        }
      } catch { /* use .env fallback */ }
    })()
  }
  return configPromise
}

export async function getHAConfig() {
  const config = (await getSetting('ha')) || {}
  return { url: config.url || '', token: readLocalToken() || config.token || '' }
}

// Saves the URL for everyone and the token on this device only. Saving also
// clears any token an older version stored in Supabase.
export async function saveHAConfig({ url, token }) {
  try { localStorage.setItem(TOKEN_KEY, token || '') } catch { /* private mode */ }
  await updateSetting('ha', { url: (url || '').replace(/\/+$/, '') })
}

// ── Mock state ──
const MOCK_STATE = {
  climate: {
    current:  72,
    target:   70,
    mode:     'cool',
    humidity: 45,
  },
  rooms: [
    {
      id:      'living_room',
      label:   'Living Room',
      lights: [
        { id: 'light.living_room_main',  label: 'Main',    on: true,  brightness: 80 },
        { id: 'light.living_room_lamp',  label: 'Lamp',    on: false, brightness: 60 },
      ],
      plugs: [
        { id: 'switch.tv_plug',          label: 'TV',      on: true  },
      ],
    },
    {
      id:      'dining_kitchen',
      label:   'Dining / Kitchen',
      lights: [
        { id: 'light.dining_main',       label: 'Dining',  on: true,  brightness: 100 },
        { id: 'light.kitchen_main',      label: 'Kitchen', on: true,  brightness: 90  },
        { id: 'light.kitchen_under',     label: 'Under cabinet', on: false, brightness: 50 },
      ],
      plugs: [],
    },
    {
      id:      'primary_bedroom',
      label:   'Primary Bedroom',
      lights: [
        { id: 'light.bedroom_main',      label: 'Main',    on: false, brightness: 50 },
        { id: 'light.bedroom_lamp_left', label: 'Left lamp', on: false, brightness: 30 },
        { id: 'light.bedroom_lamp_right',label: 'Right lamp', on: false, brightness: 30 },
      ],
      plugs: [],
    },
    {
      id:      'guest_bedroom',
      label:   'Guest Bedroom',
      lights: [
        { id: 'light.guest_main',        label: 'Main',    on: false, brightness: 50 },
      ],
      plugs: [],
    },
    {
      id:      'garage',
      label:   'Garage',
      lights: [
        { id: 'light.garage_main',       label: 'Main',    on: false, brightness: 100 },
      ],
      plugs: [
        { id: 'switch.garage_door',      label: 'Garage door', on: false },
      ],
    },
    {
      id:      'backyard',
      label:   'Backyard',
      lights: [
        { id: 'light.backyard_main',     label: 'Patio',   on: false, brightness: 100 },
      ],
      plugs: [],
    },
  ],
  scenes: [
    { id: 'scene.good_morning', label: 'Good Morning', icon: '🌅' },
    { id: 'scene.good_night',   label: 'Good Night',   icon: '🌙' },
    { id: 'scene.movie',        label: 'Movie Mode',   icon: '🎬' },
    { id: 'scene.dinner',       label: 'Dinner',       icon: '🍽️' },
    { id: 'scene.away',         label: 'Away',         icon: '🔒' },
  ],
}

// ── API helpers ──
async function haGet(path) {
  const res = await fetch(`${HA_URL}/api/${path}`, {
    headers: { Authorization: `Bearer ${HA_TOKEN}` }
  })
  if (!res.ok) throw new Error(`Home Assistant ${res.status} for ${path}`)
  return res.json()
}

async function haPost(path, body) {
  const res = await fetch(`${HA_URL}/api/${path}`, {
    method:  'POST',
    headers: {
      Authorization:  `Bearer ${HA_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`Home Assistant ${res.status} for ${path}`)
  return res.json()
}

// ── Public API ──
export function isReady() { return READY }

export function getRooms()  { return MOCK_STATE.rooms }

// Rooms with live on/off and brightness from HA. Devices HA doesn't know
// are marked `missing`, which shows which entity ids need fixing on site.
export async function getLiveRooms() {
  await loadHAConfig()
  if (!READY) return MOCK_STATE.rooms
  const states = await haGet('states')
  const byId   = new Map(states.map(s => [s.entity_id, s]))
  const device = d => {
    const st = byId.get(d.id)
    if (!st) return { ...d, on: false, missing: true }
    const b = st.attributes?.brightness
    return {
      ...d,
      on:          st.state === 'on',
      unavailable: st.state === 'unavailable',
      brightness:  b != null ? Math.round(b / 255 * 100) : d.brightness,
    }
  }
  return MOCK_STATE.rooms.map(r => ({ ...r, lights: r.lights.map(device), plugs: r.plugs.map(device) }))
}
export function getScenes() { return MOCK_STATE.scenes }

export async function getClimate() {
  await loadHAConfig()
  if (!READY) return MOCK_STATE.climate
  try {
    const state = await haGet('states/climate.ecobee')
    return {
      current:  parseFloat(state.attributes.current_temperature),
      target:   parseFloat(state.attributes.temperature),
      mode:     state.state,
      humidity: parseFloat(state.attributes.current_humidity),
    }
  } catch { return MOCK_STATE.climate }
}

export async function setClimateTemp(temp) {
  await loadHAConfig()
  if (!READY) return
  await haPost('services/climate/set_temperature', {
    entity_id:   'climate.ecobee',
    temperature: temp,
  })
}

export async function setClimateMode(mode) {
  await loadHAConfig()
  if (!READY) return
  await haPost('services/climate/set_hvac_mode', {
    entity_id: 'climate.ecobee',
    hvac_mode: mode,
  })
}

export async function toggleLight(entityId, on, brightness) {
  await loadHAConfig()
  if (!READY) return
  const service = on ? 'turn_on' : 'turn_off'
  const body    = { entity_id: entityId }
  if (on && brightness !== undefined) body.brightness_pct = brightness
  await haPost(`services/light/${service}`, body)
}

export async function setBrightness(entityId, brightness) {
  await loadHAConfig()
  if (!READY) return
  await haPost('services/light/turn_on', {
    entity_id:      entityId,
    brightness_pct: brightness,
  })
}

export async function togglePlug(entityId, on) {
  await loadHAConfig()
  if (!READY) return
  await haPost(`services/switch/${on ? 'turn_on' : 'turn_off'}`, {
    entity_id: entityId,
  })
}

export async function triggerScene(sceneId) {
  await loadHAConfig()
  if (!READY) return
  await haPost('services/scene/turn_on', {
    entity_id: sceneId,
  })
}
