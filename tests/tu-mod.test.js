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

test('ngăn kéo: xếp từ đáy, cánh phía trên, cảnh báo rộng / cao', () => {
  const st = one({t: 'thap', w: 800, ins: [{t: 'nk', at: 2, h: 200}]});
  const fr = parts(st, 'Mặt ngăn kéo'), dr = parts(st, 'Cánh'), L = T.lv(st, st.walls[0].mods[0]);
  assert.equal(fr.length, 2);
  assert.equal(Math.round(fr[0].y[0]), L.yb, "khe hở 0");
  assert.ok(dr.every(d => d.y[0] >= L.yb + 400), 'cánh trên ngăn kéo');
  assert.equal(parts(st, 'Ray bi').length, 4);
  assert.equal(parts(st, 'Đợt trên ngăn kéo').length, 1);
  assert.deepEqual(T.decode(T.encode(st)), st);
  const big = one({t: 'thap', w: 1200, ins: [{t: 'nk', at: 5, h: 200}]});
  const w = T.warnings(big).join('\n');
  assert.match(w, /rộng 1200/); assert.match(w, /cao hơn lòng/);
});

test('chia đợt đều: n đợt cách đều trong từng khoang', () => {
  const st = one({t: 'cao', ins: [{t: 'chia', at: 600}, {t: 'cdot', at: 3}]});
  const d = parts(st, 'Đợt'); assert.equal(d.length, 6, '3 đợt × 2 khoang');
  const ys = [...new Set(d.map(b => b.y[0]))].sort((a, b) => a - b), L = T.lv(st, st.walls[0].mods[0]);
  const gap = (L.kho - 18 - L.yb - 18) / 4;   // giữa đáy và nóc thùng dưới ys.forEach((y, k) => assert.ok(Math.abs(y + 9 - (L.yb + 18 + gap * (k + 1))) <= 1));
  assert.equal(T.rows(st)[0].dot, 6);
});

test('tủ cao = thùng dưới + tủ kho chồng, hồi lộ lên trần, chân thụt 18, khổ ván', () => {
  const st = T.normalize({shape: 'I', ceil: 2700, walls: [{len: 4000, mods: [{t: 'cao'}, {t: 'cao'}]}]});
  const M = T.model(st), by = (i, n) => M.filter(b => b.m?.[1] === i && b.n === n);
  assert.equal(by(0, 'Nóc thùng dưới').length, 1); assert.equal(by(0, 'Đáy kho').length, 1);
  assert.equal(by(0, 'Hồi trái kho')[0].y[1], 2700, 'hồi lộ đầu dãy lên trần');
  assert.equal(by(0, 'Hồi phải kho')[0].y[1], 2660, 'hồi kề tủ cao dừng ở nóc');
  assert.equal(by(1, 'Hồi phải kho')[0].y[1], 2700);
  assert.equal(by(0, 'Thanh liên kết trương').length, 1);
  const ch = by(0, 'Chân')[0]; assert.equal(ch.k, 'body'); assert.equal(ch.z[1], 600 - 18);
  assert.deepEqual(T.warnings(st), []);
  const nk = T.normalize({shape: 'I', ceil: 2700, walls: [{len: 3000, mods: [{t: 'cao', off: ['kho']}]}]});
  assert.match(T.warnings(nk).join('\n'), /vượt khổ ván/);
});

test('hồi bo góc bằng mặt cánh', () => {
  const st = T.normalize({shape: 'I', ceil: 2700, walls: [{len: 3000, mods: [{t: 'bo', w: 300}, {t: 'treo', w: 1200}]}]});
  const b = T.model(st).find(x => x.n === 'Hồi bo');
  assert.equal(b.z[1] - b.z[0], 350 + 18);
});

test('cánh: bản lề theo cao, tay nắm, khe hở; thống kê ván + phụ kiện', () => {
  const st = one({t: 'thap', w: 600}, {opt: {gap: 2, tn: 2}});
  const dr = parts(st, 'Cánh');
  assert.equal(dr.length, 1); assert.equal(dr[0].x[1] - dr[0].x[0], 598, 'khe 2: mỗi bên 1');
  assert.equal(parts(st, 'Bản lề').length, 2); assert.equal(parts(st, 'Tay nắm').length, 1);
  const tall = one({t: 'cao'});
  assert.equal(parts(tall, 'Bản lề').length, 2 * 5 + 2 * 2, 'cánh 2080 cao: 5 bản lề, cánh kho: 2');
  const S = T.stats(tall);
  assert.ok(S.P.every(p => p.s[0] <= 2400 && p.s[1] <= 1200));
  assert.ok(S.A.some(a => a[0] === 'Bản lề giảm chấn' && a[1] === '14 cái'));
  assert.ok(S.m2.b > 0 && S.m2.f > 0);
  assert.deepEqual(T.decode(T.encode(st)).opt, {gap: 2, tn: 2});
});
