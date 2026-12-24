// Kiểm thử chung: tắt xác thực khuôn mặt và khoá nhận đơn vì nợ (gia-cuoc.json › xacThuc, taiKhoan) để các mục cũ
// không phải chụp ảnh hay trả nợ trước khi nhận đơn. Mục 23 tự bật lại để thử riêng các tính năng này.
// Trang đóng giữa lúc đang tải bảng giá thì bỏ qua yêu cầu đó; lỗi khác vẫn báo như thường.
const closed=e=>/Request context disposed|Target (page, context or browser|closed)|has been closed/i.test(String(e&&e.message||e));
module.exports=ctx=>ctx.route(/gia-cuoc\.json/,async r=>{try{const res=await r.fetch();let j;try{j=await res.json()}catch(e){if(closed(e))throw e;return await r.fulfill({response:res})}
  j.xacThuc={...(j.xacThuc||{}),bat:0};j.taiKhoan={...(j.taiKhoan||{}),hanMuc:0,khoaQuaNgay:0};await r.fulfill({response:res,json:j})}catch(e){if(!closed(e))throw e}});
