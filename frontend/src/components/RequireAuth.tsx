import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import Go from './Go'
import { useAuth } from '../features/auth/AuthContext'
import { LANDING_PATH, LOGIN_PATH, savedPortal } from '../lib/session'
import { Icon } from './ui/Icons'

interface Props {
  /** staff: khu vực /app (nhân viên + quản trị). customer: khu vực /account. */
  area: 'staff' | 'customer'
  /** Nếu có: chỉ các vai trò này (admin luôn được) mới vào được trang. */
  roles?: string[]
  children: ReactNode
}

export default function RequireAuth({ area, roles, children }: Props) {
  const { user, loading, hasRole, portal } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
          <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" />
          Đang tải…
        </div>
    )
  }

  if (!user) {
    const to = area === 'customer' ? LOGIN_PATH.customer : LOGIN_PATH[savedPortal() === 'customer' ? 'staff' : savedPortal()]
    return <Navigate to={to} replace state={{ from: location.pathname }} />
  }

  // Đăng nhập nhầm khu vực (khách vào /app hoặc nhân viên vào /account)
  const isCustomer = user.user_type === 'customer'
  if (area === 'staff' && isCustomer) return <Go to={LANDING_PATH.customer} />
  if (area === 'customer' && !isCustomer) return <Go to={LANDING_PATH[portal]} />

  if (roles && !hasRole(...roles)) {
    return (
        <div className="mx-auto mt-16 max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600">
          <Icon name="lock" className="h-6 w-6" />
        </span>
          <h1 className="mt-4 text-lg font-semibold">Bạn không có quyền truy cập</h1>
          <p className="mt-1 text-sm text-slate-500">Chức năng này dành cho vai trò khác. Liên hệ quản trị viên nếu bạn cần được cấp quyền.</p>
          <Link to="/app" className="btn mt-5">Về trang chính</Link>
        </div>
    )
  }

  return <>{children}</>
}