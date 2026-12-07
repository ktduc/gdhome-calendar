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
  assert.match(w, /tủ dưới \/ tủ cao dài quá 526 mm/);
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
  const raw = K.sample(); raw.shape = 'L'; raw.walls[0].len = 3800;   // tủ góc 1050 chen vào, các tủ khác co cho vừa (phụ kiện / tủ lạnh giữ nấc)
  const st = K.normalize(raw);
  assert.equal(st.walls[0].lo[0].t, 'goc');
  assert.ok(sum(st.walls[0].lo) <= 3800);
  st.walls[0].lo.push(st.walls[0].lo.shift());
  K.fixCorner(st);
  assert.equal(st.walls[0].lo[0].t, 'goc', 'kéo tủ góc đi vẫn quay về góc');
  assert.deepEqual(K.warnings(K.sampleL()).filter(w => !/ốp kính|mặt đá dài/.test(w)), [], 'mẫu chữ L hợp lệ (ốp dài chỉ nhắc ghép mạch)');
});

test('tủ bếp: kéo tủ dưới thì tủ trên gắn đi theo, kéo sang tường vuông góc tự co kéo', () => {
  const st = K.sample();   // dưới: tl · chau · nk · bep, trên: trống · giá bát · tủ trên · hút mùi
  assert.deepEqual(K.tiedOf(st, 0, 'lo', 3), [3], 'bếp gắn hút mùi');
  assert.deepEqual(K.tiedOf(st, 0, 'lo', 0), [], 'tủ cao không gắn');
  assert.equal(K.relocate(st, 0, 'lo', 3, 0, 400), 0);
  const mid = (row, t) => { let a = 0; for (const it of row) { if (it.t === t) return a + it.w / 2; a += it.w; } };
  assert.equal(mid(st.walls[0].up, 'hut'), mid(st.walls[0].lo, 'bep'), 'hút mùi đi theo bếp, cùng trục');
  assert.deepEqual(K.warnings(st).filter(x => /hút mùi/.test(x)), []);
  const L = K.normalize(K.sampleL()), chau = L.walls[0].lo.find(x => x.t === 'chau');
  L.walls[1].len = 3200;   // thêm chậu: chậu, ngăn kéo co lại cho vừa; tủ lạnh, đồ khô (phụ kiện) giữ nấc
  const i = K.relocate(L, 0, 'lo', L.walls[0].lo.indexOf(chau), 1, 0);
  assert.equal(L.walls[1].lo[i], chau);
  assert.ok(sum(L.walls[1].lo) <= K.limit(L, 1, 'lo'), 'tường 2 tự co cho vừa');
  assert.ok(!L.walls[0].lo.includes(chau));
});

test('tủ bếp: tủ trên gióng thẳng tủ dưới (cùng rộng cùng mép; giá bát / hút mùi cùng trục) khi đổi rộng và khi kéo', () => {
  const st = K.sample();   // chậu 850 ở 876 (sau thùng tủ lạnh), giá bát 800 cố định cùng trục: ở 901
  K.resize(st, 0, 'lo', 1, 1000);
  assert.deepEqual(st.walls[0].up.slice(0, 2), [{t: 'trong', w: 976}, {t: 'say', w: 800}], 'chậu 1000: giá bát giữ 800, dời theo tâm');
  K.resize(st, 0, 'lo', 0, 600);   // tủ lạnh hẹp lại: khoảng trống trên co theo, giá bát vẫn trên chậu
  assert.deepEqual(st.walls[0].up.slice(0, 2), [{t: 'trong', w: 700}, {t: 'say', w: 800}]);
  const L = K.normalize(K.sampleL()), lo = L.walls[0].lo, k = lo.findIndex(x => x.t === 'bep');
  K.relocate(L, 0, 'lo', k, 1, 0);
  const x = r => { let a = 0; for (const it of L.walls[1][r]) { if (it.t === 'bep' || it.t === 'hut') return a + it.w / 2; a += it.w; } };
  assert.deepEqual(x('up'), x('lo'), 'hút mùi sang tường 2 vẫn thẳng trên bếp');
  assert.deepEqual(K.decode(K.encode(L)), K.normalize(L), 'khoảng trống bù lẻ vẫn giữ qua link');
});

test('tủ bếp: cao độ chuẩn, máy rửa bát nâng mặt bếp 860 / 890', () => {
  const st = K.sample();
  assert.deepEqual(K.lv(st), {mat: 850, upB: 1450, top: 2660}, 'mặt bếp 850, hở 600, trương 40 dưới trần 2700');
  st.walls[0].lo.push({t: 'mrb', w: 600});
  assert.equal(K.lv(st).mat, 860);
  st.walls[0].lo.push({t: 'mrbn', w: 600});
  assert.equal(K.lv(st).mat, 890);
});

test('tủ bếp: chữ L tủ góc ≥ 1050, tủ trên góc lấp ô góc cho mặt cắt tủ trên tường 2', () => {
  const st = K.normalize({shape: 'L', walls: [{len: 3200, lo: [{t: 'goc', w: 900}, {t: 'chau', w: 850}], up: [{t: 'tc', w: 900}, {t: 'say', w: 850}]}, {len: 2400}]});
  assert.equal(st.walls[0].lo[0].w, 1050);
  assert.deepEqual(st.walls[0].up[0], {t: 'tcg', w: 900}, 'tủ trên đầu hàng thành tủ trên góc (350 khuất + nẹp 50 + cánh)');
  const old = K.normalize({shape: 'L', walls: [{len: 3200, lo: [{t: 'goc', w: 1050}], up: [{t: 'trong', w: 400}, {t: 'tc', w: 675}, {t: 'say', w: 800}]}, {}]});
  assert.deepEqual(old.walls[0].up.slice(0, 2), [{t: 'tcg', w: 1075}, {t: 'say', w: 800}], 'phương án cũ: ô góc trống + tủ kế bên gộp thành tủ trên góc');
  const k = K.normalize({shape: 'L', walls: [{len: 3200, lo: [{t: 'gock', w: 1100}]}, {}]});
  assert.equal(k.walls[0].lo[0].t, 'gock', 'tủ góc cánh kéo cũng là tủ góc');
});

test('tủ bếp: khoảng trống lẻ < 200 ở tủ trên để tủ bên cạnh bắt vào', () => {
  const st = {shape: 'I', walls: [{len: 3200, lo: [], up: [{t: 'tc', w: 600}, {t: 'trong', w: 40}, {t: 'say', w: 800}, {t: 'trong', w: 900}]}, {len: 2400, lo: [], up: [{t: 'trong', w: 120}, {t: 'tc', w: 600}]}]};
  K.snapGaps(st);
  assert.deepEqual(st.walls[0].up, [{t: 'tc', w: 640}, {t: 'say', w: 800}, {t: 'trong', w: 900}]);
  assert.deepEqual(st.walls[1].up, [{t: 'tc', w: 720}], 'đầu hàng: tủ bên phải bắt vào');
});

test('tủ bếp: dán kích thước tủ lạnh nhiều định dạng', () => {
  assert.deepEqual(K.parseSize('Cao 154.5 cm - Ngang 55.5 cm - Sâu 63.7 cm'), {w: 555, h: 1545, d: 637});
  assert.deepEqual(K.parseSize('912 x 654 x 1780 mm'), {w: 912, h: 1780, d: 654});
  assert.deepEqual(K.parseSize('Kích thước 91,2 x 65,4 x 178 cm'), {w: 912, h: 1780, d: 654});
  assert.equal(K.parseSize('rộng 900'), null);
  const st = K.sample();
  assert.equal(K.decode(K.encode(st)).walls[0].lo[0].d, 650, 'sâu tủ lạnh giữ qua link');
});

test('tủ bếp: tự kiểm công năng – trục, máy rửa bát, bếp sát tủ cao, khoảng sơ chế', () => {
  const st = K.sample();
  st.walls[0].up[3].w = 800;
  assert.match(K.warnings(st).join(' | '), /hút mùi rộng 800 ít mã/);
  const w = {shape: 'I', ceil: 2700, walls: [{len: 4000, lo: [{t: 'chau', w: 850}, {t: 'bep', w: 800}, {t: 'tl', w: 876}, {t: 'mrb', w: 600}], up: []}, {len: 2400, lo: [], up: []}]};
  const out = K.warnings(w).join(' | ');
  assert.match(out, /máy rửa bát nên đặt sát tủ chậu/);
  assert.match(out, /bếp nấu sát tủ cao/);
  assert.match(out, /chậu và bếp chỉ cách 0 mm/);
  assert.equal(K.lv(w).mat, 860);
});

test('tủ bếp: khoảng trống tủ trên ≥ 200 nằm trên tủ dưới tự thành tủ trên, trên tủ cao thì giữ', () => {
  const st = K.normalize({shape: 'I', walls: [{len: 3200, lo: [{t: 'tl', w: 876}, {t: 'chau', w: 850}, {t: 'gv', w: 300}, {t: 'dao', w: 300}], up: [{t: 'trong', w: 901}, {t: 'sayn', w: 800}, {t: 'trong', w: 325}, {t: 'tc', w: 300}]}, {}]});
  assert.deepEqual(st.walls[0].up.map(x => x.t + x.w), ['trong901', 'sayn800', 'tc325', 'tc300']);
});

test('tủ bếp: tuỳ chọn cánh giữ qua link, cảnh báo ngăn kéo ≤ 300', () => {
  const st = K.sample();
  st.opt = {khe: true, lot: false, pano: true};
  assert.deepEqual(K.decode(K.encode(st)).opt, {khe: true, lot: false, pano: true, hs: 0, gap: 0, tn: 0});
  st.opt.gap = 3; assert.equal(K.decode(K.encode(st)).opt.gap, 3);
  assert.equal(K.decode(btoa(JSON.stringify({s: "I", c: 2700, o: 3, w: []}))).opt.gap, 0, "link cũ: khe 0");
  assert.match(K.summary(st), /Cánh: phủ hồi · huỳnh pano · khe móc/);
  st.walls[0].lo[2].w = 300;
  assert.match(K.warnings(st).join(' | '), /Tủ ngăn kéo rộng 300 – ngăn kéo ≤ 300 rất bé/);
});

test('tủ bếp: xếp góc chữ L – kéo tủ trên vào đầu hàng đứng sau tủ trên góc, cảnh báo đồ sát góc', () => {
  const st = K.sampleL();
  const rack = st.walls[0].up[1];
  K.move(st.walls[0].up, 1, 0);
  K.fixCorner(st);
  assert.deepEqual(st.walls[0].up.slice(0, 2).map(x => x.t), ['tcg', 'say'], 'tủ trên góc quay về góc');
  assert.equal(st.walls[0].up[1], rack);
  assert.deepEqual(K.tiedOf(st, 0, 'lo', 0), [], 'tủ góc không kéo theo tủ trên');
  const L = K.sampleL();
  L.walls[1].lo = [{t: 'kho', w: 450}, {t: 'nk', w: 450}, {t: 'tl', w: 876}];
  L.walls[1].up = [];
  L.opt = {khe: true, lot: true, pano: false};
  const w = K.warnings(L).join(' | ');
  assert.match(w, /Tủ lạnh \(kho trên\) sát góc/);
  assert.match(w, /lọt hồi thường dùng tay nắm/);
});

test('tủ bếp: gộp khối liền nhau, tủ trên gắn đi theo', () => {
  const st = K.sample();   // dưới: tl · chau · nk 600 · bep 800
  st.walls[0].lo.splice(2, 1, {t: 'nk', w: 300}, {t: 'canh', w: 300});
  assert.equal(K.merge(st, 0, 'lo', [3, 2]), 2);
  assert.deepEqual(st.walls[0].lo[2], {t: 'nk', w: 600});
  assert.equal(K.merge(st, 0, 'lo', [0, 2]), -1, 'không liền nhau thì không gộp');
});

test('tủ bếp: FIT co ngăn chèn giữa, giữ khối chính', () => {
  const st = K.sample();
  st.walls[0].lo.splice(3, 0, {t: 'canh', w: 600});   // thừa 526 mm
  K.autoFit(st);
  const lo = st.walls[0].lo, tot = lo.reduce((a, x) => a + x.w, 0);
  assert.equal(tot, 3200);
  assert.deepEqual(lo.filter(x => ['tl', 'chau', 'bep'].includes(x.t)).map(x => x.w), [876, 850, 800], 'khối chính giữ nguyên');
  assert.ok(lo.every(x => x.w >= 200));
  assert.deepEqual(K.warnings(st).filter(x => /dài quá/.test(x)), []);
});

