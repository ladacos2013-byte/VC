// NVC – trang quản lý (khi chạy với máy chủ): vân tay / Face ID cho quản trị, thiết bị đang đăng nhập, chế độ bảo trì,
// và ghi nhật ký mỗi lần tải file dữ liệu (máy chủ báo chủ khi nhân viên tải).
(()=>{const VC=window.VC;if(!VC)return;
const $=id=>document.getElementById(id),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),SV=()=>!!(VC.srv&&VC.srv.on),KU='vc_apk_u';
const b2u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const u2b=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<2?'vừa xong':m<60?m+' phút trước':m<2880?Math.round(m/60)+' giờ trước':Math.round(m/1440)+' ngày trước'};
const why=e=>e&&e.name==='NotAllowedError'?'Bạn đã huỷ hoặc quá thời gian. Thử lại.':e&&e.name==='InvalidStateError'?'Máy này đã bật vân tay rồi.':'Máy này chưa dùng được vân tay.';
async function can(){try{return !!(window.PublicKeyCredential&&window.isSecureContext&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}catch(e){return false}}
const dev=()=>VC.devName?VC.devName():'';
// ---- Vân tay: bật cho tài khoản đang đăng nhập
async function pkAdd(){if(!(await can()))return 'Máy này chưa cài vân tay hoặc Face ID.';const o=await VC.srv.adm('apkregopt',{});if(!o.ch)return 'Chưa kết nối được máy chủ, thử lại.';
  let c;try{c=await navigator.credentials.create({publicKey:{challenge:u2b(o.ch),rp:{name:'NVC Quản trị',id:location.hostname},user:{id:u2b(o.uid),name:o.u,displayName:'NVC · '+o.u},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257},{type:'public-key',alg:-8}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},
    attestation:'none',timeout:60000,excludeCredentials:(o.ex||[]).map(id=>({type:'public-key',id:u2b(id)}))}})}catch(e){return why(e)}
  const r=c.response,x=await VC.srv.adm('apkreg',{ch:o.ch,cdj:b2u(r.clientDataJSON),att:b2u(r.attestationObject),nm:dev()});
  if(!x.ok)return x.err==='pkdup'?'Máy này đã bật vân tay rồi.':'Chưa bật được, thử lại sau.';try{localStorage.setItem(KU,o.u)}catch(e){}return ''}
// ---- Vân tay: đăng nhập (màn đăng nhập quản trị). Trả {id,ar} hoặc {err}
async function pkLogin(u){const o=await VC.srv.adm('apkopt',{u});if(!o.ch)return {err:o.err==='nopk'?'Tài khoản này chưa bật vân tay trên máy chủ. Đăng nhập bằng mật khẩu.':o.err==='locked'?`Tạm khoá ${o.min||15} phút vì sai nhiều lần.`:o.code===0?'Chưa kết nối được máy chủ NVC.':'Chưa dùng được vân tay.'};
  let a;try{a=await navigator.credentials.get({publicKey:{challenge:u2b(o.ch),rpId:location.hostname,allowCredentials:o.ids.map(id=>({type:'public-key',id:u2b(id)})),userVerification:'required',timeout:60000}})}catch(e){return {err:why(e)}}
  const r=a.response,x=await VC.srv.pkLogin({ch:o.ch,id:a.id,cdj:b2u(r.clientDataJSON),ad:b2u(r.authenticatorData),sig:b2u(r.signature),dev:dev()},'apklogin');
  return x.ok?{id:x.id,ar:x.ar}:{err:x.msg||'Chưa đăng nhập được.'}}
// Nút trên màn đăng nhập (admin.html gọi sau khi vẽ ô mật khẩu): máy đã bật vân tay thì hiện nút đăng nhập nhanh
async function gateBtn(done){const G=$('gate'),pg=$('pgo');if(!G||!pg||$('apkGo')||!SV()||!(await can()))return;let u='';try{u=localStorage.getItem(KU)||''}catch(e){}if(!u)return;
  pg.insertAdjacentHTML('afterend',`<button class="btn b2" id="apkGo" style="width:100%;margin-top:8px">🔐 Đăng nhập bằng vân tay (${E(u)})</button>`);
  $('apkGo').onclick=async()=>{const b=$('apkGo');b.disabled=true;const r=await pkLogin(u);b.disabled=false;if(r.err){$('pe').textContent=r.err;return}done(r)}}
