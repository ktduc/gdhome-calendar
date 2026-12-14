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
  const G = require('../khoang.js');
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
  const G = require('../khoang.js');
  const P = r => r.map(p => ({n: p.n, k: p.k, loai: p.loai, mo: p.mo, w: {min: p.p.slice(0, 3), max: p.p.slice(3)}}));
  const cao = P(K.plan([0, 0, 0, 1200, 600, 2700], {t: 'cao'}).parts), k = G.find(cao)[0];
  const d = G.fill(k, cao, {t: 'dot', n: 3});
  assert.equal(d.parts.length, 3); assert.equal(d.del, null);
  assert.equal(G.find(cao.concat(P(d.parts))).length, 5);   // thân chia 4 + kho
  const thap = P(K.plan([0, 0, 0, 900, 600, 850], {t: 'thap'}).parts), kt = G.find(thap)[0];
  const n = G.fill(kt, thap, {t: 'nk', n: 3, thay: true});
  assert.equal(n.parts.filter(p => p.loai === 'mat_nk').length, 3);
  assert.ok(n.del);   // thay cánh bằng mặt ngăn kéo
  for (const p of n.parts.filter(p => p.k !== 'front' && p.loai !== 'tay_nam')) assert.ok(p.p[0] >= kt.x[0] - .1 && p.p[3] <= kt.x[1] + .1 && p.p[1] >= kt.y[0] && p.p[4] <= kt.y[1] + .1, p.n + ' ra ngoài khoang');
  assert.ok(G.fill(kt, thap, {t: 'nk', n: 6}).err);   // 6 ngăn trong ~ 700 < 130 mỗi ngăn
  // sau cánh mở: giữ cánh, thùng phụ 2 bên, mặt ngăn kéo lùi 70 so với mặt cánh; ray theo cỡ thị trường
  const tr = G.fill(kt, thap, {t: 'nk', n: 2});
  assert.equal(tr.mode, 'trong'); assert.equal(tr.del, null);
  // phía bản lề (2 cánh: bản lề 2 bên): tấm chặn rộng 45 lùi 90 sau mép hồi (cánh phủ) + hồi phụ 18 phía sau; ray bắt vào hồi phụ
  const door = Math.min(...thap.filter(p => p.k === 'front').map(p => p.w.min[1])), hoiF = door + 18;
  const ch = tr.parts.filter(p => p.n === 'Tấm chặn bản lề'), hp = tr.parts.filter(p => p.n === 'Hồi phụ ngăn kéo');
  assert.equal(ch.length, 2); assert.equal(hp.length, 2);
  for (const c of ch) { assert.equal(c.p[3] - c.p[0], 45); assert.equal(c.p[1] - hoiF, 90); }
  assert.equal(Math.min(...tr.parts.filter(p => p.loai === 'ray').map(p => p.p[0])), kt.x[0] + 45);
  // 1 cánh: chỉ phía có bản lề; cánh lọt: lùi 110
  const mot = P(K.plan([0, 0, 0, 450, 600, 850], {t: 'thap'}).parts), t1 = G.fill(G.find(mot)[0], mot, {t: 'nk', n: 2});
  assert.equal(t1.parts.filter(p => p.n === 'Tấm chặn bản lề').length, 1);
  const lot = P(K.plan([0, 0, 0, 900, 600, 850], {t: 'thap', lot: true}).parts), tl = G.fill(G.find(lot)[0], lot, {t: 'nk', n: 2});
  const dl = Math.min(...lot.filter(p => p.k === 'front').map(p => p.w.min[1]));
  assert.ok(tl.parts.filter(p => p.n === 'Tấm chặn bản lề').every(c => c.p[1] - dl === 110), 'cánh lọt lùi 110');
  assert.equal(tr.parts.find(p => p.loai === 'mat_nk').p[1] - door, 70);
  assert.equal(tr.parts.filter(p => p.loai === 'tay_nam').length, 2);   // mỗi ngăn kéo 1 tay nắm
  assert.ok([200, 250, 300, 350, 400, 450, 500, 550, 600].includes(tr.rl));
  // kho tủ cao (trên 1300): không đặt ngăn kéo
  const kc = G.find(cao);
  assert.ok(G.fill(kc[1], cao, {t: 'nk', n: 1}).err);
  // ray ngắn + rộng: bôi đỏ
  const nong = [{n: 'HT', loai: 'hoi', w: {min: [0, 0, 0], max: [18, 300, 800]}}, {n: 'HP', loai: 'hoi', w: {min: [782, 0, 0], max: [800, 300, 800]}}, {n: 'Đáy', loai: 'day', w: {min: [18, 0, 0], max: [782, 300, 18]}}, {n: 'Nóc', loai: 'noc', w: {min: [18, 0, 782], max: [782, 300, 800]}}];
  const rn = G.fill(G.find(nong)[0], nong, {t: 'nk', n: 2});
  assert.ok(rn.red && rn.parts.some(p => p.warn));
  // đợt khít 2 hồi
  assert.deepEqual([d.parts[0].p[0], d.parts[0].p[3]], k.x);
});

