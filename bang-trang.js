/* Bảng trắng (/bang-trang): giao diện & công cụ kiểu Miro – icon SVG 24×24 nét 1.75, thanh nổi, minimap, bảng màu tròn 16 màu, ghost preview. */
(() => {
  const Shell = window.GDHomeShell, esc = v => Shell.escape(String(v ?? ''));
  const $ = id => document.getElementById(id);
  const board = $('wb-board'), world = $('wb-world'), ghost = $('wb-ghost'), bar = $('wb-bar');
  const toolsEl = $('wb-tools'), flyout = $('wb-flyout'), zoomBar = $('wb-zoom-bar');
  const minimapWrap = $('wb-minimap'), minimapCv = $('wb-minimap-canvas'), fileInput = $('wb-file');

  // ---------- Bộ icon SVG đồng nhất (24×24, stroke 1.75, currentColor, không emoji) ----------
  const svg = p => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ICONS = {
    select: svg('<path d="M5 3l14 8.5-6.2 1.6-3.3 5.9z"/>'),
    hand: svg('<path d="M18 11V6.5a1.5 1.5 0 0 0-3 0V10"/><path d="M15 10V4.5a1.5 1.5 0 0 0-3 0V10"/><path d="M12 10V5.5a1.5 1.5 0 0 0-3 0V12"/><path d="M9 11.5a1.5 1.5 0 0 0-3 0V15a6 6 0 0 0 12 0v-4a1.5 1.5 0 0 0-3 0"/>'),
    note: svg('<path d="M5 4h14a1 1 0 0 1 1 1v10l-5 5H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M15 15v5M15 15h5"/>'),
    shape: svg('<rect x="3.5" y="3.5" width="9.5" height="9.5" rx="1.5"/><circle cx="15.5" cy="15.5" r="5"/>'),
    text: svg('<path d="M4 6V4h16v2"/><path d="M12 4v16"/><path d="M9 20h6"/>'),
    line: svg('<path d="M5 19L19 5"/><path d="M12 5h7v7"/><circle cx="5" cy="19" r="2"/>'),
    pen: svg('<path d="M12 19l7-7 2 2-7 7-3 1z"/><path d="M16 9l-1.5-5.5L3 15l4 4L18.5 7.5z"/><path d="M3 15l4 4"/>'),
    frame: svg('<path d="M6 3v18M18 3v18M3 6h18M3 18h18"/>'),
    image: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 15l-5-5L5 20"/>'),
    comment: svg('<path d="M21 12a8 8 0 0 1-8 8H5l-2 1 1-4.5A8 8 0 1 1 21 12z"/><path d="M8.5 11.5h7M8.5 14.5h4.5"/>'),
    more: svg('<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'),
    undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
    redo: svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
    export: svg('<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>'),
    share: svg('<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.3 13.3l7.4 4.4M15.7 6.3l-7.4 4.4"/>'),
    minus: svg('<path d="M5 12h14"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    fit: svg('<path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"/>'),
    minimap: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="11" y="10" width="7" height="6" rx="1"/>'),
    bold: svg('<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z"/><path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z"/>'),
    italic: svg('<path d="M10 5h6M8 19h6M14 5l-4 14"/>'),
    underline: svg('<path d="M7 4v7a5 5 0 0 0 10 0V4"/><path d="M5 20h14"/>'),
    strike: svg('<path d="M16 6.5A4 4 0 0 0 8 8c0 4 8 3 8 7.5a4 4 0 0 1-8 1"/><path d="M4 12h16"/>'),
    alignL: svg('<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'),
    alignC: svg('<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'),
    alignR: svg('<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'),
    lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    unlock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.5"/>'),
    group: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="8.5" y="14" width="7" height="7" rx="1"/><path d="M10 6.5h4M6.5 10v3.5h2M17.5 10v3.5h-2"/>'),
    ungroup: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><path d="M14 4l6 6M20 4l-6 6"/>'),
    front: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/>'),
    back: svg('<rect x="4" y="4" width="12" height="12" rx="2"/><path d="M20 8v10a2 2 0 0 1-2 2H8"/>'),
    dup: svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
    del: svg('<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V4h6v3"/>'),
    link: svg('<path d="M10 13a5 5 0 0 0 7.1 0l2.8-2.8a5 5 0 0 0-7.1-7.1L11 4.8"/><path d="M14 11a5 5 0 0 0-7.1 0L4.1 13.8a5 5 0 0 0 7.1 7.1L13 19.2"/>'),
    arrowHead: svg('<path d="M4 12h15M13 6l6 6-6 6"/>'),
    shRect: svg('<rect x="4" y="5" width="16" height="14"/>'),
    shRound: svg('<rect x="4" y="5" width="16" height="14" rx="4"/>'),
    shEllipse: svg('<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>'),
    shTriangle: svg('<path d="M12 4l9 16H3z"/>'),
    shDiamond: svg('<path d="M12 3l9 9-9 9-9-9z"/>'),
    shStar: svg('<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>'),
    shArrow: svg('<path d="M3 9h10V5l8 7-8 7v-4H3z"/>'),
    shCloud: svg('<path d="M6.5 18h10a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 6.6 8.5 3.8 3.8 0 0 0 4 15.6L3 19z"/>'),
    highlighter: svg('<path d="M9 11l6-6 4 4-6 6H9z"/><path d="M4 20h7l2-5-4-4-5 7z"/>'),
    eraser: svg('<path d="M20 20H9L4 15a2 2 0 0 1 0-2.8L13.2 3a2 2 0 0 1 2.8 0l5 5a2 2 0 0 1 0 2.8L12 19.8"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
    template: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12"/>')
  };

  // Bảng màu ghi chú kiểu Miro (16 màu pastel & đậm, chọn bằng ô tròn)
  const NOTE_COLORS = [
    '#fde68a', '#fef08a', '#fed7aa', '#fecaca',
    '#fbcfe8', '#e9d5ff', '#c7d2fe', '#bfdbfe',
    '#bae6fd', '#99f6e4', '#bbf7d0', '#d9f99d',
    '#e7e5e4', '#f8fafc', '#ffffff', '#1e293b'
  ];
  const INK_COLORS = [
    '#b91c1c', '#111827', '#2563eb', '#15803d',
    '#c2410c', '#7c3aed', '#0f766e', '#be185d',
    '#ca8a04', '#475569', '#dc2626', '#ffffff'
  ];
  const SHAPES = [
    ['rect', 'Chữ nhật', 'shRect'],
    ['round', 'Bo góc', 'shRound'],
    ['ellipse', 'Tròn / Elip', 'shEllipse'],
    ['triangle', 'Tam giác', 'shTriangle'],
    ['diamond', 'Hình thoi', 'shDiamond'],
    ['star', 'Ngôi sao', 'shStar'],
    ['arrow', 'Mũi tên khối', 'shArrow'],
    ['cloud', 'Đám mây lời thoại', 'shCloud']
  ];

  const S = {
    pid: '', items: [], updatedAt: 0,
    view: {x: 0, y: 0, k: 1},
    tool: 'select', shapeKind: 'rect', penMode: 'pen', penColor: '#b91c1c', penSize: 4,
    sel: new Set(), hist: [], fut: [],
    editing: null, drag: null, ptr: null, touches: new Map(),
    space: false, minimap: innerWidth >= 768,
    flyout: null, barPop: null
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const byIdItem = id => S.items.find(it => it.id === id);

  // ---------- Khởi tạo các thanh công cụ bằng SVG chuẩn ----------
  $('wb-btn-export').innerHTML = `${ICONS.export}<span class="wb-btn-txt">Xuất</span>`;
  $('wb-btn-share').innerHTML = `${ICONS.share}<span class="wb-btn-txt">Chia sẻ</span>`;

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

  // ---------- Ảnh từ kho chung ----------
  const urls = new Map(), loading = new Set();
  function imgUrl(name) {
    if (urls.has(name)) return urls.get(name);
    if (!loading.has(name)) {
      loading.add(name);
      fetch('/api/materials/assets/' + encodeURIComponent(name), {headers: Shell.authHeaders()})
        .then(r => r.ok ? r.blob() : Promise.reject(new Error('HTTP ' + r.status)))
        .then(b => { urls.set(name, URL.createObjectURL(b)); render(); }, () => {});
    }
    return '';
  }

  // ---------- Toạ độ & Khung nhìn ----------
  const toWorld = (cx, cy) => { const r = board.getBoundingClientRect(); return [(cx - r.left - S.view.x) / S.view.k, (cy - r.top - S.view.y) / S.view.k]; };
  const toScreen = (x, y) => [x * S.view.k + S.view.x, y * S.view.k + S.view.y];

  function applyView() {
    world.style.transform = `translate(${S.view.x}px, ${S.view.y}px) scale(${S.view.k})`;
    const step = Math.max(12, 24 * S.view.k);
    board.style.backgroundSize = step + 'px ' + step + 'px';
    board.style.backgroundPosition = S.view.x + 'px ' + S.view.y + 'px';
    $('wb-zoom').textContent = Math.round(S.view.k * 100) + '%';
    placeBar();
    drawMinimap();
  }

  // ---------- Hiển thị đối tượng ----------
  const box = it => `left:${it.x}px;top:${it.y}px;width:${it.w}px;`;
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
    const sel = (S.sel.has(it.id) ? ' is-sel' : '') + (it.locked ? ' is-locked' : '');
    const lockBadge = it.locked && S.sel.has(it.id) ? `<span class="wb-lock-badge" aria-hidden="true">${ICONS.lock}</span>` : '';
    if (it.t === 'note') {
      const bg = it.color || NOTE_COLORS[0], darkBg = bg === '#1e293b';
      return `<div class="wb-item wb-note${sel}" data-id="${it.id}" style="${box(it)}height:${it.h}px;background:${bg};color:${darkBg ? '#f8fafc' : '#1f2937'};${textCss(it, 22)}${borderCss(it)}">${esc(it.text)}${lockBadge}</div>`;
    }
    if (it.t === 'text') {
      const bg = it.bgColor && it.bgColor !== 'transparent' ? `background:${it.bgColor};` : '';
      return `<div class="wb-item wb-text${sel}" data-id="${it.id}" style="${box(it)}color:${it.color || INK_COLORS[0]};${bg}${textCss(it, 28)}${borderCss(it)}">${esc(it.text)}${lockBadge}</div>`;
    }
    if (it.t === 'survey') return `<div class="wb-item wb-survey${sel}" data-id="${it.id}" style="${box(it)}">${surveyHtml(it.text)}${lockBadge}</div>`;
    if (it.t === 'img') {
      const u = imgUrl(it.name);
      return `<div class="wb-item wb-img${sel}${u ? '' : ' is-missing'}" data-id="${it.id}" style="${box(it)}height:${it.h}px;${borderCss(it)}">${u ? `<img src="${u}" alt="">` : ''}${lockBadge}</div>`;
    }
    return '';
  }

  function arrowHeadSvg(kind, x, y, angle, color, w) {
    if (!kind || kind === 'none') return '';
    const L = 8 + w * 2.8;
    if (kind === 'circle') {
      const r = Math.max(4, w * 1.6);
      return `<circle cx="${x - Math.cos(angle) * r * 0.5}" cy="${y - Math.sin(angle) * r * 0.5}" r="${r}" fill="#fff" stroke="${color}" stroke-width="${Math.max(1.5, w * 0.8)}"/>`;
    }
    if (kind === 'diamond') {
      const d = L * 0.65, ux = Math.cos(angle), uy = Math.sin(angle), px = -uy, py = ux;
      const p1 = `${x},${y}`, p2 = `${x - ux * d + px * d * 0.55},${y - uy * d + py * d * 0.55}`;
      const p3 = `${x - ux * d * 2},${y - uy * d * 2}`, p4 = `${x - ux * d - px * d * 0.55},${y - uy * d - py * d * 0.55}`;
      return `<polygon points="${p1} ${p2} ${p3} ${p4}" fill="#fff" stroke="${color}" stroke-width="${Math.max(1.5, w * 0.8)}"/>`;
    }
    return `<polygon points="${x},${y} ${x - L * Math.cos(angle - 0.45)},${y - L * Math.sin(angle - 0.45)} ${x - L * Math.cos(angle + 0.45)},${y - L * Math.sin(angle + 0.45)}" fill="${color}"/>`;
  }

  function lineSvg(it) {
    const [[x1, y1], [x2, y2]] = it.pts, c = it.color || '#111827', w = it.size || 3;
    const aEnd = Math.atan2(y2 - y1, x2 - x1), aStart = Math.atan2(y1 - y2, x1 - x2);
    const endKind = it.arrowEnd || (it.arrow !== false ? 'arrow' : 'none');
    const startKind = it.arrowStart || 'none';
    const dash = it.dash === 'dashed' ? ` stroke-dasharray="${w * 3.2} ${w * 2.2}"` : it.dash === 'dotted' ? ` stroke-dasharray="${w * 0.8} ${w * 2.2}"` : '';
    const sel = S.sel.has(it.id) ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2563eb" stroke-width="${w + 7}" opacity=".25" stroke-linecap="round"/>` : '';
    return sel +
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${dash}/>` +
      arrowHeadSvg(startKind, x1, y1, aStart, c, w) +
      arrowHeadSvg(endKind, x2, y2, aEnd, c, w) +
      `<line class="wb-hit" data-id="${it.id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${Math.max(16, w + 12) / S.view.k}"/>`;
  }

  function render() {
    if (S.editing) return;
    const lines = S.items.filter(it => it.t === 'line');
    let handles = '';
    const one = S.sel.size === 1 && byIdItem([...S.sel][0]);
    if (one && !one.locked) {
      if (one.t === 'line') handles = one.pts.map((p, i) => `<div class="wb-handle is-pt" data-h="p${i}" style="left:${p[0]}px;top:${p[1]}px;transform:scale(${1 / S.view.k})"></div>`).join('');
      else if (one.t !== 'survey') {
        const h = elH(one);
        handles = `<div class="wb-handle" data-h="se" style="left:${one.x + one.w}px;top:${one.y + h}px;transform:scale(${1 / S.view.k})"></div>`;
      }
    }
    world.innerHTML = S.items.filter(it => it.t !== 'line').map(itemHtml).join('') +
      `<svg class="wb-lines" width="1" height="1">${lines.map(lineSvg).join('')}</svg>` +
      handles + (S.drag?.type === 'box' ? boxHtml(S.drag) : '');
    $('wb-empty').hidden = !!S.items.length;
    $('wb-empty').textContent = S.pid
      ? 'Bảng đang trống · Chọn Giấy ghi chú (N), Chữ (T), Mũi tên (L) hoặc dán ảnh (Ctrl+V).'
      : 'Chọn dự án ở thanh góc trái trên để mở bảng trắng.';
    toolsEl.querySelector('[data-act="undo"]').disabled = !S.hist.length;
    toolsEl.querySelector('[data-act="redo"]').disabled = !S.fut.length;
    minimapWrap.hidden = !S.minimap;
    zoomBar.querySelector('[data-act="minimap"]').classList.toggle('is-on', S.minimap);
    applyView();
  }

  const elH = it => it.t === 'text' || it.t === 'survey' ? (world.querySelector(`[data-id="${it.id}"]`)?.offsetHeight || it.h) : it.h;
  const boxHtml = d => { const [x0, y0] = d.a, [x1, y1] = d.b; return `<div class="wb-box" style="left:${Math.min(x0, x1)}px;top:${Math.min(y0, y1)}px;width:${Math.abs(x1 - x0)}px;height:${Math.abs(y1 - y0)}px"></div>`; };

  function bounds(list = S.items) {
    if (!list.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const it of list) {
      const pts = it.t === 'line' ? it.pts : [[it.x, it.y], [it.x + it.w, it.y + elH(it)]];
      for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    }
    return {x0, y0, x1, y1};
  }

  function fit(targetList = S.items) {
    const b = bounds(targetList), r = board.getBoundingClientRect();
    if (!b) { S.view = {x: r.width / 2, y: r.height / 2, k: 1}; return applyView(); }
    const padX = 140, padY = 120;
    const k = Math.min(1.5, Math.max(0.05, Math.min((r.width - padX) / Math.max(b.x1 - b.x0, 200), (r.height - padY) / Math.max(b.y1 - b.y0, 200))));
    const kClamped = targetList === S.items ? Math.min(1, k) : k;
    S.view = {k: kClamped, x: (r.width - (b.x1 - b.x0) * kClamped) / 2 - b.x0 * kClamped, y: (r.height - (b.y1 - b.y0) * kClamped) / 2 - b.y0 * kClamped};
    render();
  }

  function zoomAt(cx, cy, f) {
    const r = board.getBoundingClientRect(), [wx, wy] = toWorld(cx, cy), k = Math.min(8, Math.max(0.03, S.view.k * f));
    S.view = {k, x: cx - r.left - wx * k, y: cy - r.top - wy * k};
    render();
  }

  // ---------- Bản đồ thu nhỏ (Minimap) + kéo khung nhìn ----------
  let mmMeta = null;
  function drawMinimap() {
    if (!S.minimap || minimapWrap.hidden) return;
    const ctx = minimapCv.getContext('2d');
    const W = minimapCv.width, H = minimapCv.height;
    ctx.clearRect(0, 0, W, H);
    const r = board.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const [vx0, vy0] = toWorld(r.left, r.top), [vx1, vy1] = toWorld(r.right, r.bottom);
    const b = bounds();
    const x0 = Math.min(b ? b.x0 : vx0, vx0) - 150;
    const y0 = Math.min(b ? b.y0 : vy0, vy0) - 150;
    const x1 = Math.max(b ? b.x1 : vx1, vx1) + 150;
    const y1 = Math.max(b ? b.y1 : vy1, vy1) + 150;
    const spanW = Math.max(1, x1 - x0), spanH = Math.max(1, y1 - y0);
    const s = Math.min((W - 16) / spanW, (H - 16) / spanH);
    const ox = (W - spanW * s) / 2 - x0 * s, oy = (H - spanH * s) / 2 - y0 * s;
    mmMeta = {s, ox, oy, r};

    for (const it of S.items) {
      if (it.t === 'line') {
        const [[ax, ay], [bx, by]] = it.pts;
        ctx.strokeStyle = it.color || '#334155';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ax * s + ox, ay * s + oy);
        ctx.lineTo(bx * s + ox, by * s + oy);
        ctx.stroke();
      } else {
        const ih = elH(it);
        ctx.fillStyle = it.t === 'note' ? (it.color || NOTE_COLORS[0]) : it.t === 'survey' ? '#fee2e2' : it.t === 'img' ? '#cbd5e1' : '#94a3b8';
        ctx.fillRect(it.x * s + ox, it.y * s + oy, Math.max(3, it.w * s), Math.max(3, ih * s));
      }
    }
    const rx = vx0 * s + ox, ry = vy0 * s + oy, rw = (vx1 - vx0) * s, rh = (vy1 - vy0) * s;
    ctx.fillStyle = 'rgba(37, 99, 235, 0.12)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 1.75;
    ctx.strokeRect(rx, ry, rw, rh);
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
  minimapWrap.addEventListener('pointerdown', e => {
    e.stopPropagation();
    mmDrag = true;
    minimapWrap.setPointerCapture(e.pointerId);
    panFromMinimap(e);
  });
  minimapWrap.addEventListener('pointermove', e => { if (mmDrag) panFromMinimap(e); });
  minimapWrap.addEventListener('pointerup', () => { mmDrag = false; });
  minimapWrap.addEventListener('pointercancel', () => { mmDrag = false; });

  // ---------- Preview hình đang vẽ (Ghost) theo chuột ----------
  function updateGhost() {
    if (!S.ptr || S.drag || S.editing || !S.pid || S.tool === 'select' || S.tool === 'hand') {
      ghost.hidden = true;
      return;
    }
    const r = board.getBoundingClientRect();
    const x = S.ptr.x - r.left, y = S.ptr.y - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) { ghost.hidden = true; return; }
    let html = '';
    if (S.tool === 'note') html = `<div class="wb-ghost-note" style="transform:translate(-60px,-60px)"></div>`;
    else if (S.tool === 'shape') html = `<div class="wb-ghost-shape${S.shapeKind === 'ellipse' ? ' is-ellipse' : ''}" style="transform:translate(-55px,-38px)"></div>`;
    else if (S.tool === 'frame') html = `<div class="wb-ghost-frame" style="transform:translate(-80px,-55px)"></div>`;
    else if (S.tool === 'text') html = `<div class="wb-ghost-text" style="transform:translate(10px,-14px)">Nhập chữ…</div>`;
    else if (S.tool === 'comment') html = `<div class="wb-ghost-pin" style="transform:translate(0,-28px)">${ICONS.comment}</div>`;
    else if (S.tool === 'line' || S.tool === 'pen') html = `<div class="wb-ghost-dot" style="background:${S.tool === 'pen' ? S.penColor : '#b91c1c'}"></div>`;
    if (!html) { ghost.hidden = true; return; }
    ghost.innerHTML = html;
    ghost.style.transform = `translate(${x}px, ${y}px)`;
    ghost.hidden = false;
  }

  // ---------- Bảng phụ (Flyout): Hình khối, Bút, Thêm, Xuất, Chia sẻ ----------
  function closeFlyout() { S.flyout = null; flyout.hidden = true; }
  function openFlyout(kind, anchorEl) {
    if (S.flyout === kind && !flyout.hidden) return closeFlyout();
    S.flyout = kind;
    if (kind === 'shape') {
      flyout.innerHTML = `<div class="wb-flyout-title">Chọn hình khối</div><div class="wb-shape-grid">` +
        SHAPES.map(([id, name, ic]) => `<button type="button" data-shape="${id}" class="${S.shapeKind === id ? 'is-on' : ''}" title="${esc(name)}" aria-label="${esc(name)}">${ICONS[ic]}</button>`).join('') +
        `</div>`;
    } else if (kind === 'pen') {
      flyout.innerHTML = `<div class="wb-flyout-title">Công cụ vẽ tay</div><div class="wb-menu-list">` +
        `<button type="button" class="wb-menu-item" data-pen-mode="pen" title="Bút mực" aria-label="Bút mực"><span class="wb-menu-left">${ICONS.pen} Bút mực</span></button>` +
        `<button type="button" class="wb-menu-item" data-pen-mode="highlighter" title="Bút dạ quang" aria-label="Bút dạ quang"><span class="wb-menu-left">${ICONS.highlighter} Bút dạ quang</span></button>` +
        `<button type="button" class="wb-menu-item" data-pen-mode="eraser" title="Tẩy nét vẽ" aria-label="Tẩy nét vẽ"><span class="wb-menu-left">${ICONS.eraser} Tẩy nét vẽ</span></button>` +
        `</div>`;
    } else if (kind === 'more') {
      flyout.innerHTML = `<div class="wb-flyout-title">Tiện ích bảng trắng</div><div class="wb-menu-list">` +
        `<button type="button" class="wb-menu-item" data-more="fit" title="Thu phóng vừa màn hình" aria-label="Thu phóng vừa màn hình"><span class="wb-menu-left">${ICONS.fit} Vừa màn hình</span><kbd>Shift+1</kbd></button>` +
        `<button type="button" class="wb-menu-item" data-more="minimap" title="Bật / tắt bản đồ thu nhỏ" aria-label="Bật / tắt bản đồ thu nhỏ"><span class="wb-menu-left">${ICONS.minimap} Bản đồ thu nhỏ</span><kbd>M</kbd></button>` +
        `<button type="button" class="wb-menu-item" data-more="survey" title="Đồng bộ lại phiếu khảo sát" aria-label="Đồng bộ lại phiếu khảo sát"><span class="wb-menu-left">${ICONS.template} Đồng bộ khảo sát</span></button>` +
        `</div>`;
    } else if (kind === 'export') {
      flyout.innerHTML = `<div class="wb-flyout-title">Xuất bảng trắng</div><div class="wb-menu-list">` +
        `<button type="button" class="wb-menu-item" data-export="png" title="Xuất ảnh PNG cả bảng" aria-label="Xuất ảnh PNG cả bảng"><span class="wb-menu-left">${ICONS.export} Xuất ảnh PNG cả bảng</span></button>` +
        `</div>`;
    } else if (kind === 'share') {
      flyout.innerHTML = `<div class="wb-flyout-title">Chia sẻ bảng trắng</div><div class="wb-menu-list">` +
        `<button type="button" class="wb-menu-item" data-share="copy-board" title="Sao chép liên kết bảng" aria-label="Sao chép liên kết bảng"><span class="wb-menu-left">${ICONS.link} Sao chép liên kết bảng</span></button>` +
        `</div>`;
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
    } else {
      flyout.style.left = '';
      flyout.style.top = '';
      flyout.style.transform = '';
    }
  }

  $('wb-btn-export').addEventListener('click', e => { e.stopPropagation(); openFlyout('export', e.currentTarget); });
  $('wb-btn-share').addEventListener('click', e => { e.stopPropagation(); openFlyout('share', e.currentTarget); });
  flyout.addEventListener('pointerdown', e => e.stopPropagation());
  flyout.addEventListener('click', async e => {
    const sh = e.target.closest('[data-shape]')?.dataset.shape;
    if (sh) { S.shapeKind = sh; setTool('shape'); closeFlyout(); return; }
    const pm = e.target.closest('[data-pen-mode]')?.dataset.penMode;
    if (pm) { S.penMode = pm; setTool('pen'); closeFlyout(); return; }
    const mr = e.target.closest('[data-more]')?.dataset.more;
    if (mr === 'fit') { fit(); closeFlyout(); return; }
    if (mr === 'minimap') { S.minimap = !S.minimap; render(); closeFlyout(); return; }
    if (mr === 'survey') { if (S.pid) syncSurvey(S.pid, projects.find(p => p.id === S.pid)?.name || ''); closeFlyout(); return; }
    const ex = e.target.closest('[data-export]')?.dataset.export;
    if (ex === 'png') { closeFlyout(); exportBoardPng(); return; }
    const sr = e.target.closest('[data-share]')?.dataset.share;
    if (sr === 'copy-board') {
      closeFlyout();
      try { await navigator.clipboard.writeText(location.href); Shell.toast('Đã sao chép liên kết bảng.'); }
      catch { Shell.toast('Liên kết: ' + location.href); }
    }
  });

  // Xuất nhanh PNG từ canvas
  function exportBoardPng() {
    const b = bounds();
    if (!b) return Shell.toast('Bảng đang trống, chưa có nội dung để xuất.');
    const pad = 48, W = Math.min(4096, Math.round(b.x1 - b.x0 + pad * 2)), H = Math.min(4096, Math.round(b.y1 - b.y0 + pad * 2));
    const s = Math.min(1, 4096 / Math.max(b.x1 - b.x0 + pad * 2, b.y1 - b.y0 + pad * 2));
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.scale(s, s);
    ctx.translate(-b.x0 + pad, -b.y0 + pad);
    ctx.fillStyle = '#fafaf8';
    ctx.fillRect(b.x0 - pad, b.y0 - pad, (b.x1 - b.x0) + pad * 2, (b.y1 - b.y0) + pad * 2);
    for (const it of S.items) {
      if (it.t === 'note') {
        ctx.fillStyle = it.color || NOTE_COLORS[0];
        ctx.fillRect(it.x, it.y, it.w, it.h);
        ctx.fillStyle = it.color === '#1e293b' ? '#f8fafc' : '#1f2937';
        ctx.font = `${it.bold ? '700' : '400'} ${it.size || 22}px Roboto, sans-serif`;
        String(it.text || '').split('\n').forEach((ln, idx) => ctx.fillText(ln, it.x + 16, it.y + 36 + idx * (it.size || 22) * 1.3));
      } else if (it.t === 'text') {
        ctx.fillStyle = it.color || INK_COLORS[0];
        ctx.font = `${it.bold ? '700' : '500'} ${it.size || 28}px Roboto, sans-serif`;
        String(it.text || '').split('\n').forEach((ln, idx) => ctx.fillText(ln, it.x, it.y + (it.size || 28) + idx * (it.size || 28) * 1.3));
      } else if (it.t === 'line') {
        const [[x1, y1], [x2, y2]] = it.pts;
        ctx.strokeStyle = it.color || '#111827'; ctx.lineWidth = it.size || 3;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
    }
    const a = document.createElement('a');
    a.download = (S.pid || 'bang-trang') + '.png';
    a.href = cv.toDataURL('image/png');
    a.click();
    Shell.toast('Đã xuất ảnh PNG.');
  }

  // ---------- Thanh ngữ cảnh khi chọn (Miro Context Bar) ----------
  function barBtn(act, iconOrText, label, cls = '') {
    return `<button type="button" data-bar="${act}" class="${cls}" title="${esc(label)}" aria-label="${esc(label)}">${iconOrText}</button>`;
  }

  function placeBar() {
    const list = [...S.sel].map(byIdItem).filter(Boolean);
    if (!list.length || S.drag || S.editing) { bar.hidden = true; S.barPop = null; return; }
    const one = list.length === 1 ? list[0] : null, t = one?.t;
    const allLocked = list.every(it => it.locked);
    const hasGroup = list.some(it => it.groupId);

    if (allLocked) {
      bar.innerHTML = barBtn('lock', ICONS.lock, 'Mở khoá đối tượng (Ctrl+Shift+L)', 'is-on') +
        (one ? barBtn('copy-link', ICONS.link, 'Sao chép liên kết tới đối tượng') : '');
    } else {
      const parts = [];
      // Màu nền / màu mực
      if (t === 'note' || t === 'text' || t === 'line') {
        const palette = t === 'note' ? NOTE_COLORS : INK_COLORS;
        const curColor = one.color || palette[0];
        parts.push(barBtn('pop-fill', `<span class="wb-color-dot" style="background:${curColor}"></span>`, t === 'note' ? 'Màu giấy ghi chú' : 'Màu sắc', S.barPop === 'fill' ? 'is-on' : ''));
      }
      // Màu viền, độ dày, kiểu nét
      if (t === 'note' || t === 'text' || t === 'img' || t === 'line') {
        const bc = t === 'line' ? (one.color || '#111827') : (one.borderColor && one.borderColor !== 'transparent' ? one.borderColor : '#64748b');
        parts.push(barBtn('pop-stroke', `<span class="wb-color-ring" style="border-color:${bc}"></span>`, 'Viền / Độ dày / Kiểu nét', S.barPop === 'stroke' ? 'is-on' : ''));
      }
      // Cỡ chữ, B/I/U/S, căn lề
      if (t === 'note' || t === 'text') {
        const sz = one.size || (t === 'note' ? 22 : 28);
        parts.push('<span class="wb-sep" aria-hidden="true"></span>');
        parts.push(barBtn('smaller', 'A−', 'Giảm cỡ chữ'));
        parts.push(`<span class="wb-size-val" title="Cỡ chữ">${Math.round(sz)}</span>`);
        parts.push(barBtn('bigger', 'A+', 'Tăng cỡ chữ'));
        parts.push(barBtn('bold', ICONS.bold, 'Chữ đậm (Ctrl+B)', one.bold ? 'is-on' : ''));
        parts.push(barBtn('italic', ICONS.italic, 'Chữ nghiêng (Ctrl+I)', one.italic ? 'is-on' : ''));
        parts.push(barBtn('underline', ICONS.underline, 'Gạch chân (Ctrl+U)', one.underline ? 'is-on' : ''));
        parts.push(barBtn('pop-align', ICONS[one.align === 'center' ? 'alignC' : one.align === 'right' ? 'alignR' : 'alignL'], 'Căn lề chữ', S.barPop === 'align' ? 'is-on' : ''));
      }
      // Kiểu đầu mũi tên cho đường nối
      if (t === 'line') {
        parts.push('<span class="wb-sep" aria-hidden="true"></span>');
        parts.push(barBtn('pop-arrow', ICONS.arrowHead, 'Kiểu đầu mũi tên', S.barPop === 'arrow' ? 'is-on' : ''));
      }
      parts.push('<span class="wb-sep" aria-hidden="true"></span>');
      if (list.length > 1 || hasGroup) {
        parts.push(barBtn('group', hasGroup ? ICONS.ungroup : ICONS.group, hasGroup ? 'Bỏ nhóm (Ctrl+Shift+G)' : 'Nhóm đối tượng (Ctrl+G)', hasGroup ? 'is-on' : ''));
      }
      parts.push(barBtn('lock', ICONS.unlock, 'Khoá đối tượng (Ctrl+Shift+L)'));
      parts.push(barBtn('front', ICONS.front, 'Đưa lên lớp trên'));
      parts.push(barBtn('back', ICONS.back, 'Đưa xuống lớp dưới'));
      parts.push(barBtn('dup', ICONS.dup, 'Nhân bản (Ctrl+D)'));
      parts.push(barBtn('del', ICONS.del, 'Xoá (Delete)', 'is-danger'));
      parts.push(barBtn('pop-more', ICONS.more, 'Tuỳ chọn khác (…)'));

      let pop = '';
      if (S.barPop === 'fill' && one) {
        const palette = t === 'note' ? NOTE_COLORS : INK_COLORS;
        const cur = (one.color || palette[0]).toLowerCase();
        pop = `<div class="wb-bar-pop" role="region" aria-label="Bảng màu"><div class="wb-sw-grid">` +
          palette.map(c => `<button type="button" class="wb-sw${cur === c.toLowerCase() ? ' is-on' : ''}" style="background:${c}" data-color="${c}" title="Màu ${c}" aria-label="Màu ${c}"></button>`).join('') +
          `</div></div>`;
      } else if (S.barPop === 'stroke' && one) {
        const curB = (one.borderColor || 'transparent').toLowerCase();
        pop = `<div class="wb-bar-pop" role="region" aria-label="Viền và kiểu nét">` +
          (t !== 'line' ? `<div class="wb-sw-grid">` +
            `<button type="button" class="wb-sw is-none${curB === 'transparent' ? ' is-on' : ''}" data-border-color="transparent" title="Không viền" aria-label="Không viền"></button>` +
            INK_COLORS.slice(0, 7).map(c => `<button type="button" class="wb-sw${curB === c.toLowerCase() ? ' is-on' : ''}" style="background:${c}" data-border-color="${c}" title="Viền ${c}" aria-label="Viền ${c}"></button>`).join('') +
            `</div>` : '') +
          `<div class="wb-stroke-row">` +
          [1, 2, 4, 6].map(w => `<button type="button" data-stroke-w="${w}" class="${(t === 'line' ? (one.size || 3) : (one.borderWidth || 0)) === w ? 'is-on' : ''}" title="Độ dày ${w}px" aria-label="Độ dày ${w}px">${w}px</button>`).join('') +
          `</div><div class="wb-stroke-row">` +
          [['solid', 'Liền'], ['dashed', 'Đứt'], ['dotted', 'Chấm']].map(([d, lb]) => `<button type="button" data-dash="${d}" class="${(one.dash || 'solid') === d ? 'is-on' : ''}" title="Nét ${lb}" aria-label="Nét ${lb}">${lb}</button>`).join('') +
          `</div></div>`;
      } else if (S.barPop === 'align' && one) {
        pop = `<div class="wb-bar-pop" role="region" aria-label="Căn lề"><div class="wb-stroke-row" style="margin:0;padding:0;border:0">` +
          [['left', 'alignL', 'Căn trái'], ['center', 'alignC', 'Căn giữa'], ['right', 'alignR', 'Căn phải']].map(([al, ic, lb]) =>
            `<button type="button" data-align="${al}" class="${(one.align || 'left') === al ? 'is-on' : ''}" title="${lb}" aria-label="${lb}">${ICONS[ic]}</button>`
          ).join('') +
          `<button type="button" data-bar="strike" class="${one.strike ? 'is-on' : ''}" title="Gạch ngang chữ" aria-label="Gạch ngang chữ">${ICONS.strike}</button>` +
          `</div></div>`;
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
      } else if (S.barPop === 'more') {
        pop = `<div class="wb-bar-pop" role="region" aria-label="Thêm tuỳ chọn"><div class="wb-menu-list">` +
          (one ? `<button type="button" class="wb-menu-item" data-bar="copy-link" title="Sao chép liên kết tới đối tượng" aria-label="Sao chép liên kết tới đối tượng"><span class="wb-menu-left">${ICONS.link} Copy link tới đối tượng</span></button>` : '') +
          `<button type="button" class="wb-menu-item" data-bar="dup" title="Nhân bản (Ctrl+D)" aria-label="Nhân bản (Ctrl+D)"><span class="wb-menu-left">${ICONS.dup} Nhân bản</span><kbd>Ctrl+D</kbd></button>` +
          `<button type="button" class="wb-menu-item" data-bar="del" title="Xoá (Delete)" aria-label="Xoá (Delete)"><span class="wb-menu-left">${ICONS.del} Xoá đối tượng</span><kbd>Del</kbd></button>` +
          `</div></div>`;
      }
      bar.innerHTML = parts.join('') + pop;
    }

    bar.hidden = false;
    const b = bounds(list), [sx, sy] = toScreen(b.x0, b.y0), [ex, ey] = toScreen(b.x1, b.y1), r = board.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.width - bar.offsetWidth - 8, r.left + (sx + ex) / 2 - bar.offsetWidth / 2));
    let top = r.top + sy - bar.offsetHeight - 14;
    if (top < 62) top = Math.min(r.height - bar.offsetHeight - 68, r.top + ey + 14);
    bar.style.left = Math.round(left) + 'px';
    bar.style.top = Math.max(62, Math.round(top)) + 'px';
  }

  bar.addEventListener('pointerdown', e => e.stopPropagation());
  bar.addEventListener('click', async e => {
    const list = [...S.sel].map(byIdItem).filter(Boolean);
    if (!list.length) return;
    const c = e.target.closest('[data-color]')?.dataset.color;
    if (c) { S.barPop = null; return change(() => list.forEach(it => { it.color = c; })); }
    const bc = e.target.closest('[data-border-color]')?.dataset.borderColor;
    if (bc) return change(() => list.forEach(it => { it.borderColor = bc; if (bc !== 'transparent' && !it.borderWidth) it.borderWidth = 2; }));
    const sw = e.target.closest('[data-stroke-w]')?.dataset.strokeW;
    if (sw) return change(() => list.forEach(it => {
      const n = Number(sw);
      if (it.t === 'line') it.size = n;
      else { it.borderWidth = n; if (!it.borderColor || it.borderColor === 'transparent') it.borderColor = '#1e293b'; }
    }));
    const dsh = e.target.closest('[data-dash]')?.dataset.dash;
    if (dsh) return change(() => list.forEach(it => { it.dash = dsh === 'solid' ? undefined : dsh; }));
    const al = e.target.closest('[data-align]')?.dataset.align;
    if (al) { S.barPop = null; return change(() => list.forEach(it => { it.align = al; })); }
    const aStart = e.target.closest('[data-arrow-start]')?.dataset.arrowStart;
    if (aStart) return change(() => list.forEach(it => { if (it.t === 'line') it.arrowStart = aStart; }));
    const aEnd = e.target.closest('[data-arrow-end]')?.dataset.arrowEnd;
    if (aEnd) return change(() => list.forEach(it => { if (it.t === 'line') { it.arrowEnd = aEnd; it.arrow = aEnd !== 'none'; } }));

    const act = e.target.closest('[data-bar]')?.dataset.bar;
    if (!act) return;
    if (act.startsWith('pop-')) { const p = act.slice(4); S.barPop = S.barPop === p ? null : p; return placeBar(); }
    if (act === 'del') return removeSel();
    if (act === 'dup') return duplicate();
    if (act === 'bold' || act === 'italic' || act === 'underline' || act === 'strike') return change(() => { const v = !list[0][act]; list.forEach(it => { it[act] = v || undefined; }); });
    if (act === 'smaller' || act === 'bigger') return change(() => list.forEach(it => { const d = {note: 22, text: 28, line: 3}[it.t] || 22; it.size = Math.max(it.t === 'line' ? 1 : 10, Math.round((it.size || d) * (act === 'bigger' ? 1.2 : 0.84))); }));
    if (act === 'front' || act === 'back') return change(() => { const rest = S.items.filter(it => !S.sel.has(it.id)); S.items = act === 'front' ? [...rest, ...list] : [...list, ...rest]; });
    if (act === 'lock') return change(() => { const lock = !list.every(it => it.locked); list.forEach(it => { it.locked = lock || undefined; }); S.barPop = null; });
    if (act === 'group') return toggleGroup();
    if (act === 'copy-link' && list[0]) {
      S.barPop = null; placeBar();
      const u = new URL(location.href); u.searchParams.set('focus', list[0].id);
      try { await navigator.clipboard.writeText(u.toString()); Shell.toast('Đã sao chép liên kết tới đối tượng.'); }
      catch { Shell.toast('Liên kết: ' + u.toString()); }
    }
  });

  function toggleGroup() {
    const list = [...S.sel].map(byIdItem).filter(it => it && !it.locked);
    if (!list.length) return;
    const hasGroup = list.some(it => it.groupId);
    if (hasGroup) change(() => list.forEach(it => { delete it.groupId; }));
    else if (list.length > 1) { const gid = 'grp-' + uid(); change(() => list.forEach(it => { it.groupId = gid; })); }
  }

  // ---------- Hoàn tác + Lưu ----------
  const snap = () => JSON.stringify(S.items);
  function pushHist(before) { S.hist.push(before); if (S.hist.length > 100) S.hist.shift(); S.fut = []; }
  function change(fn) { const before = snap(); fn(); if (snap() !== before) { pushHist(before); save(); } render(); }
  function undo() { if (!S.hist.length) return; S.fut.push(snap()); S.items = JSON.parse(S.hist.pop()); S.sel.clear(); S.barPop = null; save(); render(); }
  function redo() { if (!S.fut.length) return; S.hist.push(snap()); S.items = JSON.parse(S.fut.pop()); S.sel.clear(); S.barPop = null; save(); render(); }
  function removeSel() {
    const unlocked = [...S.sel].filter(id => !byIdItem(id)?.locked);
    if (unlocked.length) change(() => { const rm = new Set(unlocked); S.items = S.items.filter(it => !rm.has(it.id)); S.sel.clear(); S.barPop = null; });
  }
  function duplicate() {
    const copies = [...S.sel].map(byIdItem).filter(it => it && it.t !== 'survey' && !it.locked)
      .map(it => ({...JSON.parse(JSON.stringify(it)), id: uid(), x: it.x + 30, y: it.y + 30, ...(it.pts ? {pts: it.pts.map(p => [p[0] + 30, p[1] + 30])} : {})}));
    if (copies.length) change(() => { S.items.push(...copies); S.sel = new Set(copies.map(c => c.id)); });
  }

  let saveTimer = 0;
  function save() { if (!S.pid) return; clearTimeout(saveTimer); Shell.saveStatus($('save-status'), 'saving'); saveTimer = setTimeout(post, 800); }
  async function post(force = false) {
    const pid = S.pid;
    try {
      const res = await Shell.api('/api/boards/' + encodeURIComponent(pid), {method: 'POST', body: {items: S.items, baseAt: S.updatedAt, force}});
      if (pid === S.pid) S.updatedAt = res.updatedAt;
      Shell.saveStatus($('save-status'), 'saved');
    } catch (error) {
      if (error.status === 409) {
        if (await Shell.ask({title: 'Bảng đã được sửa ở nơi khác', message: 'Máy hoặc tab khác vừa lưu bản mới hơn. Ghi đè bằng bản trên máy này?\nChọn Huỷ: tải lại bản mới nhất (bỏ thay đổi vừa rồi).', okText: 'Ghi đè', danger: true})) return post(true);
        return open(pid);
      }
      Shell.saveStatus($('save-status'), 'error');
      Shell.toast('Không lưu được bảng: ' + error.message);
    }
  }

  // ---------- Sửa chữ trực tiếp ----------
  function startEdit(id, selectAll) {
    const it = byIdItem(id), el = world.querySelector(`[data-id="${id}"]`);
    if (!it || !el || it.locked || (it.t !== 'note' && it.t !== 'text')) return;
    S.sel = new Set([id]); S.barPop = null; render();
    const node = world.querySelector(`[data-id="${id}"]`);
    S.editing = {id, before: snap()};
    bar.hidden = true;
    ghost.hidden = true;
    node.contentEditable = 'true';
    node.focus();
    const range = document.createRange(); range.selectNodeContents(node); if (!selectAll) range.collapse(false);
    getSelection().removeAllRanges(); getSelection().addRange(range);
    node.addEventListener('blur', () => {
      const ed = S.editing; S.editing = null;
      const cur = byIdItem(id);
      if (cur) { cur.text = node.innerText.replace(/\n$/, ''); if (cur.t === 'text') cur.h = node.offsetHeight; }
      if (cur?.t === 'text' && !cur.text.trim()) S.items = S.items.filter(x => x.id !== id);
      if (snap() !== ed.before) { pushHist(ed.before); save(); }
      render();
    }, {once: true});
    node.addEventListener('keydown', e => { if (e.key === 'Escape') node.blur(); e.stopPropagation(); });
  }

  function addAt(t, [x, y]) {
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

  // ---------- Ảnh: chọn tệp, dán, kéo thả ----------
  async function addImages(files, at) {
    files = [...files].filter(f => /^image\//.test(f.type));
    if (!files.length || !S.pid) return S.pid || Shell.toast('Chọn dự án trước.');
    Shell.toast('Đang tải ' + files.length + ' ảnh lên…');
    const added = [];
    for (const [i, file] of files.entries()) {
      try {
        const {full} = await window.GDHomeImages.compress(file);
        const res = await window.GDHomeImages.uploadAsset(full, Shell.authHeaders), name = typeof res === 'string' ? res : res?.name;
        const bm = await createImageBitmap(full), s = Math.min(1, 600 / bm.width), w = Math.round(bm.width * s), h = Math.round(bm.height * s);
        bm.close?.();
        added.push({id: uid(), t: 'img', name, x: Math.round(at[0] - w / 2 + i * 40), y: Math.round(at[1] - h / 2 + i * 40), w, h});
      } catch (error) { Shell.toast('Không tải được ảnh ' + file.name + ': ' + error.message); }
    }
    if (added.length) change(() => { S.items.push(...added); S.sel = new Set(added.map(a => a.id)); });
  }
  const pointerWorld = () => S.ptr ? toWorld(S.ptr.x, S.ptr.y) : (r => toWorld(r.left + r.width / 2, r.top + r.height / 2))(board.getBoundingClientRect());
  fileInput.addEventListener('change', () => { const files = [...fileInput.files]; fileInput.value = ''; addImages(files, pointerWorld()); });
  board.addEventListener('dragover', e => { e.preventDefault(); });
  board.addEventListener('drop', e => { e.preventDefault(); addImages(e.dataTransfer.files, toWorld(e.clientX, e.clientY)); });
  window.addEventListener('paste', e => {
    if (S.editing || !S.pid || e.target.closest?.('input,textarea,select,[contenteditable=true]') || Shell.clipboardFiles(e.clipboardData).length) return;
    const text = e.clipboardData.getData('text/plain').trim();
    if (!text) return;
    e.preventDefault();
    const [x, y] = pointerWorld();
    change(() => { const it = {id: uid(), t: 'text', x: Math.round(x), y: Math.round(y), w: 420, h: 40, text: text.slice(0, 8000), color: INK_COLORS[1], size: 22}; S.items.push(it); S.sel = new Set([it.id]); });
  });

  // ---------- Chuột / Chạm / Công cụ ----------
  function setTool(t) {
    S.tool = t;
    S.barPop = null;
    toolsEl.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('is-on', b.dataset.tool === t));
    board.className = 'wb-board tool-' + t + (S.space ? ' is-space' : '');
    updateGhost();
  }

  board.addEventListener('pointermove', e => {
    S.ptr = {x: e.clientX, y: e.clientY};
    updateGhost();
  }, {passive: true});
  board.addEventListener('pointerleave', () => { ghost.hidden = true; });

  board.addEventListener('pointerdown', e => {
    closeFlyout();
    S.barPop = null;
    if (S.editing && e.target.closest('[contenteditable=true]')) return;
    if (e.button === 2) return;
    S.touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (S.touches.size === 2) { const [a, b] = [...S.touches.values()]; S.drag = {type: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1])}; return; }
    if (S.editing) document.activeElement?.blur();
    if (!S.pid) return;
    board.setPointerCapture(e.pointerId);
    board.focus({preventScroll: true});
    ghost.hidden = true;

    const w = toWorld(e.clientX, e.clientY), before = snap(), h = e.target.closest('[data-h]')?.dataset.h;
    const hitId = e.target.closest('[data-id]')?.dataset.id;

    // Pan bằng chuột giữa, giữ phím Space, hoặc công cụ Bàn tay (H)
    if (e.button === 1 || S.space || S.tool === 'hand') {
      S.drag = {type: 'pan', sx: e.clientX, sy: e.clientY, v: {...S.view}};
      board.classList.add('is-panning');
      return;
    }
    if (h) {
      const it = byIdItem([...S.sel][0]);
      if (it && !it.locked) { S.drag = {type: h === 'se' ? 'resize' : 'pt', h, it, base: JSON.parse(JSON.stringify(it)), w, before, hgt: elH(it)}; return; }
    }
    if (S.tool === 'note' || S.tool === 'text') { e.preventDefault(); addAt(S.tool, w); return; }
    if (S.tool === 'line') {
      const p0 = [Math.round(w[0]), Math.round(w[1])];
      const it = {id: uid(), t: 'line', x: 0, y: 0, w: 1, h: 1, pts: [p0, p0], arrow: true, arrowEnd: 'arrow', color: INK_COLORS[0], size: 3};
      S.items.push(it);
      S.drag = {type: 'pt', h: 'p1', it, base: JSON.parse(JSON.stringify(it)), w: p0, before, fresh: true};
      return;
    }
    if (hitId) {
      const hitItem = byIdItem(hitId);
      const grpIds = hitItem?.groupId ? S.items.filter(x => x.groupId === hitItem.groupId).map(x => x.id) : [hitId];
      if (e.shiftKey) {
        const has = S.sel.has(hitId);
        grpIds.forEach(id => has ? S.sel.delete(id) : S.sel.add(id));
      } else if (!S.sel.has(hitId)) {
        S.sel = new Set(grpIds);
      }
      const movable = [...S.sel].map(byIdItem).filter(it => it && !it.locked);
      if (movable.length) S.drag = {type: 'move', w, before, base: new Map(movable.map(it => [it.id, JSON.parse(JSON.stringify(it))]))};
      render();
      return;
    }
    // Trên điện thoại (chạm 1 ngón vào nền): pan cho tự nhiên; trên máy tính công cụ Chọn: kéo khung chọn (kiểu Miro)
    if (e.pointerType === 'touch' && !e.shiftKey) {
      S.drag = {type: 'pan', sx: e.clientX, sy: e.clientY, v: {...S.view}, clear: true};
      return;
    }
    S.drag = {type: 'box', a: w, b: w, additive: e.shiftKey, prev: new Set(S.sel)};
    if (!e.shiftKey && S.sel.size) { S.sel.clear(); render(); }
  });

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
    const w = toWorld(e.clientX, e.clientY), dx = w[0] - d.w?.[0], dy = w[1] - d.w?.[1];
    d.moved = true;
    if (d.type === 'box') d.b = w;
    else if (d.type === 'move') {
      for (const [id, b] of d.base) {
        const it = byIdItem(id);
        if (!it) continue;
        it.x = Math.round(b.x + dx);
        it.y = Math.round(b.y + dy);
        if (b.pts) it.pts = b.pts.map(p => [Math.round(p[0] + dx), Math.round(p[1] + dy)]);
      }
    } else if (d.type === 'pt') {
      const i = Number(d.h[1]), p = [Math.round(d.base.pts[i][0] + dx), Math.round(d.base.pts[i][1] + dy)];
      if (e.shiftKey) { const o = d.base.pts[1 - i]; if (Math.abs(p[0] - o[0]) > Math.abs(p[1] - o[1])) p[1] = o[1]; else p[0] = o[0]; }
      d.it.pts[i] = p;
    } else if (d.type === 'resize') {
      const b = d.base, w2 = Math.max(30, Math.round(b.w + dx));
      d.it.w = w2;
      if (b.t === 'img') d.it.h = Math.round(w2 * b.h / b.w);
      else if (b.t === 'note') d.it.h = Math.max(30, Math.round(d.hgt + dy));
    }
    render();
  });

  function endDrag(e) {
    S.touches.delete(e.pointerId);
    const d = S.drag;
    if (!d || (d.type === 'pinch' && S.touches.size)) return;
    S.drag = null;
    board.classList.remove('is-panning');
    if (d.type === 'pan') { if (d.clear && !d.moved && S.sel.size) { S.sel.clear(); render(); } return; }
    if (d.type === 'box') {
      if (Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) < 4) {
        if (!d.additive) S.sel.clear();
        return render();
      }
      const x0 = Math.min(d.a[0], d.b[0]), x1 = Math.max(d.a[0], d.b[0]), y0 = Math.min(d.a[1], d.b[1]), y1 = Math.max(d.a[1], d.b[1]);
      const hits = S.items.filter(it => { const b = bounds([it]); return b && b.x0 <= x1 && b.x1 >= x0 && b.y0 <= y1 && b.y1 >= y0; }).map(it => it.id);
      S.sel = d.additive ? new Set([...d.prev, ...hits]) : new Set(hits);
      return render();
    }
    if (d.fresh) {
      const [[ax, ay], [bx, by]] = d.it.pts;
      if (Math.hypot(bx - ax, by - ay) < 8) { S.items = S.items.filter(it => it !== d.it); return render(); }
      setTool('select'); S.sel = new Set([d.it.id]);
    }
    if (d.moved && snap() !== d.before) { pushHist(d.before); save(); }
    render();
    updateGhost();
  }
  board.addEventListener('pointerup', endDrag);
  board.addEventListener('pointercancel', endDrag);

  board.addEventListener('dblclick', e => {
    if (!S.pid || S.editing) return;
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (id) return startEdit(id, false);
    addAt('text', toWorld(e.clientX, e.clientY));
  });

  board.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey || !e.deltaX) zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
    else { S.view.x -= e.deltaX; S.view.y -= e.deltaY; applyView(); }
  }, {passive: false});

  // ---------- Phím tắt ----------
  document.addEventListener('keydown', e => {
    if (S.editing || e.target.closest?.('input,textarea,select,[contenteditable=true],dialog')) return;
    if (e.code === 'Space' && !S.space) { e.preventDefault(); S.space = true; board.classList.add('is-space'); return; }
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (ctrl && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (ctrl && k === 'y') { e.preventDefault(); redo(); }
    else if (ctrl && k === 'd') { e.preventDefault(); duplicate(); }
    else if (ctrl && k === 'a') { e.preventDefault(); S.sel = new Set(S.items.map(it => it.id)); render(); }
    else if (ctrl && k === 'g') { e.preventDefault(); toggleGroup(); }
    else if (ctrl && e.shiftKey && k === 'l') {
      e.preventDefault();
      const list = [...S.sel].map(byIdItem).filter(Boolean);
      if (list.length) change(() => { const lk = !list.every(i => i.locked); list.forEach(i => { i.locked = lk || undefined; }); });
    }
    else if (ctrl && (k === 'b' || k === 'i' || k === 'u')) {
      const prop = {b: 'bold', i: 'italic', u: 'underline'}[k];
      const list = [...S.sel].map(byIdItem).filter(it => it && !it.locked && (it.t === 'note' || it.t === 'text'));
      if (list.length) { e.preventDefault(); change(() => { const v = !list[0][prop]; list.forEach(it => { it[prop] = v || undefined; }); }); }
    }
    else if (ctrl && k === '0') { e.preventDefault(); const r = board.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1 / S.view.k); }
    else if (ctrl) return;
    else if (e.shiftKey && (e.key === '!' || e.code === 'Digit1')) { e.preventDefault(); fit(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); }
    else if (e.key === 'Escape') { closeFlyout(); S.barPop = null; S.sel.clear(); setTool('select'); render(); }
    else if (e.key === 'Enter' && S.sel.size === 1) { e.preventDefault(); startEdit([...S.sel][0], false); }
    else if (k === 'm') { S.minimap = !S.minimap; render(); }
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
    if (!S.flyout || flyout.hidden) return;
    if (e.target.closest('#wb-flyout, #wb-tools, #wb-btn-export, #wb-btn-share')) return;
    closeFlyout();
  });

  new ResizeObserver(() => applyView()).observe(board);

  // ---------- Phiếu khảo sát: tự vào bảng, cập nhật mỗi lần mở ----------
  async function syncSurvey(pid, name) {
    let info;
    try { info = await Shell.api('/api/surveys/' + encodeURIComponent(pid)); } catch { return; }
    const text = window.GDHomeSurveyData?.summarize(info?.answers, name);
    if (!text || pid !== S.pid) return;
    const cur = S.items.find(it => it.t === 'survey');
    if (cur?.text === text) return;
    if (cur) cur.text = text;
    else { const b = bounds(); S.items.unshift({id: 'survey-' + uid(), t: 'survey', x: b ? Math.round(b.x0 - 720) : 0, y: b ? Math.round(b.y0) : 0, w: 640, h: 400, text}); }
    save(); render();
    if (!cur) fit();
    Shell.toast(cur ? 'Đã cập nhật phiếu khảo sát mới nhất vào bảng.' : 'Đã thêm phiếu khảo sát của dự án vào bảng.');
  }

  // ---------- Dự án ----------
  let projects = [];
  async function open(pid) {
    clearTimeout(saveTimer);
    S.pid = pid; S.items = []; S.sel.clear(); S.hist = []; S.fut = []; S.updatedAt = 0; S.barPop = null; closeFlyout();
    const url = new URL(location.href);
    const focusId = url.searchParams.get('focus') || '';
    pid ? url.searchParams.set('p', pid) : url.searchParams.delete('p');
    history.replaceState(null, '', url);
    try { localStorage.setItem('gd-board-last', pid); } catch { /* bỏ qua */ }
    if (pid) {
      try { const doc = await Shell.api('/api/boards/' + encodeURIComponent(pid)); if (pid !== S.pid) return; S.items = doc.items || []; S.updatedAt = doc.updatedAt || 0; }
      catch (error) { Shell.toast('Không tải được bảng: ' + error.message); }
    }
    Shell.saveStatus($('save-status'), 'saved');
    render();
    const focusItem = focusId && byIdItem(focusId);
    if (focusItem) { S.sel = new Set([focusItem.id]); fit([focusItem]); }
    else fit();
    if (pid) syncSurvey(pid, projects.find(p => p.id === pid)?.name || '');
  }

  async function init() {
    try {
      const data = await Shell.api('/api/project-hub/overview');
      const key = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z]/g, '');
      const stageOf = p => key(p.profile?.stage || (p.profile?.constructionSignedAt ? 'Thi công' : 'Thiết kế'));
      const rank = p => ({thicong: 0, thietke: 1, hoanthanh: 3}[stageOf(p)] ?? 2);
      projects = (data.projects || []).sort((a, b) => rank(a) - rank(b)).map(p => ({id: p.id, name: p.name || p.id, done: stageOf(p) === 'hoanthanh'}));
    } catch (error) { Shell.toast('Không tải được danh sách dự án: ' + error.message); }
    $('wb-project').innerHTML = '<option value="">- Chọn dự án -</option>' + projects.map(p => `<option value="${esc(p.id)}">${esc(p.name)}${p.done ? ' (xong)' : ''}</option>`).join('');
    let last = new URLSearchParams(location.search).get('p') || '';
    try { last ||= localStorage.getItem('gd-board-last') || ''; } catch { /* bỏ qua */ }
    if (!projects.some(p => p.id === last)) last = '';
    $('wb-project').value = last;
    open(last);
  }
  $('wb-project').addEventListener('change', e => open(e.target.value));
  window.GDBoard = {state: S, open, render, fit, setTool};
  init();
})();
