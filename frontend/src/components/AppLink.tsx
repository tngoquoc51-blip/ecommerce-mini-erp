import type { AnchorHTMLAttributes } from 'react'
import { Link } from 'react-router-dom'
import { appUrl, isExternal } from '../lib/apps'

interface Props extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
    to: string
}

/** Liên kết thông minh: cùng ứng dụng thì chuyển trang mượt, khác ứng dụng (khác cổng) thì mở địa chỉ đầy đủ. */
export default function AppLink({ to, children, ...rest }: Props) {
    const href = appUrl(to)
    if (isExternal(href)) {
        return <a href={href} {...rest}>{children}</a>
    }
    return <Link to={to} {...rest}>{children}</Link>
}