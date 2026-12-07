import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon, Spinner } from '../../components/ui/Icons'
import { PasswordField, TextField } from '../../components/ui/Field'
import { useToast } from '../../components/ui/Toast'
import { errorData, errorMessage } from '../../lib/api'
import { useAuth } from './AuthContext'
import AuthShell from './AuthShell'
import { PORTALS } from './portals'

type FieldErrors = Partial<Record<'name' | 'email' | 'phone' | 'password', string>>

export default function RegisterPage() {
    const cfg = PORTALS.customer
    const { register } = useAuth()
    const toast = useToast()
    const navigate = useNavigate()

    const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', password_confirmation: '' })
    const [errors, setErrors] = useState<FieldErrors>({})
    const [busy, setBusy] = useState(false)

    const set = (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

    async function submit(e: FormEvent) {
        e.preventDefault()
        if (form.password !== form.password_confirmation) {
            setErrors({ password: 'Mật khẩu nhập lại không khớp.' })
            return
        }
        setBusy(true)
        setErrors({})
        try {
            const user = await register(form)
            toast.success('Tạo tài khoản thành công', `Chào mừng ${user.name}!`)
            navigate('/account', { replace: true })
        } catch (err) {
            const fe = errorData(err)?.errors
            if (fe) {
                setErrors({ name: fe.name?.[0], email: fe.email?.[0], phone: fe.phone?.[0], password: fe.password?.[0] })
            } else {
                toast.error('Không tạo được tài khoản', errorMessage(err))
            }
        } finally {
            setBusy(false)
        }
    }

    return (
        <AuthShell portal="customer" title="Tạo tài khoản khách hàng" subtitle="Theo dõi đơn hàng và tích điểm cho mỗi lần mua.">
            <form onSubmit={submit} className="space-y-4" noValidate>
                <TextField label="Họ và tên" icon="user" autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} required autoFocus />
                <TextField label="Email" icon="mail" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} required />
                <TextField label="Số điện thoại" icon="phone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} error={errors.phone} hint="Dùng để gắn lịch sử mua hàng trước đây của bạn." required />
                <PasswordField label="Mật khẩu" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} hint="Tối thiểu 8 ký tự." required />
                <PasswordField label="Nhập lại mật khẩu" autoComplete="new-password" value={form.password_confirmation} onChange={set('password_confirmation')} required />

                <button disabled={busy} className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg transition focus:outline-none focus:ring-4 disabled:opacity-60 ${cfg.button}`}>
                    {busy ? <><Spinner /> Đang tạo…</> : <>Tạo tài khoản <Icon name="arrowRight" className="h-4 w-4" /></>}
                </button>
                <p className="text-center text-sm text-slate-600">
                    Đã có tài khoản? <Link to="/account/login" className={`font-semibold ${cfg.link}`}>Đăng nhập</Link>
                </p>
            </form>
        </AuthShell>
    )
}