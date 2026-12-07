import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, errorMessage } from '../lib/api'
import { money } from '../lib/format'
import type { Paginated, Product } from '../types'
import { useCart } from './CartContext'

export default function ShopHomePage() {
  const [q, setQ] = useState('')
  const cart = useCart()

  const { data, error, isLoading } = useQuery({
    queryKey: ['shop-products', q],
    queryFn: () => api.get<Paginated<Product>>('/shop/products', { params: { q } }).then((r) => r.data),
  })

  return (
    <div className="space-y-4">
      <input className="input max-w-md" placeholder="Tìm sản phẩm…" value={q} onChange={(e) => setQ(e.target.value)} />
      {isLoading && <p className="text-sm text-slate-500">Đang tải…</p>}
      {error && <p className="text-sm text-red-600">{errorMessage(error)}</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.data.map((p) => (
          <article key={p.id} className="card space-y-2">
            <h2 className="font-medium">{p.name}</h2>
            {p.variants.map((v) => {
              const out = (v.available ?? 0) <= 0
              return (
                <div key={v.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>{v.name} · {money(v.sale_price)}</span>
                  <button className="btn" disabled={out} onClick={() => cart.add(p.name, v)}>
                    {out ? 'Hết hàng' : 'Thêm'}
                  </button>
                </div>
              )
            })}
          </article>
        ))}
      </div>
    </div>
  )
}
