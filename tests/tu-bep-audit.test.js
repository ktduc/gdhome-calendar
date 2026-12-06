const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../tu-bep');

const mk = (f, mod) => { const s = f(); mod?.(s); return K.normalize(s); };
const swap = (s, wi, row, from, to) => { s.walls[wi][row].forEach(x => { if (x.t === from) x.t = to; }); };

const CASES = {
  'mẫu I': () => mk(K.sample),
  'mẫu L': () => mk(K.sampleL),
  'mẫu U': () => mk(K.sampleU),
  'đảo': () => mk(K.sampleL, s => { s.island = true; }),
  'góc kéo cạnh bếp': () => mk(K.sampleL, s => { swap(s, 0, 'lo', 'goc', 'gock'); }),
  'giá bát nâng': () => mk(K.sample, s => { swap(s, 0, 'up', 'say', 'sayn'); }),
  'khe móc + góc kéo': () => mk(K.sampleU, s => { s.opt.khe = true; swap(s, 0, 'lo', 'goc', 'gock'); }),
  'khe móc + lọt hồi': () => mk(K.sample, s => { s.opt.khe = true; s.opt.lot = true; }),
};
for (const [k, f] of [['I', K.sample], ['L', K.sampleL], ['U', K.sampleU]]) CASES['khe móc ' + k] = () => mk(f, s => { s.opt.khe = true; });
for (let hs = 0; hs <= 7; hs++) CASES['huỳnh ' + hs] = () => mk(K.sampleU, s => { s.opt.pano = true; s.opt.hs = hs; });
// phủ + núm: hồi phải được cánh phủ kín ở mọi kiểu cánh, kể cả giá bát nâng (lift2) và cánh nâng (lift); lợi gỗ chỉ ở đầu dãy
for (let hs = -1; hs <= 7; hs++) for (const t of ['sayn', 'nang']) CASES['phủ hồi ' + t + (hs < 0 ? ' phẳng' : ' huỳnh ' + hs)] = () => mk(K.sampleU, s => { Object.assign(s.opt, hs < 0 ? {} : {pano: true, hs}); swap(s, 0, 'up', 'say', t); });
for (const gap of [2, 3]) for (const lot of [false, true]) CASES['khe cánh ' + gap + (lot ? ' lọt' : ' phủ')] = () => mk(K.sampleU, s => { Object.assign(s.opt, {gap, lot}); });
for (const t of ['mrb', 'mrbn', 'mrbb', 'mrbd']) CASES['máy rửa bát ' + t] = () => mk(K.sampleU, s => { swap(s, 0, 'lo', 'mrb', t); });

for (const [name, make] of Object.entries(CASES)) {
  test('tủ bếp audit 2D – 3D: ' + name, () => {
    assert.deepEqual(K.audit(make()), []);
  });
}

test('tủ bếp audit: đá 20 + kẹp lợi 20, không có khối đá đặc 40', () => {
  const st = mk(K.sample), M = K.model(st);
  assert.ok(M.some(b => b.k === 'stone' && b.n === 'Đá'));
  for (const b of M.filter(b => b.k === 'stone' && !b.pl)) assert.equal(b.y[1] - b.y[0], 20, b.n);
});

// phủ / lọt: audit phải sạch ở mọi tổ hợp khe × lọt, kể cả gộp hồi (sh)
for (const [k, f] of [['I', K.sample], ['L', K.sampleL], ['U', K.sampleU]]) for (const khe of [false, true]) for (const lot of [false, true]) for (const sh of [false, true]) {
  test('tủ bếp audit phủ / lọt: ' + [k, khe ? 'khe' : 'núm', lot ? 'lọt' : 'phủ', sh ? 'gộp hồi' : 'hồi riêng'].join(' · '), () => {
    const st = mk(f, s => {
      Object.assign(s.opt, {khe, lot});
      if (sh) s.walls.forEach(w => ['lo', 'up'].forEach(r => w[r].forEach((x, i, a) => { const o = K.TYPES[x.t], p = a[i + 1] && K.TYPES[a[i + 1].t]; if (p && !o.corner && !p.corner && o.g !== 'gap' && p.g !== 'gap' && !/^mrb|^tl$/.test(x.t)) x.sh = 1; })));
    });
    assert.deepEqual(K.audit(st), []);
  });
}

