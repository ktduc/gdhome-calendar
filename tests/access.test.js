const test = require('node:test');
const assert = require('node:assert');
const {createAccess} = require('../access');

const DAY = 864e5;
function setup(envAdmins = ['boss@x.com'], envAllowed = []) {
  const db = new Map(), clock = {t: Date.UTC(2026, 10, 1)};
  const store = {get: async k => db.get(k) ?? null, put: async (k, v) => { db.set(k, structuredClone(v)); }};
  const access = createAccess({envAdmins, envAllowed, now: () => clock.t});
  access.reset();
  const call = (email, method, body) => new Promise(resolve => access.handle({method}, null, {store, email, readJsonBody: async () => body, sendJson: (res, status, data) => resolve({status, data})}));
  return {store, access, call, clock};
}

test('phân quyền: người mới đăng nhập được ghi lại, dùng thử 7 ngày rồi bị chặn; gán nhân viên thì dùng lâu dài', async () => {
  const {store, access, call, clock} = setup();
  await access.load(store);
  assert.equal(access.allowed('la@x.com'), true, 'Lần đầu: được vào');
  await access.touch(store, 'la@x.com', 'Người Lạ');
  const seen = (await call('boss@x.com', 'GET')).data.seen;
  assert.equal(seen['la@x.com'].name, 'Người Lạ', 'Admin thấy người đã đăng nhập');
  clock.t += 6 * DAY;
  assert.equal(access.allowed('la@x.com'), true, 'Còn trong 7 ngày');
  clock.t += 2 * DAY;
  assert.equal(access.allowed('la@x.com'), false, 'Quá 7 ngày: chặn');
  await access.touch(store, 'la@x.com', 'Người Lạ');
  assert.equal(access.allowed('la@x.com'), false, 'Đăng nhập lại không làm mới hạn dùng thử');
  const r = await call('boss@x.com', 'POST', {users: [{email: ' LA@X.com ', staff: 'NGUYỄN VĂN A', tools: ['/thong-ke', '/hack']}, {email: 'sai'}]});
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.users, [{email: 'la@x.com', staff: 'NGUYỄN VĂN A', tools: ['/thong-ke']}]);
  assert.ok(r.data.seen['la@x.com'], 'Lưu quyền không xoá danh sách đã đăng nhập');
  assert.equal(access.allowed('la@x.com'), true, 'Gán nhân viên: dùng lâu dài');
  assert.deepEqual(access.toolsFor('la@x.com'), ['/thong-ke']);
  assert.equal(access.blockedApi('la@x.com', '/api/staff'), true, 'Chưa có quyền Nhân viên thì chặn API');
  assert.equal(access.blockedApi('la@x.com', '/api/project-hub/overview'), false);
  assert.equal(access.toolsFor('boss@x.com'), null);
  assert.equal(access.allowed('boss@x.com'), true);
  assert.equal((await call('la@x.com', 'POST', {users: []})).status, 403, 'Không phải admin thì không sửa được');
  assert.equal((await call('la@x.com', 'GET')).data.users, undefined, 'Nhân viên không xem được danh sách');
});

test('phân quyền: chưa cấu hình admin thì người lưu đầu tiên giữ quyền; bản cũ có "name" coi là đã gán', async () => {
  const {store, access, call} = setup([]);
  await store.put('access-v1', {users: [{email: 'cu@x.com', name: 'Cũ', tools: []}]});
  await access.load(store);
  assert.equal(access.allowed('cu@x.com'), true);
  assert.equal((await call('a@x.com', 'POST', {users: [{email: 'b@x.com', tools: []}]})).status, 200);
  assert.equal(access.isAdmin('a@x.com'), true);
  assert.equal((await call('b@x.com', 'POST', {users: []})).status, 403);
});

test('phân quyền: admin luôn toàn quyền; mail dùng từ trước hiện trong danh sách', async () => {
  const {store, access} = setup();
  await access.load(store);
  const mx = 'boss@x.com';
  assert.equal(access.toolsFor(mx), null);
  const res = await new Promise(resolve => access.handle({method: 'GET'}, null, {store, email: mx, readJsonBody: async () => ({}), sendJson: (r, status, data) => resolve(data), pastUsers: async () => ['cu@x.com', mx]}));
  assert.deepEqual(res.seen['cu@x.com'], {name: '', firstAt: null, lastAt: null});
  assert.deepEqual(res.admins, [mx]);
});

test('phân quyền: khách chưa đăng nhập mặc định không thấy mục nào; admin tick mục cho khách', async () => {
  const {store, access, call} = setup();
  assert.deepEqual((await access.guestView(store)).tools, []);
  assert.equal((await call('boss@x.com', 'POST', {users: [], guestTools: ['/so-sanh', '/khong-co', '/so-sanh']})).status, 200);
  const view = await access.guestView(store);
  assert.deepEqual([view.guest, view.tools], [true, ['/so-sanh']]);
  assert.deepEqual((await call('boss@x.com', 'POST', {users: []})).data.guestTools, ['/so-sanh'], 'Lưu quyền không gửi dòng Khách thì giữ nguyên');
});

test('chế độ R&D chỉ cho nick quản trị mặc định', () => {
  const {isRdOwner} = require('../access');
  assert.equal(isRdOwner('boss@x.com'), false);
  assert.equal(isRdOwner(''), false);
  assert.equal(isRdOwner(null), false);
});
