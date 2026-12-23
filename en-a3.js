// NVC – từ điển tiếng Anh cho trang quản trị (phần 3): câu lúc chưa có dữ liệu, chi tiết thẻ Sức khoẻ hệ thống khi có chỗ cần sửa. Tải sau en-a.js, en-a2.js.
(function(){if(!window.VCEN)return;
const ag=x=>String(x).replace(/^(\d+) phút trước$/,'$1 min ago').replace(/^(\d+) giờ trước$/,'$1 h ago').replace(/^(\d+) ngày trước$/,'$1 days ago').replace(/^chưa có$/,'none yet'),
  du=x=>String(x).replace(/(\d+) ngày/,'$1 days').replace(/(\d+) giờ/,'$1 h').replace(/(\d+) phút/,'$1 min');
Object.assign(VCEN.D,{"Chưa có đơn nào trong 7 ngày.":"No orders in the last 7 days.","Chưa có đánh giá":"No ratings yet","Chưa có tài xế nào báo lý do.":"No driver has given a reason yet.","Chưa có khách nào chọn tài xế.":"No customer has chosen a driver yet.",
 "Không có đơn nào.":"No orders.","Không có đơn chờ lâu.":"No long-waiting orders.","Tốt":"Good","Tuần này chưa có chuyến nào xong.":"No trips completed this week.","Chưa có khách nào đăng ký.":"No customers have signed up yet.",
 "Chưa có đơn hoàn thành trong 30 ngày.":"No completed orders in 30 days.","Chưa có đơn.":"No orders yet.","Chưa có.":"None yet.","biên – sau khi trả tài xế":"margin – after paying drivers","Chưa có đơn trong 4 tuần qua.":"No orders in the last 4 weeks.","Chưa có dữ liệu":"No data yet",
 "Bản đồ nhu cầu theo thứ và giờ. Chưa có đơn trong 4 tuần qua":"Demand map by weekday and hour. No orders in the last 4 weeks",
 "Tổng quan › Dung lượng máy chủ › Tải bản sao lưu":"Overview › Server storage › Download backup","Nâng dung lượng VPS hoặc xoá bớt file không dùng":"Upgrade the VPS disk or delete unused files",
 "Tab Bảo mật › Bắt buộc mọi nhân viên dùng mã 2 lớp":"Security tab › Require two-step codes for all staff",
 "💡 Gợi ý cho tài xế rảnh (14 ngày): hiện":"💡 Suggestions to idle drivers (14 days): shown","lần, tài xế bấm Chỉ đường":"times, drivers tapped Directions","💡 Gợi ý cho tài xế rảnh (14 ngày): chưa hiện lần nào.":"💡 Suggestions to idle drivers (14 days): not shown yet."});
VCEN.P.unshift([/^lần \((\d+)%\), nhận được đơn ở khu đó trong 30 phút$/,'times ($1%), got an order in that area within 30 min'],[/^lần \((\d+)%\)\.( Ít khi giúp có đơn: nên xem lại\.)?$/,(m,a,b)=>`times (${a}%).${b?' Rarely leads to orders: worth reviewing.':''}`]);
VCEN.P.unshift([/^Tất cả: (\d+) đơn$/,'All: $1 orders'],
 [/^Chưa có chuyến nào được giảm\. Khách đi từ (\d+) chuyến với tài xế yêu thích được giảm (.+)\.$/,'No trips discounted yet. Customers get $2 off after $1 trips with a favourite driver.'],
 [/^còn (\d+) ngày \((.+)\)$/,'$1 days left ($2)'],[/^Trên VPS: (.+)$/,'On the VPS: $1'],
 [/^bản mới nhất (.+?)(, đọc được|, bị hỏng)?$/,(m,a,b)=>`latest copy ${ag(a)}${b===', đọc được'?', readable':b?', broken':''}`],[/^gần nhất (.+)$/,(m,a)=>'last '+ag(a)],
 [/^lỗi (.+? trước): (.*)$/,(m,a,b)=>`error ${ag(a)}: ${b}`],[/^(\d+ (?:phút|giờ|ngày) trước): (.*)$/,(m,a,b)=>`${ag(a)}: ${b}`],
 [/^còn trống (.+) \((\d+)%\)$/,'$1 free ($2%)'],[/^(\d+) máy: (.+)$/,'$1 devices: $2'],[/^(\d+)\/(\d+) chưa bật: (.+)$/,'$1/$2 not enabled: $3'],
 [/^([\w.-]+(?:, [\w.-]+)*) \((\d+) ngày\)$/,'$1 ($2 days)'],[/^Tự khoá sau (\d+) ngày, hoặc khoá ngay: (.+) <tên>$/,'Auto-locked after $1 days, or lock now: $2 <name>'],
 [/^(.*)· (\d+) lần · bản (\S+)(.*)$/,'$1· $2 times · version $3$4'],[/^chạy liên tục (.+)$/,(m,a)=>'running for '+du(a)],
 [/^(.+? trước) giải nén thử (\S+): đọc được, (\d+) đơn · có (\d+) bản nén$/,(m,a,n,k,c)=>`${ag(a)} test-unpacked ${n}: readable, ${k} orders · ${c} compressed copies`],[/^(.+? trước) giải nén thử (\S+):$/,(m,a,n)=>`${ag(a)} test-unpacked ${n}:`])})();
