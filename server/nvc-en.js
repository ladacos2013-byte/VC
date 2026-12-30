// Dịch thông báo đẩy cho tài xế và khách đang để app tiếng Anh (thông báo hiện cả khi app đóng nên phải dịch ở máy chủ).
// Tên người, tên khu, địa chỉ giữ nguyên. Câu chưa có bản dịch thì gửi tiếng Việt như cũ (tests/server.js báo câu còn thiếu).
// Thông báo cho quản trị luôn là tiếng Việt.
'use strict';
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const DOC={'Bằng lái xe':'Driving licence','Đăng kiểm xe':'Vehicle inspection','Bảo hiểm xe':'Vehicle insurance'};
const W=w=>w.toLowerCase()==='chuyến'?'trip':'order',nm=n=>n==='Tài xế'?'Your driver':n,num=s=>s.replace(/\./g,',');
const D={
  // Tài xế
  'Có chuyến cứu hộ mới':'New towing job','Tài khoản tài xế của bạn đã được xoá':'Your driver account has been deleted','Muốn chạy lại, mở app và đăng ký từ đầu.':'To drive again, open the app and register from the start.','Có chuyến chở khách mới':'New passenger trip','Có đơn mới':'New order',
  '✅ Quán của bạn đã được duyệt':'✅ Your restaurant has been approved','Kiểm tra thực đơn và giờ mở cửa trong trang quán.':'Check your menu and opening hours on the restaurant page.','📝 Hồ sơ quán cần sửa':'📝 Your restaurant details need changes','🔒 Quán của bạn đang tạm khoá':'🔒 Your restaurant is locked for now','🔓 Quán của bạn đã được mở lại':'🔓 Your restaurant is unlocked','💰 NVC đổi phí hoặc kỳ trả tiền của quán':'💰 NVC changed your fee or payout schedule',
  'Không nhận được':"Can't take it",'Bỏ qua':'Skip','Nhận chuyến':'Accept trip','Nhận đơn':'Accept order',
  '⏰ Hôm nay bạn đã nhận đơn 9 giờ':'⏰ You have been online for 9 hours today','Nghỉ ngơi cho an toàn. Quá 10 giờ một ngày NVC sẽ nhắc bạn dừng.':'Take a rest to stay safe. After 10 hours a day NVC will ask you to stop.',
  '⛔ Đã nhận đơn quá 10 giờ hôm nay':'⛔ You have been online for over 10 hours today','App đã tắt nhận đơn. Nghỉ ngơi, mai làm tiếp nhé.':'The app has taken you offline. Rest now and continue tomorrow.','Xong chuyến này hãy nghỉ cho an toàn.':'Please rest after this trip to stay safe.',
  'Đã tự tắt nhận đơn':'You were taken offline','Bạn chưa chụp ảnh kết thúc ca. Lần sau bấm tắt nhận đơn và chụp ảnh trước khi đóng app.':'You did not take the end-of-shift photo. Next time, go offline and take the photo before closing the app.',
  'Giờ tới khu này thường đông đơn. Mở tab Đơn mới để xem đường đi.':'This area is usually busy around this time. Open the New orders tab for directions.',
  'Gửi giấy tờ mới ở tab Tôi để nhận đơn lại.':'Send the new document in the Me tab to receive orders again.',
  '📷 NVC cần bạn mở app một lần':'📷 Please open the app once','Một số ảnh (giấy tờ, ảnh xác thực) chưa lên máy chủ. Mở app NVC Tài xế khi có mạng, app sẽ tự gửi.':'Some photos (documents, verification) are not uploaded yet. Open the NVC Driver app while online and it will send them.',
  'NVC cập nhật bảng giá. Thu nhập mỗi cuốc tính theo giá mới từ giờ đó.':'NVC is updating its prices. Earnings per job follow the new prices from that time.',
  // Khách
  'Mở app NVC để xem chi tiết.':'Open the NVC app for details.','Tài xế đang đến lấy hàng.':'The driver is on the way to pick up your parcel.','NVC đang tìm tài xế khác cho bạn.':'NVC is finding you another driver.',
  'Ra gặp tài xế giúp NVC nhé.':'Please come out to meet the driver.','Chuyến đi đã kết thúc':'Your trip has ended','Đã giao xe tới gara':'Your vehicle has reached the garage','Cảm ơn bạn. Chấm điểm tài xế trong app.':'Thank you. Rate your driver in the app.',
  '🟢 Bạn còn nhận đơn không?':'🟢 Still taking orders?','Bấm Còn nhận hoặc mở app để online tiếp. Không trả lời trong 15 phút thì máy chủ tắt nhận đơn.':'Tap Still online or open the app to stay online. With no reply in 15 minutes, you will be taken offline.','Còn nhận':'Still online','✅ Bạn đang online':'✅ You are online','Có đơn là máy báo. Không chạy nữa thì mở app tắt nhận đơn.':'You will be alerted to new orders. Open the app to go offline when you stop.',
  '📍 Mở app NVC để khách thấy xe':'📍 Open the NVC app so your customer can see you','🔔 Thông báo NVC đang hoạt động':'🔔 NVC notifications are working','Tin thử từ máy chủ. Bạn thấy tin này khi tắt màn hình hoặc đang mở app khác là được.':'Test message from the server. If you see it with the screen off, all is well.',
  '📷 Đã gửi ảnh':'📷 Photo sent','📍 Đã gửi vị trí':'📍 Location sent','Tôi ra ngay':"I'm coming out now",'Bạn tới đâu rồi?':'Where are you now?','Tôi đang ở cổng chính':"I'm at the main gate",'Chờ tôi 2 phút':'Wait 2 minutes for me','Tôi đang đến':'I am on my way','Em tới điểm đón rồi, anh chị ra xe giúp em':'I am at the pickup point, please come out','Anh chị đứng ở đâu ạ?':'Where are you standing?','Kẹt xe, tới trễ 10 phút':'Stuck in traffic, 10 minutes late','Đơn đang trên đường giao.':'Your parcel is on its way.','Người nhận chuẩn bị nhận hàng.':'The recipient should get ready to receive it.'};
