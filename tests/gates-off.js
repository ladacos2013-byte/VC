// Kiểm thử chung: tắt xác thực khuôn mặt và khoá nhận đơn vì nợ (gia-cuoc.json › xacThuc, taiKhoan) để các mục cũ
// không phải chụp ảnh hay trả nợ trước khi nhận đơn. Mục 23 tự bật lại để thử riêng các tính năng này.
// Trang đóng giữa lúc đang tải bảng giá thì bỏ qua yêu cầu đó; lỗi khác vẫn báo như thường.
const closed=e=>/Request context disposed|Target (page, context or browser|closed)|has been closed/i.test(String(e&&e.message||e));
// App mở ra hai ô địa chỉ trống. Các mục cũ cần có sẵn địa chỉ để xem giá nên điền hộ ở đây; mục 59 đặt vc_test_trong để thử ô trống thật.
const dia=()=>addEventListener('DOMContentLoaded',()=>{try{if(localStorage.getItem('vc_test_trong'))return}catch(e){return}for(const [i,v] of [['from','Chợ Bến Thành, Quận 1'],['to','Landmark 81, Bình Thạnh']]){const e=document.getElementById(i);if(e&&e.getAttribute('list')==='places'&&!e.value){e.value=v;e.dispatchEvent(new Event('input'))}}});
module.exports=async ctx=>{await ctx.addInitScript(dia);return ctx.route(/gia-cuoc\.json/,async r=>{try{const res=await r.fetch();let j;try{j=await res.json()}catch(e){if(closed(e))throw e;return await r.fulfill({response:res})}
  j.xacThuc={...(j.xacThuc||{}),bat:0};j.taiKhoan={...(j.taiKhoan||{}),hanMuc:0,khoaQuaNgay:0};await r.fulfill({response:res,json:j})}catch(e){if(!closed(e))throw e}});};
