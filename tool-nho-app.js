/* Tool nhỏ (/tool-nho): Ghép ảnh 3D (tool-nho-ghep.js, dùng chung thao tác trang với Bìa 3D), danh mục Phân loại note (tool-nho-note.js), Bìa 3D / Văn bản lưu ý – sửa chữ trực tiếp trên trang, dán ảnh Ctrl+V vào ô chờ,
   chuột phải để nhân đôi / tải / xoá, chọn nhiều trang rồi tải các ảnh lẻ một lần. Lưu ở /api/tool-nho. */
(() => {
  const Shell = window.GDHomeShell, P = window.GDHomeToolPages, G = window.GDHomeToolGhep, Img = window.GDHomeImages;
  const byId = id => document.getElementById(id);
  const state = {cat: 'bia', doc: {pages: [], updatedAt: 0}, sel: new Set()};
  try { const c = localStorage.getItem('tool-nho-cat'); state.cat = ['luu-y', 'note', 'ghep'].includes(c) ? c : 'bia'; } catch { /* mặc định Bìa 3D */ }
  // /tool-nho?note=<id> (từ trang Dự án): mở thẳng bảng note đó
  const openNote = new URLSearchParams(location.search).get('note');
  if (openNote !== null) { state.cat = 'note'; history.replaceState(null, '', '/tool-nho'); }
  const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const tplOf = page => P.TEMPLATES[page.tpl];
  const isGhep = () => state.cat === 'ghep';
  // Ghép ảnh 3D: bộ đang mở; chưa có bộ nào thì tạo sẵn 1 bộ chỉ có bìa tổng (lưu khi anh sửa)
  let albumId = '';
  try { albumId = localStorage.getItem('tool-nho-ghep') || ''; } catch { /* mở bộ đầu tiên */ }
  function makeAlbum(from) {
    const base = state.doc.base?.['bia-du-an'];
    return G.newAlbum(uid(), {id: uid(), tpl: 'bia-du-an', f: {...base?.f}, img: {}}, from);
  }
  function album() {
    const list = state.doc.ghep ||= [];
    if (!list.length) list.push(makeAlbum());
    const a = list.find(x => x.id === albumId) || list[0];
    albumId = a.id;
    return a;
  }
  const isModern = () => isGhep() && !!album().style;
  const pagesRef = () => isGhep() ? album().items : state.doc.pages;
  const setPages = list => { if (isGhep()) album().items = list; else state.doc.pages = list; };
  const inCat = () => isGhep() ? album().items : state.doc.pages.filter(p => tplOf(p).cat === state.cat);
  const esc = Shell.escape;
  // Trang gốc: mỗi mẫu 1 trang cố định (id goc-<mẫu>), luôn có, không xoá được
  const GOC = tpl => 'goc-' + tpl, isGoc = page => page.id === GOC(page.tpl);
  const listOf = k => state.doc.lists?.[k] || P.LISTS[k].items;
  let editingList = null, lastPick = null, dropSide, cardAt;
  const closedLists = new Set();
  const TYPICAL = {ghep: 'bia-phong', bia: 'bia-tang', 'luu-y': 'luu-y-tk'};
  const pageOf = el => pagesRef().find(p => p.id === el?.closest('[data-id]')?.dataset.id);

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
  const noteTool = window.GDHomeToolNote.mount({root: byId('tn-note'), nav: byId('tn-note-nav'), Shell, notes: () => state.doc.notes ||= [], save: () => save('note'), open: openNote,
    loadProjects: () => loadProjects(),
    pickProject: (el, linked, onPick) => { const r = el.getBoundingClientRect(); openProjectMenu(r.left, r.bottom + 4, onPick, true, linked); }});
  function renderNav() {
    byId('tn-nav').querySelectorAll('[data-cat]').forEach(b => b.classList.toggle('is-on', b.dataset.cat === state.cat));
    if (state.cat === 'note') return;
    // 1 nút: tạo theo mẫu điển hình (trạng thái gốc đã lưu); mẫu khác thì nhân đôi trang gốc của mẫu đó
    const typical = TYPICAL[state.cat];
    byId('tn-add').innerHTML = '<button type="button" class="btn btn-outline btn-sm" data-add="' + typical + '" title="Tạo theo trạng thái gốc của ' + P.TEMPLATES[typical].name +
      '. Mẫu khác: chuột phải trang gốc → Nhân đôi">+ Thêm trang (' + P.TEMPLATES[typical].name + ')</button>' +
      (isGhep() ? '<label class="btn btn-primary btn-sm" title="Chọn nhiều ảnh một lần, kéo thả thẳng ảnh vào giữa các bìa, hoặc rê chuột vào đây rồi Ctrl+V">+ Thêm ảnh 3D<input type="file" accept="image/*" multiple data-photos hidden></label>' : '');
    const n = inCat().filter(p => state.sel.has(p.id)).length;
    byId('tn-download').textContent = n ? 'Tải ' + n + ' ảnh đã chọn' : 'Tải ảnh đã chọn';
    byId('tn-download').disabled = !n;
    byId('tn-download').className = 'btn btn-sm ' + (isGhep() ? 'btn-outline' : 'btn-primary');
    document.querySelectorAll('#tn-reset, .tn-bar > .tn-check, #tn-download').forEach(el => { el.style.display = (el.id === 'tn-reset' ? isGhep() : isModern()) ? 'none' : ''; });
    const all = byId('tn-all'), total = inCat().length;
    all.checked = !!total && n === total; all.indeterminate = n > 0 && n < total;
  }
  const pageHtml = (page, url = imgUrl) => isGhep() ? G.traditional(album(), page, url) : P.render(page, url);
  function cardHtml(page, i) {
    return '<article class="tn-card' + (state.sel.has(page.id) ? ' is-sel' : '') + ' tn-card-' + tplOf(page).cat + '" data-id="' + page.id + '">' +
      '<header class="tn-card-h" draggable="true" title="Kéo để đổi thứ tự (tên file tải về theo thứ tự này)"><span class="tn-grip" aria-hidden="true">⠿</span><label class="tn-check"><input type="checkbox" data-sel' + (state.sel.has(page.id) ? ' checked' : '') + '>' +
      '<span>' + (i + 1) + '. ' + tplOf(page).name + (isGoc(page) ? ' <em class="tn-goc">gốc</em>' : '') + '</span></label>' +
      '<button type="button" class="tn-more" data-more title="Nhân đôi, tải ảnh, xoá (hoặc chuột phải vào trang)" aria-label="Thao tác trang">⋯</button></header>' +
      '<div class="tn-stage" draggable="true">' + pageHtml(page) + '</div></article>';
  }
  function renderLists() {
    const box = byId('tn-lists');
    box.hidden = state.cat !== 'bia' && !isGhep();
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
    byId('tn-ghep-nav').hidden = true;
    byId('tn-pages').hidden = isNote;
    if (isNote) return noteTool.render();
    byId('tn-ghep-nav').hidden = byId('tn-g-panel').hidden = !isGhep();
    byId('tn-hint').textContent = HINT[isModern() ? 'modern' : state.cat] || HINT.bia;
    if (isGhep()) renderGhepSide();
    const list = inCat();
    byId('tn-grid').className = 'tn-grid tn-grid-' + (isModern() ? 'modern' : state.cat);
    if (isModern()) { byId('tn-grid').innerHTML = modernCards(); return fitAll(); }
    byId('tn-grid').innerHTML = list.length ? list.map(cardHtml).join('') : '<p class="tn-empty">Chưa có trang nào. Bấm nút “+ …” ở trên để thêm.</p>';
    fitAll();
  }
  function rerenderCard(page) {
    if (isGhep()) return render();   // tên phòng, thông tin công trình nằm trên nhiều trang
    const card = byId('tn-grid').querySelector('[data-id="' + page.id + '"]');
    if (!card) return render();
    card.outerHTML = cardHtml(page, inCat().indexOf(page));
    fitAll();
  }
  // Trang vẽ ở kích thước thật (2000/2601 px) rồi thu nhỏ vừa thẻ
  function fit(card) {
    const stage = card.querySelector('.tn-stage'), el = stage.firstElementChild;
    const k = stage.clientWidth / el.offsetWidth;
    el.style.transform = 'scale(' + k + ')';
    stage.style.height = Math.ceil(el.offsetHeight * k) + 'px';
  }
  const fitAll = () => { applyZoom(); byId('tn-grid').querySelectorAll('.tn-card').forEach(fit); };
  // Zoom cỡ trang: đổi số trang / hàng, trang luôn dàn khít bề ngang vùng nhìn. Nhớ theo % (100 = số cột tự xếp) nên đổi màn hình vẫn đúng
  let zoom = 100, cols = {base: 1, now: 1, max: 1};
  try { zoom = Math.min(2000, Math.max(20, Number(localStorage.getItem('tool-nho-zoom')) || 100)); } catch { /* 100% */ }
  function applyZoom() {
    const grid = byId('tn-grid'), bar = byId('tn-zoom');
    grid.style.gridTemplateColumns = '';
    const auto = getComputedStyle(grid).gridTemplateColumns;
    if (!/px/.test(auto)) return;   // lưới đang ẩn
    const base = auto.split(' ').length, max = Math.max(base + 2, Math.round(base * 2.5));
    cols = {base, max, now: Math.min(max, Math.max(1, Math.round(base * 100 / zoom)))};
    if (cols.now !== base) grid.style.gridTemplateColumns = 'repeat(' + cols.now + ', minmax(0, 1fr))';
    bar.min = -max; bar.max = -1; bar.value = -cols.now;
    byId('tn-zoom-n').textContent = Math.round(base * 100 / cols.now) + '%';
    bar.setAttribute('aria-valuetext', cols.now + ' trang mỗi hàng');
  }
  function setCols(n) {
    n = Math.min(cols.max, Math.max(1, n));
    if (n === cols.now) return;
    zoom = cols.base * 100 / n;
    const main = scroller(), at = main.scrollTop / main.scrollHeight;
    fitAll();
    main.scrollTop = at * main.scrollHeight;   // vẫn ở quanh chỗ đang xem
    try { localStorage.setItem('tool-nho-zoom', zoom); } catch { /* bỏ qua */ }
  }
  // khung đang cuộn: vùng làm việc, trên điện thoại là cả trang
  const scroller = () => { const m = document.querySelector('.gd-app-main'); return getComputedStyle(m).overflowY === 'visible' ? document.scrollingElement : m; };

  // ---------- ghép ảnh 3D ----------
  const HINT = {
    bia: byId('tn-hint').textContent,
    ghep: 'Kéo thả ảnh từ máy vào giữa các bìa (thả nhiều ảnh một lần được). Nắm chỗ nào trên ảnh cũng kéo đổi thứ tự được, đang chọn nhiều trang thì kéo cả nhóm. Bấm vào chữ để sửa. Chuột phải: nhân đôi, tải, xoá.',
    modern: 'Kéo ảnh này thả lên ảnh kia để đổi chỗ. Kéo ảnh vào thanh đầu tờ khác để chuyển sang tờ đó. Thả ảnh từ máy vào tờ nào thì thêm vào tờ đó. Bấm vào chữ để sửa.'
  };
  const albumName = a => G.fileName({...a, pa: '', date: ''}).replace(/\.pdf$/, '');
  function renderGhepSide() {
    const cur = album();
    byId('tn-ghep-nav').innerHTML = '<details class="sb-collapsible" open><summary class="sb-head">Bộ ghép</summary><nav class="sb-body sb-nav" aria-label="Bộ ghép">' +
      state.doc.ghep.map(a => '<button type="button" data-album="' + a.id + '" class="' + (a === cur ? 'is-on' : '') + '"><span>' + esc(albumName(a)) + '</span><b>' + esc(a.pa) + '</b></button>').join('') +
      '</nav><div class="sb-body"><button type="button" class="btn btn-outline btn-sm" data-new-album>+ Bộ ghép mới</button></div></details>';
    const panel = byId('tn-g-panel'), key = document.activeElement?.closest?.('#tn-g-panel [data-g]')?.dataset.g;
    panel.innerHTML = G.panel(cur);
    if (key) panel.querySelector('[data-g="' + key + '"]').focus();
  }
  function modernCards() {
    const a = album(), pages = G.pagesOf(a);
    return pages.map((p, i) => {
      const photos = p.kind === 'photos', n = p.items?.length, b = (act, label, text, off) => '<button type="button" class="tn-more" data-mp="' + act + '" title="' + label + '" aria-label="' + label + '"' + (off ? ' disabled' : '') + '>' + text + '</button>';
      return '<article class="tn-card tn-card-m" data-first="' + (photos ? p.items[0].id : p.item.id) + '" data-last="' + (photos ? p.items[n - 1].id : p.item.id) + '">' +
        '<header class="tn-card-h is-fixed"><span class="tn-m-name">Tờ ' + (i + 1) + (photos ? ' · ' + n + ' ảnh' : '') + '</span>' +
        (photos ? b('less', 'Bớt 1 ảnh ở tờ này', '−', n < 2) + b('more', 'Thêm 1 ảnh vào tờ này (lấy từ tờ sau)', '+', n >= p.left || n >= G.PER_MAX) + b('next', 'Đổi cách xếp tờ này', '⟳', p.choices < 2) : '') + '</header>' +
        '<div class="tn-stage">' + G.modern(a, p, i + 1, pages.length, imgUrl) + '</div></article>';
    }).join('');
  }
  // Chữ tự điền (tên không gian, công trình, phương án + ngày) và chữ cùng ô ở trang khác: cập nhật tại chỗ, không vẽ lại
  function syncText(from) {
    const a = album(), grid = byId('tn-grid');
    grid.querySelectorAll('[data-auto]').forEach(el => { if (el !== from) el.textContent = G.AUTO[el.dataset.auto](a, pageOf(el)); });
    const id = from?.closest('[data-id]')?.dataset.id;
    if (id) grid.querySelectorAll('[data-id="' + id + '"] [data-f="' + from.dataset.f + '"]').forEach(el => { if (el !== from) el.textContent = from.textContent; });
  }
  // Ảnh nào vào cũng về rộng 2000 px, 240 ppi, JPG
  async function normalizePhoto(file) {
    const bmp = await createImageBitmap(file).catch(() => { throw new Error('không đọc được “' + file.name + '”'); });
    try {
      const h = Math.round(bmp.height * G.W / bmp.width);
      if (h > 6000 || h < 50) throw new Error('“' + file.name + '” quá dài so với bề rộng');
      const c = document.createElement('canvas'); c.width = G.W; c.height = h;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, G.W, h);
      g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, G.W, h);
      return {h, blob: await toJpeg(c, G.DPI)};
    } finally { bmp.close(); }
  }
  async function toJpeg(canvas, dpi) {
    const blob = await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Trình duyệt không xuất được ảnh.')), 'image/jpeg', 0.93));
    return new Blob([P.setJpegDpi(new Uint8Array(await blob.arrayBuffer()), dpi)], {type: 'image/jpeg'});
  }
  // Thêm ảnh sau trang afterId (null = đầu dãy, bỏ trống = cuối); tải 3 ảnh song song nhưng giữ đúng thứ tự tên file
  async function addPhotos(files, afterId) {
    files = [...files].filter(f => /^image\//.test(f.type)).sort((a, b) => a.name.localeCompare(b.name, 'vi', {numeric: true}));
    if (!files.length) return Shell.toast('Chỉ thêm được ảnh.');
    const target = album().id, find = () => state.doc.ghep.find(a => a.id === target);
    if (find().items.length + files.length > G.MAX_ITEMS) return Shell.toast('Mỗi bộ tối đa ' + G.MAX_ITEMS + ' trang.');
    if (afterId === undefined) afterId = find().items.at(-1)?.id ?? null;
    const made = [], failed = [], queue = files.map((f, i) => [f, i]);
    let done = 0;
    const work = async () => {
      for (let job; (job = queue.shift());) {
        const [file, i] = job;
        try {
          const {blob, h} = await normalizePhoto(file);
          const name = await Img.uploadAsset(blob, Shell.authHeaders, '/api/tool-nho/anh');
          const url = URL.createObjectURL(blob);
          urls.set(name, url); loading.set(name, Promise.resolve(url));
          const a = find();
          if (!a) return;
          made[i] = {id: uid(), tpl: 'anh', f: {}, img: {a: name}, h};
          let at = -1;   // đứng ngay sau ảnh trước nó trong lượt này; chưa có thì sau trang afterId
          for (let k = i - 1; k >= 0 && at < 0; k--) if (made[k]) at = a.items.findIndex(p => p.id === made[k].id);
          if (at < 0) at = afterId === null ? -1 : a.items.findIndex(p => p.id === afterId);
          if (at < 0 && afterId !== null) at = a.items.length - 1;
          a.items.splice(at + 1, 0, made[i]);
        } catch (error) { failed.push(error.message); }
        Shell.saveStatus(byId('save-status'), 'saving', '', 'Đang thêm ảnh ' + ++done + '/' + files.length + '…');
        if (isGhep() && album().id === target) render();
      }
    };
    await Promise.all([work(), work(), work()]);
    save();
    Shell.toast(failed.length ? 'Thêm được ' + (files.length - failed.length) + '/' + files.length + ' ảnh. Lỗi: ' + failed.slice(0, 2).join('; ') : 'Đã thêm ' + files.length + ' ảnh.');
  }
  async function putLogo(file) {
    try {
      const {full} = await Img.compress(file);
      const name = await Img.uploadAsset(full, Shell.authHeaders);
      urls.set(name, URL.createObjectURL(full)); loading.set(name, Promise.resolve(urls.get(name)));
      album().logo.img = name;
      render(); save();
    } catch (error) { Shell.toast('Không tải được logo: ' + error.message); }
  }
  // Xuất lần lượt từng trang của bộ thành JPG 2000 px; each(ảnh, số trang, trang)
  let busy = false;
  const setBtn = (act, text) => { for (const b of byId('tn-g-panel').querySelectorAll('[data-g-act=pdf], [data-g-act=luu]')) { b.disabled = busy; if (b.dataset.gAct === act) b.textContent = text; } };
  async function eachPage(a, pages, each) {
    for (const [i, page] of pages.entries()) {
      const plain = !a.style && page.tpl === 'anh' && a.logo.on === false && !Object.values(a.show).some(Boolean);   // ảnh trơn: lấy thẳng ảnh gốc 2000 px
      await each(plain ? await assetBlob(page.img.a) : await exportHtml(url => a.style ? G.modern(a, page, i + 1, pages.length, url) : G.traditional(a, page, url), G.DPI), i + 1, page);
    }
  }
  const sheetsOf = a => a.style ? G.pagesOf(a) : [...a.items];
  async function exportPdf() {
    if (busy) return;
    busy = true;
    const a = album(), label = t => setBtn('pdf', t);
    try {
      label('Đang chuẩn bị…');
      await loadScript('/vendor/pdf-lib.min.js', 'PDFLib');
      const pages = sheetsOf(a), doc = await window.PDFLib.PDFDocument.create(), pt = 72 / G.DPI;
      doc.setTitle(G.fileName(a).replace(/\.pdf$/, ''));
      await eachPage(a, pages, async (blob, no) => {
        label('Đang ghép ' + no + '/' + pages.length + '…');
        const image = await doc.embedJpg(await blob.arrayBuffer());
        doc.addPage([G.W * pt, image.height * pt]).drawImage(image, {x: 0, y: 0, width: G.W * pt, height: image.height * pt});
      });
      label('Đang ghi file…');
      const bytes = await doc.save();
      download(new Blob([bytes], {type: 'application/pdf'}), G.fileName(a));
      Shell.toast('Đã ghép ' + pages.length + ' trang, ' + (bytes.length / 1048576).toFixed(1) + ' MB.');
    } catch (error) { Shell.toast('Không ghép được PDF: ' + error.message); }
    finally { busy = false; label('Tải PDF'); }
  }
  // Lưu vào dự án: mỗi trang 1 ảnh trong Phối cảnh 3D, đặt tên và nén y như tải PDF 3D lên ở trang Dự án (splitAndUploadPdfRenders)
  async function saveToProject(project) {
    if (busy) return;
    busy = true;
    const a = album(), label = t => setBtn('luu', t), enc = encodeURIComponent, headers = Shell.authHeaders();
    delete headers['Content-Type'];   // gửi FormData: trình duyệt tự đặt
    let done = 0;
    try {
      label('Đang chuẩn bị…');
      const pages = sheetsOf(a), source = G.fileName(a), {hub} = (await Shell.api('/api/project-hub/project?id=' + enc(project.id))).project;
      const old = (hub.documents || []).filter(d => d.type === 'render' && d.sourcePdf === source), extra = old.filter(d => d.pageNumber > pages.length);
      if (old.length && !await Shell.ask({title: 'Dự án đã có bộ này', message: '“' + source.replace(/\.pdf$/, '') + '” đã lưu ' + old.length + ' trang trong dự án ' + project.name + '. Thay bằng ' + pages.length + ' trang hiện tại' + (extra.length ? ' (bỏ ' + extra.length + ' trang cuối bị thừa)' : '') + '? Muốn giữ cả hai thì đổi tên bộ, phương án hoặc ngày ghép.', okText: 'Thay'})) return;
      await eachPage(a, pages, async (blob, no, page) => {
        label('Đang lưu ' + no + '/' + pages.length + '…');
        const {full, thumb} = await Img.compress(blob), body = new FormData();
        body.set('full', full);
        if (thumb !== full) body.set('thumb', thumb);
        const room = (page.tpl === 'anh' ? page.f?.r || G.roomOf(a.items, page) : page.room ? P.value(page.room, 't').replace(/\s+/g, ' ').trim() : '') || 'Cả nhà';
        const r = await fetch('/api/project-hub/documents/upload?projectId=' + enc(project.id) + '&name=' + enc(source.replace(/\.pdf$/, '') + '_trang_' + no + '.webp') + '&type=render&room=' + enc(room) + '&pageNumber=' + no + '&sourcePdf=' + enc(source), {method: 'POST', headers, body});
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'HTTP ' + r.status);
        done = no;
      });
      for (const d of extra) await Shell.api('/api/project-hub/documents/delete', {method: 'POST', body: {projectId: project.id, documentId: d.id}});
      if (a.project !== project.id) { a.project = project.id; save(); }
      Shell.toast('Đã lưu ' + pages.length + ' trang vào Phối cảnh 3D của dự án ' + project.name + '.');
    } catch (error) { Shell.toast('Chưa lưu xong vào dự án' + (done ? ' (mới được ' + done + ' trang, bấm lưu lại để làm tiếp)' : '') + ': ' + error.message); }
    finally {
      busy = false; label('Lưu vào dự án…');
      if (done) try { new BroadcastChannel('gdhome-assets').postMessage({type: 'upload', projectId: project.id, at: Date.now()}); } catch { /* tab khác tự thấy khi tải lại */ }
    }
  }
  function bindGhep() {
    byId('tn-ghep-nav').addEventListener('click', e => {
      const id = e.target.closest('[data-album]')?.dataset.album;
      if (id) albumId = id;
      else if (e.target.closest('[data-new-album]')) {
        if (state.doc.ghep.length >= 40) return Shell.toast('Tối đa 40 bộ ghép, xoá bớt bộ cũ.');
        const a = makeAlbum(album());   // giữ kiểu ghép, logo, thông tin đang dùng
        state.doc.ghep.unshift(a); albumId = a.id; save();
      } else return;
      try { localStorage.setItem('tool-nho-ghep', albumId); } catch { /* bỏ qua */ }
      state.sel.clear(); render();
    });
    const panel = byId('tn-g-panel');
    panel.addEventListener('input', e => {
      const key = e.target.dataset.g, a = album();
      if (!key) return;
      const [root, sub] = key.split('.'), v = e.target.type === 'checkbox' ? e.target.checked : ['range', 'select-one'].includes(e.target.type) && key !== 'pos' ? Number(e.target.value) : e.target.value;
      if (sub) a[root][sub] = v; else a[root] = v;
      if (e.target.type === 'range') {
        e.target.nextElementSibling.textContent = v + '%';
        document.querySelectorAll('#tn-grid .tn-lg').forEach(el => { el.style.cssText = G.logoStyle(a.logo); });
        document.querySelectorAll('#tn-grid .tn-inf').forEach(el => { el.style.cssText = G.infStyle(a.inf); });
      } else if (key === 'pa' || key === 'date') syncText();
      else if (key === 'per') { a.c = {}; render(); }
      else if (key !== 'title') render();
      save('g:' + key);
    });
    panel.addEventListener('change', e => {
      if (e.target.matches('[data-g-logo]') && e.target.files[0]) putLogo(e.target.files[0]);
      if (['title', 'pa'].includes(e.target.dataset.g)) {   // tên bộ ở cột trái: sửa tại chỗ, vẽ lại sẽ nuốt mất cú bấm kế tiếp
        const [name, pa] = byId('tn-ghep-nav').querySelector('.is-on').children;
        name.textContent = albumName(album()); pa.textContent = album().pa;
      }
    });
    panel.addEventListener('click', async e => {
      const a = album(), style = e.target.closest('[data-style]'), at = e.target.closest('[data-at]'), act = e.target.closest('[data-g-act]')?.dataset.gAct;
      if (style) { a.style = style.dataset.style; state.sel.clear(); render(); save(); }
      if (at) { a.logo.at = at.dataset.at; render(); save(); }
      if (act === 'mix') { a.seed = 1 + Math.floor(Math.random() * 999999); a.v = {}; a.c = {}; render(); save(); }
      if (act === 'no-logo') { delete a.logo.img; render(); save(); }
      if (act === 'pdf') exportPdf();
      if (act === 'luu') {
        const r = e.target.getBoundingClientRect();
        openProjectMenu(r.left, r.bottom + 4, saveToProject, 'active', '', a.project);
      }
      if (act === 'project') {
        const r = e.target.getBoundingClientRect();
        openProjectMenu(r.left, r.bottom + 4, project => fillProject(a.items.find(p => p.tpl === 'bia-du-an'), project), 'active');
      }
      if (act === 'del' && await Shell.ask({title: 'Xoá bộ ghép này?', message: 'Xoá ' + a.items.length + ' trang trong bộ. Bấm nhầm thì Hoàn tác (Ctrl+Z) được khi chưa đóng trang.', okText: 'Xoá', danger: true})) {
        state.doc.ghep = state.doc.ghep.filter(x => x !== a); state.sel.clear(); render(); save();
      }
    });
    byId('tn-add').addEventListener('change', e => { if (e.target.matches('[data-photos]')) { addPhotos(e.target.files); e.target.value = ''; } });
    byId('tn-grid').addEventListener('click', e => {
      const act = e.target.closest('[data-mp]')?.dataset.mp;
      if (!act) return;
      const a = album(), id = e.target.closest('.tn-card').dataset.first, n = G.pagesOf(a).find(p => p.items?.[0].id === id).items.length;
      if (act === 'next') a.v = {...a.v, [id]: (a.v[id] || 0) + 1};
      else a.c = {...a.c, [id]: n + (act === 'more' ? 1 : -1)};
      render(); save();
    });
    // Thả ảnh từ máy: vào giữa 2 trang (vạch đỏ), hoặc vào 1 tờ ở kiểu hiện đại
    const pane = byId('tn-pages'), hasFiles = e => isGhep() && e.dataTransfer?.types.includes('Files');
    const clear = () => pane.querySelectorAll('.is-drop-before, .is-drop-after, .is-drop-on').forEach(c => c.classList.remove('is-drop-before', 'is-drop-after', 'is-drop-on'));
    pane.addEventListener('dragover', e => {
      if (!hasFiles(e)) return;
      e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; clear();
      const card = cardAt(e);
      card?.classList.add(isModern() ? 'is-drop-on' : dropSide(card, e));
    });
    pane.addEventListener('dragleave', e => { if (!pane.contains(e.relatedTarget)) clear(); });
    pane.addEventListener('drop', e => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      const card = pane.querySelector('.is-drop-before, .is-drop-after, .is-drop-on'), before = card?.classList.contains('is-drop-before');
      clear();
      const list = pagesRef(), id = card?.dataset.last || card?.dataset.id;
      addPhotos(e.dataTransfer.files, !id ? undefined : before ? list[list.findIndex(p => p.id === id) - 1]?.id ?? null : id);
    });
    // thả trượt ra ngoài thì trình duyệt không mở ảnh thay trang
    for (const type of ['dragover', 'drop']) addEventListener(type, e => { if (hasFiles(e)) e.preventDefault(); });
  }
  function fillProject(page, project) {
    if (!page) return Shell.toast('Bộ này chưa có bìa dự án.');
    page.f = {...page.f, ...P.fromProject(project)};
    if (isGhep()) { Object.assign(album(), {title: project.name.slice(0, 120), project: project.id}); render(); }
    else rerenderCard(page);
    save();
    Shell.toast('Đã điền theo dự án ' + project.name + '.');
  }

  // ---------- hoàn tác (mọi danh mục): so bản trước / sau mỗi lần lưu, gõ liền mạch gộp 1 bước ----------
  let undoBar = null, snap = '', stepOpen = null;
  const snapshot = () => JSON.stringify({pages: state.doc.pages, lists: state.doc.lists, base: state.doc.base, notes: state.doc.notes, ghep: state.doc.ghep});
  function record(typing) {
    const now = snapshot();
    if (now === snap) return;
    if (typing && stepOpen?.typing === typing && Date.now() - stepOpen.at < 900) Object.assign(stepOpen, {after: now, at: Date.now()});
    else undoBar.push(stepOpen = {before: snap, after: now, at: Date.now(), typing});
    snap = now;
  }
  function undoStep(step, back) {
    stepOpen = null; snap = back ? step.before : step.after;
    Object.assign(state.doc, {lists: undefined, base: undefined}, JSON.parse(snap));
    state.sel.clear(); render(); save();
  }

  // ---------- lưu ----------
  let saveTimer;
  function save(typing) {   // typing: ô đang gõ / kéo, gõ liền mạch chỉ tính 1 bước hoàn tác
    record(typing);
    clearTimeout(saveTimer);
    Shell.saveStatus(byId('save-status'), 'saving');
    saveTimer = setTimeout(post, 700);
  }
  // nối đuôi: lượt lưu trước chưa xong thì mốc baseAt còn cũ, server sẽ tưởng máy khác vừa sửa
  let saving = Promise.resolve();
  const post = () => saving = saving.catch(() => {}).then(() => send());
  async function send(force = false) {
    try {
      const res = await Shell.api('/api/tool-nho', {method: 'POST', body: {pages: state.doc.pages, lists: state.doc.lists, notes: state.doc.notes, ghep: state.doc.ghep, base: state.doc.base, baseAt: state.doc.updatedAt, force}});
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
    const page = after ? {...after, id: uid(), f: {...after.f}, img: {...after.img}} : {id: uid(), tpl, f: {...base?.f}, img: {...base?.img}};
    const list = pagesRef(), at = after ? list.indexOf(after) + 1 : list.length;
    list.splice(at, 0, page);
    render(); save();
    byId('tn-grid').querySelector('[data-id="' + page.id + '"]')?.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  }
  async function removePages(pages) {
    if (pages.some(isGoc)) Shell.toast('Trang gốc không xoá được (chỉ sửa).');
    pages = pages.filter(p => !isGoc(p));
    if (!pages.length || !await Shell.ask({title: 'Xoá ' + pages.length + ' trang?', message: 'Trang đã xoá không lấy lại được.', okText: 'Xoá', danger: true})) return;
    setPages(pagesRef().filter(p => !pages.includes(p)));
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

  // Hình nhỏ đi theo con trỏ khi kéo (không che chỗ sắp thả), kèm số trang nếu kéo cả nhóm
  function dragGhost(e, el, count) {
    const pic = el.querySelector('.tn-photo, .tn-bg'), c = document.createElement('canvas');
    if (!pic?.naturalWidth) return;
    c.width = 200; c.height = Math.min(260, Math.round(200 * pic.naturalHeight / pic.naturalWidth));
    c.className = 'tn-ghost';
    const g = c.getContext('2d'), title = el.querySelector('.tn-big-t')?.textContent;
    g.drawImage(pic, 0, 0, c.width, c.height);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    if (title) { g.font = '600 15px "Segoe UI", sans-serif'; g.fillText(title, 100, c.height / 2, 184); }
    if (count > 1) { g.fillStyle = '#7d2025'; g.beginPath(); g.arc(178, 22, 16, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 15px Roboto, sans-serif'; g.fillText(count, 178, 23); }
    document.body.append(c);
    e.dataTransfer.setDragImage(c, 100, c.height / 2);
    setTimeout(() => c.remove());
  }

  // ---------- xuất ảnh ----------
  const scripts = {};
  function loadScript(src, name) {
    if (window[name]) return Promise.resolve();
    return scripts[src] ||= new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.onload = resolve;
      s.onerror = () => { delete scripts[src]; reject(new Error('Không tải được bộ xuất file.')); };
      document.head.append(s);
    });
  }
  async function assetBlob(name) {
    const url = await loadAsset(name);
    if (!url) throw new Error('có ảnh chưa tải được, thử lại sau ít phút');
    return (await fetch(url)).blob();
  }
  const exportPage = page => exportHtml(url => pageHtml(page, url), tplOf(page).dpi);
  async function exportHtml(html, dpi) {
    const names = new Set();
    html(name => { names.add(name); return ''; });   // lượt 1: gom tên ảnh trang này cần
    const got = await Promise.all([loadScript('/vendor/html2canvas.min.js', 'html2canvas'), ...[...names].map(loadAsset)]);
    if (got.slice(1).some(u => !u)) throw new Error('có ảnh chưa tải được, thử lại sau ít phút');
    const host = document.createElement('div');
    host.className = 'tn-export';
    host.innerHTML = html(name => urls.get(name) || '');
    document.body.append(host);
    try {
      await document.fonts.ready;
      await Promise.all([...host.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
      const canvas = await window.html2canvas(host.firstElementChild, {scale: 1, backgroundColor: '#ffffff', logging: false, windowWidth: host.firstElementChild.offsetWidth + 200,
        ignoreElements: el => el.classList.contains('gd-app-layout')});   // không chép cả lưới trang vào bản tạm (bộ nhiều ảnh rất chậm)
      return await toJpeg(canvas, dpi);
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
      if (m === 'project') openProjectMenu(x, y, project => fillProject(page, project), isGhep() ? 'active' : false);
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
  async function openProjectMenu(x, y, onPick, building = false, linked = '', first = '') {   // building: true = chỉ dự án đang Thi công, 'active' = đang Thiết kế + Thi công; first: dự án đưa lên đầu; linked: dự án đang gắn (có nút bỏ gắn)
    try { await loadProjects(); } catch (error) { return Shell.toast('Không tải được danh sách dự án: ' + error.message); }
    closeMenu();
    menu = document.createElement('div');
    menu.className = 'tn-menu tn-projects'; menu.setAttribute('role', 'menu');
    menu.innerHTML = '<input type="search" placeholder="Tìm dự án…" aria-label="Tìm dự án"><div class="tn-projects-list"></div>' + (linked ? '<button type="button" role="menuitem" class="is-danger" data-unlink>Bỏ gắn dự án</button>' : '');
    const list = menu.querySelector('.tn-projects-list'), input = menu.querySelector('input');
    const fold = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
    let shown = building === 'active' ? Shell.activeProjects(projects) : building ? projects.filter(Shell.isBuilding) : projects;
    if (first) shown = [...projects.filter(p => p.id === first), ...shown.filter(p => p.id !== first)];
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
      if (el.dataset.f === 'r') {   // tên không gian gõ riêng cho ảnh này; xoá trắng = tự theo bìa phòng
        el.toggleAttribute('data-auto', false);
        if (!page.f.r.trim()) { delete page.f.r; el.dataset.auto = 'room'; }
      }
      if (isGhep()) syncText(el);
      fit(el.closest('.tn-card'));
      save(page.id + el.dataset.f);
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
    // thẻ dưới con trỏ; đang ở khe hoặc chỗ trống thì lấy thẻ gần nhất
    cardAt = e => {
      const on = e.target.closest?.('.tn-card');
      if (on) return on;
      const far = c => { const r = c.getBoundingClientRect(); return Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), 3 * Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); };
      return [...grid.children].filter(c => c.matches('.tn-card')).map(c => [far(c), c]).sort((a, b) => a[0] - b[0])[0]?.[1];
    };
    dropSide = (card, e) => {
      const r = card.getBoundingClientRect(), wide = r.width > grid.clientWidth * 0.6;
      grid.classList.toggle('is-one', wide);
      return (wide ? e.clientY < r.top + r.height / 2 : e.clientX < r.left + r.width / 2) ? 'is-drop-before' : 'is-drop-after';
    };
    const clearDrop = () => grid.querySelectorAll('.is-drop-before, .is-drop-after, .is-drop-on').forEach(c => c.classList.remove('is-drop-before', 'is-drop-after', 'is-drop-on'));
    grid.addEventListener('dragstart', e => {
      const h = e.target.closest?.('.tn-ph, .tn-stage[draggable=true], .tn-card-h:not(.is-fixed)');
      if (!h) return;
      dragId = pageOf(h).id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', dragId);
      const group = !isModern() && isGhep() && state.sel.has(dragId) ? inCat().filter(p => state.sel.has(p.id)) : [];
      dragGhost(e, h.matches('.tn-ph') ? h : h.closest('.tn-card'), group.length);
      if (h.matches('.tn-ph')) h.classList.add('is-dragging');
      else for (const id of group.length ? group.map(p => p.id) : [dragId]) grid.querySelector('.tn-card[data-id="' + id + '"]')?.classList.add('is-dragging');
    });
    grid.addEventListener('dragover', e => {
      const card = dragId && cardAt(e);
      if (!card) return;
      e.preventDefault();
      clearDrop();
      if (isModern()) return (e.target.closest('.tn-ph') || card).classList.add('is-drop-on');
      if (card.dataset.id === dragId) return;
      card.classList.add(dropSide(card, e));
    });
    grid.addEventListener('drop', e => {
      const card = dragId && cardAt(e);
      if (!card) return;
      e.preventDefault();
      const list = pagesRef(), moving = list.find(p => p.id === dragId), photo = isModern() && pageOf(e.target.closest('.tn-ph'));
      if (photo && moving && photo !== moving) {   // hiện đại: thả lên ảnh khác = đổi chỗ 2 ảnh
        const a = list.indexOf(moving), b = list.indexOf(photo);
        list[a] = photo; list[b] = moving;
        render(); save();
        return;
      }
      const target = isModern() ? list.find(p => p.id === card.dataset.last) : pageOf(card), after = isModern() || card.classList.contains('is-drop-after');
      const group = isGhep() && state.sel.has(dragId) ? list.filter(p => state.sel.has(p.id)) : [moving];   // đang chọn nhiều trang: kéo cả nhóm
      if (!moving || !target || photo || group.includes(target)) return;
      group.forEach(p => list.splice(list.indexOf(p), 1));
      list.splice(list.indexOf(target) + (after ? 1 : 0), 0, ...group);
      render(); save();
    });
    grid.addEventListener('dragend', () => { dragId = null; clearDrop(); grid.querySelectorAll('.is-dragging').forEach(c => c.classList.remove('is-dragging')); });
    // Bấm vào chữ để sửa / bôi đen thì không kéo cả trang
    grid.addEventListener('pointerdown', e => { const s = e.target.closest('.tn-card .tn-stage[draggable]'); if (s) s.draggable = !e.target.closest('[data-f], input, button'); }, true);
    // Đang kéo (trang hoặc ảnh từ máy) mà tới gần mép trên / dưới: tự cuộn, càng sát mép càng nhanh
    let edge = null;
    const roll = () => {
      if (!edge || performance.now() - edge.t > 400) { edge = null; return; }   // thôi kéo thì dragover ngừng báo
      const main = scroller(), page = main === document.scrollingElement, r = page ? {top: 0, bottom: innerHeight} : main.getBoundingClientRect(), zone = 120;
      const up = r.top + zone - edge.y, down = edge.y - (r.bottom - zone);
      if (up > 0) main.scrollTop -= 3 + 22 * Math.min(1, up / zone);
      else if (down > 0) main.scrollTop += 3 + 22 * Math.min(1, down / zone);
      requestAnimationFrame(roll);
    };
    document.addEventListener('dragover', e => {
      if (!dragId && !(isGhep() && e.dataTransfer?.types.includes('Files'))) return;
      const idle = !edge;
      edge = {y: e.clientY, t: performance.now()};
      if (idle) requestAnimationFrame(roll);
    }, true);
    for (const type of ['drop', 'dragend']) document.addEventListener(type, () => { edge = null; }, true);
    byId('tn-zoom').addEventListener('input', e => setCols(-Number(e.target.value)));
    byId('tn-zoom-box').addEventListener('click', e => { const z = e.target.closest('[data-zoom]')?.dataset.zoom; if (z) setCols(z === '0' ? cols.base : cols.now - Number(z)); });
    byId('tn-pages').addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); setCols(cols.now + Math.sign(e.deltaY)); } }, {passive: false});
    applyZoom();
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
        if (isGhep() && pagesRef().length + made.length > G.MAX_ITEMS) return Shell.toast('Mỗi bộ tối đa ' + G.MAX_ITEMS + ' trang.');
        pagesRef().push(...made);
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
    for (const tpl of Object.keys(P.TEMPLATES).filter(t => P.TEMPLATES[t].cat !== 'ghep').reverse()) {
      if (state.doc.pages.some(p => p.id === GOC(tpl))) continue;
      const first = state.doc.pages.find(p => p.tpl === tpl);
      if (first) first.id = GOC(tpl); else state.doc.pages.unshift({id: GOC(tpl), tpl, f: {}, img: {}});
    }
    album();
    snap = snapshot(); stepOpen = null; undoBar.clear();
    render();
    document.fonts?.ready.then(fitAll);
  }

  undoBar = Shell.undoBar(document.querySelector('.shell-toolbar'), undoStep);
  bind();
  bindGhep();
  load();
})();
