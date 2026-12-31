// NVC – trang quản lý, tab Bảng giá: sửa giá cước, so sánh, lưu lên máy chủ. Tải khi mở tab (show('price') trong admin.html).
// Sửa bảng giá cước (chạy khi mở tab Bảng giá)
// Giá đi xe mặc định (khi gia-cuoc.json chưa có mục diXe)
// Tiền xe chờ mỗi ngày khi đặt lịch đi về: SỐ MẪU, chủ sửa ở tab Bảng giá
const CHO_MAU={"xm":200000,"c4":500000,"c5":550000,"c7":700000,"c16":1000000,"c29":1500000};
const DIXE_ADM={"xe":{"xm":{"ten":"Xe máy","moTa":"1 khách · có mũ bảo hiểm cho khách","khach":1,"giaMoCua":13000,"kmMoCua":2,"giaMoiKm":4300,"bacKm":[],"phutDen":4},
 "c4":{"ten":"Ô tô 4 chỗ","moTa":"Tối đa 3 khách · cốp nhỏ, vừa 2 vali xách tay","khach":3,"giaMoCua":29000,"kmMoCua":2,"giaMoiKm":10500,"bacKm":[{"denKm":25,"gia":10500},{"denKm":0,"gia":9000}],"phutDen":6},
 "c5":{"ten":"Ô tô 5 chỗ","moTa":"Tối đa 4 khách · cốp rộng, vừa 3 vali lớn","khach":4,"giaMoCua":32000,"kmMoCua":2,"giaMoiKm":12000,"bacKm":[{"denKm":25,"gia":12000},{"denKm":0,"gia":10000}],"phutDen":7},
 "c7":{"ten":"Ô tô 7 chỗ","moTa":"Tối đa 6 khách · gia đình, nhiều hành lý","khach":6,"giaMoCua":38000,"kmMoCua":2,"giaMoiKm":14000,"bacKm":[{"denKm":25,"gia":14000},{"denKm":0,"gia":12000}],"phutDen":8},
 "c16":{"ten":"Xe 16 chỗ","moTa":"Tối đa 15 khách · đi nhóm, đưa đón sân bay","khach":15,"giaMoCua":250000,"kmMoCua":5,"giaMoiKm":16000,"bacKm":[],"phutDen":25},
 "c29":{"ten":"Xe 29 chỗ","moTa":"Tối đa 28 khách · đoàn công ty, du lịch","khach":28,"giaMoCua":450000,"kmMoCua":5,"giaMoiKm":22000,"bacKm":[],"phutDen":40}},
 "choNgay":CHO_MAU,"tuyChon":{"khuHoiPhanTram":70,"phutChoKhuHoi":30,"gheTreEm":30000,"thuCung":20000,"hanhLyLon":25000,"bienTen":30000},"themDiemDung":{"xeMay":5000,"xeKhac":15000}};
