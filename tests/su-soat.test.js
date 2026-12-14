const test = require('node:test');
const assert = require('node:assert');
globalThis.GDCabinet = require('../tu-core.js');
const S = require('../sketchup/gd_tu/su-soat.js');

// tấm hộp vuông trục, toạ độ SketchUp (z đứng), mm
let id = 0;
const P = (n, x0, y0, z0, x1, y1, z1, o = {}) => {
  const sz = [x1 - x0, y1 - y0, z1 - z0];
  return {i: id++, n, t: Math.min(...sz), sz, w: {min: [x0, y0, z0], max: [x1, y1, z1]}, f: 6, ax: true, mat: 'MDF', ...o};
};
// thùng 600 × 560 × 720: 2 hồi, đáy, nóc giữa 2 hồi, hậu 8 ngàm 9 vào rãnh hồi
const thung = () => [P('Hồi trái', 0, 0, 0, 18, 560, 720), P('Hồi phải', 582, 0, 0, 600, 560, 720),
  P('Đáy', 18, 0, 0, 582, 560, 18), P('Nóc', 18, 0, 702, 582, 560, 720), P('Hậu', 9, 552, 18, 591, 560, 702)];

test('GD Soát: thùng chuẩn sạch, hậu ngàm rãnh không tính lấn', () => {
  const r = S.check(thung());
  assert.deepEqual(r.warns.map(w => w.msg), []);
  assert.equal(r.stats.ok, 5);
});

test('GD Soát: đợt xuyên hồi báo Lấn, kèm id 2 tấm để chọn', () => {
  const L = thung(), d = P('Đợt', 10, 0, 300, 590, 540, 318);
  const r = S.check([...L, d]);
  const w = r.warns.find(x => /^Lấn/.test(x.msg));
  assert.ok(w, 'phải có Lấn');
  assert.ok(w.ids.includes(d.i));
  assert.ok(!/#\d/.test(w.msg), 'không lộ id trong chữ');
});

test('GD Soát: khổ ván, cánh rộng, ngăn kéo rộng, khối lạ', () => {
  const r = S.check([P('Nóc', 0, 0, 0, 2705, 321, 18), P('Cánh 1', 0, -18, 0, 700, 0, 700), P('Cánh NK', 0, -18, 0, 950, 0, 200),
    P('Xoay', 0, 0, 0, 10, 10, 10, {ax: false})]);
  const m = r.warns.map(w => w.msg).join('\n');
  assert.match(m, /Vượt khổ ván.*Nóc 2705/);
  assert.match(m, /Cánh mở rộng > 650: Cánh 1 700/);
  assert.match(m, /Mặt ngăn kéo rộng > 900: Cánh NK 950/);
  assert.equal(r.unk.length, 1);
  assert.equal(S.kind({n: 'Chân'}), 'plinth');
  assert.equal(S.kind({n: 'Trán 1'}), 'cap');
});

// bộ loại dùng chung (Ruby đọc): mỗi loại có nhóm + k hợp lệ, mẫu tên đoán đúng các tên hay gặp (file mẫu DC + web)
test('GD Tủ loai.json: nhóm, k, mẫu tên', () => {
  const J = require('../sketchup/gd_tu/loai.json');
  const K = new Set(['body', 'front', 'cap', 'plinth', 'acc', 'app', 'stone']);
  for (const o of J.loai) { assert.ok(J.nhom[o.nhom], o.id); assert.ok(K.has(o.k), o.id); new RegExp(o.doan); }
  const norm = s => s.normalize('NFD').replace(/\p{Mn}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase().trim().replace(/[#\d]+$/, '').trim();
  const guess = s => (J.loai.find(o => new RegExp(o.doan).test(norm(s))) || {}).id;
  const cases = {'Hồi Trái': 'hoi', 'hồi phải': 'hoi', 'HoiGiua1': 'chia_hoi', 'Nóc': 'noc', 'đáy': 'day', 'Hậu': 'hau', 'Cánh 1': 'canh_mo', 'Cánh NK': 'mat_nk',
    'N.kéo': 'nk_thanh', 'Tay Móc Dưới': 'tay_moc', 'Thanh chắn': 'tay_moc', 'Chân': 'chan', 'Trán 2': 'tran', 'Trương': 'truong', 'xà': 'giang', 'Nẹp': 'nep', 'Đợt cố định': 'dot_cd', 'Đáy ngăn kéo': 'nk_day'};
  for (const [n, id] of Object.entries(cases)) assert.equal(guess(n), id, n);
});

test('GD Soát: nhận diện đá / gạch / kính theo tên + vật liệu, "Đáy" không phải đá', () => {
  const L = thung(), da = P('Mặt đá', 0, 0, 720, 600, 600, 740, {f: 14}), g1 = P('Gạch ốp', 0, 590, 760, 300, 600, 1360, {mat: null}), g2 = P('Op', 300, 590, 760, 600, 600, 1360, {mat: 'Tile_Ceramic'});
  const k = P('Ốp', 0, 595, 1400, 600, 600, 1900, {mat: 'Kính trắng'}), ck = P('Cánh kính', 0, -18, 0, 300, 0, 720, {mat: 'Glass'});
  const r = S.check([...L, da, g1, g2, k, ck]);
  assert.deepEqual(Object.keys(r.stats.clad).sort(), ['da', 'gach', 'kinh']);
  assert.equal(r.stats.clad.gach.n, 2);
  assert.ok(Math.abs(r.stats.clad.gach.m2 - 0.36) < 1e-6);
  assert.equal(r.stats.clad.kinh.n, 1, 'cánh kính không tính ốp');
  assert.ok(!r.unk.includes(da.i), 'đá khoét chậu (nhiều mặt) vẫn nhận');
  assert.equal(S.clad(L[2]), null);
});
