// NVC – các trang in (nhãn có mã QR, bảng kê công nợ, bảng kê thu nhập tháng). Chỉ tải khi bấm In (VC.printDoc),
// nên app mở nhanh hơn. Dùng chung các hàm của vc-core.js qua window.VC.
(function(){const {esc,fmt,showPh,day,trackLink,bizDueAt,MONTH_ROWS}=VC;

// ---- Mã QR (ISO 18004: chế độ byte, mức sửa lỗi M, phiên bản 1–40, mặt nạ 0). qrSvg trả về hình SVG.
const QR_EC=[0,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28],
  QR_NB=[0,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49];
function qrMatrix(text){const by=[...new TextEncoder().encode(String(text))];
  const raw=v=>{let r=(16*v+128)*v+64;if(v>=2){const n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>=7)r-=36}return r};
  let ver=1,cap=0;for(;ver<=40;ver++){cap=Math.floor(raw(ver)/8)-QR_EC[ver]*QR_NB[ver];if(4+(ver<10?8:16)+by.length*8<=cap*8)break}
  if(ver>40)return null;
  const bits=[],put=(v,n)=>{for(let i=n-1;i>=0;i--)bits.push((v>>>i)&1)};
  put(4,4);put(by.length,ver<10?8:16);by.forEach(b=>put(b,8));put(0,Math.min(4,cap*8-bits.length));put(0,(8-bits.length%8)%8);
  for(let p=0xEC;bits.length<cap*8;p^=0xEC^0x11)put(p,8);
  const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>a<<1|b,0));
  const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x}return z};
  const ecl=QR_EC[ver],dv=Array(ecl).fill(0);dv[ecl-1]=1;let root=1;
  for(let i=0;i<ecl;i++){for(let j=0;j<ecl;j++){dv[j]=mul(dv[j],root);if(j+1<ecl)dv[j]^=dv[j+1]}root=mul(root,2)}
  const rs=d=>{const r=Array(ecl).fill(0);for(const b of d){const f=b^r.shift();r.push(0);dv.forEach((c,i)=>r[i]^=mul(c,f))}return r};
  const nb=QR_NB[ver],rc=Math.floor(raw(ver)/8),ns=nb-rc%nb,sl=Math.floor(rc/nb),B=[];
  for(let i=0,k=0;i<nb;i++){const d=data.slice(k,k+sl-ecl+(i<ns?0:1));k+=d.length;const e=rs(d);if(i<ns)d.push(0);B.push(d.concat(e))}
  const cw=[];for(let i=0;i<B[0].length;i++)B.forEach((b,j)=>{if(i!==sl-ecl||j>=ns)cw.push(b[i])});
  const n=ver*4+17,M=[...Array(n)].map(()=>Array(n).fill(false)),F=[...Array(n)].map(()=>Array(n).fill(false)),set=(x,y,v)=>{M[y][x]=v;F[y][x]=true};
  for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
  for(const [cx,cy] of [[3,3],[n-4,3],[3,n-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const x=cx+dx,y=cy+dy;if(x>=0&&x<n&&y>=0&&y<n){const d=Math.max(Math.abs(dx),Math.abs(dy));set(x,y,d!==2&&d!==4)}}
  if(ver>1){const na=Math.floor(ver/7)+2,st=ver===32?26:Math.ceil((ver*4+4)/(na*2-2))*2,P=[6];for(let p=n-7;P.length<na;p-=st)P.splice(1,0,p);
    P.forEach((a,i)=>P.forEach((b,j)=>{if((i===0&&j===0)||(i===0&&j===na-1)||(i===na-1&&j===0))return;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(a+dx,b+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1)}))}
  const fmtB=()=>{let r=0;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);return r^0x5412},drawF=()=>{const b=fmtB(),g=i=>((b>>>i)&1)===1;
    for(let i=0;i<=5;i++)set(8,i,g(i));set(8,7,g(6));set(8,8,g(7));set(7,8,g(8));for(let i=9;i<15;i++)set(14-i,8,g(i));
    for(let i=0;i<8;i++)set(n-1-i,8,g(i));for(let i=8;i<15;i++)set(8,n-15+i,g(i));set(8,n-8,true)};
  drawF();
  if(ver>=7){let r=ver;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1F25);const b=ver<<12|r;for(let i=0;i<18;i++){const v=((b>>>i)&1)===1,a=n-11+i%3,c=Math.floor(i/3);set(a,c,v);set(c,a,v)}}
  let k=0;for(let r=n-1;r>=1;r-=2){if(r===6)r=5;for(let v=0;v<n;v++)for(let j=0;j<2;j++){const x=r-j,y=((r+1)&2)===0?n-1-v:v;if(!F[y][x]&&k<cw.length*8){M[y][x]=((cw[k>>>3]>>>(7-(k&7)))&1)===1;k++}}}
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(!F[y][x]&&(x+y)%2===0)M[y][x]=!M[y][x];
  return M}
