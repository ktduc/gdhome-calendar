// Bảng màu dùng chung: Lịch, Timeline và KTD. Mỗi bộ 20 màu, 2 hàng; việc mới tự lấy màu kế tiếp
const COLOR_PALETTES = {
  default: [
    // Hàng 1: 10 màu chuẩn GD HOME
    '#cc0000', '#e65100', '#f57c00', '#d4a017', '#2e7d32',
    '#00897b', '#0288d1', '#3949ab', '#7b1fa2', '#c2185b',
    // Hàng 2: 10 màu bổ sung sắc độ kiến trúc
    '#991b1b', '#b45309', '#ca8a04', '#4d7c0f', '#0f766e',
    '#0369a1', '#1d4ed8', '#4338ca', '#6d28d9', '#334155'
  ],
  default_soft: [
    // Hàng 1: 10 màu như bảng Mặc định nhưng giảm độ rực & giảm tương phản cho dịu mắt
    '#C85A5A', '#D06D4E', '#D9884E', '#C9A24D', '#528C62',
    '#478982', '#4A86B0', '#5B68A6', '#825D9E', '#B05574',
    // Hàng 2: 10 màu bổ sung giảm độ rực & dịu mắt
    '#9E4747', '#A8643B', '#B3863E', '#658546', '#3E756F',
    '#3E6E91', '#465E9C', '#5D5499', '#734C96', '#526071'
  ],
  olive: [
    // Hàng 1: 10 mã màu chuẩn từ bộ Olive / Sage Earth của người dùng
    '#DDE392', '#C6D191', '#AFBE8F', '#96A280', '#7D8570',
    '#717A64', '#646F58', '#5A5D49', '#555442', '#504B3A',
    // Hàng 2: 10 màu bổ sung tông Rêu Đất / Rừng Tự Nhiên để đủ 2 hàng 20 màu
    '#A3B18A', '#588157', '#3A5A40', '#344E41', '#8A9A86',
    '#6B705C', '#A5A58D', '#B7B7A4', '#7F5539', '#414833'
  ],
  mauve: [
    // Hàng 1: 10 mã màu chuẩn từ bộ Mauve / Graphite / Pastel Slate của người dùng
    '#2A2B2A', '#443A40', '#51424B', '#5E4955', '#996888',
    '#B18396', '#C99DA3', '#C8BDCA', '#C7CDDD', '#C6DDF0',
    // Hàng 2: 10 màu bổ sung tông Khói Tím / Xám Đá để đủ 2 hàng 20 màu
    '#3D314A', '#68506E', '#846A8A', '#A6808C', '#D6CFCB',
    '#706677', '#565264', '#7A8B99', '#91A6BC', '#4A5859'
  ],
  rust: [
    // Hàng 1: 10 mã màu Gạch nung / Gỉ sắt (Rosy Granite -> Oxidized Iron) của người dùng
    '#837A7A', '#87706D', '#8A6864', '#8D605A', '#8F5A53',
    '#934F45', '#974438', '#9B392A', '#9F2E1D', '#A2230F',
    // Hàng 2: cùng tông nhưng trầm hơn
    '#6C605F', '#6E5A56', '#705450', '#724F49', '#744B45',
    '#77433B', '#793C32', '#7C3429', '#7F2D20', '#812516'
  ],
  eagle: [
    // Hàng 1: tông Lông vũ / Nâu Đá / Xám Xanh (lấy từ ảnh chim ưng, đã giảm tương phản)
    '#7C8F95', '#584C43', '#373431', '#47423C', '#57493D',
    '#564133', '#7D7467', '#525D5F', '#B3A48F', '#63767E',
    // Hàng 2: cùng tông, sáng & dịu hơn
    '#9BA7A7', '#81776C', '#6A655F', '#756F67', '#817468',
    '#806F61', '#9C9386', '#7D8381', '#C3B6A3', '#899597'
  ],
  // Các bộ nhiều màu nổi tiếng, giữ đúng mã gốc
  flat: [
    '#1ABC9C', '#2ECC71', '#3498DB', '#9B59B6', '#34495E',
    '#F1C40F', '#E67E22', '#E74C3C', '#95A5A6', '#16A085',
    '#27AE60', '#2980B9', '#8E44AD', '#2C3E50', '#F39C12',
    '#D35400', '#C0392B', '#7F8C8D', '#BDC3C7', '#ECF0F1'
  ],
  tableau: [
    '#4E79A7', '#F28E2B', '#59A14F', '#B6992D', '#499894',
    '#E15759', '#79706E', '#D37295', '#B07AA1', '#9D7660',
    '#A0CBE8', '#FFBE7D', '#8CD17D', '#F1CE63', '#86BCB6',
    '#FF9D9A', '#BAB0AC', '#FABFD2', '#D4A6C8', '#D7B5A6'
  ],
  material: [
    '#F44336', '#E91E63', '#9C27B0', '#673AB7', '#3F51B5',
    '#2196F3', '#03A9F4', '#00BCD4', '#009688', '#4CAF50',
    '#8BC34A', '#CDDC39', '#FFEB3B', '#FFC107', '#FF9800',
    '#FF5722', '#795548', '#9E9E9E', '#607D8B', '#212121'
  ],
  tailwind: [
    '#EF4444', '#F97316', '#F59E0B', '#EAB308', '#84CC16',
    '#22C55E', '#10B981', '#14B8A6', '#06B6D4', '#0EA5E9',
    '#3B82F6', '#6366F1', '#8B5CF6', '#A855F7', '#D946EF',
    '#EC4899', '#F43F5E', '#64748B', '#71717A', '#78716C'
  ],
  brewer: [
    '#1F78B4', '#33A02C', '#E31A1C', '#FF7F00', '#6A3D9A',
    '#B15928', '#A6CEE3', '#B2DF8A', '#FB9A99', '#FDBF6F',
    '#CAB2D6', '#FFFF99', '#1B9E77', '#D95F02', '#7570B3',
    '#E7298A', '#66A61E', '#E6AB02', '#A6761D', '#666666'
  ]
};
const PALETTE_NAMES = {
  default: 'Mặc định GD HOME',
  default_soft: 'Mặc định Dịu mắt',
  olive: 'Olive / Rêu Đất',
  mauve: 'Mauve / Khói Tím',
  rust: 'Gạch nung / Gỉ sắt',
  eagle: 'Lông vũ / Nâu Đá',
  flat: 'Flat UI',
  tableau: 'Tableau 20',
  material: 'Google Material',
  tailwind: 'Tailwind',
  brewer: 'ColorBrewer'
};

// Tự động tính màu chữ (Đen đậm hoặc Trắng) dựa trên độ sáng của màu nền Palette để luôn đọc rõ 100%
function getContrastTextColor(hexColor, limit = 0.60) {
  if (!hexColor || typeof hexColor !== 'string') return '#ffffff';
  const clean = hexColor.replace('#', '').trim();
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance > limit ? '#1e293b' : '#ffffff';
}
if (typeof module === 'object') module.exports = { COLOR_PALETTES, PALETTE_NAMES, getContrastTextColor };
