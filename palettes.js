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
  ],
  // Thêm 28/12/2026: mỗi bộ một không khí riêng, không trùng nhau
  pastel: [
    '#F4B8B8', '#F7CDA9', '#F5E1A4', '#CFE3B0', '#B2DDC6',
    '#ADDDE0', '#B3CEEF', '#C3BEEB', '#DDBCE6', '#F2BBD3',
    '#E8A5A0', '#EBBB8E', '#E4CC85', '#B6CF92', '#96C9AF',
    '#93C7CD', '#9AB8DE', '#AAA5DA', '#C8A3D4', '#DDA2BD'
  ],
  nordic: [
    '#5E81AC', '#81A1C1', '#6FA8B5', '#8FBCBB', '#A3BE8C',
    '#D9BE7C', '#D08770', '#BF616A', '#B48EAD', '#4C566A',
    '#48678C', '#6B89A8', '#578D99', '#73A19F', '#87A270',
    '#BFA35F', '#B56E58', '#A24E57', '#987292', '#7B88A1'
  ],
  gom: [
    '#1F3A5F', '#B5533C', '#D9A35B', '#5F7F6B', '#7A3E48',
    '#3F6C8F', '#C97B5A', '#E3C592', '#8CA58F', '#A3656B',
    '#2C4F73', '#93412E', '#BF8840', '#476352', '#5F2F39',
    '#6A93B0', '#DB9C80', '#A88F63', '#A9BBA6', '#4A4038'
  ],
  bien: [
    '#0B3C5D', '#14567F', '#1D70A2', '#328CC1', '#5FA8D3',
    '#8CC4E3', '#0F4C4C', '#17706E', '#22938F', '#4DB6AC',
    '#80CBC4', '#26547C', '#3D7EA6', '#6A9FB5', '#A5C9D6',
    '#2F4858', '#4F6D7A', '#7895A2', '#B3D4D9', '#1B7F9E'
  ],
  hoanghon: [
    '#3D1E6D', '#5C2A84', '#8A2E88', '#B0337F', '#D13C6F',
    '#E8505B', '#F2704F', '#F78F45', '#FBAF45', '#FCCF5B',
    '#4B2C7F', '#743089', '#A13A85', '#C54A78', '#DE6266',
    '#EB8059', '#F19E54', '#F6BC5E', '#9C5B8F', '#6B4A8C'
  ],
  hoadao: [
    '#8E3B5A', '#B0506F', '#CC6A86', '#DF8AA0', '#EBAAB9',
    '#F4C9D2', '#A4707F', '#C39AA4', '#6E8B6B', '#94AB87',
    '#BACBA9', '#7A5C61', '#D58F7F', '#E6B1A1', '#9A6A8D',
    '#BB90AE', '#D9B8CE', '#5F6F5E', '#C2A99B', '#A3485E'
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
  brewer: 'ColorBrewer',
  pastel: 'Pastel kẹo ngọt',
  nordic: 'Bắc Âu trầm lạnh',
  gom: 'Gốm lam & đất nung',
  bien: 'Xanh biển',
  hoanghon: 'Hoàng hôn',
  hoadao: 'Hoa đào & lá non'
};
const PALETTE_GROUPS = {
  'Dịu mắt, nhiều màu': ['default_soft', 'pastel', 'nordic', 'gom', 'hoadao'],
  'Một tông': ['olive', 'mauve', 'rust', 'eagle', 'bien', 'hoanghon'],
  'Rực, dễ phân biệt': ['default', 'flat', 'tableau', 'material', 'tailwind', 'brewer']
};
const paletteOptions = () => Object.entries(PALETTE_GROUPS).map(([group, keys]) => '<optgroup label="' + group + '">' + keys.map(k => '<option value="' + k + '">' + PALETTE_NAMES[k] + '</option>').join('') + '</optgroup>').join('');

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
if (typeof module === 'object') module.exports = { COLOR_PALETTES, PALETTE_NAMES, PALETTE_GROUPS, paletteOptions, getContrastTextColor };
