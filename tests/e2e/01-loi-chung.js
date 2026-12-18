// Mục 1. Lõi dùng chung
// Chạy qua tests/e2e.js (ONLY=1 để chạy riêng mục này).
module.exports=async({b,nc,page,phone,ok,see,until,shot,seed,T,U,SH,ERR})=>{
  console.log('1. Lõi dùng chung');
  {const ctx=await nc(phone),p=await page(ctx,'index.html');await p.evaluate(seed);
   const r=await p.evaluate(()=>{const o=VC.orders(),c=VC.pickCfg();return {cfg:c,rv:VC.pickRv('D10',o),share3:VC.pickShare(o.find(x=>x.id==='VC400003')),share6:VC.pickShare(o.find(x=>x.id==='VC400006')),disc:VC.pickDiscFor('0909123456','D10',o),hold:VC.pickHoldMin(Date.now()+10*3600e3),clash:VC.pickClash(o).length}});
   ok(r.cfg.phi===500000&&r.cfg.giuPhut===15&&r.cfg.mocSao===4.8&&r.cfg.quenSoChuyen===3,'cấu hình chonTaiXe tải từ gia-cuoc.json',r.cfg);
   ok(r.rv.n===2&&r.rv.txt==='3,5'&&!r.rv.hi,'điểm khách chọn riêng: 2 đánh giá ★ 3,5, chưa có huy hiệu',r.rv);
   ok(r.share3===350000,'hoa hồng riêng 30%: tài xế hưởng 350.000 đ',r.share3);
   ok(r.share6===350000,'ưu đãi khách quen: tài xế vẫn hưởng trên phí đầy đủ',r.share6);
   ok(r.disc===200000,'khách đi 5 chuyến với tài xế yêu thích được giảm 200.000 đ',r.disc);
   ok(r.hold>=7*60,'chuyến đặt trước: giữ đơn tới trước giờ đón 2 tiếng',r.hold);
   ok(r.clash===1,'phát hiện trùng lịch của Khoa',r.clash);
   const r2=await p.evaluate(()=>{const o=VC.orders();o.find(x=>x.id==='VC400002').want='D10';o.find(x=>x.id==='VC400002').rate.star=5;
     const L=[...o,...[5,5,5].map((s,i)=>({...o[2],id:'X'+i,rate:{star:s}}))];return VC.pickRv('D10',L)}); 
   ok(r2.n===6&&r2.txt==='4,5','điểm trung bình 6 đánh giá (5,2,5,5,5,5) = 4,5',r2);
   await ctx.close()}

};
