const test = require('node:test');
const assert = require('node:assert');
globalThis.GDCabinet = require('../tu-core.js');
globalThis.GDModule = require('../tu-mod.js');
globalThis.GDLoai = require('../sketchup/gd_tu/loai.json');
const K = require('../sketchup/gd_tu/khoi.js');

// khối bao đặt lệch gốc để kiểm dịch toạ độ
const ENV = {cao: [100, 200, 0, 1300, 800, 2700], thap: [0, 0, 0, 900, 600, 850], treo: [0, 0, 1500, 800, 350, 1900]};
for (const t of Object.keys(ENV)) for (const cfg of [{}, {lot: true}, {khe: true}, {nk: 3}, {lot: true, khe: true, da: true}]) {
  test('GD Khối: ' + t + ' ' + JSON.stringify(cfg) + ' vừa khít khối bao, đủ loại, cánh có chiều mở', () => {
    const e = ENV[t], r = K.plan(e, {t, ...cfg});
    assert.ok(r.parts.length > 5);
    const body = r.parts.filter(p => p.k !== 'app');   // tay nắm nhô trước mặt cánh, ngoài khối bao
    for (const p of body) for (let a = 0; a < 3; a++) {
      assert.ok(p.p[a] >= e[a] - 0.6 && p.p[a + 3] <= e[a + 3] + 0.6, p.n + ' ra ngoài khối bao trục ' + a + ': ' + p.p);
      assert.ok(p.p[a + 3] > p.p[a], p.n + ' kích thước ≤ 0');
    }
    const mx = a => Math.max(...body.map(p => p.p[a + 3])), mn = a => Math.min(...body.map(p => p.p[a]));
    assert.ok(Math.abs(mn(1) - e[1]) < 0.6, 'mặt trước chạm mặt -Y khối bao');
    assert.ok(Math.abs(mx(2) - e[5]) < 0.6, 'đỉnh chạm nóc khối bao');
    for (const p of r.parts) assert.ok(p.loai, 'chưa có loại: ' + p.n);
    for (const p of r.parts.filter(p => p.loai === 'canh_mo')) assert.ok(['trai', 'phai'].includes(p.mo), 'cánh thiếu chiều mở');
    if (cfg.nk) assert.ok(r.parts.some(p => p.loai === 'mat_nk'));
    assert.ok(!r.parts.some(p => p.n === 'Bản lề'));
  });
}

test('cad.js: tờ A3 chuẩn HSKT từ tấm SketchUp, đủ ký hiệu cánh', () => {
  const CAD = require('../sketchup/gd_tu/cad.js');
  const r = K.plan([0, 0, 0, 900, 600, 850], {t: 'thap', chan: true, nk: 0});
  const panels = r.parts.map((p, i) => ({i, n: p.n, k: p.k, loai: p.loai, mo: p.mo, cab: 0, w: {min: p.p.slice(0, 3), max: p.p.slice(3)}}));
  const R = CAD.svg(panels, 'Tủ thấp'), s = R.svg, doors = panels.filter(p => p.loai === 'canh_mo' || p.loai === 'mat_nk').length;
  assert.ok(doors > 0);
  assert.equal((s.match(/class="kb-sym"/g) || []).length, doors);
  assert.match(s, /MẶT ĐỨNG/);
  assert.match(s, /MẶT CẮT 1-1/);
  assert.match(s, /MẶT CẮT 2-2/);
  assert.equal(R.s, 10);   // 900 × 850 vừa A3 tỉ lệ 1/10
  assert.equal(CAD.opts(R).ds, 'GD-10');
  assert.match(s, /data-d="0 \d+ 900 \d+ \d+ h"/);   // dim tổng rộng 900
});

test('khoi.js: cao chân / cao trương theo thông số', () => {
  const r = K.plan([0, 0, 0, 1200, 600, 2700], {t: 'cao', ch: 150, trh: 120});
  const h = n => r.parts.filter(p => p.n === n).map(p => p.p[5] - p.p[2]);
  assert.deepEqual(h('Chân'), [150]);
  assert.deepEqual(h('Trương'), [120]);
});

test('khoang.js: nhận diện khoang trống trong thùng', () => {
  const G = require('../sketchup/gd_tu/khoang.js');
  const P = r => r.parts.map(p => ({n: p.n, k: p.k, loai: p.loai, w: {min: p.p.slice(0, 3), max: p.p.slice(3)}}));
  const cao = G.find(P(K.plan([0, 0, 0, 1200, 600, 2700], {t: 'cao'})));
  assert.deepEqual(cao.map(k => [k.w, k.h]), [[1164, 2044], [1164, 464]]);   // thân + kho
  const nk = G.find(P(K.plan([0, 0, 0, 900, 600, 850], {t: 'thap', nk: 2})));
  assert.equal(nk.length, 1); assert.ok(nk[0].nk);
  const treo = G.find(P(K.plan([0, 0, 0, 1350, 350, 600], {t: 'treo'})));
  assert.equal(treo.length, 2);   // chia hồi tách 2 khoang
  // tấm tự vẽ: chia hồi lửng nửa dưới + đợt ngang bên phải -> 3 khoang
  const b = (n, loai, x0, y0, z0, x1, y1, z1) => ({n, loai, w: {min: [x0, y0, z0], max: [x1, y1, z1]}});
  const L = [b('HT', 'hoi', 0, 0, 0, 18, 580, 1000), b('HP', 'hoi', 982, 0, 0, 1000, 580, 1000), b('Đáy', 'day', 18, 0, 0, 982, 580, 18), b('Nóc', 'noc', 18, 0, 982, 982, 580, 1000),
    b('Chia', 'chia_hoi', 491, 0, 18, 509, 580, 500), b('Đợt', 'dot_dd', 509, 0, 500, 982, 580, 518), b('Hậu', 'hau', 18, 580, 18, 982, 588, 982)];
  const k3 = G.find(L).map(k => [k.w, k.h]);
  assert.equal(k3.length, 3);
  assert.ok(k3.some(([w, h]) => w === 473 && h === 482));   // ô phải dưới
});

test('khoang.js: đặt đợt / ngăn kéo vào khoang', () => {
  const G = require('../sketchup/gd_tu/khoang.js');
  const P = r => r.map(p => ({n: p.n, k: p.k, loai: p.loai, w: {min: p.p.slice(0, 3), max: p.p.slice(3)}}));
  const cao = P(K.plan([0, 0, 0, 1200, 600, 2700], {t: 'cao'}).parts), k = G.find(cao)[0];
  const d = G.fill(k, cao, {t: 'dot', n: 3});
  assert.equal(d.parts.length, 3); assert.equal(d.del, null);
  assert.equal(G.find(cao.concat(P(d.parts))).length, 5);   // thân chia 4 + kho
  const thap = P(K.plan([0, 0, 0, 900, 600, 850], {t: 'thap'}).parts), kt = G.find(thap)[0];
  const n = G.fill(kt, thap, {t: 'nk', n: 3, mat: true});
  assert.equal(n.parts.filter(p => p.loai === 'mat_nk').length, 3);
  assert.ok(n.del);   // thay cánh bằng mặt ngăn kéo
  for (const p of n.parts.filter(p => p.k !== 'front')) assert.ok(p.p[0] >= kt.x[0] - .1 && p.p[3] <= kt.x[1] + .1 && p.p[1] >= kt.y[0] && p.p[4] <= kt.y[1] + .1, p.n + ' ra ngoài khoang');
  assert.ok(G.fill(kt, thap, {t: 'nk', n: 6}).err);   // 6 ngăn trong ~ 700 < 130 mỗi ngăn
});
