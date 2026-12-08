import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage } from '../../../lib/api'
import { dateTime, money } from '../../../lib/format'
import { Spinner } from '../../../components/ui/Icons'
import { useToast } from '../../../components/ui/Toast'
import { DENOMS, METHOD_LABEL } from '../constants'
import { pos } from '../posApi'
import { PIcon } from '../PosIcons'
import type { ShiftSummary } from '../types'
import Confirm from './Confirm'
import PosModal from './PosModal'

type Tab = 'overview' | 'cash' | 'close'
const parse = (s: string) => Number(s.replace(/\D/g, '')) || 0

function Kpi({ label, value, tone = 'slate' }: { label: string; value: string; tone?: 'slate' | 'emerald' | 'rose' | 'amber' }) {
    const t = { slate: 'bg-slate-50 text-slate-800', emerald: 'bg-emerald-50 text-emerald-700', rose: 'bg-rose-50 text-rose-700', amber: 'bg-amber-50 text-amber-700' }[tone]
    return <div className={`rounded-2xl p-3.5 ${t}`}><p className="text-xs opacity-70">{label}</p><p className="mt-0.5 text-lg font-bold">{value}</p></div>
}

export default function ShiftModal({ onClose, onClosed }: { onClose: () => void; onClosed: () => void }) {
    const toast = useToast()
    const qc = useQueryClient()
    const [tab, setTab] = useState<Tab>('overview')

    const summary = useQuery({ queryKey: ['shift-summary'], queryFn: pos.shiftSummary })
    const moves = useQuery({ queryKey: ['cash-movements'], queryFn: pos.movements })
    const s = summary.data

    return (
        <PosModal size="lg" title="Ca làm việc" subtitle={s ? `Mở lúc ${dateTime(s.shift.opened_at)}` : undefined} icon="clock" onClose={onClose}>
            <div className="flex gap-1 border-b border-slate-200 px-5 pt-3">
                {([['overview', 'Tổng quan', 'chart'], ['cash', 'Thu / Chi két', 'cash'], ['close', 'Đóng ca', 'lock']] as const).map(([id, label, icon]) => (
                    <button key={id} onClick={() => setTab(id)} className={`flex items-center gap-2 rounded-t-xl px-4 py-2.5 text-sm font-medium transition ${tab === id ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:bg-slate-100'}`}>
                        <PIcon name={icon} className="h-4 w-4" /> {label}
                    </button>
                ))}
            </div>

            {!s ? (
                <Spinner className="mx-auto my-12 h-6 w-6" />
            ) : tab === 'overview' ? (
                <Overview s={s} />
            ) : tab === 'cash' ? (
                <CashTab s={s} moves={moves.data ?? []} onAdded={() => { qc.invalidateQueries({ queryKey: ['cash-movements'] }); qc.invalidateQueries({ queryKey: ['shift-summary'] }); toast.success('Đã ghi nhận') }} />
            ) : (
                <CloseTab s={s} onDone={onClosed} />
            )}
        </PosModal>
    )
}

