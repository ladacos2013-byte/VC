# Máy chủ NVC trên VPS

Máy chủ giữ dữ liệu chung cho cả 3 app. Khách đặt đơn trên điện thoại của khách, tài xế thấy đơn trên điện thoại của tài xế, quản trị thấy mọi đơn trên máy tính.

- Chương trình: `server/nvc-server.js`. Chỉ cần Node.js 22, không cài thêm gói nào.
- Dữ liệu: một file SQLite ở `/var/lib/nvc/nvc.db`. Mỗi ngày tự sao lưu vào `/var/lib/nvc/sao-luu`, giữ 14 ngày gần nhất.
- Nginx vẫn phát trang web như cũ. Chỉ các đường dẫn bắt đầu bằng `/api/` được chuyển vào máy chủ NVC.

## Cài lần đầu

1. Đăng nhập VPS như mọi lần:
   ```
   ssh root@<địa chỉ VPS>
   ```
2. Chờ VPS tự lấy bản mới (tối đa 5 phút) hoặc chạy ngay `nvc-update`. Kiểm tra đã có file:
   ```
   ls /var/www/nvc/server
   ```
   Thấy `cai-dat.sh nvc-server.js …` là được.
3. Chạy cài đặt:
   ```
   bash /var/www/nvc/server/cai-dat.sh
   ```
   Script làm lần lượt:
   - cài Node.js 22;
   - tạo tài khoản hệ thống `nvc` và thư mục dữ liệu;
   - chạy máy chủ như một dịch vụ, tự bật lại khi lỗi hoặc khi VPS khởi động lại;
   - nối `/api/` trong nginx (bản cấu hình cũ được lưu ở `/etc/nginx/default.truoc-nvc`);
   - sửa `nvc-update` để mỗi lần cập nhật thì khởi động lại máy chủ.

   Cuối cùng script hỏi **mật khẩu quản trị** cho tài khoản `chu`. Gõ 2 lần, chữ không hiện trên màn hình là bình thường.
4. Mở `https://nvc68.com/api/health`. Thấy `{"ok":true,...}` là máy chủ đã chạy.
5. Mở `https://nvc68.com/admin.html` và đăng nhập tên `chu` với mật khẩu vừa đặt.
6. Vào tab **Tài xế** và thêm từng tài xế thật. Máy chủ mới không có tài xế mẫu nào. Tài xế chỉ đăng nhập được khi số điện thoại đã được thêm ở đây.

## Điều gì thay đổi khi máy chủ chạy

- Trang nào mở từ nvc68.com sẽ tự nhận ra máy chủ. Lần đầu, trang **xoá dữ liệu chạy thử trên máy đó** (đơn mẫu, tài xế mẫu), rồi lấy dữ liệu thật từ máy chủ.
- **Mã OTP không còn hiện trên màn hình** (từ bản 2.10.1). Trước đây ai biết số điện thoại cũng đăng nhập được vì app hiện sẵn mã; nay máy chủ không trả mã về app.
  - Chưa có SMS nên **nhân viên NVC đọc mã**: trang quản lý › Tổng quan có ô **🔑 Mã đăng nhập đang chờ** (tự cập nhật 5 giây/lần), có nút Zalo và Gọi. Máy quản trị đã bật thông báo cũng được báo mỗi khi có người xin mã.
  - Chỉ đọc mã cho **đúng số điện thoại** đang xin mã (nhắn Zalo tới số đó hoặc gọi số đó). Mã dùng 15 phút, sai 5 lần phải xin mã mới.
  - Mã vẫn ghi trong nhật ký VPS: `journalctl -u nvc -f | grep OTP`.
  - Không cần sửa gì trên VPS: `NVC_OTP=show` cũ nay cũng được hiểu là giấu mã. Chỉ khi muốn chạy thử hiện mã trên màn hình mới đặt `NVC_OTP=demo` (không dùng với khách thật).
  - Khi nối SMS (giai đoạn 3), mã gửi thẳng tới điện thoại, nhân viên không cần đọc mã nữa.
  - Có người chờ mã **quá 2 phút** chưa ai báo: ô mã tô đỏ và máy quản trị được báo lại một lần.
  - **Khoá số bị dò mã:** số nào nhập sai mã 10 lần trong 1 giờ thì bị khoá 1 giờ (không xin mã, không đăng nhập được), ghi vào Nhật ký và báo quản trị. Sau 1 giờ tự mở.
- **Chụp ảnh khuôn mặt tài xế** (từ bản 2.13.0):
  - **Xe 1 lái** (xe đứng tên cá nhân kinh doanh): mỗi ngày chụp 2 lần: lần đầu bật nhận đơn trong ngày (bắt đầu ca) và khi bấm tắt nhận đơn (kết thúc ca). Chưa chụp kết thúc ca thì app chưa tắt, cũng không nhận thêm đơn; bấm "Chưa tắt, nhận đơn tiếp" để quay lại. Bấm Đăng xuất khi đang nhận đơn cũng phải chụp ảnh kết thúc ca, chụp xong mới đăng xuất. Không chụp theo đơn nữa.
  - **Xe 2 lái** (xe đứng tên hộ kinh doanh hoặc công ty, tối đa 2 tài xế thay nhau lái): giữ như cũ: chụp khi mở app, sau đơn đầu tiên và 7 đơn ngẫu nhiên trong ngày.
  - **Quên kết thúc ca:** xe 1 lái đang nhận đơn mà không mở app quá 2 giờ (và không có chuyến đang chạy) thì máy chủ hỏi còn nhận đơn không (từ bản 2.75.0), không trả lời thì tự tắt nhận đơn, báo tài xế và quản trị. Đổi số giờ bằng biến `NVC_SHIFT_IDLE` (mili giây) trong dịch vụ `nvc`.
  - **Trang quản lý › Tài xế › 🕘 Ca làm và đối chiếu ảnh:** ảnh ca đặt cạnh ảnh chân dung lúc đăng ký (bấm "Đúng người" hoặc "Không phải người này" để tạm dừng nhận đơn), danh sách quên kết thúc ca, giờ nhận đơn 7 ngày (đỏ khi quá 10 giờ/ngày), tải CSV, và đổi cách chụp riêng cho từng tài xế.
  - **Ảnh trên máy chủ** (từ bản 2.14.0): ảnh khuôn mặt, ảnh lấy/giao hàng được gửi lên máy chủ một lần (bảng `med` trong nvc.db), máy khác cần thì tải về. Mỗi ngày máy chủ xoá ảnh khuôn mặt quá 90 ngày và ảnh không còn đơn/hồ sơ nào dùng. Ảnh chụp trước bản này chỉ còn trên máy đã chụp; máy đó mở app là tự gửi bù.
  - **Nhắc nghỉ** (từ bản 2.15.0): nhận đơn 9 giờ trong ngày thì máy chủ nhắc tài xế nghỉ; quá 10 giờ thì nhắc lần nữa và báo quản trị. Muốn máy chủ tự tắt nhận đơn khi quá 10 giờ (lúc không chạy chuyến): đặt `NVC_MAX_HOURS_OFF=1`.
  - **Báo cáo tuần:** sáng thứ Hai máy chủ gửi quản trị số lần quên kết thúc ca, số ảnh "không phải người này", số lần lái quá 10 giờ.
  - **Ảnh tài xế cho khách:** khi quản trị mở tab Tài xế, app tạo một bản thu nhỏ (160 px) của ảnh chân dung; khách thấy ảnh này khi tài xế đã nhận chuyến (app khách và link theo dõi). Ảnh giấy tờ vẫn chỉ NVC xem.
  - Ảnh nào cũng vào hồ sơ tài xế ở trang quản lý (ghi "Bắt đầu ca", "Kết thúc ca"). Sai 3 lần thì tạm dừng nhận đơn, chờ NVC duyệt.
- **Dung lượng máy chủ** (từ bản 2.15.0): trang quản lý › Tổng quan có thẻ 💾 (dữ liệu, ảnh, sao lưu, chỗ trống ổ đĩa). Còn dưới 2 GB hoặc dưới 10% thì báo quản trị và chỉ giữ 7 bản sao lưu. Số bản sao lưu giữ lại: `NVC_BACKUP_KEEP` (mặc định 14).
- **Hạn mức ảnh mỗi ngày** cho mỗi tài khoản: khách 20 MB, tài xế 100 MB, quản trị 1000 MB. Đổi bằng `NVC_MEDIA_MB="20,100,1000"`. Hết hạn mức thì máy chủ ghi nhật ký, hôm sau gửi tiếp.
- **Tự kiểm tra máy chủ** (từ bản 2.16.0): cron `/etc/cron.d/nvc-watch` mỗi phút hỏi `/api/health`. Không trả lời 2 lần liên tiếp thì tự `systemctl restart nvc`, ghi nhật ký (`journalctl -t nvc-watch`) và báo quản trị "🔄 Máy chủ NVC vừa tự khởi động lại". VPS đã cài từ trước: chạy lại `bash /var/www/nvc/server/cai-dat.sh` một lần để cài cron này.
- **Tải bản sao lưu về máy**: thẻ 💾 Dung lượng máy chủ › **⬇️ Tải bản sao lưu mới nhất** (chỉ tài khoản chủ). Sao lưu nằm cùng ổ đĩa VPS, nên mỗi tuần tải một bản về máy tính hoặc Google Drive. Khôi phục: dừng máy chủ (`systemctl stop nvc`), chép file đó đè lên `/var/lib/nvc/nvc.db`, `chown nvc:nvc /var/lib/nvc/nvc.db`, rồi `systemctl start nvc`.
- **Khôi phục một bước** (từ bản 2.17.0): `nvc khoi-phuc /đường/dẫn/nvc-2026-12-20.db`. Lệnh hỏi lại (gõ `co`), tự dừng máy chủ, giữ bản đang dùng thành `nvc.db.truoc-khoi-phuc-<giờ>`, chép bản sao lưu vào, sửa quyền, chạy lại và kiểm tra. Gõ `nvc khoi-phuc` không kèm file để xem 10 bản gần nhất trên VPS. Muốn quay lại bản trước: `nvc khoi-phuc /var/lib/nvc/nvc.db.truoc-khoi-phuc-…`. VPS đã cài từ trước: chạy lại `bash /var/www/nvc/server/cai-dat.sh` một lần để có lệnh này.
- **Mật khẩu cho file sao lưu tải về** (từ bản 2.18.0): nhập mật khẩu (ít nhất 8 ký tự) trước khi bấm Tải, file tải về có đuôi `.db.nvc` và được khoá (AES-256-GCM). Mất mật khẩu là không mở được file. Khôi phục vẫn dùng `nvc khoi-phuc <file.db.nvc>`, lệnh sẽ hỏi mật khẩu. Mở trên máy khác có Node.js: `node server/nvc-giai-ma.js file.db.nvc ra.db`.
- **Kiểm tra bản sao lưu**: mỗi ngày sau khi sao lưu, máy chủ mở thử bản mới nhất. Thẻ 💾 hiện "✅ Bản sao lưu mới nhất đọc được" hoặc "❌ … bị hỏng"; hỏng thì tài khoản chủ nhận thông báo.
- **Chặn đoán mật khẩu quản trị**: sai 5 lần thì tạm khoá tài khoản đó (và IP đó) 15 phút, tài khoản chủ nhận thông báo kèm IP. Đổi số phút: `NVC_LOCK_MIN=30` trong `/etc/nvc/nvc.env`.
- **Việc cần làm hôm nay**: thẻ đầu Tổng quan gom ảnh khác chân dung, xác thực khuôn mặt chờ duyệt, hồ sơ chờ duyệt, sao lưu hỏng hoặc quá 7 ngày chưa tải, ổ đĩa sắp đầy, ảnh chưa có trên máy chủ. Bấm là tới đúng chỗ.
- **Nhắc tải sao lưu**: sáng thứ Hai, nếu đã quá 7 ngày chưa ai tải bản sao lưu về máy, tài khoản chủ nhận thông báo "💾 Đã 7 ngày chưa tải bản sao lưu về máy".
- **Tình trạng máy chủ** trong thẻ 💾: chạy liên tục bao lâu, lần tự khởi động lại gần nhất, bản sao lưu mới nhất, lần tải về máy gần nhất (chữ đỏ khi quá 7 ngày).
- **Ảnh chưa có trên máy chủ**: cũng trong thẻ 💾, danh sách hồ sơ tài xế, đơn có ảnh mà máy chủ không giữ (chụp trước bản 2.14.0). Bấm **📣 Nhắc mở app** cạnh tên tài xế để gửi thông báo (mỗi ngày một lần). Tài xế chưa bật thông báo thì có nút **💬 Zalo** (tự chép câu nhắn mẫu) và **📞 Gọi**.
- **Máy chấm điểm khuôn mặt**: tab Tài xế › Đối chiếu với ảnh chân dung › **🤖 Máy chấm điểm giống nhau**. Chạy ngay trên trình duyệt quản trị (thư viện face-api, giấy phép MIT, lần đầu tải khoảng 8 MB), không gửi ảnh ra ngoài. Điểm dưới 0,5 là giống, trên 0,6 là khác; ảnh khác xếp lên đầu. Máy chỉ gợi ý, quản trị vẫn tự xem và bấm duyệt. Bấm một lần thì lần sau mở tab sẽ tự chấm ảnh mới. Có ảnh điểm từ 0,6 mà chưa xem thì đầu tab Tài xế hiện khung đỏ "⚠️ … ảnh ca khác ảnh chân dung cần xem".
- **Tài xế ẩn ảnh với khách**: tab Tôi › 📷 Ảnh của bạn cho khách. Tắt thì khách chỉ thấy tên và biển số; máy chủ cũng không cho link theo dõi tải ảnh đó nữa.
- **Tài xế đăng nhập bằng vân tay / Face ID** (từ bản 2.12.0):
  - Lần đầu tài xế đăng nhập bằng mã; app hỏi "Lần sau đăng nhập bằng vân tay?", bấm **Bật ngay** rồi quét vân tay. Cũng bật / tắt được ở tab **Tôi**.
  - Lần sau màn đăng nhập có nút **👆 Đăng nhập bằng vân tay / Face ID**: vào app ngay, nhân viên không phải đọc mã.
  - Vân tay không rời điện thoại; máy chủ chỉ lưu khoá công khai (bảng `pk`) và kiểm tra chữ ký. Tài xế bị khoá thì vân tay cũng không vào được. Mỗi tài xế bật tối đa 5 máy.
  - Chỉ dùng được trên đúng tên miền đã bật (mặc định `NVC_SITE=https://nvc68.com`). Nếu tài xế còn mở app ở tên miền khác (ví dụ `https://www.nvc68.com`), thêm vào `/etc/nvc/nvc.env`: `NVC_ORIGINS=https://www.nvc68.com` rồi `systemctl restart nvc`.
  - Điện thoại cần có cài vân tay hoặc Face ID (khoá màn hình). Android: Chrome; iPhone: Safari iOS 16 trở lên.
- **Hồ sơ tài xế:**
  - Người đăng ký bấm **Kiểm tra hồ sơ đã gửi** ở màn đăng ký để xem: đang chờ duyệt, đã duyệt, hay chưa được duyệt.
  - Bấm Duyệt hoặc Từ chối xong, trang quản lý soạn sẵn tin báo kết quả (kèm link app). Bấm **Sao chép và mở Zalo** rồi dán vào Zalo của tài xế. Khi từ chối, điền lý do vào chỗ “…”.
  - Nút **🖨️** (trong hồ sơ chờ duyệt và bảng tài xế) in hồ sơ gồm ảnh chân dung, thông tin xe, giấy tờ. Trong hộp In chọn **Lưu thành PDF** để lưu file.
  - Hạn giấy tờ (bằng lái, đăng kiểm, bảo hiểm): máy chủ báo tài xế khi còn 30 ngày, 7 ngày và khi hết hạn; báo quản trị khi còn 7 ngày và khi hết hạn. Hết hạn thì tài xế tạm không nhận đơn. Tài xế chỉ gửi yêu cầu cập nhật, NVC duyệt mới đổi hạn.
- **Thanh toán:** chỉ còn Tiền mặt, Chuyển khoản, Người nhận trả. Ví NVC, thẻ, ví liên kết vẫn là mô phỏng nên tạm ẩn cho tới khi nối PayOS.
- Tài xế mô phỏng bị tắt. Mọi đơn chờ tài xế thật nhận.
- Đổi số điện thoại khách: khách nhắn NVC, quản trị đổi giúp.
- Trang GitHub Pages vẫn là bản chạy thử như cũ.
- **Tài xế tự đăng ký:** app khách có mục **Làm tài xế** ở thanh dưới (link thẳng: `https://nvc68.com/driver.html?reg=1`). Người đăng ký điền họ tên, số điện thoại (xác nhận bằng mã), loại xe, biển số, chụp ảnh chân dung kiểu ảnh thẻ và ảnh CCCD 2 mặt, bằng lái, cà vẹt. Hồ sơ hiện ở trang quản lý › tab **Tài xế** › *Hồ sơ đăng ký tài xế*: gọi hẹn xem giấy tờ rồi bấm **Duyệt** (tài xế đăng nhập được) hoặc **Từ chối** (xoá hồ sơ). Xem nhanh trên VPS: `journalctl -u nvc | grep 'ĐĂNG KÝ'`.
- **Thông báo đẩy cho tài xế:** khi có đơn mới đang chờ nhận, máy chủ báo tới điện thoại tài xế đang bật nhận đơn, đúng loại xe, cả khi app chạy nền hoặc màn hình tắt. Tài xế cần bấm **Bật thông báo** trong app (tab Đơn mới) một lần.
  - Android (Chrome): chạy ngay. iPhone: phải **thêm app vào Màn hình chính** (Chia sẻ › Thêm vào MH chính), iOS 16.4 trở lên, rồi mở app từ biểu tượng đó và bật thông báo.
  - Khoá ký thông báo tạo một lần, lưu trong file dữ liệu. VPS cần ra được Internet tới máy chủ thông báo của Google, Mozilla, Apple (mặc định đã được).
  - Đơn khách chọn tài xế: lúc đầu chỉ báo tài xế được chọn. Hết giờ giữ đơn (máy chủ kiểm tra mỗi 30 giây) hoặc tài xế đó bấm **Không nhận được** thì máy chủ báo ngay các tài xế phù hợp khác.
  - **Khách** cũng nhận thông báo đẩy: tài xế nhận đơn, đã đến điểm đón/lấy hàng, lấy hàng, giao xong, trả đơn, huỷ. Khách bấm **Bật thông báo** trong trang theo dõi đơn.
  - **Quản trị**: vào tab **Tài xế**, bấm **Bật thông báo** một lần trên điện thoại/máy tính của mình. Có tài xế mới đăng ký là máy báo ngay, bấm vào mở thẳng tab Tài xế.
  - **Chuông báo đơn** (app tài xế đang mở): kêu to, lặp lại tới khi tài xế bấm Nhận/Bỏ qua, tối đa 30 giây. Tắt/bật và nghe thử ở tab Tôi › Thông báo. Khi app đóng hoặc tắt màn hình, điện thoại rung dài theo thông báo đẩy (trình duyệt không cho phát nhạc chuông riêng).
  - Xem lỗi gửi: `journalctl -u nvc | grep PUSH`.

- **Bảo mật trang quản lý** (từ bản 2.19.0), ở tab **Bảo mật**:
  - **Vân tay / Face ID cho quản trị**: bấm **Bật trên máy này** rồi quét vân tay. Lần sau màn đăng nhập quản trị có nút **🔐 Đăng nhập bằng vân tay**. Vân tay không rời máy, máy chủ chỉ giữ khoá công khai. Đăng nhập vân tay sai nhiều lần cũng bị tạm khoá 15 phút như mật khẩu. Bật thêm máy thì chủ nhận thông báo.
  - **Thiết bị đang đăng nhập**: bảng mọi máy đang vào trang quản lý (tài khoản, tên máy, IP, giờ dùng gần nhất). Bấm **Đăng xuất** từng máy hoặc **Đăng xuất mọi máy khác** khi mất điện thoại hay nghi lộ mật khẩu. Chủ thấy máy của mọi nhân viên; nhân viên chỉ thấy máy của mình.
  - **Chế độ bảo trì** (chỉ chủ): bật trước khi `nvc khoi-phuc` hay sửa máy chủ. App khách hiện dải vàng "NVC đang bảo trì" kèm lời nhắn và không nhận đơn mới; chuyến đang chạy, tài xế, quản trị vẫn dùng bình thường. Xong việc nhớ bấm **Tắt bảo trì**.
- **Báo chủ khi có việc bất thường** (từ bản 2.19.0): nhân viên tải file dữ liệu (CSV, PDF, danh sách khách…) thì nhật ký ghi "Tải dữ liệu" và chủ nhận thông báo. Một tài khoản quản trị sửa hoặc xoá hơn 20 bản ghi trong 10 phút thì nhật ký ghi "Thao tác hàng loạt" và chủ nhận thông báo (tối đa 1 lần mỗi giờ). Đổi ngưỡng: biến môi trường `NVC_BULK`.
- **Tab Tài xế nhanh hơn** (từ bản 2.19.0): bảng tài xế vẽ 50 người đầu, bấm **Xem thêm** để vẽ tiếp; tìm nhanh một tài xế vẫn nhảy đúng dòng.

