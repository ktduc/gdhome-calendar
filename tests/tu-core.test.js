const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../tu-core');

test('lõi tủ: chia đều giữ tổng, Ctrl chọn thêm / bỏ', () => {
  assert.deepEqual(C.evenW([{w: 300}, {w: 400}, {w: 301}]).map(x => x.w), [333, 334, 334]);
  const eq = (a, b) => a === b;
  assert.deepEqual(C.toggle([1, 2], 3, eq), [1, 2, 3]);
  assert.deepEqual(C.toggle([1, 2, 3], 2, eq), [1, 3]);
  assert.match(C.dim(0, 0, 600, 0, 'h', -100), /data-d="0 0 600 0 -100 h"/);
});

test('AutoCAD: nét bị tấm vẽ sau che thì cắt bỏ đoạn khuất, nét trùng mép tấm che giữ nguyên', () => {
  const {cadClip} = require('../tu-core');
  // đợt ngang 0..840 tại y 400, 2 cánh che 0..438 và 438..876 (y 40..850): khuất hết
  assert.deepEqual(cadClip([0, 400, 840, 400], [[0, 40, 438, 850], [438, 40, 876, 850]]), []);
  // hồi cao 0..2700 sau cánh 40..850: chỉ còn đoạn lộ trên / dưới
  assert.deepEqual(cadClip([5, 0, 5, 2700], [[0, 40, 438, 850]]), [[5, 0, 5, 40], [5, 850, 5, 2700]]);
  // nét trùng mép cánh: giữ
  assert.deepEqual(cadClip([0, 40, 438, 40], [[0, 40, 438, 850]]), [[0, 40, 438, 40]]);
});

test('AutoCAD: khung pano ghép chéo (hình thang) cũng che nét phía sau; khung có lỗ thì nét trong lỗ vẫn thấy', () => {
  const {cadClip} = require('../tu-core');
  assert.deepEqual(cadClip([0, 300, 500, 300], [{P: [[0, 0], [70, 70], [70, 430], [0, 500]], H: null}]), [[70, 300, 500, 300]]);
  const r = cadClip([0, 300, 500, 300], [{P: [[0, 0], [500, 0], [500, 500], [0, 500]], H: [[70, 70], [430, 70], [430, 430], [70, 430]]}]);
  assert.equal(r.length, 1); assert.ok(Math.abs(r[0][0] - 70) < 1 && Math.abs(r[0][2] - 430) < 1);
});
