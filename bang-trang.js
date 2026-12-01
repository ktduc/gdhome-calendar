/* Bảng trắng (/bang-trang) – GĐ25.1-25.3: Giao diện Miro, đủ đối tượng, Chia sẻ link chỉ xem, Xuất PNG/PDF, Tìm kiếm Ctrl+F, Mẫu nội thất. */
(() => {
  const Shell = window.GDHomeShell, Core = window.GDBoardCore;
  const esc = v => Shell.escape(String(v ?? ''));
  const $ = id => document.getElementById(id);
  const {ICONS, NOTE_COLORS, INK_COLORS, SHAPES, CONNECTABLE, TEMPLATES} = Core;

  const board = $('wb-board'), world = $('wb-world'), ghost = $('wb-ghost'), bar = $('wb-bar');
  const toolsEl = $('wb-tools'), flyout = $('wb-flyout'), zoomBar = $('wb-zoom-bar');
  const minimapWrap = $('wb-minimap'), minimapCv = $('wb-minimap-canvas');
  const searchPanel = $('wb-search-panel'), framesPanel = $('wb-frames-panel'), presentBar = $('wb-present-bar');
  const commentCard = $('wb-comment-card'), ctxMenu = $('wb-ctx');
  const fileInput = $('wb-file'), replaceInput = $('wb-file-replace'), xmindInput = $('mm-file-xmind');
  const mmToolbar = $('mm-toolbar'), mmPanel = $('mm-panel'), mmZenExit = $('mm-zen-exit');
  const CLIP_KEY = 'gd-board-clip', MM_CLIP_KEY = 'gd-mm-clip';

  const shareRoute = /^\/bang-trang\/xem\/([A-Za-z0-9_-]+)$/.exec(location.pathname);

  const S = {
    pid: '', projectName: '', bid: 'default', boardName: 'Bảng trắng chính', mode: 'whiteboard', boards: [],
    items: [], mindmap: null, updatedAt: 0,
    readOnly: !!shareRoute, shareToken: shareRoute?.[1] || '', sharePath: '',
    view: {x: 0, y: 0, k: 1},
    tool: 'select', shapeKind: 'rect',
    penMode: 'pen', penColor: '#b91c1c', penSize: 4,
    connRoute: 'straight',
    sel: new Set(), hist: [], fut: [],
    mmSel: 'root', mmSubSel: null, mmRelFrom: '', mmFormatOpen: innerWidth >= 1024, mmTab: 'map', mmZen: false, mmPitchIdx: -1, mmLayout: null, mmTasks: [],
    editing: null, drag: null, ptr: null, hoverId: '', snapPort: null, guides: [],
    touches: new Map(), space: false, minimap: innerWidth >= 768,
    flyout: null, barPop: null, framesOpen: false,
    searchOpen: false, searchQuery: '', searchHits: [], searchIdx: 0, searchFocusId: '',
    presentIdx: -1, activeComment: '', replaceTargetId: '',
    hasInternalClip: false, pasteOffset: 0,
    dirty: false, saving: false
  };
  const boardApiUrl = (pid, bid = 'default') =>
    '/api/boards/' + encodeURIComponent(pid) + (bid && bid !== 'default' ? '/' + encodeURIComponent(bid) : '');
  const boardShareUrl = (pid, bid = 'default') => boardApiUrl(pid, bid) + '/share';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  let itemMap = new Map(), mappedRef = null, mappedLen = -1;
  function syncIndex() {
    if (mappedRef === S.items && mappedLen === S.items.length) return;
    itemMap = new Map();
    for (let i = 0; i < S.items.length; i++) itemMap.set(S.items[i].id, S.items[i]);
    mappedRef = S.items;
    mappedLen = S.items.length;
  }
  const byIdItem = id => { syncIndex(); const hit = itemMap.get(id); return hit || S.items.find(it => it.id === id); };
  const isLineLike = it => it?.t === 'line' || it?.t === 'connector';

  if (S.readOnly) document.body.classList.add('is-readonly');

  function currentUserName() {
    try {
      const sess = JSON.parse(localStorage.getItem('gdhome_session') || 'null');
      if (sess?.user?.name) return sess.user.name;
      if (sess?.name) return sess.name;
    } catch { /* bỏ qua */ }
    return $('identity')?.textContent?.trim() || 'KTS GD HOME';
  }

  // ---------- Khởi tạo các thanh công cụ bằng SVG chuẩn ----------
  $('wb-btn-new-board').innerHTML = `${ICONS.plus}<span class="wb-btn-txt">Bảng mới</span>`;
  $('wb-btn-tpl').innerHTML = `${ICONS.template}<span class="wb-btn-txt">Mẫu</span>`;
  $('wb-btn-frames').innerHTML = `${ICONS.frame}<span class="wb-btn-txt">Khung</span>`;
  $('wb-btn-search').innerHTML = `${ICONS.search}<span class="wb-btn-txt">Tìm</span>`;
  $('wb-btn-export').innerHTML = `${ICONS.export}<span class="wb-btn-txt">Xuất</span>`;
  $('wb-btn-share').innerHTML = `${ICONS.share}<span class="wb-btn-txt">Chia sẻ</span>`;

  function updateBoardHeader() {
    const picker = $('wb-board-picker'), newBtn = $('wb-btn-new-board'), sw = $('wb-mode-switch');
    document.body.classList.toggle('is-mindmap', S.mode === 'mindmap');
    if (S.readOnly || !S.pid) {
      picker.hidden = true;
      newBtn.hidden = true;
      sw.hidden = true;
      return;
    }
    picker.hidden = false;
    newBtn.hidden = false;
    sw.hidden = false;
    const isMm = S.mode === 'mindmap';
    // Nút chuyển chế độ luôn thấy: sang Sơ đồ tư duy (kiểu Xmind) mở sơ đồ có sẵn của dự án, chưa có thì tạo
    sw.innerHTML = [['whiteboard', ICONS.board, 'Bảng trắng'], ['mindmap', ICONS.mindmap, 'Sơ đồ tư duy']].map(([m, icon, label]) =>
      `<button type="button" data-switch-mode="${m}" class="${S.mode === m ? 'is-on' : ''}" aria-pressed="${S.mode === m}" title="${label}">${icon}<span class="wb-btn-txt">${label}</span></button>`).join('');
    picker.innerHTML = `${isMm ? ICONS.mindmap : ICONS.board}<span class="wb-bp-name">${esc(S.boardName || 'Bảng trắng chính')}</span>` +
      `<span class="wb-board-mode-tag${isMm ? ' is-mm' : ''}">${isMm ? 'Sơ đồ' : 'Bảng'}</span>${ICONS.caret}`;
    picker.title = `${S.boardName} (${isMm ? 'Sơ đồ tư duy' : 'Bảng trắng'}) · Bấm để đổi bảng`;
  }

  const TOOL_MAIN = [
    {tool: 'select', icon: 'select', label: 'Chọn (V)'},
    {tool: 'hand', icon: 'hand', label: 'Bàn tay / Kéo bảng (H)'},
    {tool: 'note', icon: 'note', label: 'Giấy ghi chú (N)'},
    {tool: 'shape', icon: 'shape', label: 'Hình khối (S)'},
    {tool: 'text', icon: 'text', label: 'Chữ (T)'},
    {tool: 'line', icon: 'line', label: 'Đường nối / Mũi tên (L)'},
    {tool: 'pen', icon: 'pen', label: 'Bút vẽ (P)'},
    {tool: 'frame', icon: 'frame', label: 'Khung / Frame (F)'},
    {act: 'image', icon: 'image', label: 'Ảnh / Tải lên (I hoặc Ctrl+V)'},
    {tool: 'comment', icon: 'comment', label: 'Bình luận (C)'},
    {act: 'more', icon: 'more', label: 'Thêm công cụ (…)'}
  ];
  const TOOL_HIST = [
    {act: 'undo', icon: 'undo', label: 'Hoàn tác (Ctrl+Z)'},
    {act: 'redo', icon: 'redo', label: 'Làm lại (Ctrl+Y)'}
  ];
  const toolBtnHtml = b => `<button type="button" ${b.tool ? `data-tool="${b.tool}"` : `data-act="${b.act}"`} class="${b.tool === 'select' ? 'is-on' : ''}" title="${esc(b.label)}" aria-label="${esc(b.label)}" data-tip="${esc(b.label)}">${ICONS[b.icon]}</button>`;
  toolsEl.innerHTML = `<div class="wb-rail-card" role="group" aria-label="Công cụ vẽ">${TOOL_MAIN.map(toolBtnHtml).join('')}</div>` +
    `<div class="wb-rail-card wb-rail-history" role="group" aria-label="Lịch sử">${TOOL_HIST.map(toolBtnHtml).join('')}</div>`;

  zoomBar.innerHTML =
    `<span id="mm-topic-count" class="mm-topic-count" hidden>Chủ đề: 0</span>` +
    `<button type="button" data-act="out" title="Thu nhỏ (-)" aria-label="Thu nhỏ (-)">${ICONS.minus}</button>` +
    `<button type="button" data-act="reset" id="wb-zoom" class="wb-zoom-pct" title="Đặt lại 100% (Ctrl+0)" aria-label="Tỷ lệ thu phóng, bấm để về 100%">100%</button>` +
    `<button type="button" data-act="in" title="Phóng to (+)" aria-label="Phóng to (+)">${ICONS.plus}</button>` +
    `<span class="wb-sep" aria-hidden="true"></span>` +
    `<button type="button" data-act="fit" class="wb-fit" title="Vừa màn hình (Shift+1)" aria-label="Vừa màn hình (Shift+1)">${ICONS.fit}</button>` +
    `<button type="button" data-act="minimap" class="wb-minimap-btn${S.minimap ? ' is-on' : ''}" title="Bật / tắt bản đồ thu nhỏ (M)" aria-label="Bật / tắt bản đồ thu nhỏ (M)">${ICONS.minimap}</button>`;

  // ---------- Ảnh từ kho chung (hoặc từ route công khai khi ở chế độ chỉ xem) ----------
  const urls = new Map(), imgBitmaps = new Map(), loading = new Set();
  function assetEndpoint(name) {
    if (S.readOnly) return '/api/board-share/' + encodeURIComponent(S.shareToken) + '/assets/' + encodeURIComponent(name);
    return '/api/materials/assets/' + encodeURIComponent(name);
  }
  function imgUrl(name) {
    if (urls.has(name)) return urls.get(name);
    if (!loading.has(name)) {
      loading.add(name);
      const opts = S.readOnly ? {} : {headers: Shell.authHeaders()};
      fetch(assetEndpoint(name), opts)
        .then(r => r.ok ? r.blob() : Promise.reject(new Error('HTTP ' + r.status)))
        .then(async b => {
          const u = URL.createObjectURL(b);
          urls.set(name, u);
          try { imgBitmaps.set(name, await createImageBitmap(b)); } catch { /* bỏ qua */ }
          render();
        }, () => {});
    }
    return '';
  }
  async function ensureAllBitmaps(list) {
    const imgs = list.filter(it => it.t === 'img' && it.name);
    await Promise.all(imgs.map(async it => {
      if (imgBitmaps.has(it.name)) return;
      try {
        const opts = S.readOnly ? {} : {headers: Shell.authHeaders()};
        const r = await fetch(assetEndpoint(it.name), opts);
        if (!r.ok) return;
        const b = await r.blob();
        if (!urls.has(it.name)) urls.set(it.name, URL.createObjectURL(b));
        imgBitmaps.set(it.name, await createImageBitmap(b));
      } catch { /* bỏ qua */ }
    }));
  }

  // ---------- Toạ độ & Khung nhìn ----------
  const toWorld = (cx, cy) => { const r = board.getBoundingClientRect(); return [(cx - r.left - S.view.x) / S.view.k, (cy - r.top - S.view.y) / S.view.k]; };
  const toScreen = (x, y) => [x * S.view.k + S.view.x, y * S.view.k + S.view.y];

  function applyView() {
    world.style.transform = `translate(${S.view.x}px, ${S.view.y}px) scale(${S.view.k})`;
    world.style.setProperty('--wb-inv-k', String(1 / S.view.k));
    const step = Math.max(10, 24 * S.view.k);
    board.style.backgroundSize = step + 'px ' + step + 'px';
    board.style.backgroundPosition = S.view.x + 'px ' + S.view.y + 'px';
    $('wb-zoom').textContent = Math.round(S.view.k * 100) + '%';
    placeBar();
    placeCommentCard();
    scheduleMinimap();
  }

  const domNodes = new Map(), svgNodes = new Map(), heightCache = new Map();
  const elH = it => {
    if (!it) return 40;
    if (it.t === 'text' || it.t === 'survey') {
      const cached = heightCache.get(it.id);
      if (cached && cached.sig === (it.text?.length + ':' + it.w + ':' + (it.size || 0))) return cached.h;
      const node = domNodes.get(it.id);
      const h = node?.offsetHeight || it.h || 40;
      if (node?.offsetHeight) heightCache.set(it.id, {sig: it.text?.length + ':' + it.w + ':' + (it.size || 0), h});
      return h;
    }
    if (it.t === 'comment') return 32;
    return it.h || 40;
  };

  function itemBounds(it) {
    if (!it) return null;
    if (isLineLike(it)) {
      const g = Core.connectorGeom(it, byIdItem, elH);
      const pts = g.poly || [g.p1, g.p2];
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      return {x0, y0, x1, y1};
    }
    if (it.t === 'pen') {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of it.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      return {x0, y0, x1, y1};
    }
    if (it.t === 'comment') return {x0: it.x, y0: it.y - 32, x1: it.x + 32, y1: it.y};
    const h = elH(it);
    return {x0: it.x, y0: it.y, x1: it.x + it.w, y1: it.y + h};
  }

  function bounds(list = S.items) {
    if (!list.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, ok = false;
    for (const it of list) {
      const b = itemBounds(it);
      if (!b) continue;
      ok = true;
      x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0);
      x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1);
    }
    return ok ? {x0, y0, x1, y1} : null;
  }

  function fit(targetList = S.items) {
    const r = board.getBoundingClientRect();
    if (S.mode === 'mindmap' && targetList === S.items) {
      if (!S.mindmap?.root) { S.view = {x: r.width / 2, y: r.height / 2, k: 1}; return applyView(); }
      const lay = S.mmLayout || Core.computeMindmapLayout(S.mindmap);
      const b = lay.bounds;
      const rightInset = (!S.readOnly && S.mmFormatOpen && !S.mmZen && S.mmPitchIdx < 0 && innerWidth > 900) ? 304 : 0;
      const topInset = (!S.mmZen && S.mmPitchIdx < 0 && innerWidth > 768) ? 116 : 0;
      const availW = Math.max(240, r.width - rightInset - 100);
      const availH = Math.max(200, r.height - topInset - 100);
      const k = Math.min(1.15, Math.max(0.08, Math.min(availW / Math.max(b.x1 - b.x0, 160), availH / Math.max(b.y1 - b.y0, 120))));
      S.view = {
        k,
        x: (r.width - rightInset - (b.x1 - b.x0) * k) / 2 - b.x0 * k,
        y: topInset + (r.height - topInset - (b.y1 - b.y0) * k) / 2 - b.y0 * k
      };
      render();
      return;
    }
    const b = bounds(targetList);
    if (!b) { S.view = {x: r.width / 2, y: r.height / 2, k: 1}; return applyView(); }
    const padX = S.presentIdx >= 0 ? 80 : 140, padY = S.presentIdx >= 0 ? 90 : 120;
    const k = Math.min(1.5, Math.max(0.04, Math.min((r.width - padX) / Math.max(b.x1 - b.x0, 180), (r.height - padY) / Math.max(b.y1 - b.y0, 180))));
    const kClamped = targetList === S.items ? Math.min(1, k) : k;
    S.view = {k: kClamped, x: (r.width - (b.x1 - b.x0) * kClamped) / 2 - b.x0 * kClamped, y: (r.height - (b.y1 - b.y0) * kClamped) / 2 - b.y0 * kClamped};
    render();
  }

  function zoomAt(cx, cy, f) {
    const r = board.getBoundingClientRect(), [wx, wy] = toWorld(cx, cy), k = Math.min(8, Math.max(0.03, S.view.k * f));
    S.view = {k, x: cx - r.left - wx * k, y: cy - r.top - wy * k};
    updateHandlesOnly();
    applyView();
  }

  // ---------- Render đối tượng ----------
  const boxStyle = it => `left:${it.x}px;top:${it.y}px;width:${it.w}px;${it.rot ? `transform:rotate(${it.rot}deg);` : ''}`;
  function textCss(it, defSize) {
    const dec = [it.underline ? 'underline' : '', it.strike ? 'line-through' : ''].filter(Boolean).join(' ');
    return `font-size:${it.size || defSize}px;${it.bold ? 'font-weight:700;' : ''}${it.italic ? 'font-style:italic;' : ''}${dec ? `text-decoration:${dec};` : ''}${it.align ? `text-align:${it.align};` : ''}`;
  }
  function borderCss(it) {
    if (!it.borderWidth || !it.borderColor || it.borderColor === 'transparent') return '';
    const style = it.dash === 'dashed' ? 'dashed' : it.dash === 'dotted' ? 'dotted' : 'solid';
    return `border:${it.borderWidth}px ${style} ${it.borderColor};`;
  }
  function surveyHtml(text) {
    const [head, ...blocks] = String(text || '').split('\n\n');
    return '<h3>' + esc(head.replace(/^NHU CẦU KHÁCH\s*-?\s*/, 'Phiếu khảo sát ')) + '</h3><small>Tự đồng bộ từ phiếu khảo sát khách điền</small>' +
      blocks.map(b => { const [t, ...lines] = b.split('\n'); return '<h4>' + esc(t) + '</h4>' + lines.map(l => '<p>' + esc(l) + '</p>').join(''); }).join('');
  }

  function itemHtml(it) {
    const sel = (S.sel.has(it.id) ? ' is-sel' : '') + (it.locked ? ' is-locked' : '') + (S.searchFocusId === it.id ? ' is-search-focus' : '');
    const lockBadge = it.locked && S.sel.has(it.id) && !S.readOnly ? `<span class="wb-lock-badge" aria-hidden="true">${ICONS.lock}</span>` : '';
    if (it.t === 'frame') {
      const bg = it.color === 'transparent' ? 'transparent' : (it.color || '#ffffff');
      return `<div class="wb-item wb-frame${sel}" data-id="${it.id}" style="${boxStyle(it)}height:${it.h}px;background:${bg};${borderCss(it)}">` +
        `<div class="wb-frame-head" data-frame-head="${it.id}">${esc(it.title || 'Khung')}</div>${lockBadge}</div>`;
    }
    if (it.t === 'note') {
      const bg = it.color || NOTE_COLORS[0], darkBg = bg === '#1e293b';
      return `<div class="wb-item wb-note${sel}" data-id="${it.id}" style="${boxStyle(it)}height:${it.h}px;background:${bg};color:${darkBg ? '#f8fafc' : '#1f2937'};${textCss(it, 22)}${borderCss(it)}"><div class="wb-editable">${esc(it.text)}</div>${lockBadge}</div>`;
    }
    if (it.t === 'shape') {
      const darkBg = it.color === '#1e293b' || it.color === '#111827' || it.color === '#b91c1c';
      return `<div class="wb-item wb-shape${sel}" data-id="${it.id}" data-shape-kind="${esc(it.shape || 'rect')}" style="${boxStyle(it)}height:${it.h}px;">` +
        `${Core.shapeSvg(it)}<div class="wb-shape-txt wb-editable" style="color:${darkBg ? '#f8fafc' : '#1f2937'};${textCss(it, 18)}">${esc(it.text || '')}</div>${lockBadge}</div>`;
    }
    if (it.t === 'text') {
      const bg = it.bgColor && it.bgColor !== 'transparent' ? `background:${it.bgColor};` : '';
      return `<div class="wb-item wb-text${sel}" data-id="${it.id}" style="${boxStyle(it)}color:${it.color || INK_COLORS[0]};${bg}${textCss(it, 28)}${borderCss(it)}"><div class="wb-editable">${esc(it.text)}</div>${lockBadge}</div>`;
    }
    if (it.t === 'survey') return `<div class="wb-item wb-survey${sel}" data-id="${it.id}" style="${boxStyle(it)}">${surveyHtml(it.text)}${lockBadge}</div>`;
    if (it.t === 'img') {
      const u = imgUrl(it.name);
      return `<div class="wb-item wb-img${sel}${u ? '' : ' is-missing'}" data-id="${it.id}" style="${boxStyle(it)}height:${it.h}px;${borderCss(it)}">${u ? `<img src="${u}" alt="">` : ''}${lockBadge}</div>`;
    }
    return '';
  }

  function arrowHeadSvg(kind, x, y, angle, color, w) {
    if (!kind || kind === 'none') return '';
    const L = 8 + w * 2.8;
    if (kind === 'circle') {
      const r = Math.max(4, w * 1.6);
      return `<circle cx="${(x - Math.cos(angle) * r * 0.5).toFixed(1)}" cy="${(y - Math.sin(angle) * r * 0.5).toFixed(1)}" r="${r}" fill="#fff" stroke="${color}" stroke-width="${Math.max(1.5, w * 0.8)}"/>`;
    }
    if (kind === 'diamond') {
      const d = L * 0.65, ux = Math.cos(angle), uy = Math.sin(angle), px = -uy, py = ux;
      const p1 = `${x},${y}`, p2 = `${(x - ux * d + px * d * 0.55).toFixed(1)},${(y - uy * d + py * d * 0.55).toFixed(1)}`;
      const p3 = `${(x - ux * d * 2).toFixed(1)},${(y - uy * d * 2).toFixed(1)}`, p4 = `${(x - ux * d - px * d * 0.55).toFixed(1)},${(y - uy * d - py * d * 0.55).toFixed(1)}`;
      return `<polygon points="${p1} ${p2} ${p3} ${p4}" fill="#fff" stroke="${color}" stroke-width="${Math.max(1.5, w * 0.8)}"/>`;
    }
    return `<polygon points="${x},${y} ${(x - L * Math.cos(angle - 0.45)).toFixed(1)},${(y - L * Math.sin(angle - 0.45)).toFixed(1)} ${(x - L * Math.cos(angle + 0.45)).toFixed(1)},${(y - L * Math.sin(angle + 0.45)).toFixed(1)}" fill="${color}"/>`;
  }

  // ---------- Lớp DOM bền vững & đối chiếu từng phần tử (Keyed Incremental Render cho ≥1000 đối tượng mượt 60fps) ----------
  world.innerHTML =
    '<div class="wb-l-frames"></div>' +
    '<div class="wb-l-boxes"></div>' +
    '<svg class="wb-lines" width="1" height="1"><g class="wb-g-pens"></g><g class="wb-g-conns"></g><g class="wb-g-guides"></g></svg>' +
    '<div class="wb-l-labels"></div>' +
    '<div class="wb-l-comments"></div>' +
    '<div class="wb-l-handles"><div class="wb-ports-layer"></div><div class="wb-handles-sub"></div></div>' +
    '<div class="mm-layer" hidden></div>';
  const lFrames = world.querySelector('.wb-l-frames');
  const lBoxes = world.querySelector('.wb-l-boxes');
  const linesSvg = world.querySelector('svg.wb-lines');
  const gPens = world.querySelector('.wb-g-pens');
  const gConns = world.querySelector('.wb-g-conns');
  const gGuides = world.querySelector('.wb-g-guides');
  const lLabels = world.querySelector('.wb-l-labels');
  const lComments = world.querySelector('.wb-l-comments');
  const lHandles = world.querySelector('.wb-l-handles');
  const lPorts = world.querySelector('.wb-ports-layer');
  const lHandlesSub = world.querySelector('.wb-handles-sub');
  const mmLayer = world.querySelector('.mm-layer');

  function connectorSvgAndLabel(it) {
    const g = Core.connectorGeom(it, byIdItem, elH);
    const c = it.color || '#111827', w = it.size || 3;
    const endKind = it.arrowEnd || (it.arrow !== false ? 'arrow' : 'none');
    const startKind = it.arrowStart || 'none';
    const dash = it.dash === 'dashed' ? ` stroke-dasharray="${w * 3.2} ${w * 2.2}"` : it.dash === 'dotted' ? ` stroke-dasharray="${w * 0.8} ${w * 2.2}"` : '';
    const sel = S.sel.has(it.id) ? `<path d="${g.d}" fill="none" stroke="#2563eb" stroke-width="${w + 7}" opacity=".25" stroke-linecap="round" stroke-linejoin="round"/>` : '';
    const svgPart = sel +
      `<path d="${g.d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${dash}/>` +
      arrowHeadSvg(startKind, g.p1[0], g.p1[1], g.aStart, c, w) +
      arrowHeadSvg(endKind, g.p2[0], g.p2[1], g.aEnd, c, w) +
      `<path class="wb-hit" data-id="${it.id}" d="${g.d}" stroke-width="18"/>`;
    const labelPart = it.text ? `<div class="wb-conn-label" data-id="${it.id}" style="left:${g.mid[0]}px;top:${g.mid[1]}px">${esc(it.text)}</div>` : '';
    return {svgPart, labelPart, geomD: g.d};
  }

  function penSvg(it) {
    if (!it.pts || it.pts.length < 2) return '';
    const d = 'M ' + it.pts.map(p => `${p[0]} ${p[1]}`).join(' L ');
    const isHi = it.mode === 'highlighter';
    const w = it.size || (isHi ? 18 : 4), c = it.color || (isHi ? '#fde047' : '#b91c1c');
    const sel = S.sel.has(it.id) ? `<path d="${d}" fill="none" stroke="#2563eb" stroke-width="${w + 6}" opacity=".25" stroke-linecap="round" stroke-linejoin="round"/>` : '';
    return sel +
      `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${isHi ? 0.42 : 1}" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path class="wb-hit" data-id="${it.id}" d="${d}" stroke-width="16"/>`;
  }

  function commentPinHtml(it, idx) {
    const cls = (S.sel.has(it.id) || S.activeComment === it.id ? ' is-sel' : '') + (it.resolved ? ' is-resolved' : '');
    return `<div class="wb-comment-pin${cls}" data-id="${it.id}" style="left:${it.x}px;top:${it.y}px" title="${esc(it.author + ': ' + it.text)}">${it.resolved ? ICONS.check : idx}</div>`;
  }

  function portsOnlyHtml() {
    if (S.readOnly) return '';
    let out = '';
    const showAllPorts = S.tool === 'line' || S.tool === 'connector' || S.drag?.type === 'pt';
    const candidates = showAllPorts
      ? S.items
      : [S.hoverId && byIdItem(S.hoverId), S.sel.size === 1 && byIdItem([...S.sel][0])].filter(Boolean);
    const seen = new Set();
    for (const it of candidates) {
      if (!CONNECTABLE.has(it.t) || seen.has(it.id)) continue;
      if (it.t === 'frame' && !showAllPorts) continue;
      seen.add(it.id);
      const ports = Core.itemPorts(it, elH(it));
      if (!ports) continue;
      for (const [port, p] of Object.entries(ports)) {
        const snapCls = S.snapPort && S.snapPort.id === it.id && S.snapPort.port === port ? ' is-snap' : '';
        out += `<div class="wb-port${snapCls}" data-port-item="${it.id}" data-port="${port}" style="left:${p.x}px;top:${p.y}px" title="Kéo để nối"></div>`;
      }
    }
    return out;
  }

  function updatePorts() {
    lPorts.innerHTML = portsOnlyHtml();
  }

  function handlesSubHtml() {
    let out = '';
    if (!S.readOnly) {
      const inv = 1 / S.view.k;
      const one = S.sel.size === 1 ? byIdItem([...S.sel][0]) : null;
      if (one && !one.locked) {
        if (isLineLike(one)) {
          const g = Core.connectorGeom(one, byIdItem, elH);
          out += [g.p1, g.p2].map((p, i) => `<div class="wb-handle is-pt" data-h="p${i}" style="left:${p[0]}px;top:${p[1]}px"></div>`).join('');
        } else if (one.t !== 'survey' && one.t !== 'pen' && one.t !== 'comment') {
          const h = elH(one), cx = one.x + one.w / 2, cy = one.y + h / 2, deg = one.rot || 0;
          const rotPt = (ox, oy) => {
            const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
            return [cx + ox * c - oy * s, cy + ox * s + oy * c];
          };
          const corners = [['nw', -one.w / 2, -h / 2], ['ne', one.w / 2, -h / 2], ['se', one.w / 2, h / 2], ['sw', -one.w / 2, h / 2]];
          for (const [hk, ox, oy] of corners) {
            if (one.t === 'text' && (hk === 'nw' || hk === 'sw')) continue;
            const [px, py] = rotPt(ox, oy);
            out += `<div class="wb-handle" data-h="${hk}" style="left:${px}px;top:${py}px"></div>`;
          }
          if (one.t !== 'frame') {
            const [rx, ry] = rotPt(0, -h / 2 - 26 * inv);
            out += `<div class="wb-handle is-rot" data-h="rot" style="left:${rx}px;top:${ry}px" title="Kéo để xoay (giữ Shift bắt góc 15°)"></div>`;
          }
        }
      }
    }
    if (S.drag?.type === 'box' || S.drag?.type === 'create-box') out += boxHtml(S.drag);
    return out;
  }

  function updateHandlesOnly() {
    lPorts.innerHTML = portsOnlyHtml();
    lHandlesSub.innerHTML = handlesSubHtml();
  }

  function boxContentSig(it) {
    const sel = S.sel.has(it.id) ? 1 : 0, foc = S.searchFocusId === it.id ? 1 : 0;
    const u = it.t === 'img' ? (urls.get(it.name) || '') : '';
    return `${it.t}|${it.w}|${it.h}|${it.color || ''}|${it.bgColor || ''}|${it.borderColor || ''}|${it.borderWidth || 0}|${it.dash || ''}|${it.size || 0}|${it.bold ? 1 : 0}${it.italic ? 1 : 0}${it.underline ? 1 : 0}${it.strike ? 1 : 0}|${it.align || ''}|${it.shape || ''}|${it.locked ? 1 : 0}|${sel}|${foc}|${u}|${it.title || ''}|${it.text || ''}`;
  }

  const tmpDiv = document.createElement('div');
  function reconcileHtmlLayer(container, list) {
    const wanted = new Set();
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      wanted.add(it.id);
      const cSig = boxContentSig(it);
      const pSig = `${it.x},${it.y},${it.rot || 0}`;
      let el = domNodes.get(it.id);
      if (!el || el._cSig !== cSig) {
        tmpDiv.innerHTML = itemHtml(it);
        const fresh = tmpDiv.firstElementChild;
        if (!fresh) continue;
        fresh._cSig = cSig;
        fresh._pSig = pSig;
        if (el && el.parentNode === container) container.replaceChild(fresh, el);
        else container.appendChild(fresh);
        domNodes.set(it.id, fresh);
        el = fresh;
      } else if (el._pSig !== pSig) {
        el.style.left = it.x + 'px';
        el.style.top = it.y + 'px';
        el.style.transform = it.rot ? `rotate(${it.rot}deg)` : '';
        el._pSig = pSig;
      }
      if (container.children[i] !== el) container.insertBefore(el, container.children[i] || null);
    }
    for (let i = container.children.length - 1; i >= 0; i--) {
      const ch = container.children[i], id = ch.dataset?.id;
      if (!wanted.has(id)) { ch.remove(); domNodes.delete(id); }
    }
  }

  function reconcileSvgGroup(gContainer, list, buildFn) {
    const wanted = new Set();
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      wanted.add(it.id);
      const {sig, svgMarkup} = buildFn(it);
      let gEl = svgNodes.get(it.id);
      if (!gEl) {
        gEl = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        gEl.dataset.svgId = it.id;
        svgNodes.set(it.id, gEl);
      }
      if (gEl._sig !== sig) {
        gEl.innerHTML = svgMarkup;
        gEl._sig = sig;
      }
      if (gContainer.children[i] !== gEl) gContainer.insertBefore(gEl, gContainer.children[i] || null);
    }
    for (let i = gContainer.children.length - 1; i >= 0; i--) {
      const ch = gContainer.children[i], id = ch.dataset?.svgId;
      if (!wanted.has(id)) { ch.remove(); svgNodes.delete(id); }
    }
  }

  let rafRender = 0, mmVer = 1;
  function scheduleRender() {
    if (rafRender) return;
    rafRender = requestAnimationFrame(() => { rafRender = 0; render(); });
  }
  function flushRender() {
    if (rafRender) { cancelAnimationFrame(rafRender); rafRender = 0; }
    render();
  }

  function render() {
    if (S.editing) return;
    updateBoardHeader();
    const isMm = S.mode === 'mindmap';
    lFrames.hidden = isMm;
    lBoxes.hidden = isMm;
    linesSvg.style.display = isMm ? 'none' : '';
    lLabels.hidden = isMm;
    lComments.hidden = isMm;
    lHandles.hidden = isMm;
    mmLayer.hidden = !isMm;

    if (isMm) {
      bar.hidden = true;
      minimapWrap.hidden = true;
      renderMindmapMode();
      return;
    }

    document.body.classList.remove('is-mm-dark', 'is-mm-zen');
    board.style.backgroundColor = '';
    board.style.backgroundImage = '';
    mmToolbar.hidden = true;
    mmPanel.hidden = true;
    mmZenExit.hidden = true;
    $('mm-topic-count').hidden = true;

    syncIndex();
    mmVer++;
    const frames = [], boxes = [], pens = [], conns = [], comments = [];
    for (let i = 0; i < S.items.length; i++) {
      const it = S.items[i];
      if (it.t === 'frame') frames.push(it);
      else if (it.t === 'pen') pens.push(it);
      else if (isLineLike(it)) conns.push(it);
      else if (it.t === 'comment') comments.push(it);
      else boxes.push(it);
    }

    reconcileHtmlLayer(lFrames, frames);
    reconcileHtmlLayer(lBoxes, boxes);

    reconcileSvgGroup(gPens, pens, it => ({
      sig: `${it.pts.length}|${it.pts[0]}|${it.pts.at(-1)}|${it.color || ''}|${it.size || 0}|${it.mode || ''}|${S.sel.has(it.id) ? 1 : 0}`,
      svgMarkup: penSvg(it)
    }));

    let connLabels = '';
    reconcileSvgGroup(gConns, conns, it => {
      const r = connectorSvgAndLabel(it);
      connLabels += r.labelPart;
      return {
        sig: `${r.geomD}|${it.color || ''}|${it.size || 0}|${it.dash || ''}|${it.arrowStart || ''}|${it.arrowEnd || ''}|${it.arrow !== false ? 1 : 0}|${S.sel.has(it.id) ? 1 : 0}`,
        svgMarkup: r.svgPart
      };
    });
    if (lLabels._lastHtml !== connLabels) { lLabels.innerHTML = connLabels; lLabels._lastHtml = connLabels; }

    const guidesSvg = S.guides.map(g => `<line x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}" stroke="#2563eb" stroke-width="${1.5 / S.view.k}" stroke-dasharray="${4 / S.view.k} ${3 / S.view.k}"/>`).join('');
    if (gGuides._lastSvg !== guidesSvg) { gGuides.innerHTML = guidesSvg; gGuides._lastSvg = guidesSvg; }

    const commentsHtml = comments.map((c, i) => commentPinHtml(c, i + 1)).join('');
    if (lComments._lastHtml !== commentsHtml) { lComments.innerHTML = commentsHtml; lComments._lastHtml = commentsHtml; }

    updateHandlesOnly();

    $('wb-empty').hidden = !!S.items.length;
    if (!S.items.length) {
      $('wb-empty').textContent = S.readOnly
        ? (S.shareError || 'Bảng trắng này đang trống.')
        : S.pid
          ? 'Bảng đang trống · Chọn Giấy ghi chú (N), Hình khối (S), Mẫu (trên thanh đầu), hoặc dán ảnh (Ctrl+V).'
          : 'Chọn dự án ở thanh góc trái trên để mở bảng trắng hoặc sơ đồ tư duy.';
    }
    toolsEl.querySelector('[data-act="undo"]').disabled = !S.hist.length;
    toolsEl.querySelector('[data-act="redo"]').disabled = !S.fut.length;
    minimapWrap.hidden = !S.minimap;
    zoomBar.querySelector('[data-act="minimap"]').classList.toggle('is-on', S.minimap);
    if (S.framesOpen) renderFramesPanel();
    renderPresentBar();
    applyView();
  }

  const boxHtml = d => { const [x0, y0] = d.a, [x1, y1] = d.b; return `<div class="wb-box" style="left:${Math.min(x0, x1)}px;top:${Math.min(y0, y1)}px;width:${Math.abs(x1 - x0)}px;height:${Math.abs(y1 - y0)}px"></div>`; };

  // ---------- Bản đồ thu nhỏ (Minimap dùng requestAnimationFrame + bộ đệm ảnh tĩnh) ----------
  let mmMeta = null, rafMm = 0, mmCachedKey = '';
  const mmBgCv = document.createElement('canvas');
  mmBgCv.width = minimapCv.width;
  mmBgCv.height = minimapCv.height;

  function scheduleMinimap() {
    if (!S.minimap || minimapWrap.hidden || rafMm) return;
    rafMm = requestAnimationFrame(() => { rafMm = 0; drawMinimap(); });
  }

  function drawMinimap() {
    if (!S.minimap || minimapWrap.hidden) return;
    const ctx = minimapCv.getContext('2d');
    const W = minimapCv.width, H = minimapCv.height;
    ctx.clearRect(0, 0, W, H);
    const r = board.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const [vx0, vy0] = toWorld(r.left, r.top), [vx1, vy1] = toWorld(r.right, r.bottom);
    const b = bounds();
    const x0 = Math.min(b ? b.x0 : vx0, vx0) - 150, y0 = Math.min(b ? b.y0 : vy0, vy0) - 150;
    const x1 = Math.max(b ? b.x1 : vx1, vx1) + 150, y1 = Math.max(b ? b.y1 : vy1, vy1) + 150;
    const spanW = Math.max(1, x1 - x0), spanH = Math.max(1, y1 - y0);
    const s = Math.min((W - 16) / spanW, (H - 16) / spanH);
    const ox = (W - spanW * s) / 2 - x0 * s, oy = (H - spanH * s) / 2 - y0 * s;
    mmMeta = {s, ox, oy, r};

    const cacheKey = `${mmVer}|${s.toFixed(5)}|${ox.toFixed(1)}|${oy.toFixed(1)}`;
    if (mmCachedKey !== cacheKey) {
      mmCachedKey = cacheKey;
      const bctx = mmBgCv.getContext('2d');
      bctx.clearRect(0, 0, W, H);
      for (let i = 0; i < S.items.length; i++) {
        const it = S.items[i];
        if (isLineLike(it)) {
          const g = Core.connectorGeom(it, byIdItem, elH);
          bctx.strokeStyle = it.color || '#334155'; bctx.lineWidth = 1.3;
          bctx.beginPath(); bctx.moveTo(g.p1[0] * s + ox, g.p1[1] * s + oy); bctx.lineTo(g.p2[0] * s + ox, g.p2[1] * s + oy); bctx.stroke();
        } else if (it.t === 'pen') {
          bctx.strokeStyle = it.color || '#b91c1c'; bctx.lineWidth = 1.2;
          bctx.beginPath(); it.pts.forEach((p, idx) => idx ? bctx.lineTo(p[0] * s + ox, p[1] * s + oy) : bctx.moveTo(p[0] * s + ox, p[1] * s + oy)); bctx.stroke();
        } else if (it.t === 'frame') {
          bctx.strokeStyle = '#94a3b8'; bctx.lineWidth = 1;
          bctx.strokeRect(it.x * s + ox, it.y * s + oy, Math.max(4, it.w * s), Math.max(4, it.h * s));
        } else if (it.t === 'comment') {
          bctx.fillStyle = it.resolved ? '#16a34a' : '#b91c1c';
          bctx.beginPath(); bctx.arc(it.x * s + ox, it.y * s + oy, 2.5, 0, Math.PI * 2); bctx.fill();
        } else {
          const ih = elH(it);
          bctx.fillStyle = it.t === 'note' ? (it.color || NOTE_COLORS[0]) : it.t === 'shape' ? (it.color && it.color !== 'transparent' ? it.color : '#cbd5e1') : it.t === 'survey' ? '#fee2e2' : '#94a3b8';
          bctx.fillRect(it.x * s + ox, it.y * s + oy, Math.max(3, it.w * s), Math.max(3, ih * s));
        }
      }
    }
    ctx.drawImage(mmBgCv, 0, 0);
    const rx = vx0 * s + ox, ry = vy0 * s + oy, rw = (vx1 - vx0) * s, rh = (vy1 - vy0) * s;
    ctx.fillStyle = 'rgba(37, 99, 235, 0.12)'; ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 1.75; ctx.strokeRect(rx, ry, rw, rh);
  }

  function panFromMinimap(e) {
    if (!mmMeta) return;
    const cr = minimapCv.getBoundingClientRect();
    const px = (e.clientX - cr.left) * (minimapCv.width / cr.width);
    const py = (e.clientY - cr.top) * (minimapCv.height / cr.height);
    const wx = (px - mmMeta.ox) / mmMeta.s, wy = (py - mmMeta.oy) / mmMeta.s;
    S.view.x = mmMeta.r.width / 2 - wx * S.view.k;
    S.view.y = mmMeta.r.height / 2 - wy * S.view.k;
    applyView();
  }
  let mmDrag = false;
  minimapWrap.addEventListener('pointerdown', e => { e.stopPropagation(); mmDrag = true; minimapWrap.setPointerCapture(e.pointerId); panFromMinimap(e); });
  minimapWrap.addEventListener('pointermove', e => { if (mmDrag) panFromMinimap(e); });
  minimapWrap.addEventListener('pointerup', () => { mmDrag = false; });
  minimapWrap.addEventListener('pointercancel', () => { mmDrag = false; });

  // ---------- Ghost preview ----------
  function updateGhost() {
    if (S.readOnly || !S.ptr || S.drag || S.editing || !S.pid || S.tool === 'select' || S.tool === 'hand') { ghost.hidden = true; return; }
    const r = board.getBoundingClientRect(), x = S.ptr.x - r.left, y = S.ptr.y - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) { ghost.hidden = true; return; }
    let html = '';
    if (S.tool === 'note') html = `<div class="wb-ghost-note" style="transform:translate(-60px,-60px)"></div>`;
    else if (S.tool === 'shape') html = `<div class="wb-ghost-shape${S.shapeKind === 'ellipse' ? ' is-ellipse' : ''}" style="transform:translate(-55px,-38px)"></div>`;
    else if (S.tool === 'frame') html = `<div class="wb-ghost-frame" style="transform:translate(-80px,-55px)"></div>`;
    else if (S.tool === 'text') html = `<div class="wb-ghost-text" style="transform:translate(10px,-14px)">Nhập chữ…</div>`;
    else if (S.tool === 'comment') html = `<div class="wb-ghost-pin" style="transform:translate(0,-28px)">${ICONS.comment}</div>`;
    else if (S.tool === 'line' || S.tool === 'connector' || S.tool === 'pen') {
      const col = S.tool === 'pen' ? (S.penMode === 'eraser' ? '#64748b' : S.penColor) : '#b91c1c';
      html = `<div class="wb-ghost-dot" style="background:${col}"></div>`;
    }
    if (!html) { ghost.hidden = true; return; }
    ghost.innerHTML = html;
    ghost.style.transform = `translate(${x}px, ${y}px)`;
    ghost.hidden = false;
  }

  // ---------- Tìm kiếm trên bảng (Ctrl+F) ----------
  const normStr = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
  const TYPE_LABELS = {note: 'Ghi chú', text: 'Chữ', shape: 'Hình', frame: 'Khung', connector: 'Đường nối', line: 'Mũi tên', comment: 'Bình luận', survey: 'Khảo sát'};

  function itemSearchText(it) {
    if (it.t === 'frame') return it.title || '';
    if (it.t === 'comment') return [it.author, it.text, ...(it.replies || []).map(r => r.text)].filter(Boolean).join(' · ');
    return it.text || '';
  }

  function toggleSearch(force) {
    S.searchOpen = typeof force === 'boolean' ? force : !S.searchOpen;
    searchPanel.hidden = !S.searchOpen;
    $('wb-btn-search').classList.toggle('is-on', S.searchOpen);
    if (!S.searchOpen) { S.searchFocusId = ''; render(); return; }
    renderSearchPanel(true);
  }

  function runSearch(q, jump = true) {
    S.searchQuery = q;
    const nq = normStr(q.trim());
    if (!nq) {
      S.searchHits = []; S.searchIdx = 0; S.searchFocusId = '';
      renderSearchResults(); render();
      return;
    }
    if (S.mode === 'mindmap') {
      const hits = [];
      const walk = n => {
        if (!n) return;
        const txt = [n.text, n.note, ...(n.labels || [])].filter(Boolean).join(' · ');
        if (txt && (txt.toLowerCase().includes(q.trim().toLowerCase()) || normStr(txt).includes(nq))) {
          hits.push({id: n.id, t: 'Chủ đề', text: n.text || 'Chủ đề'});
        }
        for (const c of n.children || []) walk(c);
      };
      walk(S.mindmap?.root);
      S.searchHits = hits;
    } else {
      S.searchHits = S.items.filter(it => {
        const txt = itemSearchText(it);
        return txt && (txt.toLowerCase().includes(q.trim().toLowerCase()) || normStr(txt).includes(nq));
      });
    }
    S.searchIdx = 0;
    renderSearchResults();
    if (jump && S.searchHits.length) jumpToSearchHit(0);
    else { S.searchFocusId = ''; render(); }
  }

  function jumpToSearchHit(idx) {
    if (!S.searchHits.length) return;
    S.searchIdx = (idx + S.searchHits.length) % S.searchHits.length;
    const hit = S.searchHits[S.searchIdx];
    S.searchFocusId = hit.id;
    if (S.mode === 'mindmap') {
      mmUnfoldAncestors(hit.id);
      if (!S.readOnly) S.mmSel = hit.id;
      S.mmLayout = Core.computeMindmapLayout(S.mindmap);
      const vn = S.mmLayout.nodeMap.get(hit.id);
      const r = board.getBoundingClientRect();
      if (vn) {
        const k = Math.min(1.2, Math.max(0.7, S.view.k));
        S.view = {k, x: r.width / 2 - vn.cx * k, y: r.height / 2 - vn.cy * k};
      }
      renderSearchResults();
      render();
      return;
    }
    if (!S.readOnly) S.sel = new Set([hit.id]);
    const b = itemBounds(hit), r = board.getBoundingClientRect();
    if (b) {
      const k = Math.min(1.2, Math.max(0.5, S.view.k));
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
      S.view = {k, x: r.width / 2 - cx * k, y: r.height / 2 - cy * k};
    }
    renderSearchResults();
    render();
  }

  function renderSearchPanel(focusInput = false) {
    searchPanel.innerHTML =
      `<div class="wb-search-row">` +
      `<input type="search" id="wb-search-input" placeholder="Tìm ghi chú, chữ, hình, bình luận…" value="${esc(S.searchQuery)}" aria-label="Từ khoá tìm kiếm">` +
      `<span class="wb-search-count" id="wb-search-count">0/0</span>` +
      `<button type="button" data-srch="prev" title="Kết quả trước (Shift+Enter)" aria-label="Kết quả trước">${ICONS.prev}</button>` +
      `<button type="button" data-srch="next" title="Kết quả tiếp (Enter)" aria-label="Kết quả tiếp">${ICONS.next}</button>` +
      `<button type="button" data-srch="close" title="Đóng tìm kiếm (Esc)" aria-label="Đóng tìm kiếm">${ICONS.close}</button>` +
      `</div><div class="wb-search-list" id="wb-search-list"></div>`;
    const inp = $('wb-search-input');
    inp.addEventListener('input', () => runSearch(inp.value, true));
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); jumpToSearchHit(S.searchIdx + (e.shiftKey ? -1 : 1)); }
      else if (e.key === 'Escape') { e.preventDefault(); toggleSearch(false); }
      e.stopPropagation();
    });
    renderSearchResults();
    if (focusInput) { inp.focus(); inp.select(); }
  }

  function renderSearchResults() {
    const cnt = $('wb-search-count'), listEl = $('wb-search-list');
    if (!cnt || !listEl) return;
    cnt.textContent = S.searchHits.length ? `${S.searchIdx + 1}/${S.searchHits.length}` : '0/0';
    listEl.innerHTML = S.searchHits.map((it, i) =>
      `<button type="button" class="wb-search-hit${i === S.searchIdx ? ' is-on' : ''}" data-srch-idx="${i}"><small>${esc(TYPE_LABELS[it.t] || it.t)}</small><span>${esc(itemSearchText(it).replace(/\s+/g, ' ').slice(0, 60))}</span></button>`
    ).join('');
  }

  $('wb-btn-search').addEventListener('click', () => toggleSearch());
  searchPanel.addEventListener('pointerdown', e => e.stopPropagation());
  searchPanel.addEventListener('click', e => {
    const idx = e.target.closest('[data-srch-idx]')?.dataset.srchIdx;
    if (idx != null) return jumpToSearchHit(Number(idx));
    const act = e.target.closest('[data-srch]')?.dataset.srch;
    if (act === 'prev') jumpToSearchHit(S.searchIdx - 1);
    else if (act === 'next') jumpToSearchHit(S.searchIdx + 1);
    else if (act === 'close') toggleSearch(false);
  });

  // ---------- Danh sách Khung (Frames) & Trình chiếu ----------
  const frameList = () => S.items.filter(it => it.t === 'frame');
  function toggleFramesPanel(force) {
    S.framesOpen = typeof force === 'boolean' ? force : !S.framesOpen;
    framesPanel.hidden = !S.framesOpen;
    $('wb-btn-frames').classList.toggle('is-on', S.framesOpen);
    if (S.framesOpen) renderFramesPanel();
  }
  function renderFramesPanel() {
    const frames = frameList();
    framesPanel.innerHTML =
      `<div class="wb-sidepanel-head"><strong>Danh sách khung (${frames.length})</strong>` +
      `<div style="display:flex;gap:4px">` +
      `<button type="button" class="wb-top-btn" data-fp="present" ${frames.length ? '' : 'disabled'} title="Trình chiếu theo khung" aria-label="Trình chiếu theo khung">${ICONS.play}</button>` +
      `<button type="button" class="wb-top-btn" data-fp="close" title="Đóng bảng khung" aria-label="Đóng bảng khung">${ICONS.close}</button>` +
      `</div></div>` +
      `<div class="wb-frame-list">` +
      (frames.length ? frames.map((f, i) => `<button type="button" class="wb-frame-item${S.sel.has(f.id) ? ' is-on' : ''}" data-fp-jump="${f.id}" title="Nhảy tới ${esc(f.title || 'Khung ' + (i + 1))}"><span class="wb-frame-num">${i + 1}</span><span>${esc(f.title || 'Khung ' + (i + 1))}</span></button>`).join('')
        : `<p style="margin:8px 0;color:var(--wb-muted);font-size:12.5px">Chưa có khung nào trên bảng.</p>`) +
      `</div>` +
      (!S.readOnly ? `<button type="button" class="wb-top-btn" data-fp="add" style="width:100%;justify-content:center" title="Tạo khung mới" aria-label="Tạo khung mới">${ICONS.plus} Thêm khung mới</button>` : '');
  }
  $('wb-btn-frames').addEventListener('click', () => toggleFramesPanel());
  framesPanel.addEventListener('click', e => {
    const jump = e.target.closest('[data-fp-jump]')?.dataset.fpJump;
    if (jump) { const f = byIdItem(jump); if (f) { if (!S.readOnly) S.sel = new Set([f.id]); fit([f]); } return; }
    const act = e.target.closest('[data-fp]')?.dataset.fp;
    if (act === 'close') toggleFramesPanel(false);
    else if (act === 'present') startPresentation(0);
    else if (act === 'add' && !S.readOnly) {
      if (!S.pid) return Shell.toast('Chọn dự án trước.');
      const [wx, wy] = toWorld(innerWidth / 2, innerHeight / 2);
      const n = frameList().length + 1;
      change(() => {
        const f = {id: 'fr-' + uid(), t: 'frame', title: 'Khung ' + n, x: Math.round(wx - 450), y: Math.round(wy - 300), w: 900, h: 600, color: '#ffffff', borderColor: '#cbd5e1', borderWidth: 2};
        S.items.unshift(f);
        S.sel = new Set([f.id]);
      });
      fit([byIdItem([...S.sel][0])]);
    }
  });

  function startPresentation(idx = 0) {
    const frames = frameList();
    if (!frames.length) return Shell.toast('Cần ít nhất 1 khung để trình chiếu.');
    S.presentIdx = Math.max(0, Math.min(frames.length - 1, idx));
    S.sel.clear(); closeFlyout(); closeCommentCard();
    document.body.classList.add('is-presenting');
    fit([frames[S.presentIdx]]);
  }
  function stepPresentation(delta) {
    const frames = frameList();
    if (!frames.length || S.presentIdx < 0) return stopPresentation();
    S.presentIdx = Math.max(0, Math.min(frames.length - 1, S.presentIdx + delta));
    fit([frames[S.presentIdx]]);
  }
  function stopPresentation() {
    if (S.presentIdx < 0) return;
    S.presentIdx = -1;
    document.body.classList.remove('is-presenting');
    render();
  }
  function renderPresentBar() {
    if (S.mode === 'mindmap' && S.mmPitchIdx >= 0) {
      const order = mmPitchOrderList();
      if (!order.length) { presentBar.hidden = true; return; }
      const id = order[S.mmPitchIdx] || order[0];
      const node = mmFind(id)?.node;
      presentBar.hidden = false;
      presentBar.innerHTML =
        `<button type="button" data-pres="prev" ${S.mmPitchIdx <= 0 ? 'disabled' : ''} title="Chủ đề trước (←)" aria-label="Chủ đề trước">${ICONS.prev}</button>` +
        `<span class="wb-present-title">${S.mmPitchIdx + 1} / ${order.length} · ${esc((node?.text || 'Chủ đề').replace(/\s+/g, ' '))}</span>` +
        `<button type="button" data-pres="next" ${S.mmPitchIdx >= order.length - 1 ? 'disabled' : ''} title="Chủ đề tiếp (→)" aria-label="Chủ đề tiếp">${ICONS.next}</button>` +
        `<button type="button" data-pres="exit" title="Thoát trình chiếu Pitch (Esc)" aria-label="Thoát trình chiếu">${ICONS.close} Thoát</button>`;
      return;
    }
    const frames = frameList();
    if (S.presentIdx < 0 || !frames.length) { presentBar.hidden = true; return; }
    const f = frames[S.presentIdx];
    presentBar.hidden = false;
    presentBar.innerHTML =
      `<button type="button" data-pres="prev" ${S.presentIdx <= 0 ? 'disabled' : ''} title="Khung trước (←)" aria-label="Khung trước">${ICONS.prev}</button>` +
      `<span class="wb-present-title">${S.presentIdx + 1} / ${frames.length} · ${esc(f?.title || 'Khung')}</span>` +
      `<button type="button" data-pres="next" ${S.presentIdx >= frames.length - 1 ? 'disabled' : ''} title="Khung tiếp (→)" aria-label="Khung tiếp">${ICONS.next}</button>` +
      `<button type="button" data-pres="exit" title="Thoát trình chiếu (Esc)" aria-label="Thoát trình chiếu">${ICONS.close} Thoát</button>`;
  }
  presentBar.addEventListener('click', e => {
    const act = e.target.closest('[data-pres]')?.dataset.pres;
    if (S.mode === 'mindmap' && S.mmPitchIdx >= 0) {
      if (act === 'prev') mmStepPitch(-1);
      else if (act === 'next') mmStepPitch(1);
      else if (act === 'exit') mmStopPitch();
      return;
    }
    if (act === 'prev') stepPresentation(-1);
    else if (act === 'next') stepPresentation(1);
    else if (act === 'exit') stopPresentation();
  });

  // ---------- Bình luận (Comments) ----------
  function closeCommentCard() { S.activeComment = ''; commentCard.hidden = true; }
  function openCommentCard(id) {
    const it = byIdItem(id);
    if (!it || it.t !== 'comment') return closeCommentCard();
    S.activeComment = id;
    const timeStr = t => new Date(t || Date.now()).toLocaleString('vi-VN', {hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit'});
    const replies = it.replies || [];
    commentCard.innerHTML =
      `<div class="wb-comment-head">` +
      `<div class="wb-comment-meta"><b>${esc(it.author || 'Thành viên')}</b> · ${esc(timeStr(it.createdAt))}</div>` +
      `<div class="wb-comment-actions">` +
      (!S.readOnly ? `<button type="button" data-cm="resolve" class="${it.resolved ? 'is-on' : ''}" title="${it.resolved ? 'Mở lại bình luận' : 'Đánh dấu đã xử lý'}" aria-label="Đánh dấu đã xử lý">${ICONS.check}</button>` +
        `<button type="button" data-cm="del" title="Xoá bình luận" aria-label="Xoá bình luận">${ICONS.del}</button>` : '') +
      `<button type="button" data-cm="close" title="Đóng" aria-label="Đóng">${ICONS.close}</button>` +
      `</div></div>` +
      `<div class="wb-comment-body">${esc(it.text)}</div>` +
      (replies.length ? `<div class="wb-comment-replies">${replies.map(r => `<div class="wb-comment-reply"><b>${esc(r.author)}</b> <small style="color:var(--wb-muted)">${esc(timeStr(r.at))}</small><div>${esc(r.text)}</div></div>`).join('')}</div>` : '') +
      (!S.readOnly ? `<form class="wb-comment-form" id="wb-cm-form"><input type="text" placeholder="Viết phản hồi…" aria-label="Viết phản hồi"><button type="submit">Gửi</button></form>` : '');
    commentCard.hidden = false;
    placeCommentCard();
  }
  function placeCommentCard() {
    if (!S.activeComment || commentCard.hidden) return;
    const it = byIdItem(S.activeComment);
    if (!it) return closeCommentCard();
    const [sx, sy] = toScreen(it.x, it.y), r = board.getBoundingClientRect();
    const left = Math.min(innerWidth - commentCard.offsetWidth - 12, Math.max(12, r.left + sx + 22));
    const top = Math.min(innerHeight - commentCard.offsetHeight - 16, Math.max(64, r.top + sy - 24));
    commentCard.style.left = Math.round(left) + 'px';
    commentCard.style.top = Math.round(top) + 'px';
  }
  commentCard.addEventListener('pointerdown', e => e.stopPropagation());
  commentCard.addEventListener('click', e => {
    const act = e.target.closest('[data-cm]')?.dataset.cm;
    const it = byIdItem(S.activeComment);
    if (!act || !it) return;
    if (act === 'close') { closeCommentCard(); render(); }
    else if (act === 'resolve' && !S.readOnly) { change(() => { it.resolved = !it.resolved || undefined; }); openCommentCard(it.id); }
    else if (act === 'del' && !S.readOnly) { const id = it.id; closeCommentCard(); change(() => { S.items = S.items.filter(x => x.id !== id); S.sel.delete(id); }); }
  });
  commentCard.addEventListener('submit', e => {
    e.preventDefault();
    if (S.readOnly) return;
    const it = byIdItem(S.activeComment), inp = commentCard.querySelector('input');
    const txt = inp?.value.trim();
    if (!it || !txt) return;
    change(() => { (it.replies ||= []).push({author: currentUserName(), text: txt, at: Date.now()}); });
    openCommentCard(it.id);
  });

  async function createCommentAt([wx, wy]) {
    setTool('select');
    const txt = await Shell.prompt('Nội dung bình luận ghim lên bảng:', '', {placeholder: 'Nhập ghi chú / trao đổi cho KTV, thợ…', okText: 'Ghim bình luận'});
    if (!txt || !txt.trim()) return;
    const cm = {id: 'cm-' + uid(), t: 'comment', x: Math.round(wx), y: Math.round(wy), w: 32, h: 32, author: currentUserName(), text: txt.trim(), createdAt: Date.now()};
    change(() => { S.items.push(cm); S.sel = new Set([cm.id]); });
    openCommentCard(cm.id);
  }

  // ---------- Mẫu nội thất dựng sẵn (Templates) ----------
  function insertTemplate(kind) {
    if (S.readOnly || !S.pid) return Shell.toast('Chọn dự án trước khi chèn mẫu.');
    const curB = bounds();
    const ox = curB ? Math.round(curB.x1 + 140) : 0;
    const oy = curB ? Math.round(curB.y0) : 0;
    const added = Core.buildTemplateItems(kind, ox, oy, uid);
    if (!added.length) return;
    change(() => {
      const frames = added.filter(x => x.t === 'frame');
      const rest = added.filter(x => x.t !== 'frame');
      S.items = [...frames, ...S.items, ...rest];
      S.sel = new Set(added.map(x => x.id));
    });
    fit(added);
    Shell.toast('Đã chèn mẫu vào bảng trắng.');
  }

  // ---------- Xuất PNG (cả bảng / khung chọn) & Xuất PDF (mỗi khung 1 trang) ----------
  function triggerDownload(filename, blobOrUrl) {
    const a = document.createElement('a');
    a.download = filename;
    const isBlob = blobOrUrl instanceof Blob;
    a.href = isBlob ? URL.createObjectURL(blobOrUrl) : blobOrUrl;
    document.body.append(a);
    a.click();
    a.remove();
    if (isBlob) setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  async function ensureMindmapBitmaps(mm) {
    const names = [];
    const walk = n => { if (!n) return; if (n.image?.name) names.push(n.image.name); for (const c of n.children || []) walk(c); };
    walk(mm?.root);
    await ensureAllBitmaps(names.map(name => ({t: 'img', name})));
  }

  async function exportPngAll() {
    if (S.mode === 'mindmap') {
      if (!S.mindmap?.root) { Shell.toast('Sơ đồ tư duy đang trống.'); return null; }
      await ensureMindmapBitmaps(S.mindmap);
      const cv = Core.renderMindmapCanvas(S.mindmap, imgBitmaps, 1.8);
      const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
      triggerDownload((S.boardName || S.projectName || 'so-do-tu-duy') + '.png', blob);
      Shell.toast('Đã xuất ảnh PNG sơ đồ tư duy.');
      return {width: cv.width, height: cv.height, size: blob.size};
    }
    const b = bounds();
    if (!b) { Shell.toast('Bảng đang trống, chưa có nội dung để xuất.'); return null; }
    await ensureAllBitmaps(S.items);
    const cv = Core.renderBoardCanvas({x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, pad: 48}, S.items, imgBitmaps, byIdItem, elH, 1.6);
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
    triggerDownload((S.projectName || S.pid || 'bang-trang') + '-ca-bang.png', blob);
    Shell.toast('Đã xuất ảnh PNG cả bảng.');
    return {width: cv.width, height: cv.height, size: blob.size};
  }

  async function exportPngFrame() {
    const selFrame = [...S.sel].map(byIdItem).find(it => it?.t === 'frame') || frameList()[0];
    if (!selFrame) { Shell.toast('Hãy chọn 1 khung (hoặc tạo khung F) để xuất theo khung.'); return null; }
    await ensureAllBitmaps(S.items);
    const cv = Core.renderBoardCanvas({x0: selFrame.x, y0: selFrame.y, x1: selFrame.x + selFrame.w, y1: selFrame.y + selFrame.h, pad: 0, bg: selFrame.color === 'transparent' ? '#f6f5f2' : (selFrame.color || '#ffffff'), hideFrameTitle: true}, S.items, imgBitmaps, byIdItem, elH, 2);
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
    triggerDownload((selFrame.title || 'khung') + '.png', blob);
    Shell.toast('Đã xuất ảnh PNG khung "' + (selFrame.title || 'Khung') + '".');
    return {width: cv.width, height: cv.height, size: blob.size};
  }

  async function exportPdf() {
    if (S.mode === 'mindmap') {
      if (!S.mindmap?.root) { Shell.toast('Sơ đồ tư duy đang trống.'); return null; }
      await ensureMindmapBitmaps(S.mindmap);
      const cv = Core.renderMindmapCanvas(S.mindmap, imgBitmaps, 1.8);
      const pdfBlob = Core.buildPdfFromCanvases([cv]);
      triggerDownload((S.boardName || S.projectName || 'so-do-tu-duy') + '.pdf', pdfBlob);
      Shell.toast('Đã xuất PDF sơ đồ tư duy.');
      return {pages: 1, size: pdfBlob.size, blob: pdfBlob};
    }
    const frames = frameList();
    const b = bounds();
    if (!frames.length && !b) { Shell.toast('Bảng đang trống, chưa có nội dung để xuất PDF.'); return null; }
    await ensureAllBitmaps(S.items);
    const canvases = frames.length
      ? frames.map(f => Core.renderBoardCanvas({x0: f.x, y0: f.y, x1: f.x + f.w, y1: f.y + f.h, pad: 0, bg: f.color === 'transparent' ? '#f6f5f2' : (f.color || '#ffffff'), hideFrameTitle: true}, S.items, imgBitmaps, byIdItem, elH, 1.8))
      : [Core.renderBoardCanvas({x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, pad: 40}, S.items, imgBitmaps, byIdItem, elH, 1.6)];
    const pdfBlob = Core.buildPdfFromCanvases(canvases);
    triggerDownload((S.projectName || S.pid || 'bang-trang') + '.pdf', pdfBlob);
    Shell.toast(`Đã xuất PDF (${canvases.length} trang).`);
    return {pages: canvases.length, size: pdfBlob.size, blob: pdfBlob};
  }

  // ---------- Flyout ----------
  function closeFlyout() { S.flyout = null; flyout.hidden = true; }
  function renderShareFlyout() {
    const fullUrl = S.sharePath ? location.origin + S.sharePath : '';
    flyout.innerHTML = `<div class="wb-flyout-title">Chia sẻ cho KTV / Thợ (chỉ xem)</div><div class="wb-share-box">` +
      `<p>Người nhận mở xem trực tiếp trên điện thoại / máy tính (pan, zoom, xem ảnh lớn) mà <b>không cần đăng nhập</b>.</p>` +
      (S.sharePath
        ? `<div class="wb-share-url"><input type="text" id="wb-share-link-inp" readonly value="${esc(fullUrl)}" aria-label="Link chỉ xem"></div>` +
          `<div style="display:flex;gap:6px">` +
          `<button type="button" class="wb-top-btn is-accent" style="flex:1;justify-content:center" data-share="copy-public" title="Sao chép link chỉ xem" aria-label="Sao chép link chỉ xem">${ICONS.copy} Sao chép link</button>` +
          `<button type="button" class="wb-top-btn" style="color:var(--wb-accent)" data-share="revoke-token" title="Thu hồi link chỉ xem" aria-label="Thu hồi link chỉ xem">Thu hồi</button>` +
          `</div>`
        : `<button type="button" class="wb-top-btn is-accent" style="width:100%;justify-content:center" data-share="create-token" title="Tạo link chia sẻ chỉ xem" aria-label="Tạo link chia sẻ chỉ xem">${ICONS.share} Tạo link chỉ xem</button>`) +
      `</div>`;
  }

  function openFlyout(kind, anchorEl, keepOpen = false) {
    if (!keepOpen && S.flyout === kind && !flyout.hidden) return closeFlyout();
    S.flyout = kind;
    if (kind === 'shape') {
      flyout.innerHTML = `<div class="wb-flyout-title">Chọn hình khối (S)</div><div class="wb-shape-grid">` +
        SHAPES.map(([id, name, ic]) => `<button type="button" data-shape="${id}" class="${S.shapeKind === id ? 'is-on' : ''}" title="${esc(name)}" aria-label="${esc(name)}">${ICONS[ic]}</button>`).join('') +
        `</div>`;
    } else if (kind === 'pen') {
      flyout.innerHTML = `<div class="wb-flyout-title">Công cụ vẽ tay (P)</div><div class="wb-menu-list">` +
        `<button type="button" class="wb-menu-item${S.penMode === 'pen' ? ' is-on' : ''}" data-pen-mode="pen" title="Bút mực" aria-label="Bút mực"><span class="wb-menu-left">${ICONS.pen} Bút mực</span></button>` +
        `<button type="button" class="wb-menu-item${S.penMode === 'highlighter' ? ' is-on' : ''}" data-pen-mode="highlighter" title="Bút dạ quang" aria-label="Bút dạ quang"><span class="wb-menu-left">${ICONS.highlighter} Bút dạ quang</span></button>` +
        `<button type="button" class="wb-menu-item${S.penMode === 'eraser' ? ' is-on' : ''}" data-pen-mode="eraser" title="Tẩy nét vẽ" aria-label="Tẩy nét vẽ"><span class="wb-menu-left">${ICONS.eraser} Tẩy nét vẽ</span></button>` +
        `</div><div class="wb-stroke-row"><div class="wb-sw-grid" style="grid-template-columns:repeat(6,24px);gap:6px">` +
        ['#b91c1c', '#111827', '#2563eb', '#15803d', '#fde047', '#f97316'].map(c =>
          `<button type="button" class="wb-sw${S.penColor.toLowerCase() === c ? ' is-on' : ''}" style="background:${c};width:22px;height:22px;min-width:22px" data-pen-color="${c}" title="Màu bút ${c}" aria-label="Màu bút ${c}"></button>`
        ).join('') + `</div></div>`;
    } else if (kind === 'tpl') {
      flyout.innerHTML = `<div class="wb-flyout-title">Mẫu bảng nội thất dựng sẵn</div><div style="display:flex;flex-direction:column;gap:6px;width:264px;max-width:100%">` +
        TEMPLATES.map(t => `<button type="button" class="wb-tpl-card" data-tpl="${t.id}" title="Chèn mẫu ${esc(t.name)}" aria-label="Chèn mẫu ${esc(t.name)}"><b>${esc(t.name)}</b><small>${esc(t.desc)}</small></button>`).join('') +
        `</div>`;
    } else if (kind === 'more') {
      flyout.innerHTML = `<div class="wb-flyout-title">Tiện ích bảng trắng</div><div class="wb-menu-list">` +
        `<button type="button" class="wb-menu-item" data-more="tpl" title="Mẫu bảng nội thất" aria-label="Mẫu bảng nội thất"><span class="wb-menu-left">${ICONS.template} Chèn mẫu nội thất…</span></button>` +
        `<button type="button" class="wb-menu-item" data-more="search" title="Tìm kiếm trên bảng (Ctrl+F)" aria-label="Tìm kiếm trên bảng (Ctrl+F)"><span class="wb-menu-left">${ICONS.search} Tìm trên bảng</span><kbd>Ctrl+F</kbd></button>` +
        `<button type="button" class="wb-menu-item" data-more="frames" title="Danh sách khung" aria-label="Danh sách khung"><span class="wb-menu-left">${ICONS.frame} Danh sách khung</span></button>` +
        `<button type="button" class="wb-menu-item" data-more="present" title="Trình chiếu theo khung" aria-label="Trình chiếu theo khung"><span class="wb-menu-left">${ICONS.play} Trình chiếu khung</span></button>` +
        `<button type="button" class="wb-menu-item" data-more="survey" title="Đồng bộ lại phiếu khảo sát" aria-label="Đồng bộ lại phiếu khảo sát"><span class="wb-menu-left">${ICONS.paste} Đồng bộ khảo sát</span></button>` +
        `</div>`;
    } else if (kind === 'export') {
      if (S.mode === 'mindmap') {
        flyout.innerHTML = `<div class="wb-flyout-title">Xuất / Nhập sơ đồ tư duy</div><div class="wb-menu-list">` +
          `<button type="button" class="wb-menu-item" data-export="png-all" title="Xuất ảnh PNG sơ đồ tư duy" aria-label="Xuất ảnh PNG sơ đồ tư duy"><span class="wb-menu-left">${ICONS.export} Xuất PNG sơ đồ</span></button>` +
          `<button type="button" class="wb-menu-item" data-export="pdf" title="Xuất PDF sơ đồ tư duy" aria-label="Xuất PDF sơ đồ tư duy"><span class="wb-menu-left">${ICONS.paste} Xuất PDF sơ đồ</span></button>` +
          (!S.readOnly ? `<button type="button" class="wb-menu-item" data-mm-act="md-outline" title="Nhập hoặc xuất dàn ý Markdown" aria-label="Nhập hoặc xuất dàn ý Markdown"><span class="wb-menu-left">${ICONS.text} Dàn ý Markdown (Nhập / Xuất)…</span></button>` +
            `<button type="button" class="wb-menu-item" data-mm-act="import-xmind" title="Nhập tệp .xmind" aria-label="Nhập tệp .xmind"><span class="wb-menu-left">${ICONS.mindmap} Nhập tệp .xmind…</span></button>` : '') +
          `</div>`;
      } else {
        const selFr = [...S.sel].map(byIdItem).find(it => it?.t === 'frame') || frameList()[0];
        const frCount = frameList().length;
        flyout.innerHTML = `<div class="wb-flyout-title">Xuất bảng trắng</div><div class="wb-menu-list">` +
          `<button type="button" class="wb-menu-item" data-export="png-all" title="Xuất ảnh PNG cả bảng" aria-label="Xuất ảnh PNG cả bảng"><span class="wb-menu-left">${ICONS.export} Xuất PNG cả bảng</span></button>` +
          `<button type="button" class="wb-menu-item" data-export="png-frame" ${selFr ? '' : 'disabled'} title="Xuất ảnh PNG khung đang chọn" aria-label="Xuất ảnh PNG khung đang chọn"><span class="wb-menu-left">${ICONS.frame} Xuất PNG khung${selFr ? ` (${esc(selFr.title)})` : ''}</span></button>` +
          `<button type="button" class="wb-menu-item" data-export="pdf" title="Xuất PDF mỗi khung 1 trang" aria-label="Xuất PDF mỗi khung 1 trang"><span class="wb-menu-left">${ICONS.paste} Xuất PDF (${frCount ? frCount + ' khung = ' + frCount + ' trang' : '1 trang'})</span></button>` +
          `</div>`;
      }
    } else if (kind === 'mm-insert') {
      flyout.innerHTML = `<div class="wb-flyout-title">Chèn vào chủ đề đang chọn</div><div class="wb-menu-list">` +
        `<button type="button" class="wb-menu-item" data-mm-act="ins-image"><span class="wb-menu-left">${ICONS.image} Ảnh thu nhỏ</span><kbd>I</kbd></button>` +
        `<button type="button" class="wb-menu-item" data-mm-act="ins-note"><span class="wb-menu-left">${ICONS.note} Ghi chú chi tiết…</span></button>` +
        `<button type="button" class="wb-menu-item" data-mm-act="ins-label"><span class="wb-menu-left">${ICONS.text} Nhãn (Label)…</span></button>` +
        `<button type="button" class="wb-menu-item" data-mm-act="ins-link"><span class="wb-menu-left">${ICONS.link} Liên kết (Link)…</span></button>` +
        `<button type="button" class="wb-menu-item" data-mm-act="ins-task"><span class="wb-menu-left">${ICONS.check} Gắn việc từ Lịch dự án…</span></button>` +
        `<hr style="margin:4px 0;border:0;border-top:1px solid var(--wb-border)">` +
        `<button type="button" class="wb-menu-item" data-mm-act="sample-process"><span class="wb-menu-left">${ICONS.template} Mẫu QT Thiết kế – Thi công</span></button>` +
        `<button type="button" class="wb-menu-item" data-mm-act="md-outline"><span class="wb-menu-left">${ICONS.paste} Dàn ý Markdown (Nhập / Xuất)…</span></button>` +
        `<button type="button" class="wb-menu-item" data-mm-act="import-xmind"><span class="wb-menu-left">${ICONS.mindmap} Nhập tệp .xmind…</span></button>` +
        `</div>`;
    } else if (kind === 'mm-markers') {
      const curNode = mmFind(S.mmSel)?.node;
      const curMks = new Set(curNode?.markers || []);
      flyout.innerHTML = `<div class="wb-flyout-title">Đánh dấu chủ đề (Marker)</div>` +
        `<div style="display:grid;grid-template-columns:repeat(6,30px);gap:6px;padding:4px 2px">` +
        Core.MM_MARKERS.map(m => `<button type="button" data-mm-marker="${m.id}" class="wb-sw${curMks.has(m.id) ? ' is-on' : ''}" style="background:${m.color};color:#fff;font:700 11px/1 Roboto,sans-serif;display:grid;place-items:center" title="${esc(m.label)}" aria-label="${esc(m.label)}">${esc(m.text)}</button>`).join('') +
        `</div>` +
        (curMks.size ? `<button type="button" class="wb-top-btn" data-mm-marker="__clear__" style="width:100%;justify-content:center;margin-top:8px">Xoá đánh dấu</button>` : '');
    } else if (kind === 'share') {
      renderShareFlyout();
    } else if (kind === 'boards') {
      const timeFmt = t => t ? new Date(t).toLocaleString('vi-VN', {hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit'}) : 'Chưa lưu';
      flyout.innerHTML = `<div class="wb-flyout-title">Danh sách bảng của dự án (${S.boards.length})</div>` +
        `<div class="wb-board-list">` +
        S.boards.map(b => {
          const isMm = b.mode === 'mindmap';
          const active = b.id === S.bid ? ' is-on' : '';
          return `<div class="wb-board-row${active}" data-board-row="${esc(b.id)}">` +
            `<button type="button" class="wb-board-open" data-board-open="${esc(b.id)}" title="Mở ${esc(b.name)}">` +
            `<b>${esc(b.name)}</b>` +
            `<small><span class="wb-board-mode-tag${isMm ? ' is-mm' : ''}">${isMm ? 'Sơ đồ tư duy' : 'Bảng trắng'}</span> · ${esc(timeFmt(b.updatedAt))}</small>` +
            `</button>` +
            `<div class="wb-board-acts">` +
            `<button type="button" data-board-rename="${esc(b.id)}" title="Đổi tên bảng" aria-label="Đổi tên bảng">${ICONS.edit}</button>` +
            (b.id !== 'default' ? `<button type="button" data-board-del="${esc(b.id)}" title="Xoá bảng" aria-label="Xoá bảng">${ICONS.del}</button>` : '') +
            `</div></div>`;
        }).join('') +
        `</div>` +
        `<button type="button" class="wb-top-btn is-accent" style="width:100%;justify-content:center" data-board-new="1" title="Tạo bảng mới" aria-label="Tạo bảng mới">${ICONS.plus} Tạo bảng mới…</button>`;
    }
    flyout.hidden = false;
    if (anchorEl && innerWidth > 768) {
      const ar = anchorEl.getBoundingClientRect();
      if (anchorEl.closest('.wb-topbar, .mm-toolbar')) {
        flyout.style.top = (ar.bottom + 8) + 'px';
        flyout.style.left = Math.min(innerWidth - flyout.offsetWidth - 12, Math.max(12, ar.left)) + 'px';
        flyout.style.transform = 'none';
      } else {
        flyout.style.left = (ar.right + 10) + 'px';
        flyout.style.top = Math.min(innerHeight - flyout.offsetHeight - 12, Math.max(64, ar.top)) + 'px';
        flyout.style.transform = 'none';
      }
    } else { flyout.style.left = ''; flyout.style.top = ''; flyout.style.transform = ''; }
  }

  $('wb-board-picker').addEventListener('click', e => { e.stopPropagation(); if (S.pid) openFlyout('boards', e.currentTarget); });
  $('wb-btn-new-board').addEventListener('click', e => { e.stopPropagation(); openNewBoardDialog(); });
  $('wb-mode-switch').addEventListener('click', e => {
    const m = e.target.closest('[data-switch-mode]')?.dataset.switchMode;
    if (!m || m === S.mode || !S.pid) return;
    const b = S.boards.find(x => x.mode === m);
    if (b) open(S.pid, b.id); else openNewBoardDialog(m);
  });
  $('wb-btn-tpl').addEventListener('click', e => { e.stopPropagation(); openFlyout('tpl', e.currentTarget); });
  $('wb-btn-export').addEventListener('click', e => { e.stopPropagation(); openFlyout('export', e.currentTarget); });
  $('wb-btn-share').addEventListener('click', e => { e.stopPropagation(); if (!S.pid) return Shell.toast('Chọn dự án trước khi chia sẻ.'); openFlyout('share', e.currentTarget); });
  flyout.addEventListener('pointerdown', e => e.stopPropagation());
  flyout.addEventListener('click', async e => {
    const bOpen = e.target.closest('[data-board-open]')?.dataset.boardOpen;
    if (bOpen) { closeFlyout(); if (bOpen !== S.bid) await open(S.pid, bOpen); return; }
    if (e.target.closest('[data-board-new]')) { closeFlyout(); openNewBoardDialog(); return; }
    const bRen = e.target.closest('[data-board-rename]')?.dataset.boardRename;
    if (bRen) {
      const target = S.boards.find(x => x.id === bRen);
      closeFlyout();
      const name = await Shell.prompt('Đổi tên bảng:', target?.name || '', {placeholder: 'Nhập tên bảng…', okText: 'Lưu tên'});
      if (!name || !name.trim()) return;
      try {
        const res = await Shell.api(boardApiUrl(S.pid, bRen), {method: 'POST', body: {action: 'rename', name: name.trim()}});
        S.boards = res.boards || S.boards;
        if (bRen === S.bid) S.boardName = res.name || name.trim();
        updateBoardHeader();
        Shell.toast('Đã đổi tên bảng.');
      } catch (err) { Shell.toast('Không đổi được tên bảng: ' + err.message); }
      return;
    }
    const bDel = e.target.closest('[data-board-del]')?.dataset.boardDel;
    if (bDel && bDel !== 'default') {
      const target = S.boards.find(x => x.id === bDel);
      closeFlyout();
      const ok = await Shell.ask({title: 'Xoá bảng', message: `Bạn có chắc muốn xoá bảng "${target?.name || bDel}"? Dữ liệu trên bảng này sẽ mất vĩnh viễn.`, okText: 'Xoá bảng', danger: true});
      if (!ok) return;
      try {
        const res = await Shell.api(boardApiUrl(S.pid, bDel), {method: 'POST', body: {action: 'delete'}});
        S.boards = res.boards || S.boards.filter(x => x.id !== bDel);
        Shell.toast('Đã xoá bảng.');
        if (bDel === S.bid) await open(S.pid, 'default');
      } catch (err) { Shell.toast('Không xoá được bảng: ' + err.message); }
      return;
    }

    const sh = e.target.closest('[data-shape]')?.dataset.shape;
    if (sh) { S.shapeKind = sh; setTool('shape'); closeFlyout(); return; }
    const pm = e.target.closest('[data-pen-mode]')?.dataset.penMode;
    if (pm) { S.penMode = pm; if (pm === 'highlighter' && S.penColor === '#b91c1c') S.penColor = '#fde047'; setTool('pen'); closeFlyout(); return; }
    const pc = e.target.closest('[data-pen-color]')?.dataset.penColor;
    if (pc) { S.penColor = pc; if (S.penMode === 'eraser') S.penMode = 'pen'; setTool('pen'); closeFlyout(); return; }
    const tpl = e.target.closest('[data-tpl]')?.dataset.tpl;
    if (tpl) { closeFlyout(); insertTemplate(tpl); return; }
    const mr = e.target.closest('[data-more]')?.dataset.more;
    if (mr === 'tpl') { openFlyout('tpl', $('wb-btn-tpl'), true); return; }
    if (mr === 'search') { closeFlyout(); toggleSearch(true); return; }
    if (mr === 'frames') { closeFlyout(); toggleFramesPanel(true); return; }
    if (mr === 'present') { closeFlyout(); startPresentation(0); return; }
    if (mr === 'survey') { if (S.pid) syncSurvey(S.pid, S.projectName); closeFlyout(); return; }

    const ex = e.target.closest('[data-export]')?.dataset.export;
    if (ex === 'png-all') { closeFlyout(); await exportPngAll(); return; }
    if (ex === 'png-frame') { closeFlyout(); await exportPngFrame(); return; }
    if (ex === 'pdf') { closeFlyout(); await exportPdf(); return; }

    const mmAct = e.target.closest('[data-mm-act]')?.dataset.mmAct;
    if (mmAct) { closeFlyout(); await handleMindmapInsertAction(mmAct); return; }
    const mmMk = e.target.closest('[data-mm-marker]')?.dataset.mmMarker;
    if (mmMk) { mmToggleMarker(mmMk); closeFlyout(); return; }

    const sr = e.target.closest('[data-share]')?.dataset.share;
    if (sr === 'create-token') {
      try {
        if (saveTimer) { clearTimeout(saveTimer); await post(); }
        const res = await Shell.api(boardShareUrl(S.pid, S.bid), {method: 'POST', body: {action: 'create', projectName: S.projectName || S.pid}});
        S.sharePath = res.sharePath || '';
        renderShareFlyout();
        const full = location.origin + S.sharePath;
        try { await navigator.clipboard.writeText(full); Shell.toast('Đã tạo & sao chép link chỉ xem!'); }
        catch { Shell.toast('Đã tạo link chỉ xem.'); }
      } catch (err) { Shell.toast('Không tạo được link chia sẻ: ' + err.message); }
    } else if (sr === 'copy-public') {
      const full = location.origin + S.sharePath;
      try { await navigator.clipboard.writeText(full); Shell.toast('Đã sao chép link chỉ xem.'); }
      catch { Shell.toast(full); }
    } else if (sr === 'revoke-token') {
      try {
        await Shell.api(boardShareUrl(S.pid, S.bid), {method: 'POST', body: {action: 'revoke'}});
        S.sharePath = '';
        renderShareFlyout();
        Shell.toast('Đã thu hồi link chia sẻ.');
      } catch (err) { Shell.toast('Không thu hồi được link: ' + err.message); }
    }
  });

  // ---------- Căn lề & Chia đều nhiều đối tượng ----------
  function arrangeItems(mode) {
    const list = [...S.sel].map(byIdItem).filter(it => it && !it.locked && !isLineLike(it) && it.t !== 'pen');
    if (list.length < 2) return;
    const bxs = list.map(it => ({it, b: itemBounds(it)}));
    const all = bounds(list);
    change(() => {
      if (mode === 'left') bxs.forEach(({it}) => { it.x = Math.round(all.x0); });
      else if (mode === 'center-x') { const cx = (all.x0 + all.x1) / 2; bxs.forEach(({it, b}) => { it.x = Math.round(cx - (b.x1 - b.x0) / 2); }); }
      else if (mode === 'right') bxs.forEach(({it, b}) => { it.x = Math.round(all.x1 - (b.x1 - b.x0)); });
      else if (mode === 'top') bxs.forEach(({it}) => { it.y = Math.round(all.y0); });
      else if (mode === 'center-y') { const cy = (all.y0 + all.y1) / 2; bxs.forEach(({it, b}) => { it.y = Math.round(cy - (b.y1 - b.y0) / 2); }); }
      else if (mode === 'bottom') bxs.forEach(({it, b}) => { it.y = Math.round(all.y1 - (b.y1 - b.y0)); });
      else if (mode === 'dist-h' && bxs.length >= 3) {
        bxs.sort((a, c) => a.b.x0 - c.b.x0);
        const totalW = bxs.reduce((s, x) => s + (x.b.x1 - x.b.x0), 0);
        const gap = ((all.x1 - all.x0) - totalW) / (bxs.length - 1);
        let cur = all.x0;
        bxs.forEach(({it, b}) => { it.x = Math.round(cur); cur += (b.x1 - b.x0) + gap; });
      } else if (mode === 'dist-v' && bxs.length >= 3) {
        bxs.sort((a, c) => a.b.y0 - c.b.y0);
        const totalH = bxs.reduce((s, x) => s + (x.b.y1 - x.b.y0), 0);
        const gap = ((all.y1 - all.y0) - totalH) / (bxs.length - 1);
        let cur = all.y0;
        bxs.forEach(({it, b}) => { it.y = Math.round(cur); cur += (b.y1 - b.y0) + gap; });
      }
    });
  }

  // ---------- Xem ảnh lớn & Thay ảnh ----------
  function viewLargeImage(startId) {
    const imgs = S.items.filter(it => it.t === 'img');
    if (!imgs.length) return;
    const initialIndex = Math.max(0, imgs.findIndex(x => x.id === startId));
    Shell.lightbox({
      title: 'Xem ảnh hiện trạng trên bảng trắng',
      count: () => imgs.length,
      initialIndex,
      render: (idx, fig) => {
        const it = imgs[idx], u = imgUrl(it.name);
        fig.innerHTML = u ? `<img src="${u}" alt="Ảnh ${idx + 1}" style="max-width:100%;max-height:76vh;object-fit:contain">` : '<p>Đang tải ảnh…</p>';
      }
    });
  }

  replaceInput.addEventListener('change', async () => {
    if (S.readOnly) return;
    const file = replaceInput.files?.[0];
    replaceInput.value = '';
    const it = byIdItem(S.replaceTargetId);
    if (!file || !it || it.t !== 'img') return;
    try {
      Shell.toast('Đang thay ảnh…');
      const {full} = await window.GDHomeImages.compress(file);
      const res = await window.GDHomeImages.uploadAsset(full, Shell.authHeaders), name = typeof res === 'string' ? res : res?.name;
      const bm = await createImageBitmap(full);
      const newH = Math.round(it.w * bm.height / bm.width);
      bm.close?.();
      change(() => { it.name = name; it.h = newH; });
    } catch (err) { Shell.toast('Không thay được ảnh: ' + err.message); }
  });

  // ---------- Thanh ngữ cảnh khi chọn (Miro Context Bar) ----------
  const barBtn = (act, iconOrText, label, cls = '') =>
    `<button type="button" data-bar="${act}" class="${cls}" title="${esc(label)}" aria-label="${esc(label)}">${iconOrText}</button>`;

  function placeBar() {
    if (S.readOnly) { bar.hidden = true; return; }
    const list = [...S.sel].map(byIdItem).filter(Boolean);
    if (!list.length || S.drag || S.editing || S.presentIdx >= 0) { bar.hidden = true; S.barPop = null; return; }
    const one = list.length === 1 ? list[0] : null, t = one?.t;
    const allLocked = list.every(it => it.locked);
    const hasGroup = list.some(it => it.groupId);

    if (allLocked) {
      bar.innerHTML = barBtn('lock', ICONS.lock, 'Mở khoá đối tượng (Ctrl+Shift+L)', 'is-on') +
        (one ? barBtn('copy-link', ICONS.link, 'Sao chép liên kết tới đối tượng') : '');
    } else {
      const parts = [];
      if (t === 'note' || t === 'shape' || t === 'text' || isLineLike(one) || t === 'pen' || t === 'frame') {
        const curColor = one.color && one.color !== 'transparent' ? one.color : (t === 'note' ? NOTE_COLORS[0] : t === 'shape' || t === 'frame' ? '#ffffff' : INK_COLORS[0]);
        parts.push(barBtn('pop-fill', `<span class="wb-color-dot" style="background:${curColor}"></span>`, t === 'note' ? 'Màu giấy ghi chú' : 'Màu sắc', S.barPop === 'fill' ? 'is-on' : ''));
      }
      if (t === 'text') {
        const bgC = one.bgColor && one.bgColor !== 'transparent' ? one.bgColor : '#ffffff';
        parts.push(barBtn('pop-bg', `<span class="wb-color-dot" style="background:${bgC};border-style:dashed"></span>`, 'Màu nền chữ', S.barPop === 'bg' ? 'is-on' : ''));
      }
      if (t === 'note' || t === 'shape' || t === 'text' || t === 'img' || isLineLike(one) || t === 'frame') {
        const bc = isLineLike(one) ? (one.color || '#111827') : (one.borderColor && one.borderColor !== 'transparent' ? one.borderColor : '#64748b');
        parts.push(barBtn('pop-stroke', `<span class="wb-color-ring" style="border-color:${bc}"></span>`, 'Viền / Độ dày / Kiểu nét', S.barPop === 'stroke' ? 'is-on' : ''));
      }
      if (t === 'note' || t === 'text' || t === 'shape') {
        const sz = one.size || (t === 'note' ? 22 : t === 'shape' ? 18 : 28);
        parts.push('<span class="wb-sep" aria-hidden="true"></span>');
        parts.push(barBtn('smaller', 'A−', 'Giảm cỡ chữ'));
        parts.push(`<span class="wb-size-val" title="Cỡ chữ">${Math.round(sz)}</span>`);
        parts.push(barBtn('bigger', 'A+', 'Tăng cỡ chữ'));
        parts.push(barBtn('bold', ICONS.bold, 'Chữ đậm (Ctrl+B)', one.bold ? 'is-on' : ''));
        parts.push(barBtn('italic', ICONS.italic, 'Chữ nghiêng (Ctrl+I)', one.italic ? 'is-on' : ''));
        parts.push(barBtn('underline', ICONS.underline, 'Gạch chân (Ctrl+U)', one.underline ? 'is-on' : ''));
        parts.push(barBtn('pop-align', ICONS[one.align === 'center' ? 'alignC' : one.align === 'right' ? 'alignR' : 'alignL'], 'Căn lề chữ', S.barPop === 'align' ? 'is-on' : ''));
      }
      if (isLineLike(one)) {
        const rt = one.route || 'straight';
        parts.push('<span class="wb-sep" aria-hidden="true"></span>');
        parts.push(barBtn('pop-route', ICONS[rt === 'elbow' ? 'routeElbow' : rt === 'curve' ? 'routeCurve' : 'routeStraight'], 'Kiểu đường nối (Thẳng / Vuông góc / Cong)', S.barPop === 'route' ? 'is-on' : ''));
        parts.push(barBtn('pop-arrow', ICONS.arrowHead, 'Kiểu đầu mũi tên', S.barPop === 'arrow' ? 'is-on' : ''));
        parts.push(barBtn('conn-label', ICONS.text, 'Ghi nhãn chữ trên đường nối'));
      }
      if (t === 'img') {
        parts.push('<span class="wb-sep" aria-hidden="true"></span>');
        parts.push(barBtn('img-view', ICONS.zoomIn, 'Xem ảnh lớn (Nhấp đúp)'));
        parts.push(barBtn('img-replace', ICONS.replace, 'Thay ảnh khác'));
      }
      if (t === 'frame') {
        parts.push('<span class="wb-sep" aria-hidden="true"></span>');
        parts.push(barBtn('export-frame', ICONS.export, 'Xuất PNG khung này'));
      }
      if (list.length >= 2) {
        parts.push('<span class="wb-sep" aria-hidden="true"></span>');
        parts.push(barBtn('pop-arrange', ICONS.arrange, 'Căn lề & Chia đều đối tượng', S.barPop === 'arrange' ? 'is-on' : ''));
      }
      if (list.length > 1 || hasGroup) {
        parts.push(barBtn('group', hasGroup ? ICONS.ungroup : ICONS.group, hasGroup ? 'Bỏ nhóm (Ctrl+Shift+G)' : 'Nhóm đối tượng (Ctrl+G)', hasGroup ? 'is-on' : ''));
      }
      parts.push('<span class="wb-sep" aria-hidden="true"></span>');
      parts.push(barBtn('lock', ICONS.unlock, 'Khoá đối tượng (Ctrl+Shift+L)'));
      parts.push(barBtn('front', ICONS.front, 'Đưa lên lớp trên'));
      parts.push(barBtn('back', ICONS.back, 'Đưa xuống lớp dưới'));
      parts.push(barBtn('dup', ICONS.dup, 'Nhân bản (Ctrl+D)'));
      parts.push(barBtn('del', ICONS.del, 'Xoá (Delete)', 'is-danger'));
      parts.push(barBtn('pop-more', ICONS.more, 'Tuỳ chọn khác (…)'));

      let pop = '';
      if (S.barPop === 'fill' && one) {
        const palette = (t === 'note' || t === 'shape' || t === 'frame') ? NOTE_COLORS : INK_COLORS;
        const cur = (one.color || palette[0]).toLowerCase();
        pop = `<div class="wb-bar-pop" role="region" aria-label="Bảng màu"><div class="wb-sw-grid">` +
          ((t === 'shape' || t === 'frame') ? `<button type="button" class="wb-sw is-none${cur === 'transparent' ? ' is-on' : ''}" data-color="transparent" title="Không màu nền" aria-label="Không màu nền"></button>` : '') +
          palette.map(c => `<button type="button" class="wb-sw${cur === c.toLowerCase() ? ' is-on' : ''}" style="background:${c}" data-color="${c}" title="Màu ${c}" aria-label="Màu ${c}"></button>`).join('') +
          `</div></div>`;
      } else if (S.barPop === 'bg' && one) {
        const cur = (one.bgColor || 'transparent').toLowerCase();
        pop = `<div class="wb-bar-pop" role="region" aria-label="Màu nền chữ"><div class="wb-sw-grid">` +
          `<button type="button" class="wb-sw is-none${cur === 'transparent' ? ' is-on' : ''}" data-bg-color="transparent" title="Không nền" aria-label="Không nền"></button>` +
          NOTE_COLORS.slice(0, 15).map(c => `<button type="button" class="wb-sw${cur === c.toLowerCase() ? ' is-on' : ''}" style="background:${c}" data-bg-color="${c}" title="Nền ${c}" aria-label="Nền ${c}"></button>`).join('') +
          `</div></div>`;
      } else if (S.barPop === 'stroke' && one) {
        const curB = (one.borderColor || 'transparent').toLowerCase();
        pop = `<div class="wb-bar-pop" role="region" aria-label="Viền và kiểu nét">` +
          (!isLineLike(one) ? `<div class="wb-sw-grid">` +
            `<button type="button" class="wb-sw is-none${curB === 'transparent' ? ' is-on' : ''}" data-border-color="transparent" title="Không viền" aria-label="Không viền"></button>` +
            INK_COLORS.slice(0, 7).map(c => `<button type="button" class="wb-sw${curB === c.toLowerCase() ? ' is-on' : ''}" style="background:${c}" data-border-color="${c}" title="Viền ${c}" aria-label="Viền ${c}"></button>`).join('') +
            `</div>` : '') +
          `<div class="wb-stroke-row">` +
          [1, 2, 4, 6].map(w => `<button type="button" data-stroke-w="${w}" class="${(isLineLike(one) ? (one.size || 3) : (one.borderWidth ?? (t === 'shape' ? 2 : 0))) === w ? 'is-on' : ''}" title="Độ dày ${w}px" aria-label="Độ dày ${w}px">${w}px</button>`).join('') +
          `</div><div class="wb-stroke-row">` +
          [['solid', 'Liền'], ['dashed', 'Đứt'], ['dotted', 'Chấm']].map(([d, lb]) => `<button type="button" data-dash="${d}" class="${(one.dash || 'solid') === d ? 'is-on' : ''}" title="Nét ${lb}" aria-label="Nét ${lb}">${lb}</button>`).join('') +
          `</div></div>`;
      } else if (S.barPop === 'align' && one) {
        pop = `<div class="wb-bar-pop" role="region" aria-label="Căn lề"><div class="wb-stroke-row" style="margin:0;padding:0;border:0">` +
          [['left', 'alignL', 'Căn trái'], ['center', 'alignC', 'Căn giữa'], ['right', 'alignR', 'Căn phải']].map(([al, ic, lb]) =>
            `<button type="button" data-align="${al}" class="${(one.align || (t === 'shape' ? 'center' : 'left')) === al ? 'is-on' : ''}" title="${lb}" aria-label="${lb}">${ICONS[ic]}</button>`
          ).join('') +
          `<button type="button" data-bar="strike" class="${one.strike ? 'is-on' : ''}" title="Gạch ngang chữ" aria-label="Gạch ngang chữ">${ICONS.strike}</button>` +
          `</div></div>`;
      } else if (S.barPop === 'route' && one) {
        const rt = one.route || 'straight';
        pop = `<div class="wb-bar-pop" role="region" aria-label="Kiểu đường nối"><div class="wb-stroke-row" style="margin:0;padding:0;border:0">` +
          [['straight', 'routeStraight', 'Thẳng'], ['elbow', 'routeElbow', 'Vuông góc'], ['curve', 'routeCurve', 'Cong']].map(([k, ic, lb]) =>
            `<button type="button" data-route="${k}" class="${rt === k ? 'is-on' : ''}" title="Đường ${lb}" aria-label="Đường ${lb}">${ICONS[ic]} ${lb}</button>`
          ).join('') + `</div></div>`;
      } else if (S.barPop === 'arrow' && one) {
        const sHead = one.arrowStart || 'none', eHead = one.arrowEnd || (one.arrow !== false ? 'arrow' : 'none');
        pop = `<div class="wb-bar-pop" role="region" aria-label="Đầu mũi tên">` +
          `<div class="wb-flyout-title">Đầu bắt đầu</div><div class="wb-stroke-row" style="margin:0 0 8px;padding:0;border:0">` +
          [['none', 'Không'], ['arrow', 'Tên'], ['circle', 'Tròn'], ['diamond', 'Thoi']].map(([k, lb]) =>
            `<button type="button" data-arrow-start="${k}" class="${sHead === k ? 'is-on' : ''}" title="Đầu bắt đầu: ${lb}" aria-label="Đầu bắt đầu: ${lb}">${lb}</button>`).join('') +
          `</div><div class="wb-flyout-title">Đầu kết thúc</div><div class="wb-stroke-row" style="margin:0;padding:0;border:0">` +
          [['none', 'Không'], ['arrow', 'Tên'], ['circle', 'Tròn'], ['diamond', 'Thoi']].map(([k, lb]) =>
            `<button type="button" data-arrow-end="${k}" class="${eHead === k ? 'is-on' : ''}" title="Đầu kết thúc: ${lb}" aria-label="Đầu kết thúc: ${lb}">${lb}</button>`).join('') +
          `</div></div>`;
      } else if (S.barPop === 'arrange') {
        pop = `<div class="wb-bar-pop" role="region" aria-label="Căn chỉnh nhiều đối tượng">` +
          `<div class="wb-flyout-title">Căn hàng</div><div class="wb-stroke-row" style="margin:0 0 8px;padding:0;border:0">` +
          [['left', 'Trái'], ['center-x', 'Giữa ngang'], ['right', 'Phải']].map(([k, lb]) => `<button type="button" data-arrange="${k}" title="Căn ${lb}" aria-label="Căn ${lb}">${lb}</button>`).join('') +
          `</div><div class="wb-stroke-row" style="margin:0 0 8px;padding:0;border:0">` +
          [['top', 'Trên'], ['center-y', 'Giữa dọc'], ['bottom', 'Dưới']].map(([k, lb]) => `<button type="button" data-arrange="${k}" title="Căn ${lb}" aria-label="Căn ${lb}">${lb}</button>`).join('') +
          `</div>` +
          (list.length >= 3 ? `<div class="wb-flyout-title">Chia đều khoảng cách</div><div class="wb-stroke-row" style="margin:0;padding:0;border:0"><button type="button" data-arrange="dist-h" title="Chia đều ngang" aria-label="Chia đều ngang">Ngang</button><button type="button" data-arrange="dist-v" title="Chia đều dọc" aria-label="Chia đều dọc">Dọc</button></div>` : '') +
          `</div>`;
      } else if (S.barPop === 'more') {
        pop = `<div class="wb-bar-pop" role="region" aria-label="Thêm tuỳ chọn"><div class="wb-menu-list">` +
          `<button type="button" class="wb-menu-item" data-bar="copy" title="Sao chép (Ctrl+C)" aria-label="Sao chép (Ctrl+C)"><span class="wb-menu-left">${ICONS.copy} Sao chép</span><kbd>Ctrl+C</kbd></button>` +
          (one ? `<button type="button" class="wb-menu-item" data-bar="copy-link" title="Sao chép liên kết tới đối tượng" aria-label="Sao chép liên kết tới đối tượng"><span class="wb-menu-left">${ICONS.link} Copy link tới đối tượng</span></button>` : '') +
          `<button type="button" class="wb-menu-item" data-bar="dup" title="Nhân bản (Ctrl+D)" aria-label="Nhân bản (Ctrl+D)"><span class="wb-menu-left">${ICONS.dup} Nhân bản</span><kbd>Ctrl+D</kbd></button>` +
          `<button type="button" class="wb-menu-item" data-bar="del" title="Xoá (Delete)" aria-label="Xoá (Delete)"><span class="wb-menu-left">${ICONS.del} Xoá đối tượng</span><kbd>Del</kbd></button>` +
          `</div></div>`;
      }
      bar.innerHTML = parts.join('') + pop;
    }

    bar.hidden = false;
    const b = bounds(list), r = board.getBoundingClientRect();
    if (!b) { bar.hidden = true; return; }
    const [sx, sy] = toScreen(b.x0, b.y0), [ex, ey] = toScreen(b.x1, b.y1);
    const left = Math.max(8, Math.min(r.width - bar.offsetWidth - 8, r.left + (sx + ex) / 2 - bar.offsetWidth / 2));
    let top = r.top + sy - bar.offsetHeight - 22;
    if (top < 62) top = Math.min(r.height - bar.offsetHeight - 68, r.top + ey + 18);
    bar.style.left = Math.round(left) + 'px';
    bar.style.top = Math.max(62, Math.round(top)) + 'px';
  }

  bar.addEventListener('pointerdown', e => e.stopPropagation());
  bar.addEventListener('click', async e => {
    if (S.readOnly) return;
    const list = [...S.sel].map(byIdItem).filter(Boolean);
    if (!list.length) return;
    const c = e.target.closest('[data-color]')?.dataset.color;
    if (c) { S.barPop = null; return change(() => list.forEach(it => { it.color = c; })); }
    const bgc = e.target.closest('[data-bg-color]')?.dataset.bgColor;
    if (bgc) { S.barPop = null; return change(() => list.forEach(it => { it.bgColor = bgc; })); }
    const bc = e.target.closest('[data-border-color]')?.dataset.borderColor;
    if (bc) return change(() => list.forEach(it => { it.borderColor = bc; if (bc !== 'transparent' && !it.borderWidth) it.borderWidth = 2; }));
    const sw = e.target.closest('[data-stroke-w]')?.dataset.strokeW;
    if (sw) return change(() => list.forEach(it => {
      const n = Number(sw);
      if (isLineLike(it) || it.t === 'pen') it.size = n;
      else { it.borderWidth = n; if (!it.borderColor || it.borderColor === 'transparent') it.borderColor = '#1e293b'; }
    }));
    const dsh = e.target.closest('[data-dash]')?.dataset.dash;
    if (dsh) return change(() => list.forEach(it => { it.dash = dsh === 'solid' ? undefined : dsh; }));
    const al = e.target.closest('[data-align]')?.dataset.align;
    if (al) { S.barPop = null; return change(() => list.forEach(it => { it.align = al; })); }
    const rt = e.target.closest('[data-route]')?.dataset.route;
    if (rt) { S.barPop = null; S.connRoute = rt; return change(() => list.forEach(it => { if (isLineLike(it)) it.route = rt; })); }
    const aStart = e.target.closest('[data-arrow-start]')?.dataset.arrowStart;
    if (aStart) return change(() => list.forEach(it => { if (isLineLike(it)) it.arrowStart = aStart; }));
    const aEnd = e.target.closest('[data-arrow-end]')?.dataset.arrowEnd;
    if (aEnd) return change(() => list.forEach(it => { if (isLineLike(it)) { it.arrowEnd = aEnd; it.arrow = aEnd !== 'none'; } }));
    const arr = e.target.closest('[data-arrange]')?.dataset.arrange;
    if (arr) { S.barPop = null; return arrangeItems(arr); }

    const act = e.target.closest('[data-bar]')?.dataset.bar;
    if (!act) return;
    if (act.startsWith('pop-')) { const p = act.slice(4); S.barPop = S.barPop === p ? null : p; return placeBar(); }
    if (act === 'del') return removeSel();
    if (act === 'dup') return duplicate();
    if (act === 'copy') { S.barPop = null; copySel(); return; }
    if (act === 'export-frame') return exportPngFrame();
    if (act === 'bold' || act === 'italic' || act === 'underline' || act === 'strike') return change(() => { const v = !list[0][act]; list.forEach(it => { it[act] = v || undefined; }); });
    if (act === 'smaller' || act === 'bigger') return change(() => list.forEach(it => { const d = {note: 22, shape: 18, text: 28, line: 3, connector: 3}[it.t] || 20; it.size = Math.max(isLineLike(it) ? 1 : 10, Math.round((it.size || d) * (act === 'bigger' ? 1.2 : 0.84))); }));
    if (act === 'front' || act === 'back') return change(() => { const rest = S.items.filter(it => !S.sel.has(it.id)); S.items = act === 'front' ? [...rest, ...list] : [...list, ...rest]; });
    if (act === 'lock') return change(() => { const lock = !list.every(it => it.locked); list.forEach(it => { it.locked = lock || undefined; }); S.barPop = null; });
    if (act === 'group') return toggleGroup();
    if (act === 'img-view' && list[0]) return viewLargeImage(list[0].id);
    if (act === 'img-replace' && list[0]) { S.replaceTargetId = list[0].id; replaceInput.click(); return; }
    if (act === 'conn-label' && list[0] && isLineLike(list[0])) return editConnectorLabel(list[0]);
    if (act === 'copy-link' && list[0]) {
      S.barPop = null; placeBar();
      const u = new URL(location.href); u.searchParams.set('focus', list[0].id);
      try { await navigator.clipboard.writeText(u.toString()); Shell.toast('Đã sao chép liên kết tới đối tượng.'); }
      catch { Shell.toast('Liên kết: ' + u.toString()); }
    }
  });

  async function editConnectorLabel(it) {
    if (S.readOnly) return;
    const val = await Shell.prompt('Nhãn chữ trên đường nối:', it.text || '', {placeholder: 'Nhập nhãn (để trống để xoá nhãn)…', okText: 'Lưu nhãn'});
    if (val === null) return;
    change(() => { it.text = val.trim(); });
  }

  function toggleGroup() {
    const list = [...S.sel].map(byIdItem).filter(it => it && !it.locked);
    if (!list.length) return;
    if (list.some(it => it.groupId)) change(() => list.forEach(it => { delete it.groupId; }));
    else if (list.length > 1) { const gid = 'grp-' + uid(); change(() => list.forEach(it => { it.groupId = gid; })); }
  }

  // ---------- Copy / Cut / Paste nội bộ ----------
  function copySel(cut = false) {
    if (S.readOnly) return;
    const list = [...S.sel].map(byIdItem).filter(it => it && it.t !== 'survey');
    if (!list.length) return;
    const payload = {gdBoardClip: 1, items: JSON.parse(JSON.stringify(list))};
    try { localStorage.setItem(CLIP_KEY, JSON.stringify(payload)); } catch { /* bỏ qua */ }
    S.hasInternalClip = true;
    S.pasteOffset = 0;
    navigator.clipboard?.writeText('__GDBOARD__').catch(() => {});
    if (cut) removeSel();
    else Shell.toast(`Đã sao chép ${list.length} đối tượng.`);
  }

  function pasteFromClip(atWorld) {
    if (S.readOnly || !S.pid) return false;
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(CLIP_KEY) || 'null'); } catch { /* bỏ qua */ }
    if (!raw?.gdBoardClip || !Array.isArray(raw.items) || !raw.items.length) return false;

    S.pasteOffset += 30;
    const b = bounds(raw.items);
    const cx = b ? (b.x0 + b.x1) / 2 : 0, cy = b ? (b.y0 + b.y1) / 2 : 0;
    const dx = atWorld ? Math.round(atWorld[0] - cx) : S.pasteOffset;
    const dy = atWorld ? Math.round(atWorld[1] - cy) : S.pasteOffset;

    const idMap = new Map(), grpMap = new Map();
    for (const it of raw.items) {
      idMap.set(it.id, uid());
      if (it.groupId && !grpMap.has(it.groupId)) grpMap.set(it.groupId, 'grp-' + uid());
    }
    const copies = raw.items.map(orig => {
      const c = JSON.parse(JSON.stringify(orig));
      c.id = idMap.get(orig.id);
      delete c.locked;
      if (c.groupId) c.groupId = grpMap.get(c.groupId);
      c.x = Math.round((c.x || 0) + dx);
      c.y = Math.round((c.y || 0) + dy);
      if (Array.isArray(c.pts)) c.pts = c.pts.map(p => [Math.round(p[0] + dx), Math.round(p[1] + dy)]);
      if (c.from) { if (idMap.has(c.from.id)) c.from.id = idMap.get(c.from.id); else delete c.from; }
      if (c.to) { if (idMap.has(c.to.id)) c.to.id = idMap.get(c.to.id); else delete c.to; }
      return c;
    });
    change(() => { S.items.push(...copies); S.sel = new Set(copies.map(x => x.id)); });
    return true;
  }

  // ---------- Menu chuột phải (Context Menu) ----------
  function closeCtx() { ctxMenu.hidden = true; }
  board.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (S.readOnly || !S.pid || S.presentIdx >= 0 || S.mmPitchIdx >= 0) return;
    closeFlyout();
    if (S.mode === 'mindmap') {
      const mmId = e.target.closest('[data-mm-id]')?.dataset.mmId;
      if (mmId) {
        S.mmSel = mmId;
        S.mmSubSel = null;
        render();
        const found = mmFind(mmId);
        const isRoot = mmId === 'root';
        const hasKids = (found?.node?.children?.length || 0) > 0;
        const folded = !!found?.node?.collapsed;
        ctxMenu.innerHTML = `<div class="wb-menu-list">` +
          `<button type="button" class="wb-menu-item" data-ctx="mm-sub"><span class="wb-menu-left">${ICONS.subtopic} Thêm chủ đề con</span><kbd>Tab</kbd></button>` +
          (!isRoot ? `<button type="button" class="wb-menu-item" data-ctx="mm-sib"><span class="wb-menu-left">${ICONS.topic} Thêm chủ đề ngang hàng</span><kbd>Enter</kbd></button>` : '') +
          `<button type="button" class="wb-menu-item" data-ctx="mm-edit"><span class="wb-menu-left">${ICONS.edit} Sửa nội dung</span><kbd>F2</kbd></button>` +
          `<hr>` +
          `<button type="button" class="wb-menu-item" data-ctx="mm-rel"><span class="wb-menu-left">${ICONS.rel} Nối quan hệ (Relationship)</span></button>` +
          `<button type="button" class="wb-menu-item" data-ctx="mm-sum"><span class="wb-menu-left">${ICONS.summary} Thêm tóm tắt (Summary)</span></button>` +
          `<button type="button" class="wb-menu-item" data-ctx="mm-bd"><span class="wb-menu-left">${ICONS.boundary} Khung bao (Boundary)</span></button>` +
          (hasKids && !isRoot ? `<button type="button" class="wb-menu-item" data-ctx="mm-fold"><span class="wb-menu-left">${ICONS.caret} ${folded ? 'Mở nhánh' : 'Gập nhánh'}</span><kbd>/</kbd></button>` : '') +
          `<hr>` +
          `<button type="button" class="wb-menu-item" data-ctx="mm-copy"><span class="wb-menu-left">${ICONS.copy} Sao chép nhánh</span><kbd>Ctrl+C</kbd></button>` +
          (!isRoot ? `<button type="button" class="wb-menu-item" data-ctx="mm-cut"><span class="wb-menu-left">${ICONS.copy} Cắt nhánh</span><kbd>Ctrl+X</kbd></button>` : '') +
          `<button type="button" class="wb-menu-item" data-ctx="mm-paste"><span class="wb-menu-left">${ICONS.paste} Dán nhánh con</span><kbd>Ctrl+V</kbd></button>` +
          (!isRoot ? `<hr><button type="button" class="wb-menu-item" data-ctx="mm-del" style="color:var(--wb-accent)"><span class="wb-menu-left">${ICONS.del} Xoá chủ đề</span><kbd>Del</kbd></button>` : '') +
          `</div>`;
      } else {
        ctxMenu.innerHTML = `<div class="wb-menu-list">` +
          `<button type="button" class="wb-menu-item" data-ctx="mm-md"><span class="wb-menu-left">${ICONS.text} Dàn ý Markdown…</span></button>` +
          `<button type="button" class="wb-menu-item" data-ctx="mm-sample"><span class="wb-menu-left">${ICONS.template} Nạp mẫu QT Thiết kế – Thi công</span></button>` +
          `<button type="button" class="wb-menu-item" data-ctx="fit"><span class="wb-menu-left">${ICONS.fit} Vừa màn hình</span><kbd>Shift+1</kbd></button>` +
          `</div>`;
      }
      ctxMenu.hidden = false;
      ctxMenu.style.left = Math.min(innerWidth - ctxMenu.offsetWidth - 10, Math.max(8, e.clientX)) + 'px';
      ctxMenu.style.top = Math.min(innerHeight - ctxMenu.offsetHeight - 10, Math.max(8, e.clientY)) + 'px';
      return;
    }
    const hitId = e.target.closest('[data-id]')?.dataset.id;
    const w = toWorld(e.clientX, e.clientY);
    ctxMenu.dataset.wx = String(w[0]);
    ctxMenu.dataset.wy = String(w[1]);

    if (hitId) {
      if (!S.sel.has(hitId)) {
        const hit = byIdItem(hitId);
        const ids = hit?.groupId ? S.items.filter(x => x.groupId === hit.groupId).map(x => x.id) : [hitId];
        S.sel = new Set(ids);
        render();
      }
      const list = [...S.sel].map(byIdItem).filter(Boolean), one = list.length === 1 ? list[0] : null;
      const locked = list.every(x => x.locked), hasGroup = list.some(x => x.groupId);
      ctxMenu.innerHTML = `<div class="wb-menu-list">` +
        `<button type="button" class="wb-menu-item" data-ctx="copy"><span class="wb-menu-left">${ICONS.copy} Sao chép</span><kbd>Ctrl+C</kbd></button>` +
        (!locked ? `<button type="button" class="wb-menu-item" data-ctx="cut"><span class="wb-menu-left">${ICONS.copy} Cắt</span><kbd>Ctrl+X</kbd></button>` : '') +
        (!locked ? `<button type="button" class="wb-menu-item" data-ctx="dup"><span class="wb-menu-left">${ICONS.dup} Nhân bản</span><kbd>Ctrl+D</kbd></button>` : '') +
        `<hr>` +
        `<button type="button" class="wb-menu-item" data-ctx="lock"><span class="wb-menu-left">${locked ? ICONS.unlock : ICONS.lock} ${locked ? 'Mở khoá' : 'Khoá đối tượng'}</span><kbd>Ctrl+Shift+L</kbd></button>` +
        ((list.length > 1 || hasGroup) && !locked ? `<button type="button" class="wb-menu-item" data-ctx="group"><span class="wb-menu-left">${hasGroup ? ICONS.ungroup : ICONS.group} ${hasGroup ? 'Bỏ nhóm' : 'Nhóm đối tượng'}</span><kbd>Ctrl+G</kbd></button>` : '') +
        (!locked ? `<button type="button" class="wb-menu-item" data-ctx="front"><span class="wb-menu-left">${ICONS.front} Đưa lên trên cùng</span></button>` : '') +
        (!locked ? `<button type="button" class="wb-menu-item" data-ctx="back"><span class="wb-menu-left">${ICONS.back} Đưa xuống dưới cùng</span></button>` : '') +
        (one?.t === 'img' ? `<hr><button type="button" class="wb-menu-item" data-ctx="img-view"><span class="wb-menu-left">${ICONS.zoomIn} Xem ảnh lớn</span></button>` +
          (!locked ? `<button type="button" class="wb-menu-item" data-ctx="img-replace"><span class="wb-menu-left">${ICONS.replace} Thay ảnh…</span></button>` : '') : '') +
        (one ? `<button type="button" class="wb-menu-item" data-ctx="copy-link"><span class="wb-menu-left">${ICONS.link} Copy link tới đối tượng</span></button>` : '') +
        (!locked ? `<hr><button type="button" class="wb-menu-item" data-ctx="del" style="color:var(--wb-accent)"><span class="wb-menu-left">${ICONS.del} Xoá</span><kbd>Del</kbd></button>` : '') +
        `</div>`;
    } else {
      ctxMenu.innerHTML = `<div class="wb-menu-list">` +
        `<button type="button" class="wb-menu-item" data-ctx="paste"><span class="wb-menu-left">${ICONS.paste} Dán đối tượng</span><kbd>Ctrl+V</kbd></button>` +
        `<hr>` +
        `<button type="button" class="wb-menu-item" data-ctx="add-note"><span class="wb-menu-left">${ICONS.note} Thêm giấy ghi chú</span><kbd>N</kbd></button>` +
        `<button type="button" class="wb-menu-item" data-ctx="add-text"><span class="wb-menu-left">${ICONS.text} Thêm chữ</span><kbd>T</kbd></button>` +
        `<button type="button" class="wb-menu-item" data-ctx="add-frame"><span class="wb-menu-left">${ICONS.frame} Thêm khung (Frame)</span><kbd>F</kbd></button>` +
        `<button type="button" class="wb-menu-item" data-ctx="add-comment"><span class="wb-menu-left">${ICONS.comment} Ghim bình luận</span><kbd>C</kbd></button>` +
        `<hr>` +
        `<button type="button" class="wb-menu-item" data-ctx="select-all"><span class="wb-menu-left">${ICONS.select} Chọn tất cả</span><kbd>Ctrl+A</kbd></button>` +
        `<button type="button" class="wb-menu-item" data-ctx="fit"><span class="wb-menu-left">${ICONS.fit} Vừa màn hình</span><kbd>Shift+1</kbd></button>` +
        `</div>`;
    }
    ctxMenu.hidden = false;
    ctxMenu.style.left = Math.min(innerWidth - ctxMenu.offsetWidth - 10, Math.max(8, e.clientX)) + 'px';
    ctxMenu.style.top = Math.min(innerHeight - ctxMenu.offsetHeight - 10, Math.max(8, e.clientY)) + 'px';
  });

  ctxMenu.addEventListener('pointerdown', e => e.stopPropagation());
  ctxMenu.addEventListener('click', async e => {
    const act = e.target.closest('[data-ctx]')?.dataset.ctx;
    if (!act) return;
    const at = [Number(ctxMenu.dataset.wx) || 0, Number(ctxMenu.dataset.wy) || 0];
    closeCtx();
    if (act === 'mm-sub') return mmAddSubtopic(S.mmSel, true);
    if (act === 'mm-sib') return mmAddSibling(S.mmSel, true);
    if (act === 'mm-edit') return mmEditTopic(S.mmSel, true);
    if (act === 'mm-rel') return mmStartRelationship();
    if (act === 'mm-sum') return mmAddSummary();
    if (act === 'mm-bd') return mmToggleBoundary();
    if (act === 'mm-fold') return mmToggleFold(S.mmSel);
    if (act === 'mm-copy') return mmCopySubtree(false);
    if (act === 'mm-cut') return mmCopySubtree(true);
    if (act === 'mm-paste') { if (!mmPasteSubtree()) Shell.toast('Chưa có nhánh nào trong bộ nhớ tạm.'); return; }
    if (act === 'mm-del') return mmDeleteSelection();
    if (act === 'mm-md') return openMarkdownOutlineDialog();
    if (act === 'mm-sample') return handleMindmapInsertAction('sample-process');
    const list = [...S.sel].map(byIdItem).filter(Boolean);
    if (act === 'copy') copySel(false);
    else if (act === 'cut') copySel(true);
    else if (act === 'paste') { if (!pasteFromClip(at)) Shell.toast('Chưa có đối tượng nào trong bộ nhớ tạm.'); }
    else if (act === 'dup') duplicate();
    else if (act === 'del') removeSel();
    else if (act === 'lock') change(() => { const lk = !list.every(x => x.locked); list.forEach(x => { x.locked = lk || undefined; }); });
    else if (act === 'group') toggleGroup();
    else if (act === 'front' || act === 'back') change(() => { const rest = S.items.filter(it => !S.sel.has(it.id)); S.items = act === 'front' ? [...rest, ...list] : [...list, ...rest]; });
    else if (act === 'img-view' && list[0]) viewLargeImage(list[0].id);
    else if (act === 'img-replace' && list[0]) { S.replaceTargetId = list[0].id; replaceInput.click(); }
    else if (act === 'copy-link' && list[0]) {
      const u = new URL(location.href); u.searchParams.set('focus', list[0].id);
      try { await navigator.clipboard.writeText(u.toString()); Shell.toast('Đã sao chép liên kết tới đối tượng.'); } catch { Shell.toast(u.toString()); }
    }
    else if (act === 'add-note') addAt('note', at);
    else if (act === 'add-text') addAt('text', at);
    else if (act === 'add-frame') {
      const n = frameList().length + 1;
      change(() => { const f = {id: 'fr-' + uid(), t: 'frame', title: 'Khung ' + n, x: Math.round(at[0] - 400), y: Math.round(at[1] - 260), w: 800, h: 520, color: '#ffffff', borderColor: '#cbd5e1', borderWidth: 2}; S.items.unshift(f); S.sel = new Set([f.id]); });
    }
    else if (act === 'add-comment') createCommentAt(at);
    else if (act === 'select-all') { S.sel = new Set(S.items.map(x => x.id)); render(); }
    else if (act === 'fit') fit();
  });

  // ---------- Hoàn tác + Lưu ----------
  const snap = () => JSON.stringify(S.mode === 'mindmap' ? S.mindmap : S.items);
  function pushHist(before) { S.hist.push(before); if (S.hist.length > 100) S.hist.shift(); S.fut = []; }
  function change(fn) { if (S.readOnly) return; const before = snap(); fn(); if (snap() !== before) { pushHist(before); save(); } render(); }
  function undo() {
    if (S.readOnly || !S.hist.length) return;
    S.fut.push(snap());
    const prev = JSON.parse(S.hist.pop());
    if (S.mode === 'mindmap') { S.mindmap = prev; if (!mmFind(S.mmSel)) S.mmSel = 'root'; S.mmSubSel = null; }
    else { S.items = prev; S.sel.clear(); S.barPop = null; }
    save(); render();
  }
  function redo() {
    if (S.readOnly || !S.fut.length) return;
    S.hist.push(snap());
    const next = JSON.parse(S.fut.pop());
    if (S.mode === 'mindmap') { S.mindmap = next; if (!mmFind(S.mmSel)) S.mmSel = 'root'; S.mmSubSel = null; }
    else { S.items = next; S.sel.clear(); S.barPop = null; }
    save(); render();
  }
  function removeSel() {
    if (S.readOnly) return;
    const unlocked = [...S.sel].filter(id => !byIdItem(id)?.locked);
    if (unlocked.length) change(() => { const rm = new Set(unlocked); S.items = S.items.filter(it => !rm.has(it.id)); S.sel.clear(); S.barPop = null; });
  }
  function duplicate() {
    if (S.readOnly) return;
    const src = [...S.sel].map(byIdItem).filter(it => it && it.t !== 'survey' && !it.locked);
    if (!src.length) return;
    const idMap = new Map(src.map(it => [it.id, uid()]));
    const grpMap = new Map();
    src.forEach(it => { if (it.groupId && !grpMap.has(it.groupId)) grpMap.set(it.groupId, 'grp-' + uid()); });
    const copies = src.map(it => {
      const c = {...JSON.parse(JSON.stringify(it)), id: idMap.get(it.id), x: it.x + 30, y: it.y + 30};
      if (c.groupId) c.groupId = grpMap.get(c.groupId);
      if (c.pts) c.pts = c.pts.map(p => [p[0] + 30, p[1] + 30]);
      if (c.from) { if (idMap.has(c.from.id)) c.from.id = idMap.get(c.from.id); else delete c.from; }
      if (c.to) { if (idMap.has(c.to.id)) c.to.id = idMap.get(c.to.id); else delete c.to; }
      return c;
    });
    change(() => { S.items.push(...copies); S.sel = new Set(copies.map(c => c.id)); });
  }

  let saveTimer = 0;
  function save() {
    if (S.readOnly || !S.pid) return;
    S.dirty = true;
    clearTimeout(saveTimer);
    Shell.saveStatus($('save-status'), 'saving');
    saveTimer = setTimeout(() => { saveTimer = 0; post(); }, 800);
  }
  async function post(force = false) {
    if (S.readOnly || !S.pid) return;
    const pid = S.pid, bid = S.bid;
    S.saving = true;
    try {
      const payload = S.mode === 'mindmap'
        ? {mode: 'mindmap', mindmap: S.mindmap, baseAt: S.updatedAt, force}
        : {mode: 'whiteboard', items: S.items, baseAt: S.updatedAt, force};
      const res = await Shell.api(boardApiUrl(pid, bid), {method: 'POST', body: payload});
      if (pid === S.pid && bid === S.bid) {
        S.updatedAt = res.updatedAt;
        S.sharePath = res.sharePath || S.sharePath;
        if (res.boards) S.boards = res.boards;
        if (!saveTimer) S.dirty = false;
      }
      Shell.saveStatus($('save-status'), 'saved');
    } catch (error) {
      if (error.status === 409) {
        S.saving = false;
        if (await Shell.ask({title: 'Bảng đã được sửa ở nơi khác', message: 'Máy hoặc tab khác vừa lưu bản mới hơn. Ghi đè bằng bản trên máy này?\nChọn Huỷ: tải lại bản mới nhất (bỏ thay đổi vừa rồi).', okText: 'Ghi đè', danger: true})) return post(true);
        return open(pid, bid);
      }
      Shell.saveStatus($('save-status'), 'error');
      Shell.toast('Không lưu được bảng: ' + error.message);
    } finally {
      S.saving = false;
    }
  }

  // Nhiều tab: khi tab được focus lại mà server có bản mới hơn & tab này chưa có thay đổi chưa lưu -> tự tải lại êm ái
  async function checkRemoteFreshness() {
    if (S.readOnly || !S.pid || S.dirty || saveTimer || S.saving || S.editing || S.drag) return false;
    const pid = S.pid, bid = S.bid;
    try {
      const doc = await Shell.api(boardApiUrl(pid, bid));
      if (pid !== S.pid || bid !== S.bid || S.dirty || saveTimer || S.saving || S.editing || S.drag) return false;
      if (doc.boards) S.boards = doc.boards;
      if ((doc.updatedAt || 0) > S.updatedAt) {
        S.mode = doc.mode || S.mode;
        S.boardName = doc.name || S.boardName;
        S.items = doc.items || [];
        S.mindmap = doc.mindmap || S.mindmap;
        S.updatedAt = doc.updatedAt || 0;
        S.sharePath = doc.sharePath || '';
        const valid = new Set(S.items.map(x => x.id));
        S.sel = new Set([...S.sel].filter(id => valid.has(id)));
        render();
        Shell.toast('Đã tự tải bản mới nhất từ tab khác.');
        return true;
      }
    } catch { /* bỏ qua lỗi mạng ngầm */ }
    return false;
  }
  window.addEventListener('focus', () => { checkRemoteFreshness(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkRemoteFreshness(); });

  // ---------- Sửa chữ trực tiếp ----------
  function startEdit(id, selectAll, editFrameTitle = false) {
    if (S.readOnly) return;
    const it = byIdItem(id), el = world.querySelector(`[data-id="${id}"]`);
    if (!it || !el || it.locked) return;
    if (it.t === 'frame' && !editFrameTitle) return;
    if (!['note', 'text', 'shape', 'frame'].includes(it.t)) return;
    S.sel = new Set([id]); S.barPop = null; render();
    const wrap = world.querySelector(`[data-id="${id}"]`);
    const node = it.t === 'frame' ? wrap.querySelector('.wb-frame-head') : (wrap.querySelector('.wb-editable') || wrap);
    S.editing = {id, before: snap(), frameTitle: it.t === 'frame'};
    bar.hidden = true; ghost.hidden = true;
    node.contentEditable = 'true';
    node.focus();
    const range = document.createRange(); range.selectNodeContents(node); if (!selectAll) range.collapse(false);
    getSelection().removeAllRanges(); getSelection().addRange(range);
    node.addEventListener('blur', () => {
      const ed = S.editing; S.editing = null;
      const cur = byIdItem(id);
      if (cur) {
        const val = node.innerText.replace(/\n$/, '');
        if (ed.frameTitle) cur.title = val.trim() || 'Khung';
        else { cur.text = val; if (cur.t === 'text') cur.h = wrap.offsetHeight; }
      }
      if (cur?.t === 'text' && !cur.text.trim()) S.items = S.items.filter(x => x.id !== id);
      if (snap() !== ed.before) { pushHist(ed.before); save(); }
      render();
    }, {once: true});
    node.addEventListener('keydown', e => {
      if (e.key === 'Escape' || (S.editing?.frameTitle && e.key === 'Enter')) { e.preventDefault(); node.blur(); }
      e.stopPropagation();
    });
  }

  function addAt(t, [x, y]) {
    if (S.readOnly) return;
    const it = t === 'note'
      ? {id: uid(), t: 'note', x: Math.round(x - 120), y: Math.round(y - 120), w: 240, h: 240, text: '', color: NOTE_COLORS[0]}
      : {id: uid(), t: 'text', x: Math.round(x), y: Math.round(y - 18), w: 360, h: 40, text: '', color: INK_COLORS[0]};
    const before = snap();
    S.items.push(it);
    setTool('select');
    render();
    startEdit(it.id, true);
    S.editing.before = before;
  }

  // ---------- Ảnh ----------
  async function addImages(files, at) {
    if (S.readOnly) return;
    files = [...files].filter(f => /^image\//.test(f.type));
    if (!files.length || !S.pid) return S.pid || Shell.toast('Chọn dự án trước.');
    if (S.mode === 'mindmap') {
      const target = mmFind(S.mmSel || 'root')?.node;
      if (!target) return;
      try {
        Shell.toast('Đang tải ảnh vào chủ đề…');
        const {full} = await window.GDHomeImages.compress(files[0]);
        const res = await window.GDHomeImages.uploadAsset(full, Shell.authHeaders), name = typeof res === 'string' ? res : res?.name;
        const bm = await createImageBitmap(full), s = Math.min(1, 220 / bm.width), w = Math.round(bm.width * s), h = Math.round(bm.height * s);
        imgBitmaps.set(name, bm);
        change(() => { target.image = {name, w, h}; });
        Shell.toast('Đã chèn ảnh thu nhỏ vào chủ đề.');
      } catch (err) { Shell.toast('Không tải được ảnh: ' + err.message); }
      return;
    }
    S.hasInternalClip = false;
    Shell.toast('Đang tải ' + files.length + ' ảnh lên…');
    const added = [];
    for (const [i, file] of files.entries()) {
      try {
        const {full} = await window.GDHomeImages.compress(file);
        const res = await window.GDHomeImages.uploadAsset(full, Shell.authHeaders), name = typeof res === 'string' ? res : res?.name;
        const bm = await createImageBitmap(full), s = Math.min(1, 600 / bm.width), w = Math.round(bm.width * s), h = Math.round(bm.height * s);
        imgBitmaps.set(name, bm);
        added.push({id: uid(), t: 'img', name, x: Math.round(at[0] - w / 2 + i * 40), y: Math.round(at[1] - h / 2 + i * 40), w, h});
      } catch (error) { Shell.toast('Không tải được ảnh ' + file.name + ': ' + error.message); }
    }
    if (added.length) change(() => { S.items.push(...added); S.sel = new Set(added.map(a => a.id)); });
  }
  const pointerWorld = () => S.ptr ? toWorld(S.ptr.x, S.ptr.y) : (r => toWorld(r.left + r.width / 2, r.top + r.height / 2))(board.getBoundingClientRect());
  fileInput.addEventListener('change', () => { const files = [...fileInput.files]; fileInput.value = ''; addImages(files, pointerWorld()); });
  board.addEventListener('dragover', e => { if (!S.readOnly) e.preventDefault(); });
  board.addEventListener('drop', e => { if (S.readOnly) return; e.preventDefault(); addImages(e.dataTransfer.files, toWorld(e.clientX, e.clientY)); });

  let pasteHandledAt = 0;
  window.addEventListener('paste', e => {
    if (S.readOnly || S.editing || !S.pid || e.target.closest?.('input,textarea,select,[contenteditable=true],dialog')) return;
    if (Shell.clipboardFiles(e.clipboardData).length) { S.hasInternalClip = false; pasteHandledAt = Date.now(); return; }
    const text = e.clipboardData.getData('text/plain').trim();
    if (S.mode === 'mindmap') {
      if ((text === '__GDMINDMAP__' || !text) && mmPasteSubtree()) {
        e.preventDefault();
        pasteHandledAt = Date.now();
        return;
      }
      if (text) {
        e.preventDefault();
        pasteHandledAt = Date.now();
        mmPasteOutlineUnderSelected(text);
      }
      return;
    }
    if ((S.hasInternalClip || text === '__GDBOARD__' || !text) && pasteFromClip(S.ptr ? pointerWorld() : null)) {
      e.preventDefault();
      pasteHandledAt = Date.now();
      return;
    }
    if (!text) return;
    e.preventDefault();
    pasteHandledAt = Date.now();
    const [x, y] = pointerWorld();
    change(() => { const it = {id: uid(), t: 'text', x: Math.round(x), y: Math.round(y), w: 420, h: 40, text: text.slice(0, 8000), color: INK_COLORS[1], size: 22}; S.items.push(it); S.sel = new Set([it.id]); });
  });

  // ---------- Chuột / Chạm / Công cụ ----------
  function setTool(t) {
    if (S.readOnly) return;
    S.tool = t;
    S.barPop = null;
    toolsEl.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('is-on', b.dataset.tool === t));
    board.className = 'wb-board tool-' + t + (S.space ? ' is-space' : '');
    updateGhost();
    render();
  }

  board.addEventListener('pointermove', e => {
    S.ptr = {x: e.clientX, y: e.clientY};
    if (!S.drag && !S.readOnly) {
      const hid = e.target.closest('[data-id]')?.dataset.id || e.target.closest('[data-port-item]')?.dataset.portItem || '';
      if (hid !== S.hoverId) {
        S.hoverId = hid;
        if (!S.editing) updatePorts();
      }
    }
    updateGhost();
  }, {passive: true});
  board.addEventListener('pointerleave', () => { ghost.hidden = true; });

  function collectMoveSet(seedIds) {
    const moveIds = new Set();
    for (const id of seedIds) {
      const it = byIdItem(id);
      if (!it || it.locked) continue;
      moveIds.add(id);
      if (it.t === 'frame') {
        const fx0 = it.x, fy0 = it.y, fx1 = it.x + it.w, fy1 = it.y + it.h;
        for (const sub of S.items) {
          if (sub.id === it.id || sub.locked || sub.t === 'frame') continue;
          if (isLineLike(sub) && (sub.from || sub.to)) continue;
          const sb = itemBounds(sub);
          if (!sb) continue;
          const cx = (sb.x0 + sb.x1) / 2, cy = (sb.y0 + sb.y1) / 2;
          if (cx >= fx0 && cx <= fx1 && cy >= fy0 && cy <= fy1) moveIds.add(sub.id);
        }
      }
    }
    return moveIds;
  }

  board.addEventListener('pointerdown', e => {
    closeFlyout(); closeCtx();
    S.barPop = null;
    if (S.editing && e.target.closest('[contenteditable=true]')) return;
    if (e.button === 2) return;
    S.touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (S.touches.size === 2) { const [a, b] = [...S.touches.values()]; S.drag = {type: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1])}; return; }
    if (S.editing) document.activeElement?.blur();

    // Chế độ chỉ xem (/bang-trang/xem/<token>): bấm ghim bình luận để đọc, còn lại kéo để pan
    if (S.readOnly) {
      if (S.mode === 'mindmap') {
        const foldId = e.target.closest('[data-mm-fold]')?.dataset.mmFold;
        if (foldId) { e.stopPropagation(); mmToggleFold(foldId, true); return; }
        const noteId = e.target.closest('[data-mm-badge="note"]')?.dataset.mmNode;
        if (noteId) { e.stopPropagation(); mmViewNoteReadOnly(noteId); return; }
        if (e.target.closest('a[data-mm-link]')) return;
      } else {
        const hitId = e.target.closest('[data-id]')?.dataset.id;
        const hit = hitId && byIdItem(hitId);
        if (hit?.t === 'comment') { openCommentCard(hit.id); return; }
      }
      closeCommentCard();
      board.setPointerCapture(e.pointerId);
      S.drag = {type: 'pan', sx: e.clientX, sy: e.clientY, v: {...S.view}};
      board.classList.add('is-panning');
      return;
    }

    if (!S.pid) return;
    if (S.mode === 'mindmap') {
      if (e.target.closest('a[data-mm-link]')) return;
      const foldId = e.target.closest('[data-mm-fold]')?.dataset.mmFold;
      if (foldId) { e.stopPropagation(); mmToggleFold(foldId); return; }
      const badgeEl = e.target.closest('[data-mm-badge]');
      if (badgeEl) { e.stopPropagation(); mmHandleBadgeClick(badgeEl.dataset.mmBadge, badgeEl.dataset.mmNode); return; }
    }
    board.setPointerCapture(e.pointerId);
    board.focus({preventScroll: true});
    ghost.hidden = true;

    const w = toWorld(e.clientX, e.clientY), before = snap();

    if (S.mode === 'mindmap') {
      if (e.button === 1 || S.space || S.mmPitchIdx >= 0) {
        S.drag = {type: 'pan', sx: e.clientX, sy: e.clientY, v: {...S.view}};
        board.classList.add('is-panning');
        return;
      }
      const mmId = e.target.closest('[data-mm-id]')?.dataset.mmId;
      if (mmId) {
        if (S.mmRelFrom) {
          mmFinishRelationship(mmId);
          return;
        }
        S.mmSel = mmId;
        S.mmSubSel = null;
        if (mmId !== 'root') {
          const found = mmFind(mmId);
          const freePos = found?.node?.freePos ? [...found.node.freePos] : [0, 0];
          S.drag = {type: 'mm-drag', id: mmId, sx: e.clientX, sy: e.clientY, w, freeBase: freePos, before, moved: false, drop: null};
        }
        render();
        return;
      }
      const relId = e.target.closest('[data-mm-rel]')?.dataset.mmRel;
      if (relId) { S.mmSubSel = {kind: 'rel', id: relId}; render(); return; }
      const sumId = e.target.closest('[data-mm-sum]')?.dataset.mmSum;
      if (sumId) { S.mmSubSel = {kind: 'sum', id: sumId}; render(); return; }
      const bdId = e.target.closest('[data-mm-bd]')?.dataset.mmBd;
      if (bdId) { S.mmSubSel = {kind: 'bd', id: bdId}; render(); return; }
      if (S.mmRelFrom) { S.mmRelFrom = ''; render(); }
      S.mmSubSel = null;
      S.drag = {type: 'pan', sx: e.clientX, sy: e.clientY, v: {...S.view}};
      board.classList.add('is-panning');
      return;
    }

    if (e.button === 1 || S.space || S.tool === 'hand' || S.presentIdx >= 0) {
      S.drag = {type: 'pan', sx: e.clientX, sy: e.clientY, v: {...S.view}};
      board.classList.add('is-panning');
      return;
    }

    const portEl = e.target.closest('[data-port-item]');
    if (portEl) {
      const pidItem = portEl.dataset.portItem, port = portEl.dataset.port;
      const src = byIdItem(pidItem), ports = src && Core.itemPorts(src, elH(src)), p = ports?.[port];
      if (p) {
        const p0 = [p.x, p.y];
        const it = {id: 'cn-' + uid(), t: 'connector', x: 0, y: 0, w: 1, h: 1, pts: [p0, p0], from: {id: pidItem, port}, route: S.connRoute, arrow: true, arrowEnd: 'arrow', color: INK_COLORS[0], size: 3};
        S.items.push(it);
        S.drag = {type: 'pt', h: 'p1', it, base: JSON.parse(JSON.stringify(it)), w: p0, before, fresh: true};
        return;
      }
    }

    const h = e.target.closest('[data-h]')?.dataset.h;
    if (h) {
      const it = byIdItem([...S.sel][0]);
      if (it && !it.locked) {
        if (h === 'rot') {
          const ih = elH(it), cx = it.x + it.w / 2, cy = it.y + ih / 2;
          S.drag = {type: 'rotate', it, cx, cy, startAngle: Math.atan2(w[1] - cy, w[0] - cx), baseRot: it.rot || 0, before};
          return;
        }
        S.drag = {type: h.startsWith('p') ? 'pt' : 'resize', h, it, base: JSON.parse(JSON.stringify(it)), w, before, hgt: elH(it)};
        return;
      }
    }

    if (S.tool === 'pen') {
      if (S.penMode === 'eraser') {
        S.drag = {type: 'erase', before, erased: false};
        eraseAt(w);
        return;
      }
      const p0 = [Math.round(w[0] * 10) / 10, Math.round(w[1] * 10) / 10];
      const isHi = S.penMode === 'highlighter';
      const it = {id: 'pen-' + uid(), t: 'pen', mode: S.penMode, color: S.penColor, size: isHi ? 18 : S.penSize, x: 0, y: 0, w: 1, h: 1, pts: [p0, p0]};
      S.items.push(it);
      S.drag = {type: 'draw-pen', it, raw: [p0], before};
      return;
    }

    if (S.tool === 'shape' || S.tool === 'frame') {
      S.drag = {type: 'create-box', kind: S.tool, a: w, b: w, before};
      return;
    }

    if (S.tool === 'note' || S.tool === 'text') { e.preventDefault(); addAt(S.tool, w); return; }
    if (S.tool === 'comment') { e.preventDefault(); createCommentAt(w); return; }

    if (S.tool === 'line' || S.tool === 'connector') {
      const snapStart = Core.snapAnchor(S.items, w, elH, 32 / S.view.k);
      const p0 = snapStart ? [snapStart.x, snapStart.y] : [Math.round(w[0]), Math.round(w[1])];
      const it = {
        id: 'cn-' + uid(), t: 'connector', x: 0, y: 0, w: 1, h: 1, pts: [p0, p0],
        ...(snapStart ? {from: {id: snapStart.id, port: snapStart.port}} : {}),
        route: S.connRoute, arrow: true, arrowEnd: 'arrow', color: INK_COLORS[0], size: 3
      };
      S.items.push(it);
      S.drag = {type: 'pt', h: 'p1', it, base: JSON.parse(JSON.stringify(it)), w: p0, before, fresh: true};
      return;
    }

    const hitId = e.target.closest('[data-id]')?.dataset.id;
    if (hitId) {
      const hitItem = byIdItem(hitId);
      if (hitItem?.t === 'comment') {
        S.sel = new Set([hitId]);
        openCommentCard(hitId);
        if (!hitItem.locked) S.drag = {type: 'move', w, before, base: new Map([[hitId, JSON.parse(JSON.stringify(hitItem))]]), primaryIds: new Set([hitId])};
        render();
        return;
      }
      closeCommentCard();
      const grpIds = hitItem?.groupId ? S.items.filter(x => x.groupId === hitItem.groupId).map(x => x.id) : [hitId];
      if (e.shiftKey) {
        const has = S.sel.has(hitId);
        grpIds.forEach(id => has ? S.sel.delete(id) : S.sel.add(id));
      } else if (!S.sel.has(hitId)) {
        S.sel = new Set(grpIds);
      }
      const moveIds = collectMoveSet(S.sel);
      if (moveIds.size) {
        const staticBoxes = S.items
          .filter(it => !moveIds.has(it.id) && !['frame', 'line', 'connector', 'pen', 'comment'].includes(it.t))
          .map(itemBounds).filter(Boolean);
        S.drag = {
          type: 'move', w, before,
          primaryIds: new Set([...S.sel].filter(id => !byIdItem(id)?.locked)),
          base: new Map([...moveIds].map(id => [id, JSON.parse(JSON.stringify(byIdItem(id)))])),
          staticBoxes
        };
      }
      render();
      return;
    }

    closeCommentCard();
    if (e.pointerType === 'touch' && !e.shiftKey) {
      S.drag = {type: 'pan', sx: e.clientX, sy: e.clientY, v: {...S.view}, clear: true};
      return;
    }
    S.drag = {type: 'box', a: w, b: w, additive: e.shiftKey, prev: new Set(S.sel)};
    if (!e.shiftKey && S.sel.size) { S.sel.clear(); render(); }
  });

  function eraseAt(w) {
    const tol = 14 / S.view.k;
    const hit = S.items.find(it => it.t === 'pen' && !it.locked && Core.hitPolyline(it.pts, w, tol + (it.size || 4) / 2));
    if (hit) {
      S.items = S.items.filter(x => x.id !== hit.id);
      if (S.drag) S.drag.erased = true;
      render();
    }
  }

  board.addEventListener('pointermove', e => {
    if (S.touches.has(e.pointerId)) S.touches.set(e.pointerId, [e.clientX, e.clientY]);
    const d = S.drag;
    if (!d) return;
    if (d.type === 'pinch') {
      const [a, b] = [...S.touches.values()]; if (!b) return;
      const nd = Math.hypot(a[0] - b[0], a[1] - b[1]); zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, nd / d.d); d.d = nd; return;
    }
    if (d.type === 'pan') {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 3) { d.moved = true; board.classList.add('is-panning'); }
      S.view = {...d.v, x: d.v.x + e.clientX - d.sx, y: d.v.y + e.clientY - d.sy};
      applyView();
      return;
    }

    const w = toWorld(e.clientX, e.clientY);
    if (d.type === 'mm-drag') {
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
      d.moved = true;
      if (S.mindmap?.mapStyle?.freePositioning) {
        const found = mmFind(d.id);
        if (found?.node) {
          found.node.freePos = [Math.round(d.freeBase[0] + w[0] - d.w[0]), Math.round(d.freeBase[1] + w[1] - d.w[1])];
          scheduleRender();
        }
        return;
      }
      // Tìm chủ đề đích để đổi cha hoặc đổi thứ tự
      mmClearDropHighlight();
      d.drop = null;
      const lay = S.mmLayout;
      if (lay) {
        for (const vn of lay.nodes) {
          if (vn.id === d.id || mmIsDescendant(d.id, vn.id)) continue;
          if (w[0] >= vn.x - 10 && w[0] <= vn.x + vn.w + 10 && w[1] >= vn.y - 8 && w[1] <= vn.y + vn.h + 8) {
            let mode = 'child';
            if (vn.id !== 'root') {
              const relY = (w[1] - vn.y) / Math.max(1, vn.h);
              if (relY < 0.24) mode = 'before';
              else if (relY > 0.76) mode = 'after';
            }
            d.drop = {targetId: vn.id, mode};
            const el = mmLayer.querySelector(`[data-mm-id="${vn.id}"]`);
            if (el) el.classList.add(mode === 'child' ? 'is-drop-child' : mode === 'before' ? 'is-drop-before' : 'is-drop-after');
            break;
          }
        }
      }
      return;
    }
    d.moved = true;

    if (d.type === 'erase') { eraseAt(w); return; }
    if (d.type === 'draw-pen') {
      const pt = [Math.round(w[0] * 10) / 10, Math.round(w[1] * 10) / 10];
      const last = d.raw.at(-1);
      if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) >= 1.5 / S.view.k) {
        d.raw.push(pt); d.it.pts = d.raw; scheduleRender();
      }
      return;
    }
    if (d.type === 'create-box' || d.type === 'box') { d.b = w; updateHandlesOnly(); return; }
    if (d.type === 'rotate') {
      let deg = d.baseRot + ((Math.atan2(w[1] - d.cy, w[0] - d.cx) - d.startAngle) * 180) / Math.PI;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      deg = ((Math.round(deg * 10) / 10 + 540) % 360) - 180;
      d.it.rot = Math.abs(deg) < 0.5 ? undefined : deg;
      scheduleRender();
      return;
    }

    const rawDx = w[0] - d.w[0], rawDy = w[1] - d.w[1];
    if (d.type === 'move') {
      let dx = rawDx, dy = rawDy;
      S.guides = [];
      if (!e.altKey && d.staticBoxes?.length && d.primaryIds?.size) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const id of d.primaryIds) {
          const b = d.base.get(id);
          if (!b || isLineLike(b) || b.t === 'pen' || b.t === 'frame') continue;
          const bh = b.h || 40;
          x0 = Math.min(x0, b.x + rawDx); y0 = Math.min(y0, b.y + rawDy);
          x1 = Math.max(x1, b.x + b.w + rawDx); y1 = Math.max(y1, b.y + bh + rawDy);
        }
        if (Number.isFinite(x0)) {
          const sg = Core.calcSmartGuides({x0, y0, x1, y1}, d.staticBoxes, 7 / S.view.k);
          dx += sg.dx; dy += sg.dy;
          S.guides = sg.guides;
        }
      }
      for (const [id, b] of d.base) {
        const it = byIdItem(id);
        if (!it) continue;
        it.x = Math.round(b.x + dx);
        it.y = Math.round(b.y + dy);
        if (b.pts) it.pts = b.pts.map(p => [Math.round(p[0] + dx), Math.round(p[1] + dy)]);
      }
    } else if (d.type === 'pt') {
      const i = Number(d.h[1]);
      const skipId = i === 1 ? d.it.from?.id : d.it.to?.id;
      const snapP = Core.snapAnchor(S.items, w, elH, 30 / S.view.k, skipId || '');
      S.snapPort = snapP;
      if (snapP) {
        d.it.pts[i] = [snapP.x, snapP.y];
        if (i === 0) d.it.from = {id: snapP.id, port: snapP.port};
        else d.it.to = {id: snapP.id, port: snapP.port};
      } else {
        if (i === 0) delete d.it.from; else delete d.it.to;
        const p = [Math.round(d.base.pts[i][0] + rawDx), Math.round(d.base.pts[i][1] + rawDy)];
        if (e.shiftKey) { const o = d.it.pts[1 - i]; if (Math.abs(p[0] - o[0]) > Math.abs(p[1] - o[1])) p[1] = o[1]; else p[0] = o[0]; }
        d.it.pts[i] = p;
      }
    } else if (d.type === 'resize') {
      const b = d.base, hk = d.h;
      let nx = b.x, ny = b.y, nw = b.w, nh = d.hgt;
      if (hk.includes('e')) nw = Math.max(30, Math.round(b.w + rawDx));
      if (hk.includes('w')) { nw = Math.max(30, Math.round(b.w - rawDx)); nx = b.x + b.w - nw; }
      if (hk.includes('s')) nh = Math.max(30, Math.round(d.hgt + rawDy));
      if (hk.includes('n')) { nh = Math.max(30, Math.round(d.hgt - rawDy)); ny = b.y + d.hgt - nh; }
      if (b.t === 'img' || (e.shiftKey && b.w && d.hgt)) {
        const ratio = d.hgt / b.w;
        nh = Math.max(20, Math.round(nw * ratio));
        if (hk.includes('n')) ny = b.y + d.hgt - nh;
      }
      d.it.x = nx; d.it.y = ny; d.it.w = nw;
      if (b.t !== 'text') d.it.h = nh;
    }
    scheduleRender();
  });

  function endDrag(e) {
    S.touches.delete(e.pointerId);
    const d = S.drag;
    if (!d || (d.type === 'pinch' && S.touches.size)) return;
    S.drag = null;
    S.snapPort = null;
    S.guides = [];
    board.classList.remove('is-panning');
    if (rafRender) { cancelAnimationFrame(rafRender); rafRender = 0; }

    if (d.type === 'pan') { if (d.clear && !d.moved && S.sel.size) { S.sel.clear(); render(); } return; }
    if (d.type === 'mm-drag') {
      mmClearDropHighlight();
      if (d.moved) {
        if (S.mindmap?.mapStyle?.freePositioning) {
          if (snap() !== d.before) { pushHist(d.before); save(); }
          render();
        } else if (d.drop) {
          mmReparentOrReorder(d.id, d.drop.targetId, d.drop.mode);
        }
      }
      return;
    }
    if (d.type === 'erase') { if (d.erased && snap() !== d.before) { pushHist(d.before); save(); } return render(); }
    if (d.type === 'draw-pen') {
      d.it.pts = Core.simplifyPts(d.raw, Math.max(0.8, 1.6 / S.view.k));
      if (d.it.pts.length < 2) S.items = S.items.filter(x => x !== d.it);
      else { pushHist(d.before); save(); }
      return render();
    }
    if (d.type === 'create-box') {
      const dist = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]);
      const defW = d.kind === 'frame' ? 760 : 180, defH = d.kind === 'frame' ? 500 : 120;
      const x = dist < 10 ? Math.round(d.a[0] - defW / 2) : Math.round(Math.min(d.a[0], d.b[0]));
      const y = dist < 10 ? Math.round(d.a[1] - defH / 2) : Math.round(Math.min(d.a[1], d.b[1]));
      const w = dist < 10 ? defW : Math.max(40, Math.round(Math.abs(d.b[0] - d.a[0])));
      const h = dist < 10 ? defH : Math.max(40, Math.round(Math.abs(d.b[1] - d.a[1])));
      if (d.kind === 'frame') {
        const n = frameList().length + 1;
        const fr = {id: 'fr-' + uid(), t: 'frame', title: 'Khung ' + n, x, y, w, h, color: '#ffffff', borderColor: '#cbd5e1', borderWidth: 2};
        S.items.unshift(fr); S.sel = new Set([fr.id]);
      } else {
        const sh = {id: 'sh-' + uid(), t: 'shape', shape: S.shapeKind, x, y, w, h, text: '', color: '#ffffff', borderColor: '#1e293b', borderWidth: 2};
        S.items.push(sh); S.sel = new Set([sh.id]);
      }
      setTool('select');
      pushHist(d.before); save(); render();
      return;
    }
    if (d.type === 'box') {
      if (Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) < 4) { if (!d.additive) S.sel.clear(); return render(); }
      const x0 = Math.min(d.a[0], d.b[0]), x1 = Math.max(d.a[0], d.b[0]), y0 = Math.min(d.a[1], d.b[1]), y1 = Math.max(d.a[1], d.b[1]);
      const hits = S.items.filter(it => {
        if (it.t === 'frame') return it.x >= x0 && it.x + it.w <= x1 && it.y >= y0 && it.y + it.h <= y1;
        const b = itemBounds(it);
        return b && b.x0 <= x1 && b.x1 >= x0 && b.y0 <= y1 && b.y1 >= y0;
      }).map(it => it.id);
      S.sel = d.additive ? new Set([...d.prev, ...hits]) : new Set(hits);
      return render();
    }
    if (d.fresh) {
      const g = Core.connectorGeom(d.it, byIdItem, elH);
      if (Math.hypot(g.p2[0] - g.p1[0], g.p2[1] - g.p1[1]) < 8 && !d.it.to) {
        S.items = S.items.filter(it => it !== d.it);
        return render();
      }
      setTool('select'); S.sel = new Set([d.it.id]);
    }
    if (d.moved && snap() !== d.before) { pushHist(d.before); save(); }
    render();
    updateGhost();
  }
  board.addEventListener('pointerup', endDrag);
  board.addEventListener('pointercancel', endDrag);

  board.addEventListener('dblclick', e => {
    if (S.mode === 'mindmap') {
      if (S.readOnly || !S.pid || S.editing || S.mmPitchIdx >= 0) return;
      const mmId = e.target.closest('[data-mm-id]')?.dataset.mmId;
      if (mmId) return mmEditTopic(mmId, true);
      const relId = e.target.closest('[data-mm-rel]')?.dataset.mmRel;
      if (relId) return mmEditSubLabel('rel', relId);
      const sumId = e.target.closest('[data-mm-sum]')?.dataset.mmSum;
      if (sumId) return mmEditSubLabel('sum', sumId);
      const bdId = e.target.closest('[data-mm-bd]')?.dataset.mmBd;
      if (bdId) return mmEditSubLabel('bd', bdId);
      return;
    }
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (id && byIdItem(id)?.t === 'img') return viewLargeImage(id); // cả chế độ chỉ xem cũng nhấp đúp xem ảnh lớn được
    if (S.readOnly || !S.pid || S.editing || S.presentIdx >= 0) return;
    const frameHead = e.target.closest('[data-frame-head]')?.dataset.frameHead;
    if (frameHead) return startEdit(frameHead, true, true);
    if (id) {
      const it = byIdItem(id);
      if (!it) return;
      if (isLineLike(it)) return editConnectorLabel(it);
      if (it.t === 'frame') return;
      return startEdit(id, false);
    }
    addAt('text', toWorld(e.clientX, e.clientY));
  });

  board.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey || !e.deltaX) zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
    else { S.view.x -= e.deltaX; S.view.y -= e.deltaY; applyView(); }
  }, {passive: false});

  // ---------- Phím tắt ----------
  document.addEventListener('keydown', e => {
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (ctrl && k === 'f') { e.preventDefault(); toggleSearch(true); return; }
    if (S.editing || e.target.closest?.('input,textarea,select,[contenteditable=true],dialog')) return;
    if (S.mode === 'mindmap') {
      if (S.mmPitchIdx >= 0) {
        if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); mmStepPitch(1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); mmStepPitch(-1); }
        else if (e.key === 'Escape') { e.preventDefault(); mmStopPitch(); }
        return;
      }
      if (e.shiftKey && (e.key === '!' || e.code === 'Digit1')) { e.preventDefault(); fit(); return; }
      if (e.key === 'Escape') {
        if (S.mmZen) { mmToggleZen(false); return; }
        if (S.mmRelFrom) { S.mmRelFrom = ''; render(); return; }
        closeFlyout(); closeCtx();
        if (S.searchOpen) toggleSearch(false);
        S.mmSubSel = null;
        render();
        return;
      }
      if (ctrl && k === '0') { e.preventDefault(); const r = board.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / S.view.k); return; }
      if (!ctrl && (e.key === '+' || e.key === '=')) { const r = board.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.25); return; }
      if (!ctrl && e.key === '-') { const r = board.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 0.8); return; }
      if (S.readOnly || !S.pid) return;

      if (ctrl && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
      if (ctrl && k === 'y') { e.preventDefault(); redo(); return; }
      if (ctrl && k === 'c') { e.preventDefault(); mmCopySubtree(false); return; }
      if (ctrl && k === 'x') { e.preventDefault(); mmCopySubtree(true); return; }
      if (ctrl && k === 'v') {
        const mark = Date.now();
        setTimeout(() => { if (pasteHandledAt < mark) mmPasteSubtree(); }, 40);
        return;
      }
      if (e.key === '/' || (ctrl && e.key === '/')) { e.preventDefault(); mmToggleFold(S.mmSel); return; }
      if (ctrl) return;
      if (e.key === 'Tab') { e.preventDefault(); mmAddSubtopic(S.mmSel, true); return; }
      if (e.key === 'Enter') { e.preventDefault(); mmAddSibling(S.mmSel, true); return; }
      if (e.key === 'F2' || e.code === 'Space') { e.preventDefault(); mmEditTopic(S.mmSel, true); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); mmDeleteSelection(); return; }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) { e.preventDefault(); mmNavigate(e.key); return; }
      if (e.key.length === 1 && !e.altKey) {
        e.preventDefault();
        mmEditTopic(S.mmSel, true, e.key);
      }
      return;
    }
    if (S.presentIdx >= 0) {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); stepPresentation(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); stepPresentation(-1); }
      else if (e.key === 'Escape') { e.preventDefault(); stopPresentation(); }
      return;
    }
    if (e.code === 'Space' && !S.space) { e.preventDefault(); S.space = true; board.classList.add('is-space'); return; }
    if (k === 'm' && !ctrl) { S.minimap = !S.minimap; render(); return; }
    if (e.shiftKey && (e.key === '!' || e.code === 'Digit1')) { e.preventDefault(); fit(); return; }
    if (e.key === 'Escape') { closeFlyout(); closeCtx(); closeCommentCard(); if (S.searchOpen) toggleSearch(false); S.barPop = null; S.sel.clear(); if (!S.readOnly) setTool('select'); else render(); return; }
    if (S.readOnly) return;

    if (ctrl && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (ctrl && k === 'y') { e.preventDefault(); redo(); }
    else if (ctrl && k === 'c') { if (S.sel.size) { e.preventDefault(); copySel(false); } }
    else if (ctrl && k === 'x') { if (S.sel.size) { e.preventDefault(); copySel(true); } }
    else if (ctrl && k === 'v') {
      const mark = Date.now();
      setTimeout(() => { if (pasteHandledAt < mark) pasteFromClip(S.ptr ? pointerWorld() : null); }, 40);
    }
    else if (ctrl && k === 'd') { e.preventDefault(); duplicate(); }
    else if (ctrl && k === 'a') { e.preventDefault(); S.sel = new Set(S.items.map(it => it.id)); render(); }
    else if (ctrl && k === 'g') {
      e.preventDefault();
      const list = [...S.sel].map(byIdItem).filter(it => it && !it.locked);
      if (e.shiftKey) change(() => list.forEach(it => { delete it.groupId; }));
      else if (list.length > 1) { const gid = 'grp-' + uid(); change(() => list.forEach(it => { it.groupId = gid; })); }
    }
    else if (ctrl && e.shiftKey && k === 'l') {
      e.preventDefault();
      const list = [...S.sel].map(byIdItem).filter(Boolean);
      if (list.length) change(() => { const lk = !list.every(i => i.locked); list.forEach(i => { i.locked = lk || undefined; }); });
    }
    else if (ctrl && (k === 'b' || k === 'i' || k === 'u')) {
      const prop = {b: 'bold', i: 'italic', u: 'underline'}[k];
      const list = [...S.sel].map(byIdItem).filter(it => it && !it.locked && ['note', 'text', 'shape'].includes(it.t));
      if (list.length) { e.preventDefault(); change(() => { const v = !list[0][prop]; list.forEach(it => { it[prop] = v || undefined; }); }); }
    }
    else if (ctrl && k === '0') { e.preventDefault(); const r = board.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / S.view.k); }
    else if (ctrl) return;
    else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && S.sel.size) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
      const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
      const moveIds = collectMoveSet(S.sel);
      if (moveIds.size) change(() => {
        for (const id of moveIds) {
          const it = byIdItem(id);
          if (!it) continue;
          it.x += dx; it.y += dy;
          if (it.pts) it.pts = it.pts.map(p => [p[0] + dx, p[1] + dy]);
        }
      });
    }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); }
    else if (e.key === 'Enter' && S.sel.size === 1) { e.preventDefault(); startEdit([...S.sel][0], false); }
    else if (k === 'i') { if (S.pid) { S.ptr = null; fileInput.click(); } else Shell.toast('Chọn dự án trước.'); }
    else if (e.key === '+' || e.key === '=') { const r = board.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.25); }
    else if (e.key === '-') { const r = board.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 0.8); }
    else {
      const map = {v: 'select', h: 'hand', n: 'note', s: 'shape', t: 'text', l: 'line', a: 'line', p: 'pen', f: 'frame', c: 'comment'};
      if (map[k]) setTool(map[k]);
    }
  });
  document.addEventListener('keyup', e => {
    if (e.code === 'Space' && S.space) { S.space = false; board.classList.remove('is-space'); }
  });
  window.addEventListener('blur', () => { S.space = false; board.classList.remove('is-space'); });

  toolsEl.addEventListener('click', e => {
    if (S.readOnly) return;
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tool) {
      const t = b.dataset.tool;
      setTool(t);
      if (t === 'shape' || t === 'pen') openFlyout(t, b);
      else closeFlyout();
    } else if (b.dataset.act === 'image') { closeFlyout(); S.pid ? (S.ptr = null, fileInput.click()) : Shell.toast('Chọn dự án trước.'); }
    else if (b.dataset.act === 'more') openFlyout('more', b);
    else if (b.dataset.act === 'undo') undo();
    else if (b.dataset.act === 'redo') redo();
  });

  zoomBar.addEventListener('click', e => {
    const act = e.target.closest('button')?.dataset.act, r = board.getBoundingClientRect();
    if (!act) return;
    if (act === 'fit') fit();
    else if (act === 'reset') zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / S.view.k);
    else if (act === 'minimap') { S.minimap = !S.minimap; render(); }
    else if (act === 'in' || act === 'out') zoomAt(r.left + r.width / 2, r.top + r.height / 2, act === 'in' ? 1.25 : 0.8);
  });

  document.addEventListener('click', e => {
    if (S.flyout && !flyout.hidden && !e.target.closest('#wb-flyout, #wb-tools, #wb-btn-tpl, #wb-btn-export, #wb-btn-share, #wb-board-picker, #mm-toolbar')) closeFlyout();
    if (!ctxMenu.hidden && !e.target.closest('#wb-ctx')) closeCtx();
  });

  new ResizeObserver(() => applyView()).observe(board);

  // =========================================================================
  // GĐ26.2: SƠ ĐỒ TƯ DUY KIỂU XMIND (Render, Toolbar, Format Panel, Phím tắt, Kéo thả, Markdown, .xmind)
  // =========================================================================
  function mmEnsure() {
    if (!S.mindmap || !S.mindmap.root) {
      S.mindmap = {
        root: {
          id: 'root',
          text: S.boardName || 'CHỦ ĐỀ TRUNG TÂM',
          children: [
            {id: 'tp-1', text: 'Nhánh chính 1', children: []},
            {id: 'tp-2', text: 'Nhánh chính 2', children: []},
            {id: 'tp-3', text: 'Nhánh chính 3', children: []}
          ]
        },
        relationships: [],
        summaries: [],
        boundaries: [],
        mapStyle: {layout: 'timeline', theme: 'islands', branchWidth: 2, coloredBranch: false, compact: false, equalWidth: false, freePositioning: false},
        pitch: {order: []}
      };
    }
    S.mindmap.relationships ||= [];
    S.mindmap.summaries ||= [];
    S.mindmap.boundaries ||= [];
    S.mindmap.mapStyle ||= {layout: 'timeline', theme: 'islands', branchWidth: 2, coloredBranch: false, compact: false, equalWidth: false, freePositioning: false};
    S.mindmap.pitch ||= {order: []};
    return S.mindmap;
  }

  function mmFind(id, node = S.mindmap?.root, parent = null, index = -1, path = []) {
    if (!node) return null;
    if (node.id === id) return {node, parent, index, path};
    const nextPath = [...path, node];
    for (let i = 0; i < (node.children || []).length; i++) {
      const hit = mmFind(id, node.children[i], node, i, nextPath);
      if (hit) return hit;
    }
    return null;
  }

  function mmUnfoldAncestors(id) {
    const f = mmFind(id);
    if (!f) return;
    for (const anc of f.path) {
      if (anc.collapsed) delete anc.collapsed;
    }
  }

  function mmIsDescendant(ancId, targetId) {
    const f = mmFind(targetId);
    return !!f?.path.some(n => n.id === ancId);
  }

  function mmCollectIds(node, out = new Set()) {
    if (!node) return out;
    out.add(node.id);
    for (const c of node.children || []) mmCollectIds(c, out);
    return out;
  }

  function mmPruneOrphans() {
    const mm = mmEnsure();
    const ids = mmCollectIds(mm.root);
    mm.relationships = (mm.relationships || []).filter(r => ids.has(r.from) && ids.has(r.to) && r.from !== r.to);
    mm.summaries = (mm.summaries || []).filter(s => {
      const p = mmFind(s.parentId)?.node;
      return p && (p.children?.length || 0) > 0;
    });
    mm.boundaries = (mm.boundaries || []).filter(b => ids.has(b.topicId));
    if (mm.pitch?.order) mm.pitch.order = mm.pitch.order.filter(id => ids.has(id));
  }

  function mmCloneWithNewIds(node) {
    const copy = JSON.parse(JSON.stringify(node));
    const reid = n => {
      n.id = 'tp-' + uid();
      for (const c of n.children || []) reid(c);
    };
    reid(copy);
    return copy;
  }

  function mmClearDropHighlight() {
    mmLayer.querySelectorAll('.is-drop-child,.is-drop-before,.is-drop-after').forEach(el => {
      el.classList.remove('is-drop-child', 'is-drop-before', 'is-drop-after');
    });
  }

  function mmAddSubtopic(parentId = S.mmSel || 'root', startEditNow = true) {
    if (S.readOnly) return null;
    mmEnsure();
    const f = mmFind(parentId) || mmFind('root');
    if (!f) return null;
    const newNode = {id: 'tp-' + uid(), text: 'Chủ đề con', children: []};
    change(() => {
      if (f.node.collapsed) delete f.node.collapsed;
      (f.node.children ||= []).push(newNode);
      S.mmSel = newNode.id;
      S.mmSubSel = null;
    });
    if (startEditNow) mmEditTopic(newNode.id, true);
    return newNode;
  }

  function mmAddSibling(id = S.mmSel || 'root', startEditNow = true) {
    if (S.readOnly) return null;
    mmEnsure();
    if (!id || id === 'root') return mmAddSubtopic('root', startEditNow);
    const f = mmFind(id);
    if (!f || !f.parent) return mmAddSubtopic('root', startEditNow);
    const newNode = {id: 'tp-' + uid(), text: 'Chủ đề mới', children: []};
    change(() => {
      f.parent.children.splice(f.index + 1, 0, newNode);
      S.mmSel = newNode.id;
      S.mmSubSel = null;
    });
    if (startEditNow) mmEditTopic(newNode.id, true);
    return newNode;
  }

  function mmDeleteSelection() {
    if (S.readOnly) return;
    const mm = mmEnsure();
    if (S.mmSubSel) {
      const {kind, id} = S.mmSubSel;
      change(() => {
        if (kind === 'rel') mm.relationships = mm.relationships.filter(r => r.id !== id);
        else if (kind === 'sum') mm.summaries = mm.summaries.filter(s => s.id !== id);
        else if (kind === 'bd') mm.boundaries = mm.boundaries.filter(b => b.id !== id);
        S.mmSubSel = null;
      });
      return;
    }
    if (!S.mmSel || S.mmSel === 'root') return Shell.toast('Không thể xoá chủ đề trung tâm.');
    const f = mmFind(S.mmSel);
    if (!f || !f.parent) return;
    change(() => {
      f.parent.children.splice(f.index, 1);
      const nextSel = f.parent.children[f.index] || f.parent.children[f.index - 1] || f.parent;
      S.mmSel = nextSel.id;
      mmPruneOrphans();
    });
  }

  function mmToggleFold(id = S.mmSel, viewOnly = false) {
    if (!id || id === 'root') return;
    const f = mmFind(id);
    if (!f?.node?.children?.length) return;
    if (viewOnly || S.readOnly) {
      if (f.node.collapsed) delete f.node.collapsed;
      else f.node.collapsed = true;
      render();
      return;
    }
    change(() => {
      if (f.node.collapsed) delete f.node.collapsed;
      else f.node.collapsed = true;
    });
  }

  function mmEditTopic(id = S.mmSel || 'root', selectAll = true, initialChar = null) {
    if (S.readOnly) return;
    mmUnfoldAncestors(id);
    S.mmSel = id;
    S.mmSubSel = null;
    render();
    const titleEl = mmLayer.querySelector(`[data-mm-id="${id}"] .mm-title`);
    const found = mmFind(id);
    if (!titleEl || !found) return;
    const before = snap();
    S.editing = {mmId: id, before};
    titleEl.contentEditable = 'true';
    if (initialChar !== null) titleEl.textContent = initialChar;
    titleEl.focus();
    const range = document.createRange();
    range.selectNodeContents(titleEl);
    if (!selectAll || initialChar !== null) range.collapse(false);
    getSelection().removeAllRanges();
    getSelection().addRange(range);

    let committed = false;
    const commit = () => {
      if (committed) return;
      committed = true;
      const ed = S.editing;
      S.editing = null;
      titleEl.contentEditable = 'false';
      const cur = mmFind(id)?.node;
      if (cur) {
        const val = titleEl.innerText.replace(/\r\n/g, '\n').replace(/\n$/, '');
        cur.text = val.trim() ? val : (id === 'root' ? 'CHỦ ĐỀ TRUNG TÂM' : 'Chủ đề');
      }
      if (ed && snap() !== ed.before) { pushHist(ed.before); save(); }
      render();
    };
    titleEl.addEventListener('blur', commit, {once: true});
    titleEl.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); titleEl.blur(); }
      else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); titleEl.blur(); }
      else if (e.key === 'Tab') { e.preventDefault(); commit(); mmAddSubtopic(id, true); }
    });
  }

  function mmCopySubtree(cut = false) {
    if (S.readOnly) return;
    const f = mmFind(S.mmSel);
    if (!f) return;
    try {
      localStorage.setItem(MM_CLIP_KEY, JSON.stringify({gdMindmapClip: 1, node: f.node}));
    } catch { /* bỏ qua */ }
    navigator.clipboard?.writeText('__GDMINDMAP__').catch(() => {});
    if (cut && f.node.id !== 'root') mmDeleteSelection();
    else Shell.toast('Đã sao chép nhánh chủ đề.');
  }

  function mmPasteSubtree() {
    if (S.readOnly) return false;
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(MM_CLIP_KEY) || 'null'); } catch { /* bỏ qua */ }
    if (!raw?.gdMindmapClip || !raw.node) return false;
    const target = mmFind(S.mmSel || 'root')?.node || mmEnsure().root;
    const clone = mmCloneWithNewIds(raw.node);
    change(() => {
      if (target.collapsed) delete target.collapsed;
      (target.children ||= []).push(clone);
      S.mmSel = clone.id;
      S.mmSubSel = null;
    });
    return true;
  }

  function mmPasteOutlineUnderSelected(text) {
    if (S.readOnly || !text.trim()) return;
    const parsed = Core.parseMarkdownOutline(text, uid, 'Nhánh dán');
    const target = mmFind(S.mmSel || 'root')?.node || mmEnsure().root;
    const toInsert = parsed.children?.length && parsed.text === 'Nhánh dán' ? parsed.children : [parsed];
    change(() => {
      if (target.collapsed) delete target.collapsed;
      for (const n of toInsert) {
        const clone = mmCloneWithNewIds(n);
        (target.children ||= []).push(clone);
        S.mmSel = clone.id;
      }
    });
    Shell.toast('Đã dán dàn ý vào chủ đề đang chọn.');
  }

  function mmToggleMarker(mkId) {
    if (S.readOnly) return;
    const node = mmFind(S.mmSel || 'root')?.node;
    if (!node) return;
    change(() => {
      if (mkId === '__clear__') { delete node.markers; return; }
      const mk = Core.MARKER_MAP.get(mkId);
      if (!mk) return;
      const cur = new Set(node.markers || []);
      if (cur.has(mkId)) {
        cur.delete(mkId);
      } else {
        // Mỗi nhóm ưu tiên / trạng thái chỉ giữ 1 đánh dấu gọn gàng như Xmind
        if (mk.group === 'prio' || mk.group === 'chk') {
          for (const id of [...cur]) {
            if (Core.MARKER_MAP.get(id)?.group === mk.group) cur.delete(id);
          }
        }
        cur.add(mkId);
      }
      if (cur.size) node.markers = [...cur].slice(0, 8);
      else delete node.markers;
    });
  }

  function mmStartRelationship() {
    if (S.readOnly) return;
    const fromId = S.mmSel || 'root';
    if (S.mmRelFrom) {
      S.mmRelFrom = '';
      render();
      return;
    }
    S.mmRelFrom = fromId;
    render();
    Shell.toast('Bấm vào chủ đề đích để tạo đường quan hệ (Esc để huỷ).');
  }

  function mmFinishRelationship(targetId) {
    const fromId = S.mmRelFrom;
    S.mmRelFrom = '';
    if (!fromId || !targetId || fromId === targetId) { render(); return; }
    const mm = mmEnsure();
    const rel = {id: 'rel-' + uid(), from: fromId, to: targetId, text: 'Quan hệ'};
    change(() => {
      mm.relationships.push(rel);
      S.mmSubSel = {kind: 'rel', id: rel.id};
    });
    Shell.toast('Đã tạo đường quan hệ (nhấp đúp nhãn để sửa chữ).');
  }

  function mmAddSummary() {
    if (S.readOnly) return;
    const mm = mmEnsure();
    const f = mmFind(S.mmSel || 'root');
    if (!f) return;
    let parentId, startIdx, endIdx;
    if (f.node.children?.length) {
      parentId = f.node.id;
      startIdx = 0;
      endIdx = f.node.children.length - 1;
    } else if (f.parent) {
      parentId = f.parent.id;
      startIdx = 0;
      endIdx = f.parent.children.length - 1;
    } else {
      return Shell.toast('Hãy chọn chủ đề có nhánh con để tạo tóm tắt.');
    }
    const sum = {id: 'sum-' + uid(), parentId, startIdx, endIdx, text: 'Tóm tắt'};
    change(() => {
      mm.summaries.push(sum);
      S.mmSubSel = {kind: 'sum', id: sum.id};
    });
    Shell.toast('Đã thêm ngoặc tóm tắt (nhấp đúp để sửa nội dung).');
  }

  function mmToggleBoundary() {
    if (S.readOnly) return;
    const mm = mmEnsure();
    const topicId = S.mmSel || 'root';
    const existing = mm.boundaries.find(b => b.topicId === topicId);
    if (existing) {
      change(() => {
        mm.boundaries = mm.boundaries.filter(b => b.id !== existing.id);
        S.mmSubSel = null;
      });
      Shell.toast('Đã bỏ khung bao nhánh.');
      return;
    }
    const bd = {id: 'bd-' + uid(), topicId, text: 'Khối nhóm'};
    change(() => {
      mm.boundaries.push(bd);
      S.mmSubSel = {kind: 'bd', id: bd.id};
    });
    Shell.toast('Đã thêm khung bao nhánh (nhấp đúp tiêu đề để sửa).');
  }

  async function mmEditSubLabel(kind, id) {
    if (S.readOnly) return;
    const mm = mmEnsure();
    const list = kind === 'rel' ? mm.relationships : kind === 'sum' ? mm.summaries : mm.boundaries;
    const item = list.find(x => x.id === id);
    if (!item) return;
    const title = kind === 'rel' ? 'Nhãn đường quan hệ:' : kind === 'sum' ? 'Nội dung tóm tắt (Summary):' : 'Tiêu đề khung bao (Boundary):';
    const val = await Shell.prompt(title, item.text || '', {placeholder: 'Nhập nội dung…', okText: 'Lưu'});
    if (val === null) return;
    change(() => { item.text = val.trim(); });
  }

  function mmNavigate(key) {
    const lay = S.mmLayout;
    if (!lay || !lay.nodes.length) return;
    const cur = lay.nodeMap.get(S.mmSel) || lay.nodes[0];
    if (!cur) return;
    const dir = {ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1]}[key];
    if (!dir) return;
    let best = null, bestScore = Infinity;
    for (const n of lay.nodes) {
      if (n.id === cur.id) continue;
      const dx = n.cx - cur.cx, dy = n.cy - cur.cy;
      const along = dx * dir[0] + dy * dir[1];
      if (along <= 8) continue;
      const perp = Math.abs(dx * dir[1] - dy * dir[0]);
      const score = along + perp * 2.4;
      if (score < bestScore) { bestScore = score; best = n; }
    }
    if (best) {
      S.mmSel = best.id;
      S.mmSubSel = null;
      render();
    }
  }

  function mmReparentOrReorder(dragId, targetId, mode) {
    if (S.readOnly || dragId === 'root' || dragId === targetId || mmIsDescendant(dragId, targetId)) return;
    const src = mmFind(dragId), dst = mmFind(targetId);
    if (!src?.parent || !dst) return;
    if ((mode === 'before' || mode === 'after') && !dst.parent) mode = 'child';
    change(() => {
      const [moved] = src.parent.children.splice(src.index, 1);
      delete moved.freePos;
      if (mode === 'child') {
        if (dst.node.collapsed) delete dst.node.collapsed;
        (dst.node.children ||= []).push(moved);
      } else {
        const freshDst = mmFind(targetId);
        const insIdx = freshDst.index + (mode === 'after' ? 1 : 0);
        freshDst.parent.children.splice(insIdx, 0, moved);
      }
      S.mmSel = moved.id;
    });
  }

  function mmViewNoteReadOnly(nodeId) {
    const node = mmFind(nodeId)?.node;
    if (!node?.note) return;
    const dlg = $('wb-new-dlg');
    dlg.classList.remove('mm-md-dlg');
    Shell.dialog(dlg,
      `<h2>Ghi chú · ${esc(node.text || 'Chủ đề')}</h2>` +
      `<p style="white-space:pre-wrap;line-height:1.5;margin:0 0 14px">${esc(node.note)}</p>` +
      `<div class="wb-new-actions"><button type="button" class="gd-ask-btn is-primary" data-close-note="1">Đóng</button></div>`
    );
    dlg.querySelector('[data-close-note]')?.addEventListener('click', () => dlg.close());
  }

  async function mmHandleBadgeClick(kind, nodeId) {
    S.mmSel = nodeId;
    if (kind === 'note') return handleMindmapInsertAction('ins-note');
    if (kind === 'task') return handleMindmapInsertAction('ins-task');
  }

  async function handleMindmapInsertAction(act) {
    if (S.readOnly) return;
    const mm = mmEnsure();
    const node = mmFind(S.mmSel || 'root')?.node || mm.root;
    if (act === 'ins-image') {
      fileInput.click();
      return;
    }
    if (act === 'ins-note') {
      const val = await Shell.prompt('Ghi chú chi tiết cho chủ đề:', node.note || '', {placeholder: 'Nhập ghi chú (để trống để xoá ghi chú)…', okText: 'Lưu ghi chú'});
      if (val === null) return;
      change(() => { if (val.trim()) node.note = val.trim(); else delete node.note; });
      return;
    }
    if (act === 'ins-label') {
      const val = await Shell.prompt('Nhãn cho chủ đề (ngăn cách bằng dấu phẩy):', (node.labels || []).join(', '), {placeholder: 'Ví dụ: Quan trọng, Cần duyệt…', okText: 'Lưu nhãn'});
      if (val === null) return;
      const arr = val.split(',').map(x => x.trim()).filter(Boolean).slice(0, 8);
      change(() => { if (arr.length) node.labels = arr; else delete node.labels; });
      return;
    }
    if (act === 'ins-link') {
      const val = await Shell.prompt('Liên kết (URL https://… hoặc đường dẫn nội bộ /…):', node.href || '', {placeholder: 'https://… (để trống để gỡ liên kết)', okText: 'Lưu liên kết'});
      if (val === null) return;
      const v = val.trim();
      if (v && !/^(https?:\/\/|\/)/i.test(v)) return Shell.toast('Liên kết cần bắt đầu bằng https:// hoặc /');
      change(() => { if (v) node.href = v; else delete node.href; });
      return;
    }
    if (act === 'ins-task') {
      await openTaskLinkDialog(node);
      return;
    }
    if (act === 'sample-process') {
      const ok = await Shell.ask({
        title: 'Nạp mẫu QT Thiết kế – Thi công',
        message: 'Thay toàn bộ nội dung sơ đồ hiện tại bằng mẫu quy trình "QT THIẾT KẾ – THI CÔNG" (kiểu Timeline Xmind)? Bạn vẫn có thể Hoàn tác (Ctrl+Z).',
        okText: 'Nạp mẫu'
      });
      if (!ok) return;
      change(() => {
        S.mindmap = Core.buildProcessSampleMindmap(uid);
        S.mmSel = 'root';
        S.mmSubSel = null;
      });
      fit();
      Shell.toast('Đã nạp mẫu QT Thiết kế – Thi công.');
      return;
    }
    if (act === 'md-outline') {
      openMarkdownOutlineDialog();
      return;
    }
    if (act === 'import-xmind') {
      xmindInput.click();
    }
  }

  async function openTaskLinkDialog(node) {
    let tasks = [];
    try {
      const sched = await Shell.api('/api/schedule');
      const all = Array.isArray(sched?.tasks) ? sched.tasks : (Array.isArray(sched?.items) ? sched.items : []);
      tasks = all.filter(t => !S.pid || !t.projectId || t.projectId === S.pid).slice(0, 60);
      S.mmTasks = tasks;
    } catch { tasks = S.mmTasks || []; }
    const dlg = $('wb-new-dlg');
    dlg.classList.remove('mm-md-dlg');
    Shell.dialog(dlg,
      `<h2>Gắn công việc từ Lịch dự án</h2>` +
      `<p style="margin:0 0 10px;font-size:12.5px;color:var(--wb-muted)">Chủ đề: <b>${esc(node.text)}</b></p>` +
      `<div style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;margin-bottom:12px">` +
      (tasks.length ? tasks.map(t => `<button type="button" class="wb-frame-item${node.taskId === t.id ? ' is-on' : ''}" data-pick-task="${esc(t.id)}"><span>${esc(t.title || t.name || t.id)}</span></button>`).join('')
        : `<p style="font-size:13px;color:var(--wb-muted);margin:6px 0">Chưa có công việc nào trong Lịch của dự án này.</p>`) +
      `</div>` +
      `<div class="wb-new-actions">` +
      (node.taskId ? `<button type="button" class="gd-ask-btn" data-pick-task="__clear__">Gỡ gắn việc</button>` : '') +
      `<button type="button" class="gd-ask-btn" data-task-cancel="1">Đóng</button>` +
      `</div>`
    );
    dlg.querySelector('[data-task-cancel]')?.addEventListener('click', () => dlg.close());
    dlg.querySelectorAll('[data-pick-task]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tid = btn.dataset.pickTask;
        dlg.close();
        change(() => { if (tid === '__clear__') delete node.taskId; else node.taskId = tid; });
        Shell.toast(tid === '__clear__' ? 'Đã gỡ liên kết công việc.' : 'Đã gắn công việc Lịch vào chủ đề.');
      });
    });
  }

  function applyMarkdownOutline(mdText) {
    if (S.readOnly) return false;
    const mm = mmEnsure();
    const root = Core.parseMarkdownOutline(mdText, uid, S.boardName || 'CHỦ ĐỀ TRUNG TÂM');
    change(() => {
      mm.root = root;
      mmPruneOrphans();
      S.mmSel = 'root';
      S.mmSubSel = null;
    });
    fit();
    return true;
  }

  function openMarkdownOutlineDialog() {
    if (S.readOnly) return;
    const mm = mmEnsure();
    const curMd = Core.toMarkdownOutline(mm.root);
    const dlg = $('wb-new-dlg');
    dlg.classList.add('mm-md-dlg');
    Shell.dialog(dlg,
      `<h2>Dàn ý Markdown (Nhập / Xuất sơ đồ)</h2>` +
      `<p>Mỗi cấp thụt đầu dòng 2 dấu cách (hoặc dùng <code>#</code>, <code>-</code>). Sửa hoặc dán văn bản bên dưới rồi bấm <b>Áp dụng vào sơ đồ</b>.</p>` +
      `<textarea id="mm-md-text" aria-label="Nội dung dàn ý Markdown">${esc(curMd)}</textarea>` +
      `<div class="wb-new-actions" style="justify-content:space-between;flex-wrap:wrap">` +
      `<div style="display:flex;gap:6px">` +
      `<button type="button" class="gd-ask-btn" data-md="copy">Sao chép</button>` +
      `<button type="button" class="gd-ask-btn" data-md="download">Tải .md</button>` +
      `</div><div style="display:flex;gap:6px">` +
      `<button type="button" class="gd-ask-btn" data-md="cancel">Huỷ</button>` +
      `<button type="button" class="gd-ask-btn is-primary" id="mm-md-apply" data-md="apply">Áp dụng vào sơ đồ</button>` +
      `</div></div>`
    );
    const ta = $('mm-md-text');
    dlg.querySelector('[data-md="cancel"]')?.addEventListener('click', () => { dlg.classList.remove('mm-md-dlg'); dlg.close(); });
    dlg.querySelector('[data-md="copy"]')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(ta.value); Shell.toast('Đã sao chép dàn ý Markdown.'); }
      catch { Shell.toast('Không sao chép được tự động, hãy chọn và nhấn Ctrl+C.'); }
    });
    dlg.querySelector('[data-md="download"]')?.addEventListener('click', () => {
      const blob = new Blob([ta.value], {type: 'text/markdown;charset=utf-8'});
      triggerDownload((S.boardName || 'so-do-tu-duy') + '.md', blob);
      Shell.toast('Đã tải tệp Markdown (.md).');
    });
    dlg.querySelector('[data-md="apply"]')?.addEventListener('click', () => {
      const val = ta.value;
      dlg.classList.remove('mm-md-dlg');
      dlg.close();
      applyMarkdownOutline(val);
      Shell.toast('Đã cập nhật cây sơ đồ từ dàn ý Markdown.');
    });
    setTimeout(() => { ta.focus(); }, 20);
  }

  xmindInput.addEventListener('change', async () => {
    const file = xmindInput.files?.[0];
    xmindInput.value = '';
    if (!file || S.readOnly) return;
    try {
      if (/\.xmind$/i.test(file.name)) {
        const buf = await file.arrayBuffer();
        const parsed = await Core.parseXmindBuffer(buf, uid);
        change(() => {
          S.mindmap = parsed;
          S.mmSel = 'root';
          S.mmSubSel = null;
        });
        fit();
        Shell.toast('Đã nhập sơ đồ từ tệp .xmind.');
      } else {
        const text = await file.text();
        applyMarkdownOutline(text);
        Shell.toast('Đã nhập dàn ý từ tệp văn bản.');
      }
    } catch (err) {
      Shell.toast('Không đọc được tệp: ' + err.message);
    }
  });

  // ---------- Chế độ Pitch (Trình chiếu từng nhánh) & ZEN ----------
  function mmPitchOrderList() {
    const mm = mmEnsure();
    const dfs = [];
    const walk = n => {
      if (!n) return;
      dfs.push(n.id);
      for (const c of n.children || []) walk(c);
    };
    walk(mm.root);
    const valid = new Set(dfs);
    const saved = (mm.pitch?.order || []).filter(id => valid.has(id));
    const seen = new Set(saved);
    return [...saved, ...dfs.filter(id => !seen.has(id))];
  }

  function mmFocusTopicForPitch(id) {
    mmUnfoldAncestors(id);
    S.mmSel = id;
    S.mmLayout = Core.computeMindmapLayout(S.mindmap);
    const vn = S.mmLayout.nodeMap.get(id);
    if (!vn) { render(); return; }
    const r = board.getBoundingClientRect();
    // Zoom thoải mái quanh chủ đề và nhánh con trực tiếp của nó
    let x0 = vn.x, y0 = vn.y, x1 = vn.x + vn.w, y1 = vn.y + vn.h;
    for (const c of vn.children || []) {
      x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y);
      x1 = Math.max(x1, c.x + c.w); y1 = Math.max(y1, c.y + c.h);
    }
    const pad = 110;
    const k = Math.min(1.5, Math.max(0.45, Math.min((r.width - pad * 2) / Math.max(180, x1 - x0), (r.height - pad * 2) / Math.max(120, y1 - y0))));
    S.view = {k, x: r.width / 2 - ((x0 + x1) / 2) * k, y: r.height / 2 - ((y0 + y1) / 2) * k};
    render();
  }

  function mmStartPitch(idx = 0) {
    const order = mmPitchOrderList();
    if (!order.length) return;
    S.mmZen = false;
    S.mmPitchIdx = Math.max(0, Math.min(order.length - 1, idx));
    closeFlyout(); closeCtx();
    document.body.classList.add('is-presenting');
    mmFocusTopicForPitch(order[S.mmPitchIdx]);
  }
  function mmStepPitch(delta) {
    const order = mmPitchOrderList();
    if (!order.length || S.mmPitchIdx < 0) return mmStopPitch();
    S.mmPitchIdx = Math.max(0, Math.min(order.length - 1, S.mmPitchIdx + delta));
    mmFocusTopicForPitch(order[S.mmPitchIdx]);
  }
  function mmStopPitch() {
    if (S.mmPitchIdx < 0) return;
    S.mmPitchIdx = -1;
    document.body.classList.remove('is-presenting');
    render();
  }

  function mmToggleZen(force) {
    S.mmZen = typeof force === 'boolean' ? force : !S.mmZen;
    closeFlyout(); closeCtx();
    render();
  }
  mmZenExit.addEventListener('click', () => mmToggleZen(false));

  // ---------- Render Thanh công cụ trên (#mm-toolbar) ----------
  function renderMindmapToolbar() {
    if (S.readOnly || S.mmZen || S.mmPitchIdx >= 0) {
      mmToolbar.hidden = true;
      return;
    }
    mmToolbar.hidden = false;
    const mm = mmEnsure();
    const hasBd = (mm.boundaries || []).some(b => b.topicId === S.mmSel);
    mmToolbar.innerHTML =
      `<div class="mm-tb-group">` +
      `<button type="button" class="mm-tb-btn" data-mm-tb="topic" title="Thêm chủ đề ngang hàng (Enter)" aria-label="Thêm chủ đề ngang hàng">${ICONS.topic}<span class="mm-tb-txt">Chủ đề</span></button>` +
      `<button type="button" class="mm-tb-btn" data-mm-tb="subtopic" title="Thêm chủ đề con (Tab)" aria-label="Thêm chủ đề con">${ICONS.subtopic}<span class="mm-tb-txt">Nhánh con</span></button>` +
      `<button type="button" class="mm-tb-btn${S.mmRelFrom ? ' is-on' : ''}" data-mm-tb="rel" title="Nối đường quan hệ giữa 2 chủ đề" aria-label="Đường quan hệ">${ICONS.rel}<span class="mm-tb-txt">Quan hệ</span></button>` +
      `<button type="button" class="mm-tb-btn" data-mm-tb="summary" title="Thêm ngoặc tóm tắt (Summary)" aria-label="Tóm tắt">${ICONS.summary}<span class="mm-tb-txt">Tóm tắt</span></button>` +
      `<button type="button" class="mm-tb-btn${hasBd ? ' is-on' : ''}" data-mm-tb="boundary" title="Bật / tắt khung bao nhánh (Boundary)" aria-label="Khung bao">${ICONS.boundary}<span class="mm-tb-txt">Khung bao</span></button>` +
      `<button type="button" class="mm-tb-btn${S.flyout === 'mm-insert' ? ' is-on' : ''}" data-mm-tb="insert" title="Chèn ảnh, ghi chú, nhãn, link, Markdown, .xmind" aria-label="Chèn">${ICONS.plus}<span class="mm-tb-txt">Chèn</span>${ICONS.caret}</button>` +
      `<span class="mm-tb-sep" aria-hidden="true"></span>` +
      `<button type="button" class="mm-tb-btn" data-mm-tb="undo" ${S.hist.length ? '' : 'disabled'} title="Hoàn tác (Ctrl+Z)" aria-label="Hoàn tác">${ICONS.undo}</button>` +
      `<button type="button" class="mm-tb-btn" data-mm-tb="redo" ${S.fut.length ? '' : 'disabled'} title="Làm lại (Ctrl+Y)" aria-label="Làm lại">${ICONS.redo}</button>` +
      `</div>` +
      `<div class="mm-tb-group">` +
      `<button type="button" class="mm-tb-btn${S.mmZen ? ' is-on' : ''}" data-mm-tb="zen" title="Chế độ tập trung ZEN (ẩn thanh công cụ)" aria-label="Chế độ ZEN">${ICONS.zen}<span class="mm-tb-txt">Tập trung</span></button>` +
      `<button type="button" class="mm-tb-btn" data-mm-tb="pitch" title="Trình chiếu từng nhánh (Pitch)" aria-label="Trình chiếu Pitch">${ICONS.play}<span class="mm-tb-txt">Trình chiếu</span></button>` +
      `<button type="button" class="mm-tb-btn${S.flyout === 'mm-markers' ? ' is-on' : ''}" data-mm-tb="marker" title="Đánh dấu chủ đề (Marker)" aria-label="Đánh dấu Marker">${ICONS.marker}<span class="mm-tb-txt">Đánh dấu</span></button>` +
      `<button type="button" class="mm-tb-btn${S.mmFormatOpen ? ' is-on' : ''}" data-mm-tb="format" title="Mở / đóng bảng Định dạng (Style / Pitch / Map)" aria-label="Bảng Format">${ICONS.format}<span class="mm-tb-txt">Định dạng</span></button>` +
      `</div>`;
  }

  mmToolbar.addEventListener('pointerdown', e => e.stopPropagation());
  mmToolbar.addEventListener('click', e => {
    const btn = e.target.closest('[data-mm-tb]');
    if (!btn) return;
    const act = btn.dataset.mmTb;
    if (act === 'topic') mmAddSibling(S.mmSel, true);
    else if (act === 'subtopic') mmAddSubtopic(S.mmSel, true);
    else if (act === 'rel') mmStartRelationship();
    else if (act === 'summary') mmAddSummary();
    else if (act === 'boundary') mmToggleBoundary();
    else if (act === 'insert') openFlyout('mm-insert', btn);
    else if (act === 'marker') openFlyout('mm-markers', btn);
    else if (act === 'undo') undo();
    else if (act === 'redo') redo();
    else if (act === 'zen') mmToggleZen(true);
    else if (act === 'pitch') mmStartPitch(0);
    else if (act === 'format') { S.mmFormatOpen = !S.mmFormatOpen; render(); }
  });

  // ---------- Render Thanh phải Format (3 tab: Style / Pitch / Map) ----------
  const MM_SWATCHES = ['#d4845a', '#e6dac6', '#efe6d5', '#b91c1c', '#f59e0b', '#16a34a', '#2563eb', '#7c3aed', '#0f172a', '#ffffff'];
  const MM_BG_SWATCHES = ['#4b5143', '#171c28', '#2e3440', '#f6f2ec', '#f8fafc', '#f0f9ff', '#fdf4f6', '#ffffff'];

  function renderMindmapPanel() {
    if (S.readOnly || !S.mmFormatOpen || S.mmZen || S.mmPitchIdx >= 0) {
      mmPanel.hidden = true;
      return;
    }
    mmPanel.hidden = false;
    const mm = mmEnsure();
    const ms = mm.mapStyle;
    const theme = Core.MM_THEMES[ms.theme] || Core.MM_THEMES.islands;
    const tabsHtml =
      `<div class="mm-tabs" role="tablist">` +
      [['style', 'Kiểu'], ['pitch', 'Trình chiếu'], ['map', 'Sơ đồ']].map(([id, lb]) =>
        `<button type="button" role="tab" aria-selected="${S.mmTab === id}" class="mm-tab${S.mmTab === id ? ' is-on' : ''}" data-mm-tab="${id}">${lb}</button>`
      ).join('') +
      `</div>`;

    let bodyHtml = '';
    if (S.mmTab === 'map') {
      bodyHtml =
        `<div class="mm-sec"><div class="mm-sec-title">Cấu trúc (Structure)</div>` +
        `<div class="mm-layout-grid">` +
        Core.MM_LAYOUT_LIST.map(([id, lb]) =>
          `<button type="button" class="mm-layout-card${ms.layout === id ? ' is-on' : ''}" data-mm-layout="${id}">${esc(lb)}</button>`
        ).join('') +
        `</div></div>` +

        `<div class="mm-sec"><div class="mm-sec-title">Color Theme (${Object.keys(Core.MM_THEMES).length} bộ màu)</div>` +
        `<div class="mm-theme-grid">` +
        Object.values(Core.MM_THEMES).map(th =>
          `<button type="button" class="mm-theme-card${ms.theme === th.id ? ' is-on' : ''}" data-mm-theme="${th.id}" title="${esc(th.name)}">` +
          `<div class="mm-theme-preview" style="background:${th.bg}">` +
          `<span style="width:26px;background:${th.root.fill}"></span>` +
          `<span style="width:18px;background:${th.lv1.fill}"></span>` +
          `<span style="width:14px;background:${th.line}"></span>` +
          `</div><span class="mm-theme-name">${esc(th.name)}</span></button>`
        ).join('') +
        `</div></div>` +

        `<div class="mm-sec"><div class="mm-sec-title">Màu nền tuỳ chỉnh</div>` +
        `<div class="mm-swatches">` +
        `<button type="button" class="mm-sw is-none${!ms.bgColor ? ' is-on' : ''}" data-mm-bg="" title="Theo Color Theme"></button>` +
        MM_BG_SWATCHES.map(c => `<button type="button" class="mm-sw${(ms.bgColor || '').toLowerCase() === c ? ' is-on' : ''}" style="background:${c}" data-mm-bg="${c}" title="Màu nền ${c}"></button>`).join('') +
        `</div></div>` +

        `<div class="mm-sec"><div class="mm-sec-title">Font & Đường nhánh chung</div>` +
        `<div class="mm-row"><span style="font-size:12.5px">Font chữ</span>` +
        `<select class="mm-select" data-mm-map-font aria-label="Font chung">` +
        [['Roboto', 'Roboto (Hiện đại)'], ['Serif', 'Serif (Cổ điển)'], ['Mono', 'Mono (Kỹ thuật)']].map(([v, lb]) =>
          `<option value="${v}" ${(ms.fontFamily || 'Roboto') === v ? 'selected' : ''}>${lb}</option>`
        ).join('') + `</select></div>` +
        `<div class="mm-row"><span style="font-size:12.5px">Độ dày nhánh</span><div class="mm-seg" style="width:150px">` +
        [1, 2, 3, 4].map(w => `<button type="button" class="${(ms.branchWidth || 2) === w ? 'is-on' : ''}" data-mm-map-bw="${w}">${w}px</button>`).join('') +
        `</div></div></div>` +

        `<div class="mm-sec"><div class="mm-sec-title">Tuỳ chọn sơ đồ</div>` +
        `<label class="mm-toggle"><span>Colored Branch (Nhánh đa sắc)</span><input type="checkbox" data-mm-opt="coloredBranch" ${ms.coloredBranch ? 'checked' : ''}></label>` +
        `<label class="mm-toggle"><span>Compact Map (Sơ đồ gọn)</span><input type="checkbox" data-mm-opt="compact" ${ms.compact ? 'checked' : ''}></label>` +
        `<label class="mm-toggle"><span>Căn đều chiều rộng chủ đề</span><input type="checkbox" data-mm-opt="equalWidth" ${ms.equalWidth ? 'checked' : ''}></label>` +
        `<label class="mm-toggle"><span>Branch Free-Positioning</span><input type="checkbox" data-mm-opt="freePositioning" ${ms.freePositioning ? 'checked' : ''}></label>` +
        (ms.freePositioning ? `<button type="button" class="mm-mini-btn" data-mm-reset-pos="1">Đặt lại vị trí nhánh tự do</button>` : '') +
        `</div>`;
    } else if (S.mmTab === 'pitch') {
      const order = mmPitchOrderList();
      bodyHtml =
        `<div class="mm-sec">` +
        `<button type="button" class="wb-top-btn is-accent" style="width:100%;justify-content:center;height:36px" data-mm-pitch-start="0">${ICONS.play} Bắt đầu trình chiếu Pitch</button>` +
        `<p style="margin:2px 0 0;font-size:11.5px;color:var(--wb-muted)">Dùng phím <b>← / →</b> để chuyển chủ đề, <b>Esc</b> để thoát. Sắp xếp thứ tự trình chiếu bên dưới:</p>` +
        `</div>` +
        `<div class="mm-sec"><div class="mm-row"><div class="mm-sec-title">Thứ tự trình chiếu (${order.length})</div>` +
        `<button type="button" class="mm-mini-btn" style="height:24px;font-size:11px" data-mm-pitch-reset="1">Mặc định</button></div>` +
        `<div class="mm-pitch-list">` +
        order.slice(0, 80).map((id, idx) => {
          const n = mmFind(id)?.node;
          return `<div class="mm-pitch-item${S.mmSel === id ? ' is-on' : ''}" data-mm-pitch-jump="${esc(id)}">` +
            `<span class="mm-pitch-num">${idx + 1}</span>` +
            `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc((n?.text || 'Chủ đề').replace(/\s+/g, ' '))}</span>` +
            `<button type="button" class="mm-mini-btn" style="height:22px;padding:0 5px" data-mm-pitch-move="${idx}:-1" ${idx === 0 ? 'disabled' : ''} title="Lên trên">↑</button>` +
            `<button type="button" class="mm-mini-btn" style="height:22px;padding:0 5px" data-mm-pitch-move="${idx}:1" ${idx === order.length - 1 ? 'disabled' : ''} title="Xuống dưới">↓</button>` +
            `</div>`;
        }).join('') +
        `</div></div>`;
    } else {
      // Tab STYLE
      if (S.mmSubSel) {
        const {kind, id} = S.mmSubSel;
        const list = kind === 'rel' ? mm.relationships : kind === 'sum' ? mm.summaries : mm.boundaries;
        const sub = list.find(x => x.id === id);
        const kindLabel = kind === 'rel' ? 'Đường quan hệ (Relationship)' : kind === 'sum' ? 'Ngoặc tóm tắt (Summary)' : 'Khung bao nhánh (Boundary)';
        bodyHtml =
          `<div class="mm-sec"><div class="mm-sec-title">${kindLabel}</div>` +
          `<div style="font-size:13px;font-weight:600">${esc(sub?.text || '(Chưa đặt nhãn)')}</div>` +
          `<button type="button" class="mm-mini-btn" data-mm-sub-edit="${kind}:${esc(id)}">Sửa nhãn chữ…</button>` +
          (kind === 'rel' ? `<div class="mm-sec-title" style="margin-top:6px">Màu đường quan hệ</div><div class="mm-swatches">` +
            MM_SWATCHES.map(c => `<button type="button" class="mm-sw${(sub?.color || '').toLowerCase() === c ? ' is-on' : ''}" style="background:${c}" data-mm-rel-color="${c}"></button>`).join('') + `</div>` : '') +
          `<button type="button" class="mm-mini-btn" style="color:var(--wb-accent);border-color:rgba(220,38,38,0.35);margin-top:6px" data-mm-sub-del="1">${ICONS.del} Xoá phần tử này</button>` +
          `</div>`;
      } else {
        const found = mmFind(S.mmSel || 'root') || mmFind('root');
        const node = found.node;
        const st = node.style || {};
        const layNode = S.mmLayout?.nodeMap?.get(node.id);
        const curShape = st.shape || layNode?.shape || 'round';
        const curFont = st.fontFamily || ms.fontFamily || 'Roboto';
        const curSize = st.fontSize || layNode?.fontSize || 13;
        const curBold = typeof st.bold === 'boolean' ? st.bold : !!layNode?.bold;
        const curItalic = !!st.italic;
        const curBShape = st.branchShape || 'curve';
        const curBW = st.branchWidth || ms.branchWidth || 2;

        bodyHtml =
          `<div class="mm-sec"><div class="mm-sec-title">Chủ đề đang chọn</div>` +
          `<div style="font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc((node.text || '').replace(/\s+/g, ' '))}</div></div>` +

          `<div class="mm-sec"><div class="mm-sec-title">Hình dạng (Shape)</div>` +
          `<div class="mm-seg">` +
          [['round', 'Bo góc'], ['rect', 'Vuông'], ['pill', 'Viên'], ['underline', 'Gạch'], ['none', 'Trống']].map(([sh, lb]) =>
            `<button type="button" class="${curShape === sh ? 'is-on' : ''}" data-mm-st-shape="${sh}">${lb}</button>`
          ).join('') + `</div></div>` +

          `<div class="mm-sec"><div class="mm-sec-title">Màu nền (Fill)</div>` +
          `<div class="mm-swatches">` +
          `<button type="button" class="mm-sw is-none${st.fill === 'transparent' ? ' is-on' : ''}" data-mm-st-fill="transparent" title="Không màu nền"></button>` +
          MM_SWATCHES.map(c => `<button type="button" class="mm-sw${(st.fill || '').toLowerCase() === c ? ' is-on' : ''}" style="background:${c}" data-mm-st-fill="${c}" title="Màu nền ${c}"></button>`).join('') +
          `</div></div>` +

          `<div class="mm-sec"><div class="mm-sec-title">Viền (Border)</div>` +
          `<div class="mm-swatches">` +
          `<button type="button" class="mm-sw is-none${!st.borderColor || st.borderColor === 'transparent' ? ' is-on' : ''}" data-mm-st-bcolor="transparent" title="Không viền"></button>` +
          MM_SWATCHES.slice(0, 9).map(c => `<button type="button" class="mm-sw${(st.borderColor || '').toLowerCase() === c ? ' is-on' : ''}" style="background:${c}" data-mm-st-bcolor="${c}" title="Màu viền ${c}"></button>`).join('') +
          `</div><div class="mm-seg">` +
          [0, 1, 2, 3].map(w => `<button type="button" class="${(st.borderWidth ?? 0) === w ? 'is-on' : ''}" data-mm-st-bw="${w}">${w === 0 ? 'Tắt' : w + 'px'}</button>`).join('') +
          `</div></div>` +

          `<div class="mm-sec"><div class="mm-sec-title">Chữ (Text)</div>` +
          `<div class="mm-row">` +
          `<select class="mm-select" data-mm-st-font aria-label="Font chủ đề">` +
          [['Roboto', 'Roboto'], ['Serif', 'Serif'], ['Mono', 'Mono']].map(([v, lb]) => `<option value="${v}" ${curFont === v ? 'selected' : ''}>${lb}</option>`).join('') +
          `</select>` +
          `<button type="button" class="mm-mini-btn" data-mm-st-size="-2" title="Giảm cỡ chữ">A−</button>` +
          `<span style="min-width:26px;text-align:center;font-size:12px;font-weight:600">${curSize}</span>` +
          `<button type="button" class="mm-mini-btn" data-mm-st-size="2" title="Tăng cỡ chữ">A+</button>` +
          `</div><div class="mm-row">` +
          `<div class="mm-seg" style="width:96px">` +
          `<button type="button" class="${curBold ? 'is-on' : ''}" data-mm-st-bold="1" title="Chữ đậm"><b>B</b></button>` +
          `<button type="button" class="${curItalic ? 'is-on' : ''}" data-mm-st-italic="1" title="Chữ nghiêng"><i>I</i></button>` +
          `</div><div class="mm-swatches" style="justify-content:flex-end">` +
          ['#fffaf5', '#2b251e', '#0f172a', '#b91c1c', '#2563eb', '#15803d', '#f59e0b'].map(c =>
            `<button type="button" class="mm-sw${(st.textColor || '').toLowerCase() === c ? ' is-on' : ''}" style="background:${c}" data-mm-st-tcolor="${c}" title="Màu chữ ${c}"></button>`
          ).join('') + `</div></div></div>` +

          `<div class="mm-sec"><div class="mm-sec-title">Đường nhánh (Branch)</div>` +
          `<div class="mm-seg">` +
          [['curve', 'Cong'], ['straight', 'Thẳng'], ['elbow', 'Gấp'], ['bracket', 'Ngoặc']].map(([bs, lb]) =>
            `<button type="button" class="${curBShape === bs ? 'is-on' : ''}" data-mm-st-bshape="${bs}">${lb}</button>`
          ).join('') + `</div>` +
          `<div class="mm-row"><span style="font-size:12px">Độ dày</span><div class="mm-seg" style="width:144px">` +
          [1, 2, 3, 4].map(w => `<button type="button" class="${curBW === w ? 'is-on' : ''}" data-mm-st-brw="${w}">${w}px</button>`).join('') +
          `</div></div>` +
          `<div class="mm-swatches">` +
          `<button type="button" class="mm-sw is-none${!st.branchColor ? ' is-on' : ''}" data-mm-st-brcolor="" title="Theo màu theme"></button>` +
          MM_SWATCHES.slice(0, 8).map(c => `<button type="button" class="mm-sw${(st.branchColor || '').toLowerCase() === c ? ' is-on' : ''}" style="background:${c}" data-mm-st-brcolor="${c}" title="Màu nhánh ${c}"></button>`).join('') +
          `</div></div>` +

          `<div class="mm-sec"><div class="mm-sec-title">Đính kèm nhanh</div>` +
          `<div class="mm-seg">` +
          `<button type="button" data-mm-quick="ins-note">${node.note ? 'Sửa ghi chú' : '+ Ghi chú'}</button>` +
          `<button type="button" data-mm-quick="ins-link">${node.href ? 'Sửa link' : '+ Link'}</button>` +
          `<button type="button" data-mm-quick="ins-label">${node.labels?.length ? 'Sửa nhãn' : '+ Nhãn'}</button>` +
          `</div>` +
          (node.image ? `<button type="button" class="mm-mini-btn" data-mm-rm-img="1">Gỡ ảnh thu nhỏ</button>` : '') +
          `<button type="button" class="mm-mini-btn" data-mm-st-reset="1">Đặt lại kiểu mặc định</button>` +
          `</div>`;
      }
    }

    mmPanel.innerHTML = tabsHtml + `<div class="mm-panel-body">${bodyHtml}</div>`;
  }

  mmPanel.addEventListener('pointerdown', e => e.stopPropagation());
  mmPanel.addEventListener('change', e => {
    const mm = mmEnsure();
    const t = e.target;
    if (t.matches('[data-mm-map-font]')) { change(() => { mm.mapStyle.fontFamily = t.value; }); return; }
    if (t.matches('[data-mm-opt]')) {
      const k = t.dataset.mmOpt;
      change(() => { mm.mapStyle[k] = t.checked; });
      return;
    }
    if (t.matches('[data-mm-st-font]')) {
      const node = mmFind(S.mmSel || 'root')?.node;
      if (node) change(() => { (node.style ||= {}).fontFamily = t.value; });
    }
  });
  mmPanel.addEventListener('click', e => {
    const mm = mmEnsure();
    const tab = e.target.closest('[data-mm-tab]')?.dataset.mmTab;
    if (tab) { S.mmTab = tab; renderMindmapPanel(); return; }

    const layId = e.target.closest('[data-mm-layout]')?.dataset.mmLayout;
    if (layId) { change(() => { mm.mapStyle.layout = layId; }); fit(); return; }

    const thId = e.target.closest('[data-mm-theme]')?.dataset.mmTheme;
    if (thId) { change(() => { mm.mapStyle.theme = thId; delete mm.mapStyle.bgColor; }); return; }

    const bgEl = e.target.closest('[data-mm-bg]');
    if (bgEl) { const c = bgEl.dataset.mmBg; change(() => { if (c) mm.mapStyle.bgColor = c; else delete mm.mapStyle.bgColor; }); return; }

    const mapBw = e.target.closest('[data-mm-map-bw]')?.dataset.mmMapBw;
    if (mapBw) { change(() => { mm.mapStyle.branchWidth = Number(mapBw); }); return; }

    if (e.target.closest('[data-mm-reset-pos]')) {
      change(() => {
        const clear = n => { delete n.freePos; for (const c of n.children || []) clear(c); };
        clear(mm.root);
      });
      fit();
      return;
    }

    const pStart = e.target.closest('[data-mm-pitch-start]')?.dataset.mmPitchStart;
    if (pStart != null) { mmStartPitch(Number(pStart)); return; }

    if (e.target.closest('[data-mm-pitch-reset]')) { change(() => { mm.pitch = {order: []}; }); return; }

    const pMove = e.target.closest('[data-mm-pitch-move]')?.dataset.mmPitchMove;
    if (pMove) {
      e.stopPropagation();
      const [idxStr, deltaStr] = pMove.split(':');
      const idx = Number(idxStr), d = Number(deltaStr), next = idx + d;
      const ord = mmPitchOrderList();
      if (next >= 0 && next < ord.length) {
        [ord[idx], ord[next]] = [ord[next], ord[idx]];
        change(() => { mm.pitch = {order: ord}; });
      }
      return;
    }

    const pJump = e.target.closest('[data-mm-pitch-jump]')?.dataset.mmPitchJump;
    if (pJump) {
      mmUnfoldAncestors(pJump);
      S.mmSel = pJump; S.mmSubSel = null;
      S.mmLayout = Core.computeMindmapLayout(S.mindmap);
      const vn = S.mmLayout.nodeMap.get(pJump);
      if (vn) {
        const r = board.getBoundingClientRect();
        S.view.x = r.width / 2 - vn.cx * S.view.k;
        S.view.y = r.height / 2 - vn.cy * S.view.k;
      }
      render();
      return;
    }

    const subEdit = e.target.closest('[data-mm-sub-edit]')?.dataset.mmSubEdit;
    if (subEdit) { const [k, id] = subEdit.split(':'); mmEditSubLabel(k, id); return; }
    if (e.target.closest('[data-mm-sub-del]')) { mmDeleteSelection(); return; }
    const relCol = e.target.closest('[data-mm-rel-color]')?.dataset.mmRelColor;
    if (relCol && S.mmSubSel?.kind === 'rel') {
      const rel = mm.relationships.find(r => r.id === S.mmSubSel.id);
      if (rel) change(() => { rel.color = relCol; });
      return;
    }

    const quick = e.target.closest('[data-mm-quick]')?.dataset.mmQuick;
    if (quick) { handleMindmapInsertAction(quick); return; }

    const node = mmFind(S.mmSel || 'root')?.node;
    if (!node) return;
    const setSt = fn => change(() => { node.style ||= {}; fn(node.style); if (!Object.keys(node.style).length) delete node.style; });

    const stShape = e.target.closest('[data-mm-st-shape]')?.dataset.mmStShape;
    if (stShape) return setSt(st => { st.shape = stShape; });
    const stFill = e.target.closest('[data-mm-st-fill]')?.dataset.mmStFill;
    if (stFill) return setSt(st => { st.fill = stFill; });
    const stBCol = e.target.closest('[data-mm-st-bcolor]')?.dataset.mmStBcolor;
    if (stBCol) return setSt(st => { st.borderColor = stBCol; if (stBCol !== 'transparent' && !st.borderWidth) st.borderWidth = 2; });
    const stBW = e.target.closest('[data-mm-st-bw]')?.dataset.mmStBw;
    if (stBW != null) return setSt(st => { st.borderWidth = Number(stBW); if (Number(stBW) > 0 && (!st.borderColor || st.borderColor === 'transparent')) st.borderColor = '#d8ccb8'; });
    const stSize = e.target.closest('[data-mm-st-size]')?.dataset.mmStSize;
    if (stSize) {
      const curSz = node.style?.fontSize || S.mmLayout?.nodeMap?.get(node.id)?.fontSize || 13;
      return setSt(st => { st.fontSize = Math.max(10, Math.min(48, curSz + Number(stSize))); });
    }
    if (e.target.closest('[data-mm-st-bold]')) {
      const curB = typeof node.style?.bold === 'boolean' ? node.style.bold : !!S.mmLayout?.nodeMap?.get(node.id)?.bold;
      return setSt(st => { st.bold = !curB; });
    }
    if (e.target.closest('[data-mm-st-italic]')) return setSt(st => { st.italic = !st.italic; });
    const stTCol = e.target.closest('[data-mm-st-tcolor]')?.dataset.mmStTcolor;
    if (stTCol) return setSt(st => { st.textColor = stTCol; });
    const stBShape = e.target.closest('[data-mm-st-bshape]')?.dataset.mmStBshape;
    if (stBShape) return setSt(st => { st.branchShape = stBShape; });
    const stBrW = e.target.closest('[data-mm-st-brw]')?.dataset.mmStBrw;
    if (stBrW) return setSt(st => { st.branchWidth = Number(stBrW); });
    const stBrColEl = e.target.closest('[data-mm-st-brcolor]');
    if (stBrColEl) return setSt(st => { if (stBrColEl.dataset.mmStBrcolor) st.branchColor = stBrColEl.dataset.mmStBrcolor; else delete st.branchColor; });
    if (e.target.closest('[data-mm-rm-img]')) { change(() => { delete node.image; }); return; }
    if (e.target.closest('[data-mm-st-reset]')) { change(() => { delete node.style; }); }
  });

  // ---------- Render toàn cảnh mặt vẽ Sơ đồ tư duy (.mm-layer) ----------
  function renderMindmapMode() {
    const mm = mmEnsure();
    const lay = Core.computeMindmapLayout(mm);
    S.mmLayout = lay;
    const theme = lay.theme;
    const bg = mm.mapStyle?.bgColor || theme.bg || '#4b5143';

    document.body.classList.toggle('is-mm-dark', !!theme.dark);
    document.body.classList.toggle('is-mm-zen', !!S.mmZen);
    board.style.backgroundColor = bg;
    board.style.backgroundImage = `radial-gradient(${theme.dot || 'rgba(128,128,128,0.18)'} 1.1px, transparent 1.1px)`;

    mmZenExit.hidden = !S.mmZen;
    const cntEl = $('mm-topic-count');
    cntEl.textContent = 'Chủ đề: ' + lay.totalCount;
    cntEl.hidden = false;
    $('wb-empty').hidden = true;

    renderMindmapToolbar();
    renderMindmapPanel();
    renderPresentBar();

    // 1) SVG: Boundaries + Spine + Edges + Summaries + Relationships
    let svgParts = '';
    for (const bd of lay.boundaries) {
      const selCls = S.mmSubSel?.kind === 'bd' && S.mmSubSel.id === bd.id;
      svgParts += `<rect x="${bd.x}" y="${bd.y}" width="${bd.w}" height="${bd.h}" rx="14" fill="${bd.fill}" stroke="${selCls ? '#38bdf8' : bd.stroke}" stroke-width="${selCls ? 2.5 : 1.6}" stroke-dasharray="6 4" class="mm-bd-hit" data-mm-bd="${esc(bd.id)}"/>`;
    }
    if (lay.spine) {
      const sp = lay.spine;
      svgParts += `<line x1="${sp.x1}" y1="${sp.y1}" x2="${sp.x2}" y2="${sp.y2}" stroke="${sp.color}" stroke-width="${sp.width}" stroke-linecap="round"/>`;
      if (sp.arrow) {
        svgParts += `<polygon points="${sp.x2 + 9},${sp.y2} ${sp.x2 - 4},${sp.y2 - 5.5} ${sp.x2 - 4},${sp.y2 + 5.5}" fill="${sp.color}"/>`;
      }
    }
    for (const e of lay.edges) {
      svgParts += `<path d="${e.d}" fill="none" stroke="${e.color}" stroke-width="${e.width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    for (const sm of lay.summaries) {
      const selCls = S.mmSubSel?.kind === 'sum' && S.mmSubSel.id === sm.id;
      svgParts += `<path d="${sm.d}" fill="none" stroke="${selCls ? '#38bdf8' : sm.color}" stroke-width="${selCls ? 2.8 : 2}" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="${sm.d}" fill="none" stroke="transparent" stroke-width="14" class="mm-sum-hit" data-mm-sum="${esc(sm.id)}"/>`;
    }
    for (const rl of lay.rels) {
      const selCls = S.mmSubSel?.kind === 'rel' && S.mmSubSel.id === rl.id;
      const col = selCls ? '#38bdf8' : rl.color;
      svgParts += `<path d="${rl.d}" fill="none" stroke="${col}" stroke-width="${selCls ? 2.6 : 2}" stroke-dasharray="6 4" stroke-linecap="round"/>` +
        arrowHeadSvg('arrow', rl.p2[0], rl.p2[1], rl.aEnd, col, 2.2) +
        `<path d="${rl.d}" fill="none" stroke="transparent" stroke-width="16" class="mm-rel-hit" data-mm-rel="${esc(rl.id)}"/>`;
    }

    // 2) HTML: Boundary titles, Summary boxes, Relationship labels, Topic nodes
    let htmlParts = '';
    for (const bd of lay.boundaries) {
      if (bd.text) {
        htmlParts += `<div class="mm-bd-title" data-mm-bd="${esc(bd.id)}" style="left:${bd.x + 12}px;top:${bd.y + 4}px;color:${bd.stroke};background:${bg}">${esc(bd.text)}</div>`;
      }
    }
    for (const sm of lay.summaries) {
      const isSel = S.mmSubSel?.kind === 'sum' && S.mmSubSel.id === sm.id;
      const sumBg = theme.lv2.fill !== 'transparent' ? theme.lv2.fill : (theme.dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.06)');
      htmlParts += `<div class="mm-sum-box${isSel ? ' is-sel' : ''}" data-mm-sum="${esc(sm.id)}" style="left:${sm.x}px;top:${sm.y}px;width:${sm.w}px;min-height:${sm.h}px;background:${sumBg};color:${theme.lv2.text};border:1px solid ${sm.color}">${esc(sm.text)}</div>`;
    }
    for (const rl of lay.rels) {
      const isSel = S.mmSubSel?.kind === 'rel' && S.mmSubSel.id === rl.id;
      if (rl.text || isSel) {
        htmlParts += `<div class="mm-rel-label${isSel ? ' is-sel' : ''}" data-mm-rel="${esc(rl.id)}" style="left:${rl.mid[0].toFixed(1)}px;top:${rl.mid[1].toFixed(1)}px;color:${rl.color};background:${bg}">${esc(rl.text || 'Quan hệ')}</div>`;
      }
    }

    const foldBg = theme.dark ? '#2b3027' : '#ffffff';
    const foldText = theme.dark ? '#f8fafc' : '#1e293b';
    const layoutName = mm.mapStyle?.layout || 'timeline';

    for (const n of lay.nodes) {
      const isSel = !S.mmSubSel && S.mmSel === n.id;
      const isFocus = S.searchFocusId === n.id;
      const isRelSrc = S.mmRelFrom === n.id;
      const cls = `mm-node shape-${n.shape} depth-${Math.min(3, n.depth)}${n.depth === 0 ? ' is-root' : ''}${isSel ? ' is-sel' : ''}${isFocus ? ' is-search-focus' : ''}${isRelSrc ? ' is-rel-source' : ''}`;
      let bdrCss = '';
      if (n.shape === 'underline') bdrCss = `border-bottom:2px solid ${n.borderColor !== 'transparent' ? n.borderColor : theme.line};`;
      else if (n.borderWidth > 0 && n.borderColor && n.borderColor !== 'transparent') bdrCss = `border:${n.borderWidth}px solid ${n.borderColor};`;
      const bgCss = n.shape === 'none' && n.fill === 'transparent' ? 'transparent' : n.fill;
      const styleStr = `left:${n.x}px;top:${n.y}px;width:${n.w}px;min-height:${n.h}px;padding:${n.padY}px ${n.padX}px;background:${bgCss};color:${n.textColor};${bdrCss}` +
        `font-family:${Core.fontStack(n.fontFamily)};font-size:${n.fontSize}px;font-weight:${n.bold ? 700 : 500};${n.italic ? 'font-style:italic;' : ''}line-height:${n.lineH}px;`;

      let imgHtml = '';
      if (n.raw.image?.name) {
        const u = imgUrl(n.raw.image.name);
        if (u) imgHtml = `<img class="mm-thumb" src="${u}" alt="" style="width:${n.imgW}px;height:${Math.max(20, n.imgH - 8)}px">`;
      }

      let mkHtml = '';
      if (n.raw.markers?.length) {
        mkHtml = `<span class="mm-markers">` + n.raw.markers.map(mid => {
          const m = Core.MARKER_MAP.get(mid);
          return m ? `<span class="mm-mk" style="background:${m.color}" title="${esc(m.label)}">${esc(m.text)}</span>` : '';
        }).join('') + `</span>`;
      }

      let badges = '';
      if (n.raw.note) badges += `<button type="button" class="mm-badge" data-mm-badge="note" data-mm-node="${esc(n.id)}" title="Ghi chú: ${esc(n.raw.note.slice(0, 120))}" aria-label="Xem ghi chú">${ICONS.note}</button>`;
      if (n.raw.href) badges += `<a class="mm-badge" data-mm-link="1" href="${esc(n.raw.href)}" target="_blank" rel="noopener noreferrer" title="Mở liên kết: ${esc(n.raw.href)}" aria-label="Mở liên kết">${ICONS.link}</a>`;
      if (n.raw.taskId) badges += `<button type="button" class="mm-badge" data-mm-badge="task" data-mm-node="${esc(n.id)}" title="Đã gắn công việc Lịch (${esc(n.raw.taskId)})" aria-label="Công việc Lịch">${ICONS.check}</button>`;
      const badgesHtml = badges ? `<span class="mm-badges">${badges}</span>` : '';

      let labelsHtml = '';
      if (n.raw.labels?.length) {
        labelsHtml = `<div class="mm-labels">${n.raw.labels.map(lb => `<span class="mm-label-chip">${esc(lb)}</span>`).join('')}</div>`;
      }

      let foldHtml = '';
      if (n.depth > 0 && n.raw.children?.length) {
        const folded = !!n.raw.collapsed;
        let foldPos = 'right:-12px;top:50%;transform:translateY(-50%)';
        if (n.dirX < 0) foldPos = 'left:-12px;top:50%;transform:translateY(-50%)';
        else if (layoutName === 'org') foldPos = 'left:50%;bottom:-12px;transform:translateX(-50%)';
        else if (layoutName === 'timeline' && n.depth === 1) foldPos = n.dirY < 0 ? 'left:18px;top:-12px' : 'left:18px;bottom:-12px';
        foldHtml = `<button type="button" class="mm-fold-btn${folded ? ' is-folded' : ''}" data-mm-fold="${esc(n.id)}" style="${foldPos};--mm-fold-color:${theme.line};--mm-fold-bg:${foldBg};--mm-fold-text:${foldText}" title="${folded ? 'Mở nhánh (/)' : 'Gập nhánh (/)'}" aria-label="${folded ? 'Mở nhánh' : 'Gập nhánh'}">${folded ? n.hiddenCount : '−'}</button>`;
      }

      htmlParts += `<div class="${cls}" data-mm-id="${esc(n.id)}" style="${styleStr}">` +
        imgHtml +
        `<div class="mm-line-row">${mkHtml}<div class="mm-title">${esc(n.raw.text || '')}</div>${badgesHtml}</div>` +
        labelsHtml +
        foldHtml +
        `</div>`;
    }

    mmLayer.innerHTML = `<svg class="mm-svg" width="1" height="1">${svgParts}</svg>${htmlParts}`;
    applyView();
  }

  // ---------- Hộp tạo bảng mới (chọn chế độ Bảng trắng / Sơ đồ tư duy) ----------
  function openNewBoardDialog(defaultMode = 'mindmap') {
    if (S.readOnly || !S.pid) return Shell.toast('Chọn dự án trước khi tạo bảng mới.');
    const dlg = $('wb-new-dlg');
    dlg.classList.remove('mm-md-dlg');
    let chosen = defaultMode === 'whiteboard' ? 'whiteboard' : 'mindmap';
    const defName = m => m === 'mindmap'
      ? `QT Thiết kế – Thi công (${S.boards.filter(b => b.mode === 'mindmap').length + 1})`
      : `Bảng trắng ${S.boards.filter(b => b.mode === 'whiteboard').length + 1}`;
    Shell.dialog(dlg,
      `<h2>Tạo bảng mới cho dự án</h2>` +
      `<div class="wb-mode-cards" role="radiogroup" aria-label="Chọn chế độ bảng">` +
      `<button type="button" class="wb-mode-card${chosen === 'whiteboard' ? ' is-on' : ''}" data-new-mode="whiteboard" role="radio" aria-checked="${chosen === 'whiteboard'}">` +
      `${ICONS.board}<strong>Bảng trắng</strong><span>Không gian tự do kiểu Miro: giấy ghi chú, hình khối, mũi tên nối, khung trình chiếu, ghim bình luận.</span></button>` +
      `<button type="button" class="wb-mode-card${chosen === 'mindmap' ? ' is-on' : ''}" data-new-mode="mindmap" role="radio" aria-checked="${chosen === 'mindmap'}">` +
      `${ICONS.mindmap}<strong>Sơ đồ tư duy</strong><span>Kiểu Xmind: cây chủ đề nhiều cấp, Timeline quy trình ngang, Logic, Fishbone, phím Tab / Enter, nhập dàn ý.</span></button>` +
      `</div>` +
      `<form id="wb-new-form">` +
      `<div class="wb-new-field"><label for="wb-new-name">Tên bảng</label>` +
      `<input id="wb-new-name" name="name" type="text" maxlength="140" value="${esc(defName(chosen))}" required></div>` +
      `<div class="wb-new-actions">` +
      `<button type="button" class="gd-ask-btn" data-new-cancel="1">Huỷ</button>` +
      `<button type="submit" class="gd-ask-btn is-primary" id="wb-new-submit">Tạo bảng</button>` +
      `</div></form>`
    );
    const inp = $('wb-new-name');
    let dirtyName = false;
    inp.addEventListener('input', () => { dirtyName = true; });
    dlg.querySelectorAll('[data-new-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        chosen = btn.dataset.newMode;
        dlg.querySelectorAll('[data-new-mode]').forEach(b => {
          const on = b.dataset.newMode === chosen;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-checked', String(on));
        });
        if (!dirtyName) inp.value = defName(chosen);
        inp.focus(); inp.select();
      });
    });
    dlg.querySelector('[data-new-cancel]')?.addEventListener('click', () => dlg.close());
    $('wb-new-form').addEventListener('submit', async ev => {
      ev.preventDefault();
      const name = inp.value.trim() || defName(chosen);
      try {
        if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; await post(); }
        const created = await Shell.api('/api/boards/' + encodeURIComponent(S.pid) + '/create', {method: 'POST', body: {mode: chosen, name}});
        dlg.close();
        await open(S.pid, created.id);
        Shell.toast(`Đã tạo ${chosen === 'mindmap' ? 'sơ đồ tư duy' : 'bảng trắng'} "${created.name}".`);
      } catch (err) {
        Shell.toast('Không tạo được bảng mới: ' + err.message);
      }
    });
    setTimeout(() => { inp.focus(); inp.select(); }, 20);
  }

  // ---------- Phiếu khảo sát ----------
  async function syncSurvey(pid, name) {
    if (S.readOnly || S.mode !== 'whiteboard') return;
    let info;
    try { info = await Shell.api('/api/surveys/' + encodeURIComponent(pid)); } catch { return; }
    const text = window.GDHomeSurveyData?.summarize(info?.answers, name);
    if (!text || pid !== S.pid || S.mode !== 'whiteboard') return;
    const cur = S.items.find(it => it.t === 'survey');
    if (cur?.text === text) return;
    if (cur) cur.text = text;
    else { const b = bounds(); S.items.unshift({id: 'survey-' + uid(), t: 'survey', x: b ? Math.round(b.x0 - 720) : 0, y: b ? Math.round(b.y0) : 0, w: 640, h: 400, text}); }
    save(); render();
    if (!cur) fit();
    Shell.toast(cur ? 'Đã cập nhật phiếu khảo sát mới nhất vào bảng.' : 'Đã thêm phiếu khảo sát của dự án vào bảng.');
  }

  // ---------- Dự án / Mở bảng ----------
  let projects = [];
  async function open(pid, bid = 'default') {
    if (saveTimer && S.pid) { clearTimeout(saveTimer); saveTimer = 0; await post(); }
    clearTimeout(saveTimer); saveTimer = 0;
    stopPresentation(); mmStopPitch(); closeCommentCard(); closeFlyout(); closeCtx();
    S.pid = pid;
    S.bid = bid || 'default';
    S.projectName = projects.find(p => p.id === pid)?.name || pid;
    S.boardName = 'Bảng trắng chính';
    S.mode = 'whiteboard';
    S.boards = [];
    S.items = []; S.mindmap = null; S.sel.clear(); S.hist = []; S.fut = []; S.updatedAt = 0; S.sharePath = ''; S.barPop = null; S.dirty = false; S.saving = false;
    S.mmSel = 'root'; S.mmSubSel = null; S.mmRelFrom = ''; S.mmZen = false; S.mmPitchIdx = -1; S.mmLayout = null;
    const url = new URL(location.href);
    const focusId = url.searchParams.get('focus') || '';
    pid ? url.searchParams.set('p', pid) : url.searchParams.delete('p');
    (pid && S.bid && S.bid !== 'default') ? url.searchParams.set('b', S.bid) : url.searchParams.delete('b');
    history.replaceState(null, '', url);
    try {
      localStorage.setItem('gd-board-last', pid);
      if (pid) localStorage.setItem('gd-board-last-b-' + pid, S.bid);
    } catch { /* bỏ qua */ }
    if (pid) {
      try {
        let doc;
        try {
          doc = await Shell.api(boardApiUrl(pid, S.bid));
        } catch (err) {
          if (err.status === 404 && S.bid !== 'default') {
            S.bid = 'default';
            url.searchParams.delete('b');
            history.replaceState(null, '', url);
            doc = await Shell.api(boardApiUrl(pid, 'default'));
          } else throw err;
        }
        if (pid !== S.pid) return;
        S.bid = doc.id || S.bid;
        S.boardName = doc.name || 'Bảng trắng chính';
        S.mode = doc.mode || 'whiteboard';
        S.boards = doc.boards || [];
        S.items = doc.items || [];
        S.mindmap = doc.mindmap || null;
        S.updatedAt = doc.updatedAt || 0;
        S.sharePath = doc.sharePath || '';
      } catch (error) { Shell.toast('Không tải được bảng: ' + error.message); }
    }
    Shell.saveStatus($('save-status'), 'saved');
    render();
    if (S.mode === 'mindmap') {
      fit();
    } else {
      const focusItem = focusId && byIdItem(focusId);
      if (focusItem) { S.sel = new Set([focusItem.id]); fit([focusItem]); }
      else fit();
      if (pid && S.bid === 'default') syncSurvey(pid, S.projectName);
    }
  }

  async function initPublicShare() {
    const badge = $('wb-readonly-badge');
    badge.hidden = false;
    badge.textContent = 'Chỉ xem · Đang tải…';
    try {
      const res = await fetch('/api/board-share/' + encodeURIComponent(S.shareToken));
      const doc = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(doc.message || 'Liên kết không tồn tại hoặc đã bị thu hồi.');
      S.projectName = doc.projectName || 'Bảng trắng dự án';
      S.boardName = doc.boardName || S.projectName;
      S.mode = doc.mode || 'whiteboard';
      S.items = doc.items || [];
      S.mindmap = doc.mindmap || null;
      S.updatedAt = doc.updatedAt || 0;
      badge.textContent = 'Chỉ xem · ' + S.projectName + (doc.boardName && doc.boardName !== 'Bảng trắng chính' ? ' · ' + doc.boardName : '');
      document.title = S.projectName + ' · Bảng trắng GD HOME';
      render();
      fit();
    } catch (err) {
      S.shareError = err.message;
      badge.textContent = 'Liên kết không khả dụng';
      render();
    }
  }

  async function init() {
    if (S.readOnly) return initPublicShare();
    try {
      const data = await Shell.api('/api/project-hub/overview');
      projects = Shell.activeProjects(data.projects, [new URLSearchParams(location.search).get('p')]).map(p => ({id: p.id, name: p.name || p.id}));
    } catch (error) { Shell.toast('Không tải được danh sách dự án: ' + error.message); }
    $('wb-project').innerHTML = '<option value="">- Chọn dự án -</option>' + projects.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
    const sp = new URLSearchParams(location.search);
    let last = sp.get('p') || '';
    try { last ||= localStorage.getItem('gd-board-last') || ''; } catch { /* bỏ qua */ }
    if (!projects.some(p => p.id === last)) last = '';
    let lastBid = sp.get('b') || '';
    if (!lastBid && last && !sp.has('p')) {
      try { lastBid = localStorage.getItem('gd-board-last-b-' + last) || 'default'; } catch { /* bỏ qua */ }
    }
    $('wb-project').value = last;
    open(last, lastBid || 'default');
  }
  $('wb-project').addEventListener('change', e => open(e.target.value, 'default'));
  window.GDBoard = {
    state: S, open, render, fit, setTool, copySel, pasteFromClip, openNewBoardDialog,
    insertTemplate, exportPngAll, exportPngFrame, exportPdf, runSearch, checkRemoteFreshness,
    mmAddSubtopic, mmAddSibling, mmEditTopic, mmToggleFold, mmStartRelationship, mmFinishRelationship,
    mmAddSummary, mmToggleBoundary, mmToggleMarker, mmStartPitch, mmStopPitch, mmToggleZen,
    openMarkdownOutlineDialog, applyMarkdownOutline, handleMindmapInsertAction
  };
  init();
})();
