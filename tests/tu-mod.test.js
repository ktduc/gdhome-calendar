const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../tu-mod'), M = T;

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
  assert.equal(M.filter(b => b.n === 'Thanh liên kết trương').length, 1, 'thanh liên kết chạy liền qua 2 tủ cao');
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
  assert.equal(parts(tall, 'Bản lề').length, 2 * 4 + 2 * 2, 'cánh 2080 cao: 4 bản lề (≤ 2100, luật tủ bếp), cánh kho: 2');
  const S = T.stats(tall);
  assert.ok(S.P.every(p => p.s[0] <= 2400 && p.s[1] <= 1200));
  assert.ok(S.A.some(a => a[0] === 'Bản lề giảm chấn' && a[1] === '12 cái'));
  assert.ok(S.m2.b > 0 && S.m2.f > 0);
  assert.deepEqual(T.decode(T.encode(st)).opt, {gap: 2, tn: 0, khe: false, lot: false, pano: false, hs: 0}, 'núm cũ (tn 2) về thanh: cánh mở luôn núm như tủ bếp');
});

test('hình dạng như tủ bếp: U (tường 3 bắt đầu sau sâu tủ tường 1), song song, đảo; tường đầu dãy', () => {
  const U = T.normalize({shape: 'U', walls: [{len: 3000, mods: [{t: 'thap', w: 600}]}, {len: 2000}, {len: 2000, mods: [{t: 'thap', w: 600, d: 500}]}]});
  assert.equal(T.start(U, 2), 400 + 18, 'tường 3 chừa sâu tủ cuối tường 1 + cánh');
  const b3 = T.model(U).filter(b => b.m?.[0] === 2 && b.k === 'body');
  assert.ok(b3.every(b => b.x[1] <= 3000 + .5 && b.x[0] >= 3000 - 518 - .5), 'tủ tường 3 nằm sát tường phải');
  const own = T.normalize({...U, own: [0, 1]});
  assert.equal(T.limit(own, 0), 3000 - 518, 'T3 giữ góc: tường 1 dừng trước');
  const II = T.normalize({shape: 'II', aisle: 1000, walls: [{len: 3000, mods: [{t: 'thap', w: 600, d: 600}]}, {len: 3000, mods: [{t: 'thap', w: 600, d: 600}]}]});
  const z = T.model(II).filter(b => b.m?.[0] === 1 && b.n === 'Cánh').map(b => b.z[0]);
  assert.equal(Math.min(...z), 618 + 1000, 'mặt cánh dãy đối diện cách mặt cánh tường 1 đúng lối đi');
  const isl = T.normalize({shape: 'I', island: 1, aisle: 1200, walls: [{len: 4000}, {}, {}, {len: 1500, mods: [{t: 'thap', w: 1500, d: 600, da: 1}]}]});
  const st = T.model(isl).filter(b => b.n === 'Mặt đá');
  assert.equal(st.length, 1); assert.equal(st[0].x[0], 1250); assert.equal(st[0].z[1] - st[0].z[0], 600 + 18 + 20 + 300, 'đảo: đua 20 trước, 300 sau');
  const e = T.normalize({shape: 'I', ends: [3], walls: [{len: 2000}]});
  assert.equal(T.model(e).filter(b => b.n === 'Tường đầu').length, 2);
  assert.ok(T.drawSvg(U).startsWith('<svg') && T.drawSvg(II).startsWith('<svg') && T.drawSvg(isl).startsWith('<svg'));
});

test('mặt đá chia tấm ≤ 2400 / theo mạch tự đặt; ốp tường dừng dưới tủ treo', () => {
  const run = (o = {}) => T.normalize({shape: 'I', ceil: 2700, walls: [{len: 4000, mods: [{t: 'thap', w: 1500, da: 1}, {t: 'thap', w: 1500, da: 1}, {t: 'treo', w: 1000, e: 1500}]}], ...o});
  assert.equal(T.model(run()).filter(b => b.n === 'Mặt đá').length, 2, '3000 → 2 tấm');
  assert.deepEqual(T.model(run({jt: {ct: [[1000]]}})).filter(b => b.n === 'Mặt đá').map(b => b.x[1] - b.x[0]), [1000, 2000]);
  const sp = T.model(run({bs: {k: 1, h: 600}})).filter(b => b.k === 'splash');
  assert.ok(sp.length >= 1 && sp.every(b => b.y[0] === 870 && b.y[1] === 1470), 'ốp từ mặt đá 850 + 20 lên 600');
  assert.equal(T.model(run()).filter(b => b.n === 'Mặt trên' && b.m[1] < 2).length, 0, 'có đá: không mặt trên gỗ phủ');
});

