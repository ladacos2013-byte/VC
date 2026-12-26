// Đồ ăn: khách đặt món, quán nhận đơn. Quy tắc nằm ở ../vc-da-kt.js. Đơn lưu chung bảng đơn hàng (o.fd), chỉ máy chủ tạo và sửa o.fd.
'use strict';
const D=require('../vc-da-kt.js'),KT=require('../vc-quan-kt.js'),crypto=require('crypto'),DAY=864e5;
module.exports=x=>{const {S,P,J,row,recOf,now,limit,store,audit,viewer,exGet,closed,QN,pushNew,isOpen,pushAdm,pushTo}=x,fm=n=>Math.round(n).toLocaleString('vi-VN')+' đ';
  const cfg=()=>KT.cfgOf(P((S.kvGet.get('quancfg')||{}).v)),due=o=>(+o.total||0)+o.fd.tien;
  // Mã đơn món 60 ngày gần đây theo quán, khỏi quét cả bảng đơn mỗi lần quán hỏi
  const IX=new Map();for(const r of S.ordSince.all(now()-60*DAY)){const o=P(r.rec);if(o&&o.fd)IX.set(o.id,o.fd.q)}
  const lay=id=>recOf(row('orders',id)),cua=q=>[...IX].filter(([,z])=>!q||z===q).map(([id])=>lay(id)).filter(Boolean);
  const Q=(o,title,body)=>{const q=QN.get(o.fd.q);if(q)pushTo('q:'+q.ph,{title,body,url:'quan.html?t=don',tag:'da'+o.id,icon:'icon-192.png'})},C=(o,title,body)=>pushTo('c:'+o.uid,{title,body,url:'index.html?o='+encodeURIComponent(o.id),tag:'c'+o.id,icon:'icon-192.png'});
  function bao(v,o){const f=o.fd;
    if(v==='moi')Q(o,`🍜 Đơn mới ${f.ma} · ${fm(f.tien)}`,'Bấm nhận trong 5 phút, quá giờ đơn tự huỷ.');
    else if(v==='nhan')C(o,`${f.n} đã nhận đơn ${o.id}`,o.paid?'Quán đang làm món.':`Chuyển khoản ${fm(due(o))} trong 15 phút để quán làm món.`);
    else if(v==='xong')C(o,`Món của đơn ${o.id} đã xong`,o.dId?'Tài xế đang tới lấy món.':'NVC đang tìm tài xế cho bạn.');
    else if(v==='huy')C(o,`${f.n} không làm được đơn ${o.id}`,`Lý do: ${o.cancel.why}.${o.paid?' NVC sẽ hoàn tiền cho bạn.':''}`);
    else if(v==='het'){C(o,`Đơn ${o.id} đã huỷ`,`${o.cancel.why}. Bạn chưa mất tiền.`);Q(o,`Đơn ${f.ma} đã huỷ`,o.cancel.why)}}
  const K={now,ex:exGet,cfg,Q:QN.all,get:QN.get,putQ:QN.put,don:u=>S.byOw.all(u).map(r=>P(r.rec)).filter(Boolean),cua,row:id=>lay(id),luu:(o,cu,ai)=>store('orders',o.id,o,ai,cu?row('orders',o.id):null),usr:p=>recOf(row('users',p)),dong:u=>closed({vid:'bike',uid:u}),otp:()=>String(crypto.randomInt(1000,10000)),
    bao:(v,o)=>{bao(v,o);if(v==='nhan'&&isOpen(o))pushNew([o])}};
  function api(b,ip){b=b||{};const {v}=viewer(b.toks);
    if(b.ad){if(!v.a)return [401,{err:'login'}];if(!['chu','kt','cs'].includes(v.a.role))return [403,{err:'role'}];
      if(b.op==='hoan'){if(v.a.role==='cs')return [403,{err:'role'}];const w=row('orders',String(b.id||'')),o=recOf(w);if(!o||!o.fd||!o.cancel||!o.paid||o.fd.hoan)return [404,{err:'none'}];store('orders',o.id,{...o,fd:{...o.fd,hoan:now()}},'a:'+v.a.u,w);audit('a:'+v.a.u,'Đã hoàn tiền đơn món',`${o.id} · ${fm(due(o))}`)}
      const L=cua(),t=now()-DAY,g=o=>({...D.xemD(o),q:o.fd.n,uid:o.uid,tong:due(o)});return [200,{ok:true,L:L.filter(o=>o.t>t).sort((a,b)=>b.t-a.t).slice(0,100).map(g),H:L.filter(o=>o.cancel&&o.paid&&!o.fd.hoan).map(g)}]}
    if(b.qn){if(!v.q)return [401,{err:'login'}];if(b.op!=='don'&&limit('dq:'+v.q,300,6e5))return [429,{err:'wait'}];return D.quan(K,{q:v.q},b)}
    if(limit('da:'+ip,240,6e5)||(b.op==='dat'&&v.c&&limit('dad:'+v.c,20,36e5)))return [429,{err:'wait'}];return D.khach(K,{c:v.c||''},b)}
  // Đơn món đổi do người khác làm: tiền về, tài xế nhận, khách hoặc NVC huỷ, khách báo đã chuyển
  function changed(o,old,by){if(!o||!o.fd)return;IX.set(o.id,o.fd.q);if(!old)return;const f=o.fd;
    if(o.paid&&!old.paid&&!o.cancel)Q(o,`✅ Khách đã trả tiền · đơn ${f.ma}`,f.st==='cho'?'Bấm nhận để NVC gọi tài xế.':'Làm món ngay. NVC đang gọi tài xế.');
    if(o.dId&&!old.dId)Q(o,`🛵 Tài xế ${(o.drv||[])[0]||''} đang tới lấy đơn ${f.ma}`,`Biển số ${(o.drv||[])[1]||''}. Đọc mã ${f.ma} để đưa đúng món.`);
    if(o.ckBao&&!old.ckBao&&!o.paid)pushAdm({title:`🏦 Khách báo đã chuyển ${fm(due(o))}`,body:`Đơn món ${o.id}. Xem sao kê rồi bấm Đã nhận, quán đang chờ để nấu.`,url:'admin.html?tab=ord',tag:'dack'+o.id});
    if(o.vang&&!old.vang)pushAdm({title:`🚪 Tài xế không gặp được khách · ${o.id}`,body:'Đơn món đã kết thúc. Gọi khách và xem ảnh lúc giao.',url:'admin.html?tab=ord',tag:'davang'+o.id});
    if(o.cancel&&!old.cancel){if(!/^q:|^máy chủ/.test(by))Q(o,`❌ Đơn ${f.ma} đã huỷ`,`${o.cancel.by}: ${o.cancel.why||''}. Dừng làm món này.`);if(o.paid)pushAdm({title:`💸 Cần hoàn ${fm(due(o))}`,body:`Đơn món ${o.id} đã huỷ sau khi khách trả tiền. Xem ở tab Quán ăn.`,url:'admin.html?tab=quan',tag:'dahoan'+o.id})}}
  // Khách sửa đơn món: chỉ được đổi người nhận, nhắn tin, báo đã chuyển, huỷ khi chưa trả tiền. Trả null là không cho
  const GIU=['kind','total','sub','lines','disc','promo','pay','from','to','drops','geo','gp','km','vid','veh','cod','codFee','codDrv','at','want','sn','sp','what','pool','biz','eta','t','otp','vang'];
  function khoa(y,cur){if(!cur||!cur.fd)return y;if(y.cancel&&!cur.cancel&&cur.paid||cur.cancel&&!y.cancel)return null;const z={...y};for(const k of GIU)if(cur[k]===undefined)delete z[k];else z[k]=cur[k];return z}
  const quet=()=>D.quet(K,[...IX.keys()].slice(-3000).map(lay).filter(Boolean));
  return {api,changed,khoa,quet,on:()=>!!cfg().kh}};
