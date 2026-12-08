import { useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { appUrl, isExternal } from   '../lib/apps'

/** Chuyển hướng: cùng ứng dụng dùng router, khác cổng thì chuyển hẳn sang địa chỉ đó. */
export default function Go({ to, state }: { to: string; state?: unknown }) {
    const href = appUrl(to)
    const external = isExternal(href)
    useEffect(() => {
        if (external) window.location.replace(href)
    }, [external, href])
    if (external) return null
    return <Navigate to={to} replace state={state} />
}