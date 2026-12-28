// Màn hình Hành trình nuôi con; nội dung và phần tính ở nuoi-con-tinh.js
(() => {
  const NC = window.GDHomeNuoiCon, {STAGES, NEED, KIND, where, plan, goods, budget, range, money, num} = NC;
  const kho = window.GDHomePrivate, {send} = kho, esc = GDHomeShell.escape, $ = id => document.getElementById('nc-' + id), root = document.querySelector('.nc'), box = $('dialog');
  const due = kho.also['me-bau'].due, vn = d => d.split('-').reverse().join('/'), li = list => '<ul>' + list.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>';
  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => (b % 36).toString(36)).join(''), FIRST = 'be1a';   // bé đầu tiên: dấu tích trước khi nhập tên vẫn giữ
  const day = () => new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'});
  let data = kho.data, today = day(), kidId = '', pick = -1, need = ['can', 'nen'], opened = null, editing = '';
  const kids = () => data.kids.length ? data.kids : [{id: FIRST, name: '', sex: '', birth: '', due: ''}];
  const kid = () => kids().find(k => k.id === kidId) || kids()[0];
  const marks = () => data.marks[kid().id] || {};
  const icon = name => '<i data-lucide="' + name + '" aria-hidden="true"></i>';   // data-lucide="trash-2" data-lucide="pencil" data-lucide="plus"

  function shotRow(p) {
    const m = marks()[p.key], late = !m && p.to < today, now = !m && p.from <= today && !late;
    return '<label class="kt-inline nc-shot"><input type="checkbox" data-shot="' + p.key + '"' + (m ? ' checked' : '') + '><span><b>' + esc(p.name) + '</b><small> ' + esc([KIND[p.kind], p.note].filter(Boolean).join('. ')) + '</small></span><span class="nc-when">' +
      (m ? 'Xong ' + (m.d ? vn(m.d) : '') : (late ? (p.week ? '<span class="kt-mute">Đã qua </span>' : '<span class="kt-pill nc-late">Quá hẹn</span>') : now ? '<span class="kt-pill">Đến lúc</span>' : '') + '<span>' + (p.from === p.to ? vn(p.from) : 'từ ' + vn(p.from)) + '</span>') + '</span></label>';
  }
  function now(w) {
    const k = kid();
    if (!w) return '<div class="kt-card kt-hero"><svg viewBox="0 0 200 200" aria-hidden="true">' + NC.ring([0, 98, 196, 280], 0, '?', '/ 40 tuần') + '</svg><div><h2>Chưa có ngày sinh hoặc ngày dự sinh</h2><p class="kt-mute">Nhập một trong hai để trang biết bé đang ở giai đoạn nào và tính ngày tiêm, khám.</p><p><a class="kt-btn" href="#be">Nhập thông tin bé</a></p></div></div>';
    const s = STAGES[w.i], next = STAGES[w.i + 1], n = w.months, year = Math.floor(n / 12), wait = d => { const left = num(d) - num(today); return vn(d) + (left > 0 ? ', còn ' + left + ' ngày' : left ? ', đã đến hẹn' : ', hôm nay'); };
    // chưa sinh: vòng 40 tuần chia 3; dưới 1 tuổi: vòng 12 tháng; lớn hơn: vòng 18 năm chia theo giai đoạn
    const ring = !w.born ? NC.ring([0, 98, 196, 280], 280 - w.left, w.week, '/ 40 tuần') : n < 12 ? NC.ring([0, 1, 3, 6, 9, 12], n + .5, n, '/ 12 tháng') : NC.ring([0, 12, 24, 36, 72, 120, 156, 216], n, year, '/ 18 tuổi');
    const date = new Intl.DateTimeFormat('vi-VN', {weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC'}).format(num(today) * 864e5);
    const soon = plan(k, due).filter(p => !marks()[p.key] && p.to >= today).sort((a, b) => a.from < b.from ? -1 : 1).slice(0, 2);
    return '<div class="kt-card kt-hero"><svg viewBox="0 0 200 200" role="img" aria-label="' + esc(w.text) + '">' + ring + '</svg><div><div class="kt-mute">' + (k.name ? esc(k.name) + ', ' : '') + date + '</div><div class="kt-week">' + (w.born ? w.text : 'Tuần ' + w.week + ' <small>+ ' + w.day + ' ngày</small>') + '</div><p><span class="kt-pill">' + s.name + '</span></p><p>' +
      (w.born ? 'Sinh ngày ' + vn(k.birth) : w.left > 0 ? 'Còn <b>' + w.left + ' ngày</b> đến dự sinh ' + vn(w.due) : w.left ? 'Đã qua dự sinh <b>' + -w.left + ' ngày</b>. Bé sinh rồi thì nhập ngày sinh.' : '<b>Hôm nay là ngày dự sinh.</b>') + '</p></div></div>' +
      '<div class="kt-card"><h2>Sắp tới</h2><ul class="nc-next">' + (next && (w.born || w.left > 0) ? '<li><b>Sang giai đoạn ' + next.name + '</b><span>' + wait(w.next) + '</span></li>' : '') + soon.map(p => '<li><b>' + esc(p.name) + '</b><span>' + wait(p.from) + '</span></li>').join('') + '</ul>' + (w.born ? '' : '<a class="kt-link" href="/ktd/me-bau">Mở Sổ nhắc mẹ bầu</a>') + '</div>';
  }
  function stage(i) {
    const s = STAGES[i], end = STAGES[i + 1]?.months?.[0] ?? 999, shots = plan(kid(), due).filter(p => s.months ? p.month >= s.months[0] && p.month < end : p.week >= s.weeks[0] && p.week <= s.weeks[1]), sum = budget(goods(s, data.items), marks(), need);
    const card = (name, body, more = '') => body ? '<div class="kt-card ' + more + '"><h2>' + name + '</h2>' + body + '</div>' : '';
    return '<h2 class="nc-stage-head">' + s.name + ' <span class="kt-mute">' + s.when + '. ' + s.sum + '</span></h2><div class="nc-cols"><div>' + card('Nên làm', li(s.care)) + card('Giấc ngủ', s.sleep ? '<p>' + s.sleep + '</p>' : '') + card('Bé thường làm được', s.miles ? li(s.miles) + '<p class="kt-mute">Chậm một mốc thì hỏi bác sĩ khi khám. Sinh non hơn 3 tuần thì tính theo ngày dự sinh.</p>' : '') + '</div><div>' +
      card(s.months ? 'Đưa bé đi khám ngay nếu' : 'Đi viện ngay nếu', li(s.danger), 'nc-danger') + card('Tiêm và khám', shots.map(shotRow).join('')) +
      card('Đồ cần mua', '<p>' + (sum.left ? 'Còn ' + sum.left + ' món, khoảng <b>' + range(sum.lo, sum.hi) + '</b>.' : 'Đã đủ đồ giai đoạn này.') + (sum.paid ? ' Đã mua ' + money(sum.paid) + '.' : '') + '</p><a class="kt-link" href="#do-mua" data-goods="' + s.id + '">Xem danh sách</a>') + '</div></div>';
  }
  function itemRow(s, g) {
    const m = marks()[g.key] || {}, id = ' data-key="' + g.key + '"';
    return '<div class="nc-item' + (m.s === 'bo' ? ' is-skip' : '') + '"' + id + '><input type="checkbox" data-have' + (m.s === 'co' ? ' checked' : '') + ' aria-label="Đã có ' + esc(g.name) + '"><span class="nc-name"><b>' + esc(g.name) + '</b>' + (g.note ? '<small> ' + esc(g.note) + '</small>' : '') + '</span><span class="nc-need is-' + g.need + '">' + NEED[g.need] + '</span>' +
      '<span class="nc-est">' + (g.hi ? range(g.lo, g.hi) : 'Chưa có giá') + (g.each ? '<small> ' + range(g.each[0], g.each[1]) + ' × ' + g.each[2] + '</small>' : '') + '</span><span class="nc-paid">' + (m.s === 'co' ? '<input type="text" inputmode="numeric" data-paid value="' + (m.p || '') + '" placeholder="nghìn đồng" aria-label="Giá thật ' + esc(g.name) + ', nghìn đồng" title="Giá thật, nghìn đồng">' : '') + '</span>' +
      '<span class="nc-skip">' + (g.own ? '<button type="button" class="kt-chip" data-edit="' + g.key + '" aria-label="Sửa ' + esc(g.name) + '">Sửa</button>' : m.s === 'co' ? '' : '<button type="button" class="kt-chip" data-skip aria-pressed="' + (m.s === 'bo') + '">' + (m.s === 'bo' ? 'Mua lại' : 'Không mua') + '</button>') + '</span></div>';
  }
  function shopping(w) {
    const all = STAGES.map(s => ({s, list: goods(s, data.items)})), sum = (from, to) => budget(all.slice(from, to).flatMap(x => x.list), marks(), need);
    const tile = (name, b) => '<div class="kt-card"><span class="kt-mute">' + name + '</span><strong>' + (b.left ? range(b.lo, b.hi) : 'Đã đủ') + '</strong><small>còn ' + b.left + ' món' + (b.paid ? ', đã mua ' + money(b.paid) : '') + '</small></div>';
    const at = w ? w.i : 0; opened ??= new Set([STAGES[at].id]);
    $('sums').innerHTML = tile('Trước khi sinh', sum(0, 3)) + tile('Năm đầu', sum(3, 8)) + tile('1 đến 6 tuổi', sum(8, 11)) + tile('6 đến 18 tuổi', sum(11));
    $('need').innerHTML = Object.entries(NEED).map(([k, name]) => '<button type="button" class="kt-chip" data-need="' + k + '" aria-pressed="' + need.includes(k) + '">' + name + '</button>').join('');
    $('goods').innerHTML = all.map(({s, list}) => { const b = budget(list, marks(), need); return '<details class="kt-card nc-group" data-stage="' + s.id + '"' + (opened.has(s.id) ? ' open' : '') + '><summary>' + s.name + (s === STAGES[at] && w ? ' <span class="kt-pill">Hiện tại</span>' : '') + '<span class="kt-mute">' + b.got + '/' + b.all + ' món</span><span>' + (b.left ? range(b.lo, b.hi) : 'Đã đủ') + '</span></summary>' +
      list.map(g => itemRow(s, g)).join('') + '<div class="nc-add"><button type="button" class="kt-chip" data-new="' + s.id + '">' + icon('plus') + 'Thêm món</button></div></details>'; }).join('');
  }
  function people() {
    $('list').innerHTML = data.kids.map(k => '<div class="kt-card nc-kid"><div><b>' + esc(k.name) + '</b><small> ' + (k.birth ? 'sinh ' + vn(k.birth) : k.due || due ? 'dự sinh ' + vn(k.due || due) : 'chưa có ngày') + '</small></div><button type="button" class="kt-chip" data-kid-edit="' + k.id + '">Sửa</button><button type="button" class="kt-del" data-kid-del="' + k.id + '" aria-label="Xoá ' + esc(k.name) + '" title="Xoá">' + icon('trash-2') + '</button></div>').join('') ||
      '<div class="kt-card"><h2>Chưa có bé nào</h2><p class="kt-mute">' + (due ? 'Trang đang tính theo ngày dự sinh ' + vn(due) + ' trong Sổ nhắc mẹ bầu. Bé sinh ra thì thêm tên và ngày sinh, dấu đã tích vẫn giữ.' : 'Thêm bé để trang tính tuổi, mốc tiêm và khám.') + '</p></div>';
    $('due-note').textContent = due ? 'Bỏ trống thì lấy ' + vn(due) + ' từ Sổ nhắc.' : '';
    $('kid-head').textContent = editing ? 'Sửa thông tin bé' : 'Thêm bé'; const stop = root.querySelector('[data-kid-new]'); stop.classList.toggle('is-dim', !editing); stop.inert = !editing;
  }
  function render() {
    const active = document.activeElement, back = active?.closest?.('.nc-item')?.dataset.key, part = active?.hasAttribute?.('data-paid') ? '[data-paid]' : active?.hasAttribute?.('data-have') ? '[data-have]' : '', shot = active?.dataset?.shot;
    const k = kid(), w = where(k, due, today), at = pick < 0 ? w?.i || 0 : pick, shots = plan(k, due), ages = [...new Set(shots.map(p => p.age))];
    $('kids').innerHTML = data.kids.length > 1 ? data.kids.map(x => '<button type="button" class="kt-chip" data-kid="' + x.id + '" aria-pressed="' + (x === k) + '">' + esc(x.name) + '</button>').join('') : '';
    $('now').innerHTML = now(w);
    $('steps').innerHTML = STAGES.map((s, i) => '<button type="button" data-step="' + i + '" class="' + (w && i < w.i ? 'is-past' : w && i === w.i ? 'is-now' : '') + '" aria-pressed="' + (i === at) + '">' + s.name + '<small>' + s.when + '</small></button>').join('');
    $('stage').innerHTML = stage(at);
    $('shot-lead').textContent = !shots.length ? 'Nhập ngày sinh hoặc ngày dự sinh ở Thông tin bé để tính ngày.' : (k.birth ? 'Ngày tính theo ngày sinh ' + vn(k.birth) + '.' : 'Bé chưa sinh, ngày đang tính tạm theo dự sinh.') + ' Tiêm hay khám xong thì tích vào ô. Các mốc chưa tích tự hiện ở Lịch cá nhân.';
    $('shots').innerHTML = ages.map(a => '<div class="kt-card"><h2>' + a + '</h2>' + shots.filter(p => p.age === a).map(shotRow).join('') + '</div>').join('');
    shopping(w); people(); GDHomeShell.icons();
    if (back && part) root.querySelector('.nc-item[data-key="' + back + '"] ' + part)?.focus({preventScroll: true});
    if (shot) [...root.querySelectorAll('[data-shot="' + shot + '"]')].find(e => e.checkVisibility())?.focus({preventScroll: true});
  }
  function step() { const row = $('steps'), on = row.querySelector('[aria-pressed=true]'); row.scrollLeft = on.offsetLeft - row.offsetLeft - 30; }
  // Ghi dấu ngay trên màn hình rồi mới gửi; gửi hỏng thì khung chung trả về bản server
  function mark(key, m) {
    const id = kid().id, all = data.marks[id] ||= {};
    if (m.s) all[key] = m; else delete all[key];
    render(); send({mark: {kid: id, key, ...m}});
  }
  kho.onchange = () => { data = kho.data; today = day(); render(); };

  function openItem(stageId, x) {
    box.innerHTML = '<form data-stage="' + stageId + '" data-id="' + (x?.id || uid()) + '"><h2 id="nc-dialog-name">' + (x ? 'Sửa món' : 'Thêm món') + ', ' + STAGES.find(s => s.id === stageId).name + '</h2><label>Tên món<input name="name" required maxlength="200" value="' + esc(x?.name || '') + '"></label><div class="kt-row"><label>Mức cần<select name="need">' +
      Object.entries(NEED).map(([k, n]) => '<option value="' + k + '"' + (k === (x?.need || 'can') ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label><label>Giá dự kiến, nghìn đồng<input name="price" type="number" min="0" inputmode="numeric" value="' + (x?.price || '') + '"></label></div><label>Ghi chú<input name="note" maxlength="300" value="' + esc(x?.note || '') + '"></label>' +
      '<div class="kt-chips"><button class="kt-btn">Lưu</button>' + (x ? '<button type="button" class="kt-chip" data-del-item="' + x.id + '">Xoá món</button>' : '') + '<button type="button" class="kt-chip" data-close>Đóng</button></div></form>';
    box.showModal();
  }
  function fillKid(k) { editing = k?.id || ''; const f = $('f-kid').elements; for (const n of ['name', 'sex', 'birth', 'due']) f[n].value = k?.[n] || ''; people(); GDHomeShell.icons(); if (k) f.name.focus(); }

  const labelOf = el => el.querySelector('b').textContent;
  GDHomeShell.onMenu(root, '.nc-item', el => { const c = el.querySelector('[data-have]'); return [labelOf(el), [[c.checked ? 'Bỏ đánh dấu đã mua' : 'Đánh dấu đã mua', () => c.click()], c.checked && ['Ghi giá thật', () => el.querySelector('[data-paid]').focus()], ...GDHomeShell.rowActs(el, 'button').map(x => [x[0].startsWith('Sửa') ? 'Sửa món' : x[0], x[1]]), ['Copy tên món', () => GDHomeShell.copyText(labelOf(el))]]]; });
  GDHomeShell.onMenu(root, '.nc-shot', el => { const c = el.querySelector('[data-shot]'); return [labelOf(el), [[c.checked ? 'Bỏ đánh dấu xong' : 'Đánh dấu đã xong', () => c.click()], ['Xem trong Lịch cá nhân', '/ktd/lich'], ['Copy nội dung', () => GDHomeShell.copyText(el.querySelector('span').textContent.trim())]]]; });
  GDHomeShell.onMenu(root, '.nc-kid', el => [labelOf(el), GDHomeShell.rowActs(el)]);
  let down = false;
  box.addEventListener('pointerdown', event => { down = event.target === box; });
  document.addEventListener('click', async event => {   // giai đoạn, cách tính tiền nằm ở menu trái, ngoài khung trang
    if (!event.target.closest('.nc,.nc-steps,.nc-tools')) return;
    if (event.target === box) { if (down) box.close(); return; }
    const goodsLink = event.target.closest('[data-goods]'); if (goodsLink) { opened = new Set([goodsLink.dataset.goods]); render(); return; }
    const b = event.target.closest('button'), d = b?.dataset; if (!b) return;
    if (d.step) { pick = +d.step; render(); $('steps').querySelector('[data-step="' + pick + '"]').focus({preventScroll: true}); }
    else if (d.kid) { kidId = d.kid; pick = -1; opened = null; render(); step(); }
    else if (d.need) { need = need.includes(d.need) ? need.filter(x => x !== d.need) : [...need, d.need]; render(); $('need').querySelector('[data-need=' + d.need + ']').focus(); }
    else if ('skip' in d) { const key = b.closest('.nc-item').dataset.key; mark(key, {s: marks()[key]?.s === 'bo' ? '' : 'bo'}); }
    else if (d.new) openItem(d.new);
    else if (d.edit) { const x = data.items.find(i => i.id === d.edit); openItem(x.stage, x); }
    else if ('close' in d) box.close();
    else if (d.delItem) { if (await GDHomeShell.confirm({title: 'Xoá món này?', message: data.items.find(i => i.id === d.delItem)?.name || '', okText: 'Xoá', danger: true})) { box.close(); send({del: d.delItem}); } }
    else if (d.kidEdit) fillKid(data.kids.find(k => k.id === d.kidEdit));
    else if ('kidNew' in d) fillKid();
    else if (d.kidDel) { const k = data.kids.find(x => x.id === d.kidDel); if (await GDHomeShell.confirm({title: 'Xoá ' + k.name + '?', message: 'Xoá luôn dấu tiêm, khám và đồ đã mua của bé này.', okText: 'Xoá', danger: true})) { if (editing === k.id) fillKid(); send({delKid: k.id}); } }
  });
  root.addEventListener('change', event => {
    const el = event.target, key = el.closest('.nc-item')?.dataset.key;
    if (el.dataset.shot) mark(el.dataset.shot, el.checked ? {s: 'xong', d: today} : {s: ''});
    else if ('have' in el.dataset) mark(key, el.checked ? {s: 'co', p: 0, d: today} : {s: ''});
    else if ('paid' in el.dataset) mark(key, {s: 'co', p: +el.value.replace(/\D/g, '') || 0, d: marks()[key]?.d || today});
  });
  $('goods').addEventListener('toggle', event => { const g = event.target.dataset.stage; if (g) opened[event.target.open ? 'add' : 'delete'](g); }, true);
  box.addEventListener('submit', async event => {
    event.preventDefault(); const f = event.target, x = Object.fromEntries(new FormData(f)), b = f.querySelector('.kt-btn'); b.disabled = true;
    if (await send({item: {...x, id: f.dataset.id, stage: f.dataset.stage}})) box.close(); b.disabled = false;
  });
  $('f-kid').addEventListener('submit', async event => {
    event.preventDefault(); const f = event.currentTarget, b = f.querySelector('.kt-btn'), id = editing || (data.kids.length ? f.dataset.id ||= uid() : FIRST); b.disabled = true;
    if (await send({kid: {id, ...Object.fromEntries(new FormData(f))}})) { delete f.dataset.id; pick = -1; opened = null; fillKid(); render(); GDHomeShell.toast('Đã lưu thông tin bé.'); }
    b.disabled = false;
  });
  render(); step();
})();
