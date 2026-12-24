// Nhân viên xin tệp có đủ số khách: gửi tệp đang có (số tạm) kèm lý do, chủ duyệt thì tải được đúng một lần trong 24 giờ. Mọi bước đều ghi nhật ký.
// kv: tep = danh sách yêu cầu · tep:<id> = nội dung (đủ số), xoá ngay khi tải xong, bị từ chối hoặc hết hạn
'use strict';
const crypto=require('crypto'),DAY=864e5,MAX=3e6;
module.exports=x=>{const {S,P,J,now,audit,viewer,xs,exOk,drvPh,chu,pushTo}=x,ds=()=>P((S.kvGet.get('tep')||{}).v)||[],luu=L=>S.kvPut.run('tep',J(L.slice(-200))),bo=id=>S.kvDel.run('tep:'+id),tx=(s,n)=>String(s??'').replace(/[<>\r\n]/g,' ').trim().slice(0,n);
  function sweep(){const L=ds(),t=now();let ch=0;for(const z of L)if(z.st==='cho'&&t-z.t>7*DAY||z.st==='ok'&&t-z.dt>DAY){z.st='het';delete z.m;bo(z.id);ch=1}const K=L.filter(z=>t-z.t<60*DAY);if(ch||K.length<L.length)luu(K);return ch}
  const xem=la=>z=>({...(la&&z.m?{m:z.m}:{}),id:z.id,u:z.u,f:z.f,n:z.n,why:z.why,t:z.t,st:z.st,dt:z.dt||0});
  function api(b){const {v}=viewer(b&&b.toks);if(!v.a)return [401,{err:'login'}];const u=v.a.u,la=v.a.role==='chu',who='a:'+u;sweep();const L=ds();
    if(b.op==='xin'){if(la)return [400,{err:'chu'}];if(!exOk(v.a))return [403,{err:'noex'}];const s=String(b.tx||''),why=tx(b.why,200),f=tx(b.f,80).replace(/[^\p{L}\d ._()-]/gu,'');if(!f||why.length<5)return [400,{err:'why'}];if(s.length>MAX)return [413,{err:'to'}];
      if(L.filter(z=>z.u===u&&z.st==='cho').length>=3)return [429,{err:'nhieu'}];const du=xs().vao(s),n=[...xs().so(du)].filter(p=>!drvPh().has(p)).length;if(!n)return [400,{err:'khong'}];
      const z={id:crypto.randomBytes(9).toString('base64url'),u,f,n,why,t:now(),st:'cho',m:du.replace(/^\ufeff/,'').slice(0,300)};S.kvPut.run('tep:'+z.id,J({s:du,k:/^[\w/;=.+ -]{0,60}$/.test(b.k||'')?b.k||'':''}));luu([...L,z]);audit(who,'Xin tệp đủ số khách',`${f} · ${n} khách · ${why}`);chu({title:'📄 Nhân viên xin tệp đủ số khách',body:`${u} xin ${f} (${n} khách): ${why}`,url:'admin.html?tab=sec',tag:'tep'+z.id});return [200,{ok:true,id:z.id,n}]}
    if(b.op==='duyet'){if(!la)return [403,{err:'chu'}];const z=L.find(q=>q.id===b.id&&q.st==='cho');if(!z)return [404,{err:'none'}];z.st=b.y?'ok':'no';delete z.m;z.dt=now();if(!b.y)bo(z.id);luu(L);audit(who,b.y?'Duyệt tệp đủ số khách':'Từ chối tệp đủ số khách',`${z.u} · ${z.f} · ${z.n} khách`);
      pushTo('a:'+z.u,b.y?{title:'📄 Chủ đã duyệt tệp đủ số',body:`${z.f}: tải một lần trong 24 giờ, ở tab Tổng quan.`,url:'admin.html?tab=dash',tag:'tep'+z.id}:{title:'📄 Chủ chưa duyệt tệp đủ số',body:z.f,url:'admin.html?tab=dash',tag:'tep'+z.id});return [200,{ok:true}]}
    if(b.op==='lay'){const z=L.find(q=>q.id===b.id&&q.u===u&&q.st==='ok');if(!z)return [404,{err:'none'}];if(!exOk(v.a))return [403,{err:'noex'}];const c=P((S.kvGet.get('tep:'+z.id)||{}).v);bo(z.id);z.st='xong';z.dt=now();luu(L);if(!c)return [404,{err:'none'}];audit(who,'Tải tệp đủ số khách',`${z.f} · ${z.n} khách`);return [200,{ok:true,f:z.f,s:c.s,k:c.k}]}
    return [200,{ok:true,L:L.filter(z=>la||z.u===u&&now()-(z.dt||z.t)<7*DAY).slice(-50).reverse().map(xem(la))}]}
  return {api,sweep}};
