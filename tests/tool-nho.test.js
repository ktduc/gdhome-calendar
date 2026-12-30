const test = require('node:test');
const assert = require('node:assert/strict');
const {normalizeDoc} = require('../tool-nho');

test('tool nhỏ: chỉ giữ trang đúng mẫu, chữ và tên ảnh hợp lệ, bỏ trùng id', () => {
  const name = 'a'.repeat(64) + '.webp';
  const doc = normalizeDoc({pages: [
    {id: 'p1', tpl: 'bia-tang', f: {t: 'TẦNG 2\r\n', 'bad key': 'x', n: 5}, img: {s1: name, s2: '../etc/passwd'}},
    {id: 'p1', tpl: 'bia-phong'}, {id: 'p2', tpl: 'hack'}, {id: '../x', tpl: 'bia-tang'}
  ]});
  assert.equal(doc.pages.length, 1);
  assert.deepEqual(doc.pages[0], {id: 'p1', tpl: 'bia-tang', f: {t: 'TẦNG 2\n'}, img: {s1: name}});
});

test('tool nhỏ: danh sách soạn sẵn chỉ giữ tầng / phòng / công trình là chữ', () => {
  assert.deepEqual(normalizeDoc({lists: {tang: [' TẦNG  9 ', 3, ''], x: ['a']}}).lists, {tang: ['TẦNG 9']});
  assert.equal(normalizeDoc({lists: 'x'}).lists, null);
});

test('tool nhỏ: trạng thái gốc chỉ giữ mẫu hợp lệ; bìa dự án điền từ hồ sơ dự án', () => {
  assert.deepEqual(normalizeDoc({base: {'bia-tang': {f: {t: 'TẦNG 1'}, id: '../x'}, hack: {f: {t: 'x'}}}}).base, {'bia-tang': {f: {t: 'TẦNG 1'}, img: {}}});
  const P = require('../tool-nho-page');
  assert.deepEqual(P.fromProject({name: 'Dự án X', profile: {customer: 'Anh A', buildingType: 'Nhà phố', address: 'Hà Nội'}}),
    {v1: 'Anh A', v2: 'Thiết kế thi công nội thất nhà phố', v3: 'Hà Nội'});
  assert.deepEqual(P.fromProject({name: 'Dự án X', profile: {}}), {v3: 'Dự án X'});
});

test('tool nhỏ: tên file theo chữ chính, ghi PPI vào JPG', () => {
  const P = require('../tool-nho-page');
  assert.equal(P.fileName({tpl: 'bia-tang', f: {t: 'TẦNG 2'}}, 0), '01 - Bìa tầng - TẦNG 2.jpg');
  assert.equal(P.fileName({tpl: 'luu-y-tk', f: {}}, 4), '05 - Lưu ý thiết kế - TIẾN ĐỘ TRIỂN KHAI - LƯU Ý TRONG QUÁ TRÌNH THIẾT KẾ.jpg');
  const jfif = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1]);
  assert.deepEqual([...P.setJpegDpi(jfif, 240).slice(13, 18)], [1, 0, 240, 0, 240]);
  assert.ok(P.render({id: 'x', tpl: 'luu-y-tc', f: {}, img: {}}, () => '').includes('GIAI ĐOẠN 5'));
});

