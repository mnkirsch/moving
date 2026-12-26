import { createContext, useContext } from 'react'

export const HubContext = createContext(null)

export function useHub() {
  return useContext(HubContext)
}
