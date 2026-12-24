// NVC – "Có gì mới": thay đổi của từng bản, viết cho khách (k), tài xế (d), nhân viên quản lý (a). Mỗi bản mới thêm một dòng lên đầu L (kiểm thử mục 35 nhắc nếu quên).
(function(){if(!window.VC||VC.moi)return;
const L=[
 {v:'2.42.0',t:'12/2026',k:['Lưu người nhận và mẫu hàng, nhắc lại ghi chú cũ của địa chỉ','Đổi điểm giao khi đang chạy, đổi người nhận ngay trong app','Chia tiền chuyến với bạn bè, gợi ý giờ rẻ hơn'],d:['Khách xin đổi điểm giao: xem trước số tiền rồi đồng ý hoặc từ chối'],a:[]},
 {v:'2.41.0',t:'12/2026',k:['Biết tài xế giao cho ai khi người nhận vắng mặt, kèm ảnh'],d:['Lọc đơn theo tiền, khoảng cách, loại đơn','Ghi chú địa chỉ khó tìm, báo đường ngập và cấm','Nút lớn khi đeo găng (tab Tôi)'],a:['Xem ghi chú địa chỉ và báo đường của tài xế ở tab Điều phối']},
 {v:'2.40.0',t:'12/2026',k:['Đơn xong quá 24 giờ, app tài xế che số điện thoại người gửi và người nhận'],d:['So thu nhập tuần này với tuần trước, dự kiến cả tuần','Xem hồ sơ còn thiếu gì'],a:['Khoá sổ tháng, mục tiêu doanh thu, tuổi nợ doanh nghiệp','Âm báo đơn chờ lâu, sổ giao ca']},
 {v:'2.39.0',t:'12/2026',k:['Xem và đăng xuất các máy đang đăng nhập, báo khi tài khoản vào từ máy mới'],d:['Xem và đăng xuất các máy đang đăng nhập, báo khi tài khoản vào từ máy mới'],a:['Tải tệp lớn hoặc bản sao lưu phải nhập lại mật khẩu','Che số điện thoại trong tệp nhân viên tải (chủ bật)','Báo khi máy chủ chậm, đoán ngày ổ đĩa đầy']},
 {v:'2.38.0',t:'12/2026',k:['Tổng quan cửa hàng: tỉ lệ giao thành công theo khu, người nhận hay từ chối','Nhắc đối chiếu biển số và ảnh khi tài xế tới','Trang Có gì mới'],d:['Trang Có gì mới'],a:['Máy chủ tự kiểm tra mỗi sáng, có lỗi thì báo chủ','Tự thử khôi phục sao lưu khi cấu trúc dữ liệu đổi']},
 {v:'2.37.0',t:'12/2026',k:['Gửi link NVC có ảnh và mô tả'],d:['Sổ chi phí ở tab Tiền: ghi xăng, sửa xe để biết còn lại bao nhiêu'],a:['Ghi chú nội bộ cho đơn, khách, tài xế, khiếu nại','Giao khiếu nại cho nhân viên kèm hạn, câu trả lời mẫu','Gợi ý 3 tài xế kèm lý do ở tab Điều phối']},
 {v:'2.36.0',t:'12/2026',k:['Giữ đơn nhập dở 24 giờ','Đổi chiều lấy và giao, đọc địa chỉ bằng giọng nói','Lọc lịch sử đơn, tải CSV'],d:['Chọn Google Maps, Waze hoặc Apple Maps để chỉ đường','Tạm nghỉ 15, 30, 60 phút','Nhắc khi đơn thu hộ lớn'],a:[]},
 {v:'2.35.0',t:'12/2026',k:[],d:[],a:['Bản mới được thử trước khi thay bản đang chạy','Đối chiếu sao kê ngân hàng với khoản tài xế nộp']}];
const key=r=>'vc_moi_'+r,seen=r=>{try{return localStorage.getItem(key(r))}catch(e){return ''}},esc=VC.esc;
// Thẻ gập, có chữ "Mới" tới khi mở xem
function card(r){const A=L.filter(x=>x[r].length);return `<details class="card" data-moi="${r}"><summary style="cursor:pointer;font-weight:700">🆕 <span>Có gì mới</span>${seen(r)===A[0].v?'':' <span class="pill" style="background:#0b5cad;color:#fff">Mới</span>'}</summary>${A.map(x=>`<h3 style="font-size:15px;margin:12px 0 4px">Bản ${x.v} · ${x.t}</h3><ul style="margin:0;padding-left:20px">${x[r].map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`).join('')}</details>`}
document.addEventListener('toggle',e=>{const r=e.target.dataset&&e.target.dataset.moi;if(!r||!e.target.open)return;try{localStorage.setItem(key(r),L.find(x=>x[r].length).v)}catch(x){}const p=e.target.querySelector('summary .pill');if(p)p.remove()},true);
VC.moi={L,card};
})();