// ---- Thẻ ở tab Bảo mật
async function card(){const P=$('pSec');if(!P||!SV())return;let el=$('secSrv');if(!el){P.insertAdjacentHTML('beforeend','<div id="secSrv"></div>');el=$('secSrv')}
  const [TT,S,K,M,C]=await Promise.all([VC.srv.adm('tat',{}),VC.srv.adm('asess',{}),VC.srv.adm('apklist',{}),VC.srv.adm('maint',{}),cfgLoad()]);const ok=await can(),ST=C.staff||[];
  const L=S.list||[];
  el.innerHTML=`<div class="card" id="apkCard"><h2>👆 Đăng nhập bằng vân tay / Face ID</h2><p class="hint">Vân tay không rời máy; máy chủ chỉ giữ khoá công khai. Không còn mật khẩu để người khác đoán. Mật khẩu vẫn dùng được khi cần.</p>
    <p style="margin:0">${K.n?`Đã bật trên ${K.n} máy: ${K.list.map(x=>E(x.nm||'máy không tên')).join(', ')}.`:'Chưa bật trên máy nào.'}</p>
    <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">${ok?'<button class="btn b1 sm" id="apkAdd">Bật trên máy này</button>':'<span class="small">Máy này chưa có vân tay hoặc Face ID.</span>'}${K.n?'<button class="btn b2 sm" id="apkDel">Tắt trên mọi máy</button>':''}</div><div class="err" id="apkE"></div></div>
   <div class="card" id="sessCard"><h2>💻 Thiết bị đang đăng nhập trang quản lý (${L.length})</h2><p class="hint">Mất điện thoại hay nghi lộ mật khẩu: đăng xuất máy đó ngay, rồi đổi mật khẩu trên VPS.</p>
    <div class="scroll" tabindex="0"><table class="tbl"><thead><tr><th>Tài khoản</th><th>Máy</th><th>IP</th><th>Đăng nhập</th><th>Dùng gần nhất</th><th></th></tr></thead><tbody>
    ${L.map(x=>`<tr><td>${E(x.u)}</td><td>${E(x.dev||'Không rõ')}${x.me?' <b>(máy này)</b>':''}</td><td>${E(x.ip)}</td><td>${ago(x.t)}</td><td>${ago(x.seen)}</td><td>${x.me?'':`<button class="btn b2 sm" data-sdel="${E(x.id)}">Đăng xuất</button>`}</td></tr>`).join('')}</tbody></table></div>
    ${L.filter(x=>!x.me).length?'<button class="btn b2 sm" data-sdel="all" style="margin-top:8px">Đăng xuất mọi máy khác</button>':''}</div>
   <div class="card" id="maintCard"${M.on?' style="border:2px solid #e67700"':''}><h2>🛠️ Chế độ bảo trì</h2><p class="hint">Bật trước khi khôi phục dữ liệu hay sửa máy chủ: app khách báo đang bảo trì và tạm không nhận đơn mới. Chuyến đang chạy vẫn tiếp tục bình thường.</p>
    ${M.on?`<p style="margin:0"><b>Đang bảo trì</b> từ ${ago(M.t)}${M.msg?': '+E(M.msg):''}.</p><button class="btn b1 sm" id="mtOff" style="margin-top:8px">Tắt bảo trì, nhận đơn lại</button>`
     :`<label for="mtMsg">Lời nhắn cho khách (không bắt buộc)</label><input id="mtMsg" maxlength="200" placeholder="Ví dụ: NVC đang nâng cấp, quay lại sau 15 phút"><button class="btn b2 sm" id="mtOn" style="margin-top:8px">Bật bảo trì</button>`}</div>
   ${TT.names?`<div class="card" id="tatCard"><h2>🔌 Tắt nhanh từng tính năng</h2><p class="hint">Một phần bị lỗi thì tắt riêng phần đó, các phần khác vẫn chạy. App khách tự biết trong khoảng 2 phút; máy chủ từ chối đơn mới ngay. Đơn đã đặt không bị ảnh hưởng.</p>
    ${Object.entries(TT.names).map(([k,n])=>`<label class="row" style="gap:8px;margin:6px 0"><input type="checkbox" data-tatk="${E(k)}"${TT.off[k]?'':' checked'}> <span>${E(n)}</span>${TT.off[k]?` <span class="small" style="color:#c92a2a">Đang tắt từ ${ago(TT.off[k])}</span>`:''}</label>`).join('')}</div>`:''}
   ${C.noex?`<div class="card" id="acfgCard"><h2>⏱️ Tự khoá và quyền tải dữ liệu</h2>
    <label for="aIdle">Tự khoá trang quản lý khi không dùng</label><select id="aIdle">${[[15,'15 phút'],[30,'30 phút'],[60,'1 giờ'],[120,'2 giờ'],[0,'Không tự khoá']].map(([v,t])=>`<option value="${v}"${+C.idle===v?' selected':''}>${t}</option>`).join('')}</select>
    <p class="hint">Mở lại phải đăng nhập (bằng vân tay chỉ mất 1 giây). Áp dụng cho mọi tài khoản quản trị.</p>
    <b>Nhân viên được tải file dữ liệu (CSV, danh sách khách…)</b>${ST.length?ST.map(a=>`<label class="row" style="gap:8px;margin:6px 0"><input type="checkbox" data-exu="${E(a.u)}"${C.noex.includes(a.u)?'':' checked'}> ${E(a.u)} <span class="small">(${E(a.role)})</span></label>`).join(''):'<p class="small">Chưa có tài khoản nhân viên.</p>'}
    <p class="hint">Bỏ chọn thì người đó bấm tải sẽ bị chặn, nhật ký ghi lại và báo bạn. Chủ luôn tải được.</p></div>`:''}`;
  if(VC.sec.more)VC.sec.more(el,C,L)}
