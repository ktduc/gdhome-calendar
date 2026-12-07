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
  const ARCN = 24;   // = tu-mod ARCN: cung khối bao trùng đoạn cung hồi bo
  const boR = (cfg, W) => ['l', 'r', 'lr'].includes(cfg.bo) ? Math.max(30, Math.min((W - 150) / (cfg.bo === 'lr' ? 2 : 1), +cfg.bor || 100)) : 0;
  // khối bao mặt bằng (SketchUp x, y; mặt trước y0): chữ nhật, góc trước bo R theo đúng các điểm cung của engine
  function baoPl(env, cfg, D) {
    const [x0, y0, , x1, y1] = env, R = Math.min(boR(cfg, x1 - x0), D), L = /l/.test(cfg.bo || '') && R, Rr = /r/.test(cfg.bo || '') && R;
    if (!L && !Rr) return null;
    const arc = (cx, sg) => Array.from({length: ARCN + 1}, (_, i) => { const t = Math.PI / 2 * i / ARCN; return [cx + sg * R * Math.sin(t), y1 - (D - R + R * Math.cos(t))]; });
    const r1 = v => Math.round(v * 10) / 10, pts = [[x0, y1]];
    if (L) pts.push(...arc(x0 + R, -1).reverse()); else pts.push([x0, y1 - D]);
    if (Rr) pts.push(...arc(x1 - R, 1)); else pts.push([x1, y1 - D]);
    pts.push([x1, y1]);
    return pts.map(p => p.map(r1));
  }
  // tủ sát tường trái / phải: nẹp bù N (mặc định 50) để cánh mở qua tường, tay nắm không cấn tường
  const tgW = cfg => { const n = Math.max(20, Math.min(150, +cfg.tgn || 50)); return [/l/.test(cfg.tg || '') ? n : 0, /r/.test(cfg.tg || '') ? n : 0]; };
  function st(W, D, H, cfg, adj, E = 0) {
    const t = LOAI[cfg.t] ? cfg.t : 'cao', off = [], G = tgW(cfg);
    W -= G[0] + G[1];   // sát tường: thân hẹp lại, nẹp bù dựng riêng
    if (cfg.kho === false && t === 'cao') off.push('kho');
    if (cfg.chan === false && t !== 'treo') off.push('chan');
    const m = {t, w: W, d: D - 18 + adj.d, off, ins: []};
    if (t !== 'cao') m.h = H + adj.h;
    if (t === 'treo') m.e = E;   // cao độ thật: tủ trên (≥ 1400) khe móc vát mép dưới
    if (t === 'thap' && cfg.da) m.da = 1;
    if (cfg.ch != null && cfg.ch !== '') m.ch = +cfg.ch;
    if (cfg.trh != null && cfg.trh !== '') m.trh = +cfg.trh;
    if (cfg.nk > 0) m.fc = {'0,0': 'n' + Math.min(6, cfg.nk | 0)};
    if (cfg.lo > 0 && t !== 'treo') m.ins.push({t: 'nk', at: Math.min(8, cfg.lo | 0), h: +cfg.loh || 200});   // ngăn kéo lộ dưới cánh (tủ áo): mặt bằng mặt cánh, cánh bắt đầu trên ngăn kéo
    if (t !== 'treo') m.cl = cfg.cl != null && cfg.cl !== '' ? +cfg.cl : 18;   // chân lùi sau mặt cánh 1 thân hồi
    m.hb = [6, 10];   // hậu 6 lùi 10 so với lưng thùng
    if (cfg.cp && t !== 'treo') m.cp = 1;   // chân phủ 2 hồi
    // bo góc trái / phải: thân tủ thụt R, hồi bo R ở đầu đó
    const R = boR(cfg, W), mods = !R ? [m] : (m.w = W - R * (cfg.bo === 'lr' ? 2 : 1), cfg.bo === 'l' ? [{t: 'bo', w: R}, m] : cfg.bo === 'r' ? [m, {t: 'bo', w: R}] : [{t: 'bo', w: R}, m, {t: 'bo', w: R}]);
    return T.normalize({shape: 'I', ceil: t === 'cao' ? H + adj.h : Math.max(2700, E + H + 100), opt: {lot: !!cfg.lot, khe: !!cfg.khe, pano: cfg.hs !== '' && cfg.hs != null && +cfg.hs !== 7, hs: +cfg.hs || 0}, walls: [{len: W, mods}]});
  }
  function plan(env, cfg, o = {}) {
    const [x0, y0, z0, x1, y1, z1] = env, W = Math.round(x1 - x0), D = Math.round(y1 - y0), H = Math.round(z1 - z0);
    const adj = {d: 0, h: 0}, E = cfg.t === 'treo' ? Math.max(0, Math.round(+o.zw || 0)) : 0;   // o.zw: cao độ đáy khối so với sàn
    let s = st(W, D, H, cfg, adj, E), M = T.model(s);
    // nắn 1 lần: đo mặt trước / đỉnh thật (có lọt, mặt đá…) rồi bù cho khít khối bao
    const real = L => L.filter(b => b.k !== 'wall');
    const ext = (L, a) => Math.max(...real(L).filter(b => b.k !== 'app' && b.k !== 'acc').map(b => b[a][1]));   // tay nắm, phụ kiện nhô ra ngoài khối bao
    adj.d = D - ext(M, 'z');
    adj.h = H - (ext(M, 'y') - E);
    if (Math.abs(adj.d) > 0.5 || Math.abs(adj.h) > 0.5) { s = st(W, D, H, cfg, adj, E); M = T.model(s); }
    const syms = M.syms || [], G = tgW(cfg), X0 = x0 + G[0];
    // mặt cánh huỳnh / pano: các mảnh 1 cánh (khung, lõi, vát, chỉ) gộp 1 cánh nhiều mảnh (1 bộ bản lề, 1 ký hiệu); pano phẳng: tấm 12 + khung nổi 6 (lòng lõm)
    let B = real(M).filter(b => b.n !== 'Bản lề');
    if (s.opt.pano) {
      B = B.flatMap(b => {
        if (b.cr) return [];   // lõi của pano phẳng = chính tấm cánh
        if (!b.fh) return [b];
        const [u0, u1] = b.fh.u, [v0, v1] = b.fh.y, zb = b.z[1] - 6, r = (x, y, z) => ({...b, fh: undefined, x, y, z});
        return [r(b.x, b.y, [b.z[0], zb]), ...[[b.x, [b.y[0], v0]], [b.x, [v1, b.y[1]]], [[b.x[0], u0], [v0, v1]], [[u1, b.x[1]], [v0, v1]]].filter(([x, y]) => x[1] - x[0] > .5 && y[1] - y[0] > .5).map(([x, y]) => r(x, y, [zb, b.z[1]]))];
      });
      for (const q of syms.filter(q => q.box)) {
        const c = (b, a) => (b[a][0] + b[a][1]) / 2, P = B.filter(b => b.k === 'front' && !b.sub && ['x', 'y'].every(a => c(b, a) > q.box[a][0] - 1 && c(b, a) < q.box[a][1] + 1) && b.z[1] > q.box.z[0] - 1 && b.z[0] < q.box.z[1] + 1);
        if (P.length < 2) continue;
        const U = a => [Math.min(...P.map(b => b[a][0])), Math.max(...P.map(b => b[a][1]))];
        B = B.filter(b => !P.includes(b)).concat({n: P[0].n.replace(/ – .*/, ''), k: 'front', x: U('x'), y: U('y'), z: U('z'), sub: P});
      }
    }
    const r1 = v => Math.round(v * 10) / 10, box = b => [X0 + b.x[0], y1 - b.z[1], z0 + b.y[0] - E, X0 + b.x[1], y1 - b.z[0], z0 + b.y[1] - E].map(r1);
    const parts = B.map(b => {
      const loai = guess(b.n), o = {n: b.n, k: b.k, loai, p: box(b)};
      if (b.pl) o.pl = b.pl.map(([x, z]) => [r1(X0 + x), r1(y1 - z)]);
      if (b.sub) o.sub = b.sub.map(q => ({n: q.n, p: box(q), ...(q.fp ? {pv: q.fp.w.map(([x, y]) => [r1(X0 + x), r1(z0 + y - E)])} : {}), ...(q.glass ? {gl: 1} : {})}));   // pv: mảnh ghép chéo, đa giác (x, z) đùn theo sâu   // tấm bo: đa giác mặt bằng (SketchUp x, y), đùn theo cao
      if (b.cf) o.cf = b.cf.filter(c => c.a === 'y').map(c => c.end ? 't' : 'b');   // khe móc: vát 13 × 13 mép trên / dưới ở mặt sau cánh
      if (b.k === 'front') {
        // ký hiệu của cánh: ô chồng ≥ 80 % cánh theo x và y (cánh khe móc ngắn hơn ô 20)
        const ov = (q, a) => (Math.min(q.box[a][1], b[a][1]) - Math.max(q.box[a][0], b[a][0])) / (b[a][1] - b[a][0]);
        const sy = syms.find(q => q.box && ov(q, 'x') >= 0.8 && ov(q, 'y') >= 0.8);
        if (sy && sy.kind === 'swing' && sy.hinges && sy.hinges.length) { const hx = (sy.hinges[0].x[0] + sy.hinges[0].x[1]) / 2; o.mo = hx < (b.x[0] + b.x[1]) / 2 ? 'trai' : 'phai'; }
        else if (sy && sy.kind === 'pull') o.loai = 'mat_nk';
      }
      return o;
    });
    // cánh khe móc: engine tách lớp trước + lớp sau 13 (vát) -> gộp 1 cánh 18 vát mặt sau (1 bộ bản lề, 1 ký hiệu)
    for (const b of parts.filter(q => q.cf)) {
      const i = parts.findIndex(q => q !== b && !q.cf && q.n === b.n && q.k === b.k && [0, 2, 3, 5].every(j => Math.abs(q.p[j] - b.p[j]) < .2) && Math.abs(q.p[4] - b.p[1]) < .2);
      if (i >= 0) { b.p[1] = parts[i].p[1]; b.mo = b.mo || parts[i].mo; parts.splice(i, 1); }
    }
    // chân phủ: hồi 2 mảnh (trên chân + khấu sau chân) -> 1 hồi tiết diện chữ L (pf: đa giác y, z đùn theo x)
    for (const a of parts.filter(q => /^Hồi (trái|phải)$/.test(q.n))) {
      const i = parts.findIndex(q => q !== a && q.n === a.n && Math.abs(q.p[0] - a.p[0]) < .2 && Math.abs(q.p[3] - a.p[3]) < .2 && Math.abs(q.p[5] - a.p[2]) < .2 && q.p[1] > a.p[1] + .2);
      if (i < 0) continue;
      const b = parts[i];   // mảnh khấu: dưới, nông hơn (mặt trước lùi sau chân)
      a.pf = [[a.p[1], b.p[5]], [b.p[1], b.p[5]], [b.p[1], b.p[2]], [a.p[4], b.p[2]], [a.p[4], a.p[5]], [a.p[1], a.p[5]]];
      a.p[2] = b.p[2]; parts.splice(i, 1);
    }
    // nẹp bù tường: ván mặt 18 bằng mặt cánh từ đỉnh chân tới đỉnh tủ + thanh đỡ sau nẹp bắt vào hồi; chân chạy theo
    const ch = parts.find(p => p.loai === 'chan'), zf = cfg.t === 'treo' || !ch ? z0 : ch.p[5];
    for (const [a, b] of [[x0, x0 + G[0]], [x1 - G[1], x1]]) if (b - a > 1) {
      parts.push({n: 'Nẹp bù tường', k: 'cap', loai: guess('Nẹp bù tường'), p: [a, y0, zf, b, y0 + 18, z1].map(r1), ao: 1},
        {n: 'Thanh đỡ nẹp bù', k: 'body', loai: 'giang', p: [a, y0 + 18, zf, b, y0 + 36, z1].map(r1)});
      if (ch) parts.push({n: 'Chân nẹp bù', k: 'plinth', loai: 'chan', p: [a, ch.p[1], ch.p[2], b, ch.p[4], ch.p[5]].map(r1), ao: 1});
    }
    // áo ngoài (phần nhìn thấy, cho vật liệu): chân, trương, nẹp, tấm bo, hồi phía không sát tường, mặt trên tủ thấp / treo, đáy tủ treo
    const T0 = /l/.test(cfg.tg || ''), T1 = /r/.test(cfg.tg || '');
    for (const p of parts) if (p.k !== 'front' && p.k !== 'acc' && p.k !== 'app' && (p.k === 'cap' || p.k === 'plinth' || ['chan', 'truong', 'nep', 'tay_moc'].includes(p.loai) || /bo$|liền bo/.test(p.n) ||
      p.loai === 'hoi' && (p.p[0] <= X0 + .5 && !T0 || p.p[3] >= x1 - G[1] - .5 && !T1) || p.loai === 'noc' && cfg.t !== 'cao' && p.p[5] >= z1 - .5 || cfg.t === 'treo' && p.loai === 'day' && p.p[2] <= z0 + .5)) p.ao = 1;
    const warns = T.warnings(s);
    if (D > 600) warns.unshift('Tủ sâu ' + D + ' > 600');
    if (D < 350) warns.unshift('Tủ sâu ' + D + ' < 350');
    if (cfg.t === 'thap' && H > 1000) warns.unshift('Tủ thấp cao ' + H + ' > 1000');
    return {parts, warns, name: LOAI[cfg.t] || LOAI.cao, bao: baoPl(env, cfg, D)};
  }
  const api = {plan, LOAI};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDKhoi = api;
})(typeof window !== 'undefined' ? window : globalThis);