- **An toàn hơn cho trang quản lý** (từ bản 2.20.0):
  - **Báo khi có máy lạ đăng nhập**: tài khoản quản trị đăng nhập trên máy chưa từng dùng thì chủ nhận thông báo kèm tên máy và IP. Bấm thông báo là tới bảng thiết bị để đăng xuất máy đó. Lần đầu mỗi tài khoản đăng nhập thì chỉ ghi nhớ, không báo.
  - **Tự khoá khi không dùng**: mặc định 30 phút không chạm, gõ hay cuộn thì trang quản lý tự đăng xuất. Chủ đổi ở tab Bảo mật › Tự khoá (15 phút, 30 phút, 1 giờ, 2 giờ hoặc không tự khoá).
  - **Quyền tải dữ liệu**: chủ bỏ chọn nhân viên nào không được tải file (CSV, danh sách khách…). Người đó bấm tải sẽ bị chặn, nhật ký ghi "Bị chặn tải dữ liệu". Đây là chặn trên trang quản lý; nhân viên vẫn xem được dữ liệu theo quyền của mình.
- **Lệnh bảo trì trên VPS** (từ bản 2.20.0): `nvc bao-tri bat "Lời nhắn cho khách"` và `nvc bao-tri tat`. `nvc khoi-phuc` tự bật bảo trì trong lúc khôi phục và tự tắt khi máy chủ chạy lại; thêm `--giu-bao-tri` để giữ bảo trì, kiểm tra dữ liệu xong mới `nvc bao-tri tat`. VPS đã cài từ trước: chạy lại `bash /var/www/nvc/server/cai-dat.sh` một lần để lệnh `nvc khoi-phuc` nhận thêm tuỳ chọn.
- **Báo cáo tuần cho chủ** (từ bản 2.20.0): sáng thứ Hai chủ nhận thông báo số đơn 7 ngày qua, doanh thu đơn giao xong, số đơn huỷ, so với tuần trước, tài xế chạy nhiều nhất, yêu cầu hỗ trợ mới và cảnh báo sao lưu nếu có. Bấm là mở tab Báo cáo.
- **Trang quản lý nhanh hơn với dữ liệu lớn** (từ bản 2.20.0): với 5.000 đơn, tab Tổng quan, Đơn hàng, Khách hàng mở trong khoảng 0,1–0,15 giây, tab Tài xế khoảng 0,25 giây.

- **Bảo mật tài khoản quản trị** (từ bản 2.21.0):
  - **Đổi mật khẩu là đăng xuất mọi máy**: chạy `nvc quan-tri <tên> <vai trò>` cho tài khoản đã có thì mọi máy đang đăng nhập tài khoản đó bị đăng xuất ngay, chủ nhận thông báo.
  - **Mã 2 lớp**: tab Bảo mật › Mã 2 lớp › **Bật mã 2 lớp**, quét mã QR bằng Google Authenticator (hoặc Microsoft Authenticator) rồi nhập mã 6 số. Từ đó đăng nhập bằng mật khẩu phải nhập thêm mã 6 số; đăng nhập bằng vân tay không cần. Mỗi mã chỉ dùng được một lần. Đúng mật khẩu mà sai mã 5 lần thì tạm khoá 15 phút và báo chủ (dấu hiệu mật khẩu đã lộ).
  - **Bắt buộc mã 2 lớp** (chủ): đánh dấu ô "Bắt buộc mọi nhân viên dùng mã 2 lớp". Nhân viên chưa bật thì sau khi nhập đúng mật khẩu chỉ thấy màn bật mã, bật xong mới vào được. Ai mất điện thoại: trên VPS chạy `nvc tat-2-lop <tên>`.
  - **Chỉ vào từ mạng tin cậy** (chủ): tab Bảo mật › ô danh sách IP. Mỗi dòng một IP (`203.0.113.25`) hoặc một dải, kết thúc bằng dấu chấm (`203.0.113.`). Nhân viên đăng nhập từ IP khác bị từ chối và chủ được báo. Tài khoản chủ luôn vào được. Thẻ hiện IP của máy đang dùng để dễ nhập. Lưu ý: mạng di động thường đổi IP, chỉ nên dùng khi văn phòng có IP cố định.
- **Nhật ký trên máy chủ** (từ bản 2.21.0): tab Nhật ký có thêm thẻ "🗄️ Nhật ký trên máy chủ" ghi mọi đăng nhập, tải dữ liệu, đổi cài đặt, khoá tài khoản của mọi máy, lưu 1 năm trên bảng, cũ hơn thì nén theo tháng, chủ tải lại được (từ bản 2.34.0). Lọc theo người, việc, thời gian, tìm chữ; **⬇️ Tải CSV** để lưu. Chủ xem tất cả, nhân viên chỉ xem việc của mình.
- **Kiểm tra sao lưu kỹ hơn** (từ bản 2.21.0): mỗi ngày sau khi sao lưu, máy chủ mở bản sao lưu, đếm đơn, khách, tài xế và so với dữ liệu đang chạy. Bản sao lưu ít hơn 80% (với loại có từ 20 bản ghi trở lên) thì chủ nhận thông báo "⚠️ Bản sao lưu mới nhất thiếu dữ liệu". Thẻ 💾 ở Tổng quan hiện số đếm.
- **App tài xế nhanh hơn** (từ bản 2.21.0): tab Thu nhập với tài xế chạy vài trăm chuyến mở trong khoảng 0,17 giây (trước 0,3 giây); báo cáo thuế ở trang quản lý cũng nhanh hơn.

- **Bảo mật và vận hành** (từ bản 2.22.0):
  - **Mã dự phòng 2 lớp**: bật mã 2 lớp xong, trang hiện **10 mã dự phòng** (dạng `abcd-ef23`) đúng một lần: bấm **Chép** hoặc **Tải tệp**, cất nơi an toàn (không cất trong điện thoại có app xác thực). Mất điện thoại: ở màn đăng nhập bấm **Mất điện thoại? Dùng mã dự phòng**, nhập một mã. Mỗi mã dùng một lần, chủ nhận thông báo mỗi lần có người dùng mã dự phòng. Tab Bảo mật › Mã 2 lớp hiện số mã còn lại; sắp hết thì nhập mã 6 số và bấm **Tạo bộ mã dự phòng mới** (bộ cũ hết hiệu lực). Máy chủ chỉ lưu bản băm của mã.
  - **Đăng xuất tài xế từ xa**: tab Tài xế, nút **🚪 Đăng xuất** cạnh tài xế (chủ hoặc điều phối). Mọi điện thoại của tài xế đó bị đăng xuất ở lần đồng bộ kế tiếp (vài giây), vân tay/Face ID của tài xế bị tắt. Tài xế đăng nhập lại bằng mã SMS gửi tới số đã đăng ký. Dùng khi tài xế mất máy, đổi máy hoặc nghỉ việc. Nhật ký ghi ai làm.
  - **Tóm tắt bảo mật hằng tuần**: sáng thứ Hai, cùng báo cáo tuần, chủ nhận thông báo "🔐 Bảo mật tuần qua": số lần đăng nhập quản trị sai, đăng nhập từ máy mới, bị chặn vì IP lạ, số lần tải dữ liệu (kèm nhân viên tải nhiều nhất), bị chặn tải, dùng mã dự phòng, đăng xuất tài xế từ xa. Có việc đáng chú ý thì tiêu đề ghi "cần xem".
  - **Cảnh báo chứng chỉ HTTPS sắp hết hạn**: mỗi ngày máy chủ đọc hạn chứng chỉ của trang (theo `NVC_SITE`). Còn dưới 14 ngày (certbot không tự gia hạn được) thì chủ nhận thông báo mỗi ngày một lần kèm lệnh: `certbot renew && systemctl reload nginx`. Hạn còn lại hiện ở Tổng quan › Dung lượng máy chủ.
  - **Sao lưu ra ngoài VPS**: xem mục "Sao lưu ra ngoài VPS" ở dưới.
- **Tài xế nhận chuyến về nhà** (từ bản 2.22.0): app tài xế › tab Tôi › **🏠 Nhận chuyến về nhà**. Tài xế đặt điểm về (đứng ở nhà bấm **Lấy chỗ đang đứng**, hoặc chọn trên bản đồ), chọn bán kính (3, 5, 10, 20 km). Ví dụ đang chạy ở Long Biên, nhà ở Hà Đông: bấm **Bật: đang về nhà**, tab Cuốc mới đưa các cuốc trả khách gần nhà hoặc cùng đường về lên đầu, có nhãn 🏠 và quãng còn lại tới nhà. Đánh dấu **Chỉ hiện cuốc về nhà** để ẩn cuốc khác hướng (cuốc khách chọn riêng tài xế đó vẫn hiện). "Cùng đường" tính theo vị trí GPS lúc đó: điểm trả gần nhà hơn hẳn và đi vòng thêm không quá 30% quãng về nhà. Điểm nhà chỉ tài xế và quản trị thấy.
- **Bài thử ổn định quanh nửa đêm** (từ bản 2.22.0): bài thử tự động chạy từ 21:00 đến 03:00 tự dời đồng hồ về trưa cùng ngày, không còn báo lỗi giả do lệch ngày.
- **Về nhà, bản nâng cấp** (từ bản 2.23.0):
  - Mỗi tài xế bật "Đang về nhà" tối đa 2 lần mỗi ngày (quản trị đổi ở Cấu hình › Tài xế nhận chuyến về nhà; 0 = không giới hạn), để không ai bật cả ngày chỉ để chọn cuốc ngon. Cũng ở đó: mức đi vòng thêm tối đa (mặc định 30%).
  - Hẹn giờ tự bật (ví dụ 17:00, mỗi ngày một lần). Về tới gần điểm về (dưới 0,7 km) thì tự tắt.
  - Lưu tới 5 điểm về (Nhà, Nhà bố mẹ, Bãi xe…), bấm chọn nhanh.
  - Cuốc mới hợp đường thì thông báo riêng "🏠 Có cuốc về nhà" với chuông khác.
  - Bảng điều phối gợi ý trước tài xế đang về nhà mà cuốc cùng đường (nút có "🏠 cùng đường về").
  - Tab Báo cáo có thẻ **🛣️ Chạy xe không (14 ngày)**: km chạy không mỗi tài xế, so ngày có bật và không bật về nhà.
- **Sức khoẻ hệ thống** (từ bản 2.23.0): đầu tab Bảo mật (chỉ chủ) có thẻ 🩺 gom chứng chỉ HTTPS, sao lưu (trên VPS, tải về máy, ngoài VPS, thử khôi phục), ổ đĩa, máy đang đăng nhập, mã 2 lớp, tài khoản lâu không dùng, lần khởi động lại. Xanh là ổn, vàng nên xem, đỏ cần sửa, kèm cách sửa.
- **Tự khoá tài khoản không dùng** (từ bản 2.23.0): nhân viên (không phải chủ) quá 60 ngày không đăng nhập thì tự bị khoá, đăng xuất mọi máy, chủ nhận thông báo. Đổi số ngày hoặc tắt ở tab Bảo mật. Mở lại: `nvc quan-tri <tên> <vai trò>` (đặt mật khẩu mới).
- **Tab Cuốc mới nhanh hơn**: với nhiều đơn cũ và hàng trăm cuốc chờ, tab Cuốc mới của tài xế mở trong khoảng nửa giây (trước có lúc hơn 10 giây).
- **Bản 2.118.1**: giờ dự kiến đến nơi lấy số phút chạy theo đường thật (VIETMAP, dự phòng là bản đồ NVC), cộng 20% dự phòng, giờ cao điểm thêm 25% (tối đa 30 phút). Trước đây mọi chuyến ô tô tính 4 phút mỗi km nên đường dài bị ghi quá lâu. Bản đồ không trả lời thì 15 km đầu tính như trong phố, phần xa hơn ô tô 50 km/giờ, xe máy khoảng 32 km/giờ. Áp dụng cho chuyến đặt từ bản này; giá cước không đổi.
- **Bản 2.118.0**: đơn giao ngay khoá nút Chọn của tài xế đang nghỉ (cả lúc chọn lại tài xế và đặt lại đơn cũ); đơn hẹn giờ vẫn chọn được.
- **Bản 2.117.5**: thẻ chọn tài xế: nút Chọn nằm dưới, chữ dùng hết bề ngang, máy bật chữ to không còn bị ép thành cột hẹp.
- **Bản 2.117.4**: sửa lỗi bản đồ không đọc được ô của VIETMAP. Ô bản đồ có định dạng riêng, chỉ thư viện trọn bộ `vietmap-gl.js` đọc được, không dùng tệp `vietmap-gl-csp-worker.js` tách rời. Vì thế các trang cho phép `worker-src blob:`.
- **Bản 2.117.3**: bản đồ VIETMAP: máy chủ tự giải nén ô bản đồ, gọi nhiều nhất 6 tệp một lúc, tệp nào hỏng thì gọi lại riêng tệp đó. Lỗi nền gần nhất (giờ, mã, tên tệp) hiện ở Bảng giá › Bản đồ VIETMAP. Mã nhận hàng không còn tràn ra ngoài màn hình.
- **Bản 2.117.2**: màn hình đặt xe chưa đủ điểm đón và điểm đến thì ẩn thanh nổi "Nhập điểm đến để xem giá". Đủ hai địa chỉ thì nút hiện lại.
- **Bản 2.117.1**: bản đồ ghi "Đang tải bản đồ…" trong lúc chờ. Thiếu một tệp phông chữ hay biểu tượng thì vẫn vẽ. Báo lỗi kèm mã: `lib` thư viện vẽ, `kieu` kiểu bản đồ, `nen` ô bản đồ, `cham` quá lâu, `ve` lỗi khi vẽ; máy không có WebGL thì ghi rõ.
- **Bản 2.117.0**: nền bản đồ dùng **bản đồ vector của VIETMAP** (`/api/ve`), thay ảnh PNG (`/api/nen`, đã bỏ) vì tài liệu VIETMAP không còn ảnh PNG cho bản đồ đường phố. Bỏ hẳn ảnh nền OpenStreetMap.
  - Vẫn dùng khoá **Public Tile** ở Bảng giá › Bản đồ VIETMAP › Khoá nền bản đồ. Máy chủ lấy dữ liệu hộ và gỡ khoá trước khi trả, nên khoá không lộ.
  - Không tải được nền: app tự thử lại 2 lần, rồi hiện "Chưa tải được bản đồ. Thử lại". Tuyến đường, điểm và giá vẫn có. Nút Lưu và thử ghi kèm mã HTTP khi VIETMAP trả lỗi.
  - 25 ô bản đồ tính 1 lượt; máy chủ giữ lại tối đa 1 ngày và ngừng lấy nền khi đã dùng 70% số lượt trong ngày.
  - Tìm địa chỉ, chỉ đường dự phòng khi VIETMAP lỗi vẫn dùng dữ liệu trên máy chủ như trước.
  - Thư viện vẽ nằm ở `lib/vietmap` (bản 6.0.1, giấy phép BSD), chỉ tải khi mở bản đồ.
- **Bản 2.116.1**: đơn Đồ ăn và Cửa hàng đang giao: thông báo nhắc khách đọc mã cho tài xế khi nhận (trước ghi nhầm là gửi mã cho người nhận). Sửa vòng viền nút chọn cách trả tiền bị méo.
- **Bản 2.116.0**: mở mục **Cửa hàng** (tạp hoá, siêu thị nhỏ, rau trái cây, đồ gia dụng, mẹ và bé). **Mặc định tắt**, khách vẫn thấy "Sắp có". Bật ở tab Quán ăn › Cài đặt cửa hàng. Dùng chung trang đăng ký, duyệt, sổ tiền với quán ăn.
  - Cửa hàng đăng ký ở `quan.html?ch=1`, hoặc chọn "Hàng hoá" trong mẫu đăng ký. Phí cho cửa hàng mới 5% tiền hàng, tính vào sổ nợ phí, nộp theo kỳ như quán ăn. Loại đã đăng ký không đổi qua lại giữa quán ăn và cửa hàng.
  - Khách có hai cách trả, NVC không giữ tiền ở cách nào. **Trả khi nhận hàng** (tối đa 300.000 đ): tài xế trả cửa hàng lúc lấy, thu lại khi giao. **Chuyển khoản trước** (tối đa 2.000.000 đ): cửa hàng xác nhận còn hàng, khách quét mã QR vào thẳng tài khoản cửa hàng trong 15 phút rồi bấm Tôi đã chuyển khoản. Cửa hàng thấy tiền về, bấm Đã nhận đủ tiền thì app mới gọi tài xế. Tài xế chỉ thu phí giao.
  - Mã QR chỉ hiện khi tên ngân hàng của cửa hàng nằm trong danh sách gợi ý. Không có thì khách vẫn thấy số tài khoản để chuyển.
  - Đơn huỷ sau khi khách trả: cửa hàng chuyển lại tiền rồi bấm Đã hoàn tiền. Tab Quán ăn có danh sách "Cửa hàng cần hoàn tiền cho khách"; quá 24 giờ thì app nhắc cửa hàng và quản trị. Cửa hàng chưa xác nhận tiền sau 10 phút cũng nhắc.
  - Khách chọn sẵn khi hết hàng thì bỏ món hết hay huỷ cả đơn. Cửa hàng đánh dấu hàng hết lúc nhận, máy chủ tính lại tiền.
