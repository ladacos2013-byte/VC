// NVC – hiệu ứng khi chạm nút của app khách: cực quang (#aiGo), sóng nước (#promoGo), tia điện (#go). Kiểu lúc nghỉ nằm trong index.html.
// Chỉ là hình: chạy từ lúc ngón tay chạm xuống, không giữ lệnh của nút lại. Máy bật giảm chuyển động thì không chạy.
(function(){const VC=window.VC;if(!VC||VC.hu)return;const MS=850,it=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
document.head.insertAdjacentHTML('beforeend',`<style>
.aiH .hu{background:linear-gradient(180deg,#0a6fbd,#4438d8 50%,#b3207c);box-shadow:0 0 22px #5a5cff99}.aiH .hu::before,.aiH .hu::after{width:86%}
#promoGo.hu{color:#004a9f}#promoGo.hu::before,#promoGo.hu::after{clip-path:ellipse(130% 190% at 40% 100%)}
#go.hu{box-shadow:0 0 22px #18c8f0aa,inset 0 0 20px #1a7bff}#go.hu>span{text-shadow:0 0 12px #18c8f0}
.tia{position:absolute;inset:-14px;width:calc(100% + 28px);height:calc(100% + 28px);pointer-events:none;overflow:visible}.tia polyline{fill:none;stroke:#18c8f0;stroke-width:2.4;stroke-linejoin:round;filter:drop-shadow(0 0 3px #18c8f0)}.tia :nth-child(4n){stroke:#a06bff}</style>`);
// Tia điện chạy dọc mép trên và mép dưới của nút, vẽ lại mỗi 70 ms
function tia(b){const s=document.createElementNS('http://www.w3.org/2000/svg','svg'),W=b.offsetWidth,H=b.offsetHeight,R=Math.random;s.setAttribute('class','tia');s.setAttribute('aria-hidden','true');b.append(s);
  const ve=()=>{let h='';for(let i=0;i<7;i++){const x=34+R()*(W-90),y=14+(i%2?1:H-1);let p=`${x},${y}`;for(let k=1;k<6;k++)p+=` ${x+k*(8+R()*3)},${y+(k<5?(R()-.5)*20:0)}`;h+=`<polyline points="${p}"/>`}s.innerHTML=h};
  ve();const t=setInterval(ve,70);return ()=>{clearInterval(t);s.remove()}}
const DANG=new WeakMap();
function chay(b){if(b.disabled||it())return;const c=DANG.get(b);if(c)c();b.classList.add('hu');const x=b.id==='go'?tia(b):null,t=setTimeout(()=>c2(),MS),c2=()=>{clearTimeout(t);if(x)x();b.classList.remove('hu');DANG.delete(b)};DANG.set(b,c2)}
const nut=e=>e.target.closest&&e.target.closest('#aiGo,#promoGo,#go');
document.addEventListener('pointerdown',e=>{const b=nut(e);if(b)chay(b)},{passive:true});
document.addEventListener('click',e=>{const b=e.detail===0&&nut(e);if(b)chay(b)},true); // bấm bằng phím Enter
VC.hu={chay};
})();