test('phủ / lọt: gộp hồi khe cánh – hồi 1.5 (lọt chỉ lùi nửa hồi chung)', () => {
  const st = mk(K.sample, s => { s.opt.lot = true; s.walls[0].lo.forEach((x, i, a) => { if (i === 1 || i === 2) x.sh = 1; }); });
  assert.deepEqual(K.audit(st), []);
});

test('tủ kho 600: đúng 1 cánh mở mỗi tầng (450 cũng 1)', () => {
  for (const w of [450, 600]) {
    const st = mk(K.sample, s => { s.walls[0].lo.push({t: 'kho', w}); s.walls[0].len += w; });
    const i = st.walls[0].lo.findIndex(x => x.t === 'kho' && x.w === w), M = K.model(st).filter(b => b.k === 'front' && b.n === 'Cánh' && b.w === 0 && b.m[1] === 'lo' && b.m[2] === i);
    assert.equal(M.length, 2, 'kho ' + w + ': 2 tầng × 1 cánh');
    assert.equal(new Set(M.map(b => b.y[0])).size, 2);
  }
});

test('hít điểm khi kéo: mép tủ kề / hàng kia / đầu tường, tâm tủ dưới cho tủ trên có trục', () => {
  const st = mk(K.sample), w = st.walls[0], lo = K.TYPES, sp = (r) => { let x = 0; return w[r].map(it => { const s = {x, w: it.w, t: it.t}; x += it.w; return s; }); };
  const P = K.snapPts(st, 0, 'up', w.up.findIndex(x => x.t === 'hut'), []);
  assert.ok(P.edges.includes(0) && P.edges.includes(w.len), 'đầu tường');
  for (const s of sp('lo')) assert.ok(P.edges.includes(s.x) && P.edges.includes(s.x + s.w), 'mép tủ dưới ' + s.x);
  const bep = sp('lo').find(s => s.t === 'bep');
  assert.ok(P.axes.includes(bep.x + bep.w / 2), 'trục tủ dưới');
  // tủ dưới không có trục
  assert.deepEqual(K.snapPts(st, 0, 'lo', 1, []).axes, []);
  // chọn điểm: trong ngưỡng thì hít, ngoài thì không; chọn điểm gần nhất
  assert.deepEqual(K.snapPick({l: 100, r: 700}, {edges: [96, 706, 900], axes: []}, 8), {d: -4, at: 96});
  assert.equal(K.snapPick({l: 100, r: 700}, {edges: [120], axes: []}, 8), null);
  assert.deepEqual(K.snapPick({l: 100, r: 700}, {edges: [], axes: [405]}, 8), {d: 5, at: 405});
});
test('tủ bếp: kéo tay nắm trái đổi rộng thì mép trái dời, mép phải đứng yên (tủ trái bù)', () => {
  const st = mk(K.sample), w = st.walls[0], i = w.lo.findIndex(x => x.t === 'nk'), x = r => { let a = 0; for (let k = 0; k < i; k++) a += w.lo[k].w; return [a, a + w.lo[i].w]; };
  w.lo[0].w += K.limit(st, 0, 'lo') - w.lo.reduce((t, c) => t + c.w, 0);   // hàng đầy mới có tủ bù
  const [l0, r0] = x();
  K.resize(st, 0, 'lo', i, w.lo[i].w + 50, true);
  const [l1, r1] = x();
  assert.equal(r1, r0, 'mép phải giữ'); assert.equal(l1, l0 - 50, 'mép trái dời');
});

