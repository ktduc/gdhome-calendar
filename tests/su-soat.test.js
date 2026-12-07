const test = require('node:test');
const assert = require('node:assert');
globalThis.GDCabinet = require('../tu-core.js');
const S = require('../sketchup/gd_soat/su-soat.js');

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
