const test = require('node:test');
const assert = require('node:assert');
const M = require('../sketchup/gd_tu/mau.js');

// tủ 600 × 350 × 800: 2 hồi, nóc, đáy, đợt giữa, hậu 6, cánh, tay nắm 160 gắn nhãn cố định
const tu = () => ({size: [600, 350, 800], boxes: [
  {n: 'Hồi trái', b: [0, 0, 0, 18, 332, 800]}, {n: 'Hồi phải', b: [582, 0, 0, 600, 332, 800]},
  {n: 'Nóc', b: [18, 0, 782, 582, 332, 800]}, {n: 'Đáy', b: [18, 0, 0, 582, 332, 18]},
  {n: 'Đợt', b: [18, 0, 391, 582, 320, 409]}, {n: 'Hậu', b: [18, 320, 18, 582, 326, 782]},
  {n: 'Cánh', b: [0, -18, 0, 600, 0, 800].map((v, i) => i === 1 ? 332 : i === 4 ? 350 : v)},
  {n: 'Tay nắm', b: [220, 332, 700, 380, 350, 712], g: {x: 'c'}}]});

test('mau.js: co giãn theo nhãn – tấm dày giữ dày, cố định giữ cỡ', () => {
  const m = tu(), r = M.fit(m, [900, 350, 1000]);
  assert.ok(!r.err, r.err);
  const B = Object.fromEntries(m.boxes.map((b, i) => [b.n, r.boxes[i]]));
  assert.deepEqual(B['Hồi trái'], [0, 0, 0, 18, 332, 1000]);
  assert.deepEqual(B['Hồi phải'].slice(0, 1).concat(B['Hồi phải'][3]), [882, 900]);
  assert.deepEqual([B['Nóc'][0], B['Nóc'][3], B['Nóc'][5] - B['Nóc'][2]], [18, 882, 18]);   // nóc giãn rộng, giữ dày, sát đỉnh
  assert.equal(B['Nóc'][5], 1000);
  assert.equal(B['Đợt'][5] - B['Đợt'][2], 18);
  assert.equal(B['Tay nắm'][3] - B['Tay nắm'][0], 160);   // tay nắm giữ dài
  assert.equal(B['Cánh'][3], 900);
  for (const b of r.boxes) for (let a = 0; a < 3; a++) assert.ok(b[a] >= 0 && b[a + 3] <= [900, 350, 1000][a] + 1e-9);
  // co nhỏ lại vẫn khít, giữ nguyên = không đổi
  assert.deepEqual(M.fit(m, m.size).boxes, m.boxes.map(b => b.b));
});

test('mau.js: chiều toàn tấm cố định thì khoá, nhỏ hơn phần cố định thì báo', () => {
  const m = tu();
  m.boxes.forEach(b => { b.g = {...b.g, y: 'c'}; });
  assert.ok(M.info(m)[1].lock);
  assert.match(M.fit(m, [600, 400, 800]).err, /Sâu cố định/);
  assert.ok(!M.fit(m, [700, 350, 800]).err);
  assert.match(M.fit(tu(), [150, 350, 800]).err, /Rộng phải lớn hơn 196/);   // 18 + 160 + 18
  assert.match(M.fit(tu(), ['', 350, 800]).err, /chưa nhập/);
});

test('khoang.js: đợt chỉnh thông thủy từng ô, quy ước chỉnh được, mặt ngăn kéo trong cánh phẳng', () => {
  const G = require('../sketchup/gd_tu/khoang.js'), k = {x: [18, 782], z: [100, 1118], y: [20, 540], w: 764, h: 1018, d: 520};
  assert.deepEqual(G.gaps(k, 2).g, [327.3, 327.3, 327.3]);
  assert.deepEqual(G.gaps(k, 2, [300, 400]).g, [300, 400, 282]);
  assert.match(G.gaps(k, 2, [900]).err, /Ô 2/);
  const r = G.fill(k, [], {t: 'dot', n: 2, gaps: [300], dl: 30});
  assert.deepEqual(r.parts.map(p => [p.p[2], p.p[1]]), [[400, 50], [759, 50]]);   // ô 1 = 300, ô 2 = ô 3 = 341; đợt lùi 30
  assert.ok(G.fill(k, [], {t: 'dot', n: 2, gaps: [990]}).err);
  // ngăn kéo trong cánh: mặt tấm phẳng (không mảnh huỳnh), lùi theo quy ước mat
  const door = {k: 'front', n: 'Cánh', w: {min: [0, 0, 100], max: [800, 18, 1118]}};
  const n = G.fill({...k, y: [18, 540]}, [door], {t: 'nk', n: 2, mat: 80});
  const f = n.parts.filter(p => p.loai === 'mat_nk');
  assert.equal(n.mode, 'trong');
  assert.ok(f.length === 2 && f.every(p => !p.sub && !p.pv && p.p[1] === 80));
});

test('khoi.js bếp từ web: pano ghép chéo ở tường bên – mảnh chéo nằm trong hộp của mảnh (không chĩa ra)', () => {
  globalThis.GDCabinet = require('../tu-core.js'); globalThis.GDKitchen = require('../tu-bep.js'); globalThis.GDLoai = require('../sketchup/gd_tu/loai.json');
  globalThis.GDTuMod = require('../tu-mod.js');
  const K = require('../sketchup/gd_tu/khoi.js'), Kc = globalThis.GDKitchen;
  const st = Kc.sampleU(); st.island = true; st.opt = {...st.opt, pano: true, hs: 6};
  const r = K.bep('#p=' + Kc.encode(Kc.normalize(st)));
  assert.ok(!r.err, r.err);
  const subs = r.mods.flatMap(m => m.parts).flatMap(p => p.sub || []), near = (a, b) => Math.abs(a - b) < 1;
  const pf = subs.filter(q => q.pf), pv = subs.filter(q => q.pv);
  assert.ok(pf.length > 0 && pv.length > 0, 'có mảnh chéo cả tường 1 lẫn tường bên');
  for (const q of pf) { const ys = q.pf.map(v => v[0]), zs = q.pf.map(v => v[1]);
    assert.ok(near(Math.min(...ys), q.p[1]) && near(Math.max(...ys), q.p[4]) && near(Math.min(...zs), q.p[2]) && near(Math.max(...zs), q.p[5]), q.n + ' pf lệch hộp'); }
  for (const q of pv) { const xs = q.pv.map(v => v[0]), zs = q.pv.map(v => v[1]);
    assert.ok(near(Math.min(...xs), q.p[0]) && near(Math.max(...xs), q.p[3]) && near(Math.min(...zs), q.p[2]) && near(Math.max(...zs), q.p[5]), q.n + ' pv lệch hộp'); }
});
