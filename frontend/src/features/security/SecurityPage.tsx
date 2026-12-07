import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Badge } from '../../components/ui/Field'
import { Icon, type IconName } from '../../components/ui/Icons'
import Pager from '../../components/ui/Pager'
import { api, errorMessage } from '../../lib/api'
import { dateTime, num } from '../../lib/format'
import { PORTAL_LABELS } from '../../lib/roles'
import type { AuditLog, LoginLog, Paginated, SecuritySummary } from '../../types'

type Tab = 'summary' | 'logins' | 'audit'

const REASON: Record<string, string> = {
    bad_credentials: 'Sai mật khẩu', locked: 'Bị khóa tạm', inactive: 'Tài khoản bị khóa', wrong_portal: 'Sai cổng',
}

const ACTION: Record<string, string> = {
    'user.create': 'Tạo người dùng', 'user.update': 'Sửa người dùng', 'user.lock': 'Khóa tài khoản', 'user.unlock': 'Mở khóa tài khoản',
    'user.reset_password': 'Cấp lại mật khẩu', 'password.change': 'Đổi mật khẩu', 'password.reset': 'Đặt lại mật khẩu', 'customer.register': 'Khách đăng ký',
}

export default function SecurityPage() {
    const [tab, setTab] = useState<Tab>('summary')

    return (
        <div className="space-y-4">
            <div>
                <h1 className="text-xl font-semibold">Bảo mật & nhật ký</h1>
                <p className="text-sm text-slate-500">Theo dõi đăng nhập bất thường và các thao tác nhạy cảm trong hệ thống.</p>
            </div>

            <div className="flex gap-1 rounded-xl bg-slate-100 p-1 text-sm font-medium sm:w-fit">
                {([['summary', 'Tổng quan'], ['logins', 'Nhật ký đăng nhập'], ['audit', 'Nhật ký thao tác']] as [Tab, string][]).map(([id, label]) => (
                    <button key={id} onClick={() => setTab(id)} className={`rounded-lg px-4 py-1.5 transition ${tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
                        {label}
                    </button>
                ))}
            </div>

            {tab === 'summary' && <Summary />}
            {tab === 'logins' && <LoginLogs />}
            {tab === 'audit' && <AuditLogs />}
        </div>
    )
}

function Summary() {
    const { data, error } = useQuery({
        queryKey: ['security-summary'],
        queryFn: () => api.get<SecuritySummary>('/security/summary').then((r) => r.data),
        refetchInterval: 30_000,
    })
    if (error) return <p className="text-sm text-rose-600">{errorMessage(error)}</p>
    if (!data) return <p className="text-sm text-slate-500">Đang tải…</p>

    const cards: { label: string; value: number; icon: IconName; tone: string }[] = [
        { label: 'Đăng nhập thành công (24h)', value: data.logins_24h, icon: 'check', tone: 'bg-emerald-100 text-emerald-600' },
        { label: 'Đăng nhập thất bại (24h)', value: data.failed_24h, icon: 'warning', tone: 'bg-amber-100 text-amber-600' },
        { label: 'Tài khoản đang bị khóa tạm', value: data.locked_now, icon: 'lock', tone: 'bg-rose-100 text-rose-600' },
        { label: 'Tài khoản bị vô hiệu hóa', value: data.inactive_users, icon: 'x', tone: 'bg-slate-200 text-slate-600' },
        { label: 'Chờ đổi mật khẩu tạm', value: data.must_change_password, icon: 'key', tone: 'bg-sky-100 text-sky-600' },
    ]

    return (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((c) => (
                <div key={c.label} className="card flex items-center gap-4">
                    <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${c.tone}`}><Icon name={c.icon} className="h-6 w-6" /></span>
                    <div>
                        <p className="text-2xl font-semibold">{num(c.value)}</p>
                        <p className="text-xs text-slate-500">{c.label}</p>
                    </div>
                </div>
            ))}
        </div>
    )
}