// ---- luật vật lí (tu-core.js physics, cau-kien.md mục 7) ----
const GDC = require('../tu-core');
const P = (n, x, y, z, k = 'body') => ({n, k, x, y, z});
test('physics: 2 tấm chồng nhau và tấm cô lập bị báo; khấu ct không tính chồng', () => {
  const a = P('A', [0, 18], [0, 800], [0, 500]), b = P('B', [10, 28], [100, 118], [0, 500]), c = P('C', [100, 118], [0, 800], [0, 500]);
  const r = GDC.physics([a, b, c]);
  assert.ok(r.some(m => /^Lấn [\d.]+ mm: A .* × B /.test(m)), 'A × B chồng');
  assert.ok(r.some(m => /^Ít liên kết: C .*\(0\)/.test(m)), 'C cô lập');
  // B cắm vào hồi A qua khấu: không chồng
  const a2 = {...a, ct: [{a: 'z', r: [0, 500], y: [100, 118]}]}, b2 = P('B', [18, 400], [100, 118], [0, 500]), b3 = P('B3', [0, 400], [100, 118], [0, 500]);
  assert.deepEqual(GDC.physics([a2, b2]).filter(m => /^Lấn/.test(m)), []);
  assert.ok(GDC.physics([a2, b3]).filter(m => /^Lấn/.test(m)).length === 0, 'phần chồng nằm trọn trong khấu');
  assert.ok(GDC.physics([P('Z', [0, 0], [0, 10], [0, 10])]).some(m => /≤ 0/.test(m)), 'tấm kích thước 0');
});
test('physics: lỗ xuyên tấm (ho) không tính chồng; cánh (front) không kiểm liên kết', () => {
  const nóc = {...P('Nóc', [0, 600], [2000, 2018], [0, 300]), ho: [[[200, 20], [300, 20], [300, 120], [200, 120]]]}, hop = P('Hộp', [200, 218], [1000, 2700], [20, 120]);
  assert.deepEqual(GDC.physics([nóc, hop]).filter(m => /^Lấn/.test(m)), []);
  assert.deepEqual(GDC.physics([P('Cánh', [0, 400], [0, 800], [500, 518], 'front')]), []);
});
// 2 tủ cao kề nhau (kho / tủ lạnh) chỉ 1 hồi giữa, thùng chạm hồi cả 2 bên
for (const order of [['tl', 'kho'], ['kho', 'tl'], ['kho', 'kho'], ['tl', 'tl'], ['kho', 'tl', 'kho']]) {
  test('tủ cao kề nhau chỉ 1 hồi giữa, đủ liên kết: ' + order.join(' + '), () => {
    const s = K.sample(); s.walls[0].lo = [{t: 'nk', w: 600}, ...order.map(t => ({t, w: t === 'tl' ? 960 : 450}))]; s.walls[0].up = [{t: 'tc', w: 600}]; s.walls[0].len = 5000;
    const st = K.normalize(s), M = K.model(st).filter(b => b.n === 'Hồi' && b.m[1] === 'lo' && b.y[1] - b.y[0] > 1500);
    for (const a of M) for (const b of M) if (a !== b) assert.ok(a.x[1] !== b.x[0] || a.x[1] - a.x[0] === 0, 'không có 2 hồi cao liền nhau (36)');
    assert.deepEqual(K.audit(st), []);
  });
}

// đá / kẹp lợi cũng soát chồng với gỗ (cau-kien.md mục 8): đá nằm trên thùng là chạm, kẹp lợi đè hồi là lỗi
test('physics: đá / kẹp lợi chồng gỗ là lỗi, nằm trên / ngoài là hợp lệ', () => {
  const C = require('../tu-core'), hoi = {x: [0, 18], y: [100, 830], z: [0, 582], k: 'body', n: 'Hồi'};
  assert.deepEqual(C.physics([hoi, {x: [0, 600], y: [830, 850], z: [0, 600], k: 'stone', n: 'Đá'}]).filter(s => /^Lấn đá/.test(s)), []);
  assert.deepEqual(C.physics([hoi, {x: [0, 600], y: [810, 830], z: [582, 600], k: 'stone', n: 'Kẹp lợi'}]).filter(s => /^Lấn đá/.test(s)), []);
  assert.equal(C.physics([hoi, {x: [0, 600], y: [810, 830], z: [580, 600], k: 'stone', n: 'Kẹp lợi'}]).filter(s => /^Lấn đá/.test(s)).length, 1);
});
test('đảo + lọt: kẹp lợi không trùng cạnh gỗ, đá đảo đua ra ngoài hồi đầu đảo', () => {
  const st = mk(K.sampleL, s => { s.island = true; s.opt.lot = true; }), M = K.model(st), I = M.filter(b => b.w === 3);
  assert.deepEqual(K.audit(st).filter(s => /đá/i.test(s)), []);
  const hx = I.filter(b => /^Hồi$/.test(b.n)), da = I.filter(b => b.n === 'Đá');
  assert.ok(Math.min(...da.map(b => b.x[0])) <= Math.min(...hx.map(b => b.x[0])) - 19 && Math.max(...da.map(b => b.x[1])) >= Math.max(...hx.map(b => b.x[1])) + 19);
});

