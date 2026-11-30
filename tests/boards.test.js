const test = require('node:test');
const assert = require('node:assert/strict');
const {handleBoards} = require('../boards');

function setup() {
  const db = new Map();
  const store = {get: async k => db.get(k) ?? null, put: async (k, v) => { db.set(k, structuredClone(v)); }};
  const call = (dataKey, method, url, body) => new Promise(resolve => handleBoards({method, headers: {}}, null, url,
    {store, dataKey, readJsonBody: async () => body, sendJson: (r, status, data) => resolve({status, data})}));
  return {call, db};
}

test('bảng trắng: lưu theo dự án, lọc đối tượng sai, chống ghi đè, mỗi tài khoản riêng', async () => {
  const {call} = setup();
  assert.deepEqual((await call('a', 'GET', '/api/boards/p1')).data.items, []);
  const items = [{id: 'note1', t: 'note', x: 10.04, y: 20, w: 200, h: 200, text: 'Ghi chú', color: '#fde68a', bold: true, align: 'center', locked: true, groupId: 'grp-1'},
    {t: 'img', x: 0, y: 0, w: 300, h: 200, name: 'abc.webp'}, {t: 'img', name: '../hack'}, {t: 'script'},
    {t: 'line', pts: [[0, 0], [100, 50]], dash: 'dashed', arrowStart: 'circle', arrowEnd: 'arrow'},
    {t: 'text', text: 'x', color: 'red;', align: 'justify', dash: 'wavy'}];
  const r = await call('a', 'POST', '/api/boards/p1', {items, baseAt: 0});
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.items.map(i => i.t), ['note', 'img', 'line', 'text']);
  assert.equal(r.data.items[0].x, 10);
  assert.equal(r.data.items[0].bold, true);
  assert.equal(r.data.items[0].align, 'center');
  assert.equal(r.data.items[0].locked, true);
  assert.equal(r.data.items[0].groupId, 'grp-1');
  assert.equal(r.data.items[2].arrow, true);
  assert.equal(r.data.items[2].dash, 'dashed');
  assert.equal(r.data.items[2].arrowStart, 'circle');
  assert.equal(r.data.items[3].color, undefined, 'Màu sai bị bỏ');
  assert.equal(r.data.items[3].align, undefined, 'Căn lề lạ bị bỏ');
  assert.equal(r.data.items[3].dash, undefined, 'Kiểu nét lạ bị bỏ');
  assert.equal((await call('a', 'GET', '/api/boards/p2')).data.items.length, 0, 'Dự án khác: bảng khác');
  assert.equal((await call('b', 'GET', '/api/boards/p1')).data.items.length, 0, 'Tài khoản khác: bảng khác');
  assert.equal((await call('a', 'POST', '/api/boards/p1', {items: [], baseAt: 1})).status, 409, 'Bản cũ hơn: không ghi đè im lặng');
  assert.equal((await call('a', 'POST', '/api/boards/p1', {items: [], baseAt: 1, force: true})).status, 200);
  assert.equal((await call('a', 'GET', '/api/boards/..%2F')).status, 400);
});
