import PosModal from './PosModal'
import { PIcon } from '../PosIcons'
import { Spinner } from '../../../components/ui/Icons'

interface Props {
    title: string
    message: string
    confirmLabel?: string
    danger?: boolean
    busy?: boolean
    onConfirm: () => void
    onCancel: () => void
}

/** Hộp xác nhận thay cho window.confirm / prompt của trình duyệt. */
export default function Confirm({ title, message, confirmLabel = 'Xác nhận', danger, busy, onConfirm, onCancel }: Props) {
    return (
        <PosModal
            top
            size="sm"
            title={title}
            icon={danger ? 'alert' : 'info'}
            onClose={onCancel}
            footer={
                <>
                    <button className="btn-outline" onClick={onCancel}>Hủy</button>
                    <button className={danger ? 'btn-danger' : 'btn !bg-emerald-600 hover:!bg-emerald-500'} disabled={busy} onClick={onConfirm}>
                        {busy ? <Spinner /> : <PIcon name="check" className="h-4 w-4" />} {confirmLabel}
                    </button>
                </>
            }
        >
            <p className="px-5 py-5 text-sm text-slate-600">{message}</p>
        </PosModal>
    )
}