// tự rà: thao tác ngẫu nhiên (kéo, đổi rộng, đổi loại, gộp, FIT, đổi tường) trên I và L – không hỏng dữ liệu
test('tủ bếp: thao tác ngẫu nhiên giữ bất biến', () => {
  let seed = 7;
  const rnd = k => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % k; };
  const keys = Object.keys(K.TYPES);
  for (let run = 0; run < 300; run++) {
    const st = K.normalize([K.sample, K.sampleL, K.sampleU][rnd(3)]());
    if (rnd(3) === 0) st.island = true; else if (rnd(5) === 0) st.shape = 'II';
    st.own = {a: rnd(2), b: rnd(2) ? 2 : 0};
    K.fixCorner(st);
    for (let step = 0; step < 12; step++) {
      const ws = K.act(st), wi = ws[rnd(ws.length)], r = rnd(2) ? 'lo' : 'up', row = st.walls[wi][r], op = rnd(6);
      if (!row.length) continue;
      const i = rnd(row.length);
      if (op === 0) K.relocate(st, wi, r, i, ws[rnd(ws.length)], rnd(st.walls[wi].len));
      else if (op === 1) { const t = K.TYPES[row[i].t]; K.resize(st, wi, r, i, t.ws[rnd(t.ws.length)]); }
      else if (op === 2) { const ok = keys.filter(k => (r === 'up' ? ['up', 'gap'] : ['lo', 'tall', 'gap']).includes(K.TYPES[k].g)); K.retype(row[i], ok[rnd(ok.length)]); }
      else if (op === 3 && i + 1 < row.length) K.merge(st, wi, r, [i, i + 1]);
      else if (op === 4) K.autoFit(st);
      else if (op === 5) st.walls[wi].len = 1800 + rnd(30) * 100;
      K.fixCorner(st); K.snapGaps(st);
      const tag = 'run ' + run + ' step ' + step;
      for (const w of st.walls) for (const x of [...w.lo, ...w.up]) assert.ok(Number.isFinite(x.w) && x.w > 0, tag + ' rộng hỏng ' + JSON.stringify(x));
      for (const c of [0, 1, 2]) {
        const w = st.walls[c];
        if (K.cs(st, c)) { assert.ok(K.TYPES[w.lo[0].t].corner, tag + ' góc dưới ' + c); if (w.up.length) assert.equal(w.up[0].t, 'tcg', tag + ' góc trên ' + c); }
        if (K.cE(st, c)) { assert.ok(K.TYPES[w.lo.at(-1).t].corner, tag + ' góc dưới cuối ' + c); if (w.up.length) assert.equal(w.up.at(-1).t, 'tcg', tag + ' góc trên cuối ' + c); }
        if (K.vS(st, c)) for (const r of ['lo', 'up']) if (w[r].length) assert.deepEqual([w[r][0].t, w[r][0].w], ['trong', r === 'lo' ? K.DLo(st) : K.D.up], tag + ' đầu bị che ' + c + r);
        if (!K.cs(st, c) && !K.cE(st, c) && (st.shape === 'L' || st.shape === 'U')) assert.ok(![...w.lo, ...w.up].some(x => K.TYPES[x.t].corner), tag + ' tường không giữ góc thì không có tủ góc ' + c);
      }
      assert.deepEqual(st.walls[3].up, [], tag + ' đảo không có tủ trên');
      const snap = JSON.stringify(st); K.fixCorner(st); K.snapGaps(st);
      assert.equal(JSON.stringify(st), snap, tag + ' tự dọn lần 2 không đổi gì');
      assert.deepEqual(K.decode(K.encode(st)), K.normalize(st), tag + ' link');
      assert.ok(Array.isArray(K.warnings(st)) && typeof K.summary(st) === 'string');
    }
  }
});

test('tủ bếp: chữ U, song song, bàn đảo', () => {
  const u = K.normalize(K.sampleU());
  assert.deepEqual(K.warnings(u).filter(w => !/ốp kính|mặt đá dài/.test(w)), [], 'mẫu chữ U hợp lệ (ốp kính dài > 2440 chỉ nhắc ghép mạch)');
  assert.deepEqual(K.act(u), [0, 1, 2]);
  assert.equal(u.walls[2].lo[0].t, 'goc', 'tường 3 bắt đầu bằng tủ góc');
  assert.equal(K.limit(u, 0, 'lo'), 3600 - 620, 'tường 1 chữ U: đầu phải bị tủ góc tường 3 che (mẫu có máy rửa bát: tủ dưới sâu 620)');
  assert.equal(K.limit(u, 0, 'up'), 3600 - 350);
  assert.equal(K.limit(u, 2, 'lo'), 2400, 'tường 3 không bị che');
  const isl = K.normalize({...K.sampleU(), island: true, aisle: 800, walls: [...K.sampleU().walls.slice(0, 3), {len: 2000, lo: [{t: 'nk', w: 600}], up: [{t: 'tc', w: 600}]}]});
  assert.deepEqual(isl.walls[3].up, [], 'đảo không nhận tủ trên');
  assert.deepEqual(K.decode(K.encode(isl)), isl, 'đảo + lối đi giữ qua link');
  assert.match(K.warnings(isl).join('|'), /Lối đi giữa 2 dãy tủ 800/);
  assert.equal(K.relocate(isl, 0, 'up', 1, 3, 100), 1, 'kéo tủ trên sang đảo: không đổi');
  const ii = K.normalize({...K.sample(), shape: 'II', island: true});
  assert.equal(ii.island, false, 'song song không có đảo');
  assert.deepEqual(K.act(ii), [0, 1]);
  assert.equal(K.limit(ii, 1, 'lo'), 2400, 'song song không có góc');
  assert.match(K.summary(ii), /song song 2 vế · lối đi 1200/);
  const lo = K.normalize({...K.sample(), walls: [{len: 3200, lo: [{t: 'lo', w: 800}]}]});
  assert.deepEqual(lo.walls[0].lo, [{t: 'lo', w: 800}], 'tủ lò 800 (lò 600 + nẹp bù)');
  const svg = K.drawSvg(lo, null, true);
  assert.equal((svg.match(/kb-panel/g) || []).length >= 2, true, 'nẹp bù 2 bên lò');
  for (const st of [u, isl, ii]) { const d = K.drawSvg(st, null, true); assert.ok(!/NaN|undefined/.test(d)); assert.ok(d.includes("MẶT BẰNG CẮT TỦ DƯỚI") && d.includes("MẶT BẰNG CẮT TỦ TRÊN") && !d.includes("MẶT CẮT TỦ")); assert.ok((d.match(/class="kb-dg"/g) || []).length > 20, 'có dim'); }
});

test('tủ bếp: đổi tường giữ góc', () => {
  const L = K.normalize({...K.sampleL(), own: {a: 1}});
  assert.ok(K.TYPES[L.walls[1].lo.at(-1).t].corner && L.walls[1].up.at(-1).t === 'tcg', 'tường 2 giữ góc: tủ góc cuối dãy tường 2');
  assert.deepEqual([L.walls[0].lo[0], L.walls[0].up[0]].map(x => [x.t, x.w]), [['trong', 600], ['trong', 350]], 'tường 1 chừa ô góc');
  assert.ok(!L.walls[0].lo.some(x => K.TYPES[x.t].corner), 'tường 1 hết tủ góc');
  assert.deepEqual(K.decode(K.encode(L)), L, 'link giữ tường giữ góc');
  for (const own of [{a: 0, b: 0}, {a: 1, b: 0}, {a: 1, b: 2}]) {
    const U = K.normalize({...K.sampleU(), own});
    const d = K.drawSvg(U, null, true);
    assert.ok(!/NaN|undefined/.test(d) && !/>Trống</.test(d.split('data-layer="elev"')[0]), JSON.stringify(own) + ' vẽ được, ô góc không hiện Trống trên mặt bằng');
    assert.deepEqual(K.decode(K.encode(U)), U);
  }
  const back = K.normalize({...K.normalize({...K.sampleL(), own: {a: 1}}), own: {a: 0}});
  assert.ok(!back.walls[0].lo.some(x => x.p) && K.TYPES[back.walls[0].lo[0].t].corner, 'đổi lại: bỏ ô khoá, tủ góc về tường 1');
});

test('tủ bếp: chia đều các khối đã chọn, giữ tổng', () => {
  const st = K.sample();
  st.walls[0].lo.splice(2, 1, {t: 'nk', w: 300}, {t: 'canh', w: 400}, {t: 'canh', w: 301});
  K.even(st, 0, 'lo', [2, 3, 4]);
  assert.deepEqual(st.walls[0].lo.slice(2, 5).map(x => x.w), [333, 334, 334]);
});

test('tủ bếp: chỉnh lối đi đầu đảo, link giữ nguyên', () => {
  const st = K.normalize({...K.sampleU(), island: true, ix: 300});
  const I = K.islX(st);
  assert.equal(I.l, 300);
  assert.equal(I.x0, K.DLo(st) + 300);
  assert.equal(K.decode(K.encode(st)).ix, 300);
  assert.equal(K.normalize({...K.sampleU(), island: true}).ix, null, 'mặc định đảo ở giữa');
  assert.ok(K.warnings(st).some(w => /Lối đi đầu đảo/.test(w)));
});

test('tủ bếp: tủ góc luôn bắt vào góc', () => {
  const st = K.normalize(K.sampleL());   // tường 1 giữ góc
  st.walls[0].lo.splice(2, 0, {t: 'goc', w: 1050});
  K.fixCorner(st);
  assert.equal(st.walls[0].lo.filter(x => K.TYPES[x.t].corner).length, 1, 'tủ góc giữa dãy đổi về tủ thường');
  assert.ok(K.TYPES[st.walls[0].lo[0].t].corner);
  // thả tủ góc kéo vào tường 2: chuyển quyền giữ góc sang tường 2, tủ góc ở cuối dãy tường 2
  const i = K.placeCorner(st, 1, 'lo', 'gock');
  assert.equal(st.own.a, 1);
  assert.equal(st.walls[1].lo[i].t, 'gock');
  assert.equal(i, st.walls[1].lo.length - 1);
  assert.ok(!st.walls[0].lo.some(x => K.TYPES[x.t].corner), 'tường 1 thôi giữ góc');
  const I = K.normalize(K.sample());
  I.walls[0].lo.push({t: 'goc', w: 1050});
  assert.equal(K.placeCorner(I, 0, 'lo', 'goc'), -1, 'chữ I không có góc');
  K.fixCorner(I);
  assert.ok(!I.walls[0].lo.some(x => K.TYPES[x.t].corner));
});

test('tủ bếp: tủ góc cuối dãy sát góc tường, FIT ổn định, dàn kín tường', () => {
  const st = K.normalize(Object.assign(K.sampleL(), {own: {a: 1, b: 2}}));   // tường 2 giữ góc ở cuối dãy
  st.walls[1].len = 2700; K.fixCorner(st);   // tủ lạnh + đồ khô + góc 1050 cố định: tường đủ chỗ
  K.fixCorner(st); K.snapGaps(st);
  const end = (wi, r) => st.walls[wi][r].reduce((a, x) => a + x.w, 0);
  for (const r of ['lo', 'up']) { assert.ok(K.TYPES[st.walls[1][r].at(-1).t].corner); assert.equal(end(1, r), K.limit(st, 1, r), 'tủ góc ' + r + ' sát góc'); }
  st.walls[1].lo[0].w -= 300; K.fixCorner(st);
  assert.equal(end(1, 'lo'), K.limit(st, 1, 'lo'), 'dãy ngắn lại tủ góc vẫn ở góc');
  // FIT bấm 2 lần cho cùng kết quả
  const U = K.normalize(K.sampleU());
  U.walls[0].lo.forEach(x => { if (!K.TYPES[x.t].corner) x.w += 100; });
  K.autoFit(U); const a = JSON.stringify(U.walls); K.autoFit(U);
  assert.equal(JSON.stringify(U.walls), a);
  assert.ok(!K.warnings(U).some(w => /dài quá/.test(w)));
  // dàn kín tường: phần trống chia đều vào tủ chọn
  const I = K.normalize(K.sample()), row = I.walls[0].lo, lim = K.limit(I, 0, 'lo');
  row[1].w -= 200; row[2].w -= 101;
  const left = lim - row.reduce((a, x) => a + x.w, 0);
  assert.equal(K.spread(I, 0, 'lo', [1, 2]), left);
  assert.equal(row.reduce((a, x) => a + x.w, 0), lim);
});

test('tủ bếp: tường bắt đầu sau góc vẫn gióng tủ trên theo tủ dưới, khoảng khoá góc giữ nguyên', () => {
  const st = K.normalize(Object.assign(K.sampleL(), {own: {a: 1, b: 2}}));   // tường 1 đầu bị che
  K.fixCorner(st);
  const w = st.walls[0];
  const i = w.lo.findIndex(x => x.t === 'chau');
  K.resize(st, 0, 'lo', i, w.lo[i].w + 100); K.fixCorner(st); K.snapGaps(st);   // tủ chậu rộng ra 100: tủ trên phía sau dời theo
  assert.equal(w.up[0].w, 350, 'khoảng khoá đầu tủ trên vẫn 350');
  assert.equal(w.lo[0].w, 600, 'khoảng khoá đầu tủ dưới vẫn 600');
  const mid = (row, t) => { let a = 0; for (const it of row) { if (it.t === t) return a + it.w / 2; a += it.w; } return NaN; };
  assert.equal(mid(w.up, 'say'), mid(w.lo, 'chau'), 'giá bát cùng trục chậu');
  assert.equal(mid(w.up, 'hut'), mid(w.lo, 'bep'), 'hút mùi cùng trục bếp');
});

