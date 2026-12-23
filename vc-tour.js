// Hướng dẫn lần đầu dùng app (tách khỏi vc-core.js: chỉ cần lúc mới cài hoặc bấm nút "?"). VC.tour trong lõi nạp file này khi cần.
// Hộp thoại vài bước S = [[biểu tượng, tiêu đề, nội dung]]; xem xong thì lưu localStorage[key]. Đóng bằng Bỏ qua, Esc hoặc xong bước cuối; trả tiêu điểm về chỗ cũ.
(()=>{const VC=window.VC;if(!VC)return;
VC._tour=function(key,S,force){if(!force&&localStorage.getItem(key))return false;document.getElementById('tour')?.remove();
  if(!document.getElementById('tourCss')){const c=document.createElement('style');c.id='tourCss';c.textContent=`.tourW{position:fixed;inset:0;z-index:90;background:rgb(0 0 0/.55);display:grid;place-items:center;padding:16px}
.tourB{background:var(--card);color:var(--ink);border-radius:20px;max-width:380px;width:100%;padding:22px 20px 16px;box-shadow:0 12px 40px rgb(0 0 0/.35);text-align:center}
.tourI{font-size:44px;line-height:1.1}.tourB h2{margin:8px 0 6px;font-size:20px}.tourB p{margin:0;color:var(--ink);line-height:1.5}
.tourD{display:flex;gap:6px;justify-content:center;margin:14px 0 4px}.tourD i{width:8px;height:8px;border-radius:99px;background:var(--line)}.tourD i.on{background:#0b5cad;width:20px}
.tourN{font-size:13px;color:var(--mute);margin:4px 0 0!important}.tourA{display:grid;grid-template-columns:1fr 1.4fr;gap:8px;margin-top:12px}
.tourA button{min-height:46px;border-radius:12px;font:inherit;font-weight:700;cursor:pointer}.tourS{background:transparent;border:1.5px solid var(--line);color:var(--ink)}.tourG{background:#0b5cad;border:0;color:#fff}`;document.head.append(c)}
  const prev=document.activeElement,w=document.createElement('div');let i=0;w.id='tour';w.className='tourW';
  w.innerHTML=`<div class="tourB" role="dialog" aria-modal="true" aria-labelledby="tourH" aria-describedby="tourP"><div class="tourI" aria-hidden="true"></div><h2 id="tourH"></h2><p id="tourP"></p><div class="tourD" aria-hidden="true">${S.map(()=>'<i></i>').join('')}</div><p class="tourN"></p><div class="tourA"><button type="button" class="tourS">Bỏ qua</button><button type="button" class="tourG">Tiếp</button></div></div>`;
  const q=s=>w.querySelector(s),end=()=>{localStorage.setItem(key,String(Date.now()));w.remove();document.removeEventListener('keydown',kd,true);if(prev&&prev.focus)try{prev.focus()}catch(e){}};
  const put=()=>{const [ic,h,p]=S[i];q('.tourI').textContent=ic;q('#tourH').textContent=h;q('#tourP').textContent=p;q('.tourN').textContent=`Bước ${i+1}/${S.length}`;
    w.querySelectorAll('.tourD i').forEach((x,k)=>x.classList.toggle('on',k===i));q('.tourG').textContent=i===S.length-1?'Bắt đầu dùng':'Tiếp';q('.tourS').textContent=i?'Quay lại':'Bỏ qua';q('.tourG').focus()};
  const kd=e=>{if(e.key==='Escape'){e.preventDefault();end()}else if(e.key==='Tab'){const B=[q('.tourS'),q('.tourG')],k=B.indexOf(document.activeElement);e.preventDefault();B[(k+1)%2].focus()}};
  q('.tourG').onclick=()=>{if(i<S.length-1){i++;put()}else end()};q('.tourS').onclick=()=>{if(i){i--;put()}else end()};
  document.addEventListener('keydown',kd,true);document.body.append(w);put();
  return true};
})();
