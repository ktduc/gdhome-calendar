const test = require('node:test');
const assert = require('node:assert');
const {createAccess} = require('../access');

function setup(envAdmins = ['boss@x.com'], envAllowed = []) {
  const db = new Map();
  const store = {get: async k => db.get(k) ?? null, put: async (k, v) => { db.set(k, v); }};
  const access = createAccess({envAdmins, envAllowed});
  access.reset();
  const call = (email, method, body) => new Promise(resolve => access.handle({method}, null, {store, email, readJsonBody: async () => body, sendJson: (res, status, data) => resolve({status, data})}));
  return {store, access, call};
}

test('phân quyền: danh sách trống = ai cũng vào; có danh sách thì chỉ mail trong danh sách + admin', async () => {
  const {store, access, call} = setup();
  await access.load(store);
  assert.equal(access.allowed('la@x.com'), true);
  assert.equal((await call('la@x.com', 'POST', {users: []})).status, 403, 'Không phải admin thì không sửa được');
  const r = await call('boss@x.com', 'POST', {users: [{email: ' NV@X.com ', name: 'NV', tools: ['/thong-ke', '/hack']}, {email: 'sai'}]});
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.users, [{email: 'nv@x.com', name: 'NV', tools: ['/thong-ke']}]);
  assert.equal(access.allowed('la@x.com'), false);
  assert.equal(access.allowed('nv@x.com'), true);
  assert.equal(access.allowed('boss@x.com'), true);
  assert.deepEqual(access.toolsFor('nv@x.com'), ['/thong-ke']);
  assert.equal(access.toolsFor('boss@x.com'), null);
  assert.equal(access.blockedApi('nv@x.com', '/api/staff'), true, 'Chưa có quyền Nhân viên thì chặn API');
  assert.equal(access.blockedApi('nv@x.com', '/api/project-hub/overview'), false);
  assert.equal(access.blockedApi('boss@x.com', '/api/staff'), false);
  assert.equal((await call('nv@x.com', 'GET')).data.users, undefined, 'Nhân viên không xem được danh sách');
});

test('phân quyền: chưa cấu hình admin thì người lưu đầu tiên giữ quyền', async () => {
  const {store, access, call} = setup([]);
  await access.load(store);
  assert.equal((await call('a@x.com', 'POST', {users: [{email: 'b@x.com', tools: []}]})).status, 200);
  assert.equal(access.isAdmin('a@x.com'), true);
  assert.equal((await call('b@x.com', 'POST', {users: []})).status, 403);
});
