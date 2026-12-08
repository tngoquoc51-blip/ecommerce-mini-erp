import type { ReactNode } from 'react'
import AppLink from '../../components/AppLink'
import { Icon } from '../../components/ui/Icons'
import { LOGIN_PATH } from '../../lib/session'
import type { Portal } from '../../types'
import { PORTAL_ORDER, PORTALS } from './portals'

interface Props {
    portal: Portal
    title: string
    subtitle?: string
    children: ReactNode
    /** Ẩn thanh chuyển cổng (dùng cho trang đặt lại mật khẩu). */
    hideSwitcher?: boolean
}

/**
 * Khung đăng nhập toàn màn hình: bên trái là khu giới thiệu theo màu của từng cổng,
 * bên phải là biểu mẫu. Trên điện thoại khu giới thiệu thu gọn thành dải đầu trang.
 */
export default function AuthShell({ portal, title, subtitle, children, hideSwitcher }: Props) {
    const cfg = PORTALS[portal]

    return (
        <div className="relative isolate grid min-h-svh overflow-hidden bg-[#fffdfa] text-slate-900 lg:grid-cols-[minmax(0,1.05fr)_minmax(520px,0.95fr)]">
            {/* ===== Khu giới thiệu ===== */}
            <aside className={`relative min-h-[190px] overflow-hidden ${cfg.hero} px-6 py-7 text-white lg:flex lg:min-h-svh lg:flex-col lg:justify-between lg:px-14 lg:py-12`}>
                <div className={`blob-a absolute -left-24 -top-24 h-96 w-96 rounded-full blur-3xl ${cfg.blobA}`} />
                <div className={`blob-b absolute -bottom-32 -right-20 h-[28rem] w-[28rem] rounded-full blur-3xl ${cfg.blobB}`} />
                <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:44px_44px]" />

                <div className="relative z-10 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
            <Icon name={cfg.icon} className="h-6 w-6" />
          </span>
                    <div>
                        <p className="text-lg font-semibold leading-tight">Mini ERP</p>
                        <p className="text-xs text-white/70">{cfg.tagline}</p>
                    </div>
                </div>

                <div className="relative z-10 hidden lg:block">
                    <h2 className="rise max-w-md text-4xl font-semibold leading-tight">{cfg.headline}</h2>
                    <p className="rise mt-4 max-w-md text-base text-white/75" style={{ animationDelay: '80ms' }}>{cfg.description}</p>

                    <ul className="mt-10 space-y-4">
                        {cfg.features.map((f, i) => (
                            <li key={f.title} className="rise flex items-start gap-4" style={{ animationDelay: `${160 + i * 90}ms` }}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12 ring-1 ring-white/20 backdrop-blur">
                  <Icon name={f.icon} className="h-5 w-5" />
                </span>
                                <div>
                                    <p className="font-medium">{f.title}</p>
                                    <p className="text-sm text-white/65">{f.desc}</p>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>

                <p className="relative z-10 hidden text-xs text-white/50 lg:block">© {new Date().getFullYear()} Mini ERP · Hệ thống quản lý bán hàng &amp; chuỗi cung ứng</p>
            </aside>

            {/* ===== Biểu mẫu ===== */}
            <main className="relative flex flex-col justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top_right,rgba(251,146,60,0.10),transparent_38%),linear-gradient(145deg,#fffdfa,#fff_55%,#fff7ed)] px-5 py-8 sm:px-10 lg:px-12 xl:px-16">
                <div className="pointer-events-none absolute -right-24 top-1/3 h-72 w-72 rounded-full bg-orange-200/20 blur-3xl" />
                <div className="rise relative mx-auto w-full max-w-[480px] rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-[0_24px_80px_-32px_rgba(15,23,42,0.22)] ring-1 ring-slate-900/[0.04] backdrop-blur sm:p-8 lg:p-10">
                    <div className="rise">
                        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
                        {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
                    </div>

                    <div className="rise mt-7" style={{ animationDelay: '60ms' }}>{children}</div>

                    {!hideSwitcher && (
                        <div className="mt-10 border-t border-slate-100 pt-6">
                            <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-400">Đăng nhập với tư cách khác</p>
                            <div className="grid grid-cols-3 gap-2">
                                {PORTAL_ORDER.map((p) => {
                                    const c = PORTALS[p]
                                    const active = p === portal
                                    return (
                                        <AppLink
                                            key={p}
                                            to={LOGIN_PATH[p]}
                                            aria-current={active ? 'page' : undefined}
                                            className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-medium transition ${
                                                active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                                            }`}
                                        >
                                            <Icon name={c.icon} className="h-5 w-5" />
                                            {c.name}
                                        </AppLink>
                                    )
                                })}
                            </div>
                            <p className="mt-5 text-center text-xs text-slate-400">
                                <AppLink to="/" className="hover:text-slate-600">← Về trang cửa hàng</AppLink>
                            </p>
                        </div>
                    )}
                </div>
            </main>
        </div>
    )
}
