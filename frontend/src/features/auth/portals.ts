import type { IconName } from '../../components/ui/Icons'
import type { Portal } from '../../types'

export interface PortalConfig {
    id: Portal
    name: string
    tagline: string
    headline: string
    description: string
    icon: IconName
    /** Nền khu vực giới thiệu bên trái (tên lớp Tailwind viết nguyên chuỗi để JIT nhận diện). */
    hero: string
    blobA: string
    blobB: string
    button: string
    link: string
    chip: string
    features: { icon: IconName; title: string; desc: string }[]
    /** Tài khoản thử (chỉ hiện khi chạy dev). Mật khẩu mẫu: password */
    demo: { label: string; email: string }[]
}

export const PORTALS: Record<Portal, PortalConfig> = {
    admin: {
        id: 'admin',
        name: 'Quản trị',
        tagline: 'Cổng quản trị hệ thống',
        headline: 'Kiểm soát toàn bộ chuỗi cửa hàng',
        description: 'Dành cho quản trị hệ thống và chủ chuỗi: người dùng, phân quyền, nhật ký bảo mật và báo cáo toàn chuỗi.',
        icon: 'shield',
        hero: 'bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-800',
        blobA: 'bg-violet-500/40',
        blobB: 'bg-sky-500/30',
        button: 'bg-indigo-600 hover:bg-indigo-500 focus:ring-indigo-300 shadow-indigo-600/30',
        link: 'text-indigo-600 hover:text-indigo-500',
        chip: 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100',
        features: [
            { icon: 'users', title: 'Người dùng & phân quyền', desc: 'Phân vai trò theo từng chi nhánh' },
            { icon: 'shield', title: 'Nhật ký bảo mật', desc: 'Truy vết đăng nhập và thao tác nhạy cảm' },
            { icon: 'chart', title: 'Báo cáo toàn chuỗi', desc: 'Doanh thu, lãi gộp, tồn kho theo chi nhánh' },
        ],
        demo: [
            { label: 'Quản trị', email: 'admin@example.com' },
            { label: 'Chủ chuỗi', email: 'owner@example.com' },
        ],
    },
    staff: {
        id: 'staff',
        name: 'Nhân viên',
        tagline: 'Cổng nhân viên cửa hàng',
        headline: 'Bán hàng, kho và mua hàng trong một nơi',
        description: 'Dành cho quản lý chi nhánh, thu ngân, thủ kho, mua hàng, kế toán và CSKH. Menu hiển thị theo đúng vai trò của bạn.',
        icon: 'store',
        hero: 'bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-700',
        blobA: 'bg-emerald-400/30',
        blobB: 'bg-cyan-400/30',
        button: 'bg-emerald-600 hover:bg-emerald-500 focus:ring-emerald-300 shadow-emerald-600/30',
        link: 'text-emerald-700 hover:text-emerald-600',
        chip: 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
        features: [
            { icon: 'cart', title: 'POS bán tại quầy', desc: 'Mở ca, quét mã, thanh toán nhanh' },
            { icon: 'box', title: 'Kho & mua hàng', desc: 'Tồn kho theo chi nhánh, PO, nhập kho' },
            { icon: 'truck', title: 'Đơn online', desc: 'Xác nhận, đóng gói, giao hàng' },
        ],
        demo: [
            { label: 'Quản lý CH1', email: 'manager@example.com' },
            { label: 'Thu ngân', email: 'cashier@example.com' },
            { label: 'Thủ kho', email: 'kho@example.com' },
            { label: 'Mua hàng', email: 'muahang@example.com' },
            { label: 'CSKH online', email: 'online@example.com' },
        ],
    },
    customer: {
        id: 'customer',
        name: 'Khách hàng',
        tagline: 'Tài khoản khách hàng',
        headline: 'Mua sắm dễ dàng, theo dõi đơn mọi lúc',
        description: 'Đăng nhập để xem lịch sử đơn hàng, điểm tích lũy và quản lý thông tin cá nhân của bạn.',
        icon: 'user',
        hero: 'bg-gradient-to-br from-amber-500 via-orange-500 to-rose-600',
        blobA: 'bg-yellow-300/40',
        blobB: 'bg-fuchsia-400/30',
        button: 'bg-orange-600 hover:bg-orange-500 focus:ring-orange-300 shadow-orange-600/30',
        link: 'text-orange-600 hover:text-orange-500',
        chip: 'border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100',
        features: [
            { icon: 'truck', title: 'Theo dõi đơn hàng', desc: 'Biết đơn đang ở bước nào' },
            { icon: 'check', title: 'Điểm tích lũy', desc: 'Mua càng nhiều, ưu đãi càng lớn' },
            { icon: 'lock', title: 'Bảo mật tài khoản', desc: 'Đổi mật khẩu và quản lý phiên đăng nhập' },
        ],
        demo: [{ label: 'Khách mẫu', email: 'khach@example.com' }],
    },
}

export const PORTAL_ORDER: Portal[] = ['customer', 'staff', 'admin']