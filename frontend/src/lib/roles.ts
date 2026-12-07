export const ROLE_LABELS: Record<string, string> = {
    admin: 'Quản trị hệ thống',
    owner: 'Chủ chuỗi',
    branch_manager: 'Quản lý chi nhánh',
    cashier: 'Thu ngân',
    warehouse: 'Thủ kho',
    purchaser: 'Nhân viên mua hàng',
    accountant: 'Kế toán',
    sales_online: 'Bán hàng online / CSKH',
}

export const roleLabel = (code: string) => ROLE_LABELS[code] ?? code

export const PORTAL_LABELS = {
    admin: 'Quản trị',
    staff: 'Nhân viên',
    customer: 'Khách hàng',
} as const