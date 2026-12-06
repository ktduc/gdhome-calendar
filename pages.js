// SỔ TRANG – nguồn khai báo duy nhất cho mọi trang của GD HOME Tools (06/12/2026).
// Server (route, file tĩnh, quyền, chặn API) và trình duyệt (menu, trang chủ, ẩn mục chưa cấp, cột Phân quyền) đều đọc từ đây.
// Thêm trang mới: thêm 1 dòng dưới đây; tests/pages.test.js báo đỏ nếu có .html chưa khai báo hoặc khai báo lệch.
//   path  đường dẫn; file  tệp .html; label / icon (khoá TOOL_ICON trong shell.js) / note: menu + trang chủ
//   row   hàng trên menu (0, 1, 2…; bỏ trống = không lên menu)
//   perm  khoá quyền: bỏ trống = quyền riêng của trang (cột trong Phân quyền); '/x' = dùng chung quyền trang x; null = không phân quyền
//   api   tiền tố API thuộc trang: không có quyền thì server chặn
//   alias đường dẫn cũ mở cùng trang; prefix đường dẫn có mã (link gửi khách) mở cùng trang
//   pub   trang khách: không cần đăng nhập, không nạp shell (không menu / R&D / Todo)
(function (root, factory) {
  const P = factory();
  if (typeof module === 'object' && module.exports) module.exports = P; else root.GDHomePages = P;
})(typeof self !== 'undefined' ? self : this, () => {
  const PAGES = [
    {path: '/thong-ke', file: 'thong-ke.html', label: 'Thống kê dự án', icon: 'chart', row: 0, note: 'Mọi dự án một bảng: thi công, thiết kế, hạn, thanh toán.'},
    {path: '/mau-tra-loi', file: 'mau-tra-loi.html', label: 'Dữ liệu trao đổi', icon: 'chat', row: 0, note: 'Khảo sát, mẫu trả lời, văn bản lưu ý cho khách và cộng tác viên.', api: ['/api/reply-templates', '/api/surveys']},
    {path: '/', file: 'index.html', label: 'Lập tiến độ', icon: 'calendar', row: 0, note: 'Lịch thiết kế và Timeline thi công.'},
    {path: '/chot-ma', file: 'chot-ma.html', label: 'Chốt mã vật liệu', icon: 'tag', row: 0, note: 'Chọn, xác nhận và đặt vật liệu.'},
    {path: '/du-an', file: 'du-an.html', label: 'Quản lý dự án', icon: 'folder', row: 1, note: 'Hồ sơ dự án, HSKT và phối cảnh 3D.'},
    {path: '/giao-viec', file: 'giao-viec.html', label: 'Giao việc thầu', icon: 'clipboard', row: 1, note: 'Nhà thầu, phiếu giao việc, ghép PDF hồ sơ.', api: ['/api/work']},
    {path: '/so-sanh', file: 'so-sanh.html', label: 'Bảng so sánh', icon: 'compare', row: 1, note: 'Soạn bảng so sánh phương án, vật liệu cho khách.', api: ['/api/compare']},
    {path: '/du-lieu', file: 'du-lieu.html', label: 'Thư viện vật liệu', api: ['/api/library']},
    {path: '/ve-hien-trang', file: 've-hien-trang.html', label: 'Vẽ hiện trạng', icon: 'plan', row: 1, note: 'Khảo sát đo vẽ mặt bằng hiện trạng, xuất DXF.', api: ['/api/site-plans']},
    {path: '/bang-trang', file: 'bang-trang.html', label: 'Bảng trắng', icon: 'board', row: 2, note: 'Mỗi dự án 1 bảng: ảnh, ghi chú, mặt bằng, phiếu khảo sát.', api: ['/api/boards']},
    {path: '/nhan-su', file: 'nhan-su.html', label: 'Nhân viên', icon: 'users', row: 2, note: 'Thông tin nhân viên, bộ phận, chuyên môn, TAG.', api: ['/api/staff']},
    {path: '/tool-nho', file: 'tool-nho.html', label: 'Tool nhỏ', icon: 'wrench', row: 2, note: 'Công cụ lặt vặt hằng ngày: bìa 3D, văn bản lưu ý.', api: ['/api/tool-nho']},
    {path: '/ban-ve-tu', file: 'ban-ve-tu.html', label: 'Bản vẽ tủ', icon: 'plan', row: 2, perm: '/tool-nho', note: 'Công năng tủ bếp, tủ áo, tủ giày theo từng dự án.', api: ['/api/cabinet-plans']},
    {path: '/tools', file: 'tools.html', label: 'Trang chủ', icon: 'home', perm: null},
    {path: '/duyet', file: 'duyet.html', label: 'Khách duyệt bảng chốt mã', perm: null, prefix: '/duyet/'},
    {path: '/khao-sat', file: 'khao-sat.html', label: 'Phiếu khảo sát (khách)', perm: null, prefix: '/khao-sat/', pub: true},
    {path: '/bang-trang/xem', file: 'bang-trang.html', label: 'Bảng trắng (link xem)', perm: null, prefix: '/bang-trang/xem/'},
    {path: '/tu-bep', file: 'tu-bep.html', label: 'Công năng tủ bếp (khách)', perm: null, pub: true},
    {path: '/tu-mod', file: 'tu-mod.html', label: 'Tủ module (khách)', perm: null, pub: true, alias: ['/tu-ao', '/tu-giay']},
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
  const rows = () => { const R = []; for (const p of PAGES) if (p.row != null) (R[p.row] ||= []).push(p); return R; };
  return {PAGES, TOOLS, API_TOOL, permOf, fileFor, rows};
});
