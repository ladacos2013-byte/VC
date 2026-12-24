// NVC – app khách: Tổng quan cửa hàng (đơn, cước, tiền thu hộ, tỉ lệ giao thành công theo khu, người nhận hay từ chối) và nhắc khi nhập số từng không nhận hàng.
// Chỉ tính trên đơn của chính khách này, không dùng dữ liệu của cửa hàng khác.
(function(){if(!window.VC||VC.shop)return;
const {esc,fmt,stage,showPh,normPh,validPh}=VC,DAY=864e5;let X=null,D=30;
const mine=()=>{const u=X.me();return u?VC.ordersAll().filter(o=>o.uid===u.ph&&!VC.isRide(o)&&!o.cancel):[]};
// Từng điểm giao của đơn đã kết thúc: giao được hay không
function pts(o){if(stage(o)!==4)return [];const A=o.drops&&o.drops.length?o.drops:[o.to];
  return A.map((a,k)=>{const r=(o.rcv||[])[k]||{},bad=!!((o.nok||[])[k]||(o.ret&&!o.ret.part&&!(o.okd||[])[k]));return {a:String(a||'').split(',').pop().trim()||'Khác',n:r.n||'',p:normPh(r.p||''),bad}})}
function stat(O,days,now=Date.now()){const d0=new Date(now).setHours(0,0,0,0),T=O.filter(o=>o.t>=d0-(days-1)*DAY),P=T.flatMap(pts),A={},R={};
  for(const x of P){const a=A[x.a]=A[x.a]||{k:x.a,n:0,bad:0};a.n++;if(x.bad)a.bad++}
  for(const x of O.flatMap(pts))if(x.p){const r=R[x.p]=R[x.p]||{p:x.p,n:0,bad:0,nm:''};r.n++;r.nm=r.nm||x.n;if(x.bad)r.bad++}
  const ok=P.filter(x=>!x.bad).length;
  return {today:O.filter(o=>o.t>=d0).length,run:O.filter(o=>{const s=stage(o);return s>=-1&&s<4}).length,n:T.length,fee:T.reduce((s,o)=>s+(o.total||0),0),cod:T.filter(o=>stage(o)>=2&&!(o.ret&&!o.ret.part)).reduce((s,o)=>s+(o.cod||0),0),done:P.length,ok,rate:P.length?Math.round(ok/P.length*100):null,
    area:Object.values(A).sort((a,b)=>b.n-a.n).slice(0,8),ref:Object.values(R).filter(r=>r.bad).sort((a,b)=>b.bad-a.bad||b.n-a.n).slice(0,10)}}
const box=(t,v,s)=>`<div class="card" style="margin:0;padding:12px"><div class="mute" style="font-size:13px">${t}</div><b style="font-size:20px">${v}</b>${s?`<div class="mute" style="font-size:13px">${s}</div>`:''}</div>`;
function page(){const S=stat(mine(),D);
  return ['Tổng quan cửa hàng',`${VC.cuh?'<button class="btn2" data-go="tuan" style="width:100%;margin-bottom:14px">Báo cáo tuần</button>':''}<div class="card" style="padding:12px 16px"><div class="chips">${[7,30,90].map(n=>`<button class="chip${n===D?' on':''}" data-shd="${n}" aria-pressed="${n===D}">${n} ngày</button>`).join('')}</div></div>
   <div id="shK" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px">${box('Đơn hôm nay',S.today,`${S.run} đơn đang chạy`)}${box('Giao thành công',S.rate==null?'–':S.rate+'%',`${S.ok} / ${S.done} điểm giao`)}${box('Tiền cước',fmt(S.fee),`${S.n} đơn`)}${box('Thu hộ đã nhận',fmt(S.cod),'Tài xế ứng lúc lấy hàng')}</div>
   <div class="card" id="shA"><h2>Giao thành công theo khu</h2>${S.area.length?S.area.map(a=>{const p=Math.round((a.n-a.bad)/a.n*100);return `<div style="padding:8px 0;border-top:1px solid var(--line)"><div class="row"><span>${esc(a.k)}</span><b>${p}%</b></div><div class="mute" style="font-size:13px">${a.n-a.bad} / ${a.n} điểm giao</div></div>`}).join(''):'<p class="mute" style="margin:0">Chưa có đơn giao xong trong thời gian này.</p>'}</div>
   <div class="card" id="shR"><h2>Người nhận từng không nhận hàng</h2><p class="mute" style="margin:0 0 6px;font-size:13px">Tính trên mọi đơn của bạn, gồm cả lần không liên lạc được. Gọi xác nhận trước khi gửi tiếp.</p>${S.ref.length?S.ref.map(r=>`<div class="row" style="padding:8px 0;border-top:1px solid var(--line)"><span>${esc(r.nm||showPh(r.p))}<br><small class="mute">${esc(showPh(r.p))}</small></span><b>${r.bad} / ${r.n} lần</b></div>`).join(''):'<p class="mute" style="margin:0">Chưa có ai.</p>'}</div>${VC.cuh?VC.cuh.html():''}`]}
document.addEventListener('click',e=>{const b=e.target.closest('[data-shd]');if(b){D=+b.dataset.shd;X.rePg()}});
// Lúc đặt đơn: số người nhận từng không nhận từ 2 lần thì nhắc
document.addEventListener('input',e=>{const t=e.target;if(!X||t.dataset.k!=='p'||t.dataset.r==null)return;const w=document.getElementById('rbox'+t.dataset.r);if(!w)return;let n=w.querySelector('.shW');const p=normPh(t.value||''),bad=validPh(p)?mine().flatMap(pts).filter(x=>x.p===p&&x.bad).length:0;
  if(bad<2){if(n)n.remove();return}if(!n){n=document.createElement('div');n.className='note shW';n.setAttribute('role','status');n.style.gridColumn='1/-1';w.append(n)}n.textContent=`Số này đã ${bad} lần không nhận hàng của bạn. Gọi xác nhận trước khi gửi nhé.`});
VC.shop={init(x){X=x},page,stat,pts};
})();
