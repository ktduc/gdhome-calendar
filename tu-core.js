/* Lõi dùng chung các công cụ công năng tủ (tủ bếp tu-bep.js, tủ module tu-mod.js – mọi loại tủ sau này dựng trên tủ module). Nạp trước các file tủ.
   - Vẽ SVG đơn vị mm: dim (giữ toạ độ để ra DIMLINEAR thật), chuỗi dim, làm tròn.
   - Copy AutoCAD: đọc hình đang vẽ ra dòng lệnh AutoLISP.
   - Khung giao diện + thao tác chung (ui): mọi loại tủ dùng cùng cách chọn / Ctrl chọn nhiều / chia đều / Delete / chuột phải /
     bấm đúp phóng to / chuột giữa pan / In / Copy AutoCAD / link khách. Loại tủ mới chỉ khai báo module + cách vẽ. */
(function (root) {
  // ---------- vẽ SVG (đơn vị mm) ----------
  const n = v => Math.round(v);
  // kích thước theo toạ độ SVG (y xuống): o 'h' đo theo x, đường kích thước nằm ở y = at; 'v' đo theo y, đường ở x = at.
  // data-d giữ toạ độ để nút Copy AutoCAD dựng DIMLINEAR thật (AutoCAD tự ghi số)
  const DIM_FS = 50;   // mọi dim cùng 1 cỡ chữ (anh Đức 06/12): tham số cỡ riêng của nơi gọi bỏ qua
  function dim(x1, y1, x2, y2, o, at) { const fs = DIM_FS;
    const v = Math.round(o === 'h' ? Math.abs(x2 - x1) : Math.abs(y2 - y1)), L = (a, b, c, d) => '<line x1="' + n(a) + '" y1="' + n(b) + '" x2="' + n(c) + '" y2="' + n(d) + '"/>', k = 16;
    if (!v) return '';
    const a = o === 'h'
      ? [L(x1, at, x2, at), L(x1, y1, x1, at), L(x2, y2, x2, at), L(x1 - k, at + k, x1 + k, at - k), L(x2 - k, at + k, x2 + k, at - k), '<text x="' + n((x1 + x2) / 2) + '" y="' + n(at - 14) + '" style="font-size:' + fs + 'px">' + v + '</text>']
      : [L(at, y1, at, y2), L(x1, y1, at, y1), L(x2, y2, at, y2), L(at - k, y1 + k, at + k, y1 - k), L(at - k, y2 + k, at + k, y2 - k), '<text x="' + n(at - 14) + '" y="' + n((y1 + y2) / 2) + '" style="font-size:' + fs + 'px" transform="rotate(-90 ' + n(at - 14) + ' ' + n((y1 + y2) / 2) + ')">' + v + '</text>'];
    return '<g class="kb-dg" data-d="' + [x1, y1, x2, y2, at].map(n).join(' ') + ' ' + o + '">' + a.join('') + '</g>';
  }
  // chuỗi kích thước qua các điểm (đã sắp xếp), cùng cao độ / cùng mép
  const chainH = (xs, y, at, fs) => xs.slice(1).map((x, i) => dim(xs[i], y, x, y, 'h', at, fs)).join('');
  const chainV = (ys, x, at, fs) => ys.slice(1).map((y, i) => dim(x, ys[i], x, y, 'v', at, fs)).join('');
  const uniq = a => [...new Set(a.map(Math.round))].sort((p, q) => p - q);

  // bấm đúp phóng to 3 lần quanh điểm bấm, bấm đúp lần nữa về toàn cảnh; đang phóng to thì giữ chuột giữa để kéo (pan).
  // Dùng chung tủ bếp + tủ áo; trả về hàm gọi lại sau mỗi lần vẽ lại svg
  // onz(k): báo tỉ lệ phóng (1 = vừa khung) cho thanh tỉ lệ dưới bản vẽ
  function zoomPan(draw, onz) {
    let zoom = null, pan = null;
    const svg = () => draw.querySelector('svg'), fullW = () => +(svg()?.dataset.vb || '0 0 1').split(/\s+/)[2] || 1;
    const apply = () => { if (zoom && svg()) svg().setAttribute('viewBox', zoom.map(n).join(' ')); onz?.(zoom ? fullW() / zoom[2] : 1); };
    // bấm đúp tự nhận qua 2 lần nhấn chuột (không dùng sự kiện dblclick): trang vẽ lại svg sau mỗi lần bấm (chọn tủ) thì dblclick rơi vào nút đã bị thay
    let last = null;
    draw.addEventListener('pointerdown', e => { if (e.button !== 0) return; const t = performance.now();
      if (last && t - last.t < 400 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 8) { last = null; dbl(e); } else last = {t, x: e.clientX, y: e.clientY}; }, true);
    const dbl = e => {
      const s = svg(); if (!s) return;
      if (zoom) { zoom = null; s.setAttribute('viewBox', s.dataset.vb); onz?.(1); return; }
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse()), vb = s.viewBox.baseVal, w = vb.width / 3, h = vb.height / 3;
      s.dataset.vb = s.getAttribute('viewBox'); zoom = [p.x - w / 2, p.y - h / 2, w, h]; apply();
    };
    draw.addEventListener('mousedown', e => {
      if (e.button !== 1 || !zoom || !svg()) return;
      e.preventDefault(); pan = {x: e.clientX, y: e.clientY, z: zoom.slice(), k: 1 / svg().getScreenCTM().a}; draw.classList.add('is-pan');
    });
    addEventListener('mousemove', e => { if (!pan) return; zoom[0] = pan.z[0] - (e.clientX - pan.x) * pan.k; zoom[1] = pan.z[1] - (e.clientY - pan.y) * pan.k; apply(); });
    addEventListener('mouseup', () => { if (pan) { pan = null; draw.classList.remove('is-pan'); } });
    // vẽ lại (đổi kích thước, hoàn tác…): giữ nguyên vùng đang phóng to, không nhảy tỉ lệ xem
    const re = () => { const s = svg(); if (!s) return; s.dataset.vb = s.getAttribute('viewBox'); apply(); };
    // phóng / thu theo hệ số f quanh tâm khung đang xem; f = 0: về vừa khung
    re.by = f => { const s = svg(); if (!s) return; const vb = s.dataset.vb.split(/\s+/).map(Number), v = zoom || vb, w = f ? v[2] / f : vb[2];
      if (w >= vb[2] - .5) { zoom = null; s.setAttribute('viewBox', s.dataset.vb); onz?.(1); return; }
      const h = w * vb[3] / vb[2], cx = v[0] + v[2] / 2, cy = v[1] + v[3] / 2; zoom = [cx - w / 2, cy - h / 2, w, h]; apply(); };
    return re;
  }


  // ---------- xuất AutoCAD: đọc hình đang vẽ (đã có toạ độ thật mm) -> dòng lệnh AutoLISP dán vào ô Command ----------
  // Mỗi dòng 1 biểu thức: nét = entmake (LINE / LWPOLYLINE / CIRCLE / TEXT font Arial), kích thước = DIMLINEAR thật. Đặt bên phải bản vẽ đang có, gói 1 lần Undo.
  // bộ layer GD HOME theo bảng layer của anh (bản vẽ đã có thì giữ nguyên thông số layer; chưa có thì tạo đúng màu / nét như bảng).
  // Mọi đối tượng màu / nét / độ dày ByLayer. Chỉ số: 0 đồ nội thất, 1 nét mảnh, 2 khuất (hướng mở cánh / kéo, tủ trên ở mặt bằng, góc mù),
  // 3 chữ, 4 cắt đồ nội thất, 5 dim (style GD-20 nếu có), 6 tường, 7 thiết bị, 8 nét thấy (mặt cắt)
  const CAD_LAYERS = [['-GD-DO NOI THAT', 27], ['-GD-MANH', 149], ['-GD-KHUAT', 247, 'HIDDEN2'], ['-GD-TEXT', 145], ['-GD-CAT DNT', 42], ['-GD-DIM', 16], ['-GD-TUONG', 255], ['-GD-THIET BI', 146], ['-GD-THAY', 155], ['-GD-MO 50%', 195, 0, 50], ['.GD HS-DEN - CHIEU SANG', 2, 'LED_LINE']];   // lớp 10: nét LED (PLINE rộng 25, ltscale 5)   // MO 50%: chân, chân tăng (trong suốt 50)
  // mặt đứng: tấm đặc vẽ sau che nét các tấm vẽ trước (SVG che bằng màu tô, AutoCAD không có) -> cắt bỏ đoạn nét nằm trong tấm che
  const CAD_COVER = '.kb-door, .kb-plinth, .kb-panel, .kb-pvc, .kb-app, .kb-top, .kb-stone, .kb-cap, .kb-splash';
  // đoạn [x1, y1, x2, y2] trừ phần nằm hẳn trong các tấm che R: đa giác lồi {P, H} (H: lỗ, vd khung pano phẳng) hoặc hình chữ nhật [x0, y0, x1, y1].
  // Nét trùng mép tấm che (cách mép ≤ e) vẫn giữ; nét trong lỗ vẫn thấy
  function cadClip(sg, R, e = .5) {
    const p = [sg[0], sg[1]], d = [sg[2] - sg[0], sg[3] - sg[1]], L = Math.hypot(...d);
    if (L < e) return [];
    // khoảng t (0..1) của đoạn nằm trong đa giác lồi P, cách mọi cạnh > m
    const span = (P, m) => { let a = 0, b = 1; const ar = P.reduce((s, q, i) => { const r = P[(i + 1) % P.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0), sg0 = ar > 0 ? 1 : -1;
      for (let i = 0; i < P.length; i++) { const q = P[i], r = P[(i + 1) % P.length], ex = r[0] - q[0], ey = r[1] - q[1], el = Math.hypot(ex, ey); if (el < 1e-9) continue;
        const nx = -ey * sg0 / el, ny = ex * sg0 / el, f0 = nx * (p[0] - q[0]) + ny * (p[1] - q[1]), fd = nx * d[0] + ny * d[1];
        if (Math.abs(fd) < 1e-9) { if (f0 <= m) return null; continue; }
        const t = (Math.min(m, 0) - f0) / fd;   /* cắt ngang mép: che tới đúng mép, 2 tấm liền nhau không sót mẩu */ if (fd > 0) a = Math.max(a, t); else b = Math.min(b, t); if (a >= b) return null; }
      return [a, b]; };
    const box = r => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
    let vis = [[0, 1]];
    for (const c of R) {
      const P = Array.isArray(c) ? box(c) : c.P, H = Array.isArray(c) ? null : c.H, o = span(P, e); if (!o) continue;
      const h = H && span(H, -e), hide = h ? [[o[0], Math.min(o[1], h[0])], [Math.max(o[0], h[1]), o[1]]].filter(([a, b]) => b > a) : [o];
      for (const [a, b] of hide) vis = vis.flatMap(([u, v]) => v <= a || u >= b ? [[u, v]] : [[u, Math.max(u, a)], [Math.min(v, b), v]].filter(([x, y]) => (y - x) * L > e));
    }
    return vis.map(([u, v]) => [p[0] + d[0] * u, p[1] + d[1] * u, p[0] + d[0] * v, p[1] + d[1] * v]);
  }
  // o (tuỳ chọn, plugin SketchUp dùng): layer(el) -> chỉ số lớp đè; lay thêm lớp [[tên, màu, nét]]; ds / dsc kiểu dim + DIMSCALE dự phòng; ts kiểu chữ (có trong bản vẽ thì dùng);
  // org [x, y] gốc toạ độ CAD (toạ độ SVG) thay cho góc dưới-trái bản vẽ; tail(str, num) thêm lệnh LISP trước khi kết thúc (vd chèn khung tên)
  function cadScript(svg, o = {}) {
    const LAY = o.lay ? CAD_LAYERS.concat(o.lay) : CAD_LAYERS, DS = o.ds || 'GD-20';
    const inv = svg.getScreenCTM().inverse(), items = [];
    const tr = (m, x, y) => { const p = new DOMPoint(x, y).matrixTransform(m); return [p.x, -p.y]; };
    const num = (v, d = 1) => (+v).toFixed(d);
    const str = t => '"' + String(t).replace(/[\\"]/g, c => '\\' + c).replace(/[^\x20-\x7e]/g, c => '\\\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')) + '"';
    const layer = el => o.layer?.(el) ?? layer0(el);
    const layer0 = el => el.matches('text') ? 3 : el.matches('.kb-wall, .kb-wallp') ? 6 : el.matches('.kb-leg') ? 9 : el.matches('.kb-sv') ? 8 : el.closest('.kb-secd') && !el.closest('.kb-cutp') || el.matches('.kb-cut') ? 4
      : el.matches('.kb-ledln') ? 10 : el.matches('.kb-cutl') ? 5 : el.matches('.kb-sym, .kb-up-plan, .kb-blind, .kb-axis') ? 2 : el.matches('.kb-app, .kb-burner, .kb-sink') ? 7 : el.matches('.kb-plinth, .kb-leg') ? 9 : el.matches('.kb-acc, .kb-lead, .kb-pdiv, .kb-pano, .kb-qtb, .kb-qth') ? 1 : 0;
    // hình của phần tử (toạ độ CAD): danh sách {p: [[x, y]…], c: kín}
    const subs = (el, m) => { const g = k => +el.getAttribute(k) || 0, T = (x, y) => tr(m, x, y);
      if (el.tagName === 'rect') { const x = g('x'), y = g('y'), w = g('width'), h = g('height'); return w > 0 && h > 0 ? [{p: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => T(a, b)), c: 1}] : []; }
      if (el.tagName === 'line') return [{p: [T(g('x1'), g('y1')), T(g('x2'), g('y2'))], c: 0}];
      if (el.tagName === 'polygon') { const q = (el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number); return [{p: q.flatMap((v, i) => i % 2 ? [] : [T(v, q[i + 1])]), c: 1}]; }
      if (el.tagName !== 'path') return [];
      const dd = el.getAttribute('d') || ''; if (/[^MLZHV\d\s.,-]/i.test(dd)) return [];
      const out = []; let cur = [], x = 0, y = 0;
      const end = c => { if (cur.length >= 2) out.push({p: cur, c}); cur = []; };
      for (const [, c, a, b] of dd.matchAll(/([MLHVZ])\s*(-?[\d.]+)?[\s,]*(-?[\d.]+)?/gi)) {
        const C = c.toUpperCase();
        if (C === 'Z') { end(1); continue; }
        if (C === 'M') end(0);
        if (C === 'H') x = +a; else if (C === 'V') y = +a; else { x = +a; y = +b; }
        cur.push(T(x, y));
      }
      end(0); return out; };
    // chuỗi ≥ 3 đoạn đều nhau, rẽ cùng góc = cung tròn (ván bo) -> 1 cung AutoCAD: bulge = tan(góc ôm / 4) ở đỉnh đầu cung, đỉnh giữa cung bỏ (null)
    // cung tròn trong đa giác: ≥ 4 điểm liền nằm trên 1 đường tròn (toạ độ đã làm tròn 1 mm nên so theo bán kính, không theo độ dài đoạn), cùng chiều rẽ -> 1 đoạn bulge
    const arcs = P => { const n = P.length, bg = P.map(() => 0), ang = (a, b, c) => { const t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); return Math.atan2(Math.sin(t), Math.cos(t)); };
      const circ = (a, b, c) => { const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])); if (Math.abs(d) < 1e-9) return null;
        const s = q => q[0] * q[0] + q[1] * q[1], x = (s(a) * (b[1] - c[1]) + s(b) * (c[1] - a[1]) + s(c) * (a[1] - b[1])) / d, y = (s(a) * (c[0] - b[0]) + s(b) * (a[0] - c[0]) + s(c) * (b[0] - a[0])) / d; return [x, y, Math.hypot(a[0] - x, a[1] - y)]; };
      const ok = (i, j) => { const c = circ(P[i], P[(i + j) >> 1], P[j]); if (!c) return null; const tol = Math.max(.75, c[2] * .01); let sg = 0, th = 0;
        for (let k = i; k <= j; k++) { if (Math.abs(Math.hypot(P[k][0] - c[0], P[k][1] - c[1]) - c[2]) > tol) return null;
          const l = k > i ? Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]) : 0, l0 = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
          if (k > i && (l > c[2] * .6 || l > l0 * 2.5 || l0 > l * 2.5)) return null;   // đoạn dài / lệch cỡ: cạnh thẳng, không phải cung
          if (k > i && k < j) { const d = ang(P[k - 1], P[k], P[k + 1]); if (Math.abs(d) < 1e-3 || Math.abs(d) > .8 || sg && Math.sign(d) !== sg) return null; sg = Math.sign(d); } }
        for (let k = i; k < j; k++) { const t = Math.atan2(P[k + 1][1] - c[1], P[k + 1][0] - c[0]) - Math.atan2(P[k][1] - c[1], P[k][0] - c[0]); th += Math.atan2(Math.sin(t), Math.cos(t)); }
        return th; };
      let i = 0;
      while (i < n - 3) {
        let j = i + 3, th = ok(i, j);
        if (th === null) { i++; continue; }
        while (j + 1 < n) { const t = ok(i, j + 1); if (t === null) break; j++; th = t; }
        bg[i] = Math.tan(th / 4); for (let k = i + 1; k < j; k++) bg[k] = null; i = j;
      }
      return bg; };
    // đa giác kín: bắt đầu ở góc gãy nhất để cung không bị cắt đôi ở điểm đầu
    const corner0 = P => { const t = k => { const a = P[(k + P.length - 1) % P.length], b = P[k], c = P[(k + 1) % P.length]; const v = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); return Math.abs(Math.atan2(Math.sin(v), Math.cos(v))); };
      let m = 0; P.forEach((_, k) => { if (t(k) > t(m)) m = k; }); return P.slice(m).concat(P.slice(0, m)); };
    const bbP = P => [Math.min(...P.map(q => q[0])), Math.min(...P.map(q => q[1])), Math.max(...P.map(q => q[0])), Math.max(...P.map(q => q[1]))];
    const area = P => Math.abs(P.reduce((s, q, i) => { const r = P[(i + 1) % P.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
    const convex = P => { let sg = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], c = P[(i + 2) % P.length], z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (Math.abs(z) < 1e-6) continue; if (sg && Math.sign(z) !== sg) return false; sg = Math.sign(z); } return true; };
    // tấm che từng mặt đứng (theo thứ tự vẽ): hình kín lồi (khung pano phẳng: viền ngoài + 1 lỗ)
    const els = [...svg.querySelectorAll('rect, line, circle, polygon, path, text')], cov = new Map();
    const elevOf = el => { const g = el.closest('[data-layer]'); return g && /^elev/.test(g.dataset.layer) && !el.closest('.kb-secg') ? g : null; };
    els.forEach((el, i) => {
      const g = el.tagName !== 'line' && el.tagName !== 'text' && el.tagName !== 'circle' && el.matches(CAD_COVER) && elevOf(el); if (!g || +getComputedStyle(el).opacity <= .9) return;
      const S = subs(el, inv.multiply(el.getScreenCTM())).filter(q => q.c && q.p.length >= 3 && convex(q.p)).sort((a, b) => area(b.p) - area(a.p));
      if (!S.length || S.length > 2) return;
      if (!cov.has(g)) cov.set(g, []); cov.get(g).push({i, P: S[0].p, H: S[1]?.p || null, bb: bbP(S[0].p)});
    });
    const hid = (el, i, r) => { const g = elevOf(el); return g && cov.has(g) ? cov.get(g).filter(c => c.i > i && c.bb[0] < r[2] && r[0] < c.bb[2] && c.bb[1] < r[3] && r[1] < c.bb[3]) : []; };
    const A = (k, la, ...v) => items.push({k, la, v});
    els.forEach((el, ei) => {
      if (el.closest('.kb-human, .kb-gio, .is-hid, .kb-dg, .kb-wa, .kb-qcopy, .kb-qhit, .kb-hitbox, title') || el.matches('.kb-floorp, .kb-dimline, .kb-glass, .kb-leaddot, .kb-ledglow, .kb-led') || (el.matches('.kb-dim') && !el.matches('.kb-ttl, .kb-qs'))) return;
      if (el.tagName !== 'text') { const cs = getComputedStyle(el), no = c => !c || c === 'none' || c === 'transparent' || /^rgba\(.*,\s*0\)$/.test(c); if (no(cs.stroke) && no(cs.fill) || cs.display === 'none' || +cs.opacity === 0) return; }   // nét vô hình (vùng bấm chọn tủ, mạch kéo…) không xuất
      const m = inv.multiply(el.getScreenCTM()), la = layer(el), g = k => +el.getAttribute(k) || 0;
      if (el.tagName === 'circle') A('C', la, ...tr(m, g('cx'), g('cy')), g('r') * Math.hypot(m.a, m.b));
      else for (const q of subs(el, m)) {
        const R = hid(el, ei, bbP(q.p));
        if (la === 10 && q.p.length === 2) { A('E', la, ...q.p[0], ...q.p[1]); continue; }   // LED: PLINE rộng 25, không bị cánh che
        if (!R.length) { if (q.p.length === 2 && !q.c) A('L', la, ...q.p[0], ...q.p[1]); else if (q.p.length >= 5 && (q.c && (q.p = corner0(q.p)), arcs(q.c ? [...q.p, q.p[0]] : q.p).some(b => b))) { const bg = arcs(q.c ? [...q.p, q.p[0]] : q.p), keep = q.p.map((_, i) => i === 0 || !q.c && i === q.p.length - 1 || bg[i] !== null); A('B', la, q.c, ...q.p.flatMap((p, i) => keep[i] ? [...p, bg[i] || 0] : [])); } else if (q.c ? q.p.length >= 3 : q.p.length >= 2) A('P', la, q.c, ...q.p.flat()); continue; }
        // bị che 1 phần: tách cạnh, bỏ đoạn khuất sau tấm vẽ sau
        q.p.forEach((a, k) => { if (k === q.p.length - 1 && !q.c) return; const b = q.p[(k + 1) % q.p.length]; cadClip([...a, ...b], R).forEach(sg => A('L', la, ...sg)); });
      }
      if (el.tagName === 'text' && el.textContent.trim()) {
        const cs = getComputedStyle(el), [px, py] = tr(m, g('x'), g('y')), sc = Math.hypot(m.a, m.b);
        A('T', 3, px, py, parseFloat(cs.fontSize) * sc * .72, -Math.atan2(m.b, m.a), {start: 0, end: 2}[cs.textAnchor] ?? 1, /middle|central/.test(cs.dominantBaseline) ? 2 : 0, el.textContent.trim());
      }
    });
    for (const gd of svg.querySelectorAll('.kb-dg')) {
      const [x1, y1, x2, y2, a] = gd.dataset.d.split(' ').map(Number), o = gd.dataset.d.split(' ')[5], m = inv.multiply(gd.getScreenCTM());
      A('D', 5, ...tr(m, x1, y1), ...tr(m, x2, y2), ...(o === 'h' ? tr(m, (x1 + x2) / 2, a) : tr(m, a, (y1 + y2) / 2)), o === 'h' ? '_H' : '_V');
    }
    // dời gốc về góc dưới-trái bản vẽ để đặt cạnh bản vẽ đang có
    const xs = [], ys = [];
    items.forEach(it => { if (it.k === 'L' || it.k === 'D' || it.k === 'E') { xs.push(it.v[0], it.v[2]); ys.push(it.v[1], it.v[3]); } else if (it.k === 'P') it.v.slice(1).forEach((v, i) => (i % 2 ? ys : xs).push(v)); else if (it.k === 'B') it.v.slice(1).forEach((v, i) => i % 3 === 2 ? 0 : (i % 3 ? ys : xs).push(v)); else { xs.push(it.v[0]); ys.push(it.v[1]); } });
    const mx = o.org ? o.org[0] : Math.min(...xs), my = o.org ? -o.org[1] : Math.min(...ys), W = Math.max(...xs) - mx, Hh = Math.max(...ys) - my;
    const sh = it => it.k === 'P' ? [it.v[0], ...it.v.slice(1).map((v, i) => v - (i % 2 ? my : mx))] : it.k === 'B' ? [it.v[0], ...it.v.slice(1).map((v, i) => i % 3 === 2 ? v : v - (i % 3 ? my : mx))] : it.k === 'D' || it.k === 'L' || it.k === 'E' ? it.v.map((v, i) => i < 6 ? v - (i % 2 ? my : mx) : v) : it.v.map((v, i) => i === 0 ? v - mx : i === 1 ? v - my : v);
    const VARS = '"OSMODE" "CMDECHO" "CLAYER" "DIMSCALE" "DIMTSZ" "DIMTAD" "DIMTIH" "DIMTOH" "DIMDEC" "DIMTXSTY" "DIMASZ" "DIMEXO" "DIMEXE" "DIMGAP"';
    const out = [
      '(progn (vl-load-com) (setq gdh-v (list ' + VARS + ') gdh-o (mapcar (quote getvar) gdh-v)) (setvar "CMDECHO" 0) (setvar "OSMODE" 0) (command "_.UNDO" "_BE")' +
        ' (if (not (tblsearch "STYLE" "GDH")) (entmake (list (cons 0 "STYLE") (cons 100 "AcDbSymbolTableRecord") (cons 100 "AcDbTextStyleTableRecord") (cons 2 "GDH") (cons 70 0) (cons 40 0.0) (cons 41 1.0) (cons 50 0.0) (cons 71 0) (cons 42 2.5) (cons 3 "arial.ttf") (cons 4 ""))))' +
        ' (foreach t0 (list "HIDDEN2" "DASHED") (if (not (tblsearch "LTYPE" t0)) (vl-catch-all-apply (function (lambda () (vla-load (vla-get-linetypes (vla-get-activedocument (vlax-get-acad-object))) t0 "acadiso.lin"))))))' +
        ' (setq gdh-ly (list ' + LAY.map(l => '"' + l[0] + '"').join(' ') + '))' +
        ' (foreach l (list ' + LAY.map(l => '(list "' + l[0] + '" ' + l[1] + ' "' + (l[2] || 'Continuous') + '")').join(' ') + ') (if (not (tblsearch "LAYER" (car l))) (entmake (list (cons 0 "LAYER") (cons 100 "AcDbSymbolTableRecord") (cons 100 "AcDbLayerTableRecord") (cons 2 (car l)) (cons 70 0) (cons 62 (cadr l)) (cons 6 (cond ((tblsearch "LTYPE" (caddr l)) (caddr l)) ((and (= (caddr l) "HIDDEN2") (tblsearch "LTYPE" "DASHED")) "DASHED") ("Continuous")))))))' +
        LAY.filter(l => l[3]).map(l => ' (command "_.-LAYER" "_TR" "' + l[3] + '" "' + l[0] + '" "")').join('') +
        ' (setq gdh-a (getvar "EXTMIN") gdh-z (getvar "EXTMAX") gdh-b (if (and (> (car gdh-z) (car gdh-a)) (< (car gdh-z) 1e15)) (list (+ (car gdh-z) 3000.0) (cadr gdh-a)) (list 0.0 0.0)))' +
        // dim theo style GD-20 của anh; bản vẽ chưa có style đó thì dùng thông số tạm
        ' (setq gdh-ds (getvar "DIMSTYLE") gdh-ts (if (and ' + (o.ts ? '"' + o.ts + '"' : 'nil') + ' (tblsearch "STYLE" "' + (o.ts || '') + '")) "' + (o.ts || '') + '" "GDH")) (if (tblsearch "DIMSTYLE" "' + DS + '") (command "_.-DIMSTYLE" "_R" "' + DS + '")' +
        ' (progn (setvar "DIMSCALE" ' + num(o.dsc || 25) + ') (setvar "DIMTSZ" 0.8) (setvar "DIMTAD" 1) (setvar "DIMTIH" 0) (setvar "DIMTOH" 0) (setvar "DIMDEC" 0) (setvar "DIMTXSTY" "GDH") (setvar "DIMEXO" 0.6) (setvar "DIMEXE" 1.0) (setvar "DIMGAP" 0.4)))' +
        ' (defun gdh-p (x y) (list (+ x (car gdh-b)) (+ y (cadr gdh-b)) 0.0)) (defun gdh-q (x y) (list (+ x (car gdh-b)) (+ y (cadr gdh-b))))' +
        ' (defun gdh (k la r / ps c lt) (setq lt (= la 2) la (nth la gdh-ly)) (cond' +
        ' ((= k "L") (entmake (append (list (cons 0 "LINE") (cons 8 la)) (if lt (list (cons 48 100.0))) (list (cons 10 (gdh-p (nth 0 r) (nth 1 r))) (cons 11 (gdh-p (nth 2 r) (nth 3 r)))))))' +
        ' ((= k "P") (setq c (car r) r (cdr r)) (while r (setq ps (cons (cons 10 (gdh-q (car r) (cadr r))) ps) r (cddr r))) (entmake (append (list (cons 0 "LWPOLYLINE") (cons 100 "AcDbEntity") (cons 8 la)) (if lt (list (cons 48 100.0))) (list (cons 100 "AcDbPolyline") (cons 90 (length ps)) (cons 70 (if lt (+ c 128) c))) (reverse ps))))' +
        ' ((= k "B") (setq c (car r) r (cdr r)) (while r (setq ps (cons (cons 42 (caddr r)) (cons (cons 10 (gdh-q (car r) (cadr r))) ps)) r (cdddr r))) (entmake (append (list (cons 0 "LWPOLYLINE") (cons 100 "AcDbEntity") (cons 8 la) (cons 100 "AcDbPolyline") (cons 90 (/ (length ps) 2)) (cons 70 c)) (reverse ps))))' +
        ' ((= k "E") (entmake (list (cons 0 "LWPOLYLINE") (cons 100 "AcDbEntity") (cons 8 la) (cons 48 5.0) (cons 100 "AcDbPolyline") (cons 90 2) (cons 70 0) (cons 43 25.0) (cons 10 (gdh-q (nth 0 r) (nth 1 r))) (cons 10 (gdh-q (nth 2 r) (nth 3 r))))))' +
        ' ((= k "C") (entmake (list (cons 0 "CIRCLE") (cons 8 la) (cons 10 (gdh-p (nth 0 r) (nth 1 r))) (cons 40 (nth 2 r)))))' +
        ' ((= k "T") (setq c (gdh-p (nth 0 r) (nth 1 r))) (entmake (list (cons 0 "TEXT") (cons 8 la) (cons 10 c) (cons 11 c) (cons 40 (nth 2 r)) (cons 50 (nth 3 r)) (cons 7 gdh-ts) (cons 72 (nth 4 r)) (cons 73 (nth 5 r)) (cons 1 (nth 6 r)))))' +
        ' ((= k "D") (setvar "CLAYER" la) (command "_.DIMLINEAR" (gdh-p (nth 0 r) (nth 1 r)) (gdh-p (nth 2 r) (nth 3 r)) (nth 6 r) (gdh-p (nth 4 r) (nth 5 r)))))) (princ))',
      ...items.map(it => '(gdh "' + it.k + '" ' + it.la + ' (list ' + sh(it).map((v, i) => typeof v === 'string' ? str(v) : ((it.k === 'P' || it.k === 'B') && i === 0) || (it.k === 'T' && i >= 4) ? String(v) : num(v, it.k === 'T' && i === 3 || it.k === 'B' && i % 3 === 0 && i > 0 ? 5 : 1)).join(' ') + '))'),
      ...(o.tail ? [o.tail(str, num)] : []),
      '(progn (if (and (/= gdh-ds "' + DS + '") (tblsearch "DIMSTYLE" gdh-ds)) (command "_.-DIMSTYLE" "_R" gdh-ds)) (command "_.UNDO" "_E") (mapcar (quote setvar) gdh-v gdh-o) (command "_.ZOOM" "_W" (gdh-p -500.0 -500.0) (gdh-p ' + num(W + 500) + ' ' + num(Hh + 500) + ')) (princ "\\nGD HOME: da ve xong ban ve tu bep (lop -GD-*).") (princ))',
    ];
    // dòng khởi tạo dài: xuống dòng giữa các vế (ngoặc còn mở thì AutoCAD đọc tiếp), mỗi dòng dưới ~400 ký tự
    out[0] = out[0].replace(/ (\((?:defun|if|setq|foreach|setvar "DIMSCALE"|\(= k))/g, '\n$1');
    return out.join('\n') + '\n';
  }


  // ---------- thao tác chung ----------
  const clamp = (v, a, b) => Math.min(b, Math.max(a, Math.round(+v || 0)));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  // chia đều tổng rộng các phần tử {w} (giữ tổng, lệch tối đa 1 mm)
  function evenW(items) {
    const k = items.length, tot = items.reduce((a, x) => a + x.w, 0);
    items.forEach((x, i) => { x.w = Math.floor(tot * (i + 1) / k) - Math.floor(tot * i / k); });
    return items;
  }
  // Ctrl + bấm: thêm / bỏ 1 mục khỏi nhóm đang chọn
  const toggle = (list, item, eq) => list.some(x => eq(x, item)) ? list.filter(x => !eq(x, item)) : [...list, item];

  // Khung giao diện chung của mọi loại tủ: thanh công cụ (phần riêng + Mẫu gợi ý / In / Copy AutoCAD / Copy link),
  // danh sách module bên trái, ô sửa, hình vẽ + cảnh báo + FIT, bảng công năng bên phải, menu chuột phải.
  // Tự lo: lưu nháp + link #p=, toast, vừa 1 màn hình, bấm đúp phóng to + chuột giữa pan, Esc / bấm ngoài đóng menu, Delete xoá.
  // o: {key, path, client, toast, cls, bar, hint, title, palLabel, sample, normalize, decode, encode, summary, state(), full(), onDelete(), load(st), reset()}
  // ---- vật liệu dùng chung cho mọi loại tủ: chọn mã gỗ từ Dữ liệu dùng chung, ảnh map thu nhỏ (blob URL) cho 2D / 3D ----
  const LIB = ['/material-template.js', '/ai-client.js', '/library-attributes.js', '/catalogue-import-history.js', '/catalogue-pdf.js', '/asset-library.js'];
  let libP = null;
  function loadLib() {   // nạp khi cần, trang tủ không nặng thêm lúc mở
    const W = typeof window !== 'undefined' ? window : {};
    if (W.GDHomeAssets) return Promise.resolve();
    if (!libP) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/asset-library.css'; document.head.appendChild(l);
      libP = LIB.reduce((p, src) => p.then(() => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Không tải được ' + src)); document.head.appendChild(s); })), Promise.resolve())
        .catch(e => { libP = null; throw e; });
    }
    return libP;
  }
  // ảnh map gốc nặng -> thu nhỏ 1 lần thành blob URL (chuỗi ngắn trong SVG, trình duyệt giữ ảnh đã giải mã); ảnh chặn CORS thì dùng nguyên ảnh
  const smallC = {}, smallImg = (u, px = 1024) => smallC[u + '|' + px] ||= new Promise(ok => { const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => { try { const k = Math.min(1, px / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob(b => ok(b ? URL.createObjectURL(b) : u), 'image/jpeg', .85); } catch { ok(u); } };
    im.onerror = () => ok(u); im.src = u; });
  // 1 mã vật liệu {n tên, a mã ảnh, h màu}: chuẩn hoá (dữ liệu từ link khách)
  const normMat1 = x => x && typeof x === 'object' && (x.n || x.a || x.h) ? {n: String(x.n || '').slice(0, 80), a: /^[\w.-]{1,120}$/.test(x.a || '') ? x.a : '', h: /^#[0-9a-f]{6}$/i.test(x.h || '') ? x.h : ''} : null;
  // chọn mã gỗ (hoặc đá) -> cb({n, a, h})
  const pickMat = (btn, title, cb, stone) => loadLib().then(() => (typeof window !== 'undefined' ? window : {}).GDHomeAssets[stone ? 'pickLibrary' : 'pickWood'](btn, {...(stone ? {groupName: 'Đá'} : {}), title, onPick: it => {
    if (it) cb(normMat1({n: [it.code, it.name].filter(Boolean).join(' ') || it.brand || (stone ? 'Đá' : 'Mã gỗ'), a: it.full || '', h: it.hex || ''}));
  }}));
  // ô vật liệu: ảnh / màu + tên
  const paintMat = (b, m) => { const i = b.querySelector('i'); b.querySelector('b').textContent = m?.n || 'chọn'; b.classList.toggle('is-on', !!m); i.style.background = m?.h || '';
    if (m?.a) loadLib().then(() => window.GDHomeAssets.assetUrl(m.a)).then(u => { i.style.background = 'center / cover url("' + u + '")'; }).catch(() => {}); };
  const matUrl = (m, px = 1024) => m?.a ? loadLib().then(() => window.GDHomeAssets.assetUrl(m.a)).then(u => smallImg(u, px)) : Promise.resolve(null);

  function ui(rootEl, o) {
    const client = !!o.client;
    rootEl.classList.add('kb', ...(o.cls ? [o.cls] : []));
    // nút thao tác (Hoàn tác / Làm lại / Mẫu gợi ý / In / CAD / link) lên thanh tiêu đề trang nếu có (Tool nhỏ), trang khách để đầu cột trái;
    // thiết lập (dạng bếp, kích thước, tuỳ chọn) gom vào cột trái cho hình rộng chỗ; bảng công năng ẩn / hiện được
    const SIDE = 'gd-kb-side';
    rootEl.innerHTML = '<div class="kb-body"><div class="kb-left"><details class="kb-setup" open><summary>Thiết lập</summary><div class="kb-bar">' + o.bar + '</div></details>' +
      '<aside class="kb-pal" aria-label="' + o.palLabel + '"></aside>' +
      '<p class="kb-hint">' + o.hint + ' · Ctrl + bấm chọn nhiều để chia đều / dàn kín / xoá · bấm đúp phóng to, giữ chuột giữa để kéo · chuột phải đổi nhanh · Delete xoá · Ctrl+Z / Ctrl+Y hoàn tác / làm lại · số đo mm' +
      (client ? '' : ' · link gửi khách giữ nguyên phương án, khách chỉnh xong bấm Chốt sẽ gửi lại link mới') + '</p></div><div class="kb-views"><div class="kb-insp"></div>' +
      '<section class="kb-card kb-drawcard"><h3>' + o.title + '<small class="kb-info"></small>' +
      (o.model ? '<span class="kb-seg kb-vw" role="group" aria-label="Kiểu xem"><button type="button" data-v3="0">2D</button><button type="button" data-v3="1" title="Xem khối 3D: chuột trái / giữa xoay, chuột phải hoặc Shift + giữa kéo, lăn phóng to, bấm tủ để chọn. Công cụ kiểu SketchUp: Space chọn, M di chuyển, P đẩy / kéo, T thước, Shift+Z xem hết; gõ số mm + Enter">3D</button></span><button type="button" class="btn btn-outline btn-sm kb-nodoor" data-nodoor hidden title="Ẩn cánh, mặt ngăn kéo, tay nắm để xem ruột tủ trong 3D">Ẩn cánh</button>' : '') +
      '</h3><div class="kb-draw"></div><div class="kb-3d" hidden></div>' +
      '<div class="kb-zbar" role="group" aria-label="Tỉ lệ xem bản vẽ"><button type="button" data-zb="0.8" title="Thu nhỏ">−</button><span>100%</span><button type="button" data-zb="1.25" title="Phóng to (hoặc bấm đúp vào hình)">+</button><button type="button" data-zb="0" title="Về vừa khung">Vừa khung</button></div>' +
      '<details class="kb-warnbox"><summary></summary><ul class="kb-warn"></ul></details><button type="button" class="btn btn-primary btn-sm kb-fitbtn" data-act="fit" hidden></button></section></div>' +
      '<aside class="kb-side"><section class="kb-card"><h3>Bảng công năng<button type="button" class="kb-x" data-side-x title="Ẩn bảng công năng (hiện lại: nút ☰ Bảng trên thanh tiêu đề)" aria-label="Ẩn bảng công năng">✕</button></h3><div class="kb-sum"></div><footer class="kb-sidefoot"><button type="button" class="kb-sidehide" data-side-x title="Ẩn bảng công năng (hiện lại: nút ☰ Bảng công năng góc dưới)" aria-label="Ẩn bảng công năng">Ẩn ✕</button></footer></section></aside></div>' +
      // bảng đang ẩn: nút nổi góc dưới phải (cạnh Việc cần làm) để bật lại, như Todo
      '<button type="button" class="kb-sidefab" data-side-x title="Hiện lại bảng công năng">☰ Bảng công năng</button><div class="kb-menu" role="menu" hidden></div>';
    const acts = document.createElement('div');
    acts.className = 'kb-acts';
    acts.innerHTML = '<button type="button" class="btn btn-outline btn-sm" data-act="undo" title="Hoàn tác (Ctrl+Z)" disabled>↶</button><button type="button" class="btn btn-outline btn-sm" data-act="redo" title="Làm lại (Ctrl+Y)" disabled>↷</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="side" title="Ẩn / hiện bảng công năng">☰<span class="kb-tx"> Bảng</span></button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="reset" title="Bỏ phương án đang làm, về mẫu gợi ý">↺<span class="kb-tx"> Mẫu gợi ý</span></button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="print" title="In / lưu PDF">⎙<span class="kb-tx"> In / PDF</span></button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="cad" title="Copy lệnh vẽ (nét + dim thật, lớp -GD-*). Trong AutoCAD bấm vào ô Command rồi Ctrl+V – bản vẽ đặt bên phải bản vẽ đang có, Ctrl+Z 1 lần là gỡ">⧉<span class="kb-tx"> Copy</span> AutoCAD</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-act="share">' + (client ? '✓ Chốt &amp; gửi lại GD HOME' : '🔗 Link<span class="kb-tx"> gửi</span> khách') + '</button>';
    const head = !client && document.querySelector('.app-header .shell-toolbar');
    if (head) head.prepend(acts); else rootEl.querySelector('.kb-left').prepend(acts);
    // mọi ô số nhận chữ dán từ web ("Rộng 73 cm", "0,6 m"): dán vào ô số thì lấy số mm đầu tiên; ô chữ inputmode=decimal đổi lúc nhập xong
    rootEl.addEventListener('paste', e => { const t = e.target; if (!t.matches?.('input[type=number]')) return; const v = mmList(e.clipboardData?.getData('text') || '')[0]; if (v == null) return; e.preventDefault(); t.value = v; t.dispatchEvent(new Event('change', {bubbles: true})); }, true);
    rootEl.addEventListener('change', e => { const t = e.target; if (t.matches?.('input[inputmode=decimal]')) { const v = mmList(t.value)[0]; if (v != null) t.value = v; } }, true);
    const q = s => rootEl.querySelector(s), draw = q('.kb-draw'), menu = q('.kb-menu'), zp = zoomPan(draw, k => { q('.kb-zbar span').textContent = Math.round(k * 100) + '%'; });
    rootEl.addEventListener('click', e => { const b = e.target.closest('[data-zb]'); if (b) zp.by(+b.dataset.zb); });
    // xem 3D (o.model() trả danh sách khối, o.pick(m) chọn tủ khi bấm trong 3D); nhớ kiểu xem trên máy này
    const V3 = 'gd-kb-3d', box3 = q('.kb-3d');
    let v3 = null, on3 = false;
    // o.axis3 / move3 / size3: công cụ kiểu SketchUp trong 3D (di chuyển, đẩy / kéo) – xem tu-3d.js
    const show3 = () => { if (!on3 || !o.model) return; if (!v3) v3 = root.GD3D.view(box3, (m, e, b) => o.pick?.(m, e, b), o.name3, o.texUrl, (b, ai, sg, v) => o.push?.(b, ai, sg, v),
      o.move3 ? {axis: m => o.axis3(m), move: (m, d, v) => o.move3(m, d, v), size: (m, ai, sg, v) => o.size3(m, ai, sg, v)} : {}); v3.update(o.model()).catch(() => say('Không tải được thư viện 3D – kiểm tra mạng')); };
    function set3(v) {
      on3 = !!(v && o.model && root.GD3D);
      draw.hidden = on3; box3.hidden = !on3; if (q('[data-nodoor]')) q('[data-nodoor]').hidden = !on3;
      rootEl.querySelectorAll('[data-v3]').forEach(b => b.classList.toggle('is-on', (b.dataset.v3 === '1') === on3));
      try { localStorage.setItem(V3, on3 ? '1' : '0'); } catch { /* chỉ phiên này */ }
      show3();
    }
    rootEl.addEventListener('click', e => { const b = e.target.closest('[data-v3]'); if (b) set3(b.dataset.v3 === '1'); });
    rootEl.addEventListener('click', e => { const b = e.target.closest('[data-nodoor]'); if (!b || !v3) return; const on = !b.classList.contains('is-on'); b.classList.toggle('is-on', on); v3.doors(on); });
    const sideOn = on => { rootEl.classList.toggle('kb-noside', !on); acts.querySelector('[data-act=side]').classList.toggle('is-on', on); };
    // chưa chọn lần nào: màn hẹp (< 1600) ẩn bảng cho hình rộng
    try { const v = localStorage.getItem(SIDE); sideOn(v ? v !== '0' : innerWidth >= 1600); } catch { sideOn(true); }
    // lịch sử thao tác (Ctrl+Z / Ctrl+Y): ảnh chụp sau mỗi lần lưu; o.load(st) nạp lại 1 ảnh chụp
    let hist = [], pos = -1, restoring = false;
    const snap = () => JSON.stringify(o.state());
    const btns = () => { acts.querySelector('[data-act=undo]').disabled = pos <= 0; acts.querySelector('[data-act=redo]').disabled = pos >= hist.length - 1; };
    function go(d) {
      if (pos + d < 0 || pos + d >= hist.length) return;
      pos += d; restoring = true;
      try { o.load(JSON.parse(hist[pos])); } finally { restoring = false; }
      btns();
    }
    const say = msg => {
      if (o.toast) return o.toast(msg);
      const el = document.getElementById('kb-toast');
      if (el) { el.textContent = msg; el.classList.add('is-on'); clearTimeout(say.t); say.t = setTimeout(() => el.classList.remove('is-on'), 3500); }
    };
    const copy = async (text, ok) => { try { await navigator.clipboard.writeText(text); say(ok); } catch { window.prompt('Copy nội dung này:', text); } };
    // vừa 1 màn hình từ 1100 px trở lên: không cuộn trang, các cột tự cuộn; màn nhỏ để trang cuộn bình thường
    function fitScreen() {
      if (head) acts.hidden = !rootEl.offsetParent;
      if (!rootEl.offsetParent) return;
      const on = innerWidth >= 1100 && innerHeight >= 560;
      rootEl.classList.toggle('is-fit', on);
      rootEl.style.height = on ? Math.max(520, innerHeight - rootEl.getBoundingClientRect().top - 26) + 'px' : '';
    }
    addEventListener('resize', fitScreen);
    if (head && typeof ResizeObserver !== 'undefined') new ResizeObserver(fitScreen).observe(rootEl);   // đổi mục trong Tool nhỏ: ẩn / hiện nút trên tiêu đề
    const closeMenu = () => { menu.hidden = true; };
    function openMenu(html, x, y) {
      menu.innerHTML = html; menu.hidden = false;
      if (x != null) { menu.style.left = Math.min(x, innerWidth - 250) + 'px'; menu.style.top = Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 8)) + 'px'; }
    }
    document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); }, true);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeMenu();
      if (!rootEl.offsetParent || e.target.closest?.('input, select, textarea, [contenteditable]')) return;
      if (e.key === 'Delete') o.onDelete();
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); go(k === 'y' || e.shiftKey ? 1 : -1); }
    });
    // vẽ bản đủ chi tiết ở chỗ khuất (cần có trên trang để đọc toạ độ thật) rồi copy lệnh AutoCAD
    function copyCad() {
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:-10000px;top:0;width:1600px;height:900px;visibility:hidden';
      box.className = 'kb'; box.innerHTML = '<div class="kb-draw">' + o.full() + '</div>';
      rootEl.appendChild(box);
      const text = cadScript(box.querySelector('svg'));
      box.remove();
      return copy(text, 'Đã copy ' + text.split('\n').filter(l => l.startsWith('(gdh ')).length + ' nét – AutoCAD: bấm vào ô Command, Ctrl+V. Ctrl+Z 1 lần là gỡ.');
    }
    // ô số cột thiết lập: nhập xong thì thôi giữ con trỏ, để Ctrl+Z / Ctrl+Y về hoàn tác phương án
    rootEl.addEventListener('change', e => { if (e.target.closest('.kb-bar')) e.target.blur?.(); });
    rootEl.addEventListener('click', e => { if (e.target.closest('[data-side-x]')) acts.querySelector('[data-act=side]').click(); });
    acts.addEventListener('click', e => {
      const act = e.target.closest('button')?.dataset.act, st = o.state();
      if (act === 'undo') return go(-1);
      if (act === 'redo') return go(1);
      if (act === 'reset') return o.reset();
      if (act === 'side') { const on = rootEl.classList.contains('kb-noside'); sideOn(on); try { localStorage.setItem(SIDE, on ? '1' : '0'); } catch { /* chỉ phiên này */ } return fitScreen(); }
      if (act === 'print') return window.print();
      if (act === 'cad') return copyCad();
      if (act === 'share') { const link = location.origin + o.path + '#p=' + o.encode(st); return copy(client ? o.summary(st) + '\nLink phương án: ' + link : link, client ? 'Đã copy phương án – dán gửi lại GD HOME qua Zalo / tin nhắn.' : 'Đã copy link – gửi khách để khách tự chỉnh và chốt.'); }
    });
    return {
      q, draw, menu, say, openMenu, closeMenu,
      // 3D: bật xem 3D / căn khung sau lần dựng kế tiếp (cô lập 1 tủ để chỉnh tấm)
      show3d: () => { if (!on3) set3(true); }, fit3: () => v3?.ready.then(() => v3.fit()),
      // phương án lúc mở: bản vẽ của dự án (o.plan, trang /ban-ve-tu) > link khách > nháp máy này > null (dùng mẫu)
      initial() {
        if (o.plan) { const s = o.plan.data ? o.normalize(o.plan.data) : null; if (s) try { history.replaceState(null, '', '#p=' + o.encode(s)); } catch { /* chỉ để copy link */ } return s; }
        const mt = client && /[#&]p=([\w-]+)/.exec(location.hash), fromHash = mt ? o.decode(mt[1]) : null;
        if (fromHash) return fromHash;
        try { const raw = localStorage.getItem(o.key); return raw ? o.normalize(JSON.parse(raw)) : null; } catch { return null; }
      },
      save(st) {
        if (o.plan) o.plan.save(st);
        else try { localStorage.setItem(o.key, JSON.stringify(st)); } catch { /* bộ nhớ trình duyệt bị chặn: vẫn còn link */ }
        if (client || o.plan) history.replaceState(null, '', '#p=' + o.encode(st));   // bản vẽ dự án: thanh địa chỉ mang phương án (dán vào plugin SketchUp được)
        const s = JSON.stringify(st);
        if (restoring) { hist[pos] = s; return; }
        if (hist[pos] === s) return;
        hist = hist.slice(0, pos + 1).concat(s).slice(-100); pos = hist.length - 1; btns();
      },
      // phần chung sau mỗi lần vẽ: cảnh báo, dòng thông tin, hình, nút FIT, khung màn hình
      show: function show({warn, info, svg, fit}) {
        if (!hist.length) { hist = [snap()]; pos = 0; }   // mốc đầu: phương án lúc mở
        q('.kb-warn').innerHTML = warn.map(x => '<li>' + esc(x) + '</li>').join('');
        q('.kb-warnbox').hidden = !warn.length; q('.kb-warnbox summary').textContent = '⚠ ' + warn.length + ' lưu ý';
        q('.kb-info').textContent = info;
        draw.innerHTML = svg; zp();
        if (v3 === null && !show.done) { show.done = 1; let k = '0'; try { k = localStorage.getItem(V3); } catch { /* 2D */ } if (k === '1') set3(true); }
        show3();
        const fb = q('.kb-fitbtn'); fb.hidden = !fit; if (fit) fb.textContent = fit;
        fitScreen();
      },
      // ô sửa khi chọn nhiều: tổng rộng + Chia đều + Xoá (extra: nút riêng như Gộp)
      multi: (label, count, total, extra = '') => '<b>' + label + ' · đã chọn ' + count + ', tổng ' + total + ' mm</b>' + extra +
        '<button type="button" class="btn btn-outline btn-sm" data-even>⇔ Chia đều</button><button type="button" class="btn btn-outline btn-sm" data-del>✕ Xoá ' + count + '</button><span class="kb-muted">Ctrl + bấm để chọn thêm / bỏ chọn</span>',
    };
  }

  // số mm từ chữ dán từ web, theo nhóm "a x b x c": "Rộng 73 cm" -> [[730]], "0,6 m" -> [[600]], "1.200 mm" / "2,440" -> 1200 / 2440 (dấu nghìn),
  // "730,430" -> 730 và 430. Đơn vị: chữ ngay sau nhóm, không có thì đơn vị nhắc gần nhất phía trước ("khoét đá (cm): 68 x 38"), không có nữa là mm
  function mmGroups(text) {
    const s = String(text || '').toLowerCase()
      .replace(/(^|[^\d.,])(\d{1,2}(?:[.,]\d{3})+)(?![.,]?\d)/g, (m, a, b) => a + b.replace(/[.,]/g, ''))
      .replace(/(\d),(\d{3})(?!\d)/g, '$1 , $2').replace(/(\d),(\d)/g, '$1.$2');
    const units = [...s.matchAll(/(?<![a-zà-ỹ])(mm|cm|m)(?![a-zà-ỹ])/g)].map(m => [m.index, m[1]]), nums = [...s.matchAll(/\d+(?:\.\d+)?/g)], gs = [];
    let g = null;
    nums.forEach((mt, i) => {
      const p = nums[i - 1], join = p && /^\s*(?:mm|cm|m)?\s*[x×*]\s*$/.test(s.slice(p.index + p[0].length, mt.index));
      if (!join) gs.push(g = {a: mt.index, v: []});
      g.v.push(+mt[0]); g.b = mt.index + mt[0].length;
    });
    return gs.map(g => { const u = (units.filter(([p]) => p >= g.a && p <= g.b + 3).pop() || units.filter(([p]) => p < g.a).pop() || [0, 'mm'])[1]; return g.v.map(v => Math.round(v * {mm: 1, cm: 10, m: 1000}[u])); });
  }
  const mmList = text => mmGroups(text).flat();
  // PHƯƠNG PHÁP SẢN XUẤT (lớp 2 trong cau-kien.md): luật ghép chung cho mọi loại tủ, mặc định đóng băng.
  // Từng phương án ghi đè qua st.opt (khe, lot, pano, hs) – xem methodOf(st). Đơn vị mm.
  const fz = o => Object.freeze(Object.values(o).forEach(v => v && typeof v === 'object' && fz(v)) || o);
  const METHOD = fz({
    panel: 18,                                  // dày ván thùng / hồi / đáy / đợt
    back: {t: 8, inset: 12},                    // hậu dày 8, lùi 12 từ mép sau
    plinth: 100, plinthSetback: 50,             // chân cao 100, lùi 50 sau mặt cánh
    counter: 850, counterMrb: {tao: 860, giu: 890, ban: 860},   // mặt bếp; máy rửa bát tháo nắp / giữ nắp / bán âm
    stone: 20, apron: 20,                       // đá 20 + kẹp lợi 20 (nhìn dày 40)
    gap: 600,                                   // hở tủ dưới -> tủ trên
    depth: {lo: 600, up: 350}, dwDepth: 600, dwOver: 20,   // máy rửa bát sâu 600 (gồm mặt máy) -> mặt cánh tủ dưới 600, đá đua 20
    corner: 582,                                // phần khuất tủ góc dưới = 600 - cánh 18
    nepGoc: {khe: 20, tay: 40},                 // nẹp góc: khe móc / tay nắm, núm
    ceil: 2700, ceilMin: 2200, ceilMax: 4500, cap: 40,
    upLow: 650, door: 450,                      // hàng cánh trên thấp nhất; cánh tối đa / cánh
    fridge: {h: 1800, depth: 650, gap: 45, air: 50},
    led: {groove: {from: 150, w: 21, d: 9}, strip: {from: 152, w: 17}},   // rãnh LED đáy tủ trên 21 × 9 cách mép trước 150
    wallStub: {depth: 600, deep: 700}, wallThick: 140, fillWall: 80,      // tường đầu dãy minh hoạ; nẹp giáp tường 80
    hs: ['Pano ghép vuông', 'Huỳnh vát', 'Chỉ nổi (shaker mảnh)', 'Huỳnh đôi', 'Huỳnh kính', 'Pano phẳng', 'Pano ghép chéo', 'Cánh phẳng'],
    doorGap: 0,                                 // khe hở giữa các cánh (mô hình: 0; tuỳ chọn 0 / 2 / 3 khi xuất sản xuất)
    opt: {khe: false, lot: false, pano: false, hs: 0, gap: 0},
  });
  // luật hiệu lực của 1 phương án: mặc định + ghi đè từ st.opt (định dạng st / link không đổi)
  const methodOf = st => {
    const o = (st && st.opt) || {}, d = METHOD.opt;
    const r = {khe: o.khe === undefined ? d.khe : !!o.khe, lot: o.lot === undefined ? d.lot : !!o.lot, pano: o.pano === undefined ? d.pano : !!o.pano, hs: o.hs === undefined ? d.hs : o.hs | 0, gap: [0, 2, 3].includes(+o.gap) ? +o.gap : 0};
    return Object.assign({}, METHOD, r, {doorGap: r.gap}, {nep: r.khe ? METHOD.nepGoc.khe : METHOD.nepGoc.tay});
  };

  // ---------- kiểm tra vật lí (cau-kien.md mục 7): boxes {x,y,z:[min,max], k, n, ct} toạ độ thế giới mm ----------
  // Tấm ván = k body / front / cap / plinth (bỏ app, acc, led, stone, splash, wall, tay nắm).
  // 1) Chồng: giao thể tích > 1 mm³ (dung sai 0,5) là lỗi, trừ phần nằm trong lỗ ho (xuyên tấm) và khấu ct của tấm (ct = {a: trục, r: [từ, đến], y: [từ, đến]} khoét xuyên bề dày).
  // 2) Liên kết: mỗi tấm thùng (body / cap / plinth) phải chạm mặt áp mặt (dung sai 0,5, diện tích > 0) >= 2 tấm ván khác (không tính cánh) hoặc đá / thiết bị / tường (tường minh hoạ đầu dãy chỉ làm chỗ tựa).
  //    Ngoại lệ: cánh (k front) treo bản lề / đợt di động trên chốt có khe theo thiết kế nên chỉ kiểm chồng, không kiểm liên kết; hậu dày <= 10 nằm trong rãnh, chạm hồi / nóc / đáy thì đủ.
  // 3) Sạch segment: mỗi tấm là 1 khối chữ nhật kích thước > 0.
  const PH = {panel: new Set(['body', 'front', 'cap', 'plinth']), sup: new Set(['body', 'cap', 'plinth', 'stone', 'app', 'wall'])};
  const DEC = /lõi|chỉ nổi|huỳnh|kính|pano|khung/i;
  // giao 2 đa giác lồi (Sutherland–Hodgman), trả diện tích: mảnh khung ghép chéo (fp) so theo hình thật, không theo hộp bao
  const clipArea = (A, B) => { let P = A; const ar = Q => Math.abs(Q.reduce((s, p, i) => s + p[0] * Q[(i + 1) % Q.length][1] - Q[(i + 1) % Q.length][0] * p[1], 0)) / 2;
    const cw = B.reduce((s, p, i) => s + p[0] * B[(i + 1) % B.length][1] - B[(i + 1) % B.length][0] * p[1], 0) > 0 ? 1 : -1;
    for (let i = 0; i < B.length && P.length; i++) { const p = B[i], q = B[(i + 1) % B.length], side = r => cw * ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])), N = [];
      P.forEach((r, j) => { const t = P[(j + P.length - 1) % P.length], sr = side(r), st = side(t); if (sr >= 0) { if (st < 0) N.push(X(t, r, st, sr)); N.push(r); } else if (st >= 0) N.push(X(t, r, st, sr)); });
      P = N; }
    return P.length > 2 ? ar(P) : 0;
    function X(a, b, sa, sb) { const k = sa / (sa - sb); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; } };
  // Va chạm nhanh: quét theo trục x (sort theo x0, chỉ so các khối có x chồng nhau) – n log n thay vì n², kết quả như so từng cặp.
  function sweep(L, T, fn) {
    const S = L.slice().sort((a, b) => a.x[0] - b.x[0]);
    for (let i = 0; i < S.length; i++) { const a = S[i]; for (let j = i + 1; j < S.length && S[j].x[0] <= a.x[1] + T; j++) fn(a, S[j]); }
  }
  function physics(boxes) {
    const out = [], say = s => { if (!out.includes(s)) out.push(s); }, T = .5, A = ['x', 'y', 'z'];
    const nm = b => (b.n || '?') + (b.m ? ' [t' + (b.m[0] + 1) + ' ' + b.m[1] + (b.m[2] != null ? ' #' + (b.m[2] + 1) : '') + ']' : '') + ' ' + A.map(a => b[a].map(Math.round).join('–')).join(' × ');
    const P = boxes.filter(b => PH.panel.has(b.k) && !/^(Tay nắm|Khe móc)/.test(b.n || ''));
    for (const b of P) if (A.some(a => !(b[a][1] - b[a][0] > 0))) say('Tấm kích thước ≤ 0: ' + nm(b));
    const ok = P.filter(b => A.every(a => b[a][1] - b[a][0] > 0));
    const ov = (a, b, ax) => Math.min(a[ax][1], b[ax][1]) - Math.max(a[ax][0], b[ax][0]), mm = v => Math.round(v * 10) / 10;
    sweep(ok, 0, (a, b) => {
      const d = A.map(ax => ov(a, b, ax));
      if (d.some(v => v <= T)) return;
      if (a.k === 'front' && b.k === 'front' && String(a.m) === String(b.m) && (DEC.test(a.n) || DEC.test(b.n))) return;   // cánh nhiều lớp (khung + lõi + chỉ nổi / huỳnh / kính) xếp lớp theo thiết kế
      const R = {}; A.forEach(ax => R[ax] = [Math.max(a[ax][0], b[ax][0]), Math.min(a[ax][1], b[ax][1])]);
      let v = d[0] * d[1] * d[2];
      if (a.fp && b.fp && a.fp.ax === b.fp.ax) v = clipArea(a.fp.w, b.fp.w) * d[a.fp.ax === 'x' ? 2 : 0];   // khung ghép chéo: chỉ tính phần đa giác giao nhau
      else if (a.pl || b.pl) { const pg = o => o.pl || [[o.x[0], o.z[0]], [o.x[1], o.z[0]], [o.x[1], o.z[1]], [o.x[0], o.z[1]]]; v = clipArea(pg(a), pg(b)) * d[1]; }   // nẹp vát / ván bo: đa giác mặt bằng
      for (const o of [a, b]) for (const c of o.ct || []) { const t = {...R, [c.a]: [Math.max(R[c.a][0], c.r[0]), Math.min(R[c.a][1], c.r[1])], y: [Math.max(R.y[0], c.y[0]), Math.min(R.y[1], c.y[1])]}; const w = A.map(ax => t[ax][1] - t[ax][0]); if (w.every(x => x > 0)) v -= w[0] * w[1] * w[2]; }
      for (const o of [a, b]) for (const h of o.ho || []) { const xs = h.map(p => p[0]), zs = h.map(p => p[1]), w = [Math.min(R.x[1], Math.max(...xs)) - Math.max(R.x[0], Math.min(...xs)), Math.min(R.z[1], Math.max(...zs)) - Math.max(R.z[0], Math.min(...zs))]; if (w[0] > 0 && w[1] > 0) v -= w[0] * w[1] * d[1]; }   // lỗ xuyên tấm (ho: đa giác x, z)
      if (v > 1) say('Lấn ' + mm(Math.min(...d)) + ' mm: ' + nm(a) + ' × ' + nm(b));
    });
    // đá / kẹp lợi (stone) cũng không được chồng tấm gỗ: đá nằm trên thùng (tiếp xúc, dung sai 0,5) hoặc kẹp lợi nằm ngoài mặt cánh / hồi. pl = đa giác mặt bằng (bo góc), ho = lỗ khoét
    const ST = boxes.filter(b => b.k === 'stone');
    if (ST.length) sweep([...ST, ...ok], 0, (a, b) => { const s = a.k === 'stone' ? b.k === 'stone' ? null : a : b.k === 'stone' ? b : null, p = s === a ? b : a; if (!s || p.pl) return;   // ván cong bo góc: chưa so theo hình thật
      const d = A.map(ax => ov(s, p, ax)); if (d.some(v => v <= T)) return;
      let v = d[0] * d[1] * d[2];
      if (s.pl) v = clipArea(s.pl, [[p.x[0], p.z[0]], [p.x[1], p.z[0]], [p.x[1], p.z[1]], [p.x[0], p.z[1]]]) * d[1];
      for (const h of s.ho || []) { const xs = h.map(q => q[0]), zs = h.map(q => q[1]), w = [Math.min(p.x[1], Math.max(...xs)) - Math.max(p.x[0], Math.min(...xs)), Math.min(p.z[1], Math.max(...zs)) - Math.max(p.z[0], Math.min(...zs))]; if (w[0] > 0 && w[1] > 0) v -= w[0] * w[1] * d[1]; }
      if (v > 1) say('Lấn đá ' + mm(Math.min(...d)) + ' mm: ' + nm(s) + ' × ' + nm(p)); });
    // liên kết: mỗi tấm thùng chạm ≥ 2 cấu kiện (đếm bằng quét trục)
    const cont = (a, b) => { if (A.every(x => ov(a, b, x) > T)) return true;   // cài khớp trong khấu (đã kiểm ở Chồng): tính là chạm
      for (const ax of A) { const o = A.filter(x => x !== ax); if (o.every(x => ov(a, b, x) > T) && (Math.abs(a[ax][1] - b[ax][0]) <= T || Math.abs(b[ax][1] - a[ax][0]) <= T)) return true; } return false; };
    const S = boxes.filter(b => PH.sup.has(b.k) && !/^(Tay nắm|Khe móc)/.test(b.n || '')), need = new Set(ok.filter(a => a.k !== 'front')), cnt = new Map();
    sweep([...new Set([...S, ...need])], T, (a, b) => { if (!cont(a, b)) return; if (need.has(a) && S.includes(b)) cnt.set(a, (cnt.get(a) || 0) + 1); if (need.has(b) && S.includes(a)) cnt.set(b, (cnt.get(b) || 0) + 1); });
    for (const a of need) { const n = cnt.get(a) || 0; if (n >= 2) continue;
      // khe gần nhất tới cấu kiện chưa chạm (2 trục giao nhau, trục còn lại hở) – để biết thiếu bao nhiêu mm
      let g = Infinity; for (const b of S) { if (b === a || cont(a, b)) continue; for (const ax of A) { const o = A.filter(x => x !== ax); if (o.every(x => ov(a, b, x) > T)) { const h = -ov(a, b, ax); if (h > 0 && h < g) g = h; } } }
      say('Ít liên kết: ' + nm(a) + ' (' + n + ')' + (g <= 100 ? ' · khe ' + mm(g) + ' mm' : '')); }
    // tinh gọn: 2 tấm thùng cùng tên, cùng tủ, nằm liền nhau thành 1 hình chữ nhật -> mảnh thừa, phải dựng 1 tấm
    sweep(ok.filter(b => b.k !== 'front' && !b.pl && !b.fp && !b.ct && !b.ho), T, (a, b) => {
      if (a.n !== b.n || a.k !== b.k || String(a.m) !== String(b.m)) return;
      const same = A.filter(ax => Math.abs(a[ax][0] - b[ax][0]) <= T && Math.abs(a[ax][1] - b[ax][1]) <= T);
      if (same.length === 2) { const ax = A.find(x => !same.includes(x)); if (Math.max(a[ax][1], b[ax][1]) - Math.min(a[ax][0], b[ax][0]) > 2440) return; /* dài hơn khổ ván: phải chia */ if (Math.abs(a[ax][1] - b[ax][0]) <= T || Math.abs(b[ax][1] - a[ax][0]) <= T) say('Mảnh thừa (gộp được 1 tấm): ' + nm(a) + ' + ' + nm(b)); }
    });
    // trương (nẹp lên trần) phải bắt vào thùng qua thanh liên kết trương nằm trên nóc
    const TL = boxes.filter(b => /^Thanh liên kết trương/.test(b.n || ''));   // plugin thêm ' #i' sau tên
    for (const t of boxes.filter(b => b.k === 'cap' && /^Trương/.test(b.n || ''))) if (!TL.some(l => A.every(a => ov(t, l, a) >= -T) && A.filter(a => ov(t, l, a) > T).length >= 2)) say('Trương không có thanh liên kết vào thùng: ' + nm(t));
    for (const m of rules(boxes)) say(m);
    return out;
  }
  // ---------- LUẬT CÁNH CHUNG (mọi loại tủ): mỗi mặt cánh là MỞ (bản lề) hoặc KÉO (ray) ----------
  // 1) Cánh mở: mỗi bản lề phải bắt vào 1 tấm đứng của thùng (hồi / chia hồi) ngay sau mép cánh.
  // 2) Cánh kéo: phía sau có thùng ngăn kéo (hồi + đáy ngăn kéo) và 2 ray, mỗi ray áp vào tấm đứng gỗ của thùng; hoặc rổ / giá kéo phụ kiện (ray riêng).
  // 3) Khe móc: khe hở ở mép tay nắm phải có thanh che (nẹp chặn / nóc / đợt cố định / hồi) ngay sau, không nhìn thấy lòng tủ.
  // Kí hiệu M.syms do lõi C.doorKit ghi: {kind, ax, box, hinges, gaps, app, nm}.
  function rules(M) {
    const out = [], say = s => { if (!out.includes(s)) out.push(s); }, S = M.syms || [];
    if (!S.length) return out;
    const ov = (a, b, ax) => Math.min(a[ax][1], b[ax][1]) - Math.max(a[ax][0], b[ax][0]);
    const tag = s => (s.nm || 'Cánh') + (s.m ? ' [' + [].concat(s.m).map(v => typeof v === 'number' ? v + 1 : v).join(' ') + ']' : '') + ' ' + ['x', 'y', 'z'].map(a => s.box[a].map(Math.round).join('–')).join(' × ');
    const VB = M.filter(b => (b.k === 'body' || b.k === 'cap') && !/ngăn kéo/i.test(b.n));
    const stand = (p, ax) => p[ax][1] - p[ax][0] <= 40 && p.y[1] - p.y[0] > 100;   // tấm đứng vuông góc mặt cánh (hồi, chia hồi)
    const near = (L, b, pad) => L.filter(p => p.x[0] <= b.x[1] + pad && p.x[1] >= b.x[0] - pad && p.z[0] <= b.z[1] + pad && p.z[1] >= b.z[0] - pad && p.y[0] <= b.y[1] && p.y[1] >= b.y[0]);
    for (const s of S) {
      if (!s.box) continue; const ax = s.ax, vx = ax === 'x' ? 'z' : 'x', F = s.box;
      if (s.kind === 'swing' && !s.app) for (const h of s.hinges || []) {
        if (!near(VB, h, 60).some(p => stand(p, ax) && ov(p, h, 'y') > 0 && ov(p, h, vx) > -30 && ov(p, h, ax) > -50)) { say('Cánh mở không có hồi bắt bản lề: ' + tag(s)); break; }
      }
      if (s.kind === 'pull' && !s.app) {
        const zone = {x: [F.x[0], F.x[1]], y: [F.y[0] - 60, F.y[1] + 60], z: [F.z[0], F.z[1]]}, back = near(M, {...zone, [vx]: [Math.min(F[vx][0], F[vx][1]) - 900, Math.max(F[vx][0], F[vx][1]) + 900]}, 0)
          .filter(b => b.y[0] >= F.y[0] - 60 && b.y[1] <= F.y[1] + 60 && ov(b, F, ax) > 0 && (s.m == null || String(b.m) === String(s.m)));   // cùng tủ (tủ kề / mặt sau đảo không tính)
        const rails = back.filter(b => b.n === 'Ray bi'), drw = back.filter(b => /^(Hồi|Đáy|Đầu|Hậu) ngăn kéo/.test(b.n)), tray = back.filter(b => b.k === 'acc' && !/^(Ray bi|Bản lề|Chân tăng)/.test(b.n));
        if (!drw.length && !tray.length) say('Cánh kéo không có thùng ngăn kéo / rổ kéo phía sau: ' + tag(s));
        else if (drw.length) {
          if (rails.length < 2) say('Ngăn kéo thiếu ray 2 bên: ' + tag(s));
          else for (const r of rails) if (!near(VB, r, 1).some(p => stand(p, ax) && ov(p, r, 'y') > 0 && ov(p, r, vx) > 0 && ov(p, r, ax) > -1)) { say('Ray ngăn kéo không bắt vào hồi gỗ: ' + tag(s)); break; }
        }
      }
      // khe móc: cần tấm che phủ ≥ 85 % dải khe, nằm trong 80 mm sau lưng cánh
      for (const g of s.gaps || []) { const L = g.t === 'y' ? ax : 'y', need = g[L][1] - g[L][0];
        const cov = near(M.filter(b => b.k !== 'front' && b.k !== 'acc' && b.k !== 'app' && b.k !== 'wall'), g, 0).filter(b => ov(b, g, vx) > 0 && ov(b, g, g.t === 'y' ? 'y' : ax) > Math.min(15, (g.t === 'y' ? g.y[1] - g.y[0] : g[ax][1] - g[ax][0]) - 2.5))
          .reduce((t, b) => t + Math.max(0, ov(b, g, L)), 0);
        if (cov < need * .85) { say('Khe móc không có thanh che phía sau: ' + tag(s)); break; } }
    }
    return out;
  }
  // ---------- LÕI BẢN VẼ: mọi hình 2D trích từ khối 3D, không tự nội suy ----------
  // Khối b: x, y, z (mm; y = cao, mặt bằng = (x, z)), pl = đa giác mặt bằng nếu không chữ nhật.
  // Nhìn đứng (mặt đứng / mặt cắt dọc): cam = {o: [x, z] điểm trên mặt phẳng, a: trục ngang màn hình (đơn vị), d: hướng nhìn (đơn vị)}.
  //   t = độ sâu theo d tính từ mặt phẳng. cut: t của mặt phẳng cắt (bỏ trống = mặt đứng, thấy hết).
  //   Khối vượt qua mặt cắt -> {cut: 1} (tô cắt); khối phía sau -> thấy (vẽ xa trước, gần sau, khối bị che kín thì bỏ); khối phía trước bỏ.
  // Nhìn bằng (mặt bằng / mặt cắt ngang): cắt ngang ở cao y; khối vượt y -> cắt, khối thấp hơn -> thấy (thấp vẽ trước).
  const outline = b => b.pl || [[b.x[0], b.z[0]], [b.x[1], b.z[0]], [b.x[1], b.z[1]], [b.x[0], b.z[1]]];
  function viewV(M, cam, o = {}) {
    const cut = o.cut ?? -Infinity, out = [];
    for (const b of M) {
      const P = outline(b).map(([x, z]) => { const dx = x - cam.o[0], dz = z - cam.o[1]; return [dx * cam.a[0] + dz * cam.a[1], dx * cam.d[0] + dz * cam.d[1]]; });
      const t0 = Math.min(...P.map(p => p[1])), t1 = Math.max(...P.map(p => p[1]));
      if (t1 <= cut + .01 || o.far != null && t0 > cut + o.far) continue;
      let us = P.map(p => p[0]), isCut = t0 < cut - .01;
      // shortcut: đa giác lõm (tấm chữ L) cắt lấy [min, max] giao điểm – đủ cho tấm ván; cần chính xác hơn thì tách đoạn
      if (isCut) { us = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if ((p[1] - cut) * (q[1] - cut) <= 0 && p[1] !== q[1]) us.push(p[0] + (q[0] - p[0]) * (cut - p[1]) / (q[1] - p[1])); }); if (!us.length) continue; }
      const sp = b.sp && Math.abs(cam.d[0]) > .5 ? b.sp.map(([z, y]) => [(b.x[0] - cam.o[0]) * cam.a[0] + (z - cam.o[1]) * cam.a[1], y]) : null;   // tiết diện thật (cánh vát, hồi khấu) khi nhìn dọc trục x
      out.push({b, u: [Math.min(...us), Math.max(...us)], y: b.y, t: [t0, t1], cut: isCut ? 1 : 0, ...(sp ? {sp} : {})});
    }
    // vẽ xa trước gần sau; khối thấy bị 1 khối gần hơn (không phải phụ kiện) che kín thì bỏ
    const seen = out.filter(q => !q.cut).sort((p, q) => p.t[0] - q.t[0]), cover = [], keep = [];
    for (const q of seen) { if (!q.b.cr && cover.some(r => r[0] <= q.u[0] + .5 && r[1] >= q.u[1] - .5 && r[2] <= q.y[0] + .5 && r[3] >= q.y[1] - .5)) continue;
      keep.push(q); if (q.b.k !== 'acc' && q.b.k !== 'app' && q.b.k !== 'led') cover.push([q.u[0], q.u[1], q.y[0], q.y[1]]); }
    return keep.reverse().concat(out.filter(q => q.cut));
  }
  function viewP(M, y = Infinity, lo = -Infinity) {
    const L = M.filter(b => b.y[0] >= lo || b.y[1] > lo);
    return L.filter(b => b.y[1] <= y + .01).sort((p, q) => p.y[1] - q.y[1]).map(b => ({b, P: outline(b), cut: 0}))
      .concat(L.filter(b => b.y[0] < y - .01 && y < b.y[1] - .01).map(b => ({b, P: outline(b), cut: 1})));
  }
  // hình SVG của 1 mục: đứng (Y: cao -> toạ độ màn hình) hoặc bằng
  // hình 2D 1 khối đã chiếu: mảnh ghép chéo (fp) / pano phẳng (fh) vẽ theo đa giác khi nhìn thẳng mặt cánh; tay nắm sò bo tròn
  function shapeV(q, Y, cls, ex = '') {
    const b = q.b, R = (x0, x1, t, u) => 'M' + n(x0) + ' ' + n(Y(u)) + 'L' + n(x1) + ' ' + n(Y(u)) + 'L' + n(x1) + ' ' + n(Y(t)) + 'L' + n(x0) + ' ' + n(Y(t)) + 'Z';
    const face = b.u && Math.abs((q.u[1] - q.u[0]) - Math.abs(b.u[1] - b.u[0])) < 1, s = face ? q.u[0] - Math.min(...b.u) : 0;   // s: dời hệ u của khối sang trục màn hình
    if (q.sp) return '<path d="M' + q.sp.map(p => n2(p[0]) + ' ' + n2(Y(p[1]))).join('L') + 'Z" class="' + cls + '"' + ex + '/>';
    if (face && b.fp) return '<path d="M' + b.fp.u.map(p => n(p[0] + s) + ' ' + n(Y(p[1]))).join('L') + 'Z" class="' + cls + '"' + ex + '/>';
    if (face && b.fh) return '<path fill-rule="evenodd" d="' + R(q.u[0], q.u[1], q.y[1], q.y[0]) + R(b.fh.u[0] + s, b.fh.u[1] + s, b.fh.y[1], b.fh.y[0]) + '" class="' + cls + '"' + ex + '/>';
    return '<rect x="' + n(q.u[0]) + '" y="' + n(Y(q.y[1])) + '" width="' + n(q.u[1] - q.u[0]) + '" height="' + n(q.y[1] - q.y[0]) + '"' + (b.hk === 'cup' || b.rd ? ' rx="' + n((q.y[1] - q.y[0]) / 2) + '"' : '') + ' class="' + cls + '"' + ex + '/>';
  }
  const n2 = v => +v.toFixed(2);   // hình cong (bo, vát): giữ lẻ để Copy AutoCAD nhận ra cung
  const shapeP = (q, cls, ex = '') => '<path d="M' + q.P.map(p => (q.b.pl ? n2 : n)(p[0]) + ' ' + (q.b.pl ? n2 : n)(p[1])).join('L') + 'Z" class="' + cls + '"' + ex + '/>';
  // kí hiệu mặt cắt (nét cắt + chữ + mũi tên hướng nhìn): từ p0 tới p1 (toạ độ màn hình), nhìn về phía vector dv
  function cutMark(p0, p1, dv, lb, ex = '') {
    const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, tx = (p1[0] - p0[0]) / L, ty = (p1[1] - p0[1]) / L;
    const end = (p, s) => { const a = [p[0] + s * tx * 60, p[1] + s * ty * 60], b = [a[0] + dv[0] * 200, a[1] + dv[1] * 200];
      return '<path class="kb-cutl kb-cuta" d="M' + n(p[0]) + ' ' + n(p[1]) + 'L' + n(a[0]) + ' ' + n(a[1]) + 'L' + n(b[0]) + ' ' + n(b[1]) + 'M' + n(b[0] - dv[0] * 60 + dv[1] * 40) + ' ' + n(b[1] - dv[1] * 60 - dv[0] * 40) + 'L' + n(b[0]) + ' ' + n(b[1]) + 'L' + n(b[0] - dv[0] * 60 - dv[1] * 40) + ' ' + n(b[1] - dv[1] * 60 + dv[0] * 40) + '"/>' +
        '<text x="' + n(p[0] + s * tx * 220 + dv[0] * 100) + '" y="' + n(p[1] + s * ty * 220 + dv[1] * 100 + 35) + '" class="kb-dim kb-cutt" style="font-size:100px">' + lb + '</text>'; };   // chữ ở đầu nét cắt, lệch về phía nhìn
    const ln = 'x1="' + n(p0[0]) + '" y1="' + n(p0[1]) + '" x2="' + n(p1[0]) + '" y2="' + n(p1[1]) + '"';
    return '<g class="kb-cutm"' + ex + '><line ' + ln + ' class="kb-cuthit"/><line ' + ln + ' class="kb-cutl"/>' + end(p0, -1) + end(p1, 1) + '</g>';
  }
  // ---------- mặt cánh dùng chung (lõi, chuyển nguyên từ tủ bếp 06/12/2026): mọi loại tủ dựng cánh / mặt ngăn kéo qua đây ----------
  // doorKit(ctx) cho 1 khoang tủ, trả {door, addFix, fix, kt, kb, nb}. ctx:
  //   P(u0, u1, v0, v1, y0, y1, k, nm) đặt khối trong khung tường f, trả khối vừa tạo (hoặc null); f {o, a, d} khung tường; O tuỳ chọn {khe, lot, pano, hs, gap, tn};
  //   CB mặt sau cánh (FV = CB + 18 mặt trước); a, b mép khoang (u); yd, y1 đáy / đỉnh khoang; INL, INR lùi riêng 2 mép (lợi gỗ / nẹp góc), lọt hồi lùi 18 ở mép ngoài khoang;
  //   xa, xb lòng thùng (nẹp chặn khe móc); up hàng tủ trên; isApp mặt máy (không bản lề); shared(side) hồi chung phía bản lề (bản lề cong nhỏ); hingeLot (bản lề cong lớn, mặc định O.lot);
  //   sym({u, y, kind 'swing' | 'pull' | 'lift', side}) kí hiệu mở cho bản vẽ.
  // door(u0, u1, z0, z1, nm, e, side, bar, nh): e mép tay nắm 't' trên · 'b' dưới · 'v' dọc · 'n' cánh nâng; side = phía TAY NẮM ('l' | 'r'); bar ngăn kéo / cánh nâng (tay nắm ngang giữa); nh không tay nắm.
  // Khe móc: cánh hụt 20 ở mép tay nắm, mép sau vát 13 (cf), nẹp chặn 18 × 60 sau khe. Huỳnh pano: khung + lõi lùi 6 (hs: 0 ghép vuông · 1 vát · 2 chỉ nổi · 3 đôi · 4 kính · 5 pano phẳng · 6 ghép chéo 45° · 7 phẳng).
  // Khối có thêm: fp (mảnh đa giác ghép chéo), fh (pano phẳng: lòng lõm), cr (lõi không bị che), glass, cf (vát), hl (loại bản lề), hk (tay nắm 'bar' | 'knob' | 'cup') – 2D vẽ theo các cờ này (view.shapeV).
  const atF = (f, u, v) => [f.o[0] + f.a[0] * u + f.d[0] * v, f.o[1] + f.a[1] * u + f.d[1] * v];
  function doorKit(c) {
    const K = METHOD.panel, {P, f, O, CB, a, b, yd, y1, xa, xb, up} = c, FV = CB + K, INL = c.INL || 0, INR = c.INR || 0, G = (O.gap | 0) / 2,   /* khe cánh: đúng số người chọn, mặc định 0 – mô hình hồ sơ, không tự thêm khe kể cả lọt hồi (anh Đức 08/12/2026) */ IN = O.lot ? K : 0, fix = [], nb = [], kt = [], kb = [], CF = 13;
    const near = z => fix.some(v => Math.abs(v - z) < 1), fin = {}, addFix = (z, below, above) => { fix.push(z); fin[z] = [below, above]; }, fi = (z, i) => O.lot ? (fin[fix.find(v => Math.abs(v - z) < 1)] ?? [IN, IN])[i] : 0;   // lọt: cánh lùi theo tấm ngang kề nó
    const onA = (z, L) => L.some(v => Math.abs(v - z) < 1);
    const cfw = (ax, end) => { const ux = Math.abs(f.a[0]) > .5, dx = Math.abs(f.d[0]) > .5;
      return {a: ax, end, s: CF, bw: dx ? 'x' : 'z', bs: -Math.sign(dx ? f.d[0] : f.d[1]), ...(ax === 'y' ? {w: 'y', sg: end ? 1 : -1} : {w: ux ? 'x' : 'z', sg: (end ? 1 : -1) * Math.sign(ux ? f.a[0] : f.a[1])})}; };
    // mảnh khung ghép chéo 45°: đa giác (u, cao) trong mặt cánh, khối lấy bao ngoài; fp.w = cùng đa giác theo trục thế giới để 3D đùn
    const mitre = (x, t) => { if (!x) return; const [a0, c0] = x.u || [0, 0], [y0, y2] = x.y, Pp = t === 'l' || t === 'r' ? c0 - a0 : y2 - y0, ia = Math.abs(f.a[0]) > .5 ? 0 : 1,
      pts = t === 'l' ? [[a0, y0], [a0, y2], [c0, y2 - Pp], [c0, y0 + Pp]] : t === 'r' ? [[c0, y0], [c0, y2], [a0, y2 - Pp], [a0, y0 + Pp]] : t === 't' ? [[a0 - Pp, y2], [c0 + Pp, y2], [c0, y0], [a0, y0]] : [[a0 - Pp, y0], [c0 + Pp, y0], [c0, y2], [a0, y2]];
      if (t === 't' || t === 'b') { const p = atF(f, a0 - Pp, x.v[0]), q = atF(f, c0 + Pp, x.v[1]); x.u = [a0 - Pp, c0 + Pp]; x.x = [Math.min(p[0], q[0]), Math.max(p[0], q[0])]; x.z = [Math.min(p[1], q[1]), Math.max(p[1], q[1])]; }
      x.fp = {ax: ia ? 'z' : 'x', w: pts.map(([u, y]) => [atF(f, u, 0)[ia], y]), u: pts}; };
    // khối cánh mang u / v (hệ tường) để mảnh ghép chéo tính được
    let made = null;   // khối của cánh đang dựng (để kí hiệu mang theo khối cánh + bản lề cho luật cánh)
    const B = (u0, u1, v0, v1, y0, y2, k, nm) => { const x = P(u0, u1, v0, v1, y0, y2, k, nm); if (x) { x.u ||= [u0, u1]; x.v ||= [v0, v1]; made?.push(x); } return x; };
    const ax = Math.abs(f.a[0]) > .5 ? 'x' : 'z';   // trục thế giới dọc mặt cánh
    // vùng (u, v, y) trong hệ tường -> hộp thế giới
    const W = (u0, u1, v0, v1, y0, y2) => { const p = atF(f, u0, v0), q = atF(f, u1, v1); return {x: [Math.min(p[0], q[0]), Math.max(p[0], q[0])], y: [y0, y2], z: [Math.min(p[1], q[1]), Math.max(p[1], q[1])]}; };
    const door = (u0, u1, z0, z1, nm, e, side, bar, nh) => {
      const cf = [], KH = O.khe && e !== 'n' && e !== 'v', gaps = [];   // cánh nâng: không khe móc / vát, không tay nắm · cánh đứng cao (v): không khe móc – lắp tay nắm / khoét lỗ sau · gaps: khe móc hở (phải có thanh che phía sau)
      made = [];
      let [p0, p1, q0, q1] = [u0 + (u0 - a < 1 ? INL : 0) + G, u1 - (b - u1 < 1 ? INR : 0) - G, z0 + (z0 - yd < 1 ? IN : near(z0) ? fi(z0, 1) : 0) + G, z1 - (y1 - z1 < 1 ? IN : near(z1) ? fi(z1, 0) : 0) - G];
      if (KH && e === 'b' && near(z0) && !nb.some(v => Math.abs(v - z0) < 1)) { q0 += 20; cf.push(['y', 0]); gaps.push(['y', q0 - 20, q0]); if (up && !onA(z0, kt)) { kt.push(z0); if (!c.fixFront) B(xa, xb, CB - K, CB, c.inset ? z0 : z0 - 20, c.inset ? z0 + 60 : z0 + 40, 'plinth', 'Nẹp chặn khe móc'); } }   // fixFront: tấm cố định chạy tới sau lưng cánh – tự che khe · inset: ô cánh đã nằm trong thùng (lọt hồi) – nẹp đứng trên tấm   // hàng kho trên tủ trên: khe móc dưới + nẹp chặn sau khe
      else if (KH && up && e === 'b' && Math.abs(z0 - yd) < 1) cf.push(['y', 0]);   // mép dưới cánh tủ trên vát làm chỗ móc tay
      if (KH && e !== 'b' && e !== 'n') {
        // nẹp chặn sau khe giữa 2 cánh / ngăn kéo: không nhìn thẳng vào lòng thùng; sát nóc / giằng / đợt cố định thì đã kín
        // rail: thùng có giằng trước / tấm ngang ở đỉnh ô cánh (sau lưng cánh) – khe sát đỉnh đã kín; không có thì nẹp sát dưới tấm trên
        if (!near(z1) && !onA(z1, kt)) { if (y1 - q1 > 60) B(xa, xb, CB - K, CB, q1 - 10 - 30, q1 - 10 + 30, 'plinth', 'Nẹp chặn khe móc'); else if (!c.rail && !c.isApp && !/^Mặt máy/.test(nm)) B(xa, xb, CB - K, CB, Math.min(q1 - 40, y1 - 40), y1, 'plinth', 'Nẹp chặn khe móc'); }   // nẹp chặn: 1 cánh 40 (khe 20 + 20 sau lưng cánh), 2 cánh chung khe 60 – nhánh trên; từ dưới khe 20 tới tấm trên (lọt hồi: khe lùi IN dưới đỉnh)
        q1 -= 20; cf.push(['y', 1]); kt.push(z1); gaps.push(['y', q1, q1 + 20]);
      }
      if (KH && onA(z0, kt) && !cf.some(q => q[0] === 'y' && !q[1])) cf.push(['y', 0]);
      if (KH && onA(z1, kb) && !cf.some(q => q[0] === 'y' && q[1])) cf.push(['y', 1]);
      if (p1 - p0 < 1 || q1 - q0 < 1) return;
      const hs = O.pano ? O.hs | 0 : 0, pp = O.pano && hs !== 7 && p1 - p0 > 150 && q1 - q0 > 150 ? Math.min(hs === 2 ? 45 : 70, (p1 - p0) / 5, (q1 - q0) / 5) : 0;
      if (pp) {
        const FB = (a0, a1, b0, b1, d, nx) => B(a0, a1, CB, d, b0, b1, 'front', nx);
        if (hs === 6) [FB(p0, p0 + pp, q0, q1, FV, nm), FB(p1 - pp, p1, q0, q1, FV, nm), FB(p0 + pp, p1 - pp, q0, q0 + pp, FV, nm), FB(p0 + pp, p1 - pp, q1 - pp, q1, FV, nm)].forEach((x, i) => mitre(x, 'lrbt'[i]));   // ghép chéo: 4 mảnh hình thang
        else if (hs === 5) { const x = FB(p0, p1, q0, q1, FV, nm); if (x) { const ia = Math.abs(f.a[0]) > .5 ? 0 : 1, cc = [atF(f, p0 + pp, 0)[ia], atF(f, p1 - pp, 0)[ia]]; x.fh = {u: [p0 + pp, p1 - pp], y: [q0 + pp, q1 - pp], ax: ia ? 'z' : 'x', a: [Math.min(...cc), Math.max(...cc)]}; } }   // pano phẳng: 1 tấm liền, khung + lòng lõm 6
        else { FB(p0, p1, q0, q0 + pp, FV, nm); FB(p0, p1, q1 - pp, q1, FV, nm); FB(p0, p0 + pp, q0 + pp, q1 - pp, FV, nm); FB(p1 - pp, p1, q0 + pp, q1 - pp, FV, nm); }
        const a0 = p0 + pp, a1 = p1 - pp, b0 = q0 + pp, b1 = q1 - pp, core = (c0, c1, d0, d1, glass) => { const x = FB(c0, c1, d0, d1, FV - 6, nm + (glass ? ' – lõi kính' : ' – lõi pano')); if (x && glass) x.glass = 1; return x; };
        if (hs === 1) { const bw = Math.min(25, pp / 2); FB(a0, a1, b1 - bw, b1, FV - 3, nm + ' – vát'); FB(a0, a1, b0, b0 + bw, FV - 3, nm + ' – vát'); FB(a0, a0 + bw, b0 + bw, b1 - bw, FV - 3, nm + ' – vát'); FB(a1 - bw, a1, b0 + bw, b1 - bw, FV - 3, nm + ' – vát'); core(a0 + bw, a1 - bw, b0 + bw, b1 - bw); }
        else if (hs === 2) { const g = 15, w = 8; core(a0, a1, b0, b1); FB(a0 + g, a1 - g, b1 - g - w, b1 - g, FV - 2, nm + ' – chỉ nổi'); FB(a0 + g, a1 - g, b0 + g, b0 + g + w, FV - 2, nm + ' – chỉ nổi'); FB(a0 + g, a0 + g + w, b0 + g + w, b1 - g - w, FV - 2, nm + ' – chỉ nổi'); FB(a1 - g - w, a1 - g, b0 + g + w, b1 - g - w, FV - 2, nm + ' – chỉ nổi'); }
        else if (hs === 3) { const r = pp * .8; if (q1 - q0 >= p1 - p0) { const mid = (q0 + q1) / 2; FB(a0, a1, mid - r / 2, mid + r / 2, FV, nm); core(a0, a1, b0, mid - r / 2); core(a0, a1, mid + r / 2, b1); } else { const mid = (p0 + p1) / 2; FB(mid - r / 2, mid + r / 2, b0, b1, FV, nm); core(a0, mid - r / 2, b0, b1); core(mid + r / 2, a1, b0, b1); } }
        else { const x = core(a0, a1, b0, b1, hs === 4); if (x && hs === 5) x.cr = 1; }
      }
      else if (cf.length) { B(p0, p1, CB + CF, FV, q0, q1, 'front', nm); const x = B(p0, p1, CB, CB + CF, q0, q1, 'front', nm); if (x) x.cf = cf.map(([ax, end]) => cfw(ax, end)); }
      else B(p0, p1, CB, FV, q0, q1, 'front', nm);
      const fr = made.filter(x => x.k === 'front'), box = fr.length ? {x: [Math.min(...fr.map(x => x.x[0])), Math.max(...fr.map(x => x.x[1]))], y: [q0, q1], z: [Math.min(...fr.map(x => x.z[0])), Math.max(...fr.map(x => x.z[1]))]} : null;
      // khe hở nhìn vào lòng tủ: dải 20 ở mép tay nắm, sâu tới 80 sau lưng cánh
      const appF = !!c.isApp || /^Mặt máy/.test(nm);   // mặt thiết bị (máy rửa bát…): không thùng sau, không luật khe / bản lề
      const gw = appF ? [] : gaps.map(([t, g0, g1]) => t === 'y' ? W(p0, p1, CB - 80, CB, g0, g1) : W(g0, g1, CB - 80, CB, q0, q1)).map((g, i) => ({...g, t: gaps[i][0]}));
      const sy = {u: [p0, p1], y: [q0, q1], kind: bar ? (up ? 'lift' : 'pull') : 'swing', side, ax, box, gaps: gw, app: appF, nm};
      // bản lề (cánh mở): phía ngược tay nắm, cốc Ø35 tâm cách mép cánh 22.5; cách đầu / đuôi 100, giữa chia đều. Số cái theo cao cánh: ≤900: 2, ≤1600: 3, ≤2100: 4, hơn: 5
      // loại: lọt hồi = cong lớn, phủ trên hồi chung 2 cánh = cong nhỏ, còn lại thẳng
      if (!bar && /^Cánh/.test(nm) && !c.isApp) { const hz = q1 - q0, nH = hz <= 900 ? 2 : hz <= 1600 ? 3 : hz <= 2100 ? 4 : 5, ux = side === 'l' ? p1 - 22.5 : p0 + 22.5, ty = (c.hingeLot ?? O.lot) ? 'cong lớn' : c.shared?.(side) ? 'cong nhỏ' : 'thẳng';
        sy.hinges = [];
        for (let i = 0; i < nH; i++) { const hy0 = q0 + 100 + (hz - 200) * i / (nH - 1), x = B(ux - 17.5, ux + 17.5, CB - 12, CB, hy0 - 17.5, hy0 + 17.5, 'acc', 'Bản lề'); if (x) { x.hl = ty; sy.hinges.push(x); } } }
      c.sym?.(sy);   // sau bản lề: bên nhận có thể chép kí hiệu
      made = null;
      if (O.khe && e !== 'v' || nh) return;   // khe móc / cánh liên kết: không tay nắm (cánh đứng cao vẫn tay nắm)
      // núm (cánh mở) / tay nắm thanh ngang (ngăn kéo, cánh nâng) cách mép = nửa khung huỳnh (cánh phẳng 60); tay nắm sò 96 × 40 chỉ thay tay nắm thanh
      const off = pp ? pp / 2 : 60, hy = e === 'b' || e === 'n' ? q0 + off : e === 'v' ? z0 + 800 : q1 - off, hx = bar ? (p0 + p1) / 2 : side === 'l' ? p0 + off : p1 - off, hw = bar ? Math.min(90, (p1 - p0) / 4) : 10;
      if (O.tn && bar) { const x = B(hx - 48, hx + 48, FV, FV + 25, hy - 20, hy + 20, 'app', 'Tay nắm'); if (x) x.hk = 'cup'; }
      else { const r = bar ? 8 : hw, x = B(hx - hw, hx + hw, FV, FV + 25, hy - r, hy + r, 'app', 'Tay nắm'); if (x) { x.hk = bar ? 'bar' : 'knob'; if (!bar) x.rd = 1; } }   // núm: trụ tròn Ø20 nhô 25
    };
    return {door, addFix, fix, kt, kb, nb};
  }
  // ---------- THANH THIẾT LẬP CHUNG (mọi loại tủ) ----------
  // Mỗi loại tủ chỉ khai báo nhóm + khoá mục: setup.html([[tiêu đề, [khoá…], đóng?]], o). Mục là khoá trong SET (tham số lấy từ o) hoặc chuỗi HTML thô.
  // Mục mang data-vis; render tính map điều kiện rồi gọi setup.vis(root, V): V[khoá] có mặt và falsy -> ẩn, vắng mặt -> hiện. Sự kiện bắt qua data-* như cũ.
  const SOPT = [['khe', 'Núm / tay nắm', 'Khe móc'], ['lot', 'Phủ hồi', 'Lọt hồi'], ['pano', 'Cánh phẳng', 'Huỳnh pano']], SBS = ['Không ốp', 'Đá', 'Gạch', 'Kính'];
  const SMAT = [['lb', 'Thùng dưới'], ['lf', 'Cánh dưới'], ['ub', 'Thùng trên'], ['uf', 'Cánh trên'], ['st', 'Mặt đá']];
  const BT = (act, txt, title, cls = 'kb-det') => '<button type="button" class="btn btn-outline btn-sm ' + cls + '" data-act="' + act + '" data-vis="' + act + '" title="' + title + '">' + txt + '</button>';
  const SEL = (attr, opts) => '<select ' + attr + '>' + opts.map(([v, t]) => '<option value="' + v + '">' + t + '</option>').join('') + '</select>';
  const SET = {
    shape: o => '<div class="kb-seg kb-fitc" role="group" aria-label="Dạng">' + Object.entries(o.shapes).map(([k, v]) => '<button type="button" data-shape="' + k + '" title="' + v + '">' + (o.shortShape && k !== 'II' ? k : v) + '</button>').join('') + '</div>',
    // o.own: [[id, [[ov, nhãn, title], [ov, nhãn, title]], aria]]
    own: o => o.own.map(([id, B, aria], i) => '<div class="kb-seg kb-own" data-own="' + id + '" data-vis="own' + i + '" role="group" aria-label="' + aria + '">' + B.map(([v, t, ti]) => '<button type="button" data-ov="' + v + '" title="' + ti + '">' + t + '</button>').join('') + '</div>').join(''),
    corner: () => BT('corner', 'Khối góc', 'Khối góc chữ L ở góc tường 1 – tường 2'),
    cw: () => [0, 1].map(i => '<button type="button" class="btn btn-outline btn-sm kb-cwb" data-cwt="' + i + '" data-vis="cw' + i + '" title="Mạch đá ở tủ góc' + (i ? ' phải' : '') + ': đổi ô góc sang đá của dãy kia (mạch dời sang dãy còn lại)">⇄ Mạch đá góc ' + (i ? 'phải' : 'trái') + '</button>').join(''),
    island: o => BT('island', o.islandText || '＋ Đảo', o.islandTitle || 'Thêm / bỏ đảo: dãy tủ giữa phòng, mặt đá đua 300 phía ghế ngồi'),
    len: o => [0, 1, 2, 3].map(i => '<label data-lw="' + i + '" data-vis="lw' + i + '">' + (i === 3 ? 'Đảo dài' : 'Tường ' + (i + 1)) + ' <input type="number" data-len="' + i + '" step="50" min="' + (o.lenMin ?? 300) + '" max="' + (o.lenMax ?? 12000) + '">' +
      (i < 3 ? ' ' + SEL('data-end="' + i + '" title="2 đầu dãy (nhìn từ trong phòng) là tường hay khoảng trống – đầu ở góc bỏ qua. Có tường: cảnh báo cánh mở vướng"', [[0, 'Hở 2 đầu'], [1, 'Kín trái'], [2, 'Kín phải'], [3, 'Kín 2 đầu']]) : '') + '</label>').join(''),
    aisle: () => '<label class="kb-aisle" data-vis="aisle" title="Lối đi giữa mặt cánh 2 dãy (song song) / giữa tủ tường 1 và đảo">Lối đi <input type="number" data-aisle step="50" min="800" max="3000"></label>',
    isx: () => '<label class="kb-isx" data-vis="isx" title="Khoảng từ mặt tủ tường 2 (hoặc đầu tường 1) tới đầu trái đảo. Để trống = đảo ở giữa">Cách trái <input type="number" data-ix step="50" min="0" max="9000" placeholder="giữa"> <button type="button" class="btn btn-outline btn-sm" data-ixmid title="Đặt đảo ở giữa, 2 lối đi 2 đầu bằng nhau">⇔ Giữa</button></label>',
    ceil: o => '<label>Trần <input type="number" data-ceil step="10" min="' + (o.ceilMin ?? 2200) + '" max="' + (o.ceilMax ?? 4500) + '"></label>',
    opts: () => SOPT.map(([k, a, b]) => '<div class="kb-seg" role="group" aria-label="' + a + ' / ' + b + '"><button type="button" data-opt="' + k + '" data-v="0">' + a + '</button><button type="button" data-opt="' + k + '" data-v="1">' + b + '</button></div>').join(''),
    hs: o => '<label class="kb-hs" data-vis="hs" title="Kiểu khung huỳnh (khi chọn Huỳnh pano)">Huỳnh ' + SEL('data-hs', o.hs.map(i => [i, METHOD.hs[i]])) + '</label>',
    tn: () => '<label class="kb-tn" data-vis="tn" title="Tay nắm ngăn kéo / cánh nâng: thanh hoặc sò. Cánh mở dùng núm (khe móc thì không tay nắm)">Tay nắm ' + SEL('data-tn', [[0, 'Thanh'], [1, 'Sò']]) + '</label>',
    gap: () => '<label class="kb-gap" title="Khe hở giữa các cánh: 0 (mô hình), 2 / 3 mm khi xuất sản xuất">Khe cánh ' + SEL('data-gap', [[0, '0 mm'], [2, '2 mm'], [3, '3 mm']]) + '</label>',
    noda: () => '<p class="kb-muted kb-note" data-vis="noda">Chưa có mặt đá – bấm 1 tủ thấp, bật <b>Mặt đá</b> trong thành phần tủ</p>',
    bs: () => '<label data-vis="bs">Ốp tường ' + SEL('data-bs', SBS.map((t, i) => [i, t])) + '</label>',
    bsc: () => '<label class="kb-bsc" data-vis="bsc" title="Màu gạch / kính ốp (3D + mặt đứng khi Hiện vật liệu); ốp đá dùng vật liệu Mặt đá">Màu ốp <input type="color" data-bsc></label>',
    bsh: () => '<label class="kb-bsh" data-vis="bsh" title="Cao ốp tính từ mặt đá, tự dừng dưới đáy tủ trên">Cao ốp <input type="number" data-bsk="h" step="10" min="100" max="1200"></label>',
    bst: () => '<label class="kb-bst" data-vis="bst" title="Cỡ gạch rộng × cao, mạch – mặt đứng vẽ lưới mạch">Gạch <input type="number" data-bsk="tw" step="10" min="50" max="1200"> × <input type="number" data-bsk="th" step="10" min="50" max="1200"> mạch <input type="number" data-bsk="m" step="1" min="0" max="10"> <b></b></label>',
    ct: o => [0, 1, 2, 3].slice(0, o.ctN ?? 4).map(i => '<label class="kb-bsj" data-vis="ct' + i + '" data-ctjw="' + i + '" title="Khổ đá 1200 × 2400: mặt đá dài hơn phải ghép mạch. Vị trí mạch (mm từ đầu trái), cách nhau dấu phẩy – trống = tự chia đều">Mạch đá ' + (i === 3 ? 'đảo' : 'tường ' + (i + 1)) + ' <input type="text" data-ctj="' + i + '" placeholder="tự chia đều"></label>').join(''),
    bj: () => [0, 1, 2].map(i => '<label class="kb-bsj" data-vis="bj' + i + '" data-bsjw="' + i + '" title="Tấm ốp đá / kính dài tối đa 2440: vị trí mạch (mm từ đầu trái tường), cách nhau dấu phẩy – trống = tự chia đều">Mạch ốp tường ' + (i + 1) + ' <input type="text" data-bsj="' + i + '" placeholder="tự chia đều"></label>').join(''),
    eq: () => BT('eqdlg', '🔌 Thiết bị', 'Thông tin thiết bị (chậu, bếp): nhập mã tự tìm, hoặc nhập / dán thông số'),
    matv: () => BT('matv', 'Hiện vật liệu', 'Mặt đứng tô vật liệu đã chọn (map 2440 × 1220, vân theo chiều dài tấm)'),
    detail: o => BT('detail', 'Chi tiết', o.detailTitle || 'Bật: vẽ chi tiết · Tắt: vẽ gọn'),
    hinge: () => BT('hinge', 'Bản lề', 'Hiện / ẩn bản lề trên mặt đứng và 3D (thống kê vẫn đếm)'),
    cuts: () => BT('cutd', '＋ Cắt dọc', 'Mặt cắt đứng: bấm vị trí trên mặt đứng / mặt bằng – bản vẽ thêm bên cạnh mặt đứng') + BT('cutn', '＋ Cắt ngang', 'Mặt cắt ngang = mặt bằng cắt ở cao đó: bấm cao độ trên mặt đứng') + '<span class="kb-cuts"></span>',
    mats: () => '<div class="kb-mats" role="group" aria-label="Vật liệu tủ">' + SMAT.map(([k, l]) => '<button type="button" class="kb-mat" data-mat="' + k + '" data-vis="m' + k + '" title="' + (k === 'st' ? 'Chọn đá mặt (ốp đá dùng chung) từ Dữ liệu dùng chung (tấm 1200 × 2400)' : 'Chọn mã gỗ ' + l.toLowerCase() + ' từ Dữ liệu dùng chung (map 1220 × 2440)' + (k[0] === 'u' ? ' – trống thì theo dưới' : '')) + ' · chuột phải: bỏ"><i></i><span>' + l + '</span><b></b></button>').join('') + '</div>',
  };
  const setup = {
    SET, opts: SOPT, bs: SBS, mats: SMAT,
    html: (groups, o = {}) => groups.map(([t, keys, shut]) => '<details class="kb-grp"' + (shut ? '' : ' open') + '><summary>' + t + '</summary>' + keys.map(k => SET[k] ? SET[k](o) : k).join('') + '</details>').join(''),
    vis: (root, V) => root.querySelectorAll('[data-vis]').forEach(el => { const k = el.dataset.vis; el.hidden = k in V && !V[k]; }),
  };
  // nẹp chạy liền (trương, thanh liên kết trương…): các mảnh cùng tên, cùng tiết diện, nối tiếp nhau (hở ≤ 40, khe không vướng tấm khác)
  // gộp thành 1 dải theo dãy, rồi chia đều theo khổ ván (≤ max). uSign(b): chiều u so với trục thế giới (khối có u để chiếu mặt đứng)
  function joinRun(out, re, max = 2400, uSign) {
    const A = ['x', 'y', 'z'], G = {};
    for (const b of out) if (re.test(b.n || '') && !b.pl && !b.fp) { const ax = b.x[1] - b.x[0] >= b.z[1] - b.z[0] ? 'x' : 'z', th = ax === 'x' ? 'z' : 'x';
      (G[[b.n, b.k, ax, ...b.y, ...b[th]].map(v => typeof v === 'number' ? Math.round(v) : v).join('|')] ||= []).push(b); }
    for (const L of Object.values(G)) {
      const ax = L[0].x[1] - L[0].x[0] >= L[0].z[1] - L[0].z[0] ? 'x' : 'z', th = ax === 'x' ? 'z' : 'x', set = new Set(L);
      L.sort((p, q) => p[ax][0] - q[ax][0]);
      const runs = [[L[0]]];
      for (const b of L.slice(1)) { const r = runs.at(-1), e = r.at(-1)[ax][1], g = b[ax][0] - e;
        const gap = {[ax]: [e, b[ax][0]], [th]: b[th], y: b.y}, hit = g > .5 && out.some(o => !set.has(o) && /^(body|cap|front|wall)$/.test(o.k) && A.every(a => Math.min(o[a][1], gap[a][1]) - Math.max(o[a][0], gap[a][0]) > .5));
        if (g <= 40 && !hit) r.push(b); else runs.push([b]); }
      for (const r of runs) {
        const a0 = r[0][ax][0], a1 = Math.max(...r.map(b => b[ax][1])), n = Math.ceil((a1 - a0) / max - 1e-9);
        if (r.length === 1 && n <= 1) continue;
        const p = r[0], sg = p.u && uSign ? uSign(p) : 0, c = sg > 0 ? p.u[0] - p[ax][0] : sg < 0 ? p.u[0] + p[ax][1] : 0;
        const many = new Set(r.map(b => String(b.m))).size > 1;   // dải chạy qua nhiều tủ: giữ tường/tầng, chỉ số tủ = -1 (chọn tủ không kéo theo cả dải)
        for (const b of r) out.splice(out.indexOf(b), 1);
        for (let i = 0; i < n; i++) { const A0 = a0 + (a1 - a0) * i / n, A1 = a0 + (a1 - a0) * (i + 1) / n, q = {...p, [ax]: [A0, A1], y: [...p.y], [th]: [...p[th]], ...(many ? {m: Array.isArray(p.m) ? p.m.map((v, i) => i === p.m.length - 1 ? -1 : v) : null} : {})};
          if (sg) q.u = sg > 0 ? [A0 + c, A1 + c] : [c - A1, c - A0];
          out.push(q); }
      }
    }
    return out;
  }
  // chia cánh theo CẶP (mọi loại tủ): cánh chẵn tay nắm phải (bản lề trái), cánh lẻ tay nắm trái -> mỗi cặp bản lề ra 2 mép ngoài, tay nắm gặp nhau ở giữa.
  // Mép chung giữa 2 cặp (mép chẵn bên trong) có 2 hàng bản lề -> phải có chia hồi; số cánh lẻ: cánh cuối đứng riêng, bản lề cũng ở mép chẵn.
  const doorSide = (i, k) => k === 1 ? 'r' : i % 2 ? 'l' : 'r';
  // đồng bộ cánh trong 1 dãy: chọn bề rộng cánh chung t (min..max) để mọi ô cánh chia gần t nhất (ít cánh hơn khi ngang điểm)
  // cells: [{w, k?: cố định (người đặt), kmax?}] -> số cánh mỗi ô
  const syncDoors = (cells, max = 650, min = 300) => { let best = null;
    for (let t = min; t <= max; t += 5) { let cost = 0; const ks = cells.map(c => { const k = c.k || Math.max(Math.ceil(c.w / max), Math.min(c.kmax || 99, Math.max(1, Math.round(c.w / t)))); cost += Math.abs(c.w / k - t) + 40 * k;   /* mỗi cánh thêm = 40 mm lệch: không chia vụn */ return k; });
      if (!best || cost < best.cost - .01) best = {cost, ks}; }
    return best ? best.ks : []; };
  const hingeEdges = (a, b, k) => { const w = (b - a) / k, o = []; for (let i = 2; i < k; i += 2) o.push(a + i * w); return o; };
  const view = {outline, viewV, viewP, shapeV, shapeP, cutMark};
  const api = {physics, rules, sweep, n, clamp, esc, mmList, mmGroups, dim, chainH, chainV, uniq, zoomPan, cadScript, cadClip, evenW, toggle, ui, method: METHOD, methodOf, loadLib, smallImg, normMat1, pickMat, paintMat, matUrl, view, doorKit, setup, doorSide, hingeEdges, syncDoors, joinRun};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDCabinet = api;
})(typeof window !== 'undefined' ? window : globalThis);
