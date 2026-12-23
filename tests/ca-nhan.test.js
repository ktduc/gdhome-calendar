// Mục Cá nhân: chỉ nick chủ đọc được trang và dữ liệu; người khác, quản trị khác, chưa đăng nhập, server không bật Google đều bị chặn
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const ROOT = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gd-ca-nhan-'));
Object.assign(process.env, {DATA_DIR: dir, GIST_TOKEN: '', GOOGLE_CLIENT_ID: 'test-client', SESSION_SECRET: 'test-session', APP_PASSWORD: '', R2_ACCOUNT_ID: '',
  ADMIN_EMAILS: 'quantri@example.com', ALLOWED_EMAILS: 'quantri@example.com,nhanvien@example.com,chu@example.com', PRIVATE_EMAILS: 'chu@example.com'});
const {server, initStore, signSession, getStore} = require('../server');
const SO = require('../ca-nhan/me-bau.js');

let base;
const call = async (email, url, body) => {
  const response = await fetch(base + url, {method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: {'Content-Type': 'application/json', ...(email && {Authorization: 'Bearer ' + signSession({email, exp: Date.now() + 3600e3})})}});
  const raw = await response.text();
  return {status: response.status, raw, json: response.headers.get('content-type').includes('json') ? JSON.parse(raw) : null};
};
test.before(async () => { await initStore(); await new Promise(r => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port; });
test.after(async () => { server.closeAllConnections(); await new Promise(r => server.close(r)); fs.rmSync(dir, {recursive: true, force: true}); });
const URLS = ['/api/ca-nhan', '/api/ca-nhan/me-bau', '/api/ca-nhan/me-bau/data'];

test('Cá nhân: chỉ nick chủ đọc / ghi được, người khác nhận như API không tồn tại', async () => {
  const own = await call('chu@example.com', '/api/ca-nhan');
  assert.equal(own.status, 200);
  assert.ok(own.json.html && own.json.css && own.json.js && own.json.data);
  assert.equal((await call('chu@example.com', '/api/ca-nhan/me-bau/data', {set: {mom: 'Mẫu', due: '2027-05-01', hosp: ''}})).json.due, '2027-05-01');
  for (const url of URLS) {
    assert.equal((await call('', url)).status, 401, url + ' chưa đăng nhập');
    for (const email of ['quantri@example.com', 'nhanvien@example.com', 'nguoila@example.com']) {
      const got = await call(email, url), none = await call(email, '/api/khong-co');
      assert.equal(got.status, 404, email + ' ' + url); assert.equal(got.raw, none.raw, 'không lộ là có mục này');
      assert.equal((await call(email, url, {set: {mom: 'x'}})).status, 404);
    }
  }
  assert.equal((await call('chu@example.com', '/api/ca-nhan/me-bau/data')).json.mom, 'Mẫu', 'người khác không ghi đè được');
  assert.equal((await call('chu@example.com', '/api/home')).json.privateOwner, true);
  for (const email of ['', 'quantri@example.com', 'nhanvien@example.com']) assert.ok(!('privateOwner' in (await call(email, '/api/home')).json));
  assert.equal(await getStore().get('shared'), null, 'không ghi vào dữ liệu chung');
});

test('Cá nhân: tệp tải công khai không có nội dung riêng, thư mục ca-nhan không tải thẳng được', async () => {
  for (const url of ['/ca-nhan', '/ca-nhan/me-bau', '/ca-nhan.js', '/pages.js', '/shell.js', '/home.js']) {
    const got = await call('', url);
    assert.equal(got.status, 200, url); assert.ok(!/me-bau|mẹ bầu|dự sinh|thai/i.test(got.raw), url + ' lộ nội dung riêng');
  }
  for (const url of ['/ca-nhan/me-bau.html', '/ca-nhan/me-bau.js', '/ca-nhan/me-bau.css', '/ca-nhan/..%2fca-nhan/me-bau.js', '/private-pages.js']) assert.equal((await call('chu@example.com', url)).status, 404, url);
});

test('Cá nhân: mặc định chỉ nick anh Đức; không bật đăng nhập Google thì đóng', () => {
  const run = (env, code) => spawnSync(process.execPath, ['-e', code], {cwd: ROOT, encoding: 'utf8', env: {...process.env, ...env}});
  const only = run({PRIVATE_EMAILS: ''}, "const a=require('./access');console.log(a.isPrivateOwner('quantri@example.com'),a.isPrivateOwner(''),a.isPrivateOwner(null))");
  assert.equal(only.stdout.trim(), 'false false false', only.stderr);
  const open = run({GOOGLE_CLIENT_ID: '', PRIVATE_EMAILS: 'shared', DATA_DIR: path.join(dir, 'khong-google')},
    "const {server,initStore}=require('./server');initStore().then(()=>server.listen(0,async()=>{const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/ca-nhan');console.log(r.status);process.exit()}))");
  assert.match(open.stdout, /404\s*$/, open.stderr);
});

test('Cá nhân: mỗi lần lưu 1 thay đổi, lọc dữ liệu lạ, 2 máy cùng sửa không mất', async () => {
  const send = body => call('chu@example.com', '/api/ca-nhan/me-bau/data', body);
  await Promise.all([
    send({kind: 'rems', item: {id: 'aaaa1', time: '09:00', title: ' Uống  sắt ', from: '3', la: 1}}),
    send({kind: 'appts', item: {id: 'bbbb1', title: 'Khám', date: '2026-12-30', time: '', place: ''}}),
    send({kind: 'notes', item: {id: 'cccc1', k: 'avoid', t: 'Đồ mặn'}}),
    send({check: {day: '2026-12-23', id: 'aaaa1', done: true}}),
  ]);
  let {json} = await send({kind: 'rems', item: {id: 'aaaa1', time: '09:00', title: 'Uống sắt', from: 0}});
  assert.deepEqual(json.rems, [{id: 'aaaa1', time: '09:00', title: 'Uống sắt', from: 3}], 'gửi lại không thêm trùng');
  assert.equal(json.appts.length, 1); assert.equal(json.notes.length, 1); assert.deepEqual(json.checks, {'2026-12-23': ['aaaa1']});
  for (const bad of [{}, {set: {due: '2027-13-01'}}, {kind: 'constructor', item: {id: 'dddd1'}}, {kind: 'rems', item: {id: 'dddd1', time: '25:00', title: 'x'}}, {kind: 'appts', item: {id: 'dddd1', title: 'x', date: 'mai'}},
    {kind: 'notes', item: {id: '<b>', k: 'do', t: 'x'}}, {check: {day: '__proto__', id: 'aaaa1', done: true}}]) assert.equal((await send(bad)).status, 400, JSON.stringify(bad));
  json = (await send({kind: 'rems', del: 'aaaa1'})).json;
  assert.deepEqual(json.rems, []); assert.equal(json.due, '2027-05-01', 'xoá 1 mục không đụng phần khác');
});

test('Sổ nhắc: tuần thai, kiểm tra ngày dự sinh, giờ nhắc, link Google Lịch', () => {
  const p = SO.pregnancy('2027-05-01', '2026-12-23');
  assert.deepEqual([p.week, p.day, p.left, p.part], [21, 4, 129, 1]);
  assert.equal(SO.ymd(p.start), '2026-07-25');
  assert.equal(SO.pregnancy('2027-05-01', SO.ymd(p.start + 97)).part, 0); assert.equal(SO.pregnancy('2027-05-01', SO.ymd(p.start + 98)).part, 1); assert.equal(SO.pregnancy('2027-05-01', SO.ymd(p.start + 196)).part, 2);
  assert.equal(SO.pregnancy('', '2026-12-23'), null);
  assert.equal(SO.dueError('2027-05-01', '2026-12-23'), ''); assert.match(SO.dueError('2028-05-01', '2026-12-23'), /40 tuần/); assert.match(SO.dueError('2026-05-01', '2026-12-23'), /1 tháng/);
  const data = {due: '2027-05-01', checks: {}, rems: [{id: 'a', time: '09:00', title: 'Sắt', from: 0}, {id: 'b', time: '09:10', title: 'Đếm máy', from: 28}]}, day = '2026-12-23';
  const ring = (time, later, at) => SO.ringing(data, {day, time}, later, at)?.id;
  assert.deepEqual([ring('08:59'), ring('09:00'), ring('09:30'), ring('09:31')], [undefined, 'a', 'a', undefined], 'việc từ tuần 28 chưa nhắc');
  assert.equal(ring('09:05', {[day + 'a']: 100}, 50), undefined); assert.equal(ring('09:15', {[day + 'a']: 100}, 150), 'a', 'hết 10 phút nhắc lại');
  data.checks[day] = ['a']; assert.equal(ring('09:05'), undefined, 'đã xong thì thôi');
  const one = new URL(SO.calendarLink({title: 'Khám & siêu âm', day: '2026-12-31', time: '23:30', length: 60, details: 'BV'})).searchParams;
  assert.equal(one.get('dates'), '20261231T233000/20270101T003000'); assert.equal(one.get('text'), 'Khám & siêu âm'); assert.equal(one.get('recur'), null); assert.equal(one.get('ctz'), 'Asia/Ho_Chi_Minh');
  assert.equal(new URL(SO.calendarLink({title: 'x', day, time: '09:00', length: 15, until: '2027-05-15'})).searchParams.get('recur'), 'RRULE:FREQ=DAILY;UNTIL=20270515T165959Z');
});
