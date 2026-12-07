# Lộ trình 16 tuần (đã chỉnh để có đủ Mua hàng và Kế toán cơ bản)

| Giai đoạn | Tuần | Backend | Frontend | Kết quả |
|---|---|---|---|---|
| 1. Thiết kế & nền | 1–2 | Chốt `docs/API.md`, ERD, cài môi trường, migrate + seed | Layout, đăng nhập, phân quyền menu | Đăng nhập theo vai trò chạy được |
| 2. Danh mục & Kho | 3–6 | CRUD sản phẩm, nhập Excel, `InventoryService`, chuyển kho, kiểm kê đợt | Trang sản phẩm (form), tồn kho, thẻ kho, chuyển kho | Quản lý hàng chính xác, có test đồng thời |
| 3. Mua hàng | 7–8 | PO, duyệt, GRN, công nợ phải trả, gợi ý nhập hàng | Trang PO, nhận hàng, công nợ | Procure-to-Pay chạy end-to-end |
| 4. POS & báo cáo | 9–11 | Ca làm, trả hàng, in hóa đơn, dashboard, báo cáo | POS hoàn chỉnh, dashboard biểu đồ | **Thí điểm 1 cửa hàng** |
| 5. Ecommerce | 12–13 | Thanh toán sandbox + webhook, vận chuyển, vòng đời đơn | Web bán hàng, theo dõi đơn | Đơn online trừ đúng kho |
| 6. AI | 14–15 | Gọi AI service, tạo PO nháp từ dự báo, đánh giá MAPE/RMSE | Màn hình đề xuất nhập hàng | Có số liệu so sánh mô hình |
| 7. Hoàn thiện | 16 | Kiểm thử, tối ưu, sao lưu | Sửa lỗi UI | Báo cáo + demo |

**Làm song song 2 người:** một người backend, một người frontend; cả hai bám `docs/API.md`. Frontend có thể dùng dữ liệu seed ngay từ tuần 1.

**Nếu thiếu thời gian, cắt theo thứ tự:** AI → thanh toán online → trả hàng → lô/hạn. Không cắt: Kho, Mua hàng, POS.

## Điều kiện cho phần AI
Dự báo cần dữ liệu bán hàng nhiều ngày. Nếu cửa hàng chưa có lịch sử số hóa, hãy nhập dữ liệu cũ từ sổ sách/Excel vào `orders` ngay từ giai đoạn 2, hoặc chuyển điểm nhấn sang kiểm thử đồng thời tồn kho.
