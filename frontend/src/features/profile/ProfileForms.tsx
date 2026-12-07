import { useState, type FormEvent } from 'react'
import { PasswordField, TextField } from '../../components/ui/Field'
import { Spinner } from '../../components/ui/Icons'
import { useToast } from '../../components/ui/Toast'
import { api, errorData, errorMessage } from '../../lib/api'
import type { User } from '../../types'
import { useAuth } from '../auth/AuthContext'

/** Sửa họ tên / số điện thoại. Dùng cho cả nhân viên (/app/profile) lẫn khách (/account). */
export function ProfileForm() {
    const { user, setUser } = useAuth()
    const toast = useToast()
    const [name, setName] = useState(user?.name ?? '')
    const [phone, setPhone] = useState(user?.phone ?? '')
    const [busy, setBusy] = useState(false)
    const [errors, setErrors] = useState<{ name?: string; phone?: string }>({})

    async function submit(e: FormEvent) {
        e.preventDefault()
        setBusy(true)
        setErrors({})
        try {
            const { data } = await api.put<User>('/auth/profile', { name, phone: phone || null })
            setUser(data)
            toast.success('Đã lưu thông tin')
        } catch (err) {
            const fe = errorData(err)?.errors
            if (fe) setErrors({ name: fe.name?.[0], phone: fe.phone?.[0] })
            else toast.error('Không lưu được', errorMessage(err))
        } finally {
            setBusy(false)
        }
    }

    return (
        <form onSubmit={submit} className="space-y-4" noValidate>
            <TextField label="Email" icon="mail" value={user?.email ?? ''} disabled readOnly hint="Email dùng để đăng nhập, liên hệ quản trị viên nếu cần đổi." />
            <TextField label="Họ và tên" icon="user" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} required />
            <TextField label="Số điện thoại" icon="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} />
            <button className="btn" disabled={busy || !name.trim()}>{busy && <Spinner />} Lưu thay đổi</button>
        </form>
    )
}

export function ChangePasswordForm() {
    const { user, setUser } = useAuth()
    const toast = useToast()
    const [current, setCurrent] = useState('')
    const [next, setNext] = useState('')
    const [confirm, setConfirm] = useState('')
    const [busy, setBusy] = useState(false)
    const [errors, setErrors] = useState<{ current?: string; next?: string }>({})

    async function submit(e: FormEvent) {
        e.preventDefault()
        if (next !== confirm) {
            setErrors({ next: 'Mật khẩu nhập lại không khớp.' })
            return
        }
        setBusy(true)
        setErrors({})
        try {
            const { data } = await api.post<{ message: string }>('/auth/change-password', {
                current_password: current, password: next, password_confirmation: confirm,
            })
            toast.success('Đổi mật khẩu thành công', data.message)
            setCurrent(''); setNext(''); setConfirm('')
            if (user) setUser({ ...user, must_change_password: false })
        } catch (err) {
            const fe = errorData(err)?.errors
            if (fe) setErrors({ current: fe.current_password?.[0], next: fe.password?.[0] })
            else toast.error('Không đổi được mật khẩu', errorMessage(err))
        } finally {
            setBusy(false)
        }
    }

    return (
        <form onSubmit={submit} className="space-y-4" noValidate>
            <PasswordField label="Mật khẩu hiện tại" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} error={errors.current} required />
            <PasswordField label="Mật khẩu mới" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={errors.next} hint="Tối thiểu 8 ký tự, khác mật khẩu cũ." required />
            <PasswordField label="Nhập lại mật khẩu mới" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
            <button className="btn" disabled={busy || !current || next.length < 8}>{busy && <Spinner />} Đổi mật khẩu</button>
        </form>
    )
}