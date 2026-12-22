// App tài xế: đăng nhập bằng vân tay / Face ID của điện thoại (passkey, chuẩn WebAuthn).
// Vân tay không rời điện thoại; máy chủ chỉ giữ khoá công khai (server/nvc-pk.js). Bản chạy thử (chưa có máy chủ): lưu mã khoá trên máy này.
(()=>{const VC=window.VC;if(!VC)return;
const $=id=>document.getElementById(id),K='vc_pk_ph',KD='vc_pk_demo',SV=()=>!!(VC.srv&&VC.srv.on);
const b2u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const u2b=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));
const rnd=()=>b2u(crypto.getRandomValues(new Uint8Array(32)));
const ls=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k));if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}};
let okDev=null,cur=null;
async function can(){if(okDev!==null)return okDev;try{okDev=!!(window.PublicKeyCredential&&window.isSecureContext&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}catch(e){okDev=false}return okDev}
const why=e=>e&&e.name==='NotAllowedError'?'Bạn đã huỷ hoặc quá thời gian. Thử lại.':e&&e.name==='InvalidStateError'?'Máy này đã bật vân tay rồi.':'Máy này chưa dùng được vân tay. Đăng nhập bằng mã.';
// Bật vân tay cho tài xế đang đăng nhập. Trả '' nếu xong, hoặc câu báo lỗi.
async function add(d){if(!d)return 'Chưa đăng nhập.';if(!(await can()))return 'Điện thoại này chưa cài vân tay hoặc Face ID.';
  let o;if(SV()){o=await VC.srv.pk('pkregopt',{});if(!o.ch)return o.code===0?'Chưa kết nối được NVC, thử lại sau.':'Đăng nhập lại rồi thử.'}
  else o={ch:rnd(),ex:(ls(KD)||[]).filter(x=>x.id===d.id).map(x=>x.k)};
  let c;try{c=await navigator.credentials.create({publicKey:{challenge:u2b(o.ch),rp:{name:'NVC Tài xế',id:location.hostname},
    user:{id:new TextEncoder().encode(d.id),name:d.ph,displayName:d.n||d.ph},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257},{type:'public-key',alg:-8}],
    authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},attestation:'none',timeout:60000,
    excludeCredentials:(o.ex||[]).map(id=>({type:'public-key',id:u2b(id)}))}})}catch(e){return why(e)}
  if(SV()){const r=c.response,x=await VC.srv.pk('pkreg',{ch:o.ch,cdj:b2u(r.clientDataJSON),att:b2u(r.attestationObject),nm:VC.devName?VC.devName():''});if(!x.ok)return x.err==='pkdup'?'Máy này đã bật vân tay rồi.':'Chưa bật được, thử lại sau.'}
  else ls(KD,[...(ls(KD)||[]).filter(x=>x.id!==d.id),{id:d.id,ph:d.ph,k:c.id}]);
  ls(K,d.ph);return ''}
// Đăng nhập bằng vân tay: trả {id} hoặc {err}
async function login(ph){let o,L;
  if(SV()){o=await VC.srv.pk('pkopt',{ph});if(!o.ch)return {err:o.err==='nopk'?'Máy chủ chưa có vân tay của số này. Đăng nhập bằng mã rồi bật lại ở tab Tôi.':o.err==='phlock'?'Số này tạm khoá 1 giờ vì nhập sai mã nhiều lần.':o.code===0?'Chưa kết nối được NVC.':'Chưa dùng được vân tay, đăng nhập bằng mã.'};L=o.ids}
  else{const x=(ls(KD)||[]).find(y=>y.ph===ph);if(!x)return {err:'Máy này chưa bật vân tay cho số này.'};o={ch:rnd()};L=[x.k]}
  let a;try{a=await navigator.credentials.get({publicKey:{challenge:u2b(o.ch),rpId:location.hostname,allowCredentials:L.map(id=>({type:'public-key',id:u2b(id)})),userVerification:'required',timeout:60000}})}catch(e){return {err:why(e)}}
  if(SV()){const r=a.response,x=await VC.srv.pkLogin({ch:o.ch,id:a.id,cdj:b2u(r.clientDataJSON),ad:b2u(r.authenticatorData),sig:b2u(r.signature)});return x.ok?{id:x.id}:{err:x.msg||'Chưa đăng nhập được.'}}
  const d=VC.drivers().find(y=>y.ph===ph);if(!d)return {err:'Số này chưa đăng ký làm tài xế NVC.'};if(d.pend)return {err:'Hồ sơ đang chờ NVC duyệt.'};if(d.lock)return {err:'Tài khoản tài xế đang bị khoá. Liên hệ NVC.'};return {id:d.id}}
