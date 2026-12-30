// SỔ TRANG – nguồn khai báo duy nhất cho mọi trang của GD HOME Tools (06/12/2026).
// Server (route, file tĩnh, quyền, chặn API) và trình duyệt (menu, trang chủ, ẩn mục chưa cấp, cột Phân quyền) đều đọc từ đây.
// Thêm trang mới: thêm 1 dòng dưới đây; tests/pages.test.js báo đỏ nếu có .html chưa khai báo hoặc khai báo lệch.
//   path  đường dẫn; file  tệp .html; label / icon (khoá TOOL_ICON trong shell.js) / note: menu + trang chủ
//   lên menu + trang chủ: ghi đường dẫn vào GROUPS bên dưới (nhóm và thứ tự); home: false = có trên menu, không có ô ở trang chủ
//   perm  khoá quyền: bỏ trống = quyền riêng của trang (cột trong Phân quyền); '/x' = dùng chung quyền trang x; null = không phân quyền
//   api   tiền tố API thuộc trang: không có quyền thì server chặn
//   alias đường dẫn cũ mở cùng trang; prefix đường dẫn có mã (link gửi khách) mở cùng trang
//   pub   trang khách: không cần đăng nhập, không nạp shell (không menu / R&D / Todo)
(function (root, factory) {
  const P = factory();
  if (typeof module === 'object' && module.exports) module.exports = P; else root.GDHomePages = P;
})(typeof self !== 'undefined' ? self : this, () => {
  const PAGES = [
    {path: '/thong-ke', file: 'thong-ke.html', label: 'Thống kê dự án', icon: 'chart', note: 'Mọi dự án một bảng: thi công, thiết kế, hạn, thanh toán.'},
    {path: '/mau-tra-loi', file: 'mau-tra-loi.html', label: 'Dữ liệu trao đổi', icon: 'chat', note: 'Khảo sát, mẫu trả lời, văn bản lưu ý cho khách và cộng tác viên.', api: ['/api/reply-templates', '/api/surveys']},
    {path: '/', file: 'index.html', label: 'Lập tiến độ', icon: 'calendar', note: 'Lịch thiết kế và Timeline thi công.'},
    {path: '/chot-ma', file: 'chot-ma.html', label: 'Chốt mã vật liệu', icon: 'tag', note: 'Chọn, xác nhận và đặt vật liệu.'},
    {path: '/du-an', file: 'du-an.html', label: 'Quản lý dự án', icon: 'folder', note: 'Hồ sơ dự án, HSKT và phối cảnh 3D.'},
    {path: '/giao-viec', file: 'giao-viec.html', label: 'Giao việc thầu', icon: 'clipboard', note: 'Nhà thầu, phiếu giao việc, ghép PDF hồ sơ.', api: ['/api/work']},
    {path: '/so-sanh', file: 'so-sanh.html', label: 'Bảng so sánh', icon: 'compare', note: 'Soạn bảng so sánh phương án, vật liệu cho khách.', api: ['/api/compare']},
    {path: '/du-lieu', file: 'du-lieu.html', label: 'Thư viện vật liệu', icon: 'layers', home: false, note: 'Ảnh mẫu, mã màu, catalogue dùng cho mọi dự án.', api: ['/api/library']},
    {path: '/ve-hien-trang', file: 've-hien-trang.html', label: 'Vẽ hiện trạng', icon: 'plan', note: 'Khảo sát đo vẽ mặt bằng hiện trạng, xuất DXF.', api: ['/api/site-plans']},
    {path: '/bang-trang', file: 'bang-trang.html', label: 'Bảng trắng', icon: 'board', note: 'Mỗi dự án 1 bảng: ảnh, ghi chú, mặt bằng, phiếu khảo sát.', api: ['/api/boards']},
    {path: '/nhan-su', file: 'nhan-su.html', label: 'Nhân viên', icon: 'users', note: 'Thông tin nhân viên, bộ phận, chuyên môn, TAG.', api: ['/api/staff']},
    {path: '/tool-nho', file: 'tool-nho.html', label: 'Tool nhỏ', icon: 'wrench', note: 'Công cụ lặt vặt hằng ngày: bìa 3D, văn bản lưu ý.', api: ['/api/tool-nho']},
    {path: '/ban-ve-tu', file: 'ban-ve-tu.html', label: 'Bản vẽ tủ', icon: 'plan', perm: '/tool-nho', note: 'Công năng tủ bếp, tủ áo, tủ giày theo từng dự án.', api: ['/api/cabinet-plans']},
    {path: '/bo-tri', file: 'bo-tri.html', label: 'Bố trí layout', icon: 'sofa', perm: '/ve-hien-trang', note: 'Kê đồ lên bản đo hiện trạng của dự án, soát vướng, xuất A3 / DXF.', api: ['/api/layouts']},
    {path: '/noi-that', file: 'noi-that.html', label: 'Web nội thất (demo)', icon: 'sofa', perm: '/tool-nho', pub: true, note: 'Bản demo web giới thiệu công ty: công trình, cảm hứng, đồ rời.'},
    {path: '/tools', file: 'tools.html', label: 'Trang chủ', icon: 'home', perm: null},
    // KTD: mục cá nhân, chỉ nick chủ, server chặn API (private-pages.js); không khai báo icon / nhóm vì tệp này ai cũng tải được
    {path: '/ktd', file: 'ca-nhan.html', label: 'KTD', perm: null, prefix: '/ktd/', alias: ['/ktd']},
    {path: '/ca-nhan', file: 'ca-nhan.html', label: 'KTD (đường dẫn cũ)', perm: null, prefix: '/ca-nhan/', alias: ['/ca-nhan']},
    {path: '/duyet', file: 'duyet.html', label: 'Khách duyệt bảng chốt mã', perm: null, prefix: '/duyet/'},
    {path: '/khao-sat', file: 'khao-sat.html', label: 'Phiếu khảo sát (khách)', perm: null, prefix: '/khao-sat/', pub: true},
    {path: '/bang-trang/xem', file: 'bang-trang.html', label: 'Bảng trắng (link xem)', perm: null, prefix: '/bang-trang/xem/'},
    {path: '/tu-bep', file: 'tu-bep.html', label: 'Công năng tủ bếp (khách)', perm: null, pub: true},
    {path: '/tu-mod', file: 'tu-mod.html', label: 'Tủ module (khách)', perm: null, pub: true, alias: ['/tu-ao', '/tu-giay']},
  ];
  // Nhóm trên menu GD HOME Tools và trang chủ (thứ tự PAGES ở trên là thứ tự cột quyền đã lưu, không đổi được)
  const GROUPS = [
    ['Dự án', ['/thong-ke', '/du-an', '/', '/mau-tra-loi']],
    ['Thiết kế', ['/ve-hien-trang', '/bo-tri', '/bang-trang', '/ban-ve-tu', '/so-sanh']],
    ['Thi công', ['/chot-ma', '/giao-viec']],
    ['Dữ liệu chung', ['/du-lieu', '/nhan-su', '/tool-nho', '/noi-that']],
  ];
  const permOf = path => { const p = PAGES.find(q => q.path === path); return !p ? null : p.perm === undefined ? p.path : p.perm; };
  const TOOLS = PAGES.filter(p => p.perm === undefined).map(p => p.path);   // cột Phân quyền, thứ tự = thứ tự lưu
  const API_TOOL = PAGES.flatMap(p => (p.api || []).map(a => [a, permOf(p.path)]));
  // đường dẫn -> tệp .html (mã trong link chỉ gồm chữ / số / _ -)
  const fileFor = rel => {
    for (const p of PAGES) {
      if (rel === p.path && !p.prefix || (p.alias || []).includes(rel)) return p.file;
      if (p.prefix && rel.startsWith(p.prefix) && /^[A-Za-z0-9_-]+$/.test(rel.slice(p.prefix.length))) return p.file;
    }
    return null;
  };
  const groups = () => GROUPS.map(([name, paths]) => ({name, pages: paths.map(path => PAGES.find(p => p.path === path))}));
  return {PAGES, TOOLS, API_TOOL, permOf, fileFor, groups};
});
