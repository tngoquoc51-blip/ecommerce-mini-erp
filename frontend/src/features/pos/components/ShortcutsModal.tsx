import { SHORTCUTS } from '../constants'
import PosModal from './PosModal'

export default function ShortcutsModal({ onClose }: { onClose: () => void }) {
    return (
        <PosModal size="sm" title="Phím tắt" subtitle="Bán nhanh không cần chạm chuột" icon="keyboard" onClose={onClose}>
            <ul className="divide-y divide-slate-100 px-5 py-2">
                {SHORTCUTS.map((s) => (
                    <li key={s.key} className="flex items-center gap-3 py-2.5 text-sm">
                        <kbd className="min-w-[52px] rounded-lg bg-slate-900 px-2 py-1 text-center text-xs font-bold text-white">{s.key}</kbd>
                        <span className="text-slate-600">{s.label}</span>
                    </li>
                ))}
            </ul>
        </PosModal>
    )
}