test('khe cánh: mặc định 0 (cánh sát nhau), tuỳ chọn 2 / 3 tách đúng', () => {
  const dg = gap => { const s = mk(K.sample, x => { x.opt.gap = gap; }), D = K.model(s).filter(b => b.k === 'front' && b.n === 'Cánh' && b.m[1] === 'lo' && b.m[0] === 0).sort((p, q) => p.u[0] - q.u[0]); return D[1].u[0] - D[0].u[1]; };
  assert.equal(dg(0), 0); assert.equal(Math.round(dg(3) * 10) / 10, 3);
  assert.equal(require('../tu-core').methodOf({opt: {gap: 3}}).doorGap, 3); assert.equal(require('../tu-core').methodOf({opt: {gap: 7}}).doorGap, 0);
});

test('kẹp lợi luôn 20 × 20 ở cả phủ lẫn lọt; lọt: đá đua ra 602 để kẹp lợi nằm ngoài mặt gỗ 582', () => {
  for (const lot of [false, true]) { const st = mk(K.sampleU, s => { s.island = true; s.opt.lot = lot; }), M = K.model(st);
    for (const b of M.filter(b => b.n === 'Kẹp lợi' && !b.pl)) { assert.equal(b.y[1] - b.y[0], 20); assert.equal(Math.min(b.u[1] - b.u[0], b.v[1] - b.v[0]), 20, 'dày 20 (lot=' + lot + ')'); }
    if (lot) assert.ok(M.some(b => b.n === 'Kẹp lợi' && b.w === 0 && b.v[0] === 602 && b.v[1] === 622), 'mẫu U có máy rửa bát: mặt gỗ 600, lọt đá ra 622');
    assert.deepEqual(K.audit(st), []); }
});

test('đá: cung bo góc liền vào tấm kề (không mảnh vụn), mạch tự chia không tạo tấm < 150', () => {
  const s = K.sample(); s.walls[0].lo.push({t: 'bo', w: 50}); s.walls[0].lo[s.walls[0].lo.length - 2].w -= 50;
  const M = K.model(K.normalize(s)), da = M.filter(b => b.n === 'Đá');
  assert.equal(da.length, 1, '1 tấm đá liền (cung + tấm kề)'); assert.ok(da[0].pl);
  for (const f of [K.sample, K.sampleL, K.sampleU]) for (const L of [4700, 5000, 5100]) { const st = mk(f, x => { x.walls[0].len = L; });
    for (const b of K.model(st).filter(b => b.n === 'Đá' && !b.pl)) assert.ok(b.u[1] - b.u[0] >= 150, 'tấm đá ' + (b.u[1] - b.u[0])); }
});

test('bản vẽ thống kê đá / ốp: dim thật + bảng thống kê trong hình, không chữ trắng trên đá', () => {
  const st = mk(K.sampleU, s => { s.island = true; }), svg = K.drawSvg(st, null, true), q = svg.slice(svg.indexOf('data-layer="qty"'));
  assert.ok((q.match(/class="kb-dg"/g) || []).length >= 15, 'dim dài / rộng tấm, lỗ khoét, mạch, ốp');
  assert.match(q, /class="kb-qtb"/); assert.match(q, /Tổng đá \(mặt \+ kẹp lợi\)/); assert.match(q, /Ốp tường – tổng/);
  assert.doesNotMatch(q, /kb-qw/); assert.doesNotMatch(q, /sau khoét/);
  const x = n => +n, vb = /viewBox="([-\d. ]+)"/.exec(svg)[1].split(' ').map(Number), tb = /<rect x="(-?\d+)" y="-?\d+" width="(\d+)" height="\d+" class="kb-qtb"/.exec(q);
  assert.ok(x(tb[1]) + x(tb[2]) <= vb[0] + vb[2], 'bảng nằm trong khung vẽ');
});

test('Tay nắm sò: thay tay nắm thanh, chỗ dùng núm vẫn là núm, 2D cùng kiểu, link giữ, audit sạch', () => {
  for (const f of [K.sample, K.sampleL, K.sampleU]) {
    const st = mk(f, s => { s.opt = {...(s.opt || {}), tn: 1}; }), H = K.model(st).filter(b => /^Tay nắm$/.test(b.n));
    assert.ok(H.some(b => b.hk === 'cup') && H.every(b => b.hk === 'cup' || b.hk === 'knob') && !H.some(b => b.hk === 'bar'), 'thanh -> sò, núm giữ');
    assert.deepEqual(K.audit(st), []);
    assert.equal(K.decode(K.encode(st)).opt.tn, 1);
    assert.equal(K.stats(st).cups, H.filter(b => b.hk === 'cup').length);
  }
  assert.equal(K.decode(K.encode(mk(K.sample))).opt.tn, 0, 'mặc định núm / thanh');
});

