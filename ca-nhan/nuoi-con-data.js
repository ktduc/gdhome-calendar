// Dữ liệu Hành trình nuôi con (chạy ở server): {kids: [{id, name, sex, birth, due}], items: [{id, stage, name, need, price, note}], marks: {id bé: {mã: {s, p, d}}}}
// marks: s = 'co' đã có | 'bo' không mua | 'xong' đã tiêm, khám; p = giá thật (nghìn đồng); d = ngày làm
const {STAGES} = require('./nuoi-con-tinh');
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, ID = /^[a-z0-9]{2,20}$/;
const text = (v, max) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '', money = v => Math.min(1e7, Math.max(0, Math.round(+v) || 0)), date = v => DATE.test(v) ? v : '';
const stage = id => STAGES.some(s => s.id === id);
const kidOf = k => ({id: k.id, name: text(k.name, 80), sex: ['m', 'f'].includes(k.sex) ? k.sex : '', birth: date(k.birth), due: date(k.due)});
const itemOf = x => ({id: x.id, stage: x.stage, name: text(x.name, 200), need: ['can', 'nen', 'tuy'].includes(x.need) ? x.need : 'nen', price: money(x.price), note: text(x.note, 300)});
const markOf = m => ({s: m.s, p: m.s === 'co' ? money(m.p) : 0, d: date(m.d)});
const list = v => Array.isArray(v) ? v.filter(x => x && ID.test(x.id)) : [];
function clean(doc) {
  const out = {kids: list(doc?.kids).map(kidOf).slice(0, 10), items: list(doc?.items).map(itemOf).filter(x => x.name && stage(x.stage)).slice(0, 500), marks: {}};
  for (const [kid, marks] of Object.entries(doc?.marks || {}).filter(([id, m]) => ID.test(id) && m && typeof m === 'object').slice(0, 10))
    out.marks[kid] = Object.fromEntries(Object.entries(marks).filter(([key, m]) => ID.test(key) && ['co', 'bo', 'xong'].includes(m?.s)).slice(0, 1000).map(([key, m]) => [key, markOf(m)]));
  return out;
}
const put = (rows, row, max) => { const i = rows.findIndex(x => x.id === row.id); if (i >= 0) rows[i] = row; else if (rows.length >= max) return false; else rows.push(row); return true; };
function apply(doc, op) {
  if (op.kid && typeof op.kid === 'object') {
    if (!ID.test(op.kid.id) || !text(op.kid.name, 80)) return 'Nhập tên bé.';
    for (const k of ['birth', 'due']) if (op.kid[k] && !DATE.test(op.kid[k])) return 'Ngày chưa đúng.';
    return put(doc.kids, kidOf(op.kid), 10);
  }
  if (op.delKid) { doc.kids = doc.kids.filter(k => k.id !== op.delKid); if (ID.test(op.delKid)) delete doc.marks[op.delKid]; return true; }
  if (op.mark && typeof op.mark === 'object') {
    const {kid, key, s} = op.mark; if (!ID.test(kid) || !ID.test(key) || !['co', 'bo', 'xong', ''].includes(s)) return false;
    const marks = Object.hasOwn(doc.marks, kid) ? doc.marks[kid] : doc.marks[kid] = {};
    if (s) marks[key] = markOf(op.mark); else delete marks[key];
    return true;
  }
  if (op.item && typeof op.item === 'object') { if (!ID.test(op.item.id) || !stage(op.item.stage) || !text(op.item.name, 200)) return 'Nhập tên món đồ.'; return put(doc.items, itemOf(op.item), 500); }
  if (op.del) { doc.items = doc.items.filter(x => x.id !== op.del); for (const m of Object.values(doc.marks)) if (ID.test(op.del)) delete m[op.del]; return true; }
  return false;
}
module.exports = {clean, apply};
