// NVC – từ điển tiếng Anh riêng cho trang in (nhãn, bảng kê), tải sau en.js khi chọn English.
(function(){if(!window.VCEN)return;
Object.assign(VCEN.D,{"Nhãn vận đơn NVC": "NVC shipping labels","Người nhận": "Recipient","Người gửi": "Sender","Hàng": "Goods","Quét để theo dõi": "Scan to track","Không thu tiền người nhận": "Nothing to collect from the recipient","In nhãn (khổ 100 × 150 mm)": "Print labels (100 × 150 mm)","NVC · Người vận chuyển": "NVC · Carrier","NVC68 · Người vận chuyển": "NVC68 · Carrier","Khách hàng:": "Customer:","Mã đơn": "Order ID","Ngày": "Date","Người đặt": "Booked by","Tuyến": "Route","Xe": "Vehicle","Thành tiền": "Amount","In hoặc lưu PDF": "Print or save as PDF","Tài xế:": "Driver:","Tổng thu nhập": "Total earnings","Thuế tạm tính": "Estimated tax","Thu nhập từ đầu năm đến hết tháng:": "Earnings from the start of the year to month end:","Chưa tới ngưỡng chịu thuế, chưa phải nộp.": "Below the tax threshold, nothing to pay yet.","Tổng:": "Total:","Số liệu tạm tính để tài xế tham khảo, không thay cho tờ khai thuế. Tỉ lệ và ngưỡng theo cấu hình của NVC.": "Estimates for the driver's reference, not a tax return. Rates and threshold follow NVC's settings.","Số chuyến": "Trips","Cước (sau hoa hồng NVC)": "Fares (after NVC commission)","Tiền bo": "Tips","Phí thu hộ": "COD fees","Thưởng tuần": "Weekly bonus","Thưởng ca trực": "Shift bonus","Bù khách huỷ": "Cancellation compensation","Trừ bồi thường hàng": "Damage claim deductions","Tài liệu": "Documents","Đang chuẩn bị trang in…": "Preparing the print page…","Chưa thanh toán": "Unpaid"});
const P=[
 [/^Thu người nhận: (.+)$/,'Collect from recipient: $1'],[/^Mã QR theo dõi đơn (\S+)$/,'Tracking QR code for order $1'],
 [/^Bảng kê công nợ (\d{4}-\d{2}) · (.*)$/,'Receivables statement $1 · $2'],[/^Bảng kê công nợ tháng (\d{2})\/(\d{4})$/,'Receivables statement, $1/$2'],
 [/^· MST (.*)$/,'· Tax ID $1'],[/^Địa chỉ: (.*)$/,'Address: $1'],
 [/^Hạn thanh toán: (\S+) · Trạng thái: (Đã thanh toán (\S+)|Chưa thanh toán)$/,(m,d,s,p)=>`Due: ${d} · Status: ${p?'Paid '+p:'Unpaid'}`],
 [/^Tổng (\d+) đơn$/,(m,n)=>`Total ${n} ${n==='1'?'order':'orders'}`],
 [/^Bảng kê thu nhập (\d{4}-\d{2}) · (.*)$/,'Earnings statement $1 · $2'],[/^Bảng kê thu nhập tháng (\d{2})\/(\d{4})$/,'Earnings statement, $1/$2'],
 [/^· Mã (\S+) · (.*)$/,(m,id,r)=>'· ID '+id+' · '+r.replace(/ · MST /,' · Tax ID ')],
 [/^(\d+) chuyến · ([\d,.]+) km$/,(m,n,k)=>`${n} ${n==='1'?'trip':'trips'} · ${k} km`],
 [/^· ngưỡng chịu thuế (.+)\/năm\.$/,'· tax threshold $1/year.'],[/^Thuế GTGT ([\d,]+)%:$/,'VAT $1%:'],[/^· Thuế TNCN ([\d,]+)%:$/,'· Personal income tax $1%:'],[/^· Tổng:$/,'· Total:'],
 [/^\(tính trên (.+)\)\.$/,'(on $1).'],[/^(.+) · (Xe máy|Xe van|Xe tải 1 tấn|Xe tải 2 tấn|Ô tô 4 chỗ|Ô tô 5 chỗ|Ô tô 7 chỗ)$/,(m,a,v)=>{const x=VCEN.t(a),y=VCEN.t(v);return (x==null?a:x)+' · '+(y==null?v:y)}]
];
const F=[];

VCEN.P.unshift(...P);VCEN.F.unshift(...F);
})();
window.VCEN&&Object.assign(VCEN.D,{"NVC · Người vận chuyển":"NVC · Delivery service","Tháng này":"This month","Tháng trước":"Last month","Đơn đã xong theo ngày":"Completed orders by day","Tiền":"Money","Khách trả":"Customers paid","Trả tài xế":"Paid to drivers","Thưởng tài xế":"Driver bonuses","Bồi thường":"Compensation","Chi phí cố định":"Fixed costs","Lợi nhuận ròng":"Net profit","Lý do huỷ":"Cancellation reasons","Khách đặt nhiều nhất":"Top customers","Tài xế chạy nhiều nhất":"Top drivers","Khu lấy hàng nhiều đơn nhất":"Busiest pickup areas","Mã khuyến mãi":"Promo codes","Chưa có":"None"});
window.VCEN&&VCEN.P.unshift([/^Báo cáo tháng (\d{2})\/(\d{4})$/,'Report for $1/$2'],[/^(\d+) lượt$/,'$1 uses'],[/^Số liệu lấy lúc (.+)\. Đơn đang chạy chưa tính vào doanh thu\.$/,'Data taken at $1. Orders in progress are not counted as revenue.']);
