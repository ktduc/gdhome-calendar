// Mục KTD (/ca-nhan): đời tư của anh Đức, chỉ nick chủ mở được (server.js kiểm tra isPrivateOwner trước khi gọi vào đây).
// ca-nhan.html / ca-nhan.js ai cũng tải được nhưng rỗng; nội dung nằm ở thư mục ca-nhan/ (KHÔNG có trong STATIC_FILES), chỉ trả qua API này.
// Thêm danh mục: thêm 1 mục vào PRIVATE + 3 tệp ca-nhan/<tên>.html .css .js (kiểu chung ở ca-nhan/khung.css)
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const {withScheduleWrite} = require('./project-profiles');
const giaPha = require('./ca-nhan/gia-pha-data');

const DIR = path.join(__dirname, 'ca-nhan');
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/, ID = /^[a-z0-9]{4,20}$/;
const CHECK_DAYS = 60;   // giữ dấu "đã xong" của 60 ngày gần nhất
const text = (v, max) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';

// Sổ nhắc: {mom, due, hosp, rems:[{id,time,title,from}], appts:[{id,title,date,time,place}], notes:[{id,k,t}], checks:{ngày:[id]}}
const ITEMS = {
  rems: {max: 60, clean: r => ({time: r.time, title: text(r.title, 200), from: Math.min(42, Math.max(0, Math.round(+r.from) || 0))}), ok: r => TIME.test(r.time) && r.title},
  appts: {max: 200, clean: a => ({title: text(a.title, 200), date: a.date, time: a.time || '', place: text(a.place, 300)}), ok: a => a.title && DAY.test(a.date) && (!a.time || TIME.test(a.time))},
  notes: {max: 100, clean: n => ({k: n.k, t: text(n.t, 300)}), ok: n => ['avoid', 'do'].includes(n.k) && n.t},
};
const meBau = {
  clean(doc) {
    const out = {mom: text(doc?.mom, 80), due: DAY.test(doc?.due) ? doc.due : '', hosp: text(doc?.hosp, 200), checks: {}};
    for (const [k, {max, clean, ok}] of Object.entries(ITEMS))
      out[k] = (Array.isArray(doc?.[k]) ? doc[k] : []).filter(x => x && ID.test(x.id)).map(x => ({id: x.id, ...clean(x)})).filter(ok).slice(0, max);
    for (const day of Object.keys(doc?.checks || {}).filter(d => DAY.test(d)).sort().slice(-CHECK_DAYS))
      out.checks[day] = [...new Set((Array.isArray(doc.checks[day]) ? doc.checks[day] : []).filter(id => ID.test(id)))].slice(0, 60);
    return out;
  },
  // Mỗi lần sửa chỉ gửi 1 thay đổi, áp lên bản mới nhất: điện thoại và máy tính mở cùng lúc không ghi đè nhau. Trả true = được; câu báo lỗi hoặc false = không lưu
  apply(doc, op) {
    if (op.set && typeof op.set === 'object') {
      if (op.set.due && !DAY.test(op.set.due)) return false;
      for (const k of ['mom', 'due', 'hosp']) if (typeof op.set[k] === 'string') doc[k] = op.set[k];
      return true;
    }
    if (op.check) {
      const {day, id, done} = op.check;
      if (!DAY.test(day) || !ID.test(id)) return false;
      doc.checks[day] = (doc.checks[day] || []).filter(x => x !== id).concat(done ? [id] : []);
      return true;
    }
    const kind = Object.hasOwn(ITEMS, op.kind) && ITEMS[op.kind];
    if (!kind) return false;
    if (op.del) { doc[op.kind] = doc[op.kind].filter(x => x.id !== op.del); return true; }
    if (!op.item || typeof op.item !== 'object' || !ID.test(op.item.id) || doc[op.kind].length >= kind.max || !kind.ok(kind.clean(op.item))) return false;
    if (!doc[op.kind].some(x => x.id === op.item.id)) doc[op.kind].push(op.item);   // gửi lại vì mạng chập chờn: không thêm trùng
    return true;
  },
};
const PRIVATE = {
  'me-bau': {label: 'Sổ nhắc mẹ bầu', note: 'Tuần thai, việc hôm nay, lịch khám, điều cần tránh.', icon: '<i data-lucide="calendar-heart"></i>', ...meBau},
  'gia-pha': {label: 'Cây gia phả', note: 'Các đời trong họ, vợ chồng, con cái, ngày giỗ.', icon: '<i data-lucide="network"></i>', lib: ['gia-pha-tinh.js'], ...giaPha},
};
const PAGES = Object.entries(PRIVATE).map(([slug, {label, note, icon}]) => ({slug, label, note, icon}));
const keyFor = (slug, dataKey) => 'ca-nhan-' + slug + '-v1-' + crypto.createHash('sha256').update(String(dataKey)).digest('hex').slice(0, 24);

// /api/ca-nhan -> {pages, css} | /api/ca-nhan/<trang> -> {pages, html, css, js, data}; /api/ca-nhan/<trang>/data: GET dữ liệu, POST 1 thay đổi
async function handlePrivate(req, res, urlPath, {store, dataKey, readJsonBody, sendJson}) {
  const [slug, part, more] = urlPath.split('/').slice(3).filter(Boolean), read = name => fs.readFile(path.join(DIR, name), 'utf8');
  if (!slug && req.method === 'GET') return sendJson(res, 200, {pages: PAGES, css: await read('khung.css')});
  const page = Object.hasOwn(PRIVATE, slug) && PRIVATE[slug];
  if (!page || more || (part && part !== 'data')) return sendJson(res, 404, {success: false, message: 'Không có trang này.'});
  const key = keyFor(slug, dataKey);
  if (req.method === 'GET') {
    const data = page.clean(await store.get(key));
    if (part) return sendJson(res, 200, data);
    const [frame, html, css, ...js] = await Promise.all(['khung.css', slug + '.html', slug + '.css', ...(page.lib || []), slug + '.js'].map(read));
    return sendJson(res, 200, {pages: PAGES, html, css: frame + css, js: js.join('\n'), data});
  }
  if (req.method !== 'POST' || !part) return sendJson(res, 405, {success: false, message: 'Phương thức không hỗ trợ'});
  const op = await readJsonBody(req);
  return withScheduleWrite(key, async () => {
    const doc = page.clean(await store.get(key));
    const result = op && typeof op === 'object' && page.apply(doc, op);
    if (result !== true) return sendJson(res, 400, {success: false, message: result || 'Thông tin chưa đúng hoặc đã đủ số lượng.'});
    const next = page.clean(doc);
    await store.put(key, next);
    return sendJson(res, 200, next);
  });
}

module.exports = {handlePrivate, keyFor, PRIVATE};
