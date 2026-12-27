/* Bố trí layout (/bo-tri): chọn dự án -> bản đo hiện trạng làm nền -> kê đồ theo phương án. Lưu ở /api/layouts/<dự án>; bản đo chỉ đọc. */
(() => {
  const C = window.GDPlanCore, L = window.GDLayoutCore, Shell = window.GDHomeShell, $ = id => document.getElementById(id), esc = v => Shell.escape(String(v ?? ''));
  const svg = $('bt-svg'), world = $('bt-world'), pop = $('bt-pop');
  const qs = new URLSearchParams(location.search);
  const S = {pid: Shell.project(), projects: [], sites: [], site: null, doc: {plans: [], updatedAt: 0}, cur: null, st: null, fi: 0, sel: '', place: null, ghost: null, view: {x: 0, y: 0, k: .1}, cabs: []};
  let timer = 0, saving = null, stale = false, hist = null, seq = 0;
  const uid = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const url = () => '/api/layouts/' + encodeURIComponent(S.pid);
  const floor = () => S.site?.floors[S.fi];
  const items = () => { const f = floor(); return f && S.st ? (S.st.floors[f.id] ||= {items: []}).items : []; };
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
    const after = JSON.stringify(S.st);
    if (before === after) return render();
    hist.push({id: S.cur.id, before, after});
    S.cur.data = JSON.parse(after); S.cur.updatedAt = Date.now(); queue(); render();
  }
  function edit(fn) { const b = JSON.stringify(S.st); fn(); changed(b); }
  function histStep(e, back) {
    if (e.id !== S.cur?.id) return false;
    S.st = JSON.parse(back ? e.before : e.after); S.cur.data = JSON.parse(back ? e.before : e.after); if (!selItem()) S.sel = '';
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
  async function loadSite() {
    const id = S.st?.site, n = ++seq;
    S.site = null; S.fi = 0;
    if (id) {
      try {
        const {data} = await Shell.api('/api/site-plans/' + encodeURIComponent(id));
        if (n !== seq) return;
        const p = {...C.newPlan(), ...data};
        p.floors = (data.floors || []).map((f, i) => ({...f, id: /^[\w-]{1,40}$/.test(f.id || '') ? f.id : 'f' + i, name: f.name || 'Tầng ' + (i + 1), rooms: (f.rooms || []).map(r => ({segs: [], openings: [], devices: [], ...r})), columns: f.columns || [], dims: [], notes: [], arrows: [], photos: [], pimgs: [], bg: null}));
        S.site = p.floors.length ? p : null; S.fi = Math.max(0, p.floors.findIndex(f => f.rooms.length));
      } catch (e) { if (n === seq) Shell.toast('Không mở được bản đo: ' + e.message); }
    }
    render();
  }
  async function open(p) {
    S.cur = p; S.sel = ''; S.place = null; S.st = p ? L.normalize(p.data) : null; hist.clear();
    history.replaceState(null, '', '/bo-tri?project=' + encodeURIComponent(S.pid) + (p ? '&pa=' + encodeURIComponent(p.id) : ''));
    await loadSite(); fit(); refreshCabs();
  }
  async function loadProject() {
    const pid = S.pid;
    S.doc = {plans: [], updatedAt: 0}; S.cabs = []; stale = false;
    if (pid) {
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
  const drawPrims = f => L.prims(S.site, f, S.st.floors[f.id]?.items || [], S.st.show).filter(p => p.layer !== 'HIT');
  function render() {
    renderSide();
    const f = floor(), ok = !!(S.st && f);
    $('bt-empty').hidden = ok;
    $('bt-empty').textContent = !S.pid ? 'Chọn dự án ở cột trái.' : !S.cur ? 'Bấm “+ Phương án mới” ở cột trái.' : !S.st.site ? 'Chọn bản đo hiện trạng của dự án ở cột trái, hoặc vẽ bản đo mới.' : 'Đang mở bản đo…';
    document.querySelectorAll('.bt-bar [data-act]').forEach(b => { b.disabled = !ok; });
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
    const it = selItem(), px = v => v / S.view.k, out = [];
    for (const b of items()) if (audit.bad.has(b.id)) out.push({t: 'poly', pts: L.quad(b, px(3)), close: true, fill: 'rgba(217,119,6,.10)', stroke: '#d97706', w: 1.5, dash: '5 4'});
    if (it) {
      out.push({t: 'poly', pts: L.quad(it, px(4)), close: true, stroke: '#2563eb', w: 2});
      const top = L.quad(it, px(26)), h = [(top[2][0] + top[3][0]) / 2, (top[2][1] + top[3][1]) / 2];
      out.push({t: 'circle', c: h, r: px(8), fill: '#fff', stroke: '#2563eb', w: 2, hit: 'rot:1'});
    }
    if (S.ghost) out.push(...L.itemPrims(S.ghost, {sizes: false}).map(p => ({...p, hit: null})), {t: 'poly', pts: L.quad(S.ghost, px(3)), close: true, stroke: S.ghost.on ? '#16a34a' : '#2563eb', w: 2});
    $('bt-over').innerHTML = out.map(p => prim(p)).join('');
    document.querySelectorAll('.bt-tile').forEach(b => b.classList.toggle('is-on', !!S.place && (b.dataset.t === S.place.t || !!S.place.cab && b.dataset.cab === S.place.cab)));
    svg.classList.toggle('is-place', !!S.place);
    if (keepPop) return;
    pop.hidden = !it;
    if (!it) return;
    const f = (l, k, v, a = 'type="number" step="10" inputmode="numeric"') => '<label>' + l + '<input data-f="' + k + '" value="' + esc(v) + '" ' + a + '></label>', fixed = it.fp ? 'disabled title="Theo bản vẽ tủ"' : 'type="number" step="10" inputmode="numeric"';
    pop.innerHTML = '<h3>' + esc(L.TYPES[it.t].label) + '</h3>' + f('Tên', 'name', L.nameOf(it), 'type="text" maxlength="60"') + f('Rộng', 'w', it.w, fixed) + f('Sâu', 'd', it.d, fixed) + f('Xoay (độ)', 'rot', it.rot || 0, 'type="number" step="15"') +
      '<div class="bt-btns"><button type="button" class="btn btn-outline btn-sm" data-do="turn" title="Phím R">Xoay 90°</button><button type="button" class="btn btn-outline btn-sm" data-do="mir" title="Phím M">Lật</button><button type="button" class="btn btn-outline btn-sm" data-do="dup" title="Ctrl+D">Nhân đôi</button>' +
      (it.cab ? '<a class="btn btn-outline btn-sm" href="/ban-ve-tu?project=' + encodeURIComponent(S.pid) + '&ban-ve=' + encodeURIComponent(it.cab) + '">Mở bản vẽ tủ</a>' : '') +
      '<button type="button" class="btn btn-outline btn-sm bt-del" data-do="del">Xoá</button></div>';
  }
  const hint = () => { $('bt-hint').textContent = S.place ? 'Bấm lên mặt bằng để đặt ' + L.nameOf(S.place).toLowerCase() + ' · R xoay · Shift: không bắt tường · Esc thôi' : floor() && !S.sel ? 'Kéo đồ từ thư viện vào mặt bằng · kéo để dời, tự áp vào tường · lăn chuột phóng to' : ''; };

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
  function moveGhost(e) { const [x, y] = toWorld(e); S.ghost = snapAt({...S.place, x, y, on: false}, e, true); renderSel(true); }
  function drop() {
    const {on, ...it} = S.ghost;
    S.place = null; S.ghost = null; S.sel = it.id;
    edit(() => { items().push(it); });
  }
  const ptrs = new Map();
  let drag = null;
  svg.addEventListener('pointerdown', e => {
    if (!floor()) return;
    svg.focus({preventScroll: true}); svg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, e);
    if (ptrs.size === 2) { if (drag?.base) { Object.assign(selItem() || {}, drag.base); } drag = {pinch: true}; return; }
    if (S.place) { moveGhost(e); if (e.button === 0) drop(); return; }
    const hit = e.button === 0 && e.target.closest('[data-hit]')?.dataset.hit;
    if (hit === 'rot:1') { drag = {rot: true, before: JSON.stringify(S.st)}; return; }
    if (hit) {
      S.sel = hit.slice(3);
      const it = selItem(), [x, y] = toWorld(e);
      drag = it ? {x: e.clientX, y: e.clientY, dx: it.x - x, dy: it.y - y, base: {...it}, before: JSON.stringify(S.st)} : null;
      renderSel(); hint();
    } else drag = {pan: true, x: e.clientX, y: e.clientY, view: {...S.view}};
  });
  let frame = 0;
  svg.addEventListener('pointermove', e => {
    if (S.place && !tileDrag) return moveGhost(e);
    const old = ptrs.get(e.pointerId);
    if (old && drag?.pinch && ptrs.size === 2) {
      const o = [...ptrs.values()].find(p => p.pointerId !== e.pointerId), d = p => Math.hypot(p.clientX - o.clientX, p.clientY - o.clientY);
      S.view.x += (e.clientX - old.clientX) / 2; S.view.y += (e.clientY - old.clientY) / 2;
      zoom((e.clientX + o.clientX) / 2, (e.clientY + o.clientY) / 2, d(e) / (d(old) || 1)); ptrs.set(e.pointerId, e); return;
    }
    if (!old || !drag) return;
    if (drag.pan) { S.view.x = drag.view.x + e.clientX - drag.x; S.view.y = drag.view.y + e.clientY - drag.y; svg.classList.add('is-pan'); applyView(); return; }
    const it = selItem(), [x, y] = toWorld(e);
    if (!it) return;
    if (drag.rot) { const a = Math.atan2(y - it.y, x - it.x) * 180 / Math.PI - 90; it.rot = (C.round(a, e.shiftKey ? 1 : 15) + 360) % 360; drag.moved = true; }
    else {
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
      drag.moved = true;
      const {on, ...q} = snapAt({...drag.base, x: x + drag.dx, y: y + drag.dy}, e, true); Object.assign(it, q);
    }
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; const f = floor(); if (f) $('bt-draw').innerHTML = drawPrims(f).map(p => prim(p)).join(''); renderSel(true); });
  });
  const up = e => {
    ptrs.delete(e.pointerId); svg.classList.remove('is-pan');
    const d = drag;
    if (d?.pinch && ptrs.size) return;
    drag = null;
    if (d?.moved && d.before) changed(d.before);
    else if (d?.pan && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5 && S.sel) { S.sel = ''; renderSel(); hint(); }
  };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('contextmenu', e => e.preventDefault());

  // ---------- sửa món đang chọn ----------
  const put = it => { const {on, ...q} = L.snap(S.site, floor(), items(), it, 60, false); Object.assign(it, q); };   // đổi cỡ xong vẫn áp tường
  function act(k) {
    const it = selItem();
    if (!it) return;
    if (k === 'del') { S.sel = ''; edit(() => { const l = items(); l.splice(l.indexOf(it), 1); }); }
    else if (k === 'turn') edit(() => { it.rot = ((it.rot || 0) + 90) % 360; });
    else if (k === 'mir') edit(() => { if (it.mir) delete it.mir; else it.mir = true; });
    else if (k === 'dup') { const r = (it.rot || 0) * Math.PI / 180, q = {...JSON.parse(JSON.stringify(it)), id: C.uid(), x: C.round(it.x + Math.cos(r) * it.w, .5), y: C.round(it.y + Math.sin(r) * it.w, .5)}; S.sel = q.id; edit(() => { items().push(q); }); }
  }
  pop.addEventListener('click', e => { const k = e.target.closest('[data-do]')?.dataset.do; if (k) act(k); });
  pop.addEventListener('change', e => {
    const it = selItem(), k = e.target.dataset.f, v = Number(e.target.value);
    if (!it || !k) return;
    edit(() => {
      if (k === 'name') { const s = e.target.value.trim().slice(0, 60); if (s && s !== L.TYPES[it.t].label) it.name = s; else delete it.name; }
      else if (k === 'rot') it.rot = ((v || 0) % 360 + 360) % 360;
      else if (v >= 30 && v <= 30000) {
        const r = (it.rot || 0) * Math.PI / 180, dv = (v - it[k]) / 2;
        if (k === 'd' && L.TYPES[it.t].wall) { it.x -= Math.sin(r) * dv; it.y += Math.cos(r) * dv; }   // sâu thêm về phía trước, lưng đứng yên
        it[k] = v; put(it);
      }
    });
  });
  $('bt-warn-list').addEventListener('click', e => { const id = e.target.closest('[data-go]')?.dataset.go; if (id) { S.sel = id; renderSel(); hint(); } });
  addEventListener('keydown', e => {
    if (e.target.closest?.('input, textarea, select, dialog') || !floor()) return;
    const k = e.key.toLowerCase();
    if (e.key === 'Escape') { S.place = S.ghost = null; S.sel = ''; renderSel(); hint(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'd' && selItem()) { e.preventDefault(); act('dup'); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'r' && S.place) { S.place.rot = ((S.place.rot || 0) + 90) % 360; if (S.ghost) { S.ghost.rot = S.place.rot; renderSel(true); } return; }
    if (k === 'f') return fit();
    const it = selItem();
    if (!it) return;
    if (k === 'r') act('turn'); else if (k === 'm') act('mir'); else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); act('del'); }
    else if (e.key.startsWith('Arrow')) { e.preventDefault(); const s = e.shiftKey ? 100 : 10; edit(() => { it.x += {ArrowLeft: -s, ArrowRight: s}[e.key] || 0; it.y += {ArrowUp: -s, ArrowDown: s}[e.key] || 0; }); }
  });

  // ---------- thanh trên + xuất ----------
  $('bt-floors').addEventListener('click', e => { const i = e.target.closest('[data-floor]')?.dataset.floor; if (i != null) { S.fi = Number(i); S.sel = ''; render(); fit(); } });
  document.querySelector('.bt-bar').addEventListener('change', e => { const k = e.target.dataset.show; if (k) edit(() => { S.st.show[k] = e.target.checked; }); });
  const project = () => S.projects.find(p => p.id === S.pid)?.name || S.site?.name || '';
  const info = () => ({owner: S.st.info.owner || project(), work: S.st.info.work || 'Thiết kế & thi công nội thất', addr: S.st.info.addr || S.site.address || ''});
  const fileName = f => ('GD - LAYOUT - ' + project() + ' - ' + S.cur.name + (S.site.floors.length > 1 ? ' - ' + f.name : '')).replace(/[\\/:*?"<>|]+/g, '-');
  // Tờ A3 ngang kiểu file LAYOUT: mặt bằng, tên bản vẽ + logo + 3 dòng khung tên ở dưới
  let logo = '';
  const loadLogo = async () => { logo ||= await fetch('/gdhome-logo.png').then(r => r.blob()).then(b => new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); })).catch(() => ''); };
  function sheet(f) {
    const ps = drawPrims(f), b = C.bounds(ps), W = 420, H = 297, aw = 390, ah = 222, need = Math.max((b.x1 - b.x0) / aw, (b.y1 - b.y0) / ah), scale = [20, 25, 30, 40, 45, 50, 60, 75, 100, 125, 150, 200, 250, 300, 400, 500].find(v => v >= need) || Math.ceil(need / 100) * 100, k = 1 / scale, i = info();
    const row = (y, l, v, bold) => '<text x="155" y="' + y + '" font-size="4">' + l + '</text><text x="188" y="' + y + '" font-size="4"' + (bold ? ' font-weight="700"' : '') + '>' + esc(v.toUpperCase()) + '</text>';
    return {scale, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + 'mm" height="' + H + 'mm"><style>text{font-family:Roboto,Arial,sans-serif}</style><rect width="' + W + '" height="' + H + '" fill="#fff"/>' +
      '<g transform="translate(' + (W / 2 - (b.x0 + b.x1) / 2 * k) + ' ' + (12 + ah / 2 - (b.y0 + b.y1) / 2 * k) + ') scale(' + k + ')">' + ps.map(p => prim({...p, hit: null}, .13 * scale)).join('') + '</g>' +
      '<text x="40" y="250" font-size="6" font-weight="700">MẶT BẰNG BỐ TRÍ NỘI THẤT' + (S.site.floors.length > 1 ? ' ' + esc(f.name.toUpperCase()) : '') + '</text>' + (logo ? '<image href="' + logo + '" x="40" y="258" width="80" height="22" preserveAspectRatio="xMinYMid meet"/>' : '') +
      row(264, 'CHỦ ĐẦU TƯ:', i.owner, true) + row(271, 'CÔNG TRÌNH:', i.work) + row(278, 'ĐỊA CHỈ:', i.addr, true) +
      '<text x="380" y="271" font-size="3.5" text-anchor="end">' + esc(S.cur.name) + ' · 1:' + scale + '</text><text x="380" y="278" font-size="3.5" text-anchor="end">' + new Date().toLocaleDateString('vi-VN') + '</text></svg>'};
  }
  const save = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  async function exportPng() {
    await loadLogo();
    const f = floor(), img = new Image();
    await new Promise((ok, fail) => { img.onload = ok; img.onerror = () => fail(new Error('Không dựng được ảnh.')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sheet(f).svg); });
    const c = document.createElement('canvas'); c.width = 3969; c.height = 2806; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    save(fileName(f) + '.png', await new Promise(r => c.toBlob(r, 'image/png')));
  }
  async function exportPdf() {
    await loadLogo();
    const pages = S.site.floors.filter(f => f.rooms.length).map(f => '<section>' + sheet(f).svg + '</section>').join('');
    const html = '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>' + esc('GD - LAYOUT - ' + project() + ' - ' + S.cur.name) + '</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap"><style>@page{size:A3 landscape;margin:0}body{margin:0}section{height:297mm;overflow:hidden;break-after:page}section:last-child{break-after:auto}svg{display:block}</style></head><body>' + pages + '</body></html>';
    window.GDLayoutPage.lastPrint = html;
    if (window.GDLayoutPage.noPrint) return;
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.append(fr);
    fr.contentDocument.open(); fr.contentDocument.write(html); fr.contentDocument.close();
    await Promise.race([new Promise(r => setTimeout(r, 1500)), new Promise(r => { fr.contentWindow.onload = r; }).then(() => fr.contentDocument.fonts.ready)]); fr.contentWindow.focus(); fr.contentWindow.print(); setTimeout(() => fr.remove(), 60000);
  }
  async function editInfo() {
    const i = info();
    for (const [k, title] of [['owner', 'Chủ đầu tư'], ['work', 'Công trình'], ['addr', 'Địa chỉ']]) { const v = await Shell.ask({title: 'Khung tên · ' + title, input: {value: i[k]}}); if (v == null) return; edit(() => { S.st.info[k] = v.trim().slice(0, 160); }); }
  }
  document.querySelector('.bt-bar').addEventListener('click', e => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    const run = {fit, info: editInfo, png: exportPng, pdf: exportPdf, dxf: () => save(fileName(floor()) + '.dxf', new Blob([C.toDxf(drawPrims(floor()))], {type: 'application/dxf'}))}[a];
    if (run) Promise.resolve().then(run).catch(err => Shell.toast(err.message));
  });
  new ResizeObserver(() => { if (floor() && !drag) fit(); }).observe($('bt-stage'));
  window.GDLayoutPage = {state: S, fit, sheet: () => sheet(floor()), exportPdf, items};
  start();
})();
