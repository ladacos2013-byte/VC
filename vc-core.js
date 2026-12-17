// Phần dùng chung cho app khách (index.html), app tài xế (driver.html) và trang quản lý (admin.html).
// Bản chạy thử chưa có máy chủ: mọi dữ liệu nằm trong bộ nhớ trình duyệt (localStorage).
// Vì vậy 3 trang chỉ thấy dữ liệu của nhau khi mở trên CÙNG một trình duyệt, cùng địa chỉ web.
window.VC=(()=>{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const vnd=n=>Math.round(n/1000)*1000;
const fmt=n=>(n<0?'−':'')+vnd(Math.abs(n)).toLocaleString('vi-VN')+' đ';
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const K={orders:'vc_orders',users:'vc_users',sess:'vc_session',promos:'vc_promos',drivers:'vc_drivers',tickets:'vc_tickets',set:'vc_settings',seen:'vc_seen',dev:'vc_dev',dsess:'vc_driver_session'};
const FEE=0.2; // VC giữ 20% phí giao, tài xế nhận 80% và 100% tiền bo (số MẪU)
const VERSION='2.1.1';

// Trạng thái đơn
const STEPS=['Đang tìm tài xế','Tài xế đang đến lấy hàng','Đã lấy hàng','Đang giao','Giao thành công'];
const SIM=4000; // chế độ tài xế mô phỏng: mỗi bước 4 giây
// -2 đã huỷ · -1 đã hẹn, chưa tới giờ · 0..4 theo STEPS
function stage(o){
  if(o.cancel)return -2;
  if(o.manual){const s=o.s||0;return s===0&&o.at&&Date.now()<o.at?-1:s}
  const s0=o.at||o.t;if(Date.now()<s0)return -1;return Math.min(4,Math.floor((Date.now()-s0)/SIM));
}
const pad=n=>String(n).padStart(2,'0');
const when=t=>{const d=new Date(t);return `${pad(d.getHours())}:${pad(d.getMinutes())} ngày ${pad(d.getDate())}/${pad(d.getMonth()+1)}`};
const day=t=>{const d=new Date(t);return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()}`};
// Đơn hẹn giờ: còn bao nhiêu phút tới giờ hẹn lấy (âm = đã quá giờ hẹn); null nếu không hẹn
const atLeft=o=>o.at?Math.round((o.at-Date.now())/60000):null;
const AT_SOON=30; // nhắc trước giờ hẹn lấy (phút)
// Tài xế nhận đơn hẹn trước giờ: chưa phải "đang đến lấy hàng"
const pickName=o=>{const m=atLeft(o),r=isRide(o);return m==null||m<=0?(r?RSTEPS:STEPS)[1]:m<=AT_SOON?`Tài xế sắp đến ${r?'đón':'lấy hàng'} (hẹn ${when(o.at).slice(0,5)})`:`Tài xế đã nhận · hẹn ${r?'đón':'lấy'} lúc ${dueTxt(o.at)}`};
// Dịch vụ đi xe (chở người): cùng 5 bước nhưng tên khác. o.kind = 'ride'
const RSTEPS=['Đang tìm tài xế','Tài xế đang đến đón','Đã đón khách','Đang trên đường đi','Đã đến nơi'];
const isRide=o=>o&&o.kind==='ride';
// Xe chở khách: xm (xe máy) do tài xế xe máy giao hàng chạy luôn; ô tô và xe khách có tài xế riêng
const RIDE_VEH=['xm','c4','c5','c7','c16','c29'];
const VEHN={bike:'Xe máy',van:'Xe van',t1:'Xe tải 1 tấn',t2:'Xe tải 2 tấn',xm:'Xe máy',c4:'Ô tô 4 chỗ',c5:'Ô tô 5 chỗ',c7:'Ô tô 7 chỗ',c16:'Xe 16 chỗ',c29:'Xe 29 chỗ'};
const canTake=(d,o)=>o.vid===d.veh||(o.vid==='xm'&&d.veh==='bike');
const stepName=(o,i)=>isRide(o)?(i===1&&o.at?pickName(o):RSTEPS[i]):o.pool&&i===0?'Đang ghép với đơn cùng hướng':i===1&&o.at?pickName(o):o.ret&&i===3?'Đang hoàn hàng về người gửi':o.ret&&i===4?(o.ret.part?'Giao xong, đã hoàn hàng điểm không nhận':'Đã hoàn hàng cho người gửi'):STEPS[i];
// Hoàn hàng: người nhận không nhận → tài xế mang hàng về, người gửi trả cước chiều về (o.ret.fee) bằng tiền mặt cho tài xế.
// Đơn 'Người nhận trả' bị hoàn: người gửi trả luôn cước chiều đi. Thu hộ: người gửi trả lại tài xế số tiền đã ứng.
const retFeeOf=o=>o.retFee??vnd(((o.lines&&o.lines[0]&&o.lines[0][1])||o.total));
// Đơn nhiều điểm: o.okd[k] = điểm k đã nhận, o.nok[k] = {why,t} điểm k không nhận. Có điểm không nhận thì cuối chuyến
// tài xế mang các gói đó về: o.ret = {..., part: true nếu có điểm đã nhận, drops: [các điểm không nhận]}.
const delivered=o=>stage(o)===4&&(!o.ret||!!o.ret.part); // giao thành công (đơn hoàn cả đơn không tính, hoàn một phần vẫn tính)
// Người gửi trả lại tài xế tiền thu hộ đã ứng khi điểm thu hộ (điểm giao 1) không nhận hàng
const codBack=o=>!!(o.cod&&o.ret&&(!o.ret.part||(o.nok&&o.nok[0])));
const label=o=>{const s=stage(o);return s===-2?'Đã huỷ':s<0?(isRide(o)?'Đã đặt lịch đón lúc ':'Đã hẹn lấy lúc ')+when(o.at):stepName(o,s)};

// Đổi tên thương hiệu VC → NVC: dữ liệu cũ lưu "Ví VC" được đổi một lần sang "Ví NVC"
try{for(const k of [K.orders,K.users]){const v=localStorage.getItem(k);if(v&&v.includes('Ví VC'))localStorage.setItem(k,v.split('Ví VC').join('Ví NVC'))}}catch(e){}
// Đơn hàng: luôn đọc lại trước khi ghi để không đè thay đổi của trang khác (app tài xế, admin)
const orders=()=>load(K.orders,[]);
function saveOrders(a){if(save(K.orders,a))return true;a.slice(5).forEach(o=>{delete o.pics;delete o.pp;delete o.dp});return save(K.orders,a)}
function updOrder(id,fn){const a=orders(),o=a.find(x=>x.id===id);if(o)fn(o);saveOrders(a);return a}

// Người dùng (khách hàng), lưu theo số điện thoại
const users=()=>load(K.users,{});
function updUser(ph,fn){const a=users();if(!a[ph])return null;fn(a[ph]);save(K.users,a);return a[ph]}
function putUser(u){const a=users();a[u.ph]=u;save(K.users,a)}
function delUser(ph){const a=users();delete a[ph];save(K.users,a)}

// Tài xế mẫu
const DRV0=[
  {id:'D1',n:'Minh',ph:'0901000001',plate:'59-X1 234.56',veh:'bike',on:true,lock:false,yr:2016},
  {id:'D2',n:'Hùng',ph:'0901000002',plate:'51-H2 118.09',veh:'van',on:true,lock:false,yr:2012},
  {id:'D3',n:'Lan',ph:'0901000003',plate:'59-T3 667.21',veh:'t1',on:true,lock:false,yr:2018},
  {id:'D4',n:'Tuấn',ph:'0901000004',plate:'51-D4 902.33',veh:'t2',on:true,lock:false,yr:2009},
  {id:'D5',n:'Quang',ph:'0901000005',plate:'51K-205.18',veh:'c4',on:true,lock:false,yr:2014},
  {id:'D6',n:'Hải',ph:'0901000006',plate:'51K-377.42',veh:'c5',on:true,lock:false,yr:2019},
  {id:'D7',n:'Sơn',ph:'0901000007',plate:'51B-162.09',veh:'c16',on:true,lock:false,yr:2010},
  {id:'D8',n:'Bình',ph:'0901000008',plate:'51B-290.65',veh:'c29',on:true,lock:false,yr:2006},
  {id:'D9',n:'Phúc',ph:'0901000009',plate:'51K-718.36',veh:'c7',on:true,lock:false,yr:2013},
  {id:'D10',n:'Khoa',ph:'0901000010',plate:'51K-450.27',veh:'c4',on:true,lock:false,yr:2008},
  {id:'D11',n:'Thảo',ph:'0901000011',plate:'51K-833.60',veh:'c7',on:true,lock:false,yr:2017},
  {id:'D12',n:'Đức',ph:'0901000012',plate:'51-H5 274.18',veh:'van',on:true,lock:false,yr:2011},
  {id:'D13',n:'Nam',ph:'0901000013',plate:'59-T6 391.05',veh:'t1',on:true,lock:false,yr:2007},
  {id:'D14',n:'Vy',ph:'0901000014',plate:'59-X2 516.73',veh:'bike',on:true,lock:false,yr:2020}];
const DRV_V=4; // lần 2: thêm tài xế mẫu chở khách; lần 3: thêm tài xế xe 7 chỗ; lần 4: năm bắt đầu lái xe (yr) + tài xế mẫu thứ hai cho các loại xe hay chạy xa
function drivers(){const d=load(K.drivers,null);
  if(!d){save(K.drivers,DRV0);save('vc_drv_v',DRV_V);return structuredClone(DRV0)}
  if(load('vc_drv_v',1)<DRV_V){DRV0.forEach(x=>{const y=d.find(y=>y.id===x.id);if(!y){if(!d.some(z=>z.ph===x.ph))d.push(structuredClone(x))}else if(!y.yr&&y.ph===x.ph)y.yr=x.yr});save(K.drivers,d);save('vc_drv_v',DRV_V)}
  return d}
const saveDrivers=a=>save(K.drivers,a);
function drvStats(id,list){
  const mine=(list||orders()).filter(o=>o.drv&&o.drv[3]===id&&stage(o)===4),r=mine.filter(o=>o.rate&&!rateRemoved(o));
  return {trips:mine.length,rate:r.length?Math.round(r.reduce((s,o)=>s+o.rate.star,0)/r.length*10)/10:5,
    earn:mine.reduce((s,o)=>s+earn(o),0)};
}
const rateRemoved=o=>!!(o.appeal&&o.appeal.st==='Đã gỡ'); // đánh giá bị gỡ sau khi tài xế kháng cáo thành công
// ---- Khách chọn tài xế cho chuyến xa (từ PICK_KM km), cả chở hàng và chở người
// Hồ sơ: điểm trung bình, số lần 5★, số năm lái xe (d.yr = năm bắt đầu lái), số chuyến đã chạy, số lần khách khen nhiệt tình/thân thiện.
// Đơn có o.want = id tài xế: chỉ tài xế đó thấy đơn trong PICK_MIN phút đầu; quá giờ hoặc tài xế bấm không nhận (o.wantNo) thì mở cho mọi tài xế cùng loại xe.
const PICK_KM=50,PICK_MIN=15,WARM=/nhiệt tình|thân thiện/i;
function drvProfile(d,list){const L=list||orders(),done=L.filter(o=>o.drv&&o.drv[3]===d.id&&stage(o)===4),R=done.filter(o=>o.rate&&!rateRemoved(o));
  const nrev=R.length,rate=nrev?Math.round(R.reduce((s,o)=>s+o.rate.star,0)/nrev*10)/10:0,five=R.filter(o=>o.rate.star===5).length,
    warm=R.filter(o=>(o.rate.tags||[]).some(t=>WARM.test(t))||WARM.test(o.rate.msg||'')).length,
    far=done.filter(o=>(o.km||0)>=PK.tuKm).length,exp=d.yr?Math.max(0,new Date().getFullYear()-d.yr):0,
    tags={};R.forEach(o=>(o.rate.tags||[]).forEach(t=>tags[t]=(tags[t]||0)+1));
  // Điểm phù hợp: điểm sao có hiệu chỉnh theo số đánh giá (ít đánh giá thì kéo về 4,5) + kinh nghiệm + nhiệt tình
  const bay=(rate*nrev+4.5*5)/(nrev+5),score=Math.round((bay*20+Math.min(exp,20)*1.5+Math.min(done.length,300)/15+(nrev?warm/nrev*10:0)+Math.min(far,30)/3)*10)/10;
  return {d,trips:done.length,far,nrev,rate,five,warm,exp,score,top:Object.entries(tags).sort((a,b)=>b[1]-a[1]).slice(0,3)}}
const PICK_SORT={fit:['Phù hợp nhất',(a,b)=>b.score-a.score],five:['Nhiều 5★',(a,b)=>b.five-a.five||b.rate-a.rate],exp:['Kinh nghiệm',(a,b)=>b.exp-a.exp||b.trips-a.trips],warm:['Nhiệt tình',(a,b)=>b.warm-a.warm||b.rate-a.rate]};
function pickList(vid,sort,list){const L=list||orders(),B=blkOf(load(K.sess,null));return drivers().filter(d=>!d.lock&&!d.pkOff&&!docBlocked(d)&&!qLocked(d)&&!B.includes(d.id)&&canTake(d,{vid})).map(d=>drvProfile(d,L)).sort((a,b)=>(b.d.on-a.d.on)||(PICK_SORT[sort]||PICK_SORT.fit)[1](a,b))}
// Cấu hình (gia-cuoc.json › chonTaiXe): phi, tuKm, giuPhut (phút giữ đơn), mocSao + mocDanhGia (mốc huy hiệu "Đánh giá cao"),
// hoaHongPhanTram (% NVC giữ trên phí chọn tài xế). Trang nào tải gia-cuoc.json thì gọi setPick; lõi cũng tự tải một lần.
// quenSoChuyen + quenGiam: khách đã đi từ quenSoChuyen chuyến với tài xế yêu thích thì phí chọn tài xế đó giảm quenGiam (NVC chịu, tài xế hưởng như phí đầy đủ).
// giuTruocGio: chuyến đặt trước giờ thì giữ đơn cho tài xế được chọn tới trước giờ đón số giờ này (ít nhất giuPhut).
// huyHoanPhanTram: khách huỷ sau khi tài xế được chọn đã nhận / xác nhận lịch thì chỉ hoàn số % này của phí chọn; phần còn lại bù cho tài xế (sau hoa hồng).
const PK={phi:500000,tuKm:PICK_KM,giuPhut:PICK_MIN,mocSao:4.8,mocDanhGia:2,hoaHongPhanTram:FEE*100,quenSoChuyen:3,quenGiam:200000,giuTruocGio:2,huyHoanPhanTram:50};
function setPick(c){if(c&&typeof c==='object')for(const k in PK)if(typeof c[k]==='number'&&isFinite(c[k]))PK[k]=c[k];try{dispatchEvent(new Event('vc-pick'))}catch(e){}}
const pickCfg=()=>({...PK});
// Phụ phí ban đêm / ngày lễ (gia-cuoc.json › phuPhi), phí chờ (› phiCho), thưởng tuần cho tài xế (› thuongTuan)
const EX={phuPhi:{demPhanTram:20,demTu:22,demDen:5,lePhanTram:30,ngayLe:'01-01, 04-30, 05-01, 09-02'},phiCho:{mienPhut:10,moiPhut:5,xeMay:3000,xeKhac:5000},thuongTuan:{moc1:30,thuong1:300000,moc2:50,thuong2:600000},gioVang:{phanTram:10,toiDa:20000,khung:'13-16, 20-22'},gioiThieu:{thuong:30000},chatLuong:{huyNhac:2,huyKhoa:4,khoaGio:24,baoKhach:2},boiThuong:{toiDa:1000000,ngay:7,taiXePhanTram:30},hoiVien:{gia:99000,giamPhanTram:10,giamToiDa:20000},caTruc:{khung:'6-10, 10-14, 14-18, 18-22',caoDiem:'10-14, 18-22',thuong:40000,soChuyen:2,donMoiTaiXe:3},danhGiaKhach:{thap:3.5,toiThieu:3},giuChan:{ngayVang:30,giamVang:30000,sinhNhat:50000,hanNgay:14},dinhKy:{taoTruocGio:12,phutGiao:60},dieuPhoi:{choPhut:5,sapTrePhut:10,themKmToiDa:4},congNo:{nhacTruocNgay:5},thue:{gtgtPhanTram:3,tncnPhanTram:1.5,nguongNam:100000000}};
function setEx(j){if(!j)return;for(const k in EX)if(j[k]&&typeof j[k]==='object')for(const f in EX[k]){const v=j[k][f];if(typeof v===typeof EX[k][f]&&(typeof v!=='number'||isFinite(v)))EX[k][f]=v}try{dispatchEvent(new Event('vc-ex'))}catch(e){}}
const exCfg=()=>structuredClone(EX);
try{fetch('gia-cuoc.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{if(j){setPick(j.chonTaiXe);setEx(j)}}).catch(()=>{})}catch(e){}
// Ngày lễ: "MM-DD" (hằng năm) hoặc "YYYY-MM-DD" (một lần, ví dụ Tết âm lịch), ngăn bởi dấu phẩy
const holidays=()=>String(EX.phuPhi.ngayLe||'').split(/[,;\s]+/).map(s=>s.trim()).filter(s=>/^(\d{4}-)?\d{2}-\d{2}$/.test(s));
function surOf(t){const d=new Date(t||Date.now()),P=EX.phuPhi,h=d.getHours(),p2=n=>String(n).padStart(2,'0'),md=p2(d.getMonth()+1)+'-'+p2(d.getDate()),ymd=d.getFullYear()+'-'+md,H=holidays();
  const night=P.demPhanTram>0&&(P.demTu>P.demDen?(h>=P.demTu||h<P.demDen):(h>=P.demTu&&h<P.demDen)),hol=P.lePhanTram>0&&H.some(x=>x===md||x===ymd);
  return {night,hol,pn:night?P.demPhanTram:0,ph:hol?P.lePhanTram:0}}
// Phí chờ: tài xế bấm "Đã đến" (o.arr). Miễn mienPhut phút đầu, sau đó tính theo từng moiPhut phút. Chốt lúc lấy hàng / đón khách (o.wait).
const waitRate=o=>(o.vid==='bike'||o.vid==='xm')?EX.phiCho.xeMay:EX.phiCho.xeKhac;
function waitFee(o,now){if(o.wait)return o.wait;if(!o.arr)return null;const end=(o.ts&&o.ts[2])||now||Date.now(),used=Math.max(0,(end-o.arr)/60000),C=EX.phiCho,over=Math.max(0,used-C.mienPhut),b=Math.ceil(over/C.moiPhut);
  return {used:Math.floor(used),free:C.mienPhut,blocks:b,m:b*C.moiPhut,fee:b*waitRate(o),rate:waitRate(o),per:C.moiPhut}}
// Chốt phí chờ khi tài xế lấy hàng / đón khách. Khách trả qua Ví NVC và ví đủ tiền thì trừ ví; còn lại khách trả tiền mặt cho tài xế (o.wait.cash).
function waitClose(id){const a=orders(),o=a.find(x=>x.id===id);if(!o||!o.arr||o.wait)return null;const w=waitFee(o,Date.now());w.t=Date.now();
  if(w.fee>0){const u=o.uid&&users()[o.uid],bal=(u&&u.pays&&u.pays.wallet)||0;
    if(o.pay==='Ví NVC'&&bal>=w.fee){w.cash=false;updUser(o.uid,x=>{x.pays.wallet-=w.fee;x.pays.tx=[{t:Date.now(),x:`Phí chờ ${w.m} phút đơn ${o.id}`,a:-w.fee},...(x.pays.tx||[])]})}else w.cash=true}
  o.wait=w;saveOrders(a);return w}
// Thưởng tuần: chạy đủ moc1 chuyến xong trong tuần → thuong1; đủ moc2 → thuong2 (lấy mức cao nhất)
const bonusFor=n=>{const T=EX.thuongTuan;return n>=T.moc2&&T.moc2>0?T.thuong2:n>=T.moc1&&T.moc1>0?T.thuong1:0};
const bonusNext=n=>{const T=EX.thuongTuan;return n<T.moc1?{need:T.moc1-n,at:T.moc1,a:T.thuong1}:n<T.moc2?{need:T.moc2-n,at:T.moc2,a:T.thuong2}:null};
// ---- Giờ vắng (› gioVang): giảm phanTram% cước, tối đa toiDa, trong các khung "13-16, 21-23" (từ giờ đầu tới trước giờ cuối)
const offRanges=()=>String(EX.gioVang.khung||'').split(/[,;]/).map(s=>s.trim().match(/^(\d{1,2})\s*-\s*(\d{1,2})$/)).filter(Boolean).map(m=>[+m[1],+m[2]]);
function offOf(t){const h=new Date(t||Date.now()).getHours(),G=EX.gioVang,hit=G.phanTram>0&&offRanges().some(([a,b])=>a<b?h>=a&&h<b:h>=a||h<b);return hit?{pct:G.phanTram,max:G.toiDa}:null}
const offDisc=(ship,t)=>{const o=offOf(t);return o?vnd(Math.min(ship*o.pct/100,o.max||Infinity)):0};
// ---- Giới thiệu bạn bè (› gioiThieu): người được giới thiệu xong đơn đầu tiên → người giới thiệu nhận thuong vào Ví NVC (một lần).
// Không tính khi hai tài khoản đăng ký trên cùng một máy (u.dev0).
function refSweep(list){const L=list||orders(),U=users();let ch=0;
  for(const u of Object.values(U)){if(!u.refBy||u.refPaid||u.refNo)continue;const R=Object.values(U).find(x=>x.ref===u.refBy);if(!R){u.refNo='Không thấy người giới thiệu';ch++;continue}
    if(u.dev0&&R.dev0&&u.dev0===R.dev0){u.refNo='Cùng máy với người giới thiệu';ch++;continue}
    const o=L.find(o=>o.uid===u.ph&&delivered(o));if(!o)continue;const a=EX.gioiThieu.thuong;u.refPaid=o.id;ch++;if(a<=0)continue;
    R.pays=R.pays||{wallet:0,tx:[]};R.pays.wallet=(R.pays.wallet||0)+a;R.pays.tx=[{t:Date.now(),x:`Thưởng giới thiệu ${u.n||u.ph}`,a},...(R.pays.tx||[])];R.refEarn=(R.refEarn||0)+a;
    R.inbox=[{t:Date.now(),ti:`Bạn nhận ${fmt(a)} thưởng giới thiệu`,b:`${u.n||'Bạn của bạn'} vừa hoàn thành đơn đầu tiên. Tiền đã vào Ví NVC.`,rd:false},...(R.inbox||[])]}
  if(ch)save(K.users,U);return ch}
// ---- Chất lượng tài xế (› chatLuong). d.miss = đơn được mời mà bỏ qua / không nhận; d.drops = đơn đã nhận rồi trả lại.
// Trả đơn từ huyNhac lần trong 7 ngày → nhắc; từ huyKhoa lần → tạm khoá nhận đơn khoaGio giờ (d.qLock = hết khoá lúc).
const W7=7*864e5;
function drvLog(id,k,e){const a=drivers(),d=a.find(x=>x.id===id);if(!d)return null;d[k]=[...(d[k]||[]),{t:Date.now(),...e}].slice(-100);let r=null;
  if(k==='drops'){const n=d.drops.filter(x=>x.t>Date.now()-W7).length,C=EX.chatLuong;
    if(C.huyKhoa>0&&n>=C.huyKhoa&&!(d.qLock>Date.now())){d.qLock=Date.now()+C.khoaGio*3600e3;d.qLockN=n;r='lock'}else if(C.huyNhac>0&&n>=C.huyNhac)r='warn'}
  saveDrivers(a);return r}
const qLocked=d=>!!(d&&d.qLock&&d.qLock>Date.now());
function qScore(d,list){const L=list||orders(),now=Date.now(),from=now-30*864e5,mine=L.filter(o=>o.drv&&o.drv[3]===d.id);
  const took=mine.filter(o=>((o.ts&&o.ts[1])||o.t)>=from).length,drops=(d.drops||[]).filter(x=>x.t>=from).length,miss=(d.miss||[]).filter(x=>x.t>=from).length;
  const done=mine.filter(o=>stage(o)===4&&doneT(o)>=from),timed=done.filter(o=>o.eta&&doneAt(o)),late=timed.filter(o=>doneAt(o)-o.eta>=ONTIME_MIN*60000).length;
  const R=done.filter(o=>o.rate&&!rateRemoved(o)),rate=R.length?R.reduce((s,o)=>s+o.rate.star,0)/R.length:5;
  const got=took+drops,offers=got+miss,acc=offers?got/offers:1,can=got?drops/got:0,ont=timed.length?(timed.length-late)/timed.length:1;
  const score=Math.round(rate/5*40+acc*20+(1-can)*20+ont*20),pc=x=>Math.round(x*100);
  const tips=[];if(acc<.8)tips.push(`Nhận đơn ${pc(acc)}%: bật "Đang nghỉ" khi không chạy được thay vì bỏ qua đơn.`);
  if(can>.1)tips.push(`Trả đơn ${pc(can)}% số đơn đã nhận: chỉ bấm Nhận khi chắc chắn đi được.`);
  if(ont<.9)tips.push(`Đúng giờ ${pc(ont)}%: xuất phát sớm hơn, báo khách khi kẹt xe.`);
  if(rate<4.7)tips.push(`Điểm sao ${String(Math.round(rate*10)/10).replace('.',',')}: chào hỏi, gọi trước khi tới, giữ xe sạch.`);
  return {score,tier:score>=90?'Xuất sắc':score>=75?'Tốt':score>=60?'Cần cải thiện':'Cần chú ý',acc,can,ont,rate:Math.round(rate*10)/10,offers,got,drops,miss,done:done.length,rated:R.length,tips,
    n7:(d.drops||[]).filter(x=>x.t>now-W7).length,lock:qLocked(d)?d.qLock:0}}
// ---- Chặn và báo cáo: khách chặn tài xế (u.blk = [id tài xế]); tài xế báo khách (u.rep = [{t,by,why,oid}]) và không nhận đơn của khách đó nữa (d.blkU)
const blkOf=uid=>{const u=uid&&users()[uid];return (u&&u.blk)||[]};
function repCust(uid,dId,why,oid){const U=users(),u=U[uid];if(!u)return 0;u.rep=[...(u.rep||[]),{t:Date.now(),by:dId,why,oid}];save(K.users,U);
  const a=drivers(),d=a.find(x=>x.id===dId);if(d&&!(d.blkU||[]).includes(uid)){d.blkU=[...(d.blkU||[]),uid];saveDrivers(a)}return repN(u)}
const repN=u=>new Set(((u&&u.rep)||[]).map(x=>x.by)).size;
// ---- Bồi thường hàng hư hỏng / mất (› boiThuong): o.claim = {t,kind,val,why,pic,cap,st:'Chờ duyệt'|'Đã bồi thường'|'Từ chối',a,drv,reply}
// Mức tối đa: giá trị đã mua bảo hiểm (o.ins); không mua bảo hiểm thì toiDa. NVC có thể trừ tài xế taiXePhanTram% khi tài xế có lỗi (vào bảng kê tuần).
const claimCap=(o,insMax)=>o.ins&&o.val?Math.min(o.val,insMax||o.val):EX.boiThuong.toiDa;
const claimOpen=o=>!!o&&!isRide(o)&&stage(o)===4&&!o.claim&&Date.now()-doneT(o)<=EX.boiThuong.ngay*864e5;
function claimDone(id,ok,a,fault,reply){const A=orders(),o=A.find(x=>x.id===id);if(!o||!o.claim||o.claim.st!=='Chờ duyệt')return false;const c=o.claim;
  c.st=ok?'Đã bồi thường':'Từ chối';c.reply=reply||'';c.done=Date.now();
  if(ok){c.a=vnd(Math.max(0,Math.min(a,c.cap)));c.drv=fault?vnd(c.a*EX.boiThuong.taiXePhanTram/100):0;
    if(o.uid)updUser(o.uid,u=>{u.pays=u.pays||{};u.pays.wallet=(u.pays.wallet||0)+c.a;u.pays.tx=[{t:Date.now(),x:'Bồi thường hàng đơn '+o.id,a:c.a},...(u.pays.tx||[])]})}
  if(o.uid)updUser(o.uid,u=>u.inbox=[{t:Date.now(),ti:ok?`NVC bồi thường ${fmt(c.a)} cho đơn ${o.id}`:`Yêu cầu bồi thường đơn ${o.id} chưa được chấp nhận`,b:ok?'Tiền đã vào Ví NVC.'+(reply?' '+reply:''):reply||'',rd:false},...(u.inbox||[])]);
  saveOrders(A);return true}
// ---- Gói hội viên tháng (› hoiVien): u.mem = {from,to,auto,pays:[{t,a}],warn}. Giảm giamPhanTram% cước mỗi đơn, tối đa giamToiDa.
const memOn=(u,t)=>{t=t||Date.now();return !!(u&&u.mem&&u.mem.from<=t&&u.mem.to>t)};
const memDisc=(ship,u,t)=>memOn(u,t)?vnd(Math.min(ship*EX.hoiVien.giamPhanTram/100,EX.hoiVien.giamToiDa)):0;
function memBuy(ph){const U=users(),u=U[ph],g=EX.hoiVien.gia;if(!u)return 'Chưa đăng nhập';const w=(u.pays&&u.pays.wallet)||0;
  if(w<g)return `Ví NVC còn ${fmt(w)}, cần ${fmt(g)}. Nạp thêm ví để mua gói.`;
  const now=Date.now(),from=memOn(u)?u.mem.to:now;u.pays.wallet=w-g;u.pays.tx=[{t:now,x:'Gói hội viên NVC 30 ngày',a:-g},...(u.pays.tx||[])];
  u.mem={from:memOn(u)?u.mem.from:now,to:from+30*864e5,auto:true,pays:[...((u.mem&&u.mem.pays)||[]),{t:now,a:g}]};save(K.users,U);return ''}
// Gia hạn tự động khi hết hạn (đủ tiền ví), nhắc trước 3 ngày. Gọi khi mở app / định kỳ.
function memSweep(){const U=users(),now=Date.now(),g=EX.hoiVien.gia;let ch=0;
  for(const u of Object.values(U)){const m=u.mem;if(!m)continue;const ib=(ti,b)=>{u.inbox=[{t:now,ti,b,rd:false},...(u.inbox||[])]};
    if(m.to<=now&&m.auto){if(((u.pays&&u.pays.wallet)||0)>=g){u.pays.wallet-=g;u.pays.tx=[{t:now,x:'Tự gia hạn gói hội viên NVC',a:-g},...(u.pays.tx||[])];m.from=now;m.to=now+30*864e5;m.pays=[...(m.pays||[]),{t:now,a:g}];ib('Đã tự gia hạn gói hội viên',`Trừ ${fmt(g)} từ Ví NVC. Hạn mới ${day(m.to)}.`)}
      else{m.auto=false;ib('Gói hội viên đã hết hạn',`Ví NVC không đủ ${fmt(g)} để tự gia hạn. Nạp ví rồi mua lại ở Tài khoản › Hội viên NVC.`)}ch++}
    else if(m.to>now&&m.to-now<3*864e5&&m.warn!==m.to){m.warn=m.to;ib('Gói hội viên sắp hết hạn',m.auto?`Ngày ${day(m.to)} NVC tự gia hạn ${fmt(g)} từ Ví NVC. Tắt tự gia hạn ở Tài khoản › Hội viên NVC.`:`Hết hạn ngày ${day(m.to)}.`);ch++}}
  if(ch)save(K.users,U);return ch}
// ---- Giấy tờ tài xế: d.docs = {bl|dk|bh: {no, exp:'YYYY-MM-DD'}}; tài xế gửi cập nhật vào d.docReq, NVC duyệt rồi mới thay
const DOCS=[['bl','Bằng lái xe'],['dk','Đăng kiểm xe'],['bh','Bảo hiểm xe']],DOC_WARN=[30,7];
const expT=s=>s?new Date(s+'T23:59:59').getTime():0;
function docState(d,now){now=now||Date.now();return DOCS.map(([k,n])=>{const x=((d&&d.docs)||{})[k]||null,t=x&&expT(x.exp),days=t?Math.floor((t-now)/864e5):null;
  return {k,n,no:x?x.no:'',exp:x?x.exp:'',days,st:!t?'none':days<0?'exp':days<=DOC_WARN[0]?'soon':'ok',req:((d&&d.docReq)||{})[k]||null,why:((d&&d.docNote)||{})[k]||''}})}
const docBlocked=d=>docState(d).some(s=>s.st==='exp'); // giấy tờ quá hạn: tạm khoá nhận đơn
const docTxt=s=>s.st==='none'?'Chưa khai báo':s.st==='exp'?`Hết hạn ${-s.days} ngày`:s.days===0?'Hết hạn hôm nay':`Còn ${s.days} ngày`;
function docReq(id,k,v){const a=drivers(),d=a.find(x=>x.id===id);if(!d)return;d.docReq={...(d.docReq||{}),[k]:{no:v.no,exp:v.exp,pic:v.pic||'',t:Date.now()}};saveDrivers(a)}
function docOk(id,k,ok,why){const a=drivers(),d=a.find(x=>x.id===id),r=d&&d.docReq&&d.docReq[k];if(!r)return false;
  if(ok)d.docs={...(d.docs||{}),[k]:{no:r.no,exp:r.exp,ok:Date.now()}};d.docNote={...(d.docNote||{}),[k]:ok?'':(why||'Thông tin chưa khớp ảnh chụp')};delete d.docReq[k];saveDrivers(a);return true}
// ---- An toàn chuyến đi: o.sos = [{t, by:'Khách'|'Tài xế', x, st:'Mới'|'Đã xử lý', note}]
function sosAdd(id,by,x){let r=null;updOrder(id,o=>{r={t:Date.now(),by,x:x||'',st:'Mới'};o.sos=[...(o.sos||[]),r]});return r}
function sosDone(id,i,note){updOrder(id,o=>{const s=o.sos&&o.sos[i];if(s){s.st='Đã xử lý';s.note=note||'';s.done=Date.now()}})}
// Chuyến chở khách đi lâu bất thường: từ lúc đón khách quá 1,5 lần thời gian dự kiến (40 km/giờ, ít nhất 20 phút) + 15 phút
const rideNeed=o=>Math.max(20,Math.round((o.km||0)/40*60));
function rideLate(o,now){if(!isRide(o)||o.cancel)return null;const s=stage(o),t=o.ts&&o.ts[2];if(s<2||s>3||!t)return null;const m=Math.round(((now||Date.now())-t)/60000),need=rideNeed(o);return m>need*1.5+15?{m,need}:null}
// ---- Doanh nghiệp: chủ tài khoản (u.biz.st==='ok') thêm nhân viên u.biz.mem = [số điện thoại]; nhân viên đặt đơn "Công nợ doanh nghiệp" ghi o.biz = số chủ
function bizOf(ph){if(!ph)return null;const U=users(),me=U[ph];if(me&&me.biz&&me.biz.st==='ok')return me;return Object.values(U).find(u=>u.biz&&u.biz.st==='ok'&&(u.biz.mem||[]).includes(ph))||null}
const mKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)};
const bizOrders=(owner,list)=>(list||orders()).filter(o=>o.pay==='Công nợ doanh nghiệp'&&!o.cancel&&(o.biz||o.uid)===owner);
function bizMonths(owner,list){const u=users()[owner],P=(u&&u.biz&&u.biz.paid)||{},M={};
  bizOrders(owner,list).forEach(o=>{const k=mKey(o.t);M[k]=M[k]||{k,n:0,v:0,orders:[]};M[k].n++;M[k].v+=o.total;M[k].orders.push(o)});
  return Object.values(M).sort((a,b)=>b.k<a.k?-1:1).map(m=>({...m,paid:P[m.k]||0,due:m.k<mKey(Date.now())}))}
const bizCsv=(u,m)=>{const q=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  return '\ufeff'+[['Tháng','Mã đơn','Ngày','Người đặt','Điểm đi','Điểm đến','Loại xe','Thành tiền (đ)']].concat(m.orders.map(o=>[m.k,o.id,day(o.t),o.sn||o.uid,o.from,(o.drops||[o.to]).slice(-1)[0],o.veh,o.total]))
    .concat([['','','','','','','Tổng',m.v]]).map(r=>r.map(q).join(',')).join('\n')};
// ---- Dung lượng bộ nhớ trình duyệt (khoảng 5 MB cho mỗi trang web) và lưu trữ đơn cũ thành số tổng
const STORE_MAX=5*1024*1024,ARCH='vc_archive';
function storeUse(){let b=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);b+=(k.length+(localStorage.getItem(k)||'').length)*2}}catch(e){}return {b,max:STORE_MAX,pct:Math.round(b/STORE_MAX*1000)/10}}
const archive=()=>load(ARCH,{n:0,c:0,v:0,days:{},from:0,to:0,runs:[]});
// Gom đơn đã xong hoặc đã huỷ trước mốc 'months' tháng thành số tổng theo ngày; xoá chi tiết các đơn đó. Trả về số đơn đã gom.
function archiveOld(months){const cut=new Date();cut.setHours(0,0,0,0);cut.setMonth(cut.getMonth()-Math.max(1,months));const ct=cut.getTime(),a=orders(),A=archive(),keep=[],gone=[];
  for(const o of a){const s=stage(o);if((s===4||s===-2)&&o.t<ct)gone.push(o);else keep.push(o)}
  if(!gone.length)return 0;
  for(const o of gone){const k=day(o.t),D=A.days[k]=A.days[k]||{n:0,c:0,v:0};if(stage(o)===4){const v=o.total+money(o).rf+((o.wait&&o.wait.fee)||0);D.n++;D.v+=v;A.n++;A.v+=v}else{D.c++;A.c++}
    A.from=A.from?Math.min(A.from,o.t):o.t;A.to=Math.max(A.to||0,o.t)}
  A.runs=[...(A.runs||[]),{t:Date.now(),n:gone.length,before:ct}];save(ARCH,A);saveOrders(keep);return gone.length}
const round1=x=>Math.round(x*10)/10;
// ---- Ca trực (› caTruc): các khung giờ "6-10, 10-14, …"; ca cao điểm (caoDiem) chạy đủ soChuyen chuyến thì thưởng `thuong`.
// Tài xế đăng ký trước d.shifts = [{dt:'YYYY-MM-DD', b:'18-22', t}] trong SH_DAYS ngày tới. Thưởng ca vào bảng kê tuần.
const SH_DAYS=7;
const shBlocks=()=>String(EX.caTruc.khung||'').split(/[,;]/).map(s=>s.trim().match(/^(\d{1,2})\s*-\s*(\d{1,2})$/)).filter(Boolean).map(m=>m[1]+'-'+m[2]);
const shPeak=k=>String(EX.caTruc.caoDiem||'').split(/[,;]/).map(s=>s.replace(/\s/g,'')).includes(k);
const dKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const shT=(dt,k)=>{const [a,b]=k.split('-').map(Number),z=new Date(dt+'T00:00:00').getTime();return [z+a*3600e3,z+b*3600e3]};
const shTrips=(id,s,list)=>{const [a,b]=shT(s.dt,s.b);return (list||orders()).filter(o=>o.drv&&o.drv[3]===id&&stage(o)===4&&doneT(o)>=a&&doneT(o)<b).length};
function shState(id,s,list,now){now=now||Date.now();const [a,b]=shT(s.dt,s.b),n=shTrips(id,s,list),C=EX.caTruc,pk=shPeak(s.b),ok=n>=C.soChuyen;
  return {...s,n,pk,need:C.soChuyen,from:a,to:b,ok,bonus:pk&&ok?C.thuong:0,st:ok?'Đạt':now<a?'Sắp tới':now<b?'Đang trong ca':'Không đạt'}}
// Tổng thưởng ca của tài xế id cho các ca bắt đầu trong [from, to)
function shBonus(id,from,to,list){const d=drivers().find(x=>x.id===id);return ((d&&d.shifts)||[]).map(s=>shState(id,s,list)).filter(s=>s.from>=from&&s.from<to).reduce((t,s)=>t+s.bonus,0)}
// Đăng ký / huỷ ca. Trả về '' nếu được, hoặc lý do không được.
function shReg(id,dt,k,on){const a=drivers(),d=a.find(x=>x.id===id);if(!d)return 'Không tìm thấy tài xế';const [s]=shT(dt,k);
  if(!shBlocks().includes(k))return 'Khung giờ không có trong lịch ca';
  if(on&&s<=Date.now())return 'Ca đã bắt đầu, không đăng ký được';
  if(on&&s>Date.now()+SH_DAYS*864e5)return `Chỉ đăng ký trước tối đa ${SH_DAYS} ngày`;
  if(!on&&s-Date.now()<2*3600e3)return 'Ca sắp bắt đầu (dưới 2 giờ), không huỷ được';
  const L=(d.shifts||[]).filter(x=>!(x.dt===dt&&x.b===k));if(on)L.push({dt,b:k,t:Date.now()});d.shifts=L.filter(x=>shT(x.dt,x.b)[1]>Date.now()-60*864e5);saveDrivers(a);return ''}
// Nhu cầu: số đơn trung bình mỗi tuần theo thứ (0 = thứ Hai) và giờ, tính trên 4 tuần gần nhất
function demand(list,now){now=now||Date.now();const from=now-28*864e5,M=Array.from({length:7},()=>Array(24).fill(0));
  (list||orders()).filter(o=>o.t>=from&&o.t<now&&!(o.cancel&&o.cancel.by==='Khách'&&!o.dId)).forEach(o=>{const d=new Date(o.t);M[(d.getDay()+6)%7][d.getHours()]+=1/4});
  const max=Math.max(...M.flat());return {M,max}}
const blockDemand=(D,dow,k)=>{const [a,b]=k.split('-').map(Number);let s=0;for(let h=a;h<b;h++)s+=D.M[dow][h];return round1(s)};
// Độ phủ ca trong n ngày tới: mỗi ô {dt,dow,k,pk,dem,need,reg:[id]}
function coverage(n,list,now){now=now||Date.now();const D=demand(list,now),A=drivers().filter(d=>!d.lock),R=[],z=new Date(now);z.setHours(0,0,0,0);
  for(let i=0;i<(n||SH_DAYS);i++){const t=z.getTime()+i*864e5,dt=dKey(t),dow=(new Date(t).getDay()+6)%7;
    for(const k of shBlocks()){const dem=blockDemand(D,dow,k),reg=A.filter(d=>(d.shifts||[]).some(s=>s.dt===dt&&s.b===k)).map(d=>d.id);
      R.push({dt,dow,k,pk:shPeak(k),dem,need:dem>0?Math.max(1,Math.ceil(dem/Math.max(1,EX.caTruc.donMoiTaiXe))):0,reg,past:shT(dt,k)[1]<=now})}}
  return R}
// ---- Tài xế chấm khách sau chuyến (› danhGiaKhach): o.cRate = {star, tags, t}. Khách điểm thấp (dưới `thap`, từ `toiThieu` lượt) thì NVC được báo.
const CR_TAGS=['Đúng giờ','Lịch sự','Hướng dẫn rõ','Đóng gói kỹ','Bắt chờ lâu','Thái độ chưa tốt','Sai địa chỉ'];
function custScore(uid,list){const R=uid?(list||orders()).filter(o=>o.uid===uid&&o.cRate):[],n=R.length,r=n?round1(R.reduce((s,o)=>s+o.cRate.star,0)/n):0,tg={};
  R.forEach(o=>(o.cRate.tags||[]).forEach(t=>tg[t]=(tg[t]||0)+1));const G=EX.danhGiaKhach;
  return {n,r,txt:n?String(r.toFixed(1)).replace('.',','):'',low:n>=G.toiThieu&&r<G.thap,top:Object.entries(tg).sort((a,b)=>b[1]-a[1]).slice(0,3)}}
const custRateOpen=o=>!!o&&!!o.uid&&stage(o)===4&&!o.cRate&&Date.now()-doneT(o)<2*864e5;
function custRate(id,star,tags){let ok=false;star=Math.max(1,Math.min(5,Math.round(+star||0)));updOrder(id,o=>{if(custRateOpen(o)){o.cRate={star,tags:(tags||[]).filter(t=>CR_TAGS.includes(t)),t:Date.now()};ok=true}});return ok}
// ---- Nhật ký quản trị: vc_audit = [{t, who, k (việc), obj (đối tượng), b (trước), a (sau), x (ghi chú)}], mới nhất trước, giữ 2000 dòng.
// Không nằm trong bản sao lưu nên khôi phục dữ liệu không xoá được nhật ký.
const AUD='vc_audit';
// Người làm: nhân viên đang đăng nhập (sessionStorage vc_adm_who) hoặc email chủ tài khoản quản trị
function audit(k,obj,b,a,x){const L=load(AUD,[]),R=(load('vc_admin',null)||{}).rec,s=v=>v==null?'':typeof v==='object'?JSON.stringify(v):String(v);
  let W=null;try{W=JSON.parse(sessionStorage.getItem('vc_adm_who')||'null')}catch(e){}
  const r={t:Date.now(),who:W&&W.id!=='owner'?`${W.n} (${W.rn})`:(R&&R.email)||'Quản trị',k,obj:s(obj),b:s(b),a:s(a),x:s(x)};save(AUD,[r,...L].slice(0,2000));return r}
const auditLog=()=>load(AUD,[]);
// ---- Giữ chân khách (› giuChan): khách vắng ngayVang ngày được mã QUAYLAI; đúng ngày sinh (u.dob 'YYYY-MM-DD') được mã SINHNHAT. Mã dùng trong hanNgay ngày.
const RET_CODES={QUAYLAI:'back',SINHNHAT:'bday'};
function retainSweep(now){now=now||Date.now();const G=EX.giuChan,U=users(),O=orders(),td=new Date(now),md=pad(td.getMonth()+1)+'-'+pad(td.getDate()),yr=td.getFullYear(),to=dKey(now+G.hanNgay*864e5);let ch=0;
  for(const u of Object.values(U)){const ib=(ti,b)=>{u.inbox=[{t:now,ti,b,rd:false},...(u.inbox||[])]},give=(code,v,kind,d)=>{u.vouchers=[...(u.vouchers||[]).filter(x=>!(x.code===code&&!x.used)),{code,t:'amt',v,min:0,to,kind,sent:now,d}]};
    const last=O.filter(o=>o.uid===u.ph&&!o.cancel).reduce((m,o)=>Math.max(m,o.t),0);
    if(G.ngayVang>0&&G.giamVang>0&&last&&now-last>=G.ngayVang*864e5&&!(u.backT>last)){u.backT=now;ch++;
      give('QUAYLAI',G.giamVang,'back',`Lâu rồi chưa gặp bạn: giảm ${fmt(G.giamVang)} cho đơn tiếp theo, dùng tới ${to.slice(8)}/${to.slice(5,7)}`);
      ib(`Tặng bạn mã QUAYLAI giảm ${fmt(G.giamVang)}`,`Đã ${Math.floor((now-last)/864e5)} ngày bạn chưa đặt NVC. Nhập mã QUAYLAI khi đặt đơn, dùng tới ${to.slice(8)}/${to.slice(5,7)}.`)}
    if(G.sinhNhat>0&&u.dob&&String(u.dob).slice(5)===md&&u.bdayY!==yr){u.bdayY=yr;ch++;
      give('SINHNHAT',G.sinhNhat,'bday',`Quà sinh nhật NVC: giảm ${fmt(G.sinhNhat)}, dùng tới ${to.slice(8)}/${to.slice(5,7)}`);
      ib('🎂 Chúc mừng sinh nhật!',`NVC tặng bạn mã SINHNHAT giảm ${fmt(G.sinhNhat)}, dùng tới ${to.slice(8)}/${to.slice(5,7)}.`)}}
  if(ch)save(K.users,U);return ch}
// Hiệu quả giữ chân trong [from, now): số mã đã gửi, số đơn dùng mã, tiền NVC giảm, doanh thu đơn đó (đơn chưa huỷ)
function retainStats(from,list){const U=Object.values(users()),O=(list||orders()).filter(o=>!o.cancel&&o.t>=from),R={};
  for(const [c,k] of Object.entries(RET_CODES)){const sent=U.reduce((n,u)=>n+(u.vouchers||[]).filter(v=>v.kind===k&&v.sent>=from).length,0),use=O.filter(o=>o.promo===c);
    R[k]={code:c,sent,used:use.length,disc:use.reduce((s,o)=>s+(o.disc||0),0),rev:use.reduce((s,o)=>s+o.total,0)}}
  return R}
// ---- Thứ tự điểm giao: o.gp = [[lat,lng] điểm lấy, điểm giao 1..n] lưu lúc đặt; o.seq = thứ tự giao (chỉ số trong o.drops)
const hav=(a,b)=>{const r=x=>x*Math.PI/180,dl=r(b[0]-a[0]),dg=r(b[1]-a[1]),h=Math.sin(dl/2)**2+Math.cos(r(a[0]))*Math.cos(r(b[0]))*Math.sin(dg/2)**2;return 2*6371*Math.asin(Math.sqrt(h))*1.35};
const geoOk=o=>!!o&&Array.isArray(o.gp)&&o.gp.length===(o.drops||[]).length+1&&o.gp.every(p=>Array.isArray(p)&&isFinite(p[0])&&isFinite(p[1]));
const seqOf=o=>{const n=((o&&o.drops)||[]).length,s=o&&o.seq;return Array.isArray(s)&&s.length===n&&[...s].sort((a,b)=>a-b).every((v,i)=>v===i)?s.slice():[...Array(n).keys()]};
const stopDone=(o,k)=>!!((o.okd||[])[k]||(o.nok||[])[k]);
function routeKm(o,seq){if(!geoOk(o))return null;let d=0,p=o.gp[0];for(const k of seq){d+=hav(p,o.gp[k+1]);p=o.gp[k+1]}return round1(d)}
// Thứ tự ngắn nhất cho các điểm chưa giao (điểm đã giao giữ nguyên ở đầu). Tối đa 7 điểm còn lại thì thử mọi cách, nhiều hơn thì chọn điểm gần nhất kế tiếp.
function routeOpt(o){if(!geoOk(o)||o.drops.length<2)return null;const cur=seqOf(o),pre=cur.filter(k=>stopDone(o,k)),rest=cur.filter(k=>!stopDone(o,k));if(rest.length<2)return null;let best=null;
  const tryS=s=>{const d=routeKm(o,s);if(!best||d<best.km-1e-9)best={seq:s.slice(),km:d}};
  if(rest.length<=7){const perm=(a,l)=>{if(l===a.length){tryS([...pre,...a]);return}for(let i=l;i<a.length;i++){[a[l],a[i]]=[a[i],a[l]];perm(a,l+1);[a[l],a[i]]=[a[i],a[l]]}};perm(rest.slice(),0)}
  else{const L=rest.slice(),S=[];let p=pre.length?o.gp[pre[pre.length-1]+1]:o.gp[0];while(L.length){L.sort((a,b)=>hav(p,o.gp[a+1])-hav(p,o.gp[b+1]));const k=L.shift();S.push(k);p=o.gp[k+1]}tryS([...pre,...S])}
  const ck=routeKm(o,cur);return {...best,cur:ck,save:round1(ck-best.km),same:best.seq.join()===cur.join()}}
function setSeq(id,seq){let ok=false;updOrder(id,o=>{const n=(o.drops||[]).length;if(Array.isArray(seq)&&seq.length===n&&[...seq].sort((a,b)=>a-b).every((v,i)=>v===i)){o.seq=seq.slice();ok=true}});return ok}
// Giờ dự kiến tới từng điểm theo thứ tự giao: xe máy 25 km/giờ, xe khác 20 km/giờ, 5 phút mỗi điểm; chưa bắt đầu giao thì cộng 20 phút lấy hàng.
function stopEta(o,now){now=now||Date.now();if(!o||(o.drops||[]).length<2)return null;const s=stage(o),seq=seqOf(o),v=o.vid==='bike'?25:20,g=geoOk(o);
  const dn=seq.filter(k=>stopDone(o,k));let p=g?(dn.length&&s>=3?o.gp[dn[dn.length-1]+1]:o.gp[0]):null,t=s>=3?now:Math.max(now,o.at||0)+20*60000;
  return seq.map((k,i)=>{const done=stopDone(o,k);let tk=null;if(!done){t+=g?hav(p,o.gp[k+1])/v*3600e3:15*60000;if(g)p=o.gp[k+1];tk=t;t+=5*60000}return {k,i,a:o.drops[k],done,ok:!!(o.okd||[])[k],t:tk}})}
// Link chỉ đường cả tuyến (Google Maps): từ điểm lấy (nếu chưa lấy hàng) qua các điểm chưa giao theo thứ tự
function routeLink(o){const s=stage(o),L=seqOf(o).filter(k=>!stopDone(o,k)).map(k=>o.drops[k]);if(!L.length)return '';const e=encodeURIComponent,dst=L.pop();
  return `https://www.google.com/maps/dir/?api=1${s<2?'&origin='+e(o.from):''}&destination=${e(dst)}${L.length?'&waypoints='+e(L.join('|')):''}&travelmode=driving`}
// Tiếng Anh: chỉ tải en.js khi người dùng chọn English (hoặc link có ?lang=en); trong lúc tải ẩn trang tối đa 1,5 giây để không nháy chữ tiếng Việt
const enOn=()=>{try{const q=new URLSearchParams(location.search).get('lang');if(q==='en'||q==='vi')return q==='en';return settings().lang==='en'}catch(e){return false}};
// extra: từ điển riêng của trang (en-d.js cho app tài xế, en-a.js cho quản trị), tải sau en.js
function loadEn(extra){if(!enOn())return;const h=document.documentElement;h.lang='en';h.style.visibility='hidden';const show=()=>{h.style.visibility=''};setTimeout(show,1500);
  const add=(src,f)=>{const s=document.createElement('script');s.src=src;s.onload=f;s.onerror=f;document.head.appendChild(s)},go=()=>{try{window.VCEN&&VCEN.start()}finally{show()}};
  add('en.js',()=>extra&&window.VCEN?add(extra,go):go())}
const pathKm=P=>{let d=0;for(let i=1;i<P.length;i++)d+=hav(P[i-1],P[i]);return d};
const newId=ids=>{let n=0,id;do{id='VC'+String(Date.now()+n++).slice(-6)}while(ids.has(id));ids.add(id);return id};
// ---- Công nợ doanh nghiệp: tháng k hạn thanh toán ngày 10 tháng sau. Quá hạn thì tạm khoá "Công nợ doanh nghiệp" tới khi kế toán bấm Đã thu.
const bizDueAt=k=>{const [y,m]=k.split('-').map(Number);return new Date(y,m,10,23,59,59).getTime()};
function bizDue(owner,now,list){now=now||Date.now();const M=bizMonths(owner,list).filter(m=>m.due&&!m.paid).map(m=>({...m,at:bizDueAt(m.k)}));
  const over=M.filter(m=>now>m.at),soon=M.filter(m=>now<=m.at&&m.at-now<=EX.congNo.nhacTruocNgay*864e5);
  return {over,soon,amt:M.reduce((s,m)=>s+m.v,0),overAmt:over.reduce((s,m)=>s+m.v,0)}}
const bizLock=(owner,now)=>!!owner&&bizDue(owner,now).over.length>0;
// Nhắc chủ doanh nghiệp: trước hạn nhacTruocNgay ngày và khi đã quá hạn, mỗi tháng nhắc 1 lần mỗi loại
function bizRemind(now){now=now||Date.now();const U=users();let ch=0;
  for(const u of Object.values(U)){if(!u.biz||u.biz.st!=='ok')continue;const D=bizDue(u.ph,now),R=u.biz.rem||{},mm=k=>k.slice(5)+'/'+k.slice(0,4),ib=(ti,b)=>{u.inbox=[{t:now,ti,b,rd:false},...(u.inbox||[])];ch++};
    for(const m of D.soon)if(!R['s'+m.k]){R['s'+m.k]=now;ib(`Nhắc thanh toán công nợ tháng ${mm(m.k)}`,`Công nợ ${fmt(m.v)} (${m.n} đơn) hạn thanh toán ngày ${day(m.at)}. Quá hạn thì tạm dừng đặt trả sau.`)}
    for(const m of D.over)if(!R['o'+m.k]){R['o'+m.k]=now;ib(`Công nợ tháng ${mm(m.k)} đã quá hạn`,`Còn ${fmt(m.v)} chưa thanh toán. Đặt trả sau tạm dừng tới khi NVC nhận được tiền.`)}
    u.biz.rem=R}
  if(ch)save(K.users,U);return ch}
// Bảng kê in được (mở trong tab mới rồi bấm In hoặc Lưu PDF)
function bizPrint(u,m){const b=u.biz||{},rows=m.orders.map(o=>`<tr><td>${esc(o.id)}</td><td>${esc(day(o.t))}</td><td>${esc(o.sn||o.uid)}</td><td>${esc(o.from)} → ${esc((o.drops||[o.to]).slice(-1)[0])}</td><td>${esc(o.veh||'')}</td><td style="text-align:right">${fmt(o.total)}</td></tr>`).join('');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Bảng kê công nợ ${esc(m.k)} · ${esc(b.name)}</title><style>body{font:14px/1.5 system-ui,sans-serif;margin:32px;color:#111}h1{font-size:22px;margin:0}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border-bottom:1px solid #ccc;padding:6px;text-align:left;vertical-align:top}tfoot td{font-weight:700;border-top:2px solid #111}.m{color:#555}@media print{button{display:none}}</style></head>
<body><h1>Bảng kê công nợ tháng ${esc(m.k.slice(5))}/${esc(m.k.slice(0,4))}</h1><p class="m">NVC · Người vận chuyển<br>Khách hàng: <b>${esc(b.name)}</b> · MST ${esc(b.mst||'')}<br>Địa chỉ: ${esc(b.addr||'')}<br>Hạn thanh toán: ${esc(day(bizDueAt(m.k)))} · Trạng thái: ${m.paid?'Đã thanh toán '+esc(day(m.paid)):'Chưa thanh toán'}</p>
<table><thead><tr><th>Mã đơn</th><th>Ngày</th><th>Người đặt</th><th>Tuyến</th><th>Xe</th><th style="text-align:right">Thành tiền</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td colspan="5">Tổng ${m.n} đơn</td><td style="text-align:right">${fmt(m.v)}</td></tr></tfoot></table>
<p><button onclick="print()">In hoặc lưu PDF</button></p></body></html>`}
// ---- Lô đơn hàng loạt: o.lot = mã lô; u.lots = [{id, t, n, f (tên file)}]
const LOT_ST={done:'Đã giao',run:'Đang giao',wait:'Chờ tài xế',fail:'Không nhận',cx:'Đã huỷ'};
const lotSt=o=>{const s=stage(o);return o.cancel?'cx':o.ret||(o.nok||[]).some(Boolean)?'fail':s===4?'done':s>=1?'run':'wait'};
function lotStats(lot,list){const O=(list||orders()).filter(o=>o.lot===lot),c={n:O.length,done:0,run:0,wait:0,fail:0,cx:0};O.forEach(o=>c[lotSt(o)]++);return {...c,O}}
function lotCsv(lot,list){const q=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  return '\ufeff'+[['Mã lô','Mã đơn','Điểm lấy hàng','Điểm giao','Người nhận','SĐT người nhận','Trạng thái','Mã nhận hàng','Cước (đ)','Link theo dõi']].concat(lotStats(lot,list).O.map(o=>[lot,o.id,o.from,o.drops[0],o.rcv?.[0]?.n||'',o.rcv?.[0]?.p||'',LOT_ST[lotSt(o)],o.otp?.[0]||'',o.total,trackLink(o,0)])).map(r=>r.map(q).join(',')).join('\n')}
// ---- Đơn định kỳ: u.recur = [{id, on, f:'day'|'week'|'month', days:[0..6], dom, at:'HH:MM', from:'YYYY-MM-DD', pay, tpl (đơn mẫu), last (giờ giao của lần đã tạo), n, made}]
const RECUR_F={day:'Hằng ngày',week:'Theo thứ trong tuần',month:'Hằng tháng'},DOW_VI=['CN','T2','T3','T4','T5','T6','T7'];
const recurTxt=r=>`${r.f==='day'?'Hằng ngày':r.f==='week'?'Mỗi '+(r.days||[]).slice().sort((a,b)=>((a+6)%7)-((b+6)%7)).map(d=>DOW_VI[d]).join(', '):'Ngày '+r.dom+' hằng tháng'} lúc ${r.at}`;
function recurNext(r,after){const [h,mi]=String(r.at||'08:00').split(':').map(Number),st=Math.max(after+1,r.from?new Date(r.from+'T00:00').getTime():0),d=new Date(st);d.setHours(h,mi,0,0);if(d.getTime()<st)d.setDate(d.getDate()+1);
  for(let i=0;i<400;i++){const ok=r.f==='day'||(r.f==='week'&&(r.days||[]).includes(d.getDay()))||(r.f==='month'&&d.getDate()===+r.dom);if(ok)return d.getTime();d.setDate(d.getDate()+1);d.setHours(h,mi,0,0)}return null}
const RECUR_KEEP=['from','to','drops','rcv','what','vid','veh','km','lines','sub','total','note','gp','geo','val','ins','bv','retFee'];
const recurTpl=o=>{const t={};for(const k of RECUR_KEEP)if(o[k]!==undefined)t[k]=structuredClone(o[k]);t.disc=0;t.promo='';return t};
// Tạo đơn cho lần giao trong taoTruocGio giờ tới; lần đã lỡ (quá giờ) thì bỏ qua. Trả về danh sách đơn mới.
function recurSweep(now){now=now||Date.now();const U=users(),A=orders(),ids=new Set(A.map(o=>o.id)),made=[],H=EX.dinhKy.taoTruocGio*3600e3;let ch=0;
  for(const u of Object.values(U))for(const r of (u.recur||[])){if(!r.on)continue;let nx=recurNext(r,r.last||r.made||now-1);
    while(nx&&nx-now<=H){r.last=nx;ch++;if(nx<now){nx=recurNext(r,nx);continue}
      const own=r.pay==='Công nợ doanh nghiệp'?bizOf(u.ph):null;
      if(r.pay==='Công nợ doanh nghiệp'&&(!own||bizLock(own.ph,now))){u.inbox=[{t:now,ti:'Đơn định kỳ chưa tạo được',b:`Lần giao ${when(nx)} (${recurTxt(r)}) không tạo được vì công nợ doanh nghiệp đang tạm khoá hoặc bạn không còn trong doanh nghiệp.`,rd:false},...(u.inbox||[])];nx=recurNext(r,nx);continue}
      const id=newId(ids),o={...structuredClone(r.tpl),id,t:now,at:nx,uid:u.ph,sn:u.n,sp:u.ph,otp:(r.tpl.drops||[]).map(()=>String(1000+Math.floor(Math.random()*9000))),pics:[],cod:0,codFee:0,codDrv:0,pay:r.pay,biz:own?own.ph:'',
        eta:nx+EX.dinhKy.phutGiao*60000,manual:true,s:0,ts:[now],drv:null,chat:[],recur:r.id};
      made.push(o);r.n=(r.n||0)+1;u.inbox=[{t:now,ti:`Đã tạo đơn định kỳ ${id}`,b:`Lấy hàng lúc ${when(nx)} tại ${o.from}. Huỷ được ở tab Đơn hàng trước khi tài xế lấy hàng.`,rd:false},...(u.inbox||[])];nx=recurNext(r,nx)}}
  if(made.length)saveOrders([...made,...A]);if(ch)save(K.users,U);return made}
// Lần giao sắp tới của mọi khách trong 'hours' giờ (cho bảng điều phối)
function recurUpcoming(hours,now){now=now||Date.now();const R=[];for(const u of Object.values(users()))for(const r of (u.recur||[])){if(!r.on)continue;let nx=recurNext(r,Math.max(now,r.last||0));while(nx&&nx-now<=hours*3600e3){R.push({u,r,at:nx});nx=recurNext(r,nx)}}return R.sort((a,b)=>a.at-b.at)}
// ---- Điều phối: vị trí gần đúng của tài xế (điểm lấy của chuyến đang chở, hoặc điểm giao cuối của chuyến vừa xong)
function drvPos(d,list){const O=(list||orders()).filter(o=>o.dId===d.id&&geoOk(o)),act=O.find(o=>{const s=stage(o);return s>=2&&s<4});if(act)return act.gp[0];
  const dn=O.filter(o=>stage(o)===4).sort((a,b)=>((b.ts||[])[4]||b.t)-((a.ts||[])[4]||a.t))[0];return dn?dn.gp[dn.gp.length-1]:null}
const busy=(d,L)=>L.some(x=>x.dId===d.id&&!x.cancel&&(s=>s>=1&&s<4)(stage(x)));
function freeNear(o,list,n){const L=list||orders(),p=geoOk(o)?o.gp[0]:o.geo?o.geo.a:null;
  return drivers().filter(d=>!d.lock&&!docBlocked(d)&&!qLocked(d)&&canTake(d,{vid:o.vid})&&!busy(d,L)&&d.id!==o.dId).map(d=>{const q=drvPos(d,L);return {d,km:p&&q?round1(hav(p,q)):null}})
    .sort((a,b)=>(b.d.on?1:0)-(a.d.on?1:0)||(a.km??1e9)-(b.km??1e9)).slice(0,n||3)}
// Đơn chờ lâu chưa có tài xế, đơn sắp trễ hoặc đã trễ giờ hẹn
function dispatchBoard(now,list){now=now||Date.now();const L=list||orders(),C=EX.dieuPhoi,wait=[],late=[];
  for(const o of L){if(o.cancel||o.ret)continue;const s=stage(o);
    if(!o.dId&&o.manual&&(o.s||0)===0){const m=Math.floor((now-(o.at||o.t))/60000);if((s===0&&m>=C.choPhut)||(o.at&&o.at>now&&o.at-now<=30*60000))wait.push({o,m})}
    if(o.eta&&s>=0&&s<4&&!(s===-1)){const m=Math.round((o.eta-now)/60000);if(m<0)late.push({o,m,kind:'late'});else if(m<=C.sapTrePhut)late.push({o,m,kind:'soon'})}}
  return {wait:wait.sort((a,b)=>b.m-a.m),late:late.sort((a,b)=>a.m-b.m)}}
// Gán hoặc đổi tài xế (chưa lấy hàng). Trả về lỗi dạng chữ hoặc '' khi xong.
function assignDrv(id,dId){const d=drivers().find(x=>x.id===dId);if(!d)return 'Không tìm thấy tài xế';let err='';
  updOrder(id,o=>{const s=stage(o);if(o.cancel){err='Đơn đã huỷ';return}if(s>=2){err='Tài xế đã lấy hàng, không đổi được';return}if(o.dId===d.id){err='Tài xế này đang nhận đơn';return}
    if(o.dId)o.reasg=[...(o.reasg||[]),{t:Date.now(),from:o.dId,to:d.id}];else if(typeof pickMiss==='function')pickMiss(o,d);o.dId=d.id;o.drv=[d.n,d.plate,d.ph,d.id];o.manual=true;o.s=1;o.ts=[(o.ts||[])[0]||o.t,Date.now()]});return err}
// ---- Tài xế đang chạy: tuyến còn lại (điểm lấy chưa lấy + điểm giao chưa giao) và đơn mới nằm gần tuyến
function drvActive(d,list){return (list||orders()).filter(o=>o.dId===d.id&&!o.cancel&&!o.ret&&!isRide(o)&&geoOk(o)&&(s=>s>=1&&s<4)(stage(o))).sort((a,b)=>((a.ts||[])[1]||a.t)-((b.ts||[])[1]||b.t))}
// Các điểm dừng của mọi đơn đang chạy, đi điểm gần nhất kế tiếp; điểm giao của đơn chỉ đi sau khi đã lấy hàng đơn đó
function drvStops(d,list){const A=drvActive(d,list);if(!A.length)return [];const P=[];
  for(const o of A){const s=stage(o);if(s<2)P.push({id:o.id,k:-1,a:o.from,p:o.gp[0],o});for(const k of seqOf(o))if(!stopDone(o,k))P.push({id:o.id,k,a:o.drops[k],p:o.gp[k+1],o,need:s<2})}
  if(!P.length)return [];const R=[],got=new Set(A.filter(o=>stage(o)>=2).map(o=>o.id));let cur=P[0].p,L=P.slice();
  while(L.length){const C=L.filter(x=>x.k===-1||got.has(x.id));C.sort((a,b)=>hav(cur,a.p)-hav(cur,b.p));const x=C[0];R.push(x);if(x.k===-1)got.add(x.id);cur=x.p;L.splice(L.indexOf(x),1)}
  return R.map(({o,need,...x})=>x)}
function stopsLink(S){if(!S.length)return '';const e=encodeURIComponent,L=S.map(x=>x.a),dst=L.pop();return `https://www.google.com/maps/dir/?api=1&destination=${e(dst)}${L.length?'&waypoints='+e(L.join('|')):''}&travelmode=driving`}
function alongOffers(d,list){const L=list||orders(),S=drvStops(d,L).map(x=>x.p);if(!S.length)return [];
  // Điểm đầu tuyến: điểm lấy hàng tài xế vừa đi qua (đơn đã lấy hàng), coi như vị trí hiện tại
  const pk=drvActive(d,L).find(o=>stage(o)>=2),R=pk?[pk.gp[0],...S]:S;const base=pathKm(R),n=R.length,lim=EX.dieuPhoi.themKmToiDa;
  return L.filter(o=>!o.cancel&&!o.dId&&o.manual&&stage(o)===0&&!o.at&&!isRide(o)&&geoOk(o)&&o.drops.length===1&&canTake(d,{vid:o.vid})&&!(o.want&&o.want!==d.id)&&!blkOf(o.uid).includes(d.id))
    .map(o=>{const a=o.gp[0],b=o.gp[1];let best=Infinity;for(let i=1;i<=n;i++)for(let j=i;j<=n;j++)best=Math.min(best,pathKm([...R.slice(0,i),a,...R.slice(i,j),b,...R.slice(j)])-base);return {o,extra:round1(best)}})
    .filter(x=>x.extra<=lim).sort((x,y)=>x.extra-y.extra)}
const auditCsv=L=>{const q=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  return '\ufeff'+[['Thời gian','Người làm','Việc','Đối tượng','Trước','Sau','Ghi chú']].concat(L.map(r=>[when(r.t),r.who,r.k,r.obj,r.b,r.a,r.x])).map(r=>r.map(q).join(',')).join('\n')};
// Điểm khách chọn riêng chấm tài xế id: chỉ chuyến khách chọn đúng tài xế đó và tài xế đó chạy; bỏ đánh giá đã gỡ. r làm tròn 1 chữ số trước khi so mốc.
function pickRv(id,list){const R=(list||orders()).filter(o=>o.want===id&&o.dId===id&&o.rate&&!rateRemoved(o)),n=R.length,r=n?round1(R.reduce((s,o)=>s+o.rate.star,0)/n):0;
  return {n,r,low:R.filter(o=>o.rate.star<=3).length,hi:n>=PK.mocDanhGia&&r>=PK.mocSao,txt:n?String(r.toFixed(1)).replace('.',','):''}}
const pickHiTxt=()=>`★ ${String(PK.mocSao).replace('.',',')} trở lên từ ${PK.mocDanhGia} đánh giá khách chọn riêng`;
// Hoa hồng NVC trên phí chọn tài xế: lưu trên đơn lúc đặt (o.pickCut, 0–1); đơn cũ dùng cấu hình hiện tại.
const pickCut=o=>o&&typeof o.pickCut==='number'?o.pickCut:PK.hoaHongPhanTram/100;
const pickPaid=o=>!!(o&&o.want&&o.pickFee&&!o.pickRef&&o.dId===o.want); // phí chọn tài xế nằm trong cước (đúng tài xế được chọn chạy)
const pickRfd=o=>!!(o&&o.pkRf&&o.pkRf.st==='Đã hoàn'); // NVC đã hoàn phí chọn tài xế vì phục vụ kém
// Phần tài xế hưởng: tính trên phí đầy đủ (cả phần ưu đãi khách quen NVC chịu); bằng 0 khi NVC hoàn phí cho khách.
const pickShare=o=>pickPaid(o)&&!pickRfd(o)?vnd((o.pickFee+(o.pickDisc||0))*(1-pickCut(o))):0;
// Khách huỷ đơn có chọn tài xế: trước khi tài xế được chọn nhận → hoàn đủ; sau khi nhận / xác nhận lịch → giữ lại (100 − huyHoanPhanTram)% phí chọn bù cho tài xế.
// Chỉ áp dụng khi khách trả qua app (tiền mặt chưa thu được nên không giữ). Trả về {fee, keep, back}.
function pickCancel(o){const f=o&&o.want&&o.pickFee&&!o.pickRef&&o.dId===o.want&&!isCash(o)?o.pickFee:0,keep=f?Math.round(f*(1-PK.huyHoanPhanTram/100)/1000)*1000:0;return {fee:f,keep,back:f-keep}}
const pkKeepShare=o=>o&&o.cancel&&o.pkKeep?vnd(o.pkKeep*(1-pickCut(o))):0; // phần tài xế được bù khi khách huỷ
// Tài xế tắt nhận khách chọn riêng (d.pkOff) thì không hiện trong danh sách chọn; d.areas: khu vực hay chạy (chuỗi, ngăn bởi dấu phẩy)
const areasOf=d=>String((d&&d.areas)||'').split(/[,;]/).map(s=>s.trim()).filter(Boolean);
const areaHit=(d,txt)=>{const t=String(txt||'').toLowerCase();return areasOf(d).find(a=>t.includes(a.toLowerCase()))||''};
// Bảng kê tuần (thứ Hai 0:00 → thứ Hai tuần sau). wk = thời điểm đầu tuần (ms).
const weekOf=t=>{const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getTime()};
const weekTxt=wk=>{const a=new Date(wk),b=new Date(wk+6*864e5),p=n=>String(n).padStart(2,'0');return `${p(a.getDate())}/${p(a.getMonth()+1)} – ${p(b.getDate())}/${p(b.getMonth()+1)}/${b.getFullYear()}`};
const doneT=o=>(o.ts&&o.ts[4])||o.t;
function weekStmt(id,wk,list){const L=list||orders(),end=wk+7*864e5,D=L.filter(o=>o.drv&&o.drv[3]===id&&stage(o)===4&&doneT(o)>=wk&&doneT(o)<end),
    C=L.filter(o=>o.cancel&&o.pkKeep&&o.dId===id&&o.cancel.t>=wk&&o.cancel.t<end);
  const r={wk,id,trips:D.length,cuoc:0,pick:0,keep:0,lost:0,tip:0,wait:0,claim:0,other:0,cash:0,inc:0,net:0,bonus:bonusFor(D.length),shift:shBonus(id,wk,end,L)};
  r.inc+=r.bonus+r.shift;r.net-=r.bonus+r.shift;
  D.forEach(o=>{const m=money(o),p=pickShare(o);r.pick+=p;r.tip+=m.tip;r.wait+=m.wf;r.claim+=m.cl;r.other+=m.cd+vnd(m.rf*(1-FEE));r.cuoc+=m.fee-p-m.wf-vnd(m.rf*(1-FEE));r.cash+=m.cash;r.inc+=m.inc;r.net+=m.net;
    if(pickRfd(o))r.lost+=vnd((o.pickFee+(o.pickDisc||0))*(1-pickCut(o)))});
  C.forEach(o=>{const k=pkKeepShare(o);r.keep+=k;r.inc+=k;r.net-=k});
  const d=drivers().find(x=>x.id===id),S=((d&&d.settle)||[]).filter(x=>x.wk===wk&&x.st==='Đã xác nhận');r.paid=S.reduce((s,x)=>s+x.a,0);r.done=!!S.length;r.orders=D;r.cancels=C;return r}
const stmtCsv=rows=>{const q=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  return '\ufeff'+[['Tuần','Mã tài xế','Tài xế','Số chuyến','Cước (sau hoa hồng)','Phí khách chọn','Bù khách huỷ','Bị hoàn phí chọn','Tiền bo','Phí chờ','Thưởng tuần','Thưởng ca trực','Trừ bồi thường hàng','Khác (thu hộ, chiều về)','Tổng thu nhập','Tài xế cầm tiền mặt','Còn lại (+ tài xế nộp / − NVC trả)','Trạng thái']]
    .concat(rows.map(r=>{const d=drivers().find(x=>x.id===r.id)||{};return [weekTxt(r.wk),r.id,d.n||'',r.trips,r.cuoc,r.pick,r.keep,-r.lost,r.tip,r.wait,r.bonus,r.shift||0,-r.claim,r.other,r.inc,r.cash,r.net,r.done?'Đã thanh toán':'Chưa thanh toán']}))
    .map(x=>x.map(q).join(',')).join('\n')}
// Ưu đãi khách quen: số chuyến đã xong của khách uid với tài xế id
const tripsWith=(uid,id,list)=>uid?(list||orders()).filter(o=>o.uid===uid&&o.drv&&o.drv[3]===id&&stage(o)===4).length:0;
const pickDiscFor=(uid,id,list)=>{const u=uid&&users()[uid];return u&&(u.fav||[]).includes(id)&&tripsWith(uid,id,list)>=PK.quenSoChuyen?Math.min(PK.quenGiam,PK.phi):0};
// Số phút giữ đơn cho tài xế được chọn: đặt trước giờ thì giữ tới trước giờ đón giuTruocGio giờ
const pickHoldMin=at=>at?Math.max(PK.giuPhut,Math.floor((at-PK.giuTruocGio*3600e3-Date.now())/60000)):PK.giuPhut;
// Đánh giá gần nhất của tài xế (bỏ đánh giá đã gỡ); trả lời của tài xế bị NVC ẩn thì không kèm
function drvReviews(id,n,list){return (list||orders()).filter(o=>o.drv&&o.drv[3]===id&&o.rate&&!rateRemoved(o)&&stage(o)===4).sort((a,b)=>b.t-a.t).slice(0,n||99)
  .map(o=>({id:o.id,t:o.t,star:o.rate.star,tags:o.rate.tags||[],msg:o.rate.msg||'',pick:o.want===id,reply:o.rate.reply&&o.rate.reply.st!=='Đã ẩn'?o.rate.reply.x:''}))}
// NVC duyệt yêu cầu hoàn phí chọn tài xế (o.pkRf = {why,t,st,drv?,reply?}): ok → hoàn vào Ví NVC của khách
function pickRefund(id,ok,reply){const a=orders(),o=a.find(x=>x.id===id);if(!o||!o.pkRf||o.pkRf.st!=='Chờ duyệt')return false;
  o.pkRf.st=ok?'Đã hoàn':'Từ chối';o.pkRf.reply=reply||'';o.pkRf.done=Date.now();
  if(ok){const f=o.pickFee||0;o.pkRf.a=f;if(o.uid)updUser(o.uid,u=>{u.pays=u.pays||{};u.pays.wallet=(u.pays.wallet||0)+f;u.pays.tx=[{t:Date.now(),x:'Hoàn phí chọn tài xế (phục vụ chưa tốt) đơn '+o.id,a:f},...(u.pays.tx||[])]})}
  saveOrders(a);return true}
// Trùng lịch: cùng tài xế có 2 chuyến đặt trước (đã nhận hoặc đang giữ riêng) cách nhau ít hơn thời gian chạy chuyến trước + 1 giờ
function pickClash(list){const L=(list||orders()).filter(o=>o.at&&!o.cancel&&o.at>Date.now()-3600e3&&stage(o)<4&&(o.dId||(o.want&&wantLeft(o)>0))),by={},out=[];
  L.forEach(o=>{const d=o.dId||o.want;(by[d]=by[d]||[]).push(o)});
  for(const d in by){const a=by[d].sort((x,y)=>x.at-y.at);for(let i=1;i<a.length;i++){const p=a[i-1],need=((p.km||0)/40+1)*3600e3;if(a[i].at-p.at<need)out.push({d,a:p,b:a[i]})}}
  return out}
// Số chuyến đã xong trước đơn o của cùng khách với tài xế id (khách quen)
const repeatN=(o,id,list)=>{id=id||o.dId||o.want;if(!id||!o.uid)return 0;return (list||orders()).filter(x=>x.id!==o.id&&x.uid===o.uid&&x.drv&&x.drv[3]===id&&stage(x)===4&&x.t<o.t).length};
// Lý do tài xế không nhận đơn khách chọn
const PICK_WHY=['Đang chạy chuyến khác','Quá xa điểm đón','Đã nghỉ, không chạy nữa','Lý do khác'];
const wantLeft=o=>o.want&&!o.wantNo&&!o.dId?Math.ceil(((o.wantT||o.t)+(o.wantMin||PK.giuPhut)*60000-Date.now())/60000):0; // phút còn giữ đơn cho tài xế được chọn
const canSee=(d,o)=>canTake(d,o)&&(wantLeft(o)<=0||o.want===d.id)&&!qLocked(d)&&!blkOf(o.uid).includes(d.id)&&!(d.blkU||[]).includes(o.uid);
// Phí chọn tài xế (gia-cuoc.json › chonTaiXe.phi, mặc định 500.000 đ) cộng vào cước, lưu ở o.pickFee.
// Tài xế khác nhận đơn (tài xế được chọn bận hoặc hết giờ giữ đơn) → bỏ khoản phí này: trừ khỏi cước, khách trả qua app thì hoàn vào Ví NVC.
const PICK_FEE0=500000,PICK_LINE='Phí chọn tài xế';
function pickMiss(o,d){if(!o.want||!o.pickFee||o.pickRef||o.cancel||(d&&d.id===o.want))return false;const f=o.pickFee;
  o.total-=f;o.sub=(o.sub||0)-f;o.lines=(o.lines||[]).filter(l=>!String(l[0]).startsWith(PICK_LINE));o.pickRef=Date.now();
  const back=!isCash(o);
  if(back&&o.uid)updUser(o.uid,u=>{u.pays=u.pays||{};u.pays.wallet=(u.pays.wallet||0)+f;u.pays.tx=[{t:Date.now(),x:'Hoàn phí chọn tài xế đơn '+o.id,a:f},...(u.pays.tx||[])]});
  o.chat=[...(o.chat||[]),{f:'d',x:`Tài xế ${o.wantN||''} bạn chọn không nhận được${o.wantWhy?' ('+o.wantWhy.toLowerCase()+')':''}. NVC ${back?'đã hoàn '+fmt(f)+' phí chọn tài xế vào Ví NVC':'đã bỏ '+fmt(f)+' phí chọn tài xế, bạn trả ít hơn'}.${d?` Tài xế ${d.n} sẽ phục vụ bạn.`:' NVC đang tìm tài xế khác cho bạn, hoặc bạn tự chọn tài xế khác trong màn theo dõi đơn.'}`,t:Date.now()}];return true}
// Khách chọn lại tài xế khác khi tài xế đã chọn không nhận (đơn chưa có tài xế, phí đã hoàn/bỏ). Trả về lỗi (chuỗi) hoặc ''.
// Thu lại phí chọn tài xế: tiền mặt thì cộng vào cước; trả qua app thì trừ Ví NVC (ví không đủ thì báo lỗi).
function pickAgain(id,d){let err='';const a=orders(),o=a.find(x=>x.id===id);
  if(!o||o.cancel||o.dId||!o.want||!(o.pickRef||o.wantNo))return 'Đơn này không chọn lại tài xế được nữa.';
  if(d.id===o.want||(o.wantHist||[]).some(h=>h.id===d.id))return 'Tài xế này đã không nhận đơn của bạn.';
  const f=PK.phi,back=!isCash(o);
  if(back&&o.uid){const u=users()[o.uid],w=(u&&u.pays&&u.pays.wallet)||0;if(w<f)return `Ví NVC còn ${fmt(w)}, chưa đủ ${fmt(f)} phí chọn tài xế. Nạp thêm ví hoặc để NVC tự tìm tài xế.`;
    updUser(o.uid,u=>{u.pays.wallet-=f;u.pays.tx=[{t:Date.now(),x:'Phí chọn lại tài xế đơn '+o.id,a:-f},...(u.pays.tx||[])]})}
  if(!o.pickRef){o.total-=o.pickFee||0;o.sub=(o.sub||0)-(o.pickFee||0);o.lines=(o.lines||[]).filter(l=>!String(l[0]).startsWith(PICK_LINE))}
  o.wantHist=[...(o.wantHist||[]),{id:o.want,n:o.wantN,why:o.wantWhy||'',t:Date.now()}];
  Object.assign(o,{want:d.id,wantN:d.n,wantNo:false,wantWhy:'',pickRef:0,wantT:Date.now(),wantMin:PK.giuPhut,pickFee:f,pickCut:PK.hoaHongPhanTram/100});
  o.total+=f;o.sub=(o.sub||0)+f;o.lines=[...(o.lines||[]),[`${PICK_LINE} ${d.n}`,f]];
  o.chat=[...(o.chat||[]),{f:'d',x:`Bạn đã chọn lại tài xế ${d.n}. NVC giữ ${isRide(o)?'chuyến':'đơn'} cho ${d.n} ${PK.giuPhut} phút.`,t:Date.now()}];
  saveOrders(a);return err}
// Gọi khi mở trang/vẽ lại: đơn đã hết giờ giữ cho tài xế được chọn (hoặc tài xế đó bấm không nhận, trả đơn) mà chưa hoàn phí → hoàn
function pickSweep(){const a=orders();let ch=false;for(const o of a)if(o.want&&o.pickFee&&!o.pickRef&&!o.cancel&&o.dId!==o.want&&wantLeft(o)<=0&&pickMiss(o,o.dId?{id:o.dId,n:o.drv?o.drv[0]:''}:null))ch=true;if(ch)saveOrders(a);return ch}
const earn=o=>money(o).inc; // tài xế nhận theo giá trước khuyến mãi, VC chịu phần giảm giá

// ---- Đối soát tiền giữa tài xế và công ty
// Khách trả tiền mặt (hoặc người nhận trả) → tài xế cầm tiền cước.
// Thu hộ (COD): công ty KHÔNG tham gia. Tài xế ứng tiền hàng cho người gửi lúc lấy hàng, thu lại của người nhận → không vào đối soát.
//   Phí thu hộ nằm trong cước; tài xế hưởng phần codDrv (mặc định 100%), không bị chia hoa hồng.
// Ví VC, chuyển khoản, thẻ, ví liên kết, công nợ doanh nghiệp → tiền về tài khoản công ty. Tiền bo khách trả qua app → về công ty.
// Mỗi đơn: net = tiền tài xế cầm − thu nhập tài xế. net > 0: tài xế nộp lại công ty. net < 0: công ty trả tài xế.
const CASH_PAY=['Tiền mặt','Người nhận trả'];
const isCash=o=>CASH_PAY.includes(o.pay);
function money(o){const cf=o.codFee||0,cd=o.codDrv??cf,rf=o.ret&&o.ret.done?o.ret.fee||0:0,pf=pickPaid(o)?o.pickFee:0,W=o.wait&&o.wait.fee||0,wf=vnd(W*(1-FEE)),fee=vnd((o.total+(o.disc||0)-cf-pf)*(1-FEE))+pickShare(o)+vnd(rf*(1-FEE))+wf,tip=(o.rate&&o.rate.tip)||0,cl=o.claim&&o.claim.st==='Đã bồi thường'?o.claim.drv||0:0,cash=(isCash(o)?o.total:0)+rf+(W&&o.wait.cash?W:0),cod=o.cod||0;
  return {fee,tip,cd,rf,wf,cl,inc:fee+tip+cd-cl,cash,cod,hold:cash,net:cash-fee-tip-cd+cl}}
const drvDone=(id,list)=>(list||orders()).filter(o=>o.drv&&o.drv[3]===id&&stage(o)===4);
// Khoản nộp/trả: {id,t,a,how,st,note}. a > 0: tài xế nộp công ty. a < 0: công ty trả tài xế. st: Chờ xác nhận | Đã xác nhận | Từ chối
function ledger(id,list){const d=drivers().find(x=>x.id===id)||{},S=(d.settle||[]).slice().sort((x,y)=>y.t-x.t),done=drvDone(id,list);
  const kc=(list||orders()).filter(o=>o.cancel&&o.pkKeep&&o.dId===id); // bù phí chọn khi khách huỷ: NVC trả tài xế
  const W={};done.forEach(o=>{const w=weekOf(doneT(o));W[w]=(W[w]||0)+1});const shift=shBonus(id,0,Infinity,list),bonus=Object.values(W).reduce((s,n)=>s+bonusFor(n),0)+shift; // thưởng tuần + thưởng ca trực: NVC trả tài xế
  const owe=done.reduce((s,o)=>s+money(o).net,0)-kc.reduce((s,o)=>s+pkKeepShare(o),0)-bonus,ok=S.filter(x=>x.st==='Đã xác nhận'),wait=S.filter(x=>x.st==='Chờ xác nhận');
  const paid=ok.reduce((s,x)=>s+x.a,0);
  return {done,kc,bonus,shift,S,owe,paid,wait:wait.reduce((s,x)=>s+x.a,0),bal:owe-paid}}
function addSettle(id,e){const a=drivers(),d=a.find(x=>x.id===id);if(!d)return;d.settle=[...(d.settle||[]),{id:'S'+Date.now().toString(36),t:Date.now(),...e}];saveDrivers(a)}
function setSettle(id,sid,fn){const a=drivers(),d=a.find(x=>x.id===id),x=d&&(d.settle||[]).find(y=>y.id===sid);if(x){fn(x);saveDrivers(a)}}
// Thông tin công ty nhận tiền (gia-cuoc.json › congTy ghi đè được)
const CTY0={"ten":"Công ty CP Ladacos Việt Nam","mst":"0106359504","diaChi":"14-15A, Tầng 7, Tòa nhà Charmvit, Số 117 Trần Duy Hưng, Phường Yên Hòa, Thành phố Hà Nội, Việt Nam","email":"ladacos2013@gmail.com","nganHang":{"ten":"VPBank – Chi nhánh Thăng Long","maBin":"970432","soTk":"61605789","chuTk":"CONG TY CP LADACOS VIET NAM"}};
const qrPay=(b,amt,info)=>`https://img.vietqr.io/image/${b.maBin}-${b.soTk}-compact2.png?amount=${Math.max(0,Math.round(amt))}&addInfo=${encodeURIComponent(info)}&accountName=${encodeURIComponent(b.chuTk)}`;

// Giờ giao dự kiến: VC hứa dư ra một chút để thường giao SỚM hơn hứa
// Trễ từ LATE_MIN phút: tự tặng mã. Trễ dưới ONTIME_MIN phút vẫn ghi là đúng hẹn.
const LATE_MIN=59,ONTIME_MIN=15,LATE_GIFT={code:'XINLOI20K',t:'amt',v:20000,min:0};
const doneAt=o=>stage(o)!==4?null:o.manual?((o.ts||[])[4]||null):(o.at||o.t)+4*SIM;
// Giờ kèm ngày khi không phải hôm nay: '21:00' hoặc '12:00 ngày 17/12'
const dueTxt=t=>{const a=new Date(t),b=new Date();return when(t).slice(0,5)+(a.toDateString()===b.toDateString()?'':` ngày ${pad(a.getDate())}/${pad(a.getMonth()+1)}`)};
// Ghép đơn: o.eta = hạn giao (21:00 trong ngày nếu đặt trước giờ chốt, không thì 12:00 hôm sau).
// Còn bao nhiêu phút đến hạn (âm = đã quá hạn); null nếu không phải đơn ghép
const dueLeft=o=>o.pool&&o.eta?Math.round((o.eta-Date.now())/60000):null;
// Hai đơn ghép cùng hướng: điểm lấy cách nhau ≤ 5 km và hướng đi lệch nhau ≤ 45°. o.geo = {a:[lat,lng] điểm lấy, b:[lat,lng] điểm giao cuối}
function sameWay(x,y){if(!x.geo||!y.geo)return false;const r=v=>v*Math.PI/180;
  const km=(p,q)=>{const dl=r(q[0]-p[0]),dg=r(q[1]-p[1]),h=Math.sin(dl/2)**2+Math.cos(r(p[0]))*Math.cos(r(q[0]))*Math.sin(dg/2)**2;return 2*6371*Math.asin(Math.sqrt(h))};
  const brg=g=>Math.atan2(r(g.b[1]-g.a[1])*Math.cos(r(g.a[0])),r(g.b[0]-g.a[0]))*180/Math.PI;
  const dif=Math.abs(((brg(x.geo)-brg(y.geo))%360+540)%360-180);return km(x.geo.a,y.geo.a)<=5&&dif<=45}
function etaNote(o){ // {txt, kind:'ok'|'late'|'wait'}
  if(!o.eta||o.cancel||o.ret)return null;const d=doneAt(o),hm=dueTxt,G=isRide(o)?'Đến nơi':'Giao',g=G.toLowerCase();
  if(d){const m=Math.round((o.eta-d)/60000);return m>=1?{txt:o.pool?`${G} lúc ${hm(d)}, trước hạn ghép đơn`:`${G} lúc ${hm(d)}, sớm hơn dự kiến ${m} phút`,kind:'ok'}:m>-ONTIME_MIN?{txt:`${G} lúc ${hm(d)}, đúng hẹn`,kind:'ok'}:{txt:`${G} lúc ${hm(d)}, trễ ${-m} phút so với hẹn${o.lateGift?'. NVC đã tặng bạn mã '+o.lateGift+' để xin lỗi':''}`,kind:'late'}}
  const now=Date.now();if(now<=o.eta)return {txt:o.pool?`Ghép đơn: giao trước ${hm(o.eta)}`:`Dự kiến ${g} trước ${hm(o.eta)}`,kind:'wait'};
  return {txt:`${isRide(o)?'Chuyến':'Đơn'} ${o.pool?'ghép đã quá hạn':'đang chậm hơn dự kiến'} ${Math.round((now-o.eta)/60000)} phút. Trễ từ ${LATE_MIN} phút, NVC tự tặng bạn mã giảm giá 20.000 đ`,kind:'late'};
}
// Thời lượng dễ đọc: '25 phút', '1 giờ 5 phút', '2 giờ'
const dur=m=>m>=60?`${Math.floor(m/60)} giờ${m%60?' '+m%60+' phút':''}`:`${m} phút`;
// Giờ giao dạng to để hiện nổi bật: {kind:'ok'|'late'|'wait', lb nhãn, big giờ to, day ngày (nếu khác hôm nay), sub dòng phụ}
function etaBig(o){const n=etaNote(o);if(!n)return null;const d=doneAt(o),hm=t=>when(t).slice(0,5),dy=t=>dueTxt(t).slice(5).trim(),cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const g=isRide(o)?'đến nơi':'giao';
  if(d)return {kind:n.kind,lb:isRide(o)?'Đã đến nơi lúc':'Đã giao lúc',big:hm(d),day:dy(d),sub:cap(n.txt.replace(/^(Giao|Đến nơi) lúc [^,]+, /,''))};
  const m=Math.round((o.eta-Date.now())/60000);
  if(n.kind==='wait')return {kind:'wait',lb:o.pool?'Hạn giao ghép đơn':`Dự kiến ${g} trước`,big:hm(o.eta),day:dy(o.eta),sub:m<1?`Sắp đến giờ hẹn ${g}`:`Còn khoảng ${dur(m)}`};
  return {kind:'late',lb:o.pool?'Đơn ghép đã quá hạn':'Đang chậm so với hẹn',big:'+'+dur(-m),day:'',sub:`Hẹn ${g} trước ${dueTxt(o.eta)}. Trễ từ ${LATE_MIN} phút, NVC tự tặng bạn mã giảm giá 20.000 đ`}}
// Link theo dõi cho người nhận: thông tin chính gói trong link để mở được trên máy khác
function b64e(o){return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function b64d(s){try{return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/')))))}catch(e){return null}}
// noOtp: link in trên nhãn dán gói hàng, không kèm mã nhận hàng (ai cầm gói hàng cũng quét được)
function trackLink(o,i,noOtp){
  const snap={id:o.id,t:o.t,kind:o.kind||'',pax:o.pax||0,from:o.from,a:(o.drops||[o.to])[i],rn:o.rcv?.[i]?.n||'',sn:o.sn||'',veh:o.veh,eta:o.eta||0,otp:isRide(o)||noOtp?'':o.otp?.[i]||'',g:geoOk(o)?[o.gp[0],o.gp[i+1]].map(p=>p.map(v=>Math.round(v*1e4)/1e4)):null,cod:i===0?o.cod||0:0,fee:i===0&&o.pay==='Người nhận trả'?o.total:0,drv:o.drv?[o.drv[0],o.drv[1],o.drv[2]]:null};
  return new URL(`track.html?id=${encodeURIComponent(o.id)}&d=${i}${settings().lang==='en'?'&lang=en':''}#${b64e(snap)}`,location.href).href;
}

// Khuyến mãi mẫu
const PROMO0=[
  {code:'VCMOI',t:'pct',v:20,max:30000,min:0,first:true,on:true,d:'Giảm 20% đơn đầu tiên, tối đa 30.000 đ'},
  {code:'GIAM10K',t:'amt',v:10000,min:50000,on:true,per:3,d:'Giảm 10.000 đ cho đơn từ 50.000 đ, mỗi khách 3 lần'},
  {code:'XETAI50',t:'amt',v:50000,min:300000,veh:'truck',on:true,d:'Giảm 50.000 đ cho xe van, xe tải, đơn từ 300.000 đ'}];
function promos(){const p=load(K.promos,null);if(p)return p;save(K.promos,PROMO0);return structuredClone(PROMO0)}
const savePromos=a=>save(K.promos,a);
// Tìm mã: ưu tiên mã riêng của khách (quà giới thiệu, đổi điểm), sau đó mã chung
function findPromo(code,u){
  code=String(code||'').trim().toUpperCase();if(!code)return null;
  const vi=u?(u.vouchers||[]).findIndex(v=>v.code===code&&!v.used):-1;
  if(vi>=0)return {...u.vouchers[vi],vi};
  const p=promos().find(p=>p.code===code);return p?{...p}:null;
}
function promoDisc(p,sub,vid,uOrders){
  if(!p)return {msg:'Mã không đúng hoặc không tồn tại'};
  if(p.on===false)return {msg:'Mã đã ngừng áp dụng'};
  if(p.to&&Date.now()>new Date(p.to+'T23:59:59').getTime())return {msg:'Mã đã hết hạn'};
  const used=(uOrders||[]).filter(o=>!o.cancel);
  if(p.first&&used.length)return {msg:'Mã chỉ dùng cho đơn đầu tiên'};
  if(p.veh==='truck'&&(vid==='bike'||RIDE_VEH.includes(vid)))return {msg:'Mã chỉ dùng cho giao hàng bằng xe van, xe tải'};
  if(p.veh==='bike'&&vid!=='bike')return {msg:'Mã chỉ dùng cho xe máy'};
  if(sub<(p.min||0))return {msg:`Đơn từ ${fmt(p.min)} mới dùng được mã này`};
  if(p.per&&p.vi==null&&used.filter(o=>o.promo===p.code).length>=p.per)return {msg:'Bạn đã dùng hết lượt của mã này'};
  let d=p.t==='pct'?sub*p.v/100:p.v;if(p.max)d=Math.min(d,p.max);d=Math.min(d,sub);
  return {d:vnd(d),p};
}

// ---- Mã QR (ISO 18004: chế độ byte, mức sửa lỗi M, phiên bản 1–40, mặt nạ 0). qrSvg trả về hình SVG.
const QR_EC=[0,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28],
  QR_NB=[0,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49];
function qrMatrix(text){const by=[...new TextEncoder().encode(String(text))];
  const raw=v=>{let r=(16*v+128)*v+64;if(v>=2){const n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>=7)r-=36}return r};
  let ver=1,cap=0;for(;ver<=40;ver++){cap=Math.floor(raw(ver)/8)-QR_EC[ver]*QR_NB[ver];if(4+(ver<10?8:16)+by.length*8<=cap*8)break}
  if(ver>40)return null;
  const bits=[],put=(v,n)=>{for(let i=n-1;i>=0;i--)bits.push((v>>>i)&1)};
  put(4,4);put(by.length,ver<10?8:16);by.forEach(b=>put(b,8));put(0,Math.min(4,cap*8-bits.length));put(0,(8-bits.length%8)%8);
  for(let p=0xEC;bits.length<cap*8;p^=0xEC^0x11)put(p,8);
  const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>a<<1|b,0));
  const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x}return z};
  const ecl=QR_EC[ver],dv=Array(ecl).fill(0);dv[ecl-1]=1;let root=1;
  for(let i=0;i<ecl;i++){for(let j=0;j<ecl;j++){dv[j]=mul(dv[j],root);if(j+1<ecl)dv[j]^=dv[j+1]}root=mul(root,2)}
  const rs=d=>{const r=Array(ecl).fill(0);for(const b of d){const f=b^r.shift();r.push(0);dv.forEach((c,i)=>r[i]^=mul(c,f))}return r};
  const nb=QR_NB[ver],rc=Math.floor(raw(ver)/8),ns=nb-rc%nb,sl=Math.floor(rc/nb),B=[];
  for(let i=0,k=0;i<nb;i++){const d=data.slice(k,k+sl-ecl+(i<ns?0:1));k+=d.length;const e=rs(d);if(i<ns)d.push(0);B.push(d.concat(e))}
  const cw=[];for(let i=0;i<B[0].length;i++)B.forEach((b,j)=>{if(i!==sl-ecl||j>=ns)cw.push(b[i])});
  const n=ver*4+17,M=[...Array(n)].map(()=>Array(n).fill(false)),F=[...Array(n)].map(()=>Array(n).fill(false)),set=(x,y,v)=>{M[y][x]=v;F[y][x]=true};
  for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
  for(const [cx,cy] of [[3,3],[n-4,3],[3,n-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const x=cx+dx,y=cy+dy;if(x>=0&&x<n&&y>=0&&y<n){const d=Math.max(Math.abs(dx),Math.abs(dy));set(x,y,d!==2&&d!==4)}}
  if(ver>1){const na=Math.floor(ver/7)+2,st=ver===32?26:Math.ceil((ver*4+4)/(na*2-2))*2,P=[6];for(let p=n-7;P.length<na;p-=st)P.splice(1,0,p);
    P.forEach((a,i)=>P.forEach((b,j)=>{if((i===0&&j===0)||(i===0&&j===na-1)||(i===na-1&&j===0))return;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(a+dx,b+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1)}))}
  const fmtB=()=>{let r=0;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);return r^0x5412},drawF=()=>{const b=fmtB(),g=i=>((b>>>i)&1)===1;
    for(let i=0;i<=5;i++)set(8,i,g(i));set(8,7,g(6));set(8,8,g(7));set(7,8,g(8));for(let i=9;i<15;i++)set(14-i,8,g(i));
    for(let i=0;i<8;i++)set(n-1-i,8,g(i));for(let i=8;i<15;i++)set(8,n-15+i,g(i));set(8,n-8,true)};
  drawF();
  if(ver>=7){let r=ver;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1F25);const b=ver<<12|r;for(let i=0;i<18;i++){const v=((b>>>i)&1)===1,a=n-11+i%3,c=Math.floor(i/3);set(a,c,v);set(c,a,v)}}
  let k=0;for(let r=n-1;r>=1;r-=2){if(r===6)r=5;for(let v=0;v<n;v++)for(let j=0;j<2;j++){const x=r-j,y=((r+1)&2)===0?n-1-v:v;if(!F[y][x]&&k<cw.length*8){M[y][x]=((cw[k>>>3]>>>(7-(k&7)))&1)===1;k++}}}
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(!F[y][x]&&(x+y)%2===0)M[y][x]=!M[y][x];
  return M}
function qrSvg(text,label){const M=qrMatrix(text);if(!M)return '';const n=M.length;let d='';M.forEach((r,y)=>r.forEach((v,x)=>{if(v)d+=`M${x+4} ${y+4}h1v1h-1z`}));
  return `<svg class="qr" viewBox="0 0 ${n+8} ${n+8}" role="img" aria-label="${esc(label||'Mã QR')}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`}
// Mã đơn đọc được từ nội dung QR (link theo dõi) hoặc chữ gõ tay
const qrOrderId=s=>{s=String(s||'').trim();try{const u=new URL(s);const id=u.searchParams.get('id');if(id)return id.toUpperCase()}catch(e){}const m=s.toUpperCase().match(/\b(VC\d{4,})\b/);return m?m[1]:''};
// Nhãn dán gói hàng (mỗi điểm giao một nhãn): mã đơn, người gửi, người nhận, địa chỉ, thu hộ, QR mở trang theo dõi (không có mã nhận hàng)
function labelHtml(L){const one=(o,k)=>{const r=o.rcv?.[k]||{},cod=k===0&&o.cod?o.cod:0,fee=k===0&&o.pay==='Người nhận trả'?o.total:0,n=o.drops.length;
    return `<section class="lb"><div class="hd"><b>NVC</b><span>${esc(o.id)}${n>1?` · ${k+1}/${n}`:''}</span></div>
    <div class="bd"><div class="tx"><p class="k">Người nhận</p><p class="v">${esc(r.n||'')} · ${esc(showPh(r.p||''))}</p><p class="a">${esc(o.drops[k])}</p>
    <p class="k">Người gửi</p><p>${esc(o.sn||'')} · ${esc(showPh(o.sp||o.uid||''))}<br>${esc(o.from)}</p>
    <p class="k">Hàng</p><p>${esc(o.what||'')}${o.veh?' · '+esc(o.veh):''}</p></div><div class="q">${qrSvg(trackLink(o,k,true),'Mã QR theo dõi đơn '+o.id)}<small>Quét để theo dõi</small></div></div>
    <div class="ft">${cod||fee?`<b>Thu người nhận: ${fmt(cod+fee)}</b>`:'<b>Không thu tiền người nhận</b>'}<span>${esc(day(o.t))}</span></div></section>`};
  const S=L.flatMap(o=>(o.drops||[o.to]).map((_,k)=>one(o,k))).join('');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Nhãn vận đơn NVC</title><style>
@page{size:100mm 150mm;margin:0}body{margin:0;font:13px/1.35 system-ui,sans-serif;color:#000;background:#eee}
.lb{width:100mm;height:150mm;box-sizing:border-box;padding:6mm;background:#fff;margin:0 auto 6mm;display:flex;flex-direction:column;page-break-after:always;break-after:page}
.hd{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #000;padding-bottom:3mm}.hd b{font-size:22px;background:#000;color:#fff;padding:0 6px;border-radius:4px}.hd span{font-size:20px;font-weight:800}
.bd{display:flex;gap:4mm;flex:1;padding-top:3mm}.tx{flex:1}.k{margin:2mm 0 0;font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#444}.tx p{margin:0}.v{font-size:16px;font-weight:800}.a{font-size:15px;font-weight:700}
.q{width:34mm;text-align:center}.q svg{width:34mm;height:34mm}.q small{font-size:10px}
.ft{display:flex;justify-content:space-between;align-items:center;border-top:2px solid #000;padding-top:3mm;font-size:15px}
.pr{position:sticky;top:0;text-align:center;padding:8px;background:#eee}@media print{.pr{display:none}body{background:#fff}.lb{margin:0}}
</style></head><body><div class="pr"><button onclick="print()">In nhãn (khổ 100 × 150 mm)</button></div>${S}</body></html>`}
// ---- Bản đồ: ô bản đồ OpenStreetMap + tuyến + điểm đánh dấu, vẽ bằng SVG (không cần thư viện). P = [{p:[lat,lng], k:'a'|'b'|'d'|'w', t, title}]
const MK={a:['#0b5cad','L'],b:['#c2410c','G'],d:['#12813f','🛵'],w:['#a16207','!'],f:['#475569','•']};
function mapSvg(P,o){o=o||{};const W=o.w||640,H=o.h||300,pts=(P||[]).filter(x=>x&&x.p&&isFinite(x.p[0])&&isFinite(x.p[1]));if(!pts.length)return '';
  const L=(o.line||[]).filter(p=>p&&isFinite(p[0])&&isFinite(p[1])),all=pts.map(x=>x.p).concat(L),pad=36;
  const X=(lng,z)=>(lng+180)/360*256*2**z,Y=(lat,z)=>{const s=Math.sin(lat*Math.PI/180);return (0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*256*2**z};
  const la=all.map(p=>p[0]),lo=all.map(p=>p[1]),a0=Math.min(...la),a1=Math.max(...la),o0=Math.min(...lo),o1=Math.max(...lo);let z=16;
  for(;z>3;z--)if(X(o1,z)-X(o0,z)<=W-2*pad&&Y(a0,z)-Y(a1,z)<=H-2*pad)break;
  const ox=(X(o1,z)+X(o0,z))/2-W/2,oy=(Y(a0,z)+Y(a1,z))/2-H/2,px=p=>[X(p[1],z)-ox,Y(p[0],z)-oy].map(v=>Math.round(v*10)/10),n=2**z;let t='';
  for(let tx=Math.floor(ox/256);tx*256<ox+W;tx++)for(let ty=Math.floor(oy/256);ty*256<oy+H;ty++)if(ty>=0&&ty<n)t+=`<image href="https://tile.openstreetmap.org/${z}/${((tx%n)+n)%n}/${ty}.png" x="${Math.round(tx*256-ox)}" y="${Math.round(ty*256-oy)}" width="256" height="256"/>`;
  const ln=L.length>1?`<polyline points="${L.map(p=>px(p).join(',')).join(' ')}" fill="none" stroke="#0b5cad" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="${o.dash?'8 6':'none'}" opacity=".85"/>`:'';
  const mk=pts.map(x=>{const [c,s]=MK[x.k]||MK.f,[a,b]=px(x.p),r=x.k==='d'?14:11;return `<g class="mk mk-${x.k||'f'}" transform="translate(${a} ${b})"><title>${esc(x.title||'')}</title><circle r="${r}" fill="${c}" stroke="#fff" stroke-width="3"/><text y="${x.k==='d'?5:4}" text-anchor="middle" font-size="${x.k==='d'?14:12}" font-weight="700" fill="#fff">${esc(x.t||s)}</text></g>`}).join('');
  return `<svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label||'Bản đồ')}" style="width:100%;height:auto;display:block;border-radius:12px"><rect width="${W}" height="${H}" fill="#e6edf2"/>${t}${ln}${mk}<text x="${W-6}" y="${H-6}" text-anchor="end" font-size="11" fill="#222" stroke="#fff" stroke-width="3" paint-order="stroke">© OpenStreetMap</text></svg>`}
// Vị trí ước tính của tài xế (bản chạy thử chưa có GPS thật): đang tới điểm lấy thì đi dần từ chỗ cách khoảng 2 km; đang giao thì đi dần theo tuyến tới giờ dự kiến
function along(P,f){let k=pathKm(P)*Math.max(0,Math.min(1,f));for(let i=1;i<P.length;i++){const d=hav(P[i-1],P[i]);if(k<=d||i===P.length-1){const r=d?Math.min(1,k/d):1;return [P[i-1][0]+(P[i][0]-P[i-1][0])*r,P[i-1][1]+(P[i][1]-P[i-1][1])*r]}k-=d}return P[0]}
function livePos(o,now){if(!geoOk(o))return null;now=now||Date.now();const s=stage(o),G=o.gp,T=o.ts||[];if(s===4)return G[G.length-1];if(s<1)return null;
  if(s===1){const h=[...String(o.id)].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7),g=(h%360)*Math.PI/180;return along([[G[0][0]+0.014*Math.cos(g),G[0][1]+0.014*Math.sin(g)],G[0]],(now-(T[1]||now))/(12*60000))}
  if(s===2)return G[0];const R=[G[0],...seqOf(o).map(k=>G[k+1])],t0=T[3]||T[2]||now,end=o.eta&&o.eta>t0+60000?o.eta:t0+30*60000;return along(R,Math.min(.97,(now-t0)/(end-t0)))}
function orderMap(o,now,opt){if(!geoOk(o))return '';const s=stage(o),q=seqOf(o),R=isRide(o),multi=o.drops.length>1,P=[{p:o.gp[0],k:'a',t:R?'Đ':'L',title:(R?'Điểm đón: ':'Lấy hàng: ')+o.from}];
  q.forEach((k,i)=>P.push({p:o.gp[k+1],k:'b',t:multi?String(i+1):R?'Đ':'G',title:(R?'Điểm đến: ':'Giao: ')+o.drops[k]}));
  const v=s>=1&&s<4?livePos(o,now):null;if(v)P.push({p:v,k:'d',t:R?'🚗':'🛵',title:'Tài xế (vị trí ước tính)'});
  return mapSvg(P,{line:[o.gp[0],...q.map(k=>o.gp[k+1])],label:`Bản đồ ${R?'chuyến':'đơn'} ${o.id}`,...(opt||{})})}
// ---- Khiếu nại bồi thường mở rộng: NVC hỏi thêm (st 'Cần bổ sung', c.ask), khách gửi thêm (c.add), tài xế giải trình (c.dx),
// khách khiếu nại lại một lần trong boiThuong.ngay ngày sau khi bị từ chối (c.ap)
function claimUpd(id,fn){const A=orders(),o=A.find(x=>x.id===id);if(!o||!o.claim)return false;if(fn(o.claim,o)===false)return false;saveOrders(A);return true}
const CLAIM_OPEN=['Chờ duyệt','Cần bổ sung'];
function claimAsk(id,ask){const ok=claimUpd(id,c=>{if(c.st!=='Chờ duyệt')return false;c.st='Cần bổ sung';c.ask={t:Date.now(),x:ask}}),o=ok&&orders().find(x=>x.id===id);
  if(o&&o.uid)updUser(o.uid,u=>{u.inbox=[{t:Date.now(),ti:`NVC cần thêm thông tin bồi thường đơn ${o.id}`,b:ask,rd:false},...(u.inbox||[])]});return ok}
const claimAdd=(id,x,pic)=>claimUpd(id,c=>{if(c.st!=='Cần bổ sung')return false;c.add=[...(c.add||[]),{t:Date.now(),x,pic:pic||null}];c.st='Chờ duyệt'});
const claimExplain=(id,dId,x)=>claimUpd(id,(c,o)=>{if(!o.drv||o.drv[3]!==dId||!CLAIM_OPEN.includes(c.st))return false;c.dx={t:Date.now(),x}});
const claimCanAppeal=o=>!!(o&&o.claim&&o.claim.st==='Từ chối'&&!o.claim.ap&&Date.now()-(o.claim.done||0)<=EX.boiThuong.ngay*864e5);
const claimAppeal=(id,x)=>claimUpd(id,(c,o)=>{if(!claimCanAppeal(o))return false;c.ap={t:Date.now(),x,prev:c.reply||''};c.st='Chờ duyệt';c.reply=''});
function claimStats(list,from,to){const L=(list||orders()).filter(o=>o.claim&&o.claim.t>=(from||0)&&o.claim.t<(to||Infinity)),P=L.filter(o=>o.claim.st==='Đã bồi thường'),by={},dr={};
  L.forEach(o=>{by[o.claim.kind]=(by[o.claim.kind]||0)+1;const d=o.drv&&o.drv[3];if(d){dr[d]=dr[d]||{id:d,n:o.drv[0],c:0,a:0};dr[d].c++;dr[d].a+=o.claim.drv||0}});
  return {n:L.length,pend:L.filter(o=>CLAIM_OPEN.includes(o.claim.st)).length,paid:P.length,rej:L.filter(o=>o.claim.st==='Từ chối').length,amt:P.reduce((s,o)=>s+(o.claim.a||0),0),drv:P.reduce((s,o)=>s+(o.claim.drv||0),0),
    kinds:Object.entries(by).sort((a,b)=>b[1]-a[1]),drivers:Object.values(dr).sort((a,b)=>b.c-a.c||b.a-a.a)}}
// ---- Thu nhập tháng của tài xế và thuế tạm tính (› thue). Thưởng tuần tính vào tháng có ngày đầu tuần.
// Doanh thu năm (tính đến hết tháng) vượt nguongNam: tạm tính GTGT gtgtPhanTram% + TNCN tncnPhanTram%; tháng đầu vượt ngưỡng tính trên cả phần từ đầu năm.
const monthKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
const monthRange=k=>{const [y,m]=k.split('-').map(Number);return [new Date(y,m-1,1).getTime(),new Date(y,m,1).getTime()]};
const monthPrev=k=>monthKey(monthRange(k)[0]-864e5);
function drvMonth(id,k,list){const L=list||orders(),[a,b]=monthRange(k),mine=L.filter(o=>o.drv&&o.drv[3]===id&&stage(o)===4),D=mine.filter(o=>doneT(o)>=a&&doneT(o)<b);
  const r={k,id,trips:D.length,fee:0,tip:0,cod:0,claim:0,cash:0,bonus:0,shift:shBonus(id,a,b,L),keep:0,km:0};
  D.forEach(o=>{const m=money(o);r.fee+=m.fee;r.tip+=m.tip;r.cod+=m.cd;r.claim+=m.cl;r.cash+=m.cash;r.km+=o.km||0});
  for(let w=weekOf(a);w<b;w+=7*864e5)if(w>=a)r.bonus+=bonusFor(mine.filter(o=>doneT(o)>=w&&doneT(o)<w+7*864e5).length);
  L.filter(o=>o.cancel&&o.pkKeep&&o.dId===id&&o.cancel.t>=a&&o.cancel.t<b).forEach(o=>r.keep+=pkKeepShare(o));
  r.inc=r.fee+r.tip+r.cod-r.claim+r.bonus+r.shift+r.keep;r.km=round1(r.km);r.orders=D;return r}
function drvTax(id,k,list){const T=EX.thue,y=k.slice(0,4),M=[];for(let m=1;m<=+k.slice(5);m++)M.push(drvMonth(id,y+'-'+String(m).padStart(2,'0'),list));
  const cur=M[M.length-1],ytd=M.reduce((s,x)=>s+x.inc,0),over=T.nguongNam>=0&&ytd>T.nguongNam,base=!over?0:ytd-cur.inc>T.nguongNam?cur.inc:ytd,g=Math.round(base*T.gtgtPhanTram/100),p=Math.round(base*T.tncnPhanTram/100);
  return {ytd,lim:T.nguongNam,over,base:Math.max(0,base),gtgt:Math.max(0,g),tncn:Math.max(0,p),due:Math.max(0,g+p),pg:T.gtgtPhanTram,pp:T.tncnPhanTram}}
const MONTH_ROWS=r=>[['Số chuyến',`${r.trips} chuyến · ${String(r.km).replace('.',',')} km`],['Cước (sau hoa hồng NVC)',fmt(r.fee)],['Tiền bo',fmt(r.tip)],['Phí thu hộ',fmt(r.cod)],['Thưởng tuần',fmt(r.bonus)],['Thưởng ca trực',fmt(r.shift)],['Bù khách huỷ',fmt(r.keep)],['Trừ bồi thường hàng',r.claim?'−'+fmt(r.claim):fmt(0)]];
function drvMonthHtml(d,r,x){const n1=v=>String(v).replace('.',',');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Bảng kê thu nhập ${esc(r.k)} · ${esc(d.n)}</title><style>body{font:14px/1.5 system-ui,sans-serif;margin:32px;color:#111;max-width:720px}h1{font-size:22px;margin:0}h2{font-size:17px;margin:22px 0 4px}table{width:100%;border-collapse:collapse;margin-top:12px}td{border-bottom:1px solid #ccc;padding:6px}td:last-child{text-align:right}tfoot td{font-weight:700;border-top:2px solid #111}.m{color:#555}@media print{button{display:none}}</style></head>
<body><h1>Bảng kê thu nhập tháng ${esc(r.k.slice(5))}/${esc(r.k.slice(0,4))}</h1><p class="m">NVC · Người vận chuyển<br>Tài xế: <b>${esc(d.n)}</b> · Mã ${esc(d.id)} · ${esc(d.plate||'')} · ${esc(showPh(d.ph||''))}</p>
<table><tbody>${MONTH_ROWS(r).map(([a,b])=>`<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody><tfoot><tr><td>Tổng thu nhập</td><td>${fmt(r.inc)}</td></tr></tfoot></table>
<h2>Thuế tạm tính</h2><p>Thu nhập từ đầu năm đến hết tháng: <b>${fmt(x.ytd)}</b> · ngưỡng chịu thuế ${fmt(x.lim)}/năm.<br>${x.over?`Thuế GTGT ${n1(x.pg)}%: <b>${fmt(x.gtgt)}</b> · Thuế TNCN ${n1(x.pp)}%: <b>${fmt(x.tncn)}</b> · Tổng: <b>${fmt(x.due)}</b> (tính trên ${fmt(x.base)}).`:'Chưa tới ngưỡng chịu thuế, chưa phải nộp.'}</p>
<p class="m">Số liệu tạm tính để tài xế tham khảo, không thay cho tờ khai thuế. Tỉ lệ và ngưỡng theo cấu hình của NVC.</p><p><button onclick="print()">In hoặc lưu PDF</button></p></body></html>`}
function taxCsv(k,list){const q=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  return '\ufeff'+[['Tháng','Mã tài xế','Tài xế','Số chuyến','Km','Cước (sau hoa hồng)','Tiền bo','Phí thu hộ','Thưởng tuần','Thưởng ca trực','Bù khách huỷ','Trừ bồi thường','Tổng thu nhập','Thu nhập năm đến nay','Thuế GTGT tạm tính','Thuế TNCN tạm tính','Tổng thuế tạm tính']]
    .concat(drivers().map(d=>{const r=drvMonth(d.id,k,list),x=drvTax(d.id,k,list);return [k,d.id,d.n,r.trips,r.km,r.fee,r.tip,r.cod,r.bonus,r.shift,r.keep,-r.claim,r.inc,x.ytd,x.gtgt,x.tncn,x.due]}).filter(r=>r[3]||r[13]))
    .map(x=>x.map(q).join(',')).join('\n')}
// ---- Thông báo hệ thống: giờ yên lặng settings().quiet = 'HH-HH' (không kêu, không rung, không hiện thông báo; vẫn lưu vào hộp thư)
const quietNow=t=>{const q=String(settings().quiet||'').match(/^(\d{1,2})-(\d{1,2})$/);if(!q)return false;const h=new Date(t||Date.now()).getHours(),a=+q[1],b=+q[2];return a===b?false:a<b?h>=a&&h<b:h>=a||h<b};
function sysNotify(ti,b,url,force){if(!('Notification' in window)||Notification.permission!=='granted'||(!force&&(quietNow()||document.visibilityState==='visible')))return false;
  const o={body:b||'',icon:'icon-192.png',badge:'icon-192.png',tag:(url||'')+ti,data:{url:new URL(url||location.href,location.href).href}},plain=()=>{try{const n=new Notification(ti,o);n.onclick=()=>{focus();location.href=o.data.url;n.close()}}catch(e){}};
  try{const sw=navigator.serviceWorker;(sw&&sw.getRegistration?sw.getRegistration():Promise.resolve(null)).then(r=>r?r.showNotification(ti,o):plain()).catch(plain)}catch(e){plain()}return true}

// Mở trang in (nhãn, bảng kê) trong tab mới
function openHtml(h){const w=open(URL.createObjectURL(new Blob([h],{type:'text/html'})),'_blank');if(!w)toast('Trình duyệt chặn cửa sổ mới. Cho phép cửa sổ bật lên để mở trang in.');return w}

// Khiếu nại, hỗ trợ
const tickets=()=>load(K.tickets,[]);
const saveTickets=a=>save(K.tickets,a);

// Cài đặt trên máy này
const SET0={notiOrder:true,notiPromo:true,sound:true,lang:'vi',theme:'auto',defVeh:'auto',sim:true};
const settings=()=>({...SET0,...load(K.set,{})});
function setSetting(k,v){const s=settings();s[k]=v;save(K.set,s)}
function applyTheme(){const t=settings().theme;if(t==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t}

// Số điện thoại Việt Nam
function normPh(s){let d=String(s||'').replace(/\D/g,'');if(d.startsWith('84')&&d.length===11)d='0'+d.slice(2);return d}
const validPh=s=>/^0[35789]\d{8}$/.test(normPh(s));
const showPh=s=>normPh(s).replace(/^(\d{4})(\d{3})(\d{3})$/,'$1 $2 $3');

// Thu nhỏ ảnh trước khi lưu
function shrink(file,max=480){return new Promise(res=>{const img=new Image(),u=URL.createObjectURL(file);
  img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',.6))};
  img.onerror=()=>{URL.revokeObjectURL(u);res(null)};img.src=u})}

function toast(t,ms=2400){document.querySelectorAll('.toast').forEach(x=>x.remove());const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),ms)}
// ---- Hướng dẫn lần đầu dùng app: hộp thoại vài bước S = [[biểu tượng, tiêu đề, nội dung]]; đã xem thì lưu localStorage[key].
// force = mở lại từ nút "?". Đóng bằng Bỏ qua, Esc hoặc xong bước cuối; trả tiêu điểm về chỗ cũ.
function tour(key,S,force){if(!force&&localStorage.getItem(key))return false;document.getElementById('tour')?.remove();
  if(!document.getElementById('tourCss')){const c=document.createElement('style');c.id='tourCss';c.textContent=`.tourW{position:fixed;inset:0;z-index:90;background:rgb(0 0 0/.55);display:grid;place-items:center;padding:16px}
.tourB{background:var(--card);color:var(--ink);border-radius:20px;max-width:380px;width:100%;padding:22px 20px 16px;box-shadow:0 12px 40px rgb(0 0 0/.35);text-align:center}
.tourI{font-size:44px;line-height:1.1}.tourB h2{margin:8px 0 6px;font-size:20px}.tourB p{margin:0;color:var(--ink);line-height:1.5}
.tourD{display:flex;gap:6px;justify-content:center;margin:14px 0 4px}.tourD i{width:8px;height:8px;border-radius:99px;background:var(--line)}.tourD i.on{background:#0b5cad;width:20px}
.tourN{font-size:13px;color:var(--mute);margin:4px 0 0!important}.tourA{display:grid;grid-template-columns:1fr 1.4fr;gap:8px;margin-top:12px}
.tourA button{min-height:46px;border-radius:12px;font:inherit;font-weight:700;cursor:pointer}.tourS{background:transparent;border:1.5px solid var(--line);color:var(--ink)}.tourG{background:#0b5cad;border:0;color:#fff}`;document.head.append(c)}
  const prev=document.activeElement,w=document.createElement('div');let i=0;w.id='tour';w.className='tourW';
  w.innerHTML=`<div class="tourB" role="dialog" aria-modal="true" aria-labelledby="tourH" aria-describedby="tourP"><div class="tourI" aria-hidden="true"></div><h2 id="tourH"></h2><p id="tourP"></p><div class="tourD" aria-hidden="true">${S.map(()=>'<i></i>').join('')}</div><p class="tourN"></p><div class="tourA"><button type="button" class="tourS">Bỏ qua</button><button type="button" class="tourG">Tiếp</button></div></div>`;
  const q=s=>w.querySelector(s),end=()=>{localStorage.setItem(key,String(Date.now()));w.remove();document.removeEventListener('keydown',kd,true);if(prev&&prev.focus)try{prev.focus()}catch(e){}};
  const put=()=>{const [ic,h,p]=S[i];q('.tourI').textContent=ic;q('#tourH').textContent=h;q('#tourP').textContent=p;q('.tourN').textContent=`Bước ${i+1}/${S.length}`;
    w.querySelectorAll('.tourD i').forEach((x,k)=>x.classList.toggle('on',k===i));q('.tourG').textContent=i===S.length-1?'Bắt đầu dùng':'Tiếp';q('.tourS').textContent=i?'Quay lại':'Bỏ qua';q('.tourG').focus()};
  const kd=e=>{if(e.key==='Escape'){e.preventDefault();end()}else if(e.key==='Tab'){const B=[q('.tourS'),q('.tourG')],k=B.indexOf(document.activeElement);e.preventDefault();B[(k+1)%2].focus()}};
  q('.tourG').onclick=()=>{if(i<S.length-1){i++;put()}else end()};q('.tourS').onclick=()=>{if(i){i--;put()}else end()};
  document.addEventListener('keydown',kd,true);document.body.append(w);put();return true}
const otp6=()=>String(Math.floor(100000+Math.random()*900000));
function dev(){let d=load(K.dev,null);if(!d){d='M'+Math.random().toString(36).slice(2,10);save(K.dev,d)}return d}
function devName(){const u=navigator.userAgent;
  const os=/iPhone|iPad/.test(u)?(/iPad/.test(u)?'iPad':'iPhone'):/Android/.test(u)?'Android':/Windows/.test(u)?'Windows':/Mac/.test(u)?'Mac':/Linux/.test(u)?'Linux':'Thiết bị';
  const br=/Edg\//.test(u)?'Edge':/Firefox\//.test(u)?'Firefox':/Chrome\//.test(u)?'Chrome':/Safari\//.test(u)?'Safari':'Trình duyệt';
  return os+' · '+br}

return {SH_DAYS,shBlocks,shPeak,dKey,shT,shTrips,shState,shBonus,shReg,demand,blockDemand,coverage,CR_TAGS,custScore,custRate,custRateOpen,AUD,audit,auditLog,auditCsv,tour,RET_CODES,retainSweep,retainStats,hav,geoOk,seqOf,stopDone,routeKm,routeOpt,setSeq,stopEta,routeLink,enOn,loadEn,pathKm,newId,bizDueAt,bizDue,bizLock,bizRemind,bizPrint,LOT_ST,lotSt,lotStats,lotCsv,RECUR_F,DOW_VI,recurTxt,recurNext,recurTpl,recurSweep,recurUpcoming,drvPos,freeNear,dispatchBoard,assignDrv,drvActive,drvStops,stopsLink,alongOffers,qrMatrix,qrSvg,qrOrderId,labelHtml,mapSvg,along,livePos,orderMap,claimAsk,claimAdd,claimExplain,claimCanAppeal,claimAppeal,claimStats,CLAIM_OPEN,monthKey,monthRange,monthPrev,drvMonth,drvTax,MONTH_ROWS,drvMonthHtml,taxCsv,quietNow,sysNotify,openHtml,drvLog,qLocked,qScore,blkOf,repCust,repN,claimCap,claimOpen,claimDone,memOn,memDisc,memBuy,memSweep,offRanges,offOf,offDisc,refSweep,DOCS,DOC_WARN,docState,docBlocked,docTxt,docReq,docOk,sosAdd,sosDone,rideNeed,rideLate,bizOf,mKey,bizOrders,bizMonths,bizCsv,STORE_MAX,ARCH,storeUse,archive,archiveOld,EX,setEx,exCfg,holidays,surOf,waitFee,waitClose,waitRate,bonusFor,bonusNext,pickCancel,pkKeepShare,areasOf,areaHit,weekOf,weekTxt,weekStmt,stmtCsv,pickRfd,tripsWith,pickDiscFor,pickHoldMin,drvReviews,pickRefund,pickClash,setPick,pickCfg,pickRv,pickHiTxt,pickCut,pickPaid,pickShare,repeatN,PICK_WHY,pickAgain,PICK_FEE0,PICK_LINE,pickMiss,pickSweep,get PICK_KM(){return PK.tuKm},get PICK_MIN(){return PK.giuPhut},PICK_SORT,drvProfile,pickList,wantLeft,canSee,RSTEPS,isRide,RIDE_VEH,VEHN,canTake,LATE_MIN,LATE_GIFT,doneAt,etaNote,etaBig,dur,dueTxt,dueLeft,sameWay,atLeft,AT_SOON,b64d,trackLink,rateRemoved,$,esc,vnd,fmt,load,save,K,FEE,VERSION,STEPS,SIM,stage,pad,when,day,stepName,label,orders,saveOrders,updOrder,users,updUser,putUser,delUser,
  drivers,saveDrivers,drvStats,earn,retFeeOf,delivered,codBack,CASH_PAY,isCash,money,drvDone,ledger,addSettle,setSettle,CTY0,qrPay,promos,savePromos,findPromo,promoDisc,tickets,saveTickets,settings,setSetting,applyTheme,normPh,validPh,showPh,shrink,toast,otp6,dev,devName};
})();
