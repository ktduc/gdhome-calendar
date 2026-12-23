// Màn hình Lịch cá nhân; gộp các nguồn ở lich-tinh.js. Lịch công việc chỉ đọc, không có đường nào ghi ngược lại
(() => {
  const {collect, monthRange} = window.GDHomeLich, {num, ymd} = window.GDHomeNuoiCon, {canChi} = window.GDHomeGiaPha, kho = window.GDHomePrivate, {send, also} = kho, esc = GDHomeShell.escape;
  const $ = id => document.getElementById('lc-' + id), root = document.querySelector('.lc'), box = $('dialog'), SHOW = {care: 'Khám, tiêm', gio: 'Ngày giỗ', work: 'Lịch công việc'}, DOT = {care: 'var(--kt-care)', gio: 'var(--kt-gio)', work: 'var(--mute)'}, REP = {'': 'Không lặp', w: 'Hằng tuần', m: 'Hằng tháng', y: 'Hằng năm, ngày dương', l: 'Hằng năm, ngày âm'};
  const day = () => new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'}), vn = d => d.split('-').reverse().join('/'), week = d => ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][(num(d) + 4) % 7];
  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => (b % 36).toString(36)).join(''), icon = name => '<i data-lucide="' + name + '"></i>', dot = c => /^#[0-9a-f]{3,8}$/i.test(c) ? ' style="--dot:' + c + '"' : '';
  const KEY = 'ktd-lich-an';   // nguồn đang ẩn, nhớ theo từng máy
  let today = day(), pick = today, month = today.slice(0, 7), work = null, workError = '', hide = new Set((localStorage.getItem(KEY) || '').split(',').filter(k => SHOW[k]));
  const src = () => ({lich: kho.data, mebau: also['me-bau'], nuoicon: also['nuoi-con'], giapha: also['gia-pha'], work: hide.has('work') ? null : work, holiday: window.getVnHolidayInfo});
  const days = (from, to) => collect(src(), from, to).map(d => ({...d, items: d.items.filter(x => !hide.has(x.kind))}));
  const lunar = l => l.d + '/' + l.m + (l.leap ? ' nhuận' : '');

  const once = d => d.items.filter(x => x.first !== false).map(x => x.end ? {...x, title: x.title + ', đến ' + vn(x.end).slice(0, 5)} : x);   // việc nhiều ngày chỉ kể ngày đầu
  function row(x) {
    const inner = (x.time ? '<b>' + x.time + '</b> ' : '') + '<b>' + esc(x.title) + '</b>' + (x.place || x.note ? '<small>' + esc([x.place, x.note].filter(Boolean).join('. ')) + '</small>' : '');
    return '<li>' + (x.kind === 'own' ? '<button type="button" class="lc-row" data-edit="' + x.id + '">' + inner + '</button>' : '<a class="lc-row is-' + x.kind + '" href="/ktd/' + x.href + '">' + inner + '</a>') + '</li>';
  }
  function grid() {
    const [from, to] = monthRange(month), list = days(from, to), rows = list.length / 7, room = matchMedia('(max-width:860px)').matches ? 4 : Math.max(1, Math.floor(($('grid').clientHeight / rows - 34) / 22));
    $('grid').innerHTML = list.map(d => {
      const all = [...d.items.map(x => '<span class="lc-ev is-' + x.kind + '">' + (x.time ? x.time + ' ' : '') + esc(x.title) + '</span>'), ...d.work.map(t => '<span class="lc-ev is-work"' + dot(t.color) + '>' + esc(t.title) + '</span>')], cut = all.length > room ? Math.max(0, room - 1) : all.length;
      const label = week(d.day) + ' ' + vn(d.day) + ', âm lịch ' + lunar(d.lunar) + (d.holiday ? ', ' + d.holiday : '') + (d.items.length ? ', ' + d.items.length + ' việc riêng' : '') + (d.work.length ? ', ' + d.work.length + ' việc công ty' : '');
      return '<button type="button" class="lc-cell' + (d.day.slice(0, 7) === month ? '' : ' is-out') + (d.day === today ? ' is-today' : '') + (d.holiday || week(d.day) === 'Chủ nhật' ? ' is-red' : '') + '" data-day="' + d.day + '" aria-pressed="' + (d.day === pick) + '" aria-label="' + esc(label) + '"><span class="lc-num"><b>' + +d.day.slice(8) + '</b><small' + (d.lunar.d === 1 ? ' class="is-first"' : '') + '>' + (d.lunar.d === 1 || d.day.slice(8) === '01' ? lunar(d.lunar) : d.lunar.d) + '</small>' + (d.holiday ? '<em>' + esc(d.holiday) + '</em>' : '') + '</span>' +
        all.slice(0, cut).join('') + (cut < all.length ? '<span class="lc-more">+' + (all.length - cut) + ' việc nữa</span>' : '') + '</button>';
    }).join('');
  }
  function side() {
    const [d] = days(pick, pick), wait = num(pick) - num(today);
    $('day').innerHTML = '<div class="lc-date">' + week(pick) + ', ' + vn(pick) + '</div><p class="kt-mute">Âm lịch ' + lunar(d.lunar) + ' năm ' + canChi(d.lunar.y) + (wait ? ', ' + (wait > 0 ? 'còn ' + wait + ' ngày' : Math.abs(wait) + ' ngày trước') : ', hôm nay') + (d.holiday ? '. ' + esc(d.holiday) : '') + '</p>' +
      '<ul class="lc-list">' + (d.items.map(row).join('') || '<li><p class="kt-mute lc-row" style="--dot:transparent">Chưa có việc riêng.</p></li>') + '</ul><button type="button" class="kt-chip" data-new>' + icon('plus') + 'Thêm vào ngày này</button>' +
      (hide.has('work') ? '' : '<h3>Lịch công việc' + (d.work.length ? ' (' + d.work.length + ')' : '') + ', chỉ xem</h3>' + (workError ? '<p class="kt-mute">Chưa lấy được lịch công việc: ' + esc(workError) + '</p>' : '<ul class="lc-list">' + (d.work.map(t => '<li><div class="lc-row"' + dot(t.color) + '>' + esc(t.title) + '<small>' + esc([t.cal, t.start === t.end ? '' : vn(t.start).slice(0, 5) + ' đến ' + vn(t.end).slice(0, 5)].filter(Boolean).join(', ')) + '</small></div></li>').join('') || '<li><p class="kt-mute lc-row" style="--dot:transparent">' + (work ? 'Không có việc công ty.' : 'Đang tải…') + '</p></li>') + '</ul>'));
    $('soon').innerHTML = days(ymd(num(today) + 1), ymd(num(today) + 30)).map(x => ({...x, items: once(x)})).filter(x => x.items.length).slice(0, 12).map(x => '<li><time>' + vn(x.day).slice(0, 5) + '<small>còn ' + (num(x.day) - num(today)) + ' ngày</small></time><div>' + x.items.map(i => '<div class="kt-ev is-' + i.kind + '"><span>' + (i.time ? i.time + ' ' : '') + esc(i.title) + '</span></div>').join('') + '</div></li>').join('') || '<li class="kt-mute" style="display:block">Chưa có gì.</li>';
  }
  function render() {
    const focus = root.contains(document.activeElement) && document.activeElement.dataset.day;
    $('title').textContent = 'Tháng ' + +month.slice(5) + ', ' + month.slice(0, 4);
    grid(); side(); GDHomeShell.icons();
    if (focus) root.querySelector('[data-day="' + pick + '"]')?.focus({preventScroll: true});
  }
  $('show').innerHTML = Object.entries(SHOW).map(([k, name]) => '<label class="kt-inline" style="--dot:' + DOT[k] + '"><input type="checkbox" data-show="' + k + '"' + (hide.has(k) ? '' : ' checked') + '>' + name + '</label>').join('');
  async function loadWork() {
    if (hide.has('work') || work) return;
    try { const r = await GDHomeShell.api('/api/schedule'); work = r.data || {tasks: [], calendars: []}; workError = ''; } catch (error) { workError = error.message; }
    render();
  }
  function go(to) { pick = to; month = to.slice(0, 7); render(); }
  function open(e) {
    const v = e || {id: uid(), title: '', date: pick, end: '', time: '', rep: '', place: '', note: ''}, input = (name, label, more) => '<label>' + label + '<input name="' + name + '" value="' + esc(v[name]) + '" ' + more + '></label>';
    box.innerHTML = '<form data-id="' + v.id + '"><h2 id="lc-dialog-name">' + (e ? 'Sửa việc' : 'Thêm việc') + '</h2>' + input('title', 'Nội dung', 'required maxlength="200" autocomplete="off"') + '<div class="kt-row">' + input('date', 'Ngày', 'type="date" required') + input('time', 'Giờ, bỏ trống là cả ngày', 'type="time"') + '</div><div class="kt-row"><label>Lặp lại<select name="rep">' + Object.entries(REP).map(([k, n]) => '<option value="' + k + '"' + (k === v.rep ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>' + input('end', 'Đến ngày, nếu nhiều ngày', 'type="date"') + '</div>' +
      input('place', 'Nơi', 'maxlength="200"') + input('note', 'Ghi chú', 'maxlength="2000"') + '<p class="kt-error" role="alert"></p><div class="kt-chips"><button class="kt-btn">Lưu</button>' + (e ? '<button type="button" class="kt-chip" data-del="' + e.id + '">Xoá</button>' : '') + '<button type="button" class="kt-chip" data-close>Đóng</button></div></form>';
    lock(); box.showModal(); if (!e) box.querySelector('[name=title]').focus();
  }
  const lock = () => { const f = box.querySelector('form').elements; f.end.disabled = !!f.rep.value; f.end.min = f.date.value; };
  box.addEventListener('change', lock);
  box.addEventListener('submit', async event => {
    event.preventDefault(); const f = event.target, x = Object.fromEntries(new FormData(f)), b = f.querySelector('.kt-btn'), error = f.querySelector('.kt-error');
    error.textContent = x.end && x.end < x.date ? 'Ngày kết thúc phải sau ngày bắt đầu.' : ''; if (error.textContent) return f.elements.end.focus();
    b.disabled = true; if (await send({event: {...x, id: f.dataset.id}})) { box.close(); go(x.date); } b.disabled = false;
  });
  let down = false;
  box.addEventListener('pointerdown', event => { down = event.target === box; });
  root.addEventListener('click', async event => {
    if (event.target === box) { if (down) box.close(); return; }
    const b = event.target.closest('button'), d = b?.dataset; if (!b) return;
    if (d.day) go(d.day);
    else if (d.go === '0') go(today);
    else if (d.go) { const at = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 1 + +d.go, 1)).toISOString().slice(0, 10); go(at.slice(0, 7) === today.slice(0, 7) ? today : at); }
    else if ('new' in d) open();
    else if (d.edit) open(kho.data.events.find(e => e.id === d.edit));
    else if ('close' in d) box.close();
    else if (d.del) { const e = kho.data.events.find(x => x.id === d.del); if (await GDHomeShell.confirm({title: 'Xoá việc này?', message: e.title + (e.rep ? '. Xoá cả các lần lặp.' : ''), okText: 'Xoá', danger: true})) { box.close(); send({del: d.del}); } }
  });
  root.addEventListener('dblclick', event => { if (event.target.closest('[data-day]')) open(); });
  $('grid').addEventListener('keydown', event => { const n = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7}[event.key]; if (n) { event.preventDefault(); go(ymd(num(pick) + n)); } });
  $('show').addEventListener('change', event => { const k = event.target.dataset.show; hide[event.target.checked ? 'delete' : 'add'](k); localStorage.setItem(KEY, [...hide].join(',')); render(); loadWork(); });
  kho.onchange = () => { if (today !== day()) today = day(); render(); };
  let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(grid, 150); });
  render(); loadWork();
})();
