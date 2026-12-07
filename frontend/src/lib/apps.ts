/**
 * Một mã nguồn, chạy thành 4 ứng dụng riêng (mỗi ứng dụng một cổng):
 *   shop      → 5173  Cửa hàng (web bán hàng)
 *   customer  → 5174  Đăng nhập + tài khoản khách hàng
 *   staff     → 5175  Đăng nhập + khu làm việc của nhân viên
 *   admin     → 5176  Đăng nhập + khu quản trị
 *
 * Ứng dụng nào chạy được chọn bằng `vite --mode <tên>`. Chạy `npm run dev` thường (mode "development")
 * trong thư mục frontend thì vẫn là chế độ gộp một cổng như trước.
 */
export type AppKey = 'shop' | 'customer' | 'staff' | 'admin'

export const DEFAULT_PORTS: Record<AppKey, number> = { shop: 5173, customer: 5174, staff: 5175, admin: 5176 }

const MODE = import.meta.env.MODE
/** Ứng dụng đang chạy; null = chế độ gộp (tất cả trong một cổng). */
export const CURRENT_APP: AppKey | null =
    MODE === 'shop' || MODE === 'customer' || MODE === 'staff' || MODE === 'admin' ? MODE : null

export const APP_TITLES: Record<AppKey, string> = {
    shop: 'Cửa hàng',
    customer: 'Tài khoản khách hàng',
    staff: 'Cổng nhân viên',
    admin: 'Cổng quản trị',
}

const ENV = import.meta.env as Record<string, string | undefined>
const ENV_URL: Record<AppKey, string | undefined> = {
    shop: ENV.VITE_SHOP_URL,
    customer: ENV.VITE_CUSTOMER_URL,
    staff: ENV.VITE_STAFF_URL,
    admin: ENV.VITE_ADMIN_URL,
}

/** Địa chỉ gốc của một ứng dụng. Mặc định dùng cùng host đang mở (localhost hoặc 127.0.0.1) + cổng riêng. */
export function appOrigin(app: AppKey): string {
    const fromEnv = ENV_URL[app]
    if (fromEnv) return fromEnv.replace(/\/$/, '')
    return `${window.location.protocol}//${window.location.hostname}:${DEFAULT_PORTS[app]}`
}

/** Đường dẫn này thuộc ứng dụng nào. */
export function appOfPath(path: string): AppKey {
    const p = path.split('?')[0].split('#')[0]
    if (p.startsWith('/admin')) return 'admin'
    if (p.startsWith('/staff')) return 'staff'
    if (p.startsWith('/account')) return 'customer'
    if (p.startsWith('/app')) return CURRENT_APP === 'admin' ? 'admin' : 'staff'
    if (p.startsWith('/forgot-password') || p.startsWith('/reset-password')) return CURRENT_APP && CURRENT_APP !== 'shop' ? CURRENT_APP : 'customer'
    return 'shop'
}

/** Trả về đường dẫn tương đối nếu cùng ứng dụng, hoặc địa chỉ đầy đủ nếu nằm ở cổng khác. */
export function appUrl(path: string): string {
    if (CURRENT_APP === null) return path
    const target = appOfPath(path)
    return target === CURRENT_APP ? path : appOrigin(target) + path
}

export function isExternal(url: string): boolean {
    return /^https?:\/\//.test(url)
}