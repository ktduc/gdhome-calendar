// Mục KTD (/ca-nhan): đời tư của anh Đức, chỉ nick chủ mở được (server.js kiểm tra isPrivateOwner trước khi gọi vào đây).
// ca-nhan.html / ca-nhan.js ai cũng tải được nhưng rỗng; nội dung nằm ở thư mục ca-nhan/ (KHÔNG có trong STATIC_FILES), chỉ trả qua API này.
// Thêm danh mục: thêm 1 mục vào PRIVATE + 3 tệp ca-nhan/<tên>.html .css .js (kiểu chung ở ca-nhan/khung.css)
//   views [[mã, tên, icon]]: các màn trên thanh bên, trùng data-view trong .html; in: nằm trong danh mục khác; lib: tệp ghép trước <tên>.js; reads: danh mục được đọc kèm (chỉ xem)
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const storage = require('./object-storage');
const {withScheduleWrite} = require('./project-profiles');
const giaPha = require('./ca-nhan/gia-pha-data');
const nuoiCon = require('./ca-nhan/nuoi-con-data');
const lich = require('./ca-nhan/lich-data');
const staff = require('./staff');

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
const LICH_LIB = ['gia-pha-tinh.js', 'nuoi-con-tinh.js', 'lich-tinh.js'];
const PRIVATE = {
  'lich': {label: 'Lịch cá nhân', note: 'Việc riêng, ngày giỗ, sinh nhật, lịch khám và tiêm, xem kèm lịch công việc.', icon: '<i data-lucide="calendar-days"></i>', lib: LICH_LIB, reads: ['me-bau', 'nuoi-con', 'gia-pha', 'nhan-su'], ...lich},
  'nuoi-con': {label: 'Hành trình nuôi con', note: 'Từ lúc bầu đến 18 tuổi: lưu ý, tiêm và khám, đồ cần mua kèm chi phí.', icon: '<i data-lucide="baby"></i>', lib: ['nuoi-con-tinh.js'], reads: ['me-bau'],
    views: [['giai-doan', 'Theo giai đoạn', '<i data-lucide="route"></i>'], ['tiem-kham', 'Tiêm và khám', '<i data-lucide="syringe"></i>'], ['do-mua', 'Đồ cần mua', '<i data-lucide="shopping-cart"></i>'], ['be', 'Thông tin bé', '<i data-lucide="settings"></i>']], ...nuoiCon},
  'me-bau': {label: 'Sổ nhắc mẹ bầu', note: 'Tuần thai, việc hôm nay, lịch khám, điều cần tránh.', icon: '<i data-lucide="calendar-heart"></i>', in: 'nuoi-con', lib: ['nuoi-con-tinh.js'],
    views: [['hom-nay', 'Hôm nay', '<i data-lucide="calendar-heart"></i>'], ['lich-kham', 'Lịch khám', '<i data-lucide="clipboard-list"></i>'], ['nhac', 'Nhắc', '<i data-lucide="bell"></i>'], ['tranh', 'Tránh', '<i data-lucide="ban"></i>'], ['cai-dat', 'Cài đặt', '<i data-lucide="settings"></i>']], ...meBau},
  'gia-pha': {label: 'Cây gia phả', note: 'Các đời trong họ, vợ chồng, con cái, ngày giỗ.', icon: '<i data-lucide="network"></i>', lib: ['gia-pha-tinh.js'], ...giaPha},
};
// Hoàn tác, làm lại: mỗi lần lưu trả kèm phần vừa đổi [{k, id?, was, to}] (từng dòng có id thì so từng dòng; order = thứ tự dòng).
// Trang gửi ngược lại {patch} để quay về; chỗ nào đã bị sửa ở máy khác thì không đụng vào
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), rows = v => Array.isArray(v) && v.every(x => x?.id);
function diff(a, b) {
  const out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (same(a[k], b[k])) continue;
    if (!rows(a[k]) || !rows(b[k])) { out.push({k, was: a[k], to: b[k]}); continue; }
    const was = new Map(a[k].map(x => [x.id, x])), to = new Map(b[k].map(x => [x.id, x]));
    for (const id of new Set([...was.keys(), ...to.keys()])) if (!same(was.get(id), to.get(id))) out.push({k, id, was: was.get(id), to: to.get(id)});
    if (!same([...was.keys()], [...to.keys()])) out.push({k, order: true, was: [...was.keys()], to: [...to.keys()]});
  }
  return out;
}
function patch(doc, list) {
  const at = c => (doc[c.k] || []).findIndex(x => x.id === c.id);
  if (!Array.isArray(list) || !list.length || !list.every(c => c && /^[a-z]{1,20}$/i.test(c.k) && (c.id || c.order ? rows(doc[c.k]) : true) && (!c.order || Array.isArray(c.to)))) return false;
  if (!list.every(c => c.order || same(c.id ? doc[c.k][at(c)] : doc[c.k], c.was))) return 'Chỗ này đã được sửa ở máy khác, không hoàn tác được nữa.';
  for (const c of list) {
    if (c.order) { const n = id => (c.to.indexOf(id) + 1) || Infinity; doc[c.k] = doc[c.k].map(x => [n(x.id), x]).sort((a, b) => a[0] === b[0] ? 0 : a[0] - b[0]).map(x => x[1]); }
    else if (!c.id) { if (c.to === undefined) delete doc[c.k]; else doc[c.k] = c.to; }
    else { const i = at(c); if (c.to === undefined) doc[c.k].splice(i, 1); else if (i < 0) doc[c.k].push(c.to); else doc[c.k][i] = c.to; }
  }
  return true;
}
const PAGES = Object.entries(PRIVATE).map(([slug, {label, note, icon, in: top = '', views = []}]) => ({slug, label, note, icon, in: top, views}));
const owner = dataKey => crypto.createHash('sha256').update(String(dataKey)).digest('hex').slice(0, 24);
const keyFor = (slug, dataKey) => 'ca-nhan-' + slug + '-v1-' + owner(dataKey);

