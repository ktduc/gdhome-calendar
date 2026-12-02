const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../tu-bep');

test('tủ bếp: link mã hoá rồi giải lại đúng phương án', () => {
  const st = K.sample();
  st.shape = 'L';
  assert.deepEqual(K.decode(K.encode(st)), K.normalize(st));
  assert.match(K.encode(st), /^[\w-]+$/, 'chỉ ký tự an toàn trong link');
});

test('tủ bếp: link lạ / sửa tay bị lọc', () => {
  assert.equal(K.decode('%%%'), null);
  const bad = K.normalize({shape: 'X', walls: [{len: 99, lo: [{t: 'chau', w: 99999}, {t: 'hut', w: 800}, {t: '<b>', w: 1}], up: [{t: 'tl', w: 900}]}]});
  assert.equal(bad.shape, 'I');
  assert.equal(bad.walls[0].len, 600);
  assert.deepEqual(bad.walls[0].lo, [{t: 'chau', w: 3000}], 'tủ trên / loại lạ không vào hàng tủ dưới');
  assert.deepEqual(bad.walls[0].up, [], 'tủ cao không vào hàng tủ trên');
});

test('tủ bếp: cảnh báo vượt tường, chồng tủ cao, hút mùi lệch bếp, góc chữ L', () => {
  assert.deepEqual(K.warnings(K.sample()), []);
  const st = K.sample();
  st.walls[0].lo.push({t: 'nk', w: 600});
  st.walls[0].up[0].t = 'tc';
  st.walls[0].up.reverse();
  const w = K.warnings(st).join('\n');
  assert.match(w, /tủ dưới \/ tủ cao dài quá 476 mm/);
  assert.match(w, /chồng lên tủ cao/);
  assert.match(w, /hút mùi chưa thẳng/);
  st.shape = 'L';
  assert.equal(K.limit(st, 1, 'lo'), 2400 - 600, 'tường 2 trừ phần góc bị tủ tường 1 che');
  assert.match(K.summary(st), /Tường 2 \(dài 2400 mm\)/);
});

test('tủ bếp: kéo đổi chỗ theo điểm thả, đổi loại giữ rộng nếu loại mới có cỡ đó', () => {
  const row = K.sample().walls[0].lo;   // tl 900 · chau 800 · nk 600 · bep 800
  assert.equal(K.move(row, 0, 2100), 2, 'kéo tủ lạnh tới 2100 mm -> sau chậu và ngăn kéo');
  assert.deepEqual(row.map(x => x.t), ['chau', 'nk', 'tl', 'bep']);
  assert.equal(K.indexAt(row, 0), 0);
  assert.equal(K.indexAt(row, 99999), 4);
  const it = {t: 'nk', w: 600};
  K.retype(it, 'canh'); assert.deepEqual(it, {t: 'canh', w: 600});
  K.retype(it, 'lo'); assert.deepEqual(it, {t: 'lo', w: 600});
  K.retype(it, 'gv'); assert.deepEqual(it, {t: 'gv', w: 300}, 'cỡ cũ không có -> cỡ chuẩn');
});

const sum = row => row.reduce((a, x) => a + x.w, 0);
test('tủ bếp: chữ L luôn có tủ góc ở góc, các tủ khác tự co cho vừa', () => {
  const raw = K.sample(); raw.shape = 'L'; raw.walls[0].len = 3600;   // tủ góc 1000 chen vào, các tủ khác co cho vừa 3600
  const st = K.normalize(raw);
  assert.equal(st.walls[0].lo[0].t, 'goc');
  assert.ok(sum(st.walls[0].lo) <= 3600);
  st.walls[0].lo.push(st.walls[0].lo.shift());
  K.fixCorner(st);
  assert.equal(st.walls[0].lo[0].t, 'goc', 'kéo tủ góc đi vẫn quay về góc');
  assert.deepEqual(K.warnings(K.sampleL()), [], 'mẫu chữ L hợp lệ');
});

test('tủ bếp: kéo tủ dưới thì tủ trên gắn đi theo, kéo sang tường vuông góc tự co kéo', () => {
  const st = K.sample();   // dưới: tl · chau · nk · bep, trên: trống · giá bát · tủ trên · hút mùi
  assert.deepEqual(K.tiedOf(st, 0, 'lo', 3), [3], 'bếp gắn hút mùi');
  assert.deepEqual(K.tiedOf(st, 0, 'lo', 0), [], 'tủ cao không gắn');
  assert.equal(K.relocate(st, 0, 'lo', 3, 0, 400), 0);
  assert.equal(st.walls[0].up[0].t, 'hut', 'hút mùi đi theo bếp');
  assert.deepEqual(K.warnings(st).filter(x => /hút mùi/.test(x)), []);
  const L = K.normalize(K.sampleL()), chau = L.walls[0].lo.find(x => x.t === 'chau');
  L.walls[1].len = 2900;   // thêm chậu 800: tủ lạnh, đồ khô, ngăn kéo co lại cho vừa 2300
  const i = K.relocate(L, 0, 'lo', L.walls[0].lo.indexOf(chau), 1, 0);
  assert.equal(L.walls[1].lo[i], chau);
  assert.ok(sum(L.walls[1].lo) <= K.limit(L, 1, 'lo'), 'tường 2 tự co cho vừa');
  assert.ok(!L.walls[0].lo.includes(chau));
});

test('tủ bếp: tủ trên gióng thẳng tủ dưới (cùng rộng, cùng mép) khi đổi rộng và khi kéo', () => {
  const st = K.sample();   // chậu 800 ở 876 (sau thùng tủ lạnh), giá bát 800 ở 876
  K.resize(st, 0, 'lo', 1, 1000);
  assert.deepEqual(st.walls[0].up.slice(0, 2), [{t: 'trong', w: 876}, {t: 'say', w: 1000}]);
  K.resize(st, 0, 'lo', 0, 600);   // tủ lạnh hẹp lại: khoảng trống trên co theo, giá bát vẫn trên chậu
  assert.deepEqual(st.walls[0].up.slice(0, 2), [{t: 'trong', w: 600}, {t: 'say', w: 1000}]);
  const L = K.normalize(K.sampleL()), lo = L.walls[0].lo, k = lo.findIndex(x => x.t === 'bep');
  K.relocate(L, 0, 'lo', k, 1, 0);
  const x = r => { let a = 0; for (const it of L.walls[1][r]) { if (it.t === 'bep' || it.t === 'hut') return [a, it.w]; a += it.w; } };
  assert.deepEqual(x('up'), x('lo'), 'hút mùi sang tường 2 vẫn thẳng trên bếp');
  assert.deepEqual(K.decode(K.encode(L)), K.normalize(L), 'khoảng trống bù lẻ vẫn giữ qua link');
});