const P=[
  [/^Phí ([\d,]+)% tiền món · Trả tiền: Mỗi (ngày|tuần|tháng)$/,(m,p,k)=>`Fee ${p.replace(',','.')}% of the food price · Paid every ${{ngày:'day',tuần:'week',tháng:'month'}[k]}`],
  [/^Tài xế đã chờ bạn (\d+) phút$/,'Your driver waited $1 minutes'],
  [/^(Chuyến|Đơn) (\S+) đã đóng vì (?:bạn chưa ra xe|tài xế không lấy được hàng)\. (?:NVC không thu tiền|NVC giữ ([\d.]+ đ) phí chọn tài xế để bù cho tài xế, phần còn lại hoàn cho bạn)\. Khi cần thì bạn đặt lại\.$/,(m,a,b,k)=>`${a==='Đơn'?`Order ${b} was closed because the driver could not pick up the goods.`:`Trip ${b} was closed because you did not come out.`} ${k?`NVC keeps ${k} of the driver choice fee to pay the driver and refunds the rest.`:'You are not charged.'} Book again when you need to.`],
  [/^Máy bạn ngừng gửi vị trí (\d+) phút rồi\. Đơn (\S+) đang chạy\.$/,'Your phone stopped sending its location $1 minutes ago. Order $2 is in progress.'],
  [/^(.+) sắp tới (?:điểm đón|điểm lấy hàng)$/,(m,n)=>nm(n)+' is almost at the pickup point'],
  [/^(Bạn chuẩn bị ra xe|Xe cứu hộ còn cách khoảng 500 m|Bạn chuẩn bị sẵn hàng)\.(?: Xe (.+?)\.)?(?: Mã lên xe: (\S+))?$/,(m,a,x,c)=>({B:/hàng/.test(a)?'Please have the parcel ready.':'Please get ready to come out.',X:'The rescue vehicle is about 500 m away.'})[a[0]]+(x?` Vehicle ${x}.`:'')+(c?' Boarding code: '+c:'')],
  [/^💬 (.+) nhắn bạn$/,(m,n)=>`💬 ${n==='Khách'?'Your customer':nm(n)} sent you a message`],
  [/^⭐ Khách chọn bạn cho (chuyến|đơn) xa$/,(m,w)=>`⭐ A customer chose you for a long-distance ${W(w)}`],
  [/^(Bạn đang chở khách: chỉ để biết\. |Chưa ai nhận\. )?(.*) → (.*?)( · ([\d,.]+) km)?$/s,(m,b,x,y,k,n)=>`${b?b[0]==='C'?'Not taken yet. ':'You have a passenger: for information only. ':''}${x} → ${y}${k?` · ${n.replace(',','.')} km`:''}`],
  [/^📍 NVC mời bạn tới khu (.+)$/,'📍 NVC invites you to $1'],
  [/^🏠 Tới giờ về nhà \((.+)\)$/,'🏠 Time to head home ($1)'],
  [/^Mở app để bật nhận cuốc về (.+), đỡ chạy xe không\.$/,(m,a)=>`Open the app and turn on jobs towards ${a==='nhà'?'home':a}, so you don't drive back empty.`],
  [/^(Bằng lái xe|Đăng kiểm xe|Bảo hiểm xe) đã hết hạn: tạm khoá nhận đơn$/,(m,d)=>DOC[d]+' has expired: new orders are paused'],
  [/^(Bằng lái xe|Đăng kiểm xe|Bảo hiểm xe) còn (\d+) ngày hết hạn$/,(m,d,n)=>`${DOC[d]} expires in ${n} ${n==='1'?'day':'days'}`],
  [/^Hết hạn ngày (\S+)\. Gia hạn sớm rồi gửi ảnh ở tab Tôi\.$/,'Expires on $1. Renew early and send a photo in the Me tab.'],
  [/^💰 Giá cước đổi từ (.+)$/,(m,h)=>'💰 Prices change from '+h.replace(/ngày /,'on ')],
  [/^Cước mỗi cuốc (tăng|giảm) khoảng ([\d,.]+)%(?:, thu nhập của bạn đổi theo\.|: với (\d+) cuốc 14 ngày qua của bạn, thu nhập dự kiến ([+−])([\d.]+) đ\/cuốc\.)$/,
    (m,d,p,n,s,v)=>`Fares ${d==='tăng'?'go up':'go down'} by about ${p.replace(',','.')}%`+(n?`: based on your ${n} jobs in the last 14 days, expect ${s}${num(v)} VND per job.`:', and your earnings change with them.')],
  [/^(Chuyến|Đơn) (\S+) đã huỷ$/,(m,w,id)=>`${cap(W(w))} ${id} was cancelled`],
  [/^(.+) đã nhận (chuyến|đơn) (\S+)$/,(m,n,w,id)=>`${nm(n)} accepted ${W(w)} ${id}`],
  [/^(?:Xe (.+?)\. )?Tài xế đang đến đón bạn\.(?: Mã lên xe: (\S+))?$/,(m,x,c)=>`${x?`Vehicle ${x}. `:''}Your driver is on the way.${c?' Boarding code: '+c:''}`],
  [/^Tài xế đã trả (chuyến|đơn) (\S+)$/,(m,w,id)=>`The driver gave up ${W(w)} ${id}`],
  [/^(.+) (?:đã đến điểm đón|đã đến điểm lấy hàng)$/,(m,n)=>nm(n)+' has arrived at the pickup point'],
  [/^Bạn đã huỷ nhiều đơn$/,'You have cancelled many orders'],
  [/^Bạn đã huỷ(?: hoặc để tài xế chờ)? (\d+) đơn sau khi tài xế nhận trong (\d+) ngày\. Huỷ thêm thì NVC có thể tạm khoá tài khoản\.$/,(m,a,b)=>`You ${/chờ/.test(m)?'cancelled or missed':'cancelled'} ${a} orders after a driver accepted within ${b} days. NVC may lock your account if this continues.`],
  [/^(Chuyến|Đơn) (\S+) đổi sang tài xế (.+)$/,(m,w,i,n)=>`${n} is your new driver (${w==='Chuyến'?'trip':'order'} ${i})`],
  [/^Xe (.+)\. Mở app NVC để xem chi tiết\.$/,(m,a)=>`Vehicle ${a}. Open the NVC app for details.`],
  [/^NVC (chuyển|gán) (chuyến|đơn) (\S+) cho bạn$/,(m,k,w,i)=>`NVC ${k==='gán'?'assigned':'moved'} ${w==='chuyến'?'trip':'order'} ${i} to you`],
  [/^Gặp tài xế (.*) tại (.*)\. Mở app để xem\.$/s,(m,a,b)=>`Meet driver ${a} at ${b}. Open the app for details.`],
  [/^(Đón khách|Lấy hàng): (.*)$/s,(m,k,a)=>`Pickup: ${a}`],
  [/^(Chuyến|Đơn) (\S+) đã chuyển cho tài xế khác$/,(m,w,i)=>`${w==='Chuyến'?'Trip':'Order'} ${i} was moved to another driver`],
  [/^Tài xế (.*) sẽ đưa lại bạn ([\d.]+) đ\.$/,(m,n,a)=>`Driver ${n} will pay you back ${num(a)} VND.`],
  [/^Đưa cho tài xế (.*) ([\d.]+) đ\.$/,(m,n,a)=>`Give driver ${n} ${num(a)} VND.`],
  [/^Giao lại cho tài xế (.*)\.$/,(m,n)=>`Hand it over to driver ${n}.`],
  [/^Bạn không cần chạy nữa\.$/,'You no longer need to do it.'],
  [/^Xe đi lệch đường\. Bạn vẫn ổn chứ\?$/,'Your vehicle is off route. Are you OK?'],
  [/^Xe đứng yên hơn 10 phút\. Bạn vẫn ổn chứ\?$/,'Your vehicle has been stopped for over 10 minutes. Are you OK?'],
  [/^Chuyến (\S+)\. Mở app để trả lời, hoặc bấm SOS nếu cần giúp\.$/,'Trip $1. Open the app to answer, or press SOS if you need help.'],
  [/^(.+) đang đi xe NVC$/,'$1 is on an NVC ride'],
  [/^Tài xế (.*) · (.*)\. Bấm để theo dõi chuyến (\S+)\.$/,'Driver $1 · $2. Tap to follow trip $3.'],
  [/^Bạn nhận ([\d.]+) đ thưởng giới thiệu$/,(m,a)=>`You received a ${num(a)} VND referral reward`],
  [/^Tiền đã vào Ví NVC\.$/,'The money is in your NVC Wallet.'],
  [/^Đã nạp ([\d.]+) đ vào ví$/,(m,a)=>`${num(a)} VND added to your wallet`],
  [/^NVC đã chuyển ([\d.]+) đ cho bạn$/,(m,a)=>`NVC sent you ${num(a)} VND`],
  [/^Mã yêu cầu (\S+)\.$/,'Request $1.'],
  [/^NVC hoàn ([\d.]+) đ vào ví$/,(m,a)=>`NVC refunded ${num(a)} VND to your wallet`],
  [/^Yêu cầu ví chưa được duyệt$/,'Wallet request declined'],
  [/^Mã yêu cầu (\S+)\. Mở app để xem lý do\.$/,'Request $1. Open the app to see why.'],
  [/^Nhắn chuyến đi cho người thân$/,'Send your trip to your family'],
  [/^Chưa tự gửi được cho (.+)\. Mở chuyến, bấm Chia sẻ để nhắn tin\.$/,'Could not send to $1 automatically. Open the trip and tap Share.'],
  [/^Đã gửi chuyến đi cho người thân$/,'Trip sent to your family'],
  [/^(.+) đang theo dõi được chuyến (\S+)\.$/,'$1 can now follow trip $2.'],
  [/^Mã lên xe của bạn: (\S+)$/,'Your boarding code: $1'],
  [/^Đơn (\S+) đã giao thành công$/,'Order $1 was delivered'],
  [/^Tài xế đã lấy hàng (\S+)$/,'The driver picked up order $1'],
  [/^Đơn (\S+) đang được giao$/,'Order $1 is being delivered'],
  [/^(\d\d:\d\d) tài xế tới lấy hàng ở (.+)$/,'Pickup at $1 from $2'],[/^Đã có (\d+) đơn\. Còn đơn nào thì đặt trước giờ lấy 30 phút\.$/,'$1 orders so far. Book any others 30 minutes before pickup.'],
  [/^Tuần trước bạn gửi (\d+) đơn$/,'You sent $1 orders last week'],[/^Giao thành công (\d+)%\. Bấm để xem báo cáo tuần\.$/,'$1% delivered. Tap for the weekly report.'],[/^Tài xế đã nhận (\d+) đơn của bạn$/,'The driver picked up $1 of your orders']];
