/* GD Tủ – mẫu tủ anh tự vẽ: co giãn theo nhãn từng tấm / cụm (kiểu 9 ô).
   Mỗi trục (x rộng, y sâu, z cao) 1 nhãn: 'g' giãn theo kích thước nhập, 'c' cố định; không nhãn = tự động (bản ≤ 100 cố định: ván dày, khung huỳnh, chân, nẹp, đố; còn lại giãn).
   Đoạn trục có tấm cố định giữ nguyên dài, phần còn lại co giãn đều -> hồi, nóc, đợt giữ dày; tay nắm, ray, thiết bị giữ cỡ.
   Vào: m = {size: [R, S, C], boxes: [{n, b: [x0, y0, z0, x1, y1, z1], g: {x, y, z}}]} (mm, gốc = góc nhỏ nhất của mẫu). */
(function (root) {
  const AUTO = 100, AX = 'xyz';
  const mode = (b, a, au = AUTO) => (b.g && b.g[AX[a]]) || (b.b[a + 3] - b.b[a] <= au ? 'c' : 'g');   // au: ngưỡng tự cố định (tab Cài đặt, m.auto)
  // đoạn cố định trên trục a (gộp chồng nhau) + tổng dài
  function axis(m, a) {
    const L = m.size[a], z = [];
    for (const [p, q] of m.boxes.filter(b => mode(b, a, +m.auto || AUTO) === 'c').map(b => [Math.max(0, b.b[a]), Math.min(L, b.b[a + 3])]).filter(([p, q]) => q > p).sort((u, v) => u[0] - v[0])) {
      const t = z[z.length - 1];
      if (t && p <= t[1]) t[1] = Math.max(t[1], q); else z.push([p, q]);
    }
    const fix = z.reduce((s, [p, q]) => s + q - p, 0);
    return {z, fix, free: L - fix, lock: L - fix < 1};
  }
  const info = m => [0, 1, 2].map(a => axis(m, a));
  // toạ độ cũ v -> mới: trong đoạn cố định dời nguyên, ngoài đoạn nhân hệ số k
  function map(v, A, k) {
    let o = 0, prev = 0;
    for (const [p, q] of A.z) {
      if (v <= p) return o + (v - prev) * k;
      o += (p - prev) * k;
      if (v <= q) return o + v - p;
      o += q - p; prev = q;
    }
    return o + (v - prev) * k;
  }
  function fit(m, size) {
    const I = info(m), K = [];
    for (let a = 0; a < 3; a++) {
      const n = +size[a], ten = ['Rộng', 'Sâu', 'Cao'][a];
      if (!(n > 0)) return {err: ten + ' chưa nhập.'};
      if (I[a].lock && Math.abs(n - m.size[a]) > 0.5) return {err: ten + ' cố định ' + m.size[a] + ' (mọi tấm theo chiều này đều cố định).'};
      if (!I[a].lock && n - I[a].fix < 1) return {err: ten + ' phải lớn hơn ' + Math.ceil(I[a].fix) + ' (tổng phần cố định).'};
      K.push(I[a].lock ? 1 : (n - I[a].fix) / I[a].free);
    }
    const r = v => Math.round(v * 10) / 10;
    return {boxes: m.boxes.map(b => [0, 1, 2, 3, 4, 5].map(i => r(map(b.b[i], I[i % 3], K[i % 3]))))};
  }
  const api = {AUTO, mode, info, fit};
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.GDMau = api;
})(typeof window !== 'undefined' ? window : globalThis);
