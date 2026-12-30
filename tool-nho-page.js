/* Tool nhỏ – các mẫu trang (bìa 3D, văn bản lưu ý): nền / bố cục cố định, chữ sửa trực tiếp (data-f), ô ảnh dán Ctrl+V (data-slot).
   Thuần: render(page, imgUrl) trả HTML ở đúng kích thước xuất (px thật), trang hiển thị thu nhỏ bằng transform. */
(function (root) {
  const TK = [
    {h: 'GIAI ĐOẠN 1: TRIỂN KHAI MẶT BẰNG', fit: 'contain',
      b: 'Nghiên cứu hiện trạng, nhu cầu để bố trí công năng, nội thất. Hai bên trao đổi, điều chỉnh và thống nhất mặt bằng trước khi triển khai 3D.\nMặt bằng cần được khách hàng thống nhất trước khi triển khai 3D, nhằm hạn chế thay đổi và chỉnh sửa về sau.'},
    {h: 'GIAI ĐOẠN 2: THIẾT KẾ 3D CONCEPT LẦN 1', c: 'HÌNH ẢNH RENDER 3D',
      b: 'Phát triển phong cách, màu sắc, vật liệu và ánh sáng; thể hiện qua phối cảnh 3D. Giai đoạn này cần thời gian nghiên cứu để phương án phù hợp công năng, thẩm mỹ và ngân sách.'},
    {h: 'GIAI ĐOẠN 3: CHỈNH SỬA VÀ THỐNG NHẤT 3D', c: 'HÌNH ẢNH CHỤP MÀN HÌNH 3D\nkhi hỗ trợ khách chỉnh sửa nhỏ mà đã quá 3 lần',
      b: 'Tối đa 03 lần chỉnh sửa.\n\nDựa trên phản hồi của khách hàng, điều chỉnh và kiểm tra tính đồng bộ của phương án. Khách hàng vui lòng tổng hợp góp ý trong từng đợt để hạn chế chỉnh sửa chồng chéo. Phương án 3D cuối cùng cần được xác nhận trước khi triển khai kỹ thuật.'},
    {h: 'GIAI ĐOẠN 4: TRIỂN KHAI HỒ SƠ KỸ THUẬT', fit: 'contain',
      b: 'Triển khai bản vẽ chi tiết về kích thước, vật liệu, cấu tạo và các hạng mục cải tạo theo phạm vi hợp đồng. Hồ sơ cần được đối chiếu, kiểm tra để hạn chế sai sót và phát sinh khi thi công.'},
    {h: '*LƯU Ý VỀ ĐIỀU CHỈNH VÀ PHÁT SINH', plain: true,
      b: 'Chỉnh sửa vượt quá 03 lần hoặc thay đổi mặt bằng, phong cách thiết kế đã thống nhất sẽ phát sinh chi phí và thời gian. Hai bên cần xác nhận nội dung, chi phí và tiến độ bổ sung trước khi thực hiện. Khối lượng phát sinh sẽ tính khi vượt 5% diện tích\n\nĐơn vị thiết kế có quyền từ chối yêu cầu thay đổi ngoài phạm vi đã thống nhất nếu hai bên không đạt được thỏa thuận bổ sung.\n\nViệc phản hồi tập trung, xác nhận đúng mốc và dành đủ thời gian cho từng giai đoạn giúp bảo đảm chất lượng hồ sơ và tiến độ chung.'}
  ];
  const TC = [
    {h: 'GIAI ĐOẠN 1: CHUẨN BỊ VÀ BÀN GIAO MẶT BẰNG',
      b: 'Khảo sát, đối chiếu hiện trạng với hồ sơ thiết kế; xác nhận phạm vi thi công, vật liệu và tiến độ. Thực hiện thủ tục với ban quản lý hoặc đơn vị liên quan nếu có; chuẩn bị điện, nước, tập kết vật tư và che chắn bảo vệ.\nThi công bắt đầu khi mặt bằng đủ điều kiện, hồ sơ được duyệt và thanh toán đúng thỏa thuận.'},
    {h: 'GIAI ĐOẠN 2: THI CÔNG PHẦN THÔ VÀ HỆ THỐNG KỸ THUẬT',
      b: 'Tháo dỡ, xây sửa, bố trí đường điện, cấp thoát nước và các hệ thống kỹ thuật theo phạm vi hợp đồng. Những hạng mục liên quan kết cấu cần có phương án được xác nhận trước khi thực hiện.\nCác hệ thống âm tường, âm sàn phải được kiểm tra, nghiệm thu trước khi che kín để hạn chế việc đục phá, sửa lại.'},
    {h: 'GIAI ĐOẠN 3: CHỐNG THẤM VÀ HOÀN THIỆN XÂY DỰNG',
      b: 'Triển khai chống thấm, cán nền, ốp lát, trần, sơn và các hạng mục hoàn thiện theo trình tự phù hợp.\nCần đủ thời gian bảo dưỡng, khô vật liệu và thử nước theo yêu cầu kỹ thuật. Việc rút ngắn các bước này có thể ảnh hưởng đến chất lượng và độ bền công trình.'},
    {h: 'GIAI ĐOẠN 4: SẢN XUẤT VÀ LẮP ĐẶT NỘI THẤT',
      b: 'Chốt kích thước thực tế, mẫu vật liệu, màu sắc và phụ kiện trước khi sản xuất. Nội thất được gia công tại xưởng, kiểm tra và vận chuyển đến công trình để lắp đặt.\nSản xuất có thể thực hiện song song với một số công việc tại công trình. Lắp đặt cần chờ mặt bằng đủ khô, sạch và các hạng mục liên quan hoàn thành.'},
    {h: 'GIAI ĐOẠN 5: KIỂM TRA, NGHIỆM THU VÀ BÀN GIAO',
      b: 'Kiểm tra chất lượng hoàn thiện, vận hành thiết bị và hệ thống kỹ thuật; xử lý các nội dung cần điều chỉnh, vệ sinh và nghiệm thu.\nBàn giao công trình cùng hướng dẫn sử dụng, thông tin bảo hành và hồ sơ liên quan theo hợp đồng. Các nội dung còn tồn tại, nếu có, được ghi nhận kèm thời hạn xử lý.'},
    {h: 'LƯU Ý VỀ TIẾN ĐỘ VÀ PHỐI HỢP',
      b: 'Tiến độ phụ thuộc vào việc bàn giao mặt bằng, phê duyệt vật liệu, thanh toán, thời gian cung ứng và điều kiện thi công. Các khoảng chờ hoặc hạn chế giờ làm việc theo quy định của công trình được tính theo thỏa thuận.\nKhách hàng vui lòng tổng hợp yêu cầu và trao đổi qua đầu mối phụ trách. Những công việc cần nghiệm thu hoặc xác nhận phải hoàn tất trước khi chuyển sang bước tiếp theo.'},
    {h: 'LƯU Ý VỀ THAY ĐỔI VÀ PHÁT SINH', plain: true,
      b: 'Thay đổi thiết kế, vật liệu, kích thước hoặc bổ sung khối lượng sau khi đã thống nhất có thể phát sinh chi phí và kéo dài thời gian. Chi phí bao gồm phần bổ sung, tháo dỡ, làm lại hoặc vật tư đã đặt mua, sản xuất nếu có.\nCác vấn đề hiện trạng chỉ phát hiện sau tháo dỡ sẽ được thông báo để hai bên thống nhất phương án xử lý, chi phí và tiến độ trước khi triển khai.\n\nĐơn vị thi công có quyền từ chối yêu cầu ngoài phạm vi đã thống nhất nếu chưa đạt được thỏa thuận bổ sung, hoặc yêu cầu không bảo đảm an toàn, kỹ thuật.\nChúng tôi sẽ chủ động cập nhật theo các mốc đã thống nhất. Dành đủ thời gian cho từng công đoạn giúp bảo đảm chất lượng hoàn thiện và hạn chế sửa chữa về sau.'}
  ];

  // cat: danh mục ở cột trái; w/h: px khi xuất (h null = cao theo nội dung); dpi ghi vào file JPG
  const TEMPLATES = {
    'bia-du-an': {cat: 'bia', name: 'Bìa dự án', w: 2000, h: 800, dpi: 240,
      f: {l1: 'Chủ đầu tư:', v1: 'Anh/Chị …', l2: 'Công trình:', v2: 'Thiết kế thi công nội thất căn hộ chung cư', l3: 'Địa điểm:', v3: 'Căn hộ …,\n…'}},
    'bia-tang': {cat: 'bia', name: 'Bìa tầng', w: 2000, h: 800, dpi: 240, f: {t: 'TẦNG 1'}},
    'bia-phong': {cat: 'bia', name: 'Bìa phòng', w: 2000, h: 800, dpi: 240, f: {t: 'PHÒNG KHÁCH BẾP'}},
    'luu-y-tk': {cat: 'luu-y', name: 'Lưu ý thiết kế', w: 2601, h: null, dpi: 72, sections: TK,
      f: {t: 'TIẾN ĐỘ TRIỂN KHAI - LƯU Ý TRONG QUÁ TRÌNH THIẾT KẾ', i: 'Thời gian triển khai - Không tính ngày nghỉ lễ, Tết, cuối tuần và thời gian chờ khách hàng phản hồi, phê duyệt.'}},
    'anh': {cat: 'ghep', name: 'Ảnh 3D', w: 2000, h: null, dpi: 240, f: {}},   // ảnh trong Ghép ảnh 3D (vẽ ở tool-nho-ghep.js)
    'luu-y-tc': {cat: 'luu-y', name: 'Lưu ý thi công', w: 2601, h: null, dpi: 72, sections: TC,
      f: {t: 'TIẾN ĐỘ TRIỂN KHAI THI CÔNG NỘI THẤT VÀ PHẦN THÔ', i: 'Thời gian thi công được thống nhất theo hiện trạng, khối lượng công việc và điều kiện thực tế. Mỗi giai đoạn cần thời gian thực hiện, kiểm tra và nghiệm thu để bảo đảm chất lượng, an toàn và tiến độ chung.'}}
  };
  const CATS = [['ghep', 'Ghép ảnh 3D'], ['bia', 'Bìa 3D'], ['luu-y', 'Văn bản lưu ý']];
  // Danh sách soạn sẵn (anh sửa được ở cột bên trái): tick tầng / phòng để tạo bìa hàng loạt; loại công trình cho ô "Công trình"
  const LISTS = {
    tang: {name: 'Tầng', tpl: 'bia-tang', items: ['TẦNG HẦM', 'TẦNG 1', 'TẦNG LỬNG', 'TẦNG 2', 'TẦNG 3', 'TẦNG 4', 'TẦNG 5', 'TẦNG TUM', 'TẦNG MÁI']},
    phong: {name: 'Phòng', tpl: 'bia-phong', items: ['PHÒNG KHÁCH', 'PHÒNG KHÁCH BẾP', 'PHÒNG BẾP ĂN', 'PHÒNG NGỦ MASTER', 'PHÒNG NGỦ 1', 'PHÒNG NGỦ 2', 'PHÒNG NGỦ CON', 'PHÒNG THỜ', 'PHÒNG LÀM VIỆC', 'PHÒNG VỆ SINH', 'SẢNH', 'HÀNH LANG CẦU THANG', 'BAN CÔNG', 'PHÒNG GIẶT PHƠI']},
    ct: {name: 'Loại công trình', items: ['căn hộ chung cư', 'nhà phố', 'căn hộ liền kề', 'biệt thự', 'shophouse', 'penthouse', 'văn phòng']}
  };
  const Info = root.GDProjectInfo || require('./project-info.js'), CT_PREFIX = Info.WORK + ' ';   // cùng nguồn khung tên với tờ Layout
  // Bìa dự án lấy từ hồ sơ dự án (Bảng thống kê): chủ đầu tư, loại công trình, địa điểm (thiếu ô nào thì giữ chữ đang có)
  function fromProject(project) {
    const i = Info.of(project), out = {};
    if (i.owner) out.v1 = i.owner;
    if (i.type) out.v2 = CT_PREFIX + i.type;
    if (i.addr || i.name) out.v3 = i.addr || i.name;
    return out;
  }

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  function defaults(tpl) {
    const t = TEMPLATES[tpl], f = {...t.f};
    (t.sections || []).forEach((s, i) => { f['h' + i] = s.h; f['b' + i] = s.b; if (s.c) f['c' + i] = s.c; });
    return f;
  }
  const value = (page, key) => (page.f && typeof page.f[key] === 'string') ? page.f[key] : (defaults(page.tpl)[key] || '');
  const field = (page, key, cls) => '<div class="' + cls + '" data-f="' + key + '" contenteditable="plaintext-only" spellcheck="false">' + esc(value(page, key)) + '</div>';

  function slot(page, i, s, imgUrl) {
    const key = 's' + i, name = page.img && page.img[key], url = name ? imgUrl(name) : '';
    return '<label class="tn-slot' + (name ? ' has-img' : '') + '" data-slot="' + key + '" title="Rê chuột vào rồi Ctrl+V để dán ảnh, hoặc bấm để chọn ảnh">' +
      '<input type="file" accept="image/*" hidden>' +
      (name ? '<img alt="" style="object-fit:' + (s.fit || 'cover') + '"' + (url ? ' src="' + esc(url) + '"' : '') + ' data-asset="' + esc(name) + '">' +
        '<button type="button" class="tn-slot-del" data-del-slot="' + key + '" title="Bỏ ảnh" data-html2canvas-ignore>×</button>'
        : '<span class="tn-slot-hint" data-html2canvas-ignore>Ctrl+V dán ảnh<br><small>hoặc bấm để chọn</small></span>') +
      (s.c || (page.f && page.f['c' + i]) ? field(page, 'c' + i, 'tn-cap') : '') + '</label>';
  }

  function render(page, imgUrl, extra = '') {
    const t = TEMPLATES[page.tpl];
    const size = 'width:' + t.w + 'px;' + (t.h ? 'height:' + t.h + 'px;' : '');
    let body = '';
    if (t.cat === 'bia') {
      body = '<img class="tn-bg" alt="" src="/tool-nho/' + page.tpl + '.jpg">';
      if (page.tpl === 'bia-du-an') {
        body += '<div class="tn-info">' + [1, 2, 3].map(n => field(page, 'l' + n, 'tn-l') + field(page, 'v' + n, 'tn-v tn-v' + n)).join('') + '</div>';
      } else body += '<div class="tn-big">' + field(page, 't', 'tn-big-t') + '</div>';
    } else {
      body = '<img class="tn-logo" alt="GD HOME" src="/tool-nho/luu-y-logo.png">' +
        '<div class="tn-head">' + field(page, 't', 'tn-h1') + field(page, 'i', 'tn-p') + '</div>';
      let band = 0;
      body += t.sections.map((s, i) => '<section class="tn-sec' + (s.plain ? ' is-plain' : ' tn-band' + (band++ % 2)) + '">' +
        '<div class="tn-sec-text">' + field(page, 'h' + i, 'tn-h2') + field(page, 'b' + i, 'tn-p') + '</div>' +
        (s.plain ? '' : slot(page, i, s, imgUrl)) + '</section>').join('');
    }
    return '<div class="tn-page tn-' + t.cat + ' tn-' + page.tpl + '" data-page="' + esc(page.id) + '" style="' + size + '">' + body + extra + '</div>';
  }

  // Tên file tải về: số thứ tự + chữ chính của trang
  function fileName(page, index) {
    const t = TEMPLATES[page.tpl];
    const main = page.tpl === 'anh' ? '' : page.tpl === 'bia-du-an' ? value(page, 'v1') : value(page, 't');
    const clean = String(main).replace(/\s+/g, ' ').replace(/[\\/:*?"<>|…]+/g, '').trim().slice(0, 60);
    return String(index + 1).padStart(2, '0') + ' - ' + t.name + (clean && clean !== t.name ? ' - ' + clean : '') + '.jpg';
  }

  // Ghi PPI vào phần đầu JFIF của JPG (canvas luôn ghi 1:1 không đơn vị)
  function setJpegDpi(bytes, dpi) {
    if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF && bytes[3] === 0xE0 && String.fromCharCode(...bytes.slice(6, 10)) === 'JFIF') {
      bytes[13] = 1; bytes[14] = dpi >> 8; bytes[15] = dpi & 255; bytes[16] = dpi >> 8; bytes[17] = dpi & 255;
    }
    return bytes;
  }

  const api = {TEMPLATES, CATS, LISTS, CT_PREFIX, fromProject, defaults, value, render, fileName, setJpegDpi};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDHomeToolPages = api;
})(typeof window !== 'undefined' ? window : globalThis);
