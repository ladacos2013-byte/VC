// So ảnh màn hình với ảnh mẫu để bắt lỗi giao diện (lệch, tràn chữ, mất nút, đổi màu lớn) mà kiểm thử chức năng không thấy.
// Mỗi màn hình được chụp, chia lưới ô 16 px, lấy độ sáng trung bình từng ô (dấu vân ảnh) rồi so với tests/anh-mau.json.
// Cách so theo ô nên chịu được khác biệt nhỏ giữa các máy (khử răng cưa, phông), chỉ báo lỗi khi nhiều ô đổi hẳn.
// Chạy: python3 -m http.server 8765 rồi node tests/visual.js. Cố ý đổi giao diện thì chạy UPDATE=1 node tests/visual.js để lưu ảnh mẫu mới.
// Giờ máy được ghim (2026-06-15 09:30) và phông chữ được ghim (DejaVu Sans) để ảnh giống nhau giữa các lần chạy.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const U=process.env.VC_URL||'http://localhost:8765/',FILE=path.join(__dirname,'anh-mau.json'),UPD=process.env.UPDATE==='1',OUT=process.env.FAIL_SHOTS||process.env.SHOTS;
const CELL=16,DIFF=48,MAXPCT=4; // ô lệch quá 48/255 độ sáng là ô đổi; quá 4% số ô đổi thì báo lỗi
const T0=new Date('2026-06-15T09:30:00+07:00').getTime();
let pass=0,fail=0;const ok=(c,msg,extra)=>{if(c){pass++;console.log('  ✓ '+msg)}else{fail++;console.log('  ✗ '+msg+(extra!==undefined?' → '+JSON.stringify(extra):''))}};
const base=fs.existsSync(FILE)?JSON.parse(fs.readFileSync(FILE,'utf8')):{},now={};
if(OUT)fs.mkdirSync(OUT,{recursive:true});
// Dấu vân ảnh: độ sáng trung bình mỗi ô, tính trong trình duyệt từ ảnh PNG vừa chụp
async function sig(p,png){return p.evaluate(async([b64,C])=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();
  const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const g=cv.getContext('2d');g.drawImage(im,0,0);const d=g.getImageData(0,0,im.width,im.height).data;
  const cols=Math.floor(im.width/C),rows=Math.floor(im.height/C),out=[];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){let s=0;for(let y=r*C;y<r*C+C;y++)for(let x=c*C;x<c*C+C;x++){const i=(y*im.width+x)*4;s+=d[i]*.299+d[i+1]*.587+d[i+2]*.114}out.push(Math.round(s/(C*C)))}
  return {w:im.width,h:im.height,cols,rows,hex:out.map(v=>v.toString(16).padStart(2,'0')).join('')}},[png.toString('base64'),CELL])}
async function check(p,name){await p.waitForTimeout(400);const png=await p.screenshot({animations:'disabled'});const s=await sig(p,png);now[name]=s;
  const b=base[name];if(!b||UPD){console.log(`  • ${name}: ${UPD?'đã cập nhật':'chưa có'} ảnh mẫu, lưu ảnh mẫu mới`);if(OUT)fs.writeFileSync(`${OUT}/mau-${name}.png`,png);return}
  if(b.w!==s.w||b.h!==s.h){ok(false,`${name}: cùng kích thước với ảnh mẫu`,{mau:[b.w,b.h],nay:[s.w,s.h]});return}
  let n=0;const bad=[];for(let i=0;i<b.cols*b.rows;i++){const a=parseInt(b.hex.substr(i*2,2),16),c=parseInt(s.hex.substr(i*2,2),16);if(Math.abs(a-c)>DIFF){n++;bad.push(i)}}
  const pct=Math.round(n/(b.cols*b.rows)*1000)/10;ok(pct<=MAXPCT,`${name}: giống ảnh mẫu (${String(pct).replace('.',',')}% ô khác, cho phép ${MAXPCT}%)`);
  if(pct>MAXPCT&&OUT){fs.writeFileSync(`${OUT}/anh-khac-${name}.png`,png);
    // Ảnh đánh dấu ô khác bằng khung đỏ
    await p.evaluate(([bad,cols,C])=>{const w=document.createElement('div');w.id='visMark';w.style.cssText='position:fixed;inset:0;z-index:99999;pointer-events:none';
      w.innerHTML=bad.map(i=>`<i style="position:absolute;left:${(i%cols)*C}px;top:${Math.floor(i/cols)*C}px;width:${C}px;height:${C}px;outline:2px solid red"></i>`).join('');document.body.appendChild(w)},[bad,b.cols,CELL]);
    await p.screenshot({path:`${OUT}/anh-khac-${name}-o.png`});await p.evaluate(()=>document.getElementById('visMark')?.remove())}}