test('phân loại note: đọc theo không gian, đoán đội, tách phát sinh, gom nhóm và copy', () => {
  const N = require('../tool-nho-note');
  const raw = '19.12.2026 - VP MẪU\nTổng thể\nSảnh\n\n* Lắp hoàn thiện tủ điện\n* 1 tủ ngăn kéo màu trắng, R300 x C250\n\nP. Bếp\n\n* Ốp vách nhựa (PS)\n- Kiểm tra, lắp kín thoát chậu\n* Defect, vệ sinh\n* Chữ to (Phát sinh)\n';
  const r = N.parse(raw);
  assert.equal(r.title, '19.12.2026 - VP MẪU');
  assert.deepEqual(r.empty, ['Tổng thể']);
  assert.deepEqual(r.items.map(i => [i.room, i.t, i.team, i.kind]), [
    ['Sảnh', 'Lắp hoàn thiện tủ điện', 'Điện', 'Điều chỉnh'], ['Sảnh', '1 tủ ngăn kéo màu trắng, R300 x C250', 'Nội thất', 'Điều chỉnh'],
    ['P. Bếp', 'Ốp vách nhựa', 'Nội thất', 'Phát sinh'], ['P. Bếp', 'Kiểm tra, lắp kín thoát chậu', 'Thô', 'Điều chỉnh'],
    ['P. Bếp', 'Defect, vệ sinh', '', 'Điều chỉnh'], ['P. Bếp', 'Chữ to', 'Nội thất', 'Phát sinh']]);
  assert.deepEqual(N.group(r.items, 'team').map(g => [g[0], g[1].length]), [['Điện', 1], ['Thô', 1], ['Nội thất', 3], ['', 1]]);
  assert.equal(N.toText('A', r.items.slice(1, 3), 'team'), 'A\n\nNỘI THẤT\nSảnh\n* 1 tủ ngăn kéo màu trắng, R300 x C250\nP. Bếp\n* Ốp vách nhựa (Phát sinh)');
  assert.equal(N.toHtml('A & B', r.items.slice(4, 5), 'team'), '<div><b>A &amp; B</b></div><div><br></div><div><b><u>CHƯA PHÂN</u></b></div><div><b>P. Bếp</b></div><div>* Defect, vệ sinh</div>');
  const two = [{t: 'a', room: 'SÂN NGOÀI TRỜI', team: 'Thô', kind: 'Điều chỉnh'}, {t: 'b', room: 'SÂN NGOÀI TRỜI', team: '', kind: 'Phát sinh'}, {t: 'c', room: 'P. WC', team: 'Thô', kind: 'Điều chỉnh'}];
  assert.equal(N.toText('', two, 'room'), 'SÂN NGOÀI TRỜI\n* b (Phát sinh)\nThô\n* a\n\nP. WC\nThô\n* c');
  assert.equal(N.toText('', two, 'kind'), 'ĐIỀU CHỈNH\nSân ngoài trời\n* a\nP. WC\n* c\n\nPHÁT SINH\nSân ngoài trời\n* b');
  assert.deepEqual(N.parse('Sảnh\nĐi keo\nSơn tường\n\nP. Họp\nThay đèn').items.map(i => i.room), ['Sảnh', 'Sảnh', 'P. Họp'], 'không có gạch đầu dòng');
});

test('phân loại note: đổi tên nhóm áp cho mọi việc, trùng tên thì gộp', () => {
  const N = require('../tool-nho-note');
  const n = {items: [{t: 'a', room: 'Sảnh', team: 'Điện', kind: 'Phát sinh'}, {t: 'b', room: 'Kho', team: 'Thô', kind: 'Điều chỉnh'}]};
  N.rename(n, 'team', 'Điện', 'Điện – A'); N.rename(n, 'kind', 'Phát sinh', 'Báo giá thêm'); N.rename(n, 'room', 'Kho', 'Sảnh');
  assert.deepEqual(N.group(n.items, 'team', n.names).map(g => g[0]), ['Điện – A', 'Thô']);
  assert.equal(N.group(n.items, 'room', n.names).length, 1);
  assert.match(N.toText('', n.items, 'room', n), /\* a \(Báo giá thêm\)/);
  N.rename(n, 'team', 'Thô', 'Điện – A'); N.rename(n, 'team', 'Điện – A', 'Đội A');
  assert.deepEqual(n.names.team, {'Điện': 'Đội A', 'Thô': 'Đội A'});
  assert.deepEqual(normalizeDoc({notes: [{id: 'n', items: [], names: {team: {'Điện': 'X', hack: 'y'}, room: {a: 'b'}}}]}).notes[0].names, {team: {'Điện': 'X'}});
});

test('phân loại note: lịch theo nhóm đi theo khi copy và đổi tên', () => {
  const N = require('../tool-nho-note');
  const n = {items: [{t: 'a', room: 'Kho', team: 'Thô', kind: ''}], dates: {team: {'Thô': ['2026-12-23', '2026-12-25']}, room: {Kho: ['2026-12-31', '2027-01-02']}}};
  const head = by => N.toText('', n.items, by, n).split('\n')[0];
  assert.equal(head('team'), 'THÔ (23/12 – 25/12/2026)');
  assert.equal(head('room'), 'KHO (31/12/2026 – 02/01/2027)');
  N.rename(n, 'team', 'Thô', 'Cải tạo thô');
  n.dates.team['Cải tạo thô'] = ['2026-12-25', '0002-01-01'];
  assert.equal(head('team'), 'CẢI TẠO THÔ (25/12/2026)');
  assert.deepEqual(normalizeDoc({notes: [{id: 'n', items: [], dates: {...n.dates, x: {a: ['2026-01-01']}}}]}).notes[0].dates, {room: {Kho: ['2026-12-31', '2027-01-02']}, team: {'Cải tạo thô': ['2026-12-25']}});
});

