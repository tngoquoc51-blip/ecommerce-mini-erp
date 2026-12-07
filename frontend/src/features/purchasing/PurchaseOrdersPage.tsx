import { useQuery } from '@tanstack/react-query'
import { api, errorMessage } from '../../lib/api'
import { dateTime, money } from '../../lib/format'
import type { Paginated, PurchaseOrder } from '../../types'

const STATUS: Record<string, string> = {
  draft: 'Nháp', approved: 'Đã duyệt', partial: 'Nhận một phần', received: 'Đã nhận đủ', cancelled: 'Đã hủy',
}

export default function PurchaseOrdersPage() {
  const { data, error, isLoading } = useQuery({
    queryKey: ['purchase-orders'],
    queryFn: () => api.get<Paginated<PurchaseOrder>>('/purchase-orders').then((r) => r.data),
  })

  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">Đơn mua hàng (PO)</h1>
      {isLoading && <p className="text-sm text-slate-500">Đang tải…</p>}
      {error && <p className="text-sm text-red-600">{errorMessage(error)}</p>}

      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">Mã PO</th>
              <th className="th">Nhà cung cấp</th>
              <th className="th">Trạng thái</th>
              <th className="th text-right">Tổng tiền</th>
              <th className="th">Ngày tạo</th>
            </tr>
          </thead>
          <tbody>
            {data?.data.map((po) => (
              <tr key={po.id} className="border-t border-slate-100">
                <td className="td font-medium">{po.code}</td>
                <td className="td">{po.supplier?.name}</td>
                <td className="td">{STATUS[po.status] ?? po.status}</td>
                <td className="td text-right">{money(po.total)}</td>
                <td className="td">{dateTime(po.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* TODO: tạo PO, duyệt (POST /purchase-orders/{id}/approve), nhập kho (…/receive), gợi ý nhập hàng */}
    </div>
  )
}
