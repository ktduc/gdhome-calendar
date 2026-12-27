const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../ve-hien-trang-core.js'), L = require('../bo-tri-core.js'), {handleCabinetPlans, keyFor} = require('../cabinet-plans');
const home = () => require('./can-ho-mau.js')(C);

test('đo cả căn: phòng kề, chia phòng, tường chung đi theo, cảnh báo chồng', () => {
  const p = C.newPlan(), f = p.floors[0], a = C.rectRoom(0, 0, 4000, 3000, 'A');
  f.rooms = [a];
  const b = C.attachRoom(p, f, a, 1, {w: 3000, h: 5000}, 'B');
  f.rooms.push(b);
  assert.deepEqual(C.auditFloor(p, f).warn, []);
  assert.equal(C.auditFloor(p, f).w, 4000 + 140 + 5000 + 280);
  C.withShared(p, f, a, () => C.setSegLength(a, 0, 4500, 'square'));
  assert.equal(Math.min(...b.pts.map(q => q[0])), 4640, 'tường chung đi theo, khe vẫn 140');
  a.segs[1] = {t: 140}; C.withShared(p, f, a, () => { a.segs[1] = {t: 220}; }, 1);
  assert.equal(Math.min(...b.pts.map(q => q[0])), 4720, 'đổi dày tường chung');
  const two = C.splitRoom(a, 0, 2000, 100, 'A2');
  assert.equal(Math.round(C.area(two[0]) + C.area(two[1])), 4400 * 3000);
  assert.equal(C.splitRoom(a, 0, 20, 100), null, 'sát góc: không chia');
  b.pts = b.pts.map(q => [q[0] - 1000, q[1]]);
  assert.match(C.auditFloor(p, f).warn.join(), /chồng lên/);
  b.pts = b.pts.map(q => [q[0] + 1030, q[1]]);
  assert.deepEqual(C.snapRoom(p, f, b, 100), [-30, 0], 'kéo gần thì dính đúng bề dày tường');
});

test('tường chung vẽ 1 lần: không nét nào nằm trong bụng tường phòng bên', () => {
  const p = home(), f = p.floors[0], prims = C.floorPrimitives(p, f, {dims: false});
  const mid = q => [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2];
  for (const q of prims.filter(q => q.layer === 'TUONG' && q.t === 'line')) for (const r of f.rooms) {
    const m = mid(q), xs = r.pts.map(v => v[0]), ys = r.pts.map(v => v[1]);
    assert.ok(!(m[0] > Math.min(...xs) + 1 && m[0] < Math.max(...xs) - 1 && m[1] > Math.min(...ys) + 1 && m[1] < Math.max(...ys) - 1), 'nét tường lọt vào ' + r.name);
  }
  assert.deepEqual(C.auditFloor(p, f).warn, []);
});

test('kết cấu: cột, thang, dầm có nét riêng, đúng layer GD HOME', () => {
  const p = home(), f = p.floors[0];
  for (const k of Object.keys(C.STRUCT)) { const d = C.STRUCT[k], q = C.structPrims({id: 'x', kind: k, x: 0, y: 0, w: d.w, h: d.h, z: d.z}, 150); assert.ok(q.length > 1, k); }
  const dxf = C.toDxf(L.prims(p, f, [L.make('ao', {x: 6000, y: 300})]));
  for (const n of ['-GD-TUONG', '-GD-CUA SO', '-GD-BE TONG', '-GD-DO NOI THAT']) assert.ok(dxf.includes('\r\n' + n + '\r\n'), n);
  // AutoCAD 2022 chỉ mở khi: R2000 (tên layer có dấu cách), mã đối tượng không trùng, layer có kiểu in (390 -> F) – đã thử thật bằng accoreconsole 28/12/2026
  const L2 = dxf.split('\r\n'), code = c => L2.filter((v, i) => i % 2 && L2[i - 1] === c), ids = code('5');
  assert.ok(dxf.includes('AC1015') && dxf.includes('ACDBPLACEHOLDER'));
  assert.equal(new Set(ids).size, ids.length, 'mã đối tượng không trùng');
  assert.equal(code('390').length, code('0').filter(v => v === 'LAYER').length);
  assert.equal(C.structOnSeg(p, f.rooms[0], 2, f.columns[0]).into, 400, 'cột nhô vào phòng 400');
});

