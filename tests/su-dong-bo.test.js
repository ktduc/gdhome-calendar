// Plugin SketchUp chạy đúng lõi web: các file build.cjs chép sang sketchup/gd_tu phải trùng bản gốc (quên chạy build -> báo lỗi ở node --test)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const R = path.join(__dirname, '..'), src = fs.readFileSync(path.join(R, 'sketchup', 'build.cjs'), 'utf8');
const files = JSON.parse(src.match(/for \(const f of (\[[^\]]+\])/)[1].replace(/'/g, '"'));
test('plugin dùng chung lõi web: bản chép trong sketchup/gd_tu trùng bản gốc', () => {
  assert.ok(files.includes('tu-bep.js') && files.includes('tu-core.js'));
  for (const f of files) { const c = path.join(R, 'sketchup', 'gd_tu', f); if (!fs.existsSync(c)) continue;   // máy mới clone: chưa build
    assert.ok(fs.readFileSync(c).equals(fs.readFileSync(path.join(R, f))), f + ' trong plugin lệch web – chạy node sketchup/build.cjs'); }
});
