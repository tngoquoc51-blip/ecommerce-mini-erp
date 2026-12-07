import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../../lib/api'
import { dateTime, money } from '../../lib/format'
import type { Order, Paginated } from '../../types'
import { useAuth } from '../auth/AuthContext'

const STATUS: Record<string, string> = {
  new: 'Mới', confirmed: 'Đã xác nhận', packed: 'Đã đóng gói', shipped: 'Đang giao', completed: 'Hoàn tất', cancelled: 'Đã hủy',
}
// Bước tiếp theo hợp lệ (khớp OrderService::TRANSITIONS ở backend)
const NEXT: Record<string, { to: string; label: string }[]> = {
  new: [{ to: 'confirmed', label: 'Xác nhận' }, { to: 'cancelled', label: 'Hủy' }],
  confirmed: [{ to: 'packed', label: 'Đóng gói' }, { to: 'cancelled', label: 'Hủy' }],
  packed: [{ to: 'shipped', label: 'Giao hàng' }, { to: 'cancelled', label: 'Hủy' }],
  shipped: [{ to: 'completed', label: 'Hoàn tất' }],
}

export default function OrdersPage() {
  const qc = useQueryClient()
  const { hasRole } = useAuth()
  const canAct = hasRole('sales_online', 'branch_manager', 'owner')
  const [channel, setChannel] = useState('')
  const [msg, setMsg] = useState('')

  const { data, error, isLoading } = useQuery({
    queryKey: ['orders', channel],
    queryFn: () => api.get<Paginated<Order>>('/orders', { params: { channel: channel || undefined } }).then((r) => r.data),
  })

  const move = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => api.post(`/orders/${id}/status`, { status }),
    onSuccess: () => {
      setMsg('')
      qc.invalidateQueries({ queryKey: ['orders'] })
    },
    onError: (e) => setMsg(errorMessage(e)),
  })

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Đơn hàng</h1>
        <select className="input w-40" value={channel} onChange={(e) => setChannel(e.target.value)}>
          <option value="">Mọi kênh</option>
          <option value="pos">Tại quầy</option>
          <option value="web">Website</option>
          <option value="manual">Nhập thủ công</option>
        </select>
      </div>

      {msg && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{msg}</p>}
      {isLoading && <p className="text-sm text-slate-500">Đang tải…</p>}
      {error && <p className="text-sm text-red-600">{errorMessage(error)}</p>}

      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">Mã</th>
              <th className="th">Kênh</th>
              <th className="th">Khách</th>
              <th className="th">Trạng thái</th>
              <th className="th text-right">Tổng</th>
              <th className="th">Thời gian</th>
              <th className="th" />
            </tr>
          </thead>
          <tbody>
            {data?.data.map((o) => (
              <tr key={o.id} className="border-t border-slate-100">
                <td className="td font-medium">{o.code}</td>
                <td className="td">{o.channel}</td>
                <td className="td">{o.customer ? `${o.customer.name} (${o.customer.phone})` : '—'}</td>
                <td className="td">{STATUS[o.status] ?? o.status}</td>
                <td className="td text-right">{money(o.total)}</td>
                <td className="td">{dateTime(o.created_at)}</td>
                <td className="td space-x-1 text-right">
                  {canAct &&
                    NEXT[o.status]?.map((n) => (
                      <button key={n.to} className="btn-outline" disabled={move.isPending} onClick={() => move.mutate({ id: o.id, status: n.to })}>
                        {n.label}
                      </button>
                    ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