test('khoi.js: hậu 6 lùi 10, chân lùi 18 sau cánh, nẹp trương 50, lọt hồi cánh phủ nóc, bo góc, khe móc gộp 1 cánh vát', () => {
  const P = (env, c, o) => K.plan(env, c, o).parts, f = (L, n) => L.filter(p => p.n === n);
  const c = P([0, 0, 0, 1200, 600, 2700], {t: 'cao'});
  const hau = f(c, 'Hậu')[0];
  assert.deepEqual([hau.p[4] - hau.p[1], 600 - hau.p[4]], [6, 10]);
  const cmin = Math.min(...c.filter(p => p.k === 'front').map(p => p.p[1]));
  assert.equal(f(c, 'Chân')[0].p[1] - cmin, 18);
  const tl = f(c, 'Thanh liên kết trương')[0]; assert.equal(tl.p[4] - tl.p[1], 50);
  const l = P([0, 0, 0, 1200, 600, 2700], {t: 'cao', lot: true}), noc = f(l, 'Nóc')[0], top = Math.max(...f(l, 'Cánh').map(p => p.p[5]));
  assert.ok(top >= noc.p[5] - 2 && noc.p[1] >= 18, 'cánh lọt phủ nóc, nóc sau lưng cánh');
  const bo = P([0, 0, 0, 1200, 600, 850], {t: 'thap', bo: 'r', bor: 300});
  assert.ok(bo.some(p => p.pl && /bo/.test(p.n)));
  assert.ok(Math.max(...f(bo, 'Hồi phải').map(p => p.p[3])) <= 900.5);   // thân thụt R
  const k = P([0, 0, 0, 900, 600, 850], {t: 'thap', khe: true});
  assert.equal(f(k, 'Cánh').length, 2);   // 2 cánh, không tách lớp
  for (const d of f(k, 'Cánh')) { assert.equal(d.p[4] - d.p[1], 18); assert.deepEqual(d.cf, ['t']); }
  const tr = K.plan([0, 0, 0, 1200, 350, 600], {t: 'treo', khe: true}, {zw: 1500});
  assert.ok(tr.parts.filter(p => p.cf).every(p => p.cf.includes('b')));   // tủ trên: vát mép dưới
  assert.match(K.plan([0, 0, 0, 900, 600, 1100], {t: 'thap'}).warns[0], /> 1000/);
});

