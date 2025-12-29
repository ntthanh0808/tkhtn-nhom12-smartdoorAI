import { createContext, useContext } from 'react'
import type { AccessLogEntry, Door, FaceProfile } from '../types'

export type AppDataContextValue = {
  faces: FaceProfile[]
  setFaces: React.Dispatch<React.SetStateAction<FaceProfile[]>>
  refreshFaces: () => Promise<boolean>
  accessLog: AccessLogEntry[]
  addAccessLogEntry: (entry: AccessLogEntry) => void
  doors: Door[]
  mainDoor: Door
  
  // --- Auth ---
  isLoggedIn: boolean
  login: (user: string, pass: string) => boolean
  logout: () => void
}

export const AppDataContext = createContext<AppDataContextValue | undefined>(undefined)

export const useAppData = () => {
  const context = useContext(AppDataContext)
  if (!context) {
    throw new Error('useAppData must be used within AppDataContext provider')
  }
  return context
}
