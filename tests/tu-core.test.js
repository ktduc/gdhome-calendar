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
