const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../tu-giay');
const W = require('../tu-ao');

test('tủ giày: mẫu hợp lệ, link giữ nguyên, tủ thấp', () => {
  const st = S.normalize(S.sample());
  assert.deepEqual(S.warnings(st), []);
  assert.equal(S.lv(st).D, 350);
  assert.deepEqual(S.decode(S.encode(st)), st);
  const low = S.normalize({...st, low: 1050, door: 'lua'});
  assert.equal(low.door, 'mo', 'tủ giày không có cánh lùa');
  assert.equal(S.lv(low).top, 1050);
  assert.equal(S.decode(S.encode(low)).low, 1050);
  assert.equal(W.normalize({...W.sample(), low: 1050}).low, 0, 'tủ áo không có tủ thấp');
});

test('tủ giày: cảnh báo mặt ngồi + đợt giày thấp', () => {
  const st = S.normalize({...S.sample(), cols: [{w: 900, it: [{t: 'ghe', h: 500}]}, {w: 900, it: [{t: 'giay', h: 120}]}]});
  const w = S.warnings(st).join('\n');
  assert.match(w, /mặt ngồi cao 118/);
  assert.match(w, /giày cao 120 < 140 – giày thể thao không vừa/);
  assert.match(S.drawSvg(st, null), /wd-niche[\s\S]*wd-cushion/);
});
