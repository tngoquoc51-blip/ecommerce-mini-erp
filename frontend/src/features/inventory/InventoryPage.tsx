import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, errorMessage } from '../../lib/api'
import { num } from '../../lib/format'
import type { Branch, InventoryRow, Paginated } from '../../types'

export default function InventoryPage() {
  const [branchId, setBranchId] = useState('')
  const [lowOnly, setLowOnly] = useState(false)

  const branches = useQuery({
    queryKey: ['branches'],
    queryFn: () => api.get<Branch[]>('/branches').then((r) => r.data),
  })

  const { data, error, isLoading } = useQuery({
    queryKey: ['inventory', branchId, lowOnly],
    queryFn: () =>
      api
        .get<Paginated<InventoryRow>>('/inventory', {
          params: { branch_id: branchId || undefined, low_stock: lowOnly ? 1 : undefined },
        })
        .then((r) => r.data),
  })

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-semibold">Tồn kho</h1>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
            Chỉ hàng sắp hết
          </label>
          <select className="input w-48" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
            <option value="">Tất cả chi nhánh</option>
            {branches.data?.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
      </div>

      {isLoading && <p className="text-sm text-slate-500">Đang tải…</p>}
      {error && <p className="text-sm text-red-600">{errorMessage(error)}</p>}

      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">Chi nhánh</th>
              <th className="th">SKU</th>
              <th className="th">Sản phẩm</th>
              <th className="th text-right">Tồn thực</th>
              <th className="th text-right">Đã giữ</th>
              <th className="th text-right">Khả dụng</th>
              <th className="th text-right">Tối thiểu</th>
            </tr>
          </thead>
          <tbody>
            {data?.data.map((r) => {
              const low = r.min_qty > 0 && r.on_hand <= r.min_qty
              return (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="td">{r.branch?.name}</td>
                  <td className="td">{r.variant?.sku}</td>
                  <td className="td">{r.variant?.product?.name} – {r.variant?.name}</td>
                  <td className="td text-right">{num(r.on_hand)}</td>
                  <td className="td text-right">{num(r.reserved)}</td>
                  <td className={`td text-right font-medium ${low ? 'text-red-600' : ''}`}>{num(r.available)}</td>
                  <td className="td text-right">{num(r.min_qty)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {/* TODO: thẻ kho (GET /inventory/movements), điều chỉnh tồn, phiếu chuyển kho */}
    </div>
  )
}
