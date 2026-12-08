import { useQuery } from '@tanstack/react-query'
import { Spinner } from '../../../components/ui/Icons'
import { pos } from '../posApi'
import type { CatalogItem } from '../types'
import PosModal from './PosModal'

/** Tra cứu tồn một sản phẩm ở mọi chi nhánh: hết hàng ở quầy thì biết chỗ nào còn để báo khách. */
export default function StockModal({ item, branchId, onClose }: { item: CatalogItem; branchId: number; onClose: () => void }) {
    const q = useQuery({ queryKey: ['pos-stock', item.variant_id], queryFn: () => pos.stock(item.variant_id) })

    return (
        <PosModal title={item.product_name} subtitle={`${item.variant_name} · ${item.sku}`} icon="store" onClose={onClose}>
            <div className="p-5">
                {q.isLoading ? (
                    <Spinner className="mx-auto my-6 h-6 w-6" />
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                        <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
                            <th className="py-2">Chi nhánh</th><th className="py-2 text-right">Tồn kho</th><th className="py-2 text-right">Đang giữ</th><th className="py-2 text-right">Khả dụng</th>
                        </tr>
                        </thead>
                        <tbody>
                        {q.data?.branches.map((b) => (
                            <tr key={b.branch_id} className={`border-b border-slate-100 ${b.branch_id === branchId ? 'bg-emerald-50/60' : ''}`}>
                                <td className="py-2.5 font-medium text-slate-700">{b.name} {b.branch_id === branchId && <span className="ml-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">Quầy này</span>}
                                    <span className="ml-1 text-xs font-normal text-slate-400">{b.type === 'warehouse' ? 'Kho' : 'Cửa hàng'}</span></td>
                                <td className="py-2.5 text-right">{b.on_hand}</td>
                                <td className="py-2.5 text-right text-slate-500">{b.reserved}</td>
                                <td className={`py-2.5 text-right font-bold ${b.available <= 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{b.available}</td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                )}
                <p className="mt-3 text-xs text-slate-400">Hết hàng ở quầy? Báo quản lý tạo phiếu chuyển kho từ chi nhánh còn hàng.</p>
            </div>
        </PosModal>
    )
}