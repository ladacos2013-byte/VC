// NVC – trang quản lý: che số khách trên màn hình nhân viên (bấm mới hiện, có ghi nhật ký) và mở tính năng cho một nhóm khách trước.
(function(){const VC=window.VC;if(!VC||VC.ng)return;
const $=id=>document.getElementById(id),E=VC.esc,SV=()=>!!(VC.srv&&VC.srv.on),who=()=>{try{return JSON.parse(sessionStorage.getItem('vc_adm_who')||'null')}catch(e){return null}};
let bat=true,DP=null,dpT=0;const MO=new Map(),TM=new Map(); // MO: số đã bấm xem (số tạm hoặc số thật → số thật), TM: số tự gõ để tìm → số tạm
const nv=()=>{const w=who();return !!(sessionStorage.getItem('vc_adm_ok')&&w&&(w.srv?w.role!=='chu'&&w.role!=='owner':w.id!=='owner'))},on=()=>bat&&nv();
// Máy chủ chỉ gửi số tạm 19 chữ số: 4 số đầu, 12 số mã, 3 số cuối. Số thật chỉ về máy khi bấm xem
const RA=/(?<!\d)0\d{18}(?!\d)/g,RE=/(?<!\d)0\d{18}(?!\d)|(?<![\d.,])0[2-9]\d{2}([ .]?)\d{3}\1\d{3}(?![\d]|[.,]\d)/g,n9=s=>s.replace(/\D/g,''),che=p=>p.slice(0,4)+'•••'+p.slice(-3);
const tx=p=>{if(!DP||Date.now()-dpT>5e3){DP=new Set(VC.drivers().map(d=>d.ph));dpT=Date.now()}return DP.has(p)};
const luu=(p,r)=>{MO.set(p,r);MO.set(r,r)};
const SKIP='script,style,input,textarea,select,.xso,[data-xsok]';
function nut(p){const b=document.createElement('span');b.className='xso';b.dataset.xs=p;b.setAttribute('role','button');b.tabIndex=0;b.setAttribute('aria-label','Hiện số khách '+che(p)+', có ghi nhật ký');b.style.cssText='cursor:pointer;text-decoration:underline dotted;white-space:nowrap';b.textContent=che(p)+' 👁';return b}
function text(t){const el=t.parentElement,s=t.nodeValue;if(!el||s.length<10||el.closest(SKIP))return;RE.lastIndex=0;let m,i=0,f=null;const tr=el.closest('button,option,a');
  while((m=RE.exec(s))){const p=n9(m[0]);const r=MO.get(p);if(r===p||tx(p))continue;f=f||document.createDocumentFragment();f.append(s.slice(i,m.index),r?VC.showPh(r):tr?che(p):nut(p));i=m.index+m[0].length}
  if(f){f.append(s.slice(i));t.replaceWith(f)}}
function quet(r){if(r.nodeType===3)return text(r);if(r.nodeType!==1||r.matches(SKIP))return;const w=document.createTreeWalker(r,NodeFilter.SHOW_TEXT),L=[];while(w.nextNode())if(w.currentNode.nodeValue.length>9)L.push(w.currentNode);L.forEach(text)}
const ob=new MutationObserver(M=>{if(!on())return;for(const m of M)if(m.type==='characterData')text(m.target);else for(const n of m.addedNodes)if(n.isConnected)quet(n)});
const moc=()=>{const P=document.querySelector('main')||document.body;ob.observe(document.body,{childList:true,subtree:true,characterData:true});if(on())quet(P)};
const muc=()=>{const b=document.querySelector('#tabs button.on');return b?b.textContent.replace(/[\d<>]/g,'').trim().slice(0,20):''};
async function ghi(p){if(!SV()){const u=VC.users()[p];VC.audit('Xem số khách',`${u?u.n:'Người ngoài'} · ${che(p)}`,'','','Mục '+muc());return p}const r=await VC.srv.adm('xso',{p,w:muc()}).catch(()=>null);return r&&r.ok&&(r.p||p)}
async function hien(b){const p=b.dataset.xs;let r=MO.get(p);if(!r&&!(r=await ghi(p))){VC.toast('Cần có mạng để xem số khách. Kiểm tra mạng rồi thử lại.');return}luu(p,r);document.querySelectorAll(`.xso[data-xs="${p}"]`).forEach(x=>{const s=document.createElement('span');s.dataset.xsok='1';s.textContent=VC.showPh(r);x.replaceWith(s)})}
document.addEventListener('click',e=>{const b=e.target.closest('.xso');if(b){e.preventDefault();e.stopPropagation();hien(b);return}
  const a=e.target.closest('a[href^="tel:"],a[href^="sms:"],a[href*="zalo.me/"]');if(a&&nv()){const h=a.getAttribute('href'),p=(h.match(RA)||[])[0];
    if(p){e.preventDefault();e.stopPropagation();const di=r=>{const u=h.replace(p,r);if(/^(tel|sms):/.test(h))location.href=u;else open(u,'_blank','noopener')};if(MO.has(p))di(MO.get(p));else ghi(p).then(r=>{if(!r){VC.toast('Cần có mạng để xem số khách. Kiểm tra mạng rồi thử lại.');return}luu(p,r);di(r)});return}
    const t=n9(h).slice(-10);if(on()&&/^0\d{9}$/.test(t)&&!MO.has(t)&&!tx(t)){MO.set(t,t);ghi(t)}}},true);
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList&&e.target.classList.contains('xso')){e.preventDefault();hien(e.target)}});
moc();
// Hộp hỏi, tệp tải về, trang in: số tạm hiện thành số đã che
const sach=s=>typeof s==='string'?s.replace(RA,p=>MO.has(p)?VC.showPh(MO.get(p)):che(p)):s,mk=()=>SV()&&!!VC.srv.mk;
for(const k of ['confirm','prompt','alert']){const f=window[k].bind(window);window[k]=(m,...a)=>f(sach(m),...a)}
// goc: bản có số tạm, chỉ dùng khi xin tệp đủ số (vc-xt.js)
const B0=window.Blob;window.Blob=class extends B0{constructor(L,o){const c=mk()&&Array.isArray(L),M=c?L.map(sach):L;super(M,o);if(c&&L.every(s=>typeof s==='string')&&M.some((s,i)=>s!==L[i]))this.goc=L.join('')}};
// Gõ đủ 10 số để tìm: hỏi máy chủ số tạm tương ứng rồi tìm lại
const q=s=>TM.get(String(s).replace(/[ .]/g,''))||s;
document.addEventListener('input',async e=>{const t=e.target,p=/^(oq|qs|lgQ)$/.test(t.id)&&mk()&&t.value.replace(/[ .]/g,'');if(!p||!VC.validPh(p)||TM.has(p))return;const r=await VC.srv.adm('xso',{op:'tim',p}).catch(()=>null);if(r&&r.a){TM.set(p,r.a);const x=$(t.id);if(x&&x.value.replace(/[ .]/g,'')===p)x.dispatchEvent(new Event('input',{bubbles:true}))}});
// Số đầy đủ còn lại trong nhật ký, thông báo cũ trên máy này: che luôn
function xoaSo(){for(const k of ['vc_audit','vc_adm_inbox']){const v=localStorage.getItem(k);if(v)localStorage.setItem(k,v.replace(RE,m=>che(n9(m))))}}
// Chủ tắt việc che ở tab Bảo mật: hiện lại đủ số
async function cfg(){if(!SV()||!nv())return;const r=await VC.srv.adm('acfg',{}).catch(()=>null);if(r&&r.xs===false){bat=false;document.querySelectorAll('.xso').forEach(x=>x.replaceWith(VC.showPh(x.dataset.xs)))}}
addEventListener('load',cfg);
// ---- Tab Bảo mật của chủ
const m0=VC.sec&&VC.sec.more;if(VC.sec)VC.sec.more=async(el,C,L)=>{if(m0)m0(el,C,L);if(C.xso==null)return;const [T,X]=await Promise.all([VC.srv.adm('tat',{}),VC.srv.adm('xso',{op:'xem'})]),c=$('tatCard');
  if(c&&T.nh&&!$('ngD')){const N=Object.entries(T.names).filter(([k])=>k!=='reg'),k0=Object.keys(T.nh.pc).length;
    c.insertAdjacentHTML('beforeend',`<details id="ngD" style="margin-top:10px"${k0?' open':''}><summary><b>Mở thử cho một nhóm khách trước</b></summary><p class="hint">Tính năng mới hoặc vừa sửa: mở cho vài phần trăm khách, chạy ổn thì tăng dần. Khách đã được dùng thì không bị mất khi bạn tăng số.</p>
     ${N.map(([k,n])=>`<label class="row" style="gap:8px;margin:6px 0;justify-content:space-between"><span>${E(n)}</span><select data-ngk="${E(k)}" style="max-width:190px">${[[100,'Mọi khách'],[50,'50% khách'],[25,'25% khách'],[10,'10% khách'],[5,'5% khách'],[0,'Chỉ số thử']].map(([v,t])=>`<option value="${v}"${(T.nh.pc[k]??100)===v?' selected':''}>${t}</option>`).join('')}</select></label>`).join('')}
     <label for="ngP">Số thử, luôn dùng được (mỗi dòng một số)</label><textarea id="ngP" rows="3" maxlength="800" inputmode="tel">${E(T.nh.ph.map(VC.showPh).join('\n'))}</textarea><button class="btn b2 sm" id="ngS" style="margin-top:8px">Lưu số thử</button></details>`)}
  if(!$('xsoCard')&&X&&X.L){const D=Object.keys(X.L).sort().reverse(),S={},d7=D.filter(d=>d>=VC.dKey(Date.now()-6*864e5));for(const d of D)for(const [u,n] of Object.entries(X.L[d])){const z=S[u]=S[u]||[0,0,0];z[2]+=n;if(d7.includes(d))z[1]+=n;if(d===VC.dKey(Date.now()))z[0]+=n}
    const R=Object.entries(S).sort((a,b)=>b[1][2]-a[1][2]);el.insertAdjacentHTML('beforeend',`<div class="card" id="xsoCard"><h2>👁 Ai xem số khách</h2><label class="row" style="gap:8px"><input type="checkbox" id="xsoOn"${C.xso?' checked':''}> <span>Che số khách trên màn hình nhân viên, bấm mới hiện</span></label>
     <p class="hint">Máy của nhân viên không nhận số thật cho tới khi bấm xem. Mỗi lần bấm được ghi vào Nhật ký. Quá 100 khách một ngày thì báo bạn. Số tài xế không che. Bạn (tài khoản chủ) luôn thấy đủ số.</p>${R.length?`<div class="scroll" tabindex="0"><table class="tbl"><thead><tr><th>Tài khoản</th><th class="r">Hôm nay</th><th class="r">7 ngày</th><th class="r">30 ngày</th></tr></thead><tbody>${R.map(([u,z])=>`<tr><td data-raw>${E(u)}</td>${z.map(n=>`<td class="r">${n}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'<p class="small" style="margin:0">Chưa nhân viên nào bấm xem trong 30 ngày.</p>'}</div>`)}};
document.addEventListener('change',async e=>{const t=e.target;if(t.id==='xsoOn'){const r=await VC.srv.adm('acfg',{set:{xso:t.checked}});if(!r.ok)t.checked=!t.checked;VC.toast(r.ok?'Đã lưu. Máy của nhân viên tự tải lại dữ liệu trong vài giây.':'Chưa lưu được, thử lại')}
  else if(t.dataset&&t.dataset.ngk){const r=await VC.srv.adm('tat',{op:'nhom',k:t.dataset.ngk,pc:+t.value});VC.toast(r.ok?'Đã lưu. App khách tự biết trong khoảng 2 phút.':r.code===403?'Chỉ tài khoản chủ bật, tắt tính năng được':'Chưa lưu được, thử lại')}});
document.addEventListener('click',async e=>{if(e.target.id!=='ngS')return;const P=$('ngP').value.split(/[\n,;]+/).map(s=>s.trim()).filter(Boolean),r=await VC.srv.adm('tat',{op:'thu',ph:P});if(!r.ok){VC.toast('Chưa lưu được, thử lại');return}$('ngP').value=r.ph.map(VC.showPh).join('\n');VC.toast(r.ph.length<P.length?`Đã lưu ${r.ph.length} số. Bỏ qua số sai hoặc trùng.`:`Đã lưu ${r.ph.length} số thử`)});
VC.ng={che,quet,on,q,xoaSo};
})();