test('Vật lí: báo Lấn x mm và khe x mm', () => {
  const A = {n: 'A', k: 'body', x: [0, 18], y: [0, 700], z: [0, 560]}, B = {n: 'B', k: 'body', x: [15, 600], y: [0, 18], z: [0, 560]}, C = {n: 'C', k: 'body', x: [600, 618], y: [0, 700], z: [0, 560]};
  const r = GDC.physics([A, B, C]);
  assert.ok(r.some(m => /^Lấn 3 mm: A /.test(m)), r.join('\n'));
  const D = {n: 'D', k: 'body', x: [623, 641], y: [0, 700], z: [0, 560]};
  assert.ok(GDC.physics([A, B, C, D]).some(m => /^Ít liên kết: D .*\(0\) · khe 5 mm/.test(m)));
});

test('Đảo có khoang bo góc: đá đảo bo theo cung, không va chạm (R&D 06/12)', () => {
  for (const add of ['push', 'unshift']) {
    const st = K.normalize({...K.sampleU(), island: true}); st.walls[3].lo[add]({t: 'bo', w: 300});
    const s = K.normalize(st), M = K.model(s), da = M.filter(b => b.w === 3 && b.n === 'Đá');
    assert.ok(da.some(b => b.pl && b.pl.length > 8), 'đá đảo là đa giác có cung');
    assert.deepEqual(K.audit(s).filter(x => /t4/.test(x)), []);
  }
});

test('Đảo 2 mặt: tủ mặt sau quay lưng vào sống đảo, đá 2 dãy gặp nhau ở sống, giữ qua link (R&D 06/12)', () => {
  const st = K.normalize({...K.sampleU(), island: true}); st.walls[4].lo = [{t: 'canh', w: 600}, {t: 'nk', w: 600}, {t: 'canh', w: 600}];
  const s = K.normalize(st), M = K.model(s), f = M.filter(b => b.w === 3 && b.n === 'Đá'), r = M.filter(b => b.w === 4 && b.n === 'Đá');
  assert.ok(K.act(s).includes(4) && f.length && r.length, 'có dãy mặt sau + đá');
  assert.equal(Math.max(...f.map(b => b.z[1])), Math.min(...r.map(b => b.z[0])), 'đá 2 dãy gặp nhau ở sống đảo (không đua 300)');
  assert.ok(M.filter(b => b.w === 4 && b.k === 'front').every(b => b.z[0] > f[0].z[1]), 'cánh mặt sau quay ra phía ngược lại');
  assert.deepEqual(K.audit(s), []);
  assert.deepEqual(K.decode(K.encode(s)).walls[4].lo.map(x => x.t), ['canh', 'nk', 'canh'], 'giữ qua link');
  assert.ok(!/NaN|undefined/.test(K.drawSvg(s, null, true)) && K.drawSvg(s, null, true).includes('MẶT ĐỨNG ĐẢO – MẶT SAU'));
  const one = K.normalize({...K.sampleU(), island: true});
  assert.ok(!K.act(one).includes(4) && K.model(one).some(b => b.w === 3 && b.n === 'Đá' && b.v[0] === -300), 'đảo 1 mặt: giữ đua 300 phía ghế');
});

