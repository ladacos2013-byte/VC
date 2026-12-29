// NVC – thẻ Liên hệ ở cuối tab Tài khoản (khách) và tab Tôi (tài xế): tên công ty, địa chỉ, mã số thuế, hotline nếu đã có.
// Sửa thông tin ở gia-cuoc.json › congTy, lienHe.hotline. Chân các trang giới thiệu và track.html ghi sẵn trong trang.
(function(){const VC=window.VC;if(!VC||VC.lh)return;const {esc,toast}=VC;let D=null;
if(window.VCEN)Object.assign(VCEN.D,{'Liên hệ':'Contact','Địa chỉ':'Address','Mã số thuế':'Tax code','Chỉ đường':'Directions','Chép thông tin':'Copy details','Gọi hotline':'Call hotline','Đã chép thông tin công ty':'Company details copied','Máy không cho chép. Bấm giữ chữ để chép.':'Copying is blocked. Press and hold the text to copy.'});
// tx: app tài xế đã có nút Gọi tổng đài riêng
const card=(c,tx)=>{D=c;const h=!tx&&VC.EX.lienHe.hotline,B='class="btn2" style="flex:1;display:grid;place-items:center;text-decoration:none"';return `<div class="card" id="lhC"><h2>Liên hệ</h2><b data-raw>${esc(c.ten)}</b>
  <p style="margin:8px 0 0"><span class="mute">Địa chỉ</span><br><span data-raw>${esc(c.diaChi)}</span></p><p style="margin:8px 0 12px"><span class="mute">Mã số thuế</span><br><span data-raw style="user-select:all">${esc(c.mst)}</span></p>
  <div style="display:flex;gap:8px">${h?`<a ${B} href="tel:${esc(h.replace(/[^\d+]/g,''))}">Gọi hotline</a>`:''}<a ${B} href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.diaChi)}" target="_blank" rel="noopener">Chỉ đường</a><button ${B} data-lh="chep">Chép thông tin</button></div></div>`};
document.addEventListener('click',async e=>{if(!D||!e.target.closest('[data-lh]'))return;try{await navigator.clipboard.writeText(`${D.ten}\nĐịa chỉ: ${D.diaChi}\nMã số thuế: ${D.mst}`);toast('Đã chép thông tin công ty')}catch(x){toast('Máy không cho chép. Bấm giữ chữ để chép.')}});
VC.lh={card}})();
