import { useState, type Dispatch } from 'react'
import { useQuery } from '@tanstack/react-query'
import { errorMessage } from '../../../lib/api'
import { money } from '../../../lib/format'
import { Spinner } from '../../../components/ui/Icons'
import { useToast } from '../../../components/ui/Toast'
import type { CartAction, Totals } from '../cart'
import { pos } from '../posApi'
import { PIcon } from '../PosIcons'
import type { CartLine, CartState, PosConfig } from '../types'
import { TierBadge } from './CustomerModal'

interface Props {
    cart: CartState
    totals: Totals
    cfg: PosConfig
    dispatch: Dispatch<CartAction>
    onCustomer: () => void
    onPay: () => void
    onHold: () => void
    onClear: () => void
    holding: boolean
}

const parseVnd = (s: string) => Number(s.replace(/\D/g, '')) || 0

function Line({ l, dispatch }: { l: CartLine; dispatch: Dispatch<CartAction> }) {
    const [editing, setEditing] = useState(false)
    const gross = l.qty * l.price
    const over = l.qty > l.available
    return (
        <li className={`rounded-xl border p-2.5 transition ${over ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200 bg-white'}`}>
            <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-800">{l.name}</p>
                    <p className="truncate text-xs text-slate-500">{l.variantName} · {l.sku}</p>
                </div>
                <button onClick={() => dispatch({ type: 'remove', id: l.variantId })} className="rounded-lg p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500" aria-label="Xóa dòng">
                    <PIcon name="trash" className="h-4 w-4" />
                </button>
            </div>

            <div className="mt-2 flex items-center gap-2">
                <div className="flex items-center rounded-lg bg-slate-100">
                    <button onClick={() => dispatch({ type: 'qty', id: l.variantId, qty: l.qty - 1 })} className="p-1.5 text-slate-600 hover:text-rose-600"><PIcon name="minus" className="h-4 w-4" /></button>
                    <input
                        value={l.qty}
                        inputMode="numeric"
                        onChange={(e) => dispatch({ type: 'qty', id: l.variantId, qty: Number(e.target.value.replace(/\D/g, '')) })}
                        onFocus={(e) => e.target.select()}
                        className="w-10 bg-transparent text-center text-sm font-bold text-slate-800 outline-none"
                    />
                    <button onClick={() => dispatch({ type: 'qty', id: l.variantId, qty: l.qty + 1 })} className="p-1.5 text-slate-600 hover:text-emerald-600"><PIcon name="plus" className="h-4 w-4" /></button>
                </div>
                <span className="text-xs text-slate-400">× {money(l.price)}</span>
                <button onClick={() => setEditing((v) => !v)} className={`ml-auto flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs transition ${l.discount > 0 ? 'bg-rose-50 font-semibold text-rose-600' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'}`}>
                    <PIcon name="tag" className="h-3.5 w-3.5" /> {l.discount > 0 ? `-${money(l.discount)}` : 'Giảm'}
                </button>
                <span className="min-w-[84px] text-right text-sm font-bold text-slate-900">{money(gross - Math.min(l.discount, gross))}</span>
            </div>

            {editing && (
                <div className="fade-in mt-2 flex items-center gap-2">
                    <input autoFocus className="input !py-1.5" inputMode="numeric" placeholder="Số tiền giảm cho dòng này (đ)"
                           value={l.discount ? l.discount.toLocaleString('vi-VN') : ''}
                           onChange={(e) => dispatch({ type: 'discount', id: l.variantId, value: Math.min(parseVnd(e.target.value), gross) })}
                           onKeyDown={(e) => e.key === 'Enter' && setEditing(false)} />
                    <button className="btn-outline !px-2.5 !py-1.5" onClick={() => setEditing(false)}><PIcon name="check" className="h-4 w-4" /></button>
                </div>
            )}
            {over && <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-amber-700"><PIcon name="alert" className="h-3.5 w-3.5" /> Vượt tồn khả dụng (còn {l.available})</p>}
        </li>
    )
}

export default function CartPanel({ cart, totals, cfg, dispatch, onCustomer, onPay, onHold, onClear, holding }: Props) {
    const toast = useToast()
    const [code, setCode] = useState('')
    const [checking, setChecking] = useState(false)
    const [manualOpen, setManualOpen] = useState(false)
    const [manualMode, setManualMode] = useState<'vnd' | 'pct'>('vnd')
    const [manualInput, setManualInput] = useState('')

    const vouchers = useQuery({ queryKey: ['pos-vouchers'], queryFn: pos.vouchers, staleTime: 60_000 })
    const empty = cart.lines.length === 0
    const base = totals.gross - totals.lineDiscount

    async function applyVoucher(c: string) {
        const value = c.trim()
        if (!value) return
        setChecking(true)
        try {
            const r = await pos.validateVoucher(value, base - totals.manual)
            dispatch({ type: 'voucher', voucher: r.voucher })
            setCode('')
            toast.success('Đã áp dụng voucher', `${r.voucher.code}: giảm ${money(r.discount)}`)
        } catch (e) {
            toast.error('Voucher không dùng được', errorMessage(e))
        } finally {
            setChecking(false)
        }
    }

    function applyManual() {
        const n = parseVnd(manualInput)
        const amount = manualMode === 'pct' ? Math.floor((base * Math.min(n, 100)) / 100) : n
        if (amount > totals.maxManual) {
            toast.warning('Vượt hạn mức giảm giá', `Bạn được giảm tối đa ${cfg.max_discount_percent}% (${money(totals.maxManual)}). Cần quản lý duyệt mức cao hơn.`)
            dispatch({ type: 'manual', value: totals.maxManual })
        } else dispatch({ type: 'manual', value: amount })
        setManualOpen(false)
    }

    return (
        <aside className="flex w-full shrink-0 flex-col border-l border-slate-200 bg-slate-50 lg:w-[440px] xl:w-[500px]">
            {/* Khách hàng */}
            <div className="border-b border-slate-200 bg-white p-3">
                {cart.customer ? (
                    <div className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 p-2.5 ring-1 ring-emerald-100">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 font-bold text-white">{cart.customer.name.split(' ').slice(-1)[0]?.[0]?.toUpperCase()}</span>
                        <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-2 truncate text-sm font-semibold text-slate-800">{cart.customer.name} <TierBadge tier={cart.customer.tier} /></p>
                            <p className="text-xs text-slate-500">{cart.customer.phone ?? cart.customer.code} · <span className="font-semibold text-violet-600">{cart.customer.points.toLocaleString('vi-VN')} điểm</span></p>
                        </div>
                        <button onClick={onCustomer} className="rounded-lg px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100">Đổi</button>
                        <button onClick={() => dispatch({ type: 'customer', customer: null })} className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-rose-500"><PIcon name="x" className="h-4 w-4" /></button>
                    </div>
                ) : (
                    <button onClick={onCustomer} className="flex w-full items-center gap-3 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-left text-sm text-slate-500 transition hover:border-emerald-400 hover:bg-emerald-50/50 hover:text-emerald-700">
                        <PIcon name="userPlus" className="h-5 w-5" /> Khách lẻ — bấm để gắn khách hàng <kbd className="ml-auto rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold">F4</kbd>
                    </button>
                )}
            </div>

            {/* Danh sách hàng */}
            <div className="flex items-center justify-between px-4 pt-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <PIcon name="receipt" className="h-4 w-4 text-emerald-600" /> Giỏ hàng
                    {!empty && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">{totals.count}</span>}
                </h2>
                {!empty && <button onClick={onClear} className="text-xs text-slate-400 hover:text-rose-500">Xóa hết (F7)</button>}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
                {empty ? (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
                        <PIcon name="scan" className="h-14 w-14" stroke={1.1} />
                        <p className="text-sm font-medium text-slate-500">Giỏ hàng đang trống</p>
                        <p className="text-xs">Quét mã vạch hoặc chọn sản phẩm bên trái</p>
                    </div>
                ) : (
                    <ul className="space-y-2">{cart.lines.map((l) => <Line key={l.variantId} l={l} dispatch={dispatch} />)}</ul>
                )}
            </div>

            {/* Ưu đãi + tổng tiền */}
            <div className="space-y-3 border-t border-slate-200 bg-white p-3">
                {/* Voucher */}
                {cart.voucher ? (
                    <div className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm ring-1 ${totals.voucherError ? 'bg-amber-50 text-amber-800 ring-amber-200' : 'bg-emerald-50 text-emerald-800 ring-emerald-200'}`}>
                        <PIcon name="gift" className="h-4 w-4" />
                        <span className="min-w-0 flex-1 truncate"><b>{cart.voucher.code}</b> · {totals.voucherError ?? cart.voucher.name}</span>
                        {!totals.voucherError && <b>-{money(totals.voucherDiscount)}</b>}
                        <button onClick={() => dispatch({ type: 'voucher', voucher: null })} className="rounded p-0.5 hover:bg-white/60"><PIcon name="x" className="h-4 w-4" /></button>
                    </div>
                ) : (
                    <div>
                        <div className="flex gap-2">
                            <input className="input !py-2 uppercase" placeholder="Nhập mã voucher" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && applyVoucher(code)} disabled={empty} />
                            <button className="btn-outline" disabled={empty || !code.trim() || checking} onClick={() => applyVoucher(code)}>{checking ? <Spinner /> : 'Áp dụng'}</button>
                        </div>
                        {!empty && !!vouchers.data?.length && (
                            <div className="mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
                                {vouchers.data.map((v) => (
                                    <button key={v.id} onClick={() => applyVoucher(v.code)} title={v.name} className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200 transition hover:bg-amber-100">
                                        {v.code} · {v.type === 'percent' ? `-${v.value}%` : `-${money(v.value)}`}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Điểm tích lũy */}
                {cart.customer && cart.customer.points > 0 && !empty && (
                    <div className="flex items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 ring-1 ring-violet-100">
                        <PIcon name="star" className="h-4 w-4 text-violet-600" />
                        <span className="text-sm text-violet-800">Dùng điểm</span>
                        <input className="w-20 rounded-lg border border-violet-200 bg-white px-2 py-1 text-center text-sm font-semibold outline-none focus:ring-2 focus:ring-violet-200"
                               inputMode="numeric" value={totals.pointsUsed || ''} placeholder="0" onChange={(e) => dispatch({ type: 'points', value: Math.min(parseVnd(e.target.value), totals.maxPoints) })} />
                        <span className="text-xs text-violet-600">/ {totals.maxPoints}</span>
                        <button className="ml-auto text-xs font-semibold text-violet-700 hover:underline" onClick={() => dispatch({ type: 'points', value: totals.pointsUsed === totals.maxPoints ? 0 : totals.maxPoints })}>
                            {totals.pointsUsed === totals.maxPoints && totals.maxPoints > 0 ? 'Bỏ' : 'Tối đa'}
                        </button>
                    </div>
                )}

                {/* Giảm giá tay + ghi chú */}
                <div className="flex gap-2">
                    <button disabled={empty} onClick={() => { setManualOpen((v) => !v); setManualInput('') }} className="btn-outline flex-1 !py-1.5 text-xs">
                        <PIcon name="tag" className="h-3.5 w-3.5" /> {totals.manual > 0 ? `Giảm tay -${money(totals.manual)}` : 'Giảm giá hóa đơn'}
                    </button>
                    <input className="input !py-1.5 text-xs" placeholder="Ghi chú đơn…" value={cart.note} onChange={(e) => dispatch({ type: 'note', value: e.target.value })} />
                </div>
                {manualOpen && (
                    <div className="fade-in flex items-center gap-2 rounded-xl bg-slate-50 p-2 ring-1 ring-slate-200">
                        <div className="flex overflow-hidden rounded-lg ring-1 ring-slate-200">
                            {(['vnd', 'pct'] as const).map((m) => (
                                <button key={m} onClick={() => setManualMode(m)} className={`px-2.5 py-1.5 text-xs font-semibold ${manualMode === m ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600'}`}>{m === 'vnd' ? 'đ' : '%'}</button>
                            ))}
                        </div>
                        <input autoFocus className="input !py-1.5" inputMode="numeric" placeholder={manualMode === 'pct' ? 'Ví dụ 5' : 'Ví dụ 20000'} value={manualInput} onChange={(e) => setManualInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && applyManual()} />
                        <button className="btn !bg-emerald-600 !py-1.5 hover:!bg-emerald-500" onClick={applyManual}>Áp dụng</button>
                        {totals.manual > 0 && <button className="btn-outline !py-1.5" onClick={() => { dispatch({ type: 'manual', value: 0 }); setManualOpen(false) }}>Bỏ</button>}
                    </div>
                )}
                {!cfg.is_manager && manualOpen && <p className="-mt-1 text-[11px] text-slate-400">Thu ngân được giảm tối đa {cfg.max_discount_percent}% giá trị hóa đơn.</p>}

                {/* Tổng kết */}
                <dl className="space-y-1 text-sm">
                    <div className="flex justify-between text-slate-500"><dt>Tạm tính</dt><dd>{money(totals.gross)}</dd></div>
                    {totals.lineDiscount > 0 && <div className="flex justify-between text-rose-600"><dt>Giảm giá dòng</dt><dd>-{money(totals.lineDiscount)}</dd></div>}
                    {totals.manual > 0 && <div className="flex justify-between text-rose-600"><dt>Giảm giá hóa đơn</dt><dd>-{money(totals.manual)}</dd></div>}
                    {totals.voucherDiscount > 0 && <div className="flex justify-between text-rose-600"><dt>Voucher</dt><dd>-{money(totals.voucherDiscount)}</dd></div>}
                    {totals.pointsDiscount > 0 && <div className="flex justify-between text-violet-600"><dt>Điểm ({totals.pointsUsed})</dt><dd>-{money(totals.pointsDiscount)}</dd></div>}
                    <div className="flex items-end justify-between border-t border-dashed border-slate-200 pt-2">
                        <dt className="text-sm font-semibold text-slate-700">Khách cần trả</dt>
                        <dd className="text-3xl font-extrabold tracking-tight text-emerald-700">{money(totals.total)}</dd>
                    </div>
                    {totals.earnPoints > 0 && <p className="text-right text-xs text-violet-600">+{totals.earnPoints} điểm sau khi thanh toán</p>}
                </dl>

                <div className="flex gap-2">
                    <button disabled={empty || holding} onClick={onHold} className="btn-outline flex-1 !py-3">
                        {holding ? <Spinner /> : <PIcon name="pause" className="h-4 w-4" />} Giữ đơn <kbd className="rounded bg-slate-100 px-1 text-[10px]">F9</kbd>
                    </button>
                    <button disabled={empty || totals.overStock} onClick={onPay}
                            className="btn flex-[2] !rounded-xl !bg-gradient-to-r !from-emerald-500 !to-teal-600 !py-3 text-base font-bold shadow-lg shadow-emerald-600/25 hover:!from-emerald-400 hover:!to-teal-500">
                        <PIcon name="cash" className="h-5 w-5" /> THANH TOÁN <kbd className="rounded bg-white/20 px-1.5 text-[11px]">F8</kbd>
                    </button>
                </div>
                {totals.overStock && <p className="-mt-1 text-center text-xs font-medium text-amber-700">Có sản phẩm vượt tồn — giảm số lượng để thanh toán.</p>}
            </div>
        </aside>
    )
}