test('tủ bếp: tường bắt đầu sau góc – tủ trên đầu tiên sát tủ trên góc, không chừa ô trống', () => {
  const st = K.normalize(Object.assign(K.sampleU(), {own: {a: 0, b: 0}}));   // tường 3 bắt đầu sau góc
  K.fixCorner(st);
  const w = st.walls[2], i = w.lo.findIndex(x => !x.p);
  K.resize(st, 2, 'lo', i, w.lo[i].w); K.fixCorner(st); K.snapGaps(st);
  assert.ok(w.up[0].p && w.up[1].t !== 'trong', 'không còn ô trống sau khoảng khoá: ' + w.up.map(x => x.t + x.w).join(' '));
  // hút mùi luôn thẳng trục bếp (ưu tiên hơn việc tủ trên đầu tiên cùng mép tủ dưới đầu tiên)
  const mid = (row, t) => { let a = 0; for (const it of row) { if (it.t === t) return a + it.w / 2; a += it.w; } return NaN; };
  assert.equal(mid(w.up, 'hut'), mid(w.lo, 'bep'));
  // ô trống sau khoảng khoá (do kéo thả) cũng thành tủ trên
  w.up.splice(1, 0, {t: 'trong', w: 250}); K.snapGaps(st);
  assert.equal(w.up[1].t, 'tc');
});

test('tủ bếp: sửa rộng tay giữ đúng số, thẳng trục giá bát – chậu', () => {
  // tủ cuối dãy trước góc bị che (tự nới khớp mặt cắt): sửa nhỏ đi thì tủ bên cạnh bù, số nhập giữ nguyên
  const st = K.normalize(K.sampleL()), row = st.walls[1].lo, i = row.length - 1, want = row[i].w - 50;
  row[1].t = 'canh';   // tủ đồ khô là phụ kiện (khoá nấc) – đổi thành tủ cánh để có tủ bù
  K.resize(st, 1, 'lo', i, want);
  assert.equal(K.normalize(JSON.parse(JSON.stringify(st))).walls[1].lo[i].w, want);
  // giá bát lệch trục chậu -> Thẳng trục đưa về cùng tâm, hết cảnh báo
  const s = K.normalize(K.sample()), w = s.walls[0];
  w.up[0].w += 120;
  assert.ok(K.warnings(s).some(x => /giá bát chưa cùng trục/.test(x)));
  K.axisAlign(s, 0, [w.lo.findIndex(x => x.t === 'chau')], [w.up.findIndex(x => x.t === 'say')]);
  assert.ok(!K.warnings(K.normalize(s)).some(x => /giá bát chưa cùng trục/.test(x)));
});

test('tủ bếp: gộp tủ trên đang gióng tủ dưới, tủ góc; vật liệu thùng / cánh', () => {
  const s = K.normalize(K.sample()), up = s.walls[1].up, n = up.length;   // trong 450 + tc 800 (gióng tủ dưới)
  assert.ok(K.merge(s, 1, 'up', [0, 1]) >= 0);
  assert.equal(K.normalize(JSON.parse(JSON.stringify(s))).walls[1].up.length, n - 1, 'gộp xong không bị tách lại');
  const L = K.normalize(K.sampleL());
  K.merge(L, 0, 'lo', [0, 1]);
  assert.ok(K.TYPES[L.walls[0].lo[0].t].corner && L.walls[0].lo[0].w === 1900, 'gộp vào tủ góc giữ tủ góc');
  const m = K.normalize({mat: {lf: {n: 'An Cường 388', a: 'abc.webp', h: '#a07850'}, ub: {n: 'x', a: '../bad', h: 'red'}, zz: {n: 'y'}}}).mat;
  assert.deepEqual(m, {lf: {n: 'An Cường 388', a: 'abc.webp', h: '#a07850'}, ub: {n: 'x', a: '', h: ''}});
});

test('R&D 05/12 (7): hồi 1 tấm có khấu, nẹp khe tràn che hồi, trương thanh đứng + hồi lên trần, tủ lạnh cạnh tủ kho bỏ hồi, mạch đá trên mặt bằng', () => {
  const st = K.normalize(K.sample()); st.walls[0].lo.splice(1, 0, {t: 'kho', w: 450}); st.opt = {...st.opt, khe: 1};
  const s2 = K.normalize(st), M = K.model(s2);
  assert.equal(M.filter(b => b.n === 'Hồi' && b.m[1] === 'lo' && b.m[2] === 0).length, 1, 'tủ lạnh cạnh tủ kho: 1 hồi');
  assert.ok(!M.some(b => /phần khấu/.test(b.n)), 'không tách phần khấu');
  const tr = M.find(b => b.n === 'Trương' && b.m[1] === 'up'), hu = M.find(b => b.n === 'Hồi' && b.m[1] === 'up');
  if (tr) { assert.ok(tr.bo && tr.v[1] - tr.v[0] === 18, 'trương: thanh 18 mặt trước, màu cánh'); assert.equal(hu.y[1], s2.ceil, 'hồi tủ trên lên trần'); }
  const np = M.find(b => b.n === 'Nẹp chặn khe móc' && b.m[1] === 'up');
  if (np) assert.ok(M.some(b => b.n === 'Hồi' && b.w === np.w && Math.abs(b.u[0] - np.u[0]) < 1 && b.ct?.some(c => c.y[0] === np.y[0])), 'nẹp khe tràn che hồi, hồi khấu theo nẹp');
  const s3 = K.normalize(K.sample()); s3.walls[0].len = 5200; s3.walls[0].lo.push({t: 'nk', w: 600}, {t: 'nk', w: 600}); const t3 = K.normalize(s3);
  assert.match(K.drawSvg(t3, null, true), /kb-ctj/, 'mặt bằng có mạch đá');
});

test('tủ bếp: mô hình 3D – mỗi tủ đủ tấm, khối không âm, tủ góc có ván che + nẹp', () => {
  const st = K.normalize(K.sampleL()), M = K.model(st);
  assert.ok(M.every(b => b.x[1] > b.x[0] && b.y[1] > b.y[0] && b.z[1] > b.z[0]), 'khối có kích thước dương');
  const of = (wi, r, i) => M.filter(b => b.m && b.m[0] === wi && b.m[1] === r && b.m[2] === i);
  const sink = st.walls[0].lo.findIndex(x => x.t === 'chau'), p = of(0, 'lo', sink);
  assert.equal(new Set(p.filter(b => b.n === 'Hồi').map(b => b.x[0])).size, 2, '2 hồi (mỗi hồi có thể 2 phần do khấu giằng)');
  // giằng đứng 70 đỡ đá: trước sát cánh, sau; hồi khấu 18 × 70 ở góc trước trên
  const gt = p.find(b => b.n === 'Giằng trước');
  assert.deepEqual([gt.y[1] - gt.y[0], gt.z[1]], [70, 564]);
  assert.ok(p.some(b => b.n === 'Giằng sau') && p.some(b => b.n === 'Hồi' && b.ct?.some(c => c.r[1] === 564 && c.r[0] === 546 && c.y[0] === 760 && c.y[1] === 830)), 'hồi 1 tấm, khấu giằng trước 18 × 70');
  assert.ok(['Đáy', 'Hậu', 'Chân', 'Cánh'].every(n => p.some(b => b.n === n)), 'tủ chậu đủ tấm: ' + [...new Set(p.map(b => b.n))]);
  const c = of(0, 'lo', 0);
  assert.ok(c.some(b => b.n === 'Ván che góc') && c.some(b => b.n === 'Nẹp góc'), 'tủ góc có ván che + nẹp');
  // tủ dưới tường 1 cao từ chân 100 tới dưới đá, đá trên cùng ở mặt bếp
  assert.equal(Math.max(...M.filter(b => b.w === 0 && b.n === 'Đá').map(b => b.y[1])), 850);   // đá 1 tấm liền theo dãy (gán tủ giữa tấm)
  assert.equal(Math.min(...p.filter(b => b.n === 'Hồi').map(b => b.y[0])), 100);
  // đá 20 + kẹp lợi; nẹp góc bằng mặt cánh; chân góc 2 tường nối nhau
  assert.equal(M.find(b => b.w === 0 && b.n === 'Đá').y[0], 830);
  assert.ok(M.some(b => b.n === 'Kẹp lợi' && b.w === 0 && b.y[0] === 810), 'kẹp lợi chạy liền theo tấm đá');
  const door = p.find(b => b.n === 'Cánh');
  assert.equal(c.find(b => b.n === 'Nẹp góc').z[1], door.z[1]);
  const ch = M.filter(b => b.n === 'Chân'), p1 = ch.find(b => b.m[0] === 0 && b.m[2] === 0);
  assert.ok(ch.some(b => b.m[0] === 1 && Math.abs(b.z[0] - p1.z[1]) < .01), 'chân tường 2 áp vào mặt chân tường 1 (chỉ gặp nhau)');
  // nẹp chèn 18 lấp khe giữa mặt cánh tủ góc (582) và thùng đầu dãy tường 2 (600)
  const ne = M.find(b => b.n === 'Nẹp chèn');
  assert.deepEqual([ne.z, ne.x], [[582, 600], [532, 582]]);
});

test('tủ bếp: 3D theo tuỳ chọn – lọt hồi, huỳnh pano, khe móc / tay nắm', () => {
  const run = opt => K.model(K.normalize(Object.assign(K.sampleL(), {opt})));
  const a = run({}), b = run({lot: true, pano: true, khe: true});
  assert.ok(a.some(x => x.n === 'Tay nắm') && !a.some(x => x.cf || x.n === 'Nẹp chặn khe móc' || /pano/.test(x.n)));
  assert.ok(b.some(x => x.n === 'Nẹp chặn khe móc') && b.some(x => /lõi pano/.test(x.n)));
  // lọt hồi: hồi ra tới mặt cánh
  // đầu dãy hở: hồi kết ngoài chạm sàn; tủ lạnh: mép dưới cánh kho = mép dưới đợt; khe móc: hàng kho tủ trên có khe dưới
  const L = st => st.walls[0].lo.length - 1, sL = K.normalize(K.sampleL());
  assert.ok(a.some(x => x.n === 'Hồi' && x.m[0] === 0 && x.m[2] === L(sL) && x.y[0] === 0 && x.x[1] === sL.walls[0].len));
  const dot = a.find(x => x.n === 'Đợt trên tủ lạnh'), fm = dot.m;
  assert.equal(Math.min(...a.filter(x => x.n === 'Cánh' && x.m.join() === fm.join()).map(x => x.y[0])), dot.y[0]);
  assert.ok(run({khe: true}).some(x => x.cf && x.cf.some(c => c.a === 'y' && !c.end) && x.m[1] === 'up'), 'hàng kho tủ trên: mép dưới cánh vát');
  const hoi = m => Math.max(...m.filter(x => /^(Hồi|Nẹp hồi)/.test(x.n) && x.m[0] === 0 && x.m[1] === 'lo' && x.m[2] === 1).map(x => x.z[1]));
  assert.equal(hoi(b) - hoi(a), 18, 'lọt: hồi + nẹp hồi ra tới mặt cánh');
  assert.ok(b.some(x => x.n === 'Nẹp hồi' && x.bo), 'lọt, thùng khác màu cánh: nẹp hồi màu cánh');
  // tấm ngang lộ mép (đáy dưới + trên, nóc, đợt cố định): thùng lùi 18, nẹp 18 màu cánh phẳng mặt cánh; giằng trước màu cánh; lòng tủ giữ màu thùng
  const bl = run({lot: true});
  for (const [n, r] of [['đáy', 'lo'], ['đáy', 'up'], ['nóc', 'up'], ['đợt cố định', 'up']]) assert.ok(bl.some(x => x.n === 'Nẹp ' + n && x.bo && x.m[1] === r && x.v[1] - x.v[0] === 18), 'nẹp ' + n + ' ' + r);
  assert.ok(bl.filter(x => /^(Đáy|Nóc|Đợt cố định)$/.test(x.n) && x.m[1] !== 'lo' || x.n === 'Đáy' && x.m[1] === 'lo').every(x => !x.bo), 'tấm thùng không tô màu cánh');
  assert.ok(bl.filter(x => x.n === 'Giằng trước').every(x => x.bo));
  const sm = K.normalize(Object.assign(K.sampleL(), {opt: {lot: true}, mat: {lf: {n: 'A'}, lb: {n: 'A'}}}));
  assert.ok(!K.model(sm).some(x => x.n === 'Nẹp hồi' && x.m[1] === 'lo'), 'cùng vật liệu: không nẹp hồi');
  const tr = K.model(K.normalize(K.sampleL())).filter(x => x.n === 'Hồi' && x.m[1] === 'up' && x.y[1] >= 2700);
  assert.ok(tr.length <= 4, 'có trương: chỉ hồi đầu dãy lên trần');
});

