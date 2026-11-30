const test = require('node:test');
const assert = require('node:assert/strict');
const {handleBoards, handleBoardPublic, MAX_PEN_PTS, MAX_TOPICS, SHARE_INDEX_KEY} = require('../boards');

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

  assert.equal(JSON.stringify(db.get(SHARE_INDEX_KEY)).includes(secretAccount), false, 'Index không lưu dataKey thô');
  assert.equal(JSON.stringify(db.get(SHARE_INDEX_KEY)).includes(token), false, 'Index chỉ lưu băm SHA-256 của token');

  const pub = await callPublic('GET', '/api/board-share/' + token);
  assert.equal(pub.status, 200);
  assert.equal(pub.data.readOnly, true);
  assert.equal(pub.data.projectName, 'Nhà phố Mẫu B');
  assert.equal(pub.data.items.length, 2);
  assert.equal(JSON.stringify(pub.data).includes(secretAccount), false);
  assert.equal(pub.data.shareToken, undefined);

  assert.equal((await callPublic('POST', '/api/board-share/' + token)).status, 405);
  assert.equal((await callPublic('GET', '/api/board-share/' + token + '/assets/other-secret.webp')).status, 404);
  assert.equal((await callPublic('GET', '/api/board-share/invalid-token-123456789012345')).status, 404);

  await call(secretAccount, 'POST', '/api/boards/p-share', {
    items: [{id: 'n1', t: 'note', x: 0, y: 0, w: 200, h: 200, text: 'Cập nhật mới cho thợ điện'}],
    baseAt: Date.now() + 1000,
    force: true
  });
  const pubUpdated = await callPublic('GET', '/api/board-share/' + token);
  assert.equal(pubUpdated.status, 200);
  assert.equal(pubUpdated.data.items[0].text, 'Cập nhật mới cho thợ điện');

  const rev = await call(secretAccount, 'POST', '/api/boards/p-share/share', {action: 'revoke'});
  assert.equal(rev.status, 200);
  assert.equal(rev.data.shareToken, null);
  assert.equal((await callPublic('GET', '/api/board-share/' + token)).status, 404);
});

