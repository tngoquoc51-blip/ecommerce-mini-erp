import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../../lib/api'
import { appUrl } from '../../lib/apps'
import { clearSession, LOGIN_PATH, saveSession, savedPortal, TOKEN_KEY } from '../../lib/session'
import type { LoginResponse, Portal, User } from '../../types'

export interface RegisterInput {
  name: string
  email: string
  phone: string
  password: string
  password_confirmation: string
}

interface AuthState {
  user: User | null
  portal: Portal
  loading: boolean
  login: (portal: Portal, email: string, password: string, remember: boolean) => Promise<User>
  register: (input: RegisterInput) => Promise<User>
  logout: () => Promise<void>
  /** Cập nhật lại thông tin người dùng từ server (sau khi sửa hồ sơ…). */
  setUser: (u: User) => void
  /** Chỉ để ẩn/hiện giao diện; backend mới là nơi kiểm quyền thật. Admin toàn chuỗi luôn đúng. */
  hasRole: (...roles: string[]) => boolean
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [portal, setPortal] = useState<Portal>(savedPortal)
  const [loading, setLoading] = useState<boolean>(!!localStorage.getItem(TOKEN_KEY))

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    api
        .get<User>('/auth/me')
        .then((r) => setUser(r.data))
        .catch(() => clearSession())
        .finally(() => setLoading(false))
  }, [])

  const applySession = useCallback((data: LoginResponse) => {
    saveSession(data.token, data.portal)
    setPortal(data.portal)
    setUser(data.user)
    return data.user
  }, [])

  const login = useCallback(
      async (p: Portal, email: string, password: string, remember: boolean) => {
        const { data } = await api.post<LoginResponse>('/auth/login', { portal: p, email, password, remember })
        return applySession(data)
      },
      [applySession],
  )

  const register = useCallback(
      async (input: RegisterInput) => {
        const { data } = await api.post<LoginResponse>('/auth/register', input)
        return applySession(data)
      },
      [applySession],
  )

  const logout = useCallback(async () => {
    const p = savedPortal()
    try {
      await api.post('/auth/logout')
    } catch {
      /* token có thể đã hết hạn – vẫn đăng xuất phía trình duyệt */
    } finally {
      clearSession()
      setUser(null)
      window.location.assign(appUrl(LOGIN_PATH[p]))
    }
  }, [])

  const hasRole = useCallback(
      (...roles: string[]) =>
          !!user?.assignments.some((a) => (a.role === 'admin' && a.branch_id === null) || roles.includes(a.role)),
      [user],
  )

  const value = useMemo(
      () => ({ user, portal, loading, login, register, logout, setUser, hasRole }),
      [user, portal, loading, login, register, logout, hasRole],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth phải nằm trong AuthProvider')
  return ctx
}