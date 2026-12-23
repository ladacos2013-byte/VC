// Tóm tắt thời gian chạy CI: mỗi phần mất bao lâu, so với lần chạy thành công gần nhất trên main.
// Phần nào chậm hơn quá 30% (và quá 20 giây) thì đánh dấu ⚠️, để thấy sớm kiểm thử bị chậm dần.
// Chạy trên GitHub Actions (bước cuối của workflow): cần GH_TOKEN, REPO, RUN; ghi vào GITHUB_STEP_SUMMARY.
const sec=j=>j&&j.started_at&&j.completed_at?Math.round((new Date(j.completed_at)-new Date(j.started_at))/1000):null;
const mmss=s=>s==null?'–':`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
// cur, prev: danh sách job ({name, started_at, completed_at, conclusion}) của lần này và lần trước
// Bước cài đặt (dựng máy, tải mã, cài Node/Playwright/Chromium, bộ nhớ đệm): tính riêng, không đánh dấu chậm (phụ thuộc mạng của GitHub, không phải kiểm thử)
const SETUP=/^(Set up job|Complete job|Post |Run actions\/|Cài |Mở máy chủ thử)/;
const split=j=>{const S=(j&&j.steps)||[];if(!S.length)return {test:sec(j),setup:null};let t=0,u=0;for(const x of S){const v=sec(x);if(v==null)continue;if(SETUP.test(x.name))u+=v;else t+=v}return {test:t,setup:u}};
function table(cur,prev){const P={};for(const j of prev||[])P[j.name]=split(j).test;let slow=0;
  const rows=cur.filter(j=>j.conclusion!=='skipped').map(j=>{const {test:a,setup:u}=split(j),b=P[j.name],d=a!=null&&b!=null?a-b:null,bad=d!=null&&b>0&&d>20&&d/b>0.3;if(bad)slow++;
    return `| ${bad?'⚠️ ':''}${j.name} | ${mmss(a)} | ${mmss(b??null)} | ${d==null?'–':(d>=0?'+':'−')+Math.abs(d)+' s'+(b>0?` (${d>=0?'+':'−'}${Math.abs(Math.round(d/b*100))}%)`:'')} | ${mmss(u)} |`});
  const all=cur.map(sec).filter(x=>x!=null),longest=all.length?Math.max(...all):null;
  return {slow,md:`### Thời gian kiểm thử\n\nPhần lâu nhất (cả cài đặt): ${mmss(longest)}.${slow?` **${slow} phần kiểm thử chậm hơn lần trước quá 30%.**`:' Không phần kiểm thử nào chậm đi đáng kể.'} Cột Cài đặt (dựng máy, cài Chromium…) không tính vào so sánh.\n\n| Phần | Kiểm thử lần này | Lần trước (main) | Chênh | Cài đặt |\n|---|---|---|---|---|\n${rows.join('\n')}\n`}}
// Chập chờn: cùng một commit, phần đó có lần lỗi và có lần đạt (chạy lại cả lần chạy hoặc chạy lại phần lỗi). G: [{sha, jobs:[{name,conclusion}]}] (mọi lần thử)
function flaky(G){const S={};for(const g of G||[]){const s=S[g.sha]=S[g.sha]||{};for(const j of g.jobs||[])(s[j.name]=s[j.name]||new Set()).add(j.conclusion)}
  const F={};for(const s of Object.values(S))for(const [n,c] of Object.entries(s))if(c.has('failure')&&c.has('success'))F[n]=(F[n]||0)+1;return F}
