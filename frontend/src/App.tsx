import { Navigate, Route, Routes } from 'react-router-dom'
import { CURRENT_APP, type AppKey } from './lib/apps'
import AdminLayout from './components/AdminLayout'
import RequireAuth from './components/RequireAuth'
import AccountPage from './features/account/AccountPage'
import ForgotPasswordPage from './features/auth/ForgotPasswordPage'
import LoginPage from './features/auth/LoginPage'
import RegisterPage from './features/auth/RegisterPage'
import ResetPasswordPage from './features/auth/ResetPasswordPage'
import ProductsPage from './features/catalog/ProductsPage'
import DashboardPage from './features/dashboard/DashboardPage'
import InventoryPage from './features/inventory/InventoryPage'
import OrdersPage from './features/orders/OrdersPage'
import PosPage from './features/pos/PosPage'
import VouchersPage from './features/promotions/VouchersPage'
import ProfilePage from './features/profile/ProfilePage'
import PurchaseOrdersPage from './features/purchasing/PurchaseOrdersPage'
import SecurityPage from './features/security/SecurityPage'
import UsersPage from './features/users/UsersPage'
import CheckoutPage from './shop/CheckoutPage'
import ShopHomePage from './shop/ShopHomePage'
import ShopLayout from './shop/ShopLayout'

/**
 * Chạy gộp (npm run dev trong frontend): đủ mọi khu vực trong một cổng.
 * Chạy tách (npm run dev ở thư mục gốc): mỗi cổng chỉ phục vụ phần của mình:
 *  - shop     (5173)  "/", "/checkout"
 *  - customer (5174)  "/account/login", "/account/register", "/account"
 *  - staff    (5175)  "/staff/login", "/app/*"
 *  - admin    (5176)  "/admin/login", "/app/*"
 */
export default function App() {
    const app = CURRENT_APP
    const has = (k: AppKey) => app === null || app === k
    const backOffice = has('staff') || has('admin')

    return (
        <Routes>
            {/* Đăng nhập: mỗi cổng một trang */}
            {has('admin') && <Route path="/admin/login" element={<LoginPage portal="admin" />} />}
            {has('staff') && <Route path="/staff/login" element={<LoginPage portal="staff" />} />}
            {has('customer') && <Route path="/account/login" element={<LoginPage portal="customer" />} />}
            {has('customer') && <Route path="/account/register" element={<RegisterPage />} />}
            {app !== 'shop' && <Route path="/forgot-password" element={<ForgotPasswordPage />} />}
            {app !== 'shop' && <Route path="/reset-password" element={<ResetPasswordPage />} />}
            {has('staff') && <Route path="/login" element={<Navigate to="/staff/login" replace />} />}

            {/* Cổng nhân viên / quản trị: mở thẳng vào khu làm việc (chưa đăng nhập sẽ về trang đăng nhập) */}
            {(app === 'staff' || app === 'admin') && <Route path="/" element={<Navigate to="/app" replace />} />}

            {/* Web bán hàng + tài khoản khách */}
            {(app === null || app === 'shop' || app === 'customer') && (
                <Route element={<ShopLayout />}>
                    {has('shop') && <Route index element={<ShopHomePage />} />}
                    {has('shop') && <Route path="checkout" element={<CheckoutPage />} />}
                    {app === 'customer' && <Route index element={<Navigate to="/account" replace />} />}
                    {has('customer') && <Route path="account" element={<RequireAuth area="customer"><AccountPage /></RequireAuth>} />}
                </Route>
            )}

            {/* Back-office (Admin + nhân viên) */}
            {backOffice && (
                <Route path="/app" element={<RequireAuth area="staff"><AdminLayout /></RequireAuth>}>
                    <Route index element={<DashboardPage />} />
                    <Route path="pos" element={<RequireAuth area="staff" roles={['cashier', 'branch_manager', 'owner']}><PosPage /></RequireAuth>} />
                    <Route path="vouchers" element={<RequireAuth area="staff" roles={['branch_manager', 'owner']}><VouchersPage /></RequireAuth>} />
                    <Route path="orders" element={<RequireAuth area="staff" roles={['sales_online', 'branch_manager', 'owner', 'cashier']}><OrdersPage /></RequireAuth>} />
                    <Route path="products" element={<ProductsPage />} />
                    <Route path="inventory" element={<RequireAuth area="staff" roles={['warehouse', 'branch_manager', 'owner', 'purchaser', 'accountant', 'cashier']}><InventoryPage /></RequireAuth>} />
                    <Route path="purchase-orders" element={<RequireAuth area="staff" roles={['purchaser', 'warehouse', 'branch_manager', 'owner', 'accountant']}><PurchaseOrdersPage /></RequireAuth>} />
                    <Route path="users" element={<RequireAuth area="staff" roles={['owner']}><UsersPage /></RequireAuth>} />
                    <Route path="security" element={<RequireAuth area="staff" roles={['owner']}><SecurityPage /></RequireAuth>} />
                    <Route path="profile" element={<ProfilePage />} />
                </Route>
            )}

            {has('admin') && <Route path="/admin" element={<Navigate to="/admin/login" replace />} />}
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    )
}