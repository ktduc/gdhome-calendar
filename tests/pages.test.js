// Sổ trang pages.js: mọi trang phải khai báo ở 1 chỗ – thêm .html mà quên khai báo / khai báo lệch thì báo đỏ
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../pages.js');
const access = require('../access.js');
const {versionAssets} = require('../server.js');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('sổ trang: mọi .html đều khai báo, mọi trang khai báo đều có tệp', () => {
  const html = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'));
  for (const f of html) assert.ok(P.PAGES.some(p => p.file === f), f + ' chưa khai báo trong pages.js');
  for (const p of P.PAGES) assert.ok(fs.existsSync(path.join(ROOT, p.file)), p.path + ': thiếu tệp ' + p.file);
  const paths = P.PAGES.map(p => p.path); assert.equal(new Set(paths).size, paths.length, 'trùng đường dẫn');
});

test('sổ trang: route, quyền, chặn API, menu cùng 1 nguồn', () => {
  assert.equal(P.fileFor('/thong-ke'), 'thong-ke.html'); assert.equal(P.fileFor('/tu-giay'), 'tu-mod.html');
  assert.equal(P.fileFor('/duyet/abc_1-2'), 'duyet.html'); assert.equal(P.fileFor('/duyet/../x'), null);
  // thứ tự cột quyền = dữ liệu đã lưu: chỉ được thêm vào cuối
  assert.deepEqual(P.TOOLS.slice(0, 12), ['/thong-ke', '/mau-tra-loi', '/', '/chot-ma', '/du-an', '/giao-viec', '/so-sanh', '/du-lieu', '/ve-hien-trang', '/bang-trang', '/nhan-su', '/tool-nho']);
  assert.strictEqual(access.TOOLS, P.TOOLS, 'access.js lấy quyền từ pages.js');
  // mọi trang có biểu tượng (trừ Trang chủ) nằm đúng 1 nhóm menu
  const menuPages = P.groups().flatMap(g => g.pages);
  assert.ok(menuPages.every(Boolean), 'GROUPS có đường dẫn chưa khai báo trong PAGES');
  assert.deepEqual(menuPages.map(p => p.path).sort(), P.PAGES.filter(p => p.icon && p.path !== '/tools').map(p => p.path).sort());
  for (const p of P.PAGES) {
    const k = P.permOf(p.path);
    if (k !== null) assert.ok(P.TOOLS.includes(k), p.path + ': khoá quyền ' + k + ' không có cột trong Phân quyền');
    if (menuPages.includes(p)) { assert.ok(p.label && p.icon && p.note, p.path + ': mục menu thiếu nhãn / biểu tượng / ghi chú'); assert.notStrictEqual(k, null, p.path + ': mục menu phải có quyền'); }
  }
  for (const [a, k] of P.API_TOOL) assert.ok(a.startsWith('/api/') && P.TOOLS.includes(k), a + ' -> ' + k);
  const shell = read('shell.js');
  for (const icon of menuPages.map(p => p.icon)) assert.match(shell, new RegExp('\\b' + icon + ': SVG\\('), 'TOOL_ICON thiếu ' + icon);
  assert.match(shell, /PG\.groups\(\)/, 'menu shell đọc từ sổ trang'); assert.match(shell, /PG\.permOf\(/, 'ẩn mục theo khoá quyền sổ trang');
});

test('sổ trang: trang nội bộ nạp shell.js (menu, R&D, Todo luôn nổi) và được chèn pages.js trước shell', () => {
  for (const p of P.PAGES.filter(p => !p.pub)) {
    const h = read(p.file); assert.match(h, /src=["']\/?shell\.js/, p.file + ' (trang nội bộ) thiếu shell.js');
    const v = versionAssets(h); assert.ok(v.indexOf('pages.js') > 0 && v.indexOf('pages.js') < v.search(/src=["']\/?shell\.js/), p.file + ': pages.js phải nạp trước shell.js');
  }
});

test('sổ trang: tên trên thẻ trình duyệt và trên thanh đầu trang trùng tên trong menu', () => {
  for (const p of P.PAGES.filter(p => !p.pub && !p.prefix)) {
    const h = read(p.file).replace(/\s+/g, ' ');
    assert.ok(h.includes('<title>' + p.label + ' · GD HOME</title>'), p.file + ': <title> phải là "' + p.label + ' · GD HOME"');
    assert.match(h, new RegExp('app-logo"[^]{0,400}?<span[^>]*>' + p.label + '</span>'), p.file + ': tên cạnh logo phải là "' + p.label + '"');
  }
});
