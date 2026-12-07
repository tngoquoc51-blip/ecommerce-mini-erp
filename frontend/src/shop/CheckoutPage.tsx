import { useState, type FormEvent } from 'react'
import { api, errorMessage } from '../lib/api'
import { money } from '../lib/format'
import { useCart } from './CartContext'

export default function CheckoutPage() {
  const cart = useCart()
  const [form, setForm] = useState({ name: '', phone: '', address: '', payment: 'cod' as 'cod' | 'transfer' })
  const [error, setError] = useState('')
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      // Chỉ gửi variant_id + số lượng: giá và tồn kho do backend quyết định
      const { data } = await api.post<{ code: string }>('/shop/orders', {
        customer: { name: form.name, phone: form.phone },
        shipping_address: { line: form.address },
        payment_method: form.payment,
        items: cart.lines.map((l) => ({ variant_id: l.variant.id, qty: l.qty })),
      })
      setDone(data.code)
      cart.clear()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="card">
        <h1 className="text-lg font-semibold">Đặt hàng thành công</h1>
        <p className="mt-2 text-sm">Mã đơn của bạn: <b>{done}</b>. Hãy lưu lại để tra cứu.</p>
      </div>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="card space-y-2">
        <h1 className="text-lg font-semibold">Giỏ hàng</h1>
        {cart.lines.length === 0 && <p className="text-sm text-slate-500">Giỏ hàng trống.</p>}
        {cart.lines.map((l) => (
          <div key={l.variant.id} className="flex items-center gap-2 text-sm">
            <span className="flex-1">{l.productName} – {l.variant.name}</span>
            <input className="input w-16 text-center" type="number" min={0} value={l.qty} onChange={(e) => cart.setQty(l.variant.id, Number(e.target.value))} />
            <span className="w-24 text-right">{money(l.qty * l.variant.sale_price)}</span>
          </div>
        ))}
        <div className="flex justify-between border-t pt-2 font-semibold">
          <span>Tổng</span>
          <span>{money(cart.total)}</span>
        </div>
      </section>

      <form onSubmit={submit} className="card space-y-3">
        <h2 className="text-lg font-semibold">Thông tin giao hàng</h2>
        {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}
        <input className="input" placeholder="Họ tên" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input className="input" placeholder="Số điện thoại" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
        <input className="input" placeholder="Địa chỉ" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required />
        <select className="input" value={form.payment} onChange={(e) => setForm({ ...form, payment: e.target.value as 'cod' | 'transfer' })}>
          <option value="cod">Thanh toán khi nhận hàng (COD)</option>
          <option value="transfer">Chuyển khoản</option>
        </select>
        <button className="btn w-full" disabled={busy || cart.lines.length === 0}>
          {busy ? 'Đang gửi…' : 'Đặt hàng'}
        </button>
      </form>
    </div>
  )
}