const flakyMd=(F,n)=>{const L=Object.entries(F).sort((a,b)=>b[1]-a[1]);return L.length?`\n**Chập chờn** (${n} lần chạy gần đây, lỗi rồi chạy lại cùng commit thì đạt): ${L.map(([k,v])=>`${k} ${v} lần`).join(', ')}. Nên sửa tận gốc.\n`:`\nKhông phần nào chập chờn trong ${n} lần chạy gần đây.\n`};
// Xu hướng: so phần kiểm thử lần này với trung bình N lần chạy thành công gần nhất trên main (H: [[job...], ...]); thấy kiểm thử chậm dần qua nhiều lần
function trend(cur,H){const A={};for(const L of H||[])for(const j of L||[]){const v=split(j).test;if(v!=null&&v>0)(A[j.name]=A[j.name]||[]).push(v)}
  const R=cur.filter(j=>j.conclusion!=='skipped').map(j=>{const a=split(j).test,L=A[j.name]||[],m=L.length?Math.round(L.reduce((x,y)=>x+y,0)/L.length):null,d=a!=null&&m!=null?a-m:null;return {n:j.name,a,m,d,k:L.length,bad:d!=null&&m>0&&d>20&&d/m>0.3}}).filter(r=>r.m!=null);
  const n=(H||[]).length,pc=r=>`${r.d>=0?'+':'−'}${Math.abs(Math.round(r.d/r.m*100))}%`,B=R.filter(r=>r.bad);
  if(!R.length)return {slow:0,md:`\n**Xu hướng:** chưa có lần chạy thành công nào trên main để so.\n`};
  return {slow:B.length,md:`\n**Xu hướng** (so với trung bình ${n} lần chạy thành công gần nhất trên main): ${B.length?`⚠️ ${B.length} phần chậm hơn trung bình quá 30%: ${B.map(r=>`${r.n} ${mmss(r.a)} / TB ${mmss(r.m)} (${pc(r)})`).join(', ')}.`:'không phần nào chậm hơn trung bình quá 30%.'} ${R.filter(r=>!r.bad).map(r=>`${r.n} ${mmss(r.a)} / TB ${mmss(r.m)} (${pc(r)})`).join(' · ')}\n`}}
module.exports={table,sec,split,flaky,flakyMd,trend};
if(require.main===module)(async()=>{const {GH_TOKEN,REPO,RUN}=process.env,H={authorization:'Bearer '+GH_TOKEN,accept:'application/vnd.github+json'};
  const api=p=>fetch('https://api.github.com/repos/'+REPO+p,{headers:H}).then(r=>r.ok?r.json():Promise.reject(new Error(p+': '+r.status)));
  const me=process.env.SELF||'tóm tắt thời gian',cur=(await api(`/actions/runs/${RUN}/jobs?per_page=100`)).jobs.filter(j=>j.name!==me);
  const runs=((await api('/actions/workflows/test.yml/runs?branch=main&status=success&per_page=11')).workflow_runs||[]).filter(r=>String(r.id)!==String(RUN));
  const prev=runs[0]?(await api(`/actions/runs/${runs[0].id}/jobs?per_page=100`)).jobs:[];
  let {md}=table(cur,prev);
  try{const H=[];for(const r of runs.slice(0,10))H.push((await api(`/actions/runs/${r.id}/jobs?per_page=100`)).jobs);md+=trend(cur,H).md}catch(e){md+='\n(Chưa đọc được 10 lần chạy trước để so xu hướng: '+e.message+')\n'}
  try{const R=((await api('/actions/workflows/test.yml/runs?status=completed&per_page=20')).workflow_runs||[]),G=[];
    for(const r of R)G.push({sha:r.head_sha,jobs:(await api(`/actions/runs/${r.id}/jobs?filter=all&per_page=100`)).jobs.filter(j=>j.name!==me)});
    G.push({sha:process.env.SHA||'',jobs:(await api(`/actions/runs/${RUN}/jobs?filter=all&per_page=100`)).jobs.filter(j=>j.name!==me&&j.status==='completed')});md+=flakyMd(flaky(G),R.length)}catch(e){md+='\n(Chưa đọc được lịch sử chạy để tìm phần chập chờn: '+e.message+')\n'}
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)require('fs').appendFileSync(process.env.GITHUB_STEP_SUMMARY,md)})().catch(e=>{console.log('Không lấy được thời gian chạy: '+e.message)}); // không làm hỏng CI
