// NVC – app khách: đếm ẩn danh (máy xem giá, máy đặt đơn: mỗi máy một lần mỗi ngày, không kèm tên hay số điện thoại) và câu hỏi khảo sát ngắn sau khi đánh giá.
(function(){const VC=window.VC;if(!VC||VC.ks)return;
const {esc,toast}=VC,srv=()=>!!(VC.srv&&VC.srv.on),me=()=>VC.load(VC.K.sess,null);
function dem(k){const d=VC.dKey(Date.now()),x=VC.load('vc_demk',{});if(x.d!==d){x.d=d;x.k={}}if(x.k[k])return;x.k[k]=1;VC.save('vc_demk',x);
  if(srv())VC.srv.cu('dem',{k}).catch(()=>{});else{const L=VC.load('vc_dem',{});L[d]=L[d]||{};L[d][k]=(L[d][k]||0)+1;for(const o of Object.keys(L).sort().slice(0,-60))delete L[o];VC.save('vc_dem',L)}}
let Q=null,at=0,busy=false;
async function get(){if(srv()){const r=await VC.srv.cu('sv',{}).catch(()=>null);return r&&r.ok?r.q:null}const s=VC.load('vc_sv',{}),p=me();return s.q&&s.q.on&&p&&(s.m||{})[p]==null?s.q:null}
// Chỉ hiện sau khi khách đã đánh giá đơn; bấm Bỏ qua thì không hỏi lại câu đó trên máy này
function rn(box){if(!box||box.querySelector('#ksQ'))return;if(!Q&&!busy&&Date.now()-at>6e4){at=Date.now();busy=true;get().then(q=>{busy=false;Q=q;if(q&&box.isConnected)rn(box)},()=>{busy=false})}
  if(!Q||VC.load('vc_ksx','')===Q.id)return;box.insertAdjacentHTML('beforeend',`<div id="ksQ" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"><b data-raw>${esc(Q.q)}</b><div class="chips" style="margin-top:8px">${Q.c.map((c,i)=>`<button class="chip" data-ks="${i}" data-raw>${esc(c)}</button>`).join('')}</div><button class="link" data-ks="x">Bỏ qua</button></div>`)}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-ks]');if(!b||!Q)return;const id=Q.id;if(b.dataset.ks!=='x'){const i=+b.dataset.ks;b.disabled=true;if(srv()){const r=await VC.srv.cu('sv',{op:'tl',id,i}).catch(()=>null);if(!r||!r.ok){b.disabled=false;toast('Chưa gửi được, thử lại');return}}else{const s=VC.load('vc_sv',{}),p=me();if(s.q&&s.q.id===id&&p){s.m=s.m||{};s.m[p]=i;VC.save('vc_sv',s)}}toast('Cảm ơn bạn đã trả lời')}
  VC.save('vc_ksx',id);Q=null;document.querySelectorAll('#ksQ').forEach(x=>x.remove()) /* thẻ đánh giá có thể vừa vẽ lại khi bấm */});
VC.ks={dem,rn};
})();
