// Gia phả, phần chạy ở server: {people:[{id, name, alias, sex, birth, gone, death, gio, grave, place, note, rank, parents:[≤2 id]}], couples:[[id, id]], me: id của anh trong cây (người lì xì), gifts: {năm âm: {id: {k: nghìn đồng, done: đã đưa}}}}
// Quan hệ chỉ ghi 1 chỗ (parents của người con, couples của vợ chồng), nên không bao giờ lệch nhau
const {number, father} = require('./gia-pha-tinh.js');
const MAX = 1500, ID = /^[a-z0-9]{4,20}$/, YEAR = /^20\d\d$/;
const GIO = /^(0?[1-9]|[12]\d|30)\/(0?[1-9]|1[0-2])$/;   // ngày giỗ âm lịch: ngày/tháng
const line = (v, max) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
// họ tên luôn viết hoa cả chữ, giữ dấu; tên cũ tự đổi khi đọc ra
const details = p => ({name: line(p.name, 120).normalize('NFC').toLocaleUpperCase('vi'), alias: line(p.alias, 120), sex: p.sex === 'f' ? 'f' : 'm', birth: line(p.birth, 40), gone: !!(p.gone || p.death || p.gio || p.grave),
  death: line(p.death, 40), gio: GIO.test(line(p.gio, 5)) ? line(p.gio, 5) : '', grave: line(p.grave, 200), place: line(p.place, 200),
  rank: Math.min(30, Math.max(0, Math.round(+p.rank) || 0)), note: typeof p.note === 'string' ? p.note.trim().slice(0, 3000) : ''});

function clean(doc) {
  const people = [], seen = new Set();
  for (const p of Array.isArray(doc?.people) ? doc.people : []) if (p && ID.test(p.id) && !seen.has(p.id) && line(p.name, 120) && people.length < MAX) { seen.add(p.id); people.push({id: p.id, ...details(p), parents: p.parents}); }
  for (const p of people) p.parents = [...new Set(Array.isArray(p.parents) ? p.parents : [])].filter(id => seen.has(id) && id !== p.id).slice(0, 2);
  const pairs = new Set();
  const couples = (Array.isArray(doc?.couples) ? doc.couples : []).filter(c => Array.isArray(c) && c.length === 2 && c[0] !== c[1] && c.every(id => seen.has(id)))
    .filter(c => { const key = [...c].sort().join(); return !pairs.has(key) && pairs.add(key); });
  const gifts = {};
  for (const [year, list] of Object.entries(doc?.gifts || {})) if (YEAR.test(year) && list && typeof list === 'object') for (const [id, g] of Object.entries(list)) {
    const k = Math.min(1e6, Math.max(0, Math.round(+g?.k) || 0)); if (seen.has(id) && (k || g?.done)) (gifts[year] ||= {})[id] = {k, done: !!g.done};
  }
  return {people, couples, ...(seen.has(doc?.me) && {me: doc.me}), ...(Object.keys(gifts).length && {gifts})};
}

// Người này thành con thứ n: anh em đang giữ số đó và các số sau tự lùi xuống; chuyển ra sau thì người ở giữa dồn lên lấp chỗ. by = số của mọi người trước khi đổi
const numbers = doc => { const by = new Map(doc.people.map((p, i) => [p.id, {...p, i}])); number(by); return by; };
function arrange(doc, person, by, old) {
  const n = person.rank, up = father(person, by)?.id; if (!n || !up || n === old) return;
  const used = new Set([n]);
  const rest = doc.people.filter(p => p !== person && father(p, by)?.id === up).map(p => { const s = by.get(p.id).seq; return {p, s, to: s > old && s <= n ? s - 1 : s}; }).sort((a, b) => a.to - b.to || a.s - b.s);
  for (const x of rest) { while (used.has(x.to)) x.to++; used.add(x.to); x.p.rank = x.to; }
}

