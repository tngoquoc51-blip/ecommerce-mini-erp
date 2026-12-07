import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { Portal } from '../../types'
import { CURRENT_APP } from '../../lib/apps'
import { LOGIN_PATH } from '../../lib/session'
import { Spinner } from '../../components/ui/Icons'
import { PasswordField } from '../../components/ui/Field'
import { useToast } from '../../components/ui/Toast'
import { api, errorMessage } from '../../lib/api'
import AuthShell from './AuthShell'
import { PORTALS } from './portals'

export default function ResetPasswordPage() {
    const [params] = useSearchParams()
    const token = params.get('token') ?? ''
    const email = params.get('email') ?? ''
    const portal: Portal = CURRENT_APP === 'admin' || CURRENT_APP === 'customer' ? CURRENT_APP : 'staff'
    const cfg = PORTALS[portal]
    const toast = useToast()
    const navigate = useNavigate()

    const [password, setPassword] = useState('')
    const [confirm, setConfirm] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    async function submit(e: FormEvent) {
        e.preventDefault()
        if (password !== confirm) {
            setError('Mật khẩu nhập lại không khớp.')
            return
        }
        setBusy(true)
        setError('')
        try {
            await api.post('/auth/reset-password', { email, token, password, password_confirmation: confirm })
            toast.success('Đã đặt lại mật khẩu', 'Hãy đăng nhập bằng mật khẩu mới.')
            navigate(LOGIN_PATH[portal], { replace: true })
        } catch (err) {
            setError(errorMessage(err))
        } finally {
            setBusy(false)
        }
    }

    if (!token || !email) {
        return (
            <AuthShell portal={portal} title="Liên kết không hợp lệ" hideSwitcher>
                <p className="text-sm text-slate-600">Liên kết đặt lại mật khẩu thiếu thông tin. Hãy yêu cầu liên kết mới.</p>
                <Link to={`/forgot-password?portal=${portal}`} className={`mt-4 inline-block text-sm font-semibold ${cfg.link}`}>Yêu cầu liên kết mới</Link>
            </AuthShell>
        )
    }

    return (
        <AuthShell portal={portal} title="Đặt mật khẩu mới" subtitle={email} hideSwitcher>
            <form onSubmit={submit} className="space-y-4" noValidate>
                {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
                <PasswordField label="Mật khẩu mới" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} hint="Tối thiểu 8 ký tự." required autoFocus />
                <PasswordField label="Nhập lại mật khẩu mới" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
                <button disabled={busy || password.length < 8} className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg transition focus:outline-none focus:ring-4 disabled:opacity-60 ${cfg.button}`}>
                    {busy ? <><Spinner /> Đang lưu…</> : 'Đặt lại mật khẩu'}
                </button>
            </form>
        </AuthShell>
    )
}