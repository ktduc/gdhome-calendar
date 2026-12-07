/* GD Tủ – xuất CAD: tấm thật trong SketchUp -> mặt đứng (nhìn Front) + mặt bằng, vẽ bằng lõi bản vẽ của web (GDCabinet.view, dim, cadScript),
   cùng lớp -GD-* và ký hiệu cánh như web. Vào: danh sách tấm của soat.rb walk {n, cab, k, loai, mo, w: {min, max}} (mm, trục SketchUp, z đứng).
   Ra: chuỗi SVG; hộp thoại gắn vào trang rồi C.cadScript(svg) ra lệnh AutoCAD. */
(function (root) {
  const C = root.GDCabinet, V = C.view, n = C.n;
  const CLS = b => b.loai === 'tay_nam' ? 'kb-knob' : {front: 'kb-door', cap: 'kb-cap', plinth: 'kb-plinth', stone: 'kb-top', acc: 'kb-acc', app: 'kb-app'}[b.k] || 'kb-panel';
  // trục SketchUp -> trục bản vẽ web: x dọc, y đứng, z sâu (mặt trước SketchUp là -Y -> z lớn)
  const blk = p => ({n: p.n, k: p.k || 'body', loai: p.loai, mo: p.mo, cab: p.cab, x: [p.w.min[0], p.w.max[0]], y: [p.w.min[2], p.w.max[2]], z: [-p.w.max[1], -p.w.min[1]]});
  // ký hiệu mở như web tu-mod elev: cánh mở 2 nét từ 2 góc phía tay nắm nhọn về giữa cạnh bản lề; mặt ngăn kéo chéo; cánh lật nhọn về cạnh bản lề
  function sym(b, Y) {
    const [a, c] = b.x, [y0, y1] = b.y, P = q => '<path class="kb-sym" d="' + q.map(([t, x, y]) => t + n(x) + ' ' + n(Y(y))).join('') + '"/>';
    if (b.loai === 'canh_mo' && b.mo) { const h = b.mo === 'trai' ? a : c, g = b.mo === 'trai' ? c : a; return P([['M', g, y0], ['L', h, (y0 + y1) / 2], ['L', g, y1]]); }
    if (b.loai === 'mat_nk') return P([['M', a, y0], ['L', c, y1], ['M', a, y1], ['L', c, y0]]);
    if (b.loai === 'canh_lat' && b.mo) { const h = b.mo === 'len' ? y1 : y0, g = b.mo === 'len' ? y0 : y1; return P([['M', a, g], ['L', (a + c) / 2, h], ['L', c, g]]); }
    return '';
  }
  function svg(panels) {
    const M = panels.filter(p => p.w && p.loai !== 'ban_le').map(blk);
    if (!M.length) return '';
    const X0 = Math.min(...M.map(b => b.x[0])), X1 = Math.max(...M.map(b => b.x[1])), H = Math.max(...M.map(b => b.y[1])), Z0 = Math.min(...M.map(b => b.z[0])), Z1 = Math.max(...M.map(b => b.z[1]));
    const Y = y => H - y, cabs = new Map();
    for (const b of M) { const c = cabs.get(b.cab) || {x: [Infinity, -Infinity], y: [Infinity, -Infinity]}; c.x = [Math.min(c.x[0], b.x[0]), Math.max(c.x[1], b.x[1])]; c.y = [Math.min(c.y[0], b.y[0]), Math.max(c.y[1], b.y[1])]; cabs.set(b.cab, c); }
    const C2 = [...cabs.values()], lo = C2.filter(c => c.y[0] < 200), up = C2.filter(c => c.y[0] >= 200);
    // mặt đứng: nhìn từ trước (cách 5 m), xa vẽ trước gần vẽ sau, tấm bị che kín bỏ
    const items = V.viewV(M, {o: [0, Z1 + 5000], a: [1, 0], d: [0, -1]});
    const el = items.map(q => V.shapeV(q, Y, CLS(q.b))).join('') + M.filter(b => b.k === 'front').map(b => sym(b, Y)).join('') +
      // rộng: tủ đứng sàn dim dưới sàn, tủ treo dim phía trên (không trộn mép 2 hàng)
      C.chainH(C.uniq([X0, X1, ...lo.flatMap(c => c.x)]), Y(0), Y(-150)) + C.dim(X0, Y(0), X1, Y(0), 'h', Y(-300)) +
      (up.length ? C.chainH(C.uniq(up.flatMap(c => c.x)), Y(Math.max(...up.map(c => c.y[1]))), Y(Math.max(...up.map(c => c.y[1]))) - 150) : '') +
      C.chainV(C.uniq([0, ...C2.flatMap(c => c.y)]).map(Y), X1, X1 + 150) +
      '<line x1="' + n(X0 - 200) + '" y1="' + n(Y(0)) + '" x2="' + n(X1 + 200) + '" y2="' + n(Y(0)) + '" class="kb-floor"/>' +
      '<text x="' + n((X0 + X1) / 2) + '" y="' + n(Y(H) - 250) + '" class="kb-dim kb-ttl" style="font-size:90px">MẶT ĐỨNG</text>';
    // mặt bằng: nhìn từ trên (chân bỏ), mặt trước ở dưới
    const pl = V.viewP(M.filter(b => b.k !== 'plinth')).map(q => V.shapeP(q, CLS(q.b))).join('') +
      C.dim(X0, Z0, X1, Z0, 'h', Z0 - 250) + C.dim(X1, Z0, X1, Z1, 'v', X1 + 250) +
      '<text x="' + n((X0 + X1) / 2) + '" y="' + n(Z1 + 350) + '" class="kb-dim kb-ttl" style="font-size:90px">MẶT BẰNG</text>';
    const yP = H + 900 - Z0, x0 = X0 - 600, y0 = -500, w = X1 - X0 + 1200, h = yP + Z1 + 600 - y0;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + [x0, y0, w, h].map(n).join(' ') + '" width="' + n(w / 4) + '" height="' + n(h / 4) + '">' +
      '<g data-layer="elev">' + el + '</g><g data-layer="plan" transform="translate(0 ' + n(yP) + ')">' + pl + '</g></svg>';
  }
  const api = {svg, blk};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDCad = api;
})(typeof window !== 'undefined' ? window : globalThis);
