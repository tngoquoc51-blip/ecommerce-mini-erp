import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../../lib/api'
import { money } from '../../lib/format'
import type { Branch, CartLine, Paginated, Product, Shift, Variant } from '../../types'
import { useAuth } from '../auth/AuthContext'

type Method = 'cash' | 'transfer' | 'card'
const METHODS: { id: Method; label: string }[] = [
  { id: 'cash', label: 'Tiền mặt' },
  { id: 'transfer', label: 'Chuyển khoản' },
  { id: 'card', label: 'Thẻ' },
]

export default function PosPage() {
  const { user } = useAuth()
  const qc = useQueryClient()

  const [branchId, setBranchId] = useState<number | ''>(user?.default_branch_id ?? '')
  const [q, setQ] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [method, setMethod] = useState<Method>('cash')
  const [received, setReceived] = useState('')
  const [openingCash, setOpeningCash] = useState('0')
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const branches = useQuery({ queryKey: ['branches'], queryFn: () => api.get<Branch[]>('/branches').then((r) => r.data) })
  const shift = useQuery({ queryKey: ['shift'], queryFn: () => api.get<Shift | null>('/pos/shift').then((r) => r.data) })
  const results = useQuery({
    queryKey: ['pos-search', q],
    queryFn: () => api.get<Paginated<Product>>('/products', { params: { q, per_page: 8 } }).then((r) => r.data),
    enabled: q.trim().length >= 2,
  })

  const total = cart.reduce((s, l) => s + l.qty * l.variant.sale_price, 0)
  const receivedNum = Number(received || total)
  const change = Math.max(0, receivedNum - total)

  function add(product: Product, variant: Variant) {
    setCart((c) => {
      const i = c.findIndex((l) => l.variant.id === variant.id)
      if (i >= 0) return c.map((l, idx) => (idx === i ? { ...l, qty: l.qty + 1 } : l))
      return [...c, { variant, productName: product.name, qty: 1 }]
    })
  }

  function setQty(id: number, qty: number) {
    setCart((c) => (qty <= 0 ? c.filter((l) => l.variant.id !== id) : c.map((l) => (l.variant.id === id ? { ...l, qty } : l))))
  }

  const openShift = useMutation({
    mutationFn: () => api.post('/pos/shift/open', { branch_id: branchId, opening_cash: Number(openingCash) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shift'] }),
    onError: (e) => setMsg({ type: 'err', text: errorMessage(e) }),
  })

  const closeShift = useMutation({
    mutationFn: () => {
      const counted = window.prompt('Nhập số tiền mặt đếm được trong két:')
      if (counted === null) return Promise.reject(new Error('Đã hủy'))
      return api.post('/pos/shift/close', { closing_cash: Number(counted) })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shift'] }),
    onError: (e) => setMsg({ type: 'err', text: errorMessage(e) }),
  })

  const checkout = useMutation({
    mutationFn: () =>
      api.post<{ code: string }>('/pos/orders', {
        branch_id: branchId,
        items: cart.map((l) => ({ variant_id: l.variant.id, qty: l.qty })),
        payments: [{ method, amount: receivedNum }],
      }),
    onSuccess: (r) => {
      setMsg({ type: 'ok', text: `Đã lập hóa đơn ${r.data.code}` })
      setCart([])
      setReceived('')
    },
    onError: (e) => setMsg({ type: 'err', text: errorMessage(e) }),
  })

  if (shift.isLoading) return <p className="text-sm text-slate-500">Đang tải…</p>

  if (!shift.data) {
    return (
      <div className="card mx-auto max-w-sm space-y-3">
        <h1 className="text-lg font-semibold">Mở ca bán hàng</h1>
        {msg?.type === 'err' && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{msg.text}</p>}
        <select className="input" value={branchId} onChange={(e) => setBranchId(Number(e.target.value))}>
          <option value="">Chọn chi nhánh</option>
          {branches.data?.filter((b) => b.type === 'store').map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <input className="input" type="number" min={0} value={openingCash} onChange={(e) => setOpeningCash(e.target.value)} placeholder="Tiền đầu ca" />
        <button className="btn w-full" disabled={!branchId || openShift.isPending} onClick={() => openShift.mutate()}>
          Mở ca
        </button>
      </div>
    )
  }

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <section className="space-y-3 lg:col-span-3">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">Bán hàng</h1>
          <button className="btn-outline" onClick={() => closeShift.mutate()}>Đóng ca</button>
        </div>
        <input className="input" autoFocus placeholder="Quét mã vạch hoặc gõ tên / SKU (tối thiểu 2 ký tự)" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="grid gap-2 sm:grid-cols-2">
          {results.data?.data.flatMap((p) =>
            p.variants.map((v) => (
              <button key={v.id} className="card text-left hover:bg-slate-50" onClick={() => add(p, v)}>
                <div className="text-sm font-medium">{p.name}</div>
                <div className="text-xs text-slate-500">{v.name} · {v.sku}</div>
                <div className="mt-1 text-sm">{money(v.sale_price)}</div>
              </button>
            )),
          )}
        </div>
      </section>

      <section className="card space-y-3 lg:col-span-2">
        <h2 className="text-sm font-semibold">Giỏ hàng</h2>
        {msg && (
          <p className={`rounded p-2 text-sm ${msg.type === 'ok' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.text}</p>
        )}
        {cart.length === 0 && <p className="text-sm text-slate-500">Chưa có sản phẩm.</p>}
        {cart.map((l) => (
          <div key={l.variant.id} className="flex items-center gap-2 text-sm">
            <div className="min-w-0 flex-1">
              <div className="truncate">{l.productName} – {l.variant.name}</div>
              <div className="text-xs text-slate-500">{money(l.variant.sale_price)}</div>
            </div>
            <input className="input w-16 text-center" type="number" min={0} value={l.qty} onChange={(e) => setQty(l.variant.id, Number(e.target.value))} />
            <div className="w-24 text-right">{money(l.qty * l.variant.sale_price)}</div>
          </div>
        ))}

        <div className="flex items-center justify-between border-t pt-3 text-base font-semibold">
          <span>Tổng cộng</span>
          <span>{money(total)}</span>
        </div>

        <div className="flex gap-2">
          {METHODS.map((m) => (
            <button key={m.id} className={method === m.id ? 'btn' : 'btn-outline'} onClick={() => setMethod(m.id)}>{m.label}</button>
          ))}
        </div>
        <input className="input" type="number" min={0} placeholder={`Khách đưa (mặc định ${money(total)})`} value={received} onChange={(e) => setReceived(e.target.value)} />
        {method === 'cash' && change > 0 && <p className="text-sm">Tiền thối: <b>{money(change)}</b></p>}

        <button className="btn w-full" disabled={cart.length === 0 || checkout.isPending || receivedNum < total} onClick={() => checkout.mutate()}>
          {checkout.isPending ? 'Đang xử lý…' : 'Thanh toán'}
        </button>
      </section>
    </div>
  )
}
