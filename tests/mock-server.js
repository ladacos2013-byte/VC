// Máy chủ giả cho đồng bộ (vc-data.js): giữ dữ liệu trong bộ nhớ, đúng giao thức máy chủ thật cần làm.
// Dùng trong kiểm thử (unit: gọi thẳng makeServer().handle, e2e: chạy http) và để thử tay:
//   node tests/mock-server.js 8766   rồi ở trang quản trị › Sao lưu › Đồng bộ máy chủ nhập http://localhost:8766
//
// Giao thức: POST /sync, thân JSON {client, since, changes:[{tbl, key, rec, base}]}
//   tbl: orders | users | drivers | tickets | promos; key: mã bản ghi; rec: bản ghi (null = xoá)
//   base: số thứ tự máy chủ (sv) của bản ghi mà máy gửi đã biết, 0 nếu chưa từng thấy
// Máy chủ: bản ghi chưa có hoặc sv đúng bằng base thì nhận (sv mới = số thứ tự chung tăng dần),
//   khác base thì báo xung đột kèm bản đang có để máy gửi tự gộp rồi gửi lại.
// Trả về {ok:[{tbl,key,sv}], conflicts:[{tbl,key,rec,sv}], changes:[{tbl,key,rec,sv}] (bản ghi đổi sau since,
//   trừ bản vừa nhận từ chính máy này), cursor: số thứ tự mới nhất}
// GET /dump: toàn bộ dữ liệu (để kiểm thử xem); POST /reset: xoá hết.
const TBL=['orders','users','drivers','tickets','promos'];
function makeServer(){let seq=0,R=new Map(),hits=0;
  const id=(t,k)=>t+'\t'+k;
  function handle(b){hits++;if(!b||!Array.isArray(b.changes))return {error:'bad request'};
    const ok=[],conflicts=[],mine=new Set();
    for(const c of b.changes){if(!TBL.includes(c.tbl)||c.key==null||c.key==='')continue;const k=id(c.tbl,c.key),cur=R.get(k);
      if(cur&&cur.sv!==(c.base||0)){conflicts.push({tbl:c.tbl,key:c.key,rec:cur.rec,sv:cur.sv});continue}
      if(!cur&&c.base&&c.rec==null){ok.push({tbl:c.tbl,key:c.key,sv:0});continue} // xoá bản ghi máy chủ không có
      const sv=++seq;R.set(k,{tbl:c.tbl,key:c.key,rec:c.rec==null?null:c.rec,sv,by:b.client});ok.push({tbl:c.tbl,key:c.key,sv});mine.add(k)}
    const since=+b.since||0,changes=[];
    for(const [k,x] of R)if(x.sv>since&&!mine.has(k))changes.push({tbl:x.tbl,key:x.key,rec:x.rec,sv:x.sv});
    changes.sort((a,b)=>a.sv-b.sv);return {ok,conflicts,changes,cursor:seq}}
  const dump=()=>{const o={};for(const t of TBL)o[t]={};for(const x of R.values())if(x.rec!=null)o[x.tbl][x.key]={...x.rec,_sv:x.sv};return {seq,hits,tables:o}};
  return {handle,dump,reset(){seq=0;R=new Map();hits=0}}}

function listen(port){const http=require('http'),S=makeServer();
  const srv=http.createServer((q,r)=>{r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','content-type');r.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
    if(q.method==='OPTIONS'){r.writeHead(204);return r.end()}
    const out=(c,j)=>{r.writeHead(c,{'content-type':'application/json'});r.end(JSON.stringify(j))};
    if(q.method==='GET'&&q.url.startsWith('/dump'))return out(200,S.dump());
    if(q.method==='POST'&&q.url.startsWith('/reset')){S.reset();return out(200,{ok:true})}
    if(q.method!=='POST'||!q.url.startsWith('/sync'))return out(404,{error:'not found'});
    let s='';q.on('data',d=>{s+=d;if(s.length>50e6)q.destroy()});q.on('end',()=>{let b;try{b=JSON.parse(s)}catch(e){return out(400,{error:'bad json'})}
      const res=S.handle(b);out(res.error?400:200,res)})});
  return new Promise(res=>srv.listen(port,()=>res({srv,S,close:()=>new Promise(r=>srv.close(r))})))}
module.exports={makeServer,listen};
if(require.main===module){const p=+process.argv[2]||8766;listen(p).then(()=>console.log('Máy chủ giả NVC: http://localhost:'+p+' (Ctrl+C để dừng)'))}
