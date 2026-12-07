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
        out.push({x, z, y: [front, rear], w: Math.round(x[1] - x[0]), h: Math.round(z[1] - z[0]), d: Math.round(rear - front), nk});
      }
    }
    return out.sort((a, b) => a.z[0] - b.z[0] || a.x[0] - b.x[0]);
  }
  // đồ trong khoang k (từ find): o = {t: 'dot' | 'nk', n, cd (đợt cố định), h (cao mỗi ngăn kéo, trống = chia đều), mat (có mặt ngăn kéo)}.
  // Ra {parts: [{n, k, loai, p: [x0, y0, z0, x1, y1, z1]}], del: [x0, x1, z0, z1] | null (vùng cánh cần bỏ để thay bằng mặt ngăn kéo)}.
  // Cấu tạo như engine web (tu-mod dbox): ray bi 13 mỗi bên, thùng gỗ 18 (hồi, đầu, hậu), đáy 9 cao 10 từ mép dưới thùng, thùng từ mép ô +20 tới -50, ray dài bội 50 ≥ 250.
  const T = 18;
  function fill(k, panels, o) {
    const [x0, x1] = k.x, [z0, z1] = k.z, [yf, yr] = k.y, n = Math.max(1, Math.min(12, o.n | 0)), out = [];
    const P = (nm, kk, loai, p) => out.push({n: nm, k: kk, loai, p: p.map(v => Math.round(v * 10) / 10)});
    if (o.t === 'dot') {
      const g = (z1 - z0 - n * T) / (n + 1);
      if (g < 60) return {parts: [], del: null, err: 'Khoang thấp, không đủ chỗ cho ' + n + ' đợt'};
      for (let i = 0; i < n; i++) { const zb = z0 + g * (i + 1) + T * i;
        if (o.cd) P('Đợt cố định', 'body', 'dot_cd', [x0, yf, zb, x1, yr, zb + T]); else P('Đợt', 'body', 'dot_dd', [x0 + 1, yf + 20, zb, x1 - 1, yr, zb + T]); }
      return {parts: out, del: null};
    }
    const hh = +o.h > 0 ? +o.h : (z1 - z0) / n, top = Math.min(z1, z0 + n * hh), shelf = top < z1 - T - 60;
    if ((top - z0) / n < 130) return {parts: [], del: null, err: 'Ngăn kéo thấp hơn 130'};
    // mặt: thay cánh đang che khoang (vùng bao các cánh có tâm trong khoang); không có cánh thì mặt lọt trong khoang
    const F = panels.filter(p => p.w && p.k === 'front').map(p => ({x: [p.w.min[0], p.w.max[0]], y: [p.w.min[1], p.w.max[1]], z: [p.w.min[2], p.w.max[2]]}))
      .filter(b => (b.x[0] + b.x[1]) / 2 > x0 && (b.x[0] + b.x[1]) / 2 < x1 && (b.z[0] + b.z[1]) / 2 > z0 && (b.z[0] + b.z[1]) / 2 < z1 && b.y[1] <= yf + 1);
    const lot = o.mat && !F.length, R = F.length ? {x: [Math.min(...F.map(b => b.x[0])), Math.max(...F.map(b => b.x[1]))], y: [Math.min(...F.map(b => b.y[0])), Math.max(...F.map(b => b.y[1]))], z: [Math.min(...F.map(b => b.z[0])), Math.max(...F.map(b => b.z[1]))]}
      : {x: [x0 + 2, x1 - 2], y: [yf, yf + T], z: [z0 + 2, z1 - 2]};
    const Y0 = yf + (lot ? T : 0) + 2, RL = Math.max(250, Math.floor((yr - Y0 - 40) / 50) * 50), Y1 = Math.min(yr, Y0 + RL), a = x0 + 13, b = x1 - 13;
    for (let i = 0; i < n; i++) {
      const s0 = z0 + i * hh, s1 = i === n - 1 ? top : z0 + (i + 1) * hh, s = s0 + 20, e = s1 - 50;
      if (o.mat) { const m0 = i === 0 ? R.z[0] : s0 + 1.5, m1 = i === n - 1 ? (shelf ? top - 1.5 : R.z[1]) : s1 - 1.5; P('Mặt ngăn kéo', 'front', 'mat_nk', [R.x[0], R.y[0], m0, R.x[1], R.y[1], m1]); }
      if (e - s < 60) continue;
      P('Ray bi', 'acc', 'ray', [x0, Y0, s + 30, a, Y1, s + 45]); P('Ray bi', 'acc', 'ray', [b, Y0, s + 30, x1, Y1, s + 45]);
      P('Hồi ngăn kéo', 'body', 'nk_thanh', [a, Y0, s, a + T, Y1, e]); P('Hồi ngăn kéo', 'body', 'nk_thanh', [b - T, Y0, s, b, Y1, e]);
      P('Đầu ngăn kéo', 'body', 'nk_thanh', [a + T, Y0, s, b - T, Y0 + T, e]); P('Hậu ngăn kéo', 'body', 'nk_thanh', [a + T, Y1 - T, s + 19, b - T, Y1, e]);
      P('Đáy ngăn kéo', 'body', 'nk_day', [a + T, Y0 + T, s + 10, b - T, Y1, s + 19]);
    }
    if (shelf) P('Đợt trên ngăn kéo', 'body', 'dot_cd', [x0, yf + (lot ? T : 0), top, x1, yr, top + T]);
    return {parts: out, del: o.mat && F.length ? [R.x[0], R.x[1], R.z[0], R.z[1]] : null};
  }
  const api = {find, fill};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDKhoang = api;
})(typeof window !== 'undefined' ? window : globalThis);
