// CSS trang dùng biến màu chung var(--gd-*) của shell.css, không viết lại hex trùng giá trị token.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const TOKEN_HEX = ['7d2025', '1e293b', '0f172a', '334155', '475569', '64748b', '94a3b8', 'cbd5e1', 'e2e8f0',
  'f8fafc', 'f1f5f9', 'f4f1ec', 'd8d2c8', '5a4e41', '8a7f72', 'ece7df'];
const SKIP = new Set(['khao-sat.css']); // trang khảo sát gửi khách, không nạp shell.css

test('CSS trang không viết lại hex trùng token màu chung', () => {
  const re = new RegExp('(?<!var\\([^)]*)#(' + TOKEN_HEX.join('|') + ')\\b', 'i');
  const bad = [];
  for (const f of fs.readdirSync(ROOT).filter(f => f.endsWith('.css') && !SKIP.has(f))) {
    const lines = fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n');
    let inRoot = false;
    lines.forEach((line, i) => {
      if (f === 'shell.css' && /^:root\s*\{/.test(line)) inRoot = true;
      if (inRoot) { if (/^\}/.test(line)) inRoot = false; return; }
      if (/data-tone|^\s*\/\*|url\(/.test(line)) return; // bảng tông màu, chú thích, ảnh nhúng
      if (re.test(line)) bad.push(`${f}:${i + 1}`);
    });
  }
  assert.deepStrictEqual(bad, [], 'Dùng var(--gd-…) thay hex: ' + bad.slice(0, 10).join(', '));
});
