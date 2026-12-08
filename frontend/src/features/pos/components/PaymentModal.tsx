import { useEffect, useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { errorMessage } from '../../../lib/api'
import { money } from '../../../lib/format'
import { Spinner } from '../../../components/ui/Icons'
import { useToast } from '../../../components/ui/Toast'
import type { Totals } from '../cart'
import { METHODS } from '../constants'
import { pos } from '../posApi'
import { PIcon } from '../PosIcons'
import type { CartState, PayMethod, PosConfig, PosOrderDetail } from '../types'
import PosModal from './PosModal'

interface Row {
    id: number
    method: PayMethod
    amount: number
    ref: string
    credit?: number | null
}

interface Props {
    cart: CartState
    totals: Totals
    cfg: PosConfig
    branchId: number
    onClose: () => void
    onDone: (order: PosOrderDetail) => void
}

const digits = (s: string) => Number(s.replace(/\D/g, '')) || 0
let rid = 1

export default function PaymentModal({ cart, totals, cfg, branchId, onClose, onDone }: Props) {
    const toast = useToast()
    const total = totals.total
    const [rows, setRows] = useState<Row[]>(() => (total > 0 ? [{ id: rid++, method: 'cash', amount: total, ref: '' }] : []))
    const [txn] = useState(() => `POS${Date.now().toString().slice(-8)}`)

    const paid = rows.reduce((s, r) => s + r.amount, 0)
    const nonCash = rows.filter((r) => r.method !== 'cash').reduce((s, r) => s + r.amount, 0)
    const due = Math.max(0, total - paid)
    const change = Math.max(0, paid - total)
    const hasCash = rows.some((r) => r.method === 'cash')
    const creditOk = rows.every((r) => r.method !== 'return_credit' || (r.credit != null && r.credit >= r.amount && r.amount > 0))
    const valid = (total === 0 || paid >= total) && nonCash <= total && creditOk && (change === 0 || hasCash)

    const patch = (id: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)))

    function addMethod(m: PayMethod) {
        setRows((rs) => [...rs, { id: rid++, method: m, amount: Math.max(0, total - rs.reduce((s, r) => s + r.amount, 0)), ref: '' }])
    }

    const pay = useMutation({
        mutationFn: () =>
            pos.checkout({
                branch_id: branchId,
                customer_id: cart.customer?.id ?? null,
                note: cart.note || null,
                items: cart.lines.map((l) => ({ variant_id: l.variantId, qty: l.qty, discount: Math.min(l.discount, l.qty * l.price) })),
                manual_discount: totals.manual,
                voucher_code: cart.voucher && !totals.voucherError ? cart.voucher.code : null,
                points_used: totals.pointsUsed,
                payments: rows.filter((r) => r.amount > 0).map((r) => ({ method: r.method, amount: r.amount, transaction_ref: r.ref || null })),
            }),
        onSuccess: onDone,
        onError: (e) => toast.error('Thanh toán chưa thành công', errorMessage(e)),
    })

    // F8 trong cửa sổ thanh toán = xác nhận
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'F8') {
                e.preventDefault()
                if (valid && !pay.isPending) pay.mutate()
            }
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
    })

    const suggestions = useMemo(() => {
        const up = (step: number) => Math.ceil(total / step) * step
        return [...new Set([total, up(10000), up(50000), up(100000), up(200000), up(500000)])].filter((v) => v >= total && v > 0).slice(0, 5)
    }, [total])

    async function checkCredit(r: Row) {
        try {
            const c = await pos.credit(r.ref.trim())
            patch(r.id, { credit: c.remaining, amount: Math.min(c.remaining, Math.max(0, total - (paid - r.amount))) })
            toast.success('Phiếu hợp lệ', `Còn ${money(c.remaining)} có thể trừ.`)
        } catch (e) {
            patch(r.id, { credit: null })
            toast.error('Không dùng được phiếu', errorMessage(e))
        }
    }

    return (
        <PosModal
            size="lg"
            title="Thanh toán"
            subtitle={`${cart.lines.length} mặt hàng · ${totals.count} sản phẩm${cart.customer ? ` · ${cart.customer.name}` : ''}`}
            icon="cash"
            onClose={onClose}
            footer={
                <>
                    <button className="btn-outline" onClick={onClose}>Quay lại</button>
                    <button
                        disabled={!valid || pay.isPending}
                        onClick={() => pay.mutate()}
                        className="btn !rounded-xl !bg-gradient-to-r !from-emerald-500 !to-teal-600 !px-6 !py-2.5 text-base font-bold shadow-lg shadow-emerald-600/25"
                    >
                        {pay.isPending ? <Spinner /> : <PIcon name="check" className="h-5 w-5" />} Xác nhận thanh toán <kbd className="rounded bg-white/20 px-1.5 text-[11px]">F8</kbd>
                    </button>
                </>
            }
        >
            <div className="grid gap-0 lg:grid-cols-5">
                {/* Bên trái: hóa đơn */}
                <div className="space-y-3 bg-slate-50 p-5 lg:col-span-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Tóm tắt hóa đơn</p>
                    <div className="max-h-56 space-y-1.5 overflow-y-auto text-sm">
                        {cart.lines.map((l) => (
                            <div key={l.variantId} className="flex justify-between gap-3">
                                <span className="truncate text-slate-600">{l.qty} × {l.name} <span className="text-slate-400">({l.variantName})</span></span>
                                <span className="shrink-0 font-medium">{money(l.qty * l.price - Math.min(l.discount, l.qty * l.price))}</span>
                            </div>
                        ))}
                    </div>
                    <dl className="space-y-1 border-t border-dashed border-slate-300 pt-3 text-sm">
                        <div className="flex justify-between text-slate-500"><dt>Tạm tính</dt><dd>{money(totals.gross)}</dd></div>
                        {totals.lineDiscount + totals.manual + totals.voucherDiscount + totals.pointsDiscount > 0 && (
                            <div className="flex justify-between text-rose-600"><dt>Tổng giảm giá</dt><dd>-{money(totals.lineDiscount + totals.manual + totals.voucherDiscount + totals.pointsDiscount)}</dd></div>
                        )}
                    </dl>
                    <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-4 text-white shadow-lg">
                        <p className="text-xs text-emerald-100">Khách cần trả</p>
                        <p className="text-3xl font-extrabold tracking-tight">{money(total)}</p>
                    </div>
                </div>

                {/* Bên phải: thanh toán */}
                <div className="space-y-4 p-5 lg:col-span-3">
                    <div>
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Phương thức thanh toán</p>
                        <div className="flex flex-wrap gap-2">
                            {METHODS.map((m) => (
                                <button key={m.id} onClick={() => addMethod(m.id)} className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700">
                                    <PIcon name={m.icon} className="h-4 w-4" /> {m.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <ul className="space-y-3">
                        {rows.map((r) => {
                            const meta = METHODS.find((m) => m.id === r.method)!
                            return (
                                <li key={r.id} className="rounded-2xl border border-slate-200 p-3">
                                    <div className="flex items-center gap-2">
                                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><PIcon name={meta.icon} className="h-5 w-5" /></span>
                                        <span className="text-sm font-semibold text-slate-700">{meta.label}</span>
                                        <input
                                            className="ml-auto w-40 rounded-xl border border-slate-300 px-3 py-2 text-right text-lg font-bold text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                                            inputMode="numeric"
                                            value={r.amount ? r.amount.toLocaleString('vi-VN') : ''}
                                            placeholder="0"
                                            onFocus={(e) => e.target.select()}
                                            onChange={(e) => patch(r.id, { amount: digits(e.target.value) })}
                                        />
                                        <button onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} className="rounded-lg p-1.5 text-slate-300 hover:bg-rose-50 hover:text-rose-500"><PIcon name="x" className="h-4 w-4" /></button>
                                    </div>

                                    {r.method === 'cash' && (
                                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                                            {suggestions.map((s) => (
                                                <button key={s} onClick={() => patch(r.id, { amount: s })} className={`rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 transition ${r.amount === s ? 'bg-emerald-600 text-white ring-emerald-600' : 'bg-white text-slate-600 ring-slate-200 hover:bg-emerald-50'}`}>
                                                    {s === total ? 'Vừa đủ' : money(s)}
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {r.method === 'transfer' && (
                                        <div className="mt-3 flex gap-3">
                                            {cfg.bank ? (
                                                <img
                                                    alt="Mã QR chuyển khoản"
                                                    className="h-36 w-36 rounded-xl border border-slate-200 bg-white object-contain"
                                                    src={`https://img.vietqr.io/image/${cfg.bank.id}-${cfg.bank.account_no}-compact2.png?amount=${r.amount}&addInfo=${encodeURIComponent(txn)}&accountName=${encodeURIComponent(cfg.bank.account_name)}`}
                                                />
                                            ) : (
                                                <div className="flex h-36 w-36 items-center justify-center rounded-xl bg-slate-50 p-2 text-center text-xs text-slate-400">Chưa cấu hình tài khoản nhận tiền (config/pos.php)</div>
                                            )}
                                            <div className="flex-1 space-y-2 text-xs text-slate-500">
                                                {cfg.bank && <p>{cfg.bank.account_name}<br /><b className="text-slate-700">{cfg.bank.account_no}</b> · {cfg.bank.id.toUpperCase()}<br />Nội dung: <b className="text-slate-700">{txn}</b></p>}
                                                <input className="input !py-1.5" placeholder="Mã giao dịch ngân hàng (nếu có)" value={r.ref} onChange={(e) => patch(r.id, { ref: e.target.value })} />
                                            </div>
                                        </div>
                                    )}

                                    {(r.method === 'card' || r.method === 'momo' || r.method === 'vnpay') && (
                                        <input className="input mt-2.5 !py-1.5" placeholder={r.method === 'card' ? 'Mã chuẩn chi / 4 số cuối thẻ (nếu có)' : 'Mã giao dịch (nếu có)'} value={r.ref} onChange={(e) => patch(r.id, { ref: e.target.value })} />
                                    )}

                                    {r.method === 'return_credit' && (
                                        <div className="mt-2.5 flex items-center gap-2">
                                            <input className="input !py-1.5 uppercase" placeholder="Mã phiếu đổi trả (TH…)" value={r.ref} onChange={(e) => patch(r.id, { ref: e.target.value.toUpperCase(), credit: null })} />
                                            <button className="btn-outline !py-1.5" disabled={!r.ref.trim()} onClick={() => checkCredit(r)}>Kiểm tra</button>
                                            {r.credit != null && <span className="shrink-0 text-xs font-semibold text-emerald-700">Còn {money(r.credit)}</span>}
                                        </div>
                                    )}
                                </li>
                            )
                        })}
                        {rows.length === 0 && total > 0 && <li className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-400">Chọn một phương thức thanh toán ở trên.</li>}
                    </ul>

                    <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Đã nhận</p><p className="text-base font-bold text-slate-800">{money(paid)}</p></div>
                        <div className={`rounded-xl p-3 ${due > 0 ? 'bg-rose-50' : 'bg-slate-50'}`}><p className="text-xs text-slate-500">Còn thiếu</p><p className={`text-base font-bold ${due > 0 ? 'text-rose-600' : 'text-slate-800'}`}>{money(due)}</p></div>
                        <div className={`rounded-xl p-3 ${change > 0 ? 'bg-amber-50' : 'bg-slate-50'}`}><p className="text-xs text-slate-500">Tiền thối</p><p className={`text-base font-bold ${change > 0 ? 'text-amber-700' : 'text-slate-800'}`}>{money(change)}</p></div>
                    </div>
                    {nonCash > total && <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600"><PIcon name="alert" className="h-4 w-4" /> Thanh toán không dùng tiền mặt không được vượt số phải thu.</p>}
                    {change > 0 && !hasCash && <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600"><PIcon name="alert" className="h-4 w-4" /> Chỉ tiền mặt mới có tiền thối.</p>}
                </div>
            </div>
        </PosModal>
    )
}