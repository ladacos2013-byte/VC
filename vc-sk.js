// NVC – đối chiếu sao kê ngân hàng (file CSV) với các khoản tài xế báo đã nộp. Trang quản lý tải khi chọn file.
// File chỉ đọc trên máy này, không gửi lên máy chủ. Dòng đã dùng để xác nhận được nhớ (x.ck) nên nhập lại cùng file không khớp hai lần.
(function(){if(!window.VC||VC.sk)return;
const {fmt,esc,when}=VC,DAY=864e5,N=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase(),A=s=>N(s).replace(/[^a-z0-9]/g,'').toUpperCase();
function rows(txt){txt=String(txt).replace(/^\ufeff/,'');const h=txt.split(/\r?\n/).slice(0,30).join('\n'),c=x=>h.split(x).length,sep=[';','\t',','].sort((a,b)=>c(b)-c(a))[0],R=[];let r=[],f='',q=false;
  for(let i=0;i<txt.length;i++){const k=txt[i];if(q){if(k==='"'){if(txt[i+1]==='"'){f+='"';i++}else q=false}else f+=k}else if(k==='"'&&!f)q=true;else if(k===sep){r.push(f);f=''}else if(k==='\n'||k==='\r'){if(k==='\r'&&txt[i+1]==='\n')i++;r.push(f);f='';if(r.some(x=>x.trim()))R.push(r);r=[]}else f+=k}
  r.push(f);if(r.some(x=>x.trim()))R.push(r);return R}
// Số tiền: "1.500.000", "1,500,000.00", "+500,000 VND". Âm là tiền ra
function amt(s){s=String(s||'').trim();const neg=/^\s*[-(]|-\s*$/.test(s);s=s.replace(/[^\d.,]/g,'').replace(/[.,]\d{1,2}$/,'').replace(/\D/g,'');const v=+s||0;return neg?-v:v}
// Ngày: 23/12/2026, 23-12-2026 08:15, 2026-12-23. Trả về mốc 0 giờ ngày đó
function day(s){let m=/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s||'');if(m)return +new Date(+m[1],m[2]-1,+m[3]);m=/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/.exec(s||'');return m?+new Date(m[3].length===2?2000+ +m[3]:+m[3],m[2]-1,+m[1]):null}
// Tìm dòng tiêu đề và cột: mỗi ngân hàng một kiểu
const COL={inn:/ghi co|tien vao|so tien co|phat sinh co|credit|^co$/,amt:/so tien|amount|gia tri/,out:/ghi no|tien ra|phat sinh no|debit|^no$/,des:/noi dung|dien giai|mo ta|description|chi tiet|details|remark/,day:/ngay|date|thoi gian/};
function parse(txt){const R=rows(txt);let hi=-1,C=null;
  for(let i=0;i<Math.min(R.length,40);i++){const H=R[i].map(x=>N(x).replace(/\s+/g,' ').trim()),f=(re,no)=>H.findIndex(x=>re.test(x)&&!(no&&no.test(x)));
    const c={inn:f(COL.inn,/so du|tai khoan/),amt:f(COL.amt,/so du/),des:f(COL.des),day:f(COL.day)};if(c.des>=0&&(c.inn>=0||c.amt>=0)){hi=i;C=c;break}}
  if(hi<0)return {err:'Không thấy cột số tiền và nội dung trong file. Tải sao kê dạng CSV từ ngân hàng, giữ nguyên dòng tiêu đề (Ngày, Ghi có hoặc Số tiền, Nội dung).'};
  const seen={},L=[];for(let i=hi+1;i<R.length;i++){const r=R[i],a=amt(r[C.inn>=0?C.inn:C.amt]),x=String(r[C.des]||'').replace(/\s+/g,' ').trim();if(!(a>0)||!x)continue;
    const t=C.day>=0?day(r[C.day]):null,b=[t||0,a,A(x)].join('|');seen[b]=(seen[b]||0)+1;L.push({n:i+1,t,a,x,ck:hash(b+'|'+seen[b])})}
  return {L,col:C}}
function hash(s){let a=5381,b=52711;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=(a*33^c)>>>0;b=(b*31+c)>>>0}return a.toString(36)+b.toString(36)}
// Khớp: nội dung có mã + số điện thoại tài xế (TX D1 0901…), đúng số tiền, ngày chuyển không lệch quá 3 ngày so với lúc tài xế báo
function match(L,D){const used=new Set(D.flatMap(d=>(d.settle||[]).map(x=>x.ck).filter(Boolean))),F=L.filter(r=>!used.has(r.ck)),old=L.length-F.length;
  const own=D.map(d=>({d,k:A('TX'+d.id+d.ph),p:A(d.ph)})),who=new Map(),near=(r,x)=>r.t==null||Math.abs(r.t+DAY/2-x.t)<=3.5*DAY;
  F.forEach(r=>{const k=A(r.x),H=own.filter(o=>k.includes(o.k)),G=H.length?H:own.filter(o=>o.p.length>=9&&k.includes(o.p));if(G.length===1)who.set(r,G[0].d.id)});
  const S=D.flatMap(d=>(d.settle||[]).filter(x=>x.a>0&&/chuyển khoản/i.test(x.how||'')).map(x=>({d,x}))).sort((a,b)=>a.x.t-b.x.t),take=(d,x)=>{const i=F.findIndex(r=>who.get(r)===d.id&&r.a===x.a&&near(r,x));return i<0?null:F.splice(i,1)[0]};
  S.filter(({x})=>x.st==='Đã xác nhận'&&!x.ck).forEach(({d,x})=>take(d,x)); // khoản đã xác nhận tay: dòng của nó không dùng lại
  const W=S.filter(({x})=>x.st==='Chờ xác nhận'),okL=[],odd=[],none=[],rest=[];
  for(const w of W){const r=take(w.d,w.x);if(r)okL.push({...w,r});else rest.push(w)}
  for(const w of rest){const r=F.find(r=>who.get(r)===w.d.id&&near(r,w.x));if(r){F.splice(F.indexOf(r),1);odd.push({...w,r,why:'Số tiền khác nhau'});continue}
    const q=F.find(r=>!who.has(r)&&r.a===w.x.a&&near(r,w.x));if(q){F.splice(F.indexOf(q),1);odd.push({...w,r:q,why:'Đúng số tiền nhưng nội dung không có mã tài xế'})}else none.push(w)}
  return {ok:okL,odd,none,un:F.filter(r=>who.has(r)).map(r=>({r,d:D.find(d=>d.id===who.get(r))})),old,n:L.length}}
let ST=null,redraw=()=>{};
async function load(f,cb){redraw=cb;let t='';try{const b=await f.arrayBuffer();t=new TextDecoder('utf-8').decode(b);if(t.includes('\ufffd'))t=new TextDecoder(/\0/.test(t)?'utf-16le':'windows-1258').decode(b)}catch(e){}
  if(/^PK/.test(t)||/\.xlsx?$/i.test(f.name))ST={err:'Đây là file Excel. Mở bằng Excel, chọn Lưu thành › CSV rồi chọn lại.'};else ST=parse(t);cb()}
const line=(r)=>`<div class="small">Sao kê dòng ${r.n}${r.t?' · '+new Date(r.t).toLocaleDateString('vi-VN'):''} · <b>${fmt(r.a)}</b> · <span>${esc(r.x.slice(0,140))}</span></div>`;
const btn=({d,x},r)=>`<div class="chips" style="margin-top:6px"><button class="btn b1 sm" data-skok="${esc(d.id)}|${esc(x.id)}|${r.ck}">Đã nhận được tiền</button></div>`;
function html(){if(!ST)return '';if(ST.err)return `<div class="err" role="alert" style="margin-top:8px">${esc(ST.err)}</div>`;const M=ST.M=match(ST.L,VC.drivers()),s=M.ok.reduce((n,x)=>n+x.x.a,0);
  return `<div id="skRes" style="margin-top:8px" role="status"><p style="margin:0 0 6px"><b>${M.n} khoản tiền vào trong sao kê</b>${M.old?` · <span class="small">${M.old} khoản đã xác nhận từ lần trước</span>`:''}</p>
   ${M.ok.length?`<div class="tk pay" style="border-left:4px solid var(--pg)"><b>✅ Khớp ${M.ok.length} khoản</b> <span class="big">${fmt(s)}</span>${M.ok.map(w=>`<div style="margin-top:6px">${esc(w.d.n)} · ${fmt(w.x.a)}</div>${line(w.r)}`).join('')}<button class="btn b1 sm" id="skAll" style="margin-top:8px">Xác nhận ${M.ok.length} khoản khớp</button></div>`:'<p class="small" style="margin:0 0 6px">Chưa có khoản nào khớp hoàn toàn.</p>'}
   ${M.odd.map(w=>`<div class="tk pay" style="border-left:4px solid #e67700"><b>⚠️ ${esc(w.d.n)} báo nộp ${fmt(w.x.a)}</b><div class="small">${w.why}</div>${line(w.r)}${w.r.a===w.x.a?btn(w,w.r):''}</div>`).join('')}
   ${M.none.map(w=>`<div class="tk pay" style="border-left:4px solid #c92a2a"><b>❌ ${esc(w.d.n)} báo nộp ${fmt(w.x.a)}</b><div class="small">Không thấy trong sao kê này. Tài xế báo lúc ${when(w.x.t)}.</div></div>`).join('')}
   ${M.un.length?`<div class="tk"><b>Tiền đã vào nhưng tài xế chưa báo (${M.un.length})</b>${M.un.map(u=>`<div style="margin-top:6px">${esc(u.d.n)}</div>${line(u.r)}<button class="btn b2 sm" data-skadd="${u.r.ck}">Ghi nhận khoản này</button>`).join('')}</div>`:''}
   <button class="btn b2 sm" id="skX" style="margin-top:8px">Đóng kết quả đối chiếu</button></div>`}
function confirm1(id,sid,ck){let ok=false;VC.setSettle(id,sid,x=>{if(x.st!=='Chờ xác nhận')return;VC.audit('Xác nhận khoản tài xế nộp',`${id} · ${fmt(x.a)}`,x.st,'Đã xác nhận','Đối chiếu sao kê');x.st='Đã xác nhận';x.ck=ck;x.done=Date.now();ok=true});return ok}
document.addEventListener('click',e=>{const b=e.target.closest('#skAll,#skX,[data-skok],[data-skadd]');if(!b||!ST)return;
  if(b.id==='skX'){ST=null;redraw();return}
  if(b.id==='skAll'){const L=ST.M.ok;if(!confirm(`Xác nhận đã nhận ${L.length} khoản, tổng ${fmt(L.reduce((n,x)=>n+x.x.a,0))}?`))return;const n=L.filter(w=>confirm1(w.d.id,w.x.id,w.r.ck)).length;VC.toast(`Đã xác nhận ${n} khoản`)}
  if(b.dataset.skok){const [id,sid,ck]=b.dataset.skok.split('|');VC.toast(confirm1(id,sid,ck)?'Đã xác nhận':'Khoản này đã xử lý rồi')}
  if(b.dataset.skadd){const u=ST.M.un.find(z=>z.r.ck===b.dataset.skadd);if(!u||!confirm(`Ghi nhận ${u.d.n} đã nộp ${fmt(u.r.a)}?`))return;VC.audit('Ghi nhận khoản tài xế nộp theo sao kê',`${u.d.id} · ${fmt(u.r.a)}`,'','Đã xác nhận',u.r.x.slice(0,100));VC.addSettle(u.d.id,{a:u.r.a,how:'Chuyển khoản',st:'Đã xác nhận',note:'Theo sao kê',ck:u.r.ck,done:Date.now()})}
  redraw()});
VC.sk={parse,match,amt,day,load,html};
})();
