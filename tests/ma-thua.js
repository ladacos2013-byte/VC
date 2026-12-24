// Tìm mã thừa: hàm khai báo mà không nơi nào gọi, tệp js không trang nào dùng. Chạy: node tests/ma-thua.js (cũng chạy trong tests/unit.js).
// Tệp lõi không quét ở đây vì nó xuất hàm cho cả ba trang; hàm chỉ lõi dùng thì khai vào LOI.
const fs=require('fs'),path=require('path'),ROOT=path.join(__dirname,'..'),LOI=new Set([]);
const files=()=>fs.readdirSync(ROOT).filter(f=>/\.(html|js)$/.test(f)&&!/^(en|vc-core)/.test(f));
function thua(T){const all=Object.values(T).join('\n'),dem=n=>(all.match(new RegExp('(?<![\\w$])'+n.replace(/\$/g,'\\$')+'(?![\\w$])','g'))||[]).length,out=[];
  for(const [f,s] of Object.entries(T)){const N=new Set();for(const m of s.matchAll(/function\s+([A-Za-z_$][\w$]*)/g))N.add(m[1]);
    for(const m of s.matchAll(/(?:const|let|,|;)\s*([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^()]*\)|[a-zA-Z_]\w*)\s*=>/g))N.add(m[1]);
    for(const n of N)if(dem(n)<2&&!LOI.has(n))out.push(f+': '+n)}
  return out}
function mocoi(T){const all=Object.values(T).join('\n');return Object.keys(T).filter(f=>f.endsWith('.js')&&!['sw.js'].includes(f)&&all.split(f).length<2+(T[f].includes(f)?1:0))}
const doc=()=>Object.fromEntries(files().map(f=>[f,fs.readFileSync(path.join(ROOT,f),'utf8')]));
module.exports={thua,mocoi,doc};
if(require.main===module){const T=doc(),A=thua(T),B=mocoi(T);console.log(A.length||B.length?[...A,...B.map(f=>'tệp không ai dùng: '+f)].join('\n'):'Không có mã thừa');process.exit(A.length||B.length?1:0)}
