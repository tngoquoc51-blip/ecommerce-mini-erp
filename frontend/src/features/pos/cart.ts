import type { CartLine, CartState, CatalogItem, PosConfig, PosCustomer, Voucher } from './types'

export const emptyCart: CartState = { lines: [], customer: null, voucher: null, pointsUsed: 0, manualDiscount: 0, note: '' }

export type CartAction =
    | { type: 'add'; item: CatalogItem }
    | { type: 'qty'; id: number; qty: number }
    | { type: 'discount'; id: number; value: number }
    | { type: 'remove'; id: number }
    | { type: 'clear' }
    | { type: 'customer'; customer: PosCustomer | null }
    | { type: 'voucher'; voucher: Voucher | null }
    | { type: 'points'; value: number }
    | { type: 'manual'; value: number }
    | { type: 'note'; value: string }
    | { type: 'load'; state: CartState }

export function cartReducer(s: CartState, a: CartAction): CartState {
    switch (a.type) {
        case 'add': {
            const found = s.lines.some((l) => l.variantId === a.item.variant_id)
            if (found) {
                return { ...s, lines: s.lines.map((l) => (l.variantId === a.item.variant_id ? { ...l, qty: l.qty + 1, available: a.item.available } : l)) }
            }
            const line: CartLine = {
                variantId: a.item.variant_id, name: a.item.product_name, variantName: a.item.variant_name, sku: a.item.sku,
                price: a.item.price, qty: 1, discount: 0, available: a.item.available,
            }
            return { ...s, lines: [...s.lines, line] }
        }
        case 'qty':
            return { ...s, lines: a.qty <= 0 ? s.lines.filter((l) => l.variantId !== a.id) : s.lines.map((l) => (l.variantId === a.id ? { ...l, qty: a.qty } : l)) }
        case 'discount':
            return { ...s, lines: s.lines.map((l) => (l.variantId === a.id ? { ...l, discount: Math.max(0, Math.round(a.value)) } : l)) }
        case 'remove':
            return { ...s, lines: s.lines.filter((l) => l.variantId !== a.id) }
        case 'clear':
            return emptyCart
        case 'customer':
            return { ...s, customer: a.customer, pointsUsed: 0 }
        case 'voucher':
            return { ...s, voucher: a.voucher }
        case 'points':
            return { ...s, pointsUsed: Math.max(0, Math.floor(a.value)) }
        case 'manual':
            return { ...s, manualDiscount: Math.max(0, Math.round(a.value)) }
        case 'note':
            return { ...s, note: a.value }
        case 'load':
            return a.state
    }
}

export interface Totals {
    count: number
    gross: number
    lineDiscount: number
    manual: number
    maxManual: number
    voucherDiscount: number
    voucherError: string | null
    pointsUsed: number
    maxPoints: number
    pointsDiscount: number
    total: number
    earnPoints: number
    overStock: boolean
}

export const voucherDiscount = (v: Voucher, base: number) => {
    let d = v.type === 'percent' ? Math.floor((base * v.value) / 100) : v.value
    if (v.type === 'percent' && v.max_discount) d = Math.min(d, v.max_discount)
    return Math.max(0, Math.min(d, base))
}

/** Tính lại toàn bộ số tiền — cùng công thức với PosCheckoutService ở backend (server vẫn là nơi quyết định cuối cùng). */
export function calcTotals(s: CartState, cfg: PosConfig): Totals {
    const gross = s.lines.reduce((a, l) => a + l.qty * l.price, 0)
    const lineDiscount = s.lines.reduce((a, l) => a + Math.min(l.discount, l.qty * l.price), 0)
    const base = gross - lineDiscount

    const maxManual = Math.floor((base * cfg.max_discount_percent) / 100)
    const manual = Math.min(s.manualDiscount, maxManual)
    const afterManual = base - manual

    let vDisc = 0
    let voucherError: string | null = null
    if (s.voucher) {
        if (afterManual < s.voucher.min_order) voucherError = 'Chưa đủ giá trị đơn tối thiểu của voucher'
        else vDisc = voucherDiscount(s.voucher, afterManual)
    }
    const afterVoucher = afterManual - vDisc

    const maxPoints = s.customer
        ? Math.max(0, Math.min(s.customer.points, Math.floor((afterVoucher * cfg.max_redeem_percent) / 100 / cfg.point_value)))
        : 0
    const pointsUsed = Math.min(s.pointsUsed, maxPoints)
    const pointsDiscount = pointsUsed * cfg.point_value
    const total = Math.max(0, Math.round(afterVoucher - pointsDiscount))

    return {
        count: s.lines.reduce((a, l) => a + l.qty, 0),
        gross, lineDiscount, manual, maxManual,
        voucherDiscount: vDisc, voucherError,
        pointsUsed, maxPoints, pointsDiscount, total,
        earnPoints: s.customer ? Math.floor(total / cfg.earn_per) : 0,
        overStock: s.lines.some((l) => l.qty > l.available),
    }
}

// Giỏ hàng nháp lưu trên máy: tải lại trang (F5) hoặc mất mạng không làm mất giỏ đang bán.
const key = (userId: number, branchId: number) => `pos-cart-v1:${userId}:${branchId}`

export function loadCart(userId: number, branchId: number): CartState {
    try {
        const raw = localStorage.getItem(key(userId, branchId))
        return raw ? { ...emptyCart, ...(JSON.parse(raw) as CartState) } : emptyCart
    } catch {
        return emptyCart
    }
}

export function saveCart(userId: number, branchId: number, s: CartState) {
    try {
        if (s.lines.length === 0 && !s.customer) localStorage.removeItem(key(userId, branchId))
        else localStorage.setItem(key(userId, branchId), JSON.stringify(s))
    } catch {
        /* bộ nhớ đầy hoặc bị chặn — bỏ qua, giỏ vẫn hoạt động bình thường */
    }
}