// Gộp lịch: việc cá nhân, khám thai, tiêm khám của bé, ngày giỗ, sinh nhật, ngày lễ và lịch công việc (chỉ đọc). Không đụng tới trang nên test được bằng Node; ngày là chuỗi yyyy-mm-dd
(() => {
  const node = typeof module === 'object' && module.exports, GP = node ? require('./gia-pha-tinh.js') : window.GDHomeGiaPha, NC = node ? require('./nuoi-con-tinh.js') : window.GDHomeNuoiCon, {num, ymd} = NC;
  const lastDay = day => { const [y, m] = day.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
  // Số tuần trong năm: tuần bắt đầu Thứ Hai, tuần 1 là tuần có Thứ Năm đầu tiên của năm
  const weekNo = day => { const n = num(day), thu = n - (n + 3) % 7 + 3; return Math.floor((thu - num(ymd(thu).slice(0, 4) + '-01-01')) / 7) + 1; };
  const moons = new Map(), lunarOf = day => { if (!moons.has(day)) { const [y, m, d] = day.split('-').map(Number); moons.set(day, GP.lunar(d, m, y)); } return moons.get(day); };
  // Ngày âm d/m có rơi vào ngày này không; tháng thiếu không có 30 thì tính 29. Tháng nhuận bỏ qua
  const lunarHit = (d, m, now, next) => !now.leap && now.m === m && (now.d === d || (d === 30 && now.d === 29 && next().d === 1));
  // Tên viết tắt: 'Nguyễn Văn Mẫu' -> 'NV MẪU', chỉ dùng khi ô lịch không đủ chỗ. short = các cách ghi trên ô, từ đủ tới gọn
  const brief = name => { const w = name.normalize('NFC').trim().split(/\s+/), last = w.pop(); return (w.map(x => x[0]).join('') + ' ' + last).trim().toUpperCase(); };
  const turns = (birth, day) => { const years = day.slice(0, 4) - birth.slice(0, 4); return {years, note: 'tròn ' + years + ' tuổi'}; };
  const birthday = name => ['Sinh nhật ' + name, 'SN ' + name, 'SN ' + brief(name)];
  // Thứ tự trong ngày: khám tiêm, giỗ, sinh nhật, sinh nhật đồng nghiệp, lễ Công giáo, việc riêng (cùng loại thì theo giờ), rồi tới việc công ty
  const RANK = {care: 0, gio: 1, sn: 2, dn: 3, cg: 4, own: 5};
  function falls(e, day, now, next) {
    if (!e.rep) return day >= e.date && day <= (e.end || e.date);
    if (day < e.date) return false;
    const d = +e.date.slice(8), at = +day.slice(8);
    if (e.rep === 'w') return (num(day) - num(e.date)) % 7 === 0;
    if (e.rep === 'm') return at === Math.min(d, lastDay(day));
    if (e.rep === 'y') return day.slice(5, 7) === e.date.slice(5, 7) && at === Math.min(d, lastDay(day));
    const l = lunarOf(e.date); return lunarHit(l.d, l.m, now, next);
  }
  // Việc lặp hằng năm kéo dài nhiều ngày: ngày đầu của lần lặp đang chứa ngày này, '' = không có
  const long = e => e.rep && e.end ? num(e.end) - num(e.date) : 0;
  function startOf(e, day) {
    for (let n = num(day), k = 0; k <= long(e); k++) { const d = ymd(n - k); if (falls(e, d, lunarOf(d), () => lunarOf(ymd(n - k + 1)))) return d; }
    return '';
  }
  // Lễ Công giáo theo lịch phụng vụ dùng ở Việt Nam -> Map(ngày -> [{name, big: lễ trọng hoặc Tam nhật Thánh}])
  const FEASTS = {'01-01': '!Đức Maria, Mẹ Thiên Chúa', '02-02': '*Dâng Chúa Giêsu trong đền thánh', '02-22': 'Lập tông tòa thánh Phêrô', '04-25': 'Thánh Máccô', '05-03': 'Thánh Philípphê và Giacôbê', '05-14': 'Thánh Mátthia', '05-31': 'Đức Mẹ thăm viếng bà Êlisabét', '06-24': '!Sinh nhật thánh Gioan Tẩy Giả', '06-29': '!Thánh Phêrô và Phaolô', '01-25': 'Thánh Phaolô trở lại', '07-03': 'Thánh Tôma', '07-22': 'Thánh Maria Mađalêna', '07-25': 'Thánh Giacôbê', '08-06': '*Chúa Hiển Dung', '08-10': 'Thánh Lôrensô', '08-15': '!Đức Mẹ Hồn Xác Lên Trời', '08-24': 'Thánh Batôlômêô', '09-08': 'Sinh nhật Đức Mẹ', '09-14': '*Suy tôn Thánh Giá', '09-21': 'Thánh Mátthêu', '09-29': 'Các Tổng lãnh Thiên thần', '10-01': 'Thánh Têrêsa Hài Đồng Giêsu', '10-18': 'Thánh Luca', '10-28': 'Thánh Simon và Giuđa', '11-01': '!Các Thánh Nam Nữ', '11-02': '*Cầu cho các tín hữu đã qua đời', '11-09': '*Cung hiến đền thờ Latêranô', '11-30': 'Thánh Anrê', '12-03': 'Thánh Phanxicô Xaviê', '12-25': '!Chúa Giáng Sinh', '12-26': 'Thánh Têphanô', '12-27': 'Thánh Gioan Tông đồ', '12-28': 'Các Thánh Anh Hài'};
  const churchYears = new Map();
  function church(year) {
    if (churchYears.has(year)) return churchYears.get(year);
    // Phục Sinh theo lịch Gregory (công thức Meeus/Jones/Butcher)
    const a = year % 19, b = Math.floor(year / 100), c = year % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, k = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
    const at = md => num(year + '-' + md), sun = n => (n + 4) % 7 === 0, after = n => { while (!sun(n)) n++; return n; }, easter = num(year + '-' + String(Math.floor(k / 31)).padStart(2, '0') + '-' + String(k % 31 + 1).padStart(2, '0')), out = new Map();
    const put = (n, name, big = false) => { const day = ymd(n); out.set(day, [...(out.get(day) || []), {name, big}]); };
    const epiphany = after(at('01-02')), advent = after(at('11-27')), joseph = at('03-19'), angel = at('03-25'), mary = at('12-08'), john = at('06-24');
    put(epiphany, 'Chúa Hiển Linh', true); put(epiphany > at('01-06') ? epiphany + 1 : epiphany + 7, 'Chúa Giêsu chịu phép rửa');
    // Thăng Thiên: giáo phận Hà Nội giữ Thứ Năm, TP HCM dời sang Chúa nhật (thành 42)
    for (const [n, name, big] of [[-46, 'Thứ Tư Lễ Tro'], [-7, 'Chúa nhật Lễ Lá', 1], [-3, 'Thứ Năm Tuần Thánh', 1], [-2, 'Thứ Sáu Tuần Thánh', 1], [-1, 'Thứ Bảy Tuần Thánh', 1], [0, 'Chúa Phục Sinh', 1], [7, 'Lòng Chúa Thương Xót'], [39, 'Chúa Thăng Thiên', 1], [49, 'Chúa Thánh Thần Hiện Xuống', 1], [56, 'Chúa Ba Ngôi', 1], [63, 'Mình Máu Thánh Chúa', 1], [68, 'Thánh Tâm Chúa Giêsu', 1]]) put(easter + n, name, !!big);
    // Lễ trọng trùng Chúa nhật Mùa Chay, Mùa Vọng thì dời sang thứ Hai; trùng Tuần Thánh thì thánh Giuse lên thứ Bảy trước Lễ Lá, Truyền Tin xuống sau tuần Bát nhật
    put(joseph >= easter - 7 && joseph <= easter ? easter - 8 : sun(joseph) ? joseph + 1 : joseph, 'Thánh Giuse', true);
    put(angel >= easter - 7 && angel <= easter + 7 ? easter + 8 : sun(angel) ? angel + 1 : angel, 'Truyền Tin', true);
    put(sun(mary) ? mary + 1 : mary, 'Đức Mẹ Vô Nhiễm Nguyên Tội', true);
    put(after(at('10-01')), 'Đức Mẹ Mân Côi', true); put(advent - 14, 'Các Thánh Tử Đạo Việt Nam', true); put(advent - 7, 'Chúa Kitô Vua', true); put(advent, 'Chúa nhật I Mùa Vọng');
    put(sun(at('12-25')) ? at('12-30') : after(at('12-26')), 'Thánh Gia Thất');
    // Lễ kính các thánh nhường Chúa nhật, Lễ Tro, Tuần Thánh và tuần Bát nhật Phục Sinh; * = vẫn giữ khi trùng Chúa nhật
    for (const [md, text] of Object.entries(FEASTS)) {
      const big = text[0] === '!', keep = big || text[0] === '*', n = md === '06-24' && john === easter + 68 ? john - 1 : at(md);
      if (keep || !sun(n) && n !== easter - 46 && !(n >= easter - 7 && n <= easter + 7) && !out.get(ymd(n))?.some(x => x.big)) put(n, text.replace(/^[!*]/, ''), big);
    }
    churchYears.set(year, out); return out;
  }
  // src = {lich, mebau, nuoicon, giapha, nhansu: [{name, birth}], work, holiday(ngày), church: có lấy lễ Công giáo}; thiếu nguồn nào thì bỏ qua nguồn đó
  // -> [{day, lunar, holiday, items: [{kind: own | care | gio | sn | dn | cg, id, title, time, place, note}], work: [{title, cal, color, start, end}]}]
  function collect(src, from, to) {
    const due = src.mebau?.due || '', kids = src.nuoicon ? (src.nuoicon.kids.length ? src.nuoicon.kids : due ? [{id: 'be1a', name: '', birth: '', due: ''}] : []) : [], care = [];
    for (const kid of kids) {
      const who = kid.name && kids.length > 1 ? kid.name + ': ' : '', marks = src.nuoicon.marks[kid.id] || {};
      for (const p of NC.plan(kid, due)) if (!marks[p.key] && !(p.week && src.mebau?.appts?.some(a => a.title === p.name))) care.push({day: p.from, title: who + p.name, note: p.note, href: 'nuoi-con#tiem-kham', mark: kid.id + ' ' + p.key});
      if (!kid.birth && (kid.due || due)) care.push({day: kid.due || due, title: who + 'Dự sinh', note: '', href: 'nuoi-con'});
      if (kid.birth) care.push({birth: kid.birth, name: kid.name || 'bé', title: 'Sinh nhật ' + (kid.name || 'bé'), href: 'nuoi-con'});
    }
    for (const a of src.mebau?.appts || []) care.push({day: a.date, time: a.time, title: a.title, place: a.place, href: 'me-bau#lich-kham'});
    // giỗ đúng ngày dương hôm mất, trong ngoặc là ngày mất âm lịch; chưa ghi đủ ngày mất thì vẫn nhắc theo ngày giỗ âm lịch
    const gio = (src.giapha?.people || []).filter(p => p.gone || p.gio).map(p => { const died = GP.solar(p.death), l = died && lunarOf(died); return {p, died, year: l ? 0 : GP.when(p.death)?.y || 0, at: l ? [l.d, l.m] : String(p.gio || '').split('/').map(Number)}; }).filter(x => x.at[0] && x.at[1]);
    // sinh nhật: người còn sống có đủ ngày tháng năm sinh; bé đã có ở Hành trình nuôi con thì không ghi 2 lần
    const births = (src.giapha?.people || []).filter(p => !p.gone).map(p => ({p, at: GP.solar(p.birth)})).filter(x => x.at && !kids.some(k => k.birth === x.at));
    // đồng nghiệp đã có trong gia phả (cùng ngày sinh, cùng tên gọi) thì không ghi 2 lần
    const given = name => brief(name).split(' ').at(-1), mates = (src.nhansu || []).filter(m => !births.some(b => b.at === m.birth && given(b.p.name) === given(m.name)));
    const hidden = new Set((src.work?.calendars || []).filter(c => c.visible === false).map(c => c.id)), cals = new Map((src.work?.calendars || []).map(c => [c.id, c]));
    const owners = new Map((src.work?.projectOwners || []).map(o => [o.id, o.name]));
    const tasks = (src.work?.tasks || []).filter(t => t.startDate && !hidden.has(t.calendarId)).map(t => ({id: t.id, job: owners.get(cals.get(t.calendarId)?.ownerId) || cals.get(t.calendarId)?.name || '', owner: cals.get(t.calendarId)?.ownerId || '', title: t.title || 'Việc', note: t.note || '', cal: cals.get(t.calendarId)?.name || '', color: t.color || cals.get(t.calendarId)?.color || '', start: t.startDate, end: t.endDate || t.startDate}));
    const out = [];
    for (let n = num(from); n <= num(to); n++) {
      const day = ymd(n), lunar = lunarOf(day), next = () => lunarOf(ymd(n + 1)), items = src.church ? (church(+day.slice(0, 4)).get(day) || []).map(x => ({kind: 'cg', title: x.name, big: x.big, time: '', place: '', note: x.big ? 'Lễ trọng' : ''})) : [];
      for (const e of src.lich?.events || []) { const s = long(e) ? startOf(e, day) : falls(e, day, lunar, next) ? e.rep ? day : e.date : ''; if (s) items.push({kind: 'own', id: e.id, title: e.title, color: e.color, rep: e.rep, lock: !!e.lock, till: e.till, time: s === day ? e.time : '', place: e.place, note: e.note, date: long(e) ? s : e.date, end: long(e) ? ymd(num(s) + long(e)) : e.end, done: e.rep ? !!e.done?.includes(s) : !!e.done?.length, first: !e.end || day === s || day === from}); }
      for (const c of care) if (c.birth ? day > c.birth && falls({rep: 'y', date: c.birth}, day) : c.day === day) items.push({kind: 'care', title: c.title, cake: !!c.birth, ...(c.birth && {short: birthday(c.name)}), time: c.time || '', place: c.place || '', note: c.note || '', ...(c.birth && turns(c.birth, day)), href: c.href, ...(c.mark && {mark: c.mark})});
      for (const {p, died, year, at} of gio) if (died ? day > died && falls({rep: 'y', date: died}, day) : lunarHit(at[0], at[1], lunar, next)) items.push({kind: 'gio', title: 'Giỗ ' + p.name + ' (' + (died ? 'mất ' : '') + at.join('/') + ' âm)', short: [p.name, brief(p.name)].map(n => 'Giỗ ' + n + ' (' + at.join('/') + ' âm)'), ...((years => years > 0 ? {years, note: 'đã mất ' + years + ' năm'} : {note: ''})(died ? day.slice(0, 4) - died.slice(0, 4) : year && lunar.y - year)), time: '', place: '', href: 'gia-pha'});
      for (const {p, at} of births) if (day > at && falls({rep: 'y', date: at}, day)) items.push({kind: 'sn', cake: true, title: 'Sinh nhật ' + p.name, short: birthday(p.name), time: '', place: '', ...turns(at, day), href: 'gia-pha'});
      for (const {name, birth} of mates) if (day > birth && falls({rep: 'y', date: birth}, day)) items.push({kind: 'dn', cake: true, title: 'Sinh nhật ' + name, short: birthday(name), time: '', place: '', years: turns(birth, day).years, note: 'đồng nghiệp, ' + turns(birth, day).note, href: '/nhan-su'});
      items.sort((a, b) => RANK[a.kind] - RANK[b.kind] || ((a.time || '00') < (b.time || '00') ? -1 : (a.time || '00') > (b.time || '00') ? 1 : 0));
      out.push({day, lunar, holiday: src.holiday?.(day)?.name || '', items, work: tasks.filter(t => t.start <= day && t.end >= day)});
    }
    return out;
  }
  // Xếp 1 tuần thành các thanh: việc nhiều ngày là 1 thanh liền, mỗi thanh 1 hàng (lane) không đè nhau; việc riêng xếp trên việc công ty
  // -> [{x, work, from, to (0 = thứ Hai), begin, done: thanh có chứa ngày đầu / ngày cuối, lane}]
  // rows(x, b): việc này cao mấy hàng (chữ dài thì có thể cần 2, 3 hàng). jobRows: việc công ty của cùng công trình trong các ngày liền nhau gom 1 cụm (b.job = {name, from, to, lane, rows}), cụm cao ít nhất chừng này hàng để đủ chỗ ghi tên công trình
  function bars(week, rows = () => 1, jobRows = 1) {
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
    }
    const place = (b, lanes) => { const full = () => Array.from({length: b.rows}, (_, i) => lanes[b.lane + i]?.some(o => o.from <= b.to && o.to >= b.from)).some(Boolean); b.lane = 0; while (full()) b.lane++; for (let i = 0; i < b.rows; i++) (lanes[b.lane + i] ||= []).push(b); };
    for (const b of out.filter(b => !b.work).sort((a, b) => RANK[a.x.kind] - RANK[b.x.kind])) { b.rows = rows(b.x, b); place(b, lanes); }
    const jobs = [];
    for (const b of out.filter(b => b.work).sort((a, b) => a.from - b.from)) {
      let job = jobs.find(j => j.name === b.x.job && j.to >= b.from); if (!job) jobs.push(job = {name: b.x.job, from: b.from, to: b.to, bars: []});
      job.to = Math.max(job.to, b.to); job.bars.push(b); b.job = job;
    }
    for (const job of jobs) {
      const inner = []; for (const b of job.bars) { b.rows = 1; place(b, inner); }
      if (job.bars.length === 1) job.bars[0].rows = jobRows;
      job.rows = Math.max(inner.length, jobRows); place(job, lanes); for (const b of job.bars) b.lane += job.lane;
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
  // Đổi mã màu #rrggbb <-> [màu 0-360, đậm %, sáng %] theo HSB hoặc HSL; tint = pha trắng
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), hex = list => '#' + list.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
  function toHex(mode, [h, s, x]) {
    s /= 100; x /= 100;
    if (mode === 'hsl') { const f = n => { const k = (n + h / 30) % 12; return x - s * Math.min(x, 1 - x) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return hex([f(0), f(8), f(4)]); }
    const f = n => { const k = (n + h / 60) % 6; return x - x * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return hex([f(5), f(3), f(1)]);
  }
  function fromHex(mode, text) {
    const [r, g, b] = rgb(text), max = Math.max(r, g, b), d = max - Math.min(r, g, b), l = max - d / 2, h = !d ? 0 : max === r ? (g - b) / d + 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4, s = !d ? 0 : mode === 'hsl' ? d / (1 - Math.abs(2 * l - 1)) : d / max;
    return [h * 60 % 360, s * 100, (mode === 'hsl' ? l : max) * 100].map(Math.round);
  }
  const tint = (text, part) => hex(rgb(text).map(v => v + (1 - v) * part));
  // Biểu tượng chọn được cho từng loại lịch
  const ICONS = 'baby stethoscope syringe heart-pulse pill flame flower flower-2 leaf cake gift party-popper sparkles briefcase hammer hard-hat building-2 house church cross star heart bell calendar-days users tree-pine book-open moon sun music plane car'.split(' ');
  // docs/build-lucide.cjs đọc dòng này: data-lucide="baby" data-lucide="stethoscope" data-lucide="syringe" data-lucide="heart-pulse" data-lucide="pill" data-lucide="flame" data-lucide="flower" data-lucide="flower-2" data-lucide="leaf" data-lucide="cake" data-lucide="gift" data-lucide="party-popper" data-lucide="sparkles" data-lucide="briefcase" data-lucide="hammer" data-lucide="hard-hat" data-lucide="building-2" data-lucide="house" data-lucide="church" data-lucide="cross" data-lucide="star" data-lucide="heart" data-lucide="bell" data-lucide="calendar-days" data-lucide="users" data-lucide="tree-pine" data-lucide="book-open" data-lucide="moon" data-lucide="sun" data-lucide="music" data-lucide="plane" data-lucide="car"
  const api = {collect, church, weekNo, bars, falls, long, startOf, slots, mins, toHex, fromHex, tint, ICONS};
  if (node) module.exports = api; else window.GDHomeLich = api;
})();
