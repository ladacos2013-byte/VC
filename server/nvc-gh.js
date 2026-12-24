// Giao lại lần 2 phía máy chủ: tài xế chỉ được đề nghị giờ, người gửi chỉ được đồng ý hoặc từ chối; phí do máy chủ tính theo bảng giá (giaoLai).
// Trả bằng Ví NVC thì máy chủ tự trừ, mỗi đơn một lần. Tài xế và người gửi nhận thông báo.
'use strict';
const GH=require('../vc-gh.js');
module.exports=x=>{const {row,recOf,now,exGet,credit,pushTo}=x,tx=(s,n)=>String(s??'').replace(/[<>]/g,'').trim().slice(0,n),dt=t=>{const d=new Date(t+7*36e5),p=n=>String(n).padStart(2,'0');return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} ngày ${p(d.getUTCDate())}/${p(d.getUTCMonth()+1)}`};
  const vi=o=>+(((recOf(row('users',o.uid))||{}).pays||{}).wallet)||0;
  // r: 'c' người gửi, 'd' tài xế
  function fix(nr,cur,r){if(!nr)return nr;const y={...nr},h=nr.lan2,g=cur&&cur.lan2,t=now(),giu=()=>{if(g)y.lan2=g;else delete y.lan2;return y};if(!h&&!g)return nr;if(!cur||!h)return giu();
    if(r==='d'){const moi=h.st==='wait'&&GH.mo(cur)&&(!g||g.st!=='ok'&&g.st!=='no'&&(g.st!=='wait'||t-g.t>GH.HAN))&&+h.at>t&&+h.at<=t+GH.XA+36e5;if(moi)y.lan2={t,st:'wait',at:+h.at,why:tx(h.why,120)};else giu();return y}
    if(!g||g.st!=='wait'||h.st==='wait')return giu();if(h.st==='no'){y.lan2={...g,st:'no',dt:t};return y}
    if(h.st!=='ok'||!GH.mo(cur)||t-g.t>GH.HAN+6e4){giu();for(const f of ['total','sub','lines','eta','fail'])if(cur[f]!==undefined)y[f]=cur[f];else delete y[f];return y}
    const fee=GH.phi(cur,exGet().giaoLai),z=GH.ap(cur,g,fee,GH.cach(cur,vi(cur),fee),t);return {...z,chat:nr.chat}}
  function changed(o,old){if(!o||!old||o.demo||!o.lan2)return;const h=o.lan2,g=old.lan2;if(g&&g.st===h.st&&g.t===h.t)return;
    if(h.st==='wait'){if(o.uid)pushTo('c:'+o.uid,{title:'🕒 Có giao lại lần 2 không? · '+o.id,body:`${h.why}. Tài xế hẹn giao lại lúc ${dt(h.at)}. Mở đơn để trả lời trong 30 phút.`,url:'index.html?track='+encodeURIComponent(o.id),tag:'gh'+o.id,icon:'icon-192.png'});return}
    if(h.st==='ok'&&h.how==='vi'&&h.fee)credit(o.uid,'gh:'+o.id,'Phí giao lại đơn '+o.id,-h.fee);
    if(o.dId&&(h.st==='ok'||h.st==='no'))pushTo(o.dId,h.st==='ok'?{title:'🕒 Người gửi đồng ý giao lại · '+o.id,body:'Giao lại lúc '+dt(h.at)+'.',url:'driver.html?go=run',tag:'gh'+o.id}:{title:'↩ Người gửi không giao lại · '+o.id,body:'Mang hàng về trả người gửi.',url:'driver.html?go=run',tag:'gh'+o.id})}
  return {fix,changed}};
