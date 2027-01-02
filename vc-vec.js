// NVC – nền bản đồ VIETMAP dạng vector (chỉ tải khi có bản đồ cần vẽ). Thêm VC.vec.
// Mọi bản đồ trong app vẫn vẽ bằng SVG: mỗi bản đồ có một thẻ <image class="vn" data-f="z,ox,oy,w,h"> (mức phóng, góc trái trên và cỡ khung, tính theo ô 256 điểm).
// Một bản đồ VIETMAP ẩn vẽ đúng khung đó rồi chụp thành ảnh đặt vào thẻ, nên cả trang chỉ dùng một bộ vẽ. data-m: bản đồ kéo được, vẽ rộng hơn khung để kéo không hở.
// Dùng thư viện trọn bộ của VIETMAP: luồng phụ nằm sẵn trong tệp chính (worker-src blob:) và có phần đọc ô bản đồ của họ; tệp luồng phụ tách rời thì không có.
// Dữ liệu lấy qua máy chủ NVC (/api/ve, server/nvc-vm.js), trên máy khách không có khoá. Lỗi thì tự thử lại 2 lần, rồi báo khách và hiện nút Thử lại.
(function(){const VC=window.VC;if(!VC||VC.vec)return;
if(window.VCEN){Object.assign(VCEN.D,{'Tải lại nền':'Reload map','Đang tải bản đồ…':'Loading map…','Máy này chưa vẽ được bản đồ. Thử lại':'This device cannot draw the map. Try again'});VCEN.P.unshift([/^Chưa tải được bản đồ \((\w+)\)\. Thử lại$/,'Map could not load ($1). Try again'])}
const GOC='https://maps.vietmap.vn/',LIB='lib/vietmap/',CHO=[2e3,6e3],KHO=[],HANG=new Map();let M=null,hop=null,nap=null,ban=0,hong=0,lan=0,hen=0,ly='';
const srv=()=>{const s=VC.srv;return s&&s.on?s:null},doc=e=>{const a=(e.getAttribute('data-f')||'').split(',').map(Number);return a.length===5&&a.every(isFinite)&&a[3]>0&&a[4]>0?{z:a[0],x:a[1],y:a[2],w:a[3],h:a[4]}:null};
const tai=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>{s.remove();no(new Error('lib'))};document.head.append(s)});
// Đặt ảnh đã chụp r vào khung f: khác mức phóng thì co giãn tạm trong lúc chờ ảnh mới
function dat(e,r,f){const s=2**(f.z-r.z);for(const [k,v] of [['x',r.x*s-f.x],['y',r.y*s-f.y],['width',r.w*s],['height',r.h*s]])e.setAttribute(k,v.toFixed(1));if(e.getAttribute('href')!==r.u)e.setAttribute('href',r.u);e.style.display=''}
const du=(r,f)=>Math.abs(r.z-f.z)<.01&&r.x<=f.x+.5&&r.y<=f.y+.5&&r.x+r.w>=f.x+f.w-.5&&r.y+r.h>=f.y+f.h-.5;
const cham=(r,f)=>{const s=2**(f.z-r.z);return Math.abs(f.z-r.z)<3&&r.x*s<f.x+f.w&&(r.x+r.w)*s>f.x&&r.y*s<f.y+f.h&&(r.y+r.h)*s>f.y};
const nut=(e,co)=>{const v=e.ownerSVGElement,p=v&&v.parentNode;if(!p)return;const b=p.querySelector(':scope>[data-vnr]');if(!co){if(b)b.remove();return}if(b)return;const n=p.classList.contains('nmw'); // bản đồ chỉ đường: nút ngắn, nằm trên bản đồ, xếp trên hàng nút có sẵn nên không đè nhau
  v.insertAdjacentHTML('afterend',`<button type="button" class="${n?'nmb tr':'link'}" data-vnr style="min-height:44px${n?';bottom:74px;white-space:nowrap':''}">${n?'Tải lại nền':ly==='webgl'?'Máy này chưa vẽ được bản đồ. Thử lại':`Chưa tải được bản đồ (${ly||'mang'}). Thử lại`}</button>`)};
// Chữ Đang tải trên bản đồ còn trống, tự mất khi có ảnh hoặc báo lỗi
const cho=(e,co)=>{const v=e.ownerSVGElement,t=v&&v.querySelector('.vnT');if(!co){if(t)t.remove();return}if(t||!v)return;const b=v.viewBox.baseVal,w=b&&b.width||v.clientWidth,h=b&&b.height||v.clientHeight;if(w&&h)e.insertAdjacentHTML('afterend',`<text class="vnT" x="12" y="${Math.round(h-12)}" font-size="14" fill="#475569">Đang tải bản đồ…</text>`)};
function ve(e){const f=doc(e);if(!f)return;const k=e.getAttribute('data-f');if(e._k===k)return;e._k=k;const r=KHO.find(r=>du(r,f))||KHO.find(r=>cham(r,f));if(r)dat(e,r,f);else e.removeAttribute('href');
  if(r&&du(r,f)){HANG.delete(e);nut(e,0);cho(e,0);return}if(!srv())return;HANG.set(e,1);if(hong){nut(e,1);return}if(!r)cho(e,1);clearTimeout(hen);hen=setTimeout(chay,e.hasAttribute('data-m')&&r?140:0)}
