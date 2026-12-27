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
