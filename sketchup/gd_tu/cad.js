/* GD Tủ – xuất CAD theo chuẩn hồ sơ GD HOME (mẫu HSNT A Vũ Khánh Vinh, 12/2026): 1 tờ A3 tự chọn tỉ lệ, khung tên block "GD HOME - HSKT"
   (thuộc tính TENBANVE / CTGHITHEM / TYLE), 4 hình: mặt đứng · mặt đứng bỏ cánh · mặt cắt 1-1 (cắt bằng) · mặt cắt 2-2 (cắt bên).
   Nét tủ lớp -GD-THAY, tấm bị cắt -GD-TUONG 2, ký hiệu cánh -GD-KHUAT, tên hình gạch chân lớp -GD-TEXT kiểu chữ GD cao 3,5 mm giấy,
   dim kiểu GD-<tỉ lệ> lớp -GD-DIM: chuỗi chi tiết (theo tấm) + tổng. Vẽ bằng lõi web (GDCabinet.view, dim, cadScript).
   Vào: danh sách tấm của soat.rb walk {n, cab, k, loai, mo, w: {min, max}} (mm, trục SketchUp, z đứng). */
(function (root) {
  const C = root.GDCabinet, V = C.view, n = C.n;
  const SCALES = [5, 10, 15, 20, 25, 30, 40, 50];   // thường 1/5 – 1/25, ít khi 1/30; lớn hơn chỉ khi khối quá to
  const A3 = [420, 297], AREA = [10, 10, 355, 272];   // vùng vẽ trên tờ (mm giấy): trừ dải khung tên bên phải + dòng tên tờ dưới
  const CLS = b => b.loai === 'tay_nam' ? 'kb-knob' : {front: 'kb-door', cap: 'kb-cap', plinth: 'kb-plinth', stone: 'kb-top', acc: 'kb-acc', app: 'kb-app'}[b.k] || 'kb-panel';
  // trục SketchUp -> trục bản vẽ web: x dọc, y đứng, z sâu (mặt trước SketchUp là -Y -> z lớn)
  // hình thật: lăng trụ đứng (bo cong) -> pl mặt bằng; lăng trụ ngang trục x (cánh vát, hồi khấu) -> sp tiết diện (z, y) nhìn bên
  const blk = p => ({n: p.n, mat: p.mat, k: p.k || 'body', loai: p.loai, mo: p.mo, cab: p.cab, g: p.g, x: [p.w.min[0], p.w.max[0]], y: [p.w.min[2], p.w.max[2]], z: [-p.w.max[1], -p.w.min[1]],
    ...(p.pr && p.pr.ax === 'z' ? {pl: p.pr.p.map(([x, y]) => [x, -y])} : p.pr && p.pr.ax === 'x' ? {sp: p.pr.p.map(([y, z]) => [-y, z])} : {})});
  // ký hiệu mở như web tu-mod elev: cánh mở 2 nét từ 2 góc phía tay nắm nhọn về giữa cạnh bản lề; mặt ngăn kéo chéo; cánh lật nhọn về cạnh bản lề
  function sym(b, Y) {
    const [a, c] = b.x, [y0, y1] = b.y, P = q => '<path class="kb-sym" d="' + q.map(([t, x, y]) => t + n(x) + ' ' + n(Y(y))).join('') + '"/>';
    if (b.loai === 'canh_mo' && b.mo) { const h = b.mo === 'trai' ? a : c, g = b.mo === 'trai' ? c : a; return P([['M', g, y0], ['L', h, (y0 + y1) / 2], ['L', g, y1]]); }
    if (b.loai === 'mat_nk') return P([['M', a, y0], ['L', c, y1], ['M', a, y1], ['L', c, y0]]);
    if (b.loai === 'canh_lat' && b.mo) { const h = b.mo === 'len' ? y1 : y0, g = b.mo === 'len' ? y0 : y1; return P([['M', a, g], ['L', (a + c) / 2, h], ['L', c, g]]); }
    return '';
  }
  // ký hiệu mở theo cả cánh: các mảnh cùng 1 cánh (khung huỳnh, lõi pano…) gộp hộp bao
  const doors = M => { const by = new Map(); for (const b of M.filter(b => b.k === 'front')) { const k = b.g ?? b; const o = by.get(k); by.set(k, o ? {...o, x: [Math.min(o.x[0], b.x[0]), Math.max(o.x[1], b.x[1])], y: [Math.min(o.y[0], b.y[0]), Math.max(o.y[1], b.y[1])]} : b); } return [...by.values()]; };
  const thin = (b, ax, t = 40) => b[ax][1] - b[ax][0] <= t;
  // điểm chuỗi dim: trong [a, b], bỏ điểm sát điểm trước < 6 mm (khe cánh 2–3 mm không ghi riêng)
  const one = (P, f) => P.length > 2 ? f(P) : '';   // chuỗi chỉ 1 đoạn = trùng dim tổng -> bỏ
  // điểm chuỗi dim trong [a, b]: đoạn ngắn hơn ~3,5 mm trên giấy (vd ván 18 ở 1/25 = 0,7 mm) gộp vào đoạn kề để chữ không chồng; 2 đầu luôn giữ
  let MINS = 6;
  const pts = (L, a, b) => C.uniq(L).filter(v => v >= a - .5 && v <= b + .5).reduce((r, v) => (r.length && v - r[r.length - 1] < MINS ? (v >= b - .5 ? (r.length > 1 && r[r.length - 1] - r[r.length - 2] >= MINS ? r.push(v) : (r[r.length - 1] = v)) : 0) : r.push(v), r), []).filter((v, i, r) => i === r.length - 1 || r[r.length - 1] - v >= MINS || i === 0);
  const title = (x, y, t, s) => '<text x="' + n(x) + '" y="' + n(y) + '" class="kb-dim kb-ttl" style="font-size:' + (3.5 * s / .72).toFixed(1) + 'px;text-anchor:middle">%%U' + t + '</text>';
  // 1 hình đứng: items đã chiếu (u ngang, y đứng); hu / hv: điểm chuỗi chi tiết ngang / đứng. Trả {s: svg, bb} toạ độ riêng (y xuống, sàn = H)
  function elevView(items, extra, hu, hv, H, lb, s, o = 7 * s) {
    const Y = y => H - y, us = items.flatMap(q => q.u), u0 = Math.min(...us), u1 = Math.max(...us);
    const svg = items.map(q => V.shapeV(q, Y, q.cut ? 'kb-cut' : CLS(q.b))).join('') + extra(Y) +
      '<line x1="' + n(u0 - 3 * s) + '" y1="' + n(Y(0)) + '" x2="' + n(u1 + 3 * s) + '" y2="' + n(Y(0)) + '" class="kb-floor"/>' +
      one(pts([u0, u1, ...hu], u0, u1), P => C.chainH(P, Y(0), Y(0) + o)) + C.dim(u0, Y(0), u1, Y(0), 'h', Y(0) + 2 * o) +
      one(pts([0, H, ...hv], 0, H), P => C.chainV(P.reverse().map(Y), u0, u0 - o)) + C.dim(u0, Y(0), u0, Y(H), 'v', u0 - 2 * o) +
      title((u0 + u1) / 2, Y(0) + 2 * o + 9 * s, lb, s);
    return {s: svg, bb: [u0 - 2 * o - 4 * s, -4 * s, u1 + 4 * s, Y(0) + 2 * o + 11 * s]};
  }
  // mặt cắt bằng (nhìn từ trên, cắt ở cao yc): mặt trước ở dưới
  function planView(M, yc, lb, s, o = 7 * s) {
    const it = V.viewP(M.filter(b => b.k !== 'plinth'), yc), P = it.flatMap(q => q.P), x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), z0 = Math.min(...P.map(p => p[1])), z1 = Math.max(...P.map(p => p[1]));
    const hu = it.filter(q => q.cut && thin(q.b, 'x')).flatMap(q => q.b.x);
    const svg = it.map(q => V.shapeP(q, q.cut ? 'kb-cut' : 'kb-sv')).join('') +
      one(pts([x0, x1, ...hu], x0, x1), P => C.chainH(P, z1, z1 + o)) + C.dim(x0, z1, x1, z1, 'h', z1 + 2 * o) + C.dim(x0, z0, x0, z1, 'v', x0 - o) +
      title((x0 + x1) / 2, z1 + 2 * o + 9 * s, lb, s);
    return {s: svg, bb: [x0 - o - 4 * s, z0 - 4 * s, x1 + 4 * s, z1 + 2 * o + 11 * s]};
  }
  const lv = L => L.filter(b => b.k !== 'front' && b.loai !== 'tay_nam' && thin(b, 'y')).flatMap(b => b.y);   // cao độ tấm ngang (nóc, đáy, đợt, chân)
  const cabY = L => [...new Set(L.map(b => b.cab))].flatMap(c => { const y = L.filter(b => b.cab === c).flatMap(b => b.y); return [Math.min(...y), Math.max(...y)]; }).concat(lv(L.filter(b => b.k === 'plinth' || b.loai === 'chan')));   // cao độ khối (đáy, đỉnh) + chân
  const ttl = s => q => q.replace(/kb-dim kb-cutt/g, 'kb-dim kb-ttl kb-cutt');
  // cả tờ ở tỉ lệ s: 2 hàng hình, căn giữa vùng vẽ; null nếu không vừa
  function sheet(M, s, cut) {
    MINS = Math.max(6, 3.5 * s);
    const H = Math.max(...M.map(b => b.y[1])), Z1 = Math.max(...M.map(b => b.z[1])), X0 = Math.min(...M.map(b => b.x[0])), X1 = Math.max(...M.map(b => b.x[1]));
    const front = {o: [0, Z1 + 5000], a: [1, 0], d: [0, -1]}, bare = M.filter(b => b.k !== 'front' && b.loai !== 'tay_nam'), side = M.filter(b => b.cab === cut.cab);
    const cm = Y => ttl(s)(V.cutMark([X0 - 3 * s, Y(cut.y)], [X1 + 3 * s, Y(cut.y)], [0, -1], '1') + V.cutMark([cut.x, Y(-3 * s)], [cut.x, Y(H + 3 * s)], [-1, 0], '2'));
    const v = [
      elevView(V.viewV(M, front), Y => doors(M).map(b => sym(b, Y)).join('') + cm(Y), [...doors(M), ...M.filter(b => b.k === 'body' && thin(b, 'x'))].flatMap(b => b.x), cabY(M), H, 'MẶT ĐỨNG', s),
      elevView(V.viewV(bare, front), () => '', bare.filter(b => b.k !== 'plinth' && thin(b, 'x')).flatMap(b => b.x), lv(bare), H, 'MẶT ĐỨNG BỎ CÁNH', s),
      planView(M, cut.y, 'MẶT CẮT 1-1', s),
      elevView(V.viewV(side, {o: [cut.x, 0], a: [0, 1], d: [-1, 0]}, {cut: 0}), () => '', side.filter(b => thin(b, 'z', 20)).flatMap(b => b.z), lv(side), H, 'MẶT CẮT 2-2', s),
    ];
    const w = b => b[2] - b[0], h = b => b[3] - b[1], g = 12 * s;
    const rows = [[v[0], v[1]], [v[2], v[3]]], RW = rows.map(r => w(r[0].bb) + g + w(r[1].bb)), RH = rows.map(r => Math.max(h(r[0].bb), h(r[1].bb)));
    const AW = (AREA[2] - AREA[0]) * s, AH = (AREA[3] - AREA[1] - LEG) * s;
    if (Math.max(...RW) > AW || RH[0] + g + RH[1] > AH) return null;
    let y = (AREA[1] + LEG) * s + (AH - RH[0] - g - RH[1]) / 2, body = legend(M, s);
    rows.forEach((r, i) => {
      let x = AREA[0] * s + (AW - RW[i]) / 2;
      for (const q of r) { body += '<g data-layer="elev" transform="translate(' + n(x - q.bb[0]) + ' ' + n(y + RH[i] - q.bb[3]) + ')">' + q.s + '</g>'; x += w(q.bb) + g; }
      y += RH[i] + g;
    });
    return body;
  }
  // ghi chú vật liệu đầu tờ: vật liệu nhiều tấm nhất của thùng / cánh / đá
  const LEG = 6;
  function legend(M, s) {
    const top = k => { const c = {}; M.filter(b => b.k === k && b.mat).forEach(b => { c[b.mat] = (c[b.mat] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0]; };
    const L = [['Thùng', 'body'], ['Cánh', 'front'], ['Đá', 'stone']].map(([t, k]) => (m => m && t + ': ' + m)(top(k))).filter(Boolean);
    return L.length ? '<text x="' + n(AREA[0] * s) + '" y="' + n((AREA[1] + 3) * s) + '" class="kb-dim kb-ttl" style="font-size:' + (2.5 * s / .72).toFixed(1) + 'px;text-anchor:start">' + C.esc('VẬT LIỆU – ' + L.join(' · ')) + '</text>' : '';
  }
  // tủ xoay trong model: quay quanh trục đứng (bội 90°) cho mặt cánh nhìn về -Y như bản vẽ. dir: hướng mặt trước ('-y' '+y' '+x' '-x')
  const ROT = {'-y': (x, y) => [x, y], '+y': (x, y) => [-x, -y], '+x': (x, y) => [y, -x], '-x': (x, y) => [-y, x]};
  function facing(panels) {
    const F = panels.filter(p => p.w && (p.k === 'front' || !p.k && /c[aá]nh|m[aặ]t (nk|ng[aă]n k[eé]o)/i.test(p.n || ''))), c = L => [0, 1].map(a => L.reduce((s, p) => s + p.w.min[a] + p.w.max[a], 0) / 2 / L.length);
    if (!F.length) return '-y';
    const [a, b] = c(panels.filter(p => p.w)), [fx, fy] = c(F), dx = fx - a, dy = fy - b;
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '+x' : '-x') : dy > 0 ? '+y' : '-y';
  }
  function face(panels, dir = facing(panels)) {
    const R = ROT[dir], r1 = v => Math.round(v * 10) / 10;
    if (dir === '-y') return panels;
    return panels.map(p => {
      if (!p.w) return p;
      const A = R(p.w.min[0], p.w.min[1]), B = R(p.w.max[0], p.w.max[1]), q = {...p, w: {min: [r1(Math.min(A[0], B[0])), r1(Math.min(A[1], B[1])), p.w.min[2]], max: [r1(Math.max(A[0], B[0])), r1(Math.max(A[1], B[1])), p.w.max[2]]}};
      if (p.pr) {   // lăng trụ: nâng điểm 2D lên 3D (trục đùn = 0), xoay, bỏ trục đùn mới
        const ax = 'xyz'.indexOf(p.pr.ax), o = [0, 1, 2].filter(i => i !== ax), e = [0, 0, 0]; e[ax] = 1;
        const nx = ax === 2 ? 2 : Math.abs(R(e[0], e[1])[0]) > .5 ? 0 : 1, no = [0, 1, 2].filter(i => i !== nx);
        q.pr = {ax: 'xyz'[nx], p: p.pr.p.map(t => { const v = [0, 0, 0]; v[o[0]] = t[0]; v[o[1]] = t[1]; const [x, y] = R(v[0], v[1]), w = [x, y, v[2]]; return no.map(i => r1(w[i])); })};
      }
      return q;
    });
  }
  // vị trí mặt cắt không nằm dọc trong 1 tấm (hồi, chia hồi, đợt…): khe trống giữa các tấm mỏng theo trục ax gần v nhất -> lấy giữa khe
  function free(M, ax, v) {
    const R = M.filter(b => b.k !== 'acc' && b.k !== 'app' && b.loai !== 'tay_nam' && thin(b, ax)).map(b => b[ax]).sort((p, q) => p[0] - q[0]);
    const lo = Math.min(...M.map(b => b[ax][0])), hi = Math.max(...M.map(b => b[ax][1])), G = [];
    let a = lo;
    for (const [p, q] of R) { if (p - a >= 20) G.push([a, p]); a = Math.max(a, q); }
    if (hi - a >= 20) G.push([a, hi]);
    if (!G.length) return Math.round(v);
    const d = g => v < g[0] ? g[0] - v : v > g[1] ? v - g[1] : 0, g = G.reduce((m, g) => d(g) < d(m) || d(g) === d(m) && g[1] - g[0] > m[1] - m[0] ? g : m);
    return Math.round(d(g) === 0 && v - g[0] >= 20 && g[1] - v >= 20 ? v : (g[0] + g[1]) / 2);
  }
  // panels -> {svg, s (tỉ lệ), org, name} | null
  function svg(panels, name, title) {
    const M = panels.filter(p => p.w && p.loai !== 'ban_le').map(blk);
    if (!M.length) return null;
    // mặt cắt 1-1 ngang ~55 % cao tủ thấp nhất (≤ 1000), 2-2 dọc giữa khối đầu tiên
    const cabs = [...new Set(M.map(b => b.cab))], xs = M.filter(b => b.cab === cabs[0]).flatMap(b => b.x);
    const lowTop = Math.min(...cabs.map(c => Math.max(...M.filter(b => b.cab === c).map(b => b.y[1]))));
    const c0 = M.filter(b => b.cab === cabs[0]);
    const cut = {y: free(M, 'y', Math.min(lowTop * .55, 1000)), x: free(c0, 'x', (d0 => d0 ? (d0.x[0] + d0.x[1]) / 2 : (Math.min(...xs) + Math.max(...xs)) / 2)(doors(c0).filter(b => b.loai === 'canh_mo').sort((p, q) => p.x[0] - q.x[0])[0])), cab: cabs[0]};
    for (const s of SCALES) {
      const body = sheet(M, s, cut);
      if (!body) continue;
      const W = A3[0] * s, H = A3[1] * s;
      return {s, name, title, org: [0, H], svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + n(W / s * 3) + '" height="' + n(H / s * 3) + '">' +
        '<rect x="0" y="0" width="' + W + '" height="' + H + '" class="kb-sheet"/>' + body + '</svg>'};
    }
    return null;
  }
  // tuỳ chọn cadScript theo chuẩn: lớp, kiểu dim / chữ, gốc = góc dưới-trái tờ, chèn khung tên (bản vẽ chưa có block thì vẽ khung chữ nhật)
  function opts(r) {
    const s = r.s, ten = '%%U' + String(r.title || 'CHI TIẾT ' + (r.name || 'TỦ')).toUpperCase();
    return {
      lay: [['-GD-TUONG 2', 40]], ds: 'GD-' + s, dsc: s, ts: 'GD', org: r.org,
      layer: el => el.matches('.kb-cut') ? 11 : el.matches('text') ? 3 : el.matches('.kb-sym') ? 2 : el.matches('.kb-cutl') ? 5 : 8,
      tail: (str, num) => '(progn (setq gdh-aq (getvar "ATTREQ")) (setvar "ATTREQ" 0) (setvar "CLAYER" "-GD-DIM")' +
        '\n (if (tblsearch "BLOCK" "GD HOME - HSKT") (progn (setq gdh-k (vla-InsertBlock (vla-get-ModelSpace (vla-get-ActiveDocument (vlax-get-acad-object))) (vlax-3d-point (gdh-p 0.0 0.0)) "GD HOME - HSKT" ' + s + ' ' + s + ' ' + s + ' 0.0)) (vla-put-Layer gdh-k "-GD-DIM")' +
        '\n (foreach a (vlax-invoke gdh-k (quote GetAttributes)) (cond ((= (vla-get-TagString a) "TYLE") (vla-put-TextString a "1/' + s + '")) ((member (vla-get-TagString a) (list "TENBANVE" "CTGHITHEM")) (vla-put-TextString a ' + str(ten) + ')))))' +
        '\n (entmake (list (cons 0 "LWPOLYLINE") (cons 100 "AcDbEntity") (cons 8 "-GD-DIM") (cons 100 "AcDbPolyline") (cons 90 4) (cons 70 1) (cons 10 (gdh-q 0.0 0.0)) (cons 10 (gdh-q ' + num(A3[0] * s) + ' 0.0)) (cons 10 (gdh-q ' + num(A3[0] * s) + ' ' + num(A3[1] * s) + ')) (cons 10 (gdh-q 0.0 ' + num(A3[1] * s) + ')))))' +
        '\n (setvar "ATTREQ" gdh-aq) (princ))',
    };
  }
  // tờ mặt bằng bố trí: tất cả tủ (toạ độ model), cắt ngang ~900 (nhìn mặt đá tủ dưới, cắt tủ cao), ký hiệu tủ ở giữa từng tủ
  function plan(units) {
    const M = units.flatMap((u, i) => u.panels.filter(p => p.w && p.loai !== 'ban_le').map(p => ({...blk(p), cab: i})));
    if (!M.length) return null;
    const yc = free(M, 'y', Math.min(900, Math.max(...M.map(b => b.y[1])) * .55));
    for (const s of [...SCALES, 75, 100]) {
      MINS = Math.max(6, 3.5 * s);
      const v = planView(M, yc, 'MẶT BẰNG BỐ TRÍ TỦ', s), bb = v.bb, AW = (AREA[2] - AREA[0]) * s, AH = (AREA[3] - AREA[1]) * s;
      if (bb[2] - bb[0] > AW || bb[3] - bb[1] > AH) continue;
      const lab = units.map((u, i) => { const L = M.filter(b => b.cab === i); if (!L.length) return ''; const x = (Math.min(...L.map(b => b.x[0])) + Math.max(...L.map(b => b.x[1]))) / 2, z = (Math.min(...L.map(b => b.z[0])) + Math.max(...L.map(b => b.z[1]))) / 2;
        return '<text x="' + n(x) + '" y="' + n(z) + '" class="kb-dim kb-ttl" style="font-size:' + (3.5 * s / .72).toFixed(1) + 'px;text-anchor:middle;dominant-baseline:middle">' + C.esc(u.code) + '</text>'; }).join('');
      const W = A3[0] * s, H = A3[1] * s, tx = AREA[0] * s + (AW - (bb[2] - bb[0])) / 2 - bb[0], ty = AREA[1] * s + (AH - (bb[3] - bb[1])) / 2 - bb[1];
      return {s, name: 'mặt bằng', title: 'MẶT BẰNG BỐ TRÍ TỦ', org: [0, H], svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + n(W / s * 3) + '" height="' + n(H / s * 3) + '">' +
        '<rect x="0" y="0" width="' + W + '" height="' + H + '" class="kb-sheet"/><g data-layer="plan" transform="translate(' + n(tx) + ' ' + n(ty) + ')">' + v.s + lab + '</g></svg>'};
    }
    return null;
  }
  // cả bộ HSKT: units [{name, panels} | {name, mods: [{name, panels}]}] (bếp: mỗi dãy 1 tờ mặt đứng + mỗi module 1 tờ) -> danh sách tờ, tờ đầu mặt bằng khi > 1 tủ
  function book(units) {
    const out = [], marks = [], miss = [];
    let t = 0;
    const code = () => 'T' + String(++t).padStart(2, '0'), add = (r, nm) => r ? out.push(r) : miss.push(nm);
    for (const u of units) {
      if (!u.mods) { const c = code(); add(svg(face(u.panels), u.name, c + ' – CHI TIẾT ' + u.name), u.name); marks.push({code: c, panels: u.panels}); continue; }
      const ms = u.mods.filter(m => m.panels.length && !/^(Chung|Đầu dãy)/.test(m.name || '')).map(m => { const dir = facing(m.panels); return {...m, code: code(), dir, rot: face(m.panels, dir)}; }), walls = new Map();
      ms.forEach(m => { if (!walls.has(m.dir)) walls.set(m.dir, []); walls.get(m.dir).push(m); });
      let wi = 0;
      for (const L of walls.values()) { wi++; if (L.length > 1) add(svg(L.flatMap((m, i) => m.rot.map(p => ({...p, cab: i}))), u.name, 'MẶT ĐỨNG DÃY ' + wi + ' – ' + u.name + ' (' + L.map(m => m.code).join(', ') + ')'), u.name + ' dãy ' + wi); }
      ms.forEach(m => { add(svg(m.rot, m.name, m.code + ' – CHI TIẾT ' + m.name), m.name); marks.push({code: m.code, panels: m.panels}); });
    }
    if (marks.length > 1) { const p = plan(marks); p ? out.unshift(p) : miss.push('mặt bằng'); }
    return {sheets: out, miss};
  }
  // dựng từng tờ vào khung ẩn rồi nối lệnh AutoCAD (mỗi tờ tự đặt bên phải tờ trước)
  function script(sheets) {
    let host = document.getElementById('draw');
    if (!host) {
      host = document.body.appendChild(Object.assign(document.createElement('div'), {id: 'draw'}));
      document.head.appendChild(document.createElement('style')).textContent = '#draw{position:absolute;left:-20000px;top:0}#draw svg *{stroke:#000;stroke-width:2;fill:none}#draw .kb-door,#draw .kb-panel,#draw .kb-cap,#draw .kb-plinth,#draw .kb-top,#draw .kb-app{fill:#fff}#draw .kb-sym{stroke-dasharray:20 12}#draw .kb-sheet,#draw .kb-cuthit{stroke:none;fill:none}#draw text{fill:#000;stroke:none}';
    }
    const cmd = sheets.map(r => { host.innerHTML = r.svg; return C.cadScript(host.querySelector('svg'), opts(r)); }).join('(progn (command "_.ZOOM" "_E") (princ))\n');   // cập nhật EXTMAX để tờ sau đặt bên phải tờ trước
    host.innerHTML = '';
    return cmd;
  }
  // dữ liệu Ruby hskt_data -> copy lệnh AutoCAD, trả câu báo
  function done(d, clip) {
    const b = book(d.units || []);
    if (!b.sheets.length) return b.miss.length ? 'Khối quá lớn, không vừa tờ A3 tỉ lệ 1/50: ' + b.miss.join(', ') : 'Chọn các tủ cần ra hồ sơ (group tủ) rồi bấm lại.';
    clip(script(b.sheets));
    return 'Đã copy ' + b.sheets.length + ' tờ A3 (' + b.sheets.map(r => '1/' + r.s).join(', ') + '). Trong AutoCAD bấm ô Command rồi Ctrl+V – các tờ xếp hàng ngang, có block "GD HOME - HSKT" thì tự chèn khung tên.' + (b.miss.length ? ' Không vừa A3: ' + b.miss.join(', ') + '.' : '');
  }
  const api = {svg, opts, blk, free, face, facing, plan, book, script, done};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDCad = api;
})(typeof window !== 'undefined' ? window : globalThis);