// Màn đăng nhập: máy đã bật vân tay thì hiện nút đăng nhập nhanh, điền sẵn số
async function mount(done){const ph=ls(K);if(!ph||!$('go')||!(await can())||$('vtGo'))return;const inp=$('ph');if(inp&&!inp.value)inp.value=VC.showPh(ph);
  $('go').insertAdjacentHTML('beforebegin','<button class="btn1" id="vtGo" style="margin-top:12px">👆 Đăng nhập bằng vân tay / Face ID</button>');$('go').className='btn2';$('go').style.width='100%';$('go').style.marginTop='8px';
  $('vtGo').onclick=async()=>{const b=$('vtGo'),p=VC.normPh(inp.value)||ph;b.disabled=true;const r=await login(VC.validPh(p)?p:ph);if(!$('vtGo'))return;b.disabled=false;
    if(r.err){$('er').textContent=r.err;return}ls(K,VC.validPh(p)?p:ph);done(r.id)}}
// Sau khi đăng nhập bằng mã: mời bật vân tay một lần
async function offer(d){if(!d||ls(K)===d.ph||ls('vc_pk_no')||!(await can())||$('vtAsk'))return;
  const el=document.createElement('div');el.id='vtAsk';el.className='nbn';el.setAttribute('role','dialog');el.style.setProperty('--nc','#0b3a63');
  el.innerHTML='<span class="ni" aria-hidden="true">👆</span><div style="flex:1;min-width:0"><b>Lần sau đăng nhập bằng vân tay?</b><span>Không cần chờ mã. Vân tay chỉ nằm trên điện thoại của bạn.</span><div class="nba"><button class="btn2" id="vtNo">Để sau</button><button class="btn1" id="vtYes">Bật ngay</button></div></div>';
  document.body.append(el);
  $('vtNo').onclick=()=>{ls('vc_pk_no',1);el.remove()};
  $('vtYes').onclick=async()=>{const e=await add(d);el.remove();VC.toast(e||'Đã bật đăng nhập bằng vân tay');refresh()}}
// Thẻ trong tab Tôi
function card(d){cur=d;if(!d||!('PublicKeyCredential' in window))return '';const on=ls(K)===d.ph;
  setTimeout(refresh,0);
  return `<div class="card" id="vtCard"><h2 style="margin:0 0 6px">👆 Đăng nhập bằng vân tay</h2><p class="mute" style="margin:0 0 8px;font-size:14px" id="vtSt">${on?'Đã bật trên máy này. Lần sau bấm “Đăng nhập bằng vân tay / Face ID”, không cần chờ mã.':'Dùng vân tay hoặc Face ID của điện thoại để đăng nhập, không cần chờ mã.'}</p>
   ${on?'<button class="btn2" id="vtOff" style="width:100%">Tắt trên máy này</button>':'<button class="btn1" id="vtOn" style="width:100%">Bật đăng nhập bằng vân tay</button>'}</div>`}
async function refresh(){const st=$('vtSt');if(!st)return;if(!(await can())&&!$('vtOff')){st.textContent='Điện thoại này chưa cài vân tay hoặc Face ID, hoặc trình duyệt chưa hỗ trợ.';const b=$('vtOn');if(b)b.disabled=true}}
document.addEventListener('click',async e=>{const t=e.target;if(!t.closest)return;const d=()=>cur&&VC.drivers().find(x=>x.id===cur.id);
  if(t.closest('#vtOn')){t.disabled=true;const er=await add(d());VC.toast(er||'Đã bật đăng nhập bằng vân tay');const c=$('vtCard');if(c)c.outerHTML=card(d())}
  if(t.closest('#vtOff')){if(!confirm('Tắt đăng nhập bằng vân tay? Lần sau đăng nhập bằng mã.'))return;if(SV())await VC.srv.pk('pkdel',{});else ls(KD,(ls(KD)||[]).filter(x=>x.ph!==ls(K)));ls(K,null);VC.toast('Đã tắt đăng nhập bằng vân tay');const c=$('vtCard');if(c)c.outerHTML=card(d())}});
VC.pk={can,add,login,mount,offer,card};
})();
