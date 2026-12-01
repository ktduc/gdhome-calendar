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

  // =========================================================================
  // GĐ26.2: LÕI SƠ ĐỒ TƯ DUY KIỂU XMIND (6 bố cục, 7 bộ màu, Markdown, .xmind, Canvas)
  // =========================================================================

  const MM_LAYOUT_LIST = [
    ['timeline', 'Timeline ngang'],
    ['mindmap', 'Mind Map (Cân 2 bên)'],
    ['logic', 'Logic Chart (Sang phải)'],
    ['org', 'Org Chart (Xuống dưới)'],
    ['tree', 'Tree (Cây dọc)'],
    ['fishbone', 'Fishbone (Xương cá)']
  ];

  const MM_THEMES = {
    islands: {
      id: 'islands', name: 'Islands (Xanh rêu)', dark: true,
      bg: '#4b5143', dot: '#5a6151',
      root: {fill: '#d4845a', text: '#fffaf5', border: 'transparent', shape: 'round', fontSize: 18, bold: true},
      lv1: {fill: '#e6dac6', text: '#2b251e', border: 'transparent', shape: 'round', fontSize: 14, bold: true},
      lv2: {fill: '#efe6d5', text: '#2b251e', border: 'transparent', shape: 'round', fontSize: 13, bold: false},
      lv3: {fill: 'transparent', text: '#f4eee3', border: 'transparent', shape: 'none', fontSize: 12.5, bold: false},
      line: '#d8ccb8', rel: '#f0a88c', summary: '#e6dac6',
      boundary: {fill: 'rgba(230,218,198,0.12)', stroke: '#d8ccb8'},
      branches: ['#e08a5e', '#d6b26d', '#98c39f', '#82b6cc', '#cfa0c4', '#e08585']
    },
    midnight: {
      id: 'midnight', name: 'Midnight (Tối)', dark: true,
      bg: '#171c28', dot: '#262e40',
      root: {fill: '#3b82f6', text: '#ffffff', border: 'transparent', shape: 'round', fontSize: 18, bold: true},
      lv1: {fill: '#263147', text: '#f1f5f9', border: '#3b4a68', shape: 'round', fontSize: 14, bold: true},
      lv2: {fill: '#1e2738', text: '#e2e8f0', border: '#334155', shape: 'round', fontSize: 13, bold: false},
      lv3: {fill: 'transparent', text: '#cbd5e1', border: 'transparent', shape: 'none', fontSize: 12.5, bold: false},
      line: '#64748b', rel: '#fbbf24', summary: '#94a3b8',
      boundary: {fill: 'rgba(59,130,246,0.12)', stroke: '#60a5fa'},
      branches: ['#60a5fa', '#34d399', '#fbbf24', '#f472b6', '#a78bfa', '#fb923c']
    },
    nordic: {
      id: 'nordic', name: 'Nordic Slate', dark: true,
      bg: '#2e3440', dot: '#3b4252',
      root: {fill: '#88c0d0', text: '#2e3440', border: 'transparent', shape: 'pill', fontSize: 18, bold: true},
      lv1: {fill: '#3b4252', text: '#eceff4', border: '#4c566a', shape: 'round', fontSize: 14, bold: true},
      lv2: {fill: '#434c5e', text: '#e5e9f0', border: 'transparent', shape: 'round', fontSize: 13, bold: false},
      lv3: {fill: 'transparent', text: '#d8dee9', border: 'transparent', shape: 'none', fontSize: 12.5, bold: false},
      line: '#81a1c1', rel: '#ebcb8b', summary: '#88c0d0',
      boundary: {fill: 'rgba(136,192,208,0.12)', stroke: '#88c0d0'},
      branches: ['#88c0d0', '#a3be8c', '#ebcb8b', '#d08770', '#b48ead', '#81a1c1']
    },
    terracotta: {
      id: 'terracotta', name: 'GD HOME Đỏ đô', dark: false,
      bg: '#f6f2ec', dot: '#ded7cc',
      root: {fill: '#b91c1c', text: '#ffffff', border: 'transparent', shape: 'round', fontSize: 18, bold: true},
      lv1: {fill: '#fff7ed', text: '#431407', border: '#fdba74', shape: 'round', fontSize: 14, bold: true},
      lv2: {fill: '#ffffff', text: '#292524', border: '#d6d3d1', shape: 'round', fontSize: 13, bold: false},
      lv3: {fill: 'transparent', text: '#44403c', border: 'transparent', shape: 'underline', fontSize: 12.5, bold: false},
      line: '#9a3412', rel: '#b91c1c', summary: '#b91c1c',
      boundary: {fill: 'rgba(185,28,28,0.06)', stroke: '#dc2626'},
      branches: ['#b91c1c', '#d97706', '#15803d', '#1d4ed8', '#7c3aed', '#0f766e']
    },
    classic: {
      id: 'classic', name: 'Xmind Classic', dark: false,
      bg: '#f8fafc', dot: '#dbe2ec',
      root: {fill: '#0f172a', text: '#ffffff', border: 'transparent', shape: 'round', fontSize: 18, bold: true},
      lv1: {fill: '#ffffff', text: '#0f172a', border: '#cbd5e1', shape: 'round', fontSize: 14, bold: true},
      lv2: {fill: '#f1f5f9', text: '#1e293b', border: 'transparent', shape: 'round', fontSize: 13, bold: false},
      lv3: {fill: 'transparent', text: '#334155', border: 'transparent', shape: 'underline', fontSize: 12.5, bold: false},
      line: '#475569', rel: '#ef4444', summary: '#334155',
      boundary: {fill: 'rgba(37,99,235,0.06)', stroke: '#3b82f6'},
      branches: ['#2563eb', '#16a34a', '#ea580c', '#9333ea', '#0891b2', '#dc2626']
    },
    ocean: {
      id: 'ocean', name: 'Ocean Breeze', dark: false,
      bg: '#f0f9ff', dot: '#cde4f2',
      root: {fill: '#0369a1', text: '#ffffff', border: 'transparent', shape: 'pill', fontSize: 18, bold: true},
      lv1: {fill: '#e0f2fe', text: '#0c4a6e', border: '#7dd3fc', shape: 'round', fontSize: 14, bold: true},
      lv2: {fill: '#ffffff', text: '#0f172a', border: '#bae6fd', shape: 'round', fontSize: 13, bold: false},
      lv3: {fill: 'transparent', text: '#1e3a5f', border: 'transparent', shape: 'none', fontSize: 12.5, bold: false},
      line: '#0284c7', rel: '#e11d48', summary: '#0369a1',
      boundary: {fill: 'rgba(2,132,199,0.08)', stroke: '#0284c7'},
      branches: ['#0284c7', '#0d9488', '#2563eb', '#4f46e5', '#059669', '#d97706']
    },
    sakura: {
      id: 'sakura', name: 'Sakura', dark: false,
      bg: '#fdf4f6', dot: '#edd5dc',
      root: {fill: '#be185d', text: '#ffffff', border: 'transparent', shape: 'round', fontSize: 18, bold: true},
      lv1: {fill: '#fce7f3', text: '#831843', border: '#f9a8d4', shape: 'round', fontSize: 14, bold: true},
      lv2: {fill: '#ffffff', text: '#3f3f46', border: '#f4d0df', shape: 'round', fontSize: 13, bold: false},
      lv3: {fill: 'transparent', text: '#52525b', border: 'transparent', shape: 'none', fontSize: 12.5, bold: false},
      line: '#db2777', rel: '#7c3aed', summary: '#be185d',
      boundary: {fill: 'rgba(219,39,119,0.07)', stroke: '#db2777'},
      branches: ['#db2777', '#9333ea', '#e11d48', '#d97706', '#059669', '#2563eb']
    }
  };

  const MM_MARKERS = [
    {id: 'dot-red', group: 'dot', label: 'Đánh dấu Đỏ', color: '#ef4444', text: ''},
    {id: 'dot-orange', group: 'dot', label: 'Đánh dấu Cam', color: '#f97316', text: ''},
    {id: 'dot-yellow', group: 'dot', label: 'Đánh dấu Vàng', color: '#eab308', text: ''},
    {id: 'dot-green', group: 'dot', label: 'Đánh dấu Xanh lá', color: '#22c55e', text: ''},
    {id: 'dot-blue', group: 'dot', label: 'Đánh dấu Xanh dương', color: '#3b82f6', text: ''},
    {id: 'dot-purple', group: 'dot', label: 'Đánh dấu Tím', color: '#a855f7', text: ''},
    {id: 'prio-1', group: 'prio', label: 'Ưu tiên 1', color: '#dc2626', text: '1'},
    {id: 'prio-2', group: 'prio', label: 'Ưu tiên 2', color: '#ea580c', text: '2'},
    {id: 'prio-3', group: 'prio', label: 'Ưu tiên 3', color: '#ca8a04', text: '3'},
    {id: 'prio-4', group: 'prio', label: 'Ưu tiên 4', color: '#2563eb', text: '4'},
    {id: 'prio-5', group: 'prio', label: 'Ưu tiên 5', color: '#64748b', text: '5'},
    {id: 'chk-done', group: 'chk', label: 'Hoàn thành (✓)', color: '#16a34a', text: '✓'},
    {id: 'chk-prog', group: 'chk', label: 'Đang thực hiện', color: '#0284c7', text: '◐'},
    {id: 'flag-red', group: 'flag', label: 'Cờ lưu ý', color: '#dc2626', text: '⚑'}
  ];
  const MARKER_MAP = new Map(MM_MARKERS.map(m => [m.id, m]));

  function buildProcessSampleMindmap(uid) {
    const id = p => p + '-' + uid();
    const m1 = id('tp'), m2 = id('tp'), m3 = id('tp'), m4 = id('tp'), m5 = id('tp');
    return {
      root: {
        id: 'root',
        text: 'QT THIẾT KẾ – THI CÔNG',
        children: [
          {
            id: m1, text: 'KHẢO SÁT HIỆN TRẠNG', markers: ['dot-red'],
            children: [
              {id: id('tp'), text: 'Đo vẽ kích thước & cao độ', children: [
                {id: id('tp'), text: 'Dầm, cột, hộp kỹ thuật', children: []},
                {id: id('tp'), text: 'Đầu chờ điện nước', children: []}
              ]},
              {id: id('tp'), text: 'Chụp ảnh & quay hiện trạng', children: []}
            ]
          },
          {
            id: m2, text: 'TIẾP NHẬN THÔNG TIN',
            children: [
              {id: id('tp'), text: 'Phiếu khảo sát nhu cầu khách', children: []},
              {id: id('tp'), text: 'Ngân sách & phong cách chủ đạo', children: []}
            ]
          },
          {
            id: m3, text: 'HỢP ĐỒNG TẠM ỨNG', markers: ['prio-1'],
            children: [
              {id: id('tp'), text: 'Ký HĐ thiết kế & tạm ứng đợt 1', children: []},
              {id: id('tp'), text: 'Chốt lịch trình các mốc bàn giao', children: []}
            ]
          },
          {
            id: m4, text: 'THIẾT KẾ LAYOUT + DỰ TOÁN',
            children: [
              {id: id('tp'), text: 'Phương án mặt bằng 2D', children: [
                {id: id('tp'), text: 'Bố trí công năng nội thất', children: []},
                {id: id('tp'), text: 'Duyệt concept vật liệu', children: []}
              ]},
              {id: id('tp'), text: 'Phối cảnh 3D & HSKT thi công', children: []},
              {id: id('tp'), text: 'Chốt mã gỗ, đá, phụ kiện', markers: ['chk-done'], children: []}
            ]
          },
          {
            id: m5, text: 'SẢN XUẤT & LẮP ĐẶT',
            children: [
              {id: id('tp'), text: 'Đặt ván xưởng & thi công phần thô', children: []},
              {id: id('tp'), text: 'Lắp đặt hoàn thiện & nghiệm thu', children: []}
            ]
          }
        ]
      },
      relationships: [{id: 'rel-' + uid(), from: m1, to: m4, text: 'Đối chiếu kích thước thực tế'}],
      summaries: [],
      boundaries: [],
      mapStyle: {layout: 'timeline', theme: 'islands', branchWidth: 2, coloredBranch: false, compact: false, equalWidth: false, freePositioning: false},
      pitch: {order: []}
    };
  }

  let _mCtx = null;
  function getMeasureCtx() {
    if (!_mCtx) {
      const cv = document.createElement('canvas');
      cv.width = 16; cv.height = 16;
      _mCtx = cv.getContext('2d');
    }
    return _mCtx;
  }

  function fontStack(name) {
    if (name === 'Serif') return 'Georgia, "Times New Roman", serif';
    if (name === 'Mono') return 'Consolas, "Courier New", monospace';
    return 'Roboto, system-ui, -apple-system, sans-serif';
  }

  function wrapLinesMeasure(ctx, text, maxW) {
    const rawLines = String(text || 'Chủ đề').split('\n');
    const out = [];
    for (const raw of rawLines) {
      if (!raw) { out.push(''); continue; }
      const words = raw.split(/(\s+)/);
      let cur = '';
      for (const w of words) {
        const test = cur + w;
        if (ctx.measureText(test).width > maxW && cur.trim()) {
          out.push(cur.trimEnd());
          cur = w.trimStart();
        } else cur = test;
      }
      out.push(cur.trimEnd());
    }
    return out.length ? out : [''];
  }

  function countAllTopics(node) {
    if (!node) return 0;
    let n = 1;
    for (const c of node.children || []) n += countAllTopics(c);
    return n;
  }

  function resolveTopicVisual(node, depth, theme, mapStyle) {
    const tier = depth === 0 ? theme.root : depth === 1 ? theme.lv1 : depth === 2 ? theme.lv2 : theme.lv3;
    const st = node.style || {};
    const fontFamily = st.fontFamily || mapStyle.fontFamily || 'Roboto';
    const fontSize = st.fontSize || tier.fontSize || 13;
    const bold = typeof st.bold === 'boolean' ? st.bold : !!tier.bold;
    const italic = !!st.italic;
    const shape = st.shape || tier.shape || 'round';
    const fill = st.fill || tier.fill || 'transparent';
    const textColor = st.textColor || tier.text || '#1e293b';
    const borderColor = st.borderColor || tier.border || 'transparent';
    const borderWidth = st.borderWidth != null ? st.borderWidth : (borderColor !== 'transparent' ? 1.5 : 0);
    return {fontFamily, fontSize, bold, italic, shape, fill, textColor, borderColor, borderWidth};
  }

  function measureNode(node, depth, theme, mapStyle) {
    const vis = resolveTopicVisual(node, depth, theme, mapStyle);
    const ctx = getMeasureCtx();
    ctx.font = `${vis.italic ? 'italic ' : ''}${vis.bold ? '700' : '500'} ${vis.fontSize}px ${fontStack(vis.fontFamily)}`;
    const maxTextW = depth === 0 ? 320 : depth === 1 ? 260 : 240;
    const lines = wrapLinesMeasure(ctx, node.text || (depth === 0 ? 'CHỦ ĐỀ TRUNG TÂM' : 'Chủ đề'), maxTextW);
    let textW = 36;
    for (const ln of lines) textW = Math.max(textW, Math.ceil(ctx.measureText(ln || ' ').width));

    const mkCount = (node.markers || []).length;
    const badgeCount = (node.note ? 1 : 0) + (node.href ? 1 : 0) + (node.taskId ? 1 : 0);
    const inlineExtraW = (mkCount ? mkCount * 20 + 6 : 0) + (badgeCount ? badgeCount * 20 + 6 : 0);

    const padX = depth === 0 ? 24 : (vis.shape === 'none' || vis.shape === 'underline' ? 10 : 16);
    const padY = depth === 0 ? 14 : (vis.shape === 'none' || vis.shape === 'underline' ? 6 : 10);
    const lineH = Math.round(vis.fontSize * 1.38);

    let imgW = 0, imgH = 0;
    if (node.image?.name) {
      const rw = node.image.w || 160, rh = node.image.h || 110;
      const scale = Math.min(1, 200 / Math.max(1, rw), 140 / Math.max(1, rh));
      imgW = Math.round(rw * scale);
      imgH = Math.round(rh * scale) + 8;
    }
    const labelsH = node.labels?.length ? 24 : 0;

    const minW = depth === 0 ? 160 : depth === 1 ? 110 : 72;
    const w = Math.max(minW, Math.max(textW + inlineExtraW, imgW) + padX * 2);
    const h = Math.max(depth === 0 ? 48 : 32, imgH + lines.length * lineH + labelsH + padY * 2);
    return {...vis, lines, lineH, padX, padY, imgW, imgH, w, h};
  }

  function branchSvgPath(p1, p2, shape, dirX, dirY) {
    const [x1, y1] = p1, [x2, y2] = p2;
    if (shape === 'straight') return `M ${x1} ${y1} L ${x2} ${y2}`;
    if (shape === 'bracket') {
      const mx = Math.round(x1 + (x2 - x1) * 0.45);
      return `M ${x1} ${y1} L ${mx} ${y1} L ${mx} ${y2} L ${x2} ${y2}`;
    }
    if (shape === 'elbow') {
      if (dirY && !dirX) {
        const my = Math.round(y1 + (y2 - y1) * 0.5);
        return `M ${x1} ${y1} L ${x1} ${my} L ${x2} ${my} L ${x2} ${y2}`;
      }
      const mx = Math.round(x1 + (x2 - x1) * 0.5);
      return `M ${x1} ${y1} L ${mx} ${y1} L ${mx} ${y2} L ${x2} ${y2}`;
    }
    // Default smooth Xmind curve
    if (dirY && !dirX) {
      const dy = (y2 - y1) * 0.52;
      return `M ${x1} ${y1} C ${x1} ${(y1 + dy).toFixed(1)}, ${x2} ${(y2 - dy).toFixed(1)}, ${x2} ${y2}`;
    }
    const dx = (x2 - x1) * 0.5;
    return `M ${x1} ${y1} C ${(x1 + dx).toFixed(1)} ${y1}, ${(x2 - dx).toFixed(1)} ${y2}, ${x2} ${y2}`;
  }

  function computeMindmapLayout(mm) {
    const ms = mm?.mapStyle || {};
    const theme = MM_THEMES[ms.theme] || MM_THEMES.islands;
    const layout = ms.layout || 'timeline';
    const compact = !!ms.compact;
    const gapX = compact ? 34 : 52;
    const gapY = compact ? 10 : 18;
    const totalCount = countAllTopics(mm?.root);

    if (!mm?.root) {
      return {nodes: [], nodeMap: new Map(), edges: [], spine: null, summaries: [], boundaries: [], rels: [], bounds: {x0: -100, y0: -40, x1: 100, y1: 40}, totalCount: 0, theme};
    }

    const allNodeToVis = new Map(); // maps any topic id (even folded descendants) -> nearest visible layout node
    const visNodes = [];
    const depthMaxW = new Map();

    function buildVis(raw, depth, parentVis, mainIdx) {
      const m = measureNode(raw, depth, theme, ms);
      const v = {
        id: raw.id,
        raw,
        parent: parentVis,
        depth,
        mainIdx: depth === 0 ? -1 : mainIdx,
        ...m,
        x: 0, y: 0, dirX: 1, dirY: 0,
        hiddenCount: 0,
        children: []
      };
      visNodes.push(v);
      allNodeToVis.set(raw.id, v);
      depthMaxW.set(depth, Math.max(depthMaxW.get(depth) || 0, v.w));

      if (raw.collapsed && raw.children?.length) {
        const mapHidden = sub => {
          v.hiddenCount++;
          allNodeToVis.set(sub.id, v);
          for (const ch of sub.children || []) mapHidden(ch);
        };
        for (const ch of raw.children) mapHidden(ch);
      } else {
        (raw.children || []).forEach((ch, idx) => {
          v.children.push(buildVis(ch, depth + 1, v, depth === 0 ? idx : mainIdx));
        });
      }
      return v;
    }

    const rootV = buildVis(mm.root, 0, null, -1);

    if (ms.equalWidth) {
      for (const v of visNodes) {
        if (v.depth > 0) v.w = depthMaxW.get(v.depth) || v.w;
      }
    }

    const edges = [];
    let spine = null;
    const branchColorOf = v => {
      if (v.raw.style?.branchColor) return v.raw.style.branchColor;
      if (ms.coloredBranch && v.mainIdx >= 0) return theme.branches[v.mainIdx % theme.branches.length];
      return theme.line;
    };
    const branchWidthOf = v => v.raw.style?.branchWidth || ms.branchWidth || 2;

    // Helper: horizontal tree layout (dir = +1 right, -1 left)
    function calcSubH(u) {
      if (!u.children.length) { u.subH = u.h; return u.subH; }
      let s = 0;
      for (const c of u.children) s += calcSubH(c);
      s += (u.children.length - 1) * gapY;
      u.subH = Math.max(u.h, s);
      return u.subH;
    }
    function placeHoriz(u, anchorX, centerY, dir, defBranchShape) {
      u.dirX = dir; u.dirY = 0;
      u.x = dir > 0 ? anchorX : anchorX - u.w;
      u.y = Math.round(centerY - u.h / 2);
      if (!u.children.length) return;
      const totalKidH = u.children.reduce((acc, c) => acc + c.subH, 0) + (u.children.length - 1) * gapY;
      let curY = centerY - totalKidH / 2;
      const nextX = dir > 0 ? u.x + u.w + gapX : u.x - gapX;
      const bShape = u.raw.style?.branchShape || defBranchShape || 'curve';

      if (bShape === 'bracket' && dir > 0 && u.children.length >= 1) {
        const px = u.x + u.w, py = u.y + u.h / 2;
        const bx = px + Math.round(gapX * 0.42);
        const childCenters = [];
        for (const c of u.children) {
          const cy = curY + c.subH / 2;
          placeHoriz(c, nextX, cy, dir, defBranchShape);
          childCenters.push([c.x, c.y + c.h / 2, c]);
          curY += c.subH + gapY;
        }
        const topY = Math.min(py, childCenters[0][1]);
        const botY = Math.max(py, childCenters.at(-1)[1]);
        const col = branchColorOf(u.children[0]);
        const bw = branchWidthOf(u);
        edges.push({id: 'br-' + u.id, d: `M ${px} ${py} L ${bx} ${py} M ${bx} ${topY} L ${bx} ${botY}`, color: col, width: bw});
        for (const [cx, cy, c] of childCenters) {
          edges.push({id: 'e-' + c.id, d: `M ${bx} ${cy} L ${cx} ${cy}`, color: branchColorOf(c), width: branchWidthOf(c)});
        }
        return;
      }

      const px = dir > 0 ? u.x + u.w : u.x;
      const py = u.y + u.h / 2;
      for (const c of u.children) {
        const cy = curY + c.subH / 2;
        placeHoriz(c, nextX, cy, dir, defBranchShape);
        const cx = dir > 0 ? c.x : c.x + c.w;
        const cMidY = c.y + c.h / 2;
        const sh = c.raw.style?.branchShape || bShape;
        edges.push({
          id: 'e-' + c.id,
          d: branchSvgPath([px, py], [cx, cMidY], sh, dir, 0),
          color: branchColorOf(c),
          width: branchWidthOf(c)
        });
        curY += c.subH + gapY;
      }
    }

    if (layout === 'logic') {
      calcSubH(rootV);
      placeHoriz(rootV, 0, 0, 1, 'curve');
    } else if (layout === 'mindmap') {
      rootV.x = Math.round(-rootV.w / 2);
      rootV.y = Math.round(-rootV.h / 2);
      const kids = rootV.children;
      const half = Math.ceil(kids.length / 2);
      const rightKids = kids.slice(0, half);
      const leftKids = kids.slice(half);
      rightKids.forEach(calcSubH);
      leftKids.forEach(calcSubH);

      const laySide = (list, dir) => {
        if (!list.length) return;
        const totH = list.reduce((s, c) => s + c.subH, 0) + (list.length - 1) * (gapY + 8);
        let curY = -totH / 2;
        const px = dir > 0 ? rootV.x + rootV.w : rootV.x;
        const py = 0;
        const startX = dir > 0 ? rootV.x + rootV.w + gapX + 12 : rootV.x - gapX - 12;
        for (const c of list) {
          const cy = curY + c.subH / 2;
          placeHoriz(c, startX, cy, dir, 'curve');
          const cx = dir > 0 ? c.x : c.x + c.w;
          edges.push({
            id: 'e-' + c.id,
            d: branchSvgPath([px, py], [cx, c.y + c.h / 2], c.raw.style?.branchShape || 'curve', dir, 0),
            color: branchColorOf(c),
            width: Math.max(2.5, branchWidthOf(c))
          });
          curY += c.subH + gapY + 8;
        }
      };
      laySide(rightKids, 1);
      laySide(leftKids, -1);
    } else if (layout === 'org') {
      const calcSubW = u => {
        if (!u.children.length) { u.subW = u.w; return u.subW; }
        let s = 0;
        for (const c of u.children) s += calcSubW(c);
        s += (u.children.length - 1) * (compact ? 18 : 28);
        u.subW = Math.max(u.w, s);
        return u.subW;
      };
      calcSubW(rootV);
      const vGap = compact ? 38 : 54;
      const hGap = compact ? 18 : 28;
      const placeOrg = (u, centerX, topY) => {
        u.dirX = 0; u.dirY = 1;
        u.x = Math.round(centerX - u.w / 2);
        u.y = Math.round(topY);
        if (!u.children.length) return;
        const totW = u.children.reduce((s, c) => s + c.subW, 0) + (u.children.length - 1) * hGap;
        let curX = centerX - totW / 2;
        const px = u.x + u.w / 2, py = u.y + u.h;
        const nextY = py + vGap;
        for (const c of u.children) {
          const cx = curX + c.subW / 2;
          placeOrg(c, cx, nextY);
          edges.push({
            id: 'e-' + c.id,
            d: branchSvgPath([px, py], [c.x + c.w / 2, c.y], c.raw.style?.branchShape || 'elbow', 0, 1),
            color: branchColorOf(c),
            width: branchWidthOf(c)
          });
          curX += c.subW + hGap;
        }
      };
      placeOrg(rootV, 0, 0);
    } else if (layout === 'tree') {
      let curY = 0;
      const indent = compact ? 30 : 42;
      const vStep = compact ? 10 : 16;
      const placeTree = (u, depth) => {
        u.dirX = 1; u.dirY = 0;
        u.x = depth * indent;
        u.y = curY;
        curY += u.h + vStep;
        const stemX = u.x + 18, stemStartY = u.y + u.h;
        for (const c of u.children) {
          placeTree(c, depth + 1);
          const cy = c.y + Math.round(c.h / 2);
          edges.push({
            id: 'e-' + c.id,
            d: `M ${stemX} ${stemStartY} L ${stemX} ${cy} L ${c.x} ${cy}`,
            color: branchColorOf(c),
            width: branchWidthOf(c)
          });
        }
      };
      placeTree(rootV, 0);
    } else if (layout === 'fishbone') {
      // Biểu đồ xương cá Ishikawa: Đầu cá bên trái, xương sống chạy sang phải, xương nhánh nghiêng xen kẽ trên/dưới
      rootV.x = 0;
      rootV.y = Math.round(-rootV.h / 2);
      let spineX = rootV.x + rootV.w + 70;
      const subGapX = 32;
      rootV.children.forEach((m, idx) => {
        const dirY = idx % 2 === 0 ? -1 : 1; // chẵn mọc lên, lẻ mọc xuống
        m.dirX = 1; m.dirY = dirY;
        m.children.forEach(calcSubH);
        const ribRows = m.children.length;
        const ribRunY = Math.max(78, ribRows * 52 + 46);
        const slopeX = Math.round(ribRunY * 0.55); // góc nghiêng xương cá ~61°
        const jointX = spineX;
        const tipX = jointX + slopeX;
        const tipY = dirY * ribRunY;
        m.x = Math.round(tipX - m.w * 0.25);
        m.y = dirY < 0 ? Math.round(tipY - m.h) : Math.round(tipY);

        const col = branchColorOf(m);
        const bw = Math.max(2, branchWidthOf(m));
        edges.push({id: 'e-' + m.id, d: `M ${jointX} 0 L ${tipX} ${tipY}`, color: col, width: bw + 0.5});

        let maxRight = m.x + m.w;
        m.children.forEach((sub, sIdx) => {
          const t = (sIdx + 1) / (ribRows + 1);
          const anchorX = Math.round(jointX + slopeX * t);
          const anchorY = Math.round(tipY * t);
          placeHoriz(sub, anchorX + 26, anchorY, 1, 'bracket');
          edges.push({
            id: 'esub-' + sub.id,
            d: `M ${anchorX} ${anchorY} L ${sub.x} ${sub.y + sub.h / 2}`,
            color: branchColorOf(sub),
            width: branchWidthOf(sub)
          });
          const getSubRight = n => Math.max(n.x + n.w, ...n.children.map(getSubRight));
          maxRight = Math.max(maxRight, getSubRight(sub));
        });
        spineX = Math.max(spineX + 130, maxRight + subGapX + 28);
      });
      const endX = Math.max(rootV.x + rootV.w + 90, spineX - 20);
      spine = {x1: rootV.x + rootV.w, y1: 0, x2: endX, y2: 0, color: theme.line, width: Math.max(3, (ms.branchWidth || 2) + 1.2), arrow: false};
    } else {
      // TIMELINE NGANG (mặc định kiểu ảnh mẫu Xmind QT THIẾT KẾ – THI CÔNG):
      // Chủ đề gốc bên trái trên trục ngang y=0; các mốc cấp 1 nằm dọc trên trục ngang;
      // nhánh cấp 2 mọc LÊN / XUỐNG xen kẽ (chẵn lên, lẻ xuống); nhánh cấp 3+ dạng ngoặc vuông '[' sang phải.
      rootV.x = 0;
      rootV.y = Math.round(-rootV.h / 2);
      const milestoneGap = compact ? 42 : 64;
      let curX = rootV.x + rootV.w + (compact ? 48 : 68);

      const calcRightSpan = u => {
        if (!u.children.length) return u.w;
        let maxChildSpan = 0;
        for (const c of u.children) maxChildSpan = Math.max(maxChildSpan, calcRightSpan(c));
        return u.w + (compact ? 26 : 36) + maxChildSpan;
      };

      rootV.children.forEach((m, idx) => {
        const dirY = idx % 2 === 0 ? -1 : 1; // Mốc 1 mọc LÊN, Mốc 2 mọc XUỐNG xen kẽ đúng ảnh mẫu Xmind
        m.dirX = 1; m.dirY = dirY;
        m.x = curX;
        m.y = Math.round(-m.h / 2);

        m.children.forEach(calcSubH);
        let colRight = m.x + m.w;

        if (m.children.length) {
          const stemX = m.x + Math.min(28, Math.round(m.w * 0.28));
          const childStartX = stemX + (compact ? 22 : 30);
          const stemStartY = dirY < 0 ? m.y : m.y + m.h;
          let runY = dirY < 0 ? m.y - (compact ? 22 : 32) : m.y + m.h + (compact ? 22 : 32);
          let lastCy = stemStartY;

          // Sắp xếp các nhánh con cấp 2 từ gần trục ra xa trục để đường nối gọn gàng không cắt nhau
          for (const sub of m.children) {
            const centerY = dirY < 0 ? runY - sub.subH / 2 : runY + sub.subH / 2;
            placeHoriz(sub, childStartX, centerY, 1, 'bracket');
            // Thu ngắn khoảng cách ngang cấp 3+ cho ngoặc vuông gọn sắc nét như Xmind
            const subMidY = sub.y + Math.round(sub.h / 2);
            lastCy = subMidY;
            edges.push({
              id: 'e-' + sub.id,
              d: `M ${stemX} ${subMidY} L ${sub.x} ${subMidY}`,
              color: branchColorOf(sub),
              width: branchWidthOf(sub)
            });
            const maxXInSub = n => Math.max(n.x + n.w, ...n.children.map(maxXInSub));
            colRight = Math.max(colRight, maxXInSub(sub));
            runY += dirY * (sub.subH + gapY);
          }
          edges.push({
            id: 'stem-' + m.id,
            d: `M ${stemX} ${stemStartY} L ${stemX} ${lastCy}`,
            color: branchColorOf(m),
            width: branchWidthOf(m)
          });
        }
        curX = Math.max(m.x + m.w, colRight) + milestoneGap;
      });

      const lastM = rootV.children.at(-1);
      const spineEnd = lastM ? lastM.x + lastM.w + 36 : rootV.x + rootV.w + 80;
      spine = {
        x1: rootV.x + rootV.w,
        y1: 0,
        x2: spineEnd,
        y2: 0,
        color: theme.line,
        width: Math.max(2.5, (ms.branchWidth || 2) + 0.8),
        arrow: true
      };
    }

    // Áp dụng dịch tự do Branch Free-Positioning (nếu bật hoặc nhánh có freePos)
    if (ms.freePositioning) {
      const shiftSubtree = (u, dx, dy) => {
        u.x = Math.round(u.x + dx);
        u.y = Math.round(u.y + dy);
        for (const c of u.children) shiftSubtree(c, dx, dy);
      };
      for (const v of visNodes) {
        if (v !== rootV && Array.isArray(v.raw.freePos) && v.raw.freePos.length >= 2) {
          shiftSubtree(v, v.raw.freePos[0], v.raw.freePos[1]);
        }
      }
      // Khi freePositioning bật và có node dịch chuyển, cập nhật lại các đường nối trực tiếp cha-con bị lệch
      if (visNodes.some(v => v.raw.freePos)) {
        edges.length = 0;
        for (const v of visNodes) {
          if (!v.parent) continue;
          const p = v.parent;
          const goLeft = (v.x + v.w / 2) < (p.x + p.w / 2);
          const pPt = [goLeft ? p.x : p.x + p.w, p.y + p.h / 2];
          const cPt = [goLeft ? v.x + v.w : v.x, v.y + v.h / 2];
          edges.push({
            id: 'e-' + v.id,
            d: branchSvgPath(pPt, cPt, v.raw.style?.branchShape || 'curve', goLeft ? -1 : 1, 0),
            color: branchColorOf(v),
            width: branchWidthOf(v)
          });
        }
      }
    }

    const nodeMap = new Map();
    for (const v of visNodes) {
      v.cx = v.x + v.w / 2;
      v.cy = v.y + v.h / 2;
      nodeMap.set(v.id, v);
    }

    // ---------- Boundaries (Khung viền nét đứt bao quanh nhánh) ----------
    const boundaries = [];
    const subtreeBox = u => {
      let x0 = u.x, y0 = u.y, x1 = u.x + u.w, y1 = u.y + u.h;
      for (const c of u.children) {
        const cb = subtreeBox(c);
        x0 = Math.min(x0, cb.x0); y0 = Math.min(y0, cb.y0);
        x1 = Math.max(x1, cb.x1); y1 = Math.max(y1, cb.y1);
      }
      return {x0, y0, x1, y1};
    };
    for (const bd of mm.boundaries || []) {
      const target = nodeMap.get(bd.topicId);
      if (!target) continue;
      const sb = subtreeBox(target);
      const pad = 12;
      boundaries.push({
        id: bd.id,
        topicId: bd.topicId,
        text: bd.text || '',
        x: sb.x0 - pad,
        y: sb.y0 - pad - (bd.text ? 18 : 0),
        w: (sb.x1 - sb.x0) + pad * 2,
        h: (sb.y1 - sb.y0) + pad * 2 + (bd.text ? 18 : 0),
        fill: bd.fill || theme.boundary.fill,
        stroke: bd.borderColor || theme.boundary.stroke
      });
    }

    // ---------- Summaries (Ngoặc tóm tắt nhiều chủ đề cùng cha) ----------
    const summaries = [];
    for (const sum of mm.summaries || []) {
      const p = nodeMap.get(sum.parentId);
      if (!p || !p.children.length) continue;
      const lo = Math.max(0, Math.min(p.children.length - 1, sum.startIdx || 0));
      const hi = Math.max(lo, Math.min(p.children.length - 1, sum.endIdx ?? lo));
      const slice = p.children.slice(lo, hi + 1);
      if (!slice.length) continue;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const sNode of slice) {
        const sb = subtreeBox(sNode);
        x0 = Math.min(x0, sb.x0); y0 = Math.min(y0, sb.y0);
        x1 = Math.max(x1, sb.x1); y1 = Math.max(y1, sb.y1);
      }
      const goLeft = slice[0].dirX < 0;
      const midY = Math.round((y0 + y1) / 2);
      const sumM = measureNode({text: sum.text || 'Tóm tắt'}, 2, theme, ms);
      if (goLeft) {
        const bx = x0 - 12, tipX = bx - 14;
        const d = `M ${bx} ${y0 + 4} Q ${bx - 8} ${y0 + 4} ${bx - 8} ${y0 + 14} L ${bx - 8} ${midY - 6} L ${tipX} ${midY} L ${bx - 8} ${midY + 6} L ${bx - 8} ${y1 - 14} Q ${bx - 8} ${y1 - 4} ${bx} ${y1 - 4}`;
        summaries.push({id: sum.id, raw: sum, d, x: tipX - 8 - sumM.w, y: Math.round(midY - sumM.h / 2), w: sumM.w, h: sumM.h, text: sum.text || 'Tóm tắt', color: theme.summary});
      } else {
        const bx = x1 + 12, tipX = bx + 14;
        const d = `M ${bx} ${y0 + 4} Q ${bx + 8} ${y0 + 4} ${bx + 8} ${y0 + 14} L ${bx + 8} ${midY - 6} L ${tipX} ${midY} L ${bx + 8} ${midY + 6} L ${bx + 8} ${y1 - 14} Q ${bx + 8} ${y1 - 4} ${bx} ${y1 - 4}`;
        summaries.push({id: sum.id, raw: sum, d, x: tipX + 8, y: Math.round(midY - sumM.h / 2), w: sumM.w, h: sumM.h, text: sum.text || 'Tóm tắt', color: theme.summary});
      }
    }

    // ---------- Relationships (Đường quan hệ cong nét đứt giữa 2 chủ đề bất kỳ) ----------
    const rels = [];
    const pickBoxAnchor = (box, toward) => {
      const dx = toward.cx - box.cx, dy = toward.cy - box.cy;
      if (Math.abs(dx) > Math.abs(dy) * 1.25) {
        return dx >= 0 ? [box.x + box.w, box.cy, 1, 0] : [box.x, box.cy, -1, 0];
      }
      return dy >= 0 ? [box.cx, box.y + box.h, 0, 1] : [box.cx, box.y, 0, -1];
    };
    for (const r of mm.relationships || []) {
      const a = nodeMap.get(r.from) || allNodeToVis.get(r.from);
      const b = nodeMap.get(r.to) || allNodeToVis.get(r.to);
      if (!a || !b || a === b) continue;
      const [x1, y1, nx1, ny1] = pickBoxAnchor(a, b);
      const [x2, y2, nx2, ny2] = pickBoxAnchor(b, a);
      const dist = Math.max(60, Math.hypot(x2 - x1, y2 - y1) * 0.38);
      // Nếu 2 chủ đề cùng nằm trên trục ngang, vòng cung cong lên/xuống để không đè lên trục
      const sameRow = Math.abs(y2 - y1) < 36;
      const c1 = r.cp1 ? [x1 + r.cp1[0], y1 + r.cp1[1]] : (sameRow ? [x1 + (x2 - x1) * 0.28, y1 - dist * 0.75] : [x1 + nx1 * dist, y1 + ny1 * dist]);
      const c2 = r.cp2 ? [x2 + r.cp2[0], y2 + r.cp2[1]] : (sameRow ? [x2 - (x2 - x1) * 0.28, y2 - dist * 0.75] : [x2 + nx2 * dist, y2 + ny2 * dist]);
      const d = `M ${x1} ${y1} C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${x2} ${y2}`;
      const mx = 0.125 * x1 + 0.375 * c1[0] + 0.375 * c2[0] + 0.125 * x2;
      const my = 0.125 * y1 + 0.375 * c1[1] + 0.375 * c2[1] + 0.125 * y2;
      const aEnd = Math.atan2(y2 - c2[1], x2 - c2[0]);
      rels.push({
        id: r.id, raw: r, from: r.from, to: r.to,
        p1: [x1, y1], p2: [x2, y2], c1, c2, d, mid: [mx, my], aEnd,
        text: r.text || '',
        color: r.color || theme.rel
      });
    }

    // ---------- Khung bao toàn sơ đồ ----------
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (const v of visNodes) {
      bx0 = Math.min(bx0, v.x); by0 = Math.min(by0, v.y);
      bx1 = Math.max(bx1, v.x + v.w); by1 = Math.max(by1, v.y + v.h);
    }
    for (const bd of boundaries) {
      bx0 = Math.min(bx0, bd.x); by0 = Math.min(by0, bd.y);
      bx1 = Math.max(bx1, bd.x + bd.w); by1 = Math.max(by1, bd.y + bd.h);
    }
    for (const sm of summaries) {
      bx0 = Math.min(bx0, sm.x); by0 = Math.min(by0, sm.y);
      bx1 = Math.max(bx1, sm.x + sm.w); by1 = Math.max(by1, sm.y + sm.h);
    }
    for (const rl of rels) {
      bx0 = Math.min(bx0, rl.mid[0] - 40); by0 = Math.min(by0, rl.mid[1] - 24);
      bx1 = Math.max(bx1, rl.mid[0] + 40); by1 = Math.max(by1, rl.mid[1] + 24);
    }
    if (spine) bx1 = Math.max(bx1, spine.x2 + 16);
    if (!Number.isFinite(bx0)) { bx0 = -120; by0 = -40; bx1 = 120; by1 = 40; }

    return {
      nodes: visNodes,
      nodeMap,
      allNodeToVis,
      edges,
      spine,
      summaries,
      boundaries,
      rels,
      bounds: {x0: bx0, y0: by0, x1: bx1, y1: by1},
      totalCount,
      theme
    };
  }

  // ---------- Nhập / Xuất Markdown Dàn ý (mỗi cấp 1 lần thụt đầu dòng hoặc heading #) ----------
  function parseMarkdownOutline(mdText, uidFn = () => Math.random().toString(36).slice(2, 9), fallbackRootTitle = 'CHỦ ĐỀ TRUNG TÂM') {
    const rawLines = String(mdText || '').replace(/\r\n/g, '\n').split('\n');
    const entries = [];
    for (const raw of rawLines) {
      if (!raw.trim()) continue;
      const hm = /^(#{1,6})\s+(.+)$/.exec(raw.trim());
      if (hm) {
        entries.push({indent: (hm[1].length - 1) * 2, text: hm[2].trim()});
        continue;
      }
      const lead = /^([ \t]*)(.*)$/.exec(raw);
      const ws = lead[1] || '';
      let indent = 0;
      for (const ch of ws) indent += ch === '\t' ? 2 : 1;
      const cleaned = (lead[2] || '').replace(/^(?:[-*+•]|\d+[.)])\s+/, '').trim();
      if (cleaned) entries.push({indent, text: cleaned});
    }
    if (!entries.length) {
      return {id: 'root', text: fallbackRootTitle, children: []};
    }

    // Chuẩn hoá bậc thụt đầu dòng (hỗ trợ cả 2 spaces, 4 spaces hoặc tab)
    const minIndent = Math.min(...entries.map(e => e.indent));
    entries.forEach(e => { e.indent -= minIndent; });
    const nonZero = entries.map(e => e.indent).filter(x => x > 0);
    const unit = nonZero.length ? Math.max(1, Math.min(...nonZero)) : 2;
    const levels = entries.map(e => ({level: Math.round(e.indent / unit), text: e.text}));

    const topZeros = levels.filter(e => e.level === 0).length;
    let root;
    let startIdx = 0;
    if (topZeros === 1 && levels[0].level === 0) {
      root = {id: 'root', text: levels[0].text, children: []};
      startIdx = 1;
    } else {
      root = {id: 'root', text: fallbackRootTitle, children: []};
      levels.forEach(e => { e.level += 1; });
    }

    const stack = [{level: 0, node: root}];
    for (let i = startIdx; i < levels.length; i++) {
      const item = levels[i];
      const lv = Math.max(1, item.level);
      while (stack.length > 1 && stack.at(-1).level >= lv) stack.pop();
      const node = {id: 'tp-' + uidFn(), text: item.text, children: []};
      stack.at(-1).node.children.push(node);
      stack.push({level: lv, node});
    }
    return root;
  }

  function toMarkdownOutline(root) {
    if (!root) return '';
    const lines = [root.text.replace(/\n+/g, ' ')];
    const walk = (children, depth) => {
      const pad = '  '.repeat(depth);
      for (const c of children || []) {
        lines.push(`${pad}- ${String(c.text || '').replace(/\n+/g, ' ')}`);
        walk(c.children, depth + 1);
      }
    };
    walk(root.children, 1);
    return lines.join('\n');
  }

  // ---------- Đọc file .xmind (ZIP chứa content.json, giải nén bằng DecompressionStream thuần JS) ----------
  async function inflateRawBytes(compBytes) {
    if (typeof DecompressionStream !== 'function') throw new Error('Trình duyệt không hỗ trợ giải nén ZIP.');
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compBytes).catch(() => {});
    writer.close().catch(() => {});
    const reader = ds.readable.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
    const out = new Uint8Array(total);
    let off = 0;
    for (const ch of chunks) { out.set(ch, off); off += ch.byteLength; }
    return out;
  }

  async function extractZipEntryText(arrayBuffer, targetName = 'content.json') {
    const u8 = new Uint8Array(arrayBuffer);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const dec = new TextDecoder('utf-8');

    // Ưu tiên tìm qua End of Central Directory (0x06054b50) để đọc chính xác cả các file ZIP có data-descriptor
    let eocdPos = -1;
    const minSearch = Math.max(0, u8.length - 65557);
    for (let i = u8.length - 22; i >= minSearch; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocdPos = i; break; }
    }
    if (eocdPos >= 0) {
      const cdEntries = dv.getUint16(eocdPos + 10, true);
      let cdOffset = dv.getUint32(eocdPos + 16, true);
      for (let e = 0; e < cdEntries && cdOffset + 46 <= u8.length; e++) {
        if (dv.getUint32(cdOffset, true) !== 0x02014b50) break;
        const method = dv.getUint16(cdOffset + 10, true);
        const compSize = dv.getUint32(cdOffset + 20, true);
        const nameLen = dv.getUint16(cdOffset + 28, true);
        const extraLen = dv.getUint16(cdOffset + 30, true);
        const commentLen = dv.getUint16(cdOffset + 32, true);
        const localOff = dv.getUint32(cdOffset + 42, true);
        const name = dec.decode(u8.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
        if (name === targetName || name.endsWith('/' + targetName)) {
          const locNameLen = dv.getUint16(localOff + 26, true);
          const locExtraLen = dv.getUint16(localOff + 28, true);
          const dataStart = localOff + 30 + locNameLen + locExtraLen;
          const slice = u8.subarray(dataStart, dataStart + compSize);
          const rawBytes = method === 0 ? slice : method === 8 ? await inflateRawBytes(slice) : null;
          if (!rawBytes) throw new Error('Phương thức nén ZIP không hỗ trợ: ' + method);
          return dec.decode(rawBytes);
        }
        cdOffset += 46 + nameLen + extraLen + commentLen;
      }
    }

    // Dự phòng: quét trực tiếp các Local File Header (0x04034b50)
    let p = 0;
    while (p + 30 <= u8.length) {
      if (dv.getUint32(p, true) !== 0x04034b50) break;
      const method = dv.getUint16(p + 8, true);
      const compSize = dv.getUint32(p + 18, true);
      const nameLen = dv.getUint16(p + 26, true);
      const extraLen = dv.getUint16(p + 28, true);
      const name = dec.decode(u8.subarray(p + 30, p + 30 + nameLen));
      const dataStart = p + 30 + nameLen + extraLen;
      if (name === targetName || name.endsWith('/' + targetName)) {
        const slice = u8.subarray(dataStart, dataStart + compSize);
        const rawBytes = method === 0 ? slice : method === 8 ? await inflateRawBytes(slice) : null;
        if (!rawBytes) throw new Error('Phương thức nén ZIP không hỗ trợ: ' + method);
        return dec.decode(rawBytes);
      }
      if (!compSize) break;
      p = dataStart + compSize;
    }
    return null;
  }

  async function parseXmindBuffer(arrayBuffer, uidFn = () => Math.random().toString(36).slice(2, 9)) {
    const jsonText = await extractZipEntryText(arrayBuffer, 'content.json');
    if (!jsonText) throw new Error('Không tìm thấy dữ liệu content.json trong tệp .xmind.');
    const parsed = JSON.parse(jsonText);
    const sheet = Array.isArray(parsed) ? parsed[0] : parsed;
    if (!sheet?.rootTopic) throw new Error('Tệp .xmind không có chủ đề trung tâm (rootTopic).');

    const idMap = new Map();
    const mapTopic = (xt, isRoot = false) => {
      const id = isRoot ? 'root' : ('tp-' + uidFn());
      if (xt.id) idMap.set(xt.id, id);
      const node = {
        id,
        text: String(xt.title || (isRoot ? 'CHỦ ĐỀ TRUNG TÂM' : 'Chủ đề')).slice(0, 4000),
        children: []
      };
      const noteTxt = xt.notes?.plain?.content || xt.notes?.ops?.ops?.map(o => o.insert).join('') || '';
      if (noteTxt.trim()) node.note = noteTxt.trim().slice(0, 4000);
      if (Array.isArray(xt.labels) && xt.labels.length) {
        node.labels = xt.labels.filter(Boolean).map(l => String(l).trim().slice(0, 60)).slice(0, 8);
      }
      if (typeof xt.href === 'string' && /^https?:\/\//i.test(xt.href)) node.href = xt.href;
      if (Array.isArray(xt.markers) && xt.markers.length) {
        const mks = [];
        for (const m of xt.markers) {
          const mid = String(m.markerId || '').toLowerCase();
          if (mid.includes('priority-1')) mks.push('prio-1');
          else if (mid.includes('priority-2')) mks.push('prio-2');
          else if (mid.includes('priority-3')) mks.push('prio-3');
          else if (mid.includes('task-done')) mks.push('chk-done');
          else if (mid.includes('red')) mks.push('dot-red');
          else if (mid.includes('orange')) mks.push('dot-orange');
          else if (mid.includes('green')) mks.push('dot-green');
          else if (mid.includes('blue')) mks.push('dot-blue');
        }
        if (mks.length) node.markers = [...new Set(mks)].slice(0, 8);
      }
      if (!isRoot && xt.branch === 'folded') node.collapsed = true;
      const attached = xt.children?.attached || (Array.isArray(xt.children) ? xt.children : []);
      for (const ch of attached) node.children.push(mapTopic(ch, false));
      return node;
    };

    const root = mapTopic(sheet.rootTopic, true);
    const sc = String(sheet.rootTopic?.structureClass || '').toLowerCase();
    const layout = sc.includes('timeline') ? 'timeline'
      : sc.includes('logic') ? 'logic'
      : sc.includes('org') ? 'org'
      : sc.includes('tree') ? 'tree'
      : sc.includes('fishbone') ? 'fishbone'
      : 'mindmap';

    const relationships = (sheet.relationships || [])
      .map(r => ({
        id: 'rel-' + uidFn(),
        from: idMap.get(r.end1Id),
        to: idMap.get(r.end2Id),
        text: r.title ? String(r.title).trim().slice(0, 300) : ''
      }))
      .filter(r => r.from && r.to && r.from !== r.to);

    return {
      root,
      relationships,
      summaries: [],
      boundaries: [],
      mapStyle: {layout, theme: 'islands', branchWidth: 2, coloredBranch: false, compact: false, equalWidth: false, freePositioning: false},
      pitch: {order: []}
    };
  }

  // ---------- Kết xuất Sơ đồ tư duy ra Canvas chất lượng cao để xuất PNG & PDF ----------
  function renderMindmapCanvas(mm, imgMap, scale = 1.8) {
    const lay = computeMindmapLayout(mm);
    const pad = 48;
    const b = lay.bounds;
    const rw = Math.max(240, b.x1 - b.x0 + pad * 2);
    const rh = Math.max(180, b.y1 - b.y0 + pad * 2);
    const s = Math.min(scale, 3600 / Math.max(rw, rh));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(rw * s));
    cv.height = Math.max(1, Math.round(rh * s));
    const ctx = cv.getContext('2d');
    ctx.scale(s, s);
    ctx.translate(-b.x0 + pad, -b.y0 + pad);

    const bg = mm?.mapStyle?.bgColor || lay.theme.bg || '#4b5143';
    ctx.fillStyle = bg;
    ctx.fillRect(b.x0 - pad, b.y0 - pad, rw, rh);
    ctx.textBaseline = 'top';

    // 1. Boundaries
    for (const bd of lay.boundaries) {
      ctx.save();
      ctx.fillStyle = bd.fill;
      ctx.strokeStyle = bd.stroke;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bd.x, bd.y, bd.w, bd.h, 14);
      else ctx.rect(bd.x, bd.y, bd.w, bd.h);
      ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      if (bd.text) {
        ctx.fillStyle = bd.stroke;
        ctx.font = '600 11.5px Roboto, Arial, sans-serif';
        ctx.fillText(bd.text, bd.x + 12, bd.y + 6);
      }
      ctx.restore();
    }

    // 2. Spine (Timeline / Fishbone)
    if (lay.spine) {
      const sp = lay.spine;
      ctx.save();
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = sp.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sp.x1, sp.y1);
      ctx.lineTo(sp.x2, sp.y2);
      ctx.stroke();
      if (sp.arrow) {
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.moveTo(sp.x2 + 8, sp.y2);
        ctx.lineTo(sp.x2 - 4, sp.y2 - 5);
        ctx.lineTo(sp.x2 - 4, sp.y2 + 5);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    // 3. Edges
    for (const e of lay.edges) {
      ctx.save();
      ctx.strokeStyle = e.color;
      ctx.lineWidth = e.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (typeof Path2D === 'function') ctx.stroke(new Path2D(e.d));
      ctx.restore();
    }

    // 4. Summaries
    for (const sm of lay.summaries) {
      ctx.save();
      ctx.strokeStyle = sm.color;
      ctx.lineWidth = 2;
      if (typeof Path2D === 'function') ctx.stroke(new Path2D(sm.d));
      ctx.fillStyle = lay.theme.lv2.fill !== 'transparent' ? lay.theme.lv2.fill : 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(sm.x, sm.y, sm.w, sm.h, 8);
      else ctx.rect(sm.x, sm.y, sm.w, sm.h);
      ctx.fill();
      ctx.fillStyle = lay.theme.lv2.text || '#ffffff';
      ctx.font = '600 12.5px Roboto, Arial, sans-serif';
      ctx.fillText(sm.text, sm.x + 12, sm.y + (sm.h - 14) / 2);
      ctx.restore();
    }

    // 5. Topic cards
    for (const n of lay.nodes) {
      ctx.save();
      const rx = n.shape === 'pill' ? n.h / 2 : n.shape === 'rect' ? 3 : 10;
      if (n.shape === 'underline') {
        ctx.strokeStyle = n.borderColor !== 'transparent' ? n.borderColor : lay.theme.line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(n.x, n.y + n.h);
        ctx.lineTo(n.x + n.w, n.y + n.h);
        ctx.stroke();
      } else if (n.shape !== 'none' || n.fill !== 'transparent') {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(n.x, n.y, n.w, n.h, rx);
        else ctx.rect(n.x, n.y, n.w, n.h);
        if (n.fill && n.fill !== 'transparent') {
          ctx.fillStyle = n.fill;
          ctx.fill();
        }
        if (n.borderWidth > 0 && n.borderColor && n.borderColor !== 'transparent') {
          ctx.strokeStyle = n.borderColor;
          ctx.lineWidth = n.borderWidth;
          ctx.stroke();
        }
      }

      let curY = n.y + n.padY;
      if (n.raw.image?.name && n.imgW) {
        const im = imgMap?.get(n.raw.image.name);
        if (im) ctx.drawImage(im, n.x + n.padX, curY, n.imgW, n.imgH - 8);
        curY += n.imgH;
      }

      let textX = n.x + n.padX;
      for (const mkId of n.raw.markers || []) {
        const mk = MARKER_MAP.get(mkId);
        if (!mk) continue;
        ctx.fillStyle = mk.color;
        ctx.beginPath();
        ctx.arc(textX + 7, curY + n.lineH / 2 - 1, 7, 0, Math.PI * 2);
        ctx.fill();
        if (mk.text) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 9.5px Roboto, Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(mk.text, textX + 7, curY + n.lineH / 2 - 6);
          ctx.textAlign = 'left';
        }
        textX += 19;
      }
      if ((n.raw.markers || []).length) textX += 4;

      ctx.fillStyle = n.textColor;
      ctx.font = `${n.italic ? 'italic ' : ''}${n.bold ? '700' : '500'} ${n.fontSize}px ${fontStack(n.fontFamily)}`;
      for (const ln of n.lines) {
        ctx.fillText(ln, textX, curY);
        curY += n.lineH;
      }
      ctx.restore();
    }

    // 6. Relationships
    for (const rl of lay.rels) {
      ctx.save();
      ctx.strokeStyle = rl.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      if (typeof Path2D === 'function') ctx.stroke(new Path2D(rl.d));
      ctx.setLineDash([]);
      const L = 10, a = rl.aEnd;
      ctx.fillStyle = rl.color;
      ctx.beginPath();
      ctx.moveTo(rl.p2[0], rl.p2[1]);
      ctx.lineTo(rl.p2[0] - L * Math.cos(a - 0.42), rl.p2[1] - L * Math.sin(a - 0.42));
      ctx.lineTo(rl.p2[0] - L * Math.cos(a + 0.42), rl.p2[1] - L * Math.sin(a + 0.42));
      ctx.closePath(); ctx.fill();
      if (rl.text) {
        ctx.font = '500 12px Roboto, Arial, sans-serif';
        const tw = ctx.measureText(rl.text).width + 14;
        ctx.fillStyle = bg;
        ctx.fillRect(rl.mid[0] - tw / 2, rl.mid[1] - 10, tw, 20);
        ctx.strokeStyle = rl.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(rl.mid[0] - tw / 2, rl.mid[1] - 10, tw, 20);
        ctx.fillStyle = lay.theme.dark ? '#f8fafc' : '#1e293b';
        ctx.textAlign = 'center';
        ctx.fillText(rl.text, rl.mid[0], rl.mid[1] - 6);
      }
      ctx.restore();
    }
    return cv;
  }

  window.GDBoardCore = {
    ICONS, NOTE_COLORS, INK_COLORS, SHAPES, CONNECTABLE, TEMPLATES,
    MM_LAYOUT_LIST, MM_THEMES, MM_MARKERS, MARKER_MAP,
    shapeSvg, itemPorts, snapAnchor, connectorGeom,
    simplifyPts, hitPolyline, calcSmartGuides,
    buildTemplateItems, renderBoardCanvas, buildPdfFromCanvases,
    buildProcessSampleMindmap, computeMindmapLayout, fontStack,
    parseMarkdownOutline, toMarkdownOutline, parseXmindBuffer, renderMindmapCanvas
  };
})();
