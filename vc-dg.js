// NVC – đường thật và gợi ý địa chỉ cho app khách, hỏi máy chủ NVC (/api/kmd, /api/tim; server/nvc-vm.js, nvc-bd.js). Không có máy chủ thì app chạy như cũ.
// 1. Km theo đường thật: chỉ dùng tính cước khi bảng giá bật duong.tinhGia. Máy chủ hỏi VIETMAP, dự phòng là bản đồ của NVC; cả hai không được thì dùng công thức cũ. Km và giá chốt lúc đặt, tài xế đi đường khác không đổi.
// 2. Gõ địa chỉ thì hiện gợi ý, chọn là dùng luôn vị trí đó. Gõ tay không chọn thì vc-td.js tự tìm bằng ra().
(function(){const VC=window.VC;if(!VC||VC.dg)return;
if(window.VCEN)Object.assign(VCEN.D,{'Đang tính đường…':'Measuring the route…','Gợi ý địa chỉ':'Address suggestions','Dữ liệu bản đồ © OpenStreetMap, Overture Maps':'Map data © OpenStreetMap, Overture Maps','Dữ liệu bản đồ © VIETMAP':'Map data © VIETMAP'});
const esc=VC.esc,srv=()=>VC.srv&&VC.srv.on&&VC.srv.mo,cfg=()=>(VC.custCfg&&VC.custCfg())||{};let X=null,$=null;
// ---- Km đường thật
const KHO=new Map(),MISS=new Map(),bat=()=>!!srv()&&+((cfg().duong||{}).tinhGia)===1;
const R5=v=>+(+v).toFixed(5),ma=(a,b)=>[a.lat,a.lng,b.lat,b.lng].map(R5).join();
const lay=(a,b)=>{const z=KHO.get(ma(a,b));if(z&&z.h&&z.h<Date.now()){KHO.delete(ma(a,b));return undefined}return z};
let cho=0;async function hoi(L){L=L.filter(([a,b])=>lay(a,b)===undefined);for(let i=0;i<L.length;i+=60){const P=L.slice(i,i+60);cho++;let r=null;try{r=await VC.srv.mo('kmd',{gia:1,c:P.map(([a,b])=>[[R5(a.lat),R5(a.lng)],[R5(b.lat),R5(b.lng)]])},P.length>12?30000:8000)}catch(e){}cho--;
    const ok=r&&r.ok&&Array.isArray(r.r);P.forEach(([a,b],j)=>KHO.set(ma(a,b),ok?{r:r.r[j]}:{r:null,h:Date.now()+6e4}))}if(KHO.size>600)for(const k of [...KHO.keys()].slice(0,300))KHO.delete(k)}
// Km giữa hai điểm để tính cước, hoặc 0 (dùng công thức cũ). Cặp chưa hỏi thì ghi lại cho doi()
function km(a,b,v){if(v==='-'||!bat())return 0;const z=lay(a,b);if(!z){MISS.set(ma(a,b),[a,b]);return 0}const x=z.r&&z.r[v==='bike'||v==='xm'?'m':'o'];return x?x[0]:0}
// Phút chạy theo đường thật của cặp điểm đã có km, hoặc 0
function phut(a,b,v){const z=bat()&&lay(a,b),x=z&&z.r&&z.r[v==='bike'||v==='xm'?'m':'o'];return x&&x[1]>0?x[1]:0}
// Vừa tính xong mà còn cặp chưa biết đường: đi hỏi rồi gọi lại cb. Trả về true là phải chờ
function doi(cb){if(!MISS.size)return false;const L=[...MISS.values()];MISS.clear();if(!bat())return false;hoi(L).then(cb);return true}
// Lộ trình đang đặt (ve: có tính chiều về): chưa có km đường thật thì chờ, tối đa 8 giây
let dangK='';function choP(P,ve){MISS.clear();if(!bat())return false;const L=P.slice(1).map((p,i)=>[P[i],p]);if(ve)L.push([P[P.length-1],P[0]]);const T=L.filter(([a,b])=>!lay(a,b));if(!T.length)return false;
  const k=T.map(([a,b])=>ma(a,b)).join('|');if(k!==dangK){dangK=k;hoi(T).then(()=>{if(dangK===k)dangK='';X&&X.render()})}return true}

// ---- Gợi ý địa chỉ
const N=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9/]+/g,' ').trim();
const TAM={};let el=null,box=null,rows=[],idx=-1,seq=0,tm=0,tat=0,chon=0; // TAM: tâm bản đồ cho địa chỉ chưa biết chắc
const O=e=>e&&e.matches&&(e.matches('input[list=places]')||e.dataset&&e.dataset.dg);
function dong(){clearTimeout(tm);seq++;cat()}
function cat(){if(box)box.remove();if(el){el.setAttribute('aria-expanded','false');el.removeAttribute('aria-activedescendant')}box=null;rows=[];idx=-1}
function mo(e){if(!srv()||tat>Date.now()){if(e.dataset.dg){e.setAttribute('list','places');delete e.dataset.dg;for(const a of ['role','aria-autocomplete','aria-expanded','aria-controls'])e.removeAttribute(a)}return}
  if(!e.dataset.dg){e.dataset.dg=1;e.removeAttribute('list');for(const [k,v] of Object.entries({role:'combobox','aria-autocomplete':'list','aria-expanded':'false','aria-controls':'dgL'}))e.setAttribute(k,v)}if(el!==e)dong();el=e;X.goiY();if(!e.value.trim())ve(cua(''),0)}
