// Kiểu dữ liệu riêng của module POS. Khớp với response của PosCatalogController / PosSaleController / PosShiftController.

export type PayMethod = 'cash' | 'transfer' | 'card' | 'momo' | 'vnpay' | 'return_credit'

export interface PosConfig {
    point_value: number
    earn_per: number
    max_redeem_percent: number
    max_discount_percent: number
    return_window_days: number
    cashier_max_refund: number | null
    is_manager: boolean
    bank: { id: string; account_no: string; account_name: string } | null
}

export interface PosShift {
    id: number
    branch_id: number
    opened_at: string
    closed_at?: string | null
    opening_cash: number
    closing_cash?: number | null
    expected_cash?: number | null
    difference?: number | null
    note?: string | null
}

export interface PosCategory {
    id: number
    name: string
}

export interface CatalogItem {
    variant_id: number
    product_id: number
    product_name: string
    variant_name: string
    sku: string
    barcode: string | null
    price: number
    category_id: number | null
    category_name: string | null
    on_hand: number
    available: number
    min_qty: number
}

export interface CatalogPage {
    data: CatalogItem[]
    current_page: number
    last_page: number
    total: number
}

export interface PosCustomer {
    id: number
    code: string
    name: string
    phone: string | null
    points: number
    tier: string
}

export interface Voucher {
    id: number
    code: string
    name: string
    type: 'percent' | 'fixed'
    value: number
    min_order: number
    max_discount: number | null
    ends_at?: string | null
}

export interface VoucherAdmin extends Voucher {
    starts_at: string | null
    usage_limit: number | null
    used_count: number
    is_active: boolean
}

// ---- Giỏ hàng ----
export interface CartLine {
    variantId: number
    name: string
    variantName: string
    sku: string
    price: number
    qty: number
    discount: number
    available: number
}

export interface CartState {
    lines: CartLine[]
    customer: PosCustomer | null
    voucher: Voucher | null
    pointsUsed: number
    manualDiscount: number
    note: string
}

export interface HeldOrder {
    id: number
    code: string
    label: string | null
    total: number
    customer_id: number | null
    created_at: string
    payload: CartState
}

// ---- Ca làm việc ----
export interface ShiftSummary {
    shift: PosShift
    orders: number
    revenue: number
    discount: number
    items: number
    average: number
    by_method: Record<string, number>
    hourly: { hour: number; orders: number; revenue: number }[]
    returns: { count: number; amount: number; cash: number }
    cash: { opening: number; sales: number; in: number; out: number; refunds: number; expected: number }
}

export interface CashMovement {
    id: number
    type: 'in' | 'out'
    amount: number
    reason: string
    created_at: string
    creator?: { name: string } | null
}

// ---- Hóa đơn ----
export interface PosOrderRow {
    id: number
    code: string
    status: string
    payment_status: string
    total: number
    created_at: string
    items_count: number
    customer: { name: string; phone: string | null } | null
    creator: { name: string } | null
}

export interface PosOrderItem {
    id: number
    variant_id: number
    qty: number
    unit_price: number
    discount: number
    line_total: number
    returned_qty: number
    variant?: { sku: string; name: string; product?: { name: string } | null } | null
}

export interface PosOrderDetail {
    id: number
    code: string
    status: string
    payment_status: string
    created_at: string
    subtotal: number
    discount: number
    total: number
    voucher_code: string | null
    voucher_discount: number
    manual_discount: number
    points_used: number
    points_discount: number
    change_amount: number
    note: string | null
    customer: { name: string; phone: string | null; points: number; tier: string } | null
    branch: { name: string; address: string | null; phone: string | null } | null
    creator: { name: string } | null
    items: PosOrderItem[]
    payments: { id: number; method: string; amount: number; status: string }[]
    returns: { id: number; code: string; refund_method: string; refund_amount: number; credit_used: number; created_at: string }[]
}

export interface StockByBranch {
    variant: { id: number; sku: string; name: string }
    branches: { branch_id: number; name: string; type: string; on_hand: number; reserved: number; available: number }[]
}

export interface Paged<T> {
    data: T[]
    current_page: number
    last_page: number
    total: number
}