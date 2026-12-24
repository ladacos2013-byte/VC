// NVC – đếm ẩn danh, dùng chung app khách, tài xế, trang quản lý: máy nào đã bấm tính năng gì, mở app mất bao lâu.
// Mỗi máy tính một lần mỗi ngày cho mỗi mục. Không kèm tên, số điện thoại hay mã máy.
(function(){const VC=window.VC;if(!VC||VC.do)return;
const A=/driver/.test(location.pathname)?'d':/admin/.test(location.pathname)?'a':'c',srv=()=>!!(VC.srv&&VC.srv.on);
function dem(k){const d=VC.dKey(Date.now()),x=VC.load('vc_demk',{});if(x.d!==d){x.d=d;x.k={}}if(x.k[k])return;x.k[k]=1;VC.save('vc_demk',x);
  if(srv())VC.srv.cu('dem',{k}).catch(()=>{});else{const L=VC.load('vc_dem',{});L[d]=L[d]||{};L[d][k]=(L[d][k]||0)+1;for(const o of Object.keys(L).sort().slice(0,-60))delete L[o];VC.save('vc_dem',L)}}
// Tính năng → nút bấm của nó. Tên hiện trong báo cáo nằm ở vc-dt.js
const F={c:{bando:'#mapPickB',vitri:'#myLoc',dan:'[data-paste]',mau:'[data-tk="ts"],[data-tk="tu"]',nguoi:'[data-tk="ct"],[data-tk="cs"]',chia:'#shareBtn,#shCp,#shOther',chat:'#chGo',sos:'#sosBtn',lo:'#bulkGo',kho:'#kY,[data-kho="use"]',
    doc:'[data-de="doc"],[data-set="docTo"]',tukho:'.tuq',gian:'[data-set="gian"]',tkdl:'[data-set="lite"]',moi:'[data-p="share"]',diem:'[data-p="redeem"]',quen:'[data-act="fav"]',hoadon:'#ivP,#ivV',cachtinh:'#howB',hotro:'[data-p="support"]'},
  d:{laixe:'#driveB',quet:'#scanBtn',ghichu:'[data-ch="an"]',duong:'[data-ch="ra"]',venha:'#homeSave',nghi:'[data-tn="ng"]',the:'[data-tn="qr"]',hoc:'[data-tn="qz"]',baotri:'[data-tn="mt"]',muctieu:'[data-goal]',nghingoi:'[data-rest]',rut:'[data-wd]',bangke:'#myCsv,#myCsvM,[data-tn="yc"],#mPrint',gioithieu:'[data-tn="gt"]',tkdl:'[data-dset="lite"]'}}[A];
if(F){const L=Object.entries(F),f=e=>{const t=e.target;if(t&&t.closest)for(const [k,q] of L)if(t.closest(q))dem(A+'.'+k)};document.addEventListener('click',f,true)}
// Thời gian từ lúc bấm mở tới lúc dùng được: nấc dưới 1, 2, 3, 5, 10 giây, từ 10 giây. Trang mở ngầm ở tab khác thì bỏ qua
const nac=ms=>{const i=[1e3,2e3,3e3,5e3,1e4].findIndex(v=>ms<v);return i<0?5:i};
function moApp(){try{const n=performance.getEntriesByType('navigation')[0],p=performance.getEntriesByName('first-contentful-paint')[0];if(!n||!p||document.hidden)return;const d=VC.dKey(Date.now()),x=VC.load('vc_demk',{});
  if(x.d===d&&Object.keys(x.k||{}).some(k=>k.startsWith('m.'+A+'.')))return;dem(`m.${A}.${nac(Math.max(n.domContentLoadedEventEnd,p.startTime))}`)}catch(e){}}
setTimeout(moApp,1500);
VC.do={dem,nac,F};
})();
