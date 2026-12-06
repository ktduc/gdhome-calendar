const test = require('node:test');
const assert = require('node:assert/strict');
const {view: V} = require('../tu-core.js');
const M = require('../tu-mod.js');

// 2 tấm: A sát tường (z 0..18), B phía trước (z 100..118), cùng rộng x 0..600, cao 0..700; tấm C chữ L (pl)
const A = {x: [0, 600], y: [0, 700], z: [0, 18], k: 'body', n: 'A'}, B = {x: [0, 600], y: [0, 700], z: [100, 118], k: 'front', n: 'B'};
const Cl = {x: [0, 400], y: [0, 18], z: [0, 400], k: 'body', n: 'C', pl: [[0, 0], [400, 0], [400, 100], [100, 100], [100, 400], [0, 400]]};
const front = {o: [0, 5000], a: [1, 0], d: [0, -1]};   // đứng trong phòng nhìn vào tường

test('Lõi bản vẽ: mặt đứng = chiếu, khối bị che kín bị bỏ', () => {
  const r = V.viewV([A, B], front);
  assert.deepEqual(r.map(q => q.b.n), ['B'], 'A nằm sau B, bị che kín');
  assert.deepEqual(r[0].u, [0, 600]);
});

test('Lõi bản vẽ: mặt cắt đứng – tấm vượt qua mặt phẳng tô cắt, phía sau thấy, phía trước bỏ', () => {
  const cam = {o: [300, 0], a: [0, 1], d: [1, 0]};   // cắt tại x = 300, nhìn về x tăng; trục ngang = sâu z
  const r = V.viewV([A, B, {x: [400, 500], y: [0, 100], z: [200, 300], k: 'body', n: 'D'}, {x: [0, 200], y: [0, 100], z: [200, 300], k: 'body', n: 'E'}], cam, {cut: 0});
  assert.deepEqual(r.filter(q => q.cut).map(q => [q.b.n, q.u]), [['A', [0, 18]], ['B', [100, 118]]]);
  assert.deepEqual(r.filter(q => !q.cut).map(q => q.b.n), ['D'], 'E phía trước mặt cắt bị bỏ');
  // đa giác chữ L: cắt tại x = 50 qua cả 2 nhánh -> [0, 400]; tại x = 300 chỉ nhánh trên -> [0, 100]
  assert.deepEqual(V.viewV([Cl], {o: [50, 0], a: [0, 1], d: [1, 0]}, {cut: 0})[0].u, [0, 400]);
  assert.deepEqual(V.viewV([Cl], cam, {cut: 0})[0].u, [0, 100]);
});

test('Lõi bản vẽ: mặt cắt ngang = mặt bằng cắt ở cao y', () => {
  const low = {x: [0, 600], y: [0, 80], z: [0, 500], k: 'body', n: 'Chân'};
  const r = V.viewP([A, low, {x: [0, 600], y: [900, 1000], z: [0, 300], k: 'body', n: 'Trên'}], 500, 0);
  assert.deepEqual(r.map(q => [q.b.n, q.cut]), [['Chân', 0], ['A', 1]], 'thấp hơn: thấy; vượt qua: cắt; cao hơn: bỏ');
  assert.equal(V.viewP([A, low]).every(q => !q.cut), true, 'mặt bằng nhìn từ trên: thấy hết');
});

test('Tủ module: mặt cắt dọc / ngang lưu trong phương án, vẽ thêm bên cạnh', () => {
  const st = M.normalize({...M.sample(), cuts: [{k: 'd', w: 0, u: 1300, f: 1}, {k: 'n', y: 1000}, {k: 'x'}, {k: 'd', w: 5, u: -9, f: 7}]});
  assert.deepEqual(st.cuts, [{k: 'd', w: 0, u: 1300, f: 1}, {k: 'n', y: 1000}, {k: 'd', w: 0, u: 0, f: 1}]);
  st.cuts.pop();
  const svg = M.drawSvg(st, null, {});
  assert.match(svg, /data-layer="sec" data-cut="0"/);
  assert.match(svg, /MẶT CẮT A-A/);
  assert.match(svg, /data-layer="secn" data-cut="1"/);
  assert.match(svg, /MẶT CẮT B-B \(MẶT BẰNG CAO 1000\)/);
  const sec = svg.split('data-layer="sec"')[1].split('data-layer="secn"')[0];
  assert.ok((sec.match(/class="kb-cut"/g) || []).length >= 5, 'tủ cao bị cắt: hồi / đáy / nóc / hậu / cánh…');
  assert.equal((svg.match(/class="kb-cutm"/g) || []).length, 4, 'A-A trên mặt đứng tường 1 + mặt bằng; B-B trên 2 mặt đứng');
});
