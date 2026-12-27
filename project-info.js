// Thông tin khung tên của dự án – 1 nguồn dùng chung cho Bìa 3D, tờ Layout (và mọi bản vẽ sau này).
// Lấy từ hồ sơ dự án (Bảng thống kê); hồ sơ đó tự điền từ hợp đồng khi đọc HĐTK (contract-parse.js).
(root => {
  const LOAI = {'chung cư': 'căn hộ chung cư', 'căn hộ': 'căn hộ chung cư', 'nhà ở': 'nhà ở dân dụng', 'văn phòng nhỏ': 'văn phòng', 'khác': ''};
  const WORK = 'Thiết kế thi công nội thất';
  function of(project) {
    const p = project?.profile || {}, type = String(p.buildingType || '').trim(), t = type.toLowerCase();
    return {name: project?.name || '', owner: p.customer || '', type: LOAI[t] ?? t, work: (WORK + ' ' + (LOAI[t] ?? t)).trim(), addr: p.address || '', area: p.area || '', contractNo: p.contractNo || p.contract || '', phone: p.phone || ''};
  }
  const api = {of, WORK, TYPES: ['Chung cư', 'Nhà phố', 'Nhà ở dân dụng', 'Biệt thự', 'Shophouse', 'Penthouse', 'Văn phòng']};
  if (typeof module === 'object' && module.exports) module.exports = api; else root.GDProjectInfo = api;
})(typeof self !== 'undefined' ? self : this);
