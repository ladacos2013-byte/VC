// Kiểm tra bố cục theo cấu trúc (thay cho so ảnh từng điểm ảnh): font chữ trên máy GitHub khác máy chạy thử nên ảnh luôn lệch vài điểm ảnh,
// còn các lỗi bố cục thật thì đo được trực tiếp: trang tràn ngang, chữ bị cắt trong nút, nút chồng lên nhau, nút quá nhỏ để chạm.
// Trả về danh sách lỗi (rỗng là đạt). Chỉ xét phần tử đang hiện trên màn hình.
async function layout(p){return p.evaluate(()=>{
  const out=[],W=document.documentElement.clientWidth,vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity!==0&&!e.closest('[hidden],.hide,[aria-hidden="true"]')};
  const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).join('.'):''))+' "'+(e.innerText||e.value||e.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,30)+'"';
  if(document.documentElement.scrollWidth>W+1)out.push('trang tràn ngang '+document.documentElement.scrollWidth+'>'+W);
  // Phần tử chạm được: nút, link dạng nút, ô nhập, ô chọn
  // Lớp hiển thị: phần tử cố định/dính (thanh dưới, đầu trang) nằm đè lên nội dung cuộn là chủ ý, chỉ so các phần tử cùng lớp
  const layer=e=>{for(let x=e;x&&x!==document.body;x=x.parentElement){const ps=getComputedStyle(x).position;if(ps==='fixed'||ps==='sticky')return x}return null};
  const inScroll=e=>{for(let x=e.parentElement;x&&x!==document.body;x=x.parentElement){const o=getComputedStyle(x).overflowX;if(o==='auto'||o==='scroll')return true}return false};
  const T=[...document.querySelectorAll('button,a.btn1,a.btn2,a.btn,input:not([type=hidden]),select,[role=tab],[role=option]')].filter(vis).filter(e=>{const r=e.getBoundingClientRect();return r.bottom>0&&r.right>0&&r.left<W});
  for(const e of T){const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    // Chữ bị cắt: nút có nội dung rộng/cao hơn khung mà không cho cuộn
    if(e.tagName==='BUTTON'&&s.overflow!=='visible'&&s.textOverflow!=='ellipsis'&&(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2))out.push('chữ bị cắt: '+name(e));
    if(r.right>W+1&&!inScroll(e))out.push('ra ngoài màn hình: '+name(e));
    // Cỡ tối thiểu 24×24 (WCAG 2.2, 2.5.8); ô tích nằm trong nhãn đủ lớn thì tính theo nhãn
    const lab=e.closest('label'),rr=(e.type==='checkbox'||e.type==='radio')&&lab?lab.getBoundingClientRect():r;
    if(rr.width<24-0.5||rr.height<24-0.5)out.push(`nút nhỏ hơn 24px (${Math.round(rr.width)}×${Math.round(rr.height)}): `+name(e))}
  // Hai phần tử chạm được chồng lên nhau (không tính lồng nhau)
  for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const a=T[i],b=T[j];if(a.contains(b)||b.contains(a)||layer(a)!==layer(b))continue;
    const A=a.getBoundingClientRect(),B=b.getBoundingClientRect(),w=Math.min(A.right,B.right)-Math.max(A.left,B.left),h=Math.min(A.bottom,B.bottom)-Math.max(A.top,B.top);
    if(w>2&&h>2)out.push('chồng nhau: '+name(a)+' / '+name(b))}
  return [...new Set(out)]})}
module.exports={layout};
