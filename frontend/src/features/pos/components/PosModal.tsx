import { useEffect, useRef, type ReactNode } from 'react'
import { PIcon, type PosIconName } from '../PosIcons'

const SIZE = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-4xl', xl: 'max-w-6xl' } as const

// Chỉ cửa sổ trên cùng xử lý phím Esc (ví dụ hộp xác nhận nằm trên cửa sổ khác).
const stack: number[] = []
let nextId = 1

interface Props {
    title: string
    subtitle?: string
    icon?: PosIconName
    size?: keyof typeof SIZE
    onClose: () => void
    children: ReactNode
    footer?: ReactNode
    /** Cho hộp thoại xác nhận nổi lên trên các cửa sổ khác. */
    top?: boolean
}

export default function PosModal({ title, subtitle, icon, size = 'md', onClose, children, footer, top }: Props) {
    const id = useRef(nextId++)
    const close = useRef(onClose)
    close.current = onClose

    useEffect(() => {
        const me = id.current
        stack.push(me)
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && stack[stack.length - 1] === me) close.current()
        }
        document.addEventListener('keydown', onKey)
        return () => {
            document.removeEventListener('keydown', onKey)
            stack.splice(stack.indexOf(me), 1)
        }
    }, [])

    return (
        <div className={`fixed inset-0 flex items-center justify-center p-3 sm:p-6 ${top ? 'z-[80]' : 'z-[70]'}`}>
            <div className="fade-in absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
            <div role="dialog" aria-modal="true" aria-label={title} className={`pop-in relative flex max-h-full w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/5 ${SIZE[size]}`}>
                <div className="flex items-center gap-3 bg-gradient-to-r from-slate-900 via-emerald-950 to-teal-900 px-5 py-3.5 text-white">
                    {icon && (
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
              <PIcon name={icon} className="h-5 w-5" />
            </span>
                    )}
                    <div className="min-w-0 flex-1">
                        <h2 className="truncate text-base font-semibold leading-tight">{title}</h2>
                        {subtitle && <p className="truncate text-xs text-emerald-100/70">{subtitle}</p>}
                    </div>
                    <button onClick={onClose} className="rounded-lg p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white" aria-label="Đóng">
                        <PIcon name="x" className="h-5 w-5" />
                    </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
                {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">{footer}</div>}
            </div>
        </div>
    )
}