test('cánh: lọt hồi nằm trong lòng, khe móc không tay nắm, huỳnh pano khung + lõi; tủ treo hàng trên', () => {
  const lot = one({t: 'thap', w: 600}, {opt: {lot: 1}}), d = parts(lot, 'Cánh')[0];
  assert.equal(d.x[0], 18); assert.equal(d.x[1], 582, 'lọt: khe 0 – mô hình hồ sơ, không tự thêm khe (08/12/2026)'); assert.equal(d.z[1], 400, 'mặt cánh bằng mặt thùng');
  const khe = one({t: 'thap', w: 600}, {opt: {khe: 1}});
  assert.equal(parts(khe, 'Tay nắm').length, 0); assert.equal(parts(khe, 'Cánh')[0].y[1], 850 - 18 - 20, 'hụt 20 dưới mặt trên');
  const pano = T.model(one({t: 'thap', w: 600}, {opt: {pano: 1, hs: 0}}));
  assert.equal(pano.filter(b => b.n === 'Cánh').length, 4); assert.equal(pano.filter(b => b.n === 'Cánh – lõi pano').length, 1);
  const mi = T.model(one({t: 'thap', w: 600}, {opt: {pano: 1, hs: 6}})).filter(b => b.fp);
  assert.equal(mi.length, 4, 'ghép chéo 45°: 4 mảnh đa giác (lõi chung)');
  assert.equal(T.rows(one({t: 'thap', w: 600}, {opt: {pano: 1}}))[0].dr, '1 × 600');
  assert.ok(T.model(one({t: 'treo'})).filter(b => b.k === 'body').every(b => b.up));
});

test('Luật cánh chung (lõi): cánh mở có hồi bắt bản lề, cánh kéo có thùng + 2 ray bắt hồi, khe móc có thanh che; mọi biến thể sạch', () => {
  const C = require('../tu-core'), B = require('../tu-bep'), N = o => T.model(T.normalize(o)), S = T.sample();
  const I = {shape: 'I', walls: [{len: 3000, mods: [{t: 'thap', w: 600, ins: [{t: 'nk', at: 3, h: 250}]}, {t: 'cao', w: 1500}, {t: 'thap', w: 900}]}]};
  for (const opt of [{}, {khe: 1}, {lot: 1}, {khe: 1, lot: 1}, {pano: 1, hs: 6}, {khe: 1, lot: 1, pano: 1, hs: 2}]) {
    for (const sh of ['I', 'L', 'U', 'II']) assert.deepEqual(C.physics(N({...S, shape: sh, opt})), [], sh + ' ' + JSON.stringify(opt));
    assert.deepEqual(C.physics(N({...I, opt})), [], 'ngăn kéo + 3 cánh ' + JSON.stringify(opt));
    for (const f of [B.sample, B.sampleU]) { const s = f(); assert.deepEqual(C.physics(B.model(B.normalize({...s, opt: {...s.opt, ...opt}}))), [], 'bếp ' + JSON.stringify(opt)); }
  }
  // 3 cánh: tủ module tự thêm chia hồi cho cánh giữa; tủ bếp chia số cánh chẵn
  const M = N(I);
  assert.equal(M.filter(b => b.n === 'Chia hồi' && String(b.m) === '0,1').length, 2, 'chia hồi tầng dưới + kho');
  const s = B.sample(); s.walls[0].lo.find(m => m.t === 'chau').w = 1200;
  assert.equal(B.model(B.normalize(s)).syms.filter(q => q.m && q.m[1] === 'lo' && q.m[2] === 1 && q.kind === 'swing').length, 2);
  // bỏ hồi / ray / nẹp che -> luật báo
  const drop = (L, re) => { const X = L.filter(b => !re.test(b.n)); X.syms = L.syms; return C.rules(X); };
  assert.ok(drop(M, /^(Hồi|Chia hồi)/).some(m => /không có hồi bắt bản lề/.test(m)));
  assert.ok(drop(M, /^Ray bi$/).some(m => /thiếu ray/.test(m)));
  assert.ok(drop(M, /ngăn kéo$/).some(m => /không có thùng ngăn kéo/.test(m)));
  const K = N({...I, opt: {khe: 1}});
  assert.ok(drop(K, /^(Nẹp chặn khe móc|Chia hồi)$/).some(m => /Khe móc không có thanh che/.test(m)));
});

