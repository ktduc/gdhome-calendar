/* Bản vẽ tủ (/ban-ve-tu): công năng tủ bếp / tủ module theo từng dự án (tách khỏi Tool nhỏ 05/12/2026).
   Dự án lấy từ /api/projects; bản vẽ lưu ở /api/cabinet-plans/<dự án>. Đổi bản vẽ = tải lại trang (?project=&ban-ve=)
   để bộ dựng tủ (tu-bep / tu-mod gắn listener toàn cục) không chạy chồng 2 bản. */
(() => {
  const Shell = window.GDHomeShell, byId = id => document.getElementById(id), esc = Shell.escape;
  const KIND = {bep: ['Tủ bếp', 'GDKitchen', 'gd-tu-bep'], ao: ['Tủ áo (cũ)'], giay: ['Tủ giày (cũ)'], mod: ['Tủ module', 'GDModule', 'gd-tu-module']};
  const qs = new URLSearchParams(location.search);
  let pid = Shell.project(), doc = {plans: [], updatedAt: 0}, cur = null, timer = 0, saving = null, stale = false;
  const uid = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const status = s => Shell.saveStatus(byId('save-status'), s);
  const url = () => '/api/cabinet-plans/' + encodeURIComponent(pid);

  // ---------- lưu (gom 800ms; máy khác vừa lưu thì dừng, nhắc tải lại) ----------
  function queue() { if (stale) return; clearTimeout(timer); status('saving'); timer = setTimeout(flush, 800); }
  async function flush() {
    clearTimeout(timer); timer = 0;
    if (stale || !pid) return;
    await saving;
    saving = Shell.api(url(), {method: 'POST', body: {plans: doc.plans, baseAt: doc.updatedAt}}).then(r => { doc.updatedAt = r.updatedAt; status('saved'); }, e => {
      status('error');
      if (e.status === 409) { stale = true; Shell.toast('Bản vẽ dự án này vừa được sửa ở máy / tab khác – tải lại trang để lấy bản mới (thay đổi vừa rồi chưa lưu).'); }
      else Shell.toast('Không lưu được: ' + e.message);
    });
    return saving;
  }
  addEventListener('beforeunload', e => { if (timer) { flush(); e.preventDefault(); } });
  async function go(planId) {
    if (timer) await flush();
    location.search = '?project=' + encodeURIComponent(pid) + (planId ? '&ban-ve=' + encodeURIComponent(planId) : '');
  }

  // ---------- thanh bên ----------
  function renderList() {
    byId('bv-add').hidden = !pid;
    byId('bv-list').innerHTML = !pid ? '' : doc.plans.length ? doc.plans.map(p => '<div class="bv-item' + (p === cur ? ' is-on' : '') + '" data-id="' + esc(p.id) + '">' +
      '<button type="button" class="bv-open" title="Mở bản vẽ"><b>' + KIND[p.kind][0] + '</b> ' + esc(p.name || '') + '</button>' +
      '<button type="button" class="bv-x" data-ren title="Đổi tên">✎</button><button type="button" class="bv-x" data-del title="Xoá bản vẽ">✕</button></div>').join('')
      : '<p class="bv-note">Dự án chưa có bản vẽ tủ.</p>';
  }
  Shell.onMenu(byId('bv-list'), '.bv-item', el => [el.querySelector('.bv-open').textContent, [['Mở', () => el.querySelector('.bv-open').click()], ...Shell.rowActs(el, '.bv-x')]]);
  byId('bv-list').addEventListener('click', async e => {
    const id = e.target.closest('[data-id]')?.dataset.id, p = doc.plans.find(x => x.id === id);
    if (!p) return;
    if (e.target.closest('[data-ren]')) {
      const n = await Shell.prompt('Tên bản vẽ', p.name);
      if (n == null) return;
      p.name = n.trim().slice(0, 120); renderList(); queue();
    } else if (e.target.closest('[data-del]')) {
      if (!await Shell.confirm({title: 'Xoá bản vẽ', message: 'Xoá "' + KIND[p.kind][0] + ' ' + p.name + '" khỏi dự án? Không hoàn tác được.', okText: 'Xoá', danger: true})) return;
      doc.plans = doc.plans.filter(x => x !== p); queue();
      if (p === cur) return go(''); renderList();
    } else if (p !== cur) go(p.id);
  });
  byId('bv-add').addEventListener('click', async e => {
    const kind = e.target.closest('[data-add]')?.dataset.add;
    if (!kind || stale) return;
    // phương án đang làm dở ở Tool nhỏ cũ (nháp trên máy này) thì cho lấy làm điểm xuất phát
    let data = null;
    try { data = JSON.parse(localStorage.getItem(KIND[kind][2]) || 'null'); } catch { /* không có nháp */ }
    if (data && !await Shell.confirm({title: 'Lấy nháp trên máy này?', message: 'Máy này có phương án ' + KIND[kind][0].toLowerCase() + ' đang làm dở (Tool nhỏ cũ). Dùng làm bản vẽ mới?\nChọn Huỷ: bắt đầu từ mẫu gợi ý.', okText: 'Dùng nháp'})) data = null;
    const p = {id: uid(), kind, name: 'phương án ' + (doc.plans.filter(x => x.kind === kind).length + 1), data, updatedAt: Date.now()};
    doc.plans.push(p); queue(); go(p.id);
  });
  byId('bv-project').addEventListener('change', e => {
    pid = e.target.value;
    Shell.project(pid);
    go('');
  });

  // ---------- mở ----------
  async function start() {
    const sel = byId('bv-project');
    try {
      const {projects = []} = await Shell.api('/api/projects');
      sel.insertAdjacentHTML('beforeend', projects.map(p => '<option value="' + esc(p.id) + '">' + esc(p.name || p.id) + '</option>').join(''));
      if (pid && !projects.some(p => p.id === pid)) pid = '';
    } catch (e) { Shell.toast('Không tải được danh sách dự án: ' + e.message); }
    sel.value = pid;
    if (pid) {
      try { doc = await Shell.api(url()); } catch (e) { stale = true; status('error'); Shell.toast('Không tải được bản vẽ: ' + e.message); }
    }
    cur = doc.plans.find(p => p.id === qs.get('ban-ve')) || null;
    renderList();
    byId('bv-empty').hidden = !!cur;
    byId('bv-tool').hidden = !cur;
    if (!cur) { if (pid && !doc.plans.length) byId('bv-empty').textContent = 'Bấm + Tủ bếp / + Tủ module ở cột trái để tạo bản vẽ.'; return; }
    // tủ áo / tủ giày cũ (bỏ 06/12/2026): giữ dữ liệu, không mở được nữa – dựng lại bằng Tủ module
    if (!KIND[cur.kind][1]) { byId('bv-tool').hidden = true; byId('bv-empty').hidden = false; byId('bv-empty').textContent = KIND[cur.kind][0] + ': loại tủ này đã bỏ, mọi loại tủ giờ dựng bằng + Tủ module. Dữ liệu cũ vẫn giữ trong dự án.'; return; }
    const M = window[KIND[cur.kind][1]].mount(byId('bv-tool'), {toast: Shell.toast, plan: {data: cur.data, save: st => {
      suQueue(st);
      const s = JSON.stringify(st);
      if (s === JSON.stringify(cur.data)) return;   // lần vẽ đầu / hoàn tác về đúng bản đã lưu: không ghi lại
      cur.data = JSON.parse(s); cur.updatedAt = Date.now(); queue();
    }}});
    suInit(() => M.state);
  }

  // ---------- đồng bộ trực tiếp với SketchUp đang mở (plugin GD Tủ, link.rb: 127.0.0.1:47824 – chỉ máy này) ----------
  // tấm tính ngay trên web bằng đúng lõi plugin (GDKhoi), SketchUp chỉ dựng; nhóm SketchUp gắn với bản vẽ qua mã bản vẽ (GD.web)
  const SU = 'http://127.0.0.1:47824/gd/', SUK = 'ban-ve-tu-su';
  let suOn = false, suT = 0, suLast = '', suBusy = null;
  const suMsg = t => { byId('bv-su-msg').textContent = t; byId('bv-su').title = t; };   // màn hẹp: chữ ẩn, xem bằng di chuột
  const suCall = (p, body) => fetch(SU + p, body === undefined ? {} : {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}).then(r => r.json());
  const loaiP = () => window.GDLoai ? Promise.resolve() : fetch('/sketchup/gd_tu/loai.json').then(r => r.json()).then(j => { window.GDLoai = j; });
  const K = () => window[KIND[cur.kind][1]];
  function suSend(st) {
    const code = K().encode(st);
    if (code === suLast) return;
    suLast = code;
    suBusy = (suBusy || Promise.resolve()).then(loaiP).then(() => {
      const r = cur.kind === 'mod' ? GDKhoi.mod(code) : GDKhoi.bep('#p=' + code);
      if (r.err) throw new Error(r.err);
      let bl = true; try { bl = localStorage.getItem(KIND[cur.kind][2] + '-ban-le') !== '0'; } catch { /* mặc định hiện */ }
      return suCall('sync', {...r, kind: cur.kind, bl, web: cur.id});
    }).then(r => suMsg(r.err ? r.err : 'SketchUp: đã dựng ' + r.n + ' module'), e => { suLast = ''; suMsg('SketchUp chưa mở / plugin chưa có cầu nối (' + e.message + ')'); });
  }
  function suQueue(st) { if (!suOn) return; clearTimeout(suT); suT = setTimeout(() => suSend(st), 500); }
  function suInit(state) {
    if (!['bep', 'mod'].includes(cur.kind)) return;
    byId('bv-su').hidden = false;
    const live = byId('bv-su-live'), set = v => { suOn = v; live.classList.toggle('is-on', v); live.setAttribute('aria-pressed', v); try { localStorage.setItem(SUK, v ? '1' : '0'); } catch { /* chỉ phiên này */ } };
    live.onclick = () => { set(!suOn); if (suOn) { suLast = ''; suSend(state()); } else suMsg(''); };
    byId('bv-su-pick').onclick = () => suCall('pick', {}).then(async d => {
      if (d.err) return suMsg(d.err);
      if (d.kind !== cur.kind) return suMsg('Nhóm đang chọn là ' + KIND[d.kind][0].toLowerCase() + ' – mở bản vẽ ' + KIND[d.kind][0].toLowerCase() + ' rồi lấy lại.');
      const code = d.code || (d.box && GDKhoi.start(d.box[0], d.box[1], d.box[2], d.box[3], d.cfg));
      if (!code) return suMsg('Nhóm này chưa có phương án.');
      if (!await Shell.confirm({title: 'Lấy từ SketchUp?', message: 'Thay phương án của bản vẽ này bằng "' + (d.name || 'nhóm đang chọn') + '" trong SketchUp. Từ giờ bản vẽ này gắn với nhóm đó.', okText: 'Lấy'})) return;
      cur.data = K().decode(code); cur.updatedAt = Date.now(); queue(); await flush();
      set(true); location.reload();
    }, e => suMsg('Không thấy SketchUp (' + e.message + ')'));
    suCall('ping').then(d => { suMsg('SketchUp ' + (d.model || 'đang mở')); let v = false; try { v = localStorage.getItem(SUK) === '1'; } catch { /* tắt */ } set(v); if (v) suSend(state()); }, () => { set(false); suMsg('SketchUp: chưa mở'); });
  }
  window.GDBanVeTu = {plan: () => cur};   // bản vẽ đang mở (kiểm tra / gỡ lỗi)
  start();
})();