function initPrice(){
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>(Math.round(n/1000)*1000).toLocaleString('vi-VN')+' đ';
let orig=null,cfg=null;
const XE=['bike','van','t1','t2'],RX=['xm','c4','c5','c7','c16','c29'],ALL=[...XE,...RX];
// Xe giao hàng nằm ở cfg.xe, xe chở khách nằm ở cfg.diXe.xe
const xp=id=>RX.includes(id)?'diXe.xe.'+id:'xe.'+id;
const X=(c,id)=>RX.includes(id)?c.diXe?.xe?.[id]:c.xe[id];
// Các nhóm ô: [đường dẫn trong bảng giá, nhãn, loại]
const groups=()=>[
  {t:'Hotline',h:'Số khách và tài xế bấm gọi trong app. Để trống thì app ẩn nút gọi và chỉ còn nút chat với NVC.',f:[['lienHe.hotline','Số hotline','t'],['lienHe.gio','Giờ trực','t']]},
  {sec:'📦 Giao hàng'},
  ...XE.filter(id=>X(cfg,id)).map(vg),
  {t:'Phụ phí ban đêm và ngày lễ',h:'Cộng thêm % cước chính. Ban đêm tính theo giờ đặt hoặc giờ hẹn (không áp dụng ghép đơn). Ngày lễ ghi MM-DD (hằng năm) hoặc YYYY-MM-DD (một lần, như Tết âm lịch), cách nhau dấu phẩy.',f:[['phuPhi.demPhanTram','Ban đêm: tăng thêm (%)'],['phuPhi.demTu','Ban đêm từ (giờ)'],['phuPhi.demDen','Ban đêm đến (giờ)'],['phuPhi.lePhanTram','Ngày lễ, Tết: tăng thêm (%)'],['phuPhi.ngayLe','Danh sách ngày lễ, Tết','t']]},
  {t:'Phí chờ',h:'Tài xế bấm "Đã đến" khi tới điểm đón / lấy hàng. Miễn phí số phút đầu, sau đó tính theo từng block phút. Khách trả qua Ví NVC thì trừ ví, còn lại trả tiền mặt cho tài xế. Tài xế hưởng phần sau hoa hồng.',f:[['phiCho.mienPhut','Miễn phí (phút đầu)'],['phiCho.moiPhut','Tính theo mỗi (phút)'],['phiCho.xeMay','Xe máy: giá mỗi block (đ)'],['phiCho.xeKhac','Ô tô, xe tải: giá mỗi block (đ)']]},
  {t:'Giao lại lần 2',h:'Người nhận vắng, tài xế hẹn giờ quay lại và người gửi đồng ý thì cộng phí này. Tính theo % cước chính, không thấp hơn mức tối thiểu. Để cả hai là 0 thì giao lại miễn phí.',f:[['giaoLai.phanTram','Phí giao lại (% cước chính)'],['giaoLai.toiThieu','Tối thiểu (đ)']]},
  {t:'Thưởng tài xế theo tuần',h:'Tính theo số chuyến xong trong tuần (thứ Hai – Chủ nhật), lấy mốc cao nhất đạt được. Thưởng cộng vào bảng kê tuần và đối soát. Để 0 để tắt.',f:[['thuongTuan.moc1','Mốc 1: số chuyến'],['thuongTuan.thuong1','Mốc 1: thưởng (đ)'],['thuongTuan.moc2','Mốc 2: số chuyến'],['thuongTuan.thuong2','Mốc 2: thưởng (đ)']]},
  {t:'Giảm giá giờ vắng',h:'Giảm % cước chính (có mức tối đa) cho đơn đặt hoặc hẹn trong các khung giờ ít đơn. Ghi khung giờ dạng 13-16 (từ 13:00 tới trước 16:00), cách nhau dấu phẩy. Xem giờ ít đơn ở tab Báo cáo. Không áp dụng ghép đơn. Để 0 để tắt.',f:[['gioVang.phanTram','Giảm (%)'],['gioVang.toiDa','Giảm tối đa (đ)'],['gioVang.khung','Khung giờ vắng','t']]},
  {t:'Giới thiệu bạn bè',h:'Người được giới thiệu nhận mã giảm 20.000 đ khi đăng ký. Người giới thiệu nhận số tiền này vào Ví NVC khi bạn mới hoàn thành đơn đầu tiên. Không tính khi hai tài khoản đăng ký trên cùng một máy.',f:[['gioiThieu.thuong','Người giới thiệu nhận (đ)']]},
  {t:'Hội viên NVC (gói tháng)',h:'Khách mua gói 30 ngày bằng Ví NVC, được giảm % cước mỗi đơn (có mức tối đa một đơn). Gói tự gia hạn nếu ví đủ tiền, nhắc trước 3 ngày.',f:[['hoiVien.gia','Giá gói 30 ngày (đ)'],['hoiVien.giamPhanTram','Giảm mỗi đơn (%)'],['hoiVien.giamToiDa','Giảm tối đa một đơn (đ)']]},
  {t:'Chất lượng tài xế',h:'Tài xế trả lại đơn đã nhận: từ số lần "nhắc" trong 7 ngày thì nhắc, từ số lần "khoá" thì tạm khoá nhận đơn. Khách bị từ số tài xế này báo thì quản trị được cảnh báo.',f:[['chatLuong.huyNhac','Trả đơn: nhắc từ (lần / 7 ngày)'],['chatLuong.huyKhoa','Trả đơn: tạm khoá từ (lần / 7 ngày)'],['chatLuong.khoaGio','Thời gian tạm khoá (giờ)'],['chatLuong.baoKhach','Cảnh báo khách bị báo từ (tài xế)']]},
  {t:'Bồi thường hàng',h:'Khách gửi yêu cầu trong số ngày sau khi giao. Đơn có bảo hiểm bồi thường tối đa giá trị đã mua bảo hiểm; không mua thì tối đa mức dưới đây. Tài xế có lỗi chịu phần trăm số tiền bồi thường.',f:[['boiThuong.toiDa','Không mua bảo hiểm: tối đa (đ)'],['boiThuong.ngay','Gửi yêu cầu trong (ngày)'],['boiThuong.taiXePhanTram','Tài xế có lỗi chịu (%)'],['boiThuong.hanXuLy','Hạn xử lý (ngày làm việc)'],['boiThuong.tuDong','Tự đóng khi khách không bổ sung sau (ngày, 0 = tắt)']]},
  {t:'Giữ chân khách',h:'Khách đã từng đặt nhưng vắng số ngày dưới đây tự nhận mã QUAYLAI; khách khai ngày sinh nhận mã SINHNHAT đúng ngày sinh nhật. Mã dùng được trong số ngày hạn. Đặt 0 để tắt.',f:[['giuChan.ngayVang','Khách vắng từ (ngày)'],['giuChan.giamVang','Mã quay lại giảm (đ)'],['giuChan.sinhNhat','Quà sinh nhật giảm (đ)'],['giuChan.hanNgay','Mã dùng trong (ngày)']]},
  {t:'Đơn định kỳ, điều phối, công nợ',h:'Đơn định kỳ: app tạo đơn trước giờ lấy số tiếng dưới đây, giờ hẹn giao bằng giờ lấy cộng số phút. Điều phối: đơn chờ tài xế quá số phút thì lên bảng điều phối, còn dưới số phút tới giờ hẹn thì báo sắp trễ; tài xế đang chạy được gợi ý đơn dọc đường nếu đi thêm không quá số km. Công nợ: nhắc doanh nghiệp trước hạn ngày 10 số ngày.',f:[['dinhKy.taoTruocGio','Tạo đơn định kỳ trước (giờ)'],['dinhKy.phutGiao','Hẹn giao sau giờ lấy (phút)'],['dieuPhoi.choPhut','Đơn chờ tài xế quá (phút)'],['dieuPhoi.sapTrePhut','Báo sắp trễ khi còn (phút)'],['dieuPhoi.themKmToiDa','Đơn dọc đường đi thêm tối đa (km)'],['congNo.nhacTruocNgay','Nhắc công nợ trước hạn (ngày)']]},
  {t:'VAT nằm trong giá',h:'Tách từ tiền khách trả trước khi chia. NVC hưởng 20% tổng tiền, tài xế phần còn lại. Chỉ áp dụng chuyến đặt sau khi lưu.',f:[['chiaTien.vatPhanTram','VAT (%)']]},
  {t:'Giá thuê xe của NVC68',h:'Tài xế thuê xe trả mỗi ngày, nhận 100% tiền khách trả sau VAT. Giá mới dùng cho hợp đồng ký sau khi lưu; hợp đồng đang chạy đổi giá ở tab Tài xế › Thuê xe NVC68. 0 = chưa cho thuê loại xe này.',f:Object.keys(VC.thue.GIA0).map(k=>['thueXe.'+k,(VC.VEHN[k]||k)+' (đ/ngày)'])},
  {t:'Thuế tạm tính của tài xế',h:'Dùng cho bảng kê thu nhập tháng của tài xế và file thuế ở tab Báo cáo. Thu nhập của tài xế từ đầu năm vượt ngưỡng thì tạm tính thuế GTGT và TNCN theo tỉ lệ dưới đây. Kiểm tra lại với quy định thuế hiện hành trước khi dùng.',f:[['thue.gtgtPhanTram','Thuế GTGT (%)'],['thue.tncnPhanTram','Thuế TNCN (%)'],['thue.nguongNam','Ngưỡng thu nhập năm (đ)'],['thue.canhBaoPhanTram','Nhắc tài xế khi đạt (% ngưỡng)']]},
  {t:'Thời hạn lưu trữ dữ liệu',h:'App tự dọn theo các mốc dưới đây (0 = tắt). Ảnh hàng và tin nhắn của đơn đã xong bị xoá sau số tháng; đơn quá số năm chỉ còn quận/thành phố và số tiền; khách không dùng app trong số tháng thì được nhắc trước, đến hạn thì ẩn thông tin như khi tự xoá tài khoản. Xem và chạy ở tab Sao lưu.',f:[['luuTru.anhThang','Giữ ảnh và tin nhắn (tháng)'],['luuTru.chungTuNam','Giữ chứng từ đầy đủ (năm)'],['luuTru.ngungThang','Khách ngưng dùng (tháng)'],['luuTru.nhacNgay','Nhắc khách trước (ngày)'],['luuTru.catThang','Cất đơn đã xong quá (tháng) vào IndexedDB']]},
  {t:'Cảnh báo bất thường',h:'Trang quản trị so 24 giờ qua với 28 ngày trước đó và báo lên Tổng quan, chuông thông báo (mỗi việc một lần mỗi ngày).',f:[['batThuong.chamPhanTram','Khu vực giao chậm hơn thường lệ (%)'],['batThuong.minDon','Số đơn tối thiểu để so khu vực'],['batThuong.huyPhanTram','Tỉ lệ huỷ trong 24 giờ (%)'],['batThuong.boDon','Tài xế bỏ qua/trả đơn trong 24 giờ'],['batThuong.choPhut','Đơn chờ tài xế quá (phút)'],['batThuong.capDon','Một khách đi cùng một tài xế trong 7 ngày (đơn)'],['batThuong.xaKm','Bấm đã giao cách điểm giao quá (km)']]},
  {t:'Ca trực tài xế',h:'Các khung ca trong ngày (giờ đầu-giờ cuối, cách nhau dấu phẩy) và các ca cao điểm. Tài xế đăng ký ca cao điểm và chạy xong đủ số chuyến trong ca thì được thưởng, cộng vào bảng kê tuần. "Đơn mỗi tài xế" dùng để tính số tài xế cần cho mỗi ca.',f:[['caTruc.khung','Các khung ca','t'],['caTruc.caoDiem','Ca cao điểm','t'],['caTruc.thuong','Thưởng mỗi ca cao điểm (đ)'],['caTruc.soChuyen','Số chuyến tối thiểu trong ca'],['caTruc.donMoiTaiXe','Số đơn một tài xế chạy mỗi ca']]},
  {t:'Đánh giá khách hàng',h:'Tài xế chấm khách 1–5 sao sau chuyến; tài xế khác thấy điểm này trước khi nhận đơn. Khách có điểm trung bình dưới mức dưới đây (tính từ số lượt chấm tối thiểu) thì quản trị được báo.',f:[['danhGiaKhach.thap','Điểm thấp: dưới (sao)'],['danhGiaKhach.toiThieu','Tính từ số lượt chấm']]},
  {t:'Giờ cao điểm',h:'Cước tăng thêm trong hai khung giờ này.',f:[['gioCaoDiem.tangPhanTram','Tăng thêm (%)'],['gioCaoDiem.sangTu','Sáng từ (giờ)'],['gioCaoDiem.sangDen','Sáng đến (giờ)'],['gioCaoDiem.chieuTu','Chiều từ (giờ)'],['gioCaoDiem.chieuDen','Chiều đến (giờ)']]},
  {t:'Giá theo ngày trong tuần',h:'Cước tăng thêm vào thứ 7, Chủ nhật (theo ngày lấy hàng, đón khách; cộng dồn với giờ cao điểm). 0 = như ngày thường.',f:[['cuoiTuan.t7PhanTram','Thứ 7 tăng thêm (%)'],['cuoiTuan.cnPhanTram','Chủ nhật tăng thêm (%)']]},
  {t:'Giá theo nhu cầu',h:'Tự tăng cước khi số đơn chờ tài xế gấp nhiều lần số tài xế rảnh đang nhận đơn. Quản trị bật tay được ở Tổng quan khi mưa, có sự kiện. Đơn ghép và đơn hẹn quá 30 phút không tăng. Tăng tối đa 0 = tắt.',f:[['nhuCau.tiLe1','Mức 1: đơn chờ gấp (lần) số tài xế rảnh'],['nhuCau.tang1','Mức 1: tăng (%)'],['nhuCau.tiLe2','Mức 2: đơn chờ gấp (lần)'],['nhuCau.tang2','Mức 2: tăng (%)'],['nhuCau.toiDa','Tăng tối đa (%)'],['nhuCau.minDon','Chỉ tăng khi có ít nhất (đơn chờ)']]},
  {t:'Tài xế nhận chuyến về nhà',h:'Tài xế bật "Đang về nhà" thì cuốc trả khách gần nhà hoặc cùng đường về lên đầu. Giới hạn số lần bật mỗi ngày để tài xế không bật cả ngày chỉ để chọn cuốc ngon (0 = không giới hạn). "Cùng đường": quãng đi thêm so với về thẳng không quá số phần trăm dưới đây (tối thiểu 3 km). Giảm cuốc thuận đường: tài xế đang về nhà nhận cuốc cùng đường thì khách được giảm (trả trước thì hoàn vào ví), đỡ chạy xe không cho tài xế, cuốc được nhận nhanh hơn. Chạm mức NVC chịu tối đa mỗi ngày thì ngưng giảm tới hôm sau và báo chủ.',f:[['veNha.lanNgay','Số lần bật mỗi ngày'],['veNha.vongPhanTram','Đi vòng thêm tối đa (%)'],['veNha.giamPhanTram','Giảm cho khách cuốc thuận đường (%, 0 = tắt)'],['veNha.giamToiDa','Giảm tối đa mỗi cuốc (đ)'],['veNha.taiXeChiuPhanTram','Tài xế chịu (% phần giảm, còn lại NVC chịu)'],['veNha.ngayToiDa','NVC chịu tối đa mỗi ngày (đ, 0 = không giới hạn)']]},
  {t:'Giờ chạy của tài xế',h:'Tài xế chạy liên tục quá số giờ thì app nhắc nghỉ; nghỉ ngắn hơn số phút nghỉ vẫn tính là chạy liên tục. Quá số giờ tối đa trong ngày thì app khuyên dừng và trang quản trị tô đỏ. 0 = tắt.',f:[['taiXe.lienTucGio','Nhắc nghỉ sau (giờ chạy liên tục)'],['taiXe.nghiPhut','Nghỉ giữa ca (phút)'],['taiXe.toiDaGio','Tối đa mỗi ngày (giờ)']]},
  {t:'Lợi nhuận',h:'Chi phí cố định mỗi tháng (lương, văn phòng, máy chủ, quảng cáo…) dùng cho báo cáo lợi nhuận ở tab Báo cáo, chia đều theo ngày. Chi phí xăng, khấu hao mỗi km: khi lưu, loại xe có giá mỗi km thấp hơn thì được cảnh báo (0 = tắt).',f:[['loiNhuan.chiPhiThang','Chi phí cố định mỗi tháng (đ)'],['loiNhuan.chiPhiKmXeMay','Xăng, khấu hao xe máy (đ/km)'],['loiNhuan.chiPhiKmXeKhac','Xăng, khấu hao ô tô, xe tải (đ/km)']]},
  {t:'Ghép đơn',h:'Đặt trước giờ chốt thì giao trong ngày, sau giờ chốt giao sáng hôm sau.',f:[['ghepDon.giamPhanTram','Giảm cước (%)'],['ghepDon.gioChot','Giờ chốt nhận đơn trong ngày']]},
  {t:'Tuỳ chọn thêm',h:'Phần trăm tính trên cước chuyến.',f:[['tuyChon.hoaTocPhanTram','Giao hoả tốc (% cước)'],['tuyChon.hangDeVo','Hàng dễ vỡ (đ)'],['tuyChon.quayVePhanTram','Quay về điểm lấy (% cước)'],['tuyChon.nguoiDiCung','Người đi cùng xe (đ)']]},
  {bv:1},
  {t:'Chọn tài xế (chuyến xa)',h:'Khách tự chọn tài xế khi chuyến dài từ số km này, cả giao hàng và đi xe. Phí cộng vào cước, không áp dụng mã giảm giá. Tài xế được chọn không nhận chuyến thì khách được hoàn khoản này.',f:[['chonTaiXe.phi','Phí chọn tài xế (đ)'],['chonTaiXe.tuKm','Áp dụng từ (km)'],['chonTaiXe.giuPhut','Giữ đơn cho tài xế được chọn (phút)'],['chonTaiXe.hoaHongPhanTram','NVC giữ trên phí chọn tài xế (%)'],['chonTaiXe.mocSao','Huy hiệu "Đánh giá cao": từ số sao'],['chonTaiXe.mocDanhGia','Huy hiệu: cần ít nhất (đánh giá)'],['chonTaiXe.quenSoChuyen','Ưu đãi khách quen: từ số chuyến với tài xế yêu thích'],['chonTaiXe.quenGiam','Ưu đãi khách quen: giảm phí chọn tài xế (đ, NVC chịu)'],['chonTaiXe.giuTruocGio','Chuyến đặt trước: giữ đơn tới trước giờ đón (giờ)'],['chonTaiXe.huyHoanPhanTram','Khách huỷ sau khi tài xế được chọn đã nhận: hoàn (%) phí chọn']]},
  {t:'Thêm điểm giao',h:'Cộng cho mỗi điểm giao từ điểm thứ 2.',f:[['themDiemGiao.xeMay','Xe máy (đ / điểm)'],['themDiemGiao.xeKhac','Xe van, xe tải (đ / điểm)']]},
  {t:'Bảo hiểm hàng',h:'Phí tính theo giá trị hàng khách khai.',f:[['baoHiem.phanTram','Phí (% giá trị)'],['baoHiem.toiThieu','Phí tối thiểu (đ)'],['baoHiem.denToiDa','Đền tối đa (đ)']]},
  ...(cfg.diXe?[{sec:'🚗 Đặt xe đi lại (chở người)'},...RX.filter(id=>X(cfg,id)).map(vg),
  {t:'Tuỳ chọn chuyến đi',h:'Khứ hồi tính theo % cước chiều đi.',f:[['diXe.tuyChon.khuHoiPhanTram','Khứ hồi (% cước)'],['diXe.tuyChon.phutChoKhuHoi','Khứ hồi: tài xế chờ tối đa (phút)']]},
  {t:'Đặt xe dài ngày: tiền chờ mỗi ngày',h:'Khách đặt lịch đi về, xe chờ nhiều ngày: cước chiều đi + cước chiều về + tiền chờ mỗi ngày dưới đây. Số đang có là số mẫu, sửa lại theo giá của bạn.',f:RX.filter(id=>X(cfg,id)).map(id=>['diXe.choNgay.'+id,`${X(cfg,id).ten} (đ / ngày)`])},
  {t:'Thêm điểm đến',h:'Cộng cho mỗi điểm đến từ điểm thứ 2.',f:[['diXe.themDiemDung.xeMay','Xe máy (đ / điểm)'],['diXe.themDiemDung.xeKhac','Ô tô, xe khách (đ / điểm)']]}]:[]),
  {sec:'🪪 Tài xế: xác thực và tài khoản'},
  {t:'Xác thực khuôn mặt tài xế',h:'Tài xế chụp ảnh khuôn mặt khi mở app để nhận đơn, sau đơn xong đầu tiên trong ngày, và sau một số đơn chọn ngẫu nhiên (từ đơn thứ 2 tới đơn thứ "đơn tối đa"). Đếm lại từ 0h mỗi ngày, riêng từng tài xế. Ảnh không đạt quá số lần thử thì tạm dừng nhận đơn, báo NVC và chủ xe. Bản chạy thử chỉ lưu ảnh để quản trị đối chiếu.',f:[['xacThuc.bat','Bật xác thực (1 = bật, 0 = tắt)'],['xacThuc.ngauNhien','Số lần ngẫu nhiên mỗi ngày'],['xacThuc.toiDa','Chọn ngẫu nhiên tới đơn thứ'],['xacThuc.thuLai','Số lần thử trước khi khoá'],['xacThuc.giuAnh','Giữ bao nhiêu ảnh gần nhất mỗi tài xế']]},
  {t:'Tài khoản tài xế',h:'Không ký quỹ. Tài xế giữ toàn bộ tiền khách trả và nợ NVC phí dịch vụ, VAT. Thưởng, khoản NVC trả tự trừ vào nợ. Nợ vượt hạn mức (0 = không giới hạn), hoặc sang ngày mới còn nợ hôm trước, thì tạm dừng nhận đơn và hiện mã QR chuyển khoản cho công ty; NVC xác nhận đã nhận tiền là mở lại. Số dư dương rút về ngân hàng khi NVC duyệt.',f:[['taiKhoan.hanMuc','Hạn mức nợ (đ)'],['taiKhoan.hanMucMon','Hạn mức riêng cho tiền món thu trong ngày (đ)'],['taiKhoan.khoaQuaNgay','Khoá khi sang ngày còn nợ (1 = có, 0 = không)'],['taiKhoan.rutToiThieu','Rút tối thiểu (đ)']]},
  {t:'Tính km theo đường thật',h:'Km lấy theo lộ trình VIETMAP lúc khách đặt. Tài xế đi đường khác thì giá vẫn giữ nguyên.',f:[['duong.tinhGia','Bật (1 = bật, 0 = tắt)']]},
  {sec:'🚨 Cứu hộ ô tô'},
  {t:'Xe cứu hộ sàn trượt',h:'Tính km từ chỗ xe hỏng tới gara. Khách thấy giá cố định trước khi đặt. Phí BOT tài xế nhập theo vé thực tế, tài xế hưởng đủ.',f:[['cuuHo.giaMoCua','Giá mở cửa (đ)'],['cuuHo.kmMoCua','Số km đầu tính trong giá mở cửa'],['cuuHo.giaMoiKm','Giá mỗi km tiếp theo (đ)'],['cuuHo.phutDen','Thời gian xe cứu hộ đến (phút)'],['cuuHo.demPhanTram','Ban đêm: tăng thêm (%)'],['cuuHo.demTu','Ban đêm từ (giờ)'],['cuuHo.demDen','Ban đêm đến (giờ)']]}
];
// Nhóm ô của một loại xe
function vg(id){const r=RX.includes(id),P=xp(id);return {tid:id,t:X(cfg,id).ten,h:'Cước = giá mở cửa (đã gồm số km đầu) + tiền các km tiếp theo. Có bậc giá km thì tính theo bậc, không có thì dùng một giá mỗi km.',f:[
    [`${P}.giaMoCua`,'Giá mở cửa (đ)'],[`${P}.kmMoCua`,'Số km đầu tính trong giá mở cửa'],[`${P}.giaMoiKm`,'Giá mỗi km tiếp theo (đ)'],
    r?[`${P}.khach`,'Chở tối đa (số khách)']:[`${P}.toiDaKg`,'Chở tối đa (kg)'],[`${P}.phutDen`,'Tài xế đến sau khoảng (phút)'],[`${P}.moTa`,'Mô tả hiện cho khách','t']]}}
function kmCost(x,d){
  if(d<=x.kmMoCua)return 0;const T=(x.bacKm||[]).filter(t=>t.gia>0);if(!T.length)return (d-x.kmMoCua)*x.giaMoiKm;
  let c=0,from=x.kmMoCua;for(const t of T){const to=t.denKm>0?t.denKm:Infinity;if(to<=from)continue;c+=(Math.min(d,to)-from)*t.gia;from=to;if(d<=to)break}return c;
}
const get=(o,p)=>p.split('.').reduce((a,k)=>a?.[k],o);
const set=(o,p,v)=>{const k=p.split('.'),l=k.pop();k.reduce((a,x)=>a[x]??(a[x]={}),o)[l]=v};

function build(){
  $('form').innerHTML=groups().map(g=>g.bv?BVCARD:g.sec?`<h2 class="psec">${esc(g.sec)}</h2>`:`<div class="card"><h2>${esc(g.t)}</h2><p class="hint">${esc(g.h)}</p><div class="grid">${g.f.map(([p,l,t])=>
    `<div><label for="f_${p}">${esc(l)}</label><input id="f_${p}" data-p="${p}" ${t?'':'type="number" inputmode="decimal" min="0"'} value="${esc(get(cfg,p)??'')}"></div>`).join('')}</div>${g.tid?`<h3 style="font-size:16px;margin:16px 0 4px">Bậc giá theo km</h3><p class="hint">Mỗi bậc: tính đến km thứ mấy và giá mỗi km. Bậc cuối để trống "đến km" nghĩa là áp dụng từ đó trở đi. Không có bậc nào thì dùng "Giá mỗi km tiếp theo".</p><div id="tier_${g.tid}"></div><button class="btn b2" data-tadd="${g.tid}">+ Thêm bậc</button>`:''}</div>`).join('')+
''; // thẻ bê vác được chèn sau thẻ Tuỳ chọn thêm
  bvBuild();ALL.forEach(tierBuild);mark();preview();VC.need('vc-dgq.js').then(()=>VC.dgq.gan()).catch(()=>{});
}
function tierBuild(id){
  const x=X(cfg,id),el=$('tier_'+id);if(!x||!el)return;x.bacKm=x.bacKm||[];let from=x.kmMoCua;
  el.innerHTML=x.bacKm.map((t,i)=>{const lab=`Từ km ${Math.floor(from)+1}`;from=t.denKm>0?t.denKm:from;return `<div class="row"><div><label for="td_${id}${i}">${lab} đến km (trống = trở đi)</label><input id="td_${id}${i}" data-tier="${id}" data-i="${i}" data-k="denKm" type="number" inputmode="numeric" min="0" value="${t.denKm>0?esc(t.denKm):''}"></div>
    <div><label for="tg_${id}${i}">Giá mỗi km (đ)</label><input id="tg_${id}${i}" data-tier="${id}" data-i="${i}" data-k="gia" type="number" inputmode="numeric" min="0" value="${esc(t.gia)}"></div>
    <button class="x" data-tdel="${id}" data-i="${i}" aria-label="Xoá bậc ${i+1}">×</button></div>`}).join('');
}
const BVCARD=`<div class="card" id="bvCard"><h2>Phí bê vác (bác tài hỗ trợ)</h2><p class="hint">Mỗi mức gồm khối lượng từ – đến và phí. Phí 0 đ hiện cho khách là <b>Miễn phí</b>; mức có phí hiện chữ <b>Hỗ trợ tài xế</b>, số tiền hiện ở phần chi phí. Xếp từ nhẹ đến nặng, mức sau nên bắt đầu ngay sau mức trước. Mức cuối để trống ô <b>Đến</b> nghĩa là từ đó trở lên.</p><div id="bv"></div><div class="err" id="bvWarn"></div><button class="btn b2" id="bvAdd">+ Thêm mức</button></div>`;
// Đọc khối lượng từ tên cũ ("10–45 kg") nếu bảng giá chưa có tuKg, denKg
const bvNorm=c=>{(c.beVac=c.beVac||[]).forEach(b=>{if(b.tuKg==null||b.denKg==null){const m=String(b.ten).match(/\d+/g)||[];b.tuKg=+(m[0]||0);b.denKg=+(m[1]||0)}})};
// "Đến" để trống (0) = từ mức này trở lên, chỉ dùng cho mức cuối
const bvName=b=>b.denKg>0?`${b.tuKg}–${b.denKg} kg`:`Từ ${b.tuKg} kg trở lên`;
const bvShow=b=>`${bvName(b)} · ${b.gia?'Hỗ trợ tài xế':'Miễn phí'}`; // số tiền chỉ hiện trong phần chi phí
function bvBuild(){
  $('bv').innerHTML=cfg.beVac.map((b,i)=>`<div class="row bvr"><div><label for="bvf${i}">Từ (kg)</label><input id="bvf${i}" data-bv="${i}" data-k="tuKg" type="number" inputmode="numeric" min="0" value="${esc(b.tuKg)}"></div>
    <div><label for="bvd${i}">Đến (kg)</label><input id="bvd${i}" data-bv="${i}" data-k="denKg" type="number" inputmode="numeric" min="0" placeholder="trở lên" value="${b.denKg>0?esc(b.denKg):''}"></div>
    <div><label for="bvg${i}">Phí (đ)</label><input id="bvg${i}" data-bv="${i}" data-k="gia" type="number" inputmode="numeric" min="0" step="1000" value="${esc(b.gia)}"></div>
    <button class="x" data-del="${i}" aria-label="Xoá mức ${i+1}">×</button><div class="small bvs" id="bvs${i}" style="grid-column:1/-1">Mức ${i+1} · khách thấy: <b>${esc(bvShow(b))}</b></div></div>`).join('')||'<p class="hint">Chưa có mức nào: khách sẽ không thấy lựa chọn bê vác.</p>';
  bvCheck();
}
function bvCheck(){
  const w=[];cfg.beVac.forEach((b,i)=>{const n=cfg.beVac[i+1];
    if(!(b.denKg>0)){if(n)w.push(`Mức ${i+1}: chỉ mức cuối được để trống "đến" (trở lên).`);return}
    if(b.denKg<=b.tuKg)w.push(`Mức ${i+1}: "đến" phải lớn hơn "từ".`);
    if(n&&n.tuKg<=b.denKg)w.push(`Mức ${i+1} và ${i+2} chồng nhau (${b.denKg} kg và ${n.tuKg} kg).`);
    else if(n&&n.tuKg>b.denKg+1)w.push(`Hở từ ${b.denKg+1} đến ${n.tuKg-1} kg giữa mức ${i+1} và ${i+2}.`)});
  $('bvWarn').textContent=w.join(' ');
}
function mark(){
  let n=0;
  document.querySelectorAll('[data-p]').forEach(i=>{const c=String(get(cfg,i.dataset.p))!==String(get(orig,i.dataset.p));i.classList.toggle('chg',c);n+=c});
  document.querySelectorAll('[data-bv]').forEach(i=>{const o=orig.beVac[i.dataset.bv],c=!o||String(o[i.dataset.k])!==String(cfg.beVac[i.dataset.bv][i.dataset.k]);i.classList.toggle('chg',c);n+=c});
  if(cfg.beVac.length!==orig.beVac.length)n++;
  ALL.forEach(id=>{if(X(cfg,id)&&JSON.stringify(X(cfg,id).bacKm||[])!==JSON.stringify(X(orig,id)?.bacKm||[]))n++});
  $('stat').textContent=n?`${n} thay đổi chưa lưu`:'Chưa có thay đổi';
  try{localStorage.setItem('vc_admin_draft',JSON.stringify({base:JSON.stringify(orig),cfg}))}catch(e){}
}
// Cước một chuyến 3, 5, 10 km trước và sau khi đổi (giờ thường), chỉ loại xe có thay đổi: xem trước khi lưu
function fareDiff(){const K=[3,5,10],f=(c,id,d)=>{const x=X(c,id);return x?x.giaMoCua+kmCost(x,d):null},R=[];
  for(const id of ALL){const a=K.map(d=>f(orig,id,d)),b=K.map(d=>f(cfg,id,d));if(b[0]==null||a.every((v,i)=>v===b[i]))continue;R.push([X(cfg,id).ten,a,b])}
  if(!R.length)return '<p class="small" style="margin:0">Cước theo km không đổi.</p>'+realDiff();const pc=(a,b)=>a?`${b>=a?'+':'−'}${Math.abs(Math.round((b-a)/a*1000)/10).toString().replace('.',',')}%`:'';
  return `<div class="scroll" tabindex="0"><table class="tbl" id="fareDiff"><caption class="small" style="text-align:left">Cước một chuyến (giờ thường) trước → sau khi đổi</caption><thead><tr><th>Xe</th>${K.map(d=>`<th class="r">${d} km</th>`).join('')}</tr></thead><tbody>${R.map(([n,a,b])=>`<tr><td>${esc(n)}</td>${K.map((_,i)=>`<td class="r">${a[i]==null?'–':fmt(a[i])} → <b>${fmt(b[i])}</b>${a[i]!==b[i]?` <span class="small">(${pc(a[i],b[i])})</span>`:''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`+realDiff()}
// Tính lại 20 đơn gần nhất (đơn không huỷ, có km) theo bảng giá mới: chênh lệch cước (giờ thường, chưa tính cao điểm, khuyến mãi)
// Giờ cao điểm theo bảng giá c (sáng, chiều; giờ đến không tính): cước nhân thêm tangPhanTram
const wkF=(c,t)=>{const g=(c&&c.cuoiTuan)||{},d=new Date(t).getDay();return 1+(d===6?+g.t7PhanTram||0:d===0?+g.cnPhanTram||0:0)/100}; // thứ 7, Chủ nhật
const peakH=(c,t)=>{const g=c&&c.gioCaoDiem,h=new Date(t).getHours();return !!g&&((h>=g.sangTu&&h<g.sangDen)||(h>=g.chieuTu&&h<g.chieuDen))};
function realData(N=20){const f=(c,o)=>{const x=X(c,o.vid);return x?(x.giaMoCua+kmCost(x,+o.km))*(peakH(c,o.t)?1+(+c.gioCaoDiem.tangPhanTram||0)/100:1)*wkF(c,o.t):null},L=[];
  for(const o of VC.orders()){if(L.length>=N)break;if(o.cancel||!(+o.km>0)||!o.vid)continue;const a=f(orig,o),b=f(cfg,o);if(a==null||b==null)continue;L.push({o,a,b})}
  if(!L.length)return null;const A=L.reduce((s,x)=>s+x.a,0),B=L.reduce((s,x)=>s+x.b,0);return {L,A,B,pc:A?Math.round((B-A)/A*1000)/10:0,top:L.slice().sort((p,q)=>Math.abs(q.b-q.a)-Math.abs(p.b-p.a))[0]}}
// Đổi nhiều nhất theo loại xe và theo khu (100 đơn gần nhất, nhóm có từ 2 đơn): 3 nhóm đổi nhiều nhất mỗi loại
function realGroups(){const R=realData(100);if(!R)return '';const P=v=>(v>=0?'+':'−')+String(Math.abs(v)).replace('.',',')+'%',g=k=>{const G={};for(const x of R.L){const n=k(x.o);if(!n)continue;const z=G[n]=G[n]||{n:0,a:0,b:0};z.n++;z.a+=x.a;z.b+=x.b}
    return Object.entries(G).filter(([,z])=>z.n>=2&&z.a>0).map(([n,z])=>[n,Math.round((z.b-z.a)/z.a*1000)/10]).filter(x=>x[1]).sort((p,q)=>Math.abs(q[1])-Math.abs(p[1])).slice(0,3)};
  const V=g(o=>o.veh||o.vid),A=g(o=>String(o.from||'').split(',').pop().trim()),T=L=>L.map(([n,v])=>`<span data-raw>${esc(n)}</span> ${P(v)}`).join(' · ');
  const H=g(o=>peakH(cfg,o.t)?'Giờ cao điểm':'Giờ thường').sort((a,b)=>a[0]<b[0]?-1:1),HT=H.map(([n,v])=>`${n} ${P(v)}`).join(' · '); // tách giờ cao điểm (theo bảng giá mới) để thấy riêng phần đổi hệ số cao điểm
  return V.length||A.length||H.length?`<p class="small" id="realGrp" style="margin:4px 0 0">${[V.length?`Theo loại xe: ${T(V)}.`:'',A.length?`Theo khu: ${T(A)}.`:'',H.length?`<span id="realPk">${HT}.</span>`:''].filter(Boolean).join(' ')}</p>`:''}
function realDiff(){const R=realData();if(!R)return '';const {L,A,B,pc,top}=R,sg=v=>(v>=0?'+':'−')+fmt(Math.abs(v));
  return `<p class="small" id="realDiff" style="margin:8px 0 0">Tính lại ${L.length} đơn gần nhất theo giá mới: cước ${fmt(A)} → <b>${fmt(B)}</b> (${pc>=0?'+':'−'}${String(Math.abs(pc)).replace('.',',')}%).${top.b!==top.a?` Đổi nhiều nhất: <span data-raw>${esc(top.o.id)}</span> (${sg(top.b-top.a)}).`:''}</p>${realGroups()}`}
function preview(){
  const d=+$('pkm').value||0,g=cfg.gioCaoDiem;
  $('prev').innerHTML=ALL.filter(id=>X(cfg,id)).map(id=>{const x=X(cfg,id),p=x.giaMoCua+kmCost(x,d),r=RX.includes(id);
    return `${id==='xm'?'<tr><td colspan="4" class="small"><b>🚗 Đặt xe đi lại (chở người)</b></td></tr>':id==='bike'?'<tr><td colspan="4" class="small"><b>📦 Giao hàng</b></td></tr>':''}<tr><td>${esc(x.ten)}${r?` <span class="small">· ${x.khach} khách</span>`:''}</td><td>${fmt(p)}</td><td>${fmt(p*(1+g.tangPhanTram/100))}</td><td>${r?'–':fmt(p*(1-cfg.ghepDon.giamPhanTram/100))}</td></tr>`}).join('');
  {const w=cfg.cuoiTuan||{},a=+w.t7PhanTram||0,b=+w.cnPhanTram||0,el=$('wkPrev'),x=X(cfg,'bike');el.classList.toggle('hide',!(a||b));
   if((a||b)&&x){const p=x.giaMoCua+kmCost(x,d);el.textContent=`Cuối tuần: thứ 7 +${a}%, Chủ nhật +${b}%. ${x.ten} ${String(d).replace('.',',')} km giờ thường: thứ 7 ${fmt(p*(1+a/100))}, Chủ nhật ${fmt(p*(1+b/100))}.`}}
}
// Giá mỗi km thấp hơn chi phí xăng, khấu hao (Lợi nhuận): cảnh báo khi lưu, không chặn
function costWarn(){const L=cfg.loiNhuan||{},W=[];for(const id of ALL){const x=X(cfg,id);if(!x)continue;const c=+((id==='bike'||id==='xm')?L.chiPhiKmXeMay:L.chiPhiKmXeKhac)||0;if(!c)continue;
    const m=Math.min(+x.giaMoiKm||Infinity,...(x.bacKm||[]).filter(t=>t.gia>0).map(t=>+t.gia));if(m<c)W.push(`${esc(x.ten)}: <b>${m.toLocaleString('vi-VN')} đ/km</b> < ${c.toLocaleString('vi-VN')} đ/km`)}
  $('cfgCost').innerHTML=W.length?`<p class="note" id="costWarn" style="border-left:4px solid var(--bad);margin:0 0 10px">⚠️ Giá mỗi km thấp hơn chi phí xăng, khấu hao: ${W.join(' · ')}. Chuyến càng dài càng lỗ. Sửa giá hoặc chi phí ở mục Lợi nhuận.</p>`:''}
$('form').addEventListener('input',e=>{const t=e.target;
  if(t.dataset.p){set(cfg,t.dataset.p,t.type==='number'?(t.value===''?0:+t.value):t.value)}
  else if(t.dataset.tier){const x=X(cfg,t.dataset.tier);x.bacKm[+t.dataset.i][t.dataset.k]=+t.value||0;if(t.dataset.k==='denKm')tierBuild(t.dataset.tier),$(t.id).focus()}
  else if(t.dataset.bv){const i=+t.dataset.bv,b=cfg.beVac[i];b[t.dataset.k]=+t.value||0;b.ten=bvName(b);$('bvs'+i).innerHTML='Mức '+(i+1)+' · khách thấy: <b>'+esc(bvShow(b))+'</b>';bvCheck()}
  mark();preview();$('out').classList.add('hide')});
$('form').addEventListener('click',e=>{
  const ta=e.target.dataset.tadd;if(ta){const x=X(cfg,ta);x.bacKm=x.bacKm||[];x.bacKm.push({denKm:0,gia:x.giaMoiKm});tierBuild(ta);mark();preview()}
  if(e.target.dataset.tdel){X(cfg,e.target.dataset.tdel).bacKm.splice(+e.target.dataset.i,1);tierBuild(e.target.dataset.tdel);mark();preview()}
  if(e.target.id==='bvAdd'){const l=cfg.beVac[cfg.beVac.length-1],f=l?(l.denKg>0?l.denKg:l.tuKg+99)+1:10,b={tuKg:f,denKg:f+99,gia:0};b.ten=bvName(b);cfg.beVac.push(b);bvBuild();mark();$('bvg'+(cfg.beVac.length-1)).focus()}
  const d=e.target.closest('[data-del]');if(d){cfg.beVac.splice(+d.dataset.del,1);bvBuild();mark()}});
$('pkm').addEventListener('input',preview);
VC.price={cfg:()=>cfg,orig:()=>orig,use:c=>{cfg=c;cfg.beVac=cfg.beVac||[];bvNorm(cfg);build();$('out').classList.add('hide')},X,ALL,kmCost}; // cho vc-cfgtool.js
$('reset').addEventListener('click',()=>{cfg=structuredClone(orig);build();$('out').classList.add('hide')});
let audSig='';
$('saveBtn').addEventListener('click',()=>{
  if($('bvWarn').textContent&&!confirm('Phí bê vác có chỗ chưa khớp:\n'+$('bvWarn').textContent+'\n\nVẫn lưu?'))return;
  cfg.beVac=cfg.beVac.filter(b=>!(b.denKg>0)||b.denKg>b.tuKg);cfg.beVac.forEach(b=>b.ten=bvName(b));bvBuild();
  {const bad=VC.cfgCheck?VC.cfgCheck(cfg):[],box=$('cfgBad');document.querySelectorAll('[data-p][aria-invalid]').forEach(i=>{i.removeAttribute('aria-invalid');i.style.outline=''});box.classList.toggle('hide',!bad.length);
   if(bad.length){const nm=p=>{const i=document.querySelector(`[data-p="${p}"]`);return i&&i.labels&&i.labels[0]?i.labels[0].textContent:p};
    bad.forEach(e=>{const i=document.querySelector(`[data-p="${e.p}"]`);if(i){i.setAttribute('aria-invalid','true');i.style.outline='3px solid var(--bad)'}});
    box.innerHTML=`<h2>Bảng giá còn ${bad.length} chỗ chưa đúng</h2><ul style="margin:0;padding-left:20px">${bad.map(e=>`<li><b>${esc(nm(e.p))}</b>: ${esc(e.m)} <span class="small" data-raw>(${esc(e.p)})</span></li>`).join('')}</ul><p class="small" style="margin:6px 0 0">Sửa các ô viền đỏ rồi bấm Lưu bảng giá lại.</p>`;
    $('out').classList.add('hide');box.scrollIntoView({behavior:'smooth'});(document.querySelector('[data-p][aria-invalid]')||box).focus?.();return}}
  {const sig=JSON.stringify(cfg);if(sig!==audSig){audSig=sig;let n=0;
    document.querySelectorAll('[data-p]').forEach(i=>{const a=get(orig,i.dataset.p),b=get(cfg,i.dataset.p);if(String(a)!==String(b)){n++;VC.audit('Sửa bảng giá',(i.labels&&i.labels[0]?i.labels[0].textContent+' · ':'')+i.dataset.p,a??'',b??'')}});
    if(JSON.stringify(cfg.beVac)!==JSON.stringify(orig.beVac)){n++;VC.audit('Sửa bảng giá','Phí bê vác · beVac',orig.beVac.map(x=>x.ten+': '+x.gia).join('; '),cfg.beVac.map(x=>x.ten+': '+x.gia).join('; '))}
    ALL.forEach(id=>{const A=JSON.stringify(X(orig,id)?.bacKm||[]),B=JSON.stringify(X(cfg,id)?.bacKm||[]);if(X(cfg,id)&&A!==B){n++;VC.audit('Sửa bảng giá',`Bậc giá theo km · ${X(cfg,id).ten||id}`,A,B)}});
    if(n)VC.audit('Xuất bảng giá mới',`${n} mục thay đổi`,'','Chờ dán lên GitHub')}}
  $('cfgSrvBox').classList.toggle('hide',!(VC.srv&&VC.srv.on&&VC.srv.atok()));$('cfgDiff').innerHTML=fareDiff();costWarn();
  $('json').value=JSON.stringify(cfg,null,2);$('out').classList.remove('hide');$('copied').textContent='';$('out').scrollIntoView({behavior:'smooth'})});
// Bảng giá đang dùng trên máy chủ: lưu lúc nào, ai lưu, khác gia-cuoc.json ở mục nào; quay lại bản trước hoặc bỏ hẳn
const left=t=>{const m=Math.max(1,Math.round((t-Date.now())/6e4)),d=Math.floor(m/1440),h=Math.floor(m%1440/60),n=m%60;return d?`${d} ngày ${h} giờ`:h?`${h} giờ ${n} phút`:`${n} phút`};
async function cfgNow(){const el=$('cfgNow'),R=VC.srv;if(!el||!R||!R.on||!R.atok()||!R.cfgInfo){el&&el.classList.add('hide');return}
  const [i,f]=await Promise.all([R.cfgInfo(),fetch('gia-cuoc.json?raw=1',{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}))]);if(!i||i.err){el.classList.add('hide');return}
  const diff=i.cfg?Object.keys(i.cfg).filter(k=>JSON.stringify(i.cfg[k])!==JSON.stringify(f[k])):[],H=i.hist||[];
  if(!i.cfg&&!H.length&&!i.next){el.classList.add('hide');return}el.classList.remove('hide');
  el.innerHTML=(i.next?`<p style="margin:0 0 8px" id="cfgNext">⏰ Bảng giá mới áp dụng sau ${left(i.next.at)}, lúc ${VC.when(i.next.at)}. Hẹn bởi <span data-raw>${VC.esc(i.next.by)}</span>${i.next.ch&&i.next.ch.length?`<span class="small"> · đổi ${i.next.ch.length} mục: <span data-raw>${i.next.ch.map(VC.esc).join(', ')}</span></span>`:''}${i.next.pct!=null?`<span class="small"> · cước ${i.next.pct>=0?'+':'−'}${String(Math.abs(i.next.pct)).replace('.',',')}%</span>`:''}. Trước giờ áp dụng 1 giờ, máy chủ nhắc chủ và báo tài xế. <button class="btn b2 sm" id="cfgNextX">Huỷ hẹn giờ</button></p>`:'')+(i.cfg?`<p style="margin:0">🗂️ Đang dùng bảng giá lưu trên máy chủ lúc <b>${VC.when(i.t)}</b>, bởi <b>${VC.esc(i.by)}</b>. ${diff.length?`Khác file gia-cuoc.json ở ${diff.length} mục: <span data-raw>${diff.map(VC.esc).join(', ')}</span>.`:'Giống hệt file gia-cuoc.json.'}</p>`:'<p style="margin:0">🗂️ Đang dùng file gia-cuoc.json (không có bảng giá lưu trên máy chủ).</p>')+
   (i.back?`<p style="margin:0 0 8px" id="cfgBack">↩ Đang dùng bảng giá tạm: tự quay về bảng giá cũ sau ${left(i.back.at)}, lúc ${VC.when(i.back.at)}.</p>`:'')+`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${H.length?`<button class="btn b2 sm" id="cfgUndo">Quay lại bản trước (lưu lúc ${VC.when(H[0].t)}, bởi <span data-raw>${VC.esc(H[0].by)}</span>)</button>`:''}${i.cfg?'<button class="btn b2 sm" id="cfgDrop">Bỏ, dùng file gia-cuoc.json</button>':''}</div>${H.length>1?`<p class="small" style="margin:6px 0 0">Máy chủ giữ ${H.length} lần lưu trước.</p>`:''}`;
  const after=async(r,msg)=>{if(r&&r.ok){VC.toast(msg);setTimeout(()=>location.replace(location.pathname+'?tab=price'),600)}else VC.toast(r&&r.err==='chu'?'Chỉ tài khoản chủ được đổi bảng giá trên máy chủ':'Không đổi được, thử lại sau')};
  $('cfgNextX')&&($('cfgNextX').onclick=async()=>{if(confirm('Huỷ bảng giá hẹn giờ? Bảng giá đang dùng giữ nguyên.'))after(await R.cfgCancel(),'Đã huỷ bảng giá hẹn giờ')});
  $('cfgUndo')&&($('cfgUndo').onclick=async()=>{if(confirm('Quay lại bảng giá lưu lần trước? Các app dùng bản đó khi mở lại.'))after(await R.cfgUndo(),'Đã quay lại bảng giá trước')});
  $('cfgDrop')&&($('cfgDrop').onclick=async()=>{if(confirm('Bỏ bảng giá trên máy chủ, dùng lại file gia-cuoc.json?'))after(await R.cfgSave(null),'Đã bỏ bảng giá trên máy chủ, dùng file gia-cuoc.json')})}
$('cfgSrv').addEventListener('click',async()=>{const b=$('cfgSrv'),uv=$('cfgUntil').value,u=uv?new Date(uv).getTime():0;if(uv&&!(u>Date.now()+6e4)){VC.toast('Chọn giờ quay về ít nhất 1 phút nữa');$('cfgUntil').focus();return}
  b.disabled=true;const r=await VC.srv.cfgSave(structuredClone(cfg),null,null,u||undefined);b.disabled=false;
  if(r.ok&&u){orig=structuredClone(cfg);VC.setEx&&VC.setEx(cfg);build();cfgNow();$('cfgUntil').value='';VC.toast(`Đã lưu bảng giá tạm. Tự quay về bảng giá cũ lúc ${VC.when(u)}.`)}
  else if(r.ok){orig=structuredClone(cfg);VC.setEx&&VC.setEx(cfg);VC.setPick&&VC.setPick(cfg.chonTaiXe);build();cfgNow();VC.toast(r.changed&&r.changed.length?`Đã lưu lên máy chủ (${r.changed.length} mục đổi). App đang mở nhận giá mới trong ít phút.`:'Đã lưu lên máy chủ. Không có mục nào đổi.')}
  else VC.toast(r.err==='chu'?'Chỉ tài khoản chủ được lưu bảng giá lên máy chủ':r.err==='until'?'Giờ quay về phải từ 1 phút tới 60 ngày nữa':r.err==='check'?`Máy chủ không lưu: ${(r.bad||[]).length} chỗ chưa đúng (${(r.bad||[]).slice(0,3).map(e=>e.p).join(', ')})`:'Không lưu được, thử lại sau')});
$('cfgAtGo').addEventListener('click',async()=>{const v=$('cfgAt').value,at=v?new Date(v).getTime():0;if(!(at>Date.now()+6e4)){VC.toast('Chọn giờ áp dụng ít nhất 1 phút nữa');$('cfgAt').focus();return}
  const b=$('cfgAtGo');b.disabled=true;const r=await VC.srv.cfgSave(structuredClone(cfg),at,(realData()||{}).pc);b.disabled=false;
  if(r.ok){cfgNow();VC.toast(`Đã hẹn: bảng giá mới áp dụng lúc ${VC.when(at)}`)}else VC.toast(r.err==='at'?'Giờ hẹn phải trong 60 ngày tới':r.err==='check'?`Máy chủ không lưu: ${(r.bad||[]).length} chỗ chưa đúng (${(r.bad||[]).slice(0,3).map(e=>e.p).join(', ')})`:r.err==='chu'?'Chỉ tài khoản chủ được lưu bảng giá lên máy chủ':'Không lưu được, thử lại sau')});
$('copy').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText($('json').value);$('copied').textContent='Đã sao chép. Giờ mở file giá trên GitHub và dán đè.'}
  catch(e){$('json').select();$('copied').textContent='Trình duyệt chặn sao chép tự động: chữ đã được bôi đen, nhấn Ctrl + C để sao chép.'}});