function Overview({ s }: { s: ShiftSummary }) {
    const maxH = Math.max(1, ...s.hourly.map((h) => h.revenue))
    const methods = Object.entries(s.by_method)
    const sum = methods.reduce((a, [, v]) => a + v, 0) || 1
    return (
        <div className="space-y-5 p-5">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Kpi label="Doanh thu ca" value={money(s.revenue)} tone="emerald" />
                <Kpi label="Số hóa đơn" value={String(s.orders)} />
                <Kpi label="Trung bình / hóa đơn" value={money(s.average)} />
                <Kpi label="Đã giảm giá" value={money(s.discount)} tone="amber" />
            </div>
            <div className="grid gap-5 md:grid-cols-2">
                <div>
                    <p className="mb-2 text-sm font-semibold text-slate-700">Theo phương thức</p>
                    {methods.length === 0 && <p className="text-sm text-slate-400">Chưa có giao dịch.</p>}
                    <div className="space-y-2.5">
                        {methods.map(([m, v]) => (
                            <div key={m}>
                                <div className="mb-1 flex justify-between text-sm"><span className="text-slate-600">{METHOD_LABEL[m] ?? m}</span><b>{money(v)}</b></div>
                                <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500" style={{ width: `${(v / sum) * 100}%` }} /></div>
                            </div>
                        ))}
                    </div>
                </div>
                <div>
                    <p className="mb-2 text-sm font-semibold text-slate-700">Doanh thu theo giờ</p>
                    {s.hourly.length === 0 ? <p className="text-sm text-slate-400">Chưa có dữ liệu.</p> : (
                        <div className="flex h-28 items-end gap-1.5">
                            {s.hourly.map((h) => (
                                <div key={h.hour} className="group flex flex-1 flex-col items-center gap-1" title={`${h.hour}h: ${money(h.revenue)} (${h.orders} HĐ)`}>
                                    <div className="w-full rounded-t-md bg-gradient-to-t from-emerald-500 to-teal-400 transition group-hover:from-emerald-600" style={{ height: `${Math.max(6, (h.revenue / maxH) * 100)}%` }} />
                                    <span className="text-[10px] text-slate-400">{h.hour}h</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4 text-sm">
                    <p className="mb-2 font-semibold text-slate-700">Đối soát két tiền mặt</p>
                    {([['Tiền đầu ca', s.cash.opening], ['Bán tiền mặt', s.cash.sales], ['Thu thêm', s.cash.in], ['Chi ra', -s.cash.out], ['Hoàn tiền khách', -s.cash.refunds]] as const).map(([l, v]) => (
                        <div key={l} className="flex justify-between py-0.5 text-slate-600"><span>{l}</span><span className={v < 0 ? 'text-rose-600' : ''}>{money(v)}</span></div>
                    ))}
                    <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 font-bold text-emerald-700"><span>Két cần có</span><span>{money(s.cash.expected)}</span></div>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 text-sm">
                    <p className="mb-2 font-semibold text-slate-700">Đổi trả trong ca</p>
                    <p className="text-slate-600">{s.returns.count} phiếu · hoàn <b className="text-rose-600">{money(s.returns.amount)}</b></p>
                    <p className="mt-1 text-xs text-slate-400">Trong đó hoàn tiền mặt {money(s.returns.cash)}. Đã bán {s.items} sản phẩm.</p>
                </div>
            </div>
        </div>
    )
}

function CashTab({ s, moves, onAdded }: { s: ShiftSummary; moves: { id: number; type: 'in' | 'out'; amount: number; reason: string; created_at: string; creator?: { name: string } | null }[]; onAdded: () => void }) {
    const toast = useToast()
    const [type, setType] = useState<'in' | 'out'>('out')
    const [amount, setAmount] = useState('')
    const [reason, setReason] = useState('')

    const add = useMutation({
        mutationFn: () => pos.addMovement({ type, amount: parse(amount), reason: reason.trim() }),
        onSuccess: () => { setAmount(''); setReason(''); onAdded() },
        onError: (e) => toast.error('Không ghi nhận được', errorMessage(e)),
    })

    return (
        <div className="grid gap-5 p-5 md:grid-cols-5">
            <div className="space-y-3 md:col-span-2">
                <div className="flex overflow-hidden rounded-xl ring-1 ring-slate-200">
                    <button onClick={() => setType('out')} className={`flex flex-1 items-center justify-center gap-2 py-2.5 text-sm font-medium ${type === 'out' ? 'bg-rose-600 text-white' : 'bg-white text-slate-600'}`}><PIcon name="arrowOut" className="h-4 w-4" /> Chi ra</button>
                    <button onClick={() => setType('in')} className={`flex flex-1 items-center justify-center gap-2 py-2.5 text-sm font-medium ${type === 'in' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600'}`}><PIcon name="arrowIn" className="h-4 w-4" /> Thu thêm</button>
                </div>
                <input className="input !py-2.5 text-lg font-bold" inputMode="numeric" placeholder="Số tiền" value={amount ? parse(amount).toLocaleString('vi-VN') : ''} onChange={(e) => setAmount(e.target.value)} />
                <input className="input" placeholder={type === 'out' ? 'Lý do chi (mua văn phòng phẩm, nộp tiền về…)' : 'Lý do thu (bù tiền lẻ…)'} value={reason} onChange={(e) => setReason(e.target.value)} />
                <button className="btn w-full !bg-emerald-600 !py-2.5 hover:!bg-emerald-500" disabled={!parse(amount) || reason.trim().length < 3 || add.isPending} onClick={() => add.mutate()}>
                    {add.isPending ? <Spinner /> : <PIcon name="check" className="h-4 w-4" />} Ghi nhận
                </button>
                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Két cần có hiện tại: <b className="text-emerald-700">{money(s.cash.expected)}</b></p>
            </div>
            <div className="md:col-span-3">
                <p className="mb-2 text-sm font-semibold text-slate-700">Lịch sử thu/chi trong ca</p>
                {moves.length === 0 && <p className="py-8 text-center text-sm text-slate-400">Chưa có khoản thu/chi nào.</p>}
                <ul className="space-y-2">
                    {moves.map((m) => (
                        <li key={m.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${m.type === 'in' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}><PIcon name={m.type === 'in' ? 'arrowIn' : 'arrowOut'} className="h-4 w-4" /></span>
                            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-800">{m.reason}</p><p className="text-xs text-slate-400">{dateTime(m.created_at)} · {m.creator?.name}</p></div>
                            <b className={m.type === 'in' ? 'text-emerald-700' : 'text-rose-600'}>{m.type === 'in' ? '+' : '-'}{money(m.amount)}</b>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    )
}

function CloseTab({ s, onDone }: { s: ShiftSummary; onDone: () => void }) {
    const toast = useToast()
    const [counts, setCounts] = useState<Record<number, number>>({})
    const [manual, setManual] = useState('')
    const [note, setNote] = useState('')
    const [confirm, setConfirm] = useState(false)
    const [result, setResult] = useState<ShiftSummary | null>(null)

    const counted = DENOMS.reduce((a, d) => a + d * (counts[d] ?? 0), 0)
    const actual = manual !== '' ? parse(manual) : counted
    const diff = actual - s.cash.expected

    const close = useMutation({
        mutationFn: () => pos.closeShift(actual, note),
        onSuccess: (r) => { setConfirm(false); setResult(r); toast.success('Đã đóng ca', `Chênh lệch ${money(r.shift.difference ?? 0)}`) },
        onError: (e) => { setConfirm(false); toast.error('Không đóng được ca', errorMessage(e)) },
    })

    if (result) {
        const d = result.shift.difference ?? 0
        return (
            <div className="space-y-4 p-8 text-center">
                <span className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${d === 0 ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}><PIcon name={d === 0 ? 'check' : 'alert'} className="h-8 w-8" /></span>
                <h3 className="text-lg font-bold text-slate-800">Ca đã được đóng</h3>
                <p className="text-sm text-slate-500">{result.orders} hóa đơn · doanh thu <b>{money(result.revenue)}</b></p>
                <p className={`text-sm font-semibold ${d === 0 ? 'text-emerald-600' : d > 0 ? 'text-amber-600' : 'text-rose-600'}`}>
                    {d === 0 ? 'Két khớp hoàn toàn' : d > 0 ? `Thừa ${money(d)}` : `Thiếu ${money(-d)}`}
                </p>
                <button className="btn !bg-emerald-600 hover:!bg-emerald-500" onClick={onDone}>Hoàn tất</button>
            </div>
        )
    }

    return (
        <div className="grid gap-5 p-5 md:grid-cols-5">
            <div className="md:col-span-3">
                <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold text-slate-700">Kiểm đếm tiền trong két</p>
                    <button className="text-xs text-slate-400 hover:text-slate-600" onClick={() => { setCounts({}); setManual('') }}>Xóa đếm</button>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {DENOMS.map((d) => (
                        <label key={d} className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-center focus-within:border-emerald-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-100">
                            <span className="block text-[11px] font-semibold text-slate-500">{(d / 1000).toLocaleString('vi-VN')}k</span>
                            <input type="number" min={0} placeholder="0" className="w-full bg-transparent text-center text-sm font-semibold outline-none" value={counts[d] ?? ''}
                                   onChange={(e) => { setManual(''); setCounts((c) => ({ ...c, [d]: Math.max(0, Number(e.target.value)) })) }} />
                        </label>
                    ))}
                </div>
                <input className="input mt-3" inputMode="numeric" placeholder="Hoặc nhập tổng tiền thực tế" value={manual === '' ? '' : parse(manual).toLocaleString('vi-VN')} onChange={(e) => setManual(e.target.value)} />
                <input className="input mt-3" placeholder="Ghi chú đóng ca (nếu có chênh lệch, nêu lý do)" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className="space-y-3 md:col-span-2">
                <div className="rounded-2xl bg-slate-50 p-4 text-sm">
                    <div className="flex justify-between py-0.5 text-slate-600"><span>Két cần có</span><b>{money(s.cash.expected)}</b></div>
                    <div className="flex justify-between py-0.5 text-slate-600"><span>Thực đếm</span><b>{money(actual)}</b></div>
                    <div className={`mt-2 flex justify-between border-t border-slate-200 pt-2 text-base font-bold ${diff === 0 ? 'text-emerald-700' : diff > 0 ? 'text-amber-600' : 'text-rose-600'}`}>
                        <span>{diff === 0 ? 'Khớp' : diff > 0 ? 'Thừa' : 'Thiếu'}</span><span>{money(Math.abs(diff))}</span>
                    </div>
                </div>
                <button className="btn-danger w-full !py-2.5" disabled={actual === 0 && counted === 0 && manual === ''} onClick={() => setConfirm(true)}><PIcon name="lock" className="h-4 w-4" /> Đóng ca</button>
                <p className="text-xs text-slate-400">Sau khi đóng ca bạn không thể bán tiếp cho đến khi mở ca mới.</p>
            </div>
            {confirm && (
                <Confirm danger title="Đóng ca bán hàng?" confirmLabel="Đóng ca" busy={close.isPending}
                         message={`Thực đếm ${money(actual)}, ${diff === 0 ? 'khớp với sổ sách' : diff > 0 ? `thừa ${money(diff)}` : `thiếu ${money(-diff)}`}. Thao tác này không hoàn tác được.`}
                         onConfirm={() => close.mutate()} onCancel={() => setConfirm(false)} />
            )}
        </div>
    )
}