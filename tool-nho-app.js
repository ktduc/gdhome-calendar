/* Tool nhỏ (/tool-nho): danh mục Bìa 3D / Văn bản lưu ý – sửa chữ trực tiếp trên trang, dán ảnh Ctrl+V vào ô chờ,
   chuột phải để nhân đôi / tải / xoá, chọn nhiều trang rồi tải các ảnh lẻ một lần. Lưu ở /api/tool-nho. */
(() => {
  const Shell = window.GDHomeShell, P = window.GDHomeToolPages, Img = window.GDHomeImages;
  const byId = id => document.getElementById(id);
  const state = {cat: 'bia', doc: {pages: [], updatedAt: 0}, sel: new Set()};
  try { state.cat = localStorage.getItem('tool-nho-cat') === 'luu-y' ? 'luu-y' : 'bia'; } catch { /* mặc định Bìa 3D */ }
  const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const tplOf = page => P.TEMPLATES[page.tpl];
  const inCat = () => state.doc.pages.filter(p => tplOf(p).cat === state.cat);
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
  function renderNav() {
    byId('tn-nav').querySelectorAll('[data-cat]').forEach(b => b.classList.toggle('is-on', b.dataset.cat === state.cat));
    byId('tn-add').innerHTML = Object.entries(P.TEMPLATES).filter(([, t]) => t.cat === state.cat)
      .map(([id, t]) => '<button type="button" class="btn btn-outline btn-sm" data-add="' + id + '">+ ' + t.name + '</button>').join('');
    const n = inCat().filter(p => state.sel.has(p.id)).length;
    byId('tn-download').textContent = n ? 'Tải ' + n + ' ảnh đã chọn' : 'Tải ảnh đã chọn';
    byId('tn-download').disabled = !n;
    const all = byId('tn-all'), total = inCat().length;
    all.checked = !!total && n === total; all.indeterminate = n > 0 && n < total;
  }
  function cardHtml(page, i) {
    return '<article class="tn-card' + (state.sel.has(page.id) ? ' is-sel' : '') + ' tn-card-' + tplOf(page).cat + '" data-id="' + page.id + '">' +
      '<header class="tn-card-h"><label class="tn-check"><input type="checkbox" data-sel' + (state.sel.has(page.id) ? ' checked' : '') + '>' +
      '<span>' + (i + 1) + '. ' + tplOf(page).name + '</span></label>' +
      '<button type="button" class="tn-more" data-more title="Nhân đôi, tải ảnh, xoá (hoặc chuột phải vào trang)" aria-label="Thao tác trang">⋯</button></header>' +
      '<div class="tn-stage">' + P.render(page, imgUrl) + '</div></article>';
  }
  function render() {
    renderNav();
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
  async function post(force = false) {
    try {
      const res = await Shell.api('/api/tool-nho', {method: 'POST', body: {pages: state.doc.pages, baseAt: state.doc.updatedAt, force}});
      state.doc.updatedAt = res.updatedAt;
      Shell.saveStatus(byId('save-status'), 'saved');
    } catch (error) {
      if (error.status === 409) {
        if (await Shell.ask({title: 'Các trang đã được sửa ở nơi khác', message: 'Máy hoặc tab khác vừa lưu bản mới hơn. Ghi đè bằng bản trên máy này?\nChọn Huỷ: tải lại bản mới nhất (bỏ thay đổi vừa rồi).', okText: 'Ghi đè', danger: true})) return post(true);
        return load();
      }
      Shell.saveStatus(byId('save-status'), 'error');
      Shell.toast('Không lưu được: ' + error.message);
    }
  }

  // ---------- thao tác trang ----------
  function addPage(tpl, after) {
    const page = after ? {id: uid(), tpl: after.tpl, f: {...after.f}, img: {...after.img}} : {id: uid(), tpl, f: {}, img: {}};
    const list = state.doc.pages, at = after ? list.indexOf(after) + 1 : list.length;
    list.splice(at, 0, page);
    render(); save();
    byId('tn-grid').querySelector('[data-id="' + page.id + '"]')?.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  }
  async function removePages(pages) {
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
  function openMenu(page, x, y) {
    closeMenu();
    const many = state.sel.has(page.id) && state.sel.size > 1 ? inCat().filter(p => state.sel.has(p.id)) : [page];
    menu = document.createElement('div');
    menu.className = 'tn-menu'; menu.setAttribute('role', 'menu');
    menu.innerHTML = '<button type="button" role="menuitem" data-m="dup">⧉ Nhân đôi trang</button>' +
      '<button type="button" role="menuitem" data-m="dl">⤓ Tải ' + (many.length > 1 ? many.length + ' ảnh đã chọn' : 'ảnh trang này') + '</button>' +
      '<button type="button" role="menuitem" data-m="del" class="is-danger">🗑 Xoá ' + (many.length > 1 ? many.length + ' trang đã chọn' : 'trang') + '</button>';
    document.body.append(menu);
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.min(x, innerWidth - r.width - 8) + 'px';
    menu.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
    menu.onclick = e => {
      const m = e.target.closest('[data-m]')?.dataset.m;
      if (!m) return;
      closeMenu();
      if (m === 'dup') addPage(null, page);
      if (m === 'dl') downloadPages(many);
      if (m === 'del') removePages(many);
    };
    menu.querySelector('button').focus();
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
    new ResizeObserver(fitAll).observe(grid);
  }

  async function load() {
    try {
      state.doc = await Shell.api('/api/tool-nho');
    } catch (error) {
      Shell.toast('Không tải được dữ liệu: ' + error.message);
    }
    // lần đầu: mỗi mẫu 1 trang để sửa luôn (chỉ lưu khi anh sửa)
    if (!state.doc.pages?.length) state.doc = {pages: Object.keys(P.TEMPLATES).map(tpl => ({id: uid(), tpl, f: {}, img: {}})), updatedAt: state.doc.updatedAt || 0};
    render();
    document.fonts?.ready.then(fitAll);
  }

  bind();
  load();
})();