Object.assign(D,{'Chưa có đơn nào. Đặt trước giờ lấy 30 phút để kịp chuyến.':'No orders yet. Book 30 minutes before pickup to catch this run.','Bấm để xem báo cáo tuần.':'Tap for the weekly report.','Các đơn đang trên đường giao.':'The orders are on their way.'});
// Đồ để quên, đổi giờ hẹn, báo nghỉ (nvc-qh.js)
P.unshift([/^🎒 Khách báo quên đồ · (.+)$/,'🎒 Customer left an item · $1'],[/^(.+)\. Xem trong xe rồi trả lời khách\.$/,'$1. Check your car, then reply.'],[/^Mở chuyến (\S+) để gọi và hẹn chỗ nhận\.$/,'Open trip $1 to call and arrange the return.'],[/^NVC đang xem tiếp chuyến (\S+)\.$/,'NVC is looking into trip $1.'],[/^Bạn nhận được rồi thì bấm Đã nhận lại ở chuyến (\S+)\.$/,'Once you have it, tap I got it back on trip $1.'],
  [/^🕒 Có giao lại lần 2 không\? · (.+)$/,'🕒 Try delivery again? · $1'],[/^(.+)\. Tài xế hẹn giao lại lúc (\S+) ngày (\S+)\. Mở đơn để trả lời trong 30 phút\.$/,'The driver can try again at $2 on $3. Open the order to reply within 30 minutes.'],[/^🕒 Người gửi đồng ý giao lại · (.+)$/,'🕒 Sender agreed to a second attempt · $1'],[/^Giao lại lúc (\S+) ngày (\S+)\.$/,'Deliver again at $1 on $2.'],[/^↩ Người gửi không giao lại · (.+)$/,'↩ Sender declined a second attempt · $1'],[/^Mang hàng về trả người gửi\.$/,'Bring the parcel back to the sender.'],
  [/^🕒 Khách muốn đổi giờ hẹn · (.+)$/,'🕒 Customer wants another time · $1'],[/^Giờ mới: (\S+) ngày (\S+)\. Trả lời trong 10 phút\.$/,'New time: $1 on $2. Reply within 10 minutes.'],[/^Giờ mới: (\S+) ngày (\S+)\.$/,'New time: $1 on $2.'],[/^Tài xế đồng ý đổi giờ · (.+)$/,'Driver agreed to the new time · $1'],[/^Tài xế không đổi giờ được · (.+)$/,"Driver can't change the time · $1"]);