// ---- Tự sao lưu sang B2: mỗi ngày 1 bản nén, giữ 30 bản gần nhất. Danh sách bản: {email: [{date, size, version}]}, cũ trước
const COPIES = 'ca-nhan-sao-luu-v1', KEEP = 30, busy = new Set();
const b2 = {ready: storage.isConfigured, put: storage.putObject, get: storage.getObject, del: storage.deleteObject};
const copyName = (dataKey, date) => 'ktd-backup/' + owner(dataKey) + '/' + date + '.json.gz';
const copiesOf = async (store, dataKey) => (await store.get(COPIES))?.[dataKey] || [];
const vnTime = now => now.toLocaleString('sv-SE', {timeZone: 'Asia/Ho_Chi_Minh'}).replace(' ', 'T').replaceAll(':', '');   // 2026-12-23T153000
const readCopy = async (dataKey, date, objects = b2) => JSON.parse(zlib.gunzipSync((await objects.get(copyName(dataKey, date))).buffer));
async function backupPrivate(store, dataKey, objects = b2, now = new Date()) {
  const date = vnTime(now).slice(0, 10);
  if (!objects.ready() || busy.has(dataKey) || (await copiesOf(store, dataKey)).at(-1)?.date >= date) return false;
  return saveCopy(store, dataKey, objects, now, date);
}
// Đưa dữ liệu về đúng bản đã chọn. Chép bản hiện tại lên B2 trước (tên có thêm giờ), chép hỏng thì không khôi phục.
// Danh mục chưa có trong bản sao thì giữ nguyên dữ liệu đang có
async function restorePrivate(store, dataKey, date, objects = b2, now = new Date()) {
  if (busy.has(dataKey)) throw Object.assign(new Error('Đang sao lưu, thử lại sau ít giây.'), {status: 409});
  const copy = await readCopy(dataKey, date, objects);
  if (copy?.format !== 'ktd-backup/v1' || !copy.data) throw Object.assign(new Error('Bản sao này không đọc được.'), {status: 422});
  await saveCopy(store, dataKey, objects, now, vnTime(now));
  for (const [slug, page] of Object.entries(PRIVATE)) if (Object.hasOwn(copy.data, slug)) {
    const key = keyFor(slug, dataKey); await withScheduleWrite(key, async () => store.put(key, page.clean(copy.data[slug])));
  }
}
async function saveCopy(store, dataKey, objects, now, date) {
  busy.add(dataKey);
  try {
    const data = {};
    for (const [slug, page] of Object.entries(PRIVATE)) { const doc = await store.get(keyFor(slug, dataKey)); if (doc) data[slug] = page.clean(doc); }
    if (!Object.keys(data).length) return false;
    const file = zlib.gzipSync(JSON.stringify({format: 'ktd-backup/v1', createdAt: now.toISOString(), data}));
    const {version = ''} = await objects.put(copyName(dataKey, date), file, 'application/gzip');
    const kept = [...await copiesOf(store, dataKey), {date, size: file.length, version}];
    // xoá hỏng thì giữ tên trong danh sách, hôm sau xoá lại
    for (const old of kept.slice(0, -KEEP)) {
      const gone = await objects.del(copyName(dataKey, old.date), old.version ? {query: {versionId: old.version}} : {}).catch(() => null);
      if (gone?.ok || gone?.status === 404) kept.splice(kept.indexOf(old), 1); else console.error('[KTD] Chưa xoá được bản sao cũ trên B2.', gone?.status || '');
    }
    await withScheduleWrite(COPIES, async () => store.put(COPIES, {...await store.get(COPIES), [dataKey]: kept}));
    return true;
  } finally { busy.delete(dataKey); }
}
// Chạy theo giờ của server cho các nick đã từng mở mục KTD
async function backupAll(store, allowed, objects) {
  for (const dataKey of Object.keys(await store.get(COPIES) || {}).filter(allowed)) await backupPrivate(store, dataKey, objects).catch(error => console.error('[KTD] Chưa sao lưu được sang B2:', error.message));
}

