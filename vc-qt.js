// NVC – trang quản lý: ghi chú nội bộ (đơn, khách, tài xế, khiếu nại), dòng thời gian đơn, câu trả lời mẫu, giao khiếu nại có hạn, gợi ý tài xế kèm lý do.
// Ghi chú nội bộ nằm riêng trên máy chủ (/api/noibo), không nằm trong đơn hay hồ sơ nên khách và tài xế không tải về được. Chưa nối máy chủ thì lưu trên máy này (vc_noibo).
(function(){if(!window.VC||VC.qt)return;
const {esc,when,toast,load,save,fmt,stage}=VC,$=i=>document.getElementById(i),now=()=>Date.now(),DAY=864e5;
const MAU=['NVC đã nhận phản ánh và đang kiểm tra với tài xế. Chúng tôi trả lời bạn trong hôm nay.','NVC xin lỗi vì đơn giao trễ. Chúng tôi đã nhắc tài xế và theo dõi thêm.','Bạn giúp NVC gửi thêm ảnh hàng và ảnh gói hàng để xử lý nhanh hơn nhé.','NVC đã liên hệ tài xế, đồ bạn để quên sẽ được trả lại. Tài xế sẽ gọi bạn để hẹn giờ.','NVC đã kiểm tra: cước tính đúng theo bảng giá lúc bạn đặt. Bạn mở chi tiết đơn để xem từng khoản.','NVC đã xử lý xong. Cảm ơn bạn đã góp ý, mong bạn tiếp tục ủng hộ.'];
let X=null,at=0,busy=false,flt='all';
const srv=()=>!!(VC.srv&&VC.srv.on),me=()=>{try{const w=JSON.parse(sessionStorage.getItem('vc_adm_who')||'null');return w?(w.id==='owner'?w.u||'chu':w.srv?w.n:w.n):'chu'}catch(e){return 'chu'}};
const staff0=()=>['chu',...((load('vc_admin',null)||{}).staff||[]).filter(x=>!x.off).map(x=>x.n)];
const loc=()=>({n:{},g:{},m:[],...load('vc_noibo',{}),staff:staff0()});
const D=()=>{if(!srv())return X=X||loc();if(!busy&&now()-at>30000&&VC.srv.atok()){busy=true;at=now();call({}).finally(()=>{busy=false})}return X||{n:{},g:{},m:[],staff:[]}};
// Chưa nối máy chủ: cùng thao tác, lưu trên máy này
function local(b){const x=loc(),t=now(),id=t.toString(36)+Math.random().toString(36).slice(2,5),s=String(b.x||'').trim().slice(0,500);
  if(b.op==='add'&&s)x.n[b.k]=[...(x.n[b.k]||[]),{id,t,by:me(),x:s}].slice(-30);
  if(b.op==='del')x.n[b.k]=(x.n[b.k]||[]).filter(e=>e.id!==b.id);
  if(b.op==='giao'){if(b.u)x.g[b.k]={u:b.u,due:t+b.ngay*DAY,by:me(),t};else delete x.g[b.k]}
  if(b.op==='mau'&&s)x.m=[...x.m,{id,by:me(),x:s}].slice(-20);
  if(b.op==='mauxoa')x.m=x.m.filter(e=>e.id!==b.id);
  save('vc_noibo',{n:x.n,g:x.g,m:x.m});return x}
async function call(b){if(!srv()){X=local(b);paint();return true}
  const r=await VC.srv.adm('noibo',b).catch(()=>null);
  if(!r||r.err){if(b.op)toast(r&&r.err==='chu'?'Chỉ người viết hoặc chủ tài khoản xoá được':'Chưa lưu được. Kiểm tra mạng rồi thử lại.');return false}
  at=now();X=r;paint();return true}
// ===== Nút ghi chú: k = o:mã đơn, u:SĐT khách, d:mã tài xế, t:mã khiếu nại =====
const cnt=k=>(D().n[k]||[]).length,lb=k=>`${k[0]==='o'?'🕘 Chi tiết':'📝 Ghi chú'}${(n=>n?` (${n})`:'')(cnt(k))}`;
const btn=k=>`<button class="btn b2 sm" data-nb="${esc(k)}">${lb(k)}</button>`;
// ===== Dòng thời gian đơn =====
function line(o){const L=[],a=(t,x,s)=>{if(t)L.push({t,x,s:s||''})};
  a(o.t,'Khách đặt đơn',fmt(o.total||0)+' · '+(o.pay||''));
  (o.ts||[]).forEach((t,i)=>{if(i&&i<=(o.s||0))a(t,VC.stepName(o,i),i===1&&o.drv?o.drv[0]:'')});
  (o.reasg||[]).forEach(e=>{const n=id=>(VC.drivers().find(d=>d.id===id)||{}).n||id;a(e.t,'Đổi tài xế',n(e.from)+' → '+n(e.to))});
  if(o.paid>1e9)a(o.paid,'Đã nhận tiền chuyển khoản');
  (o.sos||[]).forEach(e=>{a(e.t,'Báo khẩn cấp',e.x);if(e.done)a(e.done,'Đã xử lý khẩn cấp',e.note)});
  if(o.cancel)a(o.cancel.t,'Huỷ đơn',(o.cancel.by||'')+': '+(o.cancel.why||''));
  if(o.claim)a(o.claim.t,'Khách yêu cầu bồi thường',(o.claim.kind||'')+' · '+(o.claim.st||''));
  if(o.rate&&o.rate.t)a(o.rate.t,'Khách đánh giá','★'.repeat(o.rate.star||0));
  VC.tickets().filter(t=>t.oid===o.id).forEach(t=>a(t.t,'Khách gửi khiếu nại',(t.type||'')+' · '+(t.st||'')));
  const w=String(o.id).toLowerCase();load('vc_audit',[]).forEach(e=>{if(String(e.obj||'').toLowerCase().split(/[^a-z0-9_-]+/).includes(w))a(e.t,e.k,[e.who,e.a,e.x].filter(Boolean).join(' · '))});
  return L.sort((p,q)=>p.t-q.t)}
const nm=k=>{const i=k.slice(2);if(k[0]==='u'){const u=VC.users()[i];return u?u.n||i:i}if(k[0]==='d'){const d=VC.drivers().find(x=>x.id===i);return d?d.n:i}return i};
let K='';
function body(){if(K==='mau')return `<h2 id="qtH">Câu trả lời mẫu của bạn</h2><p class="hint">Mọi nhân viên dùng chung. ${MAU.length} câu có sẵn luôn hiện.</p>${D().m.map(e=>`<div class="qtN"><p data-raw>${esc(e.x)}</p><button class="btn b3 sm" data-qmx="${esc(e.id)}">Xoá</button></div>`).join('')||'<p class="small">Chưa có câu mẫu riêng.</p>'}`;
  const N=D().n[K]||[],o=K[0]==='o'?VC.ordersAll().find(x=>x.id===K.slice(2)):null,T=o?line(o):[];
  return `<h2 id="qtH">${{o:'Đơn',u:'Khách',d:'Tài xế',t:'Khiếu nại'}[K[0]]} <span data-raw>${esc(nm(K))}</span></h2>
   ${o?`<ol class="qtL">${T.map(e=>`<li><b>${esc(e.x)}</b> <span class="small">${esc(when(e.t))}</span>${e.s?`<div class="small">${esc(e.s)}</div>`:''}</li>`).join('')}</ol>`:''}
   <h3>Ghi chú nội bộ</h3><p class="hint">Chỉ nhân viên NVC thấy. Khách và tài xế không thấy.</p>
   ${N.map(e=>`<div class="qtN"><div><p data-raw>${esc(e.x)}</p><span class="small"><span data-raw>${esc(e.by)}</span> · ${esc(when(e.t))}</span></div><button class="btn b3 sm" data-qnx="${esc(e.id)}">Xoá</button></div>`).join('')||'<p class="small">Chưa có ghi chú.</p>'}`}
function open(k){K=k;let d=$('qtD');if(!d){d=document.createElement('dialog');d.id='qtD';d.setAttribute('aria-labelledby','qtH');document.body.append(d);
    d.innerHTML=`<style>#qtD{width:min(560px,94vw);max-height:88vh;overflow:auto;border:1px solid var(--line);border-radius:14px;padding:18px;background:var(--card,#fff);color:inherit}#qtD::backdrop{background:rgba(0,0,0,.45)}#qtD h3{margin:14px 0 2px;font-size:15px}.qtL{margin:10px 0;padding-left:20px}.qtL li{margin:6px 0}.qtN{display:flex;gap:10px;justify-content:space-between;align-items:start;border-top:1px solid var(--line);padding:8px 0}.qtN p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}</style><div id="qtB"></div>
     <label for="qtX" id="qtXl"></label><textarea id="qtX" maxlength="500"></textarea><div class="row" style="margin-top:8px"><button class="btn b1" id="qtS">Lưu</button><button class="btn b2" id="qtC">Đóng</button></div>`}
  $('qtX').value='';$('qtXl').textContent=k==='mau'?'Thêm câu mẫu':'Thêm ghi chú';$('qtB').innerHTML=body();if(!d.open)d.showModal();if(srv())call({})}
// Cập nhật tại chỗ (không vẽ lại cả tab để khỏi mất chữ nhân viên đang gõ)
function paint(){document.querySelectorAll('[data-nb]').forEach(b=>{b.textContent=lb(b.dataset.nb)});
  document.querySelectorAll('[data-qtg]').forEach(e=>{if(!e.contains(document.activeElement)||document.activeElement.tagName==='BUTTON')e.innerHTML=gv(e.dataset.qtg)});
  document.querySelectorAll('[data-qtm]').forEach(e=>{if(e!==document.activeElement)e.innerHTML=opts()});
  filt();const d=$('qtD');if(d&&d.open)$('qtB').innerHTML=body()}
// ===== Khiếu nại: câu mẫu, giao cho nhân viên, hạn xử lý =====
const opts=()=>`<option value="">Chọn câu để điền</option>${MAU.map((x,i)=>`<option value="s${i}">${esc(x.slice(0,70))}…</option>`).join('')}${D().m.map(e=>`<option value="m${esc(e.id)}" data-raw>${esc(e.x.slice(0,70))}</option>`).join('')}`;
const late=t=>{const g=D().g['t:'+t.id];return !!g&&t.st!=='Đã giải quyết'&&g.due<now()};
function gv(id){const t=VC.tickets().find(x=>x.id===id)||{id},g=D().g['t:'+id],i=esc(id);
  return `<div><label for="qu_${i}">Giao cho</label><select id="qu_${i}"><option value="">Chưa giao</option>${[...new Set([...(D().staff||[]),...(g?[g.u]:[])])].map(u=>`<option value="${esc(u)}" data-raw${g&&g.u===u?' selected':''}>${esc(u)}</option>`).join('')}</select></div>
   <div><label for="qd_${i}">Hạn xử lý</label><select id="qd_${i}">${[1,2,3,7].map(n=>`<option value="${n}">${n} ngày</option>`).join('')}</select></div><button class="btn b2" data-qgv="${i}">Giao việc</button>
   ${g?`<div class="small" style="grid-column:1/-1"><span class="pill ${late(t)?'bad':'ok'}">${late(t)?'Quá hạn':'Đã giao'}</span> <span data-raw>${esc(g.u)}</span> · <span>hạn ${esc(when(g.due))}</span></div>`:''}`}
const tk=(t,i)=>`<div class="grid" data-qtg="${esc(t.id)}" style="margin-top:8px;align-items:end">${gv(t.id)}</div><div style="margin-top:8px"><div><label for="qm${i}">Câu trả lời mẫu</label><select id="qm${i}" data-qtm="${i}">${opts()}</select></div><div class="chips" style="margin:8px 0"><button class="btn b2 sm" data-qmau="1">Sửa câu mẫu</button>${btn('t:'+t.id)}</div></div>`;
const show=t=>flt==='all'||(flt==='late'?late(t):(D().g['t:'+t.id]||{}).u===me()&&t.st!=='Đã giải quyết');
const bar=()=>{const T=VC.tickets(),n=f=>{const o=flt;flt=f;const r=T.filter(show).length;flt=o;return r};return [['all','Tất cả'],['me','Giao cho tôi'],['late','Quá hạn']].map(([k,x])=>`<button class="chip${flt===k?' on':''}" data-qtf="${k}" aria-pressed="${flt===k}">${x} (${n(k)})</button>`).join('')};
const tkBar=()=>{setTimeout(filt,0);return `<div class="chips" id="qtBar" style="margin-bottom:10px">${bar()}</div>`};
function filt(){const b=$('qtBar');if(!b)return;b.innerHTML=bar();const T=new Map(VC.tickets().map(t=>[t.id,t]));document.querySelectorAll('[data-qtg]').forEach(e=>{const t=T.get(e.dataset.qtg);if(t)e.closest('.tk').classList.toggle('hide',!show(t))})}
// ===== Gợi ý 3 tài xế kèm lý do: gần, đang bật, khách quen, điểm sao, chia đều cuốc =====
let CL=null,CM=null;
function ctx(O){if(CL===O)return CM;const d0=new Date().setHours(0,0,0,0),M={};for(const o of O){const id=o.dId||(o.drv&&o.drv[3]);if(!id||o.cancel)continue;const m=M[id]=M[id]||{n:0,s:0,r:0,u:{}};
    if(((o.ts||[])[1]||o.t)>=d0)m.n++;if(stage(o)===4&&o.uid)m.u[o.uid]=(m.u[o.uid]||0)+1;if(o.rate&&o.rate.star&&!VC.rateRemoved(o)){m.s+=o.rate.star;m.r++}}CL=O;return CM=M}
function sugg(o,O,n=3){const M=ctx(O),c1=v=>v.toFixed(1).replace('.',',');
  return VC.freeNear(o,O,30).filter(x=>!(x.d.blkU||[]).includes(o.uid)).map(x=>{const m=M[x.d.id]||{n:0,s:0,r:0,u:{}},q=m.u[o.uid]||0,r=m.r>=3?m.s/m.r:null;
    const p=(x.d.on?100:0)+(x.hm!=null?15:0)-(x.km==null?40:Math.min(60,x.km*4))+Math.min(q,3)*5+(r==null?0:(r-4.5)*10)-Math.min(m.n,10);
    return {...x,p,why:[x.d.on?'đang bật nhận đơn':'đang tắt nhận đơn',x.km!=null?'cách '+c1(x.km)+' km':'chưa rõ vị trí',...(x.hm!=null?['cùng đường về nhà']:[]),...(q?['đã giao '+q+' đơn cho khách này']:[]),...(r!=null?['★ '+c1(r)]:[]),'hôm nay '+m.n+' chuyến']}}).sort((a,b)=>b.p-a.p).slice(0,n)}
const whyTx=F=>F.length?`<ul class="small qtW" style="margin:6px 0 0;padding-left:18px">${F.map(x=>`<li><b data-raw>${esc(x.d.n)}</b>: ${x.why.map(w=>`<span>${esc(w)}</span>`).join(' · ')}</li>`).join('')}</ul>`:'';
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const s=b.dataset;
  if(s.nb)return open(s.nb);if(s.qmau)return open('mau');
  if(s.qtf){flt=s.qtf;return filt()}
  if(s.qgv){const u=$('qu_'+s.qgv).value;if(await call({op:'giao',k:'t:'+s.qgv,u,ngay:+$('qd_'+s.qgv).value}))toast(u?'Đã giao khiếu nại':'Đã bỏ giao');return}
  if(b.id==='qtC')return $('qtD').close();
  if(b.id==='qtS'){const x=$('qtX').value.trim();if(!x){toast('Nhập nội dung trước khi lưu');return}b.disabled=true;if(await call(K==='mau'?{op:'mau',x}:{op:'add',k:K,x})){$('qtX').value='';toast('Đã lưu')}b.disabled=false;return}
  if(s.qnx){if(confirm('Xoá ghi chú này?'))call({op:'del',k:K,id:s.qnx});return}
  if(s.qmx&&confirm('Xoá câu mẫu này?'))call({op:'mauxoa',id:s.qmx})});
document.addEventListener('change',e=>{const i=e.target.dataset.qtm,v=e.target.value;if(i==null||!v)return;const x=v[0]==='s'?MAU[+v.slice(1)]:(D().m.find(m=>m.id===v.slice(1))||{}).x,r=$('rp'+i);if(x&&r){r.value=r.value.trim()?r.value.trim()+'\n'+x:x;r.focus()}e.target.value=''});
VC.qt={btn,tk,tkBar,line,sugg,whyTx,data:D};
})();
