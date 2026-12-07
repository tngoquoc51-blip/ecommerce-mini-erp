import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, errorMessage } from '../../lib/api'
import { money } from '../../lib/format'
import type { Paginated, Product } from '../../types'

export default function ProductsPage() {
  const [q, setQ] = useState('')
  const { data, error, isLoading } = useQuery({
    queryKey: ['products', q],
    queryFn: () => api.get<Paginated<Product>>('/products', { params: { q } }).then((r) => r.data),
  })

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Sản phẩm</h1>
        <input className="input max-w-xs" placeholder="Tìm tên / SKU / mã vạch" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {isLoading && <p className="text-sm text-slate-500">Đang tải…</p>}
      {error && <p className="text-sm text-red-600">{errorMessage(error)}</p>}

      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">Sản phẩm</th>
              <th className="th">SKU</th>
              <th className="th">Biến thể</th>
              <th className="th text-right">Giá bán</th>
            </tr>
          </thead>
          <tbody>
            {data?.data.flatMap((p) =>
              p.variants.map((v, i) => (
                <tr key={v.id} className="border-t border-slate-100">
                  <td className="td font-medium">{i === 0 ? p.name : ''}</td>
                  <td className="td">{v.sku}</td>
                  <td className="td">{v.name}</td>
                  <td className="td text-right">{money(v.sale_price)}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
      {/* TODO: form thêm/sửa sản phẩm (POST /products), phân trang */}
    </div>
  )
}
