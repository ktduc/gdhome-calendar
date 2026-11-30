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
  const fileInput = $('wb-file'), replaceInput = $('wb-file-replace');
  const CLIP_KEY = 'gd-board-clip';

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
    const picker = $('wb-board-picker'), newBtn = $('wb-btn-new-board');
    document.body.classList.toggle('is-mindmap', S.mode === 'mindmap');
    if (S.readOnly || !S.pid) {
      picker.hidden = true;
      newBtn.hidden = true;
      return;
    }
    picker.hidden = false;
    newBtn.hidden = false;
    const isMm = S.mode === 'mindmap';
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
    const b = bounds(targetList), r = board.getBoundingClientRect();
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
      $('wb-empty').hidden = !!S.mindmap?.root;
      if (S.mindmap?.root) {
        const countTopics = n => 1 + (n.children || []).reduce((s, c) => s + countTopics(c), 0);
        mmLayer.innerHTML = `<div class="mm-node is-root" data-mm-id="${esc(S.mindmap.root.id)}" style="position:absolute;left:-140px;top:-28px;min-width:280px;padding:16px 24px;border-radius:14px;background:#d4845a;color:#fff;font-weight:700;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,0.22)">${esc(S.mindmap.root.text)}<div style="font-size:12px;font-weight:400;opacity:.88;margin-top:4px">${countTopics(S.mindmap.root)} chủ đề</div></div>`;
      } else {
        mmLayer.innerHTML = '';
        $('wb-empty').textContent = S.readOnly ? (S.shareError || 'Sơ đồ tư duy trống.') : 'Chọn dự án để mở sơ đồ tư duy.';
      }
      applyView();
      return;
    }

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
          : 'Chọn dự án ở thanh góc trái trên để mở bảng trắng.';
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
    S.searchHits = S.items.filter(it => {
      const txt = itemSearchText(it);
      return txt && (txt.toLowerCase().includes(q.trim().toLowerCase()) || normStr(txt).includes(nq));
    });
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

  async function exportPngAll() {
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
      const selFr = [...S.sel].map(byIdItem).find(it => it?.t === 'frame') || frameList()[0];
      const frCount = frameList().length;
      flyout.innerHTML = `<div class="wb-flyout-title">Xuất bảng trắng</div><div class="wb-menu-list">` +
        `<button type="button" class="wb-menu-item" data-export="png-all" title="Xuất ảnh PNG cả bảng" aria-label="Xuất ảnh PNG cả bảng"><span class="wb-menu-left">${ICONS.export} Xuất PNG cả bảng</span></button>` +
        `<button type="button" class="wb-menu-item" data-export="png-frame" ${selFr ? '' : 'disabled'} title="Xuất ảnh PNG khung đang chọn" aria-label="Xuất ảnh PNG khung đang chọn"><span class="wb-menu-left">${ICONS.frame} Xuất PNG khung${selFr ? ` (${esc(selFr.title)})` : ''}</span></button>` +
        `<button type="button" class="wb-menu-item" data-export="pdf" title="Xuất PDF mỗi khung 1 trang" aria-label="Xuất PDF mỗi khung 1 trang"><span class="wb-menu-left">${ICONS.paste} Xuất PDF (${frCount ? frCount + ' khung = ' + frCount + ' trang' : '1 trang'})</span></button>` +
        `</div>`;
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
      if (anchorEl.closest('.wb-topbar')) {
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
    if (S.readOnly || !S.pid || S.presentIdx >= 0) return;
    closeFlyout();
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
  const snap = () => JSON.stringify(S.items);
  function pushHist(before) { S.hist.push(before); if (S.hist.length > 100) S.hist.shift(); S.fut = []; }
  function change(fn) { if (S.readOnly) return; const before = snap(); fn(); if (snap() !== before) { pushHist(before); save(); } render(); }
  function undo() { if (S.readOnly || !S.hist.length) return; S.fut.push(snap()); S.items = JSON.parse(S.hist.pop()); S.sel.clear(); S.barPop = null; save(); render(); }
  function redo() { if (S.readOnly || !S.fut.length) return; S.hist.push(snap()); S.items = JSON.parse(S.fut.pop()); S.sel.clear(); S.barPop = null; save(); render(); }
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
      const hitId = e.target.closest('[data-id]')?.dataset.id;
      const hit = hitId && byIdItem(hitId);
      if (hit?.t === 'comment') { openCommentCard(hit.id); return; }
      closeCommentCard();
      board.setPointerCapture(e.pointerId);
      S.drag = {type: 'pan', sx: e.clientX, sy: e.clientY, v: {...S.view}};
      board.classList.add('is-panning');
      return;
    }

    if (!S.pid) return;
    board.setPointerCapture(e.pointerId);
    board.focus({preventScroll: true});
    ghost.hidden = true;

    const w = toWorld(e.clientX, e.clientY), before = snap();

    if (e.button === 1 || S.space || S.tool === 'hand' || S.presentIdx >= 0 || S.mode === 'mindmap') {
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
    if (S.flyout && !flyout.hidden && !e.target.closest('#wb-flyout, #wb-tools, #wb-btn-tpl, #wb-btn-export, #wb-btn-share, #wb-board-picker')) closeFlyout();
    if (!ctxMenu.hidden && !e.target.closest('#wb-ctx')) closeCtx();
  });

  new ResizeObserver(() => applyView()).observe(board);

  // ---------- Hộp tạo bảng mới (chọn chế độ Bảng trắng / Sơ đồ tư duy) ----------
  function openNewBoardDialog(defaultMode = 'mindmap') {
    if (S.readOnly || !S.pid) return Shell.toast('Chọn dự án trước khi tạo bảng mới.');
    const dlg = $('wb-new-dlg');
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
    stopPresentation(); closeCommentCard(); closeFlyout(); closeCtx();
    S.pid = pid;
    S.bid = bid || 'default';
    S.projectName = projects.find(p => p.id === pid)?.name || pid;
    S.boardName = 'Bảng trắng chính';
    S.mode = 'whiteboard';
    S.boards = [];
    S.items = []; S.mindmap = null; S.sel.clear(); S.hist = []; S.fut = []; S.updatedAt = 0; S.sharePath = ''; S.barPop = null; S.dirty = false; S.saving = false;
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
      const r = board.getBoundingClientRect();
      S.view = {x: r.width / 2, y: r.height / 2, k: 1};
      applyView();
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
      if (S.mode === 'mindmap') {
        const r = board.getBoundingClientRect();
        S.view = {x: r.width / 2, y: r.height / 2, k: 1};
        applyView();
      } else fit();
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
      const key = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z]/g, '');
      const stageOf = p => key(p.profile?.stage || (p.profile?.constructionSignedAt ? 'Thi công' : 'Thiết kế'));
      const rank = p => ({thicong: 0, thietke: 1, hoanthanh: 3}[stageOf(p)] ?? 2);
      projects = (data.projects || []).sort((a, b) => rank(a) - rank(b)).map(p => ({id: p.id, name: p.name || p.id, done: stageOf(p) === 'hoanthanh'}));
    } catch (error) { Shell.toast('Không tải được danh sách dự án: ' + error.message); }
    $('wb-project').innerHTML = '<option value="">- Chọn dự án -</option>' + projects.map(p => `<option value="${esc(p.id)}">${esc(p.name)}${p.done ? ' (xong)' : ''}</option>`).join('');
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
    insertTemplate, exportPngAll, exportPngFrame, exportPdf, runSearch, checkRemoteFreshness
  };
  init();
})();
