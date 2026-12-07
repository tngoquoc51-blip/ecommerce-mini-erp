import { useQuery } from '@tanstack/react-query'
import { Navigate } from 'react-router-dom'
import { api, errorMessage } from '../../lib/api'
import { money, num } from '../../lib/format'
import type { DashboardData } from '../../types'
import { useAuth } from '../auth/AuthContext'

export default function DashboardPage() {
  const { hasRole } = useAuth()
  const allowed = hasRole('owner', 'branch_manager', 'accountant')

  const { data, error, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get<DashboardData>('/dashboard').then((r) => r.data),
    enabled: allowed,
  })

  // Vai trò không có dashboard (thu ngân, thủ kho…) → chuyển thẳng tới màn hình làm việc chính
  if (!allowed) {
    const home = hasRole('cashier') ? 'pos' : hasRole('sales_online') ? 'orders' : hasRole('warehouse', 'purchaser') ? 'inventory' : 'profile'
    return <Navigate to={`/app/${home}`} replace />
  }
  if (isLoading) return <p className="text-sm text-slate-500">Đang tải…</p>
  if (error || !data) return <p className="text-sm text-red-600">{errorMessage(error)}</p>

  const max = Math.max(1, ...data.daily.map((d) => Number(d.revenue)))

  return (
      <div className="space-y-4">
        <h1 className="text-lg font-semibold">Tổng quan hôm nay</h1>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Doanh thu" value={money(data.today.revenue)} />
          <Stat label="Số đơn" value={num(data.today.orders)} />
          <Stat label="Lãi gộp" value={money(data.today.gross_profit)} />
          <Stat label="Hàng sắp hết" value={num(data.low_stock_count)} />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card">
            <h2 className="mb-3 text-sm font-semibold">Doanh thu 7 ngày</h2>
            <div className="space-y-2">
              {data.daily.length === 0 && <p className="text-sm text-slate-500">Chưa có dữ liệu.</p>}
              {data.daily.map((d) => (
                  <div key={d.date} className="flex items-center gap-2 text-xs">
                    <span className="w-20 shrink-0 text-slate-500">{d.date}</span>
                    <div className="h-4 flex-1 rounded bg-slate-100">
                      <div className="h-4 rounded bg-slate-800" style={{ width: `${(Number(d.revenue) / max) * 100}%` }} />
                    </div>
                    <span className="w-28 shrink-0 text-right">{money(d.revenue)}</span>
                  </div>
              ))}
            </div>
          </section>

          <section className="card">
            <h2 className="mb-3 text-sm font-semibold">Top bán chạy (7 ngày)</h2>
            <table className="w-full">
              <tbody>
              {data.top_products.map((p) => (
                  <tr key={p.variant_id} className="border-t border-slate-100">
                    <td className="td">{p.name} <span className="text-xs text-slate-400">{p.sku}</span></td>
                    <td className="td text-right">{num(p.qty)}</td>
                    <td className="td text-right">{money(p.revenue)}</td>
                  </tr>
              ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
      <div className="card">
        <div className="text-xs text-slate-500">{label}</div>
        <div className="mt-1 text-xl font-semibold">{value}</div>
      </div>
  )
}