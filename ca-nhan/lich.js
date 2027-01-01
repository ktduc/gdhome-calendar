// Màn hình Lịch cá nhân; gộp các nguồn ở lich-tinh.js. Lịch công việc chỉ xem; bật Kéo công việc thì dời được ngày, lưu thẳng vào lịch chung
(() => {
  const {collect, weekNo, bars, long, startOf, slots, mins, toHex, fromHex, tint, ICONS} = window.GDHomeLich, {num, ymd} = window.GDHomeNuoiCon, {canChi} = window.GDHomeGiaPha, kho = window.GDHomePrivate, {send, also} = kho, esc = GDHomeShell.escape;
  const $ = id => document.getElementById('lc-' + id), root = document.querySelector('.lc'), box = $('dialog'), SHOW = {care: 'Khám, tiêm', gio: 'Giỗ', sn: 'Sinh nhật', dn: 'Sinh nhật đồng nghiệp', work: 'Lịch công việc', cg: 'Lễ Công giáo'}, FIX = {w: 'Hằng tuần', m: 'Hằng tháng', y: 'Hằng năm'}, DOT = {cg: 'var(--red)', care: 'var(--kt-care)', gio: 'var(--kt-gio)', sn: 'var(--kt-sn)', dn: 'var(--kt-dn)', work: 'var(--mute)'}, REP = {'': 'Không lặp', w: 'Hằng tuần', m: 'Hằng tháng', y: 'Hằng năm, ngày dương', l: 'Hằng năm, ngày âm'};
  const day = () => new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'}), vn = d => d.split('-').reverse().join('/'), week = d => ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][(num(d) + 4) % 7];
  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => (b % 36).toString(36)).join(''), icon = name => '<i data-lucide="' + name + '"></i>', dot = c => /^#[0-9a-f]{3,8}$/i.test(c) ? ' style="--dot:' + c + '"' : '';
  const KEY = 'ktd-lich-an', KEY_DRAG = 'ktd-lich-keo', KEY_MODE = 'ktd-lich-xem', KEY_FULL = 'ktd-lich-trai';   // nguồn đang ẩn, kiểu kéo đã đổi khác mặc định (span, move mặc định bật, work mặc định tắt), kiểu xem: nhớ theo từng máy
  const MODE = {m: 'Tháng', w: 'Tuần', 3: '3 ngày', d: 'Ngày'}, hm = n => n >= 1440 ? '23:59' : String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'), hours = x => x.time + (x.till ? ' – ' + x.till : '');
  // Ký hiệu trước tên việc: ngôi sao = hằng năm, vòng lặp = hằng tuần, hằng tháng, ổ khoá = đang khoá, em bé = lịch của bé
  const fixed = x => x.rep === 'l' ? 'y' : x.rep, sign = {w: icon('repeat'), m: icon('repeat'), y: icon('star')}, mark = x => (SHOW[x.kind] ? icon(pic(x.kind)) : '') + (sign[fixed(x)] || '') + (x.lock ? icon('lock') : '') + (memo(x) ? icon('sticky-note') : '');
  // Ghi chú bổ sung của việc riêng, lịch khám, việc công ty: có biểu tượng tờ giấy (data-lucide="sticky-note"), rê chuột thì hiện ô nổi thay cho title
  const memo = x => ['gio', 'sn', 'dn', 'cg'].includes(x.kind) ? '' : x.note || '', hint = (x, name) => memo(x) ? ' data-note="' + esc(memo(x)) + '" data-name="' + esc(name) + '"' : ' title="' + esc(name) + '"';
  const url = x => (x.href[0] === '/' ? '' : '/ktd/') + x.href;   // trang chứa việc này
  const ICON = {care: 'baby', gio: 'flame', sn: 'cake', dn: 'gift', work: 'briefcase', cg: 'church'}, pic = k => kho.data.icons[k] || ICON[k];
  const hue = k => kho.data.tones[k] || '', inkOn = c => getContrastTextColor(c, .55);   // màu anh tự chọn cho 1 nguồn, '' = màu gốc
  const tone = i => COLOR_PALETTES[kho.data.palette][i], swatches = html => COLOR_PALETTES[kho.data.palette].map((c, i) => html(i, 'style="--dot:' + c + '" aria-label="Màu ' + (i + 1) + '"')).join('');
  const g = $('grid'), monday = n => n - (n + 3) % 7, MAX = 44;   // giữ tối đa 44 tuần trong trang, cuộn tới gần mép thì nối thêm 8 tuần
  let full = localStorage.getItem(KEY_FULL) === '1', mode = MODE[localStorage.getItem(KEY_MODE)] ? localStorage.getItem(KEY_MODE) : 'm', today = day(), opened = new Set(), hit = '', hitOff = 0, pick = today, base = num(today), only = false, from = monday(num(today)) - 56, weeks = 28, drag = null, dropped = false, off = new Set((localStorage.getItem(KEY_DRAG) || '').split(',')), can = k => off.has(k) === (k === 'work'), work = null, workError = '', hide = new Set((localStorage.getItem(KEY) || '').split(',').filter(k => SHOW[k] || FIX[k]));   // base = ngày đầu khi xem 3 ngày
  const src = () => ({lich: kho.data, mebau: also['me-bau'], nuoicon: also['nuoi-con'], giapha: also['gia-pha'], nhansu: also['nhan-su'], work: only || hide.has('work') ? null : work, holiday: window.getVnHolidayInfo, church: !hide.has('cg')});
  const days = (from, to) => collect(src(), from, to).map(d => ({...d, items: d.items.filter(x => x.kind === 'own' ? !(x.rep ? hide.has(fixed(x)) : only) : !only && !hide.has(x.kind))}));
  const red = d => d.holiday || week(d.day) === 'Chủ nhật' || d.items.some(x => x.kind === 'cg' && x.big), feast = d => d.items.filter(x => x.kind === 'cg').map(x => ', ' + x.title).join('');
  const lunar = l => l.d + '/' + l.m + (l.leap ? ' nhuận' : '');

  const once = d => d.items.filter(x => x.first !== false).map(x => x.end ? {...x, title: x.title + ', đến ' + vn(x.end).slice(0, 5)} : x);   // việc nhiều ngày chỉ kể ngày đầu
  // Ô tick xong: trong thanh việc là <i>, ở cột bên và menu là nút; việc lặp thì tick riêng từng lần
  const tick = (x, day, tag = 'i') => '<' + tag + ' data-tick="' + day + '" data-id="' + x.id + '"' + (tag === 'i' ? '' : ' type="button" role="checkbox" aria-checked="' + x.done + '" aria-label="Đã xong: ' + esc(x.title) + '"') + ' title="' + (x.done ? 'Bỏ đánh dấu xong' : 'Đánh dấu xong') + '"></' + tag + '>';
  // Chữ trên thanh luôn ghi đủ, không cắt "…": chữ hẹp ngang, dài thì bóp ngang thêm (còn ít nhất LEAST) cho vừa 1 dòng, vẫn không vừa mới xuống dòng
  const pen = document.createElement('canvas').getContext('2d'), widths = new Map(), LEAST = .74, FONT = '600 12.5px "Roboto Condensed","Arial Narrow",sans-serif', wide = text => { if (!widths.has(text)) { pen.font = FONT; widths.set(text, pen.measureText(text).width + 2); } return widths.get(text); };
  document.fonts.load(FONT, 'AĂỄ').then(() => { widths.clear(); render(); }, () => {});
  const tall = cell => (x, b) => {
    const full = (x.time && x.kind === 'own' ? x.time + ' ' : '') + x.title, list = x.short || [full], brief = list.at(-1); b.text = brief; b.k = 1; if (cell <= 60) return 1;
    const own = x.kind === 'own', slim = !own && (x.kind !== 'care' || x.cake) || x.rep && !x.end, signs = (own ? 18 : 17) + (own && x.rep ? 17 : 0) + (x.lock ? 17 : 0) + (memo(x) ? 17 : 0), has = cell * (b.to - b.from + (slim ? .75 : 1)) - 18, need = t => wide(t) + signs, one = t => need(t) * LEAST <= has, rows = t => Math.min(4, Math.max(2, Math.ceil(need(t) * .86 * 1.15 / has)));
    // ưu tiên đủ họ tên: 1 dòng, rồi 2, 3 dòng (giỗ luôn cố giữ 1 dòng); không đủ chỗ mới viết tắt
    const roomy = list.find(t => t !== brief && one(t)); b.text = roomy || (x.kind !== 'gio' && list.length > 1 && rows(list.at(-2)) <= 3 ? list.at(-2) : brief);
    if (one(b.text)) { b.k = Math.min(1, has / need(b.text)); return 1; }
    b.k = .86; return rows(b.text);
  };
  const lay = (list, cell) => bars(list, tall(cell), cell > 60 ? 2 : 1).map(b => { const day = list[b.from].day, n = b.to - b.from + 1; return {...b, day, past: Math.max(0, Math.min(n, num(today) - num(day))) / n}; });   // past = phần thanh nằm ở ngày đã qua
  // Nguồn của 1 mục, cho menu chuột phải; mark = mũi tiêm, lần khám tích xong được ngay từ lịch
  const from1 = x => ' data-kind="' + x.kind + '"' + (x.mark ? ' data-care="' + esc(x.mark) + '"' : '');
  function row(x) {
    const c = x.kind === 'own' ? tone(x.color) : hue(x.kind), inner = mark(x) + (x.time ? '<b>' + hours(x) + '</b> ' : '') + '<b>' + esc(x.title) + '</b>' + (x.place || x.note ? '<small>' + esc([x.place, x.note].filter(Boolean).join('. ')) + '</small>' : '');
    const past = pick < today ? ' is-past' : '';
    return '<li' + (x.kind === 'own' ? ' class="is-own' + (x.done ? ' is-done' : '') + '">' + tick(x, pick, 'button') + '<button type="button" class="lc-row' + past + '"' + dot(c) + ' data-edit="' + x.id + '">' + inner + '</button>' : x.kind === 'cg' ? '><div class="lc-row is-cg' + (x.big && !c ? ' is-big' : '') + past + '"' + from1(x) + dot(c) + '>' + inner + '</div>' : '><a class="lc-row is-' + x.kind + past + '"' + from1(x) + dot(c) + ' href="' + url(x) + '">' + inner + '</a>') + '</li>';
  }
  function barHtml(b) {
    const x = b.x, own = x.kind === 'own', name = b.work && x.job ? x.job + ': ' + x.title : (x.time ? x.time + ' ' : '') + x.title, rep = own && x.rep, c = own ? tone(x.color) : b.work ? hue('work') || x.color : hue(x.kind), at = ' style="grid-area:' + (b.lane + 1) + '/' + (b.from + 1) + '/auto/' + (b.to + 2) + (b.rows > 1 ? ';grid-row-end:span ' + b.rows : '') + (dot(c) ? ';--dot:' + c + (b.work || (x.kind === 'cg' && !x.big) ? '' : ';color:' + inkOn(c)) : '') + (b.past ? ';--past:' + b.past : '') + (b.k < 1 ? ';--k:' + b.k.toFixed(3) : '') + '"', cls = 'lc-ev' + (b.rows > 1 ? ' is-tall' : '') + (b.work && b.job.from === b.from ? ' is-lead' : '') + (b.past ? ' is-past' : '') + (x.done ? ' is-done' : '') + (hit && String(x.id) === hit ? ' is-hit' : '') + ' is-' + (b.work ? 'work' : x.kind) + (x.big ? ' is-big' : '') + (x.cake ? ' is-cake' : '') + (x.kind === 'cg' && c ? ' is-hue' : '') + (rep && !x.end ? ' is-fix' : '') + (x.lock ? ' is-lock' : '') + (b.begin ? '' : ' is-cont') + (b.done ? '' : ' is-more');
    return own ? '<button type="button" tabindex="-1" class="' + cls + '"' + at + ' data-edit="' + x.id + '"' + hint(x, name) + '>' + (b.begin && !rep ? '<i data-edge="start"></i>' : '') + '<span class="lc-fit">' + tick(x, b.day) + mark(x) + esc(b.text) + '</span>' + (b.done && !rep ? '<i data-edge="end"></i>' : '') + '</button>' : '<span class="' + cls + '"' + at + hint(x, name) + (b.work ? ' data-kind="work"' : from1(x)) + (x.kind === 'cg' ? '' : ' data-href="' + (b.work ? '/" data-task="' + esc(x.id) : url(x)) + '"') + '>' + (b.work ? (b.begin ? '<i data-edge="start"></i>' : '') + mark(x) + esc(x.title) + (b.done ? '<i data-edge="end"></i>' : '') : '<span class="lc-fit">' + mark(x) + esc(b.text).replace(' âm)', '&nbsp;âm)') + '</span>') + '</span>' +
      (x.years ? '<span class="lc-years is-' + x.kind + '" style="grid-area:' + (b.lane + 1) + '/' + (b.from + 1) + '/span ' + b.rows + '/auto">' + x.years + (x.cake ? ' tuổi' : ' năm') + '</span>' : '');
  }
  // Cụm việc công ty cùng công trình: nền nhạt chung, tên công trình quay dọc ở mép trái. limit = số hàng đang hiện của tuần
  const jobsHtml = (list, limit = 99) => [...new Set(list.map(b => b.job).filter(Boolean))].map(j => '<span class="lc-job" style="grid-area:' + (j.lane + 1) + '/' + (j.from + 1) + '/span ' + Math.min(j.rows, limit - j.lane) + '/' + (j.to + 2) + '"><b>' + esc(j.name) + '</b></span>').join('');
  // Tên tháng cỡ lớn phủ lên trên cả các thanh việc, rất mờ, không cản chuột; mọi tháng cùng 1 cỡ chữ (vừa SEPTEMBER)
  const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  const bigMonth = list => { const i = list.findIndex(d => d.day.slice(8) === '01'); if (i < 0) return ''; const m = +list[i].day.slice(5, 7), name = MONTHS[m - 1]; return '<svg class="lc-big" style="--i:' + i + '" viewBox="0 -14 200 168" aria-hidden="true"><text x="100" y="23">' + name + '</text><text class="is-no" x="100" y="135">' + m + '</text>' + (m === 1 ? '<text class="is-year" transform="translate(32 70) rotate(-90)">' + list[i].day.slice(0, 4) + '</text>' : '') + '</svg>'; };   // chữ cách số 20, cả khối nằm giữa ô; tháng 1 ghi thêm năm quay dọc bên trái
  function weekHtml(list, room, cell) {
    const now = list.some(d => d.day === today), all = lay(list, cell), lanes = all.reduce((n, b) => Math.max(n, b.lane + b.rows), 0), open1 = full || opened.has(num(list[0].day)), limit = now || open1 || lanes <= room ? lanes : room - 1, more = [0, 0, 0, 0, 0, 0, 0];   // tuần này và tuần vừa thả việc vào hiện đủ việc
    for (const b of all) if (b.lane + b.rows > limit) for (let i = b.from; i <= b.to; i++) more[i]++;
    const cells = list.map(d => {
      const first = d.day.slice(8) === '01', cake = d.items.some(x => x.cake), label = week(d.day) + ' ' + vn(d.day) + ', âm lịch ' + lunar(d.lunar) + (d.holiday ? ', ' + d.holiday : '') + (cake ? ', có sinh nhật' : '') + feast(d) + (d.items.some(x => x.kind !== 'cg') ? ', ' + d.items.filter(x => x.kind !== 'cg').length + ' việc riêng' : '') + (d.work.length ? ', ' + d.work.length + ' việc công ty' : '');
      return '<button type="button" class="lc-cell' + (+d.day.slice(5, 7) % 2 ? '' : ' is-alt') + (first ? ' is-one' : '') + (d.day === today ? ' is-today' : '') + (red(d) ? ' is-red' : '') + '" data-day="' + d.day + '" aria-pressed="' + (d.day === pick) + '" aria-label="' + esc(label) + '"><span class="lc-num"><b>' + +d.day.slice(8) + (first ? '/' + +d.day.slice(5, 7) : '') + '</b><small' + (d.lunar.d === 1 ? ' class="is-first"' : '') + '>' + (d.lunar.d === 1 || first ? lunar(d.lunar) : d.lunar.d) + '</small>' + (cake ? '<i data-lucide="cake"></i>' : '') + (d.holiday ? '<em>' + esc(d.holiday) + '</em>' : '') + '</span>' + '</button>';
    }).join('');
    const seen = all.filter(b => b.lane + b.rows <= limit), line = jobsHtml(seen, limit) + seen.map(barHtml).join('') + more.map((n, i) => n ? '<span class="lc-more" style="grid-area:' + (limit + 1) + '/' + (i + 1) + '">+' + n + ' việc nữa</span>' : '').join('');
    return '<div class="lc-w' + (now ? ' is-now' : open1 ? ' is-open' : '') + '" data-week="' + num(list[0].day) + '"><span class="lc-wk" title="Tuần ' + weekNo(list[0].day) + ' trong năm">' + weekNo(list[0].day) + '</span><div class="lc-days">' + cells + '</div><div class="lc-bars">' + line + '</div>' + bigMonth(list) + '</div>';
  }
  const rowAt = y => [...g.children].find(r => r.offsetTop + r.offsetHeight > y) || g.lastElementChild, rowOf = n => g.querySelector('[data-week="' + monday(n) + '"]');
  // Vẽ lại các tuần đang giữ, tuần trên cùng đang nhìn đứng yên tại chỗ
  function grid() {
    if (mode !== 'm') return times();
    const phone = matchMedia('(max-width:860px)').matches, top = g.firstElementChild && rowAt(g.scrollTop), keep = top && {n: +top.dataset.week, shift: g.scrollTop - top.offsetTop};
    const height = phone ? 66 : Math.max(112, Math.floor(g.clientHeight / 5)), room = Math.max(1, Math.floor((height - (phone ? 40 : 34)) / (phone ? 8 : 22))), list = days(ymd(from), ymd(from + weeks * 7 - 1));
    g.style.setProperty('--row', height + 'px');
    g.innerHTML = Array.from({length: weeks}, (_, i) => weekHtml(list.slice(i * 7, i * 7 + 7), room, phone ? 0 : (g.clientWidth - 40) / 7)).join('');
    const at = [...g.children].map(r => r.offsetTop % 14); [...g.children].forEach((r, i) => r.style.setProperty('--sun', -at[i] + 'px'));   // gạch chéo Chủ nhật nối liền từ tuần này sang tuần sau
    const row = keep && rowOf(keep.n); if (row) g.scrollTop = row.offsetTop + keep.shift;
    if (drag?.on) paint();
  }
  // Tên tháng theo phần đang nhìn; gần mép thì nối thêm tuần, dài quá thì bỏ bớt đầu kia
  function scrolled() {
    if (mode !== 'm') return;
    const near = 3 * g.firstElementChild.offsetHeight;
    if (g.scrollTop < near) { from -= 56; weeks = Math.min(MAX, weeks + 8); grid(); }
    else if (g.scrollTop + g.clientHeight > g.scrollHeight - near) { const cut = Math.max(0, weeks + 8 - MAX); from += cut * 7; weeks += 8 - cut; grid(); }
    const text = shown(), title = 'Tháng ' + +text.slice(5) + ', ' + text.slice(0, 4); if ($('title').textContent !== title) $('title').textContent = title;
  }
  let aim = null;   // tháng vừa bấm tới bằng Tháng trước / sau: tuần đầu cao (hiện đủ việc) thì tính theo chỗ đang nhìn dễ ra sai tháng
  const shown = () => aim && Math.abs(g.scrollTop - aim.top) < 2 ? aim.m : ymd(+rowAt(g.scrollTop + g.clientHeight * .3).dataset.week + 3).slice(0, 7);
  function show(to, top, name) {
    if (mode !== 'm') return times();   // Tuần, Ngày: luôn theo ngày đang chọn
    const n = monday(num(to)); aim = null;
    if (n < from + 28 || n > from + weeks * 7 - 70) { from = n - 56; weeks = 28; grid(); }
    const r = rowOf(n);
    if (top || r.offsetTop < g.scrollTop) g.scrollTop = r.offsetTop; else if (r.offsetTop + r.offsetHeight > g.scrollTop + g.clientHeight) g.scrollTop = Math.min(r.offsetTop, r.offsetTop + r.offsetHeight - g.clientHeight);
    scrolled(); if (name) { aim = {m: to.slice(0, 7), top: g.scrollTop}; scrolled(); }
  }
  // Kiểu xem Tuần, 3 ngày, Ngày: việc cả ngày nằm trên, việc có giờ nằm theo cột giờ
  const span = () => ({w: 7, 3: 3})[mode] || 1, first = () => mode === 'w' ? monday(num(pick)) : mode === '3' ? base : num(pick), H = 48, nowMin = () => mins(new Date().toLocaleTimeString('en-GB', {timeZone: 'Asia/Ho_Chi_Minh'}).slice(0, 5));
  function times() {
    if (num(pick) < base || num(pick) > base + 2) base = num(pick);
    const n = span(), at = first(), list = days(ymd(at), ymd(at + n - 1)), end = ymd(at + n - 1), short = d => +d.slice(8) + '/' + +d.slice(5, 7);
    $('time').style.setProperty('--n', n); $('time').classList.toggle('is-week', n === 7); $('time').classList.toggle('is-three', n === 3);
    $('title').textContent = n > 1 ? short(ymd(at)) + ' – ' + short(end) + '/' + end.slice(0, 4) : vn(pick);
    $('wk').textContent = 'Tuần ' + weekNo(ymd(at));
    $('heads').innerHTML = list.map(d => '<button type="button" class="lc-head' + (d.day === today ? ' is-today' : '') + (red(d) ? ' is-red' : '') + '" data-day="' + d.day + '" aria-pressed="' + (d.day === pick) + '" aria-label="' + esc(week(d.day) + ' ' + vn(d.day) + ', âm lịch ' + lunar(d.lunar) + (d.holiday ? ', ' + d.holiday : '') + feast(d)) + '"><span>' + ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][(num(d.day) + 4) % 7] + '</span><b>' + +d.day.slice(8) + '</b><small>' + lunar(d.lunar) + '</small>' + (d.items.some(x => x.cake) ? '<i data-lucide="cake"></i>' : '') + (d.holiday ? '<em>' + esc(d.holiday) + '</em>' : '') + '</button>').join('');
    const all = lay(list.map(d => ({...d, items: d.items.filter(x => !x.time || x.end)})), $('all').clientWidth / n); $('all').innerHTML = '<div class="lc-bars">' + jobsHtml(all) + all.map(barHtml).join('') + '</div>';
    $('cols').innerHTML = list.map(d => '<div class="lc-col' + (d.day === today ? ' is-today' : '') + (week(d.day) === 'Chủ nhật' ? ' is-sun' : '') + '" data-day="' + d.day + '">' + slots(d.items).map(s => slotHtml(s, d.day)).join('') + (d.day === today ? '<div class="lc-now" style="top:' + nowMin() * H / 60 + 'px"></div>' : '') + '</div>').join('');
  }
  function slotHtml({x, from, to, col, cols}, day) {
    const own = x.kind === 'own', c = own ? tone(x.color) : hue(x.kind), slim = x.rep && !(mode === 'w' && innerWidth <= 860), tall = (to - from) * H / 60, low = tall < 38, time = '<small>' + (low ? x.time : hours(x)) + '</small>', name = esc(x.title);
    const at = ' style="top:' + from * H / 60 + 'px;height:' + Math.max(20, tall) + 'px;left:' + (col + (slim ? .125 : 0)) / cols * 100 + '%;width:calc(' + (slim ? 75 : 100) / cols + '% - 3px)' + (dot(c) ? ';--dot:' + c + ';color:' + inkOn(c) : '') + '"' + hint(x, hours(x) + ' ' + x.title + (x.place ? ', ' + x.place : '')), cls = 'lc-ev lc-slot is-' + x.kind + (x.rep ? ' is-fix' : '') + (x.lock ? ' is-lock' : '') + (low ? ' is-low' : '') + (day < today ? ' is-past' : '') + (x.done ? ' is-done' : '');
    const inner = '<b>' + (own ? tick(x, day) : '') + mark(x) + name + '</b>' + time;
    return own ? '<button type="button" tabindex="-1" class="' + cls + '"' + at + ' data-edit="' + x.id + '"><i data-edge="start"></i>' + inner + '<i data-edge="end"></i></button>' : '<span class="' + cls + '"' + at + from1(x) + ' data-href="' + url(x) + '">' + inner + '</span>';
  }
  setInterval(() => { const line = root.querySelector('.lc-now'); if (line) line.style.top = nowMin() * H / 60 + 'px'; }, 60e3);
  // Đổi kiểu xem; vào Tuần, Ngày thì cuộn sẵn tới 7 giờ, hoặc giờ sớm nhất có việc
  function look(to) {
    if (to === '3') { base = num(today); if (num(pick) < base || num(pick) > base + 2) pick = today; }
    mode = to; localStorage.setItem(KEY_MODE, mode); const month = mode === 'm';
    root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    for (const [n, name] of [[-1, 'trước'], [1, 'sau']]) { const b = root.querySelector('.lc-bar [data-go="' + n + '"]'); b.title = MODE[mode] + ' ' + name; b.setAttribute('aria-label', b.title); }
    g.hidden = root.querySelector('.lc-week').hidden = !month; $('time').hidden = month; if (!month) g.innerHTML = '';
    render(); if (month) return show(pick, true);
    $('hours').scrollTop = Math.min(420, ...[...root.querySelectorAll('.lc-slot')].map(s => s.offsetTop / H * 60)) * H / 60 - 14;
  }
  // Phím tắt M, W, 3, D; tính theo vị trí phím nên bộ gõ tiếng Việt không ảnh hưởng. Đang gõ chữ hoặc đang mở bảng thì thôi
  addEventListener('keydown', event => {
    const to = {KeyM: 'm', KeyW: 'w', Digit3: '3', Numpad3: '3', KeyD: 'd'}[event.code];
    if (!to || to === mode || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.repeat || drag || hold || document.querySelector('dialog[open]') || event.target.closest?.('input:not([type=checkbox]),textarea,select,[contenteditable]')) return;
    unmenu(); look(to);
  });
  const jobUrl = t => '/' + (t.owner ? '?project=' + encodeURIComponent(t.owner) : '');
  function side() {
    const [d] = days(pick, pick), wait = num(pick) - num(today);
    $('day').innerHTML = '<div class="lc-date">' + week(pick) + ', ' + vn(pick) + '</div><p class="kt-mute">Âm lịch ' + lunar(d.lunar) + ' năm ' + canChi(d.lunar.y) + (wait ? ', ' + (wait > 0 ? 'còn ' + wait + ' ngày' : Math.abs(wait) + ' ngày trước') : ', hôm nay') + (d.holiday ? '. ' + esc(d.holiday) : '') + '</p>' +
      '<ul class="lc-list">' + (d.items.map(row).join('') || '<li><p class="kt-mute lc-row" style="--dot:transparent">Chưa có việc riêng.</p></li>') + '</ul><button type="button" class="kt-chip" data-new>' + icon('plus') + 'Thêm vào ngày này</button>' +
      (only || hide.has('work') ? '' : '<h3>Lịch công việc' + (d.work.length ? ' (' + d.work.length + ')' : '') + '</h3>' + (workError ? '<p class="kt-mute">Chưa lấy được lịch công việc: ' + esc(workError) + '</p>' : '<ul class="lc-list">' + ([...d.work].sort((a, b) => a.job.localeCompare(b.job, 'vi')).map((t, i, l) => (t.job && t.job !== l[i - 1]?.job ? '<li class="lc-jobname"><a href="' + jobUrl(t) + '" target="_blank" rel="noopener" title="Mở lịch công trình này ở tab mới">' + esc(t.job) + icon('external-link') + '</a></li>' : '') + '<li><a class="lc-row' + (pick < today ? ' is-past' : '') + '" data-kind="work" href="' + jobUrl(t) + '" target="_blank" rel="noopener" data-task="' + esc(t.id) + '"' + hint(t, t.title) + dot(hue('work') || t.color) + '>' + mark(t) + esc(t.title) + '<small>' + esc([t.cal === t.job ? '' : t.cal, t.start === t.end ? '' : vn(t.start).slice(0, 5) + ' đến ' + vn(t.end).slice(0, 5)].filter(Boolean).join(', ')) + '</small></a></li>').join('') || '<li><p class="kt-mute lc-row" style="--dot:transparent">' + (work ? 'Không có việc công ty.' : 'Đang tải…') + '</p></li>') + '</ul>'));
    $('soon').innerHTML = days(ymd(num(today) + 1), ymd(num(today) + 30)).map(x => ({...x, items: once(x)})).filter(x => x.items.length).slice(0, 12).map(x => '<li><time>' + vn(x.day).slice(0, 5) + '<small>còn ' + (num(x.day) - num(today)) + ' ngày</small></time><div>' + x.items.map(i => '<div class="kt-ev is-' + i.kind + (i.done ? ' is-done' : '') + '" data-on="' + x.day + '"' + (i.kind === 'own' ? ' data-own="' + i.id + '"' : from1(i) + (i.href ? ' data-href="' + url(i) + '"' : '')) + dot(i.kind === 'own' ? tone(i.color) : hue(i.kind)) + (memo(i) ? hint(i, i.title) : '') + '><span>' + mark(i) + (i.time ? i.time + ' ' : '') + esc(i.title) + '</span></div>').join('') + '</div></li>').join('') || '<li class="kt-mute" style="display:block">Chưa có gì.</li>';
  }
  function render() {
    $('palette').value = kho.data.palette; $('strip').innerHTML = COLOR_PALETTES[kho.data.palette].map(c => '<i style="background:' + c + '"></i>').join('');
    for (const k in SHOW) document.querySelector('.lc-src[data-src=' + k + ']').style.setProperty('--dot', hue(k) || DOT[k]), document.querySelector('.lc-src[data-src=' + k + '] em').innerHTML = icon(pic(k));
    for (const k in FIX) document.querySelector('.lc-src[data-src=' + k + '] small').textContent = kho.data.events.filter(e => fixed(e) === k).length;
    if (box.open && box.querySelector('.lc-fixed')) list();
    const focus = root.contains(document.activeElement) && document.activeElement.dataset.day;
    grid(); side(); GDHomeShell.icons();
    if (focus) root.querySelector('.lc-month [data-day="' + pick + '"]')?.focus({preventScroll: true});
  }
  const srcRow = (k, name, more = '') => '<div class="lc-src" data-src="' + k + '"><label class="kt-inline"><input type="checkbox" data-show="' + k + '"' + (hide.has(k) ? '' : ' checked') + '>' + name + '</label>' + more + '</div>';
  $('show').innerHTML = Object.entries(SHOW).map(([k, name]) => srcRow(k, '<em></em>' + name, '<button type="button" class="lc-hue" data-hue="' + k + '" aria-label="Đổi màu: ' + name + '" title="Đổi màu, biểu tượng"></button>')).join('');
  $('fix').innerHTML = Object.entries(FIX).map(([k, name]) => srcRow(k, sign[k] + name, '<small></small>')).join('');
  $('palette').innerHTML = paletteOptions();
  root.ownerDocument.querySelector('[data-full]').setAttribute('aria-pressed', full);
  $('palette').addEventListener('change', event => { const palette = event.target.value; kho.data.palette = palette; render(); send({palette}); });
  async function loadWork() {
    if (hide.has('work') || work) return;
    try { const r = await GDHomeShell.api('/api/schedule'); work = r.data || {tasks: [], calendars: []}; window.AppState = {daysOffConfig: work.daysOffConfig}; workError = ''; } catch (error) { workError = error.message; }
    render();
  }
  // Việc vừa thả phải nhìn thấy ngay: mở đủ các tuần có việc đó, không gom vào "+n việc nữa", viền sáng lên 2 giây
  function reveal(id, start, end) {
    for (let n = monday(num(start)), i = 0; n <= num(end) && i < 8; n += 7, i++) opened.add(n);
    hit = String(id); clearTimeout(hitOff); hitOff = setTimeout(() => { hit = ''; root.querySelectorAll('.is-hit').forEach(b => b.classList.remove('is-hit')); }, 2000);
    render(); (mode === 'm' ? rowOf(num(start)) : $('all'))?.querySelector('.is-hit')?.scrollIntoView({block: 'nearest'});
  }
  // Dời ngày 1 việc công ty: lấy bản mới nhất rồi mới ghi, việc đó vừa bị sửa ở nơi khác thì thôi. Giữ đủ số ngày làm việc như Lịch công việc (scheduler.js)
  const lasts = (t, to) => { const n = t.startDate < t.endDate && t.skipSundays !== false ? countWorkingDays(t.startDate, t.endDate) : 0; return n ? computeEndDateByWorkingDays(to, n) : ymd(num(t.endDate || t.startDate) + num(to) - num(t.startDate)); };
  async function moveTask(id, [start, end], [was, till]) {
    const find = list => (list || []).find(t => String(t.id) === id), here = find(work?.tasks); let fresh = false; if (here) { Object.assign(here, {startDate: start, endDate: end}); reveal(id, start, end); }
    for (let i = 0; ; i++) try {
      const r = await GDHomeShell.api('/api/schedule'), t = find(r.data.tasks); work = r.data;
      if (!t || t.startDate !== was || (t.endDate || was) !== till) { fresh = true; throw new Error('Việc này vừa được sửa ở nơi khác, em đã lấy bản mới. Anh kéo lại giúp em.'); }
      Object.assign(t, {startDate: start, endDate: end}); await GDHomeShell.api('/api/schedule', {method: 'POST', body: {tasks: r.data.tasks, _baseVersion: r.version || 0}});
      return () => moveTask(id, [was, till], [start, end]);
    } catch (error) {
      if (error.status === 409 && i < 2) continue;
      const t = !fresh && find(work?.tasks); if (t) Object.assign(t, {startDate: was, endDate: till});
      GDHomeShell.toast('Chưa dời được: ' + error.message); render(); return null;
    }
  }
  async function shiftTask(e, date, end = lasts(e.task, date)) {
    if (date === e.date && end === e.end) return;
    choose(date);
    if (await kho.did(() => moveTask(e.id, [date, end], [e.date, e.end]))) GDHomeShell.toast(e.title + ': ' + vn(date) + (end > date ? ' đến ' + vn(end) : '') + ', đã lưu vào Lịch công việc.');
  }
  // Việc công ty đang cầm: chỉ khi bật Kéo công việc
  const task = target => { const id = can('work') && target.closest('[data-task]')?.dataset.task, t = id && work?.tasks.find(t => String(t.id) === id); return t && {id, task: t, title: t.title || 'Việc', date: t.startDate, end: t.endDate || t.startDate, color: t.color}; };
  function choose(to) { pick = to; if (document.activeElement !== $('jump')) $('jump').value = to; root.querySelectorAll('.lc-month [aria-pressed]').forEach(c => c.setAttribute('aria-pressed', c.dataset.day === pick)); side(); GDHomeShell.icons(); }
  function go(to, top) { if (top) base = num(to); choose(to); show(to, top); }
  // Mẫu ghi chú: bấm tên mẫu là chèn vào ô ghi chú, x là xoá mẫu
  const tpls = () => kho.data.notes.map(n => '<span><button type="button" class="kt-chip" data-tpl="' + n.id + '" title="' + esc(n.t) + '">' + esc(n.t.split('\n')[0]) + '</button><button type="button" class="kt-chip" data-untpl="' + n.id + '" aria-label="Xoá mẫu ' + esc(n.t.split('\n')[0]) + '" title="Xoá mẫu này">' + icon('x') + '</button></span>').join('') + '<button type="button" class="kt-chip" data-savetpl title="Lưu chữ đang có trong ô Ghi chú thành mẫu, lần sau chỉ cần bấm chọn">' + icon('plus') + 'Thêm ghi chú này vào mẫu</button>';
  async function saveTpl(note) { if (await send({note})) { const at = box.querySelector('.lc-tpl'); if (at) at.innerHTML = tpls(); GDHomeShell.toast(note.del ? 'Đã xoá mẫu. Đóng bảng rồi bấm Hoàn tác nếu xoá nhầm.' : 'Đã lưu mẫu ghi chú.'); } }
  const fresh = () => ((kho.data.events.at(-1)?.color ?? -1) + 1) % 20;   // màu kế tiếp cho việc mới
  // e = việc đang có để sửa; fill = điền sẵn cho việc mới
  function open(e, fill = {}) {
    const back = box.open;   // mở từ bảng quản lý thì đóng lại về bảng đó
    const v = e || {id: uid(), title: '', date: pick, end: '', time: '', till: '', rep: '', place: '', note: '', color: fresh(), ...fill}, input = (name, label, more) => '<label>' + label + '<input name="' + name + '" value="' + esc(v[name]) + '" ' + more + '></label>';
    box.innerHTML = '<form data-id="' + v.id + '"' + (back ? ' data-back' : '') + '><h2 id="lc-dialog-name">' + (e?.lock ? 'Việc đang khoá' : e ? 'Sửa việc' : 'Thêm việc') + '</h2>' + input('title', 'Nội dung', 'required maxlength="200" autocomplete="off"') + '<div class="kt-row">' + input('date', 'Ngày', 'type="date" required') + input('end', 'Đến ngày, nếu nhiều ngày', 'type="date"') + '</div><p class="kt-mute lc-moon" aria-live="polite"></p><div class="kt-row lc-hm">' + input('time', 'Giờ, bỏ trống là cả ngày', 'type="time"') + input('till', 'Đến giờ', 'type="time"') + (e?.lock ? '' : '<button type="button" class="kt-del" data-notime aria-label="Xoá giờ bắt đầu và kết thúc" title="Xoá cả 2 giờ, thành việc cả ngày"><i data-lucide="x"></i></button>') + '</div><div class="kt-row"><label>Lặp lại<select name="rep">' + Object.entries(REP).map(([k, n]) => '<option value="' + k + '"' + (k === v.rep ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>' +
      input('place', 'Nơi', 'maxlength="200"') + '</div>' + '<div class="lc-note"><label>Ghi chú<textarea name="note" rows="4" maxlength="2000" placeholder=" ">' + esc(v.note) + '</textarea></label>' + (e?.lock ? '' : '<button type="button" class="kt-del" data-clear aria-label="Xoá hết ghi chú" title="Xoá hết ghi chú"><i data-lucide="x"></i></button>') + '</div>' + (e?.lock ? '' : '<div class="lc-tpl" role="group" aria-label="Mẫu ghi chú">' + tpls() + '</div>') + '<fieldset class="lc-colors"><legend>Màu</legend>' + swatches((i, at) => '<input type="radio" name="color" value="' + i + '" ' + at + (i === v.color ? ' checked' : '') + '>') + '</fieldset>' + '<label class="kt-inline lc-lock"><input type="checkbox" name="lock"' + (e?.lock ? ' checked' : '') + '>' + icon('lock') + 'Khoá, không cho sửa hoặc xoá</label><div class="kt-chips">' + (e?.lock ? '<button type="button" class="kt-btn" data-lock="' + e.id + '">' + icon('lock-open') + 'Mở khoá để sửa</button>' : '<button class="kt-btn">Lưu</button>') + (e && !e.lock ? '<button type="button" class="kt-chip" data-del="' + e.id + '">Xoá</button>' : '') + '<button type="button" class="kt-chip" data-close>Đóng</button></div><p class="kt-error" role="alert"></p></form>';
    if (e?.lock) box.querySelectorAll('input,select,textarea').forEach(n => { n.disabled = true; }); else lock(); if (e?.lock) moonNote(box.querySelector('form').elements);
    if (!back) box.showModal(); if (!e) box.querySelector('[name=title]').focus();
  }
  const done = () => box.querySelector('[data-back]') ? list() : box.close();
  // Bảng quản lý việc cố định: xếp theo tuần, tháng, năm; bấm để sửa, ổ khoá để khoá / mở
  function list() {
    const {lunar: moon} = window.GDHomeGiaPha, all = kho.data.events.filter(e => e.rep), next = new Map();
    for (const d of collect({lich: {events: all}}, today, ymd(num(today) + 370))) for (const x of d.items) if (!next.has(x.id)) next.set(x.id, d.day);
    const when = e => { const [y, m, d] = e.date.split('-').map(Number), l = e.rep === 'l' && moon(d, m, y); return (e.rep === 'w' ? week(e.date) : e.rep === 'm' ? 'Ngày ' + d : l ? 'Ngày ' + l.d + '/' + l.m + ' âm lịch' : 'Ngày ' + d + '/' + m) + (e.time ? ', ' + hours(e) : '') + '. Lần tới ' + vn(next.get(e.id) || e.date); };
    const at = document.activeElement?.dataset.lock, top = box.scrollTop;
    box.innerHTML = '<div class="lc-fixed"><h2 id="lc-dialog-name">Lịch cố định</h2>' + Object.entries(FIX).map(([k, name]) => {
      const some = all.filter(e => fixed(e) === k).sort((a, b) => (next.get(a.id) || a.date) < (next.get(b.id) || b.date) ? -1 : 1);
      return '<div class="lc-fixhead"><h3>' + sign[k] + name + ' (' + some.length + ')</h3><button type="button" class="kt-chip" data-new="' + k + '" aria-label="Thêm việc ' + name.toLowerCase() + '">' + icon('plus') + 'Thêm</button></div><ul class="lc-list">' + (some.map(e => '<li><button type="button" class="lc-row"' + dot(tone(e.color)) + ' data-edit="' + e.id + '"><b>' + esc(e.title) + '</b><small>' + when(e) + '</small></button><button type="button" class="kt-chip" data-lock="' + e.id + '" aria-pressed="' + !!e.lock + '" aria-label="' + (e.lock ? 'Mở khoá: ' : 'Khoá: ') + esc(e.title) + '" title="' + (e.lock ? 'Đang khoá, bấm để mở' : 'Bấm để khoá') + '">' + icon(e.lock ? 'lock' : 'lock-open') + '</button></li>').join('') || '<li><p class="kt-mute lc-row" style="--dot:transparent">Chưa có.</p></li>') + '</ul>';
    }).join('') + '<p class="kt-mute">Giỗ và sinh nhật lấy từ Cây gia phả, sửa ở trang đó.</p><div class="kt-chips"><button type="button" class="kt-chip" data-close>Đóng</button></div></div>';   // data-lucide="lock" data-lucide="lock-open" data-lucide="star" data-lucide="baby" data-lucide="palette"
    if (!box.open) box.showModal(); box.scrollTop = top; if (at) box.querySelector('[data-lock="' + at + '"]')?.focus({preventScroll: true});
  }
  const lock = () => { const f = box.querySelector('form').elements; f.end.disabled = /[wm]/.test(f.rep.value); f.end.min = f.date.value; f.till.disabled = !f.time.value || (!!f.end.value && !f.end.disabled); moonNote(f); };
  // Ngày âm của khoảng đang chọn, để đối chiếu khi lặp theo ngày âm
  const moonNote = f => { const at = v => { const [y, m, d] = v.split('-').map(Number); return lunar(window.GDHomeGiaPha.lunar(d, m, y)); }, a = f.date.value, b = !f.end.disabled && f.end.value > a ? f.end.value : ''; box.querySelector('.lc-moon').textContent = a >= '1900' && a <= '2199-12-31' ? 'Âm lịch ' + at(a) + (b && b <= '2199-12-31' ? ' đến ' + at(b) + ', ' + (num(b) - num(a) + 1) + ' ngày' : '') + (f.rep.value === 'l' ? '. Năm nào cũng tính theo ngày âm này' : '') : '\u00a0'; };
  box.addEventListener('change', event => {
    const f = box.querySelector('form').elements; lock();
    if (event.target.name === 'time' && f.time.value && f.till.value && f.till.value <= f.time.value) f.till.value = hm(mins(f.time.value) + 60);   // dời giờ bắt đầu quá giờ xong: đẩy giờ xong theo
  });
  box.addEventListener('submit', async event => {
    event.preventDefault(); const f = event.target, x = Object.fromEntries(new FormData(f)), b = f.querySelector('.kt-btn'), error = f.querySelector('.kt-error');
    error.textContent = x.end && x.end < x.date ? 'Ngày kết thúc phải sau ngày bắt đầu.' : ''; if (error.textContent) return f.elements.end.focus();
    if (x.till && x.till <= x.time) { error.textContent = 'Giờ xong phải sau giờ bắt đầu.'; return f.elements.till.focus(); }
    b.disabled = true; if (await send({event: {...x, lock: 'lock' in x, id: f.dataset.id}})) { done(); if (x.date !== pick && !('back' in f.dataset)) go(x.date); } b.disabled = false;
  });
  let down = false;
  box.addEventListener('pointerdown', event => { down = event.target === box; });
  document.addEventListener('click', async event => {   // ô thao tác nằm ở menu trái, ngoài khung lịch
    if (!event.target.closest('.lc,.kt-tool')) return;
    if (event.target === box) { if (down) box.close(); return; }
    const b = event.target.closest('button'), d = b?.dataset; if (dropped) return;
    if (!b) { const c = event.target.closest('.lc-grid [data-task]') && document.elementsFromPoint(event.clientX, event.clientY).find(n => n.matches('.lc-cell')); if (c) go(c.dataset.day); return; }
    const mark = event.target.closest('[data-tick]'), inMenu = menu?.contains(b); if (inMenu && !menu.matches('.is-hue')) unmenu();
    if (mark) return check(mark.dataset.id, mark.dataset.tick, b === mark && !inMenu);
    if (d.day) go(d.day);
    else if (d.go === '0') go(today, true);
    else if (d.mode) look(d.mode);
    else if (d.go && mode !== 'm') go(ymd((mode === '3' ? base : num(pick)) + d.go * span()), true);
    else if (d.go) { const m = shown(); show(new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1 + +d.go, 1)).toISOString().slice(0, 10), true, true); }
    else if (d.drag) { off[off.has(d.drag) ? 'delete' : 'add'](d.drag); localStorage.setItem(KEY_DRAG, [...off].filter(Boolean).join(',')); tools(); }
    else if ('only' in d) { only = !only; b.setAttribute('aria-pressed', only); render(); }
    else if ('full' in d) { full = !full; localStorage.setItem(KEY_FULL, full ? '1' : ''); b.setAttribute('aria-pressed', full); render(); }
    else if ('list' in d) list();
    else if (d.lock) { const e = kho.data.events.find(x => x.id === d.lock), on = !e.lock; if (await send({lock: {id: e.id, on}})) { GDHomeShell.toast(e.title + (on ? ': đã khoá.' : ': đã mở khoá.')); if (box.querySelector('form')?.dataset.id === e.id && box.open) { const back = 'back' in box.querySelector('form').dataset; open(kho.data.events.find(x => x.id === e.id)); box.querySelector('form').toggleAttribute('data-back', back); } } }
    else if (d.hue) hues(d.hue, inMenu ? menuAt : b.getBoundingClientRect());
    else if (d.off) document.querySelector('.lc-src [data-show="' + d.off + '"]').click();
    else if (d.say) GDHomeShell.copyText(d.say);
    else if (d.care) { const [kid, key] = d.care.split(' '); if (await kho.did(() => markCare(kid, key, {s: 'xong', d: today}, {s: ''}))) GDHomeShell.toast('Đã đánh dấu xong, ghi vào Hành trình nuôi con.'); }
    else if (d.work) { const t = work?.tasks.find(t => String(t.id) === d.work); if (t) shiftTask({id: d.work, task: t, title: t.title || 'Việc', date: t.startDate, end: t.endDate || t.startDate}, ymd(num(t.startDate) + +d.by)); }
    else if ('tone' in d) setTone(d.tone || null);
    else if (d.pic) { const k = menu.dataset.k; kho.data.icons = {...kho.data.icons, [k]: d.pic}; render(); mix(); send({icon: {k, name: d.pic}}); }
    else if ('wide' in d) { menu.classList.add('is-wide'); fitMenu(); menu.querySelector('[data-hex]').focus({preventScroll: true}); }
    else if (d.mix) { menu.dataset.mix = d.mix; mix(); }
    else if ('new' in d) open(null, {rep: d.new, ...(d.at && {time: d.at, till: hm(mins(d.at) + 60)})});
    else if (d.copy) { const {id, lock, done, ...x} = kho.data.events.find(e => e.id === d.copy); open(null, x); }
    else if (d.shift) { const e = kho.data.events.find(x => x.id === d.id), to = n => ymd(num(n) + +d.shift); shift(e, {...e, date: to(e.date), end: e.end && to(e.end)}, to(pick)); }
    else if (d.paint) { const next = {...kho.data.events.find(e => e.id === d.id), color: +d.paint}; kho.data.events = kho.data.events.map(e => e.id === next.id ? next : e); render(); send({event: next}); }
    else if ('fill' in d) { if (await GDHomeShell.confirm({title: 'Tô lại màu các việc riêng?', message: 'Mỗi việc lấy một màu theo thứ tự ngày. Màu đã chọn tay cũng được tô lại.', okText: 'Tô lại'}) && await send({fill: true})) GDHomeShell.toast('Đã tô lại màu theo thứ tự ngày.'); }
    else if (d.edit) open(kho.data.events.find(e => e.id === d.edit));
    else if (d.tpl) { const note = box.querySelector('[name=note]'), t = kho.data.notes.find(n => n.id === d.tpl)?.t || ''; note.value = (note.value.trim() ? note.value.trimEnd() + '\n' : '') + t; note.focus(); }
    else if (d.untpl) saveTpl({del: d.untpl});
    else if ('savetpl' in d) { const note = box.querySelector('[name=note]'); if (note.value.trim()) saveTpl({id: uid(), t: note.value}); else { GDHomeShell.toast('Gõ nội dung vào ô Ghi chú trước, rồi bấm lưu mẫu.'); note.focus(); } }
    else if ('clear' in d) { const note = box.querySelector('[name=note]'); note.value = ''; note.focus(); }
    else if ('notime' in d) { const f = box.querySelector('form').elements; f.time.value = f.till.value = ''; lock(); f.time.focus(); }
    else if ('close' in d) done();
    else if (d.del) { const e = kho.data.events.find(x => x.id === d.del); if (await GDHomeShell.confirm({title: 'Xoá việc này?', message: e.title + (e.rep ? '. Xoá cả các lần lặp.' : ''), okText: 'Xoá', danger: true})) { await send({del: d.del}); done(); } }
  });
  root.addEventListener('dblclick', event => {
    if (event.target.closest('[data-edit]') || !event.target.closest('[data-day]')) return;
    const at = event.target.closest('.lc-col') && spot(event.clientX, event.clientY).min; open(null, at !== null && {time: hm(at), till: hm(at + 60)});
  });
  root.querySelector('.lc-month').addEventListener('keydown', event => { const n = event.target.matches('[data-day]') && {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7}[event.key]; if (n) { event.preventDefault(); go(ymd(num(pick) + n)); root.querySelector('.lc-month ' + '[data-day="' + pick + '"]').focus({preventScroll: true}); } });
  $('jump').addEventListener('change', event => { const to = event.target.value; if (to >= '1900' && to <= '2199-12-31') go(to, true); });   // đang gõ dở năm (0002, 0020…) thì chưa nhảy
  for (const id of ['show', 'fix']) $(id).addEventListener('change', event => { const k = event.target.dataset.show; hide[event.target.checked ? 'delete' : 'add'](k); localStorage.setItem(KEY, [...hide].join(',')); render(); loadWork(); });
  kho.onchange = () => { if (today !== day()) { if (base === num(today)) base = num(day()); today = day(); } render(); };
  let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(grid, 150); });

  // Đánh dấu xong / bỏ dấu 1 việc: vẽ ngay rồi mới lưu
  function check(id, day, focus) {
    const e = kho.data.events.find(x => x.id === id); if (long(e)) day = startOf(e, day) || day; const had = e.done || [], on = e.rep ? !had.includes(day) : !had.length;
    e.done = on ? [...had, day] : e.rep ? had.filter(d => d !== day) : []; render(); send({tick: {id, day, on}});
    if (focus) $('day').querySelector('[data-tick][data-id="' + id + '"]')?.focus({preventScroll: true});
  }

  // Đổi ngày 1 việc: vẽ ngay rồi mới lưu; at = ngày vừa thả vào (việc lặp thì là lần đó, không phải ngày gốc)
  function shift(e, next, at) {
    kho.data.events = kho.data.events.map(x => x.id === e.id ? next : x); pick = at; const s = e.rep ? startOf(next, at) || at : next.date, last = next.end && ymd(num(s) + num(next.end) - num(next.date)); reveal(e.id, s, last || s);
    send({event: next}).then(ok => ok && GDHomeShell.toast(e.title + ': ' + vn(s) + (last ? ' đến ' + vn(last) : next.time ? ', ' + hours(next) : '') + (e.rep ? ', đã dời cả các lần lặp.' : '.')));
  }

  // Chuột phải (điện thoại: giữ tay) vào ngày hoặc việc: menu thao tác nhanh
  let menu = null, menuAt = {};
  const PAGE = {'/': 'Mở Lịch công việc', '/nhan-su': 'Mở Thông tin nhân viên', '/ktd/gia-pha': 'Mở Cây gia phả', '/ktd/nuoi-con': 'Mở Hành trình nuôi con', '/ktd/me-bau': 'Mở Sổ nhắc mẹ bầu'};
  function unmenu(back) { if (!menu) return; menu.remove(); menu = null; if (back) root.querySelector('.lc-month ' + '[data-day="' + pick + '"]')?.focus({preventScroll: true}); }
  function pop(html, x, y, cls = '') {
    unmenu(); menuAt = {left: x, bottom: y}; menu = document.createElement('div'); menu.className = 'lc-menu ' + cls; menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', 'Thao tác nhanh'); menu.innerHTML = html; root.append(menu);
    menu.style.left = x + 'px'; menu.style.top = y + 'px'; fitMenu(); GDHomeShell.icons();
    menu.querySelector('[role^=menuitem]').focus({preventScroll: true});
  }
  const fitMenu = () => { const r = menu.getBoundingClientRect(); menu.style.left = Math.max(8, Math.min(r.left, innerWidth - r.width - 8)) + 'px'; menu.style.top = Math.max(8, Math.min(r.top, innerHeight - r.height - 8)) + 'px'; };
  // Bảng màu và biểu tượng của 1 loại lịch: 20 màu mặc định, mở rộng thêm 20 màu nhạt và chọn tự do bằng mã HEX hoặc 3 thanh kéo HSB, HSL. Lưu mã màu nên không đổi theo bộ màu việc riêng
  function hues(k, r) {
    const paint = list => '<div class="lc-paint" role="group" aria-label="Màu">' + list.map(([c, name]) => '<button type="button" role="menuitemradio" data-tone="' + c + '" style="--dot:' + c + '" aria-label="' + name + '" title="' + c + '"></button>').join('') + '</div>', base = COLOR_PALETTES.default.map((c, i) => [c.toLowerCase(), 'Màu ' + (i + 1)]), more = base.map(([c, name]) => [tint(c, .45), name + ' nhạt']);
    pop('<p>Màu: ' + SHOW[k] + '</p>' + paint(base) + '<div class="lc-more-hues">' + paint(more) + '<div class="lc-free"><span class="lc-now-hue" style="--base:' + DOT[k] + '"></span><input data-hex aria-label="Mã màu HEX" maxlength="7" spellcheck="false" autocomplete="off"><div class="kt-seg" role="group" aria-label="Kiểu chỉnh màu"><button type="button" data-mix="hsb">HSB</button><button type="button" data-mix="hsl">HSL</button></div></div>' +
      [360, 100, 100].map((max, i) => '<label class="kt-inline lc-bar3"><span></span><input type="range" data-n="' + i + '" min="0" max="' + max + '"><output></output></label>').join('') + '</div><button type="button" role="menuitem" data-wide>' + icon('plus') + 'Thêm màu, tự chọn màu</button><button type="button" role="menuitem" data-tone="">' + icon('palette') + 'Màu gốc</button><hr><p>Biểu tượng</p><div class="lc-pics" role="group" aria-label="Biểu tượng">' + ICONS.map(n => '<button type="button" role="menuitemradio" data-pic="' + n + '" aria-label="Biểu tượng ' + n + '">' + icon(n) + '</button>').join('') + '</div>', r.left, r.bottom + 4, 'is-hue');
    Object.assign(menu.dataset, {k, mix: 'hsb'}); const now = kho.data.tones[k]; if (now && !base.some(([c]) => c === now)) menu.classList.add('is-wide'); mix(); fitMenu();
  }
  // Đưa màu đang dùng vào các ô chỉnh. c = màu đang thử, chưa lưu
  function mix(c, from) {
    const k = menu.dataset.k, mode = menu.dataset.mix, now = c || hue(k) || getComputedStyle(menu.querySelector('.lc-now-hue')).getPropertyValue('--base').trim(), bars = [...menu.querySelectorAll('[data-n]')], color = /^#[0-9a-f]{6}$/i.test(now) ? now.toLowerCase() : '#808080', v = from === 'bars' ? bars.map(b => +b.value) : fromHex(mode, color);
    menu.querySelector('.lc-now-hue').style.background = color; if (from !== 'hex') menu.querySelector('[data-hex]').value = color.toUpperCase();
    bars.forEach((b, i) => { b.value = v[i]; b.previousElementSibling.textContent = ['Màu', 'Đậm', 'Sáng'][i]; b.nextElementSibling.textContent = v[i] + (i ? '%' : '°'); const at = n => toHex(mode, v.map((x, j) => j === i ? n : x)); b.style.background = 'linear-gradient(90deg,' + (i ? [0, 50, 100].map(at) : [0, 60, 120, 180, 240, 300, 360].map(h => toHex(mode, [h, 100, mode === 'hsl' ? 50 : 100]))) + ')'; });
    menu.querySelectorAll('.lc-paint button').forEach(b => b.setAttribute('aria-checked', b.dataset.tone === hue(k))); menu.querySelectorAll('[data-pic]').forEach(b => b.setAttribute('aria-checked', b.dataset.pic === pic(k))); menu.querySelectorAll('[data-mix]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mix === mode));
  }
  function setTone(c, from) { const k = menu.dataset.k, tones = {...kho.data.tones, [k]: c}; if (!c) delete tones[k]; kho.data.tones = tones; render(); mix(c, from); send({tone: {k, c}}); }
  const typed = input => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(input.value.trim()); return m ? '#' + (m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]).toLowerCase() : ''; }, mixed = () => toHex(menu.dataset.mix, [...menu.querySelectorAll('[data-n]')].map(b => +b.value));
  root.addEventListener('input', event => { const x = event.target; if (x.matches('.lc-menu [data-n]')) mix(mixed(), 'bars'); else if (x.matches('.lc-menu [data-hex]') && typed(x)) mix(typed(x), 'hex'); });
  root.addEventListener('change', event => { const x = event.target; if (x.matches('.lc-menu [data-n]')) setTone(mixed(), 'bars'); else if (x.matches('.lc-menu [data-hex]')) { if (typed(x)) { if (typed(x) !== hue(menu.dataset.k)) setTone(typed(x)); } else { mix(); GDHomeShell.toast('Mã màu gồm 6 kí tự 0-9, A-F. Ví dụ #1F6395.'); } } });
  root.addEventListener('contextmenu', event => {
    if (menu?.contains(event.target)) return event.target.matches('input') || event.preventDefault();
    const inGrid = root.querySelector('.lc-month').contains(event.target), own = event.target.closest('[data-edit],[data-own]'), aside = !inGrid && !own && event.target.closest('[data-kind]'), r = event.target.getBoundingClientRect();
    if (!inGrid && !own && !aside || event.shiftKey) return;
    event.preventDefault(); unmenu(); if (drag) stop();
    // bấm bằng phím Menu thì không có toạ độ chuột: đặt ở ô đang chọn
    const x = event.clientX || r.left + 20, y = event.clientY || r.top + 20, c = inGrid && document.elementsFromPoint(x, y).find(n => n.matches('.lc-cell')), on = inGrid && mode !== 'm' ? spot(x, y) : {day: c?.dataset.day, min: null};
    const to = (own || aside)?.dataset?.on || on.day; if (to && to !== pick) choose(to);
    const e = own && kho.data.events.find(v => v.id === (own.dataset.edit || own.dataset.own)), other = aside || (own ? null : [...root.querySelectorAll('.lc-month span[data-kind]')].find(s => { const b = s.getBoundingClientRect(); return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom; }));
    const item = (attr, name, pic, cls = '') => '<button type="button" role="menuitem" ' + attr + cls + '>' + icon(pic) + name + '</button>', at = vn(pick).slice(0, 5), k = other?.dataset.kind, href = other && (other.dataset.href || other.getAttribute('href')), name = e?.title || other?.title || other?.dataset.name || other?.textContent.trim();   // data-lucide="check" data-lucide="copy" data-lucide="repeat" data-lucide="arrow-right" data-lucide="pencil" data-lucide="external-link" data-lucide="trash-2" data-lucide="calendar-days"
    pop('<p>' + (e ? esc(e.title) : other ? esc(name) : week(pick) + ', ' + at) + '</p>' +
      (e ? item('data-id="' + e.id + '" data-tick="' + pick + '"', (e.rep ? e.done?.includes(long(e) ? startOf(e, pick) : pick) : e.done?.length) ? 'Bỏ đánh dấu xong' : 'Đánh dấu xong', 'check') + (e.lock ? item('data-edit="' + e.id + '"', 'Xem chi tiết', 'pencil') : item('data-edit="' + e.id + '"', 'Sửa', 'pencil')) + item('data-lock="' + e.id + '"', e.lock ? 'Mở khoá' : 'Khoá, không cho sửa', e.lock ? 'lock-open' : 'lock') + (e.lock ? '' : item('data-id="' + e.id + '" data-shift="-1"', 'Dời về hôm trước', 'arrow-left') + item('data-id="' + e.id + '" data-shift="1"', 'Dời sang hôm sau', 'arrow-right') + item('data-id="' + e.id + '" data-shift="7"', 'Dời sang tuần sau', 'arrow-right')) + item('data-copy="' + e.id + '"', 'Nhân đôi', 'copy') + item('data-say="' + esc(name) + '"', 'Copy nội dung', 'copy') + (e.lock ? '' : '<div class="lc-paint" role="group" aria-label="Màu">' + swatches((i, at) => '<button type="button" role="menuitemradio" aria-checked="' + (i === e.color) + '" data-id="' + e.id + '" data-paint="' + i + '" ' + at + '></button>') + '</div>' + item('data-del="' + e.id + '"', 'Xoá', 'trash-2', ' class="is-del"')) + '<hr>' : '') +
      (other ? (other.dataset.care ? item('data-care="' + other.dataset.care + '"', 'Đánh dấu đã xong', 'check') : '') + (href ? '<a role="menuitem" href="' + href + '">' + icon('external-link') + PAGE[href.split('#')[0]] + '</a>' : '') + (k === 'work' ? [[-1, 'về hôm trước', 'left'], [1, 'sang hôm sau', 'right'], [7, 'sang tuần sau', 'right']].map(([n, t, to]) => item('data-work="' + esc(other.dataset.task) + '" data-by="' + n + '"', 'Dời ' + t, 'arrow-' + to)).join('') : '') +
        item('data-say="' + esc(name) + '"', 'Copy nội dung', 'copy') + item('data-hue="' + k + '"', 'Đổi màu, biểu tượng: ' + SHOW[k], 'palette') + item('data-off="' + k + '"', 'Ẩn mục ' + SHOW[k], 'eye-off') + '<hr>' : '') +
      item('data-new=""' + (on.min === null ? '' : ' data-at="' + hm(on.min) + '"'), 'Thêm việc ' + (on.min === null ? 'ngày ' : hm(on.min) + ' ngày ') + at, 'plus') + (e || other ? '' : item('data-new="w"', 'Thêm việc hằng tuần', 'repeat') + item('data-new="y"', 'Thêm việc hằng năm', 'repeat') + '<hr>' + (mode === 'd' ? '' : item('data-mode="d"', 'Xem riêng ngày này', 'calendar-days')) + (mode === 'w' ? '' : item('data-mode="w"', 'Xem tuần này', 'calendar-days')) + (mode === 'm' ? '' : item('data-mode="m"', 'Xem cả tháng', 'calendar-days')) + item('data-go="0"', 'Về hôm nay', 'calendar-days')), x, y);   // data-lucide="arrow-left" data-lucide="eye-off"
  });
  // Nguồn lịch ở menu trái
  const shows = () => [...document.querySelectorAll('.lc-src [data-show]')], only1 = k => shows().forEach(c => { if (c.checked !== (!k || c.dataset.show === k)) c.click(); });
  GDHomeShell.onMenu(document, '.lc-src', el => {
    const k = el.dataset.src, c = el.querySelector('[data-show]');
    return [SHOW[k] || FIX[k], [[c.checked ? 'Ẩn khỏi lịch' : 'Hiện trên lịch', () => c.click()], ['Chỉ xem mục này', () => only1(k)], ['Hiện tất cả các mục', () => only1()], '-', SHOW[k] ? ['Đổi màu, biểu tượng', () => hues(k, el.getBoundingClientRect())] : ['Thêm việc ' + FIX[k].toLowerCase(), () => open(null, {rep: k})], FIX[k] && ['Quản lý lịch cố định', list]]];
  });
  // Tích xong mũi tiêm, lần khám: ghi vào Hành trình nuôi con, hoàn tác được như việc khác
  async function markCare(kid, key, m, back) {
    try { const {patch, ...next} = await GDHomeShell.api('/api/ca-nhan/nuoi-con/data', {method: 'POST', body: {mark: {kid, key, ...m}}}); also['nuoi-con'] = next; return () => markCare(kid, key, back, m); }
    catch (error) { GDHomeShell.toast('Chưa lưu được: ' + error.message); return null; }
  }
  // Ô nổi ghi chú: thanh việc công ty, lịch khám không nhận chuột nên dò theo toạ độ
  let tip = null, tipOn = null;
  const untip = () => { tip?.remove(); tip = tipOn = null; };
  root.addEventListener('pointermove', event => {
    const at = event.target, x = event.clientX, y = event.clientY, inside = s => { const b = s.getBoundingClientRect(); return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom; };
    const n = event.pointerType === 'touch' || menu || drag?.on || hold?.on || box.open ? null : at.closest('[data-note]') || (at.closest('.lc-month') && !at.closest('[data-edit]') && [...root.querySelectorAll('.lc-month span[data-note]')].find(inside)) || null;
    if (n === tipOn) return; untip(); if (!n) return;
    tipOn = n; tip = document.createElement('div'); tip.className = 'lc-tip'; tip.setAttribute('role', 'tooltip'); tip.innerHTML = '<b>' + esc(n.dataset.name) + '</b>' + esc(n.dataset.note); root.append(tip);
    const r = n.getBoundingClientRect(), h = tip.offsetHeight; tip.style.left = Math.max(8, Math.min(r.left, innerWidth - tip.offsetWidth - 8)) + 'px'; tip.style.top = (r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
  });
  root.addEventListener('pointerleave', untip); addEventListener('pointerdown', untip, true); addEventListener('scroll', untip, true); addEventListener('blur', untip); addEventListener('keydown', untip, true);
  addEventListener('pointerdown', event => { if (menu && !menu.contains(event.target)) unmenu(); }, true);
  root.querySelector('.lc-month').addEventListener('wheel', () => unmenu(), {passive: true}); addEventListener('resize', () => menu?.contains(document.activeElement) && document.activeElement.matches('input') || unmenu()); addEventListener('blur', () => unmenu());
  root.addEventListener('keydown', event => {
    if (!menu) return;
    if (event.target.matches('input,[data-mix]') && event.key !== 'Escape') return void (event.key === 'Enter' && event.target.matches('[data-hex]') && event.target.blur());
    const list = [...menu.querySelectorAll('[role^=menuitem]')].filter(b => b.offsetParent), n = {ArrowDown: 1, ArrowUp: -1}[event.key];
    if (n) { event.preventDefault(); list[(list.indexOf(document.activeElement) + n + list.length) % list.length].focus(); }
    else if (event.key === 'Escape' || event.key === 'Tab' && !menu.matches('.is-hue')) { event.preventDefault(); unmenu(true); }
  });

  // Kéo chuột: qua ô trống = thêm việc nhiều ngày; mép việc = đổi ngày đầu, cuối; giữa việc = dời sang ngày khác. Việc công ty cũng vậy, khi bật Kéo công việc
  const tools = () => { for (const k of ['span', 'move', 'work']) { document.querySelector('[data-drag=' + k + ']').setAttribute('aria-pressed', can(k)); root.classList.toggle('can-' + k, can(k)); } };
  const range = () => {
    const {kind, e, start, at} = drag, move = num(at) - num(start), end = e && (e.end || e.date);
    return kind === 'new' ? [start, at].sort() : kind === 'start' ? [at < end ? at : end, end] : kind === 'end' ? [e.date, at > e.date ? at : e.date] : e.rep ? (s => [s, ymd(num(s) + long(e))])(ymd(num(startOf(e, start) || start) + move)) : e.task ? [ymd(num(e.date) + move), lasts(e.task, ymd(num(e.date) + move))] : [ymd(num(e.date) + move), ymd(num(end) + move)];
  };
  // Thanh kéo: đúng màu, đúng độ dài, bám theo chuột, ghi sẵn ngày mới; thanh cũ mờ đi tại chỗ
  const same = (b, e) => !!e && (b.dataset.edit || b.dataset.task) === String(e.id), shade = e => e?.task ? hue('work') || e.color || '' : e ? tone(e.color) : '', when = (a, b) => vn(a).slice(0, 5) + (b > a ? ' đến ' + vn(b).slice(0, 5) : '');
  const chip = (e, color, text) => { const c = document.createElement('div'); c.className = 'lc-ghost'; c.textContent = (e ? e.title + ': ' : '') + text; c.style.cssText = 'color:' + (dot(color) ? inkOn(color) + ';--dot:' + color : 'var(--on-accent)'); return c; };
  function float() {
    g.querySelectorAll('.lc-ghost').forEach(c => c.remove()); if (!drag?.on) return;
    const [a, b] = range(), y = drag.y - g.getBoundingClientRect().top + g.scrollTop;
    for (const r of g.children) {
      const w = +r.dataset.week, from = Math.max(num(a), w) - w, to = Math.min(num(b), w + 6) - w; if (from > to) continue;
      const cells = r.querySelectorAll('.lc-cell'), left = cells[from].offsetLeft + r.querySelector('.lc-days').offsetLeft, c = chip(drag.e, shade(drag.e), when(a, b)), at = y - r.offsetTop;
      c.style.left = left + 4 + 'px'; c.style.width = cells[to].offsetLeft + cells[to].offsetWidth - cells[from].offsetLeft - 8 + 'px'; c.style.top = (at >= 0 && at < r.offsetHeight ? Math.max(30, Math.min(r.offsetHeight - 26, at - 11)) : 32) + 'px'; r.append(c);
    }
  }
  function paint() { const [a, b] = drag?.on ? range() : ['9', '']; float(); g.querySelectorAll('.lc-ev').forEach(n => n.classList.toggle('is-src', !!drag?.on && same(n, drag.e))); root.classList.toggle('is-drag', !!drag?.on); g.querySelectorAll('.lc-cell').forEach(c => c.classList.toggle('is-drop', c.dataset.day >= a && c.dataset.day <= b)); }
  function track() { const c = document.elementsFromPoint(drag.x, drag.y).find(n => n.matches('.lc-cell')); if (c && c.dataset.day !== drag.at) { drag.at = c.dataset.day; paint(); } else float(); }
  function stop() { clearInterval(drag?.timer); drag = null; paint(); }
  g.addEventListener('pointerdown', event => {
    if (event.button || event.pointerType === 'touch' || event.target.closest('[data-tick]')) return;   // điện thoại: vuốt là cuộn, đổi ngày trong bảng sửa
    const b = event.target.closest('[data-edit]'), edge = event.target.dataset.edge, c = document.elementsFromPoint(event.clientX, event.clientY).find(n => n.matches('.lc-cell'));
    const job = task(event.target); if (job && c) { drag = {kind: event.target.dataset.edge || 'move', e: job, start: c.dataset.day, at: c.dataset.day, x: event.clientX, y: event.clientY, on: false}; return; }
    const kind = !c ? '' : !b ? (off.has('span') ? '' : 'new') : edge && !off.has('span') ? edge : off.has('move') ? '' : 'move';
    if (b && kho.data.events.find(e => e.id === b.dataset.edit)?.lock) return;   // việc đang khoá: không kéo được
    if (kind) drag = {kind, e: b && kho.data.events.find(e => e.id === b.dataset.edit), start: c.dataset.day, at: c.dataset.day, x: event.clientX, y: event.clientY, on: false};
  });
  addEventListener('pointermove', event => {
    if (!drag || (!drag.on && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5)) return;
    drag.x = event.clientX; drag.y = event.clientY;
    if (!drag.on) { drag.on = true; paint(); drag.timer = setInterval(() => { const r = g.getBoundingClientRect(), up = drag.y < r.top + 30, low = drag.y > r.bottom - 30; if (up || low) g.scrollTop += up ? -12 : 12; track(); }, 30); }   // giữ ở mép thì lịch tự cuộn
    track();
  });
  addEventListener('pointerup', () => {
    if (!drag?.on) { drag = null; return; }
    track(); const {kind, e, start, at} = drag, [a, b] = range(); stop();
    if (kind === 'new' && a === b) return;   // rê trong 1 ô: coi như bấm chọn ngày
    dropped = true; setTimeout(() => { dropped = false; }, 60);   // bỏ cú bấm đi kèm lúc thả
    if (kind === 'new') { go(a); return open(null, {end: b}); }
    if (e.task) return kind === 'move' ? a !== e.date && shiftTask(e, a) : shiftTask(e, a, b);
    const next = {...e, date: e.rep ? ymd(num(e.date) + num(at) - num(start)) : a, end: e.rep ? e.end && ymd(num(e.end) + num(at) - num(start)) : b > a ? b : ''};
    if (next.date !== e.date || next.end !== e.end) shift(e, next, a);
  });
  addEventListener('pointercancel', () => drag && stop());
  addEventListener('keydown', event => { if (event.key === 'Escape' && drag) stop(); });
  g.addEventListener('scroll', () => requestAnimationFrame(scrolled), {passive: true});

  // Kéo ở Tuần, Ngày, nấc 15 phút: ô trống = thêm việc theo giờ; mép trên, dưới = đổi giờ; giữa việc = đổi giờ và ngày; thả lên hàng Cả ngày = bỏ giờ
  let hold = null;
  function spot(x, y) {   // -> {day, min: phút, null = hàng Cả ngày}
    const r = $('cols').getBoundingClientRect(), n = span(), i = Math.max(0, Math.min(n - 1, Math.floor((x - r.left) / r.width * n)));
    return {day: ymd(first() + i), i, min: y < $('hours').getBoundingClientRect().top ? null : Math.max(0, Math.min(1440, Math.floor((y - r.top) / H * 4) * 15))};
  }
  // Kết quả nếu thả ở đây -> {date, time, till, i: cột, from, to}
  function landing() {
    const {kind, e, day, from, to, grab} = hold, p = spot(hold.x, hold.y), min = p.min ?? 0, done = (i, a, b, date) => ({i, from: a, to: b, date, time: hm(a), till: hm(b)});
    if (kind === 'new') return done(hold.i, Math.min(from, min), Math.max(from, min) + 15, day);
    if (kind === 'start') return done(hold.i, Math.min(min, to - 15), to, e.date);
    if (kind === 'end') return done(hold.i, from, Math.max(min, from + 15), e.date);
    const last = e.end || e.date;   // mép thanh ở hàng Cả ngày: đổi ngày đầu, ngày cuối
    if (kind === 'first') return {i: p.i, date: p.day < last ? p.day : last, end: p.day < last ? last : e.task ? last : '', time: e.time, till: ''};
    if (kind === 'last') { const end = p.day > e.date ? p.day : e.date; return {i: p.i, date: e.date, end: end > e.date || e.task ? end : '', time: e.time, till: ''}; }
    const date = ymd(num(e.date) + num(p.day) - num(day));
    if (e.task) return {i: p.i, date, end: lasts(e.task, date), time: '', till: ''};
    if (e.end) return {i: p.i, date, end: ymd(num(e.end) + num(p.day) - num(day)), time: e.time, till: ''};   // việc nhiều ngày: chỉ dời ngày
    if (p.min === null) return {i: p.i, date, time: '', till: ''};
    const a = Math.max(0, Math.min(1440 - (to - from), min - grab)); return done(p.i, a, a + to - from, date);
  }
  function ghost() {
    root.querySelector('.lc-ghost')?.remove(); root.classList.toggle('is-drag', !!hold?.on); root.querySelectorAll('.lc-time .lc-ev').forEach(n => n.classList.toggle('is-src', !!hold?.on && same(n, hold.e))); if (!hold?.on) return;
    const at = landing(), timed = at.from !== undefined, move = !timed && hold.e?.rep ? num(startOf(hold.e, hold.day) || hold.day) - num(hold.e.date) : 0, on = v => v && ymd(num(v) + move), to = timed ? at : {...at, date: on(at.date), end: on(at.end)}, last = to.end || to.date, col = n => Math.max(0, Math.min(span() - 1, num(n) - first())), left = timed ? to.i : col(to.date), n = timed ? 1 : Math.max(1, col(last) - left + 1), box = chip(timed ? null : hold.e, shade(hold.e), timed ? to.time + ' – ' + to.till : when(to.date, last));
    box.style.left = left / span() * 100 + '%'; box.style.width = n / span() * 100 + '%';
    if (timed) { box.style.top = to.from * H / 60 + 'px'; box.style.height = (to.to - to.from) * H / 60 + 'px'; } else box.style.top = Math.max(2, hold.y - $('all').getBoundingClientRect().top + $('all').scrollTop - 11) + 'px';
    $(timed ? 'cols' : 'all').append(box);
  }
  function drop() { clearInterval(hold?.timer); hold = null; ghost(); }
  $('time').addEventListener('pointerdown', event => {
    if (event.button || event.pointerType === 'touch' || event.target.closest('[data-tick]')) return;
    const b = event.target.closest('[data-edit]'), edge = event.target.dataset.edge, inHours = $('cols').contains(event.target), slot = b?.matches('.lc-slot'), job = task(event.target);
    const side = {start: 'first', end: 'last'}[edge], kind = job ? side || 'move' : b ? (edge && !off.has('span') ? (slot ? edge : side) : off.has('move') ? '' : 'move') : inHours && !off.has('span') ? 'new' : ''; if (!kind) return;
    const e = job || b && kho.data.events.find(v => v.id === b.dataset.edit); if (e?.lock) return;
    const p = spot(event.clientX, event.clientY), s = slot && slots([e])[0], from = s ? s.from : kind === 'new' ? p.min : 0;
    hold = {kind, e, day: p.day, i: p.i, from, to: s ? s.to : from + 60, grab: s ? p.min - s.from : 0, x: event.clientX, y: event.clientY, on: false};
  });
  addEventListener('pointermove', event => {
    if (!hold || (!hold.on && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) < 5)) return;
    if (!hold.on) { hold.on = true; hold.timer = setInterval(() => { const r = $('hours').getBoundingClientRect(), up = hold.y > r.top && hold.y < r.top + 28, low = hold.y > r.bottom - 28; if (up || low) { $('hours').scrollTop += up ? -10 : 10; ghost(); } }, 30); }
    hold.x = event.clientX; hold.y = event.clientY; ghost();
  });
  addEventListener('pointerup', () => {
    if (!hold?.on) { hold = null; return; }
    const {kind, e, day} = hold, {date, time, till, end = ''} = landing(), at = kind === 'move' ? spot(hold.x, hold.y).day : day; drop();
    dropped = true; setTimeout(() => { dropped = false; }, 60);
    if (kind === 'new') { choose(day); return open(null, {date, time, till}); }
    if (e.task) return kind === 'move' ? date !== e.date && shiftTask(e, date) : shiftTask(e, date, end);
    if (date !== e.date || end !== (e.end || '') || time !== e.time || till !== e.till) shift(e, {...e, date, time, till, end}, at);
  });
  addEventListener('pointercancel', drop);
  addEventListener('keydown', event => { if (event.key === 'Escape' && hold) drop(); });
  $('cols').addEventListener('click', event => { const c = event.target.closest('.lc-col'); if (c && !dropped && !event.target.closest('[data-edit]') && c.dataset.day !== pick) choose(c.dataset.day); });
  $('clock').innerHTML = Array.from({length: 23}, (_, i) => '<span style="top:' + (i + 1) * H + 'px">' + (i + 1) + ':00</span>').join('');

  // Kéo việc từ bảng Việc cần làm vào lịch: ô ngày = cả ngày, cột giờ = 1 tiếng. Mã việc lấy theo mã bên Việc cần làm nên thả lại thì dời, không thêm trùng
  const TODO = 'application/x-gd-todo', month = root.querySelector('.lc-month'), clearTodo = () => { drop(); paint(); };
  function under(event) {
    if (mode !== 'm') return $('time').contains(event.target) ? spot(event.clientX, event.clientY) : null;
    const c = document.elementsFromPoint(event.clientX, event.clientY).find(n => n.matches('.lc-cell')); return c && {day: c.dataset.day, c, min: null};
  }
  month.addEventListener('dragover', event => {
    if (!event.dataTransfer.types.includes(TODO)) return;
    const at = under(event); clearTodo(); if (!at) return;
    event.preventDefault(); event.dataTransfer.dropEffect = 'copy';
    if (at.c) return at.c.classList.add('is-drop');
    hold = {kind: 'move', e: {date: at.day, color: fresh()}, day: at.day, i: at.i, from: 0, to: 60, grab: 0, x: event.clientX, y: event.clientY, on: true}; ghost();
  });
  month.addEventListener('dragleave', event => { if (event.dataTransfer.types.includes(TODO) && !month.contains(event.relatedTarget)) clearTodo(); });
  addEventListener('dragend', clearTodo);
  month.addEventListener('drop', event => {
    const key = event.dataTransfer.getData(TODO), at = key && under(event), to = at && (hold ? landing() : {time: '', till: ''}); if (!key) return;
    event.preventDefault(); clearTodo(); if (!at) return;
    const id = key.replace(/[^a-z0-9]/g, '').slice(0, 18), old = kho.data.events.find(e => e.id === id), next = {...(old || {id, title: event.dataTransfer.getData('text/plain').replace(/\s+/g, ' ').trim().slice(0, 200), rep: '', place: '', note: '', color: fresh()}), date: at.day, end: '', time: to.time, till: to.till};
    if (!old) kho.data.events.push(next);
    shift(next, next, at.day);
  });

  // Google Lịch: máy chủ giữ quyền và tự gửi sau mỗi lần lưu; trang xin đồng bộ khi mở, khi quay lại và mỗi 5 phút
  let google = {}, syncing = false;
  function googleBox(note = '') {
    const {available, linked, account, at, error, skipped} = google, chip = (act, name) => '<button type="button" class="kt-chip" data-google="' + act + '"' + (syncing ? ' disabled' : '') + '>' + name + '</button>';
    $('google').innerHTML = '<p class="kt-mute">' + (available === undefined ? 'Đang kiểm tra…' : !available ? 'Chưa bật: máy chủ còn thiếu khoá Google.' : !linked ? 'Việc riêng ở đây và lịch Google của ' + esc(account) + ' tự cập nhật cho nhau.' : syncing ? 'Đang đồng bộ…' : 'Đang đồng bộ 2 chiều với ' + esc(account) + (at ? ', lần gần nhất ' + new Date(at).toLocaleTimeString('vi-VN', {hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh'}) : '') + '.') + (linked && skipped ? ' Có ' + skipped + ' việc Google không cho sửa.' : '') + '</p>' + (note || error ? '<p class="kt-error" role="alert">' + esc(note || error) + '</p>' : '') +
      (available ? '<div class="kt-chips">' + (linked ? chip('sync', 'Đồng bộ ngay') + chip('unlink', 'Ngắt') : chip('connect', 'Liên kết Google Lịch')) + '</div>' : '');
  }
  async function syncGoogle() {
    if (!google.linked || syncing || document.hidden) return;
    syncing = true; googleBox(); let note = '';
    try { google = await GDHomeShell.api('/api/ca-nhan/google/sync', {method: 'POST', body: {}}); if (google.changed) await kho.refresh(); } catch (error) { note = 'Chưa đồng bộ được: ' + error.message; }
    syncing = false; googleBox(note);
  }
  $('google').addEventListener('click', async event => {
    const act = event.target.closest('[data-google]')?.dataset.google; if (!act) return;
    if (act === 'sync') return syncGoogle();
    if (act === 'unlink' && !await GDHomeShell.confirm({title: 'Ngắt Google Lịch?', message: 'Việc đang có ở cả hai bên vẫn giữ nguyên, chỉ không tự cập nhật cho nhau nữa.', okText: 'Ngắt'})) return;
    try { const r = await GDHomeShell.api('/api/ca-nhan/google/' + act, {method: 'POST', body: {}}); if (r.url) return location.assign(r.url); google = r; googleBox(); } catch (error) { googleBox(error.message); }
  });
  const back = new URLSearchParams(location.search).get('google'); if (back) history.replaceState(null, '', location.pathname);
  const BACK = {scope: 'Anh chưa tick quyền xem và sửa lịch ở màn hình Google. Liên kết lại và tick ô đó.', account: 'Anh cần chọn đúng tài khoản Google đang đăng nhập web này.', error: 'Chưa liên kết được, thử lại giúp em.'};
  googleBox();
  GDHomeShell.api('/api/ca-nhan/google').then(r => { google = r; googleBox(BACK[back]); syncGoogle(); }, () => { google = {available: false}; googleBox(); });
  document.addEventListener('visibilitychange', syncGoogle); setInterval(syncGoogle, 5 * 60e3);

  // Telegram: máy chủ tự nhắn mỗi sáng; ở đây chỉ liên kết, đặt giờ, gửi thử
  let tele = {}, waiting = 0;
  function teleBox(note = '', url = '') {
    const chip = (act, name) => '<button type="button" class="kt-chip" data-tele="' + act + '">' + name + '</button>';
    $('tele').innerHTML = '<p class="kt-mute">' + (tele.available === undefined ? 'Đang kiểm tra…' : !tele.available ? 'Chưa bật: máy chủ còn thiếu khoá bot.' : url ? 'Mở Telegram, bấm Start (Bắt đầu). Trang này tự cập nhật khi xong.' : tele.linked ? 'Đang nhắn cho ' + esc(tele.name || 'anh') + ': việc riêng, việc công ty, việc cần làm trong ngày, kèm ghi chú.' : 'Bot nhắn việc trong ngày kèm ghi chú cho riêng anh.') + '</p>' + (note ? '<p class="kt-error" role="alert">' + esc(note) + '</p>' : '') +
      (tele.available ? '<div class="kt-chips">' + (url ? '<a class="kt-btn" target="_blank" rel="noopener" href="' + esc(url) + '">Mở Telegram</a>' : tele.linked ? '<label>Giờ nhắn<input type="time" data-hour value="' + esc(tele.hour) + '" required></label>' + chip('test', 'Gửi thử') + chip('unlink', 'Ngắt') : chip('connect', 'Liên kết Telegram')) + '</div>' : '');
  }
  const teleCall = (act, body = {}) => GDHomeShell.api('/api/ca-nhan/telegram/' + act, {method: 'POST', body});
  async function teleWait() {   // chờ anh bấm Start: hỏi máy chủ mỗi 3 giây, tối đa 10 phút
    if (!waiting || Date.now() > waiting) { if (waiting) { waiting = 0; teleBox('Hết giờ chờ, bấm liên kết lại.'); } return; }
    const now = await GDHomeShell.api('/api/ca-nhan/telegram').catch(() => null);
    if (now?.linked) { waiting = 0; tele = now; teleBox(); return GDHomeShell.toast('Đã liên kết Telegram.'); }
    setTimeout(teleWait, 3000);
  }
  $('tele').addEventListener('click', async event => {
    const b = event.target.closest('[data-tele]'), act = b?.dataset.tele; if (!act) return;
    if (act === 'unlink' && !await GDHomeShell.confirm({title: 'Ngắt Telegram?', message: 'Bot thôi nhắn mỗi sáng. Tin đã nhắn vẫn còn trong Telegram.', okText: 'Ngắt'})) return;
    b.disabled = true;
    try { const r = await teleCall(act); if (r.url) { waiting = Date.now() + 10 * 60e3; teleBox('', r.url); return teleWait(); } tele = r; teleBox(); if (act === 'test') GDHomeShell.toast('Đã gửi, xem trong Telegram.'); } catch (error) { teleBox(error.message); }
  });
  $('tele').addEventListener('change', async event => { if (!event.target.value) return; try { tele = await teleCall('time', {hour: event.target.value}); teleBox(); GDHomeShell.toast('Mỗi sáng nhắn lúc ' + tele.hour + '.'); } catch (error) { teleBox(error.message); } });
  teleBox(); GDHomeShell.api('/api/ca-nhan/telegram').then(r => { tele = r; teleBox(); }, () => { tele = {available: false}; teleBox(); });

  // Widget iPhone: tạo mã có khoá riêng để dán vào ứng dụng Scriptable; mã chỉ hiện lúc vừa tạo, máy chủ không giữ lại
  let wid = {}, widCode = '';
  function widBox(note = '') {
    const chip = (act, name) => '<button type="button" class="kt-chip" data-wid="' + act + '">' + name + '</button>';
    $('widget').innerHTML = (widCode ? '<ol class="lc-steps"><li>Cài ứng dụng miễn phí <a href="https://apps.apple.com/app/scriptable/id1405459188" target="_blank" rel="noopener">Scriptable</a> trên iPhone.</li><li>Bấm Copy mã.</li><li><a href="scriptable:///add">Mở Scriptable</a>, dán mã vào trang trống, đặt tên Lịch KTD, bấm Done.</li><li>Giữ ngón tay ở màn hình chính, thêm widget Scriptable. Giữ vào widget, chọn Sửa widget, mục Script chọn Lịch KTD.</li></ol><p class="kt-mute">Mã có khoá xem lịch của anh, đừng gửi cho người khác.</p>'
      : '<p class="kt-mute">' + (wid.linked === undefined ? 'Đang kiểm tra…' : wid.linked ? 'Đang dùng mã tạo ngày ' + vn(wid.at) + '. Widget tự lấy lịch mới khoảng 30 phút một lần, iPhone có thể giãn lâu hơn để tiết kiệm pin. Đổi mục Hiện trên lịch thì bấm Cập nhật mục hiện.' : 'Xem lịch ngay ở màn hình chính và màn hình khoá. Mở trang này trên iPhone để làm cho nhanh.') + '</p>') + (note ? '<p class="kt-error" role="alert">' + esc(note) + '</p>' : '') +
      '<div class="kt-chips">' + (widCode ? '<button type="button" class="kt-btn" data-wid="copy">Copy mã</button>' : '') + (wid.linked === undefined ? '' : wid.linked ? (widCode ? '' : chip('show', 'Cập nhật mục hiện') + chip('connect', 'Tạo mã mới')) + chip('unlink', 'Ngắt') : chip('connect', 'Tạo widget')) + '</div>';
  }
  $('widget').addEventListener('click', async event => {
    const b = event.target.closest('[data-wid]'), act = b?.dataset.wid; if (!act) return;
    if (act === 'copy') return GDHomeShell.copyText(widCode, 'Đã copy mã, dán vào Scriptable.');
    if (wid.linked && act !== 'show' && !await GDHomeShell.confirm(act === 'unlink' ? {title: 'Ngắt widget iPhone?', message: 'Widget thôi xem được lịch. Muốn dùng lại thì tạo mã mới.', okText: 'Ngắt'} : {title: 'Tạo mã mới?', message: 'Mã đang dùng trên iPhone hết hiệu lực, phải dán lại mã mới.', okText: 'Tạo mã mới'})) return;
    b.disabled = true;
    try { const {code = '', ...r} = await GDHomeShell.api('/api/ca-nhan/widget/' + act, {method: 'POST', body: {hide: [...hide]}}); wid = r; widCode = code.replace('__WEB__', location.origin); widBox(); if (act === 'show') GDHomeShell.toast('Widget sẽ hiện theo các mục đang bật.'); } catch (error) { widBox(error.message); }
  });
  widBox(); GDHomeShell.api('/api/ca-nhan/widget').then(r => { wid = r; widBox(); }, error => widBox(error.message));
  tools(); look(mode); loadWork();
})();
