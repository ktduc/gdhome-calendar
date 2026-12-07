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
  const api = {find};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDKhoang = api;
})(typeof window !== 'undefined' ? window : globalThis);