const quet=()=>document.querySelectorAll('image.vn').forEach(ve);
function bo(){const m=M;M=null;try{m&&m.remove()}catch(x){}if(hop)hop.remove();hop=null}
// Chờ bản đồ vẽ xong. Màn hình đang tắt thì trình duyệt ngừng vẽ: không tính là lỗi, chờ mở lại
const doi=(m,ev)=>new Promise((ok,no)=>{let t=0;const het=()=>{if(document.hidden)t=setTimeout(het,1500);else if(ev==='idle'&&m._dl){m._no=null;ok()}else no(new Error('cham'))}; // quá lâu mà đã có ô bản đồ: dùng phần đã vẽ
  t=setTimeout(het,12e3);m._no=x=>{m._no=null;clearTimeout(t);no(x)};const xong=()=>{m._co=1;m._no=m._ok=null;clearTimeout(t);ok()};m._ok=ev==='idle'?xong:null;m.once(ev,xong)});
const webgl=()=>{if(M)return true;try{const c=document.createElement('canvas'),x=c.getContext('webgl2')||c.getContext('webgl');if(!x)return false;const q=x.getExtension('WEBGL_lose_context');if(q)q.loseContext();return true}catch(x){return false}};
async function mo(){if(M)return M;if(!window.vietmapgl){nap=nap||tai(LIB+'vietmap-gl.js');try{await nap}catch(x){nap=null;throw x}}const gl=window.vietmapgl,api=srv().api;
  hop=document.createElement('div');hop.setAttribute('aria-hidden','true');hop.inert=true;hop.style.cssText='position:fixed;left:0;top:0;width:320px;height:180px;overflow:hidden;visibility:hidden;pointer-events:none;z-index:-1';document.body.append(hop);
  let m;try{m=new gl.Map({container:hop,style:GOC+'maps/styles/tm/style.json',center:[105.85,21.03],zoom:12,interactive:false,attributionControl:false,preserveDrawingBuffer:true,fadeDuration:0,trackResize:false,renderWorldCopies:false,pixelRatio:Math.min(2,window.devicePixelRatio||1),
    transformRequest:u=>({url:u.startsWith(GOC)?api+'ve/'+u.slice(GOC.length).split('?')[0]:u})});M=m;m.on('styledata',()=>{m._kieu=1});const im=()=>{clearTimeout(m._h);m._h=setTimeout(()=>m._ok&&m._ok(),1500)}; // có ô hỏng thì bản đồ không tự báo xong: 1,5 giây không có gì mới là xong
    m.on('sourcedata',x=>{if(x.tile&&x.tile.state==='loaded'){m._dl=(m._dl||0)+1;if(m._hg)im()}});m.on('error',x=>{const l=x&&x.error||{},s=l.status||(/\((\d{3})\)/.exec(l.message||'')||[])[1];if(!m._kieu){if(m._no)m._no(new Error('kieu'+(s||'')))}else if(x&&(x.sourceId||x.tile)){m._hg=(m._hg||0)+1;m._ma='nen'+(s||'doc');im()}});m.getCanvas().addEventListener('webglcontextlost',()=>{if(M===m)bo()});await doi(m,'load')}catch(x){bo();throw x}return m}
async function chup(e,f){if(!webgl())throw new Error('webgl');const m=await mo(),v=e.ownerSVGElement.getBoundingClientRect(),k=Math.max(.3,Math.min(2,v.width/f.w||.6)),le=e.hasAttribute('data-m')?.25:0,r={z:f.z,x:f.x-f.w*le,y:f.y-f.h*le,w:f.w*(1+2*le),h:f.h*(1+2*le)},n=256*2**f.z;
  hop.style.width=Math.round(r.w*k)+'px';hop.style.height=Math.round(r.h*k)+'px';m.resize();const cx=(r.x+r.w/2)/n,cy=(r.y+r.h/2)/n;
  m.jumpTo({center:[cx*360-180,Math.atan(Math.sinh(Math.PI*(1-2*cy)))*180/Math.PI],zoom:f.z-1+Math.log2(k)});m._dl=m._hg=0;clearTimeout(m._h);const p=doi(m,'idle');m.triggerRepaint();await p;if(m._hg&&!(m._dl&&lan>=CHO.length))throw new Error(m._ma); // còn ô hỏng: thử lại, lần cuối thì dùng phần vẽ được
  
  const b=await new Promise(z=>m.getCanvas().toBlob(z,'image/png'));if(!b)throw new Error('anh');r.u=URL.createObjectURL(b);KHO.unshift(r);while(KHO.length>24)URL.revokeObjectURL(KHO.pop().u);return r}
async function chay(){if(ban)return;ban=1;try{while(HANG.size&&!hong){const e=HANG.keys().next().value,f=e.isConnected&&doc(e);if(!f){HANG.delete(e);continue}
  if(!KHO.some(r=>du(r,f)))try{await chup(e,f);lan=0}catch(x){bo();ly=/^\w{2,8}$/.test(x.message)?x.message:'ve';if(lan<CHO.length&&ly!=='webgl'){await new Promise(z=>setTimeout(z,CHO[lan++]));continue}hong=1;setTimeout(()=>{if(hong)lai()},6e4);for(const g of HANG.keys())if(g.isConnected){cho(g,0);nut(g,1)}break}
  const g=doc(e),r=g&&KHO.find(r=>du(r,g));if(r){HANG.delete(e);dat(e,r,g);nut(e,0);cho(e,0)}}}finally{ban=0}}
function lai(){hong=0;lan=0;document.querySelectorAll('[data-vnr]').forEach(b=>b.remove());for(const e of HANG.keys())if(e.isConnected&&!e.getAttribute('href'))cho(e,1);chay()}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('[data-vnr]')){e.stopPropagation();lai()}},true);addEventListener('online',()=>{if(hong)lai()});
VC.vec={quet,lai};quet()})();
