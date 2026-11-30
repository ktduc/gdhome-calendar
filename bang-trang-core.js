/* Bảng trắng (/bang-trang) – Core hình học, icon SVG, đường nối, rút gọn nét bút, smart guides. */
(() => {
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
    routeStraight: svg('<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.8"/><circle cx="19" cy="5" r="1.8"/>'),
    routeElbow: svg('<path d="M5 18h7V6h7"/><circle cx="5" cy="18" r="1.8"/><circle cx="19" cy="6" r="1.8"/>'),
    routeCurve: svg('<path d="M5 18C12 18 12 6 19 6"/><circle cx="5" cy="18" r="1.8"/><circle cx="19" cy="6" r="1.8"/>'),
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
    template: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12"/>'),
    play: svg('<polygon points="6 4 20 12 6 20 6 4"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    close: svg('<path d="M18 6L6 18M6 6l12 12"/>'),
    prev: svg('<path d="M15 18l-6-6 6-6"/>'),
    next: svg('<path d="M9 18l6-6-6-6"/>'),
    zoomIn: svg('<circle cx="11" cy="11" r="7"/><path d="M11 8v6M8 11h6M20 20l-3.5-3.5"/>'),
    replace: svg('<path d="M21 12a9 9 0 0 0-15.5-6.3L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15.5 6.3L21 16"/><path d="M16 16h5v5"/>'),
    copy: svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
    paste: svg('<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>'),
    arrange: svg('<path d="M4 4v16"/><rect x="8" y="6" width="10" height="4" rx="1"/><rect x="8" y="14" width="6" height="4" rx="1"/>'),
    rotate: svg('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'),
    board: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="6.5" y="7.5" width="5" height="4.5" rx="1"/><rect x="13" y="11" width="4.5" height="5.5" rx="1"/>'),
    mindmap: svg('<rect x="3" y="9.5" width="6" height="5" rx="1.5"/><rect x="15" y="4" width="6" height="4.5" rx="1.2"/><rect x="15" y="15.5" width="6" height="4.5" rx="1.2"/><path d="M9 12h3m0 0V6.2h3M12 12v5.8h3"/>'),
    edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    caret: svg('<path d="M7 10l5 5 5-5"/>'),
    topic: svg('<rect x="4" y="7" width="16" height="10" rx="2.5"/><path d="M12 10v4M10 12h4"/>'),
    subtopic: svg('<rect x="3" y="9" width="6.5" height="6" rx="1.5"/><rect x="14" y="9" width="7" height="6" rx="1.5"/><path d="M9.5 12H14M17.5 10.5v3M16 12h3"/>'),
    rel: svg('<circle cx="5" cy="17" r="2"/><circle cx="19" cy="7" r="2"/><path d="M6.8 15.8C10 9 14 15 17.2 8.2" stroke-dasharray="2.5 2.5"/><path d="M15 7h4v4"/>'),
    summary: svg('<path d="M7 5h2a2 2 0 0 1 2 2v3a2 2 0 0 0 2 2 2 2 0 0 0-2 2v3a2 2 0 0 1-2 2H7"/><rect x="15" y="9.5" width="6" height="5" rx="1.2"/>'),
    boundary: svg('<rect x="3.5" y="5.5" width="17" height="13" rx="3.5" stroke-dasharray="3 2.5"/>'),
    marker: svg('<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3" fill="currentColor"/>'),
    zen: svg('<circle cx="12" cy="12" r="8"/><path d="M9 12a3 3 0 0 0 6 0"/>'),
    format: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14.5 4v16"/><path d="M6.5 9h5M6.5 13h5"/>')
  };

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

  // ---------- Hình khối SVG ----------
  function starPoints(w, h, pad) {
    const cx = w / 2, cy = h / 2, rx = (w - pad * 2) / 2, ry = (h - pad * 2) / 2;
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 1 : 0.42;
      pts.push(`${(cx + Math.cos(a) * rx * r).toFixed(1)},${(cy + Math.sin(a) * ry * r).toFixed(1)}`);
    }
    return pts.join(' ');
  }

  function cloudPath(w, h, p) {
    const x0 = p, y0 = p, cw = Math.max(10, w - p * 2), ch = Math.max(10, h - p * 2);
    const sx = u => (x0 + u * cw).toFixed(1), sy = v => (y0 + v * ch).toFixed(1);
    return `M ${sx(0.22)} ${sy(0.82)} L ${sx(0.06)} ${sy(0.96)} L ${sx(0.14)} ${sy(0.76)}` +
      ` C ${sx(0.01)} ${sy(0.68)}, ${sx(0.01)} ${sy(0.42)}, ${sx(0.17)} ${sy(0.38)}` +
      ` C ${sx(0.2)} ${sy(0.12)}, ${sx(0.52)} ${sy(0.06)}, ${sx(0.64)} ${sy(0.26)}` +
      ` C ${sx(0.84)} ${sy(0.2)}, ${sx(0.99)} ${sy(0.38)}, ${sx(0.94)} ${sy(0.58)}` +
      ` C ${sx(0.99)} ${sy(0.76)}, ${sx(0.84)} ${sy(0.86)}, ${sx(0.68)} ${sy(0.82)} Z`;
  }

  function shapeSvg(it) {
    const w = Math.max(10, it.w), h = Math.max(10, it.h);
    const sw = it.borderWidth != null ? it.borderWidth : 2;
    const stroke = sw > 0 ? (it.borderColor && it.borderColor !== 'transparent' ? it.borderColor : '#1e293b') : 'none';
    const fill = it.color === 'transparent' ? 'none' : (it.color || '#ffffff');
    const dash = it.dash === 'dashed' ? ` stroke-dasharray="${sw * 3.5} ${sw * 2.2}"` : it.dash === 'dotted' ? ` stroke-dasharray="${Math.max(1.5, sw)} ${sw * 2.2}"` : '';
    const p = Math.max(2, sw / 2 + 1);
    const attr = `fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"${dash}`;
    const kind = it.shape || 'rect';
    let elem = '';
    if (kind === 'round') elem = `<rect x="${p}" y="${p}" width="${w - p * 2}" height="${h - p * 2}" rx="${Math.min(20, (w - p * 2) / 4, (h - p * 2) / 4)}" ${attr}/>`;
    else if (kind === 'ellipse') elem = `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${(w - p * 2) / 2}" ry="${(h - p * 2) / 2}" ${attr}/>`;
    else if (kind === 'triangle') elem = `<polygon points="${w / 2},${p} ${w - p},${h - p} ${p},${h - p}" ${attr}/>`;
    else if (kind === 'diamond') elem = `<polygon points="${w / 2},${p} ${w - p},${h / 2} ${w / 2},${h - p} ${p},${h / 2}" ${attr}/>`;
    else if (kind === 'star') elem = `<polygon points="${starPoints(w, h, p)}" ${attr}/>`;
    else if (kind === 'arrow') elem = `<polygon points="${p},${h * 0.3} ${w * 0.62},${h * 0.3} ${w * 0.62},${p} ${w - p},${h / 2} ${w * 0.62},${h - p} ${w * 0.62},${h * 0.7} ${p},${h * 0.7}" ${attr}/>`;
    else if (kind === 'cloud') elem = `<path d="${cloudPath(w, h, p)}" ${attr}/>`;
    else elem = `<rect x="${p}" y="${p}" width="${w - p * 2}" height="${h - p * 2}" rx="2" ${attr}/>`;
    return `<svg class="wb-shape-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${elem}</svg>`;
  }

  // ---------- Điểm neo giữa 4 cạnh đối tượng (có tính xoay rot) ----------
  const CONNECTABLE = new Set(['note', 'shape', 'img', 'text', 'frame', 'survey']);
  function rotVec(vx, vy, deg) {
    if (!deg) return [vx, vy];
    const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    return [vx * c - vy * s, vx * s + vy * c];
  }

  function itemPorts(it, hOverride) {
    if (!it || !CONNECTABLE.has(it.t)) return null;
    const h = hOverride || it.h || 40;
    const cx = it.x + it.w / 2, cy = it.y + h / 2, deg = it.rot || 0;
    const mk = (ox, oy, nx, ny) => {
      const [rx, ry] = rotVec(ox, oy, deg);
      const [rnx, rny] = rotVec(nx, ny, deg);
      return {x: Math.round((cx + rx) * 10) / 10, y: Math.round((cy + ry) * 10) / 10, nx: rnx, ny: rny};
    };
    return {
      n: mk(0, -h / 2, 0, -1),
      e: mk(it.w / 2, 0, 1, 0),
      s: mk(0, h / 2, 0, 1),
      w: mk(-it.w / 2, 0, -1, 0)
    };
  }

  function snapAnchor(items, pt, getH, maxDist = 28, skipId = '') {
    let best = null, bestD = maxDist;
    // Duyệt từ trên xuống dưới (lớp trên ưu tiên trước, bỏ qua frame nếu có đối tượng con ở trên)
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (!CONNECTABLE.has(it.t) || it.id === skipId) continue;
      const h = getH(it);
      const ports = itemPorts(it, h);
      for (const [port, info] of Object.entries(ports)) {
        const d = Math.hypot(pt[0] - info.x, pt[1] - info.y);
        if (d < bestD) { bestD = d; best = {id: it.id, port, x: info.x, y: info.y}; }
      }
      if (!best && it.t !== 'frame') {
        // Nếu chuột nằm bên trong hình khối/ghi chú: lấy điểm neo cạnh gần nhất
        const cx = it.x + it.w / 2, cy = it.y + h / 2;
        const [lx, ly] = rotVec(pt[0] - cx, pt[1] - cy, -(it.rot || 0));
        if (Math.abs(lx) <= it.w / 2 && Math.abs(ly) <= h / 2) {
          let near = null, nd = Infinity;
          for (const [port, info] of Object.entries(ports)) {
            const d = Math.hypot(pt[0] - info.x, pt[1] - info.y);
            if (d < nd) { nd = d; near = {id: it.id, port, x: info.x, y: info.y}; }
          }
          if (near) return near;
        }
      }
    }
    return best;
  }

  // ---------- Đường đi của Connector (straight / elbow / curve) ----------
  function connectorGeom(it, byId, getH) {
    let [p1, p2] = it.pts || [[0, 0], [100, 100]];
    let n1 = null, n2 = null;
    if (it.from?.id) {
      const src = byId(it.from.id), ports = src && itemPorts(src, getH(src));
      const p = ports?.[it.from.port];
      if (p) { p1 = [p.x, p.y]; n1 = [p.nx, p.ny]; it.pts[0] = p1; }
    }
    if (it.to?.id) {
      const dst = byId(it.to.id), ports = dst && itemPorts(dst, getH(dst));
      const p = ports?.[it.to.port];
      if (p) { p2 = [p.x, p.y]; n2 = [p.nx, p.ny]; it.pts[1] = p2; }
    }
    const [x1, y1] = p1, [x2, y2] = p2;
    const route = it.route || 'straight';

    if (route === 'elbow') {
      const horiz = n1 ? Math.abs(n1[0]) >= Math.abs(n1[1]) : Math.abs(x2 - x1) >= Math.abs(y2 - y1);
      let pts;
      if (horiz) {
        const mx = Math.round(((x1 + x2) / 2) * 10) / 10;
        pts = [[x1, y1], [mx, y1], [mx, y2], [x2, y2]];
      } else {
        const my = Math.round(((y1 + y2) / 2) * 10) / 10;
        pts = [[x1, y1], [x1, my], [x2, my], [x2, y2]];
      }
      // Loại điểm trùng liên tiếp để tính góc mũi tên chính xác
      const clean = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        if (Math.hypot(pts[i][0] - clean.at(-1)[0], pts[i][1] - clean.at(-1)[1]) > 0.5) clean.push(pts[i]);
      }
      if (clean.length < 2) clean.push([x2, y2]);
      const d = 'M ' + clean.map(p => `${p[0]} ${p[1]}`).join(' L ');
      const aStart = Math.atan2(clean[0][1] - clean[1][1], clean[0][0] - clean[1][0]);
      const aEnd = Math.atan2(clean.at(-1)[1] - clean.at(-2)[1], clean.at(-1)[0] - clean.at(-2)[0]);
      const midIdx = Math.floor((clean.length - 1) / 2);
      const mid = [(clean[midIdx][0] + clean[midIdx + 1][0]) / 2, (clean[midIdx][1] + clean[midIdx + 1][1]) / 2];
      return {p1, p2, d, aStart, aEnd, mid, poly: clean};
    }

    if (route === 'curve') {
      const dist = Math.max(40, Math.hypot(x2 - x1, y2 - y1) * 0.45);
      const d1 = n1 || (Math.abs(x2 - x1) >= Math.abs(y2 - y1) ? [Math.sign(x2 - x1) || 1, 0] : [0, Math.sign(y2 - y1) || 1]);
      const d2 = n2 || [-d1[0], -d1[1]];
      const c1 = [x1 + d1[0] * dist, y1 + d1[1] * dist];
      const c2 = [x2 + d2[0] * dist, y2 + d2[1] * dist];
      const d = `M ${x1} ${y1} C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${x2} ${y2}`;
      const mx = 0.125 * x1 + 0.375 * c1[0] + 0.375 * c2[0] + 0.125 * x2;
      const my = 0.125 * y1 + 0.375 * c1[1] + 0.375 * c2[1] + 0.125 * y2;
      const aStart = Math.atan2(y1 - c1[1], x1 - c1[0]);
      const aEnd = Math.atan2(y2 - c2[1], x2 - c2[0]);
      return {p1, p2, d, aStart, aEnd, mid: [mx, my]};
    }

    const d = `M ${x1} ${y1} L ${x2} ${y2}`;
    const aEnd = Math.atan2(y2 - y1, x2 - x1), aStart = Math.atan2(y1 - y2, x1 - x2);
    return {p1, p2, d, aStart, aEnd, mid: [(x1 + x2) / 2, (y1 + y2) / 2], poly: [p1, p2]};
  }

  // ---------- Giản lược điểm Ramer–Douglas–Peucker & Tẩy nét ----------
  function distToSegSq(p, a, b) {
    let x = a[0], y = a[1], dx = b[0] - x, dy = b[1] - y;
    if (dx !== 0 || dy !== 0) {
      const t = Math.max(0, Math.min(1, ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy)));
      x += dx * t; y += dy * t;
    }
    return (p[0] - x) ** 2 + (p[1] - y) ** 2;
  }

  function simplifyPts(pts, eps = 1.8) {
    if (!pts || pts.length <= 2) return pts || [];
    const sqEps = eps * eps;
    const keep = new Uint8Array(pts.length);
    keep[0] = 1; keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [first, last] = stack.pop();
      let maxSq = 0, idx = 0;
      for (let i = first + 1; i < last; i++) {
        const sq = distToSegSq(pts[i], pts[first], pts[last]);
        if (sq > maxSq) { maxSq = sq; idx = i; }
      }
      if (maxSq > sqEps) {
        keep[idx] = 1;
        stack.push([first, idx], [idx, last]);
      }
    }
    return pts.filter((_, i) => keep[i]).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
  }

  function hitPolyline(pts, p, radius) {
    const rSq = radius * radius;
    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegSq(p, pts[i], pts[i + 1]) <= rSq) return true;
    }
    return false;
  }

  // ---------- Đường gióng bắt dính (Smart Guides kiểu Miro) ----------
  function calcSmartGuides(movingBox, staticBoxes, tol = 6) {
    const mx = [movingBox.x0, (movingBox.x0 + movingBox.x1) / 2, movingBox.x1];
    const my = [movingBox.y0, (movingBox.y0 + movingBox.y1) / 2, movingBox.y1];
    let bestDx = Infinity, snapX = null;
    let bestDy = Infinity, snapY = null;

    for (const sb of staticBoxes) {
      const sx = [sb.x0, (sb.x0 + sb.x1) / 2, sb.x1];
      const sy = [sb.y0, (sb.y0 + sb.y1) / 2, sb.y1];
      for (const a of mx) for (const b of sx) {
        const d = b - a;
        if (Math.abs(d) <= tol && Math.abs(d) < Math.abs(bestDx)) { bestDx = d; snapX = {x: b, sb}; }
      }
      for (const a of my) for (const b of sy) {
        const d = b - a;
        if (Math.abs(d) <= tol && Math.abs(d) < Math.abs(bestDy)) { bestDy = d; snapY = {y: b, sb}; }
      }
    }
    const dx = Number.isFinite(bestDx) ? bestDx : 0;
    const dy = Number.isFinite(bestDy) ? bestDy : 0;
    const guides = [];
    if (snapX) {
      const y0 = Math.min(movingBox.y0 + dy, snapX.sb.y0) - 16;
      const y1 = Math.max(movingBox.y1 + dy, snapX.sb.y1) + 16;
      guides.push({x1: snapX.x, y1: y0, x2: snapX.x, y2: y1});
    }
    if (snapY) {
      const x0 = Math.min(movingBox.x0 + dx, snapY.sb.x0) - 16;
      const x1 = Math.max(movingBox.x1 + dx, snapY.sb.x1) + 16;
      guides.push({x1: x0, y1: snapY.y, x2: x1, y2: snapY.y});
    }
    return {dx, dy, guides};
  }

  // ---------- 3 Mẫu dựng sẵn chuyên nội thất ----------
  const TEMPLATES = [
    {id: 'handover', name: 'Bàn giao hiện trạng', desc: '3 khung: Ảnh hiện trạng · Ghi chú đo đạc · Yêu cầu khách'},
    {id: 'moodboard', name: 'Moodboard vật liệu', desc: '2 khung phối màu gỗ, đá, sơn, ánh sáng theo phòng'},
    {id: 'kanban', name: 'Kanban việc', desc: '3 cột: Cần làm · Đang làm · Đã xong'}
  ];

  function buildTemplateItems(kind, ox, oy, uid) {
    const out = [];
    if (kind === 'handover') {
      const f1 = {id: 'fr-' + uid(), t: 'frame', title: 'Ảnh hiện trạng', x: ox, y: oy, w: 760, h: 560, color: '#ffffff', borderColor: '#cbd5e1', borderWidth: 2};
      const f2 = {id: 'fr-' + uid(), t: 'frame', title: 'Ghi chú đo đạc', x: ox + 820, y: oy, w: 760, h: 560, color: '#ffffff', borderColor: '#cbd5e1', borderWidth: 2};
      const f3 = {id: 'fr-' + uid(), t: 'frame', title: 'Yêu cầu khách', x: ox + 1640, y: oy, w: 760, h: 560, color: '#ffffff', borderColor: '#cbd5e1', borderWidth: 2};
      const s1 = {id: 'sh-' + uid(), t: 'shape', shape: 'round', x: ox + 40, y: oy + 50, w: 420, h: 280, text: 'Dán ảnh hiện trạng phòng khách / bếp vào đây (Ctrl+V)', color: '#f8fafc', borderColor: '#94a3b8', borderWidth: 2, dash: 'dashed'};
      const n1 = {id: 'nt-' + uid(), t: 'note', x: ox + 500, y: oy + 70, w: 220, h: 200, text: 'Lưu ý dầm ngang, cột chịu lực & hộp kỹ thuật', color: '#fecaca', size: 20};
      const c1 = {id: 'cn-' + uid(), t: 'connector', x: 0, y: 0, w: 1, h: 1, pts: [[ox + 500, oy + 170], [ox + 460, oy + 190]], from: {id: n1.id, port: 'w'}, to: {id: s1.id, port: 'e'}, route: 'straight', arrow: true, arrowEnd: 'arrow', color: '#b91c1c', size: 3};
      out.push(f1, f2, f3, s1, n1, c1,
        {id: 'nt-' + uid(), t: 'note', x: ox + 40, y: oy + 360, w: 320, h: 160, text: 'Hiện trạng trần, sàn, tường (thấm / nứt nếu có)', color: '#fde68a', size: 19},
        {id: 'nt-' + uid(), t: 'note', x: ox + 860, y: oy + 50, w: 210, h: 210, text: 'Cao độ trần thô:\nCao độ dưới dầm:\nCao độ cửa sổ:', color: '#bfdbfe', size: 19},
        {id: 'nt-' + uid(), t: 'note', x: ox + 1100, y: oy + 50, w: 210, h: 210, text: 'Vị trí cấp thoát nước bếp, chậu rửa, máy giặt', color: '#bbf7d0', size: 19},
        {id: 'nt-' + uid(), t: 'note', x: ox + 1340, y: oy + 50, w: 200, h: 210, text: 'Tủ điện tổng, điều hoà, đầu chờ mạng', color: '#fed7aa', size: 19},
        {id: 'nt-' + uid(), t: 'note', x: ox + 860, y: oy + 290, w: 680, h: 220, text: 'Ghi chú kích thước kiểm tra thực tế (mm):\n- Vách TV:\n- Hệ tủ bếp:\n- Hốc tủ giày:', color: '#fef08a', size: 19},
        {id: 'nt-' + uid(), t: 'note', x: ox + 1680, y: oy + 50, w: 320, h: 220, text: 'Phong cách & Tông màu khách thích:\n- Gỗ ấm / Hiện đại\n- Tránh màu tối', color: '#e9d5ff', size: 19},
        {id: 'nt-' + uid(), t: 'note', x: ox + 2040, y: oy + 50, w: 320, h: 220, text: 'Đồ giữ lại / Thiết bị có sẵn (tủ lạnh, bếp từ, robot hút bụi)', color: '#bae6fd', size: 19},
        {id: 'nt-' + uid(), t: 'note', x: ox + 1680, y: oy + 300, w: 680, h: 210, text: 'Mốc tiến độ & Ngân sách dự kiến bàn giao cho KTS / Thợ:', color: '#fde68a', size: 19}
      );
    } else if (kind === 'moodboard') {
      const f1 = {id: 'fr-' + uid(), t: 'frame', title: 'Moodboard – Phòng khách & Bếp', x: ox, y: oy, w: 860, h: 580, color: '#ffffff', borderColor: '#cbd5e1', borderWidth: 2};
      const f2 = {id: 'fr-' + uid(), t: 'frame', title: 'Moodboard – Phòng ngủ Master', x: ox + 920, y: oy, w: 860, h: 580, color: '#ffffff', borderColor: '#cbd5e1', borderWidth: 2};
      out.push(f1, f2,
        {id: 'sh-' + uid(), t: 'shape', shape: 'round', x: ox + 40, y: oy + 50, w: 370, h: 230, text: 'Ảnh phối cảnh tham khảo / Concept chủ đạo', color: '#f8fafc', borderColor: '#94a3b8', borderWidth: 2, dash: 'dashed'},
        {id: 'nt-' + uid(), t: 'note', x: ox + 450, y: oy + 50, w: 180, h: 180, text: 'Mã gỗ thùng & cánh tủ (An Cường)', color: '#fed7aa', size: 19},
        {id: 'nt-' + uid(), t: 'note', x: ox + 650, y: oy + 50, w: 170, h: 180, text: 'Đá mặt bếp & kính/đá ốp bếp', color: '#e7e5e4', size: 19},
        {id: 'nt-' + uid(), t: 'note', x: ox + 450, y: oy + 260, w: 180, h: 180, text: 'Mã sơn tường / hiệu ứng tường', color: '#fef08a', size: 19},
        {id: 'nt-' + uid(), t: 'note', x: ox + 650, y: oy + 260, w: 170, h: 180, text: 'Vải nỉ sofa, rèm cửa, ánh sáng 3000K', color: '#fbcfe8', size: 19},
        {id: 'sh-' + uid(), t: 'shape', shape: 'round', x: ox + 960, y: oy + 50, w: 370, h: 230, text: 'Ảnh mẫu vách đầu giường & hệ tủ áo', color: '#f8fafc', borderColor: '#94a3b8', borderWidth: 2, dash: 'dashed'},
        {id: 'nt-' + uid(), t: 'note', x: ox + 1370, y: oy + 50, w: 180, h: 180, text: 'Sàn gỗ xương cá / thẳng 12mm', color: '#fde68a', size: 19},
        {id: 'nt-' + uid(), t: 'note', x: ox + 1570, y: oy + 50, w: 170, h: 180, text: 'Cánh kính khung nhôm & LED thanh', color: '#bfdbfe', size: 19}
      );
    } else {
      const cols = [
        ['Cần làm', '#fecaca', ['Khảo sát đo vẽ hiện trạng chi tiết', 'Lên phương án mặt bằng 2D']],
        ['Đang làm', '#fde68a', ['Dựng phối cảnh 3D phòng khách - bếp', 'Chọn mẫu & chốt mã vật liệu']],
        ['Đã xong', '#bbf7d0', ['Tiếp nhận thông tin & phiếu khảo sát', 'Họp định hướng concept ban đầu']]
      ];
      cols.forEach(([title, col, tasks], i) => {
        const cx = ox + i * 480;
        out.push({id: 'fr-' + uid(), t: 'frame', title, x: cx, y: oy, w: 440, h: 600, color: '#ffffff', borderColor: '#cbd5e1', borderWidth: 2});
        tasks.forEach((txt, j) => {
          out.push({id: 'nt-' + uid(), t: 'note', x: cx + 30, y: oy + 40 + j * 210, w: 380, h: 180, text: txt, color: col, size: 21});
        });
      });
    }
    return out;
  }

  // ---------- Vẽ bảng / khung ra Canvas chất lượng cao để xuất PNG & PDF ----------
  function wrapCanvasText(ctx, text, x, y, maxW, lineH, align = 'left', maxH = Infinity) {
    const paras = String(text || '').split('\n');
    let curY = y;
    for (const para of paras) {
      const words = para.split(/(\s+)/);
      let line = '';
      for (const w of words) {
        const test = line + w;
        if (ctx.measureText(test).width > maxW && line.trim()) {
          drawAligned(ctx, line.trimEnd(), x, curY, maxW, align);
          curY += lineH;
          if (curY - y > maxH) return;
          line = w.trimStart();
        } else line = test;
      }
      drawAligned(ctx, line.trimEnd(), x, curY, maxW, align);
      curY += lineH;
      if (curY - y > maxH) return;
    }
  }
  function drawAligned(ctx, str, x, y, w, align) {
    if (align === 'center') { ctx.textAlign = 'center'; ctx.fillText(str, x + w / 2, y); }
    else if (align === 'right') { ctx.textAlign = 'right'; ctx.fillText(str, x + w, y); }
    else { ctx.textAlign = 'left'; ctx.fillText(str, x, y); }
  }

  function renderBoardCanvas(region, items, imgMap, byId, getH, scale = 1.6) {
    const pad = region.pad ?? 32;
    const rw = Math.max(100, region.x1 - region.x0 + pad * 2);
    const rh = Math.max(100, region.y1 - region.y0 + pad * 2);
    const s = Math.min(scale, 3600 / Math.max(rw, rh));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(rw * s));
    cv.height = Math.max(1, Math.round(rh * s));
    const ctx = cv.getContext('2d');
    ctx.scale(s, s);
    ctx.translate(-region.x0 + pad, -region.y0 + pad);

    ctx.fillStyle = region.bg || '#f6f5f2';
    ctx.fillRect(region.x0 - pad, region.y0 - pad, rw, rh);
    ctx.textBaseline = 'top';

    const ordered = [
      ...items.filter(i => i.t === 'frame'),
      ...items.filter(i => !['frame', 'line', 'connector', 'pen', 'comment'].includes(i.t)),
      ...items.filter(i => i.t === 'pen'),
      ...items.filter(i => i.t === 'line' || i.t === 'connector'),
      ...items.filter(i => i.t === 'comment')
    ];

    for (const it of ordered) {
      ctx.save();
      if (it.rot && !['line', 'connector', 'pen', 'comment'].includes(it.t)) {
        const h = getH(it), cx = it.x + it.w / 2, cy = it.y + h / 2;
        ctx.translate(cx, cy); ctx.rotate((it.rot * Math.PI) / 180); ctx.translate(-cx, -cy);
      }
      if (it.t === 'frame') {
        if (it.color !== 'transparent') { ctx.fillStyle = it.color || '#ffffff'; ctx.fillRect(it.x, it.y, it.w, it.h); }
        ctx.strokeStyle = it.borderColor && it.borderColor !== 'transparent' ? it.borderColor : '#cbd5e1';
        ctx.lineWidth = it.borderWidth || 2;
        ctx.strokeRect(it.x, it.y, it.w, it.h);
        if (!region.hideFrameTitle) {
          ctx.fillStyle = '#475569';
          ctx.font = '600 14px Roboto, Arial, sans-serif';
          ctx.fillText(it.title || 'Khung', it.x + 2, it.y - 22);
        }
      } else if (it.t === 'note') {
        ctx.fillStyle = 'rgba(15,23,42,0.08)';
        ctx.fillRect(it.x + 3, it.y + 5, it.w, it.h);
        ctx.fillStyle = it.color || NOTE_COLORS[0];
        ctx.fillRect(it.x, it.y, it.w, it.h);
        const sz = it.size || 22;
        ctx.fillStyle = it.color === '#1e293b' ? '#f8fafc' : '#1f2937';
        ctx.font = `${it.italic ? 'italic ' : ''}${it.bold ? '700' : '400'} ${sz}px Roboto, Arial, sans-serif`;
        wrapCanvasText(ctx, it.text, it.x + 16, it.y + 16, it.w - 32, sz * 1.35, it.align || 'left', it.h - 28);
      } else if (it.t === 'shape') {
        const w = it.w, h = it.h, sw = it.borderWidth ?? 2;
        if (it.dash === 'dashed') ctx.setLineDash([sw * 3.5, sw * 2.2]);
        else if (it.dash === 'dotted') ctx.setLineDash([sw, sw * 2.2]);
        ctx.beginPath();
        const k = it.shape || 'rect';
        if (k === 'ellipse') ctx.ellipse(it.x + w / 2, it.y + h / 2, w / 2 - 2, h / 2 - 2, 0, 0, Math.PI * 2);
        else if (k === 'diamond') { ctx.moveTo(it.x + w / 2, it.y + 2); ctx.lineTo(it.x + w - 2, it.y + h / 2); ctx.lineTo(it.x + w / 2, it.y + h - 2); ctx.lineTo(it.x + 2, it.y + h / 2); ctx.closePath(); }
        else if (k === 'triangle') { ctx.moveTo(it.x + w / 2, it.y + 2); ctx.lineTo(it.x + w - 2, it.y + h - 2); ctx.lineTo(it.x + 2, it.y + h - 2); ctx.closePath(); }
        else if (k === 'round' && ctx.roundRect) ctx.roundRect(it.x + 2, it.y + 2, w - 4, h - 4, 16);
        else ctx.rect(it.x + 2, it.y + 2, w - 4, h - 4);
        if (it.color !== 'transparent') { ctx.fillStyle = it.color || '#ffffff'; ctx.fill(); }
        if (sw > 0) { ctx.strokeStyle = it.borderColor && it.borderColor !== 'transparent' ? it.borderColor : '#1e293b'; ctx.lineWidth = sw; ctx.stroke(); }
        ctx.setLineDash([]);
        if (it.text) {
          const sz = it.size || 18;
          ctx.fillStyle = '#1f2937';
          ctx.font = `${it.italic ? 'italic ' : ''}${it.bold ? '700' : '400'} ${sz}px Roboto, Arial, sans-serif`;
          wrapCanvasText(ctx, it.text, it.x + 14, it.y + Math.max(12, h / 2 - sz * 0.7), w - 28, sz * 1.3, it.align || 'center', h - 20);
        }
      } else if (it.t === 'text') {
        const h = getH(it), sz = it.size || 28;
        if (it.bgColor && it.bgColor !== 'transparent') { ctx.fillStyle = it.bgColor; ctx.fillRect(it.x, it.y, it.w, h); }
        ctx.fillStyle = it.color || INK_COLORS[0];
        ctx.font = `${it.italic ? 'italic ' : ''}${it.bold ? '700' : '500'} ${sz}px Roboto, Arial, sans-serif`;
        wrapCanvasText(ctx, it.text, it.x + 4, it.y + 4, it.w - 8, sz * 1.3, it.align || 'left');
      } else if (it.t === 'survey') {
        const h = getH(it);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(it.x, it.y, it.w, h);
        ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 2; ctx.strokeRect(it.x, it.y, it.w, h);
        ctx.fillStyle = '#b91c1c'; ctx.font = '700 18px Roboto, Arial, sans-serif';
        const lines = String(it.text || '').split('\n');
        ctx.fillText((lines[0] || 'Phiếu khảo sát').slice(0, 60), it.x + 16, it.y + 16);
        ctx.fillStyle = '#1f2937'; ctx.font = '400 14px Roboto, Arial, sans-serif';
        wrapCanvasText(ctx, lines.slice(1).join('\n'), it.x + 16, it.y + 46, it.w - 32, 20, 'left', h - 56);
      } else if (it.t === 'img') {
        const im = imgMap?.get(it.name);
        if (im) ctx.drawImage(im, it.x, it.y, it.w, it.h);
        else { ctx.fillStyle = '#e5e7eb'; ctx.fillRect(it.x, it.y, it.w, it.h); }
      } else if (it.t === 'pen' && it.pts?.length >= 2) {
        const isHi = it.mode === 'highlighter';
        ctx.globalAlpha = isHi ? 0.42 : 1;
        ctx.strokeStyle = it.color || '#b91c1c';
        ctx.lineWidth = it.size || (isHi ? 18 : 4);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        it.pts.forEach((p, idx) => idx ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        ctx.stroke();
      } else if (it.t === 'line' || it.t === 'connector') {
        const g = connectorGeom(it, byId, getH);
        const w = it.size || 3, c = it.color || '#111827';
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (it.dash === 'dashed') ctx.setLineDash([w * 3.2, w * 2.2]);
        else if (it.dash === 'dotted') ctx.setLineDash([w, w * 2.2]);
        if (typeof Path2D === 'function') ctx.stroke(new Path2D(g.d));
        else { ctx.beginPath(); ctx.moveTo(g.p1[0], g.p1[1]); ctx.lineTo(g.p2[0], g.p2[1]); ctx.stroke(); }
        ctx.setLineDash([]);
        const endKind = it.arrowEnd || (it.arrow !== false ? 'arrow' : 'none');
        if (endKind !== 'none') {
          const L = 8 + w * 2.8, a = g.aEnd;
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.moveTo(g.p2[0], g.p2[1]);
          ctx.lineTo(g.p2[0] - L * Math.cos(a - 0.45), g.p2[1] - L * Math.sin(a - 0.45));
          ctx.lineTo(g.p2[0] - L * Math.cos(a + 0.45), g.p2[1] - L * Math.sin(a + 0.45));
          ctx.closePath(); ctx.fill();
        }
        if (it.text) {
          ctx.font = '500 13px Roboto, Arial, sans-serif';
          const tw = ctx.measureText(it.text).width + 14;
          ctx.fillStyle = '#ffffff'; ctx.fillRect(g.mid[0] - tw / 2, g.mid[1] - 11, tw, 22);
          ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1; ctx.strokeRect(g.mid[0] - tw / 2, g.mid[1] - 11, tw, 22);
          ctx.fillStyle = '#1e2937'; ctx.textAlign = 'center'; ctx.fillText(it.text, g.mid[0], g.mid[1] - 6);
        }
      } else if (it.t === 'comment') {
        ctx.fillStyle = it.resolved ? '#16a34a' : '#b91c1c';
        ctx.beginPath(); ctx.arc(it.x + 12, it.y - 14, 12, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    return cv;
  }

  // ---------- Đóng gói nhiều Canvas thành file PDF 1.4 chuẩn (không thư viện ngoài) ----------
  function buildPdfFromCanvases(canvases) {
    const enc = new TextEncoder();
    const chunks = [];
    let pos = 0;
    const pushStr = s => { const b = enc.encode(s); chunks.push(b); pos += b.length; };
    const pushBin = b => { chunks.push(b); pos += b.length; };

    const offsets = [0]; // index 0 unused, 1..M
    pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

    const nPages = canvases.length;
    const pageObjIds = canvases.map((_, i) => 3 + i * 3);

    // Obj 1: Catalog
    offsets[1] = pos;
    pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    // Obj 2: Pages
    offsets[2] = pos;
    pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map(id => id + ' 0 R').join(' ')}] /Count ${nPages} >>\nendobj\n`);

    canvases.forEach((cv, i) => {
      const baseId = 3 + i * 3;
      const b64 = cv.toDataURL('image/jpeg', 0.92).split(',')[1] || '';
      const raw = atob(b64);
      const jpg = new Uint8Array(raw.length);
      for (let k = 0; k < raw.length; k++) jpg[k] = raw.charCodeAt(k);

      // Quy đổi sang khổ A4 ngang (841.89 × 595.28 pt) giữ nguyên tỷ lệ khung
      const ratio = cv.width / Math.max(1, cv.height);
      const ptW = ratio >= 1 ? 842 : Math.round(595 * ratio);
      const ptH = ratio >= 1 ? Math.round(842 / ratio) : 595;
      const streamCmd = `q ${ptW} 0 0 ${ptH} 0 0 cm /Im0 Do Q`;

      // Page object
      offsets[baseId] = pos;
      pushStr(`${baseId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 ${baseId + 2} 0 R >> >> /Contents ${baseId + 1} 0 R >>\nendobj\n`);

      // Content stream
      offsets[baseId + 1] = pos;
      pushStr(`${baseId + 1} 0 obj\n<< /Length ${streamCmd.length} >>\nstream\n${streamCmd}\nendstream\nendobj\n`);

      // Image XObject
      offsets[baseId + 2] = pos;
      pushStr(`${baseId + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
      pushBin(jpg);
      pushStr('\nendstream\nendobj\n');
    });

    const totalObjs = 2 + nPages * 3;
    const xrefPos = pos;
    pushStr(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`);
    for (let id = 1; id <= totalObjs; id++) {
      pushStr(String(offsets[id]).padStart(10, '0') + ' 00000 n \n');
    }
    pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

    return new Blob(chunks, {type: 'application/pdf'});
  }

  window.GDBoardCore = {
    ICONS, NOTE_COLORS, INK_COLORS, SHAPES, CONNECTABLE, TEMPLATES,
    shapeSvg, itemPorts, snapAnchor, connectorGeom,
    simplifyPts, hitPolyline, calcSmartGuides,
    buildTemplateItems, renderBoardCanvas, buildPdfFromCanvases
  };
})();
