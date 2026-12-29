// Dữ liệu Lịch cá nhân (chạy ở server): {palette, tones: {nguồn: mã màu #rrggbb}, icons: {nguồn: tên biểu tượng}, notes: [{id, t}] mẫu ghi chú hay dùng, events: [{id, title, date, end, time, till, place, note, rep, color, done, lock}]}; tones, icons = màu và biểu tượng anh tự chọn cho lịch khám, giỗ, sinh nhật, công việc, lễ, không đổi theo bộ màu; lock = việc đang khoá, không sửa không xoá được, chỉ tick xong; done = các ngày đã tick xong (việc lặp tick từng lần), chưa tick thì không có; till = giờ xong, chỉ có ở việc trong ngày; color = số thứ tự màu trong bộ (0-19), đổi bộ màu thì mọi việc đổi theo; rep: '' | w tuần | m tháng | y năm dương | l năm âm lịch
const {COLOR_PALETTES} = require('../palettes.js'), {ICONS} = require('./lich-tinh.js');
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/, ID = /^[a-z0-9]{4,20}$/, MAX = 3000, NOTES = 60;
const text = (v, max) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const lines = (v, max) => typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').trim().slice(0, max) : '';   // ghi chú giữ xuống dòng
const real = v => DATE.test(v) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
const lasts = e => (Date.parse(e.end) - Date.parse(e.date)) / 864e5;   // việc lặp hằng năm kéo dài được tối đa 60 ngày sau ngày đầu
const row = (e, next) => { const done = [...new Set(Array.isArray(e.done) ? e.done.filter(real) : [])].sort().slice(-400), rep = ['w', 'm', 'y', 'l'].includes(e.rep) ? e.rep : '', end = !['w', 'm'].includes(rep) && real(e.end) && e.end > e.date && (!rep || lasts(e) <= 60) ? e.end : '', time = TIME.test(e.time) ? e.time : ''; return {id: e.id, title: text(e.title, 200), date: e.date, end, time, till: time && !end && TIME.test(e.till) && e.till > time ? e.till : '', place: text(e.place, 200), note: lines(e.note, 2000), rep, color: /^1?\d$/.test(e.color) ? +e.color : next % 20, ...(done.length && {done: rep ? done : [e.date]}), ...(e.lock === true && {lock: true})}; };   // chưa có màu: lấy màu kế tiếp
const TONES = ['care', 'gio', 'sn', 'dn', 'work', 'cg'], isTone = c => /^#[0-9a-f]{6}$/i.test(c), isIcon = name => ICONS.includes(name), LOCKED = 'Việc này đang khoá, mở khoá trước khi sửa.';
const ok = e => e && ID.test(e.id) && real(e.date) && text(e.title, 200);
module.exports = {
  clean(doc) {
    const palette = Object.hasOwn(COLOR_PALETTES, doc?.palette ?? '') ? doc.palette : 'default', pick = (from, ok) => Object.fromEntries(TONES.map(k => [k, from?.[k]]).filter(([, v]) => ok(v)));
    const tones = Object.fromEntries(Object.entries(doc?.tones || {}).map(([k, v]) => [k, COLOR_PALETTES[palette][v] || v]));   // bản cũ lưu số thứ tự trong bộ màu: đổi ra mã màu đang thấy
    return {palette, tones: pick(tones, isTone), icons: pick(doc?.icons, isIcon), notes: (Array.isArray(doc?.notes) ? doc.notes : []).filter(n => n && ID.test(n.id) && lines(n.t, 2000)).map(n => ({id: n.id, t: lines(n.t, 2000)})).slice(0, NOTES), events: (Array.isArray(doc?.events) ? doc.events : []).filter(ok).map(row).slice(0, MAX)};
  },
  apply(doc, op) {
    if (op.del) { if (doc.events.some(e => e.id === op.del && e.lock)) return LOCKED; doc.events = doc.events.filter(e => e.id !== op.del); return true; }
    if (Object.hasOwn(op, 'palette')) { if (!Object.hasOwn(COLOR_PALETTES, String(op.palette))) return false; doc.palette = String(op.palette); return true; }
    if (op.fill) { doc.events.sort((a, b) => a.date + a.time < b.date + b.time ? -1 : 1).forEach((e, i) => { if (!e.lock) e.color = i % 20; }); return true; }   // tô lại theo thứ tự ngày
    if (op.tone) { const {k, c} = op.tone; if (!TONES.includes(k) || !(c === null || isTone(c))) return false; if (c === null) delete doc.tones[k]; else doc.tones[k] = c; return true; }   // null = về màu gốc
    if (op.icon) { const {k, name} = op.icon; if (!TONES.includes(k) || !isIcon(name)) return false; doc.icons[k] = name; return true; }
    if (op.note) {   // mẫu ghi chú: {id, t} thêm, {del: id} xoá
      if (op.note.del) { doc.notes = doc.notes.filter(n => n.id !== op.note.del); return true; }
      const t = lines(op.note.t, 2000); if (!ID.test(op.note.id) || !t) return false;
      if (doc.notes.some(n => n.t === t)) return true;
      if (doc.notes.length >= NOTES) return 'Đã đủ ' + NOTES + ' mẫu ghi chú, xoá bớt mẫu cũ.';
      doc.notes.push({id: op.note.id, t}); return true;
    }
    if (op.lock) { const e = doc.events.find(x => x.id === op.lock.id); if (!e) return false; if (op.lock.on) e.lock = true; else delete e.lock; return true; }
    if (op.tick) {
      const {id, day, on} = op.tick, i = doc.events.findIndex(e => e.id === id), e = doc.events[i]; if (!e || !real(day)) return false;
      const rest = e.rep ? (e.done || []).filter(d => d !== day) : []; doc.events[i] = row({...e, done: on ? [...rest, day] : rest}, e.color); return true;
    }
    if (!op.event || typeof op.event !== 'object') return false;
    if (!text(op.event.title, 200)) return 'Nhập nội dung.';
    if (!real(op.event.date)) return 'Chọn ngày.';
    if (op.event.end && !['w', 'm'].includes(op.event.rep) && op.event.end < op.event.date) return 'Ngày kết thúc phải sau ngày bắt đầu.';
    if (['y', 'l'].includes(op.event.rep) && real(op.event.end) && lasts(op.event) > 60) return 'Việc lặp hằng năm kéo dài tối đa 60 ngày.';
    if (!ok(op.event)) return false;
    const i = doc.events.findIndex(e => e.id === op.event.id);
    if (doc.events[i]?.lock) return LOCKED;
    const old = doc.events[i], next = {...op.event, done: old?.rep && !op.event.rep ? old.done?.filter(d => d === op.event.date) : old?.done};   // dấu xong chỉ đổi qua op.tick
    if (old) doc.events[i] = row(next, old.color); else if (doc.events.length >= MAX) return 'Lịch đã đủ ' + MAX + ' mục.'; else doc.events.push(row(next, (doc.events.at(-1)?.color ?? -1) + 1));
    return true;
  },
};