// 1 thay đổi: {person, as:'first'|'child'|'spouse'|'parent', of, other} | {edit:{id,…}} | {del:id} | {me:id} | {gift:{year, id, k hoặc done}}. Trả true, hoặc câu báo lỗi
function apply(doc, op) {
  const find = id => doc.people.find(p => p.id === id), kids = id => doc.people.filter(p => p.parents.includes(id));
  const spouses = id => doc.couples.filter(c => c.includes(id)).map(c => c[0] === id ? c[1] : c[0]);
  const input = op.person || op.edit;
  if (input) {
    if (typeof input !== 'object' || !ID.test(input.id) || !line(input.name, 120)) return 'Cần có họ tên.';
    if (line(input.gio, 5) && !GIO.test(line(input.gio, 5))) return 'Ngày giỗ ghi ngày/tháng âm lịch, ví dụ 15/7.';
  }
  if (op.person) {
    if (find(input.id)) return true;   // gửi lại vì mạng chập chờn: đã có rồi, không thêm trùng
    if (doc.people.length >= MAX) return 'Gia phả đã đủ ' + MAX + ' người.';
    const of = find(op.of), person = {...details(input), id: input.id, parents: []};
    // Có thêm vợ / chồng (hoặc cha / mẹ còn thiếu): người đang chỉ có 1 bạn đời thì các con chưa ghi đủ cha mẹ là con chung
    const marry = one => { if (!spouses(one.id).length) for (const k of kids(one.id)) if (k.parents.length === 1) k.parents.push(person.id); doc.couples.push([one.id, person.id]); };
    if (op.as === 'first') { if (doc.people.length) return 'Gia phả đã có người. Thêm từ người đang có.'; }
    else if (!of) return 'Người này vừa bị xoá ở máy khác. Tải lại trang.';
    else if (op.as === 'child') person.parents = [of.id, ...spouses(of.id).filter(id => id === op.other)];
    else if (op.as === 'spouse') marry(of);
    else if (op.as === 'parent') {
      if (of.parents.length > 1) return 'Người này đã có đủ cha mẹ.';
      const known = find(of.parents[0]);
      if (known) marry(known);
      if (!of.parents.includes(person.id)) of.parents.push(person.id);
    } else return false;
    doc.people.push(person);
    arrange(doc, person, numbers(doc), Infinity);
    return true;
  }
  if (op.edit) {
    const person = find(input.id);
    if (!person) return 'Người này vừa bị xoá ở máy khác. Tải lại trang.';
    const by = numbers(doc), old = by.get(person.id).seq;
    Object.assign(person, details({...person, ...input}));
    arrange(doc, person, by, old);
    // đổi mẹ / cha còn lại khi có nhiều vợ / chồng: chỉ nhận bạn đời của cha mẹ đã ghi
    const [first] = person.parents;
    if (first && typeof input.other === 'string') person.parents = [first, ...spouses(first).filter(id => id === input.other)];
    return true;
  }
  if (op.me) { if (!find(op.me)) return 'Người này vừa bị xoá ở máy khác. Tải lại trang.'; doc.me = op.me; return true; }
  if (op.gift) {
    const {year, id, k, done} = op.gift; if (!YEAR.test(year)) return false;
    if (!find(id)) return 'Người này vừa bị xoá ở máy khác. Tải lại trang.';
    const list = (doc.gifts ||= {})[year] ||= {}, old = list[id] || {}; list[id] = {k: k === undefined ? old.k : k, done: done === undefined ? old.done : done};
    return true;
  }
  if (op.del) {
    const alone = kids(op.del).filter(k => k.parents.length === 1);
    if (alone.length) return 'Còn con trong gia phả (' + alone.slice(0, 3).map(k => k.name).join(', ') + (alone.length > 3 ? '…' : '') + '). Xoá các con trước.';
    for (const p of doc.people) p.parents = p.parents.filter(id => id !== op.del);
    doc.couples = doc.couples.filter(c => !c.includes(op.del));
    doc.people = doc.people.filter(p => p.id !== op.del);
    return true;
  }
  return false;
}

module.exports = {clean, apply};