// ---- Cài đặt từ máy chủ: số phút tự khoá, có được tải dữ liệu không
let CF=null;
async function cfgLoad(){if(!SV()||!VC.srv.has('a'))return {};const r=await VC.srv.adm('acfg',{});if(r&&r.idle!=null)CF=r;return r||{}}
document.addEventListener('change',async e=>{const t=e.target,k=t.dataset&&t.dataset.tatk;if(!k)return;const off=!t.checked,n=t.parentElement.querySelector('span').textContent;
  if(off&&!confirm(`Tắt "${n}"? Khách sẽ tạm không dùng được phần này.`)){t.checked=true;return}
  const r=await VC.srv.adm('tat',{k,off});VC.toast(r.code===403?'Chỉ tài khoản chủ bật, tắt tính năng được':r.ok?(off?`Đã tắt: ${n}`:`Đã bật lại: ${n}`):'Chưa lưu được, thử lại');card()});
document.addEventListener('change',async e=>{const t=e.target;if(t.id!=='aIdle'&&!t.dataset.exu)return;
  const set=t.id==='aIdle'?{idle:+t.value}:{noex:[...document.querySelectorAll('[data-exu]')].filter(x=>!x.checked).map(x=>x.dataset.exu)};
  const r=await VC.srv.adm('acfg',{set});if(r.ok){CF={...CF,...r};VC.toast('Đã lưu')}else VC.toast('Chưa lưu được, thử lại')});
// ---- Tự khoá khi không dùng: đếm bằng đồng hồ của trình duyệt (không bị đổi giờ máy ảnh hưởng)
let last=performance.now();for(const ev of ['pointerdown','keydown','wheel','touchstart'])addEventListener(ev,()=>{last=performance.now()},{passive:true,capture:true});
const tick=()=>{if(!SV()||!VC.srv.has('a'))return;if(!CF){cfgLoad().catch(()=>{});return}const m=+CF.idle||0;if(!m||performance.now()-last<m*6e4)return;
  try{sessionStorage.removeItem('vc_adm_ok');sessionStorage.setItem('vc_adm_idle','1')}catch(e){}VC.srv.logout('a');location.reload()};setInterval(tick,2e4);
{let w=0;try{w=sessionStorage.getItem('vc_adm_idle');sessionStorage.removeItem('vc_adm_idle')}catch(e){}let n=0;const iv=w&&setInterval(()=>{const pe=$('pe');if(pe&&$('pu')){pe.textContent='Trang quản lý đã tự khoá vì lâu không dùng. Đăng nhập lại để tiếp tục.';clearInterval(iv)}else if(++n>40)clearInterval(iv)},300)}
document.addEventListener('click',async e=>{const b=e.target.closest('#apkAdd,#apkDel,[data-sdel],#mtOn,#mtOff');if(!b)return;b.disabled=true;
  if(b.id==='apkAdd'){const m=await pkAdd();if(m){$('apkE').textContent=m;b.disabled=false;return}VC.toast('Đã bật vân tay trên máy này')}
  if(b.id==='apkDel'){if(!confirm('Tắt vân tay quản trị trên mọi máy?')){b.disabled=false;return}await VC.srv.adm('apkdel',{});try{localStorage.removeItem(KU)}catch(x){}VC.toast('Đã tắt vân tay')}
  if(b.dataset.sdel){const r=await VC.srv.adm('asess',{del:b.dataset.sdel});VC.toast(r.ok?`Đã đăng xuất ${r.n} máy`:'Chưa làm được, thử lại')}
  if(b.id==='mtOn'||b.id==='mtOff'){const on=b.id==='mtOn';if(on&&!confirm('Bật bảo trì? Khách sẽ tạm không đặt được đơn mới.')){b.disabled=false;return}
    const r=await VC.srv.adm('maint',{on,msg:on?($('mtMsg').value||''):''});VC.toast(r.code===403?'Chỉ tài khoản chủ bật, tắt bảo trì được':on?'Đã bật bảo trì':'Đã tắt bảo trì, khách đặt đơn lại được')}
  card()});
// ---- Nhật ký tải dữ liệu: mọi file trang quản lý tải về (trừ bản sao lưu, máy chủ đã ghi riêng)
const ck=HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click=function(){try{const n=this.download;if(n&&SV()&&VC.srv.has('a')&&!/^nvc-\d{4}-\d\d-\d\d\.db|^nvc-ma-du-phong\.txt$/.test(n)){VC.srv.adm('exlog',{what:n}).catch(()=>{});
  if(CF&&CF.ex===false){VC.toast('Bạn chưa được chủ cho phép tải file dữ liệu. Nhờ tài khoản chủ bật ở tab Bảo mật.',5000);return}}}catch(e){}return ck.apply(this,arguments)};
VC.sec={card,gateBtn,pkLogin,tick};
})();