test('khoi.js: chân phủ (hồi khấu), bo 2 bên R100 khối bao trùng cung, cảnh báo sâu; thùng ngăn kéo ≤ 350', () => {
  const r = K.plan([0, 0, 0, 1200, 600, 850], {t: 'thap', bo: 'lr', cp: true});
  assert.deepEqual(r.warns, []);
  const hb = r.parts.filter(p => p.n === 'Hồi bo'); assert.equal(hb.length, 2);
  assert.equal(hb[0].p[3] - hb[0].p[0], 100);   // R mặc định 100
  const key = q => q.join();
  assert.ok(hb[0].pl.filter(q => r.bao.some(b => key(b) === key(q))).length >= 25);   // khối bao trùng đoạn cung
  const ht = r.parts.find(p => p.n === 'Hồi trái'), ch = r.parts.find(p => p.n === 'Chân');
  assert.ok(ht.pf && ht.p[2] === 0); assert.equal(ch.p[3] - ch.p[0], 1000);   // chân phủ hết rộng thân
  assert.match(K.plan([0, 0, 0, 900, 650, 850], {t: 'thap'}).warns[0], /> 600/);
  assert.match(K.plan([0, 0, 0, 900, 300, 850], {t: 'thap'}).warns[0], /< 350/);
  const G = require('../khoang.js');
  const P = L => L.map(p => ({n: p.n, k: p.k, loai: p.loai, w: {min: p.p.slice(0, 3), max: p.p.slice(3)}}));
  const t = P(K.plan([0, 0, 0, 900, 600, 850], {t: 'thap'}).parts), n = G.fill(G.find(t)[0], t, {t: 'nk', n: 1});
  for (const p of n.parts.filter(p => p.n === 'Hồi ngăn kéo')) assert.ok(p.p[5] - p.p[2] <= 350);
});
test('khoang.js: ngăn kéo khe móc – mặt hụt 20 vát, không tay nắm, nẹp chặn sau khe; soát kín, không lấn', () => {
  const G = require('../khoang.js'), Q = require('../sketchup/gd_tu/su-soat.js');
  const P = r => r.map(p => ({n: p.n, k: p.k, loai: p.loai, cab: 0, w: {min: p.p.slice(0, 3), max: p.p.slice(3)}}));
  const ov = (a, b) => [0, 1, 2].every(j => Math.min(a.w.max[j], b.w.max[j]) - Math.max(a.w.min[j], b.w.min[j]) > .5);
  for (const thay of [false, true]) for (const n of [1, 2, 3]) {
    const pl = P(K.plan([0, 0, 0, 900, 600, 850], {t: 'thap', khe: true}).parts), k = G.find(pl)[0];
    const r = G.fill(k, pl, {t: 'nk', n, thay, khe: true});
    assert.ok(!r.err, r.err);
    const f = r.parts.filter(p => p.loai === 'mat_nk');
    assert.equal(f.length, n); assert.ok(f.every(p => p.cf && p.cf[0] === 't'));
    assert.ok(!r.parts.some(p => p.loai === 'tay_nam'));
    const keep = r.del ? pl.filter(p => !(['canh_mo', 'ban_le', 'tay_nam'].includes(p.loai) && (p.w.min[0] + p.w.max[0]) / 2 > r.del[0] && (p.w.min[0] + p.w.max[0]) / 2 < r.del[1])) : pl;
    const all = keep.concat(P(r.parts)).map((p, i) => ({...p, i}));
    if (thay) assert.deepEqual(Q.gaps(all), [], 'hở n=' + n);
    if (thay) assert.equal(Math.max(...f.map(p => p.p[5])), Math.max(...pl.filter(p => p.loai === 'canh_mo').map(p => p.w.max[2])), 'ngăn trên cùng giữ mép cánh cũ');
    if (!thay) assert.ok(!r.parts.some(p => /Nẹp chặn/.test(p.n)), 'trong cánh: không nẹp chặn');
    const add = P(r.parts).filter(p => p.k !== 'acc');
    for (const a of add) for (const b of keep.filter(p => p.k !== 'acc')) assert.ok(!ov(a, b), a.n + ' lấn ' + b.n + ' n=' + n + ' thay=' + thay);
  }
});
test('GD Soát hở: tủ dựng chuẩn kín; bỏ cánh / bỏ nẹp chặn khe thì báo hở mặt trước', () => {
  const Q = require('../sketchup/gd_tu/su-soat.js');
  const mk = (e, c) => K.plan(e, c).parts.map((p, i) => ({i, n: p.n, k: p.k, loai: p.loai, cab: 0, w: {min: p.p.slice(0, 3), max: p.p.slice(3)}}));
  for (const t of ['thap', 'cao', 'treo']) for (const c of [{}, {khe: true}, {lot: true}, {lot: true, khe: true}, {nk: 3}, {bo: 'lr', cp: true}]) {
    assert.deepEqual(Q.gaps(mk([0, 0, 0, 1200, t === 'treo' ? 350 : 600, t === 'cao' ? 2700 : t === 'treo' ? 700 : 850], {t, ...c})), [], t + JSON.stringify(c));
  }
  const nk = mk([0, 0, 0, 900, 600, 850], {t: 'thap', khe: true, nk: 3}).filter(p => !/Nẹp chặn/.test(p.n));
  assert.equal(Q.gaps(nk).filter(g => /trước: 864 × 20/.test(g.msg)).length, 3);
  assert.match(Q.gaps(mk([0, 0, 0, 900, 600, 850], {t: 'thap'}).filter(p => p.k !== 'front'))[0].msg, /Hở mặt trước: 864 × 734/);
});
test('GD Khối: mặt cánh 7 kiểu (1 cánh nhiều mảnh), ngăn kéo lộ dưới tủ áo, sát tường có nẹp bù, áo ngoài; soát sạch', () => {
  const Q = require('../sketchup/gd_tu/su-soat.js');
  const flat = r => r.parts.flatMap(p => p.sub ? p.sub.map(q => ({...q, k: 'front', loai: p.loai})) : [p]).map((p, i) => ({i, n: p.n, k: p.k, loai: p.loai, cab: 0, w: {min: p.p.slice(0, 3), max: p.p.slice(3)}}));
  for (const hs of ['', 0, 1, 2, 3, 4, 5, 6]) for (const t of ['cao', 'thap']) {
    const r = K.plan([0, 0, 0, 1200, 600, t === 'cao' ? 2700 : 850], {t, hs, lo: t === 'cao' ? 2 : 0, tg: 'l'});
    const d = r.parts.filter(p => p.loai === 'canh_mo');
    assert.ok(d.length >= 2 && d.every(p => p.mo), t + hs);   // mỗi cánh 1 khối có chiều mở
    if (hs !== '') assert.ok(d.every(p => p.sub && p.sub.length >= 2), 'nhiều mảnh ' + hs);
    assert.deepEqual(Q.gaps(flat(r)), [], 'hở ' + t + hs);
  }
  const r = K.plan([0, 0, 0, 1200, 600, 2700], {t: 'cao', lo: 2, loh: 220, tg: 'l', tgn: 60});
  const nk = r.parts.filter(p => p.loai === 'mat_nk'), cn = r.parts.filter(p => p.loai === 'canh_mo');
  assert.equal(nk.length, 2); assert.ok(nk.every(p => p.p[1] === cn[0].p[1]));   // mặt ngăn kéo bằng mặt cánh
  assert.ok(cn.every(p => p.p[2] >= Math.max(...nk.map(q => q.p[5])) - .5));   // cánh bắt đầu trên ngăn kéo
  const nb = r.parts.find(p => p.n === 'Nẹp bù tường'); assert.deepEqual([nb.p[0], nb.p[3]], [0, 60]); assert.equal(nb.ao, 1);
  assert.ok(!r.parts.find(p => p.n === 'Hồi trái').ao && r.parts.find(p => p.n === 'Hồi phải').ao);   // hồi sát tường không phải áo ngoài
});
test('GD CAD: mặt cắt 2-2 không nằm dọc trong hồi giữa', () => {
  globalThis.GDCabinet = require('../tu-core.js');
  const G = require('../sketchup/gd_tu/cad.js');
  const r = K.plan([0, 0, 0, 1200, 600, 850], {t: 'thap'}), P = r.parts.map(p => ({n: p.n, k: p.k, loai: p.loai, cab: 'T', w: {min: p.p.slice(0, 3), max: p.p.slice(3)}}));
  P.push({n: 'Chia hồi', k: 'body', loai: 'chia_hoi', cab: 'T', w: {min: [591, 18, 98], max: [609, 590, 832]}});
  const x = G.free(P.map(G.blk), 'x', 600);
  assert.ok(x < 591 - 20 || x > 609 + 20, 'cắt ' + x);
  assert.equal(G.free(P.map(G.blk), 'x', 300), 300);   // giữa khoang trống: giữ nguyên
});
test('GD Khối: tủ góc chữ L trái / phải (cao, thấp, treo, khe móc) – khối bao chữ L, cánh tay bên quay mặt x, soát sạch', () => {
  const Q = require('../sketchup/gd_tu/su-soat.js');
  for (const t of ['cao', 'thap', 'treo']) for (const goc of ['l', 'r']) for (const khe of [false, true]) {
    const r = K.plan([0, 0, 0, 1300, 1300, t === 'cao' ? 2700 : t === 'thap' ? 850 : 700], {t, goc, khe});
    const L = r.parts.map((p, i) => ({i, n: p.n, k: p.k, loai: p.loai, cab: 0, w: {min: p.p.slice(0, 3), max: p.p.slice(3)}}));
    assert.deepEqual(Q.check(L).warns || Q.check(L), [], t + goc + khe);
    assert.deepEqual(Q.gaps(L), [], 'hở ' + t + goc + khe);
    assert.equal(r.bao.length, 6);
    const d = r.parts.filter(p => p.loai === 'canh_mo');
    assert.ok(d.every(p => p.mo && p.ra));
    assert.ok(d.some(p => p.ra[0] === (goc === 'l' ? 1 : -1)));   // tay bên: mặt cánh quay vào lòng phòng theo x
  }
});
test('GD Khối: bếp từ link web – mỗi module 1 nhóm, đá khoét lỗ, soát sạch', () => {
  globalThis.GDKitchen = require('../tu-bep.js');
  const Q = require('../sketchup/gd_tu/su-soat.js');
  for (const smp of ['sample', 'sampleL', 'sampleU']) {
    const r = K.bep('https://gdhome-calendar.onrender.com/tu-bep#p=' + GDKitchen.encode(GDKitchen[smp]()));
    assert.ok(!r.err && r.mods.length > 5);
    const L = r.mods.flatMap((m, c) => m.parts.map(p => ({...p, cab: c}))).map((p, i) => ({i, n: p.n, k: p.k, loai: p.loai, cab: p.cab, w: {min: p.p.slice(0, 3), max: p.p.slice(3)}}));
    assert.deepEqual(Q.check(L).warns || Q.check(L), [], smp);
    assert.ok(r.mods.some(m => m.parts.some(p => p.ho)));
  }
  assert.ok(K.bep('rác').err);
});
test('GD Khối: bếp từ link – vật liệu theo link, lợi đá vát 45°, tay nắm có hướng (component)', () => {
  globalThis.GDKitchen = require('../tu-bep.js');
  const st = GDKitchen.normalize(GDKitchen.sample());
  st.mat = {lb: {n: 'Gỗ sồi', h: '#c8a07a'}, st: {n: 'Đá trắng', h: '#eeeeee'}};
  assert.equal(GDKitchen.decode(GDKitchen.encode(st)).mat.lb.n, 'Gỗ sồi', 'vật liệu đi theo link');
  const r = K.bep('#p=' + GDKitchen.encode(st)), P = r.mods.flatMap(m => m.parts);
  assert.deepEqual(r.mats.ub, {n: 'Gỗ sồi', h: '#c8a07a'}, 'thùng trên trống thì theo dưới');
  assert.ok(P.some(p => p.mt === 'lb') && P.some(p => p.mt === 'st'));
  const l = P.find(p => p.n === 'Kẹp lợi' && (p.pf || p.pv)), d = P.find(p => p.vat);
  assert.ok(l && d, 'có lợi vát + đá vát');
  const S = l.pf || l.pv, [o, zb] = S[0], [, zt] = S[1], [i, zi] = S[2];
  assert.equal(zt, d.p[5]); assert.equal(Math.abs(o - i), zt - zi, '45°'); assert.equal(zi, d.p[2], 'đường vát chạm đáy đá');
  assert.ok(zb < zi);
  for (const h of P.filter(p => p.hk)) assert.ok(Array.isArray(h.ra) && ['bar', 'knob', 'cup'].includes(h.hk));
});
test('GD Khối: bếp cánh pano phẳng – khung cánh tường 2 / 3 / đảo nằm trong cánh, mặt trước đúng phía', () => {
  globalThis.GDKitchen = require('../tu-bep.js');
  for (const smp of ['sampleU', 'sampleL']) {
    const st = GDKitchen.normalize(GDKitchen[smp]()); st.opt.pano = true; st.opt.hs = 5; st.island = true;
    const r = K.bep('#p=' + GDKitchen.encode(GDKitchen.normalize(st))), F = r.mods.flatMap(m => m.parts).filter(p => p.sub);
    assert.ok(F.length > 4);
    for (const d of F) for (const q of d.sub) assert.ok([0, 1, 2].every(i => q.p[i] >= d.p[i] - .5 && q.p[i + 3] <= d.p[i + 3] + .5), smp + ' ' + d.n + ' mảnh ra ngoài cánh');
  }
});
test('Tủ module như web: khối hộp -> tủ khít khối bao, phương án web -> nhóm theo module', () => {
  for (const [W, D, H, E, cfg] of [[1200, 600, 850, 0], [800, 350, 700, 1450], [1000, 600, 2400, 0], [1200, 600, 850, 0, {t: 'thap', bo: 'l', bor: 300}]]) {
    const r = K.mod(K.start(W, D, H, E, cfg)), P = r.mods.flatMap(m => m.parts).filter(p => p.k !== 'acc' && p.k !== 'app').map(p => p.p);
    const bb = [0, 1, 2].map(i => Math.min(...P.map(p => p[i]))).concat([3, 4, 5].map(i => Math.max(...P.map(p => p[i])))).map(Math.round);
    assert.deepEqual(bb, [0, -D, E, W, 0, E + H], W + '×' + D + '×' + H);
  }
  const T = require('../tu-mod.js'), r = K.mod(T.encode(T.normalize(T.sample())));
  assert.ok(!r.err && r.mods.length > 1 && r.mods.every(m => m.name && m.parts.length));
  assert.ok(K.mod('rác').err);
});
test('cad.js: bộ HSKT – tủ xoay quay về mặt trước, nhiều tủ có tờ mặt bằng ký hiệu T01…, ghi chú vật liệu', () => {
  globalThis.GDCabinet = require('../tu-core.js');
  const G = require('../sketchup/gd_tu/cad.js');
  const r = K.plan([0, 0, 0, 900, 600, 850], {t: 'thap', nk: 0});
  const P = r.parts.map((p, i) => ({i, n: p.n, k: p.k, loai: p.loai, mo: p.mo, mat: p.k === 'front' ? 'An Cường 101' : 'MDF trắng', cab: 0, w: {min: p.p.slice(0, 3), max: p.p.slice(3)}}));
  // cùng tủ xoay 90° (mặt trước quay -X) dời sang chỗ khác
  const Q = P.map(p => ({...p, w: {min: [3000 + p.w.min[1], -p.w.max[0], p.w.min[2]], max: [3000 + p.w.max[1], -p.w.min[0], p.w.max[2]]}}));
  assert.equal(G.facing(P), '-y');
  assert.equal(G.facing(Q), '-x');
  const a = G.svg(P, 'A'), b = G.svg(G.face(Q), 'B'), sym = s => (s.match(/class="kb-sym"/g) || []).length;
  assert.equal(b.s, a.s);
  assert.equal(sym(b.svg), sym(a.svg));
  assert.match(a.svg, /VẬT LIỆU – Thùng: MDF trắng · Cánh: An Cường 101/);
  const bk = G.book([{name: 'Tủ A', panels: P}, {name: 'Tủ B', panels: Q}]);
  assert.deepEqual(bk.miss, []);
  assert.equal(bk.sheets.length, 3);
  assert.equal(bk.sheets[0].title, 'MẶT BẰNG BỐ TRÍ TỦ');
  assert.match(bk.sheets[0].svg, />T01<[\s\S]*>T02</);
  assert.equal(bk.sheets[2].title, 'T02 – CHI TIẾT Tủ B');
  // bếp: 2 module cùng dãy -> 1 tờ dãy + 2 tờ module; nhóm "Chung" bỏ
  const P2 = P.map(p => ({...p, w: {min: [p.w.min[0] + 900, ...p.w.min.slice(1)], max: [p.w.max[0] + 900, ...p.w.max.slice(1)]}}));
  const bp = G.book([{name: 'Bếp', mods: [{name: 'Tủ chậu', panels: P}, {name: 'Tủ bếp', panels: P2}, {name: 'Chung (đá, ốp, LED)', panels: [P[0]]}]}]);
  assert.deepEqual(bp.sheets.map(r => r.title), ['MẶT BẰNG BỐ TRÍ TỦ', 'MẶT ĐỨNG DÃY 1 – Bếp (T01, T02)', 'T01 – CHI TIẾT Tủ chậu', 'T02 – CHI TIẾT Tủ bếp']);
});