test('đồ: tự xoay lưng vào tường, dính góc, giữ mặt lưng', () => {
  const p = home(), f = p.floors[0], g = L.snap(p, f, [], L.make('giuong', {x: 6700, y: 1650}));
  assert.deepEqual([g.x, g.y, g.rot], [6850, 1650, 90], 'tường phải: xoay 90, lưng sát x = 7900');
  const t = L.snap(p, f, [], L.make('ao', {x: 5300, y: 380}));
  assert.deepEqual([t.x, t.y, t.rot], [5200, 300, 0], 'dính góc trái phòng ngủ 2');
  const c = L.snap(p, f, [], L.make('cua', {x: 4240, y: 6000}));
  assert.equal(c.d, 100, 'cửa mới dày bằng tường');
});

test('soát: chồng, đè tường, vướng cửa, chật lối; dữ liệu lạ bị bỏ', () => {
  const p = home(), f = p.floors[0], text = list => L.audit(p, f, list).warn.map(w => w.text).join('\n');
  assert.equal(text([L.make('giuong', {x: 6850, y: 1650, rot: 90})]), '');
  assert.match(text([L.make('bantra', {x: 2000, y: 4000}), L.make('ghe', {x: 2300, y: 4000})]), /chồng lên/);
  assert.match(text([L.make('ao', {x: 4500, y: 1500})]), /đè vào tường/);
  assert.match(text([L.make('giay', {x: 1200, y: 400})]), /mở ra vướng/);
  assert.match(text([L.make('ao', {x: 5200, y: 300}), L.make('khoi', {x: 5200, y: 1300, w: 1500})]), /chỉ còn 400/);
  assert.match(text([L.make('sofa3', {x: -3000, y: 0})]), /ngoài phòng/);
  const n = L.normalize({site: 'ab', floors: {f1: {items: [{t: 'xx'}, {t: 'ao', x: 'a', w: 1e9, name: 'T'}, {t: 'constructor'}]}, '__proto__x y': {}}});
  assert.equal(n.floors.f1.items.length, 1); assert.equal(n.floors.f1.items[0].w, 30000); assert.equal(n.floors.f1.items[0].x, 0);
  for (const t of Object.keys(L.TYPES)) for (const q of L.itemPrims(L.make(t, {rot: 30, mir: true}))) assert.ok(!JSON.stringify(q).includes('null'), t + ': nét hỏng');
});

test('tủ thật từ bản vẽ tủ: hình chiếu bằng lấy từ khối 3D', () => {
  const K = require('../tu-bep.js'), r = L.cabFootprint(K.model(K.normalize(K.sample())));
  assert.ok(r.fp.length >= 2 && r.w > 2000 && r.d >= 600);
  assert.equal(L.cabFootprint([{k: 'wall', x: [0, 9], z: [0, 9], m: [0]}]), null);
});

test('layout lưu kho riêng, không lẫn bản vẽ tủ', async () => {
  const mem = new Map(), store = {get: async k => mem.get(k) ?? null, put: async (k, v) => { mem.set(k, v); }};
  let out;
  const call = (method, url, body, set) => handleCabinetPlans({method}, null, url, {store, dataKey: 'u', readJsonBody: async () => body, sendJson: (r, s, d) => { out = {s, d}; }, set});
  await call('POST', '/api/layouts/p1', {plans: [{id: 'a', kind: 'bt', name: 'PA1', data: {site: 's'}}], baseAt: 0}, 'layouts');
  assert.equal(out.s, 200); assert.equal(out.d.plans[0].name, 'PA1');
  await call('GET', '/api/cabinet-plans/p1');
  assert.equal(out.d.plans.length, 0);
  assert.notEqual(keyFor('u', 'p1'), keyFor('u', 'p1', 'layouts'));
});

