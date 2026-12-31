// NVC – đặt xe bằng giọng nói miễn phí (đi lại, giao hàng). Nghe và đọc bằng tính năng tiếng Việt có sẵn của trình duyệt, hiểu câu bằng quy tắc dưới đây; không gọi dịch vụ AI trả tiền.
// Dùng khi máy chủ chưa bật khoá OpenAI (vc-ai.js). Mọi việc trên phiếu vẫn qua vc-ai-viec.js: giá, km, điều kiện do app tính; đơn chỉ tạo sau khi khách nghe giá và nói đồng ý, hoặc bấm nút vàng.
(function(){const VC=window.VC;if(!VC||VC.noiMP)return;
const F=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d'),chuan=s=>s.normalize('NFC').replace(/(^|[^q])uỷ(?=$|[\s|_,?)])/g,'$1ủy').replace(/(^|[^q])uý(?=$|[\s|_,?)])/g,'$1úy').replace(/oà(?=$|[\s|_,?)])/g,'òa').replace(/oá(?=$|[\s|_,?)])/g,'óa').replace(/oả(?=$|[\s|_,?)])/g,'ỏa');
// Mẫu câu viết có dấu. Khách gõ không dấu thì so với bản bỏ dấu của mẫu
const mau=(s,c='g')=>{s=chuan(s);return [new RegExp(s,c),new RegExp(F(s),c)]},tu=(s,c)=>mau(` (?:${s})(?= )`,c);
const SO={'một':1,'mốt':1,'hai':2,'ba':3,'bốn':4,'tư':4,'năm':5,'lăm':5,'nhăm':5,'sáu':6,'bảy':7,'bẩy':7,'tám':8,'chín':9},SOK={};for(const k in SO)SOK[k]=SOK[F(k)]=SO[k];
const CS='một|mốt|hai|ba|bốn|tư|năm|lăm|nhăm|sáu|bảy|bẩy|tám|chín|mười|mươi|trăm|linh|lẻ|nửa|rưỡi|rưởi',NUM=`(\\d+(?:[.,]\\d+)?(?: rưỡi| rưởi)?|(?:(?:${CS}) )*(?:${CS}))`;
function doSo(s){s=String(s||'').trim();let t=0,c=null;if(/^\d/.test(s))return parseFloat(s.replace(',','.'))+(/ r/.test(s)?.5:0);for(const w of s.split(' ')){const f=F(w),d=SOK[w];if(d!==undefined){if(c!=null)t+=c*10;c=d}else if(f==='muoi'){if(w==='mười'||c==null){t+=(c||0)+10}else t+=c*10;c=null}else if(f==='tram'){t+=(c||1)*100;c=null}else if(f==='nua'||f==='ruoi')t+=.5}return t+(c||0)}
// Tên nơi có chữ trùng với từ nối, giữ nguyên khi tách câu
const KEP=['đông anh','từ liêm','từ dũ','từ sơn','cô giang','cô bắc','giao thủy','hoàng mai','bạch mai','chợ mai','mai dịch','mai động','xuân mai','bến xe ô tô','gara ô tô','xưởng ô tô','showroom ô tô','bãi xe ô tô','bến xe'],NGUOI='tôi|anh|chị|em|mình|bác|cô|chú|cháu|ông|bà|bọn anh|bọn em|chúng tôi';
const DAU=`dạ|vâng|ừ|ừm|à|ờ|ơ|ở|tại|là|thành|sang|hàng|em ơi|cho|nhé|địa chỉ|điểm|giúp|hộ|không|không phải|phải|đổi|sửa|thay|lại|muốn|cần|đặt xe|đặt|gọi xe|gọi|chở|lấy|đón|đi|đến|tới|về|từ|khoảng|lúc|vào|thì|và|rồi|có|được|xin|chào|,|(?:${NGUOI})(?= (?:ở|tại|đi|đến|tới|về|muốn|cần|nhé|nha|với|ơi|ạ|đặt|gửi|đang) |$)`,
 CUOI=`nhé|nha|nhá|ạ|đi|em ơi|em|với|giúp|hộ|cái|thôi|luôn|đấy|đó|cơ|rồi|và|thì|là|,|nữa|xe|cho (?:${NGUOI})|số điện thoại|số|đặt|có|ở|muốn|cần|sẽ`;
const M_={DAU:(([x])=>[x,new RegExp(F(x.source).replace(/\|(ho|thanh|cho|sang)(?=\|)/g,''))])(mau(`^ (?:${DAU})(?= |$)`,'')),CUOT:mau(` (?:${CUOI}) $`,''),CUOI:mau(` (?:${CUOI}|anh|chị|tôi|mình|bác|chú|cháu) $`,'')};
function hieu(cau,hoi,o){o=o||{};const b=/[^\x00-\x7f]/.test(chuan(String(cau||'').replace(/[“”…–]/g,' ')))?0:1,GI=b?'gio':'giờ';let T=' '+chuan(String(cau||'').toLowerCase()).replace(/[;!?“”"()|]/g,' , ').replace(/[.,](?=\s|$)/g,' , ').replace(/(^|\s)(?:ôtô|ô-tô|ô tô|oto|ô to|o tô)(?=[\s,]|$)/g,b?'$1o to':'$1ô tô').replace(/(\d{1,2}) ?(?:h|:|g)(\d{2})(?!\d)/g,`$1 ${GI} $2`).replace(/(\d)h(?=[\s,]|$)/g,`$1 ${GI}`).replace(/(\d)(kg|kí|ký|ki|tr|k|chỗ|cho|người|nguoi|phút|phut|tiếng|tieng|giờ|gio|cân|can|tấn|tan|tạ)(?=[\s,]|$)/g,'$1 $2').replace(/\s+/g,' ').trim()+' ';
  const a={},A={a,lenh:'',tg:null},co=m=>{m[b].lastIndex=0;return m[b].test(T)},lay=(m,f)=>{T=T.replace(m[b],(x,...g)=>f(...g)===false?x:' |').trimEnd()+' '},sach=(v,nguoi)=>{const cuoi=(nguoi?M_.CUOT:M_.CUOI)[b];v=' '+String(v).replace(/\|/g,' ').replace(/\s+/g,' ').trim()+' ';for(let i=0;i<14;i++){const c=v;v=(' '+v.replace(M_.DAU[b],' ').replace(cuoi,' ').trim()+' ');if(v==='  ')return '';if(v===c)break}return v.trim().replace(/_/g,' ').replace(/ ,/g,',')};
  for(const k of KEP){const z=b?F(k):k;T=T.split(' '+z+' ').join(' '+z.replace(/ /g,'_')+' ')}
  const goc=T;
  // Lệnh chung, dùng ở bất cứ bước nào
  for(const [k,m] of LENH)if(co(m)){A.lenh=k;break}
  const giao=co(GH1),di=co(DI1);
  if(hoi==='sdt'||hoi==='sdtDi'){const w={'không':0,'khong':0,...SOK};T=T.replace(/ (?=\S+ )/g,' ').split(' ').map(x=>x in w?String(w[x]):x).join(' ')}
  T=T.replace(/ (?:\+?84|0)(?:[ .-]?\d){7,11}(?= )/,x=>{A.sdt=x.replace(/\D/g,'').replace(/^84(?=\d{9}$)/,'0');return ' |'});
  if((hoi==='sdt'||hoi==='sdtDi')&&!A.sdt){const d=T.replace(/\D/g,'');if(d.length>5){A.sdt=d;T=' '}}
  lay(GCHU,x=>{a.note=x.trim()});
  lay(COD,(n,u)=>{const k=n.replace(/[.,](?=\d{3})/g,''),v=parseFloat(k);u=F(u||'');a.cod=Math.round(/^tr/.test(u)?v*1e6:/tram/.test(u)?v*1e5:/^(k|ngh|ng)/.test(u)||v<1000&&!u?v*1000:v)});if(co(COD0)){a.cod=0;lay(COD0,()=>{})}
  lay(TRA[0],()=>{a.payment='nguoi_nhan'});lay(TRA[1],()=>{a.payment='tien_mat'});lay(TRA[2],()=>{a.payment='chuyen_khoan'});lay(TRA[3],()=>{a.payment='vi_nvc'});
  let xe='';lay(XE.cho,n=>{const c=doSo(n);if([4,5,7,16,29].includes(c))xe='c'+c;else return false});lay(XE.tan,n=>{const c=doSo(n);xe=c<=1?'t1':c<=2?'t2':'';A.taiTo=c>2});lay(XE.tai,()=>{A.tai=1});lay(XE.van,()=>{xe='van'});lay(XE.koMay,()=>{xe=xe||'oto'});lay(XE.koOto,()=>{xe=xe==='oto'||!xe?'may':xe});lay(XE.oto,()=>{xe=xe||'oto'});lay(XE.may,()=>{xe=xe||'may'});
  lay(KG,(n,u)=>{u=F(u);a.weight_kg=Math.round(doSo(n)*(/^lang/.test(u)?.1:/^yen/.test(u)?10:u==='ta'?100:/^tan/.test(u)?1000:1)*100)/100});
  lay(NGH[0],n=>{a.passengers=doSo(n)});if(!a.passengers){lay(NGH[1],()=>{a.passengers=1});lay(NGH[2],()=>{a.passengers=2})}
  lay(HLY[0],()=>{a.luggage='khong'});lay(HLY[1],()=>{a.luggage='nhieu'});lay(HLY[2],n=>{a.luggage=n&&doSo(n)>2?'nhieu':'it'});
  if(co(VO)){a.fragile=true;lay(VO,()=>{})}if(co(HT)){a.express=true;lay(HT,()=>{})}
  // ---- Giờ: gom thành {h,m,p: buổi, d: số ngày nữa, ng: [ngày,tháng], thu, now, sau: số phút nữa}
  const g={};lay(GIO.sau,(n,u)=>{g.sau=Math.round(doSo(n)*(/^ph/.test(F(u))?1:60))});
  if(g.sau==null){T=T.replace(GIO.dong[b],(x,h,k,r,m)=>{const H=doSo(h);if(H>24)return x;g.h=Math.floor(H);g.m=H%1?30:r?30:m?doSo(m):0;if(k){g.h--;g.m=60-doSo(k)}return ' ⏰'})}
  lay(GIO.ngayT,(d,m)=>{g.ng=[+d,+m]});if(hoi!=='chon')lay(GIO.thu,(n)=>{g.thu=n?(/^\d/.test(n)?+n:doSo(n))-1:0});
  const D_=x=>({nay:0,mai:1,mot:2,kia:2,sau:1})[F(x||'').split(' ').pop()]??0;
  T=T.replace(GIO.buoiN[b],(x,p,d)=>{g.p=F(p);g.d=D_(d);return ' ⏱'});T=T.replace(GIO.ngayN[b],(x,d)=>{g.d=D_(d);return ' ⏱'});if(g.h!=null){T=T.replace(GIO.buoi[b],(x,q,p)=>{g.p=F(p);return q+' ⏱'});T=T.replace(GIO.mai1[b],(x,q,d)=>{g.d=D_(d);return q+' ⏱'});T=T.replace(GIO.mai2[b],(x,d)=>{g.d=D_(d);return ' ⏱'})}
  if(hoi==='gio'&&g.h==null&&g.sau==null){const m=GIO.so[b].exec(T);if(m){const H=doSo(m[1]);if(H<=24){g.h=Math.floor(H);g.m=H%1?30:0;T=T.replace(m[0],' |')}}const p=GIO.b1[b].exec(T);if(p&&!g.p){g.p=F(p[1]);T=T.replace(p[0],' |')}}
  if(!Object.keys(g).length&&co(GIO.ngay)){g.now=1;lay(GIO.ngay,()=>{})}T=T.replace(/[⏰⏱]/g,'|');if(Object.keys(g).length)A.tg=g;
  // ---- Dịch vụ: đang có dịch vụ rồi thì chỉ đổi khi khách nói rõ
  const doi=co(DOI);if(hoi!=='xn'||doi){if(giao)a.service='giao_hang';else if(di&&!(A.tai||/^(t1|t2|van)$/.test(xe)))a.service='di_xe';else if(xe==='oto'&&o.sv==='goods'&&co(DATO))a.service='di_xe';else if(!o.sv||hoi==='dv'){if(A.tai||A.taiTo||/^(t1|t2|van)$/.test(xe)||co(GH2)&&!a.passengers)a.service='giao_hang';else if(co(DI2)||a.passengers||/^(c|oto)/.test(xe)||xe==='may')a.service='di_xe'}}
  const hang=a.service?a.service==='giao_hang':o.sv==='goods';if(xe)a.vehicle=xe==='may'?hang?'bike':'xm':xe==='oto'&&hang?'van':xe;
  if(A.sdt)hang||hoi==='sdt'?A.rp=A.sdt:hoi==='sdtDi'||co(HO)?a.rider_phone=A.sdt:0;
  if(!hang)lay(HO,n=>{a.rider_name=hoa(n)});
  const noi=/^(don|den)$/.test(hoi||'');
  if(hang){lay(NHAN,x=>{const v=sach(x,1);if(!v||v.split(' ').length>5||/\d/.test(v)||PRO[b].test(' '+v+' '))return false;A.rn=hoa(v)});
    if(!noi)lay(HANG,(x,y)=>{const v=sach(x||y);if(!v||/^(hang|do|hang hoa|cai nay|nhanh|tan noi|xe|gi|mot chuyen)$/.test(F(v)))return false;a.goods=v})}
  // ---- Điểm đi, điểm đến: cắt câu theo từ nối
  const P=[],R=DIEM[b];R.lastIndex=0;for(let m;(m=R.exec(T));)P.push({k:m[1]?'don':m[2]?'den':/^(ở|tại|o|tai)$/.test(m[3])?'o':'yeu',i:m.index,e:m.index+m[0].length});
  const nhat=P.findIndex(p=>p.k!=='don'&&p.k!=='o'&&sach(T.slice(p.e).split('|')[0]));P.forEach((p,i)=>{if(p.k==='o')p.k=!hang&&i<nhat?'don':'yeu'});const manh=P.some(p=>p.k==='den'&&sach(T.slice(p.e).split('|')[0]));let L=P.filter(p=>p.k!=='yeu'),yeu=null;if(!manh)yeu=P.find(p=>p.k==='yeu'&&sach(T.slice(p.e,(L.find(q=>q.i>p.i)||{i:T.length}).i).split('|')[0]))||null;if(yeu)L=[...L,yeu].sort((x,y)=>x.i-y.i);
  const den=[];L.forEach((p,i)=>{const raw=T.slice(p.e,i+1<L.length?L[i+1].i:T.length).split('|')[0].trimEnd()+' ';if(p.k==='don'){const v=DAY[b].test(raw)?'current':sach(raw);if(v)a.pickup=v}else{const v=sach(raw);if(v)den.push(v)}});
  if(den.length){const Z=den.flatMap(v=>v.split(NOI2[b])).map(sach).filter(Boolean);a.dropoff=Z[0];if(Z.length>1)a.stops=Z.slice(1,5);if(!manh)A.yeu=1}
  // ---- Trả lời đúng câu vừa hỏi, không có từ nối
  const con=()=>sach(T.replace(GH1[b],' |'));
  if(hoi==='don'&&(!a.pickup&&!a.dropoff||A.yeu&&!a.pickup)){const v=DAY[b].test(goc)?'current':con();delete a.dropoff;delete a.stops;delete A.yeu;if(v&&!/^,*$/.test(v))a.pickup=v}
  else if(hoi==='den'&&!a.dropoff&&!a.pickup){const v=con();if(v&&!/^,*$/.test(v))a.dropoff=v}
  else if(hoi==='khach'&&!a.passengers){const m=NUMR[b].exec(T);if(m)a.passengers=doSo(m[1])}
  else if(hoi==='kg'&&!a.weight_kg){const m=NUMR[b].exec(T);if(m)a.weight_kg=doSo(m[1])}
  else if(hoi==='hang'&&!a.goods&&!a.pickup&&!a.dropoff){const v=con();if(v)a.goods=v}
  else if((hoi==='ten'||hoi==='tenDi')&&!A.rn&&!a.rider_name){const v=sach(T,1).replace(b?/^(ten|nguoi nhan|nguoi di) (la )?/:/^(tên|người nhận|người đi) (là )?/,'').replace(/,/g,'').trim();if(v&&v.split(' ').length<6){if(hoi==='ten')A.rn=hoa(v);else a.rider_name=hoa(v)}}
  if(a.service==='giao_hang'||hang){delete a.passengers;delete a.luggage}else{delete a.weight_kg;delete a.goods}if(!(a.passengers>0))delete a.passengers;if(!(a.weight_kg>0))delete a.weight_kg;
  A.trong=!Object.keys(a).length&&!A.tg&&!A.rn&&!A.rp;return A}
const PRO=mau(`^ (?:${NGUOI}|người ta|khách) $`,''),hoa=v=>v.split(' ').map(w=>w?w[0].toUpperCase()+w.slice(1):w).join(' ');
const LENH=[['huy',tu('hủy (?:chuyến|đơn|cuốc|xe|đặt xe)')],['xoa',tu('(?:không|khỏi|thôi không) (?:đặt|đi|gửi|giao) nữa|thôi không (?:đặt|đi|gửi)|xóa (?:phiếu|hết|đi)|làm lại từ đầu|đặt lại từ đầu|hủy')],['lui',tu('như cũ|như lúc nãy|quay lại bước trước')],['thuong',tu('đặt (?:xe )?thông thường|đặt bằng tay|tự đặt|màn hình thường')],
 ['tow',tu('cứu hộ|kéo xe|xe (?:tôi |anh |chị |em )?(?:bị |đang )?(?:hỏng|chết máy)')],['food',tu('đặt đồ ăn|đặt món|gọi món|gọi đồ ăn|mua đồ ăn|mua cơm|đói bụng')],['dai',tu(`nhiều ngày|(?:thuê xe|xe chờ|đi về trong|đi về) (?:mấy|vài|${NUM}) ngày|thuê xe theo ngày|khứ hồi`)],
 ['doc',tu('đọc lại|nhắc lại|nói lại|nghe không rõ|chưa nghe rõ|tính lại|bao nhiêu tiền|giá bao nhiêu|hết bao nhiêu|mấy tiền|bao nhiêu')],['tt',tu('tài xế (?:đang )?(?:tới|đến|ở) đâu|xe (?:tới|đến|đang ở) đâu|(?:có|tìm được) (?:xe|tài xế) chưa|tình trạng (?:đơn|chuyến)')],['het',tu('kết thúc|tạm biệt|dừng lại|tắt mic|thôi nhé')]];
const GH1=tu('giao hàng|gửi hàng|chuyển hàng|chở hàng|ship hàng|ship đồ|gửi đồ|chuyển đồ|chuyển nhà|lấy hàng'),GH2=tu('giao|gửi|ship|chuyển'),DI1=tu(`đi lại|đặt xe đi|gọi xe đi|chở (?:${NGUOI}|mẹ|bố|khách|người)|đón (?:${NGUOI}|khách)|xe ôm`),DI2=tu('đặt xe|gọi xe|đi|đón|về|đến|tới|ra'),DATO=tu('đặt|gọi|đi|đón'),DOI=tu('đổi|chuyển sang|thay|sửa'),
 GCHU=mau(' ghi chú(?: là| cho tài xế)?((?: [^ ]+)+) $'),COD=mau(` thu hộ[^|\\d]{0,24}? ?(\\d[\\d.,]*)(?: (triệu|tr|trăm nghìn|trăm ngàn|trăm|nghìn|ngàn|k|đồng))?(?= )`),COD0=tu('không thu hộ|bỏ thu hộ'),
 TRA=[tu('(?:để )?người nhận (?:trả|thanh toán)(?: tiền| cước)?'),tu('(?:trả |thanh toán )?(?:bằng )?tiền mặt'),tu('(?:trả |thanh toán )?(?:bằng )?(?:chuyển khoản|quét mã|quét qr)'),tu('(?:trả |thanh toán )?bằng ví|ví nvc')],
 XE={cho:mau(` (?:đổi )?(?:sang )?(?:đi )?(?:xe |ô tô |xe ô tô )?${NUM} chỗ(?= )`),tan:mau(` (?:đổi )?(?:sang )?(?:bằng )?(?:xe )?tải ${NUM} tấn(?= )`),tai:tu('(?:bằng )?xe tải'),van:tu('(?:đổi )?(?:sang )?(?:bằng )?xe van'),may:tu('(?:đổi )?(?:sang )?(?:bằng |đi )?(?:xe máy|xe ôm)'),oto:tu('(?:đổi )?(?:sang )?(?:bằng |đi )?(?:xe ô tô|ô tô|xe hơi|xe con|xe bốn bánh|xe 4 bánh|taxi|tắc xi)'),koMay:tu('không (?:phải |đi |lấy |muốn |cần |đặt )*(?:xe máy|xe ôm)(?: đâu| nữa)?'),koOto:tu('không (?:phải |đi |lấy |muốn |cần |đặt )*(?:xe ô tô|ô tô|xe hơi|taxi)(?: đâu| nữa)?')},
 KG=mau(`(?: nặng| khoảng| tầm| chừng)* ${NUM} (kg|kí lô|ký lô|ki lô gam|ki lô|kí|ký|ki|cân|lạng|yến|tạ|tấn)(?= )`),NGH=[mau(`(?: cho| có| đi| gồm| nhà)* ${NUM} (?:người|khách|hành khách)(?! nhận)(?: lớn)?(?= )`),tu(`(?:đi |có )?(?:một mình|1 mình|mình (?:${NGUOI})|mỗi (?:${NGUOI}))`),tu('(?:hai |2 )?vợ chồng(?: tôi| anh| em)?')],
 HLY=[tu('(?:không|ko) (?:có |mang )?(?:nhiều )?(?:hành lý|hành lí|đồ|vali)(?: gì)?|không có gì'),tu('(?:có |mang )?nhiều (?:hành lý|hành lí|đồ|vali)|hành lý nhiều|đồ nhiều'),mau(` (?:có |mang )?(?:ít |${NUM} |vài )(?:hành lý|hành lí|đồ|cái vali|vali|va li)(?= )`)],VO=tu('(?:hàng )?dễ vỡ'),HT=tu('(?:giao )?hỏa tốc'),
 BU='sáng|trưa|chiều|tối|đêm|khuya',NG_='hôm nay|ngày mai|ngày mốt|ngày kia|hôm sau|nay|mai|mốt|kia',GIO={sau:mau(`(?: sau| khoảng| tầm| trong)* ${NUM} (phút|tiếng|giờ)(?: đồng hồ)? nữa(?= )`),dong:mau(`(?: lúc| vào| khoảng| tầm| hẹn)* ${NUM} giờ(?: kém ${NUM}(?: phút)?| (rưỡi)| ${NUM}(?: phút)?)?(?= )`),ngayT:mau(' (?:vào )?ngày (\\d{1,2})(?: tháng |/)(\\d{1,2})(?= )'),thu:mau(` (?:vào )?(?:thứ (hai|ba|tư|năm|sáu|bảy|[2-7])|chủ nhật)(?: tuần này| này| tới| tuần sau)?(?= )`),
  buoiN:mau(` (?:vào )?(${BU})(?: sớm)? (${NG_})(?= )`),ngayN:mau(' (?:vào )?(hôm nay|ngày mai|ngày mốt|ngày kia)(?= )'),buoi:mau(` (⏰) (${BU})(?= )`),mai1:mau(' (⏰|⏱) (mai|mốt|nay)(?= )'),mai2:mau(' (mai|mốt)(?= ⏰)'),so:mau(` ${NUM}(?= )`,''),b1:mau(` (${BU})(?= )`,''),ngay:tu('(?:đi|đón|giao|lấy) (?:luôn )?(?:ngay bây giờ|bây giờ|ngay|luôn|liền)|ngay bây giờ|bây giờ|càng sớm càng tốt')},
 NUMR=mau(` ${NUM}(?= )`,''),HO=mau(' đặt (?:xe )?(?:hộ|giúp) (?:cho )?(mẹ|bố|ba|má|vợ|chồng|con gái|con trai|con|bạn|ông|bà|anh trai|chị gái|em gái|em trai)(?= )'),NHAN=mau(' (?:người nhận(?: hàng)?(?: tên là| là| tên)?|giao cho|gửi cho|đưa cho|cho)((?: [^ |,]+){1,6}?)(?= (?:\\||,|ở|tại|đến|tới|số điện thoại|số|địa chỉ|về) | $)'),
 HANG=mau(' (?:hàng là((?: [^ |]+)+?)|(?:giao|gửi|ship|chuyển|chở)(?: hàng(?: là)?)?((?: (?!(?:từ|đến|tới|về|ở|tại|cho|qua|sang|lên|xuống|vào|ra) )[^ |,]+)+?))(?= (?:\\||,|từ|đến|tới|về|ở|tại|cho|qua|sang|lên|xuống|vào|ra) | $)'),
 DON=`từ|điểm đón|nơi đón|điểm lấy hàng|điểm lấy|đón(?: (?:${NGUOI}|khách|hàng))?(?: (?:ở|tại|từ))?|lấy hàng(?: (?:ở|tại|từ))?|lấy (?:ở|tại|từ)|xuất phát(?: từ| ở| tại)?`,DEN='điểm đến|nơi đến|điểm giao|giao (?:đến|tới|về|ở|tại)|trả (?:khách |hàng )?(?:ở|tại)|đến|tới|về',
 DIEM=mau(` (?:(${DON})|(${DEN})|(đi|ra|lên|xuống|vào|sang|qua|giao|ở|tại))(?= )`),NOI2=mau(' (?:rồi|sau đó|xong)(?: (?:đến|tới|qua|về|đi|ghé|ghé qua|giao))? ',''),DAY=mau(` (?:đây|ở đây|chỗ này|vị trí (?:hiện tại|của tôi)|chỗ (?:${NGUOI})(?: đang đứng| đứng)?|chỗ đang đứng) `,'');
// Giờ khách nói → mốc thật. Chưa rõ thì trả câu cần hỏi, không tự đoán sáng hay chiều
function gioTu(g,now){if(g.now)return {now:1};if(g.sau!=null)return {t:now+g.sau*6e4};if(g.h==null)return {hoi:'gio'};let h=g.h,p=g.p;const ngay=g.d!=null||g.thu!=null||g.ng;if(h>12||h===0)p='x';if(!p){if(ngay){if(h>=6&&h<12)p='sang';else if(h===12)p='trua';else return {hoi:'buoi',h}}}
  let them=0;if(p==='trua'&&h<5||(p==='chieu'||p==='toi')&&h<12)h+=12;else if(p==='toi'&&h===12||p==='dem'&&h===12){h=0;them=1}else if((p==='dem'||p==='khuya')&&h>=6&&h<12)h+=12;
  const n=new Date(now),t=d=>new Date(n.getFullYear(),n.getMonth(),n.getDate()+d+them,h,g.m||0).getTime();if(g.ng){let x=new Date(n.getFullYear(),g.ng[1]-1,g.ng[0]+them,h,g.m||0);if(x.getTime()<now-864e5)x=new Date(n.getFullYear()+1,g.ng[1]-1,g.ng[0]+them,h,g.m||0);return {t:x.getTime()}}
  if(g.thu!=null){let d=(g.thu-n.getDay()+7)%7;if(t(d)<=now)d+=7;return {t:t(d)}}if(g.d!=null)return {t:t(g.d)};
  if(p){let r=t(0);if(r<=now)r=t(1);return {t:r}}for(const d of [0,1])for(const k of [0,12]){const r=new Date(n.getFullYear(),n.getMonth(),n.getDate()+d,h%12+k,g.m||0).getTime();if(r>now+9e5)return {t:r}}return {hoi:'gio'}}
const iso=t=>{const d=new Date(t-new Date(t).getTimezoneOffset()*6e4);return d.toISOString().slice(0,16)};
// Đồng ý đặt: ngoài phép thử chung (vc-ai-viec.js) còn đòi cả câu chỉ gồm chữ đồng ý và chữ đệm; lạ chữ nào thì hỏi lại
const OK=new Set('dong y xac nhan nhat tri chot ok oke okay okie duoc u uh um vang da dat phai co dung chuan roi luon di nhe nha a em anh chi cho toi minh bac co chu chau xe chuyen nay giup ho voi oi nhay the vay cu hang giao don yes lam ngay'.split(' '));
function chac(s){const k=VC.aiDongY(s),t=F(chuan(String(s).toLowerCase())).replace(/[^a-z0-9]+/g,' ').trim();if(/^(da |thoi )*(khong|ko|thoi)( (a|em|dau|nhe|can|dat))*$/.test(t))return 'khong';if(k==='khong')return k;const du=t.split(' ').every(w=>OK.has(w));return du&&(k==='co'||/đúng|đi luôn/i.test(s))?'co':'mo'}
function chonSo(s,L){const T=' '+F(chuan(String(s).toLowerCase())).replace(/[^a-z0-9]+/g,' ').trim()+' ';if(/ (khong phai|khong co|khac|khong dung|sai) /.test(T))return -2;if(/ (dau tien|dau|thu nhat) /.test(T))return 0;if(/ (cuoi|cuoi cung) /.test(T))return L.length-1;
  const m=/^ (?:(?:da|vang|chon|so|thu|cai|noi|cho|anh|chi|em|lay|la) )*(\d|mot|hai|ba|bon|tu)(?: (?:nhe|nha|em|di|a|do|day))* $/.exec(T);if(m){const n=/\d/.test(m[1])?+m[1]:SOK[m[1]];return n>=1&&n<=L.length?n-1:-1}
  const W=T.trim().split(' ').filter(w=>w.length>1),D=L.map(x=>{const t=' '+F(x.name.toLowerCase())+' ';return W.filter(w=>t.includes(w)).length}),x=Math.max(...D);return x>=Math.max(2,W.length*.6)&&D.filter(d=>d===x).length===1?D.indexOf(x):-1}
const SR=()=>window.SpeechRecognition||window.webkitSpeechRecognition;
// ---- Cuộc trò chuyện. K: các hàm của màn hình (vc-ai.js)
VC.noiMP=K=>{const {V,X}=K,ngu=t=>new Promise(r=>setTimeout(r,t));let hoi='',chon=null,cho=[],tg=null,qd='',lan=0,hang=Promise.resolve(),luot=0,rec=null;
  const xh=()=>K.xh(),lich=t=>t.replace(/Hỏi khách/g,'Anh/chị cho em biết').replace(/(Đề nghị|Nhờ) khách/g,'Anh/chị').replace(/^Khách /,'Anh/chị ').replace(/ khách /g,' anh/chị ').replace(/ ?Chưa được nói.*$/,''),goi=t=>{const x=xh();return x==='anh/chị'?t:t.replace(/anh\/chị/g,x).replace(/Anh\/chị/g,x[0].toUpperCase()+x.slice(1))};
  // ---- Đọc to bằng giọng có sẵn của máy; máy không có giọng Việt thì chỉ hiện chữ
  function im(){luot++;try{speechSynthesis.cancel()}catch(e){}}
  function doc(t){const s=K.S();if(!s||!s.mic||!('speechSynthesis' in window))return Promise.resolve();const n=++luot;return new Promise(r=>{let xong=0;const het=()=>{if(!xong){xong=1;clearTimeout(h1);clearTimeout(h2);r()}},h2=setTimeout(het,t.length*95+3000);let h1=setTimeout(het,4000);try{const G=speechSynthesis.getVoices(),v=G.find(x=>/^vi/i.test(x.lang));if(G.length&&!v)return het();speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t.replace(/ đ(?=[\s.,]|$)/g,' đồng'));u.lang='vi-VN';if(v)u.voice=v;u.onstart=()=>clearTimeout(h1);u.onend=u.onerror=het;speechSynthesis.speak(u)}catch(e){het()}const k=setInterval(()=>{if(xong||n!==luot){clearInterval(k);het()}},150)})}
  async function noi(t,sau){t=goi(t);tatNghe();K.cau(t);const s=K.S();if(!s)return;const n=luot+1;s.noiMay=1;K.dat('tra');await doc(t);if(K.S()!==s||luot>n)return;s.noiMay=0;s.im=Date.now();if(sau)return sau();await ngu(s.mic?300:0);if(K.S()===s&&!s.viec)nghe()}
  // ---- Nghe một câu, xong tự nghe tiếp
  function tatNghe(){const r=rec;rec=null;if(r)try{r.onend=r.onresult=r.onerror=null;r.abort()}catch(e){}K.tam('')}
  function nghe(){const s=K.S();if(!s)return;K.dat(hoi==='xn'?'cho':s.mic?'nghe':'tat');if(!s.mic||rec||document.hidden)return;const R=SR(),r=rec=new R();let chu='',t0=0,loi='';const dau=Date.now();r.lang='vi-VN';r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
    r.onresult=e=>{chu=[...e.results].map(x=>x[0].transcript).join(' ').trim();if(chu&&!t0)t0=Date.now();s.im=Date.now();s.hoi=0;K.tam(chu)};r.onerror=e=>{loi=e.error};
    r.onend=()=>{if(rec!==r)return;rec=null;if(K.S()!==s)return;if(/not-allowed|service-not-allowed|audio-capture/.test(loi)){K.ngat('mic');return K.khongMic({name:loi==='audio-capture'?'NotFoundError':'NotAllowedError'})}if(chu){s.ngan=0;return nhan(chu,t0)}K.tam('');
      if(loi==='network'||loi==='language-not-supported'){K.ngat('mic');return K.khongNghe(loi)}s.ngan=Date.now()-dau<700?(s.ngan||0)+1:0;if(s.ngan>3){K.ngat('mic');return K.khongNghe('')}setTimeout(()=>{if(K.S()===s&&!rec&&!s.noiMay&&!s.viec)nghe()},250)};
    try{r.start()}catch(e){rec=null;K.ngat('mic');K.khongNghe('')}}
  function nhan(t,luc){const s=K.S();if(!s)return;im();tatNghe();s.im=Date.now();s.hoi=0;s.noiMay=0;s.viec=(s.viec||0)+1;K.tam(t);K.dat('nghi');hang=hang.then(async()=>{let v;try{v=await xuLy(t,luc||Date.now())}catch(e){v=()=>noi('Em chưa làm được việc này. Anh/chị nói lại, hoặc đặt ở màn hình thông thường.')}if(K.S()!==s)return;s.viec--;K.ve();if(!s.viec&&v)await v()});return hang}
  // ---- Hỏi mục còn thiếu tiếp theo, đủ thì đọc phiếu và giá
  const CAU=[[/^dịch vụ/,'dv','Anh/chị cần đặt xe đi lại hay giao hàng?'],[/^(điểm đón)/,'don','Đón anh/chị ở đâu? Đang đứng ở đó thì nói "ở đây".'],[/^điểm lấy hàng/,'don','Lấy hàng ở đâu? Đang đứng ở đó thì nói "ở đây".'],[/^điểm đến/,'den','Anh/chị muốn đi đến đâu?'],[/^điểm giao/,'den','Giao hàng đến đâu?'],[/^số người/,'khach','Đi mấy người, có nhiều hành lý không?'],[/^ngày giờ/,'gio','Anh/chị muốn đón lúc mấy giờ, ngày nào?'],[/^loại hàng/,'hang','Anh/chị gửi hàng gì?'],[/^khối lượng/,'kg','Hàng nặng khoảng bao nhiêu cân?'],[/^tên người nhận/,'ten','Người nhận tên gì?'],[/^số điện thoại người nhận/,'sdt','Số điện thoại người nhận là số nào?'],[/^tên người đi/,'tenDi','Người đi tên gì?'],[/^số điện thoại người đi/,'sdtDi','Số điện thoại người đi là số nào?'],[/^ảnh hàng/,'anh','Anh/chị bấm nút Chụp ảnh hàng ở dưới giúp em.'],[/^địa chỉ điểm/,'diem','Một điểm đến chưa có trên bản đồ. Anh/chị bấm vào dòng đó để sửa.']];
  let diem=1;const ngan=a=>String(a||'').split(',').slice(0,2).join(',').trim(),vnd=n=>Math.round(n).toLocaleString('vi-VN').replace(/,/g,'.')+' đồng',bo=x=>String(x||'').replace(/ *\(.*$/,'').toLowerCase();
  function docPhieu(z){const g=z.service==='giao_hang',D=(z.dropoffs||[]).map(ngan).join(', rồi '),t=z.time==='đi ngay'?g?'giao ngay':'đi ngay':'lúc '+z.time;return `${g?`Giao ${z.goods}, ${String(z.weight_kg).replace('.',',')} cân, từ`:'Đi từ'} ${ngan(z.pickup)} đến ${D}, ${t}, ${bo(z.vehicle)}${z.passengers?`, ${z.passengers} khách`:''}${z.cod?`, thu hộ ${vnd(z.cod)}`:''}, trả bằng ${bo(z.payment)}. Giá ${vnd(z.price.total)}.${V.A.xeTu&&X.st.veh==='xm'&&!g?' Muốn đi ô tô thì nói: đổi sang ô tô.':''} Anh/chị có đặt ${g?'đơn':'chuyến'} này không?`.replace('trả bằng người nhận trả','người nhận trả tiền')}
  function hoiTiep(z,truoc){truoc=truoc?truoc+' ':'';
    const chan=(z.errors||[]).find(x=>/đang có chuyến|bảo trì|tạm khoá|tạm ngưng/.test(x));if(chan){hoi='doi';cho=[];chon=null;K.chon(null);return ()=>noi(lich(chan))}
    if(cho.length&&!chon){chon=cho.shift()}if(chon){hoi='chon';K.chon(chon.L);const n=['Một','Hai','Ba','Bốn'];return ()=>noi(`${truoc}Em thấy ${chon.L.length>1?chon.L.length+' nơi gần giống':'một nơi gần giống'}. ${chon.L.map((x,i)=>`${n[i]}, ${ngan(x.name)}`).join('. ')}. Anh/chị chọn số mấy?`)}
    K.chon(null);const m=(z.missing||[])[0],e=(z.errors||[]).find(x=>!/chưa đăng nhập/.test(x));
    if(tg&&/^(gio|buoi)$/.test(tg.hoi)){hoi='gio';return ()=>noi(truoc+(tg.hoi==='buoi'?`${tg.h} giờ sáng hay ${tg.h} giờ chiều ạ?`:'Anh/chị muốn đón lúc mấy giờ?'))}
    if(e&&!m){hoi='doi';return ()=>noi(truoc.includes(lich(e))?truoc.trim():truoc+lich(e))}
    if(m){const c=CAU.find(x=>x[0].test(m));hoi=c?c[1]:'doi';const d=/điểm (\d)$/.exec(m);diem=d&&/^(tên|số)/.test(m)?+d[1]:1;return ()=>noi(truoc+(c?d&&diem?c[2].replace('Người nhận',`Người nhận ở điểm ${diem}`).replace('người nhận',`người nhận ở điểm ${diem}`):c[2]:'Anh/chị xem lại phiếu giúp em.'))}
    if(z.quote_id){hoi='xn';qd=z.quote_id;return ()=>{if(V.A.q&&V.A.q.id===qd)V.A.q.doc=Date.now();return noi(truoc+docPhieu(z))}}
    hoi='doi';return ()=>noi(truoc+'Anh/chị xem lại phiếu giúp em.')}
  async function tiep(truoc){return hoiTiep(await V.tom(),truoc)}
  async function ghi(a,truoc){const z=await V.capNhat(a);if(z.choose)cho.push(...Object.entries(z.choose).map(([k,L])=>({k,L:L.filter((x,i)=>L.findIndex(y=>ngan(y.name)===ngan(x.name))===i),a})));const e=(z.errors||[]).find(x=>/Không tìm thấy|định vị|vị trí|phải sau|tối đa|tạm ngưng|chưa đúng|chỉ |chưa dùng|không có/i.test(x)&&!/^(Khách đang có chuyến|Mã )/.test(x));
    if(e&&!z.choose){lan=0;if(/Không tìm thấy|định vị|vị trí/.test(e)){hoi=a.dropoff&&(e.includes(a.dropoff)||!a.pickup)?'den':a.stops&&!a.pickup?'doi':'don';return ()=>noi(lich(e))}if(/điện thoại/.test(e))hoi=/người đi/.test(e)?'sdtDi':'sdt';else if(/[Gg]iờ|lịch/.test(e))hoi='gio';else return hoiTiep(z,lich(e));return ()=>noi(lich(e)+(hoi==='gio'?' Anh/chị muốn đón lúc mấy giờ?':' Anh/chị đọc lại số giúp em.'))}
    return hoiTiep(z,truoc)}
  const datLai=()=>{hoi='';chon=null;cho=[];tg=null;qd='';lan=0;K.chon(null)};
  function dongMan(t,ms){return ()=>noi(t,()=>setTimeout(()=>K.close(ms),200))}
  async function chonNoi(i){const c=chon;if(!c||!c.L[i])return;chon=null;K.chon(null);const id=c.L[i].id,m=/^stop_(\d)$/.exec(c.k);if(m){c.a.stops=c.a.stops.map((s,j)=>j===m[1]-1?id:s);cho=cho.filter(x=>x.a!==c.a);return ghi({stops:c.a.stops})}return ghi({[c.k==='pickup'?'pickup':'dropoff']:id})}
  async function xuLy(t,luc){const A=V.A,sv=A.dv||(await V.tom()).service?V.svc():null;
    if(chon){const i=chonSo(t,chon.L);if(i>=0)return chonNoi(i);if(i===-2){hoi=chon.k==='pickup'?'don':'den';chon=null;K.chon(null);return ()=>noi('Anh/chị nói rõ số nhà, tên đường hoặc nơi gần đó giúp em.')}}
    const r=hieu(t,chon?chon.k==='pickup'?'don':'den':hoi,{sv}),a=r.a;
    switch(r.lenh){
      case 'huy':case 'xoa':{const L=V.donMo();if(r.lenh==='huy'&&L.length){const z=await V.lam('cancel_booking',{});return ()=>noi(z.ok?'Em đã mở màn hình huỷ. Anh/chị chọn lý do rồi bấm nút huỷ.':L.length>1?'Anh/chị đang có nhiều đơn. Mở mục Đơn hàng, chọn đúng đơn cần huỷ.':lich((z.errors||[''])[0]).replace(/Hướng dẫn anh\/chị/,'Anh/chị'))}if(r.lenh==='huy'&&!A.dv)return ()=>noi('Anh/chị chưa có chuyến nào đang chờ.');V.xoa();datLai();return ()=>noi('Em đã xoá phiếu đang nhập. Anh/chị cần đặt xe đi lại hay giao hàng?')}
      case 'lui':{const z=await V.lam('undo_last_change');chon=null;cho=[];return z.ok===false?tiep('Chưa có gì để quay lại.'):hoiTiep(z,'Em đã trả lại như trước.')}
      case 'thuong':return dongMan('Em mở màn hình đặt xe thông thường.');
      case 'tow':case 'food':case 'dai':if(!(sv==='goods'&&r.lenh==='food')){await V.capNhat({service:{tow:'cuu_ho',food:'do_an',dai:'dai_ngay'}[r.lenh]});datLai();return dongMan(`${{tow:'Cứu hộ',food:'Đồ ăn',dai:'Xe đi nhiều ngày, khứ hồi'}[r.lenh]} thì đặt ở màn hình thông thường. Em mở cho anh/chị.`)}break;
      case 'tt':{const z=await V.lam('get_booking_status'),o=z.bookings&&z.bookings[0];return ()=>noi(!o?'Anh/chị chưa có chuyến nào đang chạy.':`${o.driver?`Tài xế ${o.driver}, biển số ${o.plate}`:'Chưa có tài xế nhận'}. Tình trạng: ${o.status}.`)}
      case 'het':return ()=>noi('Em chào anh/chị.',()=>{K.ngat('khach');K.dat('san')});
      case 'doc':if(r.trong)return hoi==='xn'||hoi==='doi'?tiep():hoi==='dv'||!sv?()=>noi('Nói điểm đón và điểm đến, em sẽ báo giá ngay.'):tiep()}
    if(hoi==='xn'&&r.tg&&r.tg.now&&!Object.keys(a).length&&!r.rn&&!r.rp&&X.st.when!=='later'){r.tg=null;r.trong=true} // "đi luôn" khi đang đi ngay là đồng ý, không phải đổi giờ
    if(hoi==='xn'&&r.trong){const q=A.q;if(!q||q.id!==qd||!V.conDung())return tiep('Phiếu hoặc giá vừa đổi, em đọc lại.');const k=luc>=q.doc&&q.doc?chac(t):'mo';if(k==='co')return dat();if(k==='khong'){hoi='doi';return ()=>noi('Vâng, em chưa đặt. Anh/chị muốn đổi gì?')}return ()=>noi('Em chưa nghe rõ. Anh/chị có đặt không? Bấm nút vàng cũng được.')}
    if(r.trong){if(hoi==='doi'&&chac(t)==='co')return tiep();if(hoi==='anh')return tiep();if(++lan>2){lan=0;return ()=>noi('Em vẫn chưa nghe rõ. Anh/chị bấm Gõ chữ, hoặc bấm vào dòng trên phiếu để sửa.')}return sv||hoi?tiep('Em chưa nghe rõ.'):()=>noi('Em chưa hiểu. Anh/chị nói ví dụ: đón ở đây, đi sân bay Nội Bài, 2 người.')}
    lan=0;if(chon&&(a.pickup||a.dropoff)){chon=null;K.chon(null)}
    if(!sv&&!a.service)a.service=a.dropoff||a.pickup||r.tg?'di_xe':undefined;if(a.service===undefined)delete a.service;
    if(r.rn||r.rp)a.recipients=[{point:/^(ten|sdt)$/.test(hoi)?diem:1,...(r.rn?{name:r.rn}:{}),...(r.rp?{phone:r.rp}:{})}];
    let truoc='';if(r.tg){const g=r.tg.now||r.tg.sau!=null?r.tg:{...(tg&&tg.g),...r.tg},z=gioTu(g,Date.now());if(z.hoi)tg={g,...z};else{tg=null;a.time=z.now?'now':iso(z.t)}}
    if(r.taiTo)truoc='Xe tải lớn nhất của NVC là 2 tấn.';return ghi(a,truoc)}
  async function dat(){const s=K.S(),r=await K.datXe(),k=K.ketQua(r,s);if(k.booked){datLai();return ()=>noi(K.CAU(),()=>{if(s.sapKT){clearTimeout(s.kt);s.sapKT()}})}if(k.pending)return ()=>noi('Mạng yếu, đơn chưa gửi tới hệ thống. App tự gửi lại khi có mạng.');if(r.changed)return tiep('Giá hoặc thông tin vừa đổi, em đọc lại.');hoi='doi';return ()=>noi(lich((k.errors||['Chưa đặt được. Thử lại sau ít giây.'])[0]))}
  // ---- Mỗi giây: im 30 giây hỏi một câu, 60 giây tạm dừng và tắt mic; ẩn trang thì tắt mic ngay (đang chụp ảnh thì chờ lâu hơn)
  function tich(s){const n=Date.now();if(document.hidden){if(rec)tatNghe();s.an=s.an||n;if(n-s.an>(hoi==='anh'?18e4:3e4))K.nghi(s);return}if(s.an){s.an=0;s.im=n;if(!rec&&!s.noiMay&&!s.viec)nghe()}if(s.noiMay||s.viec||s.xong||K.X.mo()){if(!s.hoi)s.im=n;return}if(!s.mic)return;
    if(n-s.im>=(s.hoi?3e4:6e4))return K.nghi(s);if(n-s.im>=3e4&&!s.hoi){s.hoi=1;noi('Anh/chị còn ở đó không? Cần gì cứ nói với em.')}}
  return {co:()=>!!SR(),
    async bat(s,o){s.nhip=setInterval(()=>{if(K.S()===s)tich(s)},1000);s.tat=()=>{im();tatNghe();K.chon(null)};if(s.mic)try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}catch(e){}
      if(o.chu)return nhan(o.chu);if(V.dong().length){s.viec=1;const v=await tiep();if(K.S()!==s)return;s.viec=0;return v()}nghe()},
    nghe:nhan,async tiep(){const s=K.S();if(!s||s.viec)return;im();tatNghe();s.viec=1;chon=null;cho=[];const v=await tiep();if(K.S()!==s)return;s.viec=0;return v()},
    async chon(i){const s=K.S();if(!s)return;im();tatNghe();s.viec=(s.viec||0)+1;K.dat('nghi');const v=await chonNoi(i);s.viec--;if(K.S()===s&&v)return v()},
    async loi(k){const s=K.S();if(!s)return;im();if(k.ok)return noi(K.CAU(),()=>{if(s.sapKT){clearTimeout(s.kt);s.sapKT()}});const v=k.pending?()=>noi('Mạng yếu, đơn chưa gửi tới hệ thống. App tự gửi lại khi có mạng.'):await tiep(k.errors?lich(k.errors[0]):'Giá hoặc thông tin vừa đổi, em đọc lại.');return v()},
    ngatLoi(){im();const s=K.S();if(s){s.noiMay=0;s.im=Date.now();nghe()}},get hoi(){return hoi}}};
Object.assign(VC.noiMP,{hieu,gioTu,chac,chonSo,doSo})})();
