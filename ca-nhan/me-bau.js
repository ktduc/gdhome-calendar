// Sổ nhắc mẹ bầu. Phần tính toán (SO) không đụng tới trang nên test được bằng Node; ngày là chuỗi yyyy-mm-dd
(() => {
  const DAY = 864e5;
  const num = day => { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY; };
  const ymd = n => new Date(n * DAY).toISOString().slice(0, 10);
  const pad = n => String(n).padStart(2, '0');
  const local = (now = new Date()) => ({day: now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()), time: pad(now.getHours()) + ':' + pad(now.getMinutes())});
  const vn = day => day.split('-').reverse().join('/');
  // Tuần thai: 40 tuần (280 ngày) tính ngược từ ngày dự sinh
  function pregnancy(due, today) {
    if (!due) return null;
    const start = num(due) - 280, days = num(today) - start;
    return {start, days, week: Math.max(0, Math.floor(days / 7)), day: Math.max(0, days) % 7, left: 280 - days, part: days < 98 ? 0 : days < 196 ? 1 : 2};
  }
  function dueError(due, today) {
    if (!due) return '';
    const {days, left} = pregnancy(due, today);
    if (days < 0) return 'Ngày dự sinh còn hơn 40 tuần nữa. Kiểm tra lại ngày và năm.';
    return left < -30 ? 'Ngày dự sinh đã qua hơn 1 tháng. Kiểm tra lại ngày và năm.' : '';
  }
  const minutes = time => +time.slice(0, 2) * 60 + +time.slice(3);
  const active = (data, today) => { const p = pregnancy(data.due, today); return data.rems.filter(r => (p?.week || 0) >= r.from).sort((a, b) => a.time.localeCompare(b.time)); };
  // Lời nhắc cần báo: tới giờ trong vòng 30 phút (máy ngủ / tab nền trễ vài phút vẫn báo), chưa làm, chưa bấm Để sau
  const ringing = (data, {day, time}, later = {}, at = Date.now()) => active(data, day).find(r => {
    const late = minutes(time) - minutes(r.time);
    return late >= 0 && late <= 30 && !(data.checks[day] || []).includes(r.id) && !(later[day + r.id] > at);
  });
  // Link tạo sự kiện Google Lịch (giờ Việt Nam). until = lặp hằng ngày tới hết ngày đó
  function calendarLink({title, day, time, length, details = '', until}) {
    const stamp = n => new Date(n).toISOString().replace(/[-:]/g, '').slice(0, 15), begin = num(day) * DAY + minutes(time) * 60e3;
    const q = new URLSearchParams({action: 'TEMPLATE', text: title, dates: stamp(begin) + '/' + stamp(begin + length * 60e3), ctz: 'Asia/Ho_Chi_Minh', details});
    if (until !== undefined) q.set('recur', 'RRULE:FREQ=DAILY' + (until ? ';UNTIL=' + until.replace(/-/g, '') + 'T165959Z' : ''));
    return 'https://calendar.google.com/calendar/render?' + q;
  }
  const SO = {pregnancy, dueError, ringing, active, calendarLink, ymd, num, local};
  if (typeof module === 'object' && module.exports) { module.exports = SO; return; }

  const AVOID = [
    ['Đồ uống, chất kích thích', ['Rượu, bia, kể cả lượng nhỏ', 'Thuốc lá và khói thuốc (tránh cả người hút cạnh mẹ)', 'Quá 200 mg caffeine mỗi ngày (khoảng 1–2 ly cà phê nhỏ)']],
    ['Thuốc', ['Tự ý uống thuốc, kể cả giảm đau (ibuprofen, aspirin), thuốc nam, thực phẩm chức năng chưa hỏi bác sĩ', 'Chụp X-quang, tiêm thuốc mà không báo đang mang thai']],
    ['Đồ ăn', ['Thịt, cá, trứng sống hoặc tái: gỏi, sushi, bò tái, trứng lòng đào', 'Sữa, phô mai chưa tiệt trùng; pa tê, thịt nguội ăn lạnh', 'Cá nhiều thuỷ ngân: cá kiếm, cá mập, cá thu vua, cá ngừ mắt to', 'Ăn nhiều gan động vật (thừa vitamin A)', 'Rau sống, trái cây rửa không kỹ', 'Đu đủ xanh, nhiều rau ngót (khuyến cáo dân gian, nhất là 3 tháng đầu)']],
    ['Sinh hoạt', ['Xông hơi, ngâm nước quá nóng', 'Khuân vác nặng, leo trèo, môn thể thao dễ ngã', 'Dọn phân mèo, làm vườn không đeo găng', 'Tiếp xúc hoá chất, thuốc trừ sâu, sơn', 'Nằm ngửa lâu từ tuần 28', 'Nhịn ăn, ăn kiêng giảm cân']]];
  const DO = [
    ['Dinh dưỡng', ['Uống axit folic, sắt, canxi đúng liều bác sĩ kê; không uống sắt cùng lúc với canxi hoặc sữa', 'Ăn chín, uống sôi; đủ đạm, rau xanh, trái cây', 'Uống 2–2,5 lít nước mỗi ngày']],
    ['Vận động, nghỉ ngơi', ['Đi bộ nhẹ hoặc yoga bầu khoảng 30 phút mỗi ngày nếu bác sĩ cho phép', 'Ngủ đủ 7–9 tiếng; từ tuần 28 nằm nghiêng trái']],
    ['Theo dõi', ['Khám đúng lịch, mang theo sổ khám thai', 'Từ tuần 28 đếm cử động thai mỗi ngày', 'Tiêm phòng theo lịch: uốn ván, ho gà (tuần 27–36), cúm']]];
  const PARTS = [
    ['3 tháng đầu', ['Uống axit folic mỗi ngày', 'Khám xác nhận thai và nghe tim thai', 'Ăn ít mỗi bữa, chia nhiều bữa nếu ốm nghén', 'Báo bác sĩ mọi thuốc đang dùng']],
    ['3 tháng giữa', ['Siêu âm hình thái tuần 20–22', 'Nghiệm pháp dung nạp đường tuần 24–28', 'Bắt đầu tiêm uốn ván theo hướng dẫn', 'Vận động nhẹ đều đặn']],
    ['3 tháng cuối', ['Đếm cử động thai mỗi ngày', 'Ngủ nghiêng trái', 'Chuẩn bị giỏ đồ đi sinh từ tuần 34', 'Khám hằng tuần từ tuần 36']]];
  const DANGER = ['Ra máu âm đạo', 'Đau bụng dữ dội hoặc bụng gò cứng liên tục', 'Rỉ hoặc ra nước âm đạo (có thể vỡ ối)', 'Thai máy ít hẳn: dưới 10 lần trong 2 giờ (từ tuần 28)', 'Đau đầu dữ dội, mờ mắt, phù mặt hoặc tay đột ngột', 'Sốt cao, co giật, khó thở'];
  const MILES = [
    [6, 8, 'Khám thai lần đầu', 'Xác nhận thai trong tử cung, nghe tim thai, tính ngày dự sinh'],
    [11, 13, 'Siêu âm độ mờ da gáy, Double test', 'Sàng lọc dị tật sớm; NIPT làm được từ tuần 10'],
    [15, 20, 'Triple test', 'Chỉ làm khi bác sĩ chỉ định'],
    [20, 22, 'Siêu âm hình thái', 'Kiểm tra cấu trúc các cơ quan của bé'],
    [20, 24, 'Tiêm uốn ván mũi 1', 'Con so thường tiêm 2 mũi, cách nhau ít nhất 1 tháng'],
    [24, 28, 'Nghiệm pháp dung nạp đường', 'Tầm soát tiểu đường thai kỳ, nhịn ăn trước khi làm'],
    [27, 36, 'Tiêm phòng ho gà', 'Bảo vệ bé những tháng đầu sau sinh'],
    [30, 32, 'Siêu âm tăng trưởng, Doppler', 'Xem cân nặng, nước ối, dây rốn'],
    [35, 37, 'Xét nghiệm liên cầu khuẩn nhóm B', 'Chuẩn bị cho ngày sinh'],
    [36, 40, 'Khám hằng tuần, đo tim thai', 'Theo dõi đến khi sinh']];
  const SUGGEST = [['07:30', 'Uống axit folic', 0], ['09:00', 'Uống viên sắt', 0], ['10:00', 'Uống nước', 0], ['14:00', 'Uống canxi (cách xa giờ uống sắt)', 0], ['17:30', 'Đi bộ nhẹ 30 phút', 0], ['20:00', 'Đếm cử động thai', 28], ['21:30', 'Đi ngủ, nằm nghiêng trái', 28]];

  const {data: first, load, send: post} = window.GDHomePrivate, esc = GDHomeShell.escape;
  const $ = id => document.getElementById('mb-' + id), root = document.querySelector('.mb');
  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => (b % 36).toString(36)).join('');
  const li = list => list.map(t => '<li>' + esc(t) + '</li>').join('');
  const icon = name => '<i data-lucide="' + name + '" aria-hidden="true"></i>';   // data-lucide="trash-2"
  let saved = first, data = structuredClone(first), today = local().day, waiting = 0, queue = Promise.resolve(), settingsTouched = false;
  const later = {};

  // Gửi lần lượt từng thay đổi; hỏng thì trả màn hình về bản server đang giữ
  const status = (state, detail) => GDHomeShell.saveStatus(document.getElementById('save-status'), state, detail);
  function send(op) {
    waiting++; status('saving');
    return queue = queue.then(() => post(op)).then(next => { saved = next; return true; }, error => { GDHomeShell.toast('Chưa lưu được: ' + error.message); return false; }).then(ok => {
      waiting--;
      if (!waiting) { data = structuredClone(saved); render(); status(ok ? 'saved' : 'error', ok ? '' : 'Thay đổi vừa rồi chưa lưu, làm lại giúp em.'); }
      return ok;
    });
  }
  // Mở lại trang / đổi tab về: lấy bản mới (điện thoại và máy tính cùng dùng)
  async function refresh() {
    if (waiting) return;
    try { const next = await load(); if (waiting) return; saved = next; data = structuredClone(next); render(); } catch { /* mất mạng: giữ bản đang xem */ }
  }

  function ring(p) {
    const arc = (from, to, color) => to > from ? '<circle cx="100" cy="100" r="82" fill="none" stroke="' + color + '" stroke-width="16" pathLength="280" stroke-dasharray="' + (to - from) + ' 280" stroke-dashoffset="' + -from + '" transform="rotate(-90 100 100)"/>' : '';
    const done = p ? Math.min(280, Math.max(0, p.days)) : 0;
    $('ring').setAttribute('aria-label', p ? 'Tuần ' + p.week + ' trên 40' : 'Chưa có ngày dự sinh');
    $('ring').innerHTML = [[0, 96], [98, 194], [196, 278]].map(([a, b]) => arc(a, b, 'var(--soft)') + arc(a, Math.min(b, done), 'var(--accent)')).join('') +
      '<text x="100" y="108" text-anchor="middle" font-size="58" font-weight="700" fill="var(--accent)">' + (p ? p.week : '?') + '</text><text x="100" y="134" text-anchor="middle" font-size="17" fill="var(--mute)">/ 40 tuần</text>';
  }
  function hero(p) {
    if (!p) return '<h2>Chưa có ngày dự sinh</h2><p class="mb-mute">Nhập ngày dự sinh để trang tự tính tuần thai, mốc khám và lời nhắc.</p><p><a class="mb-btn" href="#cai-dat">Nhập thông tin</a></p>';
    const date = new Intl.DateTimeFormat('vi-VN', {weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC'}).format(num(today) * DAY);
    const left = p.left > 0 ? 'Còn <b>' + p.left + ' ngày</b> đến dự sinh ' + vn(data.due) : p.left ? 'Đã qua dự sinh <b>' + -p.left + ' ngày</b>. Hãy liên hệ bác sĩ.' : '<b>Hôm nay là ngày dự sinh.</b>';
    return '<div class="mb-mute">' + date + '</div><div class="mb-week">Tuần ' + p.week + ' <small>+ ' + p.day + ' ngày</small></div><p><span class="mb-pill">' + PARTS[p.part][0] + '</span></p><p>' + left + '</p>' + (data.hosp ? '<p class="mb-mute">' + esc(data.hosp) + '</p>' : '');
  }
  const own = k => data.notes.filter(n => n.k === k);
  const groups = (list, k) => (own(k).length ? '<h3>Bác sĩ dặn riêng</h3><ul>' + own(k).map(n => '<li><div class="mb-own"><span>' + esc(n.t) + '</span>' + del('notes', n.id, n.t) + '</div></li>').join('') + '</ul>' : '') +
    list.map(([name, items]) => '<h3>' + name + '</h3><ul>' + li(items) + '</ul>').join('');
  const del = (kind, id, name) => '<button type="button" class="mb-del" data-del="' + kind + '" data-id="' + id + '" aria-label="Xoá ' + esc(name) + '" title="Xoá">' + icon('trash-2') + '</button>';
  const calendar = opts => '<a class="mb-chip" target="_blank" rel="noopener noreferrer" href="' + esc(calendarLink(opts)) + '">Google Lịch</a>';

  function render() {
    const focus = document.activeElement?.dataset?.key, p = pregnancy(data.due, today), week = p?.week || 0, done = data.checks[today] || [];
    $('title').textContent = data.mom ? 'Sổ nhắc của mẹ ' + data.mom : 'Sổ nhắc mẹ bầu';
    ring(p); $('hero').innerHTML = hero(p);
    $('today').innerHTML = active(data, today).map(r => '<li><label class="mb-task"><time>' + r.time + '</time><span>' + esc(r.title) + '</span><input type="checkbox" data-check="' + r.id + '" data-key="' + r.id + '"' + (done.includes(r.id) ? ' checked' : '') + '></label></li>').join('') ||
      '<li class="mb-mute">Chưa có lời nhắc nào cho hôm nay. Bấm “Sửa lời nhắc” để thêm, có sẵn gợi ý.</li>';
    const appts = [...data.appts].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), next = appts.find(a => a.date >= today);
    const wait = next && num(next.date) - num(today);
    $('next').innerHTML = '<h2>Lịch khám sắp tới</h2>' + (next ? '<p><b>' + esc(next.title) + '</b></p><p>' + (next.time ? next.time + ', ' : '') + vn(next.date) + ' <span class="mb-pill">' + (wait ? 'còn ' + wait + ' ngày' : 'hôm nay') + '</span></p>' + (next.place ? '<p class="mb-mute">' + esc(next.place) + '</p>' : '') : '<p class="mb-mute">Chưa có lịch hẹn.</p>') + '<a class="mb-link" href="#lich-kham">Xem lịch và mốc khám</a>';
    $('avoid-short').innerHTML = li([...own('avoid').map(n => n.t), 'Rượu bia, thuốc lá', 'Tự ý uống thuốc', 'Đồ sống, tái, chưa tiệt trùng', 'Xông hơi, khuân vác nặng']);
    $('now').innerHTML = li([...own('do').map(n => n.t), ...PARTS[p?.part || 0][1]]);
    $('danger').innerHTML = li(DANGER); $('avoid').innerHTML = groups(AVOID, 'avoid'); $('do').innerHTML = groups(DO, 'do');
    $('appts').innerHTML = appts.map(a => '<div class="mb-appt' + (a.date < today ? ' is-gone' : '') + '"><time>' + vn(a.date) + '<small>' + (a.time || 'cả ngày') + '</small></time><div><b>' + esc(a.title) + '</b>' + (a.place ? '<small>' + esc(a.place) + '</small>' : '') + '</div><div class="mb-appt-actions">' +
      (a.date < today ? '' : calendar({title: a.title, day: a.date, time: a.time || '08:00', length: 60, details: a.place})) + del('appts', a.id, a.title) + '</div></div>').join('') || '<p class="mb-mute">Chưa có lịch hẹn nào.</p>';
    $('miles').innerHTML = MILES.map(([a, b, name, note], i) => {
      const state = !p ? '' : week > b ? 'is-past' : week >= a ? 'is-now' : '', booked = data.appts.find(x => x.title === name);
      return '<li class="' + state + '"><b>Tuần ' + a + '–' + b + '</b><div><b>' + name + '</b> ' + (state === 'is-now' ? '<span class="mb-pill">Đến lúc</span>' : '') + '<small>' + note + (p ? '<br>' + vn(ymd(p.start + a * 7)) + ' đến ' + vn(ymd(p.start + b * 7 + 6)) + (state === 'is-past' ? ' (đã qua)' : '') : '') + '</small></div>' +
        (booked ? '<span class="mb-pill mb-booked">Đã đặt ' + vn(booked.date).slice(0, 5) + '</span>' : p && state !== 'is-past' ? '<button type="button" class="mb-chip" data-mile="' + i + '">Đặt lịch</button>' : '') + '</li>';
    }).join('');
    const until = p ? ymd(num(data.due) + 14) : '';
    $('rems').innerHTML = [...data.rems].sort((a, b) => a.time.localeCompare(b.time)).map(r => '<li class="mb-line"><time>' + r.time + '</time><span>' + esc(r.title) + (r.from ? '<small>từ tuần ' + r.from + '</small>' : '') + '</span>' +
      calendar({title: r.title, day: p && week < r.from ? ymd(p.start + r.from * 7) : today, time: r.time, length: 15, until}) + del('rems', r.id, r.title) + '</li>').join('') || '<li class="mb-mute">Chưa có lời nhắc nào.</li>';
    $('sugs').innerHTML = SUGGEST.map((s, i) => data.rems.some(r => r.title === s[1]) ? '' : '<button type="button" class="mb-chip" data-suggest="' + i + '">' + s[0] + ' ' + s[1] + (s[2] ? ' (từ tuần ' + s[2] + ')' : '') + '</button>').join('') || '<span class="mb-mute">Đã thêm hết gợi ý.</span>';
    if (!settingsTouched) for (const k of ['mom', 'due', 'hosp']) $('f-set').elements[k].value = data[k];
    GDHomeShell.icons();
    if (focus) root.querySelector('[data-key="' + focus + '"]')?.focus({preventScroll: true});
    alarm();
  }

  // Đến giờ nhắc khi trang đang mở
  function alarm() {
    const r = ringing(data, local(), later), box = $('banner');
    if (r && box.dataset.id !== r.id) box.innerHTML = '<h2>Đến giờ rồi mẹ ơi</h2><p>' + r.time + ' ' + esc(r.title) + '</p><div><button type="button" class="mb-btn" data-alarm="done">Đã xong</button><button type="button" class="mb-btn" data-alarm="later">Để sau 10 phút</button></div>';
    box.dataset.id = r?.id || ''; box.hidden = !r;
  }
  function check(id, done) {
    data.checks[today] = (data.checks[today] || []).filter(x => x !== id).concat(done ? [id] : []);
    render(); send({check: {day: today, id, done}});
  }
  setInterval(() => { const now = local().day; if (now !== today) { today = now; render(); } else alarm(); }, 20e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { today = local().day; refresh(); } });

  root.addEventListener('change', event => {
    const el = event.target;
    if (el.dataset.check) check(el.dataset.check, el.checked);
    if (el.name === 'lmp' && el.value) { $('f-set').elements.due.value = ymd(num(el.value) + 280); $('set-error').textContent = ''; }
  });
  root.addEventListener('click', async event => {
    const button = event.target.closest('button'); if (!button) return;
    const {del: kind, id, suggest, mile, alarm: answer} = button.dataset;
    if (kind) {
      if (await GDHomeShell.confirm({title: 'Xoá mục này?', message: data[kind].find(x => x.id === id)?.[kind === 'notes' ? 't' : 'title'] || '', okText: 'Xoá', danger: true})) send({kind, del: id});
    } else if (suggest) {
      const [time, title, from] = SUGGEST[suggest]; button.disabled = true; send({kind: 'rems', item: {id: uid(), time, title, from}});
    } else if (mile) {
      const form = $('f-appt'), p = pregnancy(data.due, today), f = form.elements;
      f.title.value = MILES[mile][2]; f.date.value = ymd(Math.max(num(today), p.start + MILES[mile][0] * 7));
      form.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'center'}); f.date.focus({preventScroll: true});
    } else if (answer) {
      const current = $('banner').dataset.id;
      if (answer === 'done') check(current, true); else { later[today + current] = Date.now() + 10 * 60e3; alarm(); }
    }
  });
  // Form thêm: gửi được mới xoá chữ đã gõ; giữ id tới khi gửi được nên bấm lại không tạo 2 mục
  for (const [name, kind] of [['f-appt', 'appts'], ['f-rem', 'rems'], ['f-note', 'notes']]) $(name).addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget, button = form.querySelector('.mb-btn'), item = Object.fromEntries(new FormData(form));
    item.id = form.dataset.id ||= uid(); button.disabled = true;
    if (await send({kind, item})) { form.reset(); delete form.dataset.id; }
    button.disabled = false;
  });
  $('f-set').addEventListener('input', () => { settingsTouched = true; });
  $('f-set').addEventListener('submit', async event => {
    event.preventDefault();
    const f = event.currentTarget.elements, error = dueError(f.due.value, today);
    $('set-error').textContent = error;
    if (error) return f.due.focus();
    if (await send({set: {mom: f.mom.value, due: f.due.value, hosp: f.hosp.value}})) { settingsTouched = false; f.lmp.value = ''; render(); location.hash = 'hom-nay'; }
  });

  function route() {
    const views = [...root.querySelectorAll('[data-view]')], want = location.hash.slice(1), view = views.some(v => v.dataset.view === want) ? want : 'hom-nay';
    for (const v of views) v.hidden = v.dataset.view !== view;
    root.querySelectorAll('.mb-nav a').forEach(a => a.getAttribute('href') === '#' + view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  route(); render(); status('saved');
})();
