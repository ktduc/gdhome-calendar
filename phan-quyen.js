// Trang chủ – Phân quyền (chỉ tài khoản quản trị): mail nào được đăng nhập, mỗi mail dùng mục nào. Dữ liệu mỗi người vẫn riêng.
(() => {
  const Shell = window.GDHomeShell, esc = Shell.escape;
  const labelOf = href => Shell.TOOL_ROWS.flat().find(([h]) => h === href)?.[1] || href;
  let dlg, state;

  function paint() {
    const tools = state.allTools;
    dlg.querySelector('.pq-body').innerHTML = state.users.length ? `<table class="pq-table"><thead><tr><th>Email</th><th>Tên</th>${tools.map(t => `<th title="${esc(labelOf(t))}">${esc(labelOf(t))}</th>`).join('')}<th></th></tr></thead><tbody>` +
      state.users.map((u, i) => `<tr data-i="${i}"><td><input data-k="email" type="email" value="${esc(u.email)}" placeholder="ten@gmail.com" aria-label="Email"></td><td><input data-k="name" value="${esc(u.name)}" placeholder="Tên" aria-label="Tên"></td>` +
        tools.map(t => `<td class="pq-c"><input type="checkbox" data-t="${esc(t)}" ${u.tools.includes(t) ? 'checked' : ''} aria-label="${esc(labelOf(t))}"></td>`).join('') +
        `<td><button type="button" class="btn btn-sm" data-del aria-label="Gỡ ${esc(u.email)}">🗑</button></td></tr>`).join('') + '</tbody></table>'
      : '<p class="pq-empty">Chưa giới hạn: ai có Gmail cũng đăng nhập được và dùng mọi mục. Thêm mail đầu tiên là chỉ những mail trong danh sách (và tài khoản quản trị) được vào.</p>';
  }
  async function open() {
    try { state = await Shell.api('/api/access'); } catch (error) { return Shell.toast(error.message); }
    state.users = (state.users || []).map(u => ({...u, tools: [...u.tools]}));
    if (!dlg) {
      dlg = document.body.appendChild(document.createElement('dialog'));
      dlg.className = 'pq-dialog';
      dlg.innerHTML = `<h2>Phân quyền</h2><p class="pq-note">Chỉ mail trong danh sách được đăng nhập. Tick mục nào thì người đó thấy và dùng mục đó. Dữ liệu mỗi người là riêng; tài khoản quản trị luôn dùng được tất cả.</p>
        <div class="pq-body"></div>
        <div class="pq-actions"><button type="button" class="btn btn-outline" data-add>+ Thêm mail</button><span></span><button type="button" class="btn" data-close>Đóng</button><button type="button" class="btn btn-primary" data-save>Lưu</button></div>`;
      dlg.addEventListener('input', e => {
        const tr = e.target.closest('tr[data-i]'), u = tr && state.users[tr.dataset.i];
        if (!u) return;
        if (e.target.dataset.k) u[e.target.dataset.k] = e.target.value;
        if (e.target.dataset.t) u.tools = e.target.checked ? [...u.tools, e.target.dataset.t] : u.tools.filter(t => t !== e.target.dataset.t);
      });
      dlg.addEventListener('click', async e => {
        if (e.target.closest('[data-add]')) { state.users.push({email: '', name: '', tools: state.allTools.filter(t => t !== '/nhan-su')}); paint(); dlg.querySelector('tbody tr:last-child input')?.focus(); }
        if (e.target.closest('[data-del]')) { state.users.splice(Number(e.target.closest('tr').dataset.i), 1); paint(); }
        if (e.target.closest('[data-close]')) dlg.close();
        if (e.target.closest('[data-save]')) {
          const bad = state.users.find(u => !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(u.email.trim()));
          if (bad) return Shell.toast('Email chưa đúng: ' + (bad.email || '(trống)'));
          try { state = {...state, ...await Shell.api('/api/access', {method: 'POST', body: {users: state.users}})}; Shell.toast('Đã lưu phân quyền'); dlg.close(); }
          catch (error) { Shell.toast(error.message); }
        }
      });
    }
    paint();
    dlg.showModal();
  }
  window.GDHomeAccess = {open};
})();
