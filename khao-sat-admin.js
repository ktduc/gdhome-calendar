/* Tab "Khảo sát khách" trong /mau-tra-loi: tạo link khảo sát cho dự án, xem câu trả lời, copy tóm tắt nhu cầu và tin nhắn mời. */
(() => {
  const S = window.GDHomeShell, R = window.GDHomeReplyData, K = window.GDHomeSurveyData;
  const byId = id => document.getElementById(id);
  const esc = value => S.escape(String(value));
  const state = {projects: [], id: '', info: null, surveys: []};
  const prefs = () => { try { return JSON.parse(localStorage.getItem('gdhome_reply_prefs') || '{}'); } catch { return {}; } };
  const project = () => state.projects.find(p => p.id === state.id);
  const time = ms => new Date(ms).toLocaleString('vi-VN', {hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric'});
  const fullLink = () => state.info?.path ? location.origin + state.info.path : '';

  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const area = document.createElement('textarea');
      area.value = text; area.style.position = 'fixed'; area.style.opacity = '0';
      document.body.append(area); area.select(); document.execCommand('copy'); area.remove();
    }
    S.toast(done);
  }

  function inviteMessage() {
    const p = prefs();
    return R.applyVars('{kh} ơi, {toi} {ten} gửi {kh} phiếu khảo sát nhu cầu thiết kế cho ' + (project()?.name || '{du_an}') +
      ' ạ.\n{kh} mở link bên dưới bằng điện thoại và tích chọn giúp {toi} nhé (khoảng 10 - 15 phút, có thể dừng giữa chừng và mở lại link để điền tiếp):\n' +
      fullLink() + '\nCâu nào chưa rõ {kh} cứ bỏ qua, {toi} sẽ trao đổi thêm. {toi} cảm ơn {kh} ạ!', {kh: p.kh, ten: p.ten, du_an: p.du_an});
  }

  // Chưa chọn dự án: liệt kê mọi khách đã có câu trả lời (mới nhất trước), bấm để xem chi tiết
  function renderList() {
    const list = byId('sv-list');
    list.hidden = !!state.id;
    list.innerHTML = state.surveys.map(s => '<li><button type="button" data-id="' + esc(s.projectId) + '" data-state="' + (s.submittedAt ? 'sent' : 'pending') + '"><span>' +
      esc(s.name || state.projects.find(p => p.id === s.projectId)?.name || s.projectId) + '</span><small>' +
      (s.submittedAt ? 'Đã gửi ' + time(s.submittedAt) : 'Đang điền ' + time(s.updatedAt)) + '</small></button></li>').join('');
  }

  function render() {
    const info = state.info, linked = !!info?.token;
    renderList();
    byId('sv-create').textContent = linked ? 'Làm mới' : 'Tạo link khảo sát';
    byId('sv-box').hidden = !linked;
    byId('sv-temp-wrap').hidden = !!state.id;
    if (!state.id) {
      byId('sv-status').textContent = state.surveys.length ? 'Khách đã có câu trả lời (' + state.surveys.length + '):' : 'Chưa có khách nào điền khảo sát. Chọn dự án (hoặc gõ tên tạm) để tạo link.';
      byId('sv-detail').hidden = true; return;
    }
    byId('sv-link').value = fullLink();
    byId('sv-status').textContent = !linked ? 'Chưa tạo link khảo sát cho dự án này.' : info.submittedAt ? 'Đã gửi lúc ' + time(info.submittedAt)
      : info.updatedAt ? 'Chưa gửi - khách đang điền dở (lưu lúc ' + time(info.updatedAt) + ')' : 'Chưa gửi';
    byId('sv-status').dataset.state = info?.submittedAt ? 'sent' : 'pending';
    const summary = linked ? K.summarize(info.answers, project()?.name) : '';
    byId('sv-detail').hidden = !summary;
    byId('sv-summary').textContent = summary;   // bản chữ để copy
    byId('sv-summary-view').innerHTML = summaryCards(summary);
  }

  // Bản dễ nhìn: mỗi nhóm 1 thẻ, mỗi dòng "câu hỏi | trả lời" (dựng từ chính bản chữ để luôn khớp nội dung copy)
  function summaryCards(text) {
    return text.split('\n\n').slice(1).map(block => {
      const [title, ...lines] = block.split('\n');
      return '<section class="sv-card"><h3>' + esc(title) + '</h3><dl>' + lines.map(line => {
        const m = line.match(/^- ([^:]+): ([\s\S]*)$/);
        return m ? '<dt>' + esc(m[1]) + '</dt><dd>' + esc(m[2]) + '</dd>' : '<dd class="sv-wide">' + esc(line) + '</dd>';
      }).join('') + '</dl></section>';
    }).join('');
  }

  async function load() {
    state.info = null;
    if (!state.id) {
      try { state.surveys = (await S.api('/api/surveys')).surveys || []; }
      catch (error) { S.toast('Không tải được danh sách khảo sát: ' + error.message); }
    } else {
      try { state.info = await S.api('/api/surveys/' + encodeURIComponent(state.id)); }
      catch (error) { S.toast('Không tải được khảo sát: ' + error.message); }
    }
    render();
  }

  async function create() {
    if (!state.id && !(await createTemp())) return;
    if (state.info?.token) return load();
    try {
      state.info = await S.api('/api/surveys/link', {method: 'POST', body: {projectId: state.id, name: project()?.name || ''}});
      render(); S.toast('Đã tạo link khảo sát');
    } catch (error) { S.toast('Không tạo được link: ' + error.message); }
  }

  // Chưa có dự án: tạo dự án tạm ở giai đoạn "Dự án tạm" -> Thống kê xếp vào phần CHỜ · KHÁC
  async function createTemp() {
    const name = byId('sv-temp').value.trim();
    if (!name) { S.toast('Chọn dự án hoặc gõ tên tạm.'); byId('sv-temp').focus(); return false; }
    const same = state.projects.find(x => x.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase());
    if (same) { state.id = byId('sv-project').value = same.id; byId('sv-temp').value = ''; return true; }   // trùng tên: dùng dự án có sẵn, không đổi giai đoạn
    try {
      const {project: p} = await S.api('/api/project-hub/project', {method: 'POST', body: {create: true, profile: {project: name, stage: 'Dự án tạm'}}});
      if (!state.projects.some(x => x.id === p.id)) {
        state.projects.push({id: p.id, name: p.name});
        byId('sv-project').insertAdjacentHTML('beforeend', '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>');
      }
      state.id = byId('sv-project').value = p.id;
      byId('sv-temp').value = '';
      return true;
    } catch (error) { S.toast('Không tạo được dự án tạm: ' + error.message); return false; }
  }

  function setTab(tab) {
    if (tab !== 'mau' && tab !== 'khao-sat') return;   // mục khác (Ghi chú chung) tự ẩn/hiện
    const survey = tab === 'khao-sat';
    document.querySelector('.mt-grid').hidden = survey;   // nút sáng ở cột menu do mau-tra-loi.js đặt
    document.querySelector('.mt-bar').hidden = survey;
    byId('sv-panel').hidden = !survey;
    byId('mt-new').hidden = survey;
    if (survey) { if (!state.projects.length) init(); if (!state.id) load(); }
  }

  async function init() {
    try {
      const data = await S.api('/api/project-hub/overview');
      // chỉ dự án đang làm: bỏ dự án đã Hoàn thành (giai đoạn bên Thống kê), Thi công / Thiết kế lên đầu
      const key = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z]/g, '');
      const stageOf = p => key(p.profile?.stage || (p.profile?.constructionSignedAt ? 'Thi công' : 'Thiết kế'));
      const rank = p => ({thicong: 0, thietke: 1}[stageOf(p)] ?? 2);
      state.projects = (data.projects || []).filter(p => stageOf(p) !== 'hoanthanh' || p.id === state.id)
        .sort((a, b) => rank(a) - rank(b)).map(p => ({id: p.id, name: p.name || p.id}));
    } catch (error) { return S.toast('Không tải được danh sách dự án: ' + error.message); }
    byId('sv-project').innerHTML = '<option value="">- Chọn dự án -</option>' + state.projects.map(p => '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>').join('');
    byId('sv-project').value = state.id;
    renderList();
  }

  document.querySelector('.mt-tabs').addEventListener('click', event => {
    const b = event.target.closest('button[data-tab]');
    if (b) setTab(b.dataset.tab);
  });
  byId('sv-project').addEventListener('change', event => { state.id = event.target.value; load(); });
  byId('sv-list').addEventListener('click', event => {
    const b = event.target.closest('button[data-id]');
    if (!b) return;
    state.id = b.dataset.id;
    if (!state.projects.some(p => p.id === state.id)) byId('sv-project').insertAdjacentHTML('beforeend', '<option value="' + esc(state.id) + '">' + esc(b.firstChild.textContent) + '</option>');
    byId('sv-project').value = state.id;
    load();
  });
  byId('sv-create').addEventListener('click', create);
  byId('sv-copy-link').addEventListener('click', () => copy(fullLink(), 'Đã copy link khảo sát'));
  byId('sv-copy-msg').addEventListener('click', () => copy(inviteMessage(), 'Đã copy tin nhắn mời'));
  byId('sv-copy-summary').addEventListener('click', () => copy(byId('sv-summary').textContent, 'Đã copy tóm tắt nhu cầu'));
  byId('sv-refresh').addEventListener('click', load);
})();
