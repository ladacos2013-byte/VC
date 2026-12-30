// NVC – app khách: mã giảm giá đã dùng trên máy này.
(function(){const VC=window.VC;if(!VC||VC.gl)return;const $=id=>document.getElementById(id);let H=null,at=0;
async function get(){if(!VC.srv||!VC.srv.on||!VC.srv.has('c')||Date.now()-at<6e5)return;at=Date.now();const r=await VC.srv.cu('gl',{}).catch(()=>null);if(r&&r.ok){VC.may=(r.may||[]).map(p=>({promo:p}));H.bill()}else at=0}
VC.gl={init(h){H=h;setInterval(get,5e3);get()},get};
if(window.VCEN)Object.assign(VCEN.D,{"Mã này đã dùng ở tài khoản khác trên máy này":"This code was already used by another account on this device"});
})();
