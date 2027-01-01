// Mục 82: thẻ đơn ở tab Đơn hàng. Chữ trạng thái dài (đặt lịch đón) không được ép địa chỉ thành mỗi chữ một hàng
module.exports=async T=>{const {nc,page,ok,until,SH}=T;console.log('82. Thẻ đơn hàng: địa chỉ dài');const ph='0909123482';
  const x=await nc({viewport:{width:390,height:844}}),c=await page(x,'index.html');
  await c.evaluate(ph=>{const Z=VC.users();Z[ph]={ph,n:'Khách',t:Date.now(),ref:'VC1',saved:[],pays:{wallet:0,links:[],cards:[],def:'Tiền mặt',tx:[]},vouchers:[],inbox:[],chat:[]};localStorage.vc_users=JSON.stringify(Z);localStorage.setItem(VC.K.sess,JSON.stringify(ph));
    const n=Date.now(),A='Chung cư Golden Link Lê Văn Thiêm, Phường Nhân Chính, Quận Thanh Xuân, Thành phố Hà Nội',B='Cảng hàng không quốc tế Nội Bài, Xã Phú Minh, Huyện Sóc Sơn, Thành phố Hà Nội',b={uid:ph,sn:'Khách',sp:ph,kind:'ride',vid:'c5',veh:'Ô tô 5 chỗ',km:31,lines:[],pay:'Tiền mặt',manual:true,from:B,to:A,drops:[A],what:'',rcv:[{}],total:389000,sub:389000},D={dId:'D1',drv:['Minh','59','0901000001','D1']};
    VC.saveOrders([{...b,id:'TD1',t:n-36e5,s:0,ts:[n-36e5],at:n+5*36e5,eta:n+6*36e5},{...b,...D,id:'TD2',t:n,s:1,arr:n,ts:[n,n],eta:n+36e5},{...b,...D,id:'TD3',t:n-9e6,s:4,ts:[n-9e6,n-8e6,n-7e6,n-6e6,n-5e6]},...VC.orders()])},ph);
  await c.reload();await until(c,()=>!!(window.VC&&VC.gv&&VC.kh));
  for(const w of [320,360,390,430]){await c.setViewportSize({width:w,height:844});const R=[];for(const s of ['run','his']){await c.evaluate(()=>show('vOrders'));await c.click(`#oSeg [data-seg="${s}"]`);
      R.push(...await c.evaluate(()=>[...document.querySelectorAll('#list .order')].map(e=>{const W=e.getBoundingClientRect().width,a=e.querySelector(':scope>.mute').getBoundingClientRect(),t=e.querySelector('.st');return {id:e.dataset.o,rong:Math.round(a.width/W*100),st:t.textContent,ok:a.width/W>.98&&t.getBoundingClientRect().top>=a.bottom&&e.scrollWidth<=e.clientWidth+1}})))}
    ok(R.length===3&&R.some(r=>/^Đã đặt lịch đón lúc/.test(r.st))&&R.every(r=>r.ok),`màn hình ${w}: địa chỉ rộng hết thẻ, trạng thái nằm ở hàng riêng`,R);if(SH)await c.screenshot({path:`${SH}/82-${w}.png`})}
  await x.close()};
