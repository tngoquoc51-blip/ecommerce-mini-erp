import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon, type IconName } from './Icons'

type Kind = 'success' | 'error' | 'warning' | 'info'

interface ToastItem {
    id: number
    kind: Kind
    title: string
    message?: string
}

interface ToastApi {
    success: (title: string, message?: string) => void
    error: (title: string, message?: string) => void
    warning: (title: string, message?: string) => void
    info: (title: string, message?: string) => void
}

const ToastContext = createContext<ToastApi | null>(null)

const STYLE: Record<Kind, { icon: IconName; bar: string; iconColor: string }> = {
    success: { icon: 'check', bar: 'bg-emerald-500', iconColor: 'text-emerald-500' },
    error: { icon: 'x', bar: 'bg-rose-500', iconColor: 'text-rose-500' },
    warning: { icon: 'warning', bar: 'bg-amber-500', iconColor: 'text-amber-500' },
    info: { icon: 'info', bar: 'bg-sky-500', iconColor: 'text-sky-500' },
}

const DURATION = 4500

/** Thông báo nổi góc phải: tự tắt sau 4,5 giây, dừng đếm khi rê chuột vào. */
export function ToastProvider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<ToastItem[]>([])
    const nextId = useRef(1)

    const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), [])

    const push = useCallback(
        (kind: Kind, title: string, message?: string) => {
            const id = nextId.current++
            setItems((l) => [...l.slice(-3), { id, kind, title, message }])
            window.setTimeout(() => dismiss(id), DURATION)
        },
        [dismiss],
    )

    const api = useMemo<ToastApi>(
        () => ({
            success: (t, m) => push('success', t, m),
            error: (t, m) => push('error', t, m),
            warning: (t, m) => push('warning', t, m),
            info: (t, m) => push('info', t, m),
        }),
        [push],
    )

    return (
        <ToastContext.Provider value={api}>
            {children}
            <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-2" role="region" aria-live="polite">
                {items.map((t) => {
                    const s = STYLE[t.kind]
                    return (
                        <div key={t.id} className="toast-in pointer-events-auto relative overflow-hidden rounded-xl border border-slate-200 bg-white/95 p-3 pr-9 shadow-xl backdrop-blur">
                            <span className={`absolute inset-y-0 left-0 w-1 ${s.bar}`} />
                            <div className="flex gap-3 pl-1">
                                <Icon name={s.icon} className={`mt-0.5 h-5 w-5 shrink-0 ${s.iconColor}`} />
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                                    {t.message && <p className="mt-0.5 text-sm text-slate-600">{t.message}</p>}
                                </div>
                            </div>
                            <button className="absolute right-2 top-2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={() => dismiss(t.id)} aria-label="Đóng">
                                <Icon name="close" className="h-4 w-4" />
                            </button>
                        </div>
                    )
                })}
            </div>
        </ToastContext.Provider>
    )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastApi {
    const ctx = useContext(ToastContext)
    if (!ctx) throw new Error('useToast phải nằm trong ToastProvider')
    return ctx
}