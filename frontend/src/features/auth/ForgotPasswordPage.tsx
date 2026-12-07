import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Icon, Spinner } from '../../components/ui/Icons'
import { TextField } from '../../components/ui/Field'
import { api, errorMessage } from '../../lib/api'
import { LOGIN_PATH } from '../../lib/session'
import type { Portal } from '../../types'
import AuthShell from './AuthShell'
import { PORTALS } from './portals'

export default function ForgotPasswordPage() {
    const [params] = useSearchParams()
    const raw = params.get('portal')
    const portal: Portal = raw === 'admin' || raw === 'customer' ? raw : 'staff'
    const cfg = PORTALS[portal]

    const [email, setEmail] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [sent, setSent] = useState<{ message: string; devUrl?: string } | null>(null)

    async function submit(e: FormEvent) {
        e.preventDefault()
        setBusy(true)
        setError('')
        try {
            const { data } = await api.post<{ message: string; dev_reset_url?: string }>('/auth/forgot-password', { email })
            setSent({ message: data.message, devUrl: data.dev_reset_url })
        } catch (err) {
            setError(errorMessage(err))
        } finally {
            setBusy(false)
        }
    }

    return (
        <AuthShell portal={portal} title="Quên mật khẩu" subtitle="Nhập email tài khoản, chúng tôi sẽ gửi liên kết đặt lại mật khẩu." hideSwitcher>
            {sent ? (
                <div className="space-y-4">
                    <div className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                        <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0" />
                        <p>{sent.message}</p>
                    </div>
                    {sent.devUrl && (
                        <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                            <p className="mb-1 font-semibold">Chế độ dev (APP_DEBUG=true): chưa cấu hình gửi mail nên liên kết hiện ở đây.</p>
                            <a href={sent.devUrl} className="break-all underline">{sent.devUrl}</a>
                        </div>
                    )}
                    <Link to={LOGIN_PATH[portal]} className={`inline-flex items-center gap-1 text-sm font-semibold ${cfg.link}`}>
                        <Icon name="arrowLeft" className="h-4 w-4" /> Quay lại đăng nhập
                    </Link>
                </div>
            ) : (
                <form onSubmit={submit} className="space-y-4" noValidate>
                    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
                    <TextField label="Email" icon="mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
                    <button disabled={busy || !email} className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg transition focus:outline-none focus:ring-4 disabled:opacity-60 ${cfg.button}`}>
                        {busy ? <><Spinner /> Đang gửi…</> : 'Gửi liên kết đặt lại'}
                    </button>
                    <Link to={LOGIN_PATH[portal]} className={`inline-flex items-center gap-1 text-sm font-semibold ${cfg.link}`}>
                        <Icon name="arrowLeft" className="h-4 w-4" /> Quay lại đăng nhập
                    </Link>
                </form>
            )}
        </AuthShell>
    )
}