// Địa chỉ của khách (đơn cũ, đã lưu) và địa điểm quen thuộc, tìm không cần dấu. Chưa gõ gì thì chỉ hiện địa chỉ của khách
function cua(q){const L=[...((document.getElementById('places')||{}).options||[])].map(o=>o.value),n=X.quen();if(!q)return L.slice(0,Math.min(5,Math.max(0,L.length-n))).map(a=>({t:a}));const W=N(q).split(' ');return L.filter(a=>{const t=' '+N(a);return W.every(w=>t.includes(' '+w))}).slice(0,3).map(a=>({t:a}))}
function ve(L,may){rows=L;idx=-1;if(!el||!L.length||!el.isConnected){cat();return}
  if(!box||!box.isConnected){box=document.createElement('div');box.className='dgb';(el.closest('.inrow')||el).insertAdjacentElement('afterend',box)}
  box.innerHTML=`<ul id="dgL" role="listbox" aria-label="Gợi ý địa chỉ">${L.map((r,i)=>`<li role="option" id="dg${i}" data-i="${i}" aria-selected="false"><span aria-hidden="true">${r.may?'📍':'🕘'}</span><span data-raw><b>${esc(r.n||r.t)}</b>${r.k?`<small>${esc(r.k)}</small>`:''}</span></li>`).join('')}</ul>${may?`<small class="dgc">Dữ liệu bản đồ © ${may==='v'?'VIETMAP':'OpenStreetMap, Overture Maps'}</small>`:''}`;
  el.setAttribute('aria-expanded','true')}
function sang(i){const L=box?box.querySelectorAll('li'):[];if(!L.length)return;idx=(i+L.length)%L.length;L.forEach((x,j)=>x.setAttribute('aria-selected',j===idx));el.setAttribute('aria-activedescendant','dg'+idx);L[idx].scrollIntoView({block:'nearest'})}
function go(){const q=el.value.trim(),e=el;clearTimeout(tm);const s=++seq;if(/^📍/.test(q)||q.length<2){ve(q?[]:cua(''),0);return}const A=cua(q).filter(x=>x.t!==q);ve(A,0);
  tm=setTimeout(async()=>{const f=X.place($('from').value),r=await VC.srv.mo('tim',{q,...(f?{p:[f.lat,f.lng]}:{})},5000);if(s!==seq||el!==e||document.activeElement!==e)return;
    if(!r.ok){if(r.code===404||r.code===503)tat=Date.now()+3e5;return}const co=new Set(A.map(a=>N(a.t).split(' ').slice(0,4).join(' '))),B=(r.r||[]).map(x=>({...x,t:x.n+(x.k?', '+x.k:''),may:1}));if(B[0]&&B[0].p)TAM[X.aK(q)]=B[0].p;
    ve([...A,...B.filter(x=>!co.has(N(x.t).split(' ').slice(0,4).join(' ')))].filter(x=>x.t!==q).slice(0,7),B.length&&(r.s||1))},300)}