test('Vật lí nhanh: quét trục cho kết quả như so từng cặp; mảnh thừa liền nhau bị báo', () => {
  const C = require('../tu-core'), b = (x0, x1, z0, z1, n = 'Đáy') => ({x: [x0, x1], y: [0, 18], z: [z0, z1], k: 'body', n, m: [0, 0]});
  const hits = []; C.sweep([b(0, 10, 0, 1), b(5, 20, 0, 1), b(30, 40, 0, 1), b(19, 31, 0, 1)], 0, (p, q) => hits.push(p.x[0] + '-' + q.x[0]));
  assert.deepEqual(hits.sort(), ['0-5', '19-30', '5-19'].sort());
  assert.ok(C.physics([b(0, 100, 0, 300), b(0, 100, 300, 500)]).some(m => /Mảnh thừa/.test(m)));
  assert.ok(!C.physics([b(0, 100, 0, 300), b(0, 90, 300, 500)]).some(m => /Mảnh thừa/.test(m)));
});

test('Đồng bộ cánh theo dãy, cánh theo cặp, cánh đứng không khe móc, trương liền có thanh liên kết, bo đứng riêng không NaN', () => {
  const C = require('../tu-core'), B = require('../tu-bep');
  assert.deepEqual(C.syncDoors([{w: 600}, {w: 1500}, {w: 900}]), [1, 3, 2]);
  assert.deepEqual([0, 1, 2, 3, 4].map(i => C.doorSide(i, 5)), ['r', 'l', 'r', 'l', 'r']);
  assert.deepEqual(C.hingeEdges(0, 1500, 3), [1000]);
  const M = T.model(T.normalize(T.sample())), w = M.syms.filter(s => s.kind === 'swing').map(s => s.u[1] - s.u[0]);
  assert.ok(Math.max(...w) - Math.min(...w) < 80, 'bề rộng cánh trong mẫu gần nhau: ' + w.map(Math.round));
  const tr = M.filter(b => b.n === 'Trương');
  assert.ok(tr.some(b => b.x[1] - b.x[0] > 1500), 'trương chạy liền qua hồi');
  const K = T.model(T.normalize({...T.sample(), opt: {khe: 1}}));
  assert.ok(!K.syms.some(s => s.box && s.box.y[1] - s.box.y[0] > 1200 && s.gaps.length), 'cánh đứng cao không khe móc');
  for (const f of [B.sample, B.sampleU]) { const X = B.model(B.normalize(f())); assert.ok(X.some(b => b.n === 'Thanh liên kết trương')); assert.deepEqual(C.physics(X), []); }
  const lone = T.model(T.normalize({shape: 'I', walls: [{len: 2000, mods: [{t: 'bo', w: 250}]}]}));
  assert.ok(lone.every(b => ['x', 'y', 'z'].every(a => b[a].every(Number.isFinite))));
  const bad = C.physics(T.model(T.normalize({...T.sample(), walls: T.sample().walls.map((x, i) => i ? x : {...x, mods: x.mods.map((m, j) => j ? m : {...m, off: ['tr']})})})));
  assert.ok(!bad.some(m => /Trương không có thanh/.test(m)));
});

test('khối góc = 2 thùng chữ nhật ghép như tủ bếp: thùng tường 1 chạy kín góc + ván che góc + nẹp góc, thùng tường 2 áp trước', () => {
  for (const k of ['cao', 'thap', 'treo']) for (const khe of [false, true]) {
    const st = T.normalize(T.sample()); st.corner.k = k; st.opt.khe = khe; const s = T.normalize(st), B = T.model(s).filter(b => b.m && b.m[0] === 'c');
    assert.ok(!B.some(b => b.pl), k + ': không còn tấm chữ L');
    assert.equal(B.filter(b => /^Đáy$/.test(b.n)).length, 2, k + ': 2 thùng, mỗi thùng 1 đáy');
    assert.ok(B.some(b => b.n === 'Ván che góc') && B.some(b => b.n === 'Nẹp góc' && b.x[1] - b.x[0] === (khe ? 20 : 40)), k + ': ván che + nẹp góc 20 / 40');
    assert.deepEqual(T.warnings(s).filter(w => !/Bố trí|khe móc hợp/.test(w)), [], k + (khe ? ' khe' : ''));
  }
});