test('Bản lề: phía ngược tay nắm, số cái theo cao cánh, loại theo phủ / lọt, có trong thống kê + 2D (R&D 06/12)', () => {
  const st = K.normalize(K.sampleL()), M = K.model(st), H = M.filter(b => b.n === 'Bản lề');
  for (const s of M.syms.filter(s => s.kind === 'swing')) {
    const hs = H.filter(b => b.w === s.w && String(b.m) === String(s.m) && b.y[0] >= s.y[0] && b.y[1] <= s.y[1] && b.u[0] >= s.u[0] && b.u[1] <= s.u[1]), hz = s.y[1] - s.y[0];
    if (!hs.length) continue;
    assert.equal(hs.length, hz <= 900 ? 2 : hz <= 1600 ? 3 : hz <= 2100 ? 4 : 5, 'số bản lề theo cao cánh');
    assert.ok(hs.every(b => s.side === 'l' ? b.u[1] > s.u[1] - 50 : b.u[0] < s.u[0] + 50), 'bản lề phía ngược tay nắm');
  }
  assert.ok(H.length > 10 && K.stats(st, M).hinges['thẳng'] === H.length);
  assert.ok(K.stats(K.normalize({...K.sampleL(), opt: {lot: true}})).hinges['cong lớn'] > 0, 'lọt: bản lề cong lớn');
  assert.match(K.statsHtml(st), /Bản lề giảm chấn thẳng/);
  assert.ok(K.drawSvg(st, null, true).includes('class="kb-hinge"'));
});

test('Chỉnh tay từng tấm: dời mép, ẩn, thêm tấm – áp vào model, giữ qua link, kiểm va chạm (R&D 06/12)', () => {
  const st = K.normalize(K.sampleL()), b0 = K.model(st).find(b => b.m && b.k === 'front' && b.ek), [wi, r, i] = b0.m, it = st.walls[wi][r][i];
  it.ed = {[b0.ek]: {y: [0, 50]}, '+1': {n: 'Tấm thêm', k: 'body', u: [100, 300], v: [0, 18], y: [200, 600]}};
  const s = K.decode(K.encode(K.normalize(st))), M = K.model(s), b1 = M.find(b => String(b.m) === String(b0.m) && b.ek === b0.ek);
  assert.equal(b1.y[1], b0.y[1] + 50, 'mép trên nâng 50'); assert.ok(b1.ed);
  assert.ok(M.some(b => b.ek === '+1' && b.u[1] - b.u[0] === 200), 'tấm thêm có trong model, giữ qua link');
  s.walls[wi][r][i].ed = {[b0.ek]: {x: 1}};
  assert.ok(!K.model(s).some(b => String(b.m) === String(b0.m) && b.ek === b0.ek), 'ẩn tấm');
  assert.deepEqual(K.normalize({...K.sampleL(), walls: [{lo: [{t: 'canh', w: 600, ed: {a: {u: [1e9, 'x']}}}]}]}).walls[0].lo[0].ed, undefined, 'bỏ số rác');
});

test('Tủ lạnh giáp tường: chỉ 1 hồi (không chập 36), thùng kho trên chạm hồi đó, nẹp + hồi sát trần; đứng độc lập giữ hồi (R&D 06/12)', () => {
  const H = e => { const s = K.sampleL(); s.ends = e; const st = K.normalize(s); return [st, K.model(st).filter(b => b.m && b.m[0] === 1 && b.m[2] === 0)]; };
  const [st, M] = H([0, 3, 0]), hoi = M.filter(b => b.n === 'Hồi');
  assert.equal(hoi.length, 1); assert.deepEqual(hoi[0].u, [-18, 0]);
  assert.equal(Math.min(...M.filter(b => b.n === 'Nóc' || b.n === 'Đợt trên tủ lạnh').map(b => b.u[0])), 0, 'thùng kho trên chạm hồi');
  assert.ok(M.filter(b => /^(Hồi|Nẹp giáp tường)$/.test(b.n)).every(b => b.y[1] === st.ceil), 'sát trần'); assert.deepEqual(K.audit(st), []);
  assert.deepEqual(H([0, 0, 0])[1].filter(b => b.n === 'Hồi').map(b => b.u), [[0, 18]], 'đứng độc lập: giữ hồi của tủ');
});

test('Mã tấm cố định theo vị trí + chữ ký kiểu tủ: đổi kiểu tủ thì chỉnh tay tạm tắt, không rơi sang tấm khác (R&D 06/12)', () => {
  const st = K.normalize(K.sampleL()), i = st.walls[0].lo.findIndex(x => x.t === 'nk'), m = [0, 'lo', i];
  const D = s => K.model(s).filter(b => String(b.m) === String(m) && b.n === 'Mặt ngăn kéo').sort((p, q) => p.y[0] - q.y[0]);
  assert.deepEqual(D(st).map(b => b.ek), D(st).map((_, j) => 'Mặt ngăn kéo#' + j), 'thứ tự từ dưới lên');
  const y0 = D(st)[0].y[1];
  st.walls[0].lo[i].ed = {'Mặt ngăn kéo#0': {y: [0, 30]}, _s: 'nk'};
  const s1 = K.decode(K.encode(K.normalize(st)));
  assert.equal(D(s1)[0].y[1] - y0, 30, 'áp đúng tấm dưới cùng, giữ qua link');
  s1.walls[0].lo[i].t = 'canh';
  assert.ok(!K.model(s1).some(b => b.ed), 'đổi kiểu tủ: chỉnh tay tạm tắt');
});

