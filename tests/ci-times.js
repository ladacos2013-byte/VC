// Tóm tắt thời gian chạy CI: mỗi phần mất bao lâu, so với lần chạy thành công gần nhất trên main.
// Phần nào chậm hơn quá 30% (và quá 20 giây) thì đánh dấu ⚠️, để thấy sớm kiểm thử bị chậm dần.
// Chạy trên GitHub Actions (bước cuối của workflow): cần GH_TOKEN, REPO, RUN; ghi vào GITHUB_STEP_SUMMARY.
const sec=j=>j&&j.started_at&&j.completed_at?Math.round((new Date(j.completed_at)-new Date(j.started_at))/1000):null;
const mmss=s=>s==null?'–':`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
// cur, prev: danh sách job ({name, started_at, completed_at, conclusion}) của lần này và lần trước
function table(cur,prev){const P={};for(const j of prev||[])P[j.name]=sec(j);let slow=0;
  const rows=cur.filter(j=>j.conclusion!=='skipped').map(j=>{const a=sec(j),b=P[j.name],d=a!=null&&b!=null?a-b:null,bad=d!=null&&b>0&&d>20&&d/b>0.3;if(bad)slow++;
    return `| ${bad?'⚠️ ':''}${j.name} | ${mmss(a)} | ${mmss(b??null)} | ${d==null?'–':(d>=0?'+':'−')+Math.abs(d)+' s'+(b>0?` (${d>=0?'+':'−'}${Math.abs(Math.round(d/b*100))}%)`:'')} |`});
  const all=cur.map(sec).filter(x=>x!=null),longest=all.length?Math.max(...all):null;
  return {slow,md:`### Thời gian kiểm thử\n\nPhần lâu nhất: ${mmss(longest)}.${slow?` **${slow} phần chậm hơn lần trước quá 30%.**`:' Không phần nào chậm đi đáng kể.'}\n\n| Phần | Lần này | Lần trước (main) | Chênh |\n|---|---|---|---|\n${rows.join('\n')}\n`}}
module.exports={table,sec};
if(require.main===module)(async()=>{const {GH_TOKEN,REPO,RUN}=process.env,H={authorization:'Bearer '+GH_TOKEN,accept:'application/vnd.github+json'};
  const api=p=>fetch('https://api.github.com/repos/'+REPO+p,{headers:H}).then(r=>r.ok?r.json():Promise.reject(new Error(p+': '+r.status)));
  const me=process.env.SELF||'tóm tắt thời gian',cur=(await api(`/actions/runs/${RUN}/jobs?per_page=100`)).jobs.filter(j=>j.name!==me);
  const runs=((await api('/actions/workflows/test.yml/runs?branch=main&status=success&per_page=5')).workflow_runs||[]).filter(r=>String(r.id)!==String(RUN));
  const prev=runs[0]?(await api(`/actions/runs/${runs[0].id}/jobs?per_page=100`)).jobs:[];
  const {md}=table(cur,prev);console.log(md);if(process.env.GITHUB_STEP_SUMMARY)require('fs').appendFileSync(process.env.GITHUB_STEP_SUMMARY,md)})().catch(e=>{console.log('Không lấy được thời gian chạy: '+e.message)}); // không làm hỏng CI
