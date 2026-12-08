import type { PosIconName } from './PosIcons'
import type { PayMethod } from './types'

export const METHODS: { id: PayMethod; label: string; icon: PosIconName }[] = [
    { id: 'cash', label: 'Tiền mặt', icon: 'cash' },
    { id: 'transfer', label: 'Chuyển khoản', icon: 'qr' },
    { id: 'card', label: 'Thẻ', icon: 'card' },
    { id: 'momo', label: 'MoMo', icon: 'wallet' },
    { id: 'vnpay', label: 'VNPay', icon: 'wallet' },
    { id: 'return_credit', label: 'Phiếu đổi trả', icon: 'undo' },
]

export const METHOD_LABEL: Record<string, string> = {
    cash: 'Tiền mặt',
    transfer: 'Chuyển khoản',
    card: 'Thẻ',
    momo: 'MoMo',
    vnpay: 'VNPay',
    return_credit: 'Phiếu đổi trả',
    cod: 'COD',
    credit: 'Phiếu đổi hàng',
}

export const TIERS: Record<string, { label: string; cls: string }> = {
    standard: { label: 'Thành viên', cls: 'bg-slate-100 text-slate-600 ring-slate-200' },
    silver: { label: 'Bạc', cls: 'bg-sky-50 text-sky-700 ring-sky-200' },
    gold: { label: 'Vàng', cls: 'bg-amber-50 text-amber-700 ring-amber-200' },
    platinum: { label: 'Kim cương', cls: 'bg-violet-50 text-violet-700 ring-violet-200' },
}

/** Mệnh giá tiền Việt Nam — dùng để kiểm đếm két khi mở/đóng ca. */
export const DENOMS = [500000, 200000, 100000, 50000, 20000, 10000, 5000, 2000, 1000]

export const SHORTCUTS: { key: string; label: string }[] = [
    { key: 'F2', label: 'Tìm sản phẩm / quét mã vạch' },
    { key: 'F3', label: 'Lịch sử hóa đơn, đổi trả' },
    { key: 'F4', label: 'Chọn khách hàng' },
    { key: 'F7', label: 'Xóa giỏ hàng' },
    { key: 'F8', label: 'Thanh toán' },
    { key: 'F9', label: 'Giữ đơn' },
    { key: 'F10', label: 'Ca làm việc (thu/chi, đóng ca)' },
    { key: 'Enter', label: 'Trong ô tìm: thêm sản phẩm khớp mã vạch / SKU' },
    { key: 'Esc', label: 'Đóng cửa sổ đang mở' },
]