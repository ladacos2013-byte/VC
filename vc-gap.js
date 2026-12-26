// NVC – gặp nhau ở điểm đón: khách thấy xe đang ở đâu và nhắn tin ngay trên trang theo dõi; tin nhắn có vị trí thì bấm mở được bản đồ (dùng chung app khách, app tài xế).
(function(){const VC=window.VC;if(!VC||VC.gap)return;const {esc,stage,isRide,isTow}=VC,$=i=>document.getElementById(i);let H=null;
if(window.VCEN){Object.assign(VCEN.D,{'Nhắn tài xế để gặp nhau':'Message your driver to meet up','Bạn tới đâu rồi?':'Where are you now?','Tôi đang ở cổng chính':"I'm at the main gate",'Chờ tôi 2 phút':'Wait 2 minutes for me','Tôi ra ngay':"I'm coming out now",'Hàng ở tầng trệt':'The parcel is on the ground floor','Gọi tôi khi tới nhé':'Call me when you arrive',
'📍 Gửi vị trí của tôi':'📍 Send my location','Đang lấy vị trí…':'Getting your location…','Đã gửi vị trí của bạn cho tài xế':'Your location was sent to the driver','Chưa lấy được vị trí. Cho phép vị trí trong cài đặt trình duyệt rồi thử lại.':'Could not get your location. Allow location in your browser settings and try again.',
'📍 Vị trí của tôi':'📍 My location','Xem trên bản đồ':'View on map','📍 Đã gửi vị trí':'📍 Location sent','Bấm một câu có sẵn hoặc gõ tin.':'Tap a ready-made message or type one.','Tin nhắn với tài xế':'Messages with the driver',
'Tài xế đã ở điểm đón. Bạn ra xe nhé.':'Your driver is at the pickup point. Please come out.','Tài xế đã ở điểm lấy hàng.':'Your driver is at the pickup point.','Tài xế chưa gửi vị trí. Bạn nhắn hỏi tài xế tới đâu rồi.':'The driver has not shared a location yet. Send a message to ask.','Vị trí tài xế là ước tính, cập nhật mỗi phút.':'The driver position is an estimate, updated every minute.',
'Em tới điểm đón rồi, anh chị ra xe giúp em':'I am at the pickup point, please come out','Anh chị đứng ở đâu ạ?':'Where are you standing?'});
VCEN.P.unshift([/^🚗 Tài xế cách (điểm đón|điểm lấy hàng) khoảng ([\d,]+) km · chừng (\d+) phút$/,(m,a,k,p)=>`🚗 Driver is about ${k.replace(',','.')} km from the pickup point · ${p} min`])}
const RE=/^(.*?):? ?https:\/\/www\.google\.com\/maps\?q=(-?\d+\.\d+),(-?\d+\.\d+)$/;
// Nội dung tin: vị trí thành nút mở bản đồ; tt: bản chữ gọn cho thông báo
const tx=x=>{const m=RE.exec(String(x||''));return m?`<span>${esc(m[1])}</span><br><a href="https://www.google.com/maps?q=${m[2]},${m[3]}" target="_blank" rel="noopener" style="color:inherit;font-weight:700;display:inline-block;padding:8px 0">Xem trên bản đồ</a>`:esc(x)},tt=x=>RE.test(String(x||''))?'📍 Đã gửi vị trí':String(x||'');
const cau=o=>isRide(o)?['Tôi ra ngay','Bạn tới đâu rồi?','Tôi đang ở cổng chính','Chờ tôi 2 phút']:['Bạn tới đâu rồi?','Tôi ra ngay','Hàng ở tầng trệt','Gọi tôi khi tới nhé'];
const cauD=o=>['Tôi đang đến',isRide(o)?'Em tới điểm đón rồi, anh chị ra xe giúp em':'Tôi đã tới nơi','Kẹt xe, tới trễ 10 phút',isRide(o)?'Anh chị đứng ở đâu ạ?':'Anh chị ra nhận hàng giúp em'];
// Chạy với máy chủ thì chỉ hiện vị trí thật máy tài xế gửi về, không vẽ vị trí ước tính ở bước tìm nhau
const pos=o=>VC.srv&&VC.srv.on?VC.realPos(o):VC.livePos(o);
function map(o){if(!VC.geoOk(o))return '';const R=isRide(o),a=o.gp[0],d=pos(o),P=[{p:a,k:'a',t:R?'Đ':'L',title:(R?'Điểm đón: ':'Lấy hàng: ')+o.from}];
  if(d)P.push({p:d,k:'d',t:isTow(o)?'🚨':/bike|máy/i.test(o.vid+o.veh)?'🛵':'🚗',title:VC.realPos(o)?'Vị trí tài xế':'Tài xế (vị trí ước tính)'});
  return VC.mapSvg(P,{line:d?[d,a]:[],dash:1,h:320,label:`Bản đồ ${R?'chuyến':'đơn'} ${o.id}`})}
function txt(o){const R=isRide(o),w=R?'điểm đón':'điểm lấy hàng';if(o.arr)return R?'Tài xế đã ở điểm đón. Bạn ra xe nhé.':'Tài xế đã ở điểm lấy hàng.';if(!VC.geoOk(o))return '';const r=VC.realPos(o);
  if(!r)return VC.srv&&VC.srv.on?'Tài xế chưa gửi vị trí. Bạn nhắn hỏi tài xế tới đâu rồi.':'Vị trí tài xế là ước tính, cập nhật mỗi phút.';
  const k=VC.hav(r,o.gp[0]);return `🚗 Tài xế cách ${w} khoảng ${(Math.max(.1,Math.round(k*10)/10)+'').replace('.',',')} km · chừng ${Math.max(1,Math.round(k/25*60))} phút`}
const msgs=(o,n)=>(o.chat||[]).slice(-n).map(m=>`<div class="msg${m.f==='c'?' me':''}">${tx(m.x)}<small>${VC.when(m.t).slice(0,5)}</small></div>`).join('');
// Khung nằm trong thẻ theo dõi khi tài xế đang đến: mượn khung tài xế (#drv) và bản đồ (#rmap) của trang, xong bước này thì trả về chỗ cũ
function ui(o){const g=$('gapB');if(!g)return;const on=!!H&&stage(o)===1&&!!o.drv,end=$('stD'),back=()=>{if(!g.dataset.id)return;end.before($('rmap'),$('drv'));g.innerHTML='';delete g.dataset.id;delete g._k};
  $('vTrack').classList.toggle('gap',on);$('vTrack').classList.toggle('toi',on&&!!o.arr); // xe đang đến: khung gặp tài xế trên cùng; tới nơi: mã lên xe trên cùng
  if(!on)return back();
  if(g.dataset.id!==o.id){back();g.dataset.id=o.id;g.innerHTML=`<div id="gapD"></div><p id="gapT" role="status"></p><h3>Nhắn tài xế để gặp nhau</h3><div class="chat" id="gapL" role="log" aria-label="Tin nhắn với tài xế" tabindex="0"></div>
    <div class="chips" id="gapQ">${cau(o).map(q=>`<button class="chip" data-gq="${q}">${q}</button>`).join('')}</div>
    <div class="inrow"><input id="gapI" maxlength="300" aria-label="Nhập tin nhắn" placeholder="Nhập tin nhắn" autocomplete="off"><button class="btn1" id="gapG" style="width:auto;margin:0;padding:0 18px">Gửi</button></div><button class="btn2" id="gapP" style="width:100%;margin-top:8px">📍 Gửi vị trí của tôi</button>`;
    $('gapD').append($('drv'));$('gapT').after($('rmap'));
    const go=x=>{x=String(x||'').trim();if(x)H.send(o.id,x)};
    $('gapQ').onclick=e=>{const b=e.target.closest('[data-gq]');if(b)go(b.dataset.gq)};$('gapG').onclick=()=>{go($('gapI').value);$('gapI').value=''};$('gapI').onkeydown=e=>{if(e.key==='Enter'){go(e.target.value);e.target.value=''}};
    $('gapP').onclick=()=>here(o.id)}
  const T=txt(o);if($('gapT').textContent!==T)$('gapT').textContent=T;$('gapT').classList.toggle('hide',!T);
  const k=JSON.stringify(o.chat||[]);if(g._k!==k){g._k=k;const l=$('gapL');l.innerHTML=msgs(o,4)||'<p class="mute" style="margin:0">Bấm một câu có sẵn hoặc gõ tin.</p>';l.scrollTop=l.scrollHeight}
  if(!document.hidden)H.seen(o)}
function here(id){const b=$('gapP'),no=()=>{b.disabled=false;b.textContent='📍 Gửi vị trí của tôi';VC.toast('Chưa lấy được vị trí. Cho phép vị trí trong cài đặt trình duyệt rồi thử lại.',4000)};if(!navigator.geolocation)return no();b.disabled=true;b.textContent='Đang lấy vị trí…';
  navigator.geolocation.getCurrentPosition(p=>{b.disabled=false;b.textContent='📍 Gửi vị trí của tôi';H.send(id,`📍 Vị trí của tôi: https://www.google.com/maps?q=${p.coords.latitude.toFixed(5)},${p.coords.longitude.toFixed(5)}`);VC.toast('Đã gửi vị trí của bạn cho tài xế')},no,{enableHighAccuracy:true,timeout:12000,maximumAge:15000})}
VC.gap={init(h){H=h},ui,map,tx,tt,cau,cauD}})();