// Căn méo góc (số tự đặt): bếp 135°, phòng ngủ tường xiên
const meo = () => {
  const p = C.newPlan(), f = p.floors[0], mk = (id, name, pts, openings = []) => ({...C.rectRoom(0, 0, 1000, 1000, name), id, name, pts, openings: openings.map((o, i) => ({id: id + i, hinge: 'l', swing: 'in', ...o}))});
  f.rooms = [mk('a', 'Phòng khách + bếp', [[0, 0], [4400, 0], [4400, 7000], [900, 7000], [-900, 5400], [0, 4400]], [{seg: 0, at: 2600, w: 950, type: 'door'}, {seg: 2, at: 1200, w: 1400, type: 'window'}]),
    mk('b', 'Phòng ngủ', [[4600, 0], [9200, 0], [9200, 3800], [4600, 5200]], [{seg: 3, at: 300, w: 850, type: 'door'}])];
  return {p, f};
};
const inRoom = (r, q) => q.every(v => C.pointInPoly(v, r.pts) || C.segCount(r) && Array.from({length: C.segCount(r)}, (_, i) => { const [a, b] = C.segEnds(r, i), d = C.unit(C.sub(b, a)); return Math.abs(d[0] * (v[1] - a[1]) - d[1] * (v[0] - a[0])); }).some(e => e < 2));

test('tường chéo: hệ tủ nối góc 135°, đồ ôm lưng, kéo đầu qua góc', () => {
  const {p, f} = meo(), run = {...L.make('bep'), run: {room: 'a', s: 11400 + 500, len: 4800}, w: 4800}, g = L.runGeom(f, run);
  assert.equal(g.legs.length, 2); assert.equal(g.tight, false);
  assert.ok(inRoom(f.rooms[0], g.outline), 'hệ tủ nằm trọn trong phòng');
  // mặt trước 2 đoạn gặp nhau đúng 1 điểm, cách mỗi tường đúng chiều sâu
  for (const l of g.legs) assert.ok(Math.abs(Math.abs((g.front[1][0] - l.a[0]) * l.n[0] + (g.front[1][1] - l.a[1]) * l.n[1]) - 600) < 1);
  run.eq = L.autoEq(f, run); assert.equal(L.audit(p, f, [run]).warn.length, 0, JSON.stringify(L.audit(p, f, [run]).warn));
  const more = L.dragEnd(f, run, 1, [-500, 5000]); assert.ok(more.run.len > run.run.len);
  const left = L.dragEnd(f, run, 0, [4000, 7000]); assert.equal(Math.round(left.run.s + left.run.len), Math.round(run.run.s + run.run.len), 'đầu kia đứng yên');
  for (const k of ['I', 'L', 'U']) assert.equal(L.runGeom(f, L.runShape(f, run, k)).legs.length, {I: 1, L: 2, U: 3}[k]);
  const ao = L.setMode(p, f, [], L.make('ao', {x: 7600, y: 3700, w: 2000}), 'hug'), [q] = L.prep(p, f, [ao]);
  assert.equal(ao.rot % 90, 0, 'mặt giữ thẳng theo nhà'); assert.ok(q._g.outline.length >= 4 && inRoom(f.rooms[1], q._g.outline), 'lưng cắt theo tường xiên');
  const back = L.normalize(JSON.parse(JSON.stringify({floors: {x: {items: [run, ao]}}}))).floors.x.items; assert.equal(back[0].run.len, 4800); assert.equal(back[1].hug, true); assert.ok(!('_g' in back[1]));
});