fetch('gia-cuoc.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{
  bvNorm(j);if(!j.diXe)j.diXe=DIXE_ADM;if(!j.diXe.choNgay)j.diXe.choNgay={...CHO_MAU};if(!j.xacThuc)j.xacThuc={bat:1,ngauNhien:7,toiDa:30,thuLai:3,giuAnh:20};j.thueXe={...VC.thue.GIA0,...j.thueXe};if(!j.taiKhoan)j.taiKhoan={hanMuc:200000,khoaQuaNgay:1,rutToiThieu:50000};if(j.taiKhoan.hanMucMon==null)j.taiKhoan.hanMucMon=1000000;if(!j.cuuHo)j.cuuHo={ten:'Xe cứu hộ sàn trượt',moTa:'Chở ô tô hỏng về gara',giaMoCua:900000,kmMoCua:10,giaMoiKm:20000,bacKm:[],phutDen:30,demPhanTram:20,demTu:22,demDen:6};orig=j;let d=null;try{d=JSON.parse(localStorage.getItem('vc_admin_draft'))}catch(e){}
  cfg=d&&d.cfg&&d.base===JSON.stringify(j)?d.cfg:structuredClone(j);bvNorm(cfg);build();cfgNow(); // bản nháp chỉ dùng khi bảng giá trên GitHub chưa đổi
}).catch(()=>{$('stat').textContent='Không tải được gia-cuoc.json. Mở trang này từ link GitHub Pages của app.'});
}
