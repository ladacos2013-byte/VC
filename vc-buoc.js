// NVC – Đặt xe đi lại theo 3 bước: 1 Đi đâu, 2 Chọn xe, 3 Xác nhận. Chỉ đổi cách bày: ô nhập, cách tính giá, điều kiện đặt vẫn là của index.html.
// Lớp b1, b2, b3 trên #vBook cho biết đang ở bước nào. File này không tải được thì mục Đặt xe đi lại hiện một trang như cũ.
(function(){const VC=window.VC;if(!VC||VC.buoc||!document.getElementById('vBook'))return;
const {esc,fmt}=VC,D=document,$=i=>D.getElementById(i),B=$('vBook');let X=null,b=1,cho=0,tc=0,tt=0,cu='',G=null; // cho: khách vừa chọn điểm đến, có giá là sang bước 2
D.head.insertAdjacentHTML('beforeend',`<style>
#vBook:is(.b1,.b2,.b3){display:flex;flex-direction:column}#vBook.hide{display:none!important}
#bxM,#bxX,#bxT,#bxG,#bxH,#bxL,#bxS,.bk{display:none}
#vBook.b1>:is(#vehCard,#pickCard,#costCard,#payCard,#deMo),#vBook.b2>:not(#bxM,#vehCard,#addrCard,#pickCard,#deMo),#vBook.b3>:not(#bxM,#bxX,#bxT,#addrCard,#costCard,#payCard,#deMo,.noride),#vBook.b3:not(.tc)>:is(#addrCard,#costCard,.noride,#deMo){display:none!important}
#vBook.b1 #addrCard{display:flex;flex-direction:column;padding:12px}#vBook.b1 #addrCard>.hr,#vBook.b1 #addrCard .dot,#vBook.b1 #swp,#vBook.b1 #rider,#vBook.b1 #at{display:none}
#vBook.b1 #addrCard>.addr:not(#stops){display:contents}#vBook.b1 .addr>div:has(>#to){order:1}#vBook.b1 #stops{order:2;grid-template-columns:minmax(0,1fr)}#vBook.b1 .addr>div:has(#from){order:3}#vBook.b1 #addrCard>:is(.ad2,#pinB,#khNear,#saved){order:4}
#vBook.b1 label[for=to]{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#vBook.b1 #to{min-height:58px;margin:0;padding:8px 6px 8px 42px;border:2.5px solid var(--brand);border-radius:16px;font-size:clamp(12.5px,3.9vw,18px);font-weight:700;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%231479d6' stroke-width='2.6' stroke-linecap='round'%3E%3Ccircle cx='10.5' cy='10.5' r='7'/%3E%3Cpath d='M16 16l5 5'/%3E%3C/svg%3E") 11px center/23px no-repeat light-dark(#f6faff,#12263a);text-overflow:ellipsis}
#vBook.b1 #to::placeholder{color:var(--ink);opacity:1}
#vBook.b1 .addr>div:has(#from){position:relative;padding:10px 0 0 26px}#vBook.b1 .addr>div:has(#from)::before{content:"";position:absolute;left:4px;top:38px;width:13px;height:13px;border-radius:50%;background:var(--brand)}
#vBook.b1 label[for=from]{margin:0;font-size:13px;color:var(--mute);font-weight:500}#vBook.b1 .lrow{align-items:center;min-height:24px;padding-right:0}
#vBook.b1 #from{min-height:44px;padding:4px 10px;font-weight:700;text-overflow:ellipsis}#vBook.b1 #from:not(:placeholder-shown):not(:focus){border-color:transparent;background:none;padding:0 44px 0 0;margin-top:-6px}
#vBook.b1 #bxD{display:inline-block;position:absolute;right:0;top:22px;min-width:44px;min-height:44px;text-align:right}#vBook.b1 .addr>div:has(#from:is(:placeholder-shown,:focus)) #bxD,#vBook.b1:not(.doi) .addr>div:has(#from:not(:placeholder-shown)) #myLoc{display:none}#vBook:not(.b1) #bxD{display:none}
#vBook.b1 .ad2{margin-top:2px;gap:0 4px}#vBook.b1 .ad2 .addBtn{flex:0 1 auto;width:auto;border:0;padding:0 8px;font-size:14px}#vBook.b1.cd #bxS{display:block}
#vBook.b1.gd #bxG{display:block}#bxG h2{font-size:17px;margin:0 0 4px;padding:0;border:0}#bxG{padding:12px}
.bxg{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:6px 0;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);font:inherit;text-align:left}#bxG h2+.bxg{border-top:0}.bxg>i{flex:none;width:36px;height:36px;border-radius:50%;background:var(--brand2);color:var(--acc);display:grid;place-items:center}.bxg>span{flex:1;min-width:0}.bxg b,.bxg small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bxg b{font-size:16px;line-height:1.3}.bxg small{color:var(--mute);font-size:13px}.bxg>svg{flex:none;color:var(--mute)}
body:has(#vBook:is(.b2,.b3):not(.hide,.food)) :is(header,nav,#rideBar,#ckBar){display:none}body:has(#vBook:is(.b2,.b3):not(.hide,.food)) #bar{bottom:calc(8px + env(safe-area-inset-bottom,0px))}body:has(#vBook:is(.b2,.b3):not(.hide,.food)) main{background:var(--card);padding-bottom:110px}
#vBook:is(.b2,.b3) #bxM{display:block;position:relative;margin:0 -10px;min-height:120px;background:light-dark(#e6edf2,#1c3248)}#bxM svg.map{border-radius:0!important}#bxM svg.map>text{transform:translateY(-20px)}
#bxB{position:absolute;left:12px;top:calc(12px + env(safe-area-inset-top,0px));width:46px;height:46px;border:0;border-radius:50%;background:var(--card);color:var(--ink);box-shadow:0 3px 12px rgb(11 16 36/.28);display:grid;place-items:center;z-index:1}#bxP{position:absolute;right:12px;top:calc(18px + env(safe-area-inset-top,0px));padding:7px 14px;border-radius:99px;background:#0b1a33;color:#fff;font-size:14px;font-weight:700;z-index:1}#bxP:empty{display:none}#bxM [data-nen]{position:absolute;left:12px;bottom:20px;padding:0 12px;border-radius:12px;background:var(--card)}
#vBook.b2 #vehCard,#vBook.b3 #bxX{position:relative;margin:-18px -10px 0;border-radius:22px 22px 0 0;box-shadow:0 -6px 20px rgb(11 16 36/.1);display:flex;flex-direction:column}
#vBook.b2 #dist{display:none}#vBook.b2 #mode{order:3;margin:6px 0 0!important}#vBook.b2 #vehCard>:is(#peak,#surgeN){order:2}#vBook.b2 #howB{align-self:flex-start}#vBook.b2 #bxH{display:inline-flex}
#vBook.b2 .bk{display:block;font-size:13px;font-weight:500;color:var(--mute);line-height:1.3}#vBook.b2 .v{min-height:54px}
#vBook.b2 #addrCard{order:2;margin:0 -10px;border-radius:0;box-shadow:none;padding:0 16px 8px}#vBook.b2:not(.hg) #addrCard,#vBook.b2 #addrCard>:not(.rideonly:has(#at),#atErr){display:none}#vBook.b2 #bxL{display:block;margin-top:0}#vBook.b2>:is(#pickCard,#deMo){order:3;margin-top:14px}
#vBook.b3 #bxX{display:block}#bxX h2{padding:0!important;border:0!important}.bxk{border:1px solid var(--line);border-radius:16px;padding:4px 12px;margin-bottom:12px}
.bxd{display:flex;align-items:center;gap:10px}.bxd ol{flex:1;min-width:0;list-style:none;margin:0;padding:0}.bxd li{display:flex;gap:12px;align-items:center;padding:8px 0}.bxd li+li{border-top:1px solid var(--line)}.bxd li>i{flex:none;width:13px;height:13px;border-radius:50%;background:var(--brand)}.bxd li+li>i{background:#f97300}.bxk .bxg b{white-space:normal}.bxd small{display:block;color:var(--mute);font-size:13px}.bxd b{display:block;overflow-wrap:anywhere;line-height:1.3}
.bxk .link{flex:none;min-width:44px;min-height:44px;text-align:right}.bxk .bxg svg.ic{color:inherit;width:28px}.bxk .bxg:first-child{border-top:0}
#vBook.b3 #bxT{display:flex;justify-content:space-between;align-items:center;gap:12px;order:9;margin:0 -10px;padding:4px 20px 16px;background:var(--card)}#bxT b{font-size:17px}#bxT small{display:block;color:var(--mute);font-size:13px}#bxT strong{font-size:24px;white-space:nowrap}
#vBook.ride.b3.tc .noride.rideonly{display:block!important}#vBook.b3.tc>:is(#addrCard,#costCard,.noride,#deMo),#vBook.b3.tt>#payCard{display:block!important;margin:0 -10px;border-radius:0;box-shadow:none;padding-top:4px}#vBook.b3>#payCard{order:-1}#vBook.b3>#bxM{order:-3}#vBook.b3>#bxX{order:-2}
#vBook.b3 #addrCard>:not(.hr,.addr:not(#stops)),#vBook.b3 #addrCard .addr>:not(:has(#rider)),#vBook.b3 #addrCard .addr>div>:not(#rider),#vBook.b3 #addrCard .hr h2{display:none}#vBook.b3 #addrCard .addr{display:block}#vBook.b3 #rEdit{min-height:44px;padding:0}#vBook.b3.tc>#addrCard{padding:0 16px}
</style>`);
const S=(d,w)=>`<svg width="${w||20}" height="${w||20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const GIO='M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',TIEN='M3 6h18v12H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5',CONG='M12 5v14M5 12h14',PHAI='M9 5l7 7-7 7';
const la=()=>X&&X.st.svc==='ride',v=i=>$(i).value.trim(),tach=a=>{const i=a.indexOf(',');return i<3?[a,'']:[a.slice(0,i).trim(),a.slice(i+1).trim()]},xe=()=>X.veh().find(z=>z.id===X.st.veh)||{n:'',id:''};
// ---- Các chuyến đã đi: nơi đến gần đây (chỉ nơi app biết chắc vị trí), loại xe hay đi
function di0(){const O=X.don();if(G&&G.O===O&&G.u===X.me()?.ph)return G;const L=X.myOrders().filter(o=>VC.delivered(o)&&VC.isRide(o)&&!VC.isTow(o)).sort((x,y)=>y.t-x.t).slice(0,20),M={},N=[];
  for(const o of L){M[o.vid]=(M[o.vid]||0)+1;for(const a of o.drops||[o.to])if(a&&!N.includes(a)&&X.place(a))N.push(a)}return G={O,u:X.me()?.ph,N,quen:Object.keys(M).sort((x,y)=>M[y]-M[x])}}
const quen=()=>{if(!X)return '';const V=X.veh();return di0().quen.find(i=>V.some(z=>z.id===i))||''};
// ---- Bản đồ: điểm đón, điểm đến, đường đi thật hỏi máy chủ. Chưa có đường thật thì nối nét đứt, không vẽ đường đoán
const DG=new Map();let hoi='';const R=x=>+x.toFixed(5);
function duong(P){if(!(VC.srv&&VC.srv.on&&VC.srv.mo))return null;const k2=['xm','bike'].includes(X.st.veh)?'m':'o',C=P.slice(1).map((p,i)=>[P[i],p]),k=k2+JSON.stringify(C);if(DG.has(k))return DG.get(k);if(hoi===k)return null;hoi=k;
  VC.srv.mo('kmd',{c:C,v:k2,ve:1},8000).catch(()=>null).then(r=>{const Z=r&&r.ok&&Array.isArray(r.r)?r.r.map(z=>z&&z[k2]):[],ok=Z.length===C.length&&Z.every(z=>z&&Array.isArray(z[2])&&z[2].length>1);DG.set(k,ok?{p:Z.reduce((s,z)=>s+(+z[1]||0),0),L:Z.flatMap(z=>z[2])}:null);if(DG.size>30)DG.delete(DG.keys().next().value);if(!ok)setTimeout(()=>DG.delete(k),6e4);if(hoi===k)hoi='';if(b>1)ve()});return null}
function ve(){const A=[v('from'),...X.drops()],Q=A.map(X.place);if(Q.some(p=>!p))return;const P=Q.map(p=>[R(p.lat),R(p.lng)]),z=duong(P),W=Math.max(280,$('bxM').clientWidth||360),H=Math.round(W*(b===2?.6:.38)),n=A.length,d=X.km(),L=z?z.L:P,k=JSON.stringify([P,W,H,z?z.L.length:0,VC.lite()]);
  const t=d?`${String(d.d).replace('.',',')} km${z&&z.p?` · ${Math.max(1,Math.round(z.p))} phút`:''}`:'';if($('bxP').textContent!==t)$('bxP').textContent=t;if(k===cu)return;cu=k;
  $('bxN').innerHTML=VC.mapSvg(P.map((p,i)=>({p,k:i?'b':'a',t:n>2&&i?String(i):' ',title:(i?'Điểm đến':'Đón tại')+': '+A[i]})),{w:W,h:H,line:L,dash:!z,label:'Bản đồ chuyến đi'})}
// ---- Bước 3: xem lại
const ht=()=>{const s=X.st,t=s.when==='later'&&X.atTime();return [t?`Đón lúc ${VC.when(t)}`:'Đi ngay',...(s.opt.rt?['Khứ hồi']:[])]};
function tom(c){const s=X.st,A=[v('from'),...X.drops()],p=$('pay').value,dong=(i,ic,a,sub,nut)=>`<div class="bxg"><i>${ic}</i><span><b>${a}</b><small>${sub}</small></span>${nut}</div>`,doi=(i,l)=>`<button type="button" class="link" data-bx="${i}" aria-label="${l}">Đổi</button>`;
  const T=[s.rOv?'Đặt hộ':'',s.promo&&c&&!c.perr?`Mã ${s.promo}`:'',v('note')?'Có ghi chú':''].filter(Boolean),mo=tc||s.rOv||(s.promo&&c&&c.perr);
  const h=`<h2 class="st" tabindex="-1">Xem lại chuyến đi</h2><div class="bxk bxd"><ol>${A.map((a,i)=>`<li><i aria-hidden="true"></i><span><small>${i?A.length>2?'Điểm đến '+i:'Điểm đến':'Đón tại'}</small><b data-raw>${esc(a)}</b></span></li>`).join('')}</ol><button type="button" class="link" data-bx="1" aria-label="Sửa điểm đón, điểm đến">Sửa</button></div>
   <div class="bxk">${dong(2,`<svg class="ic" viewBox="0 0 56 40" aria-hidden="true">${X.icon(s.veh)}</svg>`,esc(xe().n),ht().map(x=>`<span>${esc(x)}</span>`).join(' · '),doi('2','Đổi loại xe'))}${dong(3,S(TIEN),esc(p),p==='Công nợ doanh nghiệp'?'Cộng vào hoá đơn cuối tháng':p==='Ví NVC'?'Trừ vào ví':'Trả cho tài xế',doi('tt','Đổi cách trả tiền'))}
   <button type="button" class="bxg" data-bx="tc" aria-expanded="${!!mo}"><i>${S(CONG)}</i><span><b>Thêm tuỳ chọn</b><small>${T.length?T.map(x=>`<span>${esc(x)}</span>`).join(' · '):'Mã giảm giá, ghi chú, đặt hộ'}</small></span>${S(mo?'M5 9l7 7 7-7':PHAI,18)}</button></div>`;
  B.classList.toggle('tc',!!mo);B.classList.toggle('tt',!!tt);if($('bxX')._h!==h){const f=D.activeElement&&D.activeElement.closest&&D.activeElement.closest('#bxX [data-bx]'),k=f&&f.dataset.bx;$('bxX')._h=h;$('bxX').innerHTML=h;if(k)$('bxX').querySelector(`[data-bx="${k}"]`)?.focus({preventScroll:true})}
  const g=c?fmt(c.total):'';if($('bxG2').textContent!==g)$('bxG2').textContent=g}
function gan(){const t=v('to'),f=v('from'),L=t?[]:di0().N.filter(a=>a!==f).slice(0,3),h=L.map((a,i)=>{const [n,k]=tach(a);return `<button type="button" class="bxg" data-gd="${i}" data-a="${esc(a)}"><i>${S(GIO)}</i><span data-raw><b>${esc(n)}</b>${k?`<small>${esc(k)}</small>`:''}</span>${S(PHAI,18)}</button>`}).join('');B.classList.toggle('gd',!!L.length);if($('bxGL')._h!==h){$('bxGL')._h=h;$('bxGL').innerHTML=h}}
const lop=()=>{for(const i of [1,2,3])B.classList.toggle('b'+i,la()&&b===i)};
function di(n,im){b=n;cho=0;tt=0;if(n<3)tc=0;B.classList.remove('doi');lop();cu='';X.render();if(im)return;scrollTo(0,0);const h=n===2?$('vehCard').querySelector('h2'):n===3?$('bxX').querySelector('h2'):null;if(h){h.tabIndex=-1;h.focus({preventScroll:true})}}
// Gọi sau mỗi lần tính giá (bill() trong index.html). c: giá hoặc null, ok: đủ điều kiện đặt
function rn(c,ok){if(!X)return;if(!la()){b=1;cho=0;lop();return}
  const s=X.st,g=$('go'),t=g.firstElementChild,f=v('from'),d=v('to');if(b>1&&!c&&(!f||!d||X.miss().length))b=1;
  if(b===1&&cho&&c&&X.view()==='vBook'&&!B.classList.contains('food')&&$('sheet').classList.contains('hide')){di(2);return}
  lop();$('to').placeholder='Anh/chị muốn đi đâu?';B.classList.toggle('cd',!!(f&&d));B.classList.toggle('hg',s.when==='later');
  {const z=VC.load('vc_vt',null);$('bxV').textContent=f&&z&&z.a===f?'Đón tại vị trí của anh/chị':'Đón tại'}
  D.querySelector('#mode [data-m=now]').classList.toggle('on',s.when!=='later');$('bxH').classList.toggle('on',s.when==='later');$('bxH').setAttribute('aria-pressed',s.when==='later');
  if(b===1){gan();$('goP').parentElement.classList.add('hide');if(c){g.disabled=false;t.textContent='Chọn xe'}else if(!f||!d)t.textContent=d?'Nhập điểm đón để xem giá':'Nhập điểm đến để xem giá';return}
  ve();if(b===2){if(c)t.textContent='Chọn '+xe().n.replace(/^[XÔ]/,x=>x.toLowerCase())}else tom(c)}
const bam=()=>{if(!la()||b===3||!X.km())return false;di(b+1);return true};
function init(x){X=x;
  B.insertAdjacentHTML('afterbegin',`<div id="bxM"><button type="button" id="bxB" aria-label="Quay lại bước trước">${S('M15 5l-7 7 7 7',24)}</button><div id="bxN"></div><span id="bxP" role="status"></span></div>`);
  $('addrCard').insertAdjacentHTML('afterend','<div class="card" id="bxG"><h2>Đi gần đây</h2><div id="bxGL"></div></div><div class="card" id="bxX"></div>');
  $('payCard').insertAdjacentHTML('afterend','<div id="bxT"><span><b>Tổng tiền</b><small>Giá đã chốt</small></span><strong id="bxG2"></strong></div>');
  $('myLoc').insertAdjacentHTML('afterend','<button type="button" class="link" id="bxD" aria-label="Đổi điểm đón">Đổi</button>');
  $('addStop').insertAdjacentHTML('beforebegin','<button type="button" class="addBtn" id="bxS">⇅ Đổi chiều</button>');
  $('at').insertAdjacentHTML('beforebegin','<label for="at" id="bxL" class="bxL">Ngày giờ đón</label>');
  $('rtB').insertAdjacentHTML('beforebegin','<button class="chip rideonly notow" id="bxH" type="button" aria-pressed="false">Hẹn giờ</button>');
  D.querySelector('label[for=from] .rideonly').id='bxV';
  $('bxB').onclick=()=>di(b-1);$('bxS').onclick=()=>{cho=0;$('khSwap').click()};$('bxD').onclick=()=>{B.classList.add('doi');$('from').focus();$('from').select()};
  $('bxH').onclick=()=>{if(X.st.when!=='later')X.setWhen('later',X.hen());X.render();setTimeout(()=>$('at').scrollIntoView({block:'center',behavior:'smooth'}),60)};$('mode').addEventListener('click',e=>{if(la()&&e.target.closest('[data-m=now]')&&X.st.when==='later'){X.setWhen('now');X.render()}});
  $('bxG').addEventListener('click',e=>{const a=e.target.closest('[data-a]');if(!a)return;$('to').value=a.dataset.a;$('to').dispatchEvent(new Event('input',{bubbles:true}));chon($('to'));if(!v('from'))$('from').focus()});
  $('bxX').addEventListener('click',e=>{const k=e.target.closest('[data-bx]')?.dataset.bx;if(!k)return;if(k==='tc'){tc=!B.classList.contains('tc');X.render();if(tc)$('bxX').querySelector('[data-bx=tc]').scrollIntoView({block:'start',behavior:'smooth'})}else if(k==='tt'){tt=!tt;X.render()}else di(+k)});
  D.addEventListener('click',e=>{if(b===3&&e.target.closest&&e.target.closest('#payBox [data-pv]'))setTimeout(()=>{tt=0;X.render()})},true); // bắt trước khi danh sách cách trả vẽ lại
  $('note').addEventListener('change',()=>{if(b===3)X.render()});
  B.addEventListener('input',e=>{if(e.target===$('to')&&e.isTrusted)cho=0});$('addStop').addEventListener('click',()=>{cho=0});
  addEventListener('resize',()=>{if(la()&&b>1)ve()})}
// Khách vừa chọn một địa chỉ (gợi ý, đi gần đây): điểm đến rõ rồi thì có giá là sang bước chọn xe
function chon(e){if(!la()||b!==1||e.id!=='to'||X.st.stops.length)return;cho=1;X.render()}
VC.buoc={init,rn,bam,di,chon,quen,la,b:()=>la()?b:0,
  toi(){if(la()){b=1;cho=1;X.render()}}, // đặt lại chuyến cũ: đủ địa chỉ rồi, sang chọn xe
  xong(){if(!la())return;$('note').value='';X.setWhen('now');di(1,1)}}; // đặt xong: về bước 1, không giữ giờ hẹn và ghi chú cho chuyến sau
})();