Object.assign(D,{'🎒 Tài xế đã tìm thấy đồ của bạn':'🎒 The driver found your item','Tài xế chưa tìm thấy đồ':'The driver has not found your item','Tài xế báo đã trả đồ':'The driver says your item was returned','Đơn vẫn giữ giờ cũ.':'The old time stays.','🌴 Hôm nay bạn báo nghỉ':'🌴 You are on leave today','Chụp ảnh kết thúc ca để tắt nhận đơn.':'Take the end-of-shift photo to go offline.','🌴 Đã tắt nhận đơn vì bạn báo nghỉ':'🌴 You were taken offline because you are on leave','Muốn làm lại sớm thì bật nhận đơn, app sẽ hỏi kết thúc nghỉ.':'To come back early, go online and the app will ask to end your leave.','👋 Bạn đã hết ngày nghỉ':'👋 Your leave is over','Sẵn sàng thì mở app và bật nhận đơn.':'When ready, open the app and go online.'});
D['Mở app để quét mã QR. Đã chuyển rồi thì bấm Tôi đã chuyển.']='Open the app to scan the QR code. If you already paid, tap I have paid.';
P.unshift([/^NVC chưa nhận được ([\d.]+) đ của (chuyến|đơn) (\S+)$/,(m,a,w,o)=>`NVC has not received ${num(a)} VND for ${W(w)} ${o}`],[/^NVC đã nhận ([\d.]+) đ bạn chuyển$/,(m,a)=>`NVC received your ${num(a)} VND transfer`],[/^NVC đã nhận ([\d.]+) đ cho đơn (\S+)$/,(m,a,o)=>`NVC received ${num(a)} VND for order ${o}`]);
P.unshift([/^📌 Có đơn theo lịch lấy hàng (\S+)$/,'📌 Orders for your $1 pickup'],[/^(.*)\. Mở app để nhận\.$/s,'$1. Open the app to accept.'],[/^📌 Lịch lấy hàng cố định lúc (\S+)$/,'📌 Daily pickup at $1'],[/^(.*)\. Bấm để xem và nhận lịch\.$/s,'$1. Tap to view and take it.'],[/^(.*): giờ mới (\S+)\. Muốn chạy tiếp thì nhận lại lịch\.$/s,'$1: new time $2. Take the schedule again to keep it.'],[/^(.*) lúc (\S+) không cần giữ tài xế nữa\.$/s,'$1 at $2 no longer needs a driver.'],[/^📌 (\S+) lấy hàng ở (.*)$/s,'📌 $1 pickup at $2'],[/^Đang có (\d+) đơn\. (.*)\. Không đi được thì bấm Nghỉ lần tới\.$/s,'$1 orders so far. $2. If you cannot make it, tap Skip next one.'],[/^(.*)\. Không đi được thì bấm Nghỉ lần tới\.$/s,'$1. If you cannot make it, tap Skip next one.'],[/^📌 Đã có tài xế lấy hàng lúc (\S+)$/,'📌 A driver is set for your $1 pickup'],[/^(.*) sẽ tới (.*) theo lịch\. Đơn hẹn giờ này được giữ cho tài xế\.$/s,'$1 will come to $2 as scheduled. Orders for this time are held for them.'],[/^Tài xế thôi lịch lấy hàng (\S+)$/,'The driver left your $1 pickup'],[/^NVC đang tìm tài xế khác cho (.*)\.$/s,'NVC is finding another driver for $1.'],[/^📌 NVC xếp bạn lấy hàng lúc (\S+)$/,'📌 NVC assigned you the $1 pickup'],[/^(.*)\. Không chạy được thì bấm Thôi lịch\.$/s,'$1. If you cannot do it, tap Leave schedule.'],[/^(.*) lúc (\S+) không còn trong lịch của bạn\.$/s,'$1 at $2 is no longer on your schedule.'],[/^(.*) lúc (\d\d:\d\d)\.$/s,'$1 at $2.']);
Object.assign(D,{'📌 Lịch lấy hàng đã đổi':'📌 Pickup schedule changed','📌 Cửa hàng bỏ lịch lấy hàng':'📌 The shop cancelled the schedule','📌 Lịch lấy hàng đã giao cho người khác':'📌 Your pickup schedule went to another driver','📌 NVC đã bỏ lịch lấy hàng của bạn':'📌 NVC removed your pickup schedule','📌 Cửa hàng muốn đổi tài xế':'📌 The shop asked for another driver','Đã trừ vào số tiền bạn nợ NVC.':'It has been deducted from what you owe NVC.','NVC đang tìm tài xế cho bạn.':'NVC is finding you a driver.','Cảm ơn bạn.':'Thank you.'});
// Đồ ăn (nvc-da.js)
Object.assign(D,{'Bấm nhận trong 5 phút, quá giờ đơn tự huỷ.':'Accept within 5 minutes or the order is cancelled.','Quán đang làm món.':'The restaurant is preparing your food.','Tài xế đang tới lấy món.':'Your driver is on the way to collect it.','NVC đang tìm tài xế cho bạn.':'NVC is finding a driver for you.','Bấm nhận để NVC gọi tài xế.':'Accept it so NVC can call a driver.','Làm món ngay. NVC đang gọi tài xế.':'Start cooking now. NVC is calling a driver.','Quán chưa nhận đơn sau 5 phút. Bạn chưa mất tiền.':'The restaurant did not accept within 5 minutes. You were not charged.','Chưa nhận được chuyển khoản sau 15 phút. Bạn chưa mất tiền.':'No transfer arrived within 15 minutes. You were not charged.','Quán chưa nhận đơn sau 5 phút':'Not accepted within 5 minutes','Chưa nhận được chuyển khoản sau 15 phút':'No transfer within 15 minutes','Mở đơn để theo dõi tài xế.':'Open the order to track your driver.'});
P.unshift([/^✅ NVC đã nhận ([\d.]+) đ phí của quán$/,(m,a)=>`✅ NVC received your ${num(a)} VND fee`],[/^💸 NVC đã chuyển ([\d.]+) đ cho quán$/,(m,a)=>`💸 NVC sent you ${num(a)} VND`],[/^💰 NVC cộng ([\d.]+) đ$/,(m,a)=>`💰 NVC added ${num(a)} VND`],[/^💰 NVC trừ ([\d.]+) đ$/,(m,a)=>`💰 NVC deducted ${num(a)} VND`],[/^Xem chi tiết ở tab Tiền\.$/,'See details in the Money tab.'],[/^Quán đang làm món\.$/,'The restaurant is cooking.']);
P.unshift([/^🍜 Đơn mới (\S+) · ([\d.]+) đ$/,(m,o,a)=>`🍜 New order ${o} · ${num(a)} VND`],[/^(.+) đã nhận đơn (VC\S+)$/,'$1 accepted order $2'],[/^Chuyển khoản ([\d.]+) đ trong 15 phút để quán làm món\.$/,(m,a)=>`Transfer ${num(a)} VND within 15 minutes so the restaurant can start.`],[/^Món của đơn (\S+) đã xong$/,'The food for order $1 is ready'],[/^(.+) không làm được đơn (\S+)$/,'$1 cannot make order $2'],[/^Lý do: (.+)\. NVC sẽ hoàn tiền cho bạn\.$/,'Reason: $1. NVC will refund you.'],[/^Lý do: (.+)\.$/,'Reason: $1.'],[/^✅ Khách đã trả tiền · đơn (\S+)$/,'✅ Paid · order $1'],[/^🛵 Tài xế (.*) đang tới lấy đơn (\S+)$/,'🛵 Driver $1 is coming for order $2'],[/^Biển số (.*)\. Đọc mã (\S+) để đưa đúng món\.$/,'Plate $1. Check code $2 before handing over.'],[/^❌ Đơn (\S+) đã huỷ$/,'❌ Order $1 cancelled'],[/^(Khách|NVC): (.*)\. Dừng làm món này\.$/,(m,w,y)=>`${w==='Khách'?'Customer':'NVC'}: ${y}. Stop preparing this order.`]);
function tr(s){s=String(s||'');if(!s)return s;if(Object.hasOwn(D,s))return D[s];for(const [r,x] of P)if(r.test(s))return s.replace(r,x);return null}
const en=d=>({...d,title:tr(d.title)??d.title,body:tr(d.body)??d.body,...(d.acts?{acts:d.acts.map(a=>({...a,title:tr(a.title)??a.title}))}:{})});
module.exports={tr,en};
