import { Outlet } from 'react-router-dom'
import AppLink from '../components/AppLink'
import { Icon } from '../components/ui/Icons'
import { useAuth } from '../features/auth/AuthContext'
import { CURRENT_APP } from '../lib/apps'
import { LANDING_PATH } from '../lib/session'
import { useCart } from './CartContext'

export default function ShopLayout() {
    const { count } = useCart()
    const { user, portal } = useAuth()
    const isCustomer = user?.user_type === 'customer'
    // Ở cổng khách hàng (5174) giỏ hàng nằm bên cửa hàng (5173) nên chỉ hiện nút quay lại cửa hàng
    const inCustomerApp = CURRENT_APP === 'customer'

    return (
        <div className="min-h-screen">
            <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
                <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
                    <AppLink to="/" className="flex items-center gap-2 text-lg font-semibold">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-rose-500 text-white"><Icon name="store" className="h-5 w-5" /></span>
                        Cửa hàng
                    </AppLink>
                    <nav className="flex items-center gap-2 text-sm">
                        {inCustomerApp ? (
                            <AppLink to="/" className="btn-outline"><Icon name="arrowLeft" className="h-4 w-4" /> Về cửa hàng</AppLink>
                        ) : (
                            <AppLink to="/checkout" className="btn-outline"><Icon name="cart" className="h-4 w-4" /> Giỏ hàng ({count})</AppLink>
                        )}
                        {user ? (
                            <AppLink to={isCustomer ? '/account' : LANDING_PATH[portal]} className="btn">
                                <Icon name="user" className="h-4 w-4" /> {isCustomer ? 'Tài khoản' : 'Vào hệ thống'}
                            </AppLink>
                        ) : (
                            <>
                                <AppLink to="/account/login" className="btn">Đăng nhập</AppLink>
                                <AppLink to="/staff/login" className="hidden px-2 text-slate-500 hover:text-slate-900 sm:block">Nhân viên</AppLink>
                            </>
                        )}
                    </nav>
                </div>
            </header>
            <main className="mx-auto max-w-6xl p-4">
                <Outlet />
            </main>
        </div>
    )
}