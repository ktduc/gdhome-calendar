// Tool nhỏ (/tool-nho): các trang bìa 3D / văn bản lưu ý của từng tài khoản = {pages, updatedAt}.
// Mỗi trang chỉ lưu phần chữ anh sửa (f) và tên ảnh đã dán (img); bố cục, nền nằm ở tool-nho-page.js.
const crypto = require('node:crypto');

const MAX_PAGES = 120;
const TPLS = ['bia-du-an', 'bia-tang', 'bia-phong', 'luu-y-tk', 'luu-y-tc'];
const ID = /^[\w-]{1,60}$/;
const KEY = /^[a-z0-9]{1,12}$/;
const ASSET = /^[a-f0-9]{64}\.(webp|jpg|png)$/;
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

function normalizeDoc(body) {
  const seen = new Set();
  const pages = (Array.isArray(body?.pages) ? body.pages : []).slice(0, MAX_PAGES).map(normalizePage)
    .filter(p => p && !seen.has(p.id) && seen.add(p.id));
  return {pages, lists: normalizeLists(body?.lists), base: normalizeBase(body?.base), updatedAt: Number(body?.updatedAt) || 0};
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
  await store.put(key, doc);
  return sendJson(res, 200, doc);
}

module.exports = {handleToolNho, normalizeDoc, keyFor, TPLS};
