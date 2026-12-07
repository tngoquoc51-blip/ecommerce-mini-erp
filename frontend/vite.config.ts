import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Tự mở trang bằng Chrome (nếu Chrome đang chạy thì mở thành tab mới trong cửa sổ/hồ sơ Chrome bạn dùng gần nhất).
// Muốn dùng trình duyệt khác, đặt biến môi trường BROWSER (ví dụ msedge) trước khi chạy.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
if (env && !env.BROWSER) env.BROWSER = 'chrome'

// `vite --mode shop|customer|staff|admin --port <cổng>` chạy từng ứng dụng riêng (xem src/lib/apps.ts).
// Mỗi mode dùng thư mục cache riêng để 4 tiến trình Vite chạy cùng lúc không đụng nhau.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  cacheDir: `node_modules/.vite-${mode}`,
  server: { port: 5173 },
}))