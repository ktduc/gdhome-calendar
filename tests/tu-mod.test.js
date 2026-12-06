const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../tu-mod');

const one = (m, o = {}) => T.normalize({shape: 'I', ceil: 2700, walls: [{len: 3000, mods: [m]}], ...o});
const parts = (st, nm) => T.model(st).filter(b => b.n === nm);

test('tủ module: mẫu hợp lệ, link giữ nguyên', () => {
  const st = T.normalize(T.sample());
  assert.deepEqual(T.decode(T.encode(st)), st);
  assert.ok(T.drawSvg(st).startsWith('<svg'));
  assert.ok(T.rows(st).length >= 5);
});

test('tủ cao kịch trần: trương 40, chân 80, kho 500, cánh ≤ 650', () => {
  const st = one({t: 'cao'}), L = T.lv(st, st.walls[0].mods[0]);
  assert.equal(L.top, 2660); assert.equal(L.yb, 80); assert.equal(L.kho, 2160);
  assert.equal(parts(st, 'Trương').length, 1);
  const dr = parts(st, 'Cánh');
  assert.equal(dr.length, 4, '1200 → 2 cánh × 2 tầng (thùng + kho)');
  for (const d of dr) assert.ok(d.x[1] - d.x[0] <= 650);
});

test('tủ module: tắt thành phần', () => {
  const st = one({t: 'cao', off: ['tr', 'chan', 'canh', 'kho']}), L = T.lv(st, st.walls[0].mods[0]);
  assert.equal(L.top, 2700); assert.equal(L.yb, 0); assert.equal(L.kho, null);
  for (const n of ['Trương', 'Chân', 'Cánh', 'Đợt kho']) assert.equal(parts(st, n).length, 0, n);
});

test('tủ thấp không trương, tủ treo không chân + cách sàn', () => {
  const lo = one({t: 'thap'}), up = one({t: 'treo'});
  assert.equal(T.lv(lo, lo.walls[0].mods[0]).top, 850); assert.equal(parts(lo, 'Trương').length, 0);
  assert.equal(parts(lo, 'Mặt trên').length, 1, 'mặt trên phủ hồi');
  const L = T.lv(up, up.walls[0].mods[0]);
  assert.equal(L.y0, 250); assert.equal(L.top, 550); assert.equal(parts(up, 'Chân').length, 0);
});

test('tủ module: cảnh báo sâu < 300, đợt + chia hồi', () => {
  const st = one({t: 'cao', d: 250, ins: [{t: 'chia', at: 600}, {t: 'dot', at: 800}, {t: 'dot', at: 800}]});
  assert.match(T.warnings(st).join('\n'), /300/);
  assert.equal(parts(st, 'Chia hồi').length, 1);
  assert.equal(parts(st, 'Đợt').length, 2);
});

test('hồi bo góc: theo tủ kề, mặt trên liền', () => {
  const st = T.normalize({shape: 'I', ceil: 2700, walls: [{len: 3000, mods: [{t: 'thap', w: 1000}, {t: 'bo', w: 300}]}]});
  const M = T.model(st);
  const b = M.find(x => x.n === 'Hồi bo');
  assert.ok(b && b.pl.length > 10, 'đa giác cung');
  assert.ok(M.some(x => /bo/i.test(x.n) && x.y[1] === 850), 'mặt trên bo cao bằng tủ thấp');
});

test('khối góc chữ L', () => {
  const st = T.normalize(T.sample());
  const c = T.model(st).filter(b => b.m?.[0] === 'c');
  assert.ok(c.length > 3);
  assert.ok(c.some(b => b.n === 'Cánh'));
});
