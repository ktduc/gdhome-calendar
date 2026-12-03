const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../tu-ao');

test('tủ áo: mẫu hợp lệ, link giữ nguyên phương án', () => {
  const st = W.normalize(W.sample());
  assert.deepEqual(W.warnings(st), []);
  assert.deepEqual(W.decode(W.encode(st)), st);
  const lua = W.normalize({...W.sample(), door: 'lua', top: false, khe: true});
  assert.deepEqual(W.decode(W.encode(lua)), lua);
  assert.equal(W.lv(lua).D, 650, 'cánh lùa sâu 650');
  assert.match(W.encode(st), /^[\w-]+$/);
});

test('tủ áo: dữ liệu lạ bị lọc, số đo kẹp trong khoảng', () => {
  assert.equal(W.decode('%%%'), null);
  const bad = W.normalize({len: 5, door: 'x', cols: [{w: 99999, it: [{t: 'toString', h: 1}, {t: 'nk', h: 99999}, {t: '<b>'}]}]});
  assert.equal(bad.len, 600);
  assert.equal(bad.door, 'mo');
  assert.deepEqual(bad.cols, [{w: 1500, lo: 0, it: [{t: 'nk', h: 2400}]}]);
});

test('tủ áo: cảnh báo công năng', () => {
  const st = W.normalize({len: 2400, top: false, cols: [{w: 1200, it: [{t: 'nk', h: 200}, {t: 'nk', h: 200}, {t: 'nk', h: 200}, {t: 'nk', h: 200}, {t: 'nk', h: 200}, {t: 'nk', h: 200}, {t: 'tn', h: 800}, {t: 'ket', h: 500}, {t: 'ke', h: 300}]}, {w: 400, it: [{t: 'ket', h: 500}]}]});
  const w = W.warnings(st).join('\n');
  assert.match(w, /Còn trống 800/);
  assert.match(w, /Cánh thân cao 2560 > 2400 dễ cong vênh/);
  assert.match(w, /Khoang 1: công năng cao 2800 > lòng tủ 2524/);
  assert.match(w, /thanh treo dài 1200 > 1000/);
  assert.match(w, /treo ngắn cao 800 < 850/);
  assert.match(w, /ngăn kéo cao tới 1318/);
  assert.match(w, /Khoang 2: két sắt cần khoang ≥ 450/);
  assert.match(w, /Chưa có khoang treo dài/);
});

test('tủ áo: FIT chia rộng khoang khớp tường, làm tròn 5', () => {
  for (const len of [1800, 2400, 2555, 3333, 5000]) {
    const st = W.autoFit(W.normalize({...W.sample(), len}));
    assert.equal(st.cols.reduce((a, c) => a + c.w, 0), len, 'khớp ' + len);
    assert.ok(st.cols.every(c => c.w >= 300 && c.w <= 1500));
  }
});

test('tủ áo: hình vẽ đủ mặt đứng ngoài / trong, mặt bằng, mặt cắt, dim', () => {
  for (const v of [W.sample(), {...W.sample(), door: 'lua'}, {...W.sample(), top: false}]) {
    const d = W.drawSvg(W.normalize(v), {c: 1, k: 0});
    assert.ok(!/NaN|undefined/.test(d));
    for (const t of ['MẶT ĐỨNG NGOÀI', 'MẶT ĐỨNG TRONG', 'MẶT BẰNG TỦ QUẦN ÁO', 'MẶT CẮT TỦ ÁO']) assert.ok(d.includes(t), t);
    assert.ok((d.match(/class="kb-dg"/g) || []).length > 20);
  }
  assert.match(W.summary(W.normalize(W.sample())), /Khoang 1 rộng 600: Treo dài 2024\nKhoang 2 rộng 900: Ngăn kéo 200 \+ Ngăn kéo 200 \+ Ngăn kéo 200 \+ Treo dài 1424/);
});

test('tủ áo: chia đều các khoang đã chọn, giữ tổng', () => {
  const st = W.normalize(W.sample()), tot = st.cols[0].w + st.cols[1].w;
  W.even(st, [0, 1]);
  assert.equal(st.cols[0].w + st.cols[1].w, tot);
  assert.ok(Math.abs(st.cols[0].w - st.cols[1].w) <= 1);
});

test('tủ áo: treo trên cùng kéo sát nóc, ngăn kéo lộ mặt', () => {
  const st = W.normalize({...W.sample(), cols: [{w: 900, lo: 2, it: [{t: 'nk', h: 200}, {t: 'nk', h: 200}, {t: 'nk', h: 200}, {t: 'tn', h: 1000}]}]});
  assert.match(W.summary(st), /Ngăn kéo 200 \+ Ngăn kéo 200 \+ Ngăn kéo 200 \+ Treo dài 1424 \+ lộ mặt 2 ngăn kéo/, 'treo ngắn 1000 kéo sát nóc thành treo dài');
  assert.equal(W.decode(W.encode(st)).cols[0].lo, 2);
  assert.equal(W.normalize({...st, cols: [{w: 600, lo: 2, it: [{t: 'ke', h: 300}]}]}).cols[0].lo, 2, 'giữ lựa chọn, vẽ thì chỉ lộ ngăn kéo thật');
  assert.match(W.drawSvg(st, null), /kb-handle/);
});
