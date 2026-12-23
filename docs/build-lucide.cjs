// Dựng vendor/lucide-gd.js: chỉ các icon web dùng (data-lucide="…"), thay lucide.min.js 349KB.
// Thêm icon mới vào HTML/JS → chạy lại: node docs/build-lucide.cjs   (tests/lucide-gd.test.js báo đỏ nếu quên)
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

function usedIcons() {
  const names = new Set();
  for (const f of [...fs.readdirSync(ROOT),...fs.readdirSync(path.join(ROOT,'ca-nhan')).map(f => 'ca-nhan/' + f)]) {
    if (!/\.(js|html)$/.test(f)) continue;
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of src.matchAll(/data-lucide=\\?["']([a-z0-9-]+)\\?["']/g)) names.add(m[1]);
  }
  return [...names].sort();
}
const pascal = n => n.replace(/(\w)(\w*)(_|-|\s*)/g, (m, a, b) => a.toUpperCase() + b.toLowerCase());

function build() {
  global.self = global;
  const L = require(path.join(ROOT, 'vendor/lucide.min.js'));
  const icons = {};
  for (const n of usedIcons()) {
    const node = L.icons[pascal(n)];
    if (!node) throw new Error('Lucide không có icon: ' + n);
    icons[n] = node[2];
  }
  const out = `/* lucide v0.468.0 (ISC) – bản rút gọn GD HOME, dựng bằng docs/build-lucide.cjs, đừng sửa tay */
(function(){var I=${JSON.stringify(icons)};
var A={xmlns:"http://www.w3.org/2000/svg",width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":2,"stroke-linecap":"round","stroke-linejoin":"round"};
function el(t,a,c){var e=document.createElementNS("http://www.w3.org/2000/svg",t);for(var k in a)e.setAttribute(k,a[k]);(c||[]).forEach(function(n){e.appendChild(el(n[0],n[1],n[2]))});return e}
function createIcons(){document.querySelectorAll("[data-lucide]").forEach(function(n){var name=n.getAttribute("data-lucide"),c=I[name];if(!c||n.namespaceURI==="http://www.w3.org/2000/svg")return;
var s=el("svg",A,c);s.setAttribute("data-lucide",name);for(var i=0;i<n.attributes.length;i++){var a=n.attributes[i];if(a.name!=="class")s.setAttribute(a.name,a.value)}
s.setAttribute("class",("lucide lucide-"+name+" "+(n.getAttribute("class")||"")).trim());n.parentNode&&n.parentNode.replaceChild(s,n)})}
window.lucide={icons:I,createIcons:createIcons};})();
`;
  fs.writeFileSync(path.join(ROOT, 'vendor/lucide-gd.js'), out);
  return out;
}

if (require.main === module) { const out = build(); console.log('vendor/lucide-gd.js', usedIcons().length, 'icon,', out.length, 'byte'); }
module.exports = { usedIcons };