test('phân loại note: copy toàn bộ để việc đã xong ở cuối; lưu dự án đã gắn', () => {
  const N = require('../tool-nho-note');
  const items = [{t: 'a', room: 'Kho', done: true}, {t: 'b', room: 'Kho'}];
  assert.equal(N.toText('A', items, 'room'), 'A\n\nKHO\n* b\n\nĐÃ XONG\n\nKHO\n* a');
  const [x, y, z] = normalizeDoc({notes: [{id: 'x', projectId: 'p1', projectName: 'Nhà A'}, {id: 'y', projectId: '../'}, {id: 'z'}]}).notes;
  assert.deepEqual([x.projectId, x.projectName, y.projectId, 'projectId' in z], ['p1', 'Nhà A', '', false]);
});

test('phân loại note: thêm việc trong nhóm thì vào đúng nhóm, còn lại tự đoán', () => {
  const N = require('../tool-nho-note'), names = {team: {'Điện': 'Điện – A'}};
  assert.deepEqual(N.quickItems('* Thay ổ cắm (PS)\n\n- Sơn trần', 'room', 'P. Bếp', names),
    [{room: 'P. Bếp', t: 'Thay ổ cắm', team: 'Điện – A', kind: 'Phát sinh'}, {room: 'P. Bếp', t: 'Sơn trần', team: 'Thô', kind: 'Điều chỉnh'}]);
  assert.deepEqual(N.quickItems('Thay ổ cắm', 'team', 'Vệ sinh'), [{room: '', t: 'Thay ổ cắm', team: 'Vệ sinh', kind: 'Điều chỉnh'}]);
});

test('phân loại note: tên riêng tự viết hoa chữ đầu', () => {
  const {subName, properNames} = require('../tool-nho-note');
  for (const [raw, f, want] of [
    ['ĐIỆN - A HUY', 'team', 'Điện - A Huy'], ['Điện - A HUY', 'team', 'Điện - A Huy'], ['điện a. huy', 'team', 'Điện A. Huy'], ['Thô – nguyễn văn nam', 'team', 'Thô – Nguyễn Văn Nam'],
    ['Điện - nước', 'team', 'Điện - nước'], ['ĐIỆN - NƯỚC ANH SƠN', 'team', 'Điện - nước anh Sơn'], ['Đội A sơn bả', 'team', 'Đội A sơn bả'], ['CẢI TẠO THÔ', 'team', 'Cải tạo thô'], ['Mộc An Phát', 'team', 'Mộc An Phát'],
    ['PHÒNG ANH HUY', 'room', 'Phòng anh Huy'], ['Phòng ngủ anh trai', 'room', 'Phòng ngủ anh trai'], ['P. Phó Giám đốc', 'room', 'P. Phó Giám đốc'], ['Khối A tầng 2', 'room', 'Khối A tầng 2'], ['SÂN NGOÀI TRỜI', 'room', 'Sân ngoài trời']
  ]) assert.equal(subName(raw, f), want);
  assert.equal(properNames('Điện - a huy', 'team'), 'Điện - A Huy');
});

test('phân loại note: server lọc dữ liệu, tab bản cũ không xoá mất note', async () => {
  const {handleToolNho} = require('../tool-nho');
  assert.deepEqual(normalizeDoc({notes: [{id: 'n1', title: ' A ', items: [{id: 'i1', t: 'x', team: 5}, {id: 'i2', t: ''}, {id: 'i3', t: 'z', done: true}, {id: 'i4', t: 'w', done: 'x'}, {id: '../', t: 'y'}]}, null]}).notes,
    [{id: 'n1', title: 'A', items: [{id: 'i1', t: 'x', room: '', team: '', kind: ''}, {id: 'i3', t: 'z', room: '', team: '', kind: '', done: true}, {id: 'i4', t: 'w', room: '', team: '', kind: ''}]}]);
  let saved = {pages: [], notes: [{id: 'n1', title: 'A', items: []}]};
  const ctx = body => ({store: {get: async () => saved, put: async (k, v) => { saved = v; }}, dataKey: 'k', readJsonBody: async () => body, sendJson: () => {}});
  await handleToolNho({method: 'POST'}, {}, '/api/tool-nho', ctx({pages: []}));
  assert.equal(saved.notes.length, 1);
  await handleToolNho({method: 'POST'}, {}, '/api/tool-nho', ctx({pages: [], notes: []}));
  assert.equal(saved.notes.length, 0);
});