- **Bản 2.115.0**: Xe dài ngày và Cứu hộ ô tô cũng chia 3 bước. **Xe dài ngày**: Đi đâu, Lịch đi và chọn xe (một chiều hay xe chờ nhiều ngày, ngày giờ đón), Xác nhận. **Cứu hộ**: chỗ xe hỏng và gara (gợi ý gara đã chở tới), Chi tiết cứu hộ (giờ đến, loại xe, biển số, tình trạng, 2 ảnh bắt buộc; thiếu thì không sang bước sau), Xác nhận. Giá và điều kiện đặt giữ nguyên
- **Bản 2.114.0**: Giao hàng cũng chia 3 bước như Đặt xe đi lại: **Gửi đến đâu** (danh sách Giao gần đây, chạm là điền cả người nhận), **Chọn xe** (bản đồ, Giao ngay / Ghép đơn, sức chở và giá từng xe), **Xác nhận** (xem lại, người gửi, người nhận, hàng, ảnh, cách trả, mã giảm giá). Hàng nặng hơn sức xe đã chọn thì app đổi sang xe lớn hơn và báo giá mới; hàng nhẹ thì giữ xe khách chọn. Cách tính giá và các mục bắt buộc giữ nguyên. Dài ngày, cứu hộ vẫn một trang.
- **Bản 2.113.0**: Đặt xe đi lại chia 3 bước (`vc-buoc.js`): **Đi đâu** (một ô lớn, điểm đón tự lấy theo vị trí, danh sách Đi gần đây chạm là chọn), **Chọn xe** (bản đồ có đường đi, giá từng xe, Đi ngay / Hẹn giờ / Khứ hồi, chọn sẵn loại xe khách hay đi), **Xác nhận** (xem lại, đổi cách trả tiền, mã giảm giá, ghi chú, đặt hộ rồi mới đặt). Cách tính giá và điều kiện đặt giữ nguyên. Sáu ô dịch vụ xếp 3 ô một hàng ở mọi mục. Các mục khác vẫn một trang như cũ.
- **Bản 2.112.0**: nút "Nhập địa chỉ để xem giá" trở lại thanh nổi cố định ở đáy màn hình như trước bản 2.108.0, bỏ nút trong khung địa chỉ. Sửa lỗi danh sách quán bị trắng khi khách nói thêm đúng lúc trợ lý vừa đóng.
- **Bản 2.111.1**: bỏ toàn bộ hiệu ứng khi chạm nút của bản 2.111.0 (xoá `vc-hu.js`), các nút của app khách và app tài xế về kiểu cũ.
- **Bản 2.111.0**: hiệu ứng khi chạm nút. App khách (`vc-hu.js`): nút Tâm sự với AI (cực quang), Áp dụng mã (sóng nước), Đặt xe và Đặt giao hàng (tia điện). App tài xế: Nhận đơn và các bước của đơn là nút nổi, Hoàn tất đơn màu xanh lá. Lệnh chạy ngay, không chờ hiệu ứng; máy bật giảm chuyển động thì tắt.
- **Bản 2.110.1**: tab Đơn hàng, địa chỉ hiện rộng hết thẻ. Trước đây chữ trạng thái dài (như "Đã đặt lịch đón lúc…") ép địa chỉ thành mỗi chữ một hàng. Trạng thái giờ nằm ở hàng riêng dưới địa chỉ. App tài xế: danh sách đơn tự cập nhật không còn làm mất nút đang chọn khi dùng bàn phím (Nhận đơn, Bỏ qua, các bước của đơn). Trang Điều phối: tài xế đang chọn dở cho lịch lấy hàng cố định không bị xoá khi trang tự cập nhật. Giao hàng: nút Ghép đơn nằm cạnh nút Giao ngay, cùng một hàng.
- **Bản 2.110.0**: màn hình đặt bằng giọng nói, nút **Gõ chữ** ở dưới đổi thành **Xoá đơn**: hỏi lại một câu rồi xoá phiếu đang nhập, trợ lý hỏi từ đầu. Chuyến đã đặt không đổi. Muốn gõ chữ thì bấm **ĐẶT XE GÕ CHỮ** ở trên.
- **Bản 2.109.1**: mục **Chọn xe** ở Đặt xe, Dài ngày, Giao hàng, Cứu hộ xếp mỗi xe một hàng: hình và tên bên trái, giá bên phải. Giá và cách tính không đổi.
- **Bản 2.109.0**: chữ to hơn 25% bật sẵn ở app khách, app tài xế, trang quán, trang theo dõi (trang quản lý giữ như cũ). Ai muốn chữ nhỏ thì tắt **Chữ to** trong Cài đặt. Bỏ nút **Nhà**, **Công ty** ở khung địa chỉ (địa chỉ đã lưu vẫn còn ở Tài khoản › Địa chỉ hay dùng). Màn hình đặt không còn dòng tiêu đề dưới logo. Hình ở 6 ô dịch vụ ngắn lại để tên nằm trên một hàng.
- **Bản 2.108.2**: ô gọi trợ lý ở đầu trang đổi chữ thành **Tâm sự với AI để đặt xe và mua sắm**.
- **Bản 2.108.1**: khung Chọn tài xế (chuyến từ 50 km) có nút **Chọn** ở từng tài xế. Loại xe chưa có tài xế nào thì báo rõ và không hiện phí chọn. Máy chủ giữ đường nối rảnh 65 giây (trước là 5 giây) để lệnh gửi đúng lúc không bị ngắt.
- **Bản 2.108.0**: màn hình đặt xe của khách theo mẫu mới (nền trắng, xanh nhạt; hình trong `dv.webp`, `pho.webp`). Ô **Đặt xe bằng AI** thay hai nút chuyển chế độ. Nút **Nhà**, **Công ty** điền địa chỉ đã lưu, chưa lưu thì hỏi rồi lưu vào Địa chỉ hay dùng. Ô **Cửa hàng** ghi Sắp có, chưa bán hàng. Chưa nhập đủ địa chỉ thì nút xem giá nằm trong khung địa chỉ, có giá thì nút đặt hiện ở đáy màn hình như cũ.
- **Bản 2.107.1**: nút ĐẶT XE THÔNG THƯỜNG đổi tên thành **ĐẶT XE GÕ CHỮ**. Nút **Gõ chữ** ở màn hình giọng nói và màn hình chào cũng mở màn hình này, phiếu đang nhập giữ nguyên. Ô gõ chữ với trợ lý chỉ còn hiện khi máy không có mic hoặc không nghe được.
- **Bản 2.107.0**: khách mở app lần đầu, chưa có tài khoản, được trợ lý chào ngay với 4 nút Đi lại, Giao hàng, Đặt đồ ăn, Làm tài xế. Khách xem giá trước, đồng ý đặt mới đăng ký. Xem mục "Trợ lý đón khách mới".
- **Bản 2.106.0**: thêm tab **Chi phí AI**: giới hạn số lần gọi, ngân sách mỗi ngày, sổ chi phí, thứ tự nhà cung cấp, AI miễn phí Groq. Các thẻ khoá OpenAI, Claude chuyển từ tab Bảng giá sang tab này. Xem mục "Chi phí và giới hạn AI".
- **Bản 2.105.0**: Claude giúp hiểu câu khó khi đặt bằng giọng nói. Câu dễ app vẫn tự hiểu, miễn phí. Chưa dán khoá Claude thì mọi thứ như cũ. Xem mục "Claude hiểu câu khó".
- **Bản 2.104.0**: đặt bằng giọng nói trả lời nhanh hơn. App tự nhận ra khách đã nói xong, hỏi câu tiếp trong lúc bản đồ tính đường, đọc nhanh hơn và chỉ đọc chỗ vừa đổi.
- **Bản 2.103.1**: đặt bằng giọng nói hiểu "ô tô", "xe hơi", "taxi". App chọn cỡ ô tô vừa số khách. Đi một mình mà không nói loại xe thì app chọn xe máy và nhắc cách đổi sang ô tô.
- **Bản 2.103.0**: **đặt xe đi lại và giao hàng bằng giọng nói miễn phí**. Khi chưa bật khoá OpenAI, khách thấy nút ĐẶT BẰNG GIỌNG NÓI. Xem mục Đặt bằng giọng nói miễn phí ở dưới.
- **Bản 2.102.0**: **NVC68 AI – trợ lý vận chuyển thông minh**. Đầu trang đặt xe của khách có hai nút ĐẶT XE THÔNG THƯỜNG và TRÒ CHUYỆN AI. Khách nói, trợ lý điền phiếu, đọc giá, khách đồng ý thì đặt. Cách bật xem mục Trợ lý NVC68 AI ở dưới. Chưa dán khoá thì khách dùng bản giọng nói miễn phí (từ bản 2.103.0).
- **Bản 2.101.2**: sửa chữ ở Đối soát, tab Tiền, Bảng giá, trang quán: tài xế giữ toàn bộ tiền khách trả, công ty chỉ nhận phí dịch vụ, VAT, tiền thuê xe.
- **Bản 2.101.1**: tệp Báo cáo › Xuất cho phần mềm kế toán có thêm tiền thuê xe, mỗi hợp đồng một dòng mỗi tháng (Nợ 331, Có 5113; đổi số tài khoản ở mục Số tài khoản kế toán). Chỉ tính ngày đã qua, trừ ngày được miễn. Đặt thuế suất GTGT thì tách thêm dòng thuế.
- **Bản 2.101.0**: hai loại tài xế.
  - **Xe chính chủ**: như trước, NVC68 hưởng 20%, có thưởng tuần. **Thuê xe NVC68**: trả tiền thuê mỗi ngày, nhận 100% tiền khách trả sau VAT 10%, không có thưởng.
  - Tab Tài xế có hai nút **Xe chính chủ** và **Thuê xe NVC68**: đối soát, thêm tài xế, bảng kê tuần, danh sách tách theo nút đang chọn. Mục Thuê xe có hợp đồng từng người: Đổi giá, Miễn tiền 1 ngày, Gia hạn, Kết thúc, Chuyển về xe chính chủ. Tài xế đang chạy xe chính chủ muốn thuê xe: bấm **🔑 Cho thuê xe** ở dòng của người đó.
  - Giá thuê mỗi ngày sửa ở tab Bảng giá › Giá thuê xe của NVC68 (`thueXe` trong gia-cuoc.json, 0 = chưa cho thuê). Giá mới chỉ dùng cho hợp đồng ký sau đó; hợp đồng đang chạy thì bấm Đổi giá.
  - Tiền thuê tính mọi ngày trong hợp đồng, cộng vào nợ lúc 0h, tài xế trả trong ngày hôm sau. Hết hợp đồng thì tự dừng nhận đơn.
  - Khách chọn Chuyển khoản: có tài xế nhận thì app hiện mã QR tài khoản riêng của tài xế, tiền này tính như tài xế cầm tiền mặt. Tài xế chưa khai tài khoản thì khách trả tiền mặt.
  - Khách không trả tiền vào tài khoản công ty nữa: bỏ nạp ví, bỏ trả trước, bỏ chuyển khoản tiền món. Chỉ tài xế (phí, VAT, tiền thuê xe), quán ăn (phí theo kỳ) và khách doanh nghiệp có hợp đồng (hoá đơn tháng) chuyển cho công ty.
  - Đồ ăn: tài xế trả quán đủ tiền món lúc lấy, thu lại của khách khi giao. Phần trăm của NVC ghi vào sổ quán là số quán phải nộp; tiền về thì bấm "Đã nhận phí" ở tab Quán ăn. Khách bỏ đơn thì NVC bù tiền món cho tài xế.
  - File sổ kế toán (vc-tc.js) chưa có dòng tiền thuê xe.
- **Bản 2.100.0**: mục Bạn gửi gì có 3 ô bắt buộc: loại hàng, khối lượng, ảnh hàng hoá (thiếu là không đặt được, app chỉ đúng ô còn thiếu). Giao hoả tốc, hàng dễ vỡ, giá trị hàng, thu hộ và bê vác hiện sẵn. Thêm chi tiết còn kích thước, bảo hiểm, quay về điểm lấy, người đi cùng xe. Đặt đơn hàng loạt không cần ảnh.
- **Bản 2.99.9**: mục Giao hàng, nút đặt ghi theo loại xe khách chọn: Đặt xe máy, Đặt xe van, Đặt xe tải 1 tấn, Đặt xe tải 2 tấn. Đặt xe đi lại vẫn ghi Đặt xe.
- **Bản 2.99.8**: đơn giao hàng không ghi giờ giao lúc đặt nữa. Tài xế bấm đã lấy hàng thì khách, người nhận và tài xế mới thấy "Dự kiến giao khoảng". Máy chủ (`server/nvc-gio.js`) tính lại giờ này mỗi lần điện thoại tài xế gửi vị trí (khoảng 30 giây), theo tốc độ thật của xe trong 10 phút gần nhất: tắc đường thì giờ lùi lại, đường thoáng thì sớm lên. Tài xế tắt app NVC hoặc mở app bản đồ khác thì không có vị trí mới; quá 3 phút màn hình ghi "giờ có thể lệch". Đi xe, cứu hộ và ghép đơn vẫn như cũ. Thẻ đơn trễ của quản lý: trước khi lấy hàng dùng giờ ước tính lúc đặt (khách không thấy), sau khi lấy hàng dùng mốc tính từ lúc lấy hàng.
- **Bản 2.99.7**: khách chọn Ghép đơn thì thấy thêm dòng: hàng đi ghép cần bọc kỹ, không bọc mà xước, trầy thì NVC68 không chịu trách nhiệm. Trang giới thiệu Giao hàng cũng ghi dòng này.
- **Bản 2.99.6**: giá giao hàng xe van: mở cửa 110.000 đ gồm 2 km đầu; km 3 đến km 7 là 11.000 đ/km; km 8 đến km 14 là 9.000 đ/km; từ km 15 là 8.000 đ/km.
- **Bản 2.99.5**: khi bật tự nhận tiền chuyển khoản, một lần chuyển chỉ trừ nợ một lần.
  - Tiền về trước, tài xế bấm "Tôi đã chuyển khoản" sau (đúng số tiền, trong 2 ngày): app gộp vào khoản ngân hàng đã ghi, không hiện thêm khoản chờ.
  - Bạn đã xác nhận tay rồi ngân hàng mới báo (trong 3 ngày): không trừ thêm, chuyển vào **Cần xem**. Nếu là lần chuyển khác thì bấm **Đã nhận chuyển khoản** ở tab Tài xế.
  - Khoản chờ mà ngân hàng vừa ghi nhận tiền của cùng tài xế, khác số tiền: có dòng cảnh báo và app hỏi lại trước khi trừ nợ.
- **Bản 2.99.4**: tài xế trả nợ chỉ còn chuyển khoản, bỏ cách trả tiền mặt tại văn phòng. Ở Đối soát tiền với tài xế, nút Thu tiền mặt đổi thành **Đã nhận chuyển khoản**: dùng khi tiền đã về tài khoản mà tài xế quên báo. Khoản tiền mặt đã ghi trước đây vẫn giữ trong lịch sử.
- **Bản 2.99.3**: tab Tài xế, danh sách tài xế có nút **🗑️ Xoá** dưới tên. Chỉ chủ thấy và xoá được, phải gõ XOA để xác nhận.
  - Còn chuyến đang chạy, còn nợ hai bên, hoặc còn khoản nộp chờ xác nhận thì chưa xoá được. Cần chặn ngay thì bấm Khoá.
  - Xoá xong: mất tên, số điện thoại, biển số, ảnh CCCD, bằng lái, khuôn mặt, số tài khoản. Chuyến cũ và tiền đã đối soát vẫn giữ theo mã tài xế. Cần số liệu thuế có tên thì tải file ở tab Báo cáo trước khi xoá.
  - Tài xế bị đăng xuất mọi máy. Số điện thoại đó đăng ký lại từ đầu được, chờ duyệt như người mới và có mã tài xế mới.
- **Bản 2.99.2**: tab Tài xế, thứ tự từ trên xuống: xác nhận tiền đã nộp, hồ sơ đăng ký, **Đối soát tiền với tài xế**, **Thêm tài xế**, rồi các mục khác. Bảng đối soát xếp tài xế còn nợ nhiều nhất lên trước.
- **Bản 2.99.1**: trang quản lý, tab Tài xế xếp lại theo việc gấp.
  - Trên cùng: **Xác nhận tiền tài xế đã nộp**. Khoản chờ lâu nhất đứng trước, quá 2 giờ thì hiện màu đỏ. Nút đối chiếu sao kê nằm ngay đây.
  - Thứ hai: **Hồ sơ đăng ký tài xế**. Hồ sơ chờ lâu nhất đứng trước, quá 24 giờ thì hiện màu đỏ.
  - Hai việc này cũng đứng đầu thẻ Việc cần làm ở Tổng quan. Tài xế báo đã nộp thì máy quản trị đã bật thông báo sẽ báo ngay, kể cả khi đóng trang.
- **Bản 2.99.0**: cách chia tiền mới. Khách trả 100.000 đ: VAT 10% nằm trong giá 9.091 đ, NVC68 20% tổng tiền 20.000 đ, tài xế 70.909 đ. Số tiền tính tới từng đồng.
  - Chỉ áp dụng cho chuyến **đặt sau khi lên bản này** (máy chủ ghi `vt` vào đơn lúc đặt). Chuyến cũ vẫn chia 80/20, sổ nợ cũ không đổi.
  - Mã giảm giá: NVC68 chịu, tài xế hưởng theo giá chưa giảm. Tiền bo, phí BOT, phí thu hộ: tài xế nhận đủ.
  - Tab Tiền của tài xế: trên cùng là tổng trong ngày, dưới là từng chuyến, bấm vào xem bảng chia tiền; bấm ‹ › để xem ngày khác.
  - Báo cáo lợi nhuận có thêm dòng VAT. Thuế tạm tính của tài xế không tính GTGT lần nữa trên chuyến đã tách VAT.
  - Đổi mức VAT: tab Bảng giá › VAT nằm trong giá. Ghi 0 thì quay lại cách chia 80/20 cho chuyến đặt sau đó.
- **Bản 2.98.0**: giá giao hàng **xe van** là **200.000đ cho 4 km đầu, từ km thứ 5 là 19.000đ/km**, bỏ các bậc km cũ (trước là 110.000đ cho 2 km đầu, rồi 11.000đ, 8.000đ, 8.500đ/km). Đơn đã đặt giữ giá cũ.
- **Bản 2.97.1**: tài xế cũng đăng nhập một lần dùng được **1 năm**, người đã đăng nhập từ trước được nối đủ 1 năm. Quán ăn vẫn 180 ngày, quản trị 7 ngày.
- **Bản 2.97.0**: phí giao **đồ ăn** cũng tính theo đường thật từ quán tới khách, chốt lúc đặt. Cùng công tắc Tính km theo đường thật ở tab Bảng giá.
  - Khách mở quán, xem giỏ, đặt món: hỏi VIETMAP (1 lượt mỗi tuyến mới), không được thì dùng bản đồ của NVC, cuối cùng là cách cũ.
  - Danh sách quán dùng bản đồ của NVC nên không tốn lượt VIETMAP, ghi "Phí giao khoảng"; số đúng hiện khi mở quán và trong giỏ.
  - Mức Giao xa nhất (tab Quán ăn) giờ so với km đường thật: vài quán ở sát mức này có thể ẩn đi hoặc hiện ra so với trước.
- **Bản 2.96.0**: km tính tiền lấy theo **lộ trình VIETMAP** từ điểm đón tới điểm đến, cùng lộ trình app chỉ cho tài xế, thay cho cách chim bay × 1,35. Km và giá **chốt lúc khách đặt**: tài xế đi đường khác, xa hơn hay gần hơn, giá vẫn giữ nguyên. Chỉ khi khách xin đổi điểm đến và tài xế đồng ý thì mới tính lại.
  - Áp dụng cho đặt xe, giao hàng, cứu hộ, đặt xe dài ngày, đặt hàng loạt, đơn qua API doanh nghiệp, cả ngoài Hà Nội. Phí giao đồ ăn theo từ bản 2.97.0.
  - VIETMAP lỗi, hết lượt hoặc đang tắt: dùng bản đồ của NVC (Hà Nội, nhiều nhất 1,7 lần cách cũ). Cả hai không được: dùng cách cũ, khách vẫn đặt được.
  - Mỗi lần báo giá một tuyến mới tốn 2 lượt VIETMAP (xe máy và ô tô); thêm mỗi điểm giao hoặc chiều về thì thêm 2 lượt. Hỏi lại tuyến cũ trong 10 phút không tốn thêm. Xem số lượt đã dùng ở tab Bảng giá, tăng mức mỗi ngày nếu gần hết.
  - Công tắc: tab Bảng giá › Tính km theo đường thật, mặc định **bật** (1). Bảng giá đã lưu trên máy chủ từ trước có thể còn ghi 0: đổi thành 1 rồi Lưu lên máy chủ.
