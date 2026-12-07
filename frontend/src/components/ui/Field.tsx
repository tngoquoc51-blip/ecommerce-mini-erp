import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Icon, type IconName } from './Icons'

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
    label: string
    icon?: IconName
    error?: string
    hint?: string
}

/** Ô nhập có nhãn, biểu tượng bên trái và dòng lỗi. */
export function TextField({ label, icon, error, hint, className = '', ...props }: FieldProps) {
    const id = useId()
    return (
        <div>
            <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">{label}</label>
            <div className="relative">
                {icon && <Icon name={icon} className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />}
                <input
                    id={id}
                    {...props}
                    aria-invalid={!!error}
                    className={`field-input ${icon ? 'pl-10' : ''} ${error ? 'border-rose-400 focus:ring-rose-200' : ''} ${className}`}
                />
            </div>
            {error ? <p className="mt-1 text-xs text-rose-600">{error}</p> : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
        </div>
    )
}

/** Ô mật khẩu có nút hiện/ẩn. */
export function PasswordField({ label, error, hint, className = '', ...props }: Omit<FieldProps, 'icon' | 'type'>) {
    const id = useId()
    const [show, setShow] = useState(false)
    return (
        <div>
            <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">{label}</label>
            <div className="relative">
                <Icon name="lock" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                    id={id}
                    {...props}
                    type={show ? 'text' : 'password'}
                    aria-invalid={!!error}
                    className={`field-input pl-10 pr-11 ${error ? 'border-rose-400 focus:ring-rose-200' : ''} ${className}`}
                />
                <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShow((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                    <Icon name={show ? 'eyeOff' : 'eye'} className="h-5 w-5" />
                </button>
            </div>
            {error ? <p className="mt-1 text-xs text-rose-600">{error}</p> : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
        </div>
    )
}

export function Badge({ tone = 'slate', children }: { tone?: 'slate' | 'green' | 'red' | 'amber' | 'blue' | 'violet'; children: ReactNode }) {
    const tones = {
        slate: 'bg-slate-100 text-slate-700',
        green: 'bg-emerald-100 text-emerald-700',
        red: 'bg-rose-100 text-rose-700',
        amber: 'bg-amber-100 text-amber-800',
        blue: 'bg-sky-100 text-sky-700',
        violet: 'bg-violet-100 text-violet-700',
    }
    return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>
}