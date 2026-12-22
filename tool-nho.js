// Tool nhỏ (/tool-nho): các trang bìa 3D / văn bản lưu ý của từng tài khoản = {pages, notes, updatedAt}.
// Mỗi trang chỉ lưu phần chữ anh sửa (f) và tên ảnh đã dán (img); bố cục, nền nằm ở tool-nho-page.js.
const crypto = require('node:crypto');

const MAX_PAGES = 120;
const TPLS = ['bia-du-an', 'bia-tang', 'bia-phong', 'luu-y-tk', 'luu-y-tc'];
const ID = /^[\w-]{1,60}$/;
const KEY = /^[a-z0-9]{1,12}$/;
const ASSET = /^[a-f0-9]{64}\.(webp|jpg|png)$/;
const {MAX: NOTE_MAX, BASE: NOTE_BASE, DAY} = require('./tool-nho-note');
const keyFor = dataKey => 'tool-nho-v1-' + crypto.createHash('sha256').update(String(dataKey)).digest('hex').slice(0, 24);

const pick = (obj, ok, max) => Object.fromEntries(Object.entries(obj && typeof obj === 'object' ? obj : {})
  .filter(([k, v]) => KEY.test(k) && typeof v === 'string' && ok(v)).slice(0, max));

function normalizePage(p) {
  if (!p || !ID.test(String(p.id || '')) || !TPLS.includes(p.tpl)) return null;
  return {id: p.id, tpl: p.tpl,
    f: Object.fromEntries(Object.entries(pick(p.f, () => true, 80)).map(([k, v]) => [k, v.replace(/\r/g, '').slice(0, 3000)])),
    img: pick(p.img, v => ASSET.test(v), 20)};
}

// Danh sách soạn sẵn: {tang|phong|ct: [chữ]}; null = dùng mặc định
function normalizeLists(lists) {
  if (!lists || typeof lists !== 'object') return null;
  const out = {};
  for (const k of ['tang', 'phong', 'ct']) if (Array.isArray(lists[k])) out[k] = lists[k].filter(v => typeof v === 'string').map(v => v.replace(/\s+/g, ' ').trim().slice(0, 120)).filter(Boolean).slice(0, 80);
  return Object.keys(out).length ? out : null;
}

// Trạng thái gốc của từng mẫu (Lưu làm trạng thái gốc / Reset): {mẫu: {f, img}}
function normalizeBase(base) {
  if (!base || typeof base !== 'object') return null;
  const out = {};
  for (const tpl of TPLS) {
    const p = base[tpl] && normalizePage({...base[tpl], id: 'base', tpl});
    if (p) out[tpl] = {f: p.f, img: p.img};
  }
  return Object.keys(out).length ? out : null;
}

// Phân loại note: [{id, title, projectId?, projectName?, items: [{id, t, room, team, kind, done?}], names?: {team|kind: {tên gốc: tên đã đổi}}, dates?: {room|team|kind: {tên nhóm: [từ, đến]}}}]
function normalizeNotes(notes) {
  const str = (v, max) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
  const rows = (list, max) => (Array.isArray(list) ? list : []).filter(x => x && ID.test(String(x.id || ''))).slice(0, max);
  const names = src => {
    const out = {};
    for (const f of ['team', 'kind']) {
      const own = NOTE_BASE[f].map(b => [b, str(src?.[f]?.[b], 80)]).filter(x => x[1]);
      if (own.length) out[f] = Object.fromEntries(own);
    }
    return Object.keys(out).length ? {names: out} : {};
  };
  const dates = src => {
    const out = {};
    for (const f of ['room', 'team', 'kind']) {
      const own = Object.entries(src?.[f] && typeof src[f] === 'object' ? src[f] : {}).slice(0, NOTE_MAX.items)
        .map(([k, v]) => [str(k, 120), (Array.isArray(v) ? v : []).filter(d => typeof d === 'string' && DAY.test(d)).slice(0, 2)]).filter(x => x[1].length);
      if (own.length) out[f] = Object.fromEntries(own);
    }
    return Object.keys(out).length ? {dates: out} : {};
  };
  return rows(notes, NOTE_MAX.notes).map(n => ({id: n.id, title: str(n.title, 200), items: rows(n.items, NOTE_MAX.items)
    .map(i => ({id: i.id, t: str(i.t, NOTE_MAX.text), room: str(i.room, 120), team: str(i.team, 80), kind: str(i.kind, 80), ...(i.done === true && {done: true})})).filter(i => i.t), ...(typeof n.projectId === 'string' && {projectId: ID.test(n.projectId) ? n.projectId : '', projectName: str(n.projectName, 200)}), ...names(n.names), ...dates(n.dates)}));
}

function normalizeDoc(body) {
  const seen = new Set();
  const pages = (Array.isArray(body?.pages) ? body.pages : []).slice(0, MAX_PAGES).map(normalizePage)
    .filter(p => p && !seen.has(p.id) && seen.add(p.id));
  return {pages, lists: normalizeLists(body?.lists), base: normalizeBase(body?.base), notes: normalizeNotes(body?.notes), updatedAt: Number(body?.updatedAt) || 0};
}

async function handleToolNho(req, res, urlPath, {store, dataKey, readJsonBody, sendJson}) {
  if (urlPath !== '/api/tool-nho') return sendJson(res, 404, {success: false, message: 'API không tồn tại'});
  const key = keyFor(dataKey);
  if (req.method === 'GET') return sendJson(res, 200, normalizeDoc(await store.get(key)));
  if (req.method !== 'POST') return sendJson(res, 405, {success: false, message: 'Phương thức không hỗ trợ'});
  const body = await readJsonBody(req);
  if (!Array.isArray(body?.pages) || body.pages.length > MAX_PAGES) return sendJson(res, 400, {success: false, message: 'Danh sách trang không hợp lệ (tối đa ' + MAX_PAGES + ').'});
  const cur = normalizeDoc(await store.get(key));
  // máy / tab khác vừa lưu bản mới hơn -> không ghi đè im lặng
  if (!body.force && typeof body.baseAt === 'number' && cur.updatedAt > body.baseAt) return sendJson(res, 409, {success: false, message: 'Các trang vừa được sửa ở máy hoặc tab khác.', updatedAt: cur.updatedAt});
  const doc = {...normalizeDoc(body), updatedAt: Date.now()};
  if (!Array.isArray(body.notes)) doc.notes = cur.notes;   // tab mở từ bản web cũ chưa biết notes: không xoá mất
  await store.put(key, doc);
  return sendJson(res, 200, doc);
}

module.exports = {handleToolNho, normalizeDoc, keyFor, TPLS};
