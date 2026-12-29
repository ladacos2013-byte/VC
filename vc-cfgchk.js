// NVC – kiểm tra bảng giá trước khi lưu (dùng chung: trang quản lý báo ô sai, máy chủ từ chối lưu bản sai).
// Trả về danh sách [{p: đường dẫn như "xe.bike.giaMoiKm", m: lời nhắc}], rỗng là ổn.
(function(){
function cfgCheck(c){const E=[],add=(p,m)=>{if(E.length<50&&!E.some(e=>e.p===p))E.push({p,m})},num=v=>typeof v==='number';
  const walk=(x,p,k)=>{if(Array.isArray(x))x.forEach((v,i)=>walk(v,p+'.'+i,k));else if(x&&typeof x==='object')for(const [kk,v] of Object.entries(x))walk(v,p?p+'.'+kk:kk,kk);
    else if(num(x)){if(!Number.isFinite(x))add(p,'không phải số');else if(x<0)add(p,'không được âm');
      else if(/phantram/i.test(k)&&x>100)add(p,'phần trăm không quá 100');else if(/^(sang|chieu|dem)(Tu|Den)$/.test(k)&&x>24)add(p,'giờ trong ngày từ 0 đến 24')}};
  if(!c||typeof c!=='object'||Array.isArray(c))return [{p:'',m:'bảng giá sai dạng'}];walk(c,'','');
  const bac=(L,p)=>{if(!Array.isArray(L))return;let last=0;L.forEach((b,i)=>{const d=+b.denKm||0;if(!(+b.gia>0))add(`${p}.${i}.gia`,'giá mỗi km phải lớn hơn 0');
      if(d===0){if(i!==L.length-1)add(`${p}.${i}.denKm`,'bậc "trở lên" (đến km = 0) phải nằm cuối')}else if(d<=last)add(`${p}.${i}.denKm`,'bậc km phải tăng dần');else last=d})};
  const xe=(X,p)=>{for(const [id,v] of Object.entries(X||{})){if(!v||typeof v!=='object')continue;for(const f of ['giaMoCua','giaMoiKm'])if(num(v[f])&&!(v[f]>0))add(`${p}.${id}.${f}`,'phải lớn hơn 0');bac(v.bacKm,`${p}.${id}.bacKm`)}};
  xe(c.xe,'xe');xe(c.diXe&&c.diXe.xe,'diXe.xe');if(c.cuuHo)bac(c.cuuHo.bacKm,'cuuHo.bacKm');
  (Array.isArray(c.beVac)?c.beVac:[]).forEach((b,i)=>{if(+b.denKg>0&&+b.denKg<=+b.tuKg)add(`beVac.${i}.denKg`,'"đến kg" phải lớn hơn "từ kg"')});
  {const h=c.lienHe&&c.lienHe.hotline;if(h&&!/^\+?[\d .]{8,16}$/.test(String(h)))add('lienHe.hotline','chỉ gồm chữ số, từ 8 số')}
  {const v=c.chiaTien&&c.chiaTien.vatPhanTram;if(v!=null&&!(v>=0&&v<=20))add('chiaTien.vatPhanTram','từ 0 đến 20')}
  if(c.duong&&![0,1].includes(c.duong.tinhGia))add('duong.tinhGia','chỉ ghi 1 (bật) hoặc 0 (tắt)');
  return E}
if(typeof module!=='undefined')module.exports={cfgCheck};if(typeof window!=='undefined'&&window.VC)window.VC.cfgCheck=cfgCheck})();
