// NVC – phần lõi chỉ app tài xế và trang quản trị dùng thường xuyên: điều phối, tuyến dọc đường, bảng kê tuần, thu nhập tháng và thuế,
// quyền riêng tư (tải dữ liệu, xoá tài khoản) và thời hạn lưu trữ. driver.html, admin.html nạp ngay sau vc-core.js;
// app khách chỉ nạp khi cần (VC.need('vc-ops.js')), ví dụ khi bấm Tải dữ liệu của tôi hoặc Xoá tài khoản.
(function(){if(!window.VC||VC.drvTax)return;
const {orders,ordersAll,saveOrders,updOrder,users,updUser,drivers,saveDrivers,stage,geoOk,docBlocked,qLocked,canTake,hav,EX,isRide,seqOf,stopDone,pathKm,blkOf,when,bonusFor,shBonus,money,pickShare,chia,vnd,pickRfd,pickCut,pkKeepShare,doneT,weekOf,fmt,load,save,K,tickets,saveTickets,audit,ledger,bizDue,CLAIM_OPEN,SH_DAYS,shBlocks,shPeak,shT,dKey}=VC;
const round1=x=>Math.round(x*10)/10;
// ---- Giờ chạy, giờ nghỉ, mục tiêu của tài xế (› taiXe)
// d.onLog = [[lúc bật, lúc tắt (0: đang bật)]], giữ 8 ngày. d.rest = {t, until}: đang nghỉ giữa ca.
const dayOf=t=>new Date(t).setHours(0,0,0,0);
function onLog(d,on,now){now=now||Date.now();const L=(d.onLog||[]).filter(x=>!x[1]||x[1]>now-8*864e5),o=L.find(x=>!x[1]);
  if(on&&!o)L.push([now,0]);if(!on&&o)o[1]=now;d.onLog=L;if(on)delete d.rest;return d}
function restStart(d,now,min){now=now||Date.now();onLog(d,false,now);d.on=false;d.rest={t:now,until:now+(min||EX.taiXe.nghiPhut)*6e4};return d}
// Phút đã bật nhận đơn hôm nay, phút chạy liên tục (nghỉ ngắn hơn nghiPhut vẫn tính là liên tục), có cần nghỉ, có vượt giờ tối đa trong ngày
function work(d,now){now=now||Date.now();const C=EX.taiXe,z=dayOf(now),L=(d.onLog||[]).map(x=>[x[0],x[1]||now]).sort((a,b)=>a[0]-b[0]),open=(d.onLog||[]).some(x=>!x[1]);
  const today=Math.round(L.reduce((s,[a,b])=>s+Math.max(0,Math.min(b,now)-Math.max(a,z)),0)/6e4);let cont=0;
  if(open&&L.length){let st=L[L.length-1][0];for(let i=L.length-2;i>=0&&st-L[i][1]<C.nghiPhut*6e4;i--)st=Math.min(st,L[i][0]);cont=Math.round((now-st)/6e4)}
  return {today,cont,open,rest:d.rest&&d.rest.until>now?d.rest.until:0,needRest:open&&C.lienTucGio>0&&cont>=C.lienTucGio*60,over:C.toiDaGio>0&&today>=C.toiDaGio*60}}
// Mục tiêu: hôm nay, tuần này, số ngày liên tiếp đạt mục tiêu ngày, thu nhập mỗi giờ bật nhận đơn và số giờ ước tính còn cần
function goalStat(d,now,list){now=now||Date.now();const g=d.goal||500000,gw=d.goalW||g*6,by={},w0=weekOf(now);let week=0;
  (list||ordersAll()).forEach(o=>{if(!(o.drv&&o.drv[3]===d.id&&stage(o)===4))return;const t=doneT(o),e=VC.earn(o),k=dayOf(t);by[k]=(by[k]||0)+e;if(t>=w0)week+=e});
  const z=dayOf(now),today=by[z]||0;let streak=0;for(let k=today>=g?z:dayOf(z-12*36e5);(by[k]||0)>=g;k=dayOf(k-12*36e5))streak++;
  const W=work(d,now),rate=W.today>=30?Math.round(today/(W.today/60)/1000)*1000:0,need=rate&&today<g?Math.ceil((g-today)/rate*2)/2:0;
  return {g,gw,today,week,streak,rate,need,mins:W.today}}
// ---- Lợi nhuận từ a đến b (› loiNhuan.chiPhiThang chia theo số ngày). Tiền bo của khách chuyển thẳng tài xế nên không tính.
// Mỗi đơn xong: thu = khách trả (cước sau giảm giá + phí hoàn hàng + phí chờ); trả tài xế = thu nhập chuyến (trừ phần tài xế chịu bồi thường).
// Thêm: thưởng tuần và thưởng ca (theo tuần bắt đầu trong kỳ), bù phí chọn tài xế khi khách huỷ, bồi thường NVC trả, phí hội viên thu được.
function profit(a,b,list,U){const L=list||ordersAll(),z=v=>({n:0,rev:0,promo:0,drv:0,vat:0,gp:0}),R={...z(),bonus:0,keep:0,claim:0,mem:0,rent:0,days:{},area:{},veh:{},svc:{goods:z(),ride:z()}},DR={};
  const add=(B,o,rev,dv,vat)=>{B.n++;B.rev+=rev;B.promo+=o.disc||0;B.drv+=dv;B.vat+=vat;B.gp+=rev-dv-vat};
  for(const o of L){const id=o.drv&&o.drv[3];
    if(stage(o)===4){const t=doneT(o);if(id&&!o.thue)(DR[id]=DR[id]||[]).push(t);if(t<a||t>=b)continue;const m=money(o),rev=o.total+m.rf+((o.wait&&o.wait.fee)||0),dv=m.fee+m.cd-m.cl,k=dayOf(t);
      add(R,o,rev,dv,m.vat);[R.days[k]=R.days[k]||z(),R.area[areaOf(o.from)]=R.area[areaOf(o.from)]||z(),R.veh[o.veh||'Khác']=R.veh[o.veh||'Khác']||z(),R.svc[isRide(o)?'ride':'goods']].forEach(B=>add(B,o,rev,dv,m.vat))}
    if(o.cancel&&o.pkKeep&&o.cancel.t>=a&&o.cancel.t<b)R.keep+=pkKeepShare(o);
    if(o.claim&&o.claim.st==='Đã bồi thường'){const t=o.claim.done||o.claim.t;if(t>=a&&t<b)R.claim+=Math.max(0,(o.claim.a||0)-(o.claim.drv||0))}}
  for(const [id,T] of Object.entries(DR)){const W={};T.forEach(t=>{const w=weekOf(t);W[w]=(W[w]||0)+1});for(const [w,n] of Object.entries(W))if(+w>=a&&+w<b)R.bonus+=bonusFor(n);R.bonus+=shBonus(id,a,b,L)}
  Object.values(U||users()).forEach(u=>((u.mem&&u.mem.pays)||[]).forEach(x=>{if(x.t>=a&&x.t<b)R.mem+=x.a||0}));
  drivers().forEach(d=>{R.rent+=thueKy(d,a,b)});
  R.days_=Math.max(0,Math.ceil((b-a)/864e5-0.01));R.fixed=Math.round((EX.loiNhuan.chiPhiThang||0)*12/365*R.days_);
  R.gross=R.gp-R.bonus-R.keep-R.claim+R.mem+R.rent;R.net=R.gross-R.fixed;R.margin=R.rev?Math.round(R.net/R.rev*1000)/10:0;return R}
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
// ---- Điều phối: vị trí gần đúng của tài xế (điểm lấy của chuyến đang chở, hoặc điểm giao cuối của chuyến vừa xong)
function drvPos(d,list){const O=(list||orders()).filter(o=>o.dId===d.id&&geoOk(o)),act=O.find(o=>{const s=stage(o);return s>=2&&s<4});if(act)return act.gp[0];
  const dn=O.filter(o=>stage(o)===4).sort((a,b)=>((b.ts||[])[4]||b.t)-((a.ts||[])[4]||a.t))[0];return dn?dn.gp[dn.gp.length-1]:null}
const busy=(d,L)=>L.some(x=>x.dId===d.id&&!x.cancel&&(s=>s>=1&&s<4)(stage(x)));
function freeNear(o,list,n){const L=list||orders(),p=geoOk(o)?o.gp[0]:o.geo?o.geo.a:null;
  return drivers().filter(d=>!d.lock&&!docBlocked(d)&&!qLocked(d)&&canTake(d,{vid:o.vid})&&!busy(d,L)&&d.id!==o.dId).map(d=>{const q=drvPos(d,L),h=d.on&&homeOn(d),m=h?homeFit(h,o,q):null;return {d,km:p&&q?round1(hav(p,q)):null,hm:m?round1(m.left):null}})
    .sort((a,b)=>(b.d.on?1:0)-(a.d.on?1:0)||(a.hm!=null?0:1)-(b.hm!=null?0:1)||(a.km??1e9)-(b.km??1e9)).slice(0,n||3)} // tài xế đang về nhà mà cuốc hợp đường: gợi ý trước
// Đơn chờ lâu chưa có tài xế, đơn sắp trễ hoặc đã trễ giờ hẹn
function dispatchBoard(now,list){now=now||Date.now();const L=list||orders(),C=EX.dieuPhoi,wait=[],late=[];
  for(const o of L){if(o.cancel||o.ret||o.pre&&!o.paid)continue;const s=stage(o);
    if(!o.dId&&o.manual&&(o.s||0)===0){const m=Math.floor((now-(o.at||o.t))/60000);if((s===0&&m>=C.choPhut)||(o.at&&o.at>now&&o.at-now<=30*60000))wait.push({o,m})}
    if(o.eta&&s>=0&&s<4&&!(s===-1)){const m=Math.round((VC.hanGiao(o)-now)/60000);if(m<0)late.push({o,m,kind:'late'});else if(m<=C.sapTrePhut)late.push({o,m,kind:'soon'})}}
  return {wait:wait.sort((a,b)=>b.m-a.m),late:late.sort((a,b)=>a.m-b.m)}}
// Gán hoặc đổi tài xế (chưa lấy hàng). Trả về lỗi dạng chữ hoặc '' khi xong.
function assignDrv(id,dId){const d=drivers().find(x=>x.id===dId);if(!d)return 'Không tìm thấy tài xế';let err='';
  updOrder(id,o=>{const s=stage(o);if(o.cancel){err='Đơn đã huỷ';return}if(s>=2){err='Tài xế đã lấy hàng, không đổi được';return}if(o.dId===d.id){err='Tài xế này đang nhận đơn';return}
    if(o.dId)o.reasg=[...(o.reasg||[]),{t:Date.now(),from:o.dId,to:d.id}];else if(typeof VC.pickMiss==='function')VC.pickMiss(o,d);o.dId=d.id;o.drv=[d.n,d.plate,d.ph,d.id];o.manual=true;o.s=1;o.ts=[(o.ts||[])[0]||o.t,Date.now()]});return err}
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
const csvQ=VC.csvQ;
const auditCsv=L=>'\ufeff'+[['Thời gian','Người làm','Việc','Đối tượng','Trước','Sau','Ghi chú']].concat(L.map(r=>[when(r.t),r.who,r.k,r.obj,r.b,r.a,r.x])).map(r=>r.map(csvQ).join(',')).join('\n');
// Tiền thuê xe NVC68 của tài xế (id hoặc hồ sơ) trong kỳ [a, b)
const thueKy=(d,a,b)=>{const x=d&&d.id?d:drivers().find(z=>z.id===d);return VC.thue&&x?VC.thue.ky(x,a,b):0};
// ---- Bảng kê tuần (thứ Hai 0:00 → thứ Hai tuần sau). wk = thời điểm đầu tuần (ms).
const weekTxt=wk=>{const a=new Date(wk),b=new Date(wk+6*864e5),p=n=>String(n).padStart(2,'0');return `${p(a.getDate())}/${p(a.getMonth()+1)} – ${p(b.getDate())}/${p(b.getMonth()+1)}/${b.getFullYear()}`};
function weekStmt(id,wk,list){const L=list||ordersAll(),end=wk+7*864e5,D=L.filter(o=>o.drv&&o.drv[3]===id&&stage(o)===4&&doneT(o)>=wk&&doneT(o)<end),
    C=L.filter(o=>o.cancel&&o.pkKeep&&o.dId===id&&o.cancel.t>=wk&&o.cancel.t<end);
  const r={wk,id,trips:D.length,cuoc:0,pick:0,keep:0,lost:0,tip:0,wait:0,claim:0,other:0,cash:0,inc:0,net:0,bonus:bonusFor(D.filter(o=>!o.thue).length),shift:shBonus(id,wk,end,L),rent:thueKy(id,wk,end)};
  r.inc+=r.bonus+r.shift;r.net+=r.rent-r.bonus-r.shift;
  D.forEach(o=>{const m=money(o),p=pickShare(o);r.pick+=p;r.tip+=m.tip;r.wait+=m.wf;r.claim+=m.cl;const f=chia(o,m.rf);r.other+=m.cd+f;r.cuoc+=m.fee-p-m.wf-f;r.cash+=m.cash;r.inc+=m.inc;r.net+=m.net;
    if(pickRfd(o))r.lost+=vnd((o.pickFee+(o.pickDisc||0))*(1-pickCut(o)))});
  C.forEach(o=>{const k=pkKeepShare(o);r.keep+=k;r.inc+=k;r.net-=k});
  const d=drivers().find(x=>x.id===id),S=((d&&d.settle)||[]).filter(x=>x.wk===wk&&x.st==='Đã xác nhận');r.paid=S.reduce((s,x)=>s+x.a,0);r.done=!!S.length;r.orders=D;r.cancels=C;return r}
const stmtCsv=rows=>'\ufeff'+[['Tuần','Mã tài xế','Tài xế','Số chuyến','Cước (sau hoa hồng)','Phí khách chọn','Bù khách huỷ','Bị hoàn phí chọn','Tiền bo','Phí chờ','Thưởng tuần','Thưởng ca trực','Trừ bồi thường hàng','Khác (thu hộ, chiều về)','Tổng thu nhập','Tiền thuê xe','Tài xế cầm tiền mặt','Còn lại (+ tài xế nộp / − NVC trả)','Trạng thái']]
    .concat(rows.map(r=>{const d=drivers().find(x=>x.id===r.id)||{};return [weekTxt(r.wk),r.id,d.n||'',r.trips,r.cuoc,r.pick,r.keep,-r.lost,r.tip,r.wait,r.bonus,r.shift||0,-r.claim,r.other,r.inc,r.rent||0,r.cash,r.net,r.done?'Đã thanh toán':'Chưa thanh toán']}))
    .map(x=>x.map(csvQ).join(',')).join('\n');
// ---- Thu nhập tháng của tài xế và thuế tạm tính (› thue). Thưởng tuần tính vào tháng có ngày đầu tuần.
// Chuyến đã tách VAT trong giá (o.vt) thì không tính GTGT lần nữa.
// Doanh thu năm (tính đến hết tháng) vượt nguongNam: tạm tính GTGT gtgtPhanTram% + TNCN tncnPhanTram%; tháng đầu vượt ngưỡng tính trên cả phần từ đầu năm.
const monthKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
const monthRange=k=>{const [y,m]=k.split('-').map(Number);return [new Date(y,m-1,1).getTime(),new Date(y,m,1).getTime()]};
const monthPrev=k=>monthKey(monthRange(k)[0]-864e5);
function drvMonth(id,k,list){const L=list||ordersAll(),[a,b]=monthRange(k),mine=L.filter(o=>o.drv&&o.drv[3]===id&&stage(o)===4),D=mine.filter(o=>doneT(o)>=a&&doneT(o)<b);
  const r={k,id,trips:D.length,fee:0,tip:0,cod:0,claim:0,cash:0,bonus:0,shift:shBonus(id,a,b,L),keep:0,km:0,nv:0,rent:thueKy(id,a,b)};
  D.forEach(o=>{const m=money(o);if(o.vt)r.nv+=m.fee;r.fee+=m.fee;r.tip+=m.tip;r.cod+=m.cd;r.claim+=m.cl;r.cash+=m.cash;r.km+=o.km||0});
  for(let w=weekOf(a);w<b;w+=7*864e5)if(w>=a)r.bonus+=bonusFor(mine.filter(o=>!o.thue&&doneT(o)>=w&&doneT(o)<w+7*864e5).length);
  L.filter(o=>o.cancel&&o.pkKeep&&o.dId===id&&o.cancel.t>=a&&o.cancel.t<b).forEach(o=>r.keep+=pkKeepShare(o));
  r.inc=r.fee+r.tip+r.cod-r.claim+r.bonus+r.shift+r.keep;r.km=round1(r.km);r.orders=D;return r}
// Chỉ giữ đơn của tài xế id: tính thuế, kỳ báo cáo lặp drvMonth nhiều tháng, khỏi duyệt lại cả nghìn đơn của người khác mỗi lần
const ofDrv=(id,L)=>(L||ordersAll()).filter(o=>(o.drv&&o.drv[3]===id)||o.dId===id);
function drvTax(id,k,list){list=ofDrv(id,list);const T=EX.thue,y=k.slice(0,4),M=[];for(let m=1;m<=+k.slice(5);m++)M.push(drvMonth(id,y+'-'+String(m).padStart(2,'0'),list));
  const cur=M[M.length-1],ytd=M.reduce((s,x)=>s+x.inc,0),over=T.nguongNam>=0&&ytd>T.nguongNam,base=!over?0:ytd-cur.inc>T.nguongNam?cur.inc:ytd,nv=!base?0:base===cur.inc?cur.nv:M.reduce((s,x)=>s+x.nv,0),g=Math.round(Math.max(0,base-nv)*T.gtgtPhanTram/100),p=Math.round(base*T.tncnPhanTram/100);
  return {ytd,lim:T.nguongNam,over,base:Math.max(0,base),gtgt:Math.max(0,g),tncn:Math.max(0,p),due:Math.max(0,g+p),pg:T.gtgtPhanTram,pp:T.tncnPhanTram}}
const MONTH_ROWS=r=>[['Số chuyến',`${r.trips} chuyến · ${String(r.km).replace('.',',')} km`],['Cước (sau VAT, phần NVC)',fmt(r.fee)],['Tiền bo',fmt(r.tip)],['Phí thu hộ',fmt(r.cod)],['Thưởng tuần',fmt(r.bonus)],['Thưởng ca trực',fmt(r.shift)],['Bù khách huỷ',fmt(r.keep)],['Trừ bồi thường hàng',r.claim?'−'+fmt(r.claim):fmt(0)],...(r.rent?[['Tiền thuê xe (cộng vào nợ)','−'+fmt(r.rent)]]:[])];
// Kỳ báo cáo: '2026-12' (tháng), '2026-Q4' (quý), '2026' (năm). Chỉ tính các tháng đã bắt đầu.
function periodMonths(p,now){p=String(p);const cur=monthKey(now||Date.now()),y=p.slice(0,4),q=p.match(/^\d{4}-Q([1-4])$/),L=/^\d{4}-\d{2}$/.test(p)?[p]:q?[1,2,3].map(i=>(+q[1]-1)*3+i):/^\d{4}$/.test(p)?[...Array(12)].map((_,i)=>i+1):[];
  return L.map(m=>typeof m==='string'?m:y+'-'+String(m).padStart(2,'0')).filter(k=>k<=cur)}
const periodName=p=>{p=String(p);const q=p.match(/^(\d{4})-Q([1-4])$/);return q?`Quý ${q[2]}/${q[1]}`:/^\d{4}$/.test(p)?'Năm '+p:'Tháng '+p.slice(5)+'/'+p.slice(0,4)};
// Cộng thu nhập và thuế tạm tính của tài xế trong một kỳ (tháng, quý, năm)
function drvPeriod(id,p,list){list=ofDrv(id,list);const S={p,trips:0,km:0,fee:0,tip:0,cod:0,bonus:0,shift:0,keep:0,claim:0,inc:0,gtgt:0,tncn:0,due:0,ytd:0,over:false};
  for(const k of periodMonths(p)){const r=drvMonth(id,k,list),x=drvTax(id,k,list);for(const f of ['trips','km','fee','tip','cod','bonus','shift','keep','claim','inc'])S[f]+=r[f];S.gtgt+=x.gtgt;S.tncn+=x.tncn;S.due+=x.due;S.ytd=x.ytd;S.over=x.over}
  S.km=round1(S.km);return S}
// Sắp vượt ngưỡng chịu thuế năm (từ canhBaoPhanTram% ngưỡng trở lên mà chưa vượt)
function taxNear(id,k,list){list=list||ordersAll();const T=EX.thue,x=drvTax(id,k||monthKey(Date.now()),list),pc=T.nguongNam>0?Math.round(x.ytd/T.nguongNam*100):0;return {...x,pc,near:!x.over&&T.nguongNam>0&&pc>=T.canhBaoPhanTram}}
// Mã số thuế cá nhân: 10 số, hoặc 12 số (số định danh cá nhân)
const mstOk=s=>/^(\d{10}|\d{12})$/.test(String(s||'').replace(/[\s.-]/g,''));
function taxCsv(p,list){return '\ufeff'+[['Kỳ','Mã tài xế','Tài xế','Mã số thuế','Số chuyến','Km','Cước (sau hoa hồng)','Tiền bo','Phí thu hộ','Thưởng tuần','Thưởng ca trực','Bù khách huỷ','Trừ bồi thường','Tổng thu nhập','Thu nhập năm đến nay','Thuế GTGT tạm tính','Thuế TNCN tạm tính','Tổng thuế tạm tính']]
    .concat(drivers().map(d=>{const r=drvPeriod(d.id,p,list);return [p,d.id,d.n,d.mstSt==='ok'?d.mst:'',r.trips,r.km,r.fee,r.tip,r.cod,r.bonus,r.shift,r.keep,-r.claim,r.inc,r.ytd,r.gtgt,r.tncn,r.due]}).filter(r=>r[4]||r[14]))
    .map(x=>x.map(csvQ).join(',')).join('\n')}
// ---- Quyền riêng tư: tải dữ liệu của tôi; xoá tài khoản = xoá hồ sơ, ẩn thông tin cá nhân trong đơn cũ (tên, SĐT, địa chỉ chi tiết,
// tin nhắn, ảnh), chỉ giữ quận/thành phố và số tiền để báo cáo, đối soát, thuế. Ghi nhật ký quản trị (SĐT che bớt).
const HID='(đã ẩn)';
const areaOf=a=>{const p=String(a||'').split(',').map(s=>s.trim()).filter(Boolean);return p.length>1?p[p.length-1]:HID};
const maskPh=p=>{const s=String(p||'').replace(/\D/g,'');return s.length>6?s.slice(0,3)+'****'+s.slice(-3):s?'***':''};
// Ẩn thông tin cá nhân của một đơn, giữ số tiền, loại xe, km, thời gian; tag thay cho mã khách
const anonOrder=(o,tag,now)=>({...o,uid:tag,sn:'Khách đã xoá tài khoản',sp:'',rn:'',rp:'',from:areaOf(o.from),to:areaOf(o.to),drops:(o.drops||[]).map(areaOf),
    rcv:(o.rcv||[]).map(()=>({n:HID,p:''})),chat:[],pics:[],pp:null,dp:null,note:'',gp:null,geo:null,biz:o.biz?tag:o.biz,
    vat:o.vat?{...o.vat,name:HID,mst:'',email:'',addr:''}:o.vat,rate:o.rate?{...o.rate,msg:''}:o.rate,
    claim:o.claim?{...o.claim,why:HID,pic:null,add:(o.claim.add||[]).map(a=>({...a,x:HID,pic:null})),ap:o.claim.ap?{...o.claim.ap,x:HID}:o.claim.ap}:o.claim,delT:now});
function userExport(ph){const u=load(K.users,{})[ph];if(!u)return null;return {app:'NVC',xuatLuc:new Date().toISOString(),taiKhoan:u,donHang:ordersAll().filter(o=>o.uid===ph),hoTro:tickets().filter(t=>t.uid===ph)}}
function userDelBlock(ph){const u=load(K.users,{})[ph],O=orders().filter(o=>o.uid===ph);if(!u)return 'Không tìm thấy tài khoản.';
  if(O.some(o=>!o.cancel&&stage(o)>=-1&&stage(o)<4))return 'Còn đơn chưa xong. Đợi giao xong hoặc huỷ đơn rồi xoá tài khoản.';
  if((u.pays&&u.pays.wallet||0)>0)return `Ví NVC còn ${fmt(u.pays.wallet)}. Dùng hết hoặc nhắn Hỗ trợ để rút trước khi xoá.`;
  if(u.biz&&u.biz.st==='ok'&&bizDue(ph).amt>0)return 'Doanh nghiệp còn công nợ chưa thanh toán.';
  if(O.some(o=>o.claim&&CLAIM_OPEN.includes(o.claim.st)))return 'Còn yêu cầu bồi thường đang xử lý.';return ''}
function userDelete(ph,why){const no=userDelBlock(ph);if(no)return no;const U=load(K.users,{}),tag='del_'+Date.now().toString(36),now=Date.now();let n=0;
  saveOrders(orders().map(o=>{if(o.uid!==ph)return o;n++;return anonOrder(o,tag,now)}));arch(o=>o.uid===ph?(n++,anonOrder(o,tag,now)):null);
  saveTickets(tickets().map(t=>t.uid!==ph?t:{...t,uid:tag,text:HID,pic:null}));delete U[ph];save(K.users,U);if(load(K.sess,null)===ph)save(K.sess,null);
  audit(why?'Ẩn thông tin khách ngưng dùng':'Khách xoá tài khoản',maskPh(ph),'',`${n} đơn đã ẩn thông tin cá nhân`);return ''}
// Tài xế: tải dữ liệu; yêu cầu xoá (d.delReq) để NVC xử lý vì còn đối soát và thuế; NVC xoá thì ẩn tên, SĐT, biển số, giấy tờ
function drvExport(id){const d=drivers().find(x=>x.id===id);if(!d)return null;return {app:'NVC',xuatLuc:new Date().toISOString(),taiXe:d,
  chuyen:ordersAll().filter(o=>o.drv&&o.drv[3]===id).map(o=>({id:o.id,t:o.t,trangThai:stage(o),tu:o.from,den:o.drops||[o.to],km:o.km,thuNhap:money(o).inc}))}}
function drvDelBlock(id){const d=drivers().find(x=>x.id===id);if(!d)return 'Không tìm thấy tài xế.';
  if(orders().some(o=>o.dId===id&&!o.cancel&&stage(o)>=0&&stage(o)<4))return 'Tài xế còn chuyến đang chạy.';
  const L=ledger(id);if(L&&Math.round(L.bal||0)!==0)return `Còn ${fmt(Math.abs(L.bal))} chưa đối soát với tài xế.`;return L&&L.wait?'Còn khoản tài xế báo đã nộp chờ xác nhận.':''}
function drvDelete(id,who){const why=drvDelBlock(id);if(why)return why;const A=drivers(),d=A.find(x=>x.id===id),ph=d.ph,now=Date.now();
  // Chỉ giữ mã, loại xe và các khoản đối soát; ảnh CCCD, bằng lái, khuôn mặt, tài khoản ngân hàng… bỏ hết
  for(const k in d)if(!['id','v','mt','veh','settle','thue'].includes(k))delete d[k];
  if(d.thue){const T=VC.thue,k=T.chu(T.nay()-1);d.thue.hd.forEach(c=>{if((c.ket||c.den)>k)c.ket=k})} // hợp đồng thuê xe dừng từ hôm nay, giữ số tiền cho báo cáo
  Object.assign(d,{n:'Tài xế đã xoá',ph:'',plate:'',docs:{},docReq:{},on:false,lock:true,del:now,settle:(d.settle||[]).map(({note,...s})=>s)});saveDrivers(A);
  saveOrders(orders().map(o=>o.drv&&o.drv[3]===id?{...o,drv:['Tài xế đã xoá','','',id],chat:[]}:o));arch(o=>o.drv&&o.drv[3]===id?{...o,drv:['Tài xế đã xoá','','',id],chat:[]}:null);
  audit('Xoá tài khoản tài xế',`${id} · ${maskPh(ph)}`,'',who||'Theo yêu cầu của tài xế');return ''}
// ---- Thời hạn lưu trữ (› luuTru, 0 = tắt):
// anhThang: đơn đã xong/huỷ quá số tháng thì xoá ảnh hàng, ảnh giao, tin nhắn (trừ đơn còn khiếu nại đang xử lý)
// chungTuNam: đơn quá số năm thì chỉ còn quận/thành phố và số tiền
// ngungThang + nhacNgay: khách không dùng app ngungThang tháng thì nhắc trước nhacNgay ngày; quá hạn sau khi đã nhắc đủ nhacNgay ngày thì ẩn thông tin như tự xoá tài khoản
const MON=30.44*864e5,YR=365.25*864e5;
// Sửa cả đơn đã cất (VC.kho): fn trả về đơn mới hoặc null nếu giữ nguyên
const arch=fn=>{try{VC.kho&&VC.kho.map(fn)}catch(e){}};
const lastUse=(u,O)=>Math.max(u.t||0,u.seen||0,...(u.devices||[]).map(d=>d.t||0),...O.filter(o=>o.uid===u.ph).map(o=>o.t||0));
const hasMedia=o=>(o.pics&&o.pics.length)||o.pp||o.dp||(o.chat&&o.chat.length);
function retPlan(now){now=now||Date.now();const C=EX.luuTru,O=ordersAll(),U=Object.values(users()),R={media:[],old:[],warn:[],gone:[],keep:[]};
  for(const o of O){const s=stage(o),fin=s===4||s===-2,t=fin?(s===4?doneT(o):(o.cancel&&o.cancel.t)||o.t):o.t;
    if(C.chungTuNam>0&&fin&&!o.delT&&now-o.t>C.chungTuNam*YR)R.old.push(o.id);
    else if(C.anhThang>0&&fin&&!o.medT&&hasMedia(o)&&now-t>C.anhThang*MON&&!(o.claim&&CLAIM_OPEN.includes(o.claim.st)))R.media.push(o.id)}
  if(C.ngungThang>0)for(const u of U){const last=lastUse(u,O),lim=last+C.ngungThang*MON;if(u.retWarn&&u.retWarn<last)continue;
    if(now>=lim&&u.retWarn&&now-u.retWarn>=C.nhacNgay*864e5){(userDelBlock(u.ph)?R.keep:R.gone).push(u.ph)}
    else if(now>=lim-C.nhacNgay*864e5&&!(u.retWarn&&u.retWarn>=last))R.warn.push(u.ph)}
  return R}
function retSweep(now,who){now=now||Date.now();const P=retPlan(now),C=EX.luuTru,M=new Set(P.media),Od=new Set(P.old);
  const fx=o=>M.has(o.id)?{...o,pics:[],pp:null,dp:null,chat:[],medT:now}:Od.has(o.id)?anonOrder(o,'old',now):null;
  if(M.size||Od.size){saveOrders(orders().map(o=>fx(o)||o));arch(fx)}
  const day=x=>new Date(x).toLocaleDateString('vi-VN');
  P.warn.forEach(ph=>updUser(ph,u=>{u.retWarn=now;u.inbox=[{t:now,ti:'Tài khoản sắp được xoá vì lâu không dùng',b:`Bạn chưa dùng NVC ${C.ngungThang} tháng. Sau ngày ${day(now+C.nhacNgay*864e5)}, NVC sẽ ẩn thông tin cá nhân như khi bạn tự xoá tài khoản. Mở app hoặc đặt một đơn để giữ tài khoản.`,rd:false},...(u.inbox||[])]}));
  P.gone.forEach(ph=>userDelete(ph,1));
  if(M.size||Od.size||P.warn.length||P.gone.length)audit('Dọn dữ liệu theo thời hạn lưu trữ',`${M.size} đơn xoá ảnh, tin nhắn · ${Od.size} đơn cũ ẩn thông tin · nhắc ${P.warn.length} khách · ẩn ${P.gone.length} khách`,'',who||'Tự động');
  return {media:M.size,old:Od.size,warn:P.warn.length,gone:P.gone.length,keep:P.keep.length}}
// ===== Báo cáo vận hành: tỉ lệ nhận/bỏ đơn của tài xế, thời gian nhận và giao theo khu vực, khung giờ, khách quay lại =====
// Hàm thuần (không đọc DOM): opsStats(O, U, D, now, days) → số liệu cho trang quản trị và kiểm thử.
const SLOTS=[[0,6,'0–6h'],[6,9,'6–9h'],[9,12,'9–12h'],[12,15,'12–15h'],[15,18,'15–18h'],[18,21,'18–21h'],[21,24,'21–24h']];
const slotOf=t=>{const h=new Date(t).getHours();return SLOTS.find(([a,b])=>h>=a&&h<b)[2]};
const med=a=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2};
const mins=ms=>Math.round(ms/6e4*10)/10;
const t0Of=o=>Math.max((o.ts&&o.ts[0])||o.t,o.at||0)||o.t;
function opsStats(O,U,D,now,days){now=now||Date.now();days=days||30;const from=now-days*864e5;O=O||orders();D=D||drivers();
  const P=O.filter(o=>o.t>=from&&o.t<=now);
  // Tài xế: nhận = đơn được giao cho tài xế; bỏ qua = lần bấm Bỏ qua đơn mới (d.miss); trả đơn = nhận rồi trả lại (d.drops)
  const drv=D.map(d=>{const mine=P.filter(o=>o.dId===d.id),acc=mine.length,miss=(d.miss||[]).filter(x=>x.t>=from).length,drops=(d.drops||[]).filter(x=>x.t>=from).length,
      done=mine.filter(o=>stage(o)===4).length,cx=mine.filter(o=>o.cancel).length,offers=acc+miss+drops;
      return {id:d.id,n:d.n,acc,miss,drops,done,cx,offers,accRate:offers?Math.round(acc/offers*1000)/10:null,dropRate:acc+drops?Math.round(drops/(acc+drops)*1000)/10:null}})
    .filter(r=>r.offers).sort((a,b)=>(a.accRate??101)-(b.accRate??101)||b.offers-a.offers);
  // Thời gian: từ lúc đặt (hoặc giờ hẹn) đến lúc tài xế nhận, và đến lúc giao xong. Chỉ đơn có mốc thời gian thật (o.ts).
  const T=P.filter(o=>o.ts&&o.ts[1]&&!o.cancel).map(o=>{const t0=t0Of(o);return {area:areaOf(o.from),slot:slotOf(o.at||o.t),acc:Math.max(0,o.ts[1]-t0),del:o.ts[4]&&stage(o)===4?Math.max(0,o.ts[4]-t0):null}});
  const grp=key=>{const G={};T.forEach(x=>{const k=x[key];const g=G[k]=G[k]||{k,n:0,acc:[],del:[]};g.n++;g.acc.push(x.acc);if(x.del!=null)g.del.push(x.del)});
    return Object.values(G).map(g=>({k:g.k,n:g.n,accMed:g.acc.length?mins(med(g.acc)):null,delMed:g.del.length?mins(med(g.del)):null,delN:g.del.length}))};
  const byArea=grp('area').sort((a,b)=>b.n-a.n),si=k=>SLOTS.findIndex(s=>s[2]===k),bySlot=grp('slot').sort((a,b)=>si(a.k)-si(b.k));
  const dl=T.filter(x=>x.del!=null).map(x=>x.del),all={n:T.length,accMed:T.length?mins(med(T.map(x=>x.acc))):null,delMed:dl.length?mins(med(dl)):null};
  // Khách quay lại: khách có đơn đầu tiên (không tính đơn huỷ) đủ N ngày trước; quay lại = có đơn khác trong N ngày sau đơn đầu
  const byU={};O.filter(o=>!o.cancel&&o.uid).forEach(o=>{(byU[o.uid]=byU[o.uid]||[]).push(o.t)});
  const firsts=Object.values(byU).map(ts=>{ts.sort((a,b)=>a-b);return {t0:ts[0],ts}}),back=(f,N)=>f.ts.some(t=>t>f.t0&&t<=f.t0+N*864e5);
  const ret=[30,60,90].map(N=>{const el=firsts.filter(f=>f.t0<=now-N*864e5),b=el.filter(f=>back(f,N)).length;return {N,el:el.length,back:b,rate:el.length?Math.round(b/el.length*1000)/10:null}});
  const mk=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
  const coh={};firsts.forEach(f=>{const k=mk(f.t0),c=coh[k]=coh[k]||{k,n:0,r30:0,r60:0,r90:0,e30:0,e60:0,e90:0};c.n++;
    [30,60,90].forEach(N=>{if(f.t0<=now-N*864e5){c['e'+N]++;if(back(f,N))c['r'+N]++}})});
  const cohorts=Object.values(coh).sort((a,b)=>a.k<b.k?1:-1).slice(0,6);
  // Theo tuần (12 tuần, tuần bắt đầu thứ Hai): số đơn, đơn xong, huỷ, thời gian giao giữa
  const w0=new Date(now);w0.setHours(0,0,0,0);w0.setDate(w0.getDate()-((w0.getDay()+6)%7));
  const weeks=[...Array(12).keys()].reverse().map(i=>{const a=w0.getTime()-i*7*864e5,b=a+7*864e5,W=O.filter(o=>o.t>=a&&o.t<b),
      d=W.filter(o=>o.ts&&o.ts[4]&&stage(o)===4&&!o.cancel).map(o=>o.ts[4]-t0Of(o));
    return {k:a,n:W.length,done:W.filter(o=>stage(o)===4).length,cx:W.filter(o=>o.cancel).length,delMed:d.length?mins(med(d)):null}});
  return {from,now,days,drv,all,byArea,bySlot,ret,cohorts,weeks}}
// ===== Cảnh báo bất thường (gia-cuoc.json › batThuong): so 24 giờ qua với 28 ngày trước đó =====
// Mỗi cảnh báo: {k: khoá để không báo trùng trong ngày, lv: 'warn' | 'bad', t: tiêu đề, b: chi tiết, go: tab/bộ lọc để mở}
function anomalies(O,D,now,C){now=now||Date.now();O=O||orders();D=D||drivers();C={capDon:6,xaKm:2,...EX.batThuong,...(C||{})};
  const a=now-864e5,b0=a-28*864e5,out=[],R=O.filter(o=>o.t>=a&&o.t<=now),B=O.filter(o=>o.t>=b0&&o.t<a);
  // Khu vực giao chậm: số giữa thời gian giao xong
  const del=L=>{const G={};L.forEach(o=>{if(o.cancel||!o.ts||!o.ts[4]||stage(o)!==4)return;const k=areaOf(o.from);(G[k]=G[k]||[]).push(o.ts[4]-t0Of(o))});return G};
  const GR=del(R),GB=del(B);
  for(const [k,l] of Object.entries(GR)){const bl=GB[k]||[];if(l.length<C.minDon||bl.length<C.minDon)continue;const m=med(l),mb=med(bl);
    if(mb>0&&m>mb*(1+C.chamPhanTram/100)){const p=Math.round((m/mb-1)*100);out.push({k:'cham:'+k,lv:p>=C.chamPhanTram*2?'bad':'warn',t:`${k} giao chậm hơn thường lệ ${p}%`,b:`24 giờ qua: ${mins(m)} phút (${l.length} đơn), trước đó: ${mins(mb)} phút.`,go:'rep'})}}
  // Huỷ đơn tăng vọt
  const rate=L=>L.length?L.filter(o=>o.cancel).length/L.length*100:0,rr=rate(R),rb=rate(B);
  if(R.length>=5&&rr>=C.huyPhanTram&&(!B.length||rr>=rb*2))out.push({k:'huy',lv:'bad',t:`Đơn huỷ tăng: ${Math.round(rr)}% trong 24 giờ`,b:`${R.filter(o=>o.cancel).length}/${R.length} đơn bị huỷ, bình thường ${Math.round(rb)}%.`,go:'cx'});
  // Tài xế bỏ qua / trả đơn nhiều
  D.forEach(d=>{const n=(d.miss||[]).filter(x=>x.t>=a).length+(d.drops||[]).filter(x=>x.t>=a).length;
    if(n>=C.boDon)out.push({k:'bo:'+d.id,lv:'warn',t:`${d.n} bỏ qua hoặc trả ${n} đơn trong 24 giờ`,b:'Xem tỉ lệ nhận đơn ở báo cáo vận hành, hỏi tài xế có gặp khó khăn gì không.',go:'rep'})});
  // Đơn chờ tài xế quá lâu
  const W=O.filter(o=>o.manual&&!o.cancel&&!o.dId&&(o.s||0)===0&&now-t0Of(o)>C.choPhut*6e4);
  if(W.length){const m=Math.max(...W.map(o=>now-t0Of(o)));out.push({k:'cho',lv:W.length>=3?'bad':'warn',t:`${W.length} đơn chờ tài xế quá ${C.choPhut} phút`,b:`Đơn chờ lâu nhất: ${Math.round(m/6e4)} phút. Mở để giao tay cho tài xế.`,go:'wait'})}
  // Nghi đơn giả để lấy thưởng: tài xế tự đặt đơn của mình; một khách chiếm phần lớn chuyến của một tài xế; giao xong nhanh hơn mức xe chạy được
  const byD={};for(const o of O)if(o.dId&&!o.cancel&&o.t>=now-7*864e5&&o.t<=now&&stage(o)===4)(byD[o.dId]=byD[o.dId]||[]).push(o);const ids=L=>L.slice(0,5).map(o=>o.id).join(', ')+(L.length>5?'…':'');
  D.forEach(d=>{const L=byD[d.id];if(!L)return;const me=L.filter(o=>d.ph&&(o.uid===d.ph||o.sp===d.ph||(o.rcv||[]).some(r=>r&&r.p===d.ph)));
    if(me.length)out.push({k:'tudat:'+d.id,lv:'bad',t:`${d.n} chạy ${me.length} đơn có số điện thoại của chính mình`,b:`7 ngày qua: ${ids(me)}. Kiểm tra trước khi trả thưởng.`,go:'rep'});
    const G={};L.forEach(o=>{if(o.uid&&o.uid!==d.ph)(G[o.uid]=G[o.uid]||[]).push(o)});const T=Object.values(G).sort((x,y)=>y.length-x.length)[0];
    if(C.capDon>0&&T&&T.length>=C.capDon&&T.length>=L.length*.5)out.push({k:'cap:'+d.id+T[0].uid,lv:'warn',t:`${d.n} và khách ${T[0].sn||''} đi cùng nhau ${T.length}/${L.length} đơn trong 7 ngày`,b:`Có thể là khách quen thật. Gọi hỏi khách nếu tài xế sắp nhận thưởng tuần: ${ids(T)}.`,go:'rep'});
    const F=L.filter(o=>o.manual&&o.km>=2&&o.ts&&o.ts[1]&&o.ts[4]&&o.ts[4]>=a&&o.ts[4]-o.ts[1]<o.km/80*36e5);
    if(F.length>=2)out.push({k:'nhanh:'+d.id,lv:'warn',t:`${d.n} giao xong ${F.length} đơn nhanh bất thường trong 24 giờ`,b:`Từ lúc nhận tới lúc giao nhanh hơn xe chạy 80 km/giờ: ${ids(F)}.`,go:'rep'});
    const X=L.filter(o=>C.xaKm>0&&o.farD>C.xaKm&&(o.ts&&o.ts[4]||o.t)>=a);
    if(X.length)out.push({k:'xa:'+d.id,lv:X.length>1?'bad':'warn',t:`${d.n} bấm đã giao khi còn ở xa điểm giao (${X.length} đơn)`,b:`${X.slice(0,5).map(o=>o.id+' cách '+String(o.farD).replace('.',',')+' km').join(', ')}. Gọi người nhận hỏi đã có hàng chưa.`,go:'rep'})});
  return out}
// Tóm tắt một ngày (mặc định: hôm qua) cho thông báo buổi sáng
function daySummary(O,now){now=now||Date.now();O=O||orders();const d=new Date(now);d.setHours(0,0,0,0);const b=d.getTime(),a=b-864e5,L=O.filter(o=>o.t>=a&&o.t<b);
  const done=L.filter(o=>stage(o)===4&&!o.cancel),cx=L.filter(o=>o.cancel).length,dl=done.filter(o=>o.ts&&o.ts[4]).map(o=>o.ts[4]-t0Of(o)),m=dl.length?mins(med(dl)):null;
  return {k:a,n:L.length,done:done.length,cx,delMed:m,txt:L.length?`Hôm qua: ${L.length} đơn, ${done.length} xong, ${cx} huỷ${m!=null?`, giao giữa ${String(m).replace('.',',')} phút`:''}.`:'Hôm qua không có đơn nào.'}}
const pctTxt=v=>v==null?'–':String(v).replace('.',',')+'%',minTxt=v=>v==null?'–':String(v).replace('.',',')+' phút';
function opsCsv(R){const L=[['Báo cáo vận hành NVC',`${R.days} ngày đến ${when(R.now)}`],[],
  ['Tài xế','Mã','Lượt mời','Nhận','Bỏ qua','Trả đơn','Xong','Bị huỷ','Tỉ lệ nhận','Tỉ lệ trả đơn'],...R.drv.map(r=>[r.n,r.id,r.offers,r.acc,r.miss,r.drops,r.done,r.cx,pctTxt(r.accRate),pctTxt(r.dropRate)]),[],
  ['Khu vực lấy hàng','Số đơn','Đến lúc nhận (số giữa)','Đến lúc giao xong (số giữa)'],...R.byArea.map(r=>[r.k,r.n,minTxt(r.accMed),minTxt(r.delMed)]),[],
  ['Khung giờ','Số đơn','Đến lúc nhận (số giữa)','Đến lúc giao xong (số giữa)'],...R.bySlot.map(r=>[r.k,r.n,minTxt(r.accMed),minTxt(r.delMed)]),[],
  ['Khách quay lại trong','Khách đủ ngày','Quay lại','Tỉ lệ'],...R.ret.map(r=>[r.N+' ngày',r.el,r.back,pctTxt(r.rate)]),[],
  ['Tháng đơn đầu','Khách mới','Quay lại 30 ngày','Quay lại 60 ngày','Quay lại 90 ngày'],...R.cohorts.map(c=>[c.k,c.n,...[30,60,90].map(N=>c['e'+N]?`${c['r'+N]}/${c['e'+N]}`:'–')]),[],
  ['Tuần từ','Số đơn','Đơn xong','Đơn huỷ','Thời gian giao (số giữa)'],...R.weeks.map(w=>[new Date(w.k).toLocaleDateString('vi-VN'),w.n,w.done,w.cx,minTxt(w.delMed)])];
  return '\ufeff'+L.map(r=>r.map(csvQ).join(',')).join('\n')}
// ===== Dữ liệu dạng bảng cho máy chủ: mỗi loại là một mảng bản ghi có khoá riêng (đơn: id, khách: ph, tài xế: id) =====
const DB_T={orders:['vc_orders','id'],users:['vc_users','ph'],drivers:['vc_drivers','id'],tickets:['vc_tickets','id'],promos:['vc_promos','code']};
function dbExport(){const t={};for(const [n,[k]] of Object.entries(DB_T)){const v=VC.store.get(k,n==='users'?{}:[]);t[n]=n==='users'?Object.values(v||{}):(Array.isArray(v)?v:[])}
  if(VC.kho&&VC.kho.cache.length){const ids=new Set(t.orders.map(o=>o.id));t.orders=t.orders.concat(VC.kho.cache.filter(o=>!ids.has(o.id)))} // kèm đơn đã cất
  return {schema:'nvc-db',v:1,t:Date.now(),from:VC.store.name,keys:Object.fromEntries(Object.entries(DB_T).map(([n,[,id]])=>[n,id])),tables:t,counts:Object.fromEntries(Object.entries(t).map(([n,a])=>[n,a.length]))}}
// Kiểm tra file trước khi nhập: đúng dạng, mỗi bản ghi có khoá, không trùng khoá. Trả về '' nếu được, không thì câu báo lỗi.
function dbCheck(j){if(!j||j.schema!=='nvc-db'||!j.tables||typeof j.tables!=='object')return 'File này không phải dữ liệu dạng bảng NVC.';
  if(j.v>1)return 'File được tạo từ bản NVC mới hơn. Cập nhật app rồi nhập lại.';
  for(const [n,[,id]] of Object.entries(DB_T)){const a=j.tables[n];if(a==null)continue;if(!Array.isArray(a))return `Bảng ${n} không đúng dạng.`;
    const seen=new Set();for(const [i,r] of a.entries()){const k=r&&r[id];if(k==null||k==='')return `Bảng ${n}, dòng ${i+1}: thiếu ${id}.`;if(seen.has(k))return `Bảng ${n}: ${id} ${k} bị trùng.`;seen.add(k)}}
  if(!(j.tables.orders||[]).every(o=>typeof o.t==='number'))return 'Bảng orders: có đơn thiếu thời gian đặt (t).';return ''}
// Đổi file dạng bảng về các khoá lưu trên máy (cùng dạng bản sao lưu) để dùng chung bước khôi phục
function dbToData(j){const out={};for(const [n,[k]] of Object.entries(DB_T)){const a=j.tables[n];if(a==null)continue;out[k]=JSON.stringify(n==='users'?Object.fromEntries(a.map(u=>[u.ph,u])):a)}return out}
// Về nhà: cuốc o có hợp đường về điểm h={p,r} của tài xế đang đứng ở P không. Hợp khi điểm trả trong bán kính r quanh nhà,
// hoặc điểm trả gần nhà hơn hẳn chỗ đang đứng mà đi vòng ít (thêm ≤ veNha.vongPhanTram% quãng về thẳng, tối thiểu 3 km)
function homeFit(h,o,P){if(!h||!Array.isArray(h.p)||!geoOk(o))return null;const b=o.gp[o.gp.length-1],left=hav(b,h.p),r=+h.r||5;if(left<=r)return {left,near:true};if(!P)return null;
  const home=hav(P,h.p),extra=hav(P,o.gp[0])+pathKm(o.gp)+left-home;return home>r&&left<home*0.6&&extra<=Math.max(3,home*(EX.veNha.vongPhanTram||30)/100)?{left,extra}:null}
const homeOn=d=>{const h=d&&d.home;if(!h||!h.on)return null;const L=Array.isArray(h.pts)?h.pts:h.p?[{n:h.n,p:h.p}]:[],c=L[h.cur|0]||L[0];return c?{...c,r:h.r,only:h.only}:null};
// Km chạy không của tài xế: giữa hai chuyến cùng ngày, từ điểm trả tới điểm lấy chuyến sau (báo cáo quản trị và tab Thu nhập của tài xế)
function emptyKm(list,now,days=14,did){now=now||Date.now();const t0=now-days*864e5,G={},km=v=>Math.round(v*10)/10;
  for(const o of list||VC.ordersAll())if(!o.cancel&&o.dId&&stage(o)===4&&VC.geoOk(o)&&o.t>=t0&&(!did||o.dId===did)){const ts=(o.ts&&o.ts[1])||o.t,k=o.dId+'|'+new Date(ts).toDateString();(G[k]=G[k]||[]).push([ts,o])}
  const D={},S={hd:[0,0],nd:[0,0]},Z={n:0,a:0,tx:0};
  for(const [k,L] of Object.entries(G)){L.sort((a,b)=>a[0]-b[0]);const id=k.split('|')[0],x=D[id]=D[id]||{id,n:0,load:0,empty:0,hm:0,hmLeft:0};let e=0,l=0,h=0;
    L.forEach(([,o],i)=>{l+=VC.pathKm(o.gp);if(i)e+=VC.hav(L[i-1][1].gp[L[i-1][1].gp.length-1],o.gp[0]);if(o.hm!=null){h++;x.hmLeft+=o.hm}if(o.hmOff){Z.n++;Z.a+=o.hmOff;Z.tx+=o.hmTx||0}});
    x.n+=L.length;x.load+=l;x.empty+=e;x.hm+=h;const b=h?S.hd:S.nd;b[0]+=e;b[1]+=e+l}
  const pc=([e,t])=>t?Math.round(e/t*1000)/10:null,R=Object.values(D).map(x=>({...x,load:km(x.load),empty:km(x.empty),pct:pc([x.empty,x.empty+x.load]),hmLeft:x.hm?km(x.hmLeft/x.hm):null})).sort((a,b)=>b.empty-a.empty);
  const T=R.reduce((t,x)=>({n:t.n+x.n,load:t.load+x.load,empty:t.empty+x.empty,hm:t.hm+x.hm}),{n:0,load:0,empty:0,hm:0});
  return {R,T:{...T,load:km(T.load),empty:km(T.empty),pct:pc([T.empty,T.empty+T.load])},home:pc(S.hd),other:pc(S.nd),disc:Z}}
Object.assign(VC,{emptyKm,homeFit,homeOn,opsStats,opsCsv,anomalies,daySummary,dbExport,dbCheck,dbToData,demand,blockDemand,coverage,drvPos,freeNear,dispatchBoard,assignDrv,drvActive,drvStops,stopsLink,alongOffers,auditCsv,weekTxt,weekStmt,stmtCsv,
  monthKey,monthRange,monthPrev,drvMonth,drvTax,MONTH_ROWS,periodMonths,periodName,drvPeriod,taxNear,mstOk,taxCsv,
  onLog,restStart,work,goalStat,profit,areaOf,maskPh,userExport,userDelBlock,userDelete,drvExport,drvDelBlock,drvDelete,retPlan,retSweep,lastUse});
})();
