import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge, PasswordField, TextField } from '../../components/ui/Field'
import { Icon, Spinner } from '../../components/ui/Icons'
import Modal from '../../components/ui/Modal'
import Pager from '../../components/ui/Pager'
import { useToast } from '../../components/ui/Toast'
import { api, errorData, errorMessage } from '../../lib/api'
import { dateTime } from '../../lib/format'
import { roleLabel } from '../../lib/roles'
import type { Branch, Paginated, RoleRow, StaffUser } from '../../types'
import { useAuth } from '../auth/AuthContext'

interface AssignmentDraft {
    role: string
    branch_id: number | null
}

interface FormState {
    name: string
    email: string
    phone: string
    password: string
    assignments: AssignmentDraft[]
}

const EMPTY: FormState = { name: '', email: '', phone: '', password: '', assignments: [{ role: 'cashier', branch_id: null }] }

export default function UsersPage() {
    const qc = useQueryClient()
    const toast = useToast()
    const { user: me } = useAuth()
    const isAdmin = !!me?.assignments.some((a) => a.role === 'admin')

    const [q, setQ] = useState('')
    const [status, setStatus] = useState('')
    const [page, setPage] = useState(1)

    const [editing, setEditing] = useState<StaffUser | 'new' | null>(null)
    const [form, setForm] = useState<FormState>(EMPTY)
    const [errors, setErrors] = useState<Record<string, string>>({})
    const [tempPassword, setTempPassword] = useState<{ name: string; value: string } | null>(null)
    const [confirm, setConfirm] = useState<{ user: StaffUser; action: 'lock' | 'reset' } | null>(null)

    const users = useQuery({
        queryKey: ['users', q, status, page],
        queryFn: () => api.get<Paginated<StaffUser>>('/users', { params: { q: q || undefined, status: status || undefined, page } }).then((r) => r.data),
        placeholderData: (prev) => prev,
    })
    const roles = useQuery({ queryKey: ['roles'], queryFn: () => api.get<RoleRow[]>('/roles').then((r) => r.data), staleTime: 300_000 })
    const branches = useQuery({ queryKey: ['branches'], queryFn: () => api.get<Branch[]>('/branches').then((r) => r.data), staleTime: 300_000 })

    const refresh = () => qc.invalidateQueries({ queryKey: ['users'] })

    const save = useMutation({
        mutationFn: () => {
            const payload = { name: form.name, phone: form.phone || null, assignments: form.assignments }
            return editing === 'new'
                ? api.post('/users', { ...payload, email: form.email, password: form.password })
                : api.put(`/users/${(editing as StaffUser).id}`, payload)
        },
        onSuccess: () => {
            toast.success(editing === 'new' ? 'Đã tạo tài khoản' : 'Đã cập nhật', editing === 'new' ? 'Người dùng sẽ phải đổi mật khẩu ở lần đăng nhập đầu.' : undefined)
            setEditing(null)
            refresh()
        },
        onError: (err) => {
            const fe = errorData(err)?.errors
            if (fe) setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v[0]])))
            else toast.error('Không lưu được', errorMessage(err))
        },
    })

    const lockToggle = useMutation({
        mutationFn: ({ u, lock }: { u: StaffUser; lock: boolean }) => api.post<{ message: string }>(`/users/${u.id}/${lock ? 'lock' : 'unlock'}`),
        onSuccess: (r) => { toast.success(r.data.message); setConfirm(null); refresh() },
        onError: (err) => toast.error('Không thực hiện được', errorMessage(err)),
    })

    const reset = useMutation({
        mutationFn: (u: StaffUser) => api.post<{ temporary_password: string }>(`/users/${u.id}/reset-password`).then((r) => ({ u, pw: r.data.temporary_password })),
        onSuccess: ({ u, pw }) => { setConfirm(null); setTempPassword({ name: u.name, value: pw }); refresh() },
        onError: (err) => toast.error('Không đặt lại được', errorMessage(err)),
    })

    function openNew() {
        setForm(EMPTY); setErrors({}); setEditing('new')
    }
    function openEdit(u: StaffUser) {
        setForm({
            name: u.name, email: u.email, phone: u.phone ?? '', password: '',
            assignments: u.assignments.length ? u.assignments.map((a) => ({ role: a.role, branch_id: a.branch_id })) : EMPTY.assignments,
        })
        setErrors({}); setEditing(u)
    }
    const setAssign = (i: number, patch: Partial<AssignmentDraft>) =>
        setForm({ ...form, assignments: form.assignments.map((a, idx) => (idx === i ? { ...a, ...patch } : a)) })

    const roleOptions = (roles.data ?? []).filter((r) => isAdmin || r.code !== 'admin')

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-semibold">Người dùng & phân quyền</h1>
                    <p className="text-sm text-slate-500">Tài khoản nhân viên, vai trò theo từng chi nhánh, khóa/mở khóa và cấp lại mật khẩu.</p>
                </div>
                <button className="btn" onClick={openNew}><Icon name="plus" className="h-4 w-4" /> Thêm nhân viên</button>
            </div>

            <div className="flex flex-wrap gap-2">
                <div className="relative w-full max-w-xs">
                    <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input className="input pl-9" placeholder="Tìm tên, email, số điện thoại" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
                </div>
                <select className="input w-44" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
                    <option value="">Mọi trạng thái</option>
                    <option value="active">Đang hoạt động</option>
                    <option value="inactive">Đã khóa</option>
                </select>
            </div>

            <div className="card overflow-x-auto p-0">
                <table className="w-full">
                    <thead className="bg-slate-50">
                    <tr>
                        <th className="th">Nhân viên</th>
                        <th className="th">Vai trò · chi nhánh</th>
                        <th className="th">Trạng thái</th>
                        <th className="th">Đăng nhập gần nhất</th>
                        <th className="th" />
                    </tr>
                    </thead>
                    <tbody>
                    {users.data?.data.map((u) => (
                        <tr key={u.id} className="border-t border-slate-100 align-top">
                            <td className="td">
                                <p className="font-medium text-slate-900">{u.name}</p>
                                <p className="text-xs text-slate-500">{u.email}{u.phone ? ` · ${u.phone}` : ''}</p>
                            </td>
                            <td className="td">
                                <div className="flex flex-wrap gap-1">
                                    {u.assignments.map((a, i) => (
                                        <Badge key={i} tone="violet">{roleLabel(a.role)} · {a.branch_name ?? 'Toàn chuỗi'}</Badge>
                                    ))}
                                </div>
                            </td>
                            <td className="td space-y-1">
                                {!u.is_active ? <Badge tone="red">Đã khóa</Badge> : u.is_locked ? <Badge tone="amber">Khóa tạm</Badge> : <Badge tone="green">Hoạt động</Badge>}
                                {u.must_change_password && <div><Badge tone="amber">Chờ đổi mật khẩu</Badge></div>}
                            </td>
                            <td className="td whitespace-nowrap text-slate-500">{u.last_login_at ? dateTime(u.last_login_at) : 'Chưa từng'}</td>
                            <td className="td whitespace-nowrap text-right">
                                <button className="btn-outline mr-1" onClick={() => openEdit(u)}>Sửa</button>
                                <button className="btn-outline mr-1" onClick={() => setConfirm({ user: u, action: 'reset' })} title="Cấp mật khẩu tạm"><Icon name="key" className="h-4 w-4" /></button>
                                {u.id !== me?.id && (u.is_active && !u.is_locked
                                    ? <button className="btn-outline text-rose-600" onClick={() => setConfirm({ user: u, action: 'lock' })}>Khóa</button>
                                    : <button className="btn-outline text-emerald-700" disabled={lockToggle.isPending} onClick={() => lockToggle.mutate({ u, lock: false })}>Mở khóa</button>)}
                            </td>
                        </tr>
                    ))}
                    </tbody>
                </table>
                {users.isLoading && <p className="p-4 text-sm text-slate-500">Đang tải…</p>}
                {users.error && <p className="p-4 text-sm text-rose-600">{errorMessage(users.error)}</p>}
                {users.data && <Pager page={users.data.current_page} lastPage={users.data.last_page} total={users.data.total} onChange={setPage} />}
            </div>

            {/* Tạo / sửa */}
            <Modal
                open={editing !== null}
                wide
                title={editing === 'new' ? 'Thêm nhân viên' : 'Sửa nhân viên'}
                onClose={() => setEditing(null)}
                footer={<>
                    <button className="btn-outline" onClick={() => setEditing(null)}>Hủy</button>
                    <button className="btn" disabled={save.isPending || !form.name || (editing === 'new' && (!form.email || form.password.length < 8))} onClick={() => save.mutate()}>
                        {save.isPending && <Spinner />} Lưu
                    </button>
                </>}
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <TextField label="Họ và tên" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} />
                    <TextField label="Số điện thoại" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} error={errors.phone} />
                    <TextField label="Email đăng nhập" type="email" value={form.email} disabled={editing !== 'new'} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} />
                    {editing === 'new' && (
                        <PasswordField label="Mật khẩu tạm" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} hint="Tối thiểu 8 ký tự. Người dùng sẽ bị yêu cầu đổi khi đăng nhập." />
                    )}
                </div>

                <div className="mt-5">
                    <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-slate-800">Vai trò theo chi nhánh</h3>
                        <button className="text-sm font-medium text-indigo-600 hover:text-indigo-500" onClick={() => setForm({ ...form, assignments: [...form.assignments, { role: 'cashier', branch_id: null }] })}>+ Thêm vai trò</button>
                    </div>
                    {(errors.assignments || errors['assignments.0.role']) && <p className="mb-2 text-xs text-rose-600">{errors.assignments ?? errors['assignments.0.role']}</p>}
                    <div className="space-y-2">
                        {form.assignments.map((a, i) => (
                            <div key={i} className="flex gap-2">
                                <select className="input" value={a.role} onChange={(e) => setAssign(i, { role: e.target.value })}>
                                    {roleOptions.map((r) => <option key={r.code} value={r.code}>{roleLabel(r.code)}</option>)}
                                </select>
                                <select className="input" value={a.branch_id ?? ''} onChange={(e) => setAssign(i, { branch_id: e.target.value ? Number(e.target.value) : null })}>
                                    <option value="">Toàn chuỗi</option>
                                    {branches.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                                </select>
                                <button className="btn-outline px-2.5" disabled={form.assignments.length === 1} onClick={() => setForm({ ...form, assignments: form.assignments.filter((_, idx) => idx !== i) })} aria-label="Xóa vai trò">
                                    <Icon name="close" className="h-4 w-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-slate-500">Chọn "Toàn chuỗi" để vai trò áp dụng cho mọi chi nhánh. Thu ngân/thủ kho nên gắn đúng chi nhánh.</p>
                </div>
            </Modal>

            {/* Xác nhận khóa / cấp lại mật khẩu */}
            <Modal
                open={confirm !== null}
                title={confirm?.action === 'lock' ? 'Khóa tài khoản?' : 'Cấp lại mật khẩu?'}
                onClose={() => setConfirm(null)}
                footer={<>
                    <button className="btn-outline" onClick={() => setConfirm(null)}>Hủy</button>
                    {confirm?.action === 'lock'
                        ? <button className="btn-danger" disabled={lockToggle.isPending} onClick={() => lockToggle.mutate({ u: confirm.user, lock: true })}>Khóa tài khoản</button>
                        : <button className="btn" disabled={reset.isPending} onClick={() => confirm && reset.mutate(confirm.user)}>Cấp mật khẩu tạm</button>}
                </>}
            >
                <p className="text-sm text-slate-600">
                    {confirm?.action === 'lock'
                        ? <>Tài khoản <b>{confirm.user.name}</b> sẽ bị đăng xuất khỏi mọi thiết bị và không thể đăng nhập cho tới khi được mở khóa.</>
                        : <>Hệ thống sẽ tạo mật khẩu tạm cho <b>{confirm?.user.name}</b>, đăng xuất mọi thiết bị và bắt đổi mật khẩu ở lần đăng nhập kế tiếp.</>}
                </p>
            </Modal>

            {/* Hiện mật khẩu tạm một lần */}
            <Modal open={tempPassword !== null} title="Mật khẩu tạm" onClose={() => setTempPassword(null)} footer={<button className="btn" onClick={() => setTempPassword(null)}>Đã ghi lại</button>}>
                <p className="text-sm text-slate-600">Gửi mật khẩu này cho <b>{tempPassword?.name}</b>. Nó chỉ hiển thị <b>một lần</b>.</p>
                <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <code className="text-lg font-semibold tracking-wider">{tempPassword?.value}</code>
                    <button className="btn-outline" onClick={() => { void navigator.clipboard?.writeText(tempPassword?.value ?? ''); toast.info('Đã sao chép') }}>Sao chép</button>
                </div>
            </Modal>
        </div>
    )
}