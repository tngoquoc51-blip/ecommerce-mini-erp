import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage } from '../../../lib/api'
import { dateTime, money } from '../../../lib/format'
import { Spinner } from '../../../components/ui/Icons'
import { useToast } from '../../../components/ui/Toast'
import { METHOD_LABEL } from '../constants'
import { pos } from '../posApi'
import { PIcon } from '../PosIcons'
import type { PosOrderDetail } from '../types'
import PosModal from './PosModal'

interface Props {
    branchId: number
    earnPer: number
    returnWindowDays: number
    onReprint: (o: PosOrderDetail) => void
    onClose: () => void
}

type Scope = 'shift' | 'today' | 'all'

/** Tra cứu hóa đơn đã bán, in lại, trả/đổi hàng (chọn từng dòng, từng số lượng). */
export default function HistoryModal({ branchId, earnPer, returnWindowDays, onReprint, onClose }: Props) {
    const [q, setQ] = useState('')
    const [dq, setDq] = useState('')
    const [scope, setScope] = useState<Scope>('shift')
    const [selected, setSelected] = useState<number | null>(null)

    useEffect(() => {
        const t = window.setTimeout(() => setDq(q.trim()), 250)
        return () => window.clearTimeout(t)
    }, [q])

    const list = useQuery({ queryKey: ['pos-orders', branchId, dq, scope], queryFn: () => pos.orders({ branch_id: branchId, q: dq || undefined, scope }) })

    return (
        <PosModal size="xl" title="Hóa đơn & Đổi trả" subtitle="Tra cứu, in lại hóa đơn, trả hoặc đổi hàng" icon="history" onClose={onClose}>
            <div className="grid min-h-[480px] md:grid-cols-5">
                <div className="border-b border-slate-200 p-4 md:col-span-2 md:border-b-0 md:border-r">
                    <div className="relative">
                        <PIcon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input autoFocus className="input !pl-9" placeholder="Mã hóa đơn, tên hoặc SĐT khách…" value={q} onChange={(e) => setQ(e.target.value)} />
                    </div>
                    <div className="mt-3 flex gap-1.5">
                        {([['shift', 'Ca này'], ['today', 'Hôm nay'], ['all', 'Tất cả']] as const).map(([id, label]) => (
                            <button key={id} onClick={() => setScope(id)} className={`rounded-full px-3 py-1 text-xs font-semibold ${scope === id ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{label}</button>
                        ))}
                    </div>
                    <ul className="mt-3 max-h-[400px] space-y-2 overflow-y-auto pr-1">
                        {list.isLoading && <Spinner className="mx-auto my-6 h-5 w-5" />}
                        {list.data?.data.length === 0 && <p className="py-8 text-center text-sm text-slate-400">Không có hóa đơn.</p>}
                        {list.data?.data.map((o) => (
                            <li key={o.id}>
                                <button onClick={() => setSelected(o.id)} className={`w-full rounded-xl border p-3 text-left transition ${selected === o.id ? 'border-emerald-500 bg-emerald-50/60' : 'border-slate-200 hover:border-emerald-300'}`}>
                                    <div className="flex items-center justify-between"><b className="text-sm text-slate-800">{o.code}</b><b className="text-emerald-700">{money(o.total)}</b></div>
                                    <div className="mt-0.5 flex items-center justify-between text-xs text-slate-500">
                                        <span>{dateTime(o.created_at)} · {o.items_count} dòng</span>
                                        {o.payment_status === 'refunded' && <span className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-600">Đã hoàn</span>}
                                    </div>
                                    <p className="truncate text-xs text-slate-400">{o.customer ? `${o.customer.name}${o.customer.phone ? ' · ' + o.customer.phone : ''}` : 'Khách lẻ'}</p>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="md:col-span-3">
                    {selected ? <Detail key={selected} id={selected} earnPer={earnPer} returnWindowDays={returnWindowDays} onReprint={onReprint} /> : (
                        <div className="flex h-full min-h-[300px] flex-col items-center justify-center gap-2 text-slate-400">
                            <PIcon name="receipt" className="h-12 w-12" stroke={1.2} /><p className="text-sm">Chọn một hóa đơn để xem chi tiết</p>
                        </div>
                    )}
                </div>
            </div>
        </PosModal>
    )
}

function Detail({ id, earnPer, returnWindowDays, onReprint }: { id: number; earnPer: number; returnWindowDays: number; onReprint: (o: PosOrderDetail) => void }) {
    const toast = useToast()
    const qc = useQueryClient()
    const q = useQuery({ queryKey: ['pos-order', id], queryFn: () => pos.order(id) })
    const [returning, setReturning] = useState(false)
    const [qty, setQty] = useState<Record<number, number>>({})
    const [method, setMethod] = useState<'cash' | 'transfer' | 'card' | 'credit'>('cash')
    const [reason, setReason] = useState('')
    const [restock, setRestock] = useState(true)
    const [done, setDone] = useState<{ code: string; refund_amount: number; refund_method: string } | null>(null)

    const o = q.data
    const refund = o ? o.items.reduce((s, i) => s + (i.qty > 0 ? (i.line_total / i.qty) * (qty[i.id] ?? 0) : 0), 0) : 0
    const picked = Object.values(qty).some((v) => v > 0)
    const expired = o ? Date.now() - new Date(o.created_at).getTime() > returnWindowDays * 86400000 : false

    const submit = useMutation({
        mutationFn: () => pos.returnOrder(id, {
            items: Object.entries(qty).filter(([, v]) => v > 0).map(([k, v]) => ({ order_item_id: Number(k), qty: v })),
            refund_method: method, reason: reason || null, restock,
        }),
        onSuccess: (r) => {
            setDone(r)
            qc.invalidateQueries({ queryKey: ['pos-orders'] }); qc.invalidateQueries({ queryKey: ['pos-order', id] })
            qc.invalidateQueries({ queryKey: ['shift-summary'] }); qc.invalidateQueries({ queryKey: ['pos-catalog'] })
            toast.success('Đã tạo phiếu đổi trả', r.code)
        },
        onError: (e) => toast.error('Không trả được hàng', errorMessage(e)),
    })

    if (q.isLoading || !o) return <Spinner className="mx-auto my-16 h-6 w-6" />

    if (done) {
        return (
            <div className="space-y-3 p-8 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><PIcon name="check" className="h-7 w-7" /></span>
                <h3 className="text-lg font-bold text-slate-800">Đã ghi nhận đổi trả</h3>
                <p className="text-sm text-slate-500">Phiếu <b>{done.code}</b> · {done.refund_method === 'credit' ? 'Giá trị đổi hàng' : 'Hoàn khách'} <b className="text-emerald-700">{money(done.refund_amount)}</b></p>
                {done.refund_method === 'credit' && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Khách chọn món mới và thanh toán bằng phương thức <b>“Phiếu đổi trả”</b>, nhập mã <b>{done.code}</b>.</p>}
            </div>
        )
    }

    return (
        <div className="space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h3 className="text-lg font-bold text-slate-800">{o.code}</h3>
                    <p className="text-xs text-slate-500">{dateTime(o.created_at)} · Thu ngân {o.creator?.name} · {o.customer ? `${o.customer.name}` : 'Khách lẻ'}</p>
                </div>
                <div className="flex gap-2">
                    <button className="btn-outline !py-1.5" onClick={() => onReprint(o)}><PIcon name="printer" className="h-4 w-4" /> In lại</button>
                    {!returning && o.payment_status !== 'refunded' && <button className="btn !bg-rose-600 !py-1.5 hover:!bg-rose-500" disabled={expired} title={expired ? `Quá ${returnWindowDays} ngày` : ''} onClick={() => setReturning(true)}><PIcon name="undo" className="h-4 w-4" /> Trả / đổi hàng</button>}
                </div>
            </div>

            <table className="w-full text-sm">
                <thead><tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400"><th className="py-2">Sản phẩm</th><th className="py-2 text-right">SL</th><th className="py-2 text-right">Thành tiền</th>{returning && <th className="py-2 text-right">Trả</th>}</tr></thead>
                <tbody>
                {o.items.map((i) => {
                    const left = i.qty - i.returned_qty
                    return (
                        <tr key={i.id} className="border-b border-slate-100">
                            <td className="py-2"><p className="font-medium text-slate-800">{i.variant?.product?.name} <span className="font-normal text-slate-500">– {i.variant?.name}</span></p>{i.returned_qty > 0 && <p className="text-xs text-rose-500">Đã trả {i.returned_qty}</p>}</td>
                            <td className="py-2 text-right">{i.qty}</td>
                            <td className="py-2 text-right font-medium">{money(i.line_total)}</td>
                            {returning && (
                                <td className="py-2 text-right">
                                    {left > 0 ? (
                                        <div className="ml-auto flex w-24 items-center justify-end overflow-hidden rounded-lg ring-1 ring-slate-200">
                                            <button className="px-2 py-1 text-slate-500 hover:bg-slate-100" onClick={() => setQty((s) => ({ ...s, [i.id]: Math.max(0, (s[i.id] ?? 0) - 1) }))}><PIcon name="minus" className="h-3.5 w-3.5" /></button>
                                            <span className="w-6 text-center font-bold">{qty[i.id] ?? 0}</span>
                                            <button className="px-2 py-1 text-slate-500 hover:bg-slate-100" onClick={() => setQty((s) => ({ ...s, [i.id]: Math.min(left, (s[i.id] ?? 0) + 1) }))}><PIcon name="plus" className="h-3.5 w-3.5" /></button>
                                        </div>
                                    ) : <span className="text-xs text-slate-400">Hết</span>}
                                </td>
                            )}
                        </tr>
                    )
                })}
                </tbody>
            </table>

            {!returning ? (
                <div className="grid gap-3 text-sm md:grid-cols-2">
                    <div className="space-y-1 rounded-xl bg-slate-50 p-3">
                        <div className="flex justify-between text-slate-500"><span>Tạm tính</span><span>{money(o.subtotal)}</span></div>
                        {o.discount > 0 && <div className="flex justify-between text-rose-600"><span>Giảm giá{o.voucher_code ? ` (${o.voucher_code})` : ''}</span><span>-{money(o.discount)}</span></div>}
                        <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-emerald-700"><span>Tổng</span><span>{money(o.total)}</span></div>
                    </div>
                    <div className="space-y-1 rounded-xl bg-slate-50 p-3">
                        {o.payments.map((p) => <div key={p.id} className="flex justify-between text-slate-600"><span>{METHOD_LABEL[p.method] ?? p.method}</span><span>{money(p.amount)}</span></div>)}
                        {o.customer && <p className="pt-1 text-xs text-violet-600">Tích +{Math.floor(o.total / earnPer)} điểm</p>}
                    </div>
                    {o.returns.length > 0 && (
                        <div className="rounded-xl bg-rose-50 p-3 text-sm md:col-span-2">
                            <p className="mb-1 font-semibold text-rose-700">Phiếu đổi trả</p>
                            {o.returns.map((r) => <div key={r.id} className="flex justify-between text-rose-700/80"><span>{r.code} · {METHOD_LABEL[r.refund_method] ?? r.refund_method}</span><span>{money(r.refund_amount)}</span></div>)}
                        </div>
                    )}
                </div>
            ) : (
                <div className="space-y-3 rounded-2xl bg-rose-50/60 p-4 ring-1 ring-rose-100">
                    <div className="flex flex-wrap items-center gap-2">
                        {([['cash', 'Hoàn tiền mặt'], ['transfer', 'Hoàn chuyển khoản'], ['card', 'Hoàn về thẻ'], ['credit', 'Đổi hàng (giữ phiếu)']] as const).map(([id, label]) => (
                            <button key={id} onClick={() => setMethod(id)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${method === id ? 'bg-rose-600 text-white ring-rose-600' : 'bg-white text-slate-600 ring-slate-200'}`}>{label}</button>
                        ))}
                    </div>
                    <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
                        <option value="">Lý do trả hàng…</option>
                        {['Sản phẩm lỗi', 'Không vừa / không phù hợp', 'Khách đổi ý', 'Giao nhầm hàng', 'Khác'].map((r) => <option key={r}>{r}</option>)}
                    </select>
                    <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} className="h-4 w-4 accent-emerald-600" /> Nhập lại kho (bỏ chọn nếu hàng lỗi, không bán lại được)</label>
                    <div className="flex items-center justify-between">
                        <span className="text-sm text-slate-600">{method === 'credit' ? 'Giá trị phiếu đổi' : 'Hoàn cho khách'}: <b className="text-lg text-rose-600">{money(Math.round(refund))}</b></span>
                        <div className="flex gap-2">
                            <button className="btn-outline" onClick={() => { setReturning(false); setQty({}) }}>Hủy</button>
                            <button className="btn-danger" disabled={!picked || submit.isPending} onClick={() => submit.mutate()}>{submit.isPending ? <Spinner /> : <PIcon name="check" className="h-4 w-4" />} Xác nhận</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}