// Kiểu dữ liệu khớp với docs/API.md. Khi backend đổi response, sửa file này trước.

export type Portal = 'admin' | 'staff' | 'customer'

export interface Paginated<T> {
  data: T[]
  current_page: number
  last_page: number
  total: number
}

export interface Assignment {
  role: string
  branch_id: number | null
}

export interface User {
  id: number
  name: string
  email: string
  phone: string | null
  user_type: 'staff' | 'customer'
  default_branch_id: number | null
  must_change_password: boolean
  last_login_at: string | null
  allowed_portals: Portal[]
  assignments: Assignment[]
}

export interface LoginResponse {
  token: string
  expires_at: string
  portal: Portal
  user: User
}

export interface Branch {
  id: number
  code: string
  name: string
  type: 'warehouse' | 'store'
}

export interface Variant {
  id: number
  product_id: number
  sku: string
  barcode?: string | null
  name: string
  sale_price: number
  available?: number // chỉ có trong API shop
}

export interface Product {
  id: number
  name: string
  slug: string
  description?: string | null
  variants: Variant[]
}

export interface InventoryRow {
  id: number
  branch_id: number
  variant_id: number
  on_hand: number
  reserved: number
  available: number
  min_qty: number
  max_qty: number
  avg_cost: number
  variant?: { sku: string; name: string; product?: { name: string } }
  branch?: { name: string }
}

export interface PurchaseOrder {
  id: number
  code: string
  status: string
  total: number
  supplier?: { name: string }
  created_at: string
}

export interface Order {
  id: number
  code: string
  channel: 'pos' | 'web' | 'manual'
  status: string
  total: number
  payment_status: string
  created_at: string
  customer?: { name: string; phone: string } | null
  items_count?: number
}

export interface Shift {
  id: number
  branch_id: number
  opening_cash: number
}

export interface DashboardData {
  today: { revenue: number; orders: number; gross_profit: number }
  daily: { date: string; orders: number; revenue: number }[]
  top_products: { variant_id: number; sku: string; name: string; qty: number; revenue: number }[]
  low_stock_count: number
}

export interface CartLine {
  variant: Variant
  productName: string
  qty: number
}

// ---- Người dùng & bảo mật ----

export interface RoleRow {
  id: number
  code: string
  name: string
}

export interface StaffUser {
  id: number
  name: string
  email: string
  phone: string | null
  user_type: 'staff' | 'customer'
  is_active: boolean
  is_locked: boolean
  must_change_password: boolean
  last_login_at: string | null
  default_branch_id: number | null
  assignments: { role: string; role_name: string; branch_id: number | null; branch_name: string | null }[]
}

export interface LoginLog {
  id: number
  email: string
  name: string | null
  portal: Portal
  success: boolean | number
  reason: string | null
  ip: string | null
  user_agent: string | null
  created_at: string
}

export interface AuditLog {
  id: number
  actor: string | null
  action: string
  auditable_type: string | null
  auditable_id: number | null
  new_values: string | null
  ip: string | null
  created_at: string
}

export interface SecuritySummary {
  logins_24h: number
  failed_24h: number
  locked_now: number
  inactive_users: number
  must_change_password: number
}

export interface NotificationItem {
  key: string
  level: 'info' | 'warning' | 'danger'
  title: string
  link: string
}

export interface AccountSummary {
  customer: { code: string; name: string; phone: string; email: string | null; points: number; tier: string } | null
  orders_count: number
  total_spent: number
}