test('ghép ảnh 3D: xếp nhiều ảnh / tờ không cắt ảnh, khít bề rộng, không ô nào hỏng', () => {
  const G = require('../tool-nho-ghep');
  for (const ratios of [[1.5], [1.78, .7], [1.5, 1.5, 1.5], [.6, 1.8, 1.3, 1], [1.78, 1.78, .56, 1.78, 1.2], [1, 2, 1.5, .8, 1.78, 1.33]]) for (const gap of [22, -34]) {
    const list = G.layouts(ratios, 1780, gap);
    assert.ok(list.length);
    for (const l of list) {
      assert.equal(l.cells.length, ratios.length);
      l.cells.forEach((c, i) => assert.ok(Math.abs(c.w / c.h - ratios[i]) < 1e-6, 'giữ tỉ lệ ảnh'));
      assert.ok(Math.abs(Math.max(...l.cells.map(c => c.x + c.w)) - 1780) < 1e-6 && Math.min(...l.cells.map(c => c.x)) === 0, 'khít bề rộng');
      assert.ok(Math.abs(Math.max(...l.cells.map(c => c.y + c.h)) - l.h) < 1e-6);
      if (gap > 0) for (const a of l.cells) for (const b of l.cells) assert.ok(a === b || a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.y + a.h <= b.y + 1e-6 || b.y + b.h <= a.y + 1e-6, 'không đè nhau');
    }
  }
});

test('ghép ảnh 3D: tên không gian theo bìa phía trước; xáo trộn không mất ảnh, không trộn sang phòng khác', () => {
  const G = require('../tool-nho-ghep');
  const a = {...G.newAlbum('a', {id: 'c', tpl: 'bia-du-an', f: {v1: 'Anh Mẫu', v3: 'Căn hộ mẫu,\nHà Nội'}}), date: '2026-12-30'};
  const photos = (k, n) => Array.from({length: n}, (_, i) => ({id: k + i, tpl: 'anh', f: {}, img: {a: 'x'}, h: 1125}));
  a.items.push({id: 't', tpl: 'bia-tang', f: {t: 'TẦNG 2'}}, ...photos('s', 1), {id: 'p', tpl: 'bia-phong', f: {t: 'PHÒNG KHÁCH'}}, ...photos('k', 7), {id: 'n', tpl: 'bia-phong', f: {t: 'PHÒNG NGỦ'}}, ...photos('n', 4));
  assert.deepEqual(['s0', 'k3', 'n1'].map(id => G.roomOf(a.items, a.items.find(i => i.id === id))), ['TẦNG 2', 'PHÒNG KHÁCH', 'PHÒNG NGỦ']);
  assert.equal(G.projectText(a.items), 'Căn hộ mẫu, Hà Nội – Anh Mẫu');
  assert.equal(G.projectText([{tpl: 'bia-du-an', f: {}}]), '', 'bìa chưa điền: không in chữ mẫu');
  assert.equal(G.paText(a), 'PA1 · 30-12-2026');
  assert.equal(G.fileName(a), 'Anh Mẫu - PA1 - 30-12-2026.pdf');
  for (const style of Object.keys(G.STYLES)) for (const seed of [0, 1, 77, 5000]) for (const per of [0, 1, 4]) {
    const pages = G.pagesOf({...a, style, seed, per}).filter(p => p.kind === 'photos');
    assert.deepEqual(pages.flatMap(p => p.items.map(i => i.id)), a.items.filter(G.isPhoto).map(i => i.id));
    assert.ok(pages.every(p => new Set(p.items.map(i => i.id[0])).size === 1));
  }
});

test('ghép ảnh 3D: lưu chỉ giữ dữ liệu đúng dạng; tab bản cũ không xoá mất bộ ghép', async () => {
  const {handleToolNho} = require('../tool-nho'), name = 'b'.repeat(64) + '.jpg';
  const [g] = normalizeDoc({ghep: [{id: 'g', style: 'constructor', per: 99, date: 'x', project: '../x', logo: {w: 900, at: 'zz', img: '../x', o: 50, on: false}, v: {ok: 2, '../': 1}, show: {pa: true, x: true},
    items: [{id: 'a', tpl: 'anh', h: 1333.4, img: {a: name}}, {id: 'b', tpl: 'anh', h: 5, img: {}}, {id: 'a', tpl: 'bia-tang'}, {id: 'c', tpl: 'luu-y-tk'}]}, {id: '../x'}]}).ghep;
  assert.deepEqual([g.style, g.per, g.date, g.v, g.show], ['', 6, '', {ok: 2}, {pa: true, project: false, room: false}]);
  assert.deepEqual(g.logo, {w: 60, x: 3, y: 3, o: 50, at: 'tr', on: false});
  assert.equal('project' in g, false);
  assert.deepEqual(g.items, [{id: 'a', tpl: 'anh', f: {}, img: {a: name}, h: 1333}]);
  let doc = null;
  const ctx = body => ({store: {get: async () => doc, put: async (k, v) => { doc = v; }}, dataKey: 'x', readJsonBody: async () => body, sendJson: () => {}});
  await handleToolNho({method: 'POST'}, {}, '/api/tool-nho', ctx({pages: [], ghep: [{id: 'g', items: []}]}));
  await handleToolNho({method: 'POST'}, {}, '/api/tool-nho', ctx({pages: []}));
  assert.equal(doc.ghep.length, 1);
});
