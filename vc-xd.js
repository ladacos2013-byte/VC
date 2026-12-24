// NVC – trang quản lý (khi chạy với máy chủ): kiểm soát tải tệp dữ liệu và biểu đồ ổ đĩa.
// Mỗi lần tải: máy chủ ghi nhật ký. Tệp trên 20 KB (khoảng 200 dòng) hoặc bản sao lưu: nhập lại mật khẩu (đúng thì được tải trong 10 phút).
// Chủ bật "che số điện thoại" thì tệp nhân viên tải chỉ còn 4 số đầu, 3 số cuối.
(()=>{const VC=window.VC;if(!VC||!VC.sec)return;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),$=id=>document.getElementById(id),D=864e5,BIG=20480;
const SV=()=>!!(VC.srv&&VC.srv.on&&VC.srv.has('a'));
// ---- Hỏi lại mật khẩu: trả về true khi máy chủ xác nhận đúng, false khi bấm Huỷ
function ask(){return new Promise(res=>{let d=$('rpw');if(d)d.remove();
  document.body.insertAdjacentHTML('beforeend',`<dialog id="rpw" aria-labelledby="rpwT" style="max-width:340px;width:calc(100% - 32px);border:0;border-radius:12px;padding:18px"><form><h2 id="rpwT" style="margin:0 0 6px;font-size:18px">Nhập lại mật khẩu</h2>
   <p class="hint" style="margin:0 0 8px">Tệp này có nhiều dữ liệu khách, tài xế. Nhập mật khẩu đăng nhập của bạn để tải, dùng được trong 10 phút.</p>
   <label for="rpwI">Mật khẩu của bạn</label><input id="rpwI" type="password" autocomplete="current-password"><div class="err" id="rpwE" role="alert"></div>
   <div class="row" style="gap:8px;margin-top:10px"><button class="btn b1 sm" id="rpwGo">Tải tệp</button><button type="button" class="btn b2 sm" id="rpwNo">Huỷ</button></div></form></dialog>`);
  d=$('rpw');let ok=false;d.onclose=()=>{d.remove();res(ok)};$('rpwNo').onclick=()=>d.close();
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const b=$('rpwGo');b.disabled=true;const r=await VC.srv.adm('repw',{pw:$('rpwI').value});b.disabled=false;
    if(r.ok){ok=true;d.close();return}$('rpwE').textContent=r.err==='pw'?'Mật khẩu chưa đúng.':r.err==='locked'?`Sai nhiều lần, thử lại sau ${r.min} phút.`:'Chưa kết nối được máy chủ, thử lại.';$('rpwI').select()};
  d.showModal();$('rpwI').focus()})}
// Tải bản sao lưu từ máy chủ; máy chủ đòi mật khẩu thì hỏi rồi gửi lại. null = bấm Huỷ
async function bak(b){const go=()=>fetch(VC.srv.api+'bak',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({toks:{a:VC.srv.atok()},...b})});
  const r=await go();if(r.status!==401)return r;return (await r.json().catch(()=>({}))).err!=='repw'?r:await ask()?go():null}
