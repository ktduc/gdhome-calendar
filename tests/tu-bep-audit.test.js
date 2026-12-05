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
for (let hs = 0; hs <= 6; hs++) CASES['huỳnh ' + hs] = () => mk(K.sampleU, s => { s.opt.pano = true; s.opt.hs = hs; });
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