// Sinh nhật đồng nghiệp lấy ở Thông tin nhân viên: chỉ tên và ngày sinh, không kể người đã nghỉ
const mates = async (store, dataKey) => staff.normalizeDoc(await store.get(staff.keyFor(dataKey))).items.filter(p => p.name && p.birthday && p.status.normalize('NFC').toLowerCase() !== 'đã nghỉ').map(p => ({name: p.name, birth: p.birthday}));
// Mọi nguồn của Lịch cá nhân cho collect() trong lich-tinh.js, dùng ở máy chủ (Telegram, widget iPhone); việc công ty đã xong không kể
async function calendarSource(store, dataKey) {
  const read = async slug => PRIVATE[slug].clean(await store.get(keyFor(slug, dataKey))), work = await store.get(dataKey) || {};
  return {lich: await read('lich'), mebau: await read('me-bau'), nuoicon: await read('nuoi-con'), giapha: await read('gia-pha'), nhansu: await mates(store, dataKey),
    work: {tasks: (work.tasks || []).filter(t => t.progress !== 100 && t.calendarId !== 'cal_todo'), calendars: work.calendars || [], projectOwners: work.projectOwners || []}};
}

// /api/ca-nhan -> {pages, css, js, also, copies}; /api/ca-nhan/sao-luu/<ngày>: GET 1 bản sao, POST khôi phục về bản đó | /api/ca-nhan/<trang> -> {pages, html, css, js, data, also: {danh mục khác: dữ liệu, chỉ xem}}; /api/ca-nhan/<trang>/data: GET dữ liệu, POST 1 thay đổi -> dữ liệu mới kèm patch
async function handlePrivate(req, res, urlPath, {store, dataKey, readJsonBody, sendJson, gcal, tele, widget}) {
  const [slug, part, more] = urlPath.split('/').slice(3).filter(Boolean), read = name => fs.readFile(path.join(DIR, name), 'utf8');
  if (req.method === 'GET') backupPrivate(store, dataKey).catch(error => console.error('[KTD] Chưa sao lưu được sang B2:', error.message));
  const copies = async () => (await copiesOf(store, dataKey)).map(({date, size}) => ({date, size})).reverse();
  const also = async slugs => Object.fromEntries(await Promise.all(slugs.map(async s => [s, s === 'nhan-su' ? await mates(store, dataKey) : PRIVATE[s].clean(await store.get(keyFor(s, dataKey)))])));
  const script = async names => (await Promise.all(names.map(read))).join('\n');
  if (!slug && req.method === 'GET') return sendJson(res, 200, {pages: PAGES, css: await read('khung.css'), js: await script([...LICH_LIB, 'trang-chu.js']), also: await also([...Object.keys(PRIVATE), 'nhan-su']), copies: await copies()});
  if (slug === 'sao-luu' && !more && ['GET', 'POST'].includes(req.method) && (await copies()).some(c => c.date === part)) {
    if (req.method === 'GET') return sendJson(res, 200, await readCopy(dataKey, part));
    try { const job = () => restorePrivate(store, dataKey, part); await (gcal ? gcal.guard(store, dataKey, job) : job()); } catch (error) {
      console.error('[KTD] Chưa khôi phục được:', error.message);
      return sendJson(res, error.status || 502, {success: false, message: error.message + ' Dữ liệu đang có vẫn giữ nguyên.'});
    }
    return sendJson(res, 200, {copies: await copies()});
  }
  // Google Lịch: GET trạng thái; POST connect -> {url}, sync, unlink
  if (slug === 'google' && gcal && !more) {
    if (!part && req.method === 'GET') return sendJson(res, 200, await gcal.status(store, dataKey));
    if (req.method === 'POST' && part === 'connect') return gcal.available ? sendJson(res, 200, {url: gcal.connect(dataKey)}) : sendJson(res, 503, {success: false, message: 'Máy chủ chưa khai báo khoá Google.'});
    if (req.method === 'POST' && ['sync', 'unlink'].includes(part)) return sendJson(res, 200, await gcal[part](store, dataKey));
  }
  // Telegram: GET trạng thái; POST connect, time, test, unlink
  if (slug === 'telegram' && tele && !more) {
    if (!part && req.method === 'GET') return sendJson(res, 200, await tele.status(store, dataKey));
    if (req.method === 'POST' && ['connect', 'time', 'test', 'unlink'].includes(part)) {
      try { return sendJson(res, 200, await tele.act(store, dataKey, part, await readJsonBody(req))); }
      catch (error) { if (!error.status) throw error; return sendJson(res, error.status, {success: false, message: error.message}); }
    }
  }
  // Widget iPhone: GET trạng thái; POST connect -> {code}, show, unlink
  if (slug === 'widget' && widget && !more) {
    if (!part && req.method === 'GET') return sendJson(res, 200, await widget.status(store, dataKey));
    if (req.method === 'POST' && ['connect', 'show', 'unlink'].includes(part)) return sendJson(res, 200, await widget.act(store, dataKey, part, await readJsonBody(req)));
  }
  const page = Object.hasOwn(PRIVATE, slug) && PRIVATE[slug];
  if (!page || more || (part && part !== 'data')) return sendJson(res, 404, {success: false, message: 'Không có trang này.'});
  const key = keyFor(slug, dataKey);
  if (req.method === 'GET') {
    const data = page.clean(await store.get(key));
    if (part) return sendJson(res, 200, data);
    const [frame, html, css] = await Promise.all(['khung.css', slug + '.html', slug + '.css'].map(read));
    return sendJson(res, 200, {pages: PAGES, html, css: frame + css, js: await script([...(page.lib || []), slug + '.js']), data, also: await also(page.reads || [])});
  }
  if (req.method !== 'POST' || !part) return sendJson(res, 405, {success: false, message: 'Phương thức không hỗ trợ'});
  const op = await readJsonBody(req);
  return withScheduleWrite(key, async () => {
    const doc = page.clean(await store.get(key)), before = structuredClone(doc);
    const result = op && typeof op === 'object' && (op.patch ? patch(doc, op.patch) : page.apply(doc, op));
    if (result !== true) return sendJson(res, op?.patch && result ? 409 : 400, {success: false, message: result || 'Thông tin chưa đúng hoặc đã đủ số lượng.'});
    const next = page.clean(doc);
    await store.put(key, next);
    if (slug === 'lich') gcal?.soon(store, dataKey);
    return sendJson(res, 200, {...next, patch: diff(before, next)});
  });
}

module.exports = {calendarSource, diff, patch, handlePrivate, keyFor, PRIVATE, backupPrivate, backupAll, restorePrivate};
