import { useMemo } from 'react'
import { money } from '../../../lib/format'
import { buildReceiptHtml, printHtml } from '../receipt'
import { PIcon } from '../PosIcons'
import type { PosOrderDetail } from '../types'
import PosModal from './PosModal'

interface Props {
    order: PosOrderDetail
    earnPoints: number
    onClose: () => void
}

/** Xem trước hóa đơn K80 + in. Dùng cho cả bán xong lẫn in lại từ lịch sử. */
export default function ReceiptModal({ order, earnPoints, onClose }: Props) {
    const html = useMemo(() => buildReceiptHtml(order, earnPoints), [order, earnPoints])

    return (
        <PosModal
            size="md"
            title={`Hóa đơn ${order.code}`}
            subtitle={`Tổng ${money(order.total)}${order.change_amount > 0 ? ` · Thối ${money(order.change_amount)}` : ''}`}
            icon="receipt"
            onClose={onClose}
            footer={
                <>
                    <button className="btn-outline" onClick={() => printHtml(html)}><PIcon name="printer" className="h-4 w-4" /> In hóa đơn</button>
                    <button className="btn !bg-emerald-600 hover:!bg-emerald-500" onClick={onClose}><PIcon name="plus" className="h-4 w-4" /> Đơn mới</button>
                </>
            }
        >
            <div className="flex justify-center bg-slate-100 p-5">
                <iframe title="Xem trước hóa đơn" srcDoc={html} className="h-[460px] w-[340px] rounded-lg bg-white shadow-lg ring-1 ring-slate-200" />
            </div>
        </PosModal>
    )
}