- **Bản 2.95.0**: khách đăng nhập một lần dùng được **1 năm** mới tự đăng xuất (trước là 180 ngày), khách đã đăng nhập từ trước cũng được nối đủ 1 năm. Tài xế, quán ăn vẫn 180 ngày, quản trị 7 ngày. Đổi ở dòng `TTL` trong `server/nvc-server.js`.
- **Bản 2.94.1**: ô **Mã đăng nhập đang chờ** đứng yên trên đầu tab Tổng quan (trước đây chớp tắt mỗi lần trang tự vẽ lại), mỗi người một dòng, người xin trước ở trên. Nút **Gửi Zalo** chép sẵn tin có mã rồi mở khung chat của số đó, nhân viên dán và gửi.
- **Bản 2.94.0**: thẻ **Liên hệ** (tên công ty, địa chỉ, mã số thuế, Chỉ đường, Chép thông tin) ở cuối tab Tài khoản của khách và tab Tôi của tài xế (`vc-lh.js`); chân trang theo dõi và các trang giới thiệu cũng ghi đủ. Đổi thông tin: `gia-cuoc.json` mục `congTy` cho app, sửa thêm chân các trang `.html`. Điền số vào `lienHe.hotline` thì thẻ có nút Gọi hotline.
- **Bản 2.93.0**: gửi mã đăng nhập bằng SMS qua **SpeedSMS**, bỏ hẳn eSMS và Zalo ZNS. Cài ở tab Báo cáo › Gửi mã qua SMS: dán khoá API (Access token), chọn tên người gửi, bật **Gửi mã đăng nhập** và **Bật gửi tin**, Lưu, rồi Gửi thử. Tên **Verify** hoặc **Notify** có sẵn, theo trang SpeedSMS thì không phải đăng ký; chọn **Tên riêng** khi NVC68 đã được duyệt. Tắt sẵn, chưa thử với tài khoản SpeedSMS thật. Gửi lỗi, hết tiền, hết mức trong ngày hoặc khách xin lại mã thì nhân viên đọc mã như trước. Khoá eSMS, Zalo cũ (nếu có) tự bị xoá khỏi máy chủ khi lên bản này.
- **Bản 2.92.0**: lần đầu mở app khách, app tài xế có hộp hỏi gọn các quyền cần dùng (`vc-cp.js`): báo tin (đơn mới với tài xế), vị trí, đưa app ra màn hình chính. Bấm Đồng ý bật thì điện thoại hỏi lại từng quyền, khách phải chọn Cho phép: trình duyệt không cho app tự bật. Để sau thì 3 ngày hỏi lại, tối đa 3 lần. Bấm Chặn thì app chỉ cách mở lại. iPhone phải đưa app ra màn hình chính trước mới bật được thông báo. Mở lại hộp này ở Tài khoản › Cài đặt › Quyền truy cập. App khách không còn tự hỏi vị trí trước khi giải thích.
- **Bản 2.91.0**: tài xế đang chơi game, đọc báo, lướt web vẫn được báo đơn. Đơn chưa ai nhận thì máy kêu lại 5 lần cách nhau khoảng 8 giây, rồi 3 lần cách nhau 30 giây (trước là 3 lần, cách 30 giây). Bấm Bỏ qua trên thông báo thì thôi kêu ngay, không phải mở app. Tab Tôi › Thông báo có nút "Để chuông kêu khi chơi game, lướt web": chọn nhạc chuông dài, tắt chặn thông báo của chế độ chơi game. Tiếng kêu là âm thông báo của điện thoại; máy để im lặng, Không làm phiền hoặc tắt nguồn thì không kêu. Sửa: đang đặt điểm về nhà mà có đơn mới thì ô đang điền không bị xoá.
- **Bản 2.90.1**: mã lên xe nằm trên cùng trang theo dõi từ lúc tài xế nhận chuyến; đã có tài xế thì không còn ghi "NVC nhận được tiền rồi mới tìm tài xế"; bấm Mở to thì đường, ghim và xe hiện ngay, không chớp bản đồ trống.
- **Bản 2.90.0**: bản đồ chỉ đường của khách làm lại (`vc-nm.js`): đường đậm có nhãn số phút, ghim điểm đón/điểm đến, xe chạy dần giữa hai lần gửi vị trí (30 giây một lần). Nút Mở to: cả màn hình, kéo và phóng được, có số phút, số km, giờ tới, nút gọi và nhắn tài xế.
- **Bản 2.89.0**: khách đang có chuyến đi xe thì mở app (hoặc bấm tab đầu, lúc này ghi "Xe của bạn") vào thẳng trang theo dõi có bản đồ đường thật, không hiện form Đặt xe. Nút "Gửi hàng hoặc dùng dịch vụ khác" cuối trang để sang giao hàng, đồ ăn. Chuyến hẹn còn hơn 1 tiếng thì vẫn hiện form.
- **Bản 2.88.1**: app dò bản mới mỗi khi người dùng quay lại app (trước đây 30 phút một lần). Khách đang ở trang theo dõi đơn thì tự lên bản mới và mở lại đúng đơn; đang gõ dở hoặc ở trang đặt xe thì vẫn chờ bấm Tải lại.
- **Bản 2.88.0**: app khách có mục Chỉ đường trên trang theo dõi (`vc-ld.js`): đường xe tới đón, rồi lộ trình tới điểm đến, kèm số km và giờ tới. Vị trí xe lấy từ điện thoại tài xế; tài xế phải mở app và cho phép vị trí. Tài xế chưa gửi thì chỉ vẽ lộ trình dự kiến, không vẽ xe ước tính. Sửa `/api/at` thiếu `ok` làm app khách bỏ qua vị trí thật.
- **Bản 2.87.0**: nền bản đồ dùng VIETMAP, tải qua máy chủ (`/api/nen`). Cần khoá riêng: consumer **Public Tile** trong tài khoản VIETMAP, dán vào Bảng giá › Bản đồ VIETMAP › Khoá nền bản đồ. Theo VIETMAP, 25 ảnh nền tính 1 lượt; máy chủ giữ lại ảnh tối đa 1 ngày và ngừng lấy nền khi đã dùng 70% số lượt trong ngày. Không lấy được thì dùng nền OpenStreetMap; ảnh hỏng thì ẩn.
- **Bản 2.86.0**: Đồ ăn, khung Giao đến đâu: bấm Vị trí của tôi thì chữ địa chỉ đổi theo chỗ đang đứng (trước đây chỉ ghim đổi, chữ giữ nguyên). Ô này có gợi ý địa chỉ, gõ tay thì app tự tìm. Máy nào đã lưu chữ một nơi, ghim một nơi thì tự chữa khi mở Đồ ăn.
- **Bản 2.85.0**: khách không phải ghim điểm đến. Chọn gợi ý là dùng luôn vị trí bản đồ cho (kể cả số nhà); gõ tay thì app tự tìm khi khách rời ô, phải khớp số nhà và tên đường. Không ra thì nhắc chọn gợi ý hoặc bấm Mở bản đồ.
- **Bản 2.84.0**: mở app là ô Đón tại (giao hàng: Lấy hàng tại, cứu hộ: Xe đang hỏng ở) và chỗ nhận đồ ăn có sẵn địa chỉ khách đang đứng. Khách gõ địa chỉ khác thì giữ địa chỉ đó. Khách phải cho phép vị trí; không cho thì ô để trống như trước. Khách chưa đi quá 30 m thì dùng lại địa chỉ cũ, không tốn lượt VIETMAP.
- **Bản 2.83.0**: nút Vị trí của tôi và Ghim trên bản đồ điền địa chỉ thay cho toạ độ. Hỏi VIETMAP trước (mỗi lần 1 lượt), không được thì dùng bản đồ dự phòng của NVC (Hà Nội). Không tìm ra địa chỉ mới điền toạ độ. Ghim vẫn đúng chỗ khách đứng, giá tính theo ghim.
- **Bản 2.82.1** đưa thẻ Bản đồ VIETMAP lên đầu tab Bảng giá.
- **Bản 2.82.0** dùng VIETMAP trong app: gợi ý địa chỉ cho khách, km, giờ đến và đường vẽ cho tài xế. Tab Bảng giá › Bản đồ VIETMAP › dán khoá API của consumer `default` (không phải khoá Tilemap) › Lưu và thử: app thử ngay từng phần và báo phần nào chạy. Trang so sánh địa chỉ của bản 2.81.0 đã bỏ.
  - VIETMAP lỗi, hết lượt, hoặc đang tắt: app tự dùng bản đồ dự phòng của NVC (bản 2.80.0), khách vẫn đặt được. Chủ nhận thông báo, mỗi ngày nhiều nhất một lần.
  - Mức mỗi ngày mặc định 2.000 lượt, đổi được. Mỗi lần khách ngừng gõ là 1 lượt, chọn một gợi ý là 1 lượt, mỗi chặng của tài xế thường 1 lượt, đi lệch đường thì hỏi lại. Gói thử của VIETMAP có 60.000 lượt.
  - Tính cước lúc này chưa dùng VIETMAP (từ bản 2.96.0 thì có).
  - Khoá chỉ nằm trong dữ liệu của máy chủ (có trong bản sao lưu), trang quản trị chỉ hiện 4 ký tự cuối. Chữ khách gõ vào ô địa chỉ và vị trí điểm đón, trả, tài xế được gửi sang VIETMAP: ghi việc này trong chính sách quyền riêng tư.
- **Bản 2.80.0** thêm bản đồ riêng của NVC cho Hà Nội, chạy ngay trên máy chủ, không mua và không gọi dịch vụ ngoài. Dữ liệu nằm trong `server/ban-do/` (khoảng 5,5 MB): đường đi từ OpenStreetMap (giấy phép ODbL), địa chỉ và địa điểm từ OpenStreetMap, Overture Maps (CDLA Permissive 2.0). Hai giấy phép này cho dùng kinh doanh, phải ghi nguồn: app đã ghi dưới danh sách gợi ý và trên bản đồ.
  - Khách gõ địa chỉ thì có gợi ý phố, số nhà, ngõ, toà nhà. Số nhà là vị trí ước tính theo các số lân cận nên app mở bản đồ cho khách xem lại ghim. Máy chủ không ghi lại chữ khách gõ.
  - Tài xế thấy số km và giờ đến điểm kế tiếp theo đường thật, bản đồ trong thẻ chuyến vẽ đường đi. Số phút tính theo tốc độ trung bình của từng loại đường, không biết tình trạng tắc đường lúc đó.
  - Tính cước theo đường thật: tab Bảng giá › Tính km theo đường thật (Hà Nội), **đang tắt**. Bấm Xem giá cũ và giá mới để so, ghi 1 rồi Lưu lên máy chủ để bật, ghi 0 để tắt. Đơn đã đặt giữ nguyên giá. Đơn gửi qua API doanh nghiệp theo cùng công tắc; phí giao đồ ăn chưa theo. Ngoài vùng Hà Nội, hoặc khi phần bản đồ hỏng, app tự dùng cách cũ (chim bay × 1,35).
  - Phần bản đồ chỉ nạp khi có người dùng tới, tốn thêm khoảng 150 MB bộ nhớ của VPS. Dựng lại dữ liệu: `server/ban-do/tao-duong.py`, `server/ban-do/tao-dia-chi.py`.
- **Bản 2.79.0** thêm sẵn 31 địa điểm Hà Nội (sân bay, bến xe, bệnh viện, trung tâm thương mại…) và 8 điểm đi tỉnh phía Bắc, toạ độ đã đối chiếu với bản đồ mở. Khách chọn các điểm này là có km và giá, không phải ghim. Bản đồ ghim vị trí mở ở Hà Nội; địa chỉ có tên quận, huyện Hà Nội thì mở đúng quận đó. Các điểm TP.HCM vẫn giữ.
- **Bản 2.78.2** đánh dấu * ở các ô bắt buộc khi đăng ký quán ăn. Bấm gửi mà còn thiếu thì mọi ô thiếu được tô đỏ, có lời nhắc ngay dưới, app đưa tới ô đầu tiên; điền đúng thì ô đó hết đỏ.
- **Bản 2.78.1** cho ô Đồ ăn luôn hiện ở trang chủ. Khi chưa bật "Cho khách đặt đồ ăn trên app", khách bấm vào thấy "Sắp mở đặt đồ ăn" và link mời quán đăng ký; bật rồi thì thấy danh sách quán.
- **Bản 2.78.0** thêm sổ tiền cho từng quán. Đơn giao xong thì sổ ghi tiền món trừ phần trăm của NVC lúc khách đặt. Trang quản lý, tab Quán ăn, mục "Tiền trả quán" hiện số đến kỳ của từng quán (kỳ ngày: tới hết hôm qua; kỳ tuần: tới hết Chủ nhật; kỳ tháng: tới hết tháng trước). Chuyển khoản cho quán xong rồi bấm "Đã chuyển"; app không tự chuyển tiền. "Cộng trừ" dùng khi cần đền cho quán hoặc trừ lại, phải ghi lý do và quán đọc được. Quán xem ở tab Tiền và tải bảng kê 12 tháng. Trả tiền mặt khi nhận món mặc định tắt: bật ở "Cài đặt đồ ăn", mức đầu 300.000 đ tiền món. Tài xế thu đủ của khách rồi nộp NVC; tiền món thu trong ngày có hạn mức riêng 1.000.000 đ (tab Bảng giá, Tài khoản tài xế), không tính vào hạn mức nợ thường. Khách bỏ một đơn tiền mặt thì sau đó chỉ được chuyển khoản.
- **Bản 2.77.0** thêm phần khách đặt đồ ăn, mặc định tắt. Bật ở trang quản lý, tab Quán ăn, mục Cài đặt đồ ăn, ô "Cho khách đặt đồ ăn trên app". Nên có ít nhất vài quán đã duyệt rồi mới bật. Cách chạy: khách đặt, quán nhận trong 5 phút, khách chuyển khoản tiền món cộng phí giao trong 15 phút, quán nấu và NVC tìm tài xế. Quá giờ đơn tự huỷ. Nếu đã nối SePay hoặc Casso thì tiền tự khớp; chưa nối thì phải có người xem sao kê và bấm "Đã nhận tiền" ngay, vì quán chờ để nấu. Đơn khách đã trả tiền mà bị huỷ sẽ hiện ở "Cần hoàn tiền cho khách".
- **Bản 2.76.0** (Đồ ăn, đợt 1: phần quán) – Trang mới `quan.html` cho quán ăn: vào bằng số điện thoại, đăng ký quán (địa chỉ ghim bản đồ, giờ mở cửa, ảnh, tài khoản nhận tiền), tự nhập món và giá, tắt món hết, tạm nghỉ. Trang quản lý có tab **Quán ăn**: sao chép link gửi cho quán, duyệt, trả lại kèm lý do, khoá, đặt phần trăm NVC giữ và kỳ trả tiền từng quán (mặc định 15%, mỗi tuần). Chỉ chủ duyệt và đổi phần trăm; kế toán, chăm sóc khách xem được; chỉ chủ và kế toán thấy tài khoản ngân hàng. Khách **chưa** thấy mục Đồ ăn. Dữ liệu ở bảng `quan` trong cùng tệp dữ liệu nên đã nằm trong bản sao lưu.
- **Bản 2.75.1**: app khách, bấm mục nào trong 4 mục chính (Giao hàng, Đặt xe đi lại, Đặt xe dài ngày, Cứu hộ ô tô) thì chữ và viền mục đó nhấp nháy. App tài xế: có nhiều đơn chờ thì tab Đơn mới hiện 30 đơn đầu, bấm Xem thêm để xem tiếp.
- **Bản 2.75.0**: giữ tài xế online. Xe 1 lái không mở app quá 2 giờ thì máy chủ gửi thông báo hỏi còn nhận đơn không; bấm Còn nhận (không cần mở app) hoặc mở app thì online tiếp, sau 15 đến 20 phút không trả lời mới tắt nhận đơn. Máy chưa đăng ký thông báo thì không hỏi được nên tắt như trước. Đơn chưa ai nhận được báo lại khoảng 30 giây một lần, tối đa 3 lần, trừ người đã mở app xem hoặc đã bấm Bỏ qua. Tab Tài xế có dấu 🔕 cạnh tên người chưa có máy nào nhận được thông báo. Dấu này chỉ cho biết máy đã đăng ký hay chưa, không phát hiện được điện thoại chặn chạy nền; nhờ tài xế bấm Thử thông báo để biết chắc.
- **Bản 2.74.0**: đơn giao hàng có nút Không lấy được hàng, cách dùng như Khách không ra xe. Đơn hẹn giờ thì giờ chờ tính từ giờ hẹn nếu tài xế tới sớm. Khách đã trả phí chọn riêng tài xế (bằng ví, hoặc chuyển khoản đã xác nhận) mà để tài xế chờ thì NVC giữ phần phí theo đúng mức khi khách tự huỷ (huyHoanPhanTram trong gia-cuoc.json, đang là 50%) và bù cho tài xế sau hoa hồng. Số lần để tài xế chờ tính chung với số lần huỷ sau khi tài xế nhận; không tính khi vị trí cuối của tài xế còn cách điểm đón trên 500 m.
- **Bản 2.73.0**: chuyến chở khách có nút Khách không ra xe sau khi tài xế bấm Đã đến và chờ hết số phút miễn phí (mục Phí chờ trong Bảng giá). Chuyến đóng lại, không thu tiền khách, không tính là trả chuyến; tiền ví đã trừ được hoàn tự động, tiền chuyển khoản vào danh sách chờ kế toán duyệt. Quản lý nhận thông báo, kèm khoảng cách nếu vị trí cuối của tài xế ở xa điểm đón. Tài xế đang chạy đơn mà 3 phút không gửi vị trí thì được nhắc mở app. Bấm Đã đến khi còn cách trên 500 m thì app hỏi lại. Chế độ lái xe đọc to tin nhắn của khách. Nút thử thông báo do máy chủ gửi sau 10 giây.
- **Bản 2.72.0**: xe còn cách điểm đón (điểm lấy hàng) khoảng 500 m thì khách nhận thông báo "sắp tới", mỗi đơn một lần; đơn hẹn giờ thì chỉ báo trong vòng 60 phút trước giờ hẹn. Mất vị trí quá 3 phút, bản đồ của khách và link theo dõi giữ chỗ cuối cùng (mờ, ghi giờ) tối đa 60 phút. Chế độ lái xe có nút Đã đến và ô nhập mã lên xe. Máy tài xế chỉ gửi vị trí khi app NVC đang mở trên màn hình.
- **Bản 2.71.0**: app tài xế giữ màn hình sáng khi đang chạy đơn; tin nhắn gửi được ảnh và báo Đã xem; khung Người nhận gọn (ghi chú bấm mới mở, dòng người gửi không ghi số điện thoại); quản lý xem tin nhắn ở tab Đơn hàng và Khiếu nại (nút 💬, có ghi nhật ký); Tổng quan có thẻ **Tài xế đang chạy mà không gửi vị trí** quá 5 phút. Tài xế mở app chỉ đường thì app NVC chạy nền, máy có thể ngừng gửi vị trí nên cũng nằm trong thẻ này.
- **Bản 2.70.1**: chữ Người nhận ở mục giao hàng nhấp nháy như Lấy hàng tại, Giao đến; máy bật giảm chuyển động vẫn đổi màu.
- **Bản 2.70.0**: khung gặp tài xế trên trang theo dõi khi tài xế đang đến: bản đồ xe và điểm đón, cách bao nhiêu km (chỉ tính theo vị trí thật máy tài xế gửi, chưa có thì ghi rõ là chưa có), nhắn tin và câu có sẵn ngay trên trang, nút gửi vị trí của khách. Tài xế thấy tin mới nhất của khách trên thẻ chuyến. Máy chủ đẩy thông báo khi có tin nhắn mới cho cả hai bên. Tài xế phải cho phép vị trí và để app mở thì khách mới thấy xe thật.
- **Bản 2.69.0**: màn hình tài xế lúc đang chạy: Chỉ đường, Gọi khách, Nhắn và Đã đến nằm trên cùng thẻ chuyến; gõ đủ 4 số mã lên xe đúng thì tự đón khách; chở khách thì ẩn nút quét mã gói hàng, chạy xong mới hỏi chấm điểm khách cũ (tab Tiền vẫn chấm được); công tắc nhận đơn hết méo; trang Đơn hàng của khách báo đúng khi tài xế đã đến; nhiều đơn mới về cùng lúc (trên 5) thì báo riêng 3 đơn, còn lại gộp một tin để máy không đứng.
- **Bản 2.68.0**: trang theo dõi gọn: các bước một thanh ngang, khung chuyển khoản thu gọn tới khi xe tới nơi, đọc to còn nút 🔊, bỏ nút chia sẻ trùng; tài xế bấm Đã đến thì tiêu đề báo khách ra xe; link người thân ghi Điểm đón, Điểm đến; huỷ chuyến không còn ghi đơn.
- **Bản 2.67.0**: Thông báo gộp tin cùng một đơn, bấm tin nổi mở đúng đơn, tin tài xế đã đến / sắp đến / nhắn tin cũng có nút mở đơn; thêm người thân ngay trong bảng chia sẻ; chuyến nhiều điểm đến chia sẻ và SOS gửi link điểm cuối.
- **Bản 2.66.2**: trong Thông báo, mỗi tin về đơn có nút Xem đơn / Xem chuyến; chuyến xe đang chạy có thêm nút Chia sẻ hành trình.
- **Bản 2.66.1**: chữ Giao ngay và Ghép đơn nhấp nháy; ô đang chọn nháy trắng – vàng trên nền xanh đậm.
- **Bản 2.66.0**: app không còn đoán vị trí. Địa chỉ app chưa biết thì khách phải ghim trên bản đồ mới có km, có giá và đặt được; ghim một lần, lần sau tự nhớ (nhớ trên máy, và theo tài khoản từ các đơn đã đặt). Áp dụng cho cả điểm giao thêm, đặt hàng loạt, đổi điểm giao. Nút Vị trí của tôi lấy đúng GPS. Đơn đặt trước bản này có thể mang vị trí đoán: muốn đặt định kỳ từ đơn cũ thì phải đặt lại và ghim. **Lịch định kỳ tạo trước bản này vẫn giữ giá cũ**, nên xoá rồi tạo lại nếu số km không đúng. Km tính bằng 1,35 lần đường chim bay, chưa phải km theo đường đi thật.
- **Bản 2.65.0**: hai ô địa chỉ để trống lúc mở app; giá trên ô xe gồm cả phụ phí, bằng đúng nút Đặt xe; Giao hàng gom ảnh, bê vác, bảo hiểm, thu hộ, kích thước vào nút Thêm chi tiết; Cứu hộ bỏ mục Chọn xe. Khách xong chuyến chưa chuyển khoản: app nhắc ở đầu trang, máy chủ gửi thông báo sau 30 phút và sau 1 ngày (8–21 giờ). Khách bấm **Tôi đã chuyển** thì hết nhắc, đơn trong **Chờ chuyển khoản** ghi "khách báo đã chuyển"; vẫn phải xem sao kê rồi mới bấm Đã nhận tiền.
- **Bản 2.64.1**: đầu trang chỉ còn logo và dòng NGƯỜI VẬN CHUYỂN; bỏ khung chọn xe màu tím ở Đặt xe đi lại (trùng mục Chọn xe).
- **Bản 2.64.0**: trang đặt bỏ mục Chi phí và ẩn mục Thanh toán, còn một ô Nhập mã khuyến mại. Bảng giá từng khoản, giờ đến nơi, điều kiện huỷ nằm trong Chi tiết xe và giá. Đơn mặc định trả bằng chuyển khoản; khách đưa tiền mặt thì tài xế bấm **Khách trả tiền mặt** (lúc đang chạy hoặc khi xong chuyến), đơn đổi sang Tiền mặt và phần của NVC cộng vào nợ tài xế. Tài xế bấm Khách chuyển khoản thì đơn nằm ở bộ lọc Chờ chuyển khoản để đối chiếu sao kê. Doanh nghiệp trả sau, người nhận trả: đặt ở Tài khoản › Thanh toán.
- **Bản 2.63.4**: ô chọn xe xếp hai cột, chỉ còn tên và giá. Sức chở, số khách, giờ tài xế tới của xe đang chọn nằm trong nút Chi tiết xe và giá.
- **Bản 2.63.3**: mục Chi phí gọn lại. Mã cấp riêng cho khách hiện sẵn để bấm; mã chung (như VCMOI) khách bấm Nhập mã rồi gõ, hoặc chọn trong Tài khoản. Giá chỉ có một khoản thì chỉ hiện dòng tổng.
- **Bản 2.63.2**: chữ nhấp nháy (Đón tại, Điểm đến, Đặt hộ người khác, Khứ hồi) hiện cả trên máy bật giảm chuyển động như Xiaomi: chữ đổi màu chậm, không mờ chớp.
- **Bản 2.63.1**: đặt cứu hộ **bắt buộc** có đủ ảnh xe và ảnh biển số. Thiếu ảnh nào app nhắc ảnh đó, không đặt được. Khách không chụp được thì gọi tổng đài.
- **Bản 2.63.0**: Cứu hộ ô tô: khách chụp hoặc chọn **ảnh xe** và **ảnh biển số**. Tài xế xe cứu hộ thấy ảnh ngay ở đơn mới và trong chuyến đang chạy, bấm để xem to.
- **Bản 2.62.8**: Đặt xe đi lại: nút **Khứ hồi** (chữ nhấp nháy) nằm cạnh Đi ngay ở mục Chọn xe; bỏ mục Tuỳ chọn thêm, gồm cả ô ghi chú cho tài xế. Đặt xe dài ngày, cứu hộ và giao hàng giữ nguyên.
- **Bản 2.62.7**: ẩn xe 16 chỗ và 29 chỗ ở mục Đặt xe đi lại, trang giới thiệu và báo giá. Hai xe này vẫn đặt được ở Đặt xe dài ngày; bảng giá và tài xế giữ nguyên. Muốn hiện lại: để trống `AN_XE` trong index.html và `AN` trong trang.js.
- **Bản 2.62.6**: tắt hẳn việc tự tặng mã xin lỗi 20.000 đ khi giao hoặc đến trễ từ 59 phút. Mã khách đã nhận trước đó vẫn dùng được. Màn theo dõi vẫn ghi số phút trễ. Muốn bù cho khách, xử lý ở phần khiếu nại hoặc hỗ trợ.
  - Màn đặt bỏ nút Nhà, Cửa hàng. App tự nhớ điểm đón, điểm đến của các đơn đã hoàn tất và gợi ý khi khách gõ địa chỉ. Địa chỉ hay dùng vẫn sửa ở Tài khoản. Cửa hàng có kho vẫn thấy nút tên kho.