test('tự bố trí: không vướng, không đè, đúng loại phòng, đổi phương án, theo khảo sát', () => {
  const A = require('../bo-tri-auto.js'), {p, f} = meo(), h = home(), kd = (q, fl, o) => A.furnishFloor(q, fl, [], o);
  assert.deepEqual(['P. Ngủ Master', 'WC 1', 'Phòng khách + bếp', 'Lô gia', 'Phòng bé'].map(A.kindOf), ['ngu', 'wc', 'khachbep', 'bancong', 'khac']);
  for (const [q, fl] of [[p, f], [h, h.floors[0]]]) for (const pick of [0, 1, 2]) {
    const l = kd(q, fl, {pick}), w = L.audit(q, fl, l).warn.filter(x => /chồng|đè|mở ra vướng|ngoài phòng|che cửa/.test(x.text));
    assert.deepEqual(w.map(x => x.text), [], 'phương án ' + pick);
    for (const t of ['bep', 'giuong', 'ao', 'dhl', 'dhn']) assert.ok(l.some(i => i.t === t), t + ' pa ' + pick);
  }
  assert.notDeepEqual(kd(p, f, {pick: 0}).map(i => [i.t, i.x, i.y]), kd(p, f, {pick: 1}).map(i => [i.t, i.x, i.y]));
  const w = A.wishFrom({bep_thiet_bi: ['rua_bat'], pn_phong: [{who: 'vo_chong', bed: '1m4', items: []}], pk_sofa: 'van', dieu_hoa: 'am_tran'}), l = kd(p, f, {wish: w});
  assert.ok(l.find(i => i.t === 'bep').eq.some(q => q.k === 'rua')); assert.equal(l.find(i => i.t === 'giuong').w, 1500); assert.ok(l.some(i => i.t === 'dho') && !l.some(i => i.t === 'sofaL'));
  const only = A.furnishFloor(p, f, [L.make('ghe', {id: 'giu', x: 6500, y: 2000})], {only: ['a']}); assert.ok(only.some(i => i.id === 'giu'), 'phòng khác giữ nguyên');
});

test('tờ in: nhận khu rời, chọn tỉ lệ chuẩn lớn nhất, đồng bộ cả bộ, dim tự động cộng đủ', () => {
  const SH = require('../bo-tri-sheet.js'), {p, f} = meo();
  assert.equal(SH.clusters(p, f).length, 1);
  p.floors.push({...f, id: 't2', name: 'Tầng 2', rooms: [f.rooms[0], {...f.rooms[1], id: 'c', pts: f.rooms[1].pts.map(([x, y]) => [x + 9000, y])}]});
  assert.equal(SH.clusters(p, p.floors[1]).length, 2);
  const ctx = {plan: p, floors: {}, show: {}}, sh = SH.autoSheets(ctx), lay = SH.layout(ctx, sh, true);
  assert.equal(new Set(lay.map(r => r.scale)).size, 1, 'cả bộ 1 tỉ lệ');
  for (const r of lay) { assert.ok(SH.SCALES.includes(r.scale) && !r.over); const A = SH.PAPER[r.dir].area; for (const q of r.slots) assert.ok(q.x >= A.x - .1 && q.x + q.w <= A.x + A.w + .1 && q.y + q.h <= A.y + A.h + .1, 'nằm trong giấy'); }
  assert.match(SH.titleOf(p, {floor: 't2', rooms: ['a']}), /Tầng 2 - Phòng khách/);
  const big = SH.arrange(ctx, {dir: 'ngang', zones: [{floor: 't2', rooms: []}]}, 20); assert.equal(big.over, true);
  const h = home(), hf = h.floors[0], d = L.autoDims(h, hf, [L.make('ao', {x: 5200, y: 300})], {scale: 50}).filter(q => q.t === 'text').map(q => Number(q.s));
  assert.ok(d.includes(2000) || d.includes(1800) || d.length >= 2, 'có dim rộng tủ: ' + d);
});

