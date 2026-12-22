/* Tool nhỏ (/tool-nho): danh mục Phân loại note (tool-nho-note.js), Bìa 3D / Văn bản lưu ý – sửa chữ trực tiếp trên trang, dán ảnh Ctrl+V vào ô chờ,
   chuột phải để nhân đôi / tải / xoá, chọn nhiều trang rồi tải các ảnh lẻ một lần. Lưu ở /api/tool-nho. */
(() => {
  const Shell = window.GDHomeShell, P = window.GDHomeToolPages, Img = window.GDHomeImages;
  const byId = id => document.getElementById(id);
  const state = {cat: 'bia', doc: {pages: [], updatedAt: 0}, sel: new Set()};
  try { const c = localStorage.getItem('tool-nho-cat'); state.cat = ['luu-y', 'note'].includes(c) ? c : 'bia'; } catch { /* mặc định Bìa 3D */ }
  // /tool-nho?note=<id> (từ trang Dự án): mở thẳng bảng note đó
  const openNote = new URLSearchParams(location.search).get('note');
  if (openNote !== null) { state.cat = 'note'; history.replaceState(null, '', '/tool-nho'); }
  const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const tplOf = page => P.TEMPLATES[page.tpl];
  const inCat = () => state.doc.pages.filter(p => tplOf(p).cat === state.cat);
  const esc = Shell.escape;
  // Trang gốc: mỗi mẫu 1 trang cố định (id goc-<mẫu>), luôn có, không xoá được
  const GOC = tpl => 'goc-' + tpl, isGoc = page => page.id === GOC(page.tpl);
  const listOf = k => state.doc.lists?.[k] || P.LISTS[k].items;
  let editingList = null, lastPick = null;
  const closedLists = new Set();
  const TYPICAL = {bia: 'bia-tang', 'luu-y': 'luu-y-tk'};
  const pageOf = el => state.doc.pages.find(p => p.id === el?.closest('[data-id]')?.dataset.id);

  // ---------- ảnh trong kho chung (cần đăng nhập nên tải bằng fetch rồi dùng blob URL) ----------
  const urls = new Map(), loading = new Map();
  function loadAsset(name) {
    if (!loading.has(name)) loading.set(name, fetch('/api/materials/assets/' + encodeURIComponent(name), {headers: Shell.authHeaders()})
      .then(r => r.ok ? r.blob() : Promise.reject(new Error('HTTP ' + r.status)))
      .then(b => { const u = URL.createObjectURL(b); urls.set(name, u); document.querySelectorAll('img[data-asset="' + name + '"]').forEach(i => { i.src = u; }); return u; })
      .catch(() => { loading.delete(name); return ''; }));
    return loading.get(name);
  }
  const imgUrl = name => { if (!urls.has(name)) loadAsset(name); return urls.get(name) || ''; };

  // ---------- vẽ ----------
  const noteTool = window.GDHomeToolNote.mount({root: byId('tn-note'), nav: byId('tn-note-nav'), Shell, notes: () => state.doc.notes ||= [], save: () => save(), open: openNote,
    loadProjects: () => loadProjects(),
    pickProject: (el, linked, onPick) => { const r = el.getBoundingClientRect(); openProjectMenu(r.left, r.bottom + 4, onPick, true, linked); }});
  function renderNav() {
    byId('tn-nav').querySelectorAll('[data-cat]').forEach(b => b.classList.toggle('is-on', b.dataset.cat === state.cat));
    if (state.cat === 'note') return;
    // 1 nút: tạo theo mẫu điển hình (trạng thái gốc đã lưu); mẫu khác thì nhân đôi trang gốc của mẫu đó
    const typical = TYPICAL[state.cat];
    byId('tn-add').innerHTML = '<button type="button" class="btn btn-outline btn-sm" data-add="' + typical + '" title="Tạo theo trạng thái gốc của ' + P.TEMPLATES[typical].name +
      '. Mẫu khác: chuột phải trang gốc → Nhân đôi">+ Thêm trang (' + P.TEMPLATES[typical].name + ')</button>';
    const n = inCat().filter(p => state.sel.has(p.id)).length;
    byId('tn-download').textContent = n ? 'Tải ' + n + ' ảnh đã chọn' : 'Tải ảnh đã chọn';
    byId('tn-download').disabled = !n;
    const all = byId('tn-all'), total = inCat().length;
    all.checked = !!total && n === total; all.indeterminate = n > 0 && n < total;
  }
  function cardHtml(page, i) {
    return '<article class="tn-card' + (state.sel.has(page.id) ? ' is-sel' : '') + ' tn-card-' + tplOf(page).cat + '" data-id="' + page.id + '">' +
      '<header class="tn-card-h" draggable="true" title="Kéo để đổi thứ tự (tên file tải về theo thứ tự này)"><span class="tn-grip" aria-hidden="true">⠿</span><label class="tn-check"><input type="checkbox" data-sel' + (state.sel.has(page.id) ? ' checked' : '') + '>' +
      '<span>' + (i + 1) + '. ' + tplOf(page).name + (isGoc(page) ? ' <em class="tn-goc">gốc</em>' : '') + '</span></label>' +
      '<button type="button" class="tn-more" data-more title="Nhân đôi, tải ảnh, xoá (hoặc chuột phải vào trang)" aria-label="Thao tác trang">⋯</button></header>' +
      '<div class="tn-stage">' + P.render(page, imgUrl) + '</div></article>';
  }
  function renderLists() {
    const box = byId('tn-lists');
    box.hidden = state.cat !== 'bia';
    if (box.hidden) return;
    // mỗi danh sách là 1 nhóm thu gọn được của thanh bên (nhớ nhóm đang thu gọn khi vẽ lại)
    box.innerHTML = Object.entries(P.LISTS).map(([k, l]) => '<details class="sb-collapsible tn-list" data-list="' + k + '"' + (closedLists.has(k) ? '' : ' open') + '>' +
      '<summary class="sb-head">' + l.name + '<button type="button" class="tn-link" data-edit-list>' + (editingList === k ? 'Xong' : 'Sửa') + '</button></summary><div class="sb-body">' +
      (editingList === k ? '<textarea rows="' + (listOf(k).length + 1) + '" data-list-text aria-label="' + l.name + ', mỗi dòng một mục">' + esc(listOf(k).join('\n')) + '</textarea><small>Mỗi dòng một mục</small>'
        : l.tpl ? '<div class="tn-picks">' + listOf(k).map(v => '<label class="tn-check"><input type="checkbox" data-pick value="' + esc(v) + '"> ' + esc(v) + '</label>').join('') + '</div>' +
          '<button type="button" class="btn btn-outline btn-sm" data-make>Tạo bìa ' + l.name.toLowerCase() + ' đã tick</button>'
        : '<p class="tn-list-note">' + listOf(k).map(esc).join(' · ') + '</p><small>Bấm ô “Công trình” trên Bìa dự án để chọn</small>') +
      '</div></details>').join('');
  }
  function render() {
    // Công năng tủ bếp / áo / giày: đã tách ra trang Bản vẽ tủ (/ban-ve-tu) theo dự án
    renderNav();
    renderLists();
    const isNote = state.cat === 'note';
    byId('tn-note').hidden = byId('tn-note-nav').hidden = !isNote;
    byId('tn-pages').hidden = isNote;
    if (isNote) return noteTool.render();
    const list = inCat();
    byId('tn-grid').className = 'tn-grid tn-grid-' + state.cat;
    byId('tn-grid').innerHTML = list.length ? list.map(cardHtml).join('') : '<p class="tn-empty">Chưa có trang nào. Bấm nút “+ …” ở trên để thêm.</p>';
    fitAll();
  }
  function rerenderCard(page) {
    const card = byId('tn-grid').querySelector('[data-id="' + page.id + '"]');
    if (!card) return render();
    card.outerHTML = cardHtml(page, inCat().indexOf(page));
    fitAll();
  }
  // Trang vẽ ở kích thước thật (2000/2601 px) rồi thu nhỏ vừa thẻ
  function fit(card) {
    const stage = card.querySelector('.tn-stage'), el = stage.firstElementChild, t = tplOf(pageOf(card));
    const k = stage.clientWidth / t.w;
    el.style.transform = 'scale(' + k + ')';
    stage.style.height = Math.ceil(el.offsetHeight * k) + 'px';
  }
  const fitAll = () => byId('tn-grid').querySelectorAll('.tn-card').forEach(fit);

  // ---------- lưu ----------
  let saveTimer;
  function save() {
    clearTimeout(saveTimer);
    Shell.saveStatus(byId('save-status'), 'saving');
    saveTimer = setTimeout(post, 700);
  }
  // nối đuôi: lượt lưu trước chưa xong thì mốc baseAt còn cũ, server sẽ tưởng máy khác vừa sửa
  let saving = Promise.resolve();
  const post = () => saving = saving.catch(() => {}).then(() => send());
  async function send(force = false) {
    try {
      const res = await Shell.api('/api/tool-nho', {method: 'POST', body: {pages: state.doc.pages, lists: state.doc.lists, notes: state.doc.notes, base: state.doc.base, baseAt: state.doc.updatedAt, force}});
      state.doc.updatedAt = res.updatedAt;
      Shell.saveStatus(byId('save-status'), 'saved');
    } catch (error) {
      if (error.status === 409) {
        if (await Shell.ask({title: 'Các trang đã được sửa ở nơi khác', message: 'Máy hoặc tab khác vừa lưu bản mới hơn. Ghi đè bằng bản trên máy này?\nChọn Huỷ: tải lại bản mới nhất (bỏ thay đổi vừa rồi).', okText: 'Ghi đè', danger: true})) return send(true);
        return load();
      }
      Shell.saveStatus(byId('save-status'), 'error');
      Shell.toast('Không lưu được: ' + error.message);
    }
  }

  // ---------- thao tác trang ----------
  function addPage(tpl, after) {
    const base = state.doc.base?.[tpl];
    const page = after ? {id: uid(), tpl: after.tpl, f: {...after.f}, img: {...after.img}} : {id: uid(), tpl, f: {...base?.f}, img: {...base?.img}};
    const list = state.doc.pages, at = after ? list.indexOf(after) + 1 : list.length;
    list.splice(at, 0, page);
    render(); save();
    byId('tn-grid').querySelector('[data-id="' + page.id + '"]')?.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  }
  async function removePages(pages) {
    if (pages.some(isGoc)) Shell.toast('Trang gốc không xoá được (chỉ sửa).');
    pages = pages.filter(p => !isGoc(p));
    if (!pages.length || !await Shell.ask({title: 'Xoá ' + pages.length + ' trang?', message: 'Trang đã xoá không lấy lại được.', okText: 'Xoá', danger: true})) return;
    state.doc.pages = state.doc.pages.filter(p => !pages.includes(p));
    pages.forEach(p => state.sel.delete(p.id));
    render(); save();
  }
  async function putImage(page, key, file) {
    if (!file || !/^image\//.test(file.type)) return Shell.toast('Chỉ dán / chọn được ảnh.');
    Shell.saveStatus(byId('save-status'), 'saving', '', 'Đang tải ảnh…');
    try {
      const {full} = await Img.compress(file);
      const name = await Img.uploadAsset(full, Shell.authHeaders);
      urls.set(name, URL.createObjectURL(full)); loading.set(name, Promise.resolve(urls.get(name)));
      page.img = {...page.img, [key]: name};
      rerenderCard(page); save();
    } catch (error) {
      Shell.saveStatus(byId('save-status'), 'error');
      Shell.toast('Không lưu được ảnh: ' + error.message);
    }
  }

  // ---------- xuất ảnh ----------
  let canvasLoader;
  function ensureCanvas() {
    if (window.html2canvas) return Promise.resolve();
    return canvasLoader ||= new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/vendor/html2canvas.min.js'; s.onload = resolve;
      s.onerror = () => { canvasLoader = null; reject(new Error('Không tải được bộ xuất ảnh.')); };
      document.head.append(s);
    });
  }
  async function exportPage(page) {
    await Promise.all([ensureCanvas(), ...Object.values(page.img || {}).map(loadAsset)]);
    const t = tplOf(page), host = document.createElement('div');
    host.className = 'tn-export';
    host.innerHTML = P.render(page, name => urls.get(name) || '');
    document.body.append(host);
    try {
      await document.fonts.ready;
      await Promise.all([...host.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
      const canvas = await window.html2canvas(host.firstElementChild, {scale: 1, backgroundColor: '#ffffff', logging: false, windowWidth: t.w + 200});
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
      return new Blob([P.setJpegDpi(new Uint8Array(await blob.arrayBuffer()), t.dpi)], {type: 'image/jpeg'});
    } finally { host.remove(); }
  }
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  async function downloadPages(pages) {
    const btn = byId('tn-download'); btn.disabled = true;
    try {
      for (const [n, page] of pages.entries()) {
        btn.textContent = 'Đang xuất ' + (n + 1) + '/' + pages.length + '…';
        download(await exportPage(page), P.fileName(page, inCat().indexOf(page)));
        await new Promise(r => setTimeout(r, 250));   // trình duyệt chặn nếu tải dồn quá nhanh
      }
      Shell.toast('Đã tải ' + pages.length + ' ảnh.');
    } catch (error) {
      Shell.toast('Không xuất được ảnh: ' + error.message);
    } finally { renderNav(); }
  }

  // ---------- menu chuột phải ----------
  let menu = null;
  const closeMenu = () => { menu?.remove(); menu = null; };
  function place(x, y) {
    document.body.append(menu);
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
  }
  // Ô "Công trình" (bìa dự án): bấm sổ danh sách loại công trình, nháy đúp để gõ tay
  function openCtMenu(page, el) {
    closeMenu();
    menu = document.createElement('div');
    menu.className = 'tn-menu'; menu.setAttribute('role', 'menu');
    menu.innerHTML = listOf('ct').map(v => '<button type="button" role="menuitem" data-ct="' + esc(v) + '">' + esc(v) + '</button>').join('') +
      '<small class="tn-menu-note">Nháy đúp vào ô để gõ tay · sửa danh sách ở cột trái</small>';
    const r = el.getBoundingClientRect();
    place(r.left, r.bottom + 4);
    menu.onclick = e => {
      const b = e.target.closest('[data-ct]');
      if (!b) return;
      closeMenu();
      page.f = {...page.f, v2: P.CT_PREFIX + b.dataset.ct};
      rerenderCard(page); save();
    };
  }
  function openMenu(page, x, y) {
    closeMenu();
    const many = state.sel.has(page.id) && state.sel.size > 1 ? inCat().filter(p => state.sel.has(p.id)) : [page];
    menu = document.createElement('div');
    menu.className = 'tn-menu'; menu.setAttribute('role', 'menu');
    menu.innerHTML = (page.tpl === 'bia-du-an' && many.length === 1 ? '<button type="button" role="menuitem" data-m="project">⇩ Nhập từ dự án…</button>' : '') +
      '<button type="button" role="menuitem" data-m="dup">⧉ Nhân đôi trang</button>' +
      '<button type="button" role="menuitem" data-m="dl">⤓ Tải ' + (many.length > 1 ? many.length + ' ảnh đã chọn' : 'ảnh trang này') + '</button>' +
      (isGoc(page) && many.length === 1 ? '<button type="button" role="menuitem" data-m="base-save">★ Lưu làm trạng thái gốc</button>' +
        '<button type="button" role="menuitem" data-m="base-load">↺ Về trạng thái gốc</button>' : '') +
      '<button type="button" role="menuitem" data-m="del" class="is-danger">🗑 Xoá ' + (many.length > 1 ? many.length + ' trang đã chọn' : 'trang') + '</button>';
    place(x, y);
    menu.onclick = e => {
      const m = e.target.closest('[data-m]')?.dataset.m;
      if (!m) return;
      closeMenu();
      if (m === 'dup') addPage(null, page);
      if (m === 'dl') downloadPages(many);
      if (m === 'del') removePages(many);
      if (m === 'project') openProjectMenu(x, y, project => {
        page.f = {...page.f, ...P.fromProject(project)};
        rerenderCard(page); save();
        Shell.toast('Đã điền theo dự án ' + project.name + '.');
      });
      if (m === 'base-save') { state.doc.base = {...state.doc.base, [page.tpl]: {f: {...page.f}, img: {...page.img}}}; save(); Shell.toast('Đã lưu trạng thái gốc của ' + tplOf(page).name + '.'); }
      if (m === 'base-load') { restoreBase(page); rerenderCard(page); save(); }
    };
    menu.querySelector('button').focus();
  }

  // ---------- trạng thái gốc, reset ----------
  function restoreBase(page) {
    const b = state.doc.base?.[page.tpl];
    page.f = {...b?.f}; page.img = {...b?.img};
  }
  async function resetAll() {
    const gone = inCat().filter(p => !isGoc(p)), gocs = Object.keys(P.TEMPLATES).filter(t => tplOf({tpl: t}).cat === state.cat).length;
    if (!await Shell.ask({title: 'Reset toàn bộ ' + P.CATS.find(c => c[0] === state.cat)[1] + '?', message: 'Xoá ' + gone.length + ' trang, chỉ giữ ' + gocs + ' trang gốc (đưa về trạng thái gốc đã lưu). Không lấy lại được.', okText: 'Reset', danger: true})) return;
    const keep = state.doc.pages.filter(p => tplOf(p).cat !== state.cat);
    const gocPages = Object.keys(P.TEMPLATES).filter(t => tplOf({tpl: t}).cat === state.cat).map(t => {
      const page = state.doc.pages.find(p => p.id === GOC(t)) || {id: GOC(t), tpl: t};
      restoreBase(page); return page;
    });
    state.doc.pages = state.cat === 'bia' ? [...gocPages, ...keep] : [...keep, ...gocPages];
    state.sel.clear();
    render(); save();
  }

  // ---------- nhập từ dự án (Bảng thống kê): chủ đầu tư, loại công trình, địa điểm ----------
  let projects = null;
  const loadProjects = async () => projects ||= (await Shell.api('/api/projects')).projects || [];
  async function openProjectMenu(x, y, onPick, building = false, linked = '') {   // building: chỉ dự án đang Thi công; linked: dự án đang gắn (có nút bỏ gắn)
    try { await loadProjects(); } catch (error) { return Shell.toast('Không tải được danh sách dự án: ' + error.message); }
    closeMenu();
    menu = document.createElement('div');
    menu.className = 'tn-menu tn-projects'; menu.setAttribute('role', 'menu');
    menu.innerHTML = '<input type="search" placeholder="Tìm dự án…" aria-label="Tìm dự án"><div class="tn-projects-list"></div>' + (linked ? '<button type="button" role="menuitem" class="is-danger" data-unlink>Bỏ gắn dự án</button>' : '');
    const list = menu.querySelector('.tn-projects-list'), input = menu.querySelector('input');
    const fold = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
    const shown = building ? projects.filter(Shell.isBuilding) : projects;
    const paint = () => {
      const q = fold(input.value), hit = shown.filter(p => fold(p.name + ' ' + p.profile?.customer + ' ' + p.profile?.address).includes(q)).slice(0, 60);
      list.innerHTML = hit.length ? hit.map(p => '<button type="button" role="menuitem" data-pid="' + esc(p.id) + '">' + esc(p.name) + (p.profile?.customer ? '<small>' + esc(p.profile.customer) + '</small>' : '') + '</button>').join('')
        : '<small class="tn-menu-note">' + (shown.length ? 'Không thấy dự án.' : building ? 'Chưa có dự án nào ở giai đoạn Thi công (Bảng thống kê).' : 'Chưa có dự án nào ở Bảng thống kê.') + '</small>';
    };
    paint();
    input.oninput = paint;
    place(x, y);
    input.focus();
    menu.onclick = e => {
      if (e.target.closest('[data-unlink]')) { closeMenu(); return onPick(null); }
      const project = projects.find(p => p.id === e.target.closest('[data-pid]')?.dataset.pid);
      if (!project) return;
      closeMenu();
      onPick(project);
    };
  }

  // ---------- sự kiện ----------
  function bind() {
    byId('tn-nav').addEventListener('click', e => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      state.cat = b.dataset.cat;
      try { localStorage.setItem('tool-nho-cat', state.cat); } catch { /* bỏ qua */ }
      render();
    });
    byId('tn-add').addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) addPage(b.dataset.add); });
    byId('tn-all').addEventListener('change', e => { inCat().forEach(p => e.target.checked ? state.sel.add(p.id) : state.sel.delete(p.id)); render(); });
    byId('tn-reset').addEventListener('click', resetAll);
    byId('tn-download').addEventListener('click', () => downloadPages(inCat().filter(p => state.sel.has(p.id))));
    const grid = byId('tn-grid');
    grid.addEventListener('input', e => {
      const el = e.target.closest('[data-f]'), page = pageOf(el);
      if (!page) return;
      page.f = {...page.f, [el.dataset.f]: el.innerText.replace(/\n$/, '')};
      fit(el.closest('.tn-card'));
      save();
    });
    grid.addEventListener('change', e => {
      if (e.target.matches('[data-sel]')) {
        const page = pageOf(e.target);
        e.target.checked ? state.sel.add(page.id) : state.sel.delete(page.id);
        e.target.closest('.tn-card').classList.toggle('is-sel', e.target.checked);
        return renderNav();
      }
      const slot = e.target.closest('[data-slot]');
      if (slot && e.target.files?.[0]) putImage(pageOf(slot), slot.dataset.slot, e.target.files[0]);
    });
    grid.addEventListener('click', e => {
      const del = e.target.closest('[data-del-slot]');
      if (del) {
        e.preventDefault();
        const page = pageOf(del), img = {...page.img};
        delete img[del.dataset.delSlot]; page.img = img;
        rerenderCard(page); save();
        return;
      }
      // bấm vào chú thích ảnh để sửa chữ, không mở hộp chọn ảnh
      if (e.target.closest('.tn-slot [data-f]')) { e.preventDefault(); return; }
      const more = e.target.closest('[data-more]');
      if (more) { const r = more.getBoundingClientRect(); openMenu(pageOf(more), r.left, r.bottom + 4); }
    });
    grid.addEventListener('contextmenu', e => {
      const page = pageOf(e.target);
      if (!page) return;
      e.preventDefault();
      openMenu(page, e.clientX, e.clientY);
    });
    document.addEventListener('pointerdown', e => { if (menu && !menu.contains(e.target)) closeMenu(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
    grid.addEventListener('pointerdown', e => {
      const el = e.target.closest('[data-f="v2"]');
      if (!el || e.button !== 0 || document.activeElement === el) return;
      e.preventDefault();   // chưa vào chế độ gõ: bấm = chọn trong danh sách
      setTimeout(() => openCtMenu(pageOf(el), el));
    });
    grid.addEventListener('dblclick', e => {
      const el = e.target.closest('[data-f="v2"]');
      if (!el) return;
      closeMenu(); el.focus(); getSelection().selectAllChildren(el);
    });
    // Kéo thanh đầu thẻ để đổi thứ tự trang (số thứ tự = tên file khi tải)
    let dragId = null;
    const clearDrop = () => grid.querySelectorAll('.is-drop-before, .is-drop-after').forEach(c => c.classList.remove('is-drop-before', 'is-drop-after'));
    grid.addEventListener('dragstart', e => {
      const h = e.target.closest?.('.tn-card-h');
      if (!h) return;
      dragId = pageOf(h).id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', dragId);
      h.closest('.tn-card').classList.add('is-dragging');
    });
    grid.addEventListener('dragover', e => {
      const card = dragId && e.target.closest('.tn-card');
      if (!card) return;
      e.preventDefault();
      clearDrop();
      if (card.dataset.id === dragId) return;
      const r = card.getBoundingClientRect(), wide = r.width > grid.clientWidth * 0.6;
      card.classList.add((wide ? e.clientY < r.top + r.height / 2 : e.clientX < r.left + r.width / 2) ? 'is-drop-before' : 'is-drop-after');
    });
    grid.addEventListener('drop', e => {
      const card = dragId && e.target.closest('.tn-card');
      if (!card) return;
      e.preventDefault();
      const list = state.doc.pages, moving = list.find(p => p.id === dragId), target = pageOf(card), after = card.classList.contains('is-drop-after');
      if (!moving || !target || moving === target) return;
      list.splice(list.indexOf(moving), 1);
      list.splice(list.indexOf(target) + (after ? 1 : 0), 0, moving);
      render(); save();
    });
    grid.addEventListener('dragend', () => { dragId = null; clearDrop(); grid.querySelector('.is-dragging')?.classList.remove('is-dragging'); });
    byId('tn-lists').addEventListener('toggle', e => { const k = e.target.dataset?.list; if (k) e.target.open ? closedLists.delete(k) : closedLists.add(k); }, true);
    // Cột danh sách soạn sẵn: tick để tạo bìa hàng loạt (giữ Shift để tick cả đoạn như Windows), Sửa để đổi danh sách
    byId('tn-lists').addEventListener('click', e => {
      const pick = e.target.closest('[data-pick]');
      if (pick) {
        const all = [...pick.closest('.tn-picks').querySelectorAll('[data-pick]')];
        if (e.shiftKey && lastPick && all.includes(lastPick)) {
          const [a, b] = [all.indexOf(lastPick), all.indexOf(pick)].sort((x, y) => x - y);
          all.slice(a, b + 1).forEach(i => { i.checked = pick.checked; });
        }
        lastPick = pick;
        return;
      }
      const sec = e.target.closest('[data-list]');
      if (!sec) return;
      const k = sec.dataset.list;
      if (e.target.closest('[data-edit-list]')) {
        e.preventDefault();   // nút nằm trên tiêu đề nhóm: không thu gọn nhóm
        closedLists.delete(k);
        if (editingList === k) {
          state.doc.lists = {...state.doc.lists, [k]: sec.querySelector('[data-list-text]').value.split('\n').map(v => v.trim()).filter(Boolean)};
          editingList = null; save();
        } else editingList = k;
        renderLists();
        byId('tn-lists').querySelector('[data-list-text]')?.focus();
        return;
      }
      if (e.target.closest('[data-make]')) {
        const picks = [...sec.querySelectorAll('[data-pick]:checked')].map(i => i.value);
        if (!picks.length) return Shell.toast('Tick ít nhất 1 mục trong danh sách.');
        const made = picks.map(t => ({id: uid(), tpl: P.LISTS[k].tpl, f: {t}, img: {}}));
        state.doc.pages.push(...made);
        render(); save();
        byId('tn-grid').querySelector('[data-id="' + made[0].id + '"]')?.scrollIntoView({block: 'nearest', behavior: 'smooth'});
        Shell.toast('Đã tạo ' + made.length + ' bìa.');
      }
    });
    new ResizeObserver(fitAll).observe(grid);
  }

  async function load() {
    try {
      state.doc = await Shell.api('/api/tool-nho');
    } catch (error) {
      Shell.toast('Không tải được dữ liệu: ' + error.message);
    }
    state.doc.pages ||= [];
    // mỗi mẫu luôn có 1 trang gốc (chỉ lưu khi anh sửa); bản cũ chưa có thì lấy trang đầu tiên của mẫu đó làm gốc
    for (const tpl of Object.keys(P.TEMPLATES).reverse()) {
      if (state.doc.pages.some(p => p.id === GOC(tpl))) continue;
      const first = state.doc.pages.find(p => p.tpl === tpl);
      if (first) first.id = GOC(tpl); else state.doc.pages.unshift({id: GOC(tpl), tpl, f: {}, img: {}});
    }
    render();
    document.fonts?.ready.then(fitAll);
  }

  bind();
  load();
})();