- **Bản 2.62.5**: khung Đón và đến thấp lại; nút đổi chiều nằm ở cột chấm màu (mũi tên xuống dưới chấm xanh, mũi tên lên trên chấm đỏ). Ô Đến nơi trước, Giao trước ở màn đặt chỉ hiện giờ. Không còn câu hứa tặng mã khi trễ ở màn đặt và màn theo dõi.
- **Bản 2.62.4**: nút Đặt hộ người khác nhấp nháy (xanh sang đỏ). Điện thoại bật "giảm chuyển động" thì đứng yên.
- **Bản 2.62.3**: mọi chỗ còn ghi Đi xe đổi thành **Đặt xe đi lại** (trang giới thiệu, quản trị, Bảng giá, báo cáo). Nhãn đơn và bộ lọc lịch sử của khách tách riêng Đặt xe đi lại và Đặt xe dài ngày. Địa chỉ trang `di-xe.html` giữ nguyên để link cũ còn dùng được. Trang Hỏi đáp chỉ đúng chỗ đặt trước. App khách bỏ dòng Người đi (tên, số điện thoại) khi khách tự đi; vẫn hiện khi đặt hộ người khác. Tài xế vẫn thấy tên và số của khách.
- **Bản 2.62.2**: nút Đi xe ở trang chủ khách đổi tên thành **Đặt xe đi lại**.
- **Bản 2.62.1**: mục Đặt lịch xe đổi tên thành **Đặt xe dài ngày**; 4 ô dịch vụ ở trang chủ thấp còn khoảng một nửa, biểu tượng nhỏ lại.
- **Bản 2.62.0** (mục Đặt xe dài ngày riêng):
  - Màn Đi xe chỉ còn đi ngay, bỏ "Thời gian đón", "Ngay bây giờ", "Đặt lịch". Cứu hộ giữ nguyên phần chọn giờ.
  - Mục **Đặt xe dài ngày**: chọn "Đi một chiều" hoặc "Đi về, xe chờ nhiều ngày" (1 đến 30 ngày), đặt trước tối đa 30 ngày.
  - Giá đi về = cước chiều đi + cước chiều về (theo bảng giá km, chiều về không cộng phụ phí giờ) + tiền chờ mỗi ngày × số ngày. Tiền chờ sửa ở **Bảng giá › Đặt xe dài ngày: tiền chờ mỗi ngày**; số ban đầu là **số mẫu**.
  - Chuyến có xe chờ kết thúc khi tài xế đã đưa khách về. Trong lúc chờ tài xế không nhận cuốc khác, hệ thống không báo xe đứng yên hay lệch đường.
- **Bản 2.61.1**: bỏ khung hỏi lưu địa chỉ thành Nhà / Công ty ở màn đặt. Khách vẫn tự lưu ở Tài khoản, mục địa chỉ.
- **Bản 2.61.0** (màn đặt gọn hơn):
  - **Ẩn gợi ý đi giá rẻ**: không còn nút "Đặt lịch đón lúc ... rẻ hơn", "Không gấp? Đi lúc ... rẻ hơn". App vẫn báo khi giá đang cao hơn bình thường. Muốn hiện lại: trong `index.html` đổi `VC.goiRe=false` thành `VC.goiRe=true`.
  - **Đi xe**: bỏ mục Chuyến đi (số người, hành lý); bỏ tuỳ chọn ghế trẻ em, thú cưng, đón sân bay cầm bảng tên. Khách cần thì viết ở Ghi chú cho tài xế. Đơn cũ vẫn hiện đủ thông tin.
- **Bản 2.60.1**: ở màn Đặt xe, chữ Lấy hàng tại, Giao đến, Đón tại, Điểm đến nhấp nháy. Điện thoại bật "giảm chuyển động" hoặc "xoá ảnh động" thì chữ đứng yên.
- **Bản 2.60.0** (giao lại, tệp đủ số, cảnh báo):
  - **Giao lại lần 2**: người nhận vắng, tài xế bấm "Người nhận không nhận hàng" rồi "Hẹn giao lại lần 2". Người gửi thấy giờ và phí ở trang theo dõi, đồng ý trong 30 phút thì đơn cộng phí và dời giờ giao. Phí ở Bảng giá, mục Giao lại lần 2: mặc định 50% cước chính, tối thiểu 10.000 đ. Đây là số mẫu, chủ sửa theo ý mình. Phí cộng vào cước (người nhận trả, công nợ, chưa chuyển khoản), trừ Ví NVC nếu đủ tiền, còn lại tài xế thu của người nhận. Chỉ áp dụng đơn một điểm giao, mỗi đơn một lần.
  - **Xin tệp đủ số**: tệp nhân viên tải bị che số thì có nút "Xin tệp đủ số" kèm lý do. Chủ duyệt ở tab Bảo mật, nhân viên tải một lần trong 24 giờ ở tab Tổng quan rồi máy chủ xoá tệp. Yêu cầu không duyệt tự hết hạn sau 7 ngày.
  - **Đổi khoá số tạm**: tab Bảo mật, thẻ "Ai xem số khách". Máy nhân viên tự tải lại dữ liệu, số tạm cũ hết tác dụng. Dữ liệu thật không đổi.
  - **Dịch vụ ngoài**: tab Bảo mật có thẻ tình trạng SMS/Zalo, ngân hàng, thời tiết, thông báo đẩy. Lỗi liền nhiều lần thì báo chủ, chạy lại được cũng báo. Ngân hàng im lặng quá 2 ngày trong khi trước đó vẫn đều cũng báo.
  - **Chấm cảnh báo gian lận**: ở thẻ Chống gian lận bấm "Đúng là gian lận" hoặc "Báo nhầm". Mục "Loại nào hay báo nhầm" cho biết loại cảnh báo nào đáng tin.
- **Bản 2.59.0** (màn đặt đơn gọn hơn):
  - Mục "Đặt xe đi lại" chuyển từ thẻ Giao hàng sang thẻ Đi xe.
  - Giao hàng: bỏ nút dán tin nhắn, Tôi nhận, ghi chú nhanh, nói địa chỉ, gợi ý loại hàng, mẫu hàng đã lưu và mục Thời gian lấy hàng. Ô "Bạn gửi gì?" có sẵn chữ Tài liệu, khách sửa được. Nút hai mũi tên giữa điểm lấy và điểm giao dùng để đổi chiều.
  - Đơn giao hàng chỉ có giờ hẹn khi khách chọn kho có giờ lấy cố định hoặc bấm nút chờ giờ rẻ hơn. Khi đó màn đặt ghi rõ giờ hẹn, kèm nút Lấy ngay để bỏ hẹn. Đi xe và cứu hộ vẫn chọn giờ như cũ.
- **Bản 2.58.0** (máy nhân viên không nhận số khách, vị trí giả đi chậm, dự báo có lễ và mưa):
  - Khi bật "Che số khách" (tab Bảo mật, mặc định bật), máy chủ gửi cho nhân viên số tạm thay cho số thật. Số thật chỉ về máy khi bấm xem, và mỗi lần bấm được ghi lại. Tài khoản chủ vẫn nhận đủ số. Lần đầu mở bản này, máy nhân viên tự xoá dữ liệu cũ rồi tải lại.
  - Tìm theo số khách: gõ đủ 10 số, hoặc 4 số đầu, hoặc 3 số cuối. Tệp nhân viên tải và trang in có số đã che, trừ số nhân viên vừa bấm xem. Cần tệp đủ số thì tải bằng tài khoản chủ.
  - Nhân viên gõ quá 300 số khác nhau trong một ngày thì chủ được báo, vì có thể đang dò số. Riêng thẻ "Mã đăng nhập đang chờ" vẫn hiện đủ số để gọi khách đọc mã.
  - Không xoá dòng `xskey` trong dữ liệu: đó là khoá tạo số tạm. Khôi phục bản sao lưu thì khoá đi theo.
  - Chống gian lận có thêm ba dấu hiệu: bấm đã lấy hoặc đã giao khi còn cách điểm trên 3 km, vị trí đi thẳng tắp với tốc độ không đổi, giao nhanh hơn mức xe chạy được. Đây là dấu hiệu để gọi hỏi, app không tự khoá ai.
  - Dự báo 7 ngày bỏ ngày lễ khỏi trung bình và tính theo cùng ngày lễ năm trước nếu có số. Lượng mưa lấy từ Open-Meteo, mặc định tắt, chủ bật ở thẻ dự báo (tab Báo cáo). Gói miễn phí của họ chỉ cho dùng phi thương mại.
- **Bản 2.57.0** (giữ tài xế cho giờ lấy cố định, app nhẹ hơn):
  - Cửa hàng bật "Giữ sẵn tài xế cho giờ này" trong mục Sửa kho và chọn loại xe. Tài xế nhận lịch ở tab Đơn mới, hoặc điều phối xếp ở tab Điều phối. Đơn hẹn đúng giờ, đúng loại xe được giữ cho tài xế đó tới 30 phút trước giờ lấy, không thêm phí.
  - Trước giờ lấy 60 phút máy chủ nhắc tài xế. Còn 30 phút mà chưa có người, hoặc tài xế chưa bật nhận đơn, thì báo điều phối. Tài xế vẫn phải bấm nhận từng đơn.
  - Trang khách từ 296 KB xuống 259 KB, trang tài xế từ 148 KB xuống 133 KB. Các trang ít mở tải riêng sau khi app đã mở.
- **Bản 2.56.0** (tự nhận chuyển khoản, SMS, đổi điểm trong đơn nhiều điểm). Hai phần đầu tắt sẵn, chưa thử với tài khoản SePay, Casso, SMS thật:
  - Tự nhận chuyển khoản: tab Báo cáo › Tự nhận tiền chuyển khoản › Cài đặt. Bấm Tạo khoá, dán khoá và địa chỉ `https://nvc68.com/api/ck` vào SePay (Webhook, chứng thực API Key, JSON) hoặc Casso (webhook có secure token). Đúng mã và đúng số tiền thì tự ghi nhận: đơn chuyển khoản, nạp ví (mã NV…), tài xế trả nợ (TX…). Lệch thì báo kế toán vào mục Cần xem, máy chủ không đoán. Nối xong hãy tự chuyển thử 10.000 đ cho một yêu cầu nạp ví.
  - SMS: từ bản 2.93.0 dùng SpeedSMS, xem ở trên. Khoá nằm trong tệp dữ liệu và bản sao lưu.
  - Bộ lọc đơn của tài xế áp dụng cả với thông báo khi app đang đóng. Tài xế mở app bản mới một lần thì bộ lọc mới lên máy chủ. Lọc theo khoảng cách chỉ có tác dụng khi biết vị trí trong 15 phút gần nhất.
  - Khách đổi được từng điểm chưa giao trong đơn nhiều điểm. Tiền tính theo phần đường dài thêm.
- **Bản 2.55.0** (hotline, thuế, báo nghỉ, quên đồ, đổi giờ, tách khách gộp nhầm):
  - Hotline: tab Bảng giá › thẻ Hotline. Để trống thì app ẩn nút gọi (trước đây hiện số mẫu 1900 0000).
  - Bút toán: tab Báo cáo › Xuất cho phần mềm kế toán › Số tài khoản kế toán, nhập thuế suất GTGT để tách doanh thu và thuế (mặc định 0, không tách). Cài đặt lưu theo từng máy. Hỏi kế toán trước khi nhập.
  - Tài xế báo nghỉ: tới ngày nghỉ, xong chuyến đang chạy thì máy chủ tắt nhận đơn. Tài xế làm việc theo ca phải chụp ảnh kết thúc ca thì máy chủ chỉ nhắc. Hết ngày nghỉ thì nhắc bật lại.
  - Khách báo quên đồ trong 7 ngày sau chuyến; việc chưa xong nằm ở Tổng quan › Đồ khách để quên. NVC không thu phí trả đồ trong app.
  - Đổi giờ hẹn: chưa có tài xế thì đổi ngay; có tài xế rồi thì tài xế phải đồng ý trong 10 phút. Giá tính lại theo phụ phí đêm, ngày lễ, giờ cao điểm, cuối tuần. Đơn trả bằng ví mà rẻ hơn thì phần chênh chờ kế toán duyệt hoàn.
  - Gộp khách: chủ tách lại được trong 7 ngày (tab Khách hàng › Mới gộp trong 7 ngày). Chỉ áp dụng cho lần gộp từ bản này. Mã giảm giá, địa chỉ đã dùng hoặc xoá sau khi gộp thì không trả lại.
  - Sửa lỗi cũ: khách trả bằng ví xin đổi điểm giao mà tài xế từ chối thì khoản giữ thêm nay được trả lại ví.
  - App tài xế nhẹ hơn khoảng 21 KB: tab Tiền nằm ở tệp riêng `vc-tt.js`, tải sẵn sau khi app đã mở.
- **Bản 2.54.0** (đo đếm, gọn nhẹ):
  - Nhân viên thấy số khách dạng `0909•••001`, bấm mới hiện đủ. Mỗi lần xem ghi vào Nhật ký; thẻ "Ai xem số khách" ở tab Bảo mật có bảng theo người. Một người xem quá 100 khách một ngày thì báo chủ. Chủ luôn thấy đủ số và tắt được việc che. Đây là che trên màn hình: dữ liệu vẫn nằm trong trình duyệt của nhân viên, người rành máy tính vẫn lấy ra được.
  - Mở thử tính năng cho một nhóm khách: tab Bảo mật › Tắt nhanh từng tính năng › Mở thử cho một nhóm khách trước. Chọn 5% tới 50%, hoặc chỉ các số thử. Khách chưa đăng nhập thì chưa dùng được phần đang thử.
  - Tab Báo cáo có "Tính năng nào ít ai dùng" và "Mở app mất bao lâu". Đếm ẩn danh, mỗi máy một lần mỗi ngày; cần đủ 28 ngày mới kết luận "Không ai dùng".
  - Trang quản lý tách tab Bảng giá và Sao lưu, chỉ tải khi mở.
  - Khách đăng nhập máy mới: máy chủ chỉ đọc bản ghi của khách đó, không quét hết đơn.
  - Sinh dữ liệu mẫu lớn để thử (không chạy trên dữ liệu thật): `node tests/sinh-mau.js mau.db 50000 5000 300`, mở thử bằng `NVC_DB=mau.db node server/nvc-server.js`.
- **Bản 2.53.0** (dễ dùng). Mở ở Tài khoản › Cài đặt:
  - "Chế độ đơn giản": form đặt chỉ còn mục cần thiết, chữ to, đọc to trạng thái. Mục nào đang có giá trị thì vẫn hiện; bấm "Hiện thêm tuỳ chọn" để xem đủ. Tắt thì trả lại cài đặt cũ.
  - "Đọc to trạng thái": app đọc bằng giọng nói khi đơn đổi trạng thái, chỉ khi app đang mở và ngoài giờ yên lặng. Máy phải có giọng đọc tiếng Việt. App không đọc mã lên xe, mã nhận hàng.
  - "Tiết kiệm dữ liệu" (cả app tài xế): bản đồ chỉ vẽ tuyến và điểm, bấm mới tải ảnh nền; ảnh gửi đi nhỏ hơn. Máy đang bật tiết kiệm dữ liệu hoặc chạy mạng 2G thì tự áp dụng.
  - Đặt xe hộ người khác: chọn nhanh người thân, đặt xong có nút nhắn cho người đi, kèm biển số, mã lên xe và link theo dõi. Khách bấm gửi, NVC không tự gửi SMS.
  - Dấu "?" cạnh từ khó và trang "Giải thích từ khó" ở Trung tâm hỗ trợ.
  - Sửa lỗi: tài xế đang ở màn đăng nhập mà dữ liệu đồng bộ về thì mất số vừa gõ; mở app bằng tiếng Anh khi mạng chậm thì một số chữ còn tiếng Việt.
  - Câu báo lỗi ở app khách và app tài xế đều nói phải làm gì tiếp; kiểm thử tự động nhắc nếu câu mới quên.
- **Bản 2.52.0** (cửa hàng). Khách mở Tài khoản › Tổng quan cửa hàng:
  - "Kho hàng": lưu tối đa 20 kho, mỗi kho có người giao hàng, số điện thoại và giờ lấy cố định. Khi đặt đơn, bấm tên kho là app điền sẵn và hẹn đúng giờ lấy. File đặt hàng loạt ghi tên kho ở cột "Điểm lấy hàng" cũng được.
  - Trước giờ lấy cố định 1 tiếng, máy chủ nhắc cửa hàng và báo đã có bao nhiêu đơn. NVC vẫn phải có tài xế nhận đơn; muốn giữ sẵn tài xế thì bật ở mục Sửa kho (từ bản 2.57.0).
  - "Mã bàn giao": một mã QR cho cả kho hoặc cả lô, in dán tại kho được. Tài xế bấm Quét mã, bỏ chọn gói chưa có, rồi xác nhận một lần. App cộng sẵn số tiền phải đưa hoặc thu. Chỉ áp dụng cho đơn tài xế đó đã nhận.
  - "In phiếu bàn giao": danh sách đơn có chỗ hai bên ký.
  - Logo và tên cửa hàng in trên nhãn gói hàng và phiếu bàn giao.
  - "Báo cáo tuần": số đơn, tỉ lệ giao thành công, cước, thu hộ, so với tuần trước đó. Khách gửi từ 3 đơn trong tuần được báo vào sáng thứ 2. Khách tắt được ở Cài đặt › Tin cho cửa hàng.
  - Đơn đặt trước bản này không gắn kho nên không có trong mã của kho.
- **Bản 2.51.0** (điều phối). Tab Điều phối có thêm:
  - Kéo đơn thả lên tên tài xế. Trên điện thoại thì bấm đơn rồi bấm tài xế.
  - "Tài xế gặp sự cố": chuyển hết đơn đang chạy sang một tài xế khác. Đơn đã lấy hàng thì phải ghi chỗ hai tài xế gặp nhau; app tính số tiền hai bên trả nhau (tiền thu hộ đã ứng trừ cước tiền mặt đã thu). Tiền công của cả đơn tính cho tài xế mới; muốn trả thêm cho tài xế cũ thì quản lý tự bù.
  - "Đơn hẹn tới hết ngày mai": bấm Xếp thử, sửa lại nếu cần, rồi bấm Gán.
  - "Chia khu điều phối": mỗi điều phối viên nhận vài khu, lọc được "chỉ đơn khu của tôi". Chủ sửa được cho mọi người. Tên khu lấy từ phần cuối của địa chỉ lấy hàng.
  - "Màn hình lớn" để treo ở văn phòng, tự làm mới 10 giây, không hiện số điện thoại.
  - Tài xế được báo khi quản lý gán, đổi hoặc chuyển đơn. Khách được báo khi đổi tài xế. Các bản trước không báo.
