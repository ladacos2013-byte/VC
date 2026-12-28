// Bộ cập nhật an toàn trên VPS (server/nvc-cap-nhat.sh): kho git thật trong thư mục tạm; systemctl, curl giả.
// Chạy trong tests/server.js, hoặc riêng: node tests/cap-nhat.js
const fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');
module.exports=async({ok,makeServer})=>{console.log('23. Cập nhật an toàn, quay lại bản cũ');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nvc-cn-')),P=(...a)=>path.join(dir,...a),ROOT=path.join(__dirname,'..'),W=(f,x)=>fs.writeFileSync(f,x),R=f=>fs.readFileSync(f,'utf8'),SH=(f,x)=>fs.writeFileSync(f,'#!/bin/bash\n'+x+'\n',{mode:0o755});
  try{const src=P('kho'),app=P('app'),ban=P('ban'),bin=P('bin'),data=P('data');for(const d of [src,app,bin,data,ban])fs.mkdirSync(d);
    const g=(...a)=>{const r=cp.spawnSync('git',['-c','user.name=t','-c','user.email=t@t','-c','commit.gpgsign=false',...a],{cwd:src,encoding:'utf8'});if(r.status)throw new Error('git '+a.join(' ')+': '+r.stderr);return r.stdout.trim()};
    const L=fs.readdirSync(ROOT).filter(f=>/\.(js|html|json|webmanifest)$/.test(f)).concat(fs.readdirSync(path.join(ROOT,'server')).map(f=>'server/'+f).filter(f=>fs.statSync(path.join(ROOT,f)).isFile()));fs.mkdirSync(path.join(src,'server'));for(const f of L)fs.copyFileSync(path.join(ROOT,f),path.join(src,f));
    g('init','-q','-b','main');const push=m=>{g('add','-A');g('commit','-q','-m',m);return g('rev-parse','HEAD').slice(0,10)},put=(f,x)=>W(path.join(src,f),x),get=f=>R(path.join(src,f));
    // Máy đang chạy bản cũ (chưa rõ mã), có tệp riêng của máy trong thư mục app
    put('cu.txt','1');cp.execSync(`cp -a ${src}/. ${app}/ && rm -rf ${app}/.git`);W(path.join(app,'rieng.txt'),'cua may');const v1=push('v1');
    SH(P('bin/systemctl'),`echo "$@" >> ${dir}/sc.log`);SH(P('bin/curl'),`[ -f ${dir}/chet ] && grep -q CHET ${app}/index.html && exit 7\nexit 0`);SH(P('bin/logger'),'exit 0');
    const db=P('data/nvc.db'),S=makeServer({file:db});S.admSet('chu','matkhau123','chu');const tok=S.api('POST','/api/login',{role:'a',u:'chu',pw:'matkhau123'},'')[1].tok;S.sync({toks:{a:tok},changes:[{tbl:'orders',key:'VC1',rec:{id:'VC1',t:1,s:0,total:1},base:0}]});
    W(P('env'),`NVC_DB=${db}\nNVC_PORT=1\n`);W(path.join(ban,'repo'),'file://'+src);
    const run=(...a)=>{const r=cp.spawnSync('bash',[path.join(ROOT,'server/nvc-cap-nhat.sh'),...a],{env:{...process.env,PATH:bin+':'+process.env.PATH,NVC_APP:app,NVC_BAN:ban,NVC_ENV:P('env'),NVC_BIN:bin,NVC_CHO:'1'},encoding:'utf8'});return {c:r.status,o:r.stdout+r.stderr}},
      now=()=>R(path.join(ban,'dang-chay')).trim(),has=f=>fs.existsSync(path.join(app,f)),sc=()=>fs.existsSync(P('sc.log'))?R(P('sc.log')).trim().split('\n').length:0,st=()=>JSON.parse(R(P('data/nvc-update.json')));
    const r1=run();ok(r1.c===0&&now()===v1&&has('rieng.txt')&&sc()===1&&st().ok===1&&fs.existsSync(P('data/nvc-update.t'))&&fs.existsSync(P('bin/nvc-update')),'lần đầu: lên bản mới, cất bản đang chạy, tệp riêng của máy còn nguyên',r1);
    const r2=run();ok(r2.c===0&&sc()===1,'không có bản mới: không khởi động lại máy chủ',r2);
    fs.rmSync(path.join(src,'cu.txt'));put('moi.txt','2');const v2=push('v2'),r3=run();ok(r3.c===0&&now()===v2&&has('moi.txt')&&!has('cu.txt')&&has('rieng.txt'),'bản sau: thêm tệp mới, xoá tệp đã bỏ, giữ tệp riêng',r3);
    const pw=get('vc-pwa.js');put('vc-pwa.js','(function(){');const v3=push('v3'),r4=run(),n4=sc();ok(r4.c===1&&/lỗi cú pháp ở vc-pwa\.js/.test(r4.o)&&now()===v2&&n4===2&&st().ok===0&&st().loi===v3,'bản mới sai cú pháp: giữ bản cũ, không khởi động lại',r4);
    ok(S.updSweep()&&!S.updSweep()&&S.storInfo().updR.loi===v3&&S.kiemTra({cron:dir}).some(x=>x[0]==='bad'&&x[1].includes(v3)),'bản mới hỏng: báo chủ một lần, hiện ở thẻ sức khoẻ và nvc kiem-tra');
    const r5=run();ok(r5.c===0&&now()===v2&&sc()===n4,'bản đã biết là hỏng: lần sau bỏ qua',r5);
    put('vc-pwa.js',pw);put('server/nvc-en.js',get('server/nvc-en.js')+"\nthrow new Error('hong');\n");push('v4');const r6=run();ok(r6.c===1&&/chạy thử không được/.test(r6.o)&&now()===v2,'máy chủ bản mới không chạy được: giữ bản cũ',r6);
    const ix=get('index.html');fs.copyFileSync(path.join(ROOT,'server/nvc-en.js'),path.join(src,'server/nvc-en.js'));put('index.html',ix+'<!--CHET-->');push('v5');W(P('chet'),'');const r7=run();ok(r7.c===1&&/đã tự quay về bản/.test(r7.o)&&now()===v2&&!/CHET/.test(R(path.join(app,'index.html'))),'đổi xong mà máy chủ không trả lời: tự quay về bản cũ',r7);
    fs.rmSync(P('chet'));put('index.html',ix+'<!--6-->');const v6=push('v6'),r8=run();ok(r8.c===0&&now()===v6&&st().ok===1&&!fs.existsSync(path.join(ban,'hong')),'có bản sửa: tự lên tiếp',r8);
    const q=run('quay-lai');ok(q.c===0&&now()===v2&&!/<!--6-->/.test(R(path.join(app,'index.html'))),'nvc quay-lai: về bản ngay trước đó',q);
    const q2=run();ok(q2.c===0&&now()===v2,'đã quay lại: máy không tự lên lại bản vừa bỏ',q2);
    ok(/← đang chạy/.test(run('quay-lai','ds').o)&&run('quay-lai','../x').c===1&&run('quay-lai','khongco').c===1,'nvc quay-lai ds liệt kê; mã sai thì từ chối');
    put('moi2.txt','7');const v7=push('v7');run();ok(now()===v7,'có bản mới hơn: tự cập nhật tiếp sau khi quay lại');run('quay-lai');const q3=run('cap-nhat');ok(q3.c===0&&now()===v7,'nvc cap-nhat: bỏ ghim, lên bản mới ngay',q3);
    ok(S.sync({toks:{a:tok},changes:[],since:0})[1].changes.some(x=>x.key==='VC1')&&fs.readdirSync(ban,{withFileTypes:true}).filter(x=>x.isDirectory()).length<=5,'dữ liệu không bị đụng tới, giữ tối đa 5 bản');S.db.close();
    // nvc sua-lich thay bộ cập nhật cũ, giữ đúng địa chỉ kho
    const up=P('nvc-update'),wr=P('wr'),cr=P('cron');fs.mkdirSync(cr);W(up,'#!/bin/bash\ngit clone https://github.com/ai-do/kho-rieng.git /tmp/x\n');W(wr,'#!/bin/bash\nexec node x "$@"\n');SH(P('bin/git'),'[ "$1" = ls-remote ] && { echo "abc refs/heads/main"; exit 0; }\nexit 1');SH(P('bin/thu-ok'),'exit 0');
    const e={...process.env,PATH:bin+':'+process.env.PATH,NVC_ENV:P('khong'),NVC_APP:ROOT,NVC_CRON_DIR:cr,NVC_WRAP:wr,NVC_CMD:P('bin/thu-ok'),NVC_UPD:up,NVC_DATA:data,NVC_BAN:P('ban2')},sl=()=>cp.spawnSync('bash',[path.join(ROOT,'server/nvc-lich.sh')],{env:e,encoding:'utf8'}),z=sl(),w1=R(wr);sl();
    const u=cp.spawnSync('bash',[wr,'quay-lai','ds'],{env:e,encoding:'utf8'});
    ok(/NVC_BAN/.test(R(up))&&/kho-rieng/.test(R(up+'.cu'))&&R(P('ban2/repo')).trim()==='https://github.com/ai-do/kho-rieng.git'&&/quay-lai/.test(w1)&&R(wr)===w1&&/Các bản đang giữ/.test(u.stdout),'nvc sua-lich: thay bộ cập nhật cũ (có bản dự phòng), giữ địa chỉ kho, thêm lệnh nvc một lần',z.stdout+z.stderr+w1+u.stdout+u.stderr);
  }finally{fs.rmSync(dir,{recursive:true,force:true})}};
if(require.main===module){let p=0,f=0;module.exports({makeServer:require('../server/nvc-server.js').makeServer,ok:(c,m,x)=>{c?p++:f++;console.log((c?'  ✓ ':'  ✗ ')+m+(c||x===undefined?'':' → '+JSON.stringify(x)))}}).then(()=>{console.log(p+' đạt, '+f+' lỗi');process.exit(f?1:0)})}
