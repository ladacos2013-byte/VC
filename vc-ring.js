// App tài xế: chuông báo đơn mới. Kêu to, lặp lại (kèm rung) tới khi tài xế bấm Nhận / Bỏ qua, đơn không còn chờ, hoặc hết 30 giây.
// Trình duyệt chỉ cho phát tiếng sau lần chạm đầu tiên vào app, nên mở khoá âm thanh ở lần chạm đó.
(()=>{const VC=window.VC;if(!VC)return;
let ctx=null,tm=0,end=0,ok=null,kd='';
const ac=()=>{try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume()}catch(e){}return ctx};
addEventListener('pointerdown',ac,{once:true,capture:true});
// Một hồi chuông: 3 tiếng hai nốt cao, to, dễ nghe giữa tiếng xe
// Cuốc về nhà (tài xế đang bật "về nhà"): 3 nốt đi lên Đô–Mi–Son, êm hơn, rung 3 nhịp ngắn, nghe là biết không cần nhìn màn hình
function home(){const c=ac();VC.ring.kind='home';if(c){const t0=c.currentTime;for(const [f,dt] of [[523,0],[659,.18],[784,.36],[1047,.54]]){const o=c.createOscillator(),g=c.createGain(),t=t0+dt;
    o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.6,t+.02);g.gain.linearRampToValueAtTime(0,t+.3);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+.32)}}
  try{navigator.vibrate&&navigator.vibrate([150,80,150,80,600])}catch(e){}}
function tone(){if(kd==='home')return home();VC.ring.kind='new';const c=ac();if(!c)return;const t0=c.currentTime;
  for(let i=0;i<3;i++)for(const [f,dt] of [[988,0],[1319,.13]]){const o=c.createOscillator(),g=c.createGain(),t=t0+i*.32+dt;
    o.type='square';o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.5,t+.01);g.gain.setValueAtTime(.5,t+.11);g.gain.linearRampToValueAtTime(0,t+.13);
    o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+.14)}
  try{navigator.vibrate&&navigator.vibrate([400,150,400,150,400])}catch(e){}}
function stop(){clearInterval(tm);tm=0;ok=null;try{navigator.vibrate&&navigator.vibrate(0)}catch(e){}}
// still(): đơn còn chờ mình nhận không; trả false thì thôi kêu
function start(still,ms,k){stop();kd=k||'';ok=still||null;end=Date.now()+(ms||30000);tone();
  tm=setInterval(()=>{if(Date.now()>end||(ok&&!ok())){stop();return}tone()},kd==='home'?2200:1600)}
VC.ring={start,stop,test:()=>start(null,4500),get on(){return !!tm}};
// Bấm bất cứ đâu trong app (Nhận, Bỏ qua, xem đơn) thì tắt chuông
addEventListener('click',e=>{if(tm&&!e.target.closest('#dRing'))stop()},true);
document.addEventListener('click',e=>{if(e.target.closest('#dRing')){ac();VC.ring.test()}});
})();
