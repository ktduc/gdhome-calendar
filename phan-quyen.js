// Trang chủ – Phân quyền (chỉ tài khoản quản trị): ai đã đăng nhập, gán mail vào nhân viên (dùng lâu dài), mỗi mail dùng mục nào.
// Mail chưa gán nhân viên dùng thử trialDays ngày kể từ lần đăng nhập đầu. Dữ liệu mỗi người vẫn riêng.
(() => {
  const Shell = window.GDHomeShell, esc = Shell.escape;
  const labelOf = href => Shell.TOOL_ROWS.flat().find(([h]) => h === href)?.[1] || (href === '/du-lieu' ? 'Thư viện vật liệu' : href);
  const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;
  const DAY = 864e5;
  let dlg, state, rows, staffNames = [];

  const when = t => t ? new Date(t).toLocaleDateString('vi-VN', {day: '2-digit', month: '2-digit'}) + ' ' + new Date(t).toLocaleTimeString('vi-VN', {hour: '2-digit', minute: '2-digit'}) : '';
  function status(r) {
    if ((state.admins || []).includes(r.email)) return '<span class="pq-ok">Quản trị – toàn quyền</span>';
    if (r.staff) return '<span class="pq-ok">Đã cấp</span>';
    const s = state.seen[r.email];
    if (!s) return '<span class="pq-muted">Chưa đăng nhập</span>';
    if (!s.firstAt) return '<span class="pq-trial" title="Đã có dữ liệu từ trước khi có Phân quyền. Lần vào tới bắt đầu tính ' + state.trialDays + ' ngày dùng thử.">Dùng từ trước – chưa tính hạn</span>';
    const left = Math.ceil((s.firstAt + state.trialDays * DAY - Date.now()) / DAY);
    return left > 0 ? '<span class="pq-trial">Dùng thử còn ' + left + ' ngày</span>' : '<span class="pq-off">Hết hạn – đã chặn</span>';
  }
  // Mọi mail đã đăng nhập + mail anh tự thêm; chưa có dòng quyền thì mặc định mọi mục trừ Nhân viên
  function buildRows() {
    const byMail = new Map(state.users.map(u => [u.email, {...u, tools: [...u.tools]}]));
    for (const email of Object.keys(state.seen)) if (!byMail.has(email)) byMail.set(email, {email, staff: '', tools: state.allTools.filter(t => t !== '/nhan-su'), auto: true});
    return [...byMail.values()].sort((a, b) => (state.seen[b.email]?.lastAt || 0) - (state.seen[a.email]?.lastAt || 0));
  }
  function paint() {
    const tools = state.allTools;
    const options = r => '<option value="">— Chưa gán (dùng thử ' + state.trialDays + ' ngày)</option>' +
      [...new Set([...staffNames, r.staff].filter(Boolean))].map(n => '<option' + (n === r.staff ? ' selected' : '') + '>' + esc(n) + '</option>').join('');
    dlg.querySelector('.pq-body').innerHTML = '<table class="pq-table"><thead><tr><th>Email</th><th>Nhân viên</th><th>Trạng thái</th><th>Lần cuối</th>' +
      tools.map(t => '<th>' + esc(labelOf(t)) + '</th>').join('') + '<th></th></tr></thead><tbody>' +
      // Khách chưa đăng nhập (bấm "Dùng thử không đăng nhập"): chỉ thấy mục được tick, không có dữ liệu trên server
      '<tr class="pq-guest"><td><b>Khách</b><small>Chưa đăng nhập</small></td><td class="pq-muted">—</td><td><span class="pq-muted">Chỉ thấy mục được tick</span></td><td></td>' +
        tools.map(t => '<td class="pq-c"><input type="checkbox" data-guest="' + esc(t) + '" ' + (state.guestTools.includes(t) ? 'checked' : '') + ' aria-label="Khách: ' + esc(labelOf(t)) + '"></td>').join('') + '<td></td></tr>' +
      rows.map((r, i) => {
        const s = state.seen[r.email];
        return '<tr data-i="' + i + '"><td>' + (s ? '<b>' + esc(r.email) + '</b>' + (s.name ? '<small>' + esc(s.name) + '</small>' : '') : '<input data-k="email" type="email" value="' + esc(r.email) + '" placeholder="ten@gmail.com" aria-label="Email">') + '</td>' +
          '<td><select data-k="staff" aria-label="Nhân viên">' + options(r) + '</select></td><td>' + status(r) + '</td><td class="pq-muted">' + when(s?.lastAt) + '</td>' +
          tools.map(t => '<td class="pq-c"><input type="checkbox" data-t="' + esc(t) + '" ' + (r.tools.includes(t) || (state.admins || []).includes(r.email) ? 'checked' : '') + ((state.admins || []).includes(r.email) ? ' disabled' : '') + ' aria-label="' + esc(labelOf(t)) + '"></td>').join('') +
          '<td>' + (s ? '' : '<button type="button" class="btn btn-sm" data-del aria-label="Bỏ dòng">🗑</button>') + '</td></tr>';
      }).join('') + '</tbody></table>' +
      (rows.length ? '' : '<p class="pq-empty">Chưa có ai đăng nhập. Ai đăng nhập Gmail sẽ tự hiện ở đây.</p>');
  }
  async function open() {
    try { state = await Shell.api('/api/access'); } catch (error) { return Shell.toast(error.message); }
    state.users ||= []; state.seen ||= {}; state.guestTools ||= [];
    try { staffNames = ((await Shell.api('/api/staff')).items || []).map(x => x.name).filter(Boolean); } catch { staffNames = []; }
    rows = buildRows();
    if (!dlg) {
      dlg = document.body.appendChild(document.createElement('dialog'));
      dlg.className = 'pq-dialog';
      dlg.innerHTML = '<h2>Phân quyền</h2><p class="pq-note">Ai đăng nhập Gmail sẽ tự hiện ở đây. Gán mail vào <b>nhân viên</b> (danh sách ở mục Nhân viên) thì được dùng lâu dài; chưa gán thì chỉ dùng thử ' + state.trialDays + ' ngày kể từ lần đăng nhập đầu, hết hạn tự bị chặn. Tick mục nào thì người đó thấy và dùng mục đó. Dòng <b>Khách</b> = người chưa đăng nhập (mặc định không thấy mục nào). Dữ liệu mỗi người là riêng; tài khoản quản trị luôn dùng được tất cả.</p>' +
        '<div class="pq-body"></div>' +
        '<div class="pq-actions"><button type="button" class="btn btn-outline" data-add>+ Thêm mail trước</button><span></span><button type="button" class="btn" data-close>Đóng</button><button type="button" class="btn btn-primary" data-save>Lưu</button></div>';
      dlg.addEventListener('change', e => {
        const g = e.target.dataset.guest;
        if (g) { state.guestTools = e.target.checked ? [...state.guestTools, g] : state.guestTools.filter(t => t !== g); return; }
        const tr = e.target.closest('tr[data-i]'), r = tr && rows[tr.dataset.i];
        if (!r) return;
        r.auto = false;
        if (e.target.dataset.k) r[e.target.dataset.k] = e.target.value.trim();
        if (e.target.dataset.t) r.tools = e.target.checked ? [...r.tools, e.target.dataset.t] : r.tools.filter(t => t !== e.target.dataset.t);
        if (e.target.dataset.k === 'staff') tr.children[2].innerHTML = status(r);
      });
      dlg.addEventListener('click', async e => {
        if (e.target.closest('[data-add]')) { rows.unshift({email: '', staff: '', tools: state.allTools.filter(t => t !== '/nhan-su')}); paint(); dlg.querySelector('tbody input[data-k=email]')?.focus(); }
        if (e.target.closest('[data-del]')) { rows.splice(Number(e.target.closest('tr').dataset.i), 1); paint(); }
        if (e.target.closest('[data-close]')) dlg.close();
        if (e.target.closest('[data-save]')) {
          const keep = rows.filter(r => !r.auto);   // dòng tự hiện chưa sửa gì: không cần lưu quyền riêng
          const bad = keep.find(r => !EMAIL.test(r.email));
          if (bad) return Shell.toast('Email chưa đúng: ' + (bad.email || '(trống)'));
          try { state = {...state, ...await Shell.api('/api/access', {method: 'POST', body: {users: keep.map(({email, staff, tools}) => ({email, staff, tools})), guestTools: state.guestTools}})}; Shell.toast('Đã lưu phân quyền'); dlg.close(); }
          catch (error) { Shell.toast(error.message); }
        }
      });
    }
    paint();
    dlg.showModal();
  }
  window.GDHomeAccess = {open};
})();
