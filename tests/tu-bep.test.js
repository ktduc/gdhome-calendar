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
  assert.match(w, /tủ dưới \/ tủ cao dài quá 500 mm/);
  assert.match(w, /chồng lên tủ cao/);
  assert.match(w, /hút mùi chưa thẳng/);
  st.shape = 'L';
  assert.match(K.warnings(st).join('\n'), /Tủ góc/);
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
