# GEMINI.md — Gemini / Antigravity

Bộ nguyên tắc chung nằm ở **`AGENTS.md`** (Antigravity tự nạp cả hai file, nên không import lại để tránh nạp trùng).
Nếu dùng Gemini CLI cũ chỉ đọc `GEMINI.md`, hãy thêm dòng `@AGENTS.md` ngay dưới tiêu đề này.

## Riêng cho Gemini / Antigravity

- Kế hoạch (Implementation Plan), ghi chú và walkthrough viết bằng tiếng Việt.
- Không tự chạy lệnh phá hủy trong terminal (`migrate:fresh`, `db:wipe`, `rm -rf`, `Remove-Item -Recurse`) khi chưa được xác nhận.
- Không để nhiều agent song song cùng sửa một file; chia việc theo module (`backend/app/Modules/...`, `frontend/src/features/...`).
- Chạy lệnh theo PowerShell 5.1 (không dùng `&&`).
