import { useEffect, useState, type RefObject } from 'react'
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { money } from '../../../lib/format'
import { useToast } from '../../../components/ui/Toast'
import { Spinner } from '../../../components/ui/Icons'
import { pos } from '../posApi'
import { PIcon } from '../PosIcons'
import type { CatalogItem } from '../types'

const GRADIENTS = [
    'from-emerald-400 to-teal-500', 'from-sky-400 to-indigo-500', 'from-amber-400 to-orange-500',
    'from-rose-400 to-pink-500', 'from-violet-400 to-purple-500', 'from-cyan-400 to-blue-500',
]

function useDebounced<T>(value: T, ms: number) {
    const [v, setV] = useState(value)
    useEffect(() => {
        const t = window.setTimeout(() => setV(value), ms)
        return () => window.clearTimeout(t)
    }, [value, ms])
    return v
}

interface Props {
    branchId: number
    inCart: Record<number, number>
    searchRef: RefObject<HTMLInputElement | null>
    onAdd: (item: CatalogItem) => void
    onStock: (item: CatalogItem) => void
}

export default function ProductPanel({ branchId, inCart, searchRef, onAdd, onStock }: Props) {
    const toast = useToast()
    const [q, setQ] = useState('')
    const [cat, setCat] = useState<number | null>(null)
    const dq = useDebounced(q.trim(), 250)

    const cats = useQuery({ queryKey: ['pos-cats'], queryFn: pos.categories, staleTime: 5 * 60_000 })
    const list = useInfiniteQuery({
        queryKey: ['pos-catalog', branchId, dq, cat],
        queryFn: ({ pageParam }) => pos.catalog({ branch_id: branchId, q: dq || undefined, category_id: cat ?? undefined, page: pageParam, per_page: 30 }),
        initialPageParam: 1,
        getNextPageParam: (last) => (last.current_page < last.last_page ? last.current_page + 1 : undefined),
        placeholderData: keepPreviousData,
    })

    const items = list.data?.pages.flatMap((p) => p.data) ?? []

    /** Enter trong ô tìm: máy quét mã vạch luôn kết thúc bằng Enter → thêm thẳng vào giỏ. */
    async function onEnter() {
        const code = q.trim()
        if (!code) return
        try {
            const r = await pos.catalog({ branch_id: branchId, barcode: code, per_page: 1 })
            if (r.data[0]) {
                onAdd(r.data[0])
                setQ('')
                return
            }
        } catch {
            /* rơi xuống tìm theo tên */
        }
        if (items.length === 1) {
            onAdd(items[0])
            setQ('')
        } else if (items.length === 0 && !list.isFetching) {
            toast.warning('Không tìm thấy', `Không có sản phẩm nào khớp “${code}”.`)
        }
    }

    return (
        <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 p-3 lg:p-4">
            <div className="flex gap-2">
                <div className="relative flex-1">
                    <PIcon name="scan" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-600" />
                    <input
                        ref={searchRef}
                        autoFocus
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && onEnter()}
                        placeholder="Quét mã vạch hoặc gõ tên / SKU sản phẩm…  (F2)"
                        className="w-full rounded-2xl border-0 bg-white py-3.5 pl-12 pr-24 text-[15px] shadow-sm ring-1 ring-slate-200 transition placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-2">
                        {list.isFetching && <Spinner className="h-4 w-4 text-emerald-600" />}
                        {q && <button onClick={() => { setQ(''); searchRef.current?.focus() }} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><PIcon name="x" className="h-4 w-4" /></button>}
                        <kbd className="hidden rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 sm:block">F2</kbd>
                    </div>
                </div>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
                <button onClick={() => setCat(null)} className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${cat === null ? 'bg-emerald-600 text-white shadow' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-emerald-50'}`}>
                    Tất cả
                </button>
                {cats.data?.map((c) => (
                    <button key={c.id} onClick={() => setCat(c.id)} className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${cat === c.id ? 'bg-emerald-600 text-white shadow' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-emerald-50'}`}>
                        {c.name}
                    </button>
                ))}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                {list.isPending ? (
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                        {Array.from({ length: 10 }).map((_, i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-white ring-1 ring-slate-100" />)}
                    </div>
                ) : items.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
                        <PIcon name="box" className="h-12 w-12" stroke={1.2} />
                        <p className="text-sm">Không có sản phẩm phù hợp</p>
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                            {items.map((it) => {
                                const out = it.available <= 0
                                const low = !out && it.min_qty > 0 && it.available <= it.min_qty
                                const qty = inCart[it.variant_id] ?? 0
                                const initials = it.product_name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase()
                                return (
                                    <div
                                        key={it.variant_id}
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => onAdd(it)}
                                        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onAdd(it)}
                                        className={`group relative cursor-pointer select-none overflow-hidden rounded-2xl bg-white p-3 text-left shadow-sm ring-1 transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-emerald-500 ${qty > 0 ? 'ring-2 ring-emerald-500' : 'ring-slate-200'} ${out ? 'opacity-60' : ''}`}
                                    >
                                        <div className={`mb-2.5 flex h-14 items-center justify-center rounded-xl bg-gradient-to-br ${GRADIENTS[it.product_id % GRADIENTS.length]} text-lg font-bold text-white/95`}>
                                            {initials}
                                        </div>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); onStock(it) }}
                                            title="Xem tồn các chi nhánh"
                                            className="absolute right-2 top-2 rounded-lg bg-white/90 p-1 text-slate-500 opacity-0 shadow transition hover:text-emerald-600 group-hover:opacity-100"
                                        >
                                            <PIcon name="store" className="h-4 w-4" />
                                        </button>
                                        {qty > 0 && <span className="absolute left-2 top-2 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-emerald-600 px-1.5 text-xs font-bold text-white shadow">{qty}</span>}
                                        <p className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-slate-800">{it.product_name}</p>
                                        <p className="truncate text-xs text-slate-500">{it.variant_name} · {it.sku}</p>
                                        <div className="mt-2 flex items-end justify-between gap-1">
                                            <span className="text-[15px] font-bold text-emerald-700">{money(it.price)}</span>
                                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${out ? 'bg-rose-50 text-rose-600' : low ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {out ? 'Hết hàng' : low ? `Sắp hết · ${it.available}` : `Còn ${it.available}`}
                      </span>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                        {list.hasNextPage && (
                            <button className="btn-outline mx-auto mt-4 flex" disabled={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
                                {list.isFetchingNextPage ? <Spinner /> : null} Xem thêm sản phẩm
                            </button>
                        )}
                    </>
                )}
            </div>
        </section>
    )
}