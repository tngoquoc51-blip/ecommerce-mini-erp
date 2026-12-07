interface Props {
    page: number
    lastPage: number
    total: number
    onChange: (page: number) => void
}

export default function Pager({ page, lastPage, total, onChange }: Props) {
    return (
        <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2.5 text-sm text-slate-500">
            <span>{total} bản ghi</span>
            <div className="flex items-center gap-2">
                <button className="btn-outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>Trước</button>
                <span>Trang {page}/{Math.max(1, lastPage)}</span>
                <button className="btn-outline" disabled={page >= lastPage} onClick={() => onChange(page + 1)}>Sau</button>
            </div>
        </div>
    )
}