import axios, { type AxiosError } from 'axios'
import { appUrl } from './apps'
import { clearSession, LOGIN_PATH, savedPortal, TOKEN_KEY } from './session'

export const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api/v1',
    headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config) => {
    const token = localStorage.getItem(TOKEN_KEY)
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
})

api.interceptors.response.use(
    (res) => res,
    (error: AxiosError) => {
        // Token hết hạn / bị thu hồi: về đúng trang đăng nhập của cổng đang dùng (trừ các request xác thực công khai)
        const url = String(error.config?.url ?? '')
        // auth/me do AuthContext tự xử lý (xóa token cũ), không chuyển trang để khách vãng lai vẫn xem được cửa hàng
        const isPublicAuth = /auth\/(login|register|forgot-password|reset-password|me)/.test(url)
        if (error.response?.status === 401 && !isPublicAuth) {
            clearSession()
            window.location.href = appUrl(LOGIN_PATH[savedPortal()])
        }
        return Promise.reject(error)
    },
)

interface LaravelError {
    message?: string
    errors?: Record<string, string[]>
    code?: string
    allowed_portals?: string[]
}

export function errorData(error: unknown): LaravelError | undefined {
    return axios.isAxiosError(error) ? (error.response?.data as LaravelError | undefined) : undefined
}

/** Lấy thông báo lỗi thân thiện từ response Laravel (lỗi validate đầu tiên hoặc message). */
export function errorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
        if (!error.response) return 'Không kết nối được máy chủ. Kiểm tra backend đã chạy chưa.'
        const data = errorData(error)
        const first = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined
        return first ?? data?.message ?? error.message
    }
    return 'Đã có lỗi xảy ra.'
}