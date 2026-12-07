/* GD Tủ – dựng tủ trong khối bao: khối hộp W × D × H (SketchUp, mm) + loại tủ -> danh sách tấm, dùng engine tủ module của web (tu-mod.js model).
   Khối bao: x dọc, y sâu (mặt trước là -Y, như hướng nhìn Front của SketchUp), z đứng. Tủ được nắn cho vừa khít khối bao (cao, sâu).
   Ra: {parts: [{n, k, loai, mo, p: [x0, y0, z0, x1, y1, z1]}], warns}. Bản lề không lấy từ engine (plugin vẽ theo cùng luật ở kyhieu.rb). */
(function (root) {
  const T = root.GDModule || root.GDTuMod;   // tu-mod.js (hộp thoại: window; test: gán globalThis.GDTuMod)
  const J = () => root.GDLoai;                 // loai.json (hộp thoại gán sau khi Ruby gửi sang)
  const norm = s => String(s).normalize('NFD').replace(/\p{Mn}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase().trim();
  const guess = n => (J().loai.find(o => new RegExp(o.doan).test(norm(n))) || {}).id || null;
  const LOAI = {cao: 'Tủ cao kịch trần', thap: 'Tủ thấp', treo: 'Tủ treo'};
  // cfg: {t: cao | thap | treo, lot, khe, da (mặt đá tủ thấp), nk (số ngăn kéo ô dưới, 0 = cánh), kho (tủ cao: có kho), chan (có chân)}
  function st(W, D, H, cfg, adj) {
    const t = LOAI[cfg.t] ? cfg.t : 'cao', off = [];
    if (cfg.kho === false && t === 'cao') off.push('kho');
    if (cfg.chan === false && t !== 'treo') off.push('chan');
    const m = {t, w: W, d: D - 18 + adj.d, off, ins: []};
    if (t !== 'cao') m.h = H + adj.h;
    if (t === 'treo') m.e = 0;
    if (t === 'thap' && cfg.da) m.da = 1;
    if (cfg.ch != null && cfg.ch !== '') m.ch = +cfg.ch;
    if (cfg.trh != null && cfg.trh !== '') m.trh = +cfg.trh;
    if (cfg.nk > 0) m.fc = {'0,0': 'n' + Math.min(6, cfg.nk | 0)};
    return T.normalize({shape: 'I', ceil: t === 'cao' ? H + adj.h : 2700, opt: {lot: !!cfg.lot, khe: !!cfg.khe}, walls: [{len: W, mods: [m]}]});
  }
  function plan(env, cfg) {
    const [x0, y0, z0, x1, y1, z1] = env, W = Math.round(x1 - x0), D = Math.round(y1 - y0), H = Math.round(z1 - z0);
    const adj = {d: 0, h: 0};
    let s = st(W, D, H, cfg, adj), M = T.model(s);
    // nắn 1 lần: đo mặt trước / đỉnh thật (có lọt, mặt đá…) rồi bù cho khít khối bao
    const real = L => L.filter(b => b.k !== 'wall');
    const ext = (L, a) => Math.max(...real(L).filter(b => b.k !== 'app' && b.k !== 'acc').map(b => b[a][1]));   // tay nắm, phụ kiện nhô ra ngoài khối bao
    adj.d = D - ext(M, 'z');
    adj.h = H - ext(M, 'y');
    if (Math.abs(adj.d) > 0.5 || Math.abs(adj.h) > 0.5) { s = st(W, D, H, cfg, adj); M = T.model(s); }
    const syms = M.syms || [];
    const parts = real(M).filter(b => b.n !== 'Bản lề').map(b => {
      const loai = guess(b.n), o = {n: b.n, k: b.k, loai, p: [x0 + b.x[0], y1 - b.z[1], z0 + b.y[0], x0 + b.x[1], y1 - b.z[0], z0 + b.y[1]].map(v => Math.round(v * 10) / 10)};
      if (b.k === 'front') {
        // ký hiệu của cánh: ô chồng ≥ 80 % cánh theo x và y (cánh khe móc ngắn hơn ô 20)
        const ov = (q, a) => (Math.min(q.box[a][1], b[a][1]) - Math.max(q.box[a][0], b[a][0])) / (b[a][1] - b[a][0]);
        const sy = syms.find(q => q.box && ov(q, 'x') >= 0.8 && ov(q, 'y') >= 0.8);
        if (sy && sy.kind === 'swing' && sy.hinges && sy.hinges.length) { const hx = (sy.hinges[0].x[0] + sy.hinges[0].x[1]) / 2; o.mo = hx < (b.x[0] + b.x[1]) / 2 ? 'trai' : 'phai'; }
        else if (sy && sy.kind === 'pull') o.loai = 'mat_nk';
      }
      return o;
    });
    return {parts, warns: T.warnings(s), name: LOAI[cfg.t] || LOAI.cao};
  }
  const api = {plan, LOAI};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDKhoi = api;
})(typeof window !== 'undefined' ? window : globalThis);