test('Ray ngăn kéo: dài chuẩn bội 50 = sâu thùng ngăn kéo, thống kê theo bộ (R&D 06/12)', () => {
  const st = K.normalize(K.sampleL()), M = K.model(st), R = M.filter(b => b.n === 'Ray bi');
  assert.ok(R.length && R.every(b => b.rl % 50 === 0 && Math.round(b.v[1] - b.v[0]) === b.rl), 'ray = sâu thùng, bội 50');
  const S = K.stats(st); assert.equal(Object.values(S.rails).reduce((a, b) => a + b, 0), R.length / 2);
  assert.match(K.statsHtml(st), /Ray bi giảm chấn dài \d+/);
});

test('Bảng trong bản vẽ: đá – ốp · phụ kiện (mã tự ghi, giữ qua link) · thiết bị (khoang, thiếu mã bôi đỏ); copy Excel (R&D 06/12)', () => {
  const st = K.normalize({...K.sampleL(), pk: {'Bản lề giảm chấn thẳng': 'Hafele 311.01.500'}});
  const [da, pk, tb] = K.qTables(st);
  assert.deepEqual([da.id, pk.id, tb.id], ['da', 'pk', 'tb']);
  assert.equal(pk.r.find(r => r.pk === 'Bản lề giảm chấn thẳng').c[2], 'Hafele 311.01.500');
  assert.equal(K.decode(K.encode(st)).pk['Bản lề giảm chấn thẳng'], 'Hafele 311.01.500', 'mã giữ qua link');
  const fr = tb.r.find(r => r.c[0] === 'Tủ lạnh'); assert.ok(fr.red && /^\d+ × \d+ × \d+$/.test(fr.c[2]), 'tủ lạnh: khoang R × C × S, chưa mã = đỏ');
  assert.ok(tb.r.some(r => r.c[0] === 'Bếp') && tb.r.some(r => r.c[0] === 'Chậu rửa'));
  assert.equal(K.tsv(pk).split('\n')[0], 'Phụ kiện\tSố lượng\tMã (bấm để ghi)');
  const svg = K.drawSvg(st, null, true); assert.ok(svg.includes('data-qcopy="tb"') && svg.includes('class="kb-qred"') && !/NaN|undefined/.test(svg));
});

test('máy rửa bát 600 × 600: có máy thì mặt cánh tủ dưới 600 bằng mặt máy, đá đua 20 -> 620; không máy giữ 582 / 600', () => {
  const no = mk(K.sampleL), Mn = K.model(no);
  assert.ok(Mn.filter(b => b.k === 'front' && b.m?.[1] === 'lo' && b.y[1] < 900).every(b => b.v[1] === 582));
  assert.ok(Mn.filter(b => b.n === 'Đá').every(b => b.v[1] === 600));
  const st = mk(K.sampleL, s => { s.walls[0].lo.splice(1, 0, {t: 'mrb', w: 600}); s.walls[0].lo.pop(); }), M = K.model(st);
  const mi = st.walls[0].lo.findIndex(x => x.t === 'mrb'), mine = M.filter(b => String(b.m) === String([0, 'lo', mi]));
  const mrb = mine.find(b => b.k === 'app' && b.n === 'MRB'), face = mine.find(b => b.n === 'Mặt máy');
  assert.deepEqual([mrb.u[1] - mrb.u[0], face.v[1] - mrb.v[0]], [600, 600], 'máy rộng 600, sâu 600 gồm mặt máy');
  assert.ok(M.filter(b => b.k === 'front' && b.m?.[1] === 'lo' && b.y[1] < 900).every(b => b.v[1] === 600), 'mọi mặt cánh tủ dưới = 600');
  assert.ok(M.filter(b => b.n === 'Đá' && !b.pl).every(b => b.v[1] === 620), 'đá 620');
  assert.deepEqual(K.audit(st), []);
});
