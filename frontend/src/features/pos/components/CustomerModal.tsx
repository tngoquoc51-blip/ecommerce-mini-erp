import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { errorMessage } from '../../../lib/api'
import { Spinner } from '../../../components/ui/Icons'
import { useToast } from '../../../components/ui/Toast'
import { TIERS } from '../constants'
import { pos } from '../posApi'
import { PIcon } from '../PosIcons'
import type { PosCustomer } from '../types'
import PosModal from './PosModal'

export function TierBadge({ tier }: { tier: string }) {
    const t = TIERS[tier] ?? TIERS.standard
    return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${t.cls}`}>{t.label}</span>
}

interface Props {
    onPick: (c: PosCustomer | null) => void
    onClose: () => void
}

/** Tìm khách theo SĐT/tên hoặc tạo nhanh khách mới ngay tại quầy. */
export default function CustomerModal({ onPick, onClose }: Props) {
    const toast = useToast()
    const [q, setQ] = useState('')
    const [dq, setDq] = useState('')
    const [creating, setCreating] = useState(false)
    const [name, setName] = useState('')
    const [phone, setPhone] = useState('')

    useEffect(() => {
        const t = window.setTimeout(() => setDq(q.trim()), 250)
        return () => window.clearTimeout(t)
    }, [q])

    const list = useQuery({ queryKey: ['pos-customers', dq], queryFn: () => pos.customers(dq) })

    const create = useMutation({
        mutationFn: () => pos.createCustomer({ name: name.trim(), phone: phone.trim() }),
        onSuccess: (c) => {
            toast.success('Đã tạo khách hàng', `${c.name} · ${c.phone}`)
            onPick({ ...c, points: c.points ?? 0, tier: c.tier ?? 'standard' })
        },
        onError: (e) => toast.error('Không tạo được khách', errorMessage(e)),
    })

    return (
        <PosModal title="Khách hàng" subtitle="Gắn khách để tích điểm và dùng ưu đãi" icon="user" onClose={onClose}>
            <div className="space-y-4 p-5">
                {!creating ? (
                    <>
                        <div className="flex gap-2">
                            <div className="relative flex-1">
                                <PIcon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input autoFocus className="input !pl-9" placeholder="Số điện thoại hoặc tên khách…" value={q} onChange={(e) => setQ(e.target.value)} />
                            </div>
                            <button className="btn !bg-emerald-600 hover:!bg-emerald-500" onClick={() => { setCreating(true); setPhone(/^\d+$/.test(q) ? q : ''); setName(/^\d+$/.test(q) ? '' : q) }}>
                                <PIcon name="userPlus" className="h-4 w-4" /> Khách mới
                            </button>
                        </div>

                        <div className="max-h-80 space-y-2 overflow-y-auto">
                            {list.isLoading && <p className="py-6 text-center text-sm text-slate-400"><Spinner className="mx-auto h-5 w-5" /></p>}
                            {list.data?.length === 0 && <p className="py-6 text-center text-sm text-slate-400">Không tìm thấy khách. Bấm “Khách mới” để tạo.</p>}
                            {list.data?.map((c) => (
                                <button key={c.id} onClick={() => onPick(c)} className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-emerald-400 hover:bg-emerald-50/50">
                                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 font-bold text-emerald-700">{c.name.split(' ').slice(-1)[0]?.[0]?.toUpperCase()}</span>
                                    <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2"><b className="truncate text-sm text-slate-800">{c.name}</b><TierBadge tier={c.tier} /></span>
                    <span className="text-xs text-slate-500">{c.phone ?? 'Chưa có SĐT'} · {c.code}</span>
                  </span>
                                    <span className="flex items-center gap-1 rounded-lg bg-violet-50 px-2 py-1 text-sm font-semibold text-violet-700">
                    <PIcon name="star" className="h-4 w-4" /> {c.points.toLocaleString('vi-VN')}
                  </span>
                                </button>
                            ))}
                        </div>
                    </>
                ) : (
                    <div className="space-y-3">
                        <div>
                            <label className="mb-1 block text-sm font-medium text-slate-700">Họ tên</label>
                            <input autoFocus className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nguyễn Văn A" />
                        </div>
                        <div>
                            <label className="mb-1 block text-sm font-medium text-slate-700">Số điện thoại</label>
                            <input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xxxxxxxx" />
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                            <button className="btn-outline" onClick={() => setCreating(false)}>Quay lại</button>
                            <button className="btn !bg-emerald-600 hover:!bg-emerald-500" disabled={!name.trim() || phone.trim().length < 9 || create.isPending} onClick={() => create.mutate()}>
                                {create.isPending ? <Spinner /> : <PIcon name="check" className="h-4 w-4" />} Tạo & chọn khách
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </PosModal>
    )
}