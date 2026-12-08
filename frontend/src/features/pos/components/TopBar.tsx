import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { money } from '../../../lib/format'
import { PIcon, type PosIconName } from '../PosIcons'
import type { PosShift, ShiftSummary } from '../types'

interface Props {
    branchName: string
    shift: PosShift
    summary?: ShiftSummary
    heldCount: number
    fullscreen: boolean
    onFullscreen: () => void
    onHeld: () => void
    onHistory: () => void
    onShift: () => void
    onShortcuts: () => void
    onExit: () => void
}

function Btn({ icon, label, onClick, badge, hint }: { icon: PosIconName; label: string; onClick: () => void; badge?: number; hint?: string }) {
    return (
        <button onClick={onClick} title={hint ? `${label} (${hint})` : label}
                className="relative flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-emerald-50/90 transition hover:bg-white/10 hover:text-white">
            <PIcon name={icon} className="h-[18px] w-[18px]" />
            <span className="hidden 2xl:inline">{label}</span>
            {!!badge && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-400 px-1 text-[11px] font-bold text-slate-900">{badge}</span>}
        </button>
    )
}

/** Thanh trên cùng: chi nhánh, đồng hồ, tiến độ ca và các lối tắt. */
export default function TopBar({ branchName, shift, summary, heldCount, fullscreen, onFullscreen, onHeld, onHistory, onShift, onShortcuts, onExit }: Props) {
    const { user } = useAuth()
    const [now, setNow] = useState(() => new Date())
    useEffect(() => {
        const t = window.setInterval(() => setNow(new Date()), 30000)
        return () => window.clearInterval(t)
    }, [])

    const mins = Math.max(0, Math.floor((now.getTime() - new Date(shift.opened_at).getTime()) / 60000))
    const initials = (user?.name ?? '?').split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase()

    return (
        <header className="flex h-14 shrink-0 items-center gap-3 bg-gradient-to-r from-slate-950 via-emerald-950 to-teal-900 px-3 text-white shadow-lg">
            <div className="flex items-center gap-3 pr-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 shadow-inner shadow-emerald-300/30">
          <PIcon name="store" className="h-5 w-5" />
        </span>
                <div className="leading-tight">
                    <p className="text-sm font-semibold">Mini ERP · POS</p>
                    <p className="max-w-[10rem] truncate text-[11px] text-emerald-200/70">{branchName}</p>
                </div>
            </div>

            <div className="hidden items-center gap-2 border-l border-white/10 pl-4 md:flex">
        <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" /> Ca đang mở · {Math.floor(mins / 60)}g{String(mins % 60).padStart(2, '0')}p
        </span>
                <span className="hidden items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs lg:flex">
          <PIcon name="chart" className="h-3.5 w-3.5 text-emerald-300" />
                    {summary ? <>{summary.orders} HĐ · <b className="text-emerald-300">{money(summary.revenue)}</b></> : '—'}
        </span>
            </div>

            <div className="flex-1" />

            <nav className="flex items-center gap-0.5">
                <Btn icon="pause" label="Đơn đang giữ" hint="F9 để giữ" badge={heldCount} onClick={onHeld} />
                <Btn icon="history" label="Hóa đơn & Đổi trả" hint="F3" onClick={onHistory} />
                <Btn icon="clock" label="Ca làm việc" hint="F10" onClick={onShift} />
                <Btn icon="keyboard" label="Phím tắt" onClick={onShortcuts} />
                <Btn icon={fullscreen ? 'shrink' : 'expand'} label="Toàn màn hình" onClick={onFullscreen} />
            </nav>

            <div className="flex items-center gap-2 border-l border-white/10 pl-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold">{initials}</span>
                <span className="hidden text-xs leading-tight xl:block"><b className="block text-sm font-medium">{user?.name}</b><span className="text-emerald-200/70">{now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span></span>
                <button onClick={onExit} title="Thoát về trang quản lý" className="rounded-xl p-2 text-emerald-50/80 transition hover:bg-rose-500/80 hover:text-white">
                    <PIcon name="exit" className="h-[18px] w-[18px]" />
                </button>
            </div>
        </header>
    )
}