(async()=>{const br=await chromium.launch(),ERR=[];
  const ctx=async(vp,cs='light')=>{const c=await br.newContext({viewport:vp,deviceScaleFactor:1,reducedMotion:'reduce',colorScheme:cs,locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});await require('./gates-off.js')(c);
    await c.route(/tile\.openstreetmap\.org|img\.vietqr\.io/,r=>r.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGO4/+IOAAVNAqRW9JQaAAAAAElFTkSuQmCC','base64')}));
    await c.addInitScript(()=>{try{for(const k of ['vc_tour_c','vc_tour_d'])if(!localStorage.getItem(k))localStorage.setItem(k,'1')}catch(e){}
      addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='*{font-family:"DejaVu Sans","Liberation Sans",sans-serif!important;caret-color:transparent!important}';document.head.appendChild(s)})});
    return c};
  const pg=async(c,f)=>{const p=await c.newPage();await p.clock.install({time:T0});p.on('pageerror',e=>ERR.push(f+': '+e.message));await p.goto(U+f);await p.waitForTimeout(1200);return p};
  console.log('Ảnh màn hình app khách');
  {const c=await ctx({width:390,height:844}),p=await pg(c,'index.html');
   await check(p,'khach-trang-chu');
   await p.evaluate(()=>show('vMe'));await check(p,'khach-tai-khoan');
   await p.evaluate(()=>{show('vMe');pg(pgSettings)});await check(p,'khach-cai-dat');
   await p.evaluate(()=>VC.setSetting('big',true));await p.reload();await p.waitForTimeout(1200);await check(p,'khach-chu-to');
   await c.close()}
  console.log('Ảnh màn hình app tài xế');
  {const c=await ctx({width:390,height:844}),p=await pg(c,'driver.html');await check(p,'tai-xe-dang-nhap');await c.close()}
  // Thẻ "Nhận chuyến về nhà" có 2 điểm về, hẹn giờ: màn hình thường, chế độ tối, điện thoại nhỏ
  for(const [vp,cs,nm] of [[{width:390,height:844},'light','tai-xe-ve-nha'],[{width:390,height:844},'dark','tai-xe-ve-nha-toi'],[{width:320,height:640},'light','tai-xe-ve-nha-nho']]){
    const c=await ctx(vp,cs),p=await pg(c,'driver.html');
    await p.evaluate(()=>{localStorage.vc_settings=JSON.stringify({...JSON.parse(localStorage.vc_settings||'{}'),sim:false});const D=VC.drivers(),d=D.find(x=>x.id==='D1');
      d.home={pts:[{n:'Nhà Hà Đông',p:[10.803,106.735]},{n:'Bãi xe',p:[10.7725,106.698]}],cur:0,r:5,on:false,auto:'17:00'};VC.saveDrivers(D);localStorage.setItem(VC.K.dsess,JSON.stringify('D1'))});
    await p.reload();await p.waitForTimeout(1200);await p.evaluate(()=>{document.querySelector('[data-t="me"]').click()});await p.waitForTimeout(300);
    await p.evaluate(()=>document.getElementById('homeCard').scrollIntoView({block:'start'}));await check(p,nm);await c.close()}
  console.log('Ảnh màn hình trang theo dõi đơn');
  {const c=await ctx({width:390,height:844}),p=await pg(c,'track.html?id=VC000000');await check(p,'theo-doi-khong-co-don');await c.close()}
  console.log('Ảnh màn hình trang quản trị');
  {const c=await ctx({width:1280,height:900}),p=await pg(c,'admin.html');await check(p,'quan-tri-tao-mat-khau');
   // Thẻ Sức khoẻ hệ thống (số liệu máy chủ giả, cố định) và thẻ Chạy xe không
   await p.fill('#pw','matkhau1');await p.fill('#pw2','matkhau1');await p.fill('#ra','abc');await p.fill('#rpin','123456');await p.fill('#rph','0912345678');await p.fill('#rem','a@b.vn');await p.click('#pgo');await p.waitForSelector('#tabs:not(.hide)');
   await p.evaluate(async()=>{document.querySelector('[data-tab="sec"]').click();const n=Date.now(),D=864e5,el=document.getElementById('pSec');el.innerHTML='<div id="hlBox"></div>';
     VC.srv.stor=async()=>({t:n,up:9*D,watch:0,bakT:n-5*36e5,chk:{ok:true},dl:n-10*D,free:30e9,total:80e9,cert:{exp:n+40*D,days:40,host:'nvc68.com'},off:{ok:true,t:n-8*36e5,last:n-8*36e5,to:'gdrive:nvc'},offT:{ok:false,t:n-3*D,msg:'thiếu dữ liệu so với đang chạy: đơn 10/30'},cerr:{n:3,k:1,top:[{m:'x is not defined',pg:'driver.html',src:'driver.html',ln:812,n:3,v:'2.24.0'}]}});
     await VC.sec.health(document.getElementById('hlBox'),{noex:[],stale:60,staff:[{u:'ketoan',role:'kt',totp:true,last:n-2*D},{u:'cskh',role:'cs',totp:false,last:n-45*D}]},[{u:'chu'},{u:'ketoan'}])});
   await check(p,'quan-tri-suc-khoe');
   await p.evaluate(()=>{const n=Date.now(),L=VC.orders(),b={uid:'0909123456',sn:'Khách',sp:'0909123456',from:'Bến Thành',to:'Thảo Điền',drops:['Thảo Điền'],what:'Tài liệu',vid:'bike',veh:'Xe máy',total:40000,sub:40000,lines:[['Cước',40000]],pay:'Tiền mặt'},mk=(id,dId,h,ga,gb,hm)=>{const t=n-h*36e5;return {...b,id,t,s:4,cancel:undefined,dId,drv:['Tài xế',dId==='D1'?'59X1':'51F2','0901',dId],ts:[t,t+6e4,t+12e4,t+18e4,t+24e4],gp:[ga,gb],...(hm!=null?{hm}:{})}};
     L.unshift(mk('EV1','D1',5,[10.7725,106.698],[10.729,106.719]),mk('EV2','D1',4,[10.75,106.70],[10.795,106.7218]),mk('EV3','D1',3,[10.79,106.72],[10.803,106.735],0.4),mk('EV4','D2',5,[10.76,106.66],[10.80,106.68]),mk('EV5','D2',3,[10.85,106.75],[10.78,106.70]));VC.saveOrders(L)});
   await p.evaluate(()=>{document.querySelector('[data-tab="rep"]').click()});await p.waitForSelector('#emptyCard');await p.evaluate(()=>document.getElementById('emptyCard').scrollIntoView({block:'start'}));await check(p,'quan-tri-chay-xe-khong');
   await c.close()}
  await br.close();
  if(UPD||Object.keys(now).some(k=>!base[k])){const merged={...base};for(const [k,v] of Object.entries(now))if(UPD||!base[k])merged[k]=v;fs.writeFileSync(FILE,JSON.stringify(merged,null,1)+'\n');console.log('  • đã ghi '+path.relative(process.cwd(),FILE))}
  ok(ERR.length===0,'không có lỗi JavaScript',ERR);
  // Máy chạy GitHub khác máy lập ảnh mẫu: in dấu vân ảnh lần này để có thể lấy làm ảnh mẫu (VIS_JSON=...)
  if(fail&&process.env.CI)console.log('VIS_JSON='+JSON.stringify(now));
  console.log(`\n${pass} đạt, ${fail} lỗi`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(1)});
