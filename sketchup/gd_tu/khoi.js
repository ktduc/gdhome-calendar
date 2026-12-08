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
  // tủ góc chữ L (khối góc engine: thùng tường sau chạy kín góc + ván che góc + nẹp góc, thùng tường bên áp trước): khối bao W × D, tay sâu gd
  const hb = cfg => [Math.max(3, Math.min(18, +cfg.hd || 6)), Math.max(0, Math.min(50, cfg.hl != null && cfg.hl !== '' ? +cfg.hl : 10))];
  const goc = cfg => cfg.goc === 'l' || cfg.goc === 'r';
  const gd = cfg => Math.max(250, Math.min(900, +cfg.gd || (cfg.t === 'treo' ? 350 : 600)));
  function stGoc(W, D, H, cfg, adj, E, t, off) {
    const c = {k: t, a: W, b: D, d: gd(cfg), off, hb: hb(cfg)};
    if (t !== 'cao') c.h = H + adj.h;
    if (t === 'treo') c.e = E;
    if (cfg.ch != null && cfg.ch !== '') c.ch = +cfg.ch;
    if (cfg.trh != null && cfg.trh !== '') c.trh = +cfg.trh;
    if (t !== 'treo') c.cl = cfg.cl != null && cfg.cl !== '' ? +cfg.cl : 18;
    return T.normalize({shape: 'L', ceil: t === 'cao' ? H + adj.h : Math.max(2700, E + H + 100), opt: {lot: false, khe: !!cfg.khe, pano: cfg.hs !== '' && cfg.hs != null && +cfg.hs !== 7, hs: +cfg.hs || 0}, corner: c, walls: [{len: W, mods: []}, {len: D, mods: []}]});
  }
  function st(W, D, H, cfg, adj, E = 0) {
    const t = LOAI[cfg.t] ? cfg.t : 'cao', off = [], G = tgW(cfg);
    if (!goc(cfg)) W -= G[0] + G[1];   // sát tường: thân hẹp lại, nẹp bù dựng riêng (tủ góc: tự sát 2 tường)
    if (cfg.kho === false && t === 'cao') off.push('kho');
    if (cfg.chan === false && t !== 'treo') off.push('chan');
    if (goc(cfg)) return stGoc(W, D, H, cfg, adj, E, t, off);
    const m = {t, w: W, d: D - 18 + adj.d, off, ins: []};
    if (t !== 'cao') m.h = H + adj.h;
    if (t === 'treo') m.e = E;   // cao độ thật: tủ trên (≥ 1400) khe móc vát mép dưới
    if (t === 'thap' && cfg.da) m.da = 1;
    if (cfg.ch != null && cfg.ch !== '') m.ch = +cfg.ch;
    if (cfg.trh != null && cfg.trh !== '') m.trh = +cfg.trh;
    if (cfg.nk > 0) m.fc = {'0,0': 'n' + Math.min(6, cfg.nk | 0)};
    if (cfg.lo > 0 && t !== 'treo') m.ins.push({t: 'nk', at: Math.min(8, cfg.lo | 0), h: +cfg.loh || 200});   // ngăn kéo lộ dưới cánh (tủ áo): mặt bằng mặt cánh, cánh bắt đầu trên ngăn kéo
    if (t !== 'treo') m.cl = cfg.cl != null && cfg.cl !== '' ? +cfg.cl : 18;   // chân lùi sau mặt cánh 1 thân hồi
    m.hb = hb(cfg);   // hậu 6 lùi 10 so với lưng thùng (tab Cài đặt chỉnh được)
    if (cfg.cp && t !== 'treo') m.cp = 1;   // chân phủ 2 hồi
    // bo góc trái / phải: thân tủ thụt R, hồi bo R ở đầu đó
    const R = boR(cfg, W), mods = !R ? [m] : (m.w = W - R * (cfg.bo === 'lr' ? 2 : 1), cfg.bo === 'l' ? [{t: 'bo', w: R}, m] : cfg.bo === 'r' ? [m, {t: 'bo', w: R}] : [{t: 'bo', w: R}, m, {t: 'bo', w: R}]);
    return T.normalize({shape: 'I', ceil: t === 'cao' ? H + adj.h : Math.max(2700, E + H + 100), opt: {lot: !!cfg.lot, khe: !!cfg.khe, pano: cfg.hs !== '' && cfg.hs != null && +cfg.hs !== 7, hs: +cfg.hs || 0}, walls: [{len: W, mods}]});
  }
  // khối engine (x dọc, y đứng, z sâu – mặt trước z lớn) -> tấm plugin qua P(x, y, z) = [x, y, z] SketchUp mm. Dùng chung tủ khối bao, tủ góc, bếp từ web.
  function conv(M, pano, P, mk) {   // mk(b): khoá vật liệu web của khối (bếp: lb lf ub uf st bs)
    const syms = M.syms || [], r1 = v => Math.round(v * 10) / 10;
    // mặt cánh huỳnh / pano: các mảnh 1 cánh (khung, lõi, vát, chỉ) gộp 1 cánh nhiều mảnh (1 bộ bản lề, 1 ký hiệu); pano phẳng: tấm 12 + khung nổi 6 (lòng lõm)
    let B = M.filter(b => b.k !== 'wall' && b.n !== 'Bản lề');
    if (pano) {
      const B0 = B;
      B = B.flatMap(b => {
        if (b.cr) return [];   // lõi của pano phẳng = chính tấm cánh
        if (!b.fh) return [b];
        // mặt cánh theo trục F (fh.ax, toạ độ thế giới fh.a), dày theo trục A; phía sau = phía lõi nằm (tường 2 / 3 / đảo quay khác tường 1)
        const F = b.fh.ax === 'z' ? 'z' : 'x', A = F === 'z' ? 'x' : 'z', [a0, a1] = b.fh.a || b.fh.u, [v0, v1] = b.fh.y;
        const core = B0.find(q => q.cr && String(q.m) === String(b.m) && q[F][0] >= b[F][0] - .5 && q[F][1] <= b[F][1] + .5 && q.y[0] >= b.y[0] - .5 && q.y[1] <= b.y[1] + .5 && q[A][0] >= b[A][0] - .5 && q[A][1] <= b[A][1] + .5);
        const hi = !core || Math.abs(core[A][0] - b[A][0]) < .5, [t0, t1] = b[A];   // hi: mặt trước ở phía toạ độ lớn
        const back = hi ? [t0, t1 - 6] : [t0 + 6, t1], fr = hi ? [t1 - 6, t1] : [t0, t0 + 6], r = (fv, yv, av) => ({...b, fh: undefined, [F]: fv, y: yv, [A]: av});
        return [r(b[F], b.y, back), ...[[b[F], [b.y[0], v0]], [b[F], [v1, b.y[1]]], [[b[F][0], a0], [v0, v1]], [[a1, b[F][1]], [v0, v1]]].filter(([f, y]) => f[1] - f[0] > .5 && y[1] - y[0] > .5).map(([f, y]) => r(f, y, fr))];
      });
      for (const q of syms.filter(q => q.box)) {
        const c = (b, a) => (b[a][0] + b[a][1]) / 2, Q = B.filter(b => b.k === 'front' && !b.sub && ['x', 'y', 'z'].every(a => c(b, a) > q.box[a][0] - 1 && c(b, a) < q.box[a][1] + 1));
        if (Q.length < 2) continue;
        const U = a => [Math.min(...Q.map(b => b[a][0])), Math.max(...Q.map(b => b[a][1]))];
        B = B.filter(b => !Q.includes(b)).concat({n: Q[0].n.replace(/ – .*/, ''), k: 'front', x: U('x'), y: U('y'), z: U('z'), sub: Q, m: Q[0].m});
      }
    }
    const cc = q => [(q[0] + q[3]) / 2, (q[1] + q[4]) / 2];
    const box = b => { const a = P(b.x[0], b.y[0], b.z[0]), c = P(b.x[1], b.y[1], b.z[1]); return [0, 1, 2].map(i => Math.min(a[i], c[i])).concat([0, 1, 2].map(i => Math.max(a[i], c[i]))).map(r1); };
    const parts = B.map(b => {
      const loai = guess(b.n), o = {n: b.n, k: b.k, loai, p: box(b), ...(b.m ? {m: b.m} : {})}, mt = mk && mk(b.sub ? b.sub[0] : b);
      if (mt) o.mt = mt;
      if (b.hk && /^Tay nắm$/.test(b.n)) o.hk = b.hk;   // tay nắm / núm -> component (Ruby), hướng theo cánh nó gắn
      if (b.pl) o.pl = b.pl.map(([x, z]) => { const q = P(x, 0, z); return [r1(q[0]), r1(q[1])]; });   // tấm bo: đa giác mặt bằng (SketchUp x, y), đùn theo cao
      // mảnh ghép chéo: cánh quay mặt trục x engine (tường 1) -> pv đa giác (x, z) đùn theo sâu y; cánh tường bên (ax 'z') -> pf tiết diện (y, z) đùn theo x
      const fpo = q => !q.fp ? {} : q.fp.ax === 'z' ? {pf: q.fp.w.map(([u, y]) => { const r = P(0, y, u); return [r1(r[1]), r1(r[2])]; })} : {pv: q.fp.w.map(([x, y]) => { const r = P(x, y, 0); return [r1(r[0]), r1(r[2])]; })};
      if (b.sub) o.sub = b.sub.map(q => ({n: q.n, p: box(q), ...fpo(q), ...(q.glass ? {gl: 1} : {})}));
      if (b.ho && b.u && b.u[0] === b.x[0] && b.u[1] === b.x[1]) o.ho = b.ho.map(L => L.map(([u, v]) => { const q = P(u, 0, v); return [r1(q[0]), r1(q[1])]; }));   // lỗ khoét mặt đá (chậu, bếp) – tường 1
      const thinY = o.p[4] - o.p[1] < o.p[3] - o.p[0];
      if (b.cf && thinY) o.cf = b.cf.filter(c => c.a === 'y').map(c => c.end ? 't' : 'b');   // khe móc: vát 13 × 13 mép trên / dưới ở mặt sau cánh (cánh quay mặt trục y)
      if (b.k === 'front') {
        // ký hiệu của cánh: ô chồng ≥ 80 % cánh theo cả 3 trục (cánh khe móc ngắn hơn ô 20)
        const ov = (q, a) => { const L = b[a][1] - b[a][0]; return L < 1 ? 1 : (Math.min(q.box[a][1], b[a][1]) - Math.max(q.box[a][0], b[a][0])) / L; };
        const sy = syms.find(q => q.box && ['x', 'y', 'z'].every(a => ov(q, a) >= 0.8));
        if (sy && sy.kind === 'swing' && sy.hinges && sy.hinges.length) {
          // chiều mở theo người nhìn mặt cánh: n hướng ra ngoài (cánh -> bản lề ngược lại), phải = (-n) × Z; bản lề phía trái = 'trai'
          const h = box(sy.hinges[0]), dc = cc(o.p), hc = cc(h), t = thinY ? 1 : 0, n = [0, 0];
          n[t] = Math.sign(dc[t] - hc[t]) || (t ? -1 : 1);
          o.mo = (hc[0] - dc[0]) * -n[1] + (hc[1] - dc[1]) * n[0] < 0 ? 'trai' : 'phai';
          o.ra = n;
        } else if (sy && sy.kind === 'pull') o.loai = 'mat_nk';
      }
      return o;
    });
    // hướng mặt (ra ngoài, mặt bằng) cho mọi tấm mặt chưa có: từ tâm thân cùng module ra tâm tấm theo trục mỏng – ký hiệu, bản lề, mô phỏng dùng (tủ góc: tay bên quay mặt trục x)
    for (const o of parts.filter(o => o.k === 'front' && !o.ra)) {
      const key = String(o.m || ''), body = parts.filter(q => q.k === 'body' && String(q.m || '') === key), t = o.p[4] - o.p[1] < o.p[3] - o.p[0] ? 1 : 0, n = [0, 0];
      const bc = body.length ? [0, 1].map(i => body.reduce((s, q) => s + cc(q.p)[i], 0) / body.length) : cc(o.p);
      n[t] = Math.sign(cc(o.p)[t] - bc[t]) || (t ? -1 : 1);
      o.ra = n;
    }
    // tay nắm: hướng ra = hướng ra của tấm mặt gần nhất cùng module (đặt component quay đúng mặt cánh)
    for (const o of parts.filter(o => o.hk)) {
      const c = cc(o.p), F = parts.filter(q => q.k === 'front' && q.ra && String(q.m || '') === String(o.m || ''));
      const f = F.sort((a, b) => Math.hypot(cc(a.p)[0] - c[0], cc(a.p)[1] - c[1]) - Math.hypot(cc(b.p)[0] - c[0], cc(b.p)[1] - c[1]))[0];
      o.ra = f ? f.ra : (o.p[4] - o.p[1] < o.p[3] - o.p[0] ? [0, -1] : [-1, 0]);
    }
    // cánh khe móc: engine tách lớp trước + lớp sau 13 (vát) -> gộp 1 cánh 18 vát mặt sau (1 bộ bản lề, 1 ký hiệu)
    for (const b of parts.filter(q => q.cf)) {
      const i = parts.findIndex(q => q !== b && !q.cf && q.n === b.n && q.k === b.k && [0, 2, 3, 5].every(j => Math.abs(q.p[j] - b.p[j]) < .2) && Math.abs(q.p[4] - b.p[1]) < .2);
      if (i >= 0) { b.p[1] = parts[i].p[1]; b.mo = b.mo || parts[i].mo; parts.splice(i, 1); }
    }
    // chân phủ: hồi 2 mảnh (trên chân + khấu sau chân) -> 1 hồi tiết diện chữ L (pf: đa giác y, z đùn theo x)
    for (const a of parts.filter(q => /^Hồi (trái|phải)$/.test(q.n) && q.p[3] - q.p[0] < q.p[4] - q.p[1])) {
      const i = parts.findIndex(q => q !== a && q.n === a.n && Math.abs(q.p[0] - a.p[0]) < .2 && Math.abs(q.p[3] - a.p[3]) < .2 && Math.abs(q.p[5] - a.p[2]) < .2 && q.p[1] > a.p[1] + .2);
      if (i < 0) continue;
      const b = parts[i];   // mảnh khấu: dưới, nông hơn (mặt trước lùi sau chân)
      a.pf = [[a.p[1], b.p[5]], [b.p[1], b.p[5]], [b.p[1], b.p[2]], [a.p[4], b.p[2]], [a.p[4], a.p[5]], [a.p[1], a.p[5]]];
      a.p[2] = b.p[2]; parts.splice(i, 1);
    }
    return parts;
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
    const G = goc(cfg) ? [0, 0] : tgW(cfg), X0 = x0 + G[0], MX = cfg.goc === 'r';   // góc phải = lật gương góc trái
    const xm = x => MX ? x1 - x : X0 + x;
    const parts = conv(M, s.opt.pano, (x, y, z) => [xm(x), y1 - z, z0 + y - E]);
    // nẹp bù tường: ván mặt 18 bằng mặt cánh từ đỉnh chân tới đỉnh tủ + thanh đỡ sau nẹp bắt vào hồi; chân chạy theo
    const r1 = v => Math.round(v * 10) / 10, ch = parts.find(p => p.loai === 'chan'), zf = cfg.t === 'treo' || !ch ? z0 : ch.p[5];
    for (const [a, b] of [[x0, x0 + G[0]], [x1 - G[1], x1]]) if (b - a > 1) {
      parts.push({n: 'Nẹp bù tường', k: 'cap', loai: guess('Nẹp bù tường'), p: [a, y0, zf, b, y0 + 18, z1].map(r1), ao: 1},
        {n: 'Thanh đỡ nẹp bù', k: 'body', loai: 'giang', p: [a, y0 + 18, zf, b, y0 + 36, z1].map(r1)});
      if (ch) parts.push({n: 'Chân nẹp bù', k: 'plinth', loai: 'chan', p: [a, ch.p[1], ch.p[2], b, ch.p[4], ch.p[5]].map(r1), ao: 1});
    }
    // áo ngoài (phần nhìn thấy, cho vật liệu): chân, trương, nẹp, tấm bo, hồi phía không sát tường, mặt trên tủ thấp / treo, đáy tủ treo
    const T0 = /l/.test(cfg.tg || '') || cfg.goc === 'l', T1 = /r/.test(cfg.tg || '') || cfg.goc === 'r';   // tủ góc: phía tường bên không phải áo ngoài
    for (const p of parts) if (p.k !== 'front' && p.k !== 'acc' && p.k !== 'app' && (p.k === 'cap' || p.k === 'plinth' || ['chan', 'truong', 'nep', 'tay_moc'].includes(p.loai) || /bo$|liền bo/.test(p.n) ||
      p.loai === 'hoi' && (p.p[0] <= X0 + .5 && !T0 || p.p[3] >= x1 - G[1] - .5 && !T1 || goc(cfg) && p.p[1] <= y0 + .5 && p.p[4] - p.p[1] < 40) || p.loai === 'noc' && cfg.t !== 'cao' && p.p[5] >= z1 - .5 || cfg.t === 'treo' && p.loai === 'day' && p.p[2] <= z0 + .5)) p.ao = 1;
    const warns = T.warnings(s);
    if (!goc(cfg) && D > 600) warns.unshift('Tủ sâu ' + D + ' > 600');
    if (!goc(cfg) && D < 350) warns.unshift('Tủ sâu ' + D + ' < 350');
    if (cfg.t === 'thap' && H > 1000) warns.unshift('Tủ thấp cao ' + H + ' > 1000');
    if (goc(cfg)) {
      const F = Math.max(...M.filter(b => b.n === 'Ván che góc').map(b => b.z[1]), gd(cfg) + 18);   // mặt cánh tay sau
      if (gd(cfg) * 2 > Math.min(W, D)) warns.unshift('Tủ góc: tay sâu ' + gd(cfg) + ' – khối nên ≥ ' + gd(cfg) * 2 + ' mỗi chiều');
      return {parts, warns, name: 'Tủ góc ' + (LOAI[cfg.t] || LOAI.cao).toLowerCase(), bao: [[0, 0], [W, 0], [W, F], [F, F], [F, D], [0, D]].map(([x, z]) => [r1(xm(x)), r1(y1 - z)])};
    }
    return {parts, warns, name: LOAI[cfg.t] || LOAI.cao, bao: baoPl(env, cfg, D)};
  }
  // lợi đá ghép vát mòi 45°: kẹp lợi (dưới mép ngoài đá) nâng lên tới mặt đá, đầu trên vát 45° vào trong; tấm đá vát mép dưới phía ngoài (vat) khớp đúng đường vát
  // -> mặt ngoài nhìn thấy 1 dải liền cao đá + lợi, đầu dãy thấy đường chéo. Chỉ kẹp lợi thẳng (tấm hộp) dày = dày đá; lợi cung (bo góc) giữ ghép thẳng
  function loi(parts) {
    const T = (q, i) => q.p[i + 3] - q.p[i];
    for (const l of parts.filter(q => q.n === 'Kẹp lợi' && !q.pl && !q.pf && !q.pv)) {
      const a = T(l, 0) < T(l, 1) ? 0 : 1, t = T(l, a);
      const d = parts.find(q => q.n === 'Đá' && Math.abs(q.p[2] - l.p[5]) < .5 && [0, 1].every(i => q.p[i] <= l.p[i] + .5 && q.p[i + 3] >= l.p[i + 3] - .5));
      if (!d || Math.abs(T(d, 2) - t) > .5) continue;
      const sg = Math.abs(l.p[a + 3] - d.p[a + 3]) < .5 ? 1 : Math.abs(l.p[a] - d.p[a]) < .5 ? -1 : 0;
      if (!sg) continue;
      const o = sg > 0 ? l.p[a + 3] : l.p[a], i = o - sg * t, zb = l.p[2], zt = d.p[5];
      const pts = [[o, zb], [o, zt], [i, zt - t], [i, zb]];
      if (a === 1) l.pf = pts; else l.pv = pts;   // tiết diện (y, z) đùn theo x / (x, z) đùn theo y
      l.p[5] = zt;
      (d.vat ||= []).push([a, sg, t]);   // Ruby dời cạnh đáy phía ngoài vào trong t
    }
  }
  // bếp từ web (/tu-bep, link #p=… hoặc mã): dựng nguyên bếp theo engine tủ bếp (thiết bị, chậu, bếp, MRB, đá, góc…) -> mỗi module 1 nhóm tấm
  function bep(text) {
    const Kc = root.GDKitchen, code = (String(text).match(/[#&?]p=([A-Za-z0-9_-]+)/) || [])[1] || String(text).trim();
    const st = Kc && code ? Kc.decode(code) : null;
    // link thanh địa chỉ của Bản vẽ tủ theo dự án (/ban-ve-tu?du-an=…) không chứa phương án – phải lấy link từ nút "Link gửi khách"
    if (!st) return {err: /ban-ve-tu|du-an=/.test(text) ? 'Link trang Bản vẽ tủ (dự án) không chứa phương án. Trên trang đó bấm nút 🔗 "Link gửi khách" rồi dán link vừa copy vào đây.' : 'Không đọc được link / mã bếp: trên trang Tủ bếp bấm 🔗 "Link gửi khách" (link có #p=…) rồi dán vào đây.'};
    // vật liệu theo web: thùng / cánh dưới – trên (trên trống thì theo dưới), đá (mặt đá, kẹp lợi, ốp đá), ốp gạch / kính theo màu
    const up = b => b.m?.[1] === 'up', mk = b => b.k === 'stone' ? 'st' : b.k === 'splash' ? (st.bs?.k === 1 ? 'st' : 'bs') : /^(body|cap|plinth)$/.test(b.k) && b.m ? (up(b) ? 'ub' : 'lb') : b.k === 'front' && b.m ? (up(b) ? 'uf' : 'lf') : null;
    const nm = k => { const [w, r, i] = k.split(','), x = st.walls[+w]?.[r]?.[+i]; return x && Kc.TYPES[x.t] ? Kc.TYPES[x.t].name : k === 'chung' ? 'Chung (đá, ốp, LED)' : +i < 0 ? 'Đầu dãy / nẹp góc' : 'Module ' + k; };
    return {...pack(st, Kc.model(st), mk, nm), name: 'Bếp ' + (Kc.SHAPES[st.shape] || st.shape), code, warns: Kc.warnings(st).map(w => w.msg || w)};
  }
  // chung bếp / tủ module: vật liệu theo web, tấm SketchUp (mặt trước -Y, gốc = đầu trái tường 1, sàn z 0), gom theo module
  function pack(st, M, mk, nm) {
    const mats = {}, Mt = st.mat || {}, put = (k, v) => { if (v && (v.n || v.h)) mats[k] = {n: v.n || '', h: v.h || ''}; };
    put('lb', Mt.lb); put('lf', Mt.lf); put('ub', Mt.ub || Mt.lb); put('uf', Mt.uf || Mt.lf); put('st', Mt.st); if (st.bs?.k > 1) put('bs', {n: 'Ốp ' + (st.bs.k === 2 ? 'gạch' : 'kính'), h: st.bs.c || (st.bs.k === 2 ? '#f2efe9' : '#d5dfe2')});   // màu mặc định như web
    const parts = conv(M, st.opt.pano, (x, y, z) => [x, -z, y], mk);
    loi(parts);
    const by = new Map();
    for (const p of parts) { const k = p.m ? p.m.join(',') : 'chung'; if (!by.has(k)) by.set(k, []); by.get(k).push(p); delete p.m; }
    const mods = [...by].map(([k, L]) => {
      for (const p of L) if (p.k === 'cap' || p.k === 'plinth' || ['chan', 'truong', 'nep'].includes(p.loai)) p.ao = 1;
      const env = [0, 1, 2].map(i => Math.min(...L.map(p => p.p[i]))).concat([3, 4, 5].map(i => Math.max(...L.map(p => p.p[i]))));
      return {key: k, name: nm(k), env, parts: L};
    });
    return {mods, mats};
  }
  // tủ module của web (tu-mod: trang Bản vẽ tủ / hộp thoại plugin) -> tấm SketchUp, cùng khuôn với bếp
  function mod(code) {
    const st = T.decode(String(code || '').trim());
    if (!st) return {err: 'Không đọc được mã tủ module.'};
    const mk = b => b.k === 'stone' ? 'st' : b.k === 'splash' ? (st.bs?.k === 1 ? 'st' : 'bs') : /^(body|plinth)$/.test(b.k) ? (b.up ? 'ub' : 'lb') : b.k === 'front' || b.k === 'cap' ? (b.up ? 'uf' : 'lf') : null;
    const nm = k => { if (k === 'chung') return 'Chung (đá, ốp)'; const [w, i] = k.split(','), x = w === 'c' ? null : st.walls[+w]?.mods?.[+i]; return w === 'c' ? 'Khối góc' : x && T.TYPES[x.t] ? T.TYPES[x.t].name + ' ' + x.w : 'Module ' + k; };
    const r = pack(st, T.model(st), mk, nm), n = st.walls.reduce((s, w) => s + (w.mods?.length || 0), 0) + (st.corner ? 1 : 0);
    return {...r, name: 'Tủ module (' + n + ')', code, warns: T.warnings(st).map(w => w.msg || w)};
  }
  // khối hộp vẽ trong SketchUp (W × D × H, đáy cách sàn E) -> phương án tủ module 1 tủ đúng cỡ: cfg của bảng GD Khối cũ (nếu có) hoặc tự đoán loại
  function start(W, D, H, E, cfg) {
    const c = cfg && typeof cfg === 'object' ? cfg : {t: H >= 1500 ? 'cao' : E >= 900 ? 'treo' : 'thap'};
    const w = Math.round(W), d = Math.round(D), h = Math.round(H), e = c.t === 'treo' ? Math.round(E) : 0, adj = {d: 0, h: 0};
    let s = st(w, d, h, c, adj, e);
    const ext = a => Math.max(...T.model(s).filter(b => b.k !== 'wall' && b.k !== 'app' && b.k !== 'acc').map(b => b[a][1]));   // như plan(): nắn 1 lần cho khít khối bao
    adj.d = d - ext('z'); adj.h = h - (ext('y') - e);
    if (Math.abs(adj.d) > .5 || Math.abs(adj.h) > .5) s = st(w, d, h, c, adj, e);
    return T.encode(s);
  }
  const api = {plan, bep, mod, start, LOAI};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDKhoi = api;
})(typeof window !== 'undefined' ? window : globalThis);
