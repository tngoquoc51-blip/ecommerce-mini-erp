import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { api, errorMessage } from '../../../lib/api'
import { money } from '../../../lib/format'
import { Spinner } from '../../../components/ui/Icons'
import { useToast } from '../../../components/ui/Toast'
import type { Branch } from '../../../types'
import { useAuth } from '../../auth/AuthContext'
import { DENOMS } from '../constants'
import { pos } from '../posApi'
import { PIcon } from '../PosIcons'

/** Màn hình mở ca: chọn chi nhánh, kiểm đếm tiền đầu ca theo mệnh giá. */
export default function ShiftGate() {
    const { user } = useAuth()
    const toast = useToast()
    const qc = useQueryClient()
    const navigate = useNavigate()

    const branches = useQuery({ queryKey: ['branches'], queryFn: () => api.get<Branch[]>('/branches').then((r) => r.data) })
    const stores = (branches.data ?? []).filter((b) => b.type === 'store')

    const [branchId, setBranchId] = useState<number | ''>(user?.default_branch_id ?? '')
    const [counts, setCounts] = useState<Record<number, number>>({})
    const [manual, setManual] = useState('')

    const counted = DENOMS.reduce((s, d) => s + d * (counts[d] ?? 0), 0)
    const opening = manual !== '' ? Number(manual.replace(/\D/g, '')) : counted
    const effectiveBranch = branchId || (stores.length === 1 ? stores[0].id : '')

    const open = useMutation({
        mutationFn: () => pos.openShift(Number(effectiveBranch), opening),
        onSuccess: () => {
            toast.success('Đã mở ca', `Tiền đầu ca ${money(opening)}. Chúc bạn một ca bán hàng thuận lợi!`)
            qc.invalidateQueries({ queryKey: ['shift'] })
        },
        onError: (e) => toast.error('Không mở được ca', errorMessage(e)),
    })

    return (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-900">
            <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl blob-a" />
            <div className="pointer-events-none absolute -right-24 bottom-10 h-80 w-80 rounded-full bg-teal-400/20 blur-3xl blob-b" />

            <div className="relative mx-auto flex min-h-full max-w-5xl items-center p-4">
                <div className="rise grid w-full overflow-hidden rounded-3xl bg-white shadow-2xl lg:grid-cols-5">
                    <div className="relative hidden flex-col justify-between bg-gradient-to-b from-emerald-600 to-teal-700 p-8 text-white lg:col-span-2 lg:flex">
                        <div>
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                <PIcon name="store" className="h-6 w-6" />
              </span>
                            <h1 className="mt-5 text-2xl font-bold leading-tight">Mở ca bán hàng</h1>
                            <p className="mt-2 text-sm text-emerald-50/80">Kiểm đếm tiền trong két trước khi bán để cuối ca đối soát chính xác.</p>
                        </div>
                        <ul className="space-y-3 text-sm text-emerald-50/90">
                            {['Quét mã vạch & bán nhanh bằng phím tắt', 'Voucher, điểm tích lũy, thanh toán nhiều hình thức', 'Giữ đơn, đổi trả, in hóa đơn K80'].map((t) => (
                                <li key={t} className="flex items-start gap-2"><PIcon name="check" className="mt-0.5 h-4 w-4 shrink-0" />{t}</li>
                            ))}
                        </ul>
                        <p className="text-xs text-emerald-100/60">Thu ngân: {user?.name}</p>
                    </div>

                    <div className="space-y-5 p-6 sm:p-8 lg:col-span-3">
                        <div>
                            <label className="mb-1.5 block text-sm font-medium text-slate-700">Chi nhánh / cửa hàng</label>
                            <select className="input !py-2.5" value={effectiveBranch} onChange={(e) => setBranchId(Number(e.target.value))}>
                                <option value="">Chọn chi nhánh</option>
                                {stores.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                            </select>
                        </div>

                        <div>
                            <div className="mb-2 flex items-center justify-between">
                                <label className="text-sm font-medium text-slate-700">Kiểm đếm tiền đầu ca</label>
                                <button className="text-xs text-slate-400 hover:text-slate-600" onClick={() => { setCounts({}); setManual('') }}>Xóa đếm</button>
                            </div>
                            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                                {DENOMS.map((d) => (
                                    <label key={d} className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-center focus-within:border-emerald-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-100">
                                        <span className="block text-[11px] font-semibold text-slate-500">{(d / 1000).toLocaleString('vi-VN')}k</span>
                                        <input type="number" min={0} className="w-full bg-transparent text-center text-sm font-semibold outline-none" placeholder="0"
                                               value={counts[d] ?? ''} onChange={(e) => { setManual(''); setCounts((c) => ({ ...c, [d]: Math.max(0, Number(e.target.value)) })) }} />
                                    </label>
                                ))}
                            </div>
                            <div className="mt-3 flex items-center gap-3">
                                <input className="input" inputMode="numeric" placeholder="Hoặc nhập tổng tiền đầu ca"
                                       value={manual === '' ? '' : Number(manual.replace(/\D/g, '')).toLocaleString('vi-VN')} onChange={(e) => setManual(e.target.value)} />
                            </div>
                        </div>

                        <div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3 ring-1 ring-emerald-100">
                            <span className="text-sm text-emerald-800">Tiền đầu ca</span>
                            <span className="text-xl font-bold text-emerald-700">{money(opening)}</span>
                        </div>

                        <div className="flex gap-3">
                            <button className="btn-outline" onClick={() => navigate('/app')}><PIcon name="exit" className="h-4 w-4" /> Thoát</button>
                            <button className="btn flex-1 !bg-gradient-to-r !from-emerald-500 !to-teal-600 !py-3 text-base" disabled={!effectiveBranch || open.isPending} onClick={() => open.mutate()}>
                                {open.isPending ? <Spinner /> : <PIcon name="play" className="h-4 w-4" />} Bắt đầu ca bán hàng
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}