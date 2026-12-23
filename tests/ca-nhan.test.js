// Mục KTD (cá nhân): chỉ nick chủ đọc được trang và dữ liệu; người khác, quản trị khác, chưa đăng nhập, server không bật Google đều bị chặn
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
const GP = require('../ca-nhan/gia-pha.js');

let base;
const call = async (email, url, body) => {
  const response = await fetch(base + url, {method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: {'Content-Type': 'application/json', ...(email && {Authorization: 'Bearer ' + signSession({email, exp: Date.now() + 3600e3})})}});
  const raw = await response.text();
  return {status: response.status, raw, json: response.headers.get('content-type').includes('json') ? JSON.parse(raw) : null};
};
test.before(async () => { await initStore(); await new Promise(r => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port; });
test.after(async () => { server.closeAllConnections(); await new Promise(r => server.close(r)); fs.rmSync(dir, {recursive: true, force: true}); });
const URLS = ['/api/ca-nhan', '/api/ca-nhan/me-bau', '/api/ca-nhan/me-bau/data', '/api/ca-nhan/gia-pha', '/api/ca-nhan/gia-pha/data'];

test('Cá nhân: chỉ nick chủ đọc / ghi được, người khác nhận như API không tồn tại', async () => {
  const home = await call('chu@example.com', '/api/ca-nhan');
  assert.deepEqual(home.json.pages.map(p => p.slug), ['me-bau', 'gia-pha']);
  for (const {slug} of home.json.pages) { const {json} = await call('chu@example.com', '/api/ca-nhan/' + slug); assert.ok(json.html && json.css && json.js && json.data, slug); }
  assert.equal((await call('chu@example.com', '/api/ca-nhan/constructor')).status, 404);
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
    assert.equal(got.status, 200, url); assert.ok(!/me-bau|mẹ bầu|dự sinh|thai|gia-pha|gia phả/i.test(got.raw), url + ' lộ nội dung riêng');
  }
  for (const url of ['/ca-nhan/me-bau.html', '/ca-nhan/me-bau.js', '/ca-nhan/me-bau.css', '/ca-nhan/khung.css', '/ca-nhan/gia-pha.js', '/ca-nhan/gia-pha-data.js', '/ca-nhan/..%2fca-nhan/me-bau.js', '/private-pages.js']) assert.equal((await call('chu@example.com', url)).status, 404, url);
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

test('Gia phả: thêm con / vợ chồng / cha mẹ tự nối đúng, không mất con khi xoá, gửi lại không trùng', async () => {
  const send = body => call('chu@example.com', '/api/ca-nhan/gia-pha/data', body), add = (id, name, as, of, more = {}) => send({person: {id, name, ...more}, as, of, other: more.other});
  assert.equal((await add('ong1', 'Nguyễn A', 'child', 'khong')).status, 400);
  await add('ong1', 'Nguyễn A', 'first', undefined, {sex: 'm', birth: '1930', gio: '15/7'});
  assert.equal((await add('ongx', 'Khác', 'first')).status, 400, 'đã có người thì phải thêm từ người đang có');
  await add('con1', 'Nguyễn B', 'child', 'ong1', {sex: 'm', birth: '1960'});
  let doc = (await add('ba01', 'Trần C', 'spouse', 'ong1', {sex: 'f'})).json;
  const by = id => doc.people.find(p => p.id === id);
  assert.deepEqual(by('con1').parents, ['ong1', 'ba01'], 'thêm vợ sau: con đã có thành con chung');
  assert.equal(by('ong1').gone, true, 'có ngày giỗ thì là đã mất');
  await add('ba02', 'Lê D', 'spouse', 'ong1', {sex: 'f'});
  doc = (await add('con2', 'Nguyễn E', 'child', 'ong1', {sex: 'f', other: 'ba02'})).json;
  assert.deepEqual([by('con1').parents, by('con2').parents], [['ong1', 'ba01'], ['ong1', 'ba02']], 'con bà nào về bà đó');
  doc = (await add('con2', 'Gửi lại', 'child', 'ong1')).json; assert.equal(by('con2').name, 'Nguyễn E'); assert.equal(doc.people.length, 5);
  // nhà ngoại: thêm cha rồi mẹ cho bà C -> thành vợ chồng, có thêm cây thứ hai
  await add('cu01', 'Trần F', 'parent', 'ba01', {sex: 'm'});
  doc = (await add('cu02', 'Phạm G', 'parent', 'ba01', {sex: 'f'})).json;
  assert.deepEqual(by('ba01').parents, ['cu01', 'cu02']); assert.ok(doc.couples.some(c => c.join() === 'cu01,cu02'));
  assert.equal((await add('cu03', 'X', 'parent', 'ba01')).status, 400);
  doc = (await send({edit: {id: 'con2', name: 'Nguyễn Thị E', other: 'ba01', gio: ''}})).json;
  assert.deepEqual([by('con2').name, by('con2').parents], ['Nguyễn Thị E', ['ong1', 'ba01']]);
  assert.equal((await send({edit: {id: 'con2', name: 'E', gio: '40/7'}})).status, 400);
  const refuse = await send({del: 'ong1'}); assert.equal(refuse.status, 200, 'con còn mẹ thì xoá được cha');
  doc = refuse.json; assert.deepEqual(by('con1').parents, ['ba01']);
  const kept = await send({del: 'ba01'}); assert.equal(kept.status, 400); assert.match(kept.json.message, /Xoá các con trước/);
  assert.equal((await send({del: '__proto__'})).status, 200); assert.equal((await send([])).status, 400);
});

test('Gia phả: xếp cây không đè nhau, mỗi đời 1 hàng, đủ người cả nhà nội lẫn nhà ngoại', () => {
  const people = [], couples = []; let n = 0;
  const add = (name, sex, parents = [], more = {}) => { const id = 'p' + String(++n).padStart(4, '0'); people.push({id, name, sex, parents, ...more}); return id; };
  const grow = (id, depth) => { if (depth > 3) return; for (let i = 0; i <= (n + depth) % 3; i++) { const wives = i % 2 ? 2 : 1; const kid = add('Con ' + n, 'm', people.find(p => p.id === id).mate ? [id, people.find(p => p.id === id).mate] : [id], {rank: 9 - i}); for (let w = 0; w < wives; w++) { const wife = add('Vợ ' + n, 'f'); couples.push([kid, wife]); people.find(p => p.id === kid).mate = wife; } grow(kid, depth + 1); } };
  const top = add('Cụ', 'm'); grow(top, 0);
  const data = {people, couples}, [root, ...others] = GP.roots(data);
  assert.equal(root, top); assert.equal(others.length, 0, 'vợ chưa có cha mẹ không tách thành cây riêng');
  const tree = GP.layout(data, root);
  assert.equal(tree.cards.length, people.length, 'đủ người'); assert.equal(new Set(tree.cards.map(c => c.id)).size, people.length);
  for (const a of tree.cards) { assert.ok(a.x >= 0 && a.x + 168 <= tree.w && a.y + 76 <= tree.h); for (const b of tree.cards) if (a.id < b.id && a.y === b.y) assert.ok(Math.abs(a.x - b.x) >= 168 + 10, 'hai ô đè nhau'); }
  for (const p of people) for (const id of p.parents) { const at = k => tree.cards.find(c => c.id === k).depth; assert.equal(at(p.id), at(id) + 1); }
  const ranks = tree.cards.filter(c => people.find(p => p.id === c.id).parents[0] === top).sort((a, b) => a.x - b.x).map(c => people.find(p => p.id === c.id).rank);
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b), 'con trưởng đứng trước');
  // vợ có cha mẹ: thêm 1 cây nhà ngoại, người vợ nằm ở cả 2 cây
  const wife = people.find(p => p.sex === 'f'), grand = add('Ông ngoại', 'm'); wife.parents = [grand];
  const two = GP.roots(data); assert.deepEqual(two, [top, grand]);
  assert.ok(GP.layout(data, top).ids.has(wife.id) && GP.layout(data, grand).ids.has(wife.id));
  // vợ của cụ đứng đầu có cha mẹ: cây nhà cụ vẫn là cây chính, không bị nhập vào nhà ngoại
  const home = {people: [{id: 'me00', name: 'Mình', sex: 'm', parents: ['mama', 'papa']}, {id: 'papa', name: 'Bố', sex: 'm', parents: []}, {id: 'mama', name: 'Mẹ', sex: 'f', parents: ['ngoa']}, {id: 'ngoa', name: 'Ông ngoại', sex: 'm', parents: []},
    {id: 'hai0', name: 'Bà hai', sex: 'f', parents: []}, {id: 'rieg', name: 'Con riêng', sex: 'm', parents: ['hai0']}], couples: [['papa', 'mama'], ['papa', 'hai0']]};
  assert.deepEqual(GP.roots(home), ['papa', 'ngoa']);
  assert.ok(GP.layout(home, 'papa').ids.has('rieg'), 'con riêng của vợ nằm dưới người vợ');
  // dữ liệu vòng (không thể nhập từ trang) vẫn không treo, không sót người
  const loop = {people: [{id: 'aaaa', name: 'A', sex: 'm', parents: ['bbbb']}, {id: 'bbbb', name: 'B', sex: 'm', parents: ['aaaa']}], couples: []};
  assert.ok(GP.roots(loop).length >= 1);
  assert.deepEqual(GP.roots({people: [], couples: []}), []);
});

