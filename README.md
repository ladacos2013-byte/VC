# VC
App đặt xe giao hàng VC (bản chạy thử, trang tĩnh chạy trên GitHub Pages).

| File | Dành cho | Nội dung |
|---|---|---|
| `index.html` | Khách hàng | Đặt đơn, báo giá, mã khuyến mãi, đăng nhập bằng SĐT + mã OTP khi bấm Đặt xe, theo dõi đơn, gọi/nhắn tài xế, huỷ đơn, báo sự cố, hoá đơn. Tab Tài khoản: hồ sơ, thanh toán (Ví VC, ví liên kết, thẻ), địa chỉ, ưu đãi và điểm thưởng, tài khoản doanh nghiệp, giới thiệu bạn bè, cài đặt, trung tâm hỗ trợ, điều khoản, đăng xuất, xoá tài khoản |
| `driver.html` | Tài xế | Đăng nhập, bật nhận đơn, nhận đơn, chỉ đường, chụp ảnh lấy/giao, nhập mã nhận hàng để hoàn tất, thu nhập |
| `admin.html` | Chủ app | Có mật khẩu. Tổng quan doanh thu, đơn hàng (gán tài xế, huỷ), tài xế, khách hàng (duyệt doanh nghiệp, khoá), khuyến mãi, khiếu nại, bảng giá cước |
| `track.html` | Người nhận | Mở từ link người gửi chia sẻ: trạng thái, giờ giao dự kiến, tài xế, mã nhận hàng, tiền thu hộ |
| `vc-core.js` | Cả 3 trang | Dữ liệu và hàm dùng chung |
| `gia-cuoc.json` | | Bảng giá cước |

## Lưu ý bản chạy thử
- Trên GitHub Pages chưa có máy chủ: dữ liệu nằm trong bộ nhớ trình duyệt. 3 trang chỉ thấy dữ liệu của nhau khi mở trên **cùng một trình duyệt**.
- Trên VPS có máy chủ NVC (`server/`, cách cài ở `server/HUONG-DAN.md`): 3 app tự dùng dữ liệu chung trên máy chủ, đăng nhập bằng mã OTP do máy chủ tạo, mỗi người chỉ thấy phần dữ liệu của mình.
- Mã OTP hiện sẵn trên màn hình, chưa gửi SMS thật. Thanh toán, nạp ví, liên kết ví là mô phỏng.
- Muốn thử app tài xế: trong app khách vào Tài khoản › Cài đặt › Chạy thử, tắt **Tài xế mô phỏng**, đặt đơn, rồi mở `driver.html` (tài xế mẫu: 0901 000 001 xe máy, …002 xe van, …003 xe tải 1 tấn, …004 xe tải 2 tấn).
- Điều khoản và chính sách là bản nháp, cần luật sư rà soát trước khi phát hành.

## Việc cần làm trước khi phát hành
- [ ] **Thông tin công ty:** thêm **hotline chăm sóc khách hàng** và **số giấy phép kinh doanh vận tải** vào mục `congTy` trong `gia-cuoc.json`, rồi hiện ở trang Thông tin công ty (`index.html`, mục `company`). Thay luôn số hotline mẫu `19000000` ở nút "Gọi hotline" (app khách) và "Gọi tổng đài tài xế" (app tài xế).
- [ ] Kiểm tra tên chủ tài khoản VPBank (`congTy.nganHang.chuTk`) khớp với ngân hàng, quét thử mã QR chuyển khoản.
