# Sổ tay xử lý sự cố máy chủ

In một bản để cạnh máy. Mọi lệnh gõ trên VPS (`ssh root@103.101.160.246`). Chưa rõ hỏng gì thì chạy trước:

```
nvc kiem-tra
```

Dòng nào có ✗ là chỗ hỏng, kèm việc cần làm.

## Trước hết: app vẫn dùng được khi máy chủ dừng

Máy khách và tài xế giữ thay đổi trên điện thoại, máy chủ chạy lại thì tự gửi lên. Vì vậy **không xoá dữ liệu, không cài lại** khi chưa làm hết các bước dưới. Sự cố kéo dài quá 10 phút thì báo tài xế bằng điện thoại hoặc Zalo.

## 1. Không mở được nvc68.com

| Kiểm tra | Lệnh | Hỏng thì làm |
|---|---|---|
| VPS còn sống | `ping 103.101.160.246` từ máy tính | Vào trang nhà cung cấp VPS, bấm khởi động lại |
| Nginx | `systemctl status nginx` | `nginx -t` rồi `systemctl restart nginx` |
| Chứng chỉ | `certbot certificates` | `certbot renew && systemctl reload nginx` |
| Tên miền | `dig +short nvc68.com` phải ra IP của VPS | Sửa bản ghi A ở nơi mua tên miền |

## 2. Mở được trang nhưng báo "Mất kết nối máy chủ"

```
systemctl status nvc
journalctl -u nvc -n 80 --no-pager
systemctl restart nvc
curl -s localhost:8780/api/health
```

Thấy `"ok":true` là đã chạy lại. Vẫn dừng: đọc dòng lỗi cuối trong `journalctl`.

- `no space left on device`: ổ đầy, xem mục 4.
- `database disk image is malformed`: dữ liệu hỏng, xem mục 5.
- Lỗi xuất hiện ngay sau khi lên bản mới: xem mục 3.

## 3. Bản mới bị lỗi, cần quay lại bản cũ

```
nvc quay-lai ds
nvc quay-lai
```

Lệnh đầu xem các bản đang giữ (5 bản gần nhất), lệnh sau về ngay bản trước. Muốn về đúng một bản: `nvc quay-lai <mã>`. VPS không tự lên lại bản vừa bỏ, chỉ cập nhật tiếp khi `main` có bản mới hơn. Dữ liệu khách không bị đụng tới.

## 4. Ổ đĩa đầy

```
df -h /
du -sh /var/lib/nvc/* /var/log | sort -h
journalctl --vacuum-size=200M
```

Còn thiếu chỗ: tải các bản sao lưu cũ trong `/var/lib/nvc/sao-luu` về máy tính, kiểm tra mở được, rồi mới xoá bản cũ nhất. Không xoá `nvc.db`, `nvc.db-wal`, `nvc.db-shm`.

## 5. Dữ liệu hỏng hoặc xoá nhầm

1. Dừng máy chủ và cất bản đang hỏng, đừng ghi đè:
   ```
   systemctl stop nvc
   mkdir -p /root/hong && cp -a /var/lib/nvc/nvc.db* /root/hong/
   ls -lh /var/lib/nvc/sao-luu
   ```
2. Khôi phục bản sao lưu gần nhất theo mục "Khôi phục từ bản sao lưu" trong `HUONG-DAN.md`.
3. Mở app khách và trang quản lý, so số đơn hôm qua với sổ.
4. Đơn phát sinh sau giờ sao lưu: còn trên điện thoại khách và tài xế. Nhờ họ mở app khi có mạng, rồi đối chiếu các đơn trong ngày.

## 6. Nghi bị lộ tài khoản

1. Đặt lại mật khẩu chủ, mọi máy đang đăng nhập bị đẩy ra: `nvc quan-tri chu chu`
2. Khoá nhân viên có dấu hiệu lạ: `nvc khoa-quan-tri <tên>`
3. Xem Trang quản lý › Nhật ký: ai đăng nhập, từ IP nào, đã sửa gì.
4. Đổi mật khẩu root của VPS bằng `passwd`.
5. Có dữ liệu khách bị lộ: ghi lại thời điểm và phạm vi, hỏi luật sư về nghĩa vụ báo cho cơ quan chức năng và khách.

## 7. Máy chủ chậm

`nvc kiem-tra` cho biết số máy đang kết nối, `top` cho biết tiến trình nào ăn CPU. Kiểm thử tải của NVC chạy 200 máy cùng lúc trên máy của GitHub. VPS yếu hơn thì chịu được ít hơn. Muốn biết sức của một máy, chạy trên máy đó lúc vắng khách (dùng dữ liệu tạm, không đụng dữ liệu thật):

```
cd /var/www/nvc && node tests/tai.js
```

## 8. Khách hoặc tài xế gặp nạn

1. Gọi 113 (công an) hoặc 115 (cấp cứu) trước.
2. Trang quản lý › Tổng quan: thẻ SOS hoặc "Xe có dấu hiệu lạ" › **Hồ sơ sự cố**. Ghi lại từng cuộc gọi.
3. Bấm **In hồ sơ** khi cơ quan chức năng yêu cầu. Vị trí của chuyến có sự cố được giữ 90 ngày, chuyến thường 7 ngày.

## Sau mỗi sự cố

Ghi ba dòng vào sổ: hỏng lúc nào và bao lâu, vì sao, đã làm gì để không lặp lại.