test('hút mùi âm tủ / hở khớp 2D, giằng nhô 20 sát kẹp lợi, tường đầu dãy + cảnh báo tủ lạnh, mặt đứng bỏ cánh', () => {
  const st = K.normalize({shape: 'I', walls: [{len: 3200, lo: [{t: 'tl', w: 800}, {t: 'chau', w: 850}, {t: 'nk', w: 600}, {t: 'bep', w: 800}], up: [{t: 'trong', w: 800}, {t: 'tc', w: 850}, {t: 'tc', w: 600}, {t: 'huta', w: 800}]}]});
  const V = K.lv(st), m = K.model(st), top = V.mat - K.H.da;
  const face = m.find(b => b.n === 'Hút mùi âm – mặt hút');
  assert.ok(face && face.y[0] === V.upB && face.y[1] === V.upB + 50);
  assert.ok(m.some(b => b.k === 'front' && b.m[1] === 'up' && b.m[2] === 3 && Math.abs(b.y[0] - (V.upB + 50)) < 1), 'cánh che phía trên mặt hút');
  const g = m.filter(b => b.n === 'Giằng trước'), lg = m.filter(b => b.n === 'Kẹp lợi');
  assert.ok(g.length && g.every(b => b.y[1] === top + 20 && b.y[0] === top - 50));
  for (const a of g) for (const b of lg) assert.ok(!(a.x[0] < b.x[1] && b.x[0] < a.x[1] && a.z[0] < b.z[1] && b.z[0] < a.z[1] && a.y[0] < b.y[1] && b.y[0] < a.y[1]), 'kẹp lợi không đè giằng');
  st.walls[0].up[3].t = 'hut';
  const m2 = K.model(st), pipe = m2.find(b => b.n === 'Ống hút mùi');
  const face2 = m2.find(b => b.n === 'Hút mùi – mặt hút'), day = m2.find(b => b.n === 'Đáy gỗ lắp hút mùi');
  assert.ok(face2.y[1] - face2.y[0] === 50 && day.y[0] === face2.y[1] && day.y[1] - day.y[0] === 18, 'mặt hút 50, ngay trên là đáy gỗ 18');
  assert.ok(pipe.y[1] === st.ceil && m2.some(b => b.k === 'front' && b.m[1] === 'up' && b.m[2] === 3 && b.y[0] > day.y[1]), 'ống lên trần, phía trên vẫn có cánh kho');
  const hop = m2.filter(b => /Hộp gỗ ống hút mùi/.test(b.n));
  assert.equal(hop.length, 3);
  assert.ok(hop.every(b => b.y[1] === st.ceil), 'hộp gỗ lên trần');
  const sides = hop.filter(b => b.n === 'Hộp gỗ ống hút mùi').map(b => b.u[1]).sort((p, q) => p - q);
  assert.ok(Math.abs(pipe.u[0] - sides[0] - 20) < .01, 'hộp cách ống 20');
  assert.ok(!m2.some(b => b.n === 'Đợt di động' && b.m[1] === 'up' && b.m[2] === 3), 'khoang trên hút mùi không có đợt');
  st.walls[0].up[3].t = 'huta';
  const m3 = K.model(st), than = m3.find(b => b.n === 'Thân hút mùi âm');
  assert.ok(than.y[0] === V.upB + 50 + 18 && m3.some(b => b.n === 'Ống hút mùi' && b.y[1] === st.ceil), 'hút mùi âm: thân trên đáy, ống lên trần');
  st.walls[0].up[3].t = 'hut';
  assert.ok(!K.warnings(st).some(w => /tủ lạnh sát tường/.test(w)));
  st.ends = [1, 0, 0];
  assert.ok(K.warnings(st).some(w => /tủ lạnh sát tường đầu trái/.test(w)));
  assert.equal(K.decode(K.encode(st)).ends[0], 1);
  assert.ok(K.model(st).some(b => b.n === 'Tường đầu dãy'));
  assert.match(K.drawSvg(st, null, true), /BỎ CÁNH/);
});

test('gộp hồi: 1 hồi chung, phụ kiện giữ lòng chuẩn, dư dồn vào chậu', () => {
  const st = K.normalize({shape: 'I', walls: [{len: 3200, lo: [{t: 'gao', w: 300}, {t: 'gv', w: 300}, {t: 'chau', w: 850}, {t: 'nk', w: 600}], up: []}]});
  st.walls[0].lo[0].sh = 1; st.walls[0].lo[1].sh = 1;
  const f = K.stdFit(st, 0, 'lo'), lo = st.walls[0].lo;
  assert.deepEqual([lo[0].w, lo[1].w], [291, 282], 'gạo 1 bên chung: 264 + 27; gia vị 2 bên chung: 264 + 18');
  assert.equal(lo[2].w, 850 + 9 + 18, 'dư dồn vào chậu');
  assert.equal(f.d, 0);
  const n = K.normalize(st), hoi = K.model(n).filter(b => b.n === 'Hồi' && b.m[2] <= 2);
  assert.equal(hoi.length, 4, '3 khối: 6 hồi -> 4');
  assert.ok(hoi.some(b => b.x[0] === 291 - 9 && b.x[1] === 291 + 9), 'hồi chung nằm giữa ranh giới');
  assert.equal(K.decode(K.encode(n)).walls[0].lo[1].sh, 1);
  assert.ok(!K.warnings(n).some(w => /gộp hồi: lòng/.test(w)));
  n.walls[0].lo[0].w = 300;
  assert.ok(K.warnings(n).some(w => /Thùng gạo: lòng 273, phụ kiện nấc 264 hở 9 mm/.test(w)));
  n.walls[0].lo[2].t = 'mrb'; K.normalize(n);
  assert.ok(!K.normalize(n).walls[0].lo[1].sh, 'máy âm không chung hồi');
});

test('gộp hồi: tủ góc nhận dư tới cánh 500; xoá / kéo tủ bỏ chung hồi; gộp khối giữ chung hồi khối cuối', () => {
  const st = K.normalize(K.sampleL()), lo = st.walls[0].lo;   // goc 1050, chau, nk, bep
  lo[0].t = 'gocd'; lo[0].w = K.H.corner + 40 + 495; lo[1].t = 'gao'; lo[1].w = 300; lo[1].sh = 1; lo[2].t = 'gv'; lo[2].w = 300; lo[2].sh = 1;
  const f = K.stdFit(st, 0, 'lo', [1, 2, 3]);
  assert.equal(lo[0].w, K.H.corner + 40 + 500, 'cánh tủ góc nới tới 500 thì dừng'); assert.equal(f.d, 31, 'phần còn lại báo lệch');
  assert.equal(f.v + f.d, 9 + 18 + 9);
  const row = [{t: 'nk', w: 600, sh: 1}, {t: 'canh', w: 600, sh: 1}, {t: 'nk', w: 600}];
  const a = row[0]; K.move(row, 0, 1700);
  assert.equal(row.at(-1), a); assert.ok(!a.sh && !row[1].sh && row[0].sh, 'kéo đi thì bỏ chung hồi chỗ cũ / chỗ mới, cặp còn lại giữ');
  const s2 = K.normalize({shape: 'I', walls: [{len: 3000, lo: [{t: 'canh', w: 500, sh: 1}, {t: 'canh', w: 500}, {t: 'nk', w: 600, sh: 1}, {t: 'canh', w: 600}], up: []}]});
  const i = K.merge(s2, 0, 'lo', [0, 1]);
  assert.ok(!s2.walls[0].lo[i].sh, 'khối cuối cụm không chung hồi -> khối gộp cũng không');
});

test('ruột tủ 3D: phụ kiện theo nấc lọt lòng; mặt đứng bỏ cánh chiếu từ 3D', () => {
  const st = K.normalize({shape: 'I', walls: [{len: 3200, lo: [{t: 'gao', w: 300, sh: 1}, {t: 'gv', w: 300}, {t: 'chau', w: 850}, {t: 'nk', w: 600}], up: [{t: 'say', w: 800}]}]});
  const m = K.model(st), acc = m.filter(b => b.k === 'acc' && b.n !== 'Chân tăng');
  const gao = acc.find(b => b.m[2] === 0), gv = acc.filter(b => b.m[2] === 1);
  assert.equal(gao.u[1] - gao.u[0], 264, 'thùng gạo lòng 273 -> phụ kiện nấc 264');
  assert.equal(gv.length, 3, 'gia vị 3 tầng');
  assert.ok(acc.some(b => b.m[1] === 'up' && /Giá bát/.test(b.n)));
  assert.equal(st.walls[0].lo[0].w, 291, 'gộp hồi: tự về nấc 264 + 27'); assert.ok(!K.warnings(st).some(w => /hở \d+ mm/.test(w)));
  const svg = K.drawSvg(st, null, true), bare = svg.slice(svg.indexOf('data-layer="elevbare"'));
  assert.match(bare, /class="kb-acc"/);
  assert.doesNotMatch(bare.slice(0, bare.indexOf('</g>')).replace(/<rect[^>]*height="40" class="kb-gh kb-door kb-r-up"\/>/g, ''), /kb-door|Tay nắm/, 'bỏ cánh: không còn cánh / tay nắm (trương 40 vẫn còn)');
});

