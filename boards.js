// Bảng trắng theo dự án (/bang-trang, thay Miro): mỗi dự án 1 bảng = {items, updatedAt}.
// Lưu 'board-v1-<hash dataKey>-<hash projectId>'. Ảnh nằm ở kho ảnh chung (/api/materials/assets), bảng chỉ giữ tên ảnh.
const crypto = require('node:crypto');

const sha = v => crypto.createHash('sha256').update(String(v)).digest('hex');
const keyFor = (dataKey, projectId) => 'board-v1-' + sha(dataKey).slice(0, 16) + '-' + sha(projectId).slice(0, 16);
const PROJECT_ID = /^[\w.-]{1,80}$/;
const ASSET = /^[\w.-]{1,160}$/;
const ID_RE = /^[\w-]{4,40}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const TYPES = ['note', 'text', 'img', 'line', 'survey'];
const DASHES = ['solid', 'dashed', 'dotted'];
const ALIGNS = ['left', 'center', 'right'];
const HEADS = ['none', 'arrow', 'circle', 'diamond'];
const MAX_ITEMS = 3000, MAX_BYTES = 2_000_000;
const num = (v, lo = -1e7, hi = 1e7) => Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Math.round(Number(v) * 10) / 10)) : 0;

function normalizeItem(x) {
  if (!TYPES.includes(x?.t)) return null;
  const it = {id: ID_RE.test(x.id) ? x.id : crypto.randomUUID(), t: x.t, x: num(x.x), y: num(x.y), w: num(x.w, 1), h: num(x.h, 1)};
  if (typeof x.text === 'string') it.text = x.text.slice(0, 8000);
  if (COLOR.test(x.color)) it.color = x.color.toLowerCase();
  if (x.bgColor === 'transparent' || COLOR.test(x.bgColor)) it.bgColor = x.bgColor.toLowerCase();
  if (x.borderColor === 'transparent' || COLOR.test(x.borderColor)) it.borderColor = x.borderColor.toLowerCase();
  if (x.borderWidth != null) it.borderWidth = num(x.borderWidth, 0, 24);
  if (DASHES.includes(x.dash) && x.dash !== 'solid') it.dash = x.dash;
  if (x.size != null) it.size = num(x.size, 6, 600);
  if (x.bold === true) it.bold = true;
  if (x.italic === true) it.italic = true;
  if (x.underline === true) it.underline = true;
  if (x.strike === true) it.strike = true;
  if (ALIGNS.includes(x.align)) it.align = x.align;
  if (x.locked === true) it.locked = true;
  if (ID_RE.test(x.groupId)) it.groupId = x.groupId;
  if (x.t === 'img') { if (!ASSET.test(x.name)) return null; it.name = x.name; }
  if (x.t === 'line') {
    if (!Array.isArray(x.pts) || x.pts.length !== 2) return null;
    it.pts = x.pts.map(p => [num(p?.[0]), num(p?.[1])]);
    it.arrow = x.arrow !== false;
    if (HEADS.includes(x.arrowStart)) it.arrowStart = x.arrowStart;
    if (HEADS.includes(x.arrowEnd)) it.arrowEnd = x.arrowEnd;
  }
  return it;
}
const normalizeDoc = doc => ({items: (Array.isArray(doc?.items) ? doc.items : []).slice(0, MAX_ITEMS).map(normalizeItem).filter(Boolean), updatedAt: Number(doc?.updatedAt) || 0});

// GET /api/boards/<projectId> đọc; POST {items, baseAt, force} lưu (409 khi máy / tab khác vừa lưu bản mới hơn)
async function handleBoards(req, res, urlPath, {store, dataKey, readJsonBody, sendJson}) {
  const m = /^\/api\/boards\/([^/]+)$/.exec(urlPath);
  let projectId = '';
  try { projectId = m ? decodeURIComponent(m[1]) : ''; } catch { /* id hỏng */ }
  if (!PROJECT_ID.test(projectId)) return sendJson(res, 400, {success: false, message: 'Mã dự án không hợp lệ.'});
  const key = keyFor(dataKey, projectId);
  if (req.method === 'GET') return sendJson(res, 200, normalizeDoc(await store.get(key)));
  if (req.method !== 'POST') return sendJson(res, 405, {success: false, message: 'Phương thức không hỗ trợ'});
  if (Number(req.headers?.['content-length'] || 0) > MAX_BYTES) return sendJson(res, 413, {success: false, message: 'Bảng quá lớn.'});
  const body = await readJsonBody(req);
  if (!Array.isArray(body?.items) || body.items.length > MAX_ITEMS) return sendJson(res, 400, {success: false, message: 'Bảng không hợp lệ (tối đa ' + MAX_ITEMS + ' đối tượng).'});
  const cur = normalizeDoc(await store.get(key));
  if (!body.force && typeof body.baseAt === 'number' && cur.updatedAt > body.baseAt) return sendJson(res, 409, {success: false, message: 'Bảng vừa được sửa ở máy hoặc tab khác.', updatedAt: cur.updatedAt});
  const doc = {...normalizeDoc(body), updatedAt: Date.now()};
  await store.put(key, doc);
  return sendJson(res, 200, doc);
}

module.exports = {handleBoards, normalizeDoc, keyFor};