async function lua(i){const r=rows[i],e=el;if(!r||!e)return;dong();el=e;
  if(r.r){const s=seq;chon=1;e.value=r.t;chon=0;const z=await VC.srv.mo('tim',{ref:r.r},5000).catch(()=>({}));if(s!==seq||e.value!==r.t||!e.isConnected)return;if(z.ok)r.p=z.p;else r.g='d'} // VIETMAP: chọn rồi mới hỏi chỗ ghim
  if(r.may&&r.p){if(r.g!=='d')X.pinSet(r.t,r.p);else TAM[X.aK(r.t)]=r.p}
  chon=1;e.value=r.t;e.dispatchEvent(new Event('input',{bubbles:true}));chon=0;if(VC.buoc)VC.buoc.chon(e);if(r.may&&!X.place(r.t))e.blur()}
// Địa chỉ gõ tay → {t: địa chỉ tìm được, p} hoặc null. Phải khớp đủ số nhà và tên đường khách gõ; chỉ biết tên phố dài thì không nhận
async function ra(a){const f=X.place($('from').value),q=a.trim(),r=await VC.srv.mo('tim',{q,...(f?{p:[f.lat,f.lng]}:{})},5000),W=N(q.split(',')[0]).split(' ').filter(w=>!/^(so|duong|pho)$/.test(w)),x=r.ok&&(r.r||[]).find(x=>{const T=N(x.n+' '+(x.k||'')).split(' ');return x.g!=='d'&&W.length>1&&W.every(w=>T.includes(w))});if(!x)return null;
  const p=x.r?(await VC.srv.mo('tim',{ref:x.r},5000)).p:x.p;return p?{t:x.n+(x.k?', '+x.k:''),p}:null}
// Địa chỉ của một toạ độ (chỗ đang đứng, chỗ vừa ghim); '' khi không hỏi được
const dc=async p=>{if(!srv())return '';const r=await VC.srv.mo('tim',{o:p},5000).catch(()=>0);return r&&r.ok&&r.a||''};
document.addEventListener('focusin',e=>{if(!X)return;if(O(e.target))mo(e.target);else if(box&&!box.contains(e.target))dong()});
document.addEventListener('focusout',e=>{if(box&&e.target===el)dong()});
document.addEventListener('input',e=>{if(X&&!chon&&e.target.dataset&&e.target.dataset.dg&&srv()){if(el!==e.target)mo(e.target);if(el)go()}});
document.addEventListener('mousedown',e=>{if(box&&box.contains(e.target))e.preventDefault()}); // bấm vào gợi ý không làm ô địa chỉ mất con trỏ
document.addEventListener('click',e=>{const l=box&&e.target.closest&&e.target.closest('.dgb li');if(l)lua(+l.dataset.i)});
document.addEventListener('keydown',e=>{if(!box||e.target!==el)return;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();sang(idx+(e.key==='ArrowDown'?1:idx<0?0:-1))}else if(e.key==='Enter'&&idx>=0){e.preventDefault();e.stopPropagation();lua(idx)}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();const x=el;dong();el=x}},true);
const st=document.createElement('style');st.textContent='.dgb{margin:6px 0 2px;border:1px solid var(--line);border-radius:12px;background:var(--card);overflow:hidden}.dgb ul{list-style:none;margin:0;padding:0;max-height:320px;overflow:auto}.dgb li{display:flex;gap:10px;align-items:center;min-height:48px;padding:6px 12px;cursor:pointer;border-bottom:1px solid var(--line);font-size:15px;line-height:1.3}.dgb li b{font-weight:600}.dgb li small{display:block;color:var(--mute);font-size:13px}.dgb li[aria-selected=true],.dgb li:hover{background:var(--brand2)}.dgc{display:block;padding:6px 12px;color:var(--mute);font-size:12px}';document.head.appendChild(st);
VC.dg={phut,init(x){X=x;$=x.$;const a=document.activeElement;if(O(a))mo(a);X.render()},km,cho:choP,doi,on:bat,dang:()=>!!dangK,dc,ra,tam:a=>TAM[X&&X.aK(a)]||null,dong}})();