test('mặt cắt + mặt bằng cắt trích từ 3D: cùng 1 lát cắt, có cung mở cánh', () => {
  const st = K.normalize(K.sampleL()), svg = K.drawSvg(st, null, true);
  const secs = svg.split('class="kb-secg"').slice(1).map(s => s.slice(0, s.indexOf('</g>')));
  assert.ok(secs.length >= 1 && secs.every(s => /kb-cut/.test(s) && /kb-stone/.test(s)), 'mặt cắt góc mặt đứng có thùng + đá từ 3D');
  const cuts = svg.split('class="kb-secd kb-cutp"').slice(1);
  assert.equal(cuts.length, 3);
  assert.ok(/kb-wallp/.test(cuts[2]) && /kb-cut/.test(cuts[2]) && /kb-stone/.test(cuts[2]), 'mặt cắt 1-1: tường, ván, đá');
  assert.ok(/class="kb-sym" d="M[^"]*L[^"]*L/.test(cuts[0]) && /kb-wallp/.test(cuts[0]), 'mặt bằng cắt tủ dưới: tường + cung mở cánh');
  assert.ok(!/NaN|undefined/.test(svg));
});

test('mặt đứng hiện vật liệu: pattern 2440 × 1220, tấm đứng xoay vân', () => {
  const st = K.normalize(K.sampleL()), svg = K.drawSvg(st, null, true, {lf: {u: 'https://x/a.webp?a=1&b=2'}, lb: {h: '#6b8e23'}});
  assert.match(svg, /<pattern id="kbm-lf-v" patternUnits="userSpaceOnUse" width="2440" height="1220" patternTransform="rotate\(90\)">/);
  assert.match(svg, /href="https:\/\/x\/a\.webp\?a=1&amp;b=2"/);
  assert.match(svg, /\.kb-panel\.kb-r-lo:not\(\.kb-gh\)\{fill:url\(#kbm-lb-v\)\}/);
  assert.match(svg, /class="kb-gh kb-door/, 'mặt ngăn kéo nằm ngang: vân ngang');
  assert.ok(!K.drawSvg(st, null, true).includes('<pattern'), 'tắt: không tô');
});

test('review: lò âm ≤ 600 + ván bù, MRB khác 600 cảnh báo, khoảng trống nhỏ vẫn về nấc, chậu / góc không co dưới nấc', () => {
  let st = K.normalize({shape: 'I', walls: [{len: 3000, lo: [{t: 'bepl', w: 900}], up: []}]});
  assert.deepEqual(K.model(st).filter(b => /^(Lò nướng|Ván bù lò)$/.test(b.n)).map(b => b.u[1] - b.u[0]), [560, 150, 150]);
  st = K.normalize({shape: 'I', walls: [{len: 3000, lo: [{t: 'chau', w: 600}, {t: 'mrb', w: 450}, {t: 'nk', w: 600}], up: []}]});
  assert.equal(st.walls[0].lo[0].w, 600, 'chậu không co dưới nấc nhỏ nhất');
  assert.ok(K.warnings(st).some(w => /lọt lòng phải 600/.test(w)));
  st = K.normalize({shape: 'I', walls: [{len: 3000, lo: [{t: 'canh', w: 600}], up: [{t: 'trong', w: 50}, {t: 'say', w: 790}, {t: 'tc', w: 600}]}]});
  assert.equal(st.walls[0].up[1].w, 800);
  assert.ok(K.model(K.normalize(K.sampleL())).filter(b => b.n === 'Chân').every(b => Math.abs(b.u[1] - b.u[0] - Math.max(b.x[1] - b.x[0], b.z[1] - b.z[0])) < 1 || Math.abs(b.u[1] - b.u[0] - Math.min(b.x[1] - b.x[0], b.z[1] - b.z[0])) < 1), 'chân nối góc: u khớp x / z');
});

test('nấc cố định: lớn 600-900, trung 450/600, nhỏ 250-450, góc liên hoàn 1050; phụ kiện / thiết bị / tủ ghim không tự đổi rộng', () => {
  const ws = t => K.TYPES[t].ws.join();
  for (const t of ['xoong', 'bep', 'bepk', 'say', 'sayn']) assert.equal(ws(t), '600,700,800,900', t);
  assert.equal(ws('kho'), '450,600');
  for (const t of ['gv', 'dao', 'dn', 'gao', 'rac']) assert.equal(ws(t), '250,300,350,400,450', t);
  assert.equal(ws('goc'), '1050'); assert.equal(ws('gock'), '1050');
  // sửa tay rộng phụ kiện -> về nấc gần nhất (lòng = nấc - 36)
  let st = K.normalize({shape: 'I', walls: [{len: 3000, lo: [{t: 'gv', w: 300}, {t: 'canh', w: 800}, {t: 'mrb', w: 600}], up: []}]});
  K.resize(st, 0, 'lo', 0, 330); assert.equal(st.walls[0].lo[0].w, 350);
  // chia đều / dàn kín bỏ qua phụ kiện, thiết bị, tủ ghim
  st.walls[0].lo[1].fix = 1;
  K.even(st, 0, 'lo', [0, 1, 2]); assert.deepEqual(st.walls[0].lo.map(x => x.w), [350, 800, 600]);
  // ghim giữ qua link
  const back = K.decode(K.encode(st));
  assert.equal(back.walls[0].lo[1].fix, 1); assert.ok(!back.walls[0].lo[0].fix);
  // FIT không co phụ kiện / máy rửa bát
  st = K.normalize({shape: 'I', walls: [{len: 2000, lo: [{t: 'gv', w: 300}, {t: 'canh', w: 900}, {t: 'mrb', w: 600}, {t: 'nk', w: 600}], up: []}]});
  K.autoFit(st); const lo = st.walls[0].lo;
  assert.equal(lo.find(x => x.t === 'gv').w, 300); assert.equal(lo.find(x => x.t === 'mrb').w, 600);
  // tủ kho đồ khô: phụ kiện trong lòng
  st = K.normalize({shape: 'I', ceil: 2300, walls: [{len: 2000, lo: [{t: 'kho', w: 450}], up: []}]});
  assert.ok(K.model(st).some(b => b.n.startsWith('Rổ đồ khô')));
});

test('tủ kho đồ khô: khoang phụ kiện lòng ≥ 1760, cánh trên thẳng hàng cánh kho tủ lạnh', () => {
  const st = K.normalize(K.sampleL()), M = K.model(st), top = (i, nm) => M.filter(b => b.w === 1 && b.m?.[1] === 'lo' && b.m[2] === i && b.n === nm);
  const sh = top(1, 'Đợt cố định')[0], fr = top(0, 'Đợt trên tủ lạnh')[0];
  assert.equal(sh.y[0], fr.y[0], 'đợt chia tủ kho = đợt trên tủ lạnh');
  assert.ok(sh.y[0] - (K.H.chan + K.H.panel) >= 1760, 'lòng khoang phụ kiện ≥ 1760');
  const upDoor = i => Math.min(...top(i, 'Cánh').filter(b => b.y[0] > 1500).map(b => b.y[0]));
  assert.equal(upDoor(0), upDoor(1), 'cánh hàng trên cùng mép dưới');
});

test('ốp tường: đá / gạch / kính, gạch quyết định cao hở, dài > 2440 cảnh báo + mạch ghép chỉnh được', () => {
  const u = K.normalize(K.sampleU()), V = K.lv(u);
  assert.equal(u.bs.k, 3);
  assert.equal(V.upB - V.mat, 600, 'kính mặc định cao 600');
  const sp = K.model(u).filter(b => b.k === 'splash' && b.w === 0);
  assert.equal(sp.length, 2, 'tường 1 dài 3600: 2 tấm kính');
  assert.ok(sp.every(b => b.y[0] === V.mat && b.y[1] === V.upB));
  assert.ok(K.warnings(u).some(w => /Tường 1: ốp kính dài 3590 > 2440 – ghép mạch tại 1805/.test(w)));
  u.bs.j[0] = [1000];
  assert.ok(K.warnings(u).some(w => /còn tấm dài 2600/.test(w)), 'mạch nhập tay vẫn để tấm > 2440 thì báo');
  u.bs.j[0] = [1200, 2400];
  assert.ok(!K.warnings(u).some(w => /ốp kính/.test(w) && /Tường 1/.test(w) && /còn tấm/.test(w)));
  assert.equal(K.model(u).filter(b => b.k === 'splash' && b.w === 0).length, 3);
  u.bs = {...u.bs, k: 2, tw: 300, th: 200, m: 2};
  assert.equal(K.lv(u).upB - K.lv(u).mat, 604, 'gạch 200 mạch 2: 3 hàng = 604');
  assert.ok(!K.warnings(u).some(w => /ốp gạch/.test(w)), 'gạch không giới hạn dài');
  const d = K.decode(K.encode(u));
  assert.deepEqual([d.bs.k, d.bs.tw, d.bs.th, d.bs.m, d.bs.j[0]], [2, 300, 200, 2, [1200, 2400]]);
  u.bs.k = 0;
  assert.equal(K.lv(u).upB - K.lv(u).mat, 600);
  assert.ok(!K.model(u).some(b => b.k === 'splash'));
  assert.equal(K.normalize({}).bs.k, 0, 'link / phương án cũ: không ốp');
});

test('tủ trên đợt ngang: không thùng / trương, dưới mỗi đợt có LED', () => {
  const st = K.normalize(K.sample());
  st.walls[0].up[2].t = 'dot';
  const m = K.model(st).filter(b => b.m && b.m[0] === 0 && b.m[1] === 'up' && b.m[2] === 2), V = K.lv(st);
  const dots = m.filter(b => b.n === 'Đợt ngang'), leds = m.filter(b => b.n === 'LED dưới đợt');
  assert.ok(dots.length >= 1 && dots.length === leds.length, 'mỗi đợt 1 LED');
  assert.ok(leds.every(l => dots.some(d => d.y[0] === l.y[1])), 'LED sát dưới đợt');
  assert.ok(dots.every(d => d.y[0] > V.upB && d.y[1] < V.top));
  assert.ok(!m.some(b => /Trương|Hồi|Cánh|Nóc/.test(b.n)), 'không thùng, không cánh');
  assert.match(K.drawSvg(st, null, true), /kb-led/);
});

test('R&D 05/12: hút mùi có cánh, kho tủ lạnh có đợt, cánh kho ngang tủ lạnh, chân góc chỉ gặp nhau', () => {
  const st = K.normalize(K.sample()), V = K.lv(st), m = K.model(st), hi = st.walls[0].up.findIndex(x => x.t === 'hut');
  const hd = m.filter(b => b.m && b.m[1] === 'up' && b.m[2] === hi);
  assert.ok(hd.some(b => b.k === 'front' && Math.abs(b.y[0] - (V.upB + 50)) < .01), 'cánh khoang hút mùi bắt đầu ở mép dưới đáy gỗ');
  assert.ok(!hd.some(b => b.n === 'Đợt di động'));
  const fr = m.filter(b => b.m && b.m[0] === 0 && b.m[1] === 'lo' && b.m[2] === 0);
  assert.ok(fr.some(b => b.n === 'Đợt di động'), 'kho trên tủ lạnh có đợt');
  const L = K.normalize(K.sampleL()); L.opt.khe = true;
  const M = K.model(L), w2 = L.walls[1].lo, fi = w2.findIndex(x => x.t === 'tl'), ki = w2.findIndex(x => x.t === 'kho');
  const top = i => Math.min(...M.filter(b => b.k === 'front' && b.m[0] === 1 && b.m[1] === 'lo' && b.m[2] === i && b.y[0] > 1500).map(b => b.y[0]));
  assert.ok(Math.abs(top(fi) - top(ki)) < .01, 'mép dưới cánh trên kho = cánh kho tủ lạnh (khe móc đẩy xuống)');
  assert.ok(M.some(b => b.n === 'Nẹp chặn khe móc' && b.m[0] === 1 && b.m[2] === ki && b.y[1] <= top(ki)));
  assert.ok(K.model(K.normalize(K.sampleL())).filter(b => b.n === 'Chân').every(b => b.x[0] > 300 && b.z[0] > 300), 'chân góc không chạy vào tường');
});

test('R&D 05/12: thùng ngăn kéo, thanh chặn khe móc, chậu âm / bếp từ khoét đá, ô nhập nhận chữ', () => {
  const st = K.normalize(K.sample()); st.opt.khe = true;
  const ni = st.walls[0].lo.findIndex(x => x.t === 'nk'), m = K.model(st), nk = m.filter(b => b.m && b.m[1] === 'lo' && b.m[2] === ni);
  const hoi = nk.filter(b => b.n === 'Hồi ngăn kéo'), day = nk.find(b => b.n === 'Đáy ngăn kéo'), th = nk.find(b => b.n === 'Hồi' || b.n === 'Hồi (phần khấu)');
  assert.equal(hoi.length, 6, '3 ngăn × 2 hồi');
  assert.ok(hoi.every(b => b.u[1] - b.u[0] === 18) && day.y[1] - day.y[0] === 9, 'hồi 18, đáy 9');
  assert.ok(nk.some(b => b.n === 'Ray bi' && b.u[1] - b.u[0] === 10), 'ray bi 10');
  const nep = nk.filter(b => b.n === 'Nẹp chặn khe móc');
  assert.ok(nep.length === 2 && nep.every(b => b.y[1] - b.y[0] === 60 && b.v[1] - b.v[0] === 18), 'nẹp chặn 18 × 60 sau 2 khe giữa 3 ngăn');
  const vat = nk.filter(b => b.cf);
  assert.ok(vat.length === 3 && vat.every(b => b.v[1] - b.v[0] === 13 && b.cf.every(c => c.s === 13)), 'cánh ngăn kéo vát mặt sau 13 × 13');
  assert.ok(vat.filter(b => b.cf.length === 2).length === 2, 'ngăn giữa + ngăn trên (khe dưới đá) vát cả 2 mép');
  assert.ok(th);
  const ci = st.walls[0].lo.findIndex(x => x.t === 'chau'); st.walls[0].lo[ci].k = [740, 440, 220];
  const m2 = K.model(st), sk = m2.filter(b => b.m && b.m[1] === 'lo' && b.m[2] === ci), V = K.lv(st);
  const bw = m2.find(b => b.n === 'Chậu âm'), bc = (bw.u[0] + bw.u[1]) / 2;
  assert.ok(m2.some(b => b.n === 'Đá' && b.w === 0 && b.u[0] < bc && b.u[1] > bc && b.ho?.length), 'đá 1 tấm liền, khoét lỗ chậu (không chia đá)');
  const bowl = sk.find(b => b.n === 'Chậu âm');
  assert.ok(bowl.y[1] === V.mat - 20 && bowl.y[1] - bowl.y[0] === 220 && bowl.u[1] - bowl.u[0] === 780, 'chậu âm dưới đá, vành 20');
  const bi = st.walls[0].lo.findIndex(x => x.t === 'bep'), hob = m2.find(b => b.n === 'Bếp từ' && b.m[2] === bi);
  assert.ok(hob && hob.u[1] - hob.u[0] === 730 && hob.y[0] === V.mat, 'bếp từ mặc định 730 trên mặt đá');
  assert.deepEqual(K.decode(K.encode(st)).walls[0].lo[ci].k, [740, 440, 220]);
  assert.deepEqual(K.parseEq('Kích thước khoét đá: 680 x 380 mm; kích thước sản phẩm 73 x 43 cm', 'hob'), [730, 430, 680, 380]);
  st.walls[0].lo[ci].k = [900, 440, 200];
  assert.ok(K.warnings(st).some(w => /chậu khoét 900 \+ vành chậu = 940 > lòng tủ/.test(w)));
  const C = require('../tu-core');
  assert.deepEqual([C.mmList('Rộng 73 cm')[0], C.mmList('0,6 m')[0], C.mmList('730 x 430 mm')], [730, 600, [730, 430]]);
});

test('R&D 05/12: mặt đứng bỏ cánh có mặt cắt góc, trục giá bát – chậu, mạch ốp kéo được', () => {
  const st = K.normalize(K.sampleL()), svg = K.drawSvg(st, null, true), bare = svg.slice(svg.indexOf('data-layer="elevbare"'));
  assert.match(bare.slice(0, bare.indexOf('MẶT ĐỨNG')), /kb-secg/);
  assert.match(svg, /class="kb-axis"/);
  assert.match(svg, /data-jk="bs" data-jw="0" data-ji="0"/);
});

test('review 05/12: đổi chậu ↔ bếp bỏ thông số, chậu 800 vành lọt lòng, chân góc không chồng, đọc số dán từ web', () => {
  const st = K.normalize(K.sample()), ci = st.walls[0].lo.findIndex(x => x.t === 'chau');
  st.walls[0].lo[ci].k = [700, 420, 210];
  const old = st.walls[0].lo[ci]; st.walls[0].lo[ci] = {...old, t: 'bep'};
  assert.equal(K.normalize(st).walls[0].lo[ci].k?.length, 3, 'normalize giữ k (cùng nhóm mặt đá)');
  st.walls[0].lo[ci] = old;
  st.walls[0].lo[ci].w = 800;
  const m = K.model(st), bowl = m.find(b => b.n === 'Chậu âm'), hoi = m.filter(b => b.m && b.m[1] === 'lo' && b.m[2] === ci && /^Hồi/.test(b.n));
  assert.ok(hoi.every(h => h.u[1] <= bowl.u[0] || h.u[0] >= bowl.u[1]), 'vành chậu không lẹm hồi');
  const ch = K.model(K.normalize(K.sampleL())).filter(b => b.n === 'Chân');
  for (const a of ch) for (const b of ch) if (a !== b) assert.ok(!(a.x[0] < b.x[1] - .5 && b.x[0] < a.x[1] - .5 && a.z[0] < b.z[1] - .5 && b.z[0] < a.z[1] - .5), 'chân góc không chồng nhau');
  const C = require('../tu-core');
  assert.deepEqual(C.mmGroups('1,200 mm · 2.440 · 730,430 · Khoét đá (cm): 68 x 38'), [[1200], [2440], [730], [430], [680, 380]]);
  assert.deepEqual(K.parseEq('Kích thước (rộng x sâu x cao): 760 x 440 x 200 mm', 'sink'), [760, 440, 200]);
  assert.deepEqual(K.parseEq('Bếp từ 2 vùng nấu 73 x 43 cm', 'hob'), [730, 430, 0, 0]);
});

test('R&D 05/12 (2): mặt đá liền khối – mạch ghép ≤ 2400, mạch tránh lỗ khoét, LED âm đáy tủ trên, hút mùi bằng nấc', () => {
  const st = K.normalize(K.sampleL()), M = K.model(st);
  // đá tường 1 dài 3200 → 2 tấm, mạch tự tránh lỗ chậu / bếp
  const da = M.filter(b => b.n === 'Đá' && b.w === 0), xs = [...new Set(da.flatMap(b => b.u))].sort((a, b) => a - b);
  const gaps = xs.slice(1).filter((x, i) => x - xs[i] === 2);
  assert.equal(gaps.length, 1, '1 mạch ghép hở 2');
  assert.ok(da.every(b => b.y[1] - b.y[0] === 20), 'đá dày 20');
  assert.ok(!K.warnings(st).some(w => /cắt qua/.test(w)), 'mạch tự động không cắt lỗ khoét');
  st.ct.j[0] = [1500];
  assert.ok(K.warnings(st).some(w => /mạch mặt đá 1500 cắt qua/.test(w)), 'mạch tay cắt lỗ chậu thì báo');
  st.ct.j[0] = [300];
  assert.ok(K.warnings(st).some(w => /còn tấm dài 2900/.test(w)), 'tấm còn > 2400 thì báo');
  assert.deepEqual(K.decode(K.encode(st)).ct.j[0], [300]);
  // LED âm đáy tủ trên: rãnh 21 × 9 cách tường 150
  const led = M.filter(b => b.n === 'LED âm đáy tủ trên');
  assert.ok(led.length && led.every(b => b.v[0] >= 150 && b.v[1] <= 171), 'LED trong rãnh 150 – 171');
  // hút mùi không thò tai: tủ hút mùi không có hồi thấp hơn đáy
  const hi = st.walls[0].up.findIndex(x => /hood/.test(x.t));
  if (hi >= 0) { const h = M.filter(b => b.m && b.m[1] === 'up' && b.m[2] === hi), y0 = Math.min(...h.filter(b => /Đáy/.test(b.n)).map(b => b.y[0]));
    assert.ok(h.filter(b => /^Hồi/.test(b.n)).every(b => b.y[0] >= y0 - .5), 'hồi tủ hút mùi không thò xuống dưới đáy'); }
});

test('R&D 05/12 (3): thống kê đá / ốp + số viên gạch, vật liệu đá cho mặt đá + ốp đá, màu kính / gạch', () => {
  const st = K.normalize(K.sample()), Q = K.qty(st), M = K.model(st);
  const da = M.filter(b => b.n === 'Đá').reduce((a, b) => a + (b.u[1] - b.u[0]) * (b.v[1] - b.v[0]), 0);
  assert.equal(Q.ctArea, da, 'diện tích đá = tổng tấm đá 3D CHƯA khoét (không trừ lỗ chậu / bếp)');
  assert.ok(M.some(b => b.n === 'Đá' && b.ho?.length), 'có lỗ khoét nhưng không trừ');
  { const S = K.stats(st, M); assert.equal(S.apronA, S.apron * 40); assert.equal(S.stoneAll, S.stone + S.apron * 40); assert.match(K.statsHtml(st), /Tổng đá/); }
  st.bs = {...st.bs, k: 2, tw: 300, th: 200, m: 2};
  const Q2 = K.qty(st), V = K.lv(st);
  assert.equal(Q2.tiles, 3 * Math.ceil(2250 / 302), '3 hàng × số cột (tính cả viên cắt)');
  assert.match(K.summary(st), /Ốp gạch 300 × 200 dày 10: [\d.]+ m² · \d+ viên/);
  assert.match(K.drawSvg(st, null, true), /data-layer="qty"[^]*BẢNG THỐNG KÊ ĐÁ – ỐP TƯỜNG/);
  assert.ok(V.upB > V.mat);
  // mã đá chọn: mặt đá + ốp đá cùng vật liệu; kính / gạch theo màu; lưu qua link
  st.bs.c = '#123456';
  assert.equal(K.decode(K.encode(st)).bs.c, '#123456');
  assert.equal(K.normalize({...st, mat: {st: {n: 'Đá trắng', a: '', h: '#eeeeee'}}}).mat.st.n, 'Đá trắng');
});

test('R&D 05/12 (4): hồi tủ dưới sát đáy đá, hồi tủ cao giáp đá ra bằng mép đá', () => {
  const u = K.normalize(K.sampleU()), M = K.model(u), V = K.lv(u);
  const lo = M.filter(b => b.n === 'Hồi' && b.m && b.m[1] === 'lo' && b.y[1] < 1000);
  assert.ok(lo.length && lo.every(b => b.y[1] === V.mat - 20), 'hồi tủ dưới cao tới đáy đá');
  const ki = u.walls[1].lo.findIndex(x => x.t === 'kho'), kh = M.filter(b => b.n === 'Hồi' && b.m && b.m[0] === 1 && b.m[1] === 'lo' && b.m[2] === ki);
  assert.deepEqual(kh.map(b => b.v[1]), [600, 600], 'hồi kho ra bằng mặt đá + kẹp lợi (R&D 06/12)');
  const kd = M.filter(b => b.k === 'front' && b.m && b.m[0] === 1 && b.m[1] === 'lo' && b.m[2] === ki);
  assert.ok(kd.length && kd.every(d => d.v[0] === 600), 'tủ cao luôn cánh phủ, cánh chạy trước hồi');
  const Ml = K.model(K.normalize({...K.sampleU(), opt: {lot: true}}));
  assert.ok(Ml.filter(b => b.k === 'front' && b.m && b.m[0] === 1 && b.m[2] === ki && b.m[1] === 'lo').every(d => d.v[0] === 602), 'chọn lọt: tủ cao vẫn phủ (mặt đá 602)');
});

test('R&D 05/12 (5): khoang bo góc đầu dãy, đá bo theo, khe móc tủ trên, LED trên mặt đứng', () => {
  const st = K.normalize(K.sample()); st.walls[0].lo.splice(3, 0, {t: 'bo', w: 200}); st.walls[0].up.push({t: 'bot', w: 300});
  const s = K.normalize(st), lo = s.walls[0].lo, up = s.walls[0].up;
  assert.equal(lo.at(-1).t, 'bo', 'đặt giữa dãy thì dời về đầu dãy');
  assert.equal(up.at(-1).w, 250, 'R tối đa 250');
  const M = K.model(s), bi = lo.length - 1, bo = M.filter(b => b.m && b.m[1] === 'lo' && b.m[2] === bi);
  const vc = bo.find(b => b.n === 'Ván cong bo góc');
  assert.ok(vc && vc.pl.length > 20 && vc.u[1] - vc.u[0] === 200, 'ván cong R = rộng khoang');
  const da = M.filter(b => b.n === 'Đá' && b.pl);
  assert.equal(da.length, 1, 'đá đầu dãy bo theo cung');
  assert.ok(Math.abs(da[0].u[1] - (lo.reduce((a, x) => a + x.w, 0) + 18)) < 1 && da[0].v[1] === 600, 'đá đua 18 chạy quanh cung');
  // khe móc tủ trên: cánh hàng dưới vát mép dưới + mép trên, hàng trên vát mép dưới, có nẹp chặn sau khe
  s.opt.khe = true;
  const ti = s.walls[0].up.findIndex(x => x.t === 'tc'), T = K.model(s).filter(b => b.m && b.m[1] === 'up' && b.m[2] === ti);
  const vat = T.filter(b => b.cf), lowR = vat.filter(b => b.cf.length === 2), nep = T.filter(b => b.n === 'Nẹp chặn khe móc');
  assert.ok(lowR.length >= 1 && vat.length > lowR.length && nep.length === 1, 'tủ trên: vát 2 mép hàng dưới, nẹp chặn 1 thanh');
  assert.match(K.drawSvg(s, null, true), /class="kb-ledglow" fill="url\(#kb-ledg\)"/);
});

test('R&D 05/12 (6): đọc thông số bếp nhiều định dạng, mã thiết bị lưu link, LED liền dãy giao góc, khối bo cùng màu cánh + bo trên', () => {
  const T = [
    ['Kích thước sản phẩm: 780R x 450S x 59C mm\nKích thước hộc bếp: 700-702R x 400-402S x 59C mm', [780, 450, 700, 400]],
    ['Kích thước bếp (RxSxC)\t780 x 450 x 59 mm\nKích thước khoét đá (RxS)\t700 x 400 mm', [780, 450, 700, 400]],
    ['Kích thước - Khối lượng:\nNgang 78 cm - Dọc 45 cm - Cao 5.9 cm - Nặng 10.3 kg\nKích thước lỗ đá:\nNgang 70.2 cm - Dọc 40.2 cm', [780, 450, 702, 402]],
    ['Chiều rộng sản phẩm (mm): 730\nChiều sâu sản phẩm (mm): 430\nChiều cao sản phẩm (mm): 62\nChiều rộng mặt cắt đá (mm): 700\nChiều sâu mặt cắt đá (mm): 410', [730, 430, 700, 410]],
    ['Kích thước mặt kính\tR730 x S430 x C82mm\nKích thước khoét đá\tR680 x D380mm', [730, 430, 680, 380]],
  ];
  for (const [s, v] of T) assert.deepEqual(K.parseEq(s, 'hob'), v, s.split('\n')[0]);
  const st = K.normalize(K.sampleL()), bi = st.walls[0].lo.findIndex(x => x.t === 'bep');
  Object.assign(st.walls[0].lo[bi], {mc: 'BHI-730, x@1', mn: 'Bosch Serie 6'});
  const d = K.decode(K.encode(st)).walls[0].lo[bi];
  assert.deepEqual([d.mc, d.mn], ['BHI-730, x@1', 'Bosch Serie 6']);
  assert.match(K.summary(st), /BHI-730, x@1 Bosch Serie 6 · bếp/);
  // LED: 1 dải mỗi tường, 2 dải giao nhau ở góc (cách tường 150), hồi tủ trên khoét rãnh
  const M = K.model(st), led = M.filter(b => b.n === 'LED âm đáy tủ trên');
  const a = led.find(b => b.w === 0), c = led.find(b => b.w === 1);
  assert.ok(a.x[0] < c.x[1] && c.z[1] > a.z[0] && a.x[0] >= 150, 'LED 2 tường giao nhau, không đâm vào tường');
  assert.ok(M.some(b => b.n === 'Hồi' && b.m?.[1] === 'up' && b.ct?.some(c => c.r[1] - c.r[0] === 21 && c.y[1] - c.y[0] === 9)), 'hồi tủ trên khoét rãnh LED (1 tấm liền)');
  // khoang bo: mọi khối đánh dấu bo (cùng vật liệu cánh); chân bo lùi + chân thẳng dọc hông; kẹp lợi phủ hông
  st.walls[0].lo.push({t: 'bo', w: 250}); st.walls[0].lo[bi].w -= 250;
  const s2 = K.normalize(st), M2 = K.model(s2), bi2 = s2.walls[0].lo.length - 1, B = M2.filter(b => b.m?.[1] === 'lo' && b.m[2] === bi2 && b.k !== 'stone');
  assert.ok(B.length >= 5 && B.every(b => b.bo), 'khối bo cùng màu cánh');
  assert.equal(B.filter(b => b.n === 'Chân').length, 2);
  assert.ok(M2.filter(b => b.n === 'Kẹp lợi' && !b.pl && b.w === 0).some(b => b.v[0] === 0 && b.v[1] < 600), 'kẹp lợi chạy dọc hông');
});

test('R&D 05/12 (8): bảng thiết bị dán hàng loạt lưu trong phương án, bỏ loại lạ', () => {
  const s = K.normalize({...K.sample(), eqt: [{k: 'bep', c: 'BHI-730', p: '780 x 450 x 59', u: '700 x 400'}, {k: 'xx', c: 'A'}, {k: 'mrb', c: 'SMV', n: 'Máy rửa bát'}]});
  assert.deepEqual(s.eqt.map(x => [x.k, x.c]), [['bep', 'BHI-730'], ['mrb', 'SMV']]);
  assert.deepEqual(K.parseEq('Kích thước sản phẩm: ' + s.eqt[0].p + '\nKích thước khoét đá: ' + s.eqt[0].u, 'hob'), [780, 450, 700, 400]);
});

test('05/12 (9): thùng tủ chậu PVC, đá góc khít + đổi mạch, đảo kẹp lợi 4 mép, tường đầu 600/700, nẹp tủ lạnh 80, trên tủ lạnh 50, rãnh LED đáy tủ trên góc', () => {
  const L = K.normalize(K.sampleL()), M = K.model(L), sink = M.filter(b => b.m && b.m[1] === 'lo' && L.walls[b.m[0]].lo[b.m[2]]?.t === 'chau' && b.k === 'body');
  assert.ok(sink.length && sink.every(b => b.pvc), 'thùng tủ chậu đánh dấu PVC');
  assert.ok(!M.filter(b => b.k === 'body' && b.m && L.walls[b.m[0]].lo[b.m[2]]?.t === 'nk' && b.m[1] === 'lo').some(b => b.pvc), 'tủ khác không PVC');
  // đá góc: 2 tấm chạm đúng 1 đường (không hở / chồng); đổi mạch thì ô góc sang dãy kia
  const edge = st => { const S = K.model(st).filter(b => b.k === 'stone' && b.n === 'Đá'); return [Math.max(...S.filter(b => b.w === 0).map(b => b.z[1])), Math.min(...S.filter(b => b.w === 1).map(b => b.z[0]))]; };
  const e0 = edge(L); assert.equal(e0[0], e0[1]);
  const S1 = K.normalize({...L, cw: [1, 0]}); assert.deepEqual(S1.cw, [1, 0]); assert.deepEqual(K.decode(K.encode(S1)).cw, [1, 0]);
  const A = K.model(S1).filter(b => b.k === 'stone' && b.n === 'Đá'), w0 = A.filter(b => b.w === 0), w1 = A.filter(b => b.w === 1);
  assert.equal(Math.min(...w0.map(b => b.x[0])), 600, 'dãy 1 bắt đầu sau ô góc'); assert.equal(Math.min(...w1.map(b => b.z[0])), 0, 'dãy 2 chạy tới góc');
  // đảo: kẹp lợi 2 đầu
  const I = K.normalize({...K.sample(), island: true}), KL = K.model(I).filter(b => b.w === 3 && b.n === 'Kẹp lợi');
  assert.ok(KL.length >= 4, 'đảo kẹp lợi 4 mép');
  // tường đầu dãy 600 / 700 + nẹp giáp tường tủ lạnh 80
  const E = K.normalize({...K.sample(), ends: [3, 0, 0]}), ME = K.model(E), ew = ME.filter(b => b.n === 'Tường đầu dãy');
  assert.ok(ew.length && ew.every(b => b.v[1] === 700), 'tủ lạnh sâu > 600: tường đầu 700');
  const fl = ME.find(b => b.n === 'Nẹp giáp tường'); assert.ok(fl && Math.abs(fl.x[1] - fl.x[0]) === 80);
  // trên tủ lạnh chỉ hở 50
  const MI = K.model(K.normalize(K.sample())), fr = MI.find(b => b.n === 'Tủ lạnh'), top = MI.filter(b => b.n === 'Đợt trên tủ lạnh'); assert.ok(top.every(b => Math.abs(b.y[0] - fr.y[1]) === 50));
  // đáy tủ trên góc có rãnh LED ngang
  assert.ok(M.some(b => b.n === 'Đáy' && b.m[1] === 'up' && L.walls[b.m[0]].up[b.m[2]].t === 'tcg' && b.v[0] === 171 && b.u[1] - b.u[0] === 21), 'rãnh LED tường kia cắt đáy tủ trên góc');
});

test('máy rửa bát: âm toàn phần / bán âm / độc lập, lọc loại theo mã', () => {
  assert.deepEqual(K.dwKinds(''), ['mrb', 'mrbn', 'mrbb', 'mrbd'], 'không mã: đủ lựa chọn');
  assert.deepEqual(K.dwKinds('Bosch SMS6ZCI00E'), ['mrbd']);
  assert.deepEqual(K.dwKinds('SMI4HVS31E'), ['mrbb']);
  assert.deepEqual(K.dwKinds('SMV4HVX00E'), ['mrb', 'mrbn']);
  assert.deepEqual(K.dwKinds('Hafele HDW-F60A'), ['mrbd']);
  assert.deepEqual(K.dwKinds('XYZ-123'), ['mrb', 'mrbn', 'mrbb', 'mrbd'], 'mã lạ không đoán');
  for (const t of ['mrbb', 'mrbd']) {
    const st = K.normalize(K.sampleU()), row = st.walls[0].lo, i = row.findIndex(x => x.t === 'mrb');
    row[i].t = t; row[i].mc = 'x';
    const E = K.normalize(K.decode(K.encode(st))), M = K.model(E).filter(b => b.m && b.m[1] === 'lo' && b.m[2] === i && b.m[0] === 0);
    assert.equal(E.walls[0].lo[i].t, t, 'giữ loại qua link');
    assert.ok(M.some(b => b.n === 'Bảng điều khiển'), t + ' có bảng điều khiển');
    assert.equal(M.some(b => b.n === 'Mặt máy'), t === 'mrbb', 'chỉ bán âm có cánh');
  }
});

test('hiện vật liệu: mặt cắt cũng tô vật liệu, mặt cắt tối hơn 1 tông', () => {
  const st = K.normalize(K.sample()), on = K.drawSvg(st, null, true, {lf: {h: '#aabbcc'}, st: {h: '#556677'}}), off = K.drawSvg(st, null, true, null);
  assert.match(on, /\.kb-secd \.kb-mv-lf-h[^{]*\{fill:url\(#kbm-lf-hd\)\}/, 'luật tô mặt cắt (pattern tối, không CSS filter)');
  assert.match(on, /class="kb-stone[^"]* kb-mv-st-h"/, 'đá bị cắt gắn khoá vật liệu');
  assert.doesNotMatch(on, /class="[^"]*kb-sv kb-mv/, 'nét thấy không tô');
  assert.doesNotMatch(off, /kbm-lf-hd/, 'tắt Hiện vật liệu: không luật tô');
});

test('cánh huỳnh: 5 kiểu (pano, vát, chỉ nổi, đôi, kính) sinh khối đúng và giữ qua link', () => {
  const names = hs => { const st = K.normalize({...K.sample(), opt: {pano: true, hs}}); assert.equal(K.decode(K.encode(st)).opt.hs, hs, 'link giữ kiểu huỳnh'); return K.model(st).filter(b => b.k === 'front').map(b => b.n).join('|'); };
  assert.equal(K.HS.length, 8); assert.deepEqual(K.HS.slice(5), ['Pano phẳng', 'Pano ghép chéo', 'Cánh phẳng']); assert.equal(K.HS[0], 'Pano ghép vuông');
  assert.ok(/lõi pano/.test(names(0)) && !/vát|chỉ nổi|kính/.test(names(0)));
  assert.match(names(1), /– vát/); assert.match(names(2), /– chỉ nổi/);
  const d = names(3); assert.ok((d.match(/lõi pano/g) || []).length > (names(0).match(/lõi pano/g) || []).length, 'huỳnh đôi nhiều lõi hơn pano');
  const g = K.model(K.normalize({...K.sample(), opt: {pano: true, hs: 4}})); assert.ok(g.some(b => b.glass && /lõi kính/.test(b.n)), 'lõi kính đánh dấu glass');
  assert.equal(K.normalize({...K.sample(), opt: {pano: false, hs: 3}}).opt.hs, 0, 'không bật huỳnh: về 0');
  // pano phẳng (5): liền 1 tấm, không khung; ghép chéo (6): 4 mảnh có mối 45° (2D vẽ hình thang)
  const fr = hs => K.model(K.normalize({...K.sample(), opt: {pano: true, hs}})).filter(b => b.k === 'front' && !/Tay nắm/.test(b.n));
  assert.ok(fr(5).some(b => b.fh) && fr(5).some(b => /lõi pano/.test(b.n)) && !fr(5).some(b => b.fp) && fr(5).filter(b => !/lõi/.test(b.n)).every(b => b.fh), 'pano phẳng: 1 khung liền + lõi lõm, không mối'); assert.ok(!fr(7).some(b => /lõi pano|mt/.test(b.n) || b.fp || b.fh), 'cánh phẳng trơn'); assert.equal(K.decode(K.encode(K.normalize({...K.sample(), opt: {pano: true, hs: 7}}))).opt.hs, 7); assert.ok(!fr(0).some(b => b.fp), 'ghép vuông không mối chéo'); assert.ok(fr(6).filter(b => b.fp).length >= 4 && fr(6).filter(b => b.fp).every(b => b.fp.w.length === 4 && b.fp.u.length === 4), 'ghép chéo: mảnh khung là đa giác hình thang (3D đùn cùng hình)');
  const dr = hs => K.drawSvg(K.normalize({...K.sample(), opt: {pano: true, hs}}), null, true), diag = x => (x.match(/<path d="M[^"]*L[^"]*L[^"]*L[^"]*Z"/g) || []).length;
  assert.ok(diag(dr(6)) > diag(dr(0)) && diag(dr(6)) > diag(dr(5)), '2D ghép chéo có mối chéo ở góc');
  for (const hs of [0, 1, 2, 3, 4, 5, 6, 7]) assert.match(K.drawSvg(K.normalize({...K.sample(), opt: {pano: true, hs}}), null, true), /<svg/);
});

test('thống kê chi tiết: đá, ốp, gạch, LED, tay nắm / núm khớp khối 3D; kiểu lắp chậu lưu qua link', () => {
  const st = K.normalize(K.sample()); st.bs = {...st.bs, k: 2, tw: 300, th: 200, m: 2};
  const M = K.model(st), S = K.stats(st, M), Q = K.qty(st, M);
  assert.equal(S.stone, Q.ctArea); assert.equal(S.tiles, Q.tiles); assert.equal(S.clad, Q.bsArea);
  const hd = M.filter(b => /^Tay nắm/.test(b.n)), led = M.filter(b => b.k === 'led');
  assert.ok(S.handles + S.knobs === hd.length && hd.length > 0 && S.knobs > 0 && S.handles > 0);
  assert.equal(S.ledN, led.length); assert.equal(S.ledLen, led.reduce((a, b) => a + b.u[1] - b.u[0], 0)); assert.ok(S.ledN > 0);
  assert.match(K.statsHtml(st), /Núm[^]*Tay nắm|Tay nắm[^]*Núm/);
  const sk = st.walls[0].lo.find(x => x.t === 'chau'); sk.mt = 2;
  const st2 = K.decode(K.encode(st)); assert.equal(st2.walls[0].lo.find(x => x.t === 'chau').mt, 2);
  const svg = K.drawSvg(st, null, true); assert.match(svg, /chậu lắp bán âm/); assert.match(svg, /Khoét chậu \d+ × \d+/); assert.match(svg, /Tổng đá/); assert.doesNotMatch(svg, /cách đầu tấm|\(sau khoét\)/);
  delete sk.mt; assert.match(K.drawSvg(st, null, true), /chậu lắp âm \(mặc định\)/);
});

test('thiết bị: đọc kết quả AI dạng dòng | (dùng chung với server), prompt có đủ loại', () => {
  const t = '1. bep | BHI-730 | Bosch | Bếp từ | 780 x 450 x 59 mm | 700 x 400 mm\n- **chau** | HS-8245 | Hafele | Chậu | 820 x 450 | 760 x 440\nrác | x\nxx | A | B | C\n';
  const L = K.parseEqLines(t);
  assert.deepEqual(L.map(x => [x.k, x.c, x.b, x.u]), [['bep', 'BHI-730', 'Bosch', '700 x 400 mm'], ['chau', 'HS-8245', 'Hafele', '760 x 440']]);
  assert.equal(K.normEqt(L).length, 2);
  const p = K.eqPrompt(['A1', 'B2']); assert.match(p, /"A1", "B2"/); assert.match(p, /LOẠI \| MÃ \| HÃNG \| TÊN/); assert.match(p, /mrb/); assert.match(K.eqPrompt(['A1'], 'ghi chú X'), /Thông tin thêm từ người dùng: ghi chú X/); assert.ok(!/Thông tin thêm/.test(p));
  assert.equal(require('../tu-bep').parseEqLines, K.parseEqLines);
});

test('góp ý 05/12: cánh phủ hồi tủ cao, nẹp giáp tường mỏng, mặt máy rửa bát = cánh, 1 tay nắm giá bát nâng, lợi gỗ tủ trên, tay nắm 2D = 3D', () => {
  const H = (M, f) => M.filter(f);
  // 1. hồi tủ cao không lòi trước cánh
  const M1 = K.model(K.normalize(K.sampleU()));
  for (const h of H(M1, b => b.n === 'Hồi' && b.m && b.m[1] === 'lo' && b.y[1] > 1500)) {
    const d = M1.filter(b => b.k === 'front' && b.m && b.m.join() === h.m.join());
    assert.ok(d.length && d.every(b => b.v[0] >= h.v[1] || b.u[1] <= h.u[0] + .5 || b.u[0] >= h.u[1] - .5), 'cánh nằm trước hồi (hồi giáp đá: cánh lọt bên cạnh)');
  }
  // 2. nẹp giáp tường: 1 tấm mỏng phẳng mặt cánh + 1 thân hồi đẩy ra
  const ME = K.model(K.normalize({...K.sample(), ends: [3, 0, 0]})), np = ME.find(b => b.n === 'Nẹp giáp tường');
  assert.ok(np && np.v[1] - np.v[0] === 18 && np.v[1] === ME.find(b => b.k === 'front' && b.n === 'Cánh').v[1], 'nẹp mỏng, phẳng mặt cánh');
  assert.ok(ME.some(b => b.n === 'Hồi' && b.m && b.hoi === undefined && b.x[1] - b.x[0] === 18 && b.x[1] === np.x[1]), 'hồi đẩy ra 1 thân');
  // 3. mặt máy rửa bát có khe hở như cánh + tay nắm
  const sb = K.normalize(K.sample()), li = sb.walls[0].lo.findIndex(x => x.t === 'mrbb');
  if (li >= 0) { const Mb = K.model(sb), mm = Mb.filter(b => b.n === 'Mặt máy'); assert.ok(mm.length && Mb.some(b => b.n === 'Tay nắm' && b.m[2] === mm[0].m[2])); }
  // 4. giá bát nâng 2 tầng: 1 tay nắm
  const s4 = K.normalize(K.sample()); s4.walls[0].up.push({t: 'sayn', w: 800});
  const i4 = s4.walls[0].up.length - 1, M4 = K.model(s4).filter(b => b.m && b.m[0] === 0 && b.m[1] === 'up' && b.m[2] === i4);
  if (M4.some(b => b.n === 'Cánh nâng')) assert.equal(M4.filter(b => b.n === 'Tay nắm').length, 1, 'chỉ 1 tay nắm');
  // 5. tủ trên: lợi gỗ trước hồi + cánh lọt ở đầu đó
  const M5 = K.model(K.normalize(K.sample())), lip = M5.filter(b => b.n === 'Lợi gỗ');
  assert.ok(lip.length && lip.every(b => b.v[1] - b.v[0] === 18), 'có lợi gỗ nhô 18 trước hồi tủ trên');
  const pair = M5.filter(b => b.n === 'Cánh' && b.m && b.m[1] === 'up').length; assert.ok(pair > 0);
  // 6. tay nắm: 2D theo khối 3D (núm vuông -> rect, không circle)
  const knob = K.model(K.normalize(K.sample())).filter(b => b.hk === 'knob');
  assert.ok(knob.every(b => b.rd && b.y[1] - b.y[0] === 20), "núm tròn Ø20 (06/12: 3D trụ, 2D tròn)");
});

test('đá thật dày 20 + kẹp lợi mặt dựng 20 (ghép mòi), đảo đủ 4 mép, cao mặt không đổi', () => {
  const st = K.normalize({...K.sample(), island: true}), M = K.model(st), V = K.lv(st);
  const sl = M.filter(b => b.k === 'stone' && b.n === 'Đá'), ap = M.filter(b => b.k === 'stone' && b.n === 'Kẹp lợi');
  assert.ok(sl.length && sl.every(b => b.y[1] - b.y[0] === 20 && b.y[1] === V.mat));
  assert.ok(ap.every(b => b.y[1] - b.y[0] === 20 && b.y[1] === V.mat - 20 && Math.min(b.u[1] - b.u[0], b.v[1] - b.v[0]) <= 20));
  assert.ok(ap.filter(b => b.w === 3).length >= 4, 'đảo kẹp lợi 4 mép');
  assert.ok(K.stats(st).apron > 0);
  assert.match(K.drawSvg(st, null, true), /kb-mitre/);
});

test('LED đáy tủ trên: rãnh / khấu đúng đường LED – chỗ LED đi qua đều khoét thông, ngoài đường LED không có rãnh thừa (L, U, cả 2 góc)', () => {
  for (const mk of [K.sampleL, K.sampleU]) {
    const st = mk(), M = K.model(st), V0 = K.lv(st).upB, T = 1;
    const leds = M.filter(b => b.n === 'LED âm đáy tủ trên');
    assert.ok(leds.length >= 2);
    // đường rãnh (thế giới) = LED nở 2 mỗi phía
    const path = leds.map(l => ({x: [l.x[0] - 2, l.x[1] + 2], z: [l.z[0] - 2, l.z[1] + 2]}));
    const ov = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
    const inPath = (b, tol = 2.5) => path.some(p => b.x[0] >= p.x[0] - tol && b.x[1] <= p.x[1] + tol && b.z[0] >= p.z[0] - tol && b.z[1] <= p.z[1] + tol);
    const up = M.filter(b => b.k === 'body' && b.m?.[1] === 'up' && b.y[0] <= V0 + 1 && b.y[1] > V0 + 9);
    for (const b of up) for (const p of path) {
      const ox = ov(b.x, p.x), oz = ov(b.z, p.z); if (ox <= 3 || oz <= 3) continue;   // chỉ khối thật sự nằm trên đường LED (bỏ chạm mép)
      if (b.n === 'Đáy') { assert.ok(b.y[0] >= V0 + 9 - T, 'đáy trên đường LED phải còn 9: ' + [b.x, b.z]); continue; }
      const a = b.x[1] - b.x[0] < b.z[1] - b.z[0] ? 'x' : 'z';   // tấm đứng: khấu theo trục dọc mặt tấm
      const ax = a === 'x' ? 'z' : 'x', need = [Math.max(b[ax][0], p[ax][0]), Math.min(b[ax][1], p[ax][1])];
      assert.ok(b.ct?.some(c => c.a === ax && c.r[0] <= need[0] + T && c.r[1] >= need[1] - T && c.y[0] <= V0 + T && c.y[1] >= V0 + 9 - T), b.n + ' cắt ngang đường LED mà không khoét: ' + [b.x, b.z]);
    }
    // không khấu thừa: mọi mảnh đáy còn 9 và mọi khấu 9 đều nằm trong đường LED
    for (const b of M.filter(b => b.n === 'Đáy' && b.m?.[1] === 'up' && Math.abs(b.y[0] - V0 - 9) < 1)) assert.ok(inPath(b), 'rãnh đáy thừa ngoài đường LED: ' + [b.x, b.z]);
    for (const b of M.filter(b => b.ct)) for (const c of b.ct.filter(c => c.y[1] - c.y[0] === 9 && Math.abs(c.y[0] - V0) < 3)) {
      const ax = c.a, ot = ax === 'x' ? 'z' : 'x';
      assert.ok(path.some(p => c.r[0] >= p[ax][0] - 2.5 && c.r[1] <= p[ax][1] + 2.5 && ov(b[ot], p[ot]) > 0), 'khấu thừa ngoài đường LED: ' + b.n + [c.r]);
    }
  }
});

test('GDCabinet.method giữ đúng luật sản xuất đã chốt', () => {
  const M = require('../tu-core').method, K = require('../tu-bep');
  assert.equal(M.stone, 20); assert.equal(M.apron, 20);
  assert.deepEqual(M.back, {t: 8, inset: 12});
  assert.equal(M.plinth, 100); assert.equal(M.counter, 850); assert.equal(M.gap, 600);
  assert.equal(K.H.da, 40); assert.ok(Object.isFrozen(M) && Object.isFrozen(M.back));
  assert.equal(require('../tu-core').methodOf({opt: {khe: true}}).nep, 20);
  assert.equal(require('../tu-core').methodOf({opt: {}}).nep, 40);
});

test('R&D 05/12 (A): mạch mặt đá kéo được cả trên mặt bằng, mặt đứng và bản thống kê (data-jk="ct")', () => {
  const s3 = K.normalize(K.sample()); s3.walls[0].len = 5200; s3.walls[0].lo.push({t: 'nk', w: 600}, {t: 'nk', w: 600}); const t3 = K.normalize(s3);
  const svg = K.drawSvg(t3, null, true), cnt = (re, s) => (s.match(re) || []).length;
  assert.ok(cnt(/data-jk="ct"/g, svg) >= 3, 'có tay kéo mạch đá ở mặt đứng + mặt bằng + thống kê');
  assert.ok(/data-jk="ct"[^>]*data-ax="/.test(svg), 'mặt bằng có tay kéo theo trục dãy');
  assert.match(svg, /data-jl="plan"/, 'bản thống kê có lớp tay kéo mạch');
});

test('R&D 05/12 (B): tủ lạnh sát tủ thấp dùng hồi tủ thấp (chỉ còn đoạn hồi trên); đứng riêng thì hồi suốt', () => {
  const mk = lo => { const s = K.sampleL(); s.walls[1].up = []; s.walls[1].lo = lo; return K.normalize(s); };
  const hoiTl = (st, i) => K.model(st).filter(b => b.w === 1 && b.m && b.m[1] === 'lo' && b.m[2] === i && b.n === 'Hồi').sort((p, q) => p.u[0] - q.u[0]);
  const a = mk([{t: 'tl', w: 960, h: 1800, d: 650}, {t: 'chau', w: 600}]), h = hoiTl(a, 0);
  assert.equal(h.length, 2); assert.equal(h[0].y[0], 0, 'đầu hở: hồi suốt'); assert.equal(h[1].y[0], 830, 'phía tủ thấp: chỉ còn đoạn trên 830');
  assert.deepEqual(K.audit(a), []);
  const b = mk([{t: 'canh', w: 600}, {t: 'tl', w: 960, h: 1800, d: 650}]), g = hoiTl(b, 1);
  assert.equal(g[0].y[0], 830); assert.equal(g[1].y[0], 0); assert.deepEqual(K.audit(b), []);
  const c = mk([{t: 'tl', w: 960, h: 1800, d: 650}]); assert.ok(hoiTl(c, 0).every(x => x.y[0] === 0));
});

test('R&D 05/12 (C): lợi gỗ tủ trên màu cánh; giáp góc L thay bằng nẹp góc 18 màu cánh, vát 45° chữ V với nẹp tủ góc (R&D 06/12)', () => {
  const st = K.normalize(K.sampleL()), M = K.model(st), up = M.filter(b => b.m && b.m[1] === 'up' && /^(Lợi gỗ|Nẹp góc)$/.test(b.n));
  assert.ok(up.length && up.filter(b => b.w === 1 || b.n === 'Lợi gỗ').every(b => b.bo), 'mọi lợi gỗ / nẹp tủ trên mang cờ màu cánh');
  const nep = up.filter(b => b.n === 'Nẹp góc' && b.w === 1);
  assert.equal(nep.length, 1); assert.equal(nep[0].u[1] - nep[0].u[0], 36, 'nẹp góc 18 + ô vát 18'); assert.equal(nep[0].pl.length, 4, 'nẹp vát (đa giác)');
  const q = M.find(b => b.n === 'Nẹp góc' && b.w === 0 && b.m[1] === 'up'), v = M.find(b => b.n === 'Ván che góc' && b.w === 0 && b.m[1] === 'up');
  assert.ok(q.pl && v.x[1] === q.x[0], 'nẹp tủ góc vát, ván che nhường ô góc'); assert.equal(nep[0].v[1], K.D.up, 'phẳng mặt cánh');
  assert.ok(!up.some(b => b.n === 'Lợi gỗ' && b.w === 1 && b.u[1] > 2000), 'không còn lợi gỗ ở góc');
  assert.deepEqual(K.audit(st), []);
});

test('Cao / sâu riêng từng tủ trên / tủ cao: giữ qua link, dựng 3D đúng; tủ dưới bỏ qua', () => {
  const st = K.sample(), up = st.walls[0].up.findIndex(x => K.TYPES[x.t].g === 'up' && !K.TYPES[x.t].corner && K.TYPES[x.t].f !== 'bo');
  assert.ok(up >= 0);
  st.walls[0].up[up].h = 500; st.walls[0].up[up].d = 420; st.walls[0].lo[1].h = 500;
  const s2 = K.decode(K.encode(K.normalize(st)));
  assert.equal(s2.walls[0].up[up].h, 500); assert.equal(s2.walls[0].up[up].d, 420);
  assert.equal(s2.walls[0].lo[1].h, undefined, 'Tủ dưới không có cao riêng');
  const V = K.lv(s2), mine = K.model(s2).filter(b => String(b.m) === String([0, 'up', up]) && b.k !== 'cap');
  assert.equal(Math.min(...mine.filter(b => b.k === 'body').map(b => b.y[0])), V.top - 500, 'Đáy nâng, đỉnh theo trương');
  assert.equal(Math.max(...mine.filter(b => b.k === 'front').map(b => b.v[1])), 420, 'Mặt cánh ở sâu riêng');
  assert.deepEqual(K.audit(s2), []);
});

test('2 tủ kề khác sâu: hồi tủ sâu phi thẳng lên trần bít bậc trương', () => {
  const up = (st, m, u) => K.model(st).filter(b => b.n === 'Hồi' && b.m.join() === m && Math.abs(b.u[0] - u) < 1)[0].y[1];
  const s1 = K.normalize(K.sampleL());
  assert.equal(up(s1, '1,lo,1', 1308), s1.ceil, 'tủ kho sâu cạnh tủ trên');
  assert.ok(up(s1, '1,up,1', 1326) < s1.ceil, 'tủ trên nông dừng ở nóc');
  const st = K.normalize(K.sampleL()); st.walls[0].up[2].d = 450; const s2 = K.normalize(st);
  assert.equal(up(s2, '0,up,2', 1875), s2.ceil); assert.equal(up(s2, '0,up,2', 2482), s2.ceil);
  assert.deepEqual(K.audit(s2), []);
});
