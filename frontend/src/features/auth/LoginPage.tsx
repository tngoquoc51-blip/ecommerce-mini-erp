import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AppLink from '../../components/AppLink'
import { Icon, Spinner } from '../../components/ui/Icons'
import { PasswordField, TextField } from '../../components/ui/Field'
import { useToast } from '../../components/ui/Toast'
import { errorData, errorMessage } from '../../lib/api'
import { LANDING_PATH, LOGIN_PATH } from '../../lib/session'
import { PORTAL_LABELS } from '../../lib/roles'
import type { Portal } from '../../types'
import { useAuth } from './AuthContext'
import AuthShell from './AuthShell'
import { PORTALS } from './portals'

interface Problem {
  text: string
  /** Gợi ý chuyển sang cổng đúng khi đăng nhập nhầm cổng. */
  portals?: Portal[]
  tone: 'error' | 'warning'
}

export default function LoginPage({ portal }: { portal: Portal }) {
  const cfg = PORTALS[portal]
  const { login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const isCustomer = portal === 'customer'

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      const user = await login(portal, email.trim(), password, remember)
      toast.success(`Xin chào, ${user.name}`, 'Đăng nhập thành công.')
      if (user.must_change_password) {
        toast.warning('Cần đổi mật khẩu', 'Mật khẩu của bạn là mật khẩu tạm thời. Hãy đổi ngay.')
        navigate(portal === 'customer' ? '/account' : '/app/profile', { replace: true })
        return
      }
      const from = (location.state as { from?: string } | null)?.from
      navigate(from ?? LANDING_PATH[portal], { replace: true })
    } catch (err) {
      const d = errorData(err)
      if (d?.code === 'WRONG_PORTAL') {
        setProblem({ text: d.message ?? 'Sai cổng đăng nhập.', portals: (d.allowed_portals ?? []) as Portal[], tone: 'warning' })
      } else if (d?.code === 'ACCOUNT_LOCKED') {
        setProblem({ text: d.message ?? 'Tài khoản tạm khóa.', tone: 'warning' })
      } else {
        setProblem({ text: errorMessage(err), tone: 'error' })
      }
    } finally {
      setBusy(false)
    }
  }

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail)
    setPassword('password')
    setProblem(null)
  }

  return (
      <AuthShell
        portal={portal}
        title={isCustomer ? 'Chào mừng bạn trở lại' : `Đăng nhập ${cfg.name.toLowerCase()}`}
        subtitle={isCustomer ? 'Đăng nhập để theo dõi đơn hàng và quản lý tài khoản của bạn.' : 'Nhập email và mật khẩu để tiếp tục.'}
      >
        <form onSubmit={submit} className="space-y-5" noValidate aria-busy={busy}>
          {problem && (
              <div
                  role="alert"
                  aria-live="assertive"
                  className={`flex gap-3 rounded-2xl border p-4 text-sm ${
                      problem.tone === 'warning' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
              >
                <Icon name={problem.tone === 'warning' ? 'warning' : 'x'} className="mt-0.5 h-5 w-5 shrink-0" />
                <div className="space-y-2">
                  <p>{problem.text}</p>
                  {problem.portals?.map((p) => (
                      <AppLink key={p} to={LOGIN_PATH[p]} className="inline-flex items-center gap-1 font-medium underline underline-offset-2">
                        Đăng nhập ở cổng {PORTAL_LABELS[p]} <Icon name="arrowRight" className="h-4 w-4" />
                      </AppLink>
                  ))}
                </div>
              </div>
          )}

          <TextField label="Email" icon="mail" type="email" autoComplete="username" placeholder={isCustomer ? 'ban@example.com' : 'ten@congty.vn'} value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          <PasswordField label="Mật khẩu" autoComplete="current-password" placeholder="Nhập mật khẩu của bạn" value={password} onChange={(e) => setPassword(e.target.value)} required />

          <div className="flex items-center justify-between text-sm">
            <label className="flex cursor-pointer items-center gap-2 text-slate-600">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
              {isCustomer ? 'Duy trì đăng nhập trên thiết bị này' : 'Ghi nhớ 30 ngày'}
            </label>
            <Link to={`/forgot-password?portal=${portal}`} className={`font-medium ${cfg.link}`}>Quên mật khẩu?</Link>
          </div>

          <button
              disabled={busy || !email || !password}
              className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg transition focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 ${cfg.button}`}
          >
            {busy ? <><Spinner /> Đang đăng nhập…</> : <>Đăng nhập <Icon name="arrowRight" className="h-4 w-4" /></>}
          </button>

          {portal === 'customer' && (
              <p className="text-center text-sm text-slate-600">
                Chưa có tài khoản? <Link to="/account/register" className={`font-semibold ${cfg.link}`}>Đăng ký ngay</Link>
              </p>
          )}
        </form>

        {import.meta.env.DEV && (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-3">
              <p className="mb-2 text-xs font-medium text-slate-500">Tài khoản thử (chỉ hiện khi chạy dev · mật khẩu: password)</p>
              <div className="flex flex-wrap gap-2">
                {cfg.demo.map((d) => (
                    <button key={d.email} type="button" onClick={() => fillDemo(d.email)} className={`rounded-full border px-3 py-1 text-xs font-medium transition ${cfg.chip}`}>
                      {d.label}
                    </button>
                ))}
              </div>
            </div>
        )}
      </AuthShell>
  )
}