// ---- Che số điện thoại: 0912 345 678, +84912345678 thành 0912***678. Nhận cả máy bàn 11 số. Số tiền, mã đơn không theo dạng này nên giữ nguyên
const mask=s=>String(s).replace(/(?<!\d)(?:\+84|0)[ .]?[2-9](?:[ .]?\d){8,9}(?!\d)/g,x=>{const d=x.replace(/\D/g,'').replace(/^84/,'0');return d.slice(0,4)+'***'+d.slice(-3)});
// ---- Mọi tệp trang quản lý tải về đi qua đây (trừ bản sao lưu .db: máy chủ tự kiểm; và mã dự phòng của chính mình)
const B=new Map(),cu=URL.createObjectURL,ru=URL.revokeObjectURL,ck=HTMLAnchorElement.prototype.click;
URL.createObjectURL=x=>{const u=cu.call(URL,x);if(x instanceof Blob){B.set(u,x);if(B.size>8)B.delete(B.keys().next().value)}return u};
URL.revokeObjectURL=u=>{B.delete(u);return ru.call(URL,u)};
async function send(a,n,x){const cf=VC.sec.cf()||await VC.sec.cfLoad(),js=/^nvc-sao-luu.*\.json$/.test(n),big=!!x&&(x.size>BIG||js),mk=!!cf.mk;
  if(mk&&js){VC.toast('Chủ đang che số điện thoại nên chỉ chủ tải được bản sao lưu.',5000);return}
  let r=await VC.srv.adm('exlog',{what:n,big});if(r.err==='repw'){if(!(await ask()))return;r=await VC.srv.adm('exlog',{what:n,big})}
  if(r.err==='noex'){VC.toast('Bạn chưa được chủ cho phép tải file dữ liệu. Nhờ tài khoản chủ bật ở tab Bảo mật.',5000);return}
  if(r.code!==200){VC.toast('Chưa kết nối được máy chủ nên chưa tải được. Thử lại.',4000);return}
  if(!x){ck.call(a);return}
  const cs=/\.(csv|txt)$/i.test(n),t0=mk&&cs?await x.text():'',t1=t0&&mask(t0),y=t0?new Blob([t1],{type:x.type}):x;tai(n,y);if(VC.xt&&cs&&(x.goc||t0!==t1))VC.xt.moi(n,x.goc||t0,x.type)}
// Tải thẳng, không hỏi lại: tệp đã qua kiểm soát ở trên hoặc đã được chủ duyệt
function tai(n,y){const z=document.createElement('a'),u=cu.call(URL,y);z.href=u;z.download=n;document.body.append(z);ck.call(z);z.remove();setTimeout(()=>ru.call(URL,u),3e4)}
HTMLAnchorElement.prototype.click=function(){const n=this.download;if(!n||!SV()||/^nvc-\d{4}-\d\d-\d\d\.db|^nvc-ma-du-phong\.txt$/.test(n))return ck.apply(this,arguments);
  send(this,n,B.get(this.href)).catch(()=>VC.toast('Chưa tải được, thử lại'))};
// ---- Ô bật che số trong thẻ "Tự khoá và quyền tải dữ liệu" (chỉ chủ)
const m0=VC.sec.more;VC.sec.more=(el,C,L)=>{if(m0)m0(el,C,L);const c=el.querySelector('#acfgCard');if(c&&!$('aMask'))c.insertAdjacentHTML('beforeend',`<label class="row" style="gap:8px;margin:10px 0 0"><input type="checkbox" id="aMask"${C.mask?' checked':''}> <span>Che số điện thoại trong tệp nhân viên tải</span></label>
  <p class="hint">Chỉ còn 4 số đầu và 3 số cuối. Dãy 10 số bắt đầu bằng 0 khác (mã số thuế, số tài khoản) cũng bị che. Tệp bạn tải giữ đủ số.</p>`)};
document.addEventListener('change',async e=>{if(e.target.id!=='aMask')return;const on=e.target.checked,r=await VC.srv.adm('acfg',{set:{mask:on}});if(!r.ok)e.target.checked=!on;
  VC.toast(r.ok?(on?'Đã bật che số trong tệp nhân viên tải':'Đã tắt che số trong tệp nhân viên tải'):'Chưa lưu được, thử lại')});
