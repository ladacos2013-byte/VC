// NVC – app khách: mã giảm giá đã dùng trên máy này, và khách phải chuyển khoản trước (hay huỷ sát giờ). Máy chủ quyết định, app chỉ báo sớm.
(function(){const VC=window.VC;if(!VC||VC.gl)return;const $=id=>document.getElementById(id);let H=null,at=0;
const pre=u=>!!(VC.srv&&VC.srv.on&&u&&u.pre&&u.pre.t&&Date.now()-u.pre.t<30*864e5);
async function get(){if(!VC.srv||!VC.srv.on||!VC.srv.has('c')||Date.now()-at<6e5)return;at=Date.now();const r=await VC.srv.cu('gl',{}).catch(()=>null);if(r&&r.ok){VC.may=(r.may||[]).map(p=>({promo:p}));H.bill()}else at=0}
// Ghi chú trên ô chọn cách trả
function pay(u){const b=$('costCard');if(!b)return;let e=$('payPre');if(!pre(u)){if(e)e.remove();return}if(!e){b.insertAdjacentHTML('beforebegin','<div class="note" id="payPre">Bạn đã huỷ nhiều đơn sau khi tài xế nhận. Trong 30 ngày, đơn cần chuyển khoản trước, NVC nhận được tiền rồi mới tìm tài xế.</div>')}}
VC.gl={init(h){H=h;setInterval(get,5e3);get()},pre,pay,get};
if(window.VCEN)Object.assign(VCEN.D,{"Bạn đã huỷ nhiều đơn sau khi tài xế nhận. Trong 30 ngày, đơn cần chuyển khoản trước, NVC nhận được tiền rồi mới tìm tài xế.":"You cancelled several orders after a driver accepted. For 30 days, orders must be paid by bank transfer first. NVC looks for a driver once the money arrives.","NVC nhận được tiền rồi mới tìm tài xế cho đơn này.":"NVC will look for a driver once the money for this order arrives.","Mã này đã dùng ở tài khoản khác trên máy này":"This code was already used by another account on this device"});
})();
