// Gộp lịch: việc cá nhân, khám thai, tiêm khám của bé, ngày giỗ, sinh nhật, ngày lễ và lịch công việc (chỉ đọc). Không đụng tới trang nên test được bằng Node; ngày là chuỗi yyyy-mm-dd
(() => {
  const node = typeof module === 'object' && module.exports, GP = node ? require('./gia-pha-tinh.js') : window.GDHomeGiaPha, NC = node ? require('./nuoi-con-tinh.js') : window.GDHomeNuoiCon, {num, ymd} = NC;
  const lastDay = day => { const [y, m] = day.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
  // Số tuần trong năm: tuần bắt đầu Thứ Hai, tuần 1 là tuần có Thứ Năm đầu tiên của năm
  const weekNo = day => { const n = num(day), thu = n - (n + 3) % 7 + 3; return Math.floor((thu - num(ymd(thu).slice(0, 4) + '-01-01')) / 7) + 1; };
  const lunarOf = day => { const [y, m, d] = day.split('-').map(Number); return GP.lunar(d, m, y); };
  // Ngày âm d/m có rơi vào ngày này không; tháng thiếu không có 30 thì tính 29. Tháng nhuận bỏ qua
  const lunarHit = (d, m, now, next) => !now.leap && now.m === m && (now.d === d || (d === 30 && now.d === 29 && next().d === 1));
  function falls(e, day, now, next) {
    if (!e.rep) return day >= e.date && day <= (e.end || e.date);
    if (day < e.date) return false;
    const d = +e.date.slice(8), at = +day.slice(8);
    if (e.rep === 'w') return (num(day) - num(e.date)) % 7 === 0;
    if (e.rep === 'm') return at === Math.min(d, lastDay(day));
    if (e.rep === 'y') return day.slice(5, 7) === e.date.slice(5, 7) && at === Math.min(d, lastDay(day));
    const l = lunarOf(e.date); return lunarHit(l.d, l.m, now, next);
  }
  // src = {lich, mebau, nuoicon, giapha, work, holiday(ngày)}; thiếu nguồn nào thì bỏ qua nguồn đó
  // -> [{day, lunar, holiday, items: [{kind: own | care | gio | sn, id, title, time, place, note}], work: [{title, cal, color, start, end}]}]
  function collect(src, from, to) {
    const due = src.mebau?.due || '', kids = src.nuoicon ? (src.nuoicon.kids.length ? src.nuoicon.kids : due ? [{id: 'be1a', name: '', birth: '', due: ''}] : []) : [], care = [];
    for (const kid of kids) {
      const who = kid.name && kids.length > 1 ? kid.name + ': ' : '', marks = src.nuoicon.marks[kid.id] || {};
      for (const p of NC.plan(kid, due)) if (!marks[p.key]) care.push({day: p.from, title: who + p.name, note: p.note, href: 'nuoi-con#tiem-kham'});
      if (!kid.birth && (kid.due || due)) care.push({day: kid.due || due, title: who + 'Dự sinh', note: '', href: 'nuoi-con'});
      if (kid.birth) care.push({birth: kid.birth, title: 'Sinh nhật ' + (kid.name || 'bé'), href: 'nuoi-con'});
    }
    for (const a of src.mebau?.appts || []) care.push({day: a.date, time: a.time, title: a.title, place: a.place, href: 'me-bau#lich-kham'});
    // giỗ đúng ngày dương hôm mất, trong ngoặc là ngày mất âm lịch; chưa ghi đủ ngày mất thì vẫn nhắc theo ngày giỗ âm lịch
    const gio = (src.giapha?.people || []).filter(p => p.gone || p.gio).map(p => { const died = GP.solar(p.death), l = died && lunarOf(died); return {p, died, at: l ? [l.d, l.m] : String(p.gio || '').split('/').map(Number)}; }).filter(x => x.at[0] && x.at[1]);
    // sinh nhật: người còn sống có đủ ngày tháng năm sinh; bé đã có ở Hành trình nuôi con thì không ghi 2 lần
    const births = (src.giapha?.people || []).filter(p => !p.gone).map(p => ({p, at: GP.solar(p.birth)})).filter(x => x.at && !kids.some(k => k.birth === x.at));
    const hidden = new Set((src.work?.calendars || []).filter(c => c.visible === false).map(c => c.id)), cals = new Map((src.work?.calendars || []).map(c => [c.id, c]));
    const tasks = (src.work?.tasks || []).filter(t => t.startDate && !hidden.has(t.calendarId)).map(t => ({title: t.title || 'Việc', note: t.note || '', cal: cals.get(t.calendarId)?.name || '', color: t.color || cals.get(t.calendarId)?.color || '', start: t.startDate, end: t.endDate || t.startDate}));
    const out = [];
    for (let n = num(from); n <= num(to); n++) {
      const day = ymd(n), lunar = lunarOf(day), next = () => lunarOf(ymd(n + 1)), items = [];
      for (const e of src.lich?.events || []) if (falls(e, day, lunar, next)) items.push({kind: 'own', id: e.id, title: e.title, color: e.color, till: e.till, time: e.date === day || e.rep ? e.time : '', place: e.place, note: e.note, date: e.date, end: e.end, done: e.rep ? !!e.done?.includes(day) : !!e.done?.length, first: !e.end || day === e.date || day === from});
      for (const c of care) if (c.birth ? day > c.birth && falls({rep: 'y', date: c.birth}, day) : c.day === day) items.push({kind: 'care', title: c.title, cake: !!c.birth, time: c.time || '', place: c.place || '', note: c.note || '', href: c.href});
      for (const {p, died, at} of gio) if (died ? day > died && falls({rep: 'y', date: died}, day) : lunarHit(at[0], at[1], lunar, next)) items.push({kind: 'gio', title: 'Giỗ ' + p.name + ' (' + (died ? 'mất ' : '') + at.join('/') + ' âm)', short: 'Giỗ ' + p.name + ' (' + at.join('/') + ' âm)', time: '', place: '', note: '', href: 'gia-pha'});
      for (const {p, at} of births) if (day > at && falls({rep: 'y', date: at}, day)) items.push({kind: 'sn', cake: true, title: 'Sinh nhật ' + p.name, short: 'SN ' + p.name.split(' ').at(-1), time: '', place: '', note: 'tròn ' + (day.slice(0, 4) - at.slice(0, 4)) + ' tuổi', href: 'gia-pha'});
      items.sort((a, b) => (a.time || '00') < (b.time || '00') ? -1 : (a.time || '00') > (b.time || '00') ? 1 : 0);
      out.push({day, lunar, holiday: src.holiday?.(day)?.name || '', items, work: tasks.filter(t => t.start <= day && t.end >= day)});
    }
    return out;
  }
  // Xếp 1 tuần thành các thanh: việc nhiều ngày là 1 thanh liền, mỗi thanh 1 hàng (lane) không đè nhau; việc riêng xếp trên việc công ty
  // -> [{x, work, from, to (0 = thứ Hai), begin, done: thanh có chứa ngày đầu / ngày cuối, lane}]
  // rows(x): việc này cao mấy hàng (ngày giỗ ghi đủ họ tên nên có thể cần 2, 3 hàng)
  function bars(week, rows = () => 1) {
    const out = [], lanes = [];
    for (const work of [false, true]) {
      const last = new Map();
      week.forEach((d, i) => { for (const x of work ? d.work : d.items) {
        const key = work ? x : x.end ? x.id : null, b = key && last.get(key);
        if (b?.to === i - 1) b.to = i; else { const one = {x, work, from: i, to: i}; out.push(one); if (key) last.set(key, one); }
      } });
    }
    for (const b of out) {
      b.begin = !b.x.end || week[b.from].day === (b.work ? b.x.start : b.x.date); b.done = !b.x.end || week[b.to].day === b.x.end;
      b.rows = rows(b.x); b.lane = 0; const busy = n => lanes[n]?.some(o => o.from <= b.to && o.to >= b.from), full = () => Array.from({length: b.rows}, (_, i) => busy(b.lane + i)).some(Boolean); while (full()) b.lane++;
      for (let i = 0; i < b.rows; i++) (lanes[b.lane + i] ||= []).push(b);
    }
    return out;
  }
  // Việc có giờ trong 1 ngày -> [{x, from, to: phút trong ngày, col, cols}]; trùng giờ thì chia cột cạnh nhau. Chưa có giờ xong thì vẽ 1 tiếng
  const mins = t => t === '23:59' ? 1440 : t.slice(0, 2) * 60 + +t.slice(3);
  function slots(items) {
    const out = items.filter(x => x.time && !x.end).map(x => { const from = mins(x.time); return {x, from, to: x.till ? mins(x.till) : Math.min(1440, from + 60)}; }).sort((a, b) => a.from - b.from || b.to - a.to);
    let group = [], ends = [];
    const close = () => { for (const s of group) s.cols = ends.length; group = []; ends = []; };
    for (const s of out) {
      if (ends.every(e => e <= s.from)) close();
      s.col = ends.findIndex(e => e <= s.from); if (s.col < 0) s.col = ends.length;
      ends[s.col] = Math.max(s.to, s.from + 25); group.push(s);   // việc ngắn vẫn vẽ cao bằng 25 phút
    }
    close(); return out;
  }
  const api = {collect, weekNo, bars, falls, slots, mins};
  if (node) module.exports = api; else window.GDHomeLich = api;
})();
