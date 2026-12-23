// Dữ liệu Lịch cá nhân (chạy ở server): {events: [{id, title, date, end, time, place, note, rep}]}; rep: '' | w tuần | m tháng | y năm dương | l năm âm lịch
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/, ID = /^[a-z0-9]{4,20}$/, MAX = 3000;
const text = (v, max) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const real = v => DATE.test(v) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
const row = e => { const rep = ['w', 'm', 'y', 'l'].includes(e.rep) ? e.rep : ''; return {id: e.id, title: text(e.title, 200), date: e.date, end: !rep && real(e.end) && e.end > e.date ? e.end : '', time: TIME.test(e.time) ? e.time : '', place: text(e.place, 200), note: text(e.note, 2000), rep}; };
const ok = e => e && ID.test(e.id) && real(e.date) && text(e.title, 200);
module.exports = {
  clean: doc => ({events: (Array.isArray(doc?.events) ? doc.events : []).filter(ok).map(row).slice(0, MAX)}),
  apply(doc, op) {
    if (op.del) { doc.events = doc.events.filter(e => e.id !== op.del); return true; }
    if (!op.event || typeof op.event !== 'object') return false;
    if (!text(op.event.title, 200)) return 'Nhập nội dung.';
    if (!real(op.event.date)) return 'Chọn ngày.';
    if (op.event.end && !op.event.rep && op.event.end < op.event.date) return 'Ngày kết thúc phải sau ngày bắt đầu.';
    if (!ok(op.event)) return false;
    const i = doc.events.findIndex(e => e.id === op.event.id);
    if (i >= 0) doc.events[i] = row(op.event); else if (doc.events.length >= MAX) return 'Lịch đã đủ ' + MAX + ' mục.'; else doc.events.push(row(op.event));
    return true;
  },
};
