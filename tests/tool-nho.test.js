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
