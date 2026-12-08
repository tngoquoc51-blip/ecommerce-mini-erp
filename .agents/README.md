# Cấu hình chung cho các AI agent

Một bộ nguyên tắc duy nhất: **`AGENTS.md`** ở thư mục gốc. Mỗi công cụ đọc file riêng của nó, và các file đó đều trỏ về bộ nguyên tắc này.

| Công cụ | File công cụ đọc | Cách nhận nguyên tắc chung |
|---|---|---|
| **Claude** (Claude Code) | `CLAUDE.md` | `@AGENTS.md` (import) + phần riêng |
| **Codex** (OpenAI) | `AGENTS.md` | Đọc trực tiếp |
| **GitHub Copilot** | `.github/copilot-instructions.md` | Bản **sinh tự động** từ `AGENTS.md` |
| **Gemini / Antigravity** | `GEMINI.md` (+ `AGENTS.md`) | Antigravity nạp cả hai; `GEMINI.md` chứa phần riêng |
| **ChatGPT** (web/app) | `.agents/chatgpt-instructions.md` | **Dán thủ công** vào Projects → Instructions |

## Khi sửa nguyên tắc

1. Chỉ sửa **`AGENTS.md`** (và phần riêng trong `CLAUDE.md` / `GEMINI.md` nếu cần).
2. Chạy: `.\scripts\sync-agents.ps1` để cập nhật file Copilot và file dán cho ChatGPT.
3. Kiểm tra đã đồng bộ chưa: `.\scripts\sync-agents.ps1 -Check` (báo lỗi nếu file sinh tự động đã cũ).
4. ChatGPT: mở `.agents/chatgpt-instructions.md`, sao chép nội dung dán lại vào ChatGPT.

## Lưu ý

- `backend/AGENTS.md` và `backend/CLAUDE.md` do Laravel tự tạo khi cài đặt. Chúng có hiệu lực thêm cho thư mục `backend/` (cộng dồn với file gốc), nên giữ nguyên.
- Copilot trong VS Code chỉ đọc `AGENTS.md` khi bật `chat.useAgentsMdFile`; vì vậy file `.github/copilot-instructions.md` được sinh sẵn để chắc chắn Copilot nhận đủ nguyên tắc.
- ChatGPT không đọc được file trong thư mục dự án, nên phải dán bản rút gọn vào phần Instructions của Project.
