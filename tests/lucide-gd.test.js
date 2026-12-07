// Bộ icon rút gọn vendor/lucide-gd.js phải có đủ icon web dùng; thêm icon mới thì chạy: node docs/build-lucide.cjs
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { usedIcons } = require('../docs/build-lucide.cjs');

const ROOT = path.join(__dirname, '..');

test('lucide-gd.js có đủ icon data-lucide đang dùng', () => {
  const src = fs.readFileSync(path.join(ROOT, 'vendor/lucide-gd.js'), 'utf8');
  const have = Object.keys(JSON.parse(src.match(/var I=(\{.*?\});\r?\n/)[1]));
  const missing = usedIcons().filter(n => !have.includes(n));
  assert.deepStrictEqual(missing, [], 'Thiếu icon, chạy: node docs/build-lucide.cjs');
});

test('không trang nào nạp lucide.min.js / html2canvas / jsPDF lúc mở trang', () => {
  for (const f of fs.readdirSync(ROOT).filter(f => f.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(!/<script[^>]+(lucide\.min|html2canvas|jspdf)/i.test(html), f + ': nạp lười qua lucide-gd.js / loadScriptOnce');
  }
});
