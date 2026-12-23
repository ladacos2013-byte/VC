// NVC – công cụ bảng giá ở trang quản lý: xuất ra file, nhập từ file (kiểm tra rồi xem trước), so sánh hai bảng giá đã lưu.
// Dùng VC.price (initPrice trong admin.html mở ra): cfg đang sửa, orig đang dùng, X(c,id) lấy loại xe, kmCost.
(function(){
const $=id=>document.getElementById(id),E=s=>VC.esc(String(s)),N=n=>Math.round(n).toLocaleString('vi-VN')+' đ';
// Trải phẳng bảng giá: đường dẫn → giá trị. Mảng (bậc km, bê vác) so cả mảng
function flat(o,p='',R={}){if(o&&typeof o==='object'&&!Array.isArray(o)){for(const [k,v] of Object.entries(o))flat(v,p?p+'.'+k:k,R)}else R[p]=Array.isArray(o)?JSON.stringify(o):o;return R}
const lbl=p=>{const i=document.querySelector(`[data-p="${p}"]`);return i&&i.labels&&i.labels[0]?i.labels[0].textContent:p};
const show=v=>v===undefined?'–':typeof v==='number'?v.toLocaleString('vi-VN'):String(v).length>60?String(v).slice(0,57)+'…':String(v);
// Các mục khác nhau giữa a và b (tối đa 80 dòng)
function diff(a,b){const A=flat(a||{}),B=flat(b||{}),K=[...new Set([...Object.keys(A),...Object.keys(B)])].filter(k=>String(A[k])!==String(B[k]));return K}
function diffTable(a,b,na,nb,id){const K=diff(a,b);if(!K.length)return `<p class="small" id="${id}" style="margin:8px 0 0">Hai bảng giá giống nhau.</p>`;const A=flat(a||{}),B=flat(b||{});
  return `<div class="scroll" tabindex="0" style="margin-top:8px"><table class="tbl" id="${id}"><caption class="small" style="text-align:left">${K.length} mục khác nhau</caption><thead><tr><th>Mục</th><th class="r">${E(na)}</th><th class="r">${E(nb)}</th></tr></thead><tbody>${K.slice(0,80).map(k=>
    `<tr><td>${E(lbl(k))}${lbl(k)!==k?` <span class="small" data-raw>(${E(k)})</span>`:''}</td><td class="r" data-raw>${E(show(A[k]))}</td><td class="r" data-raw><b>${E(show(B[k]))}</b></td></tr>`).join('')}</tbody></table></div>${K.length>80?`<p class="small">… và ${K.length-80} mục nữa.</p>`:''}`}
// Cước 5 km giờ thường của từng loại xe ở hai bảng giá
function fare5(a,b){const P=VC.price,R=[];for(const id of P.ALL){const x=P.X(a,id),y=P.X(b,id);if(!x&&!y)continue;const f=v=>v?v.giaMoCua+P.kmCost(v,5):null,p=f(x),q=f(y);if(p!==q)R.push(`${E((y||x).ten)} ${p==null?'–':N(p)} → <b>${q==null?'–':N(q)}</b>`)}
  return R.length?`<p class="small" style="margin:6px 0 0">Cước 5 km (giờ thường): ${R.join(' · ')}.</p>`:''}
// Xuất
function exp(){const c=VC.price.cfg();if(!c)return;const a=document.createElement('a'),d=new Date(),f=`gia-cuoc-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.json`;
  a.href=URL.createObjectURL(new Blob([JSON.stringify(c,null,2)],{type:'application/json'}));a.download=f;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1e3);
  VC.audit('Xuất bảng giá ra file',f,'','');VC.toast('Đã tải file '+f)}
// Nhập: đọc file, kiểm tra như khi lưu, xem trước khác gì bảng đang sửa, bấm Dùng thì nạp vào ô (chưa lưu)
let IMP=null;
async function imp(f){const box=$('cfgImp');IMP=null;let j;try{if(f.size>3e5)throw 0;j=JSON.parse(await f.text())}catch(e){box.innerHTML='<p class="note" role="alert" id="cfgImpBad">File không đọc được: cần file bảng giá dạng JSON (như file Xuất ra file tạo), dưới 300 KB.</p>';return}
  const bad=!j||typeof j!=='object'||Array.isArray(j)||!j.xe||typeof j.xe!=='object'?[{p:'xe',m:'thiếu danh sách loại xe'}]:VC.cfgCheck?VC.cfgCheck(j):[];
  if(bad.length){box.innerHTML=`<div class="note" role="alert" id="cfgImpBad"><b>File có ${bad.length} chỗ chưa đúng, chưa nạp:</b><ul style="margin:4px 0 0;padding-left:20px">${bad.slice(0,8).map(e=>`<li>${E(lbl(e.p))} <span class="small" data-raw>(${E(e.p)})</span>: ${E(e.m)}</li>`).join('')}</ul></div>`;return}
  IMP={j,n:f.name};box.innerHTML=`<div id="cfgImpOk" style="margin-top:10px"><p style="margin:0"><b>Xem trước file <span data-raw>${E(f.name)}</span></b> so với bảng giá đang sửa:</p>${fare5(VC.price.cfg(),j)}${diffTable(VC.price.cfg(),j,'Đang sửa','Trong file','cfgImpT')}
    <div style="display:flex;gap:8px;margin-top:8px"><button class="btn b1 sm" id="cfgImpGo">Dùng bảng giá này</button><button class="btn b3 sm" id="cfgImpX">Bỏ</button></div></div>`}
// So sánh: bản đang sửa, đang dùng (file), các bản máy chủ đã lưu
let SRC=[];
async function cmpOpen(){const P=VC.price,L=[{n:'Đang sửa (chưa lưu)',c:P.cfg()},{n:'Đang dùng',c:P.orig()}];
  if(VC.srv&&VC.srv.on&&VC.srv.atok()&&VC.srv.cfgInfo){const i=await VC.srv.cfgInfo();if(i&&!i.err){if(i.cfg)L[1]={n:'Đang dùng (máy chủ)',c:P.orig()};for(const h of i.hist||[])if(h.cfg)L.push({n:`Lưu lúc ${VC.when(h.t)} (${h.by})`,c:h.cfg})}}
  if(IMP)L.push({n:'File '+IMP.n,c:IMP.j});SRC=L;const o=k=>L.map((x,i)=>`<option value="${i}"${i===k?' selected':''}>${E(x.n)}</option>`).join('');
  $('cfgCmp').innerHTML=`<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-top:10px"><label style="margin:0">Bảng giá A<select id="cmpA">${o(1)}</select></label><label style="margin:0">Bảng giá B<select id="cmpB">${o(L.length>2?2:0)}</select></label></div><div id="cmpOut"></div>`;cmp()}
function cmp(){const a=SRC[+$('cmpA').value],b=SRC[+$('cmpB').value];if(!a||!b)return;$('cmpOut').innerHTML=fare5(a.c,b.c)+diffTable(a.c,b.c,'A','B','cmpT')}
document.addEventListener('click',e=>{const t=e.target;if(t.id==='cfgExp')exp();else if(t.id==='cfgCmpB')cmpOpen();
  else if(t.id==='cfgImpX'){IMP=null;$('cfgImp').innerHTML=''}
  else if(t.id==='cfgImpGo'&&IMP){VC.price.use(structuredClone(IMP.j));VC.audit('Nhập bảng giá từ file',IMP.n,'','Chưa lưu');$('cfgImp').innerHTML='';VC.toast('Đã nạp bảng giá từ file vào các ô. Xem lại rồi bấm Lưu bảng giá.')}});
document.addEventListener('change',e=>{if(e.target.id==='cfgImpF'&&e.target.files[0]){imp(e.target.files[0]);e.target.value=''}else if(e.target.id==='cmpA'||e.target.id==='cmpB')cmp()});
VC.cfgTool={flat,diff};
})();
