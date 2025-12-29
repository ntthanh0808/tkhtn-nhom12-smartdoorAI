import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import './App.css'
import { AppDataContext } from './context/AppDataContext'
import { doors, initialFaces } from './data'
import FacesPage from './pages/FacesPage'
import HistoryPage from './pages/HistoryPage'
import LoginPage from './pages/LoginPage'
import UnlockPage from './pages/UnlockPage'
import type { AccessLogEntry, FaceProfile } from './types'
import { createId } from './utils'

// Protected Route Component
const ProtectedRoute = ({ children, isLoggedIn }: { children: ReactNode, isLoggedIn: boolean }) => {
  if (!isLoggedIn) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

function App() {
  const [faces, setFaces] = useState<FaceProfile[]>(initialFaces)
  const [accessLog, setAccessLog] = useState<AccessLogEntry[]>([])
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const mainDoor = doors[0]

  const addAccessLogEntry = useCallback((entry: AccessLogEntry) => {
    setAccessLog((prev) => [entry, ...prev])
  }, [])

  // Auth functions
  const login = useCallback((user: string, pass: string): boolean => {
    if (user === 'admin' && pass === 'admin') {
      setIsLoggedIn(true)
      return true
    }
    return false
  }, [])

  const logout = useCallback(() => {
    setIsLoggedIn(false)
  }, [])

  const fetchFaces = useCallback(async (): Promise<boolean> => {
    try {
      const host = import.meta.env.HOST || import.meta.env.VITE_HOST || ''
      const facesUrl = `${host}/faces`
      const response = await fetch(facesUrl, {
        method: 'GET',
      })

      if (!response.ok) {
        console.error(`Faces API error: ${response.status}`)
        return false
      }

      const data: string[][] = await response.json()
      const faceMap = new Map<string, FaceProfile>()

      if (Array.isArray(data)) {
        data.forEach((item) => {
          if (Array.isArray(item) && item.length >= 2) {
            const [id, name, role, note] = item
            const trimmedName = typeof name === 'string' ? name.trim() : ''
            const trimmedId = typeof id === 'string' ? id.trim() : ''

            if (trimmedName) {
              const mapKey = trimmedId || trimmedName

              if (!faceMap.has(mapKey)) {
                faceMap.set(mapKey, {
                  id: trimmedId || createId('face'),
                  name: trimmedName,
                  role: (role && typeof role === 'string' && role.trim()) || 'Nhân viên',
                  note: (note && typeof note === 'string' && note.trim()) || undefined,
                  createdAt: new Date().toISOString(),
                })
              }
            }
          }
        })
      }

      const fetchedFaces = Array.from(faceMap.values())

      if (fetchedFaces.length > 0) {
        setFaces(fetchedFaces)
      }

      return true
    } catch (error) {
      console.error('Lỗi khi tải danh sách khuôn mặt:', error)
      return false
    }
  }, [setFaces])

  useEffect(() => {
    fetchFaces()
  }, [fetchFaces])

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const host = import.meta.env.HOST || import.meta.env.VITE_HOST || ''
        const historyUrl = `${host}/history`
        const response = await fetch(historyUrl, {
          method: 'GET',
        })

        if (!response.ok) {
          console.error(`History API error: ${response.status}`)
          return
        }

        const data: string[][] = await response.json()
        const accessLogEntries: AccessLogEntry[] = []

        if (Array.isArray(data)) {
          data.forEach((item) => {
            if (Array.isArray(item) && item.length >= 2) {
              const [faceName, time] = item

              if (faceName && typeof faceName === 'string' && time && typeof time === 'string') {
                accessLogEntries.push({
                  id: createId('log'),
                  time: time.trim(),
                  doorName: mainDoor.name,
                  faceName: faceName.trim(),
                  message: `Mở cửa cho ${faceName.trim()} tại ${mainDoor.name}`,
                })
              }
            }
          })
        }

        if (accessLogEntries.length > 0) {
          setAccessLog(accessLogEntries)
        }
      } catch (error) {
        console.error('Lỗi khi tải nhật ký truy cập:', error)
      }
    }

    fetchHistory()
  }, [mainDoor.name])

  const providerValue = useMemo(
    () => ({
      faces,
      setFaces,
      refreshFaces: fetchFaces,
      accessLog,
      addAccessLogEntry,
      doors,
      mainDoor,
      isLoggedIn,
      login,
      logout,
    }),
    [faces, accessLog, addAccessLogEntry, mainDoor, fetchFaces, isLoggedIn, login, logout],
  )

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `app__nav-link${isActive ? ' app__nav-link--active' : ''}`

  return (
    <BrowserRouter>
      <AppDataContext.Provider value={providerValue}>
        <div className="app">
          <header className="app__header">
            <div className="app__badge">Face Secure</div>
            <h1>Hệ thống mở khoá bằng gương mặt</h1>
            <p>
              Quản lý truy cập theo thời gian thực, cho phép mở khoá theo khuôn mặt đã đăng ký và
              mở rộng danh sách trong vài giây.
            </p>
            <nav className="app__nav">
              <NavLink to="/" end className={navLinkClass}>
                Mở cửa
              </NavLink>
              <NavLink to="/faces" className={navLinkClass}>
                Khuôn mặt
              </NavLink>
              <NavLink to="/history" className={navLinkClass}>
                Nhật ký
              </NavLink>
              {isLoggedIn ? (
                <button onClick={logout} className="app__nav-link" style={{ background: 'none', border: 'none', cursor: 'pointer', marginLeft: 'auto' }}>
                  Đăng xuất
                </button>
              ) : (
                <NavLink to="/login" className={navLinkClass} style={{ marginLeft: 'auto' }}>
                  Đăng nhập
                </NavLink>
              )}
            </nav>
          </header>

          <main className="app__content">
            <Routes>
              <Route path="/" element={<UnlockPage />} />
              <Route 
                path="/login" 
                element={isLoggedIn ? <Navigate to="/faces" replace /> : <LoginPage />} 
              />
              <Route 
                path="/faces" 
                element={<ProtectedRoute isLoggedIn={isLoggedIn}><FacesPage /></ProtectedRoute>} 
              />
              <Route 
                path="/history" 
                element={<ProtectedRoute isLoggedIn={isLoggedIn}><HistoryPage /></ProtectedRoute>} 
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </AppDataContext.Provider>
    </BrowserRouter>
  )
}

export default App

