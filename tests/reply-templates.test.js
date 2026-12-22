const test = require('node:test');
const assert = require('node:assert/strict');
const {applyVars, buildMessage, mergeTemplates, softenEnding, fold, BASE} = require('../mau-tra-loi-data.js');
const {normalizeDoc} = require('../reply-templates.js');

test('thay biến xưng hô, viết hoa đầu câu', () => {
  assert.equal(applyVars('{toi} chào {kh} - {toi} {ten} sẽ phụ trách {du_an} ạ', {kh: 'chị'}), 'Em chào chị - em Đức sẽ phụ trách nhà mình ạ');
  assert.equal(applyVars('{kh} ơi, {toi} gửi {kh} nhé', {kh: 'anh chị', ten: 'Nam'}), 'Anh chị ơi, em gửi anh chị nhé');
  assert.equal(applyVars('Xin chào.\n{kh} xem giúp {toi}. {toi} cảm ơn', {kh: 'em'}), 'Xin chào.\nEm xem giúp anh. Anh cảm ơn');
});

test('mọi mẫu gốc thay hết biến ở cả 5 cách gọi', () => {
  assert.ok(BASE.length >= 15 && BASE.length <= 40);
  for (const kh of ['chị', 'anh', 'anh chị', 'em', 'bạn']) for (const t of BASE) {
    const text = buildMessage(t, {kh, du_an: 'căn A1201'});
    assert.doesNotMatch(text, /\{[a-z_]+\}/, t.id);
  }
});

test('mẫu CTV: gọi bạn xưng mình, gọi em xưng anh', () => {
  const t = BASE.find(x => x.id === 'ctv-ban-giao');
  assert.equal(t.kho, 'ctv');
  assert.match(buildMessage(t, {kh: 'bạn'}), /^B ơi mình gửi/);
  assert.doesNotMatch(buildMessage(BASE.find(x => x.id === 'ctv-hoi'), {kh: 'em'}), / (em|ạ)\?/);
  assert.match(buildMessage(t, {kh: 'em'}), /^Em ơi anh gửi/);
});

test('checklist chỉ giữ ý được tick và đánh số lại', () => {
  const t = BASE.find(x => x.id === 'note-thiet-bi');
  const text = buildMessage(t, {kh: 'anh'}, new Set([0]));
  assert.match(text, /1\/ Bếp:/);
  assert.match(text, /2\/ Logia:/);
  assert.doesNotMatch(text, /Robot hút bụi/);
});

test('ghép mẫu gốc với phần đã sửa theo id', () => {
  const merged = mergeTemplates(BASE, {items: [{...BASE[0], title: 'Sửa'}, {id: 'moi', group: 'Khác', title: 'Mới', body: 'x', items: []}], deleted: [BASE[1].id]});
  assert.equal(merged[0].title, 'Sửa');
  assert.ok(merged[0]._edited);
  assert.ok(!merged.some(t => t.id === BASE[1].id));
  assert.equal(merged.at(-1).id, 'moi');
});

test('server lọc dữ liệu mẫu: giới hạn mẫu và độ dài', () => {
  const doc = normalizeDoc({items: [{id: 'a', title: 'T', body: 'x'.repeat(9999), items: ['i', '']}, {id: 'bad id', title: 'T'}, {id: 'a', title: 'trùng'}, {id: 'c', title: ''}], deleted: ['chao', 'sai id!']});
  assert.equal(doc.items.length, 1);
  assert.equal(doc.items[0].body.length, 4000);
  assert.deepEqual(doc.items[0].items, ['i']);
  assert.deepEqual(doc.deleted, ['chao']);
  assert.equal(normalizeDoc({items: Array.from({length: 500}, (_, i) => ({id: 'x' + i, title: 't'}))}).items.length, 300);
});

test('khách xưng "em": bỏ "ạ" cuối câu, anh/chị giữ nguyên', () => {
  assert.equal(softenEnding('Gửi giúp {toi} nhé ạ. Cảm ơn nhiều ạ!', 'em'), 'Gửi giúp {toi} nhé. Cảm ơn nhiều nhé!');
  assert.equal(softenEnding('Mình đã chốt chưa ạ?', 'em'), 'Mình đã chốt chưa em?');
  assert.equal(softenEnding('Vâng ạ, em xem\nDạ ạ', 'Em'), 'Vâng nhé, em xem\nDạ nhé');
  assert.equal(softenEnding('Dạ, bạn Hạnh ở đạo ạ', 'em'), 'Dạ, bạn Hạnh ở đạo nhé');
  assert.equal(softenEnding('Cảm ơn nhiều ạ.', 'chị'), 'Cảm ơn nhiều ạ.');
  assert.equal(applyVars('{toi} cảm ơn {kh} ạ.', {kh: 'em'}), 'Anh cảm ơn em nhé.');
  assert.match(buildMessage(BASE.find(x => x.id === 'chao'), {kh: 'em'}), /phụ trách thiết kế nhà mình nhé$/);
  assert.match(buildMessage(BASE.find(x => x.id === 'chao'), {kh: 'anh'}), /ạ$/);
});

test('tìm kiếm không phân biệt dấu', () => {
  assert.ok(fold('Nhà phố Đẹp').includes(fold('nha pho')));
  assert.equal(fold('Đường'), 'duong');
});

test('kho mẫu theo mục menu: khách / văn bản lưu ý / quy cách / cộng tác viên', () => {
  const doc = normalizeDoc({items: [{id: 'a', title: 'A', kho: 'quy-cach'}, {id: 'b', title: 'B', kho: 'hack'}, {id: 'c', title: 'C'}]});
  assert.deepEqual(doc.items.map(x => x.kho), ['quy-cach', 'khach', 'khach']);
});

test('ghi chú chung: vùng đặt tên, gạch đầu dòng, lọc dữ liệu sai', () => {
  const doc = normalizeDoc({items: [], notes: {zones: [{id: 'z1', name: '  ', items: [{id: 'i1', text: 'Ý tưởng'}, {id: 'bad id', text: 'x'}]}, {id: '../x', name: 'Hỏng'}]}});
  assert.deepEqual(doc.notes, {zones: [{id: 'z1', name: 'Vùng mới', items: [{id: 'i1', text: 'Ý tưởng'}]}]});
  assert.deepEqual(normalizeDoc({items: []}).notes, {zones: []});
});

test('mẫu trả lời: máy khác vừa lưu bản mới hơn thì báo 409, không đè im lặng; tab mở từ bản web cũ (chưa gửi mốc) vẫn lưu được', async () => {
  const kho = new Map(), store = {get: async k => kho.get(k) || null, put: async (k, v) => { kho.set(k, v); }};
  const call = (method, body) => new Promise(done => require('../reply-templates').handleReplyTemplates({method}, {}, '/api/reply-templates',
    {store, dataKey: 'a', readJsonBody: async () => body, sendJson: (res, status, data) => done({status, data})}));
  const one = id => [{id, title: id, body: 'x'}];
  assert.equal((await call('POST', {items: one('may-a'), baseAt: 0})).status, 200);
  assert.equal((await call('POST', {items: one('may-b'), baseAt: 0})).status, 409);
  assert.deepEqual((await call('GET')).data.items.map(t => t.id), ['may-a']);
  assert.equal((await call('POST', {items: one('may-b'), baseAt: 0, force: true})).status, 200);
  assert.equal((await call('POST', {items: one('tab-cu')})).status, 200);
});
