import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Badge } from '../../components/ui/Field'
import Pager from '../../components/ui/Pager'
import { api, errorMessage } from '../../lib/api'
import { dateTime, money, num } from '../../lib/format'
import type { AccountSummary, Order, Paginated } from '../../types'
import { useAuth } from '../auth/AuthContext'
import { ChangePasswordForm, ProfileForm } from '../profile/ProfileForms'

const STATUS: Record<string, { label: string; tone: 'slate' | 'green' | 'red' | 'amber' | 'blue' }> = {
    new: { label: 'Chờ xác nhận', tone: 'amber' }, confirmed: { label: 'Đã xác nhận', tone: 'blue' }, packed: { label: 'Đã đóng gói', tone: 'blue' },
    shipped: { label: 'Đang giao', tone: 'blue' }, completed: { label: 'Hoàn tất', tone: 'green' }, cancelled: { label: 'Đã hủy', tone: 'red' },
}
const TIER: Record<string, string> = { standard: 'Thành viên', silver: 'Bạc', gold: 'Vàng', platinum: 'Bạch kim' }

type Tab = 'orders' | 'profile' | 'password'

export default function AccountPage() {
    const { user, logout } = useAuth()
    const [tab, setTab] = useState<Tab>('orders')
    const [page, setPage] = useState(1)

    const summary = useQuery({ queryKey: ['account-summary'], queryFn: () => api.get<AccountSummary>('/account/summary').then((r) => r.data) })
    const orders = useQuery({
        queryKey: ['account-orders', page],
        queryFn: () => api.get<Paginated<Order>>('/account/orders', { params: { page } }).then((r) => r.data),
        placeholderData: (prev) => prev,
    })

    const c = summary.data?.customer

    return (
        <div className="space-y-5">
            <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-600 p-6 text-white shadow-lg">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-sm text-white/80">Xin chào,</p>
                        <h1 className="text-2xl font-semibold">{user?.name}</h1>
                        <p className="mt-1 text-sm text-white/80">{user?.email}{c ? ` · Mã khách ${c.code}` : ''}</p>
                    </div>
                    <button className="rounded-lg bg-white/15 px-4 py-2 text-sm font-medium ring-1 ring-white/30 backdrop-blur hover:bg-white/25" onClick={() => logout()}>Đăng xuất</button>
                </div>
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                    <Stat label="Hạng thành viên" value={TIER[c?.tier ?? 'standard'] ?? 'Thành viên'} />
                    <Stat label="Điểm tích lũy" value={num(c?.points ?? 0)} />
                    <Stat label="Tổng chi tiêu" value={money(summary.data?.total_spent ?? 0)} />
                </div>
            </section>

            <div className="flex gap-1 rounded-xl bg-slate-100 p-1 text-sm font-medium sm:w-fit">
                {([['orders', `Đơn hàng (${summary.data?.orders_count ?? 0})`], ['profile', 'Thông tin cá nhân'], ['password', 'Đổi mật khẩu']] as [Tab, string][]).map(([id, label]) => (
                    <button key={id} onClick={() => setTab(id)} className={`rounded-lg px-4 py-1.5 transition ${tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>{label}</button>
                ))}
            </div>

            {tab === 'orders' && (
                <div className="card overflow-x-auto p-0">
                    <table className="w-full">
                        <thead className="bg-slate-50">
                        <tr><th className="th">Mã đơn</th><th className="th">Ngày đặt</th><th className="th">Số SP</th><th className="th">Trạng thái</th><th className="th text-right">Tổng tiền</th></tr>
                        </thead>
                        <tbody>
                        {orders.data?.data.map((o) => {
                            const s = STATUS[o.status] ?? { label: o.status, tone: 'slate' as const }
                            return (
                                <tr key={o.id} className="border-t border-slate-100">
                                    <td className="td font-medium">{o.code}</td>
                                    <td className="td">{dateTime(o.created_at)}</td>
                                    <td className="td">{o.items_count ?? '—'}</td>
                                    <td className="td"><Badge tone={s.tone}>{s.label}</Badge></td>
                                    <td className="td text-right">{money(o.total)}</td>
                                </tr>
                            )
                        })}
                        </tbody>
                    </table>
                    {orders.isLoading && <p className="p-4 text-sm text-slate-500">Đang tải…</p>}
                    {orders.error && <p className="p-4 text-sm text-rose-600">{errorMessage(orders.error)}</p>}
                    {orders.data?.data.length === 0 && <p className="p-6 text-center text-sm text-slate-500">Bạn chưa có đơn hàng nào.</p>}
                    {orders.data && orders.data.total > 0 && <Pager page={orders.data.current_page} lastPage={orders.data.last_page} total={orders.data.total} onChange={setPage} />}
                </div>
            )}
            {tab === 'profile' && <div className="card max-w-lg"><ProfileForm /></div>}
            {tab === 'password' && <div className="card max-w-lg"><ChangePasswordForm /></div>}
        </div>
    )
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-xl bg-white/15 p-4 ring-1 ring-white/20 backdrop-blur">
            <p className="text-xs text-white/75">{label}</p>
            <p className="mt-1 text-xl font-semibold">{value}</p>
        </div>
    )
}