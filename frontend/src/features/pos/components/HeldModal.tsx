import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage } from '../../../lib/api'
import { dateTime, money } from '../../../lib/format'
import { Spinner } from '../../../components/ui/Icons'
import { useToast } from '../../../components/ui/Toast'
import { pos } from '../posApi'
import { PIcon } from '../PosIcons'
import type { HeldOrder } from '../types'
import PosModal from './PosModal'

interface Props {
    branchId: number
    onRecall: (h: HeldOrder) => void
    onClose: () => void
}

/** Danh sách đơn đang giữ (lưu ở server, nên mở lại trên máy khác vẫn thấy). */
export default function HeldModal({ branchId, onRecall, onClose }: Props) {
    const toast = useToast()
    const qc = useQueryClient()
    const list = useQuery({ queryKey: ['pos-held', branchId], queryFn: () => pos.held(branchId) })

    const drop = useMutation({
        mutationFn: (id: number) => pos.dropHeld(id),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['pos-held'] })
            toast.info('Đã xóa đơn giữ')
        },
        onError: (e) => toast.error('Không xóa được', errorMessage(e)),
    })

    return (
        <PosModal title="Đơn đang giữ" subtitle="Gọi lại để tiếp tục thanh toán" icon="pause" onClose={onClose}>
            <div className="space-y-2 p-5">
                {list.isLoading && <Spinner className="mx-auto my-8 h-6 w-6" />}
                {list.data?.length === 0 && (
                    <div className="py-10 text-center text-slate-400">
                        <PIcon name="pause" className="mx-auto h-10 w-10" stroke={1.2} />
                        <p className="mt-2 text-sm">Chưa có đơn nào đang giữ. Bấm F9 ở màn hình bán hàng để giữ đơn.</p>
                    </div>
                )}
                {list.data?.map((h) => (
                    <div key={h.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-emerald-300">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><PIcon name="pause" className="h-5 w-5" /></span>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800">{h.label || h.code}</p>
                            <p className="text-xs text-slate-500">{h.payload.lines.length} mặt hàng · {dateTime(h.created_at)}</p>
                        </div>
                        <b className="text-emerald-700">{money(h.total)}</b>
                        <button className="btn !bg-emerald-600 !py-1.5 hover:!bg-emerald-500" onClick={() => onRecall(h)}><PIcon name="play" className="h-4 w-4" /> Gọi lại</button>
                        <button className="rounded-lg p-2 text-slate-300 hover:bg-rose-50 hover:text-rose-500" disabled={drop.isPending} onClick={() => drop.mutate(h.id)}><PIcon name="trash" className="h-4 w-4" /></button>
                    </div>
                ))}
            </div>
        </PosModal>
    )
}