const test = require('node:test');
const assert = require('node:assert/strict');
const {handleCabinetPlans, normalizeDoc, keyFor} = require('../cabinet-plans');

test('Bản vẽ tủ: chuẩn hoá bỏ loại lạ, id trùng, data hỏng', () => {
  const d = normalizeDoc({plans: [{id: 'a', kind: 'bep', name: '  Bếp  tầng 1 ', data: {len: 3000}}, {id: 'a', kind: 'ao'}, {id: 'b', kind: 'xx'}, {id: 'c', kind: 'giay', data: [1]}]});
  assert.deepEqual(d.plans.map(p => [p.id, p.kind, p.name, p.data]), [['a', 'bep', 'Bếp tầng 1', {len: 3000}], ['c', 'giay', '', null]]);
  assert.notEqual(keyFor('u', 'p1'), keyFor('u', 'p2'));
  assert.notEqual(keyFor('u1', 'p'), keyFor('u2', 'p'));
});

test('Bản vẽ tủ: lưu theo dự án, máy khác vừa lưu thì 409', async () => {
  const mem = new Map(), store = {get: async k => mem.get(k) ?? null, put: async (k, v) => { mem.set(k, v); }};
  const call = async (method, path, body) => {
    let out;
    await handleCabinetPlans({method}, null, path, {store, dataKey: 'u', readJsonBody: async () => body, sendJson: (res, status, data) => { out = {status, data}; }});
    return out;
  };
  const saved = await call('POST', '/api/cabinet-plans/p1', {plans: [{id: 'a', kind: 'bep', data: {x: 1}}], baseAt: 0});
  assert.equal(saved.status, 200);
  assert.equal((await call('GET', '/api/cabinet-plans/p1')).data.plans.length, 1);
  assert.equal((await call('GET', '/api/cabinet-plans/p2')).data.plans.length, 0, 'dự án khác riêng');
  assert.equal((await call('POST', '/api/cabinet-plans/p1', {plans: [], baseAt: saved.data.updatedAt - 1})).status, 409);
  assert.equal((await call('GET', '/api/cabinet-plans/..%2F')).status, 400);
});
