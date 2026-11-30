const test = require('node:test');
const assert = require('node:assert/strict');
const {handleBoards, MAX_PEN_PTS} = require('../boards');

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

  // Shape hợp lệ & lọc kiểu hình lạ về 'rect', bỏ trường lạ
  assert.equal(byId['sh-1'].shape, 'diamond');
  assert.equal(byId['sh-1'].rot, 45);
  assert.equal(byId['sh-1'].borderColor, '#1e293b');
  assert.equal(byId['sh-1'].evil, undefined);
  assert.equal(byId['sh-bad'].shape, 'rect', 'Kiểu hình lạ đưa về rect');
  assert.equal(byId['sh-bad'].color, undefined, 'Màu độc hại bị loại');

  // Connector giữ đầu neo hợp lệ, lọc đầu neo port sai
  assert.equal(byId['cn-1'].route, 'elbow');
  assert.deepEqual(byId['cn-1'].from, {id: 'sh-1', port: 'e'});
  assert.equal(byId['cn-1'].to, undefined, 'Port sai bị lọc bỏ');
  assert.equal(byId['cn-1'].arrowStart, 'diamond');
  assert.equal(byId['cn-1'].text, 'Nối sang');

  // Line cũ 2 điểm vẫn hợp lệ
  assert.deepEqual(byId['ln-old'].pts, [[10, 20], [80, 90]]);
  assert.equal(byId['ln-old'].arrow, true);

  // Pen giới hạn số điểm hợp lý, giữ điểm đầu & cuối; pen < 2 điểm bị loại
  assert.equal(byId['pen-1'].mode, 'highlighter');
  assert.equal(byId['pen-1'].pts.length, MAX_PEN_PTS);
  assert.deepEqual(byId['pen-1'].pts[0], [0, 0]);
  assert.equal(byId['pen-1'].pts.at(-1)[0], Math.round((1499 * 1.5) * 10) / 10);
  assert.equal(byId['pen-bad'], undefined, 'Nét bút chỉ 1 điểm bị loại');

  // Frame & Comment
  assert.equal(byId['fr-1'].title, 'Ảnh hiện trạng phòng khách');
  assert.equal(byId['cm-1'].author, 'KTS Minh');
  assert.equal(byId['cm-1'].resolved, true);
  assert.equal(byId['cm-1'].replies.length, 1, 'Phản hồi rỗng bị lọc bỏ');
  assert.equal(byId['cm-1'].replies[0].text, 'Đã dời sang phải 15cm');
});
