// Dùng chung cho Bố trí layout (/bo-tri): /api/layouts/<dự án>, kind 'bt', kho riêng.
// Bản vẽ tủ (/ban-ve-tu): mỗi dự án 1 tài liệu {plans:[{id, kind: bep|ao|giay, name, data, updatedAt}], updatedAt}.
// data = phương án của tu-bep.js / tu-mod.js (trình duyệt tự chuẩn hoá khi mở); server chỉ giới hạn cỡ.
// ao / giay: tủ áo / tủ giày cũ đã bỏ (06/12/2026) – vẫn nhận để không mất dữ liệu đã lưu.
const crypto = require('node:crypto');

const KINDS = ['bep', 'ao', 'giay', 'mod', 'bt'];
const MAX_PLANS = 60, MAX_PLAN_BYTES = 400_000;
const ID = /^[\w-]{1,60}$/;
const PROJECT_ID = /^[\w.:-]{1,120}$/;
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const keyFor = (dataKey, projectId, set = 'cabinet-plans') => set + '-v1-' + sha(dataKey).slice(0, 16) + '-' + sha(projectId).slice(0, 16);

function normalizePlan(p) {
  if (!p || !ID.test(String(p.id || '')) || !KINDS.includes(p.kind)) return null;
  const data = p.data && typeof p.data === 'object' && !Array.isArray(p.data) && JSON.stringify(p.data).length <= MAX_PLAN_BYTES ? p.data : null;
  return {id: p.id, kind: p.kind, name: String(p.name || '').replace(/\s+/g, ' ').trim().slice(0, 120), data, updatedAt: Number(p.updatedAt) || 0};
}

function normalizeDoc(body) {
  const seen = new Set();
  const plans = (Array.isArray(body?.plans) ? body.plans : []).slice(0, MAX_PLANS).map(normalizePlan)
    .filter(p => p && !seen.has(p.id) && seen.add(p.id));
  return {plans, updatedAt: Number(body?.updatedAt) || 0};
}

async function handleCabinetPlans(req, res, urlPath, {store, dataKey, readJsonBody, sendJson, set = 'cabinet-plans'}) {
  let projectId = '';
  try { projectId = decodeURIComponent(urlPath.slice(('/api/' + set + '/').length)); } catch { /* id hỏng */ }
  if (!PROJECT_ID.test(projectId)) return sendJson(res, 400, {success: false, message: 'Mã dự án không hợp lệ.'});
  const key = keyFor(dataKey, projectId, set);
  if (req.method === 'GET') return sendJson(res, 200, normalizeDoc(await store.get(key)));
  if (req.method !== 'POST') return sendJson(res, 405, {success: false, message: 'Phương thức không hỗ trợ'});
  const body = await readJsonBody(req);
  if (!Array.isArray(body?.plans) || body.plans.length > MAX_PLANS) return sendJson(res, 400, {success: false, message: 'Danh sách bản vẽ không hợp lệ (tối đa ' + MAX_PLANS + ').'});
  const cur = normalizeDoc(await store.get(key));
  // máy / tab khác vừa lưu bản mới hơn -> không ghi đè im lặng
  if (typeof body.baseAt === 'number' && cur.updatedAt > body.baseAt) return sendJson(res, 409, {success: false, message: 'Bản vẽ của dự án vừa được sửa ở máy hoặc tab khác.', updatedAt: cur.updatedAt});
  const doc = {...normalizeDoc(body), updatedAt: Date.now()};
  await store.put(key, doc);
  return sendJson(res, 200, doc);
}

module.exports = {handleCabinetPlans, normalizeDoc, keyFor, KINDS};
