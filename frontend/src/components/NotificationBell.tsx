import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import type { NotificationItem } from '../types'
import { Icon } from './ui/Icons'

const DOT = { info: 'bg-sky-500', warning: 'bg-amber-500', danger: 'bg-rose-500' } as const

/** Chuông thông báo nghiệp vụ (hàng sắp hết, đơn chờ xác nhận, PO chờ duyệt…) lấy từ DB, làm mới mỗi phút. */
export default function NotificationBell() {
    const [open, setOpen] = useState(false)
    const ref = useRef<HTMLDivElement>(null)

    const { data } = useQuery({
        queryKey: ['notifications'],
        queryFn: () => api.get<{ total: number; items: NotificationItem[] }>('/notifications').then((r) => r.data),
        refetchInterval: 60_000,
    })

    useEffect(() => {
        if (!open) return
        const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
        document.addEventListener('mousedown', onDown)
        return () => document.removeEventListener('mousedown', onDown)
    }, [open])

    const total = data?.total ?? 0

    return (
        <div className="relative" ref={ref}>
            <button onClick={() => setOpen((o) => !o)} className="relative rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800" aria-label={`Thông báo (${total})`}>
                <Icon name="bell" className="h-6 w-6" />
                {total > 0 && (
                    <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white">{total}</span>
                )}
            </button>

            {open && (
                <div className="pop-in absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                    <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold">Thông báo</div>
                    {total === 0 ? (
                        <p className="px-4 py-8 text-center text-sm text-slate-500">Không có thông báo mới.</p>
                    ) : (
                        <ul className="divide-y divide-slate-100">
                            {data?.items.map((n) => (
                                <li key={n.key}>
                                    <Link to={n.link} onClick={() => setOpen(false)} className="flex items-start gap-3 px-4 py-3 text-sm hover:bg-slate-50">
                                        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[n.level]}`} />
                                        <span className="text-slate-700">{n.title}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    )
}