- **Bản 2.50.0** (chống gian lận). Trang quản lý › Tổng quan có thẻ "Chống gian lận". Đây là dấu hiệu để gọi hỏi, máy không tự khoá ai.
  - Đơn thu hộ từ 2.000.000 đ được chấm rủi ro (khách mới, hay bị trả hàng, máy nhiều tài khoản, người gửi và người nhận trùng số). Rủi ro cao thì báo quản lý và nhắc tài xế xem hàng, gọi NVC trước khi ứng tiền. Khách không thấy điểm này.
  - Khách huỷ 3 đơn sau khi tài xế nhận trong 30 ngày thì app nhắc khách và báo quản lý ở thẻ Chống gian lận. Khách không phải trả trước (từ 2.101.0).
  - Mã giảm giá đơn đầu tiên hoặc có giới hạn lượt được đếm chung cho các tài khoản đăng nhập trên cùng máy. Xoá dữ liệu trình duyệt thì máy được coi là máy mới, nên cách này không chặn được hết.
  - Báo cước thấp bất thường, cước bị giảm sau khi đặt, quãng đường khai ngắn, vị trí tài xế nhảy, tài xế nhận đơn của chính mình.
  - Chủ xem được số tiền từng nhân viên cộng hoặc giảm cho khách trong 30 ngày, và được báo khi một người vượt 2.000.000 đ trong ngày. Mọi mức sửa ở "Mức cảnh báo".
  - Khách không còn tự ghi được "đã chuyển khoản", "đã giao" hay tự gán tài xế cho đơn của mình.
- **Bản 2.49.0** (ví và sổ quỹ). **Việc cần làm một lần:** mở Trang quản lý › Báo cáo › "Ví có tiền không thật". Bản cũ cho khách tự bấm cộng tiền vào ví mà không chuyển khoản; bấm "Bỏ khoản này" cho những khách không thật sự chuyển tiền. Phần đó không rút được. Không thấy thẻ này nghĩa là không có khách nào như vậy.
  - Số dư ví do máy chủ giữ. Khách nạp bằng chuyển khoản, kế toán hoặc chủ thấy tiền rồi bấm "Đã nhận tiền" thì ví mới được cộng. Rút thì chuyển tiền xong mới bấm.
  - Tiền giảm cuốc thuận đường và phí chọn tài xế của đơn đã trả trước không tự vào ví nữa mà nằm trong "Ví: việc chờ duyệt". Xem đơn, khách đã trả đủ thì bấm "Duyệt hoàn".
  - Khi chạy thật, trang Thanh toán không còn phần liên kết MoMo, ZaloPay, ShopeePay và thẻ, vì app chưa nối với các bên này.
  - Thưởng giới thiệu bạn bè do máy chủ trả khi đơn đầu tiên xong. Các bản trước không trả được khoản này. Người được giới thiệu đã có đơn xong từ trước mà chưa được trả thì máy chủ trả ở đơn hoàn thành kế tiếp.
  - Sổ quỹ: phiếu thu, phiếu chi đánh số theo năm. Huỷ phiếu thì số vẫn giữ. Chỉ chủ và kế toán dùng được.
  - Tài xế báo thu thiếu hoặc thừa ở tab Tiền, trong 24 giờ sau khi giao. Số này chưa tự trừ vào đối soát.
  - Xuất bút toán CSV cho phần mềm kế toán. Nhờ kế toán xem lại số tài khoản trước lần dùng đầu.
- **Bản 2.48.0** (an toàn chuyến đi, không cần làm gì trên VPS):
  - Link theo dõi tự cập nhật trên máy người nhận. Trước đây link chỉ mang thông tin lúc chia sẻ. Link hết hạn 7 ngày sau khi đơn xong.
  - App tài xế xin quyền vị trí khi đang chạy đơn và gửi 30 giây một lần, chỉ khi app đang mở trên màn hình. Vị trí tự xoá sau 7 ngày, chuyến có sự cố giữ 90 ngày.
  - Chuyến chở khách đi lệch đường (3 lần đo liền) hoặc đứng yên hơn 10 phút: app hỏi khách. Khách không trả lời trong 3 phút thì quản trị nhận thông báo. Tài xế chưa bật vị trí thì không có cảnh báo này.
  - Khách bật "Tự gửi chuyến đêm" ở mục An toàn: chuyến lên xe từ 22:00 tới 5:00 được gửi cho người thân có tài khoản NVC và đã bật thông báo.
  - Hồ sơ sự cố: nút trên thẻ SOS ở Tổng quan, có diễn biến theo giờ, đường xe đi, ghi chú, in được.
  - Hai bên cùng nhắn tin hoặc cùng bấm SOS lúc mất mạng thì không còn mất tin. Đơn bị huỷ nhưng vẫn giao xong hiện ở Tổng quan để xử lý tiền.
  - Sổ tay xử lý sự cố: `server/SU-CO.md`. Nên in một bản.
- **Bản 2.47.0**: khách doanh nghiệp.
  - Hạn mức chi mỗi tháng cho từng nhân viên. Máy chủ từ chối đơn vượt mức.
  - API tạo đơn, xem cước, xem trạng thái, huỷ đơn (`/api/v1/…`), tài liệu ở `api.html`. Chủ doanh nghiệp tự tạo khoá trong app; máy chủ chỉ giữ bản băm nên mất khoá thì tạo khoá mới.
  - Webhook báo trạng thái đơn, có chữ ký. VPS phải gọi ra ngoài được cổng 443. Không gửi vào địa chỉ mạng nội bộ.
  - Sửa lỗi: khi chạy với máy chủ, nhân viên không thấy "Công nợ doanh nghiệp" và chủ không thấy đơn của nhân viên. Nhân viên được thêm từ trước bản này: chủ mở trang doanh nghiệp, bấm "Lưu hạn mức" một lần là nhân viên thấy ngay.
  - Bảo mật: khách không tự duyệt tài khoản doanh nghiệp, không tự ghi "đã trả nợ", không tự mở khoá tài khoản được nữa. Ai không thuộc công ty thì không ghi nợ vào công ty đó được.
- **Bản 2.46.0**: trang giới thiệu cho website.
  - Trang mới: `bao-gia.html` (báo giá nhanh), `giao-hang.html`, `xe-tai.html`, `di-xe.html`, `cuu-ho.html`, `tai-xe.html` (tuyển tài xế), `hoi-dap.html` (có ô tìm), `tinh-trang.html` (tình trạng dịch vụ), `zh.html` (tiếng Trung), `ko.html` (tiếng Hàn).
  - Giá trên các trang lấy từ bảng giá đang dùng, sửa ở tab Bảng giá là đổi theo.
  - `sitemap.xml`, `robots.txt` và dữ liệu cho Google. Cần làm một lần: vào Google Search Console, thêm nvc68.com rồi gửi `https://nvc68.com/sitemap.xml`.
  - Sửa lỗi: cứu hộ từ 22h đến 5h bị cộng phụ phí ban đêm hai lần (một của cứu hộ, một của bảng phụ phí chung). Nay chỉ tính mức riêng của cứu hộ.
  - Sửa câu sai: app từng ghi số điện thoại được ẩn qua tổng đài. NVC chưa có tổng đài ẩn số, nút Gọi dùng số thật, nên câu hỏi đáp, trang an toàn và chính sách quyền riêng tư nay ghi đúng như vậy.
- **Bản 2.45.0**: báo cáo và khuyến mãi.
  - **Tab Báo cáo** có thêm: so sánh hai khoảng thời gian; dự báo đơn 7 ngày tới (cùng thứ của 4 tuần gần nhất, chưa tính lễ, thời tiết, khuyến mãi); khu nhiều đơn thiếu tài xế; khách sắp bỏ kèm nút gửi mã QUAYLAI; báo cáo tháng một trang để in hoặc lưu PDF.
  - **Xem giá rồi đặt:** máy chủ đếm số máy xem giá và số máy đặt đơn mỗi ngày. Không ghi IP, tên hay số điện thoại. Chỉ có số từ bản này trở đi.
  - **Khảo sát ngắn:** chủ đặt một câu hỏi, khách thấy sau khi đánh giá đơn, mỗi khách trả lời một lần. Đặt câu mới thì kết quả cũ bị xoá.
  - **Khuyến mãi:** mã có ngày bắt đầu và thứ trong tuần được dùng, tự bật và tự tắt theo lịch.
- **Bản 2.44.0**: tiện ích cho người quản lý.
  - **Tab Đơn hàng:** đánh dấu nhiều đơn để in nhãn, gán tài xế, huỷ. Lưu bộ lọc hay dùng (theo từng máy).
  - **Hoàn tác 10 giây:** huỷ đơn chỉ thực hiện sau 10 giây, đóng trang thì thực hiện ngay. Khoá, mở khoá và xoá mã thì làm ngay, bấm Hoàn tác để trả lại.
  - **Tab Khách hàng:** nhãn khách (khách không thấy); gợi ý tài khoản trùng để gộp (chỉ chủ, không tách lại được, đơn đang chạy hoặc tài khoản doanh nghiệp thì không gộp).
  - **Gửi thông báo theo nhóm:** chỉ chủ, tối đa 5 lần mỗi ngày. Khách tắt tin khuyến mãi chỉ thấy trong hộp thư, không bị đẩy lên máy.
  - **Tổng quan:** lịch chung 14 ngày (đơn hẹn, tài xế nghỉ, giấy tờ hết hạn, hạn công nợ, việc tự ghi); thẻ Việc cần làm có thêm khiếu nại, hoá đơn, đơn chờ lâu, khoản chờ xác nhận.
- **Bản 2.43.0**: tiện ích cho tài xế.
  - **Tab Tôi:** nhắc bảo dưỡng theo km đơn NVC, khách quen (từ 2 đơn, không hiện số điện thoại), báo nghỉ, bài hướng dẫn kèm 5 câu hỏi (đạt từ 4 câu), thẻ tài xế có mã QR.
  - **Tab Tiền:** thu nhập theo giờ trong 28 ngày, bảng kê thuế cả năm và tệp CSV.
  - **Giới thiệu tài xế:** mã dạng TX12 (12 là số của tài xế), tự điền khi mở link đăng ký. Xem ở tab Tài xế; NVC tự quyết mức thưởng và trả ngoài app.
  - **Báo nghỉ** chỉ để NVC xếp ca, không tự tắt nhận đơn của tài xế.
- **Bản 2.42.0**: tiện ích cho khách.
  - **Đặt nhanh:** danh bạ người nhận, ghi chú lần trước của cùng địa chỉ, chọn xe theo kích thước kiện, gợi ý giờ rẻ hơn trong 12 giờ tới.
  - **Đổi điểm giao / điểm đến khi đang chạy:** đơn một điểm. App báo tiền chênh trước; tài xế có 10 phút để đồng ý. Trả bằng Ví NVC thì giữ phần chênh, tài xế từ chối thì trả lại. Đã lấy hàng thì giá không giảm. Đơn đã trả bằng cách khác thì khách gọi tổng đài.
  - **Đổi người nhận:** tới khi điểm đó giao xong, mã nhận hàng giữ nguyên, tài xế được báo qua tin nhắn.
  - **Chia tiền:** đơn đã xong, kèm mã QR chuyển khoản của khách. Số tài khoản chỉ lưu trên máy khách.
  - **Thông báo:** khách tắt được tin giữa chừng, tin nhắn, nhắc chấm điểm; máy chủ theo đúng lựa chọn này. Nhắc chấm điểm gửi một lần sau khi xong 1 giờ, từ 8 giờ tới 21 giờ.
- **Bản 2.41.0**: tài xế chạy đơn.
  - **Lọc đơn:** theo tiền nhận, khoảng cách tới điểm lấy, loại đơn. Đơn khách chọn đích danh luôn hiện. Lọc theo từng máy; thông báo đẩy từ máy chủ khi app đóng chưa theo bộ lọc.
  - **Kiểm tra trước khi lấy hàng:** đơn thu hộ lớn hoặc có bảo hiểm phải đánh dấu đủ 4 mục mới lấy hàng được.
  - **Giao cho ai:** không gặp người nhận thì phải có ảnh lúc giao mới hoàn tất; khách thấy đã giao cho ai.
  - **Giao không thành:** không liên lạc được hoặc sai địa chỉ thì phải gọi 2 lần, báo người gửi, chờ 5 phút, chụp ảnh rồi mới hoàn hàng được.
  - **Ghi chú địa chỉ khó tìm** (bảng `dcn`, tự xoá sau 12 tháng): tài xế chỉ thấy ghi chú của địa chỉ trong đơn mình đang chạy. **Báo đường** ngập (giữ 3 giờ), cấm (24 giờ), kẹt (1 giờ), tai nạn (2 giờ). Quản lý xem và xoá ở cuối tab Điều phối.
  - **Nút lớn khi đeo găng** (app tài xế, tab Tôi).
- **Bản 2.40.0**: khoá sổ tháng, giao ca, ẩn số khách với tài xế sau 24 giờ.
  - **Khoá sổ tháng** (tab Báo cáo, chỉ chủ): khoá rồi thì máy chủ từ chối sửa tiền, đổi trạng thái, xoá đơn đã xong của tháng đó, kể cả với chủ. Tháng tính theo ngày đơn xong. Vẫn thu nợ doanh nghiệp, bồi thường, đánh giá và ẩn thông tin khách xoá tài khoản. Mở lại phải ghi lý do. Đơn tài xế giao xong lúc mất mạng rồi mới gửi lên vẫn được nhận, thẻ báo số bị lệch.
  - **Mục tiêu doanh thu, tuổi nợ doanh nghiệp** (tab Báo cáo). **Âm báo đơn chờ lâu, sổ giao ca** (tab Điều phối). Âm báo chỉ kêu khi trang đang mở; sau khi mở lại trang cần bấm một lần vào trang thì trình duyệt mới cho kêu.
  - **Ẩn số:** đơn xong hoặc huỷ quá 24 giờ, máy chủ chỉ gửi cho tài xế số dạng 0912***678. Máy tài xế tự nhận bản đã che trong khoảng 1 giờ. Mã khách trong dữ liệu đồng bộ (trùng số tài khoản, app không hiện) vẫn giữ để app nhận ra khách quen và khách đã chặn.
  - **App tài xế:** so thu nhập tuần này với cùng lúc tuần trước, dự kiến cả tuần (tab Tiền); hồ sơ còn thiếu gì (tab Tôi).
- **Bản 2.39.0**: máy đang đăng nhập, kiểm soát tải dữ liệu, theo dõi tốc độ và ổ đĩa.
  - **Khách, tài xế:** Cài đặt › Bảo mật (khách), tab Tôi (tài xế) có danh sách máy đang đăng nhập lấy từ máy chủ, đăng xuất từng máy hoặc mọi máy khác. Máy bị đăng xuất cũng thôi nhận thông báo. Tài khoản vào từ máy mới thì các máy cũ đã bật thông báo nhận tin báo.
  - **Tải dữ liệu ở trang quản lý:** tệp trên 20 KB và mọi bản sao lưu phải nhập lại mật khẩu đăng nhập, đúng thì được tải trong 10 phút; sai 5 lần thì tạm khoá. Mất mạng thì không tải được. Tab Bảo mật › Tự khoá và quyền tải dữ liệu có ô "Che số điện thoại trong tệp nhân viên tải" (mặc định tắt).
  - **Máy chủ:** chủ nhận thông báo khi trong 5 phút có từ 5 lần gọi quá 1 giây và chiếm trên 5% (tối đa 6 giờ một lần). Mỗi ngày ghi chỗ trống ổ đĩa, đủ 7 ngày thì đoán ngày đầy, còn dưới 30 ngày thì báo (tối đa mỗi tuần một lần).
  - **Mật khẩu sao lưu ngoài VPS:** dùng quá 180 ngày thì nhắc đổi. Sửa `NVC_OFFSITE_PW` trong `/etc/nvc/nvc.env` rồi `systemctl restart nvc`. Cất cả mật khẩu cũ để mở các bản sao lưu cũ.
- **Bản 2.38.0**: tổng quan cửa hàng, tự kiểm tra mỗi sáng.
  - **App khách:** Tài khoản › Tổng quan cửa hàng: đơn, cước, thu hộ, tỉ lệ giao thành công theo khu, người nhận từng không nhận (7, 30, 90 ngày). Nhập số từng không nhận từ 2 lần thì app nhắc. Chỉ tính trên đơn của chính khách đó. Khi tài xế đang tới, app nhắc xem đúng biển số.
  - **Có gì mới:** thẻ ở Tài khoản (khách), tab Tôi (tài xế), Tổng quan (quản lý). Nội dung ở `vc-moi.js`, mỗi bản thêm một dòng.
  - **Máy chủ:** sau 7 giờ sáng tự chạy như lệnh `nvc kiem-tra`, có mục hỏng thì báo chủ một lần trong ngày. Cấu trúc bảng dữ liệu đổi thì lần sao lưu kế tiếp tự thử khôi phục, không chờ đủ 30 ngày.
- **Bản 2.37.0**: công cụ cho nhân viên trang quản lý.
  - **Ghi chú nội bộ:** nút Ghi chú ở khách, tài xế, khiếu nại; nút Chi tiết ở đơn có thêm dòng thời gian (đặt, nhận, giao, đổi tài xế, khẩn cấp, khiếu nại, nhân viên đã làm gì). Ghi chú nằm riêng trong bảng `kv`, khoá `noibo`, chỉ tài khoản quản trị đọc được. Người viết hoặc chủ mới xoá được. Xoá tài khoản khách hoặc tài xế thì ghi chú mất theo.
  - **Khiếu nại:** chọn câu trả lời mẫu (6 câu có sẵn, thêm tối đa 20 câu riêng), giao cho nhân viên kèm hạn 1, 2, 3, 7 ngày, lọc Giao cho tôi và Quá hạn. Quá hạn thì báo người được giao và chủ một lần.
  - **Điều phối:** gợi ý 3 tài xế kèm lý do (khoảng cách, đang bật, khách quen, điểm sao, số chuyến hôm nay).
  - **Báo cáo:** bảng lý do huỷ có thêm cước mất.
  - **App tài xế:** Sổ chi phí ở tab Tiền, trừ vào thu nhập để ra tiền còn lại. Khách không thấy sổ này.
  - **Gửi link qua Zalo, Facebook:** hiện ảnh `og.png` và mô tả. Zalo có thể giữ ảnh cũ một thời gian.
- **Bản 2.36.0**: đặt đơn nhanh hơn, tài xế đỡ thao tác.
  - **App khách:** đơn nhập dở được giữ 24 giờ trên máy (không giữ ảnh; đặt xong hoặc đăng xuất thì xoá). Nút Đổi chiều đổi cả người gửi, người nhận. Nhắc khi hai điểm trùng hoặc cách dưới 100 m. Mô tả có chữ giống hàng cấm thì hỏi lại trước khi đặt; khách vẫn đặt thì đơn ghi `banOk`.
  - **Lịch sử đơn:** lọc theo tháng, loại, tìm người nhận; tổng chi tháng này; tải CSV. Màn đơn có Đặt chiều ngược lại, Thêm vào lịch (đơn hẹn giờ).
  - **App tài xế:** chọn Google Maps, Waze hoặc Apple Maps ở tab Tôi; tạm nghỉ 15, 30, 60 phút; nhắc và hỏi lại khi nhận đơn thu hộ từ 1.000.000 đ.
- **Bản 2.35.0**: an toàn, tiền và cập nhật.
  - **Cập nhật không sợ hỏng.** `nvc-update` mới thử bản mới trước khi đổi: kiểm tra cú pháp, chạy thử máy chủ trên bản sao dữ liệu. Không đạt thì giữ bản cũ và báo chủ. Đổi xong mà máy chủ không trả lời thì tự quay về bản cũ. **Chạy một lần để dùng: `sudo bash /var/www/nvc/server/nvc-lich.sh`** (hoặc `nvc sua-lich`). Bộ cập nhật cũ được giữ ở `/usr/local/bin/nvc-update.cu`.
  - `nvc quay-lai` về bản ngay trước đó, `nvc quay-lai ds` xem các bản đang giữ (5 bản, ở `/var/lib/nvc-ban`), `nvc quay-lai <mã>` về đúng bản đó. Dữ liệu không đổi. Máy bỏ qua bản vừa bỏ tới khi có bản mới hơn; muốn lên ngay thì `nvc cap-nhat`.
  - **Tắt nhanh từng tính năng** (tab Bảo mật, chỉ chủ): giao hàng, đi xe, cứu hộ, hẹn giờ, chọn tài xế, mã giảm giá, đặt hàng loạt, đăng ký tài xế. Đơn đã đặt và đơn định kỳ hẹn giờ không bị ảnh hưởng.
  - **SOS**: bấm xong có nút gọi 113, 115 và tin nhắn soạn sẵn cho người thân kèm vị trí (khi khách cho phép). Trang quản lý có nút mở vị trí khách lúc báo.
  - **Đối chiếu sao kê** (tab Tài xế › Đối soát tiền): chọn file CSV tải từ ngân hàng, app khớp với khoản tài xế báo đã nộp theo nội dung `TX mã sđt` và số tiền. Khớp thì xác nhận một lần cho tất cả; lệch hoặc thiếu thì hiện riêng. File chỉ đọc trên máy bạn, không gửi lên máy chủ. Nhập lại cùng file không bị tính hai lần.
  - App tài xế nhắc khi nợ chạm 80% hạn mức, trước khi bị tạm dừng nhận đơn. Thu hộ do tài xế ứng trước nên không có khoản "giữ tiền thu hộ của công ty".
  - **Cảnh báo gian lận** ở Tổng quan: tài xế chạy đơn có số của chính mình, một khách chiếm phần lớn chuyến của một tài xế trong 7 ngày, giao nhanh hơn xe chạy được, bấm đã giao khi còn xa điểm giao (chỉ khi tài xế đã cho phép vị trí; app chỉ lưu số km). Đổi ngưỡng ở Bảng giá › Cảnh báo bất thường.
