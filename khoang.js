/* GD Tủ – nhận diện khoang trống trong thùng tủ (nền cho đặt đợt / ngăn kéo, cánh bắt theo đợt + hồi về sau).
   Nhìn mặt trước (x ngang, z đứng): lưới cắt theo mặt các tấm đứng (hồi, chia hồi) + tấm ngang (nóc, đáy, đợt); ô lưới nằm trong tấm = đặc,
   ô trống liền nhau (không có tấm ngăn giữa) gộp thành 1 khoang. Khoang chữ L (chia hồi lửng) tách theo cột. Sâu khoang: mép trước hồi -> mặt trước hậu.
   Vào: tấm của 1 khối (soat.rb walk, toạ độ trong khối) {n, k, loai, w: {min, max}} (mm, trục SketchUp: y sâu, mặt trước = y nhỏ, z đứng).
   Ra: [{x: [a, b], z: [c, d], y: [trước, sau], w, h, d, nk}] xếp từ dưới lên, trái sang phải; nk = trong khoang có thùng ngăn kéo. */
(function (root) {
  const BODY = new Set(['hoi', 'noc', 'day', 'dot_dd', 'dot_cd', 'chia_hoi', 'giang', 'tay_moc', 'hau', 'tran']);
  const box = p => ({x: [p.w.min[0], p.w.max[0]], y: [p.w.min[1], p.w.max[1]], z: [p.w.min[2], p.w.max[2]], loai: p.loai, k: p.k, n: p.n});
  const MIN = 50;
  const isNK = b => b.k !== 'front' && (/^nk_/.test(b.loai || '') || /ngăn kéo/i.test(b.n || ''));   // tấm thùng ngăn kéo   // khoang nhỏ hơn (mm) bỏ – khe, rãnh
  function find(panels) {
    const B = panels.filter(p => p.w).map(box), body = B.filter(b => b.loai ? BODY.has(b.loai) : b.k === 'body' || !b.k);
    const back = body.filter(b => b.loai === 'hau' || b.y[1] - b.y[0] <= 12), solid = body.filter(b => !back.includes(b));
    const V = solid.filter(b => b.x[1] - b.x[0] <= 40 && b.z[1] - b.z[0] > 100), Hz = solid.filter(b => b.z[1] - b.z[0] <= 40 && b.x[1] - b.x[0] > 100);
    if (V.length < 2 || Hz.length < 2) return [];
    const X0 = Math.min(...V.map(b => b.x[0])), X1 = Math.max(...V.map(b => b.x[1])), Z0 = Math.min(...Hz.map(b => b.z[0])), Z1 = Math.max(...Hz.map(b => b.z[1]));
    const front = Math.min(...V.map(b => b.y[0])), rear = back.length ? Math.min(...back.map(b => b.y[0])) : Math.max(...V.map(b => b.y[1]));
    const cut = (L, a, b) => [...new Set(L.map(v => Math.round(v * 10) / 10))].filter(v => v >= a && v <= b).sort((p, q) => p - q);
    const xs = cut([X0, X1, ...V.flatMap(b => b.x), ...Hz.flatMap(b => b.x)], X0, X1), zs = cut([Z0, Z1, ...Hz.flatMap(b => b.z), ...V.flatMap(b => b.z)], Z0, Z1);
    const nx = xs.length - 1, nz = zs.length - 1, id = (i, j) => j * nx + i;
    // ô đặc: tâm ô nằm trong hình chiếu đứng của 1 tấm (tấm phải chạm tới nửa sâu khoang trở ra trước, tránh nẹp / thanh sau)
    const full = (i, j) => { const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2; return solid.some(b => b.x[0] <= cx && cx <= b.x[1] && b.z[0] <= cz && cz <= b.z[1] && b.y[0] <= (front + rear) / 2); };
    const P = [...Array(nx * nz).keys()], up = k => P[k] === k ? k : (P[k] = up(P[k])), join = (a, b) => { P[up(a)] = up(b); };
    const open = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) open[id(i, j)] = !full(i, j) && xs[i + 1] - xs[i] > .5 && zs[j + 1] - zs[j] > .5;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (!open[id(i, j)]) continue;
      if (i + 1 < nx && open[id(i + 1, j)]) join(id(i, j), id(i + 1, j));
      if (j + 1 < nz && open[id(i, j + 1)]) join(id(i, j), id(i, j + 1));
    }
    const groups = new Map();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (open[id(i, j)]) { const r = up(id(i, j)); if (!groups.has(r)) groups.set(r, []); groups.get(r).push([i, j]); }
    const rect = cs => { const I = cs.map(c => c[0]), J = cs.map(c => c[1]); return {i: [Math.min(...I), Math.max(...I)], j: [Math.min(...J), Math.max(...J)]}; };
    const out = [];
    for (const cs of groups.values()) {
      const r = rect(cs), area = (r.i[1] - r.i[0] + 1) * (r.j[1] - r.j[0] + 1);
      // khoang không chữ nhật (chia hồi lửng…): tách theo từng dải cột liền nhau có cùng khoảng đứng
      const parts = area === cs.length ? [r] : [...new Set(cs.map(c => c[0]))].sort((a, b) => a - b).flatMap(i => {
        const J = cs.filter(c => c[0] === i).map(c => c[1]).sort((a, b) => a - b), seg = [];
        J.forEach(j => { const s = seg[seg.length - 1]; if (s && j === s.j[1] + 1) s.j[1] = j; else seg.push({i: [i, i], j: [j, j]}); });
        return seg; }).reduce((acc, s) => { const p = acc.find(q => q.j[0] === s.j[0] && q.j[1] === s.j[1] && q.i[1] + 1 === s.i[0]); if (p) p.i[1] = s.i[1]; else acc.push(s); return acc; }, []);
      for (const q of parts) {
        const x = [xs[q.i[0]], xs[q.i[1] + 1]], z = [zs[q.j[0]], zs[q.j[1] + 1]];
        if (x[1] - x[0] < MIN || z[1] - z[0] < MIN) continue;
        const nk = B.some(b => isNK(b) && (b.x[0] + b.x[1]) / 2 > x[0] && (b.x[0] + b.x[1]) / 2 < x[1] && (b.z[0] + b.z[1]) / 2 > z[0] && (b.z[0] + b.z[1]) / 2 < z[1]);
        // sâu thật của khoang: trước = sau lưng tấm chắn phía trước nằm trong khoang (cánh lọt, nẹp chặn khe móc, giằng); sau = mặt trước hậu / tấm sau trong khoang
        const ov = b => Math.min(b.x[1], x[1]) - Math.max(b.x[0], x[0]) > 20 && Math.min(b.z[1], z[1]) - Math.max(b.z[0], z[0]) > 5;
        const fz = B.filter(b => b.k !== 'acc' && !isNK(b) && b.loai !== 'mat_nk' && b.y[0] < front + 60 && b.y[1] > front + .5 && b.y[1] < (front + rear) / 2 && ov(b) && !solid.some(q => q === b && V.includes(b)));
        const yf = Math.max(front, ...fz.map(b => b.y[1])), yr = Math.min(rear, ...back.filter(ov).map(b => b.y[0]));
        out.push({x, z, y: [yf, yr], w: Math.round(x[1] - x[0]), h: Math.round(z[1] - z[0]), d: Math.round(yr - yf), nk});
      }
    }
    return out.sort((a, b) => a.z[0] - b.z[0] || a.x[0] - b.x[0]);
  }
  // đồ trong khoang k (từ find) – tính khít, không chừa khe. o = {t: 'dot' | 'nk', n, cd (đợt cố định), thay (ngăn kéo thay cánh), zw (cao độ đáy khối so với sàn),
  //  gaps (đợt: thông thủy từng ô từ dưới lên, n số – ô trên cùng lấy phần còn lại; trống = chia đều), quy ước chỉnh được (tab Cài đặt): mat, tp, nkmax, dl}.
  //  Mặt ngăn kéo trong cánh luôn là tấm phẳng (không huỳnh / pano dù cánh tủ có huỳnh).
  // Ra {parts: [{n, k, loai, p, warn}], del: vùng cánh bỏ [x0, x1, z0, z1] | null, err, rl (ray), mode: 'trong' | 'thay' | 'ngoai'}.
  // Ngăn kéo: ray bi 13 mỗi bên theo cỡ ray thị trường 200–600 (bội 50), thùng gỗ 18 (hồi, đầu, hậu), đáy 9 cao 10, thùng từ mép ô +20 tới −50;
  //  đỉnh ngăn kéo ≤ 1300 so với sàn; ray ≤ 250 mà rộng > 600 thì bôi đỏ.
  //  Sau cánh mở ('trong'): phía có bản lề làm nẹp: tấm chặn trước rộng nw 45 (40–50) lùi sau mép trước hồi 90 (cánh phủ) / 110 (cánh lọt) – chừa chỗ bắt đế bản lề –
  //  rồi hồi phụ 18 phía sau tấm chặn; ray bắt vào hồi phụ. Phía không bản lề: ray bắt thẳng vào hồi. Mặt ngăn kéo (tấm phẳng) lùi 70 so với mặt cánh. Mặt ngăn kéo luôn có tay nắm ngang (lồi 30, phía trên mặt) hoặc khe móc (o.khe).
  //  Không cánh ('ngoai'): mặt ngăn kéo lọt trong khoang. Thay cánh ('thay'): bỏ cánh che khoang, mặt ngăn kéo chiếm đúng vùng cánh cũ.
  const T = 18, RAYS = [600, 550, 500, 450, 400, 350, 300, 250, 200], NK_MIN = 130, GMIN = 60;
  const num = (v, d) => v !== '' && v != null && isFinite(+v) ? +v : d;
  // thông thủy các ô giữa đợt (từ dưới lên, n + 1 ô): want = n số đầu anh nhập (trống / thiếu = chia đều phần còn lại), ô trên cùng = phần còn lại
  function gaps(k, n, want) {
    const tot = k.z[1] - k.z[0] - n * T, w = Array.from({length: n}, (_, i) => Array.isArray(want) ? num(want[i], null) : null);
    const fixed = w.reduce((s, v) => s + (v == null ? 0 : v), 0), free = w.filter(v => v == null).length + 1, eq = (tot - fixed) / free;
    const g = w.map(v => v == null ? eq : v).concat(tot - fixed - eq * (free - 1)).map(v => Math.round(v * 10) / 10);
    const bad = g.findIndex(v => v < GMIN);
    if (bad < 0) return {g};
    return {g, err: !n ? 'Khoang thấp' : bad === n ? 'Ô trên cùng còn ' + Math.round(g[n]) + ' < ' + GMIN + ' – giảm các ô dưới' : 'Ô ' + (bad + 1) + ' cao ' + Math.round(g[bad]) + ' < ' + GMIN};
  }
  const doorsOf = (k, panels) => panels.filter(p => p.w && p.k === 'front').map(p => ({x: [p.w.min[0], p.w.max[0]], y: [p.w.min[1], p.w.max[1]], z: [p.w.min[2], p.w.max[2]], mo: p.mo}))
    .filter(b => (b.x[0] + b.x[1]) / 2 > k.x[0] && (b.x[0] + b.x[1]) / 2 < k.x[1] && (b.z[0] + b.z[1]) / 2 > k.z[0] && (b.z[0] + b.z[1]) / 2 < k.z[1] && b.y[0] < k.y[0] + T + 1);
  function fill(k, panels, o) {
    const [x0, x1] = k.x, [z0, z1] = k.z, yr = k.y[1], n = Math.max(1, Math.min(12, o.n | 0)), out = [], F = doorsOf(k, panels);
    const yf = Math.max(k.y[0], ...F.map(b => b.y[1]).filter(v => v > k.y[0] && v < k.y[0] + T + 1));   // lòng thùng sau cánh lọt
    const r1 = v => Math.round(v * 10) / 10, P = (nm, kk, loai, p, warn) => out.push({n: nm, k: kk, loai, p: p.map(r1), ...(warn ? {warn: 1} : {})});
    const no = err => ({parts: [], del: null, err});
    if (o.t === 'dot') {
      const G = gaps(k, n, o.gaps);
      if (G.err) return no(G.err);
      let zb = z0;
      for (let i = 0; i < n; i++) { zb += G.g[i];
        if (o.cd) P('Đợt cố định', 'body', 'dot_cd', [x0, yf, zb, x1, yr, zb + T]); else P('Đợt', 'body', 'dot_dd', [x0, yf + num(o.dl, 20), zb, x1, yr, zb + T]);
        zb += T; }
      return {parts: out, del: null};
    }
    const NK_MAX = num(o.nkmax, 1300), NW = num(o.nw, 45), MAT = num(o.mat, 70), zw = +o.zw || 0, room = NK_MAX - zw - z0;
    if (room < NK_MIN) return no('Khoang này cao ' + Math.round(zw + z0) + ' so với sàn – ngăn kéo chỉ đặt thấp hơn ' + NK_MAX);
    let top = Math.min(z1, z0 + room);
    if (z1 - top < T + 60) top = z1;   // ngăn kéo luôn có tấm che bên trên: sát nóc thì nóc che, còn chỗ thì đợt trên ngăn kéo
    const hh = (top - z0) / n;
    if (hh < NK_MIN) return no('Mỗi ngăn kéo ' + Math.round(hh) + ' < ' + NK_MIN + (top < z1 ? ' (đỉnh ngăn kéo ≤ ' + NK_MAX + ' so với sàn)' : ''));
    const mode = !F.length ? 'ngoai' : o.thay ? 'thay' : 'trong', shelf = top < z1 - T - 60;
    const Fy0 = Math.min(...F.map(b => b.y[0])), Rg = F.length && {x: [Math.min(...F.map(b => b.x[0])), Math.max(...F.map(b => b.x[1]))], y: [Fy0, Math.max(...F.map(b => b.y[1]))], z: [Math.min(...F.map(b => b.z[0])), Math.max(...F.map(b => b.z[1]))]};
    // trong cánh: cánh lọt (nằm giữa 2 hồi) hay phủ (o.lot nếu nơi gọi biết chắc – web tủ module); phía có bản lề (mo 'trai' = bản lề trái, không rõ = cả 2 bên)
    const lot = o.lot != null ? F.length && !!o.lot : F.length && F.every(b => b.x[0] >= x0 - 1 && b.x[1] <= x1 + 1), ref = lot ? Fy0 : Math.max(...F.map(b => b.y[1] || 0)), SB = lot ? num(o.bll, 110) : num(o.blp, 90);
    const known = F.some(b => b.mo === 'trai' || b.mo === 'phai'), hl = mode === 'trong' && (!known || F.some(b => b.mo === 'trai' && b.x[0] < x0 + 100)), hr = mode === 'trong' && (!known || F.some(b => b.mo === 'phai' && b.x[1] > x1 - 100));
    const xa = hl ? x0 + NW : x0, xb = hr ? x1 - NW : x1, yS = ref + SB;
    const yM = mode === 'trong' ? Fy0 + MAT : mode === 'ngoai' ? yf : null, Y0 = mode === 'thay' ? yf : yM + T;
    const rl = RAYS.find(r => r <= yr - Y0 - 10);
    if (!rl) return no('Khoang sâu ' + Math.round(yr - Y0) + ' sau mặt ngăn kéo – không đủ ray 200');
    if ((hl || hr) && yS + T >= yr - 50) return no('Khoang quá nông cho nẹp bản lề (tấm chặn lùi ' + SB + ')');
    const Y1 = Y0 + rl, a = xa + 13, b = xb - 13, red = rl <= 250 && xb - xa > 600;
    for (const [on, u0, u1, h0, h1] of [[hl, x0, x0 + NW, x0 + NW - T, x0 + NW], [hr, x1 - NW, x1, x1 - NW, x1 - NW + T]]) if (on) {
      P('Tấm chặn bản lề', 'body', 'nk_thanh', [u0, yS, z0, u1, yS + T, top]);
      P('Hồi phụ ngăn kéo', 'body', 'nk_thanh', [h0, yS + T, z0, h1, yr, top]);
    }
    for (let i = 0; i < n; i++) {
      const s0 = z0 + i * hh, s1 = z0 + (i + 1) * hh, s = s0 + 20, e = Math.min(s1 - 50, s + 350);   // thùng ngăn kéo cao ≤ 350
      const [fx0, fx1, fy, fb, f0, f1] = mode === 'thay' ? [Rg.x[0], Rg.x[1], Rg.y[0], Rg.y[1], i === 0 ? Rg.z[0] : s0, i === n - 1 && !shelf ? Rg.z[1] : s1] : [xa, xb, yM, yM + T, s0, s1];
      if (o.khe) {   // khe móc: mặt hụt 20 mép trên, vát 13 mặt sau; lộ ngoài thì nẹp chặn sau khe (1 ngăn 40, 2 ngăn chung khe 60) – trong cánh đã kín
        const last = i === n - 1, had = mode === 'thay' && last && !shelf;   // mép trên = mép cánh cũ: khe + nẹp chặn của cánh đã có
        P('Mặt ngăn kéo', 'front', 'mat_nk', [fx0, fy, f0, fx1, fb, had ? f1 : f1 - 20], red); out[out.length - 1].cf = ['t'];
        if (mode !== 'trong' && !had) P('Nẹp chặn khe móc', 'plinth', 'tay_moc', [xa, fb, f1 - 40, xb, fb + T, last ? f1 : f1 + 20]);
      } else {
        P('Mặt ngăn kéo', 'front', 'mat_nk', [fx0, fy, f0, fx1, fb, f1], red);
        const L = Math.min(fx1 - fx0 - 60, fx1 - fx0 > 600 ? 320 : 160), cx = (fx0 + fx1) / 2, zc = f1 - Math.min(50, (f1 - f0) / 2);
        P('Tay nắm ngăn kéo', 'acc', 'tay_nam', [cx - L / 2, fy - 30, zc - 6, cx + L / 2, fy, zc + 6]);
      }
      if (e - s < 60) continue;
      P('Ray bi', 'acc', 'ray', [xa, Y0, s + 30, a, Y1, s + 45], red); P('Ray bi', 'acc', 'ray', [b, Y0, s + 30, xb, Y1, s + 45], red);
      P('Hồi ngăn kéo', 'body', 'nk_thanh', [a, Y0, s, a + T, Y1, e], red); P('Hồi ngăn kéo', 'body', 'nk_thanh', [b - T, Y0, s, b, Y1, e], red);
      P('Đầu ngăn kéo', 'body', 'nk_thanh', [a + T, Y0, s, b - T, Y0 + T, e], red); P('Hậu ngăn kéo', 'body', 'nk_thanh', [a + T, Y1 - T, s + 19, b - T, Y1, e], red);
      P('Đáy ngăn kéo', 'body', 'nk_day', [a + T, Y0 + T, s + 10, b - T, Y1 - T, s + 19], red);
    }
    if (shelf) P('Đợt trên ngăn kéo', 'body', 'dot_cd', [x0, yf, top, x1, yr, top + T]);
    return {parts: out, del: mode === 'thay' ? [Rg.x[0], Rg.x[1], Rg.z[0], Rg.z[1]] : null, rl, mode, red};
  }
  const api = {find, fill, gaps};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDKhoang = api;
})(typeof window !== 'undefined' ? window : globalThis);
