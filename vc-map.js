// NVC – bản đồ chọn điểm (chỉ tải khi khách mở "Chọn điểm trên bản đồ"). Thêm VC.mapPick.
// Kéo để di chuyển, nút +/− (hoặc phím +/−, mũi tên) để phóng to/thu nhỏ, chạm (hoặc Enter/Space) để ghim. el: thẻ chứa; c: [lat,lng]; cb([lat,lng]) mỗi lần ghim
(function(){
if(!document.getElementById('mpkCss')){const st=document.createElement('style');st.id='mpkCss';
  st.textContent='svg.mpk:focus{outline:none}svg.mpk:focus-visible{outline:3px solid #0b5cad;outline-offset:3px}.mpz:focus-visible{outline:3px solid #0b5cad;outline-offset:2px}html.dark .mpz,[data-theme=dark] .mpz{background:#1e293b!important;color:#f1f5f9;border-color:#475569!important}';document.head.appendChild(st)}
function mapPick(el,c,cb,z0){let z=z0||15,C=[c[0],c[1]],pin=[c[0],c[1]];const W=640,H=360,R=p=>Math.round(p*1e5)/1e5;
  const X=lng=>(lng+180)/360*256*2**z,Y=lat=>{const s=Math.sin(lat*Math.PI/180);return (0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*256*2**z};
  const LNG=x=>x/(256*2**z)*360-180,LAT=y=>{const n=Math.PI-2*Math.PI*y/(256*2**z);return 180/Math.PI*Math.atan(Math.sinh(n))};
  el.innerHTML=`<div style="position:relative"><svg class="map mpk" viewBox="0 0 ${W} ${H}" role="application" tabindex="0" aria-label="Bản đồ chọn điểm. Chạm để ghim; mũi tên để di chuyển, Enter để ghim giữa bản đồ" style="width:100%;height:auto;display:block;border-radius:12px;touch-action:none;cursor:crosshair"><rect width="${W}" height="${H}" fill="#e6edf2"/><g class="tl"></g><g class="pn"><path d="M0 0 L-10 -20 A12 12 0 1 1 10 -20 Z" fill="#c2410c" stroke="#fff" stroke-width="2.5"/><circle cy="-26" r="4.5" fill="#fff"/></g><path d="M${W/2-8} ${H/2}h16M${W/2} ${H/2-8}v16" stroke="#0b5cad" stroke-width="2" opacity=".6"/><text x="${W-6}" y="${H-6}" text-anchor="end" font-size="11" fill="#222" stroke="#fff" stroke-width="3" paint-order="stroke">${VC.nenC()}</text></svg>
    <div style="position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:6px"><button type="button" class="mpz" data-z="1" aria-label="Phóng to" style="width:46px;height:46px;font-size:22px;border-radius:10px;border:1px solid #ccd;background:#fff;color:#111">+</button><button type="button" class="mpz" data-z="-1" aria-label="Thu nhỏ" style="width:46px;height:46px;font-size:22px;border-radius:10px;border:1px solid #ccd;background:#fff;color:#111">−</button></div></div>`;
  const sv=el.querySelector('svg'),tl=sv.querySelector('.tl'),pn=sv.querySelector('.pn');
  let co=new Map();const paint=()=>{const n=2**z,ox=X(C[1])-W/2,oy=Y(C[0])-H/2,moi=new Map();
    for(let tx=Math.floor(ox/256);tx*256<ox+W;tx++)for(let ty=Math.floor(oy/256);ty*256<oy+H;ty++)if(ty>=0&&ty<n){const u=VC.nenU(z,((tx%n)+n)%n,ty);let e=co.get(u);if(!e){e=document.createElementNS('http://www.w3.org/2000/svg','image');e.setAttribute('href',u);e.setAttribute('width',256);e.setAttribute('height',256);tl.appendChild(e)}e.setAttribute('x',Math.round(tx*256-ox));e.setAttribute('y',Math.round(ty*256-oy));moi.set(u,e)}
    co.forEach((e,u)=>{if(!moi.has(u))e.remove()});co=moi; // ô còn trong khung thì giữ nguyên, kéo bản đồ không tải lại ảnh
    pn.setAttribute('transform',`translate(${Math.round((X(pin[1])-ox)*10)/10} ${Math.round((Y(pin[0])-oy)*10)/10})`)};
  const setPin=p=>{pin=[R(p[0]),R(p[1])];paint();cb&&cb(pin.slice())};
  const at=(cx,cy)=>{const r=sv.getBoundingClientRect(),k=W/r.width;return [LAT(Y(C[0])-H/2+(cy-r.top)*k),LNG(X(C[1])-W/2+(cx-r.left)*k)]};
  const pan=(dx,dy)=>{C=[LAT(Y(C[0])+dy),LNG(X(C[1])+dx)];paint()},zoom=d=>{z=Math.max(5,Math.min(18,z+d));paint()};
  let d0=null;
  sv.addEventListener('pointerdown',e=>{d0={x:e.clientX,y:e.clientY,C:C.slice(),m:false};try{sv.setPointerCapture(e.pointerId)}catch(_){}});
  sv.addEventListener('pointermove',e=>{if(!d0)return;const k=W/sv.getBoundingClientRect().width,dx=(e.clientX-d0.x)*k,dy=(e.clientY-d0.y)*k;if(Math.abs(dx)+Math.abs(dy)>8)d0.m=true;
    if(d0.m){C=d0.C.slice();pan(-dx,-dy)}});
  sv.addEventListener('pointerup',e=>{if(d0&&!d0.m)setPin(at(e.clientX,e.clientY));d0=null});
  sv.addEventListener('keydown',e=>{const s=60,K={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,-s],ArrowDown:[0,s]}[e.key];
    if(K){e.preventDefault();pan(...K)}else if(e.key==='+'||e.key==='='){e.preventDefault();zoom(1)}else if(e.key==='-'){e.preventDefault();zoom(-1)}else if(e.key==='Enter'||e.key===' '){e.preventDefault();setPin(C)}});
  el.querySelectorAll('.mpz').forEach(b=>b.onclick=()=>zoom(+b.dataset.z));
  paint();return {get:()=>pin.slice(),center:()=>C.slice(),set:p=>{C=[p[0],p[1]];setPin(p)}}}
VC.mapPick=mapPick})();