// ---- Ổ đĩa theo ngày: đường chỗ trống, đoán ngày đầy
const n1=v=>(Math.round(v*10)/10).toString().replace('.',','),GB=b=>n1(b/1e9)+' GB',dm=d=>d.slice(8)+'/'+d.slice(5,7);
const etaT=x=>x.eta!=null?`Với tốc độ này, ổ đĩa đầy sau khoảng ${x.eta} ngày`:(x.disk||[]).length<7?'Cần ít nhất 7 ngày số liệu để đoán ngày đầy':'Chưa thấy nguy cơ đầy trong 2 năm tới';
function disk(x){const H=x.disk||[];if(H.length<2)return '';const W=320,T=64,V=H.map(h=>h.free),lo=Math.min(...V),hi=Math.max(...V),X=i=>4+i*(W-8)/(H.length-1),Y=v=>hi===lo?T/2:6+(hi-v)*(T-12)/(hi-lo),l=H[H.length-1],w=Math.max(8,(W-8)/(H.length-1));
  return `<div id="dkCh" style="margin-top:10px"><div class="small"><b>Chỗ trống theo ngày</b></div><svg viewBox="0 0 ${W} ${T}" style="width:100%;max-width:420px;display:block" role="img" aria-label="Chỗ trống từ ${GB(H[0].free)} ngày ${dm(H[0].d)} tới ${GB(l.free)} ngày ${dm(l.d)}">
   <polyline points="${H.map((h,i)=>X(i).toFixed(1)+','+Y(h.free).toFixed(1)).join(' ')}" fill="none" style="stroke:light-dark(#1864ab,#74c0fc)" stroke-width="2" stroke-linejoin="round"/><circle cx="${X(H.length-1)}" cy="${Y(l.free)}" r="4" style="fill:light-dark(#1864ab,#74c0fc)"/>
   ${H.map((h,i)=>`<rect x="${(X(i)-w/2).toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${T}" fill="transparent"><title>${dm(h.d)}: ${GB(h.free)}</title></rect>`).join('')}</svg>
   <div class="small" style="display:flex;justify-content:space-between;max-width:420px"><span>${dm(H[0].d)}: ${GB(H[0].free)}</span><span>${dm(l.d)}: ${GB(l.free)}</span></div><div class="small" id="dkEta"${x.eta!=null&&x.eta<30?' style="color:light-dark(#b3261e,#ffb4ab);font-weight:600"':''}>${etaT(x)}</div></div>`}
// ---- Dòng thêm cho thẻ Sức khoẻ hệ thống: tốc độ trả lời, ngày ổ đĩa đầy, tuổi mật khẩu sao lưu
function rows(x){const R=[],now=Date.now(),H=x.spd||[];
  if(H.length){const n=H.reduce((a,h)=>a+h.n,0),s=H.reduce((a,h)=>a+h.slow,0),avg=H.reduce((a,h)=>a+h.avg*h.n,0)/n,mx=Math.max(...H.map(h=>h.max)),bad=H.some(h=>h.bad&&now-h.t<36e5);
    R.push([bad?'bad':H.some(h=>h.bad)?'warn':'ok','Tốc độ máy chủ',`24 giờ qua: trung bình ${n1(avg)} ms, lâu nhất ${n1(mx/1000)} giây, ${s} trên ${n} lần quá 1 giây`,bad?'Khởi động lại trên VPS: systemctl restart nvc':''])}
  if((x.disk||[]).length>1)R.push([x.eta!=null&&x.eta<30?'bad':x.eta!=null&&x.eta<90?'warn':'ok','Dự đoán ổ đĩa',etaT(x),x.eta!=null&&x.eta<90?'Nâng dung lượng VPS hoặc dọn bớt file không dùng':'']);
  if(x.offPw&&x.offPwT){const d=Math.floor((now-x.offPwT)/D);R.push([d>180?'warn':'ok','Mật khẩu sao lưu ngoài VPS',`dùng từ ${d} ngày trước`,d>180?'Trên VPS sửa NVC_OFFSITE_PW trong /etc/nvc/nvc.env, rồi: systemctl restart nvc. Cất cả mật khẩu cũ để mở các bản sao lưu cũ':''])}
  return R}
VC.xd={tai,ask,bak,mask,disk,rows};
})();