test('GĐ26.1 & 26.3: nhiều bảng / dự án, giữ bảng cũ mặc định, cách ly tài khoản, chuẩn hoá cây mindmap, giới hạn 5000 chủ đề & lọc relationship mồ côi', async () => {
  const {call, db} = setup();
  const {keyFor} = require('../boards');

  // 1) Giả lập dữ liệu cũ (chỉ có doc ở keyFor cũ, chưa có board-list-v1) -> vẫn đọc ra bảng mặc định nguyên vẹn
  db.set(keyFor('acc1', 'p1'), {items: [{id: 'legacy-note', t: 'note', x: 10, y: 20, w: 200, h: 200, text: 'Dữ liệu bảng cũ'}], updatedAt: 12345});
  const list0 = await call('acc1', 'GET', '/api/boards/p1/list');
  assert.equal(list0.status, 200);
  assert.equal(list0.data.boards.length, 1);
  assert.equal(list0.data.boards[0].id, 'default');
  assert.equal(list0.data.boards[0].mode, 'whiteboard');
  const defBoard = await call('acc1', 'GET', '/api/boards/p1/default');
  assert.equal(defBoard.data.items[0].text, 'Dữ liệu bảng cũ');

  // 2) Tạo bảng mới chế độ Sơ đồ tư duy (mindmap) và thêm 1 bảng trắng phụ
  const createdMm = await call('acc1', 'POST', '/api/boards/p1/create', {name: 'QT Thiết kế - Thi công', mode: 'mindmap'});
  assert.equal(createdMm.status, 200);
  assert.equal(createdMm.data.mode, 'mindmap');
  assert.equal(createdMm.data.name, 'QT Thiết kế - Thi công');
  const mmId = createdMm.data.id;
  assert.equal(createdMm.data.boards.length, 2);

  // Tài khoản khác hoàn toàn không thấy bảng vừa tạo
  const otherAcc = await call('acc2', 'GET', '/api/boards/p1/list');
  assert.equal(otherAcc.data.boards.length, 1);
  assert.equal((await call('acc2', 'GET', '/api/boards/p1/' + mmId)).status, 404);

  // 3) Lưu cây Sơ đồ tư duy: lọc trường sai, lọc relationship trỏ tới id không tồn tại, giới hạn 5000 chủ đề
  const bigChildren = Array.from({length: 5200}, (_, i) => ({id: 'c-' + i, text: 'Mục ' + i, children: []}));
  const saveMm = await call('acc1', 'POST', `/api/boards/p1/${mmId}`, {
    mode: 'mindmap',
    baseAt: createdMm.data.updatedAt,
    mindmap: {
      root: {
        id: 'root',
        text: 'QT THIẾT KẾ - THI CÔNG',
        evilScript: '<script>',
        style: {shape: 'round', fill: '#d4845a', fontSize: 22, bold: true, badProp: 1},
        children: [
          {id: 'm1', text: 'KHẢO SÁT HIỆN TRẠNG', markers: ['dot-red', 'prio-1', '../bad'], href: 'javascript:alert(1)', collapsed: true, children: [{id: 'm1-1', text: 'Đo vẽ mặt bằng', children: []}]},
          {id: 'm2', text: 'HỢP ĐỒNG TẠM ỨNG', href: 'https://gdhome.vn', labels: ['Quan trọng'], children: []},
          ...bigChildren
        ]
      },
      relationships: [
        {id: 'rel-ok', from: 'm1', to: 'm2', text: 'Chuyển bước', color: '#f59e0b'},
        {id: 'rel-ghost', from: 'm1', to: 'non-existent-id', text: 'Bị bỏ'},
        {id: 'rel-self', from: 'm1', to: 'm1', text: 'Tự nối bị bỏ'}
      ],
      summaries: [
        {id: 'sum-ok', parentId: 'root', startIdx: 0, endIdx: 1, text: 'Giai đoạn đầu'},
        {id: 'sum-bad', parentId: 'missing-node', startIdx: 0, endIdx: 1, text: 'Bị bỏ'}
      ],
      boundaries: [
        {id: 'bd-ok', topicId: 'm1', text: 'Khối khảo sát', fill: '#fef3c7'},
        {id: 'bd-bad', topicId: 'missing-node'}
      ],
      mapStyle: {layout: 'timeline', theme: 'islands', branchWidth: 2, coloredBranch: true, hack: 'x'}
    }
  });
  assert.equal(saveMm.status, 200);
  const mm = saveMm.data.mindmap;
  assert.equal(mm.root.evilScript, undefined);
  assert.equal(mm.root.style.badProp, undefined);
  assert.equal(mm.root.style.shape, 'round');
  assert.deepEqual(mm.root.children[0].markers, ['dot-red', 'prio-1'], 'Lọc bỏ marker không hợp lệ');
  assert.equal(mm.root.children[0].href, undefined, 'Chặn javascript: URL');
  assert.equal(mm.root.children[1].href, 'https://gdhome.vn');
  assert.equal(mm.relationships.length, 1, 'Relationship trỏ tới id không tồn tại hoặc tự nối bị loại bỏ');
  assert.equal(mm.relationships[0].id, 'rel-ok');
  assert.equal(mm.summaries.length, 1);
  assert.equal(mm.boundaries.length, 1);
  assert.equal(mm.mapStyle.layout, 'timeline');
  assert.equal(mm.mapStyle.theme, 'islands');
  assert.equal(mm.mapStyle.hack, undefined);

  // Tổng số chủ đề toàn cây không vượt quá MAX_TOPICS (5000)
  let totalCount = 0;
  const countTree = n => { totalCount++; for (const c of n.children || []) countTree(c); };
  countTree(mm.root);
  assert.equal(totalCount, MAX_TOPICS, 'Giới hạn đúng tối đa ' + MAX_TOPICS + ' chủ đề');

  // Bảng mặc định cũ vẫn nguyên vẹn không bị ảnh hưởng
  assert.equal((await call('acc1', 'GET', '/api/boards/p1')).data.items[0].text, 'Dữ liệu bảng cũ');

  // Đổi tên & xoá bảng phụ
  const renamed = await call('acc1', 'POST', `/api/boards/p1/${mmId}`, {action: 'rename', name: 'Sơ đồ Tiến độ'});
  assert.equal(renamed.data.name, 'Sơ đồ Tiến độ');
  const deleted = await call('acc1', 'POST', `/api/boards/p1/${mmId}`, {action: 'delete'});
  assert.equal(deleted.data.boards.length, 1);
  assert.equal((await call('acc1', 'POST', '/api/boards/p1/default', {action: 'delete'})).status, 400, 'Chặn xoá bảng mặc định');
});