function LoginLogs() {
    const [q, setQ] = useState('')
    const [portal, setPortal] = useState('')
    const [success, setSuccess] = useState('')
    const [page, setPage] = useState(1)

    const { data, error, isLoading } = useQuery({
        queryKey: ['login-logs', q, portal, success, page],
        queryFn: () => api.get<Paginated<LoginLog>>('/security/login-logs', { params: { q: q || undefined, portal: portal || undefined, success: success || undefined, page } }).then((r) => r.data),
        placeholderData: (prev) => prev,
    })

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
                <input className="input max-w-xs" placeholder="Tìm theo email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
                <select className="input w-40" value={portal} onChange={(e) => { setPortal(e.target.value); setPage(1) }}>
                    <option value="">Mọi cổng</option>
                    <option value="admin">Quản trị</option>
                    <option value="staff">Nhân viên</option>
                    <option value="customer">Khách hàng</option>
                </select>
                <select className="input w-40" value={success} onChange={(e) => { setSuccess(e.target.value); setPage(1) }}>
                    <option value="">Mọi kết quả</option>
                    <option value="1">Thành công</option>
                    <option value="0">Thất bại</option>
                </select>
            </div>

            <div className="card overflow-x-auto p-0">
                <table className="w-full">
                    <thead className="bg-slate-50">
                    <tr><th className="th">Thời gian</th><th className="th">Tài khoản</th><th className="th">Cổng</th><th className="th">Kết quả</th><th className="th">IP</th></tr>
                    </thead>
                    <tbody>
                    {data?.data.map((l) => (
                        <tr key={l.id} className="border-t border-slate-100">
                            <td className="td whitespace-nowrap">{dateTime(l.created_at)}</td>
                            <td className="td"><p>{l.name ?? '—'}</p><p className="text-xs text-slate-500">{l.email}</p></td>
                            <td className="td">{PORTAL_LABELS[l.portal]}</td>
                            <td className="td">{l.success ? <Badge tone="green">Thành công</Badge> : <Badge tone="red">{REASON[l.reason ?? ''] ?? 'Thất bại'}</Badge>}</td>
                            <td className="td">{l.ip}</td>
                        </tr>
                    ))}
                    </tbody>
                </table>
                {isLoading && <p className="p-4 text-sm text-slate-500">Đang tải…</p>}
                {error && <p className="p-4 text-sm text-rose-600">{errorMessage(error)}</p>}
                {data && <Pager page={data.current_page} lastPage={data.last_page} total={data.total} onChange={setPage} />}
            </div>
        </div>
    )
}

function AuditLogs() {
    const [page, setPage] = useState(1)
    const { data, error, isLoading } = useQuery({
        queryKey: ['audit-logs', page],
        queryFn: () => api.get<Paginated<AuditLog>>('/security/audit-logs', { params: { page } }).then((r) => r.data),
        placeholderData: (prev) => prev,
    })

    return (
        <div className="card overflow-x-auto p-0">
            <table className="w-full">
                <thead className="bg-slate-50">
                <tr><th className="th">Thời gian</th><th className="th">Người thực hiện</th><th className="th">Hành động</th><th className="th">Đối tượng</th><th className="th">Chi tiết</th><th className="th">IP</th></tr>
                </thead>
                <tbody>
                {data?.data.map((a) => (
                    <tr key={a.id} className="border-t border-slate-100 align-top">
                        <td className="td whitespace-nowrap">{dateTime(a.created_at)}</td>
                        <td className="td">{a.actor ?? '—'}</td>
                        <td className="td"><Badge tone="blue">{ACTION[a.action] ?? a.action}</Badge></td>
                        <td className="td">{a.auditable_type ? `${a.auditable_type} #${a.auditable_id}` : '—'}</td>
                        <td className="td max-w-xs truncate text-xs text-slate-500" title={a.new_values ?? ''}>{a.new_values ?? ''}</td>
                        <td className="td">{a.ip}</td>
                    </tr>
                ))}
                </tbody>
            </table>
            {isLoading && <p className="p-4 text-sm text-slate-500">Đang tải…</p>}
            {error && <p className="p-4 text-sm text-rose-600">{errorMessage(error)}</p>}
            {data && <Pager page={data.current_page} lastPage={data.last_page} total={data.total} onChange={setPage} />}
        </div>
    )
}