- **Bản 2.34.0**:
  - **Lời mời tài xế** (tab Điều phối): lời mời hết hạn sau 30 phút, có nút "Huỷ mời"; tài xế bấm "Không tiện" thì máy chủ mời ngay người gần kế tiếp. Hai người gần như nhau thì ưu tiên người hay nhận lời. Đánh dấu được khu không mời. Báo cáo có giờ mời hiệu quả nhất. Tài xế tắt được nhận lời mời trong tab Tôi.
  - **Bảng giá**: so sánh hai bảng giá, xuất và nhập file JSON, bảng giá tạm tự quay về bảng cũ đúng giờ, tăng giá riêng thứ 7 và chủ nhật (mặc định 0%), cảnh báo khi giá mỗi km thấp hơn chi phí xăng và khấu hao (sửa chi phí ở mục Lợi nhuận).
  - **App khách**: xem cách tính giá, đặt chuyến hẹn giờ ngay trước khi giá đổi, số phút tài xế gần nhất tới nơi, gợi ý lưu địa chỉ sau 3 lần đặt.
  - **App tài xế**: gợi ý mục tiêu tuần, nhắc trước giờ đông quen 15 phút, bản đồ khu sắp đông, tải thu nhập theo tháng (CSV).
  - **Thông báo đẩy tiếng Anh**: tài xế, khách để app tiếng Anh thì nhận thông báo tiếng Anh, tính từ lần mở app kế tiếp. Thông báo cho quản trị vẫn là tiếng Việt.
  - **Nhật ký quản trị quá 1 năm không bị xoá nữa** mà được nén theo tháng; chủ tải lại ở tab Nhật ký.
  - **Thẻ sức khoẻ** (tab Bảo mật): lần `nvc-update` gần nhất, dung lượng theo bảng, nút tải bản sao lưu đã mã hoá (dùng mật khẩu `NVC_OFFSITE_PW`, chỉ hiện khi đã đặt). Máy cài từ bản cũ: chạy một lần `nvc sua-lich` để bắt đầu ghi giờ `nvc-update`.
  - **`nvc kiem-tra`**: xem nhanh bản app, chứng chỉ, sao lưu, lịch tự chạy, ổ đĩa, máy đang kết nối. Mục nào ✗ là cần sửa.
  - **Kiểm thử**: cập nhật bản mới không mất dữ liệu, màn hình 320 px, phím Tab ở trang theo dõi đơn, CI so với trung bình 10 lần chạy trước.
- **Bản 2.33.0**:
  - **Lời mời 2 giờ qua** (tab Điều phối): mời ai, tới khu nào, máy chủ hay điều phối mời, tài xế trả lời gì, đã có đơn ở khu đó chưa.
  - **Tài xế xem lời mời đã nhận**: tab Thu nhập ghi "7 ngày qua được mời N lần, nhận lời x, có đơn sau khi tới y lần".
  - **Nhắc khi tự mời ít hiệu quả**: 7 ngày qua máy chủ mời từ 20 lần mà có đơn dưới 10% thì nhắc chủ (mỗi tuần một lần) xem lại khung giờ hoặc tắt.
  - **Xem trước bảng giá theo giờ cao điểm**: tách đơn giờ cao điểm với giờ thường; cước giờ cao điểm tính cả hệ số tăng.
  - **Đếm ngược bảng giá hẹn giờ trên app tài xế**: tab Thu nhập hiện "Giá cước mới từ … (còn 3 giờ): cước tăng khoảng x%, thu nhập dự kiến +y/cuốc".
  - **`nvc sua-lich`**: cài lại lịch kiểm tra máy chủ, gửi sao lưu ra ngoài VPS, thử khôi phục bản ngoài VPS hằng tháng, rồi thử khôi phục ngay cả hai bản. Máy cài từ bản cũ: chạy lần đầu `sudo bash /var/www/nvc/server/nvc-lich.sh` (lần chạy đó thêm `sua-lich` vào lệnh `nvc`).
  - **CI**: bảng thời gian so sánh riêng phần kiểm thử (cài Chromium chậm không còn bị báo nhầm); kiểm thử phím Tab cho mọi tab của trang quản lý.
- **Bản 2.32.0**:
  - **Tài xế biết thu nhập dự kiến khi giá đổi**: lời báo "Giá cước đổi từ …" ghi thêm thu nhập mỗi cuốc dự kiến đổi bao nhiêu, tính trên các cuốc 14 ngày qua của chính tài xế đó.
  - **Tài xế trả lời lời mời**: lời mời tới khu đông có nút "Tôi đang tới" / "Không tiện". Ai bấm "Không tiện" thì máy chủ 3 giờ không mời lại. Báo cáo có tỉ lệ nhận lời.
  - **Tự mời theo vị trí thật**: tài xế đã cho phép vị trí thì khi rảnh app gửi vị trí (làm tròn khoảng 100 m, 5 phút một lần), máy chủ dùng để mời đúng người gần nhất. Chưa cho phép thì tính theo điểm giao của đơn vừa xong như trước.
  - **Giới hạn tự mời**: tab Điều phối đặt được tối đa bao nhiêu lời mời mỗi ngày và khung giờ được mời (mặc định 30 lời mời, 7:00–21:00).
  - **Xem trước bảng giá theo loại xe và khu**: ngoài mức đổi chung, tab Bảng giá ghi 3 loại xe và 3 khu đổi giá nhiều nhất (100 đơn gần đây).
  - **Nhắc khi thử khôi phục không chạy**: quá 35 ngày chưa có kết quả thử khôi phục (bản trên VPS hoặc ngoài VPS) thì thẻ Sức khoẻ báo đỏ và máy chủ nhắc chủ mỗi tuần. Thường do mất lịch cron sau khi cài lại máy: chạy lại `bash /var/www/nvc/server/nvc-offsite.sh` để cài lại lịch.
  - **Kiểm thử**: thứ tự phím Tab cho trang quản lý; CI ghi phần chập chờn (lỗi rồi chạy lại cùng commit thì đạt) trong 20 lần chạy gần đây. Sửa lỗi ô gợi ý của biểu đồ ở Tổng quan không hiện khi rê chuột hay nhấn Tab.
- **Bản 2.31.0**:
  - **Bảng giá trên từng đơn**: tab Đơn hàng ghi mỗi đơn tính theo bảng giá lưu lúc nào, ai lưu (hoặc "file gia-cuoc.json").
  - **Nhắc trước bảng giá hẹn giờ**: trước giờ áp dụng 1 giờ, máy chủ nhắc chủ (đổi mấy mục, cước tăng/giảm khoảng bao nhiêu, còn kịp huỷ) và báo tài xế "Giá cước đổi từ …". App khách hiện "Từ … cước tăng khoảng x%" khi giá sắp tăng.
  - **Tự mời tài xế**: chủ hoặc điều phối bật ở tab Điều phối. Mỗi 10 phút, khu nào giờ tới thường đông mà không có tài xế rảnh trong 3 km thì máy chủ mời tài xế rảnh gần nhất trong 5 km (mỗi tài xế nhiều nhất 1 lời mời mỗi giờ). Báo cáo so sánh mời tự động với mời tay.
  - **Độ chính xác theo từng khu**: báo cáo liệt kê khu hay đoán sai; khu báo đông từ 5 lần mà đúng dưới 30% thì tab Điều phối thôi báo.
  - **Thử khôi phục bản ngoài VPS đầy đủ hơn**: ngày 1 hằng tháng, sau khi tải về và giải mã, máy chủ dựng thử trên bản đó (đăng nhập, tải dữ liệu, xem đơn cũ, bảng giá, báo cáo). Chạy tay với một file bất kỳ: `nvc thu-khoi-phuc /đường/dẫn/file.db`.
  - **Kiểm thử**: thứ tự phím Tab phải đi từ trên xuống, trái sang phải; CI có bảng thời gian từng phần so với lần trước (chậm hơn 30% thì đánh dấu ⚠️).
- **Bản 2.30.0**:
  - **Tính lại đơn thật trước khi lưu bảng giá**: dưới bảng cước 3/5/10 km có dòng tính lại 20 đơn gần nhất theo giá mới: tổng cước trước → sau, phần trăm, và đơn đổi nhiều nhất (giờ thường, chưa tính cao điểm, khuyến mãi).
  - **Hẹn giờ áp dụng bảng giá**: chọn giờ trong ô **Hoặc hẹn giờ áp dụng** rồi bấm **Hẹn giờ** (từ 1 phút tới 60 ngày). Máy chủ giữ bản chờ; tới giờ thì tự dùng, các app đang mở nhận qua lần đồng bộ, nhật ký ghi lại. Đầu tab Bảng giá ghi "Bảng giá mới áp dụng sau …", có nút **Huỷ hẹn giờ**. Bảng giá hẹn giờ cũng được kiểm tra như khi lưu ngay.
  - **Giữ giá đã báo cho khách**: bảng giá đổi lúc khách đang xem giá (nút Đặt bấm được) thì giá đang báo được giữ 10 phút; đơn đặt trong lúc đó tính theo giá cũ. Khách thấy "Giá đang báo được giữ tới HH:MM". Mỗi đơn ghi mốc bảng giá đã dùng (`cfgT`: giờ lưu trên máy chủ, 0 là file gia-cuoc.json).
  - **Mời tài xế tới khu sắp đông**: thẻ "Khu sắp đông" ở tab Điều phối có nút **Mời tới khu này** cạnh từng tài xế rảnh gần nhất. Tài xế được báo chuông, app hiện lời mời kèm Chỉ đường. Tab Báo cáo đếm riêng: mời bao nhiêu lần, tài xế bấm Chỉ đường, có đơn ở khu đó trong 30 phút.
  - **Độ chính xác dự đoán khu đông**: tab Báo cáo ghi "Dự đoán khu đông (7 ngày qua): đúng N%" (khu được báo đông có đơn trong giờ đó bao nhiêu lần). Dưới 50% thì đừng dựa nhiều vào cảnh báo.
  - **Thử khôi phục hằng tháng**: máy chủ tự dựng một bản chạy thử từ bản sao lưu mới nhất (file tạm, xoá ngay sau), đăng nhập quản trị, tải toàn bộ dữ liệu, xem đơn cũ, đọc bảng giá, tính báo cáo tuần. Bước nào lỗi thì báo chủ, ghi nhật ký; thẻ Sức khoẻ có dòng **Thử khôi phục (hằng tháng)**. Chạy tay: `nvc thu-khoi-phuc` (hoặc `nvc thu-khoi-phuc nvc-2026-12-01.db`), lỗi thì thoát mã 2.
  - **Bàn phím ở app khách và app tài xế**: kiểm thử nhấn Tab đi hết từng màn (cả sau khi đóng bản đồ, thông báo, hướng dẫn), sáng và tối: chỗ đang chọn luôn nhìn thấy được và có viền.
  - **CI chỉ chạy phần liên quan**: PR chỉ đổi tiếng Anh (`en*.js`) hoặc tài liệu (`.md`) thì e2e chỉ chạy các mục có tiếng Anh, bỏ kiểm thử máy chủ. Đẩy lên main luôn chạy hết.
- **Bản 2.29.0**:
  - **Kiểm tra bảng giá trước khi lưu**: giá âm, phần trăm quá 100, giờ ngoài 0–24, giá mở cửa hoặc giá mỗi km bằng 0, bậc km không tăng dần, bậc "trở lên" không nằm cuối, mức cân nặng "đến kg" không lớn hơn "từ kg". Tab Bảng giá viền đỏ ô sai và liệt kê chỗ sai; máy chủ cũng từ chối lưu bảng giá sai (kể cả khi gửi thẳng tới `/api/cfgset`).
  - **Xem trước cước**: bấm Lưu bảng giá thì thấy cước 3, 5, 10 km (giờ thường) trước → sau cho từng loại xe vừa đổi, kèm phần trăm tăng giảm, trước khi bấm lưu lên máy chủ.
  - **App đang mở nhận giá mới ngay**: mỗi lần đồng bộ máy chủ trả mốc giờ bảng giá; app thấy đổi thì tải lại bảng giá và tính lại cước. Máy chưa đăng nhập tự hỏi mỗi 5 phút và khi quay lại app. Khách đang ở màn đặt đơn thấy "Bảng giá vừa cập nhật, cước đã tính lại".
  - **Không dồn tài xế rảnh về một khu**: khu đã được gợi ý cho từ 2 tài xế khác trong 30 phút qua thì gợi ý khu kế tiếp.
  - **Tab Điều phối: khu sắp đông chưa có tài xế rảnh**: khu giờ tới thường có từ 3 đơn (14 ngày qua) mà không có tài xế rảnh nào trong 3 km thì hiện cảnh báo, kèm 3 tài xế rảnh gần nhất và nút Gọi.
  - **So số bản ghi với bản sao lưu cũ**: lần thử bản sao lưu nén hằng tuần (và lệnh `nvc thu-sao-luu-cu`) đếm đơn, khách, tài xế trong bản cũ và dữ liệu đang chạy. Đang chạy ít hơn bản cũ quá 20% (từ 20 bản ghi) thì báo chủ, ghi nhật ký, hiện ở thẻ Sức khoẻ hệ thống: dấu hiệu xoá nhầm hoặc ghi đè. Vừa dọn dữ liệu cũ thì bỏ qua.
  - **Viền khi chọn bằng bàn phím**: ô nhập, ô chọn ở cả ba app có vòng viền rõ khi được chọn; kiểm thử đi qua mọi nút, ô, liên kết ở từng tab quản trị, chế độ sáng và tối.
  - **CI nhanh hơn**: kiểm thử máy chủ chạy hai phần song song (phần API không cần trình duyệt, phần trình duyệt). Chạy tay: `NO_BROWSER=1 node tests/server.js` hoặc `BROWSER_ONLY=1 node tests/server.js`.
- **Bản 2.28.0**:
  - **Lịch sử bảng giá trên máy chủ**: đầu tab Bảng giá ghi bảng giá đang dùng được lưu lúc nào, bởi ai, khác `gia-cuoc.json` ở mục nào. Nút **Quay lại bản trước** (máy chủ giữ 10 lần lưu gần nhất) và **Bỏ, dùng file gia-cuoc.json**. Chỉ tài khoản chủ bấm được; nhật ký ghi lại. Người ngoài đọc bảng giá nhưng không thấy ai lưu.
  - **Lệnh `nvc thu-sao-luu-cu`**: giải nén thử ngay một bản sao lưu nén (chọn ngẫu nhiên), không chờ lịch hằng tuần. `nvc thu-sao-luu-cu het` thử mọi bản; `nvc thu-sao-luu-cu nvc-2026-12-01.db.gz` thử đúng bản đó. Có bản hỏng thì lệnh thoát mã 2.
  - **Đo gợi ý cho tài xế rảnh**: tab Báo cáo › Khu đông khách ghi số lần gợi ý hiện, số lần tài xế bấm Chỉ đường, và số lần tài xế nhận được đơn ở khu đó trong 30 phút.
  - **Bàn phím**: hàng tab trang quản lý dùng ← → Home End để chuyển tab; phím Tab đi thẳng vào nội dung. Thanh dưới app tài xế đi bằng ← →.
  - Sửa độ tương phản các nhãn màu ở trang quản lý (nhãn trạng thái, chữ cảnh báo màu cam ở chế độ tối). Dịch nốt chữ tiếng Anh lúc chưa có dữ liệu và ở thẻ Sức khoẻ hệ thống.
  - Kiểm thử trên GitHub giữ lại trình duyệt đã tải, chạy nhanh hơn vài phút mỗi phần.
- **Bản 2.27.0**:
  - **Sửa bảng giá không cần GitHub**: Bảng giá › Lưu bảng giá › **Lưu lên máy chủ, áp dụng ngay** (chỉ tài khoản chủ). Máy chủ giữ bản này, ghép lên `gia-cuoc.json` (mục nào có trên máy chủ thì dùng của máy chủ), và cả 3 app dùng giá mới khi mở lại. Nhật ký ghi ai lưu và mục nào đổi. Vẫn dán lên GitHub được như cũ nếu muốn lưu lâu dài.
  - **Tiền giảm thuận đường hôm nay**: Tổng quan có thẻ "NVC đã chịu X / mức Y" kèm thanh tiến độ; gần chạm mức (từ 80%) hay đã chạm mức thì ghi rõ. Thẻ Chạy xe không ở tab Báo cáo cũng ghi số hôm nay.
  - **Báo cáo nhắc đơn cũ chưa tải**: có máy chủ mà máy quản trị còn thiếu đơn cũ hơn 60 ngày thì tab Báo cáo ghi "còn thiếu khoảng N đơn cũ", kèm nút **Tải hết đơn cũ** (báo cáo năm, thuế năm mới đủ số).
  - **Gợi ý cho tài xế rảnh**: tài xế bật nhận đơn mà rảnh từ 10 phút (không chạy chuyến, không bật về nhà) thấy khu gần (trong 8 km) hay có đơn giờ này và giờ tới, kèm nút Chỉ đường.
  - **Tìm đơn cũ nhanh hơn**: thêm chỉ mục theo thời gian; tìm một đơn trong 50.000 đơn khoảng 20 ms.
  - **Thử giải nén bản sao lưu cũ mỗi tuần**: máy chủ chọn ngẫu nhiên một file `.db.gz`, giải nén ra file tạm, mở chỉ đọc và chạy `quick_check`. Hỏng thì ghi nhật ký và báo chủ. Kết quả lần gần nhất ở thẻ Sức khoẻ hệ thống (dòng "Bản sao lưu cũ").
  - **Dùng bằng bàn phím**: phím Tab đầu tiên ở cả 3 app tới đường tắt **Bỏ qua tới nội dung chính**. Đóng hộp thoại bằng Esc thì con trỏ trở lại đúng nút đã mở (app khách trước đây bị lạc). Tài xế làm trọn một đơn chỉ bằng bàn phím.
- **Bản 2.26.0**:
  - **Quản trị mở app nhanh hơn**: đồng bộ không tải đơn đã 60 ngày không ai sửa. Tab Đơn hàng có nút **Tìm trong đơn cũ** (tìm theo ô tìm kiếm) và **Tải hết đơn cũ**. Đơn cũ mà có người sửa thì vẫn tự về như thường.
  - **Sao lưu nén**: bản mới nhất để nguyên (kiểm tra, gửi ra ngoài, tải về như cũ). Các bản cũ hơn tự nén thành `.db.gz`, nhỏ đi khoảng 8 lần. `nvc khoi-phuc` nhận cả file `.db.gz`.
  - **Mức tối đa cho giảm thuận đường**: Bảng giá › Tài xế nhận chuyến về nhà › "NVC chịu tối đa mỗi ngày". Chạm mức thì máy chủ ngưng giảm tới hôm sau (giờ VN) và báo chủ một lần. Mức đọc từ `gia-cuoc.json` (mục `veNha.ngayToiDa`), 0 là không giới hạn.
  - **Khu đông khách theo giờ**: tab Báo cáo có bảng các khu lấy hàng/đón khách nhiều đơn nhất 14 ngày qua, chia theo khung giờ, kèm bản đồ đánh số khu.
  - **Lỗi chỉ gặp ở bản cũ tự ẩn**: app gửi số bản khi đồng bộ. Lỗi chỉ gặp ở bản cũ hơn, từ lúc có bản mới không gặp lại, thì thẻ Sức khoẻ tự ẩn và ghi số lỗi đã ẩn.
  - **Tệp lõi nhẹ hơn**: phần hướng dẫn lần đầu tách sang `vc-tour.js`, chỉ tải khi cần.
  - **Kiểm thử**: thêm bài dùng hoàn toàn bằng bàn phím (khách đặt đơn, tài xế nhận đơn, quản trị duyệt hồ sơ). CI chạy 4 phần e2e, 2 phần bảo mật và phần máy chủ song song.
