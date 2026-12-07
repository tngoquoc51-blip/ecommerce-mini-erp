import { useQuery } from '@tanstack/react-query'
import { Badge } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icons'
import { api } from '../../lib/api'
import { dateTime } from '../../lib/format'
import { roleLabel } from '../../lib/roles'
import { useAuth } from '../auth/AuthContext'
import { ChangePasswordForm, ProfileForm } from './ProfileForms'

interface HistoryRow {
    portal: string
    success: boolean | number
    reason: string | null
    ip: string | null
    user_agent: string | null
    created_at: string
}

const REASON: Record<string, string> = {
    bad_credentials: 'Sai mật khẩu', locked: 'Tài khoản đang bị khóa tạm', inactive: 'Tài khoản bị vô hiệu hóa', wrong_portal: 'Sai cổng đăng nhập',
}

export default function ProfilePage() {
    const { user } = useAuth()
    const history = useQuery({
        queryKey: ['login-history'],
        queryFn: () => api.get<HistoryRow[]>('/auth/login-history').then((r) => r.data),
    })

    return (
        <div className="mx-auto max-w-5xl space-y-5">
            <div>
                <h1 className="text-xl font-semibold">Hồ sơ & bảo mật</h1>
                <p className="text-sm text-slate-500">Quản lý thông tin cá nhân, mật khẩu và xem lịch sử đăng nhập của bạn.</p>
            </div>

            {user?.must_change_password && (
                <div role="alert" className="flex gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                    <Icon name="warning" className="mt-0.5 h-5 w-5 shrink-0" />
                    <p><b>Bạn đang dùng mật khẩu tạm thời.</b> Hãy đổi mật khẩu ở khung bên phải để bảo vệ tài khoản.</p>
                </div>
            )}

            <div className="grid gap-5 lg:grid-cols-2">
                <section className="card space-y-4">
                    <h2 className="font-semibold">Thông tin cá nhân</h2>
                    <div className="flex flex-wrap gap-1.5">
                        {user?.assignments.map((a, i) => (
                            <Badge key={i} tone="violet">{roleLabel(a.role)}{a.branch_id === null ? ' · toàn chuỗi' : ''}</Badge>
                        ))}
                    </div>
                    <ProfileForm />
                </section>

                <section className="card space-y-4">
                    <h2 className="font-semibold">Đổi mật khẩu</h2>
                    <p className="text-sm text-slate-500">Sau khi đổi, các thiết bị khác sẽ bị đăng xuất.</p>
                    <ChangePasswordForm />
                </section>
            </div>

            <section className="card overflow-x-auto p-0">
                <h2 className="px-4 pt-4 font-semibold">Lịch sử đăng nhập gần đây</h2>
                <table className="mt-2 w-full">
                    <thead className="bg-slate-50">
                    <tr><th className="th">Thời gian</th><th className="th">Kết quả</th><th className="th">IP</th><th className="th">Thiết bị</th></tr>
                    </thead>
                    <tbody>
                    {history.data?.map((h, i) => (
                        <tr key={i} className="border-t border-slate-100">
                            <td className="td whitespace-nowrap">{dateTime(h.created_at)}</td>
                            <td className="td">{h.success ? <Badge tone="green">Thành công</Badge> : <Badge tone="red">{REASON[h.reason ?? ''] ?? 'Thất bại'}</Badge>}</td>
                            <td className="td">{h.ip}</td>
                            <td className="td max-w-[18rem] truncate text-slate-500" title={h.user_agent ?? ''}>{h.user_agent}</td>
                        </tr>
                    ))}
                    </tbody>
                </table>
                {history.data?.length === 0 && <p className="p-4 text-sm text-slate-500">Chưa có dữ liệu.</p>}
            </section>
        </div>
    )
}