test('Gia phả: lọc và sắp xếp', () => {
  const P = (id, name, more = {}) => ({id, name, sex: 'm', parents: [], ...more});
  const people = [P('a001', 'Nguyễn Văn Đức', {birth: '1930', gone: true, death: '12/3/2001', gio: '15/7', parents: ['x', 'y'], place: 'Làng Mẫu'}), P('a002', 'Trần Thị Ánh', {sex: 'f', birth: '2/9/1950'}), P('a003', 'Lê Bình', {gone: true, gio: '2/3'}), P('a004', 'Phạm An', {birth: '1980', gone: true, death: '2020', gio: '20/12'})];
  const S = GP.sorts(710), by = k => [...people].sort(S[k][1]).map(p => p.name.split(' ').at(-1));
  assert.deepEqual(by('ten'), ['An', 'Ánh', 'Bình', 'Đức']);
  assert.deepEqual(by('sinh'), ['Đức', 'Ánh', 'An', 'Bình'], 'chưa ghi năm sinh đứng cuối'); assert.deepEqual(by('tre'), ['An', 'Ánh', 'Đức', 'Bình']);
  assert.deepEqual(by('mat').slice(0, 2), ['An', 'Đức']);
  assert.deepEqual(by('gio'), ['Đức', 'An', 'Bình', 'Ánh'], 'mùng 10/7: giỗ 15/7 tới trước, rồi 20/12, sang năm 2/3; chưa ghi đứng cuối');
  const hit = (f, c = {depth: 1}) => people.filter(p => GP.match(p, f, c)).map(p => p.name.split(' ').at(-1));
  assert.equal(hit({}).length, 4);
  assert.deepEqual(hit({q: 'duc nguyen'}), ['Đức'], 'gõ không dấu, không cần đúng thứ tự'); assert.deepEqual(hit({q: 'lang mau'}), ['Đức']);
  assert.deepEqual(hit({sex: 'f'}), ['Ánh']); assert.deepEqual(hit({life: 'con'}), ['Ánh']); assert.equal(hit({gen: '3'}).length, 0); assert.equal(hit({gen: '2'}).length, 4);
  assert.equal(hit({kind: 'dau'}).length, 0); assert.equal(hit({kind: 'dau'}, {depth: 1, mate: 'a001'}).length, 4);
  assert.deepEqual(hit({from: '1940', to: '1980'}), ['Ánh', 'An']); assert.equal(hit({to: '19'}).length, 4, 'đang gõ dở năm thì chưa lọc'); assert.deepEqual(hit({gio: '7'}), ['Đức']);
  assert.deepEqual(hit({miss: 'mat'}), ['Bình']); assert.deepEqual(hit({miss: 'chame', life: 'mat'}), ['Bình', 'An']);
});