test('cánh ngang dẹt (rộng / cao > 2) mặc định là ngăn kéo; khối góc: bản lề phía góc, trương không chạy sau thùng tường 2', () => {
  const one = m => T.normalize({shape: 'I', ceil: 2700, walls: [{len: 3000, mods: [m]}]});
  const a = T.model(one({t: 'treo', w: 600, h: 250}));
  assert.ok(a.some(b => b.n === 'Mặt ngăn kéo') && !a.some(b => b.n === 'Cánh') && a.some(b => b.n === 'Hồi ngăn kéo'), 'treo 600 × 250 -> ngăn kéo');
  assert.ok(T.model(one({t: 'treo', w: 800, h: 600})).some(b => b.n === 'Cánh'), 'cánh đứng giữ cánh mở');
  assert.ok(T.warnings(one({t: 'treo', w: 1200, h: 250})).some(w => /ngăn kéo rộng/.test(w)));
  const s = T.normalize(T.sample()), M = T.model(s), d = s.corner.d;
  assert.ok(!M.some(b => b.k === 'cap' && b.n === 'Trương' && b.z[0] >= d - 1 && b.z[1] <= d + 19 && b.x[0] < d - 1), 'trương thùng tường 1 bắt đầu từ mặt thùng tường 2');
  const sy = M.syms.filter(q => q.m?.[0] === 'c' && q.m.cw === 1 && q.kind === 'swing');
  assert.ok(M.filter(b => b.n === 'Tay nắm' && b.m?.[0] === 'c' && b.m.cw === 1).every(b => b.z[0] > (d + s.corner.b) / 2), 'thùng tường 2: tay nắm phía ngoài, bản lề phía góc');
});

test('chọn kiểu từng ô cánh (fc): ngăn kéo / cánh mở / để hở theo ô giữa chia hồi, giữ qua link, mọi tổ hợp sạch', () => {
  const one = m => T.normalize({shape: 'I', ceil: 2700, walls: [{len: 3000, mods: [m]}]});
  const s = one({t: 'cao', w: 900, ins: [{t: 'chia', at: 450}], fc: {'0,0': 'n3', '1,1': 'h', '9,9': 'n2', '0,1': 'x'}});
  assert.deepEqual(s.walls[0].mods[0].fc, {'0,0': 'n3', '1,1': 'h'}, 'lọc khoá / giá trị lạ');
  assert.deepEqual(T.normalize(T.decode(T.encode(s))).walls[0].mods[0].fc, s.walls[0].mods[0].fc, 'giữ qua link');
  const M = T.model(s), nkF = M.filter(b => b.n === 'Mặt ngăn kéo');
  assert.equal(nkF.length, 3); assert.ok(nkF.every(b => b.x[1] <= 450 + .5), 'ngăn kéo trong ô trái');
  assert.ok(!M.some(b => b.k === 'front' && b.x[0] >= 449 && b.y[0] >= 2000), 'ô kho phải để hở');
  for (const t of ['cao', 'thap', 'treo']) for (const v of ['c', 'h', 'n1', 'n2', 'n4']) for (const lot of [false, true]) { if (t === 'treo' && v === 'n4') continue;   // treo 300: 4 ngăn 70 quá thấp – bộ soát báo đúng
    const st = T.normalize({shape: 'I', ceil: 2700, opt: {lot}, walls: [{len: 3000, mods: [{t, w: 800, ins: [{t: 'chia', at: 400}], fc: {'0,0': v, '0,1': 'n2', '1,0': v}}]}]});
    assert.deepEqual(T.warnings(st).filter(w => !/khe móc hợp/.test(w)), [], t + ' ' + v + (lot ? ' lọt' : ''));
  }
});

