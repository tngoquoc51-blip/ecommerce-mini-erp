import type { Portal } from '../types'
import { CURRENT_APP } from './apps'

export const TOKEN_KEY = 'erp_token'
export const PORTAL_KEY = 'erp_portal'

/** Mỗi cổng có trang đăng nhập riêng. */
export const LOGIN_PATH: Record<Portal, string> = {
    admin: '/admin/login',
    staff: '/staff/login',
    customer: '/account/login',
}

/** Trang đích sau khi đăng nhập. Admin và nhân viên dùng chung khu vực /app (menu ẩn/hiện theo vai trò). */
export const LANDING_PATH: Record<Portal, string> = {
    admin: '/app',
    staff: '/app',
    customer: '/account',
}

export function savedPortal(): Portal {
    // Ứng dụng riêng của một cổng thì cổng hiện tại đã rõ
    if (CURRENT_APP === 'admin' || CURRENT_APP === 'staff' || CURRENT_APP === 'customer') return CURRENT_APP
    try {
        const p = localStorage.getItem(PORTAL_KEY)
        if (p === 'admin' || p === 'staff' || p === 'customer') return p
    } catch {
        /* localStorage bị chặn */
    }
    return 'staff'
}

export function saveSession(token: string, portal: Portal) {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(PORTAL_KEY, portal)
}

export function clearSession() {
    localStorage.removeItem(TOKEN_KEY)
}