- **Bản 2.25.0**:
  - **Giảm thuận đường cho cả cuốc trả trước**: cuốc trả bằng ví hoặc thẻ cũng được giảm, phần giảm hoàn vào ví NVC của khách. App khách tự cộng ví một lần và ghi "Hoàn giảm cuốc thuận đường" trong lịch sử ví.
  - **Báo khách**: khách nhận thông báo "🏠 Bạn được giảm X" khi tài xế đang về cùng hướng nhận cuốc.
  - **Chi phí giảm thuận đường**: thẻ Chạy xe không (tab Báo cáo) có ô tổng tiền giảm 14 ngày, phần NVC chịu và phần tài xế chịu.
  - **Gợi ý khu đông khách trên đường về**: tài xế đang về nhà mà chưa có cuốc hợp đường thì thấy khu hay có đơn vào giờ này nằm gần đường về, kèm nút Chỉ đường.
  - **Lỗi máy người dùng**: ghi thêm trình duyệt và loại máy. Có nút **Đã sửa** để ẩn lỗi; lỗi gặp lại thì hiện lại với chữ "lặp lại sau khi sửa". Một lỗi gặp 30 lần trong 1 giờ thì chủ nhận thông báo ngay.
  - **Đồng bộ nhanh hơn khi dữ liệu lớn**: máy chủ nén gzip các trả lời lớn. Lần đầu quản trị tải 50.000 đơn giảm từ khoảng 22 MB xuống khoảng 2,3 MB. Khách và tài xế lấy dữ liệu của mình trong 1 lần gọi (trước đây tới 11 lần).
  - **Nén file app trên VPS**: chạy lại `bash /var/www/nvc/server/cai-dat.sh` một lần để nginx nén JS, CSS và dữ liệu khi gửi. Trang app khách tải lần đầu khoảng 140 KB thay vì 380 KB. Script tự kiểm tra cấu hình nginx, lỗi thì trả lại như cũ.
  - **Trợ năng**: sửa độ tương phản chữ trên thẻ Sức khoẻ và nhãn giấy tờ ở chế độ tối. Các bảng cuộn ngang dùng được bằng bàn phím.
- **Bản 2.24.0**:
  - **Nhắc giờ về nhà**: tài xế đã hẹn giờ tự bật "về nhà" (ví dụ 17:00) thì đúng giờ máy chủ gửi thông báo "🏠 Tới giờ về nhà". Mở app là chế độ tự bật, kể cả khi trước đó đã tắt app.
  - **Tài xế xem km chạy không**: tab Tiền có dòng km chạy không 7 ngày qua, so ngày có và không bật về nhà.
  - **Giảm cuốc thuận đường** (mặc định tắt): Cấu hình › Tài xế nhận chuyến về nhà › "Giảm cho khách cuốc thuận đường (%)". Tài xế đang về nhà nhận cuốc cùng đường thì khách được giảm (tối đa theo "Giảm tối đa mỗi cuốc"). Chỉ áp dụng cuốc trả tiền mặt, vì cuốc trả trước thì phải hoàn tiền. Mặc định NVC chịu phần giảm. Muốn tài xế chịu một phần thì đặt "Tài xế chịu (%)". Hoá đơn có dòng "🏠 Giảm cuốc thuận đường".
  - **Lỗi trên máy người dùng**: app tự gửi lỗi JavaScript về máy chủ (mỗi lần mở trang tối đa 5 lỗi, mỗi máy tối đa 30 lần/giờ). Thẻ Sức khoẻ hệ thống hiện số lỗi 24 giờ qua và các lỗi gặp nhiều nhất.
  - **Báo đăng nhập ngoài giờ**: nhân viên (không phải chủ) đăng nhập lúc 0–5 giờ sáng thì chủ nhận thông báo. Đổi khung giờ hoặc tắt ở tab Bảo mật.
  - **Nhật ký**: bấm "Tải CSV" giờ được ghi vào nhật ký (trước đây bị sót).
  - **Bài thử tốc độ**: đo từng tab với dữ liệu lớn và đếm số lần đọc kho, để lỗi kiểu tab Cuốc mới 14 giây không quay lại. Ảnh mẫu giao diện có thêm thẻ về nhà (sáng, tối, điện thoại nhỏ), thẻ Sức khoẻ và thẻ Chạy xe không.

## Phân quyền trên máy chủ

| Ai | Thấy | Sửa được |
|---|---|---|
| Khách | Hồ sơ, đơn, yêu cầu hỗ trợ của mình; mã khuyến mãi; thông tin công khai của tài xế | Hồ sơ, đơn, yêu cầu hỗ trợ của mình |
| Tài xế | Hồ sơ đầy đủ của mình; đơn của mình; đơn đang chờ nhận; thông tin công khai của tài xế khác | Hồ sơ của mình (trừ số điện thoại, xe, khoá, chủ xe); đơn của mình; nhận đơn đang chờ |
| Quản trị | Mọi thứ | Mọi thứ |

Thêm vài quy tắc riêng:
- Hai tài xế bấm nhận cùng một đơn thì người bấm trước được nhận. Đơn biến mất khỏi máy người còn lại.
- Tài xế không tự xác nhận được khoản trả nợ, không tự mở khoá ảnh khuôn mặt đang chờ duyệt.
- Khách không thấy tài khoản ngân hàng, giấy tờ, ảnh khuôn mặt, đối soát của tài xế.

## Lệnh hay dùng (trên VPS)

| Việc | Lệnh |
|---|---|
| Xem máy chủ có chạy không | `systemctl status nvc` |
| Xem nhật ký (cả mã OTP) | `journalctl -u nvc -f` (thoát: Ctrl+C) |
| Khởi động lại | `systemctl restart nvc` |
| Đặt lại mật khẩu quản trị (đăng xuất mọi máy của tài khoản đó) | `nvc quan-tri chu chu` |
| Thêm nhân viên (kế toán `kt`, chăm sóc khách `cs`, điều phối `dp`) | `nvc quan-tri lan kt` |
| Khoá tài khoản nhân viên | `nvc khoa-quan-tri lan` |
| Danh sách tài khoản quản trị | `nvc ds-quan-tri` |
| Tắt mã 2 lớp cho người mất điện thoại | `nvc tat-2-lop lan` |
| Bật / tắt chế độ bảo trì | `nvc bao-tri bat "Lời nhắn"` · `nvc bao-tri tat` |
| Xem nhanh tình trạng: bản app, chứng chỉ, sao lưu, lịch tự chạy, ổ đĩa, máy đang kết nối | `nvc kiem-tra` |
| Sao lưu ngay | `nvc sao-luu` |
| Gửi bản sao lưu ra ngoài VPS ngay | `bash /var/www/nvc/server/nvc-offsite.sh` |
| Gia hạn chứng chỉ HTTPS | `certbot renew && systemctl reload nginx` |
| Xem các bản sao lưu | `ls -lh /var/lib/nvc/sao-luu` |

### Khôi phục từ bản sao lưu

```
systemctl stop nvc
cp /var/lib/nvc/sao-luu/nvc-2026-12-20.db /var/lib/nvc/nvc.db
rm -f /var/lib/nvc/nvc.db-wal /var/lib/nvc/nvc.db-shm
chown nvc:nvc /var/lib/nvc/nvc.db
systemctl start nvc
```

Nên tải bản sao lưu về máy tính định kỳ, phòng khi VPS hỏng:

```
scp root@<địa chỉ VPS>:/var/lib/nvc/sao-luu/*.db .
```

### Sao lưu ra ngoài VPS (Google Drive…)

Bản sao lưu hằng ngày nằm trên chính VPS: VPS hỏng ổ hoặc bị xoá là mất cả bản sao lưu. Cài thêm một lần để mỗi đêm (3:17) VPS tự mã hoá bản sao lưu mới nhất bằng mật khẩu riêng rồi gửi lên Google Drive (hoặc OneDrive, Dropbox, S3…). Nơi lưu chỉ thấy file đã mã hoá, không đọc được dữ liệu khách.

1. Cài rclone trên VPS:
   ```
   curl https://rclone.org/install.sh | bash
   ```
2. Tạo nơi lưu tên `gdrive`:
   ```
   rclone config
   ```
   Chọn `n` (tạo mới), đặt tên `gdrive`, loại `drive` (Google Drive), để trống client_id và client_secret, scope chọn `1` (toàn quyền) hoặc `3` (chỉ file rclone tạo). Tới câu "Use web browser to automatically authenticate?" chọn `n`: rclone in ra một lệnh `rclone authorize "drive" "…"`. Chạy lệnh đó trên máy tính có trình duyệt (cài rclone cho Windows/Mac từ rclone.org), đăng nhập Google, chép đoạn mã nhận được dán lại vào VPS. Kiểm tra: `rclone lsd gdrive:`
3. Thêm vào `/etc/nvc/nvc.env`:
   ```
   NVC_RCLONE=gdrive:nvc-sao-luu
   NVC_OFFSITE_PW='mot-mat-khau-rieng-that-dai'
   NVC_OFFSITE_DAYS=30
   ```
   Mật khẩu từ 8 ký tự, khác mật khẩu quản trị. **Ghi lại và cất kỹ**: mất mật khẩu là không mở được các file trên Google Drive. `NVC_OFFSITE_DAYS`: giữ bao nhiêu ngày trên nơi lưu (mặc định 30), file cũ hơn tự xoá.
4. Chạy thử:
   ```
   bash /var/www/nvc/server/nvc-offsite.sh
   ```
   Thấy `✓ Đã gửi nvc-….db.nvc … lên gdrive:nvc-sao-luu` là xong. Lần đầu chạy được, script tự cài lịch chạy mỗi đêm (`/etc/cron.d/nvc-offsite`).

Trang quản lý › Tổng quan › Dung lượng máy chủ hiện dòng "☁️ Sao lưu ra ngoài VPS" với lần gửi gần nhất. Gửi lỗi hoặc quá 2 ngày chưa gửi được thì chủ nhận thông báo mỗi ngày một lần. Nhật ký trên VPS: `journalctl -t nvc-offsite`.

**Thử khôi phục hằng tháng** (từ bản 2.23.0): ngày 1 mỗi tháng lúc 4:47, script tự tải bản mới nhất từ Google Drive về, giải mã, mở thử và so số đơn, khách, tài xế với dữ liệu đang chạy. Kết quả hiện ở dòng "Thử khôi phục bản ngoài VPS" (Tổng quan › Dung lượng máy chủ, và thẻ Sức khoẻ hệ thống). Không khôi phục được hoặc thiếu dữ liệu nhiều thì chủ nhận thông báo. Thử ngay bằng tay:
```
bash /var/www/nvc/server/nvc-offsite.sh thu
```
Đã cài bản 2.22.0 rồi thì chạy lệnh gửi một lần (`bash /var/www/nvc/server/nvc-offsite.sh`) để lịch được thêm dòng thử khôi phục.

Lấy lại từ Google Drive khi cần (trên VPS mới hoặc máy tính có Node.js):
```
rclone copy gdrive:nvc-sao-luu/nvc-2026-12-20.db.nvc .
node /var/www/nvc/server/nvc-giai-ma.js nvc-2026-12-20.db.nvc nvc-2026-12-20.db
nvc khoi-phuc nvc-2026-12-20.db
```

### Trợ lý đón khách mới

Khách mở app lần đầu, chưa có tài khoản, thấy màn hình chào (`vc-chao.js`) thay cho phần hướng dẫn cũ.

- **Đi lại, Giao hàng**: trợ lý hỏi từng mục, app tính và báo giá. Khách chưa có tài khoản được hỏi thêm: đi ngay hay hẹn giờ, chở bằng xe gì. Ảnh hàng hoá vẫn bắt buộc.
- **Đặt đồ ăn**: trợ lý hỏi món và nơi giao, rồi mở các quán có món đó. Khách tự chọn món, app tính tiền món và phí giao.
- **Làm tài xế**: mở trang đăng ký tài xế đang có.
- **Đăng ký sau cùng**: khách đồng ý đặt thì app mới hỏi số điện thoại, mã và họ tên. Chuyến, đơn hàng, món đã chọn giữ nguyên. Khách xác nhận thêm lần nữa thì mới tạo đơn.
- App không tự bật mic và không tự đọc câu chào, vì điện thoại chỉ cho phép sau khi khách bấm.
- Khách đã có tài khoản, đã chọn "Đặt xe gõ chữ", hoặc mở app từ đường dẫn tới một đơn hay một dịch vụ thì không thấy màn hình này. Khách đang có chuyến thì app mở chuyến đó trước.
- Khách chưa đăng ký luôn dùng bản giọng nói miễn phí, không dùng cuộc trò chuyện OpenAI. Câu khó gửi cho Claude hoặc Groq: tối đa 10 lần mỗi máy mỗi ngày, tính chung vào ngân sách ngày. Đổi số này ở Trang quản lý › Chi phí AI. Mỗi địa chỉ mạng tối đa 200 lần một ngày, để không ai đổi mã máy mà gọi mãi. Hết lượt thì khách vẫn đặt được bằng trợ lý nội bộ hoặc đặt tay.
- Máy chủ chỉ giữ mã máy đã băm trong ngày, qua ngày mới thì gộp lại thành một dòng "Khách chưa đăng ký".

### Đặt bằng giọng nói miễn phí

Không cần cài gì, không mất phí theo cuộc. App dùng phần nghe và đọc tiếng Việt có sẵn của trình duyệt, tự hiểu câu theo quy tắc trong `vc-noi.js`.

- Làm được: đặt xe đi lại (đi ngay hoặc hẹn giờ một chiều) và giao hàng. Cứu hộ, đồ ăn, xe đi nhiều ngày thì app mở màn hình đặt thông thường.
- Tốt nhất trên Chrome Android. iPhone lúc được lúc không; mở trong Zalo, Facebook thường không nghe được. Khi đó app mời khách gõ chữ hoặc dùng nút mic trên bàn phím.
- Trình duyệt có thể gửi giọng nói qua dịch vụ của Google hoặc Apple để chuyển thành chữ. NVC không ghi âm.
- Đơn chỉ tạo khi khách nghe đủ phiếu và giá rồi nói đồng ý rõ ràng, hoặc bấm nút vàng.
- Bật khoá OpenAI ở mục dưới thì khách tự chuyển sang trợ lý AI có tính phí. Tắt hoặc xoá khoá thì quay về bản miễn phí.

### Claude hiểu câu khó

Bổ sung cho bản giọng nói miễn phí. App tự hiểu câu dễ. Câu nào app không hiểu, hoặc không tìm ra nơi khách nói, thì máy chủ gửi phần chữ cho Claude Haiku 5.5 đọc giúp. Bật một lần:

1. Vào https://platform.claude.com, tạo tài khoản, nạp tiền ở mục Billing. Gói Claude Pro không dùng được cho việc này. Nên đặt hạn mức chi mỗi tháng.
2. Mục API keys › Create key. Chép khoá bắt đầu bằng `sk-ant-`.
3. Trang quản lý › Chi phí AI › thẻ **Claude hiểu câu khó**: dán khoá, chọn số câu tối đa mỗi ngày, bấm **Lưu và thử**. Thấy "Claude nhận khoá, sẵn sàng" là xong; trong khoảng 2 phút máy khách bắt đầu dùng.

Thay cho bước 3 có thể đặt `NVC_CLAUDE_KEY=sk-ant-...` trong `/etc/nvc/nvc.env` rồi `systemctl restart nvc`.
- Claude chỉ giúp điền phiếu. Giá do app tính. Claude không có cách nào báo "khách đồng ý": khách vẫn phải tự nói đồng ý hoặc bấm nút vàng.
- Khoá chỉ nằm trên máy chủ. Số điện thoại trong câu bị che trước khi gửi. Máy chủ không lưu câu khách nói. Khách được báo và phải đồng ý trước lần dùng đầu tiên.
- Claude trả lời chậm quá 4,5 giây, lỗi, hết tiền, hết lượt: máy chủ thử nhà kế tiếp, không còn nhà nào thì app tự làm như bản miễn phí. Chủ nhận thông báo khi đổi.
- Mỗi khách tối đa 30 câu trong 10 phút, cộng giới hạn ở mục "Chi phí và giới hạn AI".
- Đang bật trợ lý OpenAI ở mục dưới thì phần này không dùng tới.

### Chi phí và giới hạn AI

Trang quản lý › **Chi phí AI**, chỉ chủ thấy. Mọi giới hạn do máy chủ chặn (`server/nvc-ql.js`), app khách không vượt được.

- Mặc định: 15 lần gọi mỗi phiên đặt xe, 100 lần mỗi tài khoản mỗi ngày, ngân sách 1 đô la mỗi ngày cho OpenAI và Claude cộng lại. Phiên mới bắt đầu khi khách đặt xong đơn, hoặc nghỉ 30 phút.
- Dùng 80% ngân sách thì chủ nhận thông báo. Hết ngân sách thì máy chủ ngừng gọi AI trả tiền, cuộc trò chuyện OpenAI đang chạy cũng bị ngắt (kiểm tra mỗi 30 giây nên có thể lố vài xu).
- Thứ tự: OpenAI, Claude, Groq (đổi được), rồi tới trợ lý nội bộ dùng câu có sẵn, rồi đặt thủ công. Mỗi lần đổi chủ nhận thông báo. Phiếu của khách nằm trên máy khách nên không mất khi đổi.
- Sang ngày mới hoặc tăng ngân sách thì tự về AI chính. Bỏ dấu tích thì phải bấm **Dùng lại AI chính ngay**.
- Số tiền là ước tính theo bảng giá. Số đúng xem ở tài khoản từng nhà cung cấp, nên vẫn đặt hạn mức chi ở đó.
- Khách hỏi chuyện ngoài dịch vụ thì nhận một câu cố định. Phí huỷ, thu hộ, hàng cấm, cách đặt, tình trạng chuyến được trả lời bằng câu có sẵn, không gọi AI.

AI miễn phí Groq, bật một lần:

1. Vào https://console.groq.com, tạo tài khoản, để ở gói **Free**, không gắn thẻ. Đọc và chấp nhận điều khoản của Groq. Trong Data Controls bật **Zero Data Retention**.
2. Mục API Keys › Create API Key. Chép khoá bắt đầu bằng `gsk_`.
3. Trang quản lý › Chi phí AI › thẻ **AI miễn phí (Groq)**: dán khoá, bấm **Lưu và thử**. Hoặc đặt `NVC_GROQ_KEY=gsk_...` trong `/etc/nvc/nvc.env`.

Hạn mức gói Free do Groq đặt và có thể đổi; xem ở mục Limits trong tài khoản Groq rồi chỉnh "Tối đa bao nhiêu câu mỗi ngày". Khách phải đồng ý lại một lần trước khi câu nói được gửi tới Groq.

### Trợ lý NVC68 AI (đặt xe bằng giọng nói)

Trợ lý dùng OpenAI Realtime API, tính tiền theo lượng nói. Bật một lần:

1. Vào https://platform.openai.com, tạo tài khoản, nạp tiền ở mục Billing. Nên đặt hạn mức chi mỗi tháng ở mục Limits.
2. Mục API keys › Create new secret key. Chép khoá bắt đầu bằng `sk-`.
3. Trang quản lý › Chi phí AI › thẻ **Trợ lý NVC68 AI**: dán khoá, chọn loại trợ lý, số cuộc tối đa mỗi ngày, bấm **Lưu và thử**. Thấy "OpenAI nhận khoá, trợ lý sẵn sàng" là xong; trong khoảng 2 phút máy khách tự hiện nút TRÒ CHUYỆN AI.

Thay cho bước 3 có thể đặt trong `/etc/nvc/nvc.env` rồi `systemctl restart nvc`:
```
NVC_AI_KEY=sk-...
NVC_AI_MODEL=gpt-realtime-2.1-mini
```
- Khoá chỉ nằm trên máy chủ. Điện thoại khách không nhận được khoá. Máy chủ quyết định lời dặn và những việc trợ lý được làm.
- Trợ lý chỉ điền vào phiếu đặt xe có sẵn. Giá, km, điều kiện thu hộ, ảnh hàng, một khách một chuyến đều do app kiểm tra như đặt tay. Đơn chỉ tạo sau khi khách nghe báo giá và nói đồng ý, hoặc bấm nút vàng.
- Mic chỉ bật khi khách bấm. Im 30 giây thì tự ngắt. NVC không ghi âm.
- Mỗi khách: một cuộc một lúc, tối đa 6 cuộc trong 10 phút, cộng giới hạn ở mục "Chi phí và giới hạn AI". Một cuộc tính là một lần gọi.
- Chi phí ước tính của từng cuộc và từng đơn xem ở thẻ này; số đúng ở tài khoản OpenAI. Khoá hỏng hoặc hết tiền thì chủ nhận thông báo, khách tự chuyển sang bản giọng nói miễn phí, phiếu còn nguyên.
- Trang phải chạy HTTPS thì trình duyệt mới cho dùng mic.

### Tạm tắt máy chủ

```
systemctl stop nvc
```

Các máy đã chuyển sang dữ liệu thật vẫn mở được app. Thay đổi nằm chờ trên máy, bật máy chủ lại thì tự gửi lên.

## Chưa làm, để các đợt sau

- Ảnh (lấy hàng, giao hàng, khuôn mặt) vẫn chỉ nằm trên máy chụp. Quản trị chưa xem được ảnh chụp ở máy tài xế.
- Trang theo dõi đơn cho người nhận (`track.html`) mở trên máy khác vẫn dùng thông tin gói trong link, chưa cập nhật trực tiếp.
- Tiền (giá cước, hoa hồng, công nợ, hoàn tiền) vẫn do app tính. Máy chủ mới kiểm tra ai được sửa gì, chưa tự tính lại tiền.
- SMS OTP, bản đồ, PayOS, gọi ẩn số, eKYC: giai đoạn 3. Thông báo đẩy mới có cho tài xế (đơn mới); khách chưa có.