test('tủ module: ngăn kéo trong cánh – tấm chặn 45 phía bản lề, lùi 90 (phủ) / 110 (lọt), mặt phẳng lùi 70; quy ước chỉnh được', () => {
  const st = M.normalize(M.sample()), cab = st.walls[0].mods[0];
  cab.ins = [{t: 'nkt', at: 2}];
  const mine = o => o.filter(b => b.m && b.m[0] === 0 && b.m[1] === 0), M1 = M.model(st);
  const ch = mine(M1).filter(b => b.n === 'Tấm chặn bản lề'), face = mine(M1).filter(b => b.n === 'Mặt ngăn kéo');
  assert.ok(ch.length >= 2 && face.length >= 2, 'có tấm chặn + mặt ngăn kéo');
  for (const b of ch) { assert.equal(Math.round(b.x[1] - b.x[0]), 45); assert.equal(Math.round(b.z[1]), 600 - 90); }
  for (const b of face) { assert.equal(Math.round(b.z[1]), 618 - 70); assert.ok(b.y[1] <= 1300 + .5, 'đỉnh ≤ 1300'); }
  assert.ok(mine(M1).some(b => b.n === 'Hồi phụ ngăn kéo'));
  assert.deepEqual(M1.errs, []);
  st.opt.lot = true; for (const b of mine(M.model(st)).filter(b => b.n === 'Tấm chặn bản lề')) assert.equal(Math.round(b.z[1]), 600 - 110);
  st.opt.lot = false; st.qu = {blp: 100, nw: 40, mat: 80};
  const s2 = M.decode(M.encode(st)); assert.deepEqual(s2.qu, {blp: 100, nw: 40, mat: 80});
  const M2 = mine(M.model(s2));
  for (const b of M2.filter(b => b.n === 'Tấm chặn bản lề')) { assert.equal(Math.round(b.x[1] - b.x[0]), 40); assert.equal(Math.round(b.z[1]), 500); }
  for (const b of M2.filter(b => b.n === 'Mặt ngăn kéo')) assert.equal(Math.round(b.z[1]), 538);
  assert.equal(M.normalize({qu: {nw: 999, x: 5}}).qu.nw, 50, 'kẹp trong khoảng, bỏ khoá lạ');
  assert.equal(M.normalize({qu: {x: 5}}).qu.x, undefined);
});

test('tủ module: chia đợt chỉnh thông thủy từng ô, ô trên lấy phần còn lại; chiều cố định theo mẫu', () => {
  const st = M.normalize(M.sample()), cab = st.walls[0].mods[1];   // tủ thấp
  cab.ins = [{t: 'cdot', at: 2, g: [200]}];
  const o = M.model(st), G = o.gp['0,1'].g;
  assert.equal(G[0], 200); assert.equal(G.length, 3);
  const dots = o.filter(b => b.n === 'Đợt' && b.m[0] === 0 && b.m[1] === 1).map(b => b.y[0]).sort((a, b) => a - b);
  const L = M.lv(st, cab); assert.equal(Math.round(dots[0] - (L.yb + 18)), 200);
  cab.ins[0].g = [900, 900]; assert.ok(M.warnings(st).some(w => /chia đợt/.test(w)), 'ô quá thấp thì cảnh báo');
  assert.deepEqual(M.normalize({walls: [{mods: [{t: 'cao', fx: ['w', 'x'], mn: 'A'}]}]}).walls[0].mods[0].fx, ['w']);
});
test('lọt hồi: chỉ hồi / đáy / nóc ngoài lộ – tấm giữa hàng cánh và đợt trên ngăn kéo lùi sau mặt cánh, khe 0', () => {
  for (const khe of [false, true]) for (const t of ['cao', 'thap']) {
    const st = T.normalize({shape: 'I', ceil: 2700, opt: {lot: true, khe}, walls: [{len: 1200, mods: [{t, w: 1200, ins: [{t: 'nk', at: 2, h: 200}]}]}]});
    const M = T.model(st), F = M.filter(b => b.k === 'front'), zF = Math.min(...F.map(b => b.z[0]));
    for (const b of M.filter(b => /Đợt trên ngăn kéo|Nóc thùng dưới|Đáy kho/.test(b.n))) assert.ok(b.z[1] <= zF + .01, t + ' ' + b.n + ' lộ ra trước mặt cánh');
    for (const d of F.filter(b => !b.n.includes('–'))) assert.ok(d.x[0] >= 18 - .01 && (d.x[0] - 18) % 1 === 0, 'khe 0');
  }
});
