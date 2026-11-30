const test = require('node:test');
const assert = require('node:assert/strict');
const {handleBoards, handleBoardPublic, MAX_PEN_PTS, SHARE_INDEX_KEY} = require('../boards');

function setup() {
  const db = new Map();
  const store = {get: async k => db.get(k) ?? null, put: async (k, v) => { db.set(k, structuredClone(v)); }};
  const call = (dataKey, method, url, body) => new Promise(resolve => handleBoards({method, headers: {}}, null, url,
    {store, dataKey, readJsonBody: async () => body, sendJson: (r, status, data) => resolve({status, data})}));
  const callPublic = (method, url) => new Promise(resolve => handleBoardPublic({method, headers: {}}, null, url,
    {store, dataDir: __dirname, sendJson: (r, status, data) => resolve({status, data})}));
  return {call, callPublic, db};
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

test('GĐ25.2: chuẩn hoá shape, connector, pen, frame, comment, lọc giá trị sai và giữ tương thích line cũ', async () => {
  const {call} = setup();
  const manyPts = Array.from({length: 1500}, (_, i) => [i * 1.5, Math.sin(i) * 20]);
  const items = [
    {id: 'sh-1', t: 'shape', shape: 'diamond', x: 100, y: 120, w: 180, h: 120, rot: 45, text: 'Kiểm tra', color: '#bfdbfe', borderColor: '#1e293b', borderWidth: 2, dash: 'dashed', evil: 123},
    {id: 'sh-bad', t: 'shape', shape: '<svg onload=1>', x: 0, y: 0, w: 100, h: 100, color: 'javascript:alert(1)'},
    {id: 'cn-1', t: 'connector', pts: [[190, 180], [400, 180]], route: 'elbow', from: {id: 'sh-1', port: 'e'}, to: {id: 'sh-bad', port: 'bad-port'}, arrowStart: 'diamond', arrowEnd: 'arrow', text: 'Nối sang'},
    {id: 'ln-old', t: 'line', pts: [[10, 20], [80, 90]]},
    {id: 'pen-1', t: 'pen', mode: 'highlighter', color: '#fde047', size: 18, pts: manyPts},
    {id: 'pen-bad', t: 'pen', pts: [[10, 10]]},
    {id: 'fr-1', t: 'frame', title: 'Ảnh hiện trạng phòng khách', x: -100, y: -100, w: 800, h: 600, color: '#ffffff'},
    {id: 'cm-1', t: 'comment', x: 250, y: 300, w: 32, h: 32, author: 'KTS Minh', text: 'Kiểm tra ổ cắm vách TV', resolved: true, createdAt: 1700000000000, replies: [{author: 'Thợ điện', text: 'Đã dời sang phải 15cm', at: 1700000100000}, {text: '   '}]}
  ];
  const r = await call('u1', 'POST', '/api/boards/proj-1', {items, baseAt: 0});
  assert.equal(r.status, 200);
  const byId = Object.fromEntries(r.data.items.map(i => [i.id, i]));

  assert.equal(byId['sh-1'].shape, 'diamond');
  assert.equal(byId['sh-1'].rot, 45);
  assert.equal(byId['sh-1'].borderColor, '#1e293b');
  assert.equal(byId['sh-1'].evil, undefined);
  assert.equal(byId['sh-bad'].shape, 'rect');
  assert.equal(byId['sh-bad'].color, undefined);
  assert.equal(byId['cn-1'].route, 'elbow');
  assert.deepEqual(byId['cn-1'].from, {id: 'sh-1', port: 'e'});
  assert.equal(byId['cn-1'].to, undefined);
  assert.deepEqual(byId['ln-old'].pts, [[10, 20], [80, 90]]);
  assert.equal(byId['pen-1'].pts.length, MAX_PEN_PTS);
  assert.equal(byId['pen-bad'], undefined);
  assert.equal(byId['fr-1'].title, 'Ảnh hiện trạng phòng khách');
  assert.equal(byId['cm-1'].resolved, true);
  assert.equal(byId['cm-1'].replies.length, 1);
});

test('GĐ25.3: chia sẻ link chỉ xem không lộ dataKey, giữ token khi lưu bảng, chặn sửa công khai và thu hồi token', async () => {
  const {call, callPublic, db} = setup();
  const secretAccount = 'owner-secret-account';
  await call(secretAccount, 'POST', '/api/boards/p-share', {
    items: [{id: 'n1', t: 'note', x: 0, y: 0, w: 200, h: 200, text: 'Bàn giao thợ mộc'}, {id: 'im1', t: 'img', x: 0, y: 0, w: 100, h: 100, name: 'allowed.webp'}],
    baseAt: 0
  });
  const shared = await call(secretAccount, 'POST', '/api/boards/p-share/share', {action: 'create', projectName: 'Nhà phố Mẫu B'});
  assert.equal(shared.status, 200);
  assert.match(shared.data.sharePath, /^\/bang-trang\/xem\/[A-Za-z0-9_-]{20,}$/);
  const token = shared.data.shareToken;

  // Kiểm tra index và response công khai tuyệt đối không lộ dataKey hay token gốc
  assert.equal(JSON.stringify(db.get(SHARE_INDEX_KEY)).includes(secretAccount), false, 'Index không lưu dataKey thô');
  assert.equal(JSON.stringify(db.get(SHARE_INDEX_KEY)).includes(token), false, 'Index chỉ lưu băm SHA-256 của token');

  const pub = await callPublic('GET', '/api/board-share/' + token);
  assert.equal(pub.status, 200);
  assert.equal(pub.data.readOnly, true);
  assert.equal(pub.data.projectName, 'Nhà phố Mẫu B');
  assert.equal(pub.data.items.length, 2);
  assert.equal(JSON.stringify(pub.data).includes(secretAccount), false, 'API công khai không lộ dataKey');
  assert.equal(pub.data.shareToken, undefined, 'API công khai không trả lại shareToken');

  // Chặn POST công khai & chặn đọc ảnh không thuộc bảng này
  assert.equal((await callPublic('POST', '/api/board-share/' + token)).status, 405);
  assert.equal((await callPublic('GET', '/api/board-share/' + token + '/assets/other-secret.webp')).status, 404);
  assert.equal((await callPublic('GET', '/api/board-share/invalid-token-123456789012345')).status, 404);

  // Chủ bảng lưu cập nhật mới -> link chia sẻ vẫn giữ nguyên hiệu lực và thấy dữ liệu mới
  await call(secretAccount, 'POST', '/api/boards/p-share', {
    items: [{id: 'n1', t: 'note', x: 0, y: 0, w: 200, h: 200, text: 'Cập nhật mới cho thợ điện'}],
    baseAt: Date.now() + 1000,
    force: true
  });
  const pubUpdated = await callPublic('GET', '/api/board-share/' + token);
  assert.equal(pubUpdated.status, 200);
  assert.equal(pubUpdated.data.items[0].text, 'Cập nhật mới cho thợ điện');

  // Thu hồi link -> xem lại lập tức 404
  const rev = await call(secretAccount, 'POST', '/api/boards/p-share/share', {action: 'revoke'});
  assert.equal(rev.status, 200);
  assert.equal(rev.data.shareToken, null);
  assert.equal((await callPublic('GET', '/api/board-share/' + token)).status, 404, 'Đã thu hồi token');
});
