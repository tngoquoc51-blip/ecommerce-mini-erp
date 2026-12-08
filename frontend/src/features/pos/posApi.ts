import { api } from '../../lib/api'
import type {
    CartState, CashMovement, CatalogPage, HeldOrder, Paged, PosCategory, PosConfig, PosCustomer, PosOrderDetail,
    PosOrderRow, PosShift, ShiftSummary, StockByBranch, Voucher,
} from './types'

/** Toàn bộ lời gọi API của POS gom một chỗ: đổi endpoint chỉ sửa file này. */
export const pos = {
    config: () => api.get<PosConfig>('/pos/config').then((r) => r.data),
    categories: () => api.get<PosCategory[]>('/pos/categories').then((r) => r.data),
    catalog: (params: { branch_id: number; q?: string; barcode?: string; category_id?: number; page?: number; per_page?: number }) =>
        api.get<CatalogPage>('/pos/catalog', { params }).then((r) => r.data),
    stock: (variantId: number) => api.get<StockByBranch>(`/pos/stock/${variantId}`).then((r) => r.data),

    shift: () => api.get<PosShift | null>('/pos/shift').then((r) => r.data),
    openShift: (branch_id: number, opening_cash: number) => api.post<PosShift>('/pos/shift/open', { branch_id, opening_cash }).then((r) => r.data),
    shiftSummary: () => api.get<ShiftSummary>('/pos/shift/summary').then((r) => r.data),
    closeShift: (closing_cash: number, note: string) => api.post<ShiftSummary>('/pos/shift/close', { closing_cash, note }).then((r) => r.data),
    movements: () => api.get<CashMovement[]>('/pos/cash-movements').then((r) => r.data),
    addMovement: (body: { type: 'in' | 'out'; amount: number; reason: string }) => api.post<CashMovement>('/pos/cash-movements', body).then((r) => r.data),

    customers: (q: string) => api.get<PosCustomer[]>('/customers', { params: { q } }).then((r) => r.data),
    createCustomer: (body: { name: string; phone: string }) => api.post<PosCustomer>('/customers', body).then((r) => r.data),

    vouchers: () => api.get<Voucher[]>('/pos/vouchers').then((r) => r.data),
    validateVoucher: (code: string, subtotal: number) =>
        api.post<{ voucher: Voucher; discount: number }>('/pos/vouchers/validate', { code, subtotal }).then((r) => r.data),

    held: (branch_id: number) => api.get<HeldOrder[]>('/pos/held', { params: { branch_id } }).then((r) => r.data),
    hold: (body: { branch_id: number; customer_id: number | null; label: string; total: number; payload: CartState }) =>
        api.post<HeldOrder>('/pos/held', body).then((r) => r.data),
    dropHeld: (id: number) => api.delete(`/pos/held/${id}`).then((r) => r.data),

    checkout: (body: unknown) => api.post<PosOrderDetail>('/pos/checkout', body).then((r) => r.data),
    orders: (params: { branch_id: number; q?: string; scope: 'shift' | 'today' | 'all'; page?: number }) =>
        api.get<Paged<PosOrderRow>>('/pos/orders', { params }).then((r) => r.data),
    order: (id: number) => api.get<PosOrderDetail>(`/pos/orders/${id}`).then((r) => r.data),
    returnOrder: (id: number, body: unknown) => api.post<{ code: string; refund_amount: number; refund_method: string }>(`/pos/orders/${id}/return`, body).then((r) => r.data),
    credit: (code: string) => api.get<{ code: string; remaining: number }>(`/pos/returns/${encodeURIComponent(code)}/credit`).then((r) => r.data),
}