test('khung tên: Bìa 3D và tờ Layout cùng 1 nguồn hồ sơ dự án', () => {
  const I = require('../project-info.js'), pr = {name: 'DA', profile: {customer: 'Chủ mẫu', buildingType: 'Chung cư', address: 'Hà Nội'}}, i = I.of(pr), v = require('../tool-nho-page').fromProject(pr);
  assert.equal(i.work, 'Thiết kế thi công nội thất căn hộ chung cư'); assert.deepEqual([v.v1, v.v2, v.v3], [i.owner, i.work, i.addr]);
  assert.equal(I.of({name: 'x', profile: {buildingType: 'Khác'}}).work, 'Thiết kế thi công nội thất');
});
test('tủ lạnh luôn ở đầu hệ tủ bếp: tự xếp, kéo, đổi dài, đổi dáng', () => {
  const {f} = meo(), r = f.rooms[0], P = r.pts.reduce((s, _, i) => s + C.segLen(r, i), 0);
  const atEnd = it => { const g = L.runGeom(f, it), q = it.eq.find(z => z.k === 'lanh'); return L.fridgeEnds(g).some(e => Math.abs(e - q.at) < 30); };
  for (let s = 0; s < P; s += 700) for (const len of [2600, 3600, 4800]) {
    let it = L.make('bep', {run: {room: r.id, s, len}, eq: ['lanh', 'chau', 'bep'].map(k => ({k, at: 0}))}); const g = L.runGeom(f, it); if (!g || !L.fridgeEnds(g).length) continue;
    it = {...it, eq: L.autoEq(f, it)}; assert.ok(atEnd(it), 'tự xếp ' + s + '/' + len);
    const mid = g.at; it = L.moveEq(f, it, 'lanh', mid); assert.ok(atEnd(it), 'kéo vào giữa vẫn về đầu');
    const it2 = L.settle(f, {...it, w: len + 600, run: {...it.run, len: len + 600}}); if (L.fridgeEnds(L.runGeom(f, it2) || g).length) assert.ok(atEnd(it2), 'kéo dài');
  }
});

test('tivi theo khoảng xem, đổi loại giữ lưng, gióng trục, đồ đi theo bản đo', () => {
  const p = C.newPlan(), f = p.floors[0], room = C.rectRoom(0, 0, 5000, 4000, 'Khách'); f.rooms = [room]; room.id = 'k';
  const tv = L.make('tivi', {id: 'tv', x: 2500, y: 200, w: 2400, rot: 0}), so = L.make('sofa3', {id: 'so', x: 2300, y: 3550, rot: 180});
  const i = L.tvInfo(p, f, [tv, so], tv); assert.ok(i.dist > 3000 && i.dist < 3700, 'khoảng xem ' + i.dist); assert.equal(i.inch, 85); assert.ok(i.max > i.inch);
  assert.ok(L.tvInfo(p, f, [{...tv, w: 1200}, so], {...tv, w: 1200}).inch <= 50, 'không rộng hơn kệ');
  assert.equal(L.normalize(JSON.parse(JSON.stringify({floors: {a: {items: [{...tv, inch: 85}]}}}))).floors.a.items[0].inch, 85);
  const c = L.convert(p, f, [tv, so], so, 'sofaL'); assert.equal(c.id, 'so'); assert.equal(c.t, 'sofaL'); assert.ok(Math.abs(c.y + c.d / 2 - (so.y + so.d / 2)) < 60, 'lưng đứng yên');
  assert.equal(L.convert(p, f, [tv, so], so, 'giuong'), so, 'khác họ thì không đổi');
  assert.deepEqual(L.alignTo(tv, [so], 'doc').map(q => [q.x, q.y]), [[2500, 3550]]); assert.deepEqual(L.alignTo(tv, [so]).map(q => q.x), [2500], 'tự chọn trục gần thẳng');
  const base = L.baseOf(f); room.pts = [[0, 0], [5600, 0], [5600, 4300], [0, 4300]];
  const m = L.follow(base, f, [{...tv, x: 2400}, so, L.make('ghe', {id: 'gh', x: 4600, y: 3600})]); assert.deepEqual(m.items.map(q => [q.x, q.y]), [[2400, 200], [2300, 3850], [5200, 3900]], 'theo 2 tường gần nhất'); assert.equal(m.n, 2);
  room.pts.push([-300, 2000]); assert.deepEqual(L.follow(base, f, [tv]).odd, ['Khách'], 'đổi dáng thì báo');
});

test('bộ màu: 20 màu mỗi bộ, đủ nhóm', () => {
  const {COLOR_PALETTES: P, PALETTE_NAMES: N, PALETTE_GROUPS: G} = require('../palettes.js');
  assert.deepEqual(Object.values(G).flat().sort(), Object.keys(P).sort()); assert.deepEqual(Object.keys(N).sort(), Object.keys(P).sort());
  for (const [k, v] of Object.entries(P)) assert.equal(new Set(v.map(c => c.toUpperCase())).size, 20, k);
});
