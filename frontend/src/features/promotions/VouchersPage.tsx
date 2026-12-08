import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, errorMessage } from '../../lib/api'
import { dateTime, money } from '../../lib/format'
import { Spinner } from '../../components/ui/Icons'
import { useToast } from '../../components/ui/Toast'
import PosModal from '../pos/components/PosModal'
import { PIcon } from '../pos/PosIcons'
import type { VoucherAdmin } from '../pos/types'

interface Form {
    code: string
    name: string
    type: 'percent' | 'fixed'
    value: string
    min_order: string
    max_discount: string
    starts_at: string
    ends_at: string
    usage_limit: string
}

const blank: Form = { code: '', name: '', type: 'percent', value: '', min_order: '0', max_discount: '', starts_at: '', ends_at: '', usage_limit: '' }

// <input type="datetime-local"> dùng giờ máy; gửi lên server dạng ISO để không lệch múi giờ
const toLocal = (iso: string | null) => {
    if (!iso) return ''
    const d = new Date(iso)
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const toIso = (local: string) => (local ? new Date(local).toISOString() : null)
const numOrNull = (s: string) => (s.trim() === '' ? null : Number(s))

function status(v: VoucherAdmin) {
    if (!v.is_active) return { label: 'Đã tắt', cls: 'bg-slate-100 text-slate-500' }
    if (v.ends_at && new Date(v.ends_at) < new Date()) return { label: 'Hết hạn', cls: 'bg-rose-50 text-rose-600' }
    if (v.starts_at && new Date(v.starts_at) > new Date()) return { label: 'Chưa bắt đầu', cls: 'bg-sky-50 text-sky-600' }
    if (v.usage_limit !== null && v.used_count >= v.usage_limit) return { label: 'Hết lượt', cls: 'bg-amber-50 text-amber-700' }
    return { label: 'Đang chạy', cls: 'bg-emerald-50 text-emerald-700' }
}

/** Quản lý voucher / khuyến mãi — thu ngân dùng mã này ở màn hình POS. */
export default function VouchersPage() {
    const toast = useToast()
    const qc = useQueryClient()
    const [editing, setEditing] = useState<{ id: number | null; form: Form } | null>(null)

    const list = useQuery({ queryKey: ['vouchers-admin'], queryFn: () => api.get<VoucherAdmin[]>('/vouchers').then((r) => r.data) })

    const save = useMutation({
        mutationFn: (e: { id: number | null; form: Form }) => {
            const f = e.form
            const body = {
                code: f.code.trim(), name: f.name.trim(), type: f.type, value: Number(f.value), min_order: Number(f.min_order || 0),
                max_discount: f.type === 'percent' ? numOrNull(f.max_discount) : null,
                starts_at: toIso(f.starts_at), ends_at: toIso(f.ends_at), usage_limit: numOrNull(f.usage_limit),
            }
            return e.id ? api.put(`/vouchers/${e.id}`, body) : api.post('/vouchers', body)
        },
        onSuccess: () => {
            toast.success('Đã lưu voucher')
            setEditing(null)
            qc.invalidateQueries({ queryKey: ['vouchers-admin'] })
            qc.invalidateQueries({ queryKey: ['pos-vouchers'] })
        },
        onError: (e) => toast.error('Không lưu được', errorMessage(e)),
    })

    const toggle = useMutation({
        mutationFn: (id: number) => api.post(`/vouchers/${id}/toggle`),
        onSuccess: () => { qc.invalidateQueries({ queryKey: ['vouchers-admin'] }); qc.invalidateQueries({ queryKey: ['pos-vouchers'] }) },
        onError: (e) => toast.error('Không đổi được trạng thái', errorMessage(e)),
    })

    const set = (p: Partial<Form>) => setEditing((e) => (e ? { ...e, form: { ...e.form, ...p } } : e))
    const f = editing?.form

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-bold text-slate-800">Khuyến mãi & Voucher</h1>
                    <p className="text-sm text-slate-500">Tạo mã giảm giá để thu ngân áp dụng khi bán hàng tại quầy.</p>
                </div>
                <button className="btn !bg-emerald-600 hover:!bg-emerald-500" onClick={() => setEditing({ id: null, form: blank })}>
                    <PIcon name="plus" className="h-4 w-4" /> Tạo voucher
                </button>
            </div>

            <div className="card !p-0 overflow-hidden">
                {list.isLoading ? <Spinner className="mx-auto my-10 h-6 w-6" /> : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                            <tr><th className="px-4 py-3">Mã</th><th className="px-4 py-3">Ưu đãi</th><th className="px-4 py-3">Đơn tối thiểu</th><th className="px-4 py-3">Hiệu lực</th><th className="px-4 py-3">Đã dùng</th><th className="px-4 py-3">Trạng thái</th><th className="px-4 py-3" /></tr>
                            </thead>
                            <tbody>
                            {list.data?.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-slate-400">Chưa có voucher nào.</td></tr>}
                            {list.data?.map((v) => {
                                const st = status(v)
                                return (
                                    <tr key={v.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                                        <td className="px-4 py-3"><b className="text-slate-800">{v.code}</b><p className="text-xs text-slate-500">{v.name}</p></td>
                                        <td className="px-4 py-3 font-semibold text-emerald-700">{v.type === 'percent' ? `${v.value}%${v.max_discount ? ` (tối đa ${money(v.max_discount)})` : ''}` : money(v.value)}</td>
                                        <td className="px-4 py-3">{money(v.min_order)}</td>
                                        <td className="px-4 py-3 text-xs text-slate-500">{v.starts_at ? dateTime(v.starts_at) : 'Ngay'} → {v.ends_at ? dateTime(v.ends_at) : 'Không giới hạn'}</td>
                                        <td className="px-4 py-3">{v.used_count}{v.usage_limit ? ` / ${v.usage_limit}` : ''}</td>
                                        <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${st.cls}`}>{st.label}</span></td>
                                        <td className="px-4 py-3 text-right">
                                            <button className="btn-outline !px-2.5 !py-1 text-xs" onClick={() => toggle.mutate(v.id)}>{v.is_active ? 'Tắt' : 'Bật'}</button>{' '}
                                            <button className="btn-outline !px-2.5 !py-1 text-xs" onClick={() => setEditing({ id: v.id, form: { code: v.code, name: v.name, type: v.type, value: String(v.value), min_order: String(v.min_order), max_discount: v.max_discount ? String(v.max_discount) : '', starts_at: toLocal(v.starts_at), ends_at: toLocal(v.ends_at), usage_limit: v.usage_limit ? String(v.usage_limit) : '' } })}>Sửa</button>
                                        </td>
                                    </tr>
                                )
                            })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {editing && f && (
                <PosModal size="md" title={editing.id ? 'Sửa voucher' : 'Tạo voucher'} icon="gift" onClose={() => setEditing(null)}
                          footer={<>
                              <button className="btn-outline" onClick={() => setEditing(null)}>Hủy</button>
                              <button className="btn !bg-emerald-600 hover:!bg-emerald-500" disabled={!f.code || !f.name || !f.value || save.isPending} onClick={() => save.mutate(editing)}>
                                  {save.isPending ? <Spinner /> : <PIcon name="check" className="h-4 w-4" />} Lưu
                              </button>
                          </>}>
                    <div className="grid gap-3 p-5 sm:grid-cols-2">
                        <div><label className="mb-1 block text-sm font-medium text-slate-700">Mã voucher</label><input className="input uppercase" value={f.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} placeholder="VD: TET2027" /></div>
                        <div><label className="mb-1 block text-sm font-medium text-slate-700">Tên chương trình</label><input className="input" value={f.name} onChange={(e) => set({ name: e.target.value })} /></div>
                        <div><label className="mb-1 block text-sm font-medium text-slate-700">Loại giảm</label>
                            <select className="input" value={f.type} onChange={(e) => set({ type: e.target.value as Form['type'] })}><option value="percent">Phần trăm (%)</option><option value="fixed">Số tiền cố định (đ)</option></select></div>
                        <div><label className="mb-1 block text-sm font-medium text-slate-700">Giá trị {f.type === 'percent' ? '(%)' : '(đ)'}</label><input className="input" inputMode="numeric" value={f.value} onChange={(e) => set({ value: e.target.value.replace(/[^\d.]/g, '') })} /></div>
                        <div><label className="mb-1 block text-sm font-medium text-slate-700">Đơn tối thiểu (đ)</label><input className="input" inputMode="numeric" value={f.min_order} onChange={(e) => set({ min_order: e.target.value.replace(/\D/g, '') })} /></div>
                        {f.type === 'percent' && <div><label className="mb-1 block text-sm font-medium text-slate-700">Giảm tối đa (đ)</label><input className="input" inputMode="numeric" value={f.max_discount} onChange={(e) => set({ max_discount: e.target.value.replace(/\D/g, '') })} placeholder="Không giới hạn" /></div>}
                        <div><label className="mb-1 block text-sm font-medium text-slate-700">Bắt đầu</label><input type="datetime-local" className="input" value={f.starts_at} onChange={(e) => set({ starts_at: e.target.value })} /></div>
                        <div><label className="mb-1 block text-sm font-medium text-slate-700">Kết thúc</label><input type="datetime-local" className="input" value={f.ends_at} onChange={(e) => set({ ends_at: e.target.value })} /></div>
                        <div><label className="mb-1 block text-sm font-medium text-slate-700">Số lượt dùng tối đa</label><input className="input" inputMode="numeric" value={f.usage_limit} onChange={(e) => set({ usage_limit: e.target.value.replace(/\D/g, '') })} placeholder="Không giới hạn" /></div>
                    </div>
                </PosModal>
            )}
        </div>
    )
}