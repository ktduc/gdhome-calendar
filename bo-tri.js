/* Bố trí layout (/bo-tri): chọn dự án -> bản đo hiện trạng làm nền -> kê đồ theo phương án. Lưu ở /api/layouts/<dự án>; bản đo chỉ đọc. */
(() => {
  const C = window.GDPlanCore, L = window.GDLayoutCore, A = window.GDLayoutAuto, SH = window.GDLayoutSheet, Info = window.GDProjectInfo, Shell = window.GDHomeShell, $ = id => document.getElementById(id), esc = v => Shell.escape(String(v ?? ''));
  const svg = $('bt-svg'), world = $('bt-world'), pop = $('bt-pop');
  const qs = new URLSearchParams(location.search);
  const S = {pid: Shell.project(), projects: [], sites: [], site: null, doc: {plans: [], updatedAt: 0}, cur: null, st: null, fi: 0, sel: '', more: [], add: false, room: '', siteAt: 0, mode: 'plan', sh: 0, scale: 50, wish: {}, pick: {}, place: null, ghost: null, view: {x: 0, y: 0, k: .1}, cabs: []};
  let timer = 0, saving = null, stale = false, hist = null, seq = 0;
  const uid = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const url = () => '/api/layouts/' + encodeURIComponent(S.pid);
  const floor = () => S.site?.floors[S.fi];
  const items = () => { const f = floor(); return f && S.st ? (S.st.floors[f.id] ||= {items: []}).items : []; };
  const group = () => [S.sel, ...S.more].map(id => items().find(i => i.id === id)).filter(Boolean);
  const selItem = () => items().find(i => i.id === S.sel);

  // ---------- lưu (gom 800ms; máy khác vừa lưu thì dừng, nhắc tải lại) ----------
  function queue() { if (stale) return; clearTimeout(timer); Shell.saveStatus($('save-status'), 'pending'); timer = setTimeout(flush, 800); }
  async function flush() {
    clearTimeout(timer); timer = 0;
    if (stale || !S.pid) return;
    await saving;
    Shell.saveStatus($('save-status'), 'saving');
    const doc = S.doc;
    saving = Shell.api(url(), {method: 'POST', body: {plans: doc.plans, baseAt: doc.updatedAt}}).then(r => { doc.updatedAt = r.updatedAt; if (!timer) Shell.saveStatus($('save-status'), 'saved'); }, e => {
      Shell.saveStatus($('save-status'), 'error');
      if (e.status === 409) { stale = true; Shell.toast('Layout dự án này vừa được sửa ở máy / tab khác – tải lại trang để lấy bản mới (thay đổi vừa rồi chưa lưu).'); }
      else { timer = setTimeout(flush, 15000); Shell.toast('Chưa lưu được, sẽ tự thử lại: ' + e.message); }
    });
    return saving;
  }
  addEventListener('beforeunload', e => { if (timer) { flush(); e.preventDefault(); } });
  function changed(before) {   // before = JSON trước khi sửa
    let after = JSON.stringify(S.st);
    if (before === after) return render();
    if (S.site) { stampBase(); after = JSON.stringify(S.st); }
    hist.push({id: S.cur.id, before, after});
    S.cur.data = JSON.parse(after); S.cur.updatedAt = Date.now(); queue(); render();
  }
  const stampBase = () => { for (const f of S.site.floors) if (S.st.floors[f.id]?.items.length) S.st.floors[f.id].base = L.baseOf(f); };   // nhớ dáng phòng lúc kê, bản đo đổi thì dời đồ theo
  function edit(fn) { const b = JSON.stringify(S.st); fn(); changed(b); }
  function histStep(e, back) {
    if (e.id !== S.cur?.id) return false;
    S.st = JSON.parse(back ? e.before : e.after); S.cur.data = JSON.parse(back ? e.before : e.after); if (!selItem()) S.sel = '';
    if (S.mode === 'plan') S.sh = Math.max(0, S.sh);
    queue(); render();
  }

  // ---------- cột trái ----------
  function renderSide() {
    const mine = S.sites.filter(p => p.projectId === S.pid), other = S.sites.filter(p => !p.projectId), opt = p => '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>', cur = S.st?.site || '';
    const lost = cur && ![...mine, ...other].some(p => p.id === cur) ? '<option value="' + esc(cur) + '">(bản đo đang dùng)</option>' : '';
    $('bt-site').innerHTML = '<option value="">- Chọn bản đo -</option>' + lost + mine.map(opt).join('') + (other.length ? '<optgroup label="Chưa gắn dự án">' + other.map(opt).join('') + '</optgroup>' : '');
    $('bt-site').value = cur;
    $('bt-site').disabled = !S.cur;
    $('bt-site-edit').href = '/ve-hien-trang' + (cur ? '?plan=' + encodeURIComponent(cur) : '');
    $('bt-site-edit').textContent = cur ? 'Mở bản đo để sửa' : 'Vẽ bản đo mới';
    $('bt-add').hidden = !S.pid;
    $('bt-list').innerHTML = !S.pid ? '' : S.doc.plans.map(p => '<div class="bt-item' + (p === S.cur ? ' is-on' : '') + '" data-id="' + esc(p.id) + '"><button type="button" class="bt-open">' + esc(p.name) + '</button>' +
      '<button type="button" class="bt-x" data-dup title="Nhân bản" aria-label="Nhân bản">⧉</button><button type="button" class="bt-x" data-ren title="Đổi tên" aria-label="Đổi tên">✎</button><button type="button" class="bt-x" data-del title="Xoá" aria-label="Xoá">✕</button></div>').join('') || '<p class="bt-note">Dự án chưa có phương án.</p>';
  }
  $('bt-list').addEventListener('click', async e => {
    const p = S.doc.plans.find(x => x.id === e.target.closest('[data-id]')?.dataset.id);
    if (!p || stale) return;
    if (e.target.closest('[data-ren]')) {
      const n = await Shell.ask({title: 'Tên phương án', input: {value: p.name}});
      if (n?.trim()) { p.name = n.trim().slice(0, 120); queue(); render(); }
    } else if (e.target.closest('[data-dup]')) {
      const q = {...JSON.parse(JSON.stringify(p)), id: uid(), name: 'PA' + (S.doc.plans.length + 1), updatedAt: Date.now()};
      S.doc.plans.push(q); queue(); open(q);
    } else if (e.target.closest('[data-del]')) {
      if (!await Shell.ask({title: 'Xoá phương án', message: 'Xoá "' + p.name + '" khỏi dự án? Không hoàn tác được.', okText: 'Xoá', danger: true})) return;
      S.doc.plans = S.doc.plans.filter(x => x !== p); queue();
      if (p === S.cur) open(S.doc.plans[0] || null); else renderSide();
    } else open(p);
  });
  $('bt-add').addEventListener('click', () => {
    if (stale || !S.pid) return;
    const site = S.st?.site || (S.sites.find(p => p.id === qs.get('hien-trang')) || S.sites.find(p => p.projectId === S.pid))?.id || '';
    const p = {id: uid(), kind: 'bt', name: 'PA' + (S.doc.plans.length + 1), data: {site, floors: {}, info: S.st?.info}, updatedAt: Date.now()};
    S.doc.plans.push(p); queue(); open(p);
  });
  $('bt-site').addEventListener('change', async e => { const id = e.target.value; if (items().length && !await Shell.ask({title: 'Đổi bản đo', message: 'Đồ đã kê giữ nguyên toạ độ theo bản đo cũ, có thể lệch trên bản đo mới. Vẫn đổi?', okText: 'Đổi'})) { e.target.value = S.st.site; return; } edit(() => { S.st.site = id; }); await loadSite(); fit(); });
  $('bt-project').addEventListener('change', async e => {
    if (timer) await flush();
    S.pid = e.target.value; Shell.project(S.pid); loadProject();
  });

  // ---------- mở ----------
  async function loadSite(keep) {
    const id = S.st?.site, n = ++seq, at = floor()?.id;
    if (!keep) { S.site = null; S.fi = 0; }
    if (id) {
      try {
        const {data, updatedAt} = await Shell.api('/api/site-plans/' + encodeURIComponent(id));
        if (n !== seq) return;
        const p = {...C.newPlan(), ...data};
        p.floors = (data.floors || []).map((f, i) => ({...f, id: /^[\w-]{1,40}$/.test(f.id || '') ? f.id : 'f' + i, name: f.name || 'Tầng ' + (i + 1), rooms: (f.rooms || []).map(r => ({segs: [], openings: [], devices: [], ...r})), columns: f.columns || [], dims: [], notes: [], arrows: [], photos: [], pimgs: [], bg: null}));
        S.site = p.floors.length ? p : null; S.siteAt = updatedAt || 0; S.fi = Math.max(0, p.floors.findIndex(f => keep ? f.id === at : f.rooms.length));
        if (S.site) return followSite();
      } catch (e) { if (n === seq) Shell.toast('Không mở được bản đo: ' + e.message); }
    }
    render();
  }
  // Bản đo khác lúc kê: dời đồ theo tường rồi lưu; tủ lạnh kẹt giữa hệ tủ (bản cũ) đưa về đầu
  function followSite() {
    const before = JSON.stringify(S.st); let n = 0; const odd = [];
    for (const f of S.site.floors) {
      const q = S.st.floors[f.id]; if (!q?.items.length) continue;
      if (q.base) { const r = L.follow(q.base, f, q.items); q.items = r.items; n += r.n; odd.push(...r.odd); }
      q.items = q.items.map(i => i.eq && i.run ? L.settle(f, i) : i);
    }
    if (n || odd.length) Shell.toast('Bản đo vừa đổi' + (n ? ', đã dời ' + n + ' món theo tường' : '') + (odd.length ? '. Xem lại đồ ở ' + odd.join(', ') + ' (phòng đổi dáng)' : '') + '.');
    if (JSON.stringify(S.st) !== before || odd.length) { stampBase(); changed(before); } else render();
  }
  // Có người sửa bản đo ở tab / máy khác: khi quay lại trang và mỗi 45 giây
  let looked = 0;
  async function watchSite() {
    if (document.hidden || drag || S.place || stale || !S.st?.site || Date.now() - looked < 3000) return;
    looked = Date.now(); const id = S.st.site;
    try { S.sites = (await Shell.api('/api/site-plans')).plans || []; } catch { return; }
    if (S.st?.site === id && !drag && S.siteAt && S.sites.find(p => p.id === id)?.updatedAt > S.siteAt) await loadSite(true);
  }
  document.addEventListener('visibilitychange', watchSite); addEventListener('focus', watchSite); setInterval(watchSite, 45000);
  // Tên phòng thuộc bản đo: ghi thẳng vào đó để 2 trang luôn giống nhau
  async function renameRoom(r, name) {
    const u = '/api/site-plans/' + encodeURIComponent(S.st.site), doc = await Shell.api(u), raw = doc.data.floors.flatMap(f => f.rooms || []).find(x => x.id === r.id);
    if (!raw) throw new Error('phòng này không còn trong bản đo');
    raw.name = name;
    const at = await Shell.api(u, {method: 'POST', body: {name: doc.name, projectId: doc.projectId, data: doc.data, baseAt: doc.updatedAt}});
    if (doc.updatedAt > S.siteAt) await loadSite(true);
    S.siteAt = at.updatedAt; const now = S.site.floors.flatMap(f => f.rooms).find(x => x.id === r.id); if (now) now.name = name; render();
    Shell.toast('Đã đổi tên phòng trong bản đo.');
  }
  async function open(p) {
    S.cur = p; S.sel = S.room = ''; S.more = []; S.sh = 0; S.pick = {}; S.place = null; S.st = p ? L.normalize(p.data) : null; hist.clear();
    history.replaceState(null, '', '/bo-tri?project=' + encodeURIComponent(S.pid) + (p ? '&pa=' + encodeURIComponent(p.id) : ''));
    await loadSite(); fit(); refreshCabs();
  }
  async function loadProject() {
    const pid = S.pid;
    S.doc = {plans: [], updatedAt: 0}; S.cabs = []; S.wish = {}; stale = false;
    if (pid) {
      Shell.api('/api/surveys/' + encodeURIComponent(pid)).then(d => { if (pid === S.pid) S.wish = A.wishFrom(d.answers || {}); }, () => { /* chưa khảo sát / không có quyền: bố trí theo mặc định */ });
      try { const d = await Shell.api(url()); if (pid !== S.pid) return; S.doc = d; } catch (e) { stale = true; Shell.saveStatus($('save-status'), 'error'); Shell.toast('Không tải được phương án: ' + e.message); }
      Shell.api('/api/cabinet-plans/' + encodeURIComponent(pid)).then(d => { if (pid === S.pid) { S.cabs = (d.plans || []).filter(p => ['bep', 'mod'].includes(p.kind) && p.data); renderLib(); refreshCabs(); } }, () => { /* không có quyền Bản vẽ tủ: ẩn nhóm */ });
    }
    renderLib();
    await open(S.doc.plans.find(p => p.id === qs.get('pa')) || S.doc.plans[0] || null);
  }
  async function start() {
    hist = Shell.undoBar($('bt-toolbar'), histStep);
    renderLib();
    const get = (u, f) => Shell.api(u).then(f, e => Shell.toast(e.status === 401 ? 'Cần đăng nhập để mở dự án.' : 'Không tải được dữ liệu: ' + e.message));
    await Promise.all([get('/api/projects', d => { S.projects = d.projects || []; }), get('/api/site-plans', d => { S.sites = d.plans || []; })]);
    if (S.projects.length && !S.projects.some(p => p.id === S.pid)) S.pid = '';
    $('bt-project').insertAdjacentHTML('beforeend', S.projects.map(p => '<option value="' + esc(p.id) + '">' + esc(p.name || p.id) + '</option>').join(''));
    $('bt-project').value = S.pid;
    await loadProject();
    if (qs.get('hien-trang') && S.pid && !S.doc.plans.length) $('bt-add').click();   // sang thẳng từ trang đo
  }

  // ---------- thư viện ----------
  const thumb = t => { const it = L.make(t), p = L.itemPrims(it, {sizes: false}), b = C.bounds(p), pad = 40; return '<svg viewBox="' + [b.x0 - pad, b.y0 - pad, b.x1 - b.x0 + pad * 2, b.y1 - b.y0 + pad * 2].map(Math.round).join(' ') + '" aria-hidden="true">' + p.map(q => prim({...q, hit: null})).join('') + '</svg>'; };
  function renderLib() {
    const groups = {};
    for (const [t, d] of Object.entries(L.TYPES)) if (d.g) (groups[d.g] ||= []).push('<button type="button" class="bt-tile" data-t="' + t + '" title="' + esc(d.label) + ' ' + d.w + ' × ' + d.d + '">' + thumb(t) + esc(d.label) + '</button>');
    const cabs = S.cabs.map(p => '<button type="button" class="bt-tile" data-cab="' + esc(p.id) + '" title="Lấy đúng hình chiếu bằng của bản vẽ tủ">' + '<b>' + (p.kind === 'bep' ? 'Tủ bếp' : 'Tủ module') + '</b>' + esc(p.name || '') + '</button>').join('');
    $('bt-lib').innerHTML = (cabs ? '<details open><summary>Tủ đã vẽ của dự án</summary><div class="bt-grid">' + cabs + '</div></details>' : '') +
      Object.entries(groups).map(([g, l]) => '<details open><summary>' + esc(g) + '</summary><div class="bt-grid">' + l.join('') + '</div></details>').join('');
  }
  // hình chiếu bằng lấy từ khối 3D của tủ bếp / tủ module
  let cabLib = null;
  const script = src => new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => fail(new Error('Không tải được ' + src)); document.head.append(s); });
  async function cabShape(p) {
    cabLib ||= (async () => { for (const f of ['/khoang.js', '/tu-core.js', '/tu-bep.js', '/tu-mod.js']) await script(f); })();
    await cabLib;
    const M = window[p.kind === 'bep' ? 'GDKitchen' : 'GDModule'];
    return L.cabFootprint(M.model(M.normalize(p.data)));
  }
  async function refreshCabs() {   // bản vẽ tủ đã sửa -> cập nhật lại hình trên mặt bằng
    const st = S.st, list = Object.values(st?.floors || {}).flatMap(f => f.items).filter(i => i.cab), before = JSON.stringify(st);
    for (const it of list) { const p = S.cabs.find(c => c.id === it.cab); if (!p) continue; try { const f = await cabShape(p); if (f) Object.assign(it, f); } catch { /* giữ hình cũ */ } }
    if (list.length && st === S.st && JSON.stringify(st) !== before) { S.cur.data = JSON.parse(JSON.stringify(st)); queue(); render(); }
  }
  async function startPlace(tile) {
    if (!floor()) return Shell.toast(S.cur ? 'Chọn bản đo hiện trạng trước.' : 'Chọn dự án và phương án trước.');
    let it;
    if (tile.dataset.cab) {
      const p = S.cabs.find(c => c.id === tile.dataset.cab);
      let f = null;
      try { f = await cabShape(p); } catch (e) { return Shell.toast(e.message); }
      if (!f) return Shell.toast('Bản vẽ tủ này chưa có module nào.');
      it = L.make('cab', {...f, cab: p.id, name: p.kind === 'bep' ? 'Hệ tủ bếp' : p.name || 'Tủ'});
    } else it = L.make(tile.dataset.t);
    S.place = it; S.ghost = null; S.sel = '';
    renderSel(); hint();
  }
  let tileDrag = null;
  $('bt-lib').addEventListener('pointerdown', e => { const t = e.target.closest('.bt-tile'); if (t && e.pointerType === 'mouse') { tileDrag = {x: e.clientX, y: e.clientY}; startPlace(t); } });
  $('bt-lib').addEventListener('click', e => { const t = e.target.closest('.bt-tile'); if (t && !S.place) startPlace(t); });
  addEventListener('pointermove', e => { if (tileDrag && S.place && e.target.closest?.('#bt-stage')) moveGhost(e); });
  addEventListener('pointerup', e => { if (tileDrag && S.place && Math.hypot(e.clientX - tileDrag.x, e.clientY - tileDrag.y) > 20 && document.elementFromPoint(e.clientX, e.clientY)?.closest('#bt-stage')) { moveGhost(e); drop(); } tileDrag = null; });

  // ---------- vẽ ----------
  const n = v => Math.round(v * 10) / 10 || 0;
  function prim(p, mm = 0) {   // mm > 0: bề dày nét theo mm bản vẽ (để in), 0: nét theo px màn hình
    const hit = p.hit ? ' data-hit="' + esc(p.hit) + '"' : '';
    const st = (p.stroke && p.stroke !== 'none' ? ' stroke="' + esc(p.stroke) + '" stroke-width="' + n((p.w || 1) * (mm || 1)) + '"' + (mm ? '' : ' vector-effect="non-scaling-stroke"') : '') + (p.dash ? ' stroke-dasharray="' + (mm ? p.dash.split(' ').map(v => n(v * mm)).join(' ') : esc(p.dash)) + '"' : '');
    if (p.t === 'line') return '<line x1="' + n(p.a[0]) + '" y1="' + n(p.a[1]) + '" x2="' + n(p.b[0]) + '" y2="' + n(p.b[1]) + '"' + st + hit + '/>';
    if (p.t === 'poly') return '<' + (p.close ? 'polygon' : 'polyline') + ' points="' + p.pts.map(q => n(q[0]) + ',' + n(q[1])).join(' ') + '" fill="' + esc(p.fill || 'none') + '"' + st + hit + '/>';
    if (p.t === 'circle') return '<circle cx="' + n(p.c[0]) + '" cy="' + n(p.c[1]) + '" r="' + n(p.r) + '" fill="' + esc(p.fill || 'none') + '"' + st + hit + '/>';
    if (p.t === 'arc') { const q = a => n(p.c[0] + p.r * Math.cos(a)) + ' ' + n(p.c[1] + p.r * Math.sin(a)); return '<path d="M' + q(p.a0) + 'A' + n(p.r) + ' ' + n(p.r) + ' 0 ' + (Math.abs(p.a1 - p.a0) > Math.PI ? 1 : 0) + ' ' + (p.a1 > p.a0 ? 1 : 0) + ' ' + q(p.a1) + '" fill="none"' + st + hit + '/>'; }
    if (p.t === 'text') return '<text x="' + n(p.p[0]) + '" y="' + n(p.p[1]) + '" font-size="' + n(p.size) + '" text-anchor="' + esc(p.anchor || 'middle') + '" dominant-baseline="middle" fill="' + esc(p.fill || '#111') + '"' + (p.weight ? ' font-weight="' + p.weight + '"' : '') + (p.rot ? ' transform="rotate(' + n(p.rot) + ' ' + n(p.p[0]) + ' ' + n(p.p[1]) + ')"' : '') + hit + '>' + esc(p.s) + '</text>';
    return '';
  }
  const drawPrims = f => L.prims(S.site, f, S.st.floors[f.id]?.items || [], {...S.st.show, scale: S.scale}).filter(p => p.layer !== 'HIT');
  // các tờ: anh chưa chỉnh thì tự chia; tỉ lệ tờ quyết luôn cỡ chữ trên mặt bằng
  let pages = {ctx: null, sheets: [], lay: []};
  function calcSheets() {
    const ctx = {plan: S.site, floors: S.st.floors, show: S.st.show}, sheets = S.st.sheets || SH.autoSheets(ctx);
    pages = {ctx, sheets, lay: SH.layout(ctx, sheets, S.st.sync !== false)};
    S.sh = Math.min(Math.max(0, S.sh), Math.max(0, sheets.length - 1));
    const id = floor()?.id, i = sheets.findIndex(s => s.zones.some(z => z.floor === id));
    S.scale = pages.lay[i]?.scale || 50;
    if (S.mode === 'plan' && i >= 0) S.sh = i;
  }
  function render() {
    renderSide();
    const f = floor(), ok = !!(S.st && f);
    if (ok) calcSheets(); else if (S.mode === 'sheet') S.mode = 'plan';
    const paper = S.mode === 'sheet';
    document.querySelectorAll('[data-mode]').forEach(b => { b.disabled = !ok; b.setAttribute('aria-selected', b.dataset.mode === S.mode); });
    $('bt-lib').hidden = paper; $('bt-sheets').hidden = $('bt-page').hidden = !paper; $('bt-floors').hidden = paper;
    if (paper) renderSheets();
    $('bt-empty').hidden = ok;
    $('bt-empty').textContent = !S.pid ? 'Chọn dự án ở cột trái.' : !S.cur ? 'Bấm “+ Phương án mới” ở cột trái.' : !S.st.site ? 'Chọn bản đo hiện trạng của dự án ở cột trái, hoặc vẽ bản đo mới.' : 'Đang mở bản đo…';
    document.querySelectorAll('.bt-bar [data-act]').forEach(b => { b.disabled = !ok || paper && ['auto', 'fit', 'dxf'].includes(b.dataset.act); });
    document.querySelectorAll('[data-show]').forEach(b => { b.disabled = !ok; b.checked = !!S.st?.show[b.dataset.show]; });
    $('bt-floors').innerHTML = ok ? S.site.floors.map((x, i) => '<button type="button" role="tab" aria-selected="' + (i === S.fi) + '" data-floor="' + i + '">' + esc(x.name) + '</button>').join('') : '';
    $('bt-draw').innerHTML = ok ? drawPrims(f).map(p => prim(p)).join('') : '';
    renderWarn(); renderSel(); hint();
  }
  let audit = {warn: [], bad: new Set()};
  function renderWarn() {
    const box = $('bt-warn'), f = floor();
    box.hidden = !(S.st && f && items().length);
    audit = box.hidden ? {warn: [], bad: new Set()} : L.audit(S.site, f, items());
    if (box.hidden) return;
    box.classList.toggle('is-warn', audit.warn.length > 0);
    $('bt-warn-sum').textContent = audit.warn.length ? '⚠ ' + audit.warn.length + ' chỗ cần xem' : '✓ ' + items().length + ' món, không vướng';
    $('bt-warn-list').innerHTML = audit.warn.map(w => '<li><button type="button" data-go="' + esc(w.ids[0]) + '">' + esc(w.text) + '</button></li>').join('') || '<li>Không có gì cần sửa.</li>';
  }
  function renderSel(keepPop) {
    const it = selItem(), px = v => v / S.view.k, out = [], shown = b => L.prep(S.site, floor(), [b])[0], edge = (b, g) => b._g ? b._g.outline : L.quad(b, px(g));
    for (const b of items()) if (audit.bad.has(b.id)) out.push({t: 'poly', pts: edge(shown(b), 3), close: true, fill: 'rgba(217,119,6,.10)', stroke: '#d97706', w: 1.5, dash: '5 4'});
    const many = group();
    if (many.length > 1) for (const b of many) out.push({t: 'poly', pts: edge(shown(b), 4), close: true, fill: 'rgba(37,99,235,.08)', stroke: '#2563eb', w: b === it ? 2.5 : 1.5});
    else if (it) {
      const q = shown(it), knob = (c, hit) => out.push({t: 'circle', c, r: px(12), fill: 'transparent', hit}, {t: 'circle', c, r: px(5.5), fill: '#fff', stroke: '#2563eb', w: 2, hit});
      out.push({t: 'poly', pts: edge(q, 4), close: true, fill: 'none', stroke: '#2563eb', w: 2});
      if (q._g?.legs) { const g = q._g; knob(C.mul(C.add(g.back[0], g.front[0]), .5), 'end:0'); knob(C.mul(C.add(g.back.at(-1), g.front.at(-1)), .5), 'end:1'); }
      else {
      if (!it.fp) for (const [i, j] of L.TYPES[it.t].inwall ? [[-1, 0], [1, 0]] : [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [1, 1], [-1, 1]]) if ((i && j) ? Math.min(it.w, it.d) * S.view.k > 44 : (i ? it.d : it.w) * S.view.k > 14) knob(L.toW({...it, mir: false})([i * it.w / 2, j * it.d / 2]), 'h:' + i + ':' + j);
      const top = L.quad(it, px(26)), h = [(top[2][0] + top[3][0]) / 2, (top[2][1] + top[3][1]) / 2];
      out.push({t: 'circle', c: h, r: px(8), fill: '#fff', stroke: '#2563eb', w: 2, hit: 'rot:1'});
      }
      if (drag?.moved) out.push(...gaps(q));
    }
    const rm = !it && roomSel();
    if (rm) out.push({t: 'poly', pts: rm.pts, close: true, fill: 'rgba(37,99,235,.06)', stroke: '#2563eb', w: 1.5, dash: '6 4'});
    if (S.ghost) out.push(...L.itemPrims(shown(S.ghost), {sizes: false}).map(p => ({...p, hit: null})), {t: 'poly', fill: 'none', pts: edge(shown(S.ghost), 3), close: true, stroke: S.ghost.on ? '#16a34a' : '#2563eb', w: 2});
    $('bt-over').innerHTML = out.map(p => prim(p)).join('');
    document.querySelectorAll('.bt-tile').forEach(b => b.classList.toggle('is-on', !!S.place && (b.dataset.t === S.place.t || !!S.place.cab && b.dataset.cab === S.place.cab)));
    svg.classList.toggle('is-place', !!S.place);
    if (keepPop) return;
    pop.hidden = !it && !rm;
    if (rm) return roomPop(rm);
    if (!it) return;
    if (many.length > 1 || S.add) return void (pop.innerHTML = '<h3>' + many.length + ' món đang chọn</h3><p class="bt-note">Gióng theo món chọn đầu tiên: ' + esc(L.nameOf(it).toLowerCase()) + '. ' + (S.add ? 'Bấm vào món khác để thêm hoặc bỏ.' : 'Ctrl + bấm để thêm hoặc bỏ.') + '</p><div class="bt-btns"><button type="button" class="btn btn-primary btn-sm" data-do="align">Thẳng trục</button><button type="button" class="btn btn-outline btn-sm" data-do="align:ngang">Hàng ngang</button><button type="button" class="btn btn-outline btn-sm" data-do="align:doc">Hàng dọc</button><button type="button" class="btn btn-outline btn-sm" data-do="none">Bỏ chọn</button><button type="button" class="btn btn-outline btn-sm bt-del" data-do="del">Xoá</button></div>');
    const fam = L.familyOf(it.t), tv = it.t === 'tivi' && L.tvInfo(S.site, floor(), items(), it);
    const f = (l, k, v, a = 'type="number" step="10" inputmode="numeric"') => '<label>' + l + '<input data-f="' + k + '" value="' + esc(v) + '" ' + a + '></label>', fixed = it.fp ? 'disabled title="Theo bản vẽ tủ"' : 'type="number" step="10" inputmode="numeric"';
    pop.innerHTML = '<h3>' + esc(fam ? fam[0] : L.TYPES[it.t].label) + '</h3>' + (fam ? '<label>Loại<select data-f="type">' + Object.entries(fam[1]).map(([k, v]) => '<option value="' + k + '"' + (k === it.t ? ' selected' : '') + '>' + esc(v) + '</option>').join('') + '</select></label>' : '') + f('Tên', 'name', L.nameOf(it), 'type="text" maxlength="60"') + f(it.run ? 'Tổng dài' : 'Rộng', 'w', it.run ? it.run.len : it.w, fixed) + f('Sâu', 'd', it.d, fixed) + (it.run ? '' : f('Xoay (độ)', 'rot', it.rot || 0, 'type="number" step="15"')) +
      (L.TYPES[it.t].wall && !L.TYPES[it.t].ac && !it.fp ? '<label>Áp tường<select data-f="mode"><option value="">Xoay theo tường</option><option value="hug"' + (it.hug ? ' selected' : '') + '>Mặt thẳng, lưng ôm tường chéo</option>' + (L.TYPES[it.t].sys ? '<option value="run"' + (it.run ? ' selected' : '') + '>Chạy theo tường, tự nối góc</option>' : '') + '</select></label>' : '') +
      (tv ? '<label>Tivi<select data-f="inch"><option value="0">Tự đề xuất (' + tv.inch + '")</option>' + L.TV_SIZES.map(v => '<option value="' + v + '"' + (it.inch === v ? ' selected' : '') + '>' + v + ' inch</option>').join('') + '</select></label><p class="bt-note">' + (tv.dist ? 'Khoảng xem ' + (tv.dist / 1000).toFixed(1).replace('.', ',') + ' m: hợp ' + tv.inch + ' inch, to nhất ' + tv.max + ' inch.' : 'Chưa có sofa / giường đối diện để tính khoảng xem.') + '</p>' : '') +
      (it.run ? '<div class="bt-btns" role="group" aria-label="Dáng hệ tủ">' + ['I', 'L', 'U'].map(k => '<button type="button" class="btn btn-outline btn-sm" data-shape="' + k + '">Chữ ' + k + '</button>').join('') + '</div>' : '') +
      (it.run && it.eq ? '<div class="bt-eq">' + Object.entries(L.EQ).map(([k, d]) => '<label class="bt-ck"><input type="checkbox" data-eq="' + k + '"' + (it.eq.some(q => q.k === k) ? ' checked' : '') + '> ' + esc(d.label) + '</label>').join('') + '</div><button type="button" class="btn btn-outline btn-sm" data-do="eq" title="Chậu dưới cửa sổ, rửa bát sát chậu, bếp cách chậu từ 600">Tự xếp thiết bị</button>' : '') +
      '<div class="bt-btns">' + (it.run ? '' : '<button type="button" class="btn btn-outline btn-sm" data-do="turn" title="Phím R">Xoay 90°</button><button type="button" class="btn btn-outline btn-sm" data-do="mir" title="Phím M">Lật</button>') + '<button type="button" class="btn btn-outline btn-sm" data-do="dup" title="Ctrl+D">Nhân đôi</button><button type="button" class="btn btn-outline btn-sm" data-do="more" title="Hoặc Ctrl + bấm vào món khác">Chọn thêm</button>' +
      (it.cab ? '<a class="btn btn-outline btn-sm" href="/ban-ve-tu?project=' + encodeURIComponent(S.pid) + '&ban-ve=' + encodeURIComponent(it.cab) + '">Mở bản vẽ tủ</a>' : '') +
      '<button type="button" class="btn btn-outline btn-sm bt-del" data-do="del">Xoá</button></div>';
  }
  const hint = () => { $('bt-hint').textContent = S.place ? 'Bấm lên mặt bằng để đặt ' + L.nameOf(S.place).toLowerCase() + ' · R xoay · Shift: không bắt tường · Esc thôi' : floor() && !S.sel ? 'Kéo đồ từ thư viện vào mặt bằng · bấm vào phòng để đổi loại phòng, tự bố trí · lăn chuột phóng to' : ''; };

  // khoảng cách 4 phía + cỡ đang kéo
  function gaps(q) {
    const px = v => v / S.view.k, out = [], tag = (p, s) => { const w = px(s.length * 7 + 10), h = px(18); out.push({t: 'poly', pts: [[p[0] - w / 2, p[1] - h / 2], [p[0] + w / 2, p[1] - h / 2], [p[0] + w / 2, p[1] + h / 2], [p[0] - w / 2, p[1] + h / 2]], close: true, fill: '#2563eb'}, {t: 'text', p, s, size: px(12), fill: '#fff', weight: 600}); };
    if (q._g?.legs) { for (const l of q._g.legs) if (l.u1 - l.u0 > 50) tag(l.at2w((l.u0 + l.u1) / 2, q.d + px(16)), String(Math.round(l.u1 - l.u0))); return out; }
    const R = L.toW({...q, mir: false}), O = R([0, 0]), segs = [...L.walls(S.site, floor()).map(s => [s.a, s.b]), ...items().filter(b => b.id !== q.id && !L.TYPES[b.t].over && b.t !== 'tham').flatMap(b => L.shapes(L.prep(S.site, floor(), [b])[0])).flatMap(s => s.map((p, i) => [p, s[(i + 1) % s.length]]))];
    for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const e = C.unit(C.sub(R([i, j]), O)), p = C.add(R([i * q.w / 2, j * q.d / 2]), C.mul(e, -1)), t = L.cast(p, e, 6000, segs); if (t === null || t < 6) continue; const z = C.add(p, C.mul(e, t)); out.push({t: 'line', a: p, b: z, stroke: '#2563eb', w: 1}); tag(C.mul(C.add(p, z), .5), String(Math.round(t - 1))); }
    tag(O, Math.round(q.w) + ' × ' + Math.round(q.d));
    return out;
  }

  // ---------- phòng: loại phòng + tự bố trí ----------
  const roomSel = () => floor()?.rooms.find(r => r.id === S.room);
  const kinds = f => (S.st.floors[f.id] ||= {items: []}).kinds || {};
  const kindOf = r => kinds(floor())[r.id] || A.kindOf(r.name);
  function roomPop(r) {
    pop.innerHTML = '<h3>Phòng · ' + (C.area(r) / 1e6).toLocaleString('vi-VN', {maximumFractionDigits: 1}) + ' m²</h3><label>Tên phòng<input data-room="name" maxlength="60" value="' + esc(r.name) + '" title="Đổi luôn trong bản đo hiện trạng"></label><label>Loại phòng<select data-room="kind">' + Object.entries(A.KINDS).map(([k, v]) => '<option value="' + k + '"' + (k === kindOf(r) ? ' selected' : '') + '>' + v + '</option>').join('') + '</select></label>' +
      '<p class="bt-note">Điều hoà gợi ý: ' + A.btu(C.area(r) / 1e6).toLocaleString('vi-VN') + ' BTU</p><div class="bt-btns"><button type="button" class="btn btn-primary btn-sm" data-do="auto">Tự bố trí phòng</button><button type="button" class="btn btn-outline btn-sm bt-del" data-do="clear">Xoá đồ trong phòng</button></div>';
  }
  const inRoom = (f, i) => { const q = L.prep(S.site, f, [i])[0]; return L.roomAt(f, [q.x, q.y])?.id; };
  async function autoRoom(only) {
    const f = floor(), st = S.st, ids = only || f.rooms.filter(r => r.closed).map(r => r.id), old = items().filter(i => ids.includes(inRoom(f, i))), mine = old.filter(i => !i.auto), key = f.id + (only || '');
    if (mine.length && !await Shell.ask({title: 'Tự bố trí', message: 'Thay ' + old.length + ' món đang có trong ' + (only ? 'phòng này' : 'tầng này') + ' bằng phương án tự kê? Bấm hoàn tác để lấy lại.', okText: 'Thay'})) return;
    if (st !== S.st) return;
    const pick = S.pick[key] = old.length && !mine.length ? (S.pick[key] ?? 0) + 1 : 0;
    const all = S.site.floors, nguFrom = all.slice(0, all.indexOf(f)).flatMap(x => x.rooms.map(r => (S.st.floors[x.id]?.kinds || {})[r.id] || A.kindOf(r.name))).filter(k => /^ngu/.test(k)).length;
    const list = A.furnishFloor(S.site, f, items(), {kinds: kinds(f), wish: S.wish, pick, only, nguFrom});
    S.sel = '';
    edit(() => { S.st.floors[f.id].items = list; });
    Shell.toast('Phương án ' + (pick + 1) + (Object.keys(S.wish).length ? ' · theo phiếu khảo sát' : '') + '. Bấm lại để xem phương án khác.');
  }

  // ---------- tờ in ----------
  const shEdit = fn => edit(() => { S.st.sheets = JSON.parse(JSON.stringify(pages.sheets)); fn(S.st.sheets); });
  const info = () => { const p = Info.of(S.projects.find(p => p.id === S.pid)), o = S.st.info; return {owner: p.owner || o.owner, work: p.type ? p.work : o.work || p.work, addr: p.addr || o.addr || S.site?.address || p.name}; };
  const sheetSvg = i => SH.svg(pages.ctx, pages.lay[i], {prim, info: info(), logo, esc, foot: S.cur.name});
  function renderSheets() {
    if (!logo) loadLogo().then(() => { if (logo && S.mode === 'sheet') $('bt-page').innerHTML = sheetSvg(S.sh); });
    const sh = pages.sheets[S.sh], lay = pages.lay[S.sh], ck = (v, l, a) => '<label class="bt-ck"><input type="checkbox"' + (v ? ' checked' : '') + ' ' + a + '> ' + l + '</label>', opt = (v, l, on) => '<option value="' + v + '"' + (on ? ' selected' : '') + '>' + l + '</option>';
    const has = (f, r) => sh.zones.some(z => z.floor === f.id && (!z.rooms.length || z.rooms.includes(r.id)));
    $('bt-sheets').innerHTML = !sh ? '' : '<div class="bt-list">' + pages.sheets.map((s, i) => '<div class="bt-item' + (i === S.sh ? ' is-on' : '') + '"><button type="button" class="bt-open" data-sheet="' + i + '">Tờ ' + (i + 1) + ' · 1:' + pages.lay[i].scale + '</button>' + (pages.sheets.length > 1 ? '<button type="button" class="bt-x" data-shdel="' + i + '" title="Bỏ tờ" aria-label="Bỏ tờ ' + (i + 1) + '">✕</button>' : '') + '</div>').join('') + '</div>' +
      '<div class="bt-btns"><button type="button" class="btn btn-outline btn-sm" data-shadd>+ Thêm tờ</button><button type="button" class="btn btn-outline btn-sm" data-shauto' + (S.st.sheets ? '' : ' disabled') + '>Chia tự động</button></div>' +
      '<label class="bt-f">Tỉ lệ<select data-sh="scale">' + opt(0, 'Tự tính' + (sh.scale ? '' : ' (1:' + lay.scale + ')'), !sh.scale) + SH.SCALES.map(v => opt(v, '1:' + v, sh.scale === v)).join('') + '</select></label>' +
      '<label class="bt-f">Khổ A3<select data-sh="dir">' + opt('', 'Tự chọn', !sh.dir) + opt('ngang', 'Ngang', sh.dir === 'ngang') + opt('doc', 'Dọc', sh.dir === 'doc') + '</select></label>' +
      ck(S.st.sync !== false, 'Cả bộ chung 1 tỉ lệ', 'data-sync') + (lay.over ? '<p class="bt-note bt-over">Tỉ lệ này tràn giấy.</p>' : '') +
      '<h4>Vùng dàn trong tờ</h4>' + S.site.floors.filter(f => f.rooms.length).map(f => '<div class="bt-tree">' + ck(f.rooms.every(r => has(f, r)), '<b>' + esc(f.name) + '</b>', 'data-zf="' + esc(f.id) + '"') + SH.clusters(S.site, f).map((c, k, l) => (l.length > 1 ? ck(c.every(id => has(f, {id})), 'Khu ' + (k + 1), 'data-zf="' + esc(f.id) + '" data-zc="' + k + '"') : '') + '<div class="bt-sub">' + c.map(id => f.rooms.find(r => r.id === id)).map(r => ck(has(f, r), esc(r.name), 'data-zf="' + esc(f.id) + '" data-zr="' + esc(r.id) + '"')).join('') + '</div>').join('') + '</div>').join('') +
      (lay.zones.length ? '<h4>Tên bản vẽ</h4>' + lay.zones.map((z, i) => '<input class="bt-in" data-zt="' + i + '" aria-label="Tên bản vẽ ' + (i + 1) + '" maxlength="160" value="' + esc(SH.titleOf(S.site, z)) + '">').join('') : '');
    $('bt-page').innerHTML = lay ? sheetSvg(S.sh) : '';
  }
  $('bt-sheets').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sheet) { S.sh = Number(b.dataset.sheet); render(); }
    else if (b.dataset.shdel) shEdit(l => { l.splice(Number(b.dataset.shdel), 1); });
    else if ('shadd' in b.dataset) { const n = pages.sheets.length; S.sh = n; shEdit(l => { l.push({id: uid(), dir: '', scale: 0, zones: []}); }); }
    else if ('shauto' in b.dataset) edit(() => { delete S.st.sheets; });
  });
  $('bt-sheets').addEventListener('change', e => {
    const d = e.target.dataset, i = S.sh;
    if ('sync' in d) edit(() => { S.st.sync = e.target.checked; });
    else if (d.sh) shEdit(l => { l[i][d.sh] = d.sh === 'scale' ? Number(e.target.value) : e.target.value; });
    else if (d.zt) shEdit(l => { const z = pages.lay[i].zones[d.zt], q = l[i].zones[pages.sheets[i].zones.indexOf(z)], s = e.target.value.trim(); delete q.title; if (s && s !== SH.titleOf(S.site, q)) q.title = s.slice(0, 160); });
    else if (d.zf) shEdit(l => {   // tick -> gom lại theo từng khu của tầng đó
      const f = S.site.floors.find(x => x.id === d.zf), cl = SH.clusters(S.site, f), old = l[i].zones.filter(z => z.floor === f.id), on = new Set(old.flatMap(z => z.rooms.length ? z.rooms : f.rooms.map(r => r.id)));
      for (const id of d.zr ? [d.zr] : d.zc ? cl[d.zc] : f.rooms.map(r => r.id)) if (e.target.checked) on.add(id); else on.delete(id);
      const fresh = cl.map(c => c.filter(id => on.has(id))).filter(c => c.length).map(c => { const t = old.find(z => z.title && z.rooms.some(id => c.includes(id)))?.title; return {floor: f.id, rooms: cl.length === 1 && c.length === cl[0].length ? [] : c, ...(t ? {title: t} : {})}; });
      const order = S.site.floors.map(x => x.id);
      l[i].zones = [...l[i].zones.filter(z => z.floor !== f.id), ...fresh].sort((a, b) => order.indexOf(a.floor) - order.indexOf(b.floor));
    });
  });

  // ---------- khung nhìn ----------
  const applyView = () => world.setAttribute('transform', 'translate(' + S.view.x + ' ' + S.view.y + ') scale(' + S.view.k + ')');
  const toWorld = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left - S.view.x) / S.view.k, (e.clientY - r.top - S.view.y) / S.view.k]; };
  function fit() {
    const f = floor(), r = svg.getBoundingClientRect(), b = f && S.st && C.bounds(drawPrims(f));
    if (!b || !r.width) return;
    const k = Math.min((r.width - 60) / (b.x1 - b.x0), (r.height - 100) / (b.y1 - b.y0), .5);
    S.view = {k, x: (r.width - (b.x1 + b.x0) * k) / 2, y: (r.height - (b.y1 + b.y0) * k) / 2};
    applyView(); renderSel(true);
  }
  function zoom(cx, cy, z) {
    const r = svg.getBoundingClientRect(), k = clampK(S.view.k * z), wx = (cx - r.left - S.view.x) / S.view.k, wy = (cy - r.top - S.view.y) / S.view.k;
    S.view = {k, x: cx - r.left - wx * k, y: cy - r.top - wy * k}; applyView(); renderSel(true);
  }
  const clampK = k => Math.min(2, Math.max(.01, k));
  svg.addEventListener('wheel', e => { e.preventDefault(); zoom(e.clientX, e.clientY, Math.exp(-e.deltaY * .0015)); }, {passive: false});

  // ---------- chuột / cảm ứng ----------
  const snapAt = (it, e, turn) => e.shiftKey ? {...it, x: C.round(it.x, 10), y: C.round(it.y, 10)} : L.snap(S.site, floor(), items(), it, Math.min(500, Math.max(80, 24 / S.view.k)), turn);
  function moveGhost(e) { const [x, y] = toWorld(e), run = S.place.t === 'bep' && L.snapRun(floor(), S.place, [x, y]); if (run) run.eq = L.autoEq(floor(), run); S.ghost = run || snapAt({...S.place, x, y, on: false}, e, true); renderSel(true); }
  function drop() {
    const {on, ...it} = S.ghost;
    if (it.run && it.eq) it.eq = L.autoEq(floor(), it);
    S.place = null; S.ghost = null; S.sel = it.id;
    edit(() => { items().push(it); });
  }
  const ptrs = new Map();
  let drag = null;
  svg.addEventListener('pointerdown', e => {
    if (!floor()) return;
    svg.focus({preventScroll: true}); svg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, e);
    if (ptrs.size === 2) { if (drag?.base) { Object.assign(selItem() || {}, drag.base); } drag = {pinch: true}; return; }
    panned = false;
    if (S.place) { moveGhost(e); if (e.button === 0) drop(); return; }
    const hit = e.button === 0 && e.target.closest('[data-hit]')?.dataset.hit;
    if (hit === 'rot:1') { drag = {rot: true, before: JSON.stringify(S.st)}; return; }
    if (/^(h|end):/.test(hit || '') && selItem()) { drag = {size: hit.split(':'), base: JSON.parse(JSON.stringify(selItem())), before: JSON.stringify(S.st)}; return; }
    if (hit) {
      const [, id, eq] = hit.split(':'), was = S.sel;
      if ((e.ctrlKey || e.metaKey || S.add) && S.sel && items().some(i => i.id === id)) {   // chọn thêm / bỏ bớt
        const l = [S.sel, ...S.more], k = l.indexOf(id); if (k < 0) l.push(id); else if (l.length > 1) l.splice(k, 1);
        [S.sel, ...S.more] = l; S.room = ''; renderSel(); hint(); return;
      }
      if (S.more.includes(id) || S.more.length && id === S.sel) { const [x, y] = toWorld(e); drag = {many: group().filter(i => !i.run).map(i => ({i, x: i.x, y: i.y})), at: [x, y], x: e.clientX, y: e.clientY, only: id, before: JSON.stringify(S.st)}; return; }
      S.sel = id; S.room = ''; S.more = [];
      const it = selItem(), [x, y] = toWorld(e);
      drag = it ? {x: e.clientX, y: e.clientY, dx: it.x - x, dy: it.y - y, base: {...it}, before: JSON.stringify(S.st), eq: was === id && eq, grab: it.run && grabAt(it, [x, y])} : null;
      renderSel(); hint();
    } else drag = {pan: true, right: e.button === 2, x: e.clientX, y: e.clientY, view: {...S.view}};
  });
  const grabAt = (it, p) => { const r = floor().rooms.find(q => q.id === it.run.room); if (!r) return 0; const P = Array.from({length: C.segCount(r)}, (_, i) => C.segLen(r, i)).reduce((a, b) => a + b, 0); return ((L.perimAt(r, p).s - it.run.s) % P + P) % P; };
  // kéo cạnh / góc: cạnh đối diện đứng yên, tự chạm tường hoặc món bên cạnh
  function resize(it, base, [kind, a, b], p, free) {
    if (kind === 'end') return Object.assign(it, L.dragEnd(floor(), base, Number(a), p, free ? 0 : 120));
    const q = {...base, mir: false}, R = L.toW(q), O = R([0, 0]), ex = C.unit(C.sub(R([1, 0]), O)), ey = C.unit(C.sub(R([0, 1]), O)), v = C.sub(p, O), out = {w: base.w, d: base.d}, tol = Math.min(200, 12 / S.view.k); let c = O;
    const segs = [...L.walls(S.site, floor()).map(s => [s.a, s.b]), ...items().filter(z => z.id !== base.id && !L.TYPES[z.t].over).flatMap(z => L.shapes(L.prep(S.site, floor(), [z])[0])).flatMap(s => s.map((t, i) => [t, s[(i + 1) % s.length]]))];
    for (const [k, sg, e] of [['w', Number(a), ex], ['d', Number(b), ey]]) if (sg) {
      const h = base[k] / 2, dir = C.mul(e, sg), far = L.cast(C.add(O, C.mul(dir, -h + 1)), dir, 30000, segs), lim = far === null ? Infinity : far + 1; let n = C.dot(v, dir) + h;
      n = Math.max(100, !free && Math.abs(n - lim) < tol ? Math.round(lim) : C.round(n, 10)); out[k] = n; c = C.add(c, C.mul(dir, (n - base[k]) / 2));
    }
    Object.assign(it, out, {x: C.round(c[0], .5), y: C.round(c[1], .5)});
  }
  let frame = 0, panned = false;   // panned = vừa kéo hình bằng chuột phải, không mở menu
  svg.addEventListener('pointermove', e => {
    if (S.place && !tileDrag) return moveGhost(e);
    const old = ptrs.get(e.pointerId);
    if (old && drag?.pinch && ptrs.size === 2) {
      const o = [...ptrs.values()].find(p => p.pointerId !== e.pointerId), d = p => Math.hypot(p.clientX - o.clientX, p.clientY - o.clientY);
      S.view.x += (e.clientX - old.clientX) / 2; S.view.y += (e.clientY - old.clientY) / 2;
      zoom((e.clientX + o.clientX) / 2, (e.clientY + o.clientY) / 2, d(e) / (d(old) || 1)); ptrs.set(e.pointerId, e); return;
    }
    if (!old || !drag) return;
    if (drag.pan) { panned ||= drag.right && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5; S.view.x = drag.view.x + e.clientX - drag.x; S.view.y = drag.view.y + e.clientY - drag.y; svg.classList.add('is-pan'); applyView(); return; }
    const it = selItem(), [x, y] = toWorld(e);
    if (!it) return;
    if (drag.many) {
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
      drag.moved = true; const dx = C.round(x - drag.at[0], 10), dy = C.round(y - drag.at[1], 10);
      for (const m of drag.many) { m.i.x = m.x + dx; m.i.y = m.y + dy; delete m.i.auto; }
    }
    else if (drag.size) { drag.moved = true; delete it.auto; resize(it, drag.base, drag.size, [x, y], e.shiftKey); }
    else if (drag.rot) { const a = Math.atan2(y - it.y, x - it.x) * 180 / Math.PI - 90; it.rot = (C.round(a, e.shiftKey ? 1 : 15) + 360) % 360; drag.moved = true; }
    else {
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
      drag.moved = true; delete it.auto;
      const {on, ...q} = drag.eq ? L.moveEq(floor(), it, drag.eq, [x, y]) : drag.base.run ? L.snapRun(floor(), drag.base, [x, y], drag.grab) || drag.base : snapAt({...drag.base, x: x + drag.dx, y: y + drag.dy}, e, true); delete q.auto; Object.assign(it, q);
    }
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; const f = floor(); if (f) $('bt-draw').innerHTML = drawPrims(f).map(p => prim(p)).join(''); renderSel(true); });
  });
  const up = e => {
    ptrs.delete(e.pointerId); svg.classList.remove('is-pan');
    const d = drag;
    if (d?.pinch && ptrs.size) return;
    drag = null;
    if (d?.moved && d.before) changed(d.before);
    else if (d?.many) { S.sel = d.only; S.more = []; renderSel(); hint(); }
    else if (d?.right) return;
    else if (d?.pan && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) { const r = S.sel || S.room ? null : L.roomAt(floor(), toWorld(e)); S.sel = ''; S.more = []; S.add = false; S.room = r?.id || ''; renderSel(); hint(); }
    else if (d) renderSel(true);
  };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  // Chuột phải: thao tác của món / phòng dưới chuột, lấy đúng các nút ở bảng bên phải
  svg.addEventListener('contextmenu', e => {
    e.preventDefault(); if (!floor() || panned) return;
    const key = k => dispatchEvent(new KeyboardEvent('keydown', {key: k})), bar = a => document.querySelector('.bt-bar [data-act="' + a + '"]').click();
    if (S.place) return Shell.quickMenu(e, L.nameOf(S.place), [['Xoay 90°', () => key('r')], ['Thôi đặt', () => key('Escape')]]);
    drag = null; ptrs.clear();
    const [kind, id] = (e.target.closest('[data-hit]')?.dataset.hit || '').split(':'), own = ['rot', 'h', 'end'].includes(kind) || items().some(i => i.id === id && group().includes(i));
    if (!own) { const on = items().some(i => i.id === id); S.sel = on ? id : ''; S.more = []; S.add = false; S.room = on ? '' : L.roomAt(floor(), toWorld(e))?.id || ''; }
    renderSel(); hint();
    const it = selItem(), name = pop.querySelector('[data-f=name],[data-room=name]');
    Shell.quickMenu(e, group().length > 1 ? group().length + ' món đang chọn' : it ? L.nameOf(it) : roomSel()?.name || floor().name, [
      ...(pop.hidden ? [] : [...Shell.rowActs(pop), '-', name && ['Đổi tên', () => { name.focus(); name.select(); }], ...Shell.pickActs(pop.querySelector('[data-f=type]'), 'Đổi thành'), ...Shell.pickActs(pop.querySelector('[data-room=kind]'), 'Loại phòng')]),
      ...(it ? [] : ['-', ['Tự bố trí cả tầng', () => bar('auto')], ['Vừa màn hình', fit], ['Xem tờ in A3', () => document.querySelector('[data-mode=sheet]').click()]])]);
  });
  Shell.onMenu($('bt-list'), '.bt-item', el => [el.querySelector('.bt-open').textContent, [['Mở', () => el.querySelector('.bt-open').click()], ...Shell.rowActs(el, '.bt-x')]]);
  Shell.onMenu($('bt-sheets'), '.bt-item', el => [el.querySelector('.bt-open').textContent, [['Mở', () => el.querySelector('.bt-open').click()], ...Shell.rowActs(el, '.bt-x')]]);
  Shell.onMenu($('bt-page'), 'svg', () => ['Tờ ' + (S.sh + 1), [...Shell.rowActs(document.querySelector('.bt-bar'), '[data-act]'), '-', ['Về mặt bằng', () => document.querySelector('[data-mode=plan]').click()]]]);

  // ---------- sửa món đang chọn ----------
  const put = it => { const {on, ...q} = L.snap(S.site, floor(), items(), it, 60, false); Object.assign(it, q); };   // đổi cỡ xong vẫn áp tường
  function act(k) {
    const it = selItem();
    if (!it && S.room && k === 'auto') return autoRoom([S.room]);
    if (!it && S.room && k === 'clear') return edit(() => { const f = floor(), l = items(); S.st.floors[f.id].items = l.filter(i => inRoom(f, i) !== S.room); });
    if (!it) return;
    if (k === 'more') { S.add = true; renderSel(); return; }
    if (k === 'none') { S.sel = ''; S.more = []; S.add = false; renderSel(); hint(); return; }
    const many = group();
    if (/^align/.test(k)) { if (many.length < 2) return Shell.toast('Chọn thêm ít nhất 1 món nữa.'); return edit(() => { for (const q of L.alignTo(it, many.slice(1).filter(i => !i.run), k.split(':')[1] || '')) { const o = items().find(i => i.id === q.id); o.x = q.x; o.y = q.y; delete o.auto; } delete it.auto; }); }
    if (many.length > 1) { if (k === 'del') { S.sel = ''; S.more = []; S.add = false; edit(() => { S.st.floors[floor().id].items = items().filter(i => !many.includes(i)); }); } return; }
    delete it.auto;
    if (k === 'eq') return edit(() => { it.eq = L.autoEq(floor(), it); });
    if (it.run && ['turn', 'mir'].includes(k)) return;
    if (k === 'del') { S.sel = ''; edit(() => { const l = items(); l.splice(l.indexOf(it), 1); }); }
    else if (k === 'turn') edit(() => { it.rot = ((it.rot || 0) + 90) % 360; });
    else if (k === 'mir') edit(() => { if (it.mir) delete it.mir; else it.mir = true; });
    else if (k === 'dup') { const r = (it.rot || 0) * Math.PI / 180, q = {...JSON.parse(JSON.stringify(it)), id: C.uid(), x: C.round(it.x + Math.cos(r) * it.w, .5), y: C.round(it.y + Math.sin(r) * it.w, .5), ...(it.run ? {run: {...it.run, s: it.run.s + it.run.len}} : {})}; S.sel = q.id; edit(() => { items().push(q); }); }
  }
  pop.addEventListener('click', e => { const k = e.target.closest('[data-do]')?.dataset.do, s = e.target.closest('[data-shape]')?.dataset.shape, it = selItem(); if (k) act(k); else if (s && it?.run) edit(() => { delete it.auto; Object.assign(it, L.runShape(floor(), it, s)); }); });
  pop.addEventListener('change', e => {
    if (e.target.dataset.room === 'name') { const r = roomSel(), s = e.target.value.trim(); if (r && s && s !== r.name) renameRoom(r, s).catch(err => { Shell.toast('Chưa đổi được tên phòng: ' + err.message); render(); }); return; }
    if (e.target.dataset.room) return edit(() => { const f = floor(); (S.st.floors[f.id].kinds ||= {})[S.room] = e.target.value; });
    const it = selItem(), k = e.target.dataset.f, v = Number(e.target.value), q = e.target.dataset.eq;
    if (it) delete it.auto;
    if (it && q) return edit(() => { it.eq = e.target.checked ? [...it.eq, {k: q, at: it.run.len / 2}] : it.eq.filter(z => z.k !== q); if (e.target.checked) it.eq = L.autoEq(floor(), it); });
    if (!it || !k) return;
    if (k === 'type') return edit(() => { const l = items(); l[l.indexOf(it)] = L.convert(S.site, floor(), l, it, e.target.value); });
    if (k === 'inch') return edit(() => { if (v) it.inch = v; else delete it.inch; });
    if (k === 'mode') return edit(() => { const l = items(); l[l.indexOf(it)] = L.setMode(S.site, floor(), l, it, e.target.value); });
    edit(() => {
      if (k === 'name') { const s = e.target.value.trim().slice(0, 60); if (s && s !== L.TYPES[it.t].label) it.name = s; else delete it.name; }
      else if (k === 'rot') it.rot = ((v || 0) % 360 + 360) % 360;
      else if (it.run) { if (k === 'w' && v >= 300) { const side = (it.eq?.find(q => q.k === 'lanh')?.at || 0) > it.run.len / 2 ? 1 : 0; it.run.len = it.w = Math.min(v, 60000); Object.assign(it, L.settle(floor(), it, side)); } else if (k === 'd' && v >= 100 && v <= 1500) it.d = v; }
      else if (v >= 30 && v <= 30000) {
        const r = (it.rot || 0) * Math.PI / 180, dv = (v - it[k]) / 2;
        if (k === 'd' && L.TYPES[it.t].wall) { it.x -= Math.sin(r) * dv; it.y += Math.cos(r) * dv; }   // sâu thêm về phía trước, lưng đứng yên
        it[k] = v; put(it);
      }
    });
  });
  $('bt-warn-list').addEventListener('click', e => { const id = e.target.closest('[data-go]')?.dataset.go; if (id) { S.sel = id; S.more = []; renderSel(); hint(); } });
  addEventListener('keydown', e => {
    if (e.target.closest?.('input, textarea, select, dialog') || !floor() || S.mode === 'sheet') return;
    const k = e.key.toLowerCase();
    if (e.key === 'Escape') { S.place = S.ghost = null; S.sel = S.room = ''; S.more = []; S.add = false; renderSel(); hint(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'd' && selItem()) { e.preventDefault(); act('dup'); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'r' && S.place) { S.place.rot = ((S.place.rot || 0) + 90) % 360; if (S.ghost) { S.ghost.rot = S.place.rot; renderSel(true); } return; }
    if (k === 'f') return fit();
    const it = selItem();
    if (!it) return;
    if (k === 'r') act('turn'); else if (k === 'm') act('mir'); else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); act('del'); }
    else if (e.key.startsWith('Arrow')) { e.preventDefault(); const s = e.shiftKey ? 100 : 10; edit(() => { for (const it of group()) { delete it.auto; if (it.run) { it.run.s += /Left|Up/.test(e.key) ? -s : s; continue; } it.x += {ArrowLeft: -s, ArrowRight: s}[e.key] || 0; it.y += {ArrowUp: -s, ArrowDown: s}[e.key] || 0; } }); }
  });

  // ---------- thanh trên + xuất ----------
  $('bt-floors').addEventListener('click', e => { const i = e.target.closest('[data-floor]')?.dataset.floor; if (i != null) { S.fi = Number(i); S.sel = S.room = ''; S.more = []; render(); fit(); } });
  document.querySelector('.bt-bar').addEventListener('change', e => { const k = e.target.dataset.show; if (k) edit(() => { S.st.show[k] = e.target.checked; }); });
  const project = () => S.projects.find(p => p.id === S.pid)?.name || S.site?.name || '';
  const fileName = f => ('GD - LAYOUT - ' + project() + ' - ' + S.cur.name + (f && S.site.floors.length > 1 ? ' - ' + f.name : '')).replace(/[\\/:*?"<>|]+/g, '-');
  let logo = '';
  const loadLogo = async () => { logo ||= await fetch('/gdhome-logo.png').then(r => r.blob()).then(b => new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); })).catch(() => ''); };
  const save = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  async function pngBlob() {
    await loadLogo();
    const P = SH.PAPER[pages.lay[S.sh].dir], img = new Image();
    await new Promise((ok, fail) => { img.onload = ok; img.onerror = () => fail(new Error('Không dựng được ảnh.')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sheetSvg(S.sh)); });
    const c = document.createElement('canvas'); c.width = Math.round(P.w * 9.45); c.height = Math.round(P.h * 9.45); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise(r => c.toBlob(r, 'image/png'));
  }
  const exportPng = async () => save(fileName() + (pages.sheets.length > 1 ? ' - Tờ ' + (S.sh + 1) : '') + '.png', await pngBlob());
  async function copyPng() {   // đưa promise vào ngay để trình duyệt còn nhận là do bấm nút
    const blob = pngBlob();
    try { await navigator.clipboard.write([new ClipboardItem({'image/png': blob})]); Shell.toast('Đã copy ảnh tờ ' + (S.sh + 1) + '. Ctrl+V để dán vào Zalo, Word…'); }
    catch { save(fileName() + '.png', await blob); Shell.toast('Trình duyệt chặn copy, đã tải ảnh về máy.'); }
  }
  async function exportPdf() {
    await loadLogo();
    const out = pages.lay.map((r, i) => r.zones.length ? '<section class="' + r.dir + '">' + sheetSvg(i) + '</section>' : '').join('');
    const html = '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>' + esc('GD - LAYOUT - ' + project() + ' - ' + S.cur.name) + '</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap"><style>@page{size:A3 landscape;margin:0}@page doc{size:A3 portrait;margin:0}body{margin:0}section{height:297mm;overflow:hidden;break-after:page}section.doc{page:doc;height:420mm}section:last-child{break-after:auto}svg{display:block}</style></head><body>' + out + '</body></html>';
    window.GDLayoutPage.lastPrint = html;
    if (window.GDLayoutPage.noPrint) return;
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.append(fr);
    fr.contentDocument.open(); fr.contentDocument.write(html); fr.contentDocument.close();
    await Promise.race([new Promise(r => setTimeout(r, 1500)), new Promise(r => { fr.contentWindow.onload = r; }).then(() => fr.contentDocument.fonts.ready)]); fr.contentWindow.focus(); fr.contentWindow.print(); setTimeout(() => fr.remove(), 60000);
  }
  // khung tên = hồ sơ dự án (1 nguồn cho Bìa 3D, tờ Layout; hợp đồng đọc vào cũng ghi ở đó)
  const dlg = $('bt-info'), form = dlg.querySelector('form'), line = () => { $('bt-info-line').textContent = 'Dòng công trình: ' + Info.of({profile: {buildingType: form.elements.buildingType.value}}).work; };
  $('bt-types').innerHTML = Info.TYPES.map(t => '<option value="' + esc(t) + '">').join('');
  form.addEventListener('input', line);
  function editInfo() {
    const p = S.projects.find(p => p.id === S.pid)?.profile || {}, i = info();
    for (const [k, v] of [['customer', p.customer || i.owner], ['buildingType', p.buildingType], ['address', p.address || S.st.info.addr || S.site.address]]) form.elements[k].value = v || '';
    line(); dlg.returnValue = ''; dlg.showModal();
  }
  dlg.addEventListener('close', async () => {
    if (dlg.returnValue !== 'ok') return;
    const profile = Object.fromEntries(['customer', 'buildingType', 'address'].map(k => [k, form.elements[k].value.trim()]));
    try {
      const r = await Shell.api('/api/projects', {method: 'POST', body: {projectId: S.pid, profile}}), pr = S.projects.find(p => p.id === S.pid);
      if (pr) pr.profile = {...pr.profile, ...profile, ...(r.project?.profile || {})};
      edit(() => { S.st.info = {owner: '', work: '', addr: ''}; }); Shell.toast('Đã lưu vào hồ sơ dự án.');
    } catch (e) { edit(() => { S.st.info = {owner: profile.customer, work: Info.of({profile}).work, addr: profile.address}; }); Shell.toast('Chưa ghi được hồ sơ dự án (' + e.message + '), tạm lưu riêng cho phương án này.'); }
  });
  document.querySelector('.bt-bar').addEventListener('click', e => {
    const m = e.target.closest('[data-mode]')?.dataset.mode;
    if (m && m !== S.mode) { S.mode = m; S.sel = S.room = ''; render(); if (m === 'plan') fit(); return; }
    const a = e.target.closest('[data-act]')?.dataset.act;
    const run = {fit, auto: () => autoRoom(null), info: editInfo, copy: copyPng, png: exportPng, pdf: exportPdf, dxf: () => save(fileName(floor()) + '.dxf', new Blob([C.toDxf(drawPrims(floor()).map(p => p.t === 'text' ? {...p, size: p.size * .7} : p))], {type: 'application/dxf'}))}[a];
    if (run) Promise.resolve().then(run).catch(err => Shell.toast(err.message));
  });
  new ResizeObserver(() => { if (floor() && !drag) fit(); }).observe($('bt-stage'));
  window.GDLayoutPage = {state: S, fit, sheet: () => ({...pages.lay[S.sh], svg: sheetSvg(S.sh)}), pages: () => pages, exportPdf, items};
  start();
})();
