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
const NC = require('../ca-nhan/nuoi-con-tinh.js');
const {collect, weekNo, bars} = require('../ca-nhan/lich-tinh.js');

let base;
const call = async (email, url, body) => {
  const response = await fetch(base + url, {method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: {'Content-Type': 'application/json', ...(email && {Authorization: 'Bearer ' + signSession({email, exp: Date.now() + 3600e3})})}});
  const raw = await response.text();
  return {status: response.status, raw, json: response.headers.get('content-type').includes('json') ? JSON.parse(raw) : null};
};
test.before(async () => { await initStore(); await new Promise(r => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port; });
test.after(async () => { server.closeAllConnections(); await new Promise(r => server.close(r)); fs.rmSync(dir, {recursive: true, force: true}); });
const URLS = ['/api/ca-nhan', '/api/ca-nhan/me-bau', '/api/ca-nhan/me-bau/data', '/api/ca-nhan/gia-pha', '/api/ca-nhan/gia-pha/data', '/api/ca-nhan/lich', '/api/ca-nhan/lich/data', '/api/ca-nhan/google', '/api/ca-nhan/telegram', '/api/ca-nhan/widget', '/api/ca-nhan/nuoi-con', '/api/ca-nhan/nuoi-con/data'];

test('Cá nhân: chỉ nick chủ đọc / ghi được, người khác nhận như API không tồn tại', async () => {
  const home = await call('chu@example.com', '/api/ca-nhan');
  assert.deepEqual(home.json.pages.map(p => p.slug), ['lich', 'nuoi-con', 'me-bau', 'gia-pha']);
  assert.deepEqual(Object.keys(home.json.also), [...home.json.pages.map(p => p.slug), 'nhan-su']); assert.ok(home.json.js);
  for (const {slug, views, in: top} of home.json.pages) {
    const {json} = await call('chu@example.com', '/api/ca-nhan/' + slug); assert.ok(json.html && json.css && json.js && json.data, slug);
    assert.deepEqual([...json.html.matchAll(/data-view="([^"]+)"/g)].map(m => m[1]), views.map(v => v[0]), slug + ': thanh bên khớp các màn'); assert.ok(!top || home.json.pages.some(p => p.slug === top));
  }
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
  for (const url of ['/ktd', '/ktd/me-bau', '/ca-nhan', '/ca-nhan/me-bau', '/ca-nhan.js', '/pages.js', '/shell.js', '/home.js']) {
    const got = await call('', url);
    assert.equal(got.status, 200, url); assert.ok(!/me-bau|mẹ bầu|dự sinh|thai|gia-pha|gia phả|nuoi-con|nuôi con|lịch cá nhân/i.test(got.raw), url + ' lộ nội dung riêng');
  }
  for (const url of ['/ca-nhan/me-bau.html', '/ca-nhan/me-bau.js', '/ca-nhan/me-bau.css', '/ca-nhan/khung.css', '/ca-nhan/gia-pha.js', '/ca-nhan/gia-pha-data.js', '/ca-nhan/gia-pha-tinh.js', '/ktd/me-bau.js', '/ca-nhan/nuoi-con.js', '/ca-nhan/nuoi-con-tinh.js', '/ca-nhan/lich.js', '/ca-nhan/trang-chu.js', '/ca-nhan/widget-iphone.js', '/lich-widget.js', '/ca-nhan/..%2fca-nhan/me-bau.js', '/private-pages.js']) assert.equal((await call('chu@example.com', url)).status, 404, url);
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
  doc = (await add('con2', 'Gửi lại', 'child', 'ong1')).json; assert.equal(by('con2').name, 'NGUYỄN E', 'họ tên luôn viết hoa'); assert.equal(doc.people.length, 5);
  // nhà ngoại: thêm cha rồi mẹ cho bà C -> thành vợ chồng, có thêm cây thứ hai
  await add('cu01', 'Trần F', 'parent', 'ba01', {sex: 'm'});
  doc = (await add('cu02', 'Phạm G', 'parent', 'ba01', {sex: 'f'})).json;
  assert.deepEqual(by('ba01').parents, ['cu01', 'cu02']); assert.ok(doc.couples.some(c => c.join() === 'cu01,cu02'));
  assert.equal((await add('cu03', 'X', 'parent', 'ba01')).status, 400);
  doc = (await send({edit: {id: 'con2', name: 'Nguyễn Thị E', other: 'ba01', gio: ''}})).json;
  assert.deepEqual([by('con2').name, by('con2').parents], ['NGUYỄN THỊ E', ['ong1', 'ba01']]);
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
  for (const space of [GP.SPACE.sat, GP.SPACE.roi]) {
  const tree = GP.layout(data, root, undefined, undefined, space);
  assert.equal(tree.cards.length, people.length, 'đủ người'); assert.equal(new Set(tree.cards.map(c => c.id)).size, people.length);
  for (const a of tree.cards) { assert.ok(a.x >= 0 && a.x + 150 <= tree.w && a.y + 76 <= tree.h); for (const b of tree.cards) if (a.id < b.id && a.y === b.y) assert.ok(Math.abs(a.x - b.x) >= 150 + space.gap, 'hai ô đè nhau'); }
  // đường nối của 2 nhà cạnh nhau không chồng lên nhau, không đi xuyên ô
  const runs = tree.lines.filter(l => !l.couple).map(l => { const [, x1, y0, bus, x2] = /M([\d.]+) ([\d.]+)V([\d.]+)H([\d.]+)/.exec(l.d).map(Number); return {from: x1 + '|' + y0, bus, a: Math.min(x1, x2), b: Math.max(x1, x2)}; });
  for (const a of runs) for (const b of runs) if (a.from < b.from && a.bus === b.bus) assert.ok(a.b < b.a || b.b < a.a, 'đường nối 2 nhà chồng nhau');
  }
  // xem ngang: mỗi đời 1 cột, vợ đứng bên phải, vẫn không đè nhau và thấp hơn hẳn bề rộng khi xem dọc
  for (const space of [GP.FLAT.sat, GP.FLAT.roi]) {
    const flat = GP.layout(data, root, undefined, undefined, space); assert.equal(flat.cards.length, people.length);
    for (const a of flat.cards) { assert.equal(a.x, flat.cols[a.depth] + (a.mate ? 150 + space.gap : 0)); assert.ok(a.y >= 0 && a.y + 76 <= flat.h && a.x + 150 <= flat.w); for (const b of flat.cards) if (a.id < b.id && a.x === b.x) assert.ok(Math.abs(a.y - b.y) >= 76 + space.gap, 'hai ô đè nhau'); }
    const runs = flat.lines.filter(l => !l.couple).map(l => { const [, x, y, bus, to] = /M([\d.]+) ([\d.]+)H([\d.]+)V([\d.]+)H/.exec(l.d).map(Number); return {from: x + '|' + y, bus, a: Math.min(y, to), b: Math.max(y, to)}; });
    for (const a of runs) for (const b of runs) if (a.from < b.from && a.bus === b.bus) assert.ok(a.b < b.a || b.b < a.a, 'đường nối 2 nhà chồng nhau');
    assert.ok(flat.h < GP.layout(data, root).w / 1.5);
  }
  const tree = GP.layout(data, root);
  // nhánh ngắn lọt vào chỗ trống cạnh nhánh dài: 3 anh em, con giữa không có con, 2 bên có 3 con -> hẹp hơn xếp nối đuôi
  const P = (id, ...parents) => ({id, name: id, sex: 'm', parents}), slim = GP.layout({people: [P('o'), P('a', 'o'), P('b', 'o'), P('c', 'o'), ...['a', 'c'].flatMap(p => [1, 2, 3].map(i => P(p + i, p)))], couples: []}, 'o'), x = id => slim.cards.find(c => c.id === id).x;
  assert.ok(slim.w - 80 <= 6 * 150 + 4 * 12 + 20, 'rộng vừa bằng 6 cháu'); assert.equal(x('b') - x('a'), x('c') - x('b'), 'con giữa đứng cách đều'); assert.equal(x('a2'), x('a'));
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
  assert.deepEqual([P('a', 'A', {death: '3/2/2001'}), P('b', 'B', {death: '2001'}), P('c', 'C'), P('d', 'D', {death: '9/11/2001'})].sort(S.mat[1]).map(p => p.name), ['D', 'A', 'B', 'C'], 'cùng năm thì so tới ngày');
  assert.deepEqual(by('gio'), ['Đức', 'An', 'Bình', 'Ánh'], 'mùng 10/7: giỗ 15/7 tới trước, rồi 20/12, sang năm 2/3; chưa ghi đứng cuối');
  const hit = (f, c = {depth: 1}) => people.filter(p => GP.match(p, f, c)).map(p => p.name.split(' ').at(-1));
  assert.equal(hit({}).length, 4);
  assert.deepEqual(hit({q: 'duc nguyen'}), ['Đức'], 'gõ không dấu, không cần đúng thứ tự'); assert.deepEqual(hit({q: 'lang mau'}), ['Đức']);
  assert.deepEqual(hit({sex: 'f'}), ['Ánh']); assert.deepEqual(hit({life: 'con'}), ['Ánh']); assert.equal(hit({gen: '3'}).length, 0); assert.equal(hit({gen: '2'}).length, 4);
  assert.equal(hit({kind: 'dau'}).length, 0); assert.equal(hit({kind: 'dau'}, {depth: 1, mate: 'a001'}).length, 4);
  assert.deepEqual(hit({from: '1940', to: '1980'}), ['Ánh', 'An']); assert.equal(hit({to: '19'}).length, 4, 'đang gõ dở năm thì chưa lọc'); assert.deepEqual(hit({gio: '7'}), ['Đức']);
  assert.deepEqual(hit({miss: 'mat'}), ['Bình']); assert.deepEqual(hit({miss: 'chame', life: 'mat'}), ['Bình', 'An']);
});

test('Gia phả: âm lịch Việt Nam, tuổi âm, con thứ tự đánh số', () => {
  const T = require('../ca-nhan/gia-pha-tinh.js'), day = (...a) => { const l = T.lunar(...a); return l.d + '/' + l.m + '/' + l.y + (l.leap ? 'n' : ''); };
  // Tết theo lịch Việt Nam (1968, 1985, 2007 khác lịch Trung Quốc) và tháng nhuận
  for (const [d, want] of [[[29, 1, 1968], '1/1/1968'], [[21, 1, 1985], '1/1/1985'], [[17, 2, 2007], '1/1/2007'], [[17, 2, 2026], '1/1/2026'], [[25, 7, 2025], '1/6/2025n']]) assert.equal(day(...d), want);
  assert.equal(T.lunarText('12/3/1990'), 'Âm: 16/2 Canh Ngọ'); assert.equal(T.lunarText('1990'), 'Năm Canh Ngọ'); assert.equal(T.lunarText('khoảng 1990'), 'Năm Canh Ngọ');
  assert.equal(T.lunarText('31/2/1990'), 'Năm Canh Ngọ', 'ngày không có thật thì chỉ lấy năm'); assert.equal(T.lunarText('chưa rõ'), '');
  const now = '2026-12-23';
  assert.equal(T.ageText({birth: '1990'}, now), '36 tuổi', 'tuổi thật, không cộng tuổi mụ'); assert.equal(T.ageText({birth: '24/12/1990'}, now), '35 tuổi', 'chưa tới sinh nhật'); assert.equal(T.ageText({birth: '23/12/1990'}, now), '36 tuổi');
  assert.equal(T.ageTag({birth: '1995'}, now), 'Ất Hợi - 31 tuổi'); assert.equal(T.ageTag({birth: '15/1/1990'}, now), 'Kỷ Tỵ - 36 tuổi', 'sinh trước Tết là con giáp năm cũ'); assert.equal(T.ageTag({birth: '1905', gone: true}, now), 'Ất Tỵ'); assert.equal(T.ageTag({}, now), '');
  assert.deepEqual(['1/12/2026', '30/11/2026', '24/1/2026', '23/12/2023', '25/12/2022', '2024', '22/12/2021'].map(birth => T.ageText({birth}, now)), ['dưới 1 tháng', 'dưới 1 tháng', '10 tháng', '3 tuổi', '3 tuổi 11 tháng', '2 tuổi', '5 tuổi'], 'dưới 5 tuổi thì kèm tháng');
  assert.equal(T.ageText({birth: '1/1/2020', gone: true, death: '5/8/2020'}, now), 'mất lúc 7 tháng'); assert.equal(T.ageText({birth: '2030'}, now), '');
  assert.equal(T.ageText({birth: '1905', gone: true, death: '1978'}, now), 'mất năm 73 tuổi'); assert.equal(T.ageText({birth: '1905', gone: true}, now), '');
  const kid = (id, rank, birth) => ({id, name: id, sex: 'm', parents: ['bo'], rank, birth}), {by} = GP.index({people: [{id: 'bo', name: 'Bố', sex: 'm', parents: []}, kid('a', 0), kid('b', 2), kid('c', 0), kid('d', 0, '1950')], couples: []});
  assert.deepEqual(['a', 'b', 'c', 'd'].map(id => by.get(id).seq), [3, 2, 4, 1]);
});

test('Gia phả: xưng hô miền Bắc', () => {
  const T = require('../ca-nhan/gia-pha-tinh.js'), people = [], couples = [], add = (id, sex, parents = [], birth = '', rank = 0) => people.push({id, name: id, sex, parents, birth, rank}), wed = (a, b) => couples.push([a, b]);
  add('cu', 'm'); add('ong', 'm', ['cu'], '1930', 1); add('ongtre', 'm', ['cu'], '1935', 2); add('ba', 'f', [], '1933'); wed('ong', 'ba');
  add('bac', 'm', ['ong', 'ba'], '1955', 1); add('bacgai', 'f'); wed('bac', 'bacgai'); add('bo', 'm', ['ong', 'ba'], '1958', 2); add('co', 'f', ['ong', 'ba'], '1960', 3); add('chongco', 'm'); wed('co', 'chongco'); add('chu', 'm', ['ong', 'ba'], '1963', 4); add('thim', 'f'); wed('chu', 'thim');
  add('ongngoai', 'm'); add('bacngoai', 'f', ['ongngoai'], '1950', 1); add('me', 'f', ['ongngoai'], '1960', 2); add('cau', 'm', ['ongngoai'], '1965', 3); add('mo', 'f'); wed('cau', 'mo'); add('di', 'f', ['ongngoai'], '1970', 4); add('chongdi', 'm'); wed('di', 'chongdi'); wed('bo', 'me');
  add('chi', 'f', ['bo', 'me'], '1985', 1); add('anhre', 'm'); wed('chi', 'anhre'); add('toi', 'm', ['bo', 'me'], '1988', 2); add('em', 'm', ['bo', 'me'], '1992', 3); add('emdau', 'f'); wed('em', 'emdau');
  add('conbac', 'm', ['bac', 'bacgai'], '1995'); add('conchu', 'f', ['chu', 'thim'], '1980'); add('chuho', 'm', ['ongtre'], '1950');
  add('bovo', 'm'); add('vo', 'f', ['bovo'], '1990', 2); add('anhvo', 'm', ['bovo'], '1987', 1); add('chidauvo', 'f'); wed('anhvo', 'chidauvo'); wed('toi', 'vo'); add('con', 'f', ['toi', 'vo'], '2015'); add('chau', 'm', ['chi', 'anhre']); add('la', 'm');
  add('vo2', 'f'); wed('bo', 'vo2'); add('emcha', 'f', ['bo', 'vo2'], '2000', 1);
  const ix = GP.index({people, couples}), call = id => { const k = T.kin('toi', id, ix); return k && k.call + '|' + k.rel; };
  for (const [id, want] of Object.entries({cu: 'cụ|cụ ông, trên 3 đời', ong: 'ông|ông nội', ba: 'bà|bà nội', ongngoai: 'ông|ông ngoại', ongtre: 'ông|em trai của ông nội', bo: 'bố|bố', me: 'mẹ|mẹ', vo2: 'mẹ (dì)|mẹ kế',
    bac: 'bác|anh trai của bố', bacgai: 'bác|vợ của anh trai của bố', chu: 'chú|em trai của bố', thim: 'thím|vợ của em trai của bố', co: 'cô|em gái của bố', chongco: 'chú|chồng của em gái của bố', chuho: 'chú|em họ của bố',
    bacngoai: 'bác|chị gái của mẹ', cau: 'cậu|em trai của mẹ', mo: 'mợ|vợ của em trai của mẹ', di: 'dì|em gái của mẹ', chongdi: 'chú|chồng của em gái của mẹ',
    chi: 'chị|chị gái', anhre: 'anh|anh rể', em: 'em|em trai', emdau: 'em|em dâu', emcha: 'em|em gái cùng cha khác mẹ', conbac: 'anh|anh họ', conchu: 'em|em họ',
    vo: 'em|vợ', bovo: 'bố|bố của vợ', anhvo: 'anh|anh trai của vợ', con: 'con|con gái', chau: 'cháu|con của chị gái'})) assert.equal(call(id), want, id);
  assert.deepEqual([T.kin('me', 'vo2', ix).call, T.kin('vo2', 'me', ix).call], ['em', 'chị'], 'vợ cả, vợ hai');
  // tên quan hệ cụ thể
  const name = (a, b) => T.kin(a, b, ix).title;
  for (const [a, b, want] of [['toi', 'chi', 'chị gái ruột'], ['toi', 'em', 'em trai ruột'], ['toi', 'emcha', 'em cùng cha khác mẹ'], ['toi', 'anhre', 'anh rể'], ['toi', 'emdau', 'em dâu'], ['anhre', 'toi', 'em vợ'], ['emdau', 'toi', 'anh chồng'], ['emdau', 'chi', 'chị chồng'],
    ['toi', 'anhvo', 'anh vợ'], ['toi', 'bovo', 'bố vợ'], ['vo', 'me', 'mẹ chồng'], ['vo', 'anhre', 'anh rể bên chồng'], ['anhre', 'vo', 'em dâu bên vợ'], ['vo', 'emdau', 'em dâu bên chồng'], ['bo', 'vo', 'con dâu'], ['toi', 'bac', 'bác ruột'], ['toi', 'chu', 'chú ruột'], ['toi', 'thim', 'thím'],
    ['toi', 'chongco', 'dượng'], ['toi', 'mo', 'mợ'], ['toi', 'ongtre', 'ông chú'], ['toi', 'chuho', 'chú họ'], ['toi', 'conbac', 'anh họ'], ['chu', 'toi', 'cháu ruột'], ['chu', 'vo', 'cháu dâu'], ['toi', 'ong', 'ông nội'], ['con', 'ongngoai', 'cụ ông'], ['bovo', 'bo', 'ông thông gia']]) assert.equal(name(a, b), want, a + ' ' + b);
  for (const a of people) for (const b of people) { const k = T.kin(a.id, b.id, ix); if (k) assert.ok(k.title && !/undefined/.test(k.title), a.id + ' ' + b.id + ' thiếu tên quan hệ'); }
  assert.equal(call('la'), null, 'không liên quan thì nói không thấy');
  const back = (a, b) => T.kin(a, b, ix).call;
  assert.deepEqual([back('chu', 'toi'), back('ong', 'toi'), back('cu', 'toi'), back('cu', 'con'), back('vo', 'toi'), back('vo', 'chu'), back('vo', 'thim'), back('vo', 'chi'), back('con', 'cau'), back('bovo', 'toi'), back('bo', 'vo')], ['cháu', 'cháu', 'chắt', 'chút', 'anh', 'chú', 'thím', 'chị', 'ông', 'con', 'con']);
  assert.equal(T.kin('bovo', 'bo', ix).rel.slice(0, 9), 'thông gia'); assert.equal(T.kin('bo', 'vo', ix).rel, 'con dâu'); assert.equal(T.kin('bovo', 'toi', ix).rel, 'con rể');
  for (const a of people) for (const b of people) { const x = T.kin(a.id, b.id, ix), y = T.kin(b.id, a.id, ix); assert.equal(!x, !y, a.id + ' ' + b.id + ': có quan hệ thì phải có cả 2 chiều'); if (x) assert.ok(x.call && x.rel && !/undefined/.test(x.call + x.rel), a.id + ' ' + b.id); }
  assert.equal(T.gap(ix.by.get('toi'), ix.by.get('chi')), 3); assert.equal(T.gap(ix.by.get('toi'), ix.by.get('la')), null);
});

test('Gia phả: bấm tiêu đề cột để sắp xếp, ô trống luôn đứng cuối', () => {
  const p = (id, name, birth) => ({id, name, birth, sex: 'm', parents: []}), ix = GP.index({people: [p('a', 'Mẫu An', '1990'), p('b', 'Mẫu Bình', ''), p('c', 'Mẫu Cường', '5/3/1970'), p('d', 'Mẫu Dũng', '9/3/1970')], couples: []});
  const run = (key, down) => ['a', 'b', 'c', 'd'].map(id => ({id, depth: 0})).sort(GP.byCol({key, down}, ix)).map(c => c.id).join('');
  assert.deepEqual([run('sinh'), run('sinh', true), run('ten'), run('ten', true)], ['cdab', 'adcb', 'abcd', 'dcba']);
});

test('KTD: mỗi ngày 1 bản sao trên B2, giữ 30 bản, xoá hẳn bản cũ', async () => {
  const {backupPrivate, backupAll, keyFor} = require('../private-pages'), box = new Map(), files = new Map(), nick = 'chu@example.com';
  const store = {get: async k => structuredClone(box.get(k) ?? null), put: async (k, v) => { box.set(k, structuredClone(v)); }};
  let n = 0, broken = false; const objects = {ready: () => true, put: async (key, buf) => { files.set(key, buf); return {version: 'v' + ++n}; }, del: async (key, {query}) => { if (broken) throw new Error('bận'); assert.ok(query.versionId); return {ok: files.delete(key)}; }};
  const at = i => new Date(Date.UTC(2027, 0, 1 + i, 5)), list = () => box.get('ca-nhan-sao-luu-v1')[nick];
  assert.equal(await backupPrivate(store, nick, objects, at(0)), false, 'chưa có dữ liệu thì không chép bản rỗng');
  await store.put(keyFor('gia-pha', nick), {people: [{id: 'mau1', name: 'Người Mẫu', sex: 'm', parents: []}], couples: []});
  for (let i = 0; i < 32; i++) assert.equal(await backupPrivate(store, nick, objects, at(i)), true);
  assert.equal(await backupPrivate(store, nick, objects, at(31)), false, 'cùng ngày không chép lại');
  assert.deepEqual([files.size, list().length, list()[0].date, list().at(-1).date], [30, 30, '2027-01-03', '2027-02-01']);
  const last = JSON.parse(require('node:zlib').gunzipSync([...files.values()].at(-1))); assert.equal(last.data['gia-pha'].people[0].name, 'NGƯỜI MẪU');
  assert.ok(![...files.keys()].some(k => k.includes('chu')), 'tên tệp không lộ email');
  broken = true; await backupPrivate(store, nick, objects, at(32)); assert.equal(list().length, 31, 'xoá hỏng thì nhớ để hôm sau xoá');
  broken = false; await backupPrivate(store, nick, objects, at(33)); assert.deepEqual([files.size, list().length], [30, 30]);
  // khôi phục: về đúng bản đã chọn, bản hiện tại được chép trước; chép hỏng hoặc bản sao hỏng thì không đụng dữ liệu
  const {restorePrivate} = require('../private-pages'), key = keyFor('gia-pha', nick), names = () => box.get(key).people.map(p => p.name), get = async k => ({buffer: files.get(k)}), full = {...objects, get};
  await store.put(key, {people: [{id: 'mau2', name: 'Người Mới', sex: 'f', parents: []}], couples: []}); await store.put(keyFor('me-bau', nick), {mom: 'Mẫu'});
  await assert.rejects(restorePrivate(store, nick, '2027-01-20', {...full, put: async () => { throw new Error('B2 bận'); }}, at(33))); assert.deepEqual(names(), ['Người Mới']);
  await assert.rejects(restorePrivate(store, nick, '2027-01-20', {...full, get: async () => ({buffer: require('node:zlib').gzipSync('{}')})}, at(33))); assert.deepEqual(names(), ['Người Mới']);
  await restorePrivate(store, nick, '2027-01-20', full, at(33)); assert.deepEqual(names(), ['NGƯỜI MẪU']); assert.equal(box.get(keyFor('me-bau', nick)).mom, 'Mẫu', 'danh mục không có trong bản sao thì giữ nguyên');
  assert.equal(list().at(-1).date, '2027-02-03T120000'); assert.equal(await backupPrivate(store, nick, objects, at(33)), false);
  await restorePrivate(store, nick, '2027-02-03T120000', full, new Date(+at(33) + 60000)); assert.deepEqual(names(), ['NGƯỜI MỚI'], 'quay lại được bản trước khi khôi phục');
  const before = files.size; await backupAll(store, () => false, objects); assert.equal(files.size, before, 'nick không còn quyền thì thôi');
  await assert.rejects(backupPrivate(store, nick, {...objects, put: async () => { throw new Error('B2 bận'); }}, at(40))); assert.equal(await backupPrivate(store, nick, objects, at(40)), true, 'hỏng thì lần sau chép lại được');
  for (const email of ['quantri@example.com', 'nhanvien@example.com']) assert.equal((await call(email, '/api/ca-nhan/sao-luu/2027-01-05')).status, 404);
  for (const email of ['', 'quantri@example.com', 'chu@example.com']) assert.equal((await call(email, '/api/ca-nhan/sao-luu/2027-01-05', {})).status, email ? 404 : 401, 'không khôi phục được');
  assert.equal((await call('chu@example.com', '/api/ca-nhan/sao-luu/2027-01-05')).status, 404, 'ngày không có bản sao'); assert.deepEqual((await call('chu@example.com', '/api/ca-nhan')).json.copies, []);
});

test('B2: chữ ký có versionId xếp đúng thứ tự', () => {
  const {signedUrl} = require('../object-storage'), config = {kind: 'b2', endpoint: 'https://s3.example.com', host: 's3.example.com', region: 'r', accessKey: 'a', secretKey: 's', bucket: 'b'};
  const keys = [...new URL(signedUrl('DELETE', 'x', {config, query: {versionId: 'v 1'}})).searchParams.keys()]; assert.deepEqual(keys, ['X-Amz-Algorithm', 'X-Amz-Credential', 'X-Amz-Date', 'X-Amz-Expires', 'X-Amz-SignedHeaders', 'versionId', 'X-Amz-Signature']);
});

test('Nuôi con: giai đoạn, ngày tiêm khám, dự toán đồ', () => {
  const keys = [...NC.STAGES.flatMap(s => s.buy.map(b => b[0])), ...NC.SHOTS.map(s => s[0])];
  assert.equal(new Set(keys).size, keys.length, 'mã không trùng'); assert.ok(keys.every(k => /^[a-z0-9]{2,20}$/.test(k)));
  for (const s of NC.STAGES) { assert.ok(s.care.length && s.danger.length && s.buy.length, s.id); for (const [k, , need, lo, hi] of s.buy) assert.ok(NC.NEED[need] && lo > 0 && hi >= lo, k); }
  const born = NC.STAGES.filter(s => s.months); born.forEach((s, i) => i && assert.equal(s.months[0], born[i - 1].months[1], s.id + ': nối liền giai đoạn trước'));
  assert.equal(NC.addMonths('2026-08-31', 6), '2027-02-28');
  assert.deepEqual([NC.months('2026-08-31', '2027-02-27'), NC.months('2026-08-31', '2027-02-28')], [5, 6]);
  const at = (kid, due, day) => { const w = NC.where(kid, due, day); return w && [NC.STAGES[w.i].id, w.text]; };
  assert.equal(at({}, '', '2026-12-23'), null); assert.deepEqual(at({}, '2027-05-01', '2026-12-23'), ['thai2', 'Tuần 21']);
  assert.deepEqual(at({birth: '2026-12-23'}, '', '2026-12-23'), ['m0', '0 ngày']); assert.deepEqual(at({birth: '2026-08-31'}, '', '2026-12-23'), ['m3', '3 tháng 23 ngày']);
  assert.deepEqual(at({birth: '2023-12-23'}, '', '2026-12-23'), ['m36', '3 tuổi']); assert.deepEqual(at({birth: '2000-01-01'}, '', '2026-12-23')[0], 'm156');
  assert.equal(NC.where({}, '2027-05-01', '2026-12-23').next, '2027-02-06'); assert.equal(NC.where({}, '2027-05-01', '2026-12-23').day, 4);
  assert.equal((NC.ring([0, 98, 196, 280], 150, 21, '/ 40 tuần').match(/var\(--accent\)" stroke-width/g) || []).length, 2, 'tới tam cá nguyệt nào thì tô tới đó');
  const plan = Object.fromEntries(NC.plan({birth: '2026-01-31'}, '').map(p => [p.key, p.from]));
  assert.deepEqual([plan.vgb0, plan.ht1, plan.soi1, plan.jev2, plan.td7], ['2026-01-31', '2026-03-31', '2026-10-31', '2027-02-15', '2033-01-31']);
  const list = [{key: 'aa', need: 'can', lo: 100, hi: 300}, {key: 'bb', need: 'nen', lo: 50, hi: 60}, {key: 'cc', need: 'can', lo: 9, hi: 9}, {key: 'dd', need: 'tuy', lo: 1, hi: 1}];
  assert.deepEqual(NC.budget(list, {bb: {s: 'co', p: 55}, cc: {s: 'bo'}}, ['can']), {lo: 100, hi: 300, paid: 55, left: 1, got: 1, all: 2});
  assert.deepEqual([NC.range(200, 600), NC.range(900, 1200), NC.range(1200, 3600), NC.range(900, 900)], ['200–600 nghìn', '900 nghìn – 1,2 triệu', '1,2–3,6 triệu', '900 nghìn']);
});

test('Nuôi con và lịch: lưu từng thay đổi, lọc dữ liệu lạ', async () => {
  const kid = body => call('chu@example.com', '/api/ca-nhan/nuoi-con/data', body), cal = body => call('chu@example.com', '/api/ca-nhan/lich/data', body);
  await kid({mark: {kid: 'be1a', key: 'folic', s: 'co', p: '320', d: '2026-12-01', la: 1}});
  let {json} = await kid({kid: {id: 'be1a', name: ' Bé  Mẫu ', birth: '', due: ''}});
  assert.deepEqual(json.marks, {be1a: {folic: {s: 'co', p: 320, d: '2026-12-01'}}}, 'dấu tích trước khi nhập tên bé vẫn giữ'); assert.equal(json.kids[0].name, 'Bé Mẫu');
  json = (await kid({item: {id: 'mon1', stage: 'thai1', name: 'Món', need: 'can', price: -5}})).json; assert.equal(json.items[0].price, 0);
  for (const bad of [{}, {kid: {id: 'be2a', name: ''}}, {kid: {id: 'be2a', name: 'x', birth: 'mai'}}, {mark: {kid: '__proto__', key: 'folic', s: 'co'}}, {mark: {kid: 'be1a', key: 'folic', s: 'la'}}, {item: {id: 'mon2', stage: 'constructor', name: 'x'}}]) assert.equal((await kid(bad)).status, 400, JSON.stringify(bad));
  assert.equal(({}).folic, undefined);
  json = (await kid({mark: {kid: 'be1a', key: 'folic', s: ''}})).json; assert.deepEqual(json.marks.be1a, {});
  json = (await kid({delKid: 'be1a'})).json; assert.deepEqual([json.kids, json.marks, json.items.length], [[], {}, 1]);
  json = (await cal({event: {id: 'ev01', title: 'Về quê', date: '2026-12-30', end: '2027-01-02', rep: ''}})).json;
  assert.deepEqual(json.events, [{id: 'ev01', title: 'Về quê', date: '2026-12-30', end: '2027-01-02', time: '', till: '', place: '', note: '', rep: '', color: 0}]);
  json = (await cal({event: {id: 'ev01', title: 'Về quê ngoại', date: '2026-12-30', end: '', rep: 'y'}})).json; assert.equal(json.events.length, 1); assert.equal(json.events[0].title, 'Về quê ngoại');
  for (const bad of [{}, {event: {id: 'ev02', title: '', date: '2026-12-30'}}, {event: {id: 'ev02', title: 'x', date: '2026-02-30'}}, {event: {id: 'ev02', title: 'x', date: '2026-12-30', end: '2026-12-01'}}, {event: {id: '<b>', title: 'x', date: '2026-12-30'}}]) assert.equal((await cal(bad)).status, 400, JSON.stringify(bad));
  assert.deepEqual((await cal({del: 'ev01'})).json.events, []);
});

test('Lịch: số tuần trong năm', () => assert.deepEqual(['2026-01-01', '2026-12-27', '2026-12-28', '2027-01-03', '2027-01-04', '2024-12-30'].map(weekNo), [1, 52, 53, 53, 1, 1]));

test('KTD: hoàn tác, làm lại chỉ đụng phần vừa đổi', () => {
  const {diff, patch, PRIVATE} = require('../private-pages.js'), flip = list => JSON.parse(JSON.stringify(list.map(c => ({...c, was: c.to, to: c.was})))), copy = x => structuredClone(x);
  const ev = (id, title) => ({id, title, date: '2027-01-02'}), run = (slug, doc, op) => { const next = copy(doc); assert.equal(PRIVATE[slug].apply(next, op), true); return PRIVATE[slug].clean(next); };
  const a = PRIVATE.lich.clean({events: [ev('aaaa', 'A'), ev('bbbb', 'B'), ev('cccc', 'C')]}), b = run('lich', a, {del: 'bbbb'}), d = diff(a, b), c = copy(b);
  assert.equal(patch(c, flip(d)), true); assert.deepEqual(PRIVATE.lich.clean(c), a, 'xoá rồi hoàn tác: về đúng chỗ cũ'); assert.equal(patch(c, d), true); assert.deepEqual(PRIVATE.lich.clean(c), b, 'làm lại');
  // máy khác thêm việc trong lúc đó: vẫn hoàn tác được, việc kia còn nguyên; máy khác sửa đúng việc đó thì không
  const other = run('lich', b, {event: ev('dddd', 'D')}); assert.equal(patch(other, flip(d)), true); assert.deepEqual(other.events.map(e => e.id), ['aaaa', 'bbbb', 'cccc', 'dddd']);
  const edited = run('lich', a, {event: ev('aaaa', 'A2')}), later = run('lich', edited, {event: ev('aaaa', 'A3')}), keep = copy(later); assert.match(patch(later, flip(diff(a, edited))), /máy khác/); assert.deepEqual(later, keep);
  // gia phả: thêm vợ cho người đã có con, hoàn tác trả lại cả cha mẹ, cặp vợ chồng, thứ tự
  let g = run('gia-pha', PRIVATE['gia-pha'].clean(null), {person: {id: 'cuuu', name: 'Mẫu', sex: 'm'}, as: 'first'}); g = run('gia-pha', g, {person: {id: 'conn', name: 'Con', sex: 'm'}, as: 'child', of: 'cuuu'});
  const wed = run('gia-pha', g, {person: {id: 'vooo', name: 'Vợ', sex: 'f'}, as: 'spouse', of: 'cuuu'}), undo = copy(wed); assert.equal(patch(undo, flip(diff(g, wed))), true); assert.deepEqual(PRIVATE['gia-pha'].clean(undo), g);
  const n = PRIVATE['nuoi-con'].clean(null), m = run('nuoi-con', n, {mark: {kid: 'be1a', key: 'bcg', s: 'xong', d: '2027-01-01'}}), n2 = copy(m); assert.equal(patch(n2, flip(diff(n, m))), true); assert.deepEqual(PRIVATE['nuoi-con'].clean(n2), n);
  for (const bad of [null, [], [null], [{k: '__proto__', to: 1}], [{k: 'palette', id: 'x'}], 'x']) assert.equal(patch(copy(a), bad), false);
});

// đối chiếu lịch phụng vụ Việt Nam (Hà Nội) 2027, 2028 trên gcatholic.org
test('Lịch: lễ Công giáo đúng ngày, dời đúng luật', () => {
  const {church} = require('../ca-nhan/lich-tinh.js'), list = (year, big) => [...church(year)].filter(([, x]) => x.some(e => e.big === big)).map(([day]) => day.slice(5)).sort().join(' ');
  assert.equal(list(2027, true), '01-01 01-03 03-19 03-21 03-25 03-26 03-27 03-28 04-05 05-06 05-16 05-23 05-30 06-04 06-24 06-29 08-15 10-03 11-01 11-14 11-21 12-08 12-25');
  assert.equal(list(2028, true), '01-01 01-02 03-20 03-25 04-09 04-13 04-14 04-15 04-16 05-25 06-04 06-11 06-18 06-23 06-24 06-29 08-15 10-01 11-01 11-19 11-26 12-08 12-25');
  assert.equal(list(2027, false), '01-10 01-25 02-02 02-10 02-22 04-04 05-03 05-14 05-31 07-03 07-22 08-06 08-10 08-24 09-08 09-14 09-21 09-29 10-01 10-18 10-28 11-02 11-09 11-28 11-30 12-03 12-26 12-27 12-28');
  assert.equal(church(2022).get('2022-06-23')[0].name, 'Sinh nhật thánh Gioan Tẩy Giả'); assert.equal(church(2024).get('2024-12-09')[0].name, 'Đức Mẹ Vô Nhiễm Nguyên Tội'); assert.equal(church(2008).get('2008-03-15')[0].name, 'Thánh Giuse');
  for (const [year, day] of [[2000, '04-23'], [2025, '04-20'], [2026, '04-05'], [2038, '04-25']]) assert.equal(church(year).get(year + '-' + day).find(x => x.big).name, 'Chúa Phục Sinh');
  assert.deepEqual(collect({church: true}, '2026-12-25', '2026-12-25')[0].items.map(x => [x.kind, x.title, x.big]), [['cg', 'Chúa Giáng Sinh', true]]); assert.deepEqual(collect({}, '2026-12-25', '2026-12-25')[0].items, []);
});

test('Lịch: gộp việc riêng, giỗ, khám tiêm, lịch công việc; lặp đúng ngày', () => {
  const ev = (id, date, rep, more) => ({id, title: id, date, end: '', time: '', place: '', note: '', rep, ...more});
  const on = (event, from, to) => collect({lich: {events: [event]}}, from, to).filter(d => d.items.length).map(d => d.day);
  assert.deepEqual(on(ev('a', '2026-12-30', '', {end: '2027-01-02'}), '2026-12-28', '2027-01-05'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  assert.deepEqual(on(ev('a', '2026-12-23', 'w'), '2026-12-01', '2027-01-07'), ['2026-12-23', '2026-12-30', '2027-01-06']);
  assert.deepEqual(on(ev('a', '2026-12-31', 'm'), '2027-01-01', '2027-04-30'), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  assert.deepEqual(on(ev('a', '2024-02-29', 'y'), '2026-12-01', '2028-03-01'), ['2027-02-28', '2028-02-29']);
  assert.deepEqual(on(ev('a', '2026-02-17', 'l'), '2026-02-01', '2027-12-31'), ['2026-02-17', '2027-02-06'], 'mùng 1 Tết theo âm lịch');
  const src = {lich: {events: [ev('Việc', '2026-12-28', '', {time: '18:00'})]}, mebau: {due: '2027-05-01', appts: [{id: 'x', title: 'Khám', date: '2026-12-28', time: '09:00', place: ''}]}, nuoicon: {kids: [], items: [], marks: {be1a: {vgb0: {s: 'xong'}}}}, giapha: {people: [{name: 'Mẫu', gio: '20/11'}, {name: 'Chưa rõ', gio: ''}]},
    work: {calendars: [{id: 'c', name: 'A', color: '#111111', visible: true}, {id: 'an', visible: false}], tasks: [{title: 'HSKT', calendarId: 'c', startDate: '2026-12-27', endDate: '2026-12-29'}, {title: 'Ẩn', calendarId: 'an', startDate: '2026-12-28'}]}, holiday: d => d === '2026-12-28' ? {name: 'Lễ'} : null};
  const [d] = collect(src, '2026-12-28', '2026-12-28');
  assert.deepEqual(d.items.map(x => x.title), ['Khám', 'Giỗ Mẫu (20/11 âm)', 'Việc']); assert.deepEqual(d.work.map(t => [t.title, t.cal, t.color]), [['HSKT', 'A', '#111111']]); assert.equal(d.holiday, 'Lễ');
  assert.deepEqual(collect(src, '2027-05-01', '2027-05-01')[0].items.map(x => x.title), ['Lao (BCG)', 'Sàng lọc sơ sinh: máu gót chân, tim, thính lực', 'Dự sinh'], 'mốc đã tích thì thôi');
  // thanh trong tuần: việc nhiều ngày liền 1 thanh, không đè nhau, việc riêng nằm trên việc công ty
  const wk = bars(collect({lich: {events: [ev('Dài', '2026-12-26', '', {end: '2026-12-29'}), ev('Lẻ', '2026-12-29', ''), ev('Lặp', '2026-12-28', 'w')]}, work: src.work}, '2026-12-28', '2027-01-03'));
  assert.deepEqual(wk.map(b => [b.x.title, b.from, b.to, b.begin, b.done, b.lane]), [['Dài', 0, 1, false, true, 0], ['Lặp', 0, 0, true, true, 1], ['Lẻ', 1, 1, true, true, 1], ['HSKT', 0, 1, false, true, 2]]);
  const two = bars(collect({lich: {events: [ev('Lẻ', '2026-12-28', '')]}, giapha: {people: [{name: 'Mẫu', gio: '20/11'}]}}, '2026-12-28', '2027-01-03'), x => x.kind === 'gio' ? 2 : 1).map(b => [b.x.kind, b.lane, b.rows]);
  assert.deepEqual(two, [['gio', 0, 2], ['own', 2, 1]], 'giỗ luôn nằm trên việc riêng, thanh cao 2 hàng không đè việc khác');
  const all = collect({church: true, lich: {events: [ev('Riêng', '2026-12-24', '', {end: '2026-12-26'})]}, mebau: {due: '', appts: [{id: 'x', title: 'Khám', date: '2026-12-25', time: '09:00', place: ''}]}, giapha: {people: [{name: 'S', birth: '25/12/1990'}, {name: 'G', gone: true, death: '25/12/2020', gio: ''}]}}, '2026-12-21', '2026-12-27');
  assert.deepEqual(all[4].items.map(x => x.kind), ['care', 'gio', 'sn', 'cg', 'own']); assert.deepEqual(bars(all).filter(b => b.from <= 4 && b.to >= 4).sort((a, b) => a.lane - b.lane).map(b => b.x.kind), ['care', 'gio', 'sn', 'cg', 'own'], 'thứ tự cố định, việc riêng nhiều ngày cũng xếp dưới');
  // việc công ty gom theo công trình: cùng công trình, liền ngày thì 1 cụm; việc đứng 1 mình cao 2 hàng cho đủ tên công trình
  const T = (title, calendarId, startDate, endDate) => ({title, calendarId, startDate, endDate}), jobs = bars(collect({work: {projectOwners: [{id: 'o1', name: 'Nhà A'}, {id: 'o2', name: 'Nhà B'}], calendars: [{id: 'c1', ownerId: 'o1', name: 'Hồ sơ'}, {id: 'c2', ownerId: 'o2', name: 'Hồ sơ'}],
    tasks: [T('a1', 'c1', '2026-12-28', '2026-12-29'), T('b1', 'c2', '2026-12-28', '2026-12-28'), T('a2', 'c1', '2026-12-29', '2026-12-31'), T('b2', 'c2', '2027-01-02', '2027-01-02')]}}, '2026-12-28', '2027-01-03'), () => 1, 2);
  assert.deepEqual(jobs.map(b => [b.x.title, b.lane, b.rows, b.job.name, b.job.lane, b.job.rows, b.job.from, b.job.to]).sort(), [['a1', 0, 1, 'Nhà A', 0, 2, 0, 3], ['a2', 1, 1, 'Nhà A', 0, 2, 0, 3], ['b1', 2, 2, 'Nhà B', 2, 2, 0, 0], ['b2', 0, 2, 'Nhà B', 0, 2, 5, 5]]);
  const {toHex, fromHex, tint} = require('../ca-nhan/lich-tinh.js'); assert.deepEqual([fromHex('hsb', '#cc0000'), fromHex('hsl', '#cc0000'), toHex('hsb', [210, 50, 80]), toHex('hsl', [120, 100, 25]), tint('#000000', .5)], [[0, 100, 80], [0, 100, 40], '#6699cc', '#008000', '#808080']);
  const {menh} = require('../ca-nhan/gia-pha-tinh.js'); assert.deepEqual(['1984', '12/3/1990', '1994', '20/1/1996', '1924', ''].map(menh), ['Hải Trung Kim', 'Lộ Bàng Thổ', 'Sơn Đầu Hỏa', 'Sơn Đầu Hỏa', 'Hải Trung Kim', ''], 'trước Tết tính năm âm cũ');
  // sinh nhật: có đủ ngày tháng năm, còn sống, không trùng bé ở Hành trình nuôi con
  const born = [{name: 'A', birth: '30/12/1990'}, {name: 'B', birth: '1990'}, {name: 'C', birth: '30/12/1950', gone: true}, {name: 'D', birth: '30/12/2024'}, {name: 'E', birth: '2026-12-30'}];
  assert.deepEqual(collect({giapha: {people: born}, nuoicon: {kids: [{id: 'k', name: 'D', birth: '2024-12-30', due: ''}], items: [], marks: {}}}, '2026-12-28', '2027-01-03').flatMap(x => x.items.filter(i => i.title.startsWith('Sinh nhật')).map(i => [x.day, i.kind, i.title, i.note])), [['2026-12-30', 'care', 'Sinh nhật D', 'tròn 2 tuổi'], ['2026-12-30', 'sn', 'Sinh nhật A', 'tròn 36 tuổi']]);
  // đồng nghiệp: đứng ngay sau sinh nhật người nhà; ai đã có trong gia phả thì chỉ ghi 1 lần
  assert.deepEqual(collect({giapha: {people: [{name: 'Nguyễn Văn Mẫu', birth: '30/12/1990'}]}, nhansu: [{name: 'Mẫu', birth: '1990-12-30'}, {name: 'Trần Thử', birth: '1995-12-30'}, {name: 'Lê Sau', birth: '1995-03-01'}]}, '2026-12-30', '2026-12-30')[0].items.map(i => [i.kind, i.title, i.note, i.href]), [['sn', 'Sinh nhật Nguyễn Văn Mẫu', 'tròn 36 tuổi', 'gia-pha'], ['dn', 'Sinh nhật Trần Thử', 'đồng nghiệp, tròn 31 tuổi', '/nhan-su']]);
  const died = (death, from, to, gio = '19/11') => collect({giapha: {people: [{name: 'Họ B', gone: true, death, gio}]}}, from, to).flatMap(x => x.items.map(i => [x.day, i.title, i.short]));
  assert.deepEqual(died('28/12/2026', '2026-12-01', '2028-01-10'), [['2027-12-28', 'Giỗ Họ B (mất 20/11 âm)', ['Giỗ Họ B (20/11 âm)', 'Giỗ H B (20/11 âm)']]], 'giỗ đúng ngày dương hôm mất, từ năm sau');
  assert.deepEqual(died('28/12/2026', '2027-12-28', '2027-12-28', ''), [['2027-12-28', 'Giỗ Họ B (mất 20/11 âm)', ['Giỗ Họ B (20/11 âm)', 'Giỗ H B (20/11 âm)']]], 'chưa ghi ngày giỗ âm vẫn nhắc');
  assert.deepEqual([['28/12/2021', '2026-12-28'], ['1978', '2026-12-27']].map(([death, day]) => { const [x] = collect({giapha: {people: [{name: 'B', gone: true, death, gio: '19/11'}]}}, day, day)[0].items; return [x.years, x.note]; }), [[5, 'đã mất 5 năm'], [48, 'đã mất 48 năm']]);
  assert.deepEqual(died('1978', '2026-12-20', '2026-12-31'), [['2026-12-27', 'Giỗ Họ B (19/11 âm)', ['Giỗ Họ B (19/11 âm)', 'Giỗ H B (19/11 âm)']]], 'chỉ có năm mất: nhắc theo ngày giỗ âm lịch');
  assert.deepEqual(collect({giapha: {people: [{name: 'Nguyễn Văn Mẫu', gone: true, death: '28/12/2020', gio: ''}, {name: 'Lê Thị Mẫu', birth: '28/12/1990'}]}}, '2026-12-28', '2026-12-28')[0].items.map(x => x.short), [['Giỗ Nguyễn Văn Mẫu (15/11 âm)', 'Giỗ NV MẪU (15/11 âm)'], ['Sinh nhật Lê Thị Mẫu', 'SN Lê Thị Mẫu', 'SN LT MẪU']], 'các cách ghi, đủ tên trước');
  assert.deepEqual(collect({giapha: {people: [{name: 'B', gio: '30/11'}]}}, '2026-12-28', '2027-01-31').filter(x => x.items.length).length, 1);
});

test('Lịch cá nhân: việc mới tự lấy màu kế tiếp, đổi bộ màu, tô lại theo ngày', () => {
  const {clean, apply} = require('../ca-nhan/lich-data.js'), ev = (id, date, more) => ({id, title: id, date, ...more}), colors = doc => Object.fromEntries(doc.events.map(e => [e.id, e.color]));
  const doc = clean({palette: '__proto__', events: [ev('viec1', '2026-12-30'), ev('viec2', '2026-12-20', {color: 99}), ev('viec3', '2026-12-25', {color: '7'})]});
  assert.equal(doc.palette, 'default'); assert.deepEqual(colors(doc), {viec1: 0, viec2: 1, viec3: 7}, 'việc cũ chưa có màu thì tự tô');
  apply(doc, {event: ev('viec4', '2026-12-21')}); apply(doc, {event: ev('viec1', '2026-12-30', {title: 'Đổi tên'})}); assert.deepEqual(colors(doc), {viec1: 0, viec2: 1, viec3: 7, viec4: 8});
  apply(doc, {event: ev('viec5', '2026-12-22', {color: 19})}); apply(doc, {event: ev('viec6', '2026-12-23')}); assert.equal(colors(doc).viec6, 0, 'hết 20 màu thì quay lại đầu');
  // tick xong: việc lặp tick từng lần, việc thường tick cả việc; sửa, dời không mất dấu
  const got = id => doc.events.find(e => e.id === id), shows = day => collect({lich: doc}, day, day)[0].items.map(x => x.id + (x.done ? '+' : ''));
  apply(doc, {event: ev('lap01', '2027-03-01', {rep: 'w'})}); apply(doc, {event: ev('le001', '2027-03-01')});
  for (const id of ['lap01', 'le001']) assert.equal(apply(doc, {tick: {id, day: '2027-03-01', on: true}}), true);
  assert.deepEqual(shows('2027-03-01').sort(), ['lap01+', 'le001+']); assert.deepEqual(shows('2027-03-08'), ['lap01']);
  apply(doc, {event: ev('le001', '2027-03-02')}); assert.deepEqual(shows('2027-03-02'), ['le001+'], 'dời ngày vẫn còn dấu'); assert.deepEqual(clean(doc).events, doc.events);
  apply(doc, {tick: {id: 'le001', day: '2027-03-02', on: false}}); assert.equal('done' in got('le001'), false);
  assert.equal(apply(doc, {tick: {id: 'khong', day: '2027-03-01', on: true}}), false); assert.equal(apply(doc, {tick: {id: 'lap01', day: 'x', on: true}}), false); apply(doc, {del: 'lap01'}); apply(doc, {del: 'le001'});
  assert.equal(apply(doc, {palette: 'olive'}), true); assert.equal(apply(doc, {palette: 'constructor'}), false); assert.equal(doc.palette, 'olive');
  apply(doc, {fill: true}); assert.deepEqual(colors(doc), {viec2: 0, viec4: 1, viec5: 2, viec6: 3, viec3: 4, viec1: 5}); assert.deepEqual(clean(doc), doc);
});

test('Lịch cá nhân: khoá việc lặp lại, đổi màu từng loại lịch', () => {
  const {clean, apply} = require('../ca-nhan/lich-data.js'), {COLOR_PALETTES} = require('../palettes.js'), ev = (id, more) => ({id, title: id, date: '2026-12-28', ...more}), doc = clean({events: [ev('nam01', {rep: 'y', lock: true}), ev('le001', {lock: true}), ev('le002')], palette: 'olive', tones: {gio: 3, sn: '#1ABC9C', cg: 99, x: 1}, icons: {gio: 'heart', sn: 'khong-co'}}), got = id => doc.events.find(e => e.id === id);
  assert.deepEqual([got('nam01').lock, got('le001').lock, got('le002').lock], [true, true, undefined], 'việc thường cũng khoá được');
  assert.deepEqual([doc.tones, doc.icons], [{gio: COLOR_PALETTES.olive[3], sn: '#1ABC9C'}, {gio: 'heart'}], 'bản cũ lưu số màu: đổi ra mã màu đang thấy'); apply(doc, {palette: 'flat'}); assert.equal(doc.tones.gio, COLOR_PALETTES.olive[3], 'đổi bộ màu việc riêng không đổi màu loại lịch');
  for (const op of [{event: ev('nam01', {rep: 'y', title: 'Khác'})}, {del: 'nam01'}]) assert.equal(typeof apply(doc, op), 'string');
  assert.equal(got('nam01').title, 'nam01'); assert.equal(apply(doc, {tick: {id: 'nam01', day: '2026-12-28', on: true}}), true, 'đang khoá vẫn tích xong được');
  assert.equal(apply(doc, {lock: {id: 'nam01', on: false}}), true); assert.equal(apply(doc, {event: ev('nam01', {rep: 'y', title: 'Khác'})}), true); assert.equal(got('nam01').title, 'Khác');
  assert.equal(apply(doc, {lock: {id: 'le002', on: true}}), true); assert.equal(typeof apply(doc, {del: 'le002'}), 'string'); apply(doc, {lock: {id: 'le002', on: false}}); apply(doc, {event: ev('le002', {note: ' a \r\n  b\tc '})}); assert.equal(got('le002').note, 'a \n b c', 'ghi chú giữ xuống dòng');
  assert.equal(apply(doc, {icon: {k: 'sn', name: 'gift'}}), true); assert.equal(doc.icons.sn, 'gift'); assert.notEqual(apply(doc, {icon: {k: 'sn', name: 'constructor'}}), true); assert.notEqual(apply(doc, {icon: {k: 'x', name: 'gift'}}), true);
  assert.equal(apply(doc, {tone: {k: 'gio', c: '#aabbcc'}}), true); assert.equal(doc.tones.gio, '#aabbcc'); assert.notEqual(apply(doc, {tone: {k: '__proto__', c: '#aabbcc'}}), true); assert.notEqual(apply(doc, {tone: {k: 'gio', c: 'red;x'}}), true);
  assert.equal(apply(doc, {tone: {k: 'gio', c: null}}), true); assert.equal('gio' in doc.tones, false); assert.deepEqual(clean(doc), doc);
});

test('Lịch cá nhân: việc theo giờ, trùng giờ thì chia cột', () => {
  const {slots} = require('../ca-nhan/lich-tinh.js'), {clean} = require('../ca-nhan/lich-data.js'), at = list => slots(list.map(([time, till, end]) => ({time, till, end}))).map(s => [s.from, s.to, s.col, s.cols]);
  assert.deepEqual(at([['', ''], ['09:00', '10:30'], ['10:00', ''], ['10:30', '11:00'], ['13:00', '13:15'], ['23:30', ''], ['08:00', '', '2026-12-30']]), [[540, 630, 0, 2], [600, 660, 1, 2], [630, 660, 0, 2], [780, 795, 0, 1], [1410, 1440, 0, 1]]);
  const till = more => clean({events: [{id: 'viec1', title: 'x', date: '2026-12-30', time: '09:00', till: '10:00', ...more}]}).events[0].till;
  assert.deepEqual([till(), till({till: '08:00'}), till({time: ''}), till({end: '2026-12-31'}), till({till: '25:00'})], ['10:00', '', '', '', '']);
});

test('Gia phả: lớp đang học theo tuổi, đổi con thứ thì anh em tự đẩy số', () => {
  const T = require('../ca-nhan/gia-pha-tinh.js'), {apply} = require('../ca-nhan/gia-pha-data.js'), at = (birth, day = '2026-12-23', more) => T.grade({birth, ...more}, day);
  assert.deepEqual([at('2020'), at('5/12/2020'), at('2021'), at('2009'), at('2008'), at(''), at('2020', '2026-08-31'), at('2019', '2027-06-01'), at('2015', undefined, {gone: true})], ['lớp 1', 'lớp 1', '', 'lớp 12', '', '', '', 'lớp 2', '']);
  assert.match(T.ageTag({birth: '2/3/2020'}, '2026-12-23'), /^Canh Tý - 6 tuổi - lớp 1$/);
  const P = (id, rank, ...parents) => ({id, name: id, sex: 'm', parents, rank}), doc = {people: [P('bo00', 0), P('con1', 1, 'bo00'), P('con2', 0, 'bo00'), P('con3', 3, 'bo00'), P('chau', 1, 'con1')], couples: []};
  const now = () => doc.people.filter(p => p.parents[0] === 'bo00').map(p => p.id.at(-1) + p.rank).join(' '), set = (id, rank) => apply(doc, {edit: {id, name: id, rank}});
  set('con3', 1); assert.equal(now(), '12 23 31', 'về số 1 thì người đang số 1 lùi xuống'); set('con3', 3); assert.equal(now(), '11 22 33', 'ra sau thì người ở giữa dồn lên');
  apply(doc, {person: {id: 'con4', name: 'con4', rank: 2}, as: 'child', of: 'bo00'}); assert.equal(now(), '11 23 34 42', 'thêm con vào giữa'); set('con4', 2); assert.equal(now(), '11 23 34 42');
  doc.people.find(p => p.id === 'con2').rank = 1; set('con4', 1); assert.equal(new Set(now().split(' ').map(x => x[1])).size, 4, 'đang trùng số thì gỡ luôn'); assert.equal(doc.people.find(p => p.id === 'chau').rank, 1, 'nhà khác không đổi');
});

test('Gia phả: danh sách lì xì', () => {
  const {clean, apply} = require('../ca-nhan/gia-pha-data.js'), people = [], couples = [], add = (id, sex, parents = [], more = {}) => people.push({id, name: id, sex, parents, birth: '', ...more}), wed = (a, b) => couples.push([a, b]);
  add('ongg', 'm'); add('boo1', 'm', ['ongg'], {rank: 1}); add('chu1', 'm', ['ongg'], {rank: 2}); add('bac1', 'm', ['ongg'], {rank: 3});
  add('anh1', 'm', ['boo1'], {rank: 1}); add('toi1', 'm', ['boo1'], {rank: 2}); add('voo1', 'f'); wed('toi1', 'voo1'); add('con1', 'f', ['toi1', 'voo1']);
  add('em01', 'm', ['boo1'], {rank: 3}); add('em02', 'f', ['boo1'], {rank: 4}); add('re02', 'm'); wed('em02', 're02'); add('em03', 'm', ['boo1'], {rank: 5}); add('dau3', 'f'); wed('em03', 'dau3'); add('chau', 'm', ['em03', 'dau3']); add('mat1', 'm', ['boo1'], {rank: 6, gone: true});
  add('emho', 'f', ['chu1'], {rank: 1}); add('la01', 'm');
  const list = me => GP.lixi({people, couples}, me).map(h => (h.pair ? '+' : '') + h.heads.join('-') + ': ' + h.list.map(x => x.p.id).join(' '));
  // em chưa cưới: nhận; em đã cưới chưa có con: cả 2 vợ chồng nhận; em có con: chỉ con nhận; anh, chú, vợ, người mất, người ngoài họ: không
  assert.deepEqual(list('toi1').sort(), ['+em02-re02: em02 re02', 'boo1: em01', 'chu1: emho', 'em03-dau3: chau', 'toi1-voo1: con1']);
  people.find(p => p.id === 'chau').gone = true; assert.ok(list('toi1').includes('+em03-dau3: em03 dau3'), 'không còn con thì lại nhận');
  const doc = clean({people, couples, me: 'khong-co'}); assert.equal(doc.me, undefined); assert.equal(apply(doc, {me: 'toi1'}), true); assert.equal(clean(doc).me, 'toi1'); assert.notEqual(apply(doc, {me: 'zzzz'}), true);
  // người lớn: vai bố mẹ trở lên kể cả dâu rể và bên vợ, vai cao trước; không anh chị, không người mất, không thông gia
  add('ba02', 'f'); wed('ongg', 'ba02'); add('thim', 'f'); wed('chu1', 'thim'); add('bovo', 'm'); add('mevo', 'f'); wed('bovo', 'mevo'); people.find(p => p.id === 'voo1').parents = ['bovo', 'mevo']; people.find(p => p.id === 'bac1').gone = true;
  add('conr', 'm', ['tgia']); add('tgia', 'm'); wed('con1', 'conr');
  const elders = GP.lixi({people, couples}, 'toi1', undefined, true).map(h => h.list.map(x => x.p.id).join(' ')); assert.equal(elders[0], 'ongg ba02'); assert.deepEqual(elders.slice(1).sort(), ['boo1', 'bovo mevo', 'chu1 thim']);
  // số tiền và dấu đã đưa: riêng từng Tết, sửa 1 thứ không mất thứ kia, số lạ bị kẹp, xoá người thì bỏ theo
  for (const gift of [{year: 2027, id: 'em01', k: 200}, {year: 2027, id: 'em01', done: true}, {year: 2028, id: 'em01', k: -5}, {year: 2027, id: 'chau', k: 'x'}, {year: 2027, id: 'mat1', k: 50}]) assert.equal(apply(doc, {gift}), true);
  assert.deepEqual(clean(doc).gifts, {2027: {em01: {k: 200, done: true}, mat1: {k: 50, done: false}}}); assert.equal(apply(doc, {gift: {year: '__proto__', id: 'em01', k: 1}}), false); assert.notEqual(apply(doc, {gift: {year: 2027, id: 'zzzz', k: 1}}), true);
  assert.equal(apply(doc, {del: 'mat1'}), true); assert.deepEqual(Object.keys(clean(doc).gifts[2027]), ['em01']);
});
test('lịch: việc lặp hằng năm nhiều ngày giữ nguyên số ngày, tick theo từng lần', () => {
  const {clean, apply} = require('../ca-nhan/lich-data.js'), {collect, startOf} = require('../ca-nhan/lich-tinh.js'), e = {id: 'tet01', title: 'Nghỉ', date: '2026-02-14', end: '2026-02-20', rep: 'l'}, doc = clean({events: []});
  assert.equal(apply(doc, {event: e}), true); assert.equal(doc.events[0].end, '2026-02-20'); assert.equal(startOf(doc.events[0], '2027-02-06'), '2027-02-03');
  apply(doc, {tick: {id: 'tet01', day: '2027-02-03', on: true}});
  const d = collect({lich: doc}, '2027-01-20', '2027-02-25').filter(x => x.items.length); assert.deepEqual([d.length, d[0].day, d[0].lunar.d, d[6].lunar.d, d[6].items[0].end, d[6].items[0].done], [7, '2027-02-03', 27, 4, '2027-02-09', true]);
  apply(doc, {event: {...e, rep: 'y'}}); assert.equal(collect({lich: doc}, '2027-02-01', '2027-02-28').filter(x => x.items.length).length, 7);
  apply(doc, {event: {...e, rep: 'm'}}); assert.equal(doc.events[0].end, '', 'tuần, tháng: chỉ 1 ngày'); assert.match(apply(doc, {event: {...e, end: '2026-06-01'}}), /60 ngày/);
});

test('lịch: thêm bé mới là có ngay lịch khám, tiêm của bé', () => {
  const {collect} = require('../ca-nhan/lich-tinh.js'), kid = (id, name, birth) => ({id, name, birth, due: ''}), get = kids => collect({nuoicon: {kids, marks: {}}}, '2026-01-01', '2026-12-31').flatMap(d => d.items).filter(x => x.kind === 'care');
  const one = get([kid('be1a', 'Bé A', '2026-01-10')]), two = get([kid('be1a', 'Bé A', '2026-01-10'), kid('be2a', 'Bé B', '2026-03-05')]);
  { const due = '2027-03-01', me = (appts, m = {}, birth = '') => collect({nuoicon: {kids: [{id: 'be1a', name: '', birth, due}], marks: {be1a: m}}, mebau: {due, appts}}, '2026-06-01', '2027-03-31').flatMap(d => d.items.map(x => ({...x, day: d.day}))), hg = me([]).find(x => x.title === 'Tiêm phòng ho gà');
    assert.equal(hg.day, '2026-11-30', 'tuần 27'); assert.match(hg.note, /Tuần 27–36, làm đến 07\/02/); assert.ok(!me([], {mhoga: {s: 'xong'}}).some(x => x.title === 'Tiêm phòng ho gà')); assert.equal(me([{date: '2026-12-10', title: 'Tiêm phòng ho gà'}]).filter(x => x.title === 'Tiêm phòng ho gà').length, 1, 'đã đặt lịch thì không ghi 2 lần'); assert.ok(!me([], {}, '2026-12-20').some(x => /ho gà$/.test(x.title)), 'sinh rồi thì thôi'); }
  assert.ok(one.length > 3); assert.ok(two.length > one.length && two.some(x => x.title.startsWith('Bé B: ')));
});

test('lịch: mẫu ghi chú thêm, không trùng, xoá; dữ liệu lạ bị bỏ', () => {
  const {clean, apply} = require('../ca-nhan/lich-data.js'), doc = clean({notes: [{id: 'mau1', t: ' A\r\nB '}, {id: '!', t: 'x'}, null, {id: 'mau2', t: ' '}]});
  assert.deepEqual(doc.notes, [{id: 'mau1', t: 'A\nB'}]);
  assert.equal(apply(doc, {note: {id: 'mau3', t: 'A\nB'}}), true); assert.equal(doc.notes.length, 1, 'trùng chữ thì không thêm');
  assert.equal(apply(doc, {note: {id: 'mau3', t: ' '}}), false); assert.equal(apply(doc, {note: {id: 'mau3', t: 'C'}}), true); apply(doc, {note: {del: 'mau1'}}); assert.deepEqual(clean(doc).notes, [{id: 'mau3', t: 'C'}]);
});