function qrSvg(text,label){const M=qrMatrix(text);if(!M)return '';const n=M.length;let d='';M.forEach((r,y)=>r.forEach((v,x)=>{if(v)d+=`M${x+4} ${y+4}h1v1h-1z`}));
  return `<svg class="qr" viewBox="0 0 ${n+8} ${n+8}" role="img" aria-label="${esc(label||'Mã QR')}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`}

// ---- Nhãn dán gói hàng (mỗi điểm giao một nhãn): mã đơn, người gửi, người nhận, địa chỉ, thu hộ, QR mở trang theo dõi (không có mã nhận hàng)
function labelHtml(L){const U=VC.users(),one=(o,k)=>{const s=U[o.uid]||{},lg=s.logo?VC.media.get(s.logo):'',r=o.rcv?.[k]||{},cod=k===0&&o.cod?o.cod:0,fee=k===0&&o.pay==='Người nhận trả'?o.total:0,n=o.drops.length;
    return `<section class="lb">${lg||s.shop?`<div class="sh">${lg?`<img src="${esc(lg)}" alt="">`:''}<strong data-raw>${esc(s.shop||'')}</strong></div>`:''}<div class="hd"><b>NVC68</b><span>${esc(o.id)}${n>1?` · ${k+1}/${n}`:''}</span></div>
    <div class="bd"><div class="tx"><p class="k">Người nhận</p><p class="v">${esc(r.n||'')} · ${esc(showPh(r.p||''))}</p><p class="a">${esc(o.drops[k])}</p>
    <p class="k">Người gửi</p><p>${esc(o.sn||'')} · ${esc(showPh(o.sp||o.uid||''))}<br>${esc(o.from)}</p>
    <p class="k">Hàng</p><p>${esc(o.what||'')}${o.veh?' · '+esc(o.veh):''}</p></div><div class="q">${qrSvg(trackLink(o,k,true),'Mã QR theo dõi đơn '+o.id)}<small>Quét để theo dõi</small></div></div>
    <div class="ft">${cod||fee?`<b>Thu người nhận: ${fmt(cod+fee)}</b>`:'<b>Không thu tiền người nhận</b>'}<span>${esc(day(o.t))}</span></div></section>`};
  const S=L.flatMap(o=>(o.drops||[o.to]).map((_,k)=>one(o,k))).join('');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Nhãn vận đơn NVC</title><style>
@page{size:100mm 150mm;margin:0}body{margin:0;font:13px/1.35 system-ui,sans-serif;color:#000;background:#eee}
.lb{width:100mm;height:150mm;box-sizing:border-box;padding:6mm;background:#fff;margin:0 auto 6mm;display:flex;flex-direction:column;page-break-after:always;break-after:page}
.sh{display:flex;align-items:center;gap:3mm;font-size:17px;padding-bottom:2mm}.sh img{max-height:14mm;max-width:45mm}
.hd{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #000;padding-bottom:3mm}.hd b{font-size:22px;background:#000;color:#fff;padding:0 6px;border-radius:4px}.hd span{font-size:20px;font-weight:800}
.bd{display:flex;gap:4mm;flex:1;padding-top:3mm}.tx{flex:1}.k{margin:2mm 0 0;font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#444}.tx p{margin:0}.v{font-size:16px;font-weight:800}.a{font-size:15px;font-weight:700}
.q{width:34mm;text-align:center}.q svg{width:34mm;height:34mm}.q small{font-size:10px}
.ft{display:flex;justify-content:space-between;align-items:center;border-top:2px solid #000;padding-top:3mm;font-size:15px}
.pr{position:sticky;top:0;text-align:center;padding:8px;background:#eee}@media print{.pr{display:none}body{background:#fff}.lb{margin:0}}
</style></head><body><div class="pr"><button onclick="print()">In nhãn (khổ 100 × 150 mm)</button></div>${S}</body></html>`}

// ---- Bảng kê công nợ doanh nghiệp theo tháng
function bizPrint(u,m){const b=u.biz||{},rows=m.orders.map(o=>`<tr><td>${esc(o.id)}</td><td>${esc(day(o.t))}</td><td>${esc(o.sn||o.uid)}</td><td>${esc(o.from)} → ${esc((o.drops||[o.to]).slice(-1)[0])}</td><td>${esc(o.veh||'')}</td><td style="text-align:right">${fmt(o.total)}</td></tr>`).join('');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Bảng kê công nợ ${esc(m.k)} · ${esc(b.name)}</title><style>body{font:14px/1.5 system-ui,sans-serif;margin:32px;color:#111}h1{font-size:22px;margin:0}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border-bottom:1px solid #ccc;padding:6px;text-align:left;vertical-align:top}tfoot td{font-weight:700;border-top:2px solid #111}.m{color:#555}@media print{button{display:none}}</style></head>
<body><h1>Bảng kê công nợ tháng ${esc(m.k.slice(5))}/${esc(m.k.slice(0,4))}</h1><p class="m">NVC · Người vận chuyển<br>Khách hàng: <b>${esc(b.name)}</b> · MST ${esc(b.mst||'')}<br>Địa chỉ: ${esc(b.addr||'')}<br>Hạn thanh toán: ${esc(day(bizDueAt(m.k)))} · Trạng thái: ${m.paid?'Đã thanh toán '+esc(day(m.paid)):'Chưa thanh toán'}</p>
<table><thead><tr><th>Mã đơn</th><th>Ngày</th><th>Người đặt</th><th>Tuyến</th><th>Xe</th><th style="text-align:right">Thành tiền</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td colspan="5">Tổng ${m.n} đơn</td><td style="text-align:right">${fmt(m.v)}</td></tr></tfoot></table>
<p><button onclick="print()">In hoặc lưu PDF</button></p></body></html>`}

// ---- Bảng kê thu nhập tháng của tài xế, kèm thuế tạm tính
function drvMonthHtml(d,r,x){const n1=v=>String(v).replace('.',',');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Bảng kê thu nhập ${esc(r.k)} · ${esc(d.n)}</title><style>body{font:14px/1.5 system-ui,sans-serif;margin:32px;color:#111;max-width:720px}h1{font-size:22px;margin:0}h2{font-size:17px;margin:22px 0 4px}table{width:100%;border-collapse:collapse;margin-top:12px}td{border-bottom:1px solid #ccc;padding:6px}td:last-child{text-align:right}tfoot td{font-weight:700;border-top:2px solid #111}.m{color:#555}@media print{button{display:none}}</style></head>
<body><h1>Bảng kê thu nhập tháng ${esc(r.k.slice(5))}/${esc(r.k.slice(0,4))}</h1><p class="m">NVC · Người vận chuyển<br>Tài xế: <b>${esc(d.n)}</b> · Mã ${esc(d.id)} · ${esc(d.plate||'')} · ${esc(showPh(d.ph||''))}${d.mst?` · MST ${esc(d.mst)}`:''}</p>
<table><tbody>${MONTH_ROWS(r).map(([a,b])=>`<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody><tfoot><tr><td>Tổng thu nhập</td><td>${fmt(r.inc)}</td></tr></tfoot></table>
<h2>Thuế tạm tính</h2><p>Thu nhập từ đầu năm đến hết tháng: <b>${fmt(x.ytd)}</b> · ngưỡng chịu thuế ${fmt(x.lim)}/năm.<br>${x.over?`Thuế GTGT ${n1(x.pg)}%: <b>${fmt(x.gtgt)}</b> · Thuế TNCN ${n1(x.pp)}%: <b>${fmt(x.tncn)}</b> · Tổng: <b>${fmt(x.due)}</b> (tính trên ${fmt(x.base)}).`:'Chưa tới ngưỡng chịu thuế, chưa phải nộp.'}</p>
<p class="m">Số liệu tạm tính để tài xế tham khảo, không thay cho tờ khai thuế. Tỉ lệ và ngưỡng theo cấu hình của NVC.</p><p><button onclick="print()">In hoặc lưu PDF</button></p></body></html>`}

Object.assign(VC,{qrMatrix,qrSvg,labelHtml,bizPrint,drvMonthHtml})})();
