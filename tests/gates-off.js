// Kiểm thử chung: tắt xác thực khuôn mặt và khoá nhận đơn vì nợ (gia-cuoc.json › xacThuc, taiKhoan) để các mục cũ
// không phải chụp ảnh hay trả nợ trước khi nhận đơn. Mục 23 tự bật lại để thử riêng các tính năng này.
module.exports=ctx=>ctx.route(/gia-cuoc\.json/,async r=>{const res=await r.fetch();let j;try{j=await res.json()}catch(e){return r.fulfill({response:res})}
  j.xacThuc={...(j.xacThuc||{}),bat:0};j.taiKhoan={...(j.taiKhoan||{}),hanMuc:0,khoaQuaNgay:0};return r.fulfill({response:res,json:j})});
