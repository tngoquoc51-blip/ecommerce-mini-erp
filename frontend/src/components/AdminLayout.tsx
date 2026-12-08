import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import AppLink from './AppLink'
import { useAuth } from '../features/auth/AuthContext'
import { roleLabel } from '../lib/roles'
import NotificationBell from './NotificationBell'
import { Icon, type IconName } from './ui/Icons'

interface NavItem {
  to: string
  label: string
  icon: IconName
  roles: string[] // rỗng = mọi nhân viên
  end?: boolean
}

interface NavGroup {
  title: string
  items: NavItem[]
}

// Menu hiển thị theo vai trò (khớp phân quyền ở backend/routes/api.php)
const NAV: NavGroup[] = [
  {
    title: 'Vận hành',
    items: [
      { to: '/app', label: 'Tổng quan', icon: 'chart', roles: ['owner', 'branch_manager', 'accountant'], end: true },
      { to: '/app/pos', label: 'Bán hàng (POS)', icon: 'cart', roles: ['cashier', 'branch_manager', 'owner'] },
      { to: '/app/vouchers', label: 'Khuyến mãi & Voucher', icon: 'check', roles: ['branch_manager', 'owner'] },
      { to: '/app/orders', label: 'Đơn hàng', icon: 'truck', roles: ['sales_online', 'branch_manager', 'owner', 'cashier'] },
    ],
  },
  {
    title: 'Hàng hóa & Kho',
    items: [
      { to: '/app/products', label: 'Sản phẩm', icon: 'box', roles: [] },
      { to: '/app/inventory', label: 'Tồn kho', icon: 'store', roles: ['warehouse', 'branch_manager', 'owner', 'purchaser', 'accountant', 'cashier'] },
      { to: '/app/purchase-orders', label: 'Mua hàng', icon: 'cart', roles: ['purchaser', 'warehouse', 'branch_manager', 'owner', 'accountant'] },
    ],
  },
  {
    title: 'Quản trị',
    items: [
      { to: '/app/users', label: 'Người dùng & phân quyền', icon: 'users', roles: ['owner'] },
      { to: '/app/security', label: 'Bảo mật & nhật ký', icon: 'shield', roles: ['owner'] },
    ],
  },
]

export default function AdminLayout() {
  const { user, portal, logout, hasRole } = useAuth()
  const location = useLocation()
  const [drawer, setDrawer] = useState(false)
  const [menu, setMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => setDrawer(false), [location.pathname])

  useEffect(() => {
    if (!menu) return
    const onDown = (e: MouseEvent) => menuRef.current && !menuRef.current.contains(e.target as Node) && setMenu(false)
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [menu])

  const accent = portal === 'admin' ? 'bg-indigo-500' : 'bg-emerald-500'
  const sidebarBg = portal === 'admin' ? 'from-slate-950 to-indigo-950' : 'from-slate-950 to-emerald-950'
  const primaryRole = user?.assignments[0]?.role
  const initials = (user?.name ?? '?').split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase()

  const groups = NAV.map((g) => ({
    ...g,
    items: g.items.filter((n) => n.roles.length === 0 || hasRole(...n.roles)),
  })).filter((g) => g.items.length > 0)

  const sidebar = (
      <div className={`flex h-full w-64 flex-col bg-gradient-to-b ${sidebarBg} text-slate-300`}>
        <div className="flex items-center gap-3 px-5 py-5">
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl text-white ${accent}`}>
          <Icon name={portal === 'admin' ? 'shield' : 'store'} className="h-5 w-5" />
        </span>
          <div>
            <p className="text-sm font-semibold leading-tight text-white">Mini ERP</p>
            <p className="text-[11px] text-slate-400">{portal === 'admin' ? 'Quản trị' : 'Nhân viên'}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
          {groups.map((g) => (
              <div key={g.title}>
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{g.title}</p>
                <div className="space-y-0.5">
                  {g.items.map((n) => (
                      <NavLink
                          key={n.to}
                          to={n.to}
                          end={n.end}
                          className={({ isActive }) =>
                              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${isActive ? 'bg-white/10 font-medium text-white' : 'hover:bg-white/5 hover:text-white'}`
                          }
                      >
                        <Icon name={n.icon} className="h-5 w-5" />
                        {n.label}
                      </NavLink>
                  ))}
                </div>
              </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          <AppLink to="/" className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-400 hover:bg-white/5 hover:text-white">
            <Icon name="arrowLeft" className="h-4 w-4" /> Xem trang cửa hàng
          </AppLink>
        </div>
      </div>
  )

  return (
      <div className="flex min-h-screen bg-slate-50">
        <aside className="sticky top-0 hidden h-screen shrink-0 lg:block">{sidebar}</aside>

        {drawer && (
            <div className="fixed inset-0 z-40 lg:hidden">
              <div className="fade-in absolute inset-0 bg-slate-950/50" onClick={() => setDrawer(false)} />
              <div className="relative h-full w-64">{sidebar}</div>
            </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur">
            <button className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setDrawer(true)} aria-label="Mở menu">
              <Icon name="menu" className="h-6 w-6" />
            </button>
            <div className="hidden text-sm text-slate-500 lg:block">
              {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
            </div>

            <div className="flex items-center gap-2">
              <NotificationBell />
              <div className="relative" ref={menuRef}>
                <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2.5 rounded-xl py-1 pl-1 pr-3 transition hover:bg-slate-100">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold text-white ${accent}`}>{initials}</span>
                  <span className="hidden text-left sm:block">
                  <span className="block text-sm font-medium leading-tight text-slate-900">{user?.name}</span>
                  <span className="block text-xs text-slate-500">{primaryRole ? roleLabel(primaryRole) : ''}</span>
                </span>
                </button>
                {menu && (
                    <div className="pop-in absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1 shadow-xl">
                      <div className="border-b border-slate-100 px-4 py-3">
                        <p className="truncate text-sm font-medium">{user?.name}</p>
                        <p className="truncate text-xs text-slate-500">{user?.email}</p>
                      </div>
                      <Link to="/app/profile" onClick={() => setMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50">
                        <Icon name="user" className="h-5 w-5" /> Hồ sơ & bảo mật
                      </Link>
                      <button onClick={() => logout()} className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50">
                        <Icon name="logout" className="h-5 w-5" /> Đăng xuất
                      </button>
                    </div>
                )}
              </div>
            </div>
          </header>

          <main className="flex-1 p-4 lg:p-6">
            <Outlet />
          </main>
        </div>
      </div>
  )
}