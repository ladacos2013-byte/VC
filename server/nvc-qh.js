// Báo quên đồ trên xe (o.quen), đổi giờ hẹn (o.hen), tài xế báo nghỉ thì tự tắt nhận đơn.
// fix() giữ cho khách và tài xế chỉ sửa đúng phần của mình; changed() gửi thông báo; nghi() chạy mỗi 5 phút.
'use strict';
const DAY=864e5,HET={xong:1,dong:1};
module.exports=x=>{const {S,P,J,row,now,exGet,store,audit,pushTo,pushAdm}=x,tx=(s,n)=>String(s??'').replace(/[<>]/g,'').trim().slice(0,n),vd=t=>new Date(t+7*36e5).toISOString().slice(0,10),
  dt=t=>{const d=new Date(t+7*36e5),p=n=>String(n).padStart(2,'0');return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} ngày ${p(d.getUTCDate())}/${p(d.getUTCMonth()+1)}`},keep=(y,c,f)=>{if(c&&c[f]!==undefined)y[f]=c[f];else delete y[f]};
  // r: 'c' khách, 'd' tài xế
  function fix(nr,cur,r){if(!nr||!cur)return nr;const y={...nr},q=nr.quen,c=cur.quen,t=now(),h=nr.hen,g=cur.hen;
    if(q||c){const done=(cur.s|0)===4&&!cur.cancel&&cur.kind==='ride'&&t-((cur.ts||[])[4]||cur.t)<7*DAY;
      if(r==='c'){if(!c&&q&&done&&tx(q.x,200).length>1)y.quen={t,x:tx(q.x,200),p:String(q.p||'').replace(/\D/g,'').slice(0,12),st:'moi'};else if(c&&q&&q.st==='xong'&&!HET[c.st])y.quen={...c,st:'xong',dt:t};else keep(y,cur,'quen')}
      else if(c&&q&&({moi:['co','khong'],co:['tra','khong'],khong:['co']}[c.st]||[]).includes(q.st))y.quen={...c,st:q.st,dt:t};else keep(y,cur,'quen')}
    // Tài xế chỉ đóng chuyến được khi khách không ra xe: đã bấm Đã đến và chờ hết số phút miễn phí. Số phút do máy chủ tính
    if(r==='d'){if(cur.cancel)y.cancel=cur.cancel;else if(nr.cancel){const a=+cur.arr||+nr.arr||0,n=a?Math.floor((Math.min(t,+nr.cancel.t||t)-a)/6e4):0,m=+((exGet().phiCho||{}).mienPhut??10);if(cur.kind==='ride'&&(cur.s|0)===1&&cur.dId&&a&&n>=m)y.cancel={t,by:'Tài xế',why:`Khách không ra xe, tài xế đã chờ ${n} phút`,ra:n};else delete y.cancel}}
    if(r==='c'){if(cur.dId&&(y.at||null)!==(cur.at||null))keep(y,cur,'at'); // tài xế đã nhận: giờ hẹn chỉ đổi khi tài xế đồng ý
      if(h&&h.st==='wait'&&!(g&&g.t===h.t)&&((cur.s|0)>1||cur.arr||cur.cancel||!(+h.at>t)))keep(y,cur,'hen');
      else if(h&&g&&g.t===h.t&&g.st!==h.st&&!(g.st==='wait'&&h.st==='x'))y.hen={...h,st:g.st}}
    else{if(g&&h&&g.st!=='wait')y.hen=g;else if(g&&h&&!['wait','ok','no'].includes(h.st))y.hen=g;else if(!g)delete y.hen;if((y.at||null)!==(cur.at||null)&&!(g&&g.st==='wait'&&h&&h.st==='ok'&&y.at===g.at))keep(y,cur,'at')}
    return y}
  function changed(o,old,by){if(!o||!old||o.demo)return;const q=o.quen,c=old.quen,h=o.hen,g=old.hen,D=(a,b,k)=>o.dId&&pushTo(o.dId,{title:a,body:b,url:'driver.html?go='+k,tag:'qh'+o.id}),C=(a,b)=>o.uid&&pushTo('c:'+o.uid,{title:a,body:b,url:'index.html?track='+encodeURIComponent(o.id),tag:'qh'+o.id,icon:'icon-192.png'});
    if(o.cancel&&o.cancel.ra&&!old.cancel){const G=P((S.kvGet.get('gps:'+o.id)||{}).v),z=G&&G.L&&G.L[G.L.length-1],p=(o.gp||[])[0],R=d=>d*Math.PI/180,km=z&&Array.isArray(p)?12742*Math.asin(Math.sqrt(Math.sin(R(p[0]-z[1])/2)**2+Math.cos(R(z[1]))*Math.cos(R(p[0]))*Math.sin(R(p[1]-z[2])/2)**2)):0;
      C(`Tài xế đã chờ bạn ${o.cancel.ra} phút`,`Chuyến ${o.id} đã đóng vì bạn chưa ra xe. NVC không thu tiền. Cần xe thì bạn đặt lại.`);
      pushAdm({title:'🚷 Khách không ra xe · '+o.id,body:`Tài xế ${(o.drv||[])[0]||''} đã chờ ${o.cancel.ra} phút.`+(km>.5?` Vị trí cuối của tài xế cách điểm đón ${String(Math.round(km*10)/10).replace('.',',')} km, nên gọi hỏi lại.`:''),url:'admin.html?tab=ord',tag:'ra'+o.id})}
    if(q&&(!c||c.st!==q.st)){if(q.st==='moi'){D('🎒 Khách báo quên đồ · '+o.id,q.x+'. Xem trong xe rồi trả lời khách.','new');pushAdm({title:'🎒 Khách báo quên đồ · '+o.id,body:q.x,url:'admin.html?tab=dash',tag:'qh'+o.id})}
      else if(q.st==='co')C('🎒 Tài xế đã tìm thấy đồ của bạn','Mở chuyến '+o.id+' để gọi và hẹn chỗ nhận.');else if(q.st==='khong')C('Tài xế chưa tìm thấy đồ','NVC đang xem tiếp chuyến '+o.id+'.');else if(q.st==='tra')C('Tài xế báo đã trả đồ','Bạn nhận được rồi thì bấm Đã nhận lại ở chuyến '+o.id+'.')}
    if(h&&(!g||g.t!==h.t||g.st!==h.st)){if(h.st==='wait')D('🕒 Khách muốn đổi giờ hẹn · '+o.id,'Giờ mới: '+dt(h.at)+'. Trả lời trong 10 phút.','run');else if(h.st==='ok'&&g&&g.st==='wait')C('Tài xế đồng ý đổi giờ · '+o.id,'Giờ mới: '+dt(h.at)+'.');else if(h.st==='no')C('Tài xế không đổi giờ được · '+o.id,'Đơn vẫn giữ giờ cũ.')}}
  const ca=d=>!(d.fvMode==='don'||(d.fvMode!=='ca'&&d.own&&d.own.loai&&d.own.loai!=='canhan'));
  function nghi(t=now()){const out=[],k=vd(t),hq=vd(t-DAY);for(const r of S.tbl.all('drivers')){const d=P(r.rec);if(!d||d.pend||d.lock||!Array.isArray(d.leave)||!d.leave.length)continue;const key='lv:'+d.id,on=d.leave.find(l=>l&&l.f<=k&&l.t>=k),sv=(S.kvGet.get(key)||{}).v,once=v=>{if(sv===v)return false;S.kvPut.run(key,v);return true};
      if(on&&d.on){if(S.byDh.all('%,'+d.id+',%').some(w=>{const o=P(w.rec);return o&&o.dId===d.id&&!o.cancel&&((o.s|0)>=2&&(o.s|0)<4||(o.s|0)===1&&(!o.at||o.at-t<=30*6e4))}))continue;
        if(ca(d)&&d.fv&&d.fv.day===k&&d.fv.inT&&!d.fv.outT){if(once('anh:'+on.id))pushTo(d.id,{title:'🌴 Hôm nay bạn báo nghỉ',body:'Chụp ảnh kết thúc ca để tắt nhận đơn.',url:'driver.html',tag:'lv'});continue}
        const w=row('drivers',r.key);d.on=false;const z=(d.onLog||[]).find(e=>Array.isArray(e)&&!e[1]);if(z)z[1]=t;store('drivers',r.key,d,'máy chủ',w);audit('máy chủ','Tự tắt nhận đơn: đang báo nghỉ',`${d.n} (${d.id})`);out.push([d.id,'tat']);
        if(once('tat:'+on.id))pushTo(d.id,{title:'🌴 Đã tắt nhận đơn vì bạn báo nghỉ',body:'Muốn làm lại sớm thì bật nhận đơn, app sẽ hỏi kết thúc nghỉ.',url:'driver.html',tag:'lv'})}
      else if(!on&&!d.on&&new Date(t+7*36e5).getUTCHours()>=6){const e=d.leave.find(l=>l&&l.t===hq);if(e&&once('het:'+e.id)){out.push([d.id,'het']);pushTo(d.id,{title:'👋 Bạn đã hết ngày nghỉ',body:'Sẵn sàng thì mở app và bật nhận đơn.',url:'driver.html',tag:'lv'})}}}
    return out}
  return {fix,changed,nghi}};
