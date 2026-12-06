/* Tủ module (/ban-ve-tu loại "Tủ module"): dựng tủ từ module cấu kiện cơ bản – thùng tủ cao (kịch trần), tủ thấp, tủ treo,
   khối góc chữ L, hồi bo góc; trong thùng đặt đợt / chia hồi; cánh mở tự chia (≤ 650 / cánh). Mỗi thành phần (chân, hồi, nóc, đáy,
   hậu, trương, kho, cánh) bật / tắt được. Mô hình 3D là gốc (model), mặt đứng + mặt bằng chiếu từ khối 3D.
   Mục đích: lõi dựng chung để sau này tủ áo / tủ bếp / tủ khác ghép từ cùng bộ module. Nạp sau tu-core.js, tu-3d.js. */
(function (root) {
  const C = root.GDCabinet || (typeof require !== 'undefined' ? require('./tu-core.js') : null);
  const {n, clamp, esc, dim, chainH, chainV, uniq} = C;
  const M0 = C.method, K = M0.panel, BK = 8;   // ván 18, hậu 8
  const KEY = 'gd-tu-module';
  // quy chuẩn module (mm): tủ cao kịch trần – trương 40, chân 80, kho 500 tính từ trương xuống; tủ thấp không trương; tủ treo không chân
  const S = {tr: 40, chan: 80, kho: 500, door: 650, doorH: 2400, dMin: 300, back: 18, board: [1200, 2400], nkH: 200, nkW: 900};   // ngăn kéo: mặt cao 200, rộng > 900 thì cảnh báo
  const TYPES = {
    cao: {name: 'Tủ cao kịch trần', s: 'Tủ cao', w: 1200, d: 600, parts: ['chan', 'hoiL', 'hoiR', 'noc', 'day', 'hau', 'tr', 'kho', 'canh']},
    thap: {name: 'Tủ thấp', s: 'Tủ thấp', w: 1200, d: 400, h: 850, parts: ['chan', 'hoiL', 'hoiR', 'noc', 'day', 'hau', 'canh']},
    treo: {name: 'Tủ treo (kệ tivi / bàn treo)', s: 'Tủ treo', w: 1200, d: 350, h: 300, e: 250, parts: ['hoiL', 'hoiR', 'noc', 'day', 'hau', 'canh']},
    bo: {name: 'Hồi bo góc (R = rộng, theo tủ kề)', s: 'Bo góc', w: 300, parts: ['day', 'noc', 'hau']},
  };
  const PART = {chan: 'Chân', hoiL: 'Hồi trái', hoiR: 'Hồi phải', noc: 'Nóc / mặt trên', day: 'Đáy', hau: 'Hậu', tr: 'Trương', kho: 'Kho 500', canh: 'Cánh'};
  const KINDS = ['cao', 'thap', 'treo'];
  // module lắp trong thùng: đợt (cao tự đặt), chia hồi (cách trái), chia đợt đều (at = số đợt / khoang), ngăn kéo (at = số ngăn, h = cao mặt mỗi ngăn, xếp từ đáy lên)
  const INS = {dot: 'Đợt cao', chia: 'Chia hồi cách trái', cdot: 'Chia đều số đợt', nk: 'Số ngăn kéo'};
  const WN = i => 'Tường ' + (i + 1);

  // ---------- phương án ----------
  const mod = (t, o = {}) => ({t, w: TYPES[t].w, ...(TYPES[t].d ? {d: TYPES[t].d} : {}), ...(TYPES[t].h ? {h: TYPES[t].h} : {}), ...(TYPES[t].e != null ? {e: TYPES[t].e} : {}), off: [], ins: [], ...o});
  const sample = () => ({shape: 'L', ceil: M0.ceil, corner: {k: 'cao', a: 1000, b: 1000, d: 600, off: [], ins: []},
    walls: [{len: 4200, mods: [mod('cao'), mod('thap', {w: 1000}), mod('bo', {w: 300})]}, {len: 3000, mods: [mod('bo', {w: 300}), mod('treo', {w: 1500})]}]});
  const normMod = (x, wall) => {
    const t = TYPES[x?.t] ? x.t : 'cao', T = TYPES[t], o = {t, w: clamp(x.w ?? T.w, t === 'bo' ? 50 : 150, 3000), off: (Array.isArray(x.off) ? x.off : []).filter(p => PART[p]), ins: []};
    if (t !== 'bo') { o.d = clamp(x.d ?? T.d, 150, 1200); if (T.h) o.h = clamp(x.h ?? T.h, 100, 2600); if (T.e != null) o.e = clamp(x.e ?? T.e, 0, 2400); }
    o.ins = (Array.isArray(x.ins) ? x.ins : []).slice(0, 40).filter(i => i && INS[i.t]).map(i => i.t === 'nk' ? {t: 'nk', at: clamp(i.at, 1, 8), h: clamp(i.h ?? S.nkH, 100, 600)} : i.t === 'cdot' ? {t: 'cdot', at: clamp(i.at, 1, 12)} : {t: i.t, at: clamp(i.at, 0, 3000)});
    if (x.dn) o.dn = clamp(x.dn, 1, 8);
    return o;
  };
  function normalize(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const walls = [0, 1].map(i => { const w = s.walls?.[i] || {}; return {len: clamp(w.len ?? [4200, 3000][i], 300, 12000), mods: (Array.isArray(w.mods) ? w.mods : []).slice(0, 30).map(normMod)}; });
    const c = s.corner && typeof s.corner === 'object' ? s.corner : null;
    return {shape: s.shape === 'I' ? 'I' : 'L', ceil: clamp(s.ceil ?? M0.ceil, M0.ceilMin, M0.ceilMax), walls,
      corner: c ? {k: KINDS.includes(c.k) ? c.k : 'cao', a: clamp(c.a ?? 1000, 400, 2000), b: clamp(c.b ?? 1000, 400, 2000), d: clamp(c.d ?? 600, 250, 900), off: (Array.isArray(c.off) ? c.off : []).filter(p => PART[p]), ins: []} : null,
      mat: {b: C.normMat1(s.mat?.b), f: C.normMat1(s.mat?.f)}, opt: {gap: [0, 2, 3].includes(+s.opt?.gap) ? +s.opt.gap : 0, tn: [0, 1, 2].includes(+s.opt?.tn) ? +s.opt.tn : 0},
      // mặt cắt: dọc {k: 'd', w tường, u vị trí dọc tường, f hướng nhìn ±1} · ngang (= mặt bằng cắt) {k: 'n', y cao}
      cuts: (Array.isArray(s.cuts) ? s.cuts : []).slice(0, 8).filter(c => c && (c.k === 'd' || c.k === 'n')).map(c => c.k === 'd' ? {k: 'd', w: c.w === 1 ? 1 : 0, u: clamp(c.u, 0, 12000), f: c.f === -1 ? -1 : 1} : {k: 'n', y: clamp(c.y, 1, 4000)})};
  }
  const encode = st => btoa(unescape(encodeURIComponent(JSON.stringify(st)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const decode = code => { try { return normalize(JSON.parse(decodeURIComponent(escape(atob(String(code).replace(/-/g, '+').replace(/_/g, '/')))))); } catch { return null; } };
  const act = st => st.shape === 'L' ? [0, 1] : [0];
  const corner = st => st.shape === 'L' ? st.corner : null;
  const on = (m, p) => TYPES[m.t].parts.includes(p) && !m.off.includes(p);
  // tủ kề quyết định loại / sâu / cao của hồi bo góc
  const host = (mods, i) => { for (const j of [i - 1, i + 1, i - 2, i + 2]) if (mods[j] && mods[j].t !== 'bo') return mods[j]; return mod('thap'); };
  // hình học tủ (cao độ): y0 đáy cả khối (sàn / đáy tủ treo), yb mặt dưới đáy thùng, top đỉnh thùng, kho mặt dưới đợt kho
  function lv(st, m) {
    const k = m.t, y0 = k === 'treo' ? m.e : 0, top = k === 'cao' ? st.ceil - (on(m, 'tr') ? S.tr : 0) : y0 + m.h;
    const yb = y0 + (k !== 'treo' && on(m, 'chan') ? S.chan : 0), kho = k === 'cao' && on(m, 'kho') ? top - S.kho : null;
    return {y0, yb, top, kho};
  }
  // đầu dãy mỗi tường: tường 1 bắt đầu sau khối góc; tường 2 (chạy từ ngoài vào góc) dừng trước khối góc / trước sâu dãy tường 1
  const start = (st, wi) => wi === 0 && corner(st) ? corner(st).a : 0;
  const limit = (st, wi) => wi === 1 ? st.walls[1].len - (corner(st) ? corner(st).b : (st.walls[0].mods.find(m => m.t !== 'bo')?.d || 600) + K) : st.walls[0].len;
  const xs = (st, wi) => { let x = start(st, wi); return st.walls[wi].mods.map(m => { const a = x; x += m.w; return a; }); };
  // khung tường: điểm (u dọc tường nhìn từ trong phòng, v sâu từ tường) -> mặt bằng (x, z). Tường 2 = tường trái, u = 0 ở đầu ngoài
  const frame = (st, wi) => wi === 1 ? {o: [0, st.walls[1].len], a: [0, -1], d: [1, 0]} : {o: [0, 0], a: [1, 0], d: [0, 1]};
  const at = (f, u, v) => [f.o[0] + f.a[0] * u + f.d[0] * v, f.o[1] + f.a[1] * u + f.d[1] * v];

  // ---------- mô hình 3D ----------
  // khối: x, y, z (mm) · k body / front / cap / plinth / wall · n tên · m [tường, thứ tự] hoặc ['c'] (khối góc) · pl đa giác mặt bằng
  function model(st) {
    const out = [];
    const put = (f, u0, u1, v0, v1, y0, y1, k, nm, m, extra) => {
      if (u1 - u0 < .5 || v1 - v0 < .5 || y1 - y0 < .5) return;
      const p = at(f, u0, v0), q = at(f, u1, v1);
      out.push({x: [Math.min(p[0], q[0]), Math.max(p[0], q[0])], y: [y0, y1], z: [Math.min(p[1], q[1]), Math.max(p[1], q[1])], k, n: nm, m, ...extra});
    };
    const poly = (f, P, y0, y1, k, nm, m) => { const W = P.map(([u, v]) => at(f, u, v)); out.push({x: [Math.min(...W.map(p => p[0])), Math.max(...W.map(p => p[0]))], y: [y0, y1], z: [Math.min(...W.map(p => p[1])), Math.max(...W.map(p => p[1]))], k, n: nm, m, pl: W}); };
    // tường minh hoạ
    for (const wi of act(st)) { const f = frame(st, wi), L = st.walls[wi].len; put(f, wi === 0 && corner(st) ? -100 : 0, L, -100, 0, 0, st.ceil, 'wall', 'Tường', null); }
    // cánh mở: chia đều ≤ 650 / cánh, khe 2; bản lề xen kẽ (cánh lẻ trái, chẵn phải) – kí hiệu mở ở mặt đứng
    // khe hở cánh (0 / 2 / 3), tay nắm (thanh / sò / núm), bản lề theo cao cánh (≤ 900: 2, ≤ 1600: 3, ≤ 2000: 4, cao hơn: 5) – như tủ bếp
    const G = (st.opt?.gap || 0) / 2, TN = st.opt?.tn || 0;
    const handle = (f, u, y, v, m, hor) => { const [a, b] = TN === 2 ? [30, 30] : TN === 1 ? [hor ? 100 : 40, hor ? 40 : 100] : [hor ? 160 : 20, hor ? 20 : 160]; put(f, u - a / 2, u + a / 2, v, v + 25, y - b / 2, y + b / 2, 'app', 'Tay nắm', m); };
    const doors = (f, u0, u1, y0, y1, v, m, dn) => {
      const w = u1 - u0, k = dn || Math.max(1, Math.ceil(w / S.door)), dw = w / k, h = y1 - y0, nh = h <= 900 ? 2 : h <= 1600 ? 3 : h <= 2000 ? 4 : 5;
      const yh = y0 < 1000 && y1 > 1500 ? 1000 : y0 >= 1400 ? y0 + 120 : y1 - 120;   // tay nắm: cánh cao ngang tầm tay 1000, cánh trên cao để dưới, cánh thấp để trên
      for (let i = 0; i < k; i++) { const a = u0 + i * dw + G, b = u0 + (i + 1) * dw - G, hl = k === 1 ? 'l' : i < k / 2 ? 'l' : 'r';
        put(f, a, b, v, v + K, y0 + G, y1 - G, 'front', 'Cánh', m, {hl});
        for (let j = 0; j < nh; j++) { const yc = y0 + 100 + (h - 200) * j / (nh - 1), uc = hl === 'l' ? a + 40 : b - 40; put(f, uc - 17.5, uc + 17.5, v - 12, v, yc - 17.5, yc + 17.5, 'acc', 'Bản lề', m); }
        handle(f, hl === 'l' ? b - 50 : a + 50, yh, v + K, m, false); }
    };
    // thùng chữ nhật (tủ cao / thấp / treo) tại u0..u1 trên tường f
    // nb: {l, r} bên trái / phải có tủ cao kề (hồi không lộ). Tủ cao = 2 module chồng: thùng dưới (sàn -> Kz) + tủ kho (Kz -> top), mỗi tấm ≤ khổ ván 1200 × 2400;
    // hồi lộ (không có tủ cao kề) của tủ cao băng lên trần
    function box(f, m, u0, u1, id, cut, nb = {}) {
      const L = lv(st, m), d = m.d, hl = on(m, 'hoiL'), hr = on(m, 'hoiR'), cover = m.t !== 'cao' && on(m, 'noc');   // tủ thấp / treo: mặt trên phủ hồi
      const ua = u0 + (hl ? K : 0), ub = u1 - (hr ? K : 0), vb = on(m, 'hau') ? BK : 0, yh = cover ? L.top - K : L.top;
      const tall = m.t === 'cao', Kz = tall ? L.kho : null, yH = m.t === 'treo' ? L.y0 : 0, dF = d + (on(m, 'canh') ? K : 0);   // dF: mặt trước cánh
      const hoi = (a, b, nm, exp) => { if (Kz != null) { put(f, a, b, 0, d, yH, Kz, 'body', nm, id); put(f, a, b, 0, d, Kz, exp ? st.ceil : L.top, 'body', nm + ' kho', id); } else put(f, a, b, 0, d, yH, tall && exp ? st.ceil : yh, 'body', nm, id); };
      if (hl) hoi(u0, u0 + K, 'Hồi trái', !nb.l);
      if (hr) hoi(u1 - K, u1, 'Hồi phải', !nb.r);
      if (on(m, 'day')) put(f, ua, ub, vb, d, L.yb, L.yb + K, 'body', 'Đáy', id);
      if (on(m, 'noc') && !cut?.noc) { if (cover) put(f, u0, u1, 0, dF, L.top - K, L.top, 'body', 'Mặt trên', id); else put(f, ua, ub, vb, d, L.top - K, L.top, 'body', 'Nóc', id); }
      if (Kz != null) { put(f, ua, ub, vb, d, Kz - K, Kz, 'body', 'Nóc thùng dưới', id); put(f, ua, ub, vb, d, Kz, Kz + K, 'body', 'Đáy kho', id); if (vb) { put(f, ua, ub, 0, BK, L.yb, Kz, 'body', 'Hậu', id); put(f, ua, ub, 0, BK, Kz, L.top, 'body', 'Hậu kho', id); } }
      else if (vb) put(f, ua, ub, 0, BK, L.yb, yh, 'body', 'Hậu', id);
      if (m.t !== 'treo' && on(m, 'chan')) put(f, ua, ub, d - S.back - K, d - S.back, 0, L.yb, 'body', 'Chân', id);   // chân cùng vật liệu thùng, thụt 18
      if (tall && on(m, 'tr')) { put(f, u0, u1, d, d + K, L.top, st.ceil, 'cap', 'Trương', id); put(f, ua, ub, d - 100, d, L.top, L.top + K, 'body', 'Thanh liên kết trương', id); }   // thanh nằm trên nóc bắt vít trương
      // chia hồi: tấm đứng từ đáy tới nóc (hoặc nóc thùng dưới); đợt: cả lòng giữa 2 hồi / chia kề nhau, lùi 20 sau mặt trước
      const y1 = Kz != null ? Kz - K : L.top - K, yF = m.t === 'treo' ? L.y0 : L.yb;   // yF: mép dưới mặt cánh / mặt ngăn kéo
      // ngăn kéo: xếp từ đáy lên, mặt phủ cả rộng tủ; thùng gỗ (hồi, đầu, hậu, đáy 9) trên ray bi 13 mỗi bên; trên cùng 1 đợt cố định ngăn với khoang cánh
      const nk = m.ins.find(i => i.t === 'nk'), nkN = nk ? nk.at : 0, yz = nk ? Math.min(yF + nkN * nk.h, y1) : yF;
      if (nk) {
        const hh = (yz - yF) / nkN, a2 = ua + 13, b2 = ub - 13, RL = Math.max(250, Math.floor((d - vb - 40) / 50) * 50), v1 = d - 2, v0 = v1 - RL;
        for (let i = 0; i < nkN; i++) {
          const z0 = Math.max(yF + i * hh, L.yb + K) + 20, z1 = yF + (i + 1) * hh - 50;
          put(f, u0 + G, u1 - G, d, d + K, yF + i * hh + G, yF + (i + 1) * hh - G, 'front', 'Mặt ngăn kéo', id); handle(f, (u0 + u1) / 2, yF + (i + 1) * hh - 60, d + K, id, true);
          if (z1 - z0 < 60) continue;
          put(f, ua, a2, v0, v1, z0 + 30, z0 + 45, 'acc', 'Ray bi', id); put(f, b2, ub, v0, v1, z0 + 30, z0 + 45, 'acc', 'Ray bi', id);
          put(f, a2, a2 + K, v0, v1, z0, z1, 'body', 'Hồi ngăn kéo', id); put(f, b2 - K, b2, v0, v1, z0, z1, 'body', 'Hồi ngăn kéo', id);
          put(f, a2 + K, b2 - K, v1 - K, v1, z0, z1, 'body', 'Đầu ngăn kéo', id); put(f, a2 + K, b2 - K, v0, v0 + K, z0 + 19, z1, 'body', 'Hậu ngăn kéo', id);
          put(f, a2 + K, b2 - K, v0, v1 - K, z0 + 10, z0 + 19, 'body', 'Đáy ngăn kéo', id);
        }
        if (yz < y1 - K) put(f, ua, ub, vb, d, yz - K, yz, 'body', 'Đợt trên ngăn kéo', id);
      }
      const yA = nk ? yz : L.yb + K;
      const cs = m.ins.filter(i => i.t === 'chia').map(i => u0 + i.at).filter(u => u > ua + K && u < ub - K).sort((a, b) => a - b);
      cs.forEach(u => put(f, u - K / 2, u + K / 2, vb, d, yA, y1, 'body', 'Chia hồi', id));
      const edges = [ua, ...cs.flatMap(u => [u - K / 2, u + K / 2]), ub];
      for (const i of m.ins.filter(i => i.t === 'dot')) {
        const y = L.yb + i.at; if (y <= yA || y + K >= y1) continue;
        const u = u0 + (i.u ?? (ua + ub) / 2 - u0), c = cs.filter(x => x < u).length;
        put(f, edges[2 * c], edges[2 * c + 1], vb, d - 20, y, y + K, 'body', 'Đợt', id);
      }
      // chia đợt đều: n đợt cách đều trong từng khoang (giữa đáy / đợt trên ngăn kéo và nóc / đợt kho)
      const cd = m.ins.find(i => i.t === 'cdot');
      if (cd) for (let k = 1; k <= cd.at; k++) { const y = Math.round(yA + (y1 - yA) * k / (cd.at + 1) - K / 2); for (let c = 0; c < edges.length / 2; c++) put(f, edges[2 * c], edges[2 * c + 1], vb, d - 20, y, y + K, 'body', 'Đợt', id); }
      if (on(m, 'canh')) {
        const top = cover ? L.top - K : L.top;
        const dz = nk ? yz : yF;   // cánh phía trên ngăn kéo
        if (L.kho != null) { if (L.kho - dz > 100) doors(f, u0, u1, dz, L.kho, d, id, m.dn); doors(f, u0, u1, L.kho, top, d, id, m.dn); } else if (top - dz > 100) doors(f, u0, u1, dz, top, d, id, m.dn);
      }
    }
    // hồi bo góc đầu dãy: R = rộng (≤ sâu tủ kề), cung ở góc ngoài phía trước; mặt trên tủ thấp / treo liền với tủ kề
    const arc = (cx, cv, r, a0, a1, sg) => Array.from({length: 13}, (_, i) => { const t = a0 + (a1 - a0) * i / 12; return [cx + sg * r * Math.sin(t), cv + r * Math.cos(t)]; });
    function bo(f, mods, i, x, id) {
      const b = mods[i], h = host(mods, i), d = h.d + (on(h, 'canh') ? K : 0), R = Math.min(b.w, d), L = lv(st, h), right = i > 0 && mods[i - 1]?.t !== 'bo' || i === mods.length - 1 && i > 0, sg = right ? 1 : -1;
      const e = right ? x : x + b.w, o = right ? x + b.w : x;   // e: mép giáp tủ kề, o: mép ngoài
      const cx = e + sg * (b.w - R);   // tâm cung (u), cung bán kính R tâm (cx, d - R)
      const cover = h.t !== 'cao', y0 = h.t === 'treo' ? L.y0 : 0, yh = cover && on(h, 'noc') ? L.top - K : L.top, yb = L.yb;
      const outer = [[e, d], ...(b.w > R ? [[cx, d]] : []), ...arc(cx, d - R, R, 0, Math.PI / 2, sg).slice(1), [o, 0]];
      const inner = [[o - sg * K, 0], ...arc(cx, d - R, R - K, Math.PI / 2, 0, sg), ...(b.w > R ? [[e, d - K]] : [[e, d - K]])];
      if (h.t === 'cao') { const Kz = L.kho ?? L.top; poly(f, outer.concat(inner), y0, Kz, 'body', 'Hồi bo', id); poly(f, outer.concat(inner), Kz, st.ceil, 'body', 'Hồi bo kho', id); }   // bo tủ cao: lên trần, tách 2 tấm theo khổ ván
      else poly(f, outer.concat(inner), y0, yh, 'body', 'Hồi bo', id);
      const vb = on(b, 'hau') ? BK : 0;
      const plate = (v0) => [[e, v0], [o - sg * K, v0], ...arc(cx, d - R, R - K, Math.PI / 2, 0, sg).slice(1), [e, d - K]];
      if (on(b, 'day')) poly(f, plate(vb), yb, yb + K, 'body', 'Đáy bo', id);
      if (vb) put(f, Math.min(e, o - sg * K), Math.max(e, o - sg * K), 0, BK, yb, yh, 'body', 'Hậu bo', id);
      // đợt hở chia đều ~350
      const n3 = Math.max(0, Math.round((yh - yb - K) / 350) - 1);
      for (let k = 1; k <= n3; k++) { const y = yb + (yh - yb) * k / (n3 + 1); poly(f, plate(vb), y, y + K, 'body', 'Đợt bo', id); }
      if (on(b, 'noc')) {
        if (cover) { const hi = mods.indexOf(h), hx = xs(st, mods === st.walls[0].mods ? 0 : 1)[hi], far = right ? hx : hx + h.w;   // mặt trên liền: phủ cả tủ kề + phần bo
          poly(f, [[far, 0], [o, 0], ...arc(cx, d - R, R, Math.PI / 2, 0, sg).slice(1), ...(b.w > R ? [[cx, d]] : []), [far, d]], L.top - K, L.top, 'body', 'Mặt trên liền bo', [id[0], hi]); }
        else poly(f, plate(vb), L.top - K, L.top, 'body', 'Nóc bo', id);
      }
    }
    for (const wi of act(st)) {
      const f = frame(st, wi), mods = st.walls[wi].mods, X = xs(st, wi);
      // tủ thấp / treo có bo kề: mặt trên vẽ liền ở bo (bỏ mặt trên riêng)
      const c0 = corner(st), tl = x => !!x && (x.t === 'cao' || x.t === 'bo');
      mods.forEach((m, i) => { if (m.t === 'bo') return; const cut = {noc: m.t !== 'cao' && [i - 1, i + 1].some(j => mods[j]?.t === 'bo' && on(mods[j], 'noc') && host(mods, j) === m)};
        const nb = {l: tl(mods[i - 1]) || (i === 0 && wi === 0 && c0?.k === 'cao'), r: tl(mods[i + 1]) || (i === mods.length - 1 && wi === 1 && (c0 ? c0.k === 'cao' : st.walls[0].mods[0]?.t === 'cao'))};
        box(f, m, X[i], X[i] + m.w, [wi, i], cut, nb); });
      mods.forEach((m, i) => { if (m.t === 'bo') bo(f, mods, i, X[i], [wi, i]); });
    }
    const c = corner(st);
    if (c) {
      // khối góc chữ L: chân / đáy / nóc / đợt kho hình L; hậu 2 tường; hồi 2 đầu; cánh mỗi nhánh từ mặt trước nhánh kia + nẹp góc 18
      const m = {...c, t: c.k, w: 0, h: c.k === 'thap' ? 850 : 300, e: 250, ins: []}, L = lv(st, m), d = c.d, id = ['c'], a = c.a, b = c.b, W1 = st.walls[1].len;
      const f0 = frame(st, 0), vb = on(m, 'hau') ? BK : 0, cover = m.t !== 'cao' && on(m, 'noc'), yh = cover ? L.top - K : L.top;
      const Lp = (o, e) => [[o, o], [a - e, o], [a - e, d], [d, d], [d, b - e], [o, b - e]];   // L trên mặt bằng (x, z) – tường 1 dọc x, tường 2 dọc z
      const pl = (P, y0, y1, nm, k = 'body') => out.push({x: [Math.min(...P.map(p => p[0])), Math.max(...P.map(p => p[0]))], y: [y0, y1], z: [Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[1]))], k, n: nm, m: id, pl: P, w2: 1});
      const R = (x0, x1, z0, z1, y0, y1, k, nm) => { if (x1 - x0 > .5 && z1 - z0 > .5 && y1 - y0 > .5) out.push({x: [x0, x1], y: [y0, y1], z: [z0, z1], k, n: nm, m: id}); };
      const eL = on(m, 'hoiL') ? K : 0, eR = on(m, 'hoiR') ? K : 0;   // hồi trái = đầu nhánh tường 2, hồi phải = đầu nhánh tường 1
      const Kz = m.t === 'cao' ? L.kho : null, yH = m.t === 'treo' ? L.y0 : 0, w0 = st.walls[0].mods[0], w1 = st.walls[1].mods.at(-1), tl = x => !!x && (x.t === 'cao' || x.t === 'bo');
      const hoi = (x0, x1, z0, z1, nm, exp) => { if (Kz != null) { R(x0, x1, z0, z1, yH, Kz, 'body', nm); R(x0, x1, z0, z1, Kz, exp ? st.ceil : L.top, 'body', nm + ' kho'); } else R(x0, x1, z0, z1, yH, m.t === 'cao' && exp ? st.ceil : yh, 'body', nm); };
      if (eR) hoi(a - K, a, 0, d, 'Hồi phải', !tl(w0));
      if (eL) hoi(0, d, b - K, b, 'Hồi trái', !tl(w1));
      const ins = (e1, e2) => [[vb, vb], [a - e2, vb], [a - e2, d], [d, d], [d, b - e1], [vb, b - e1]];
      if (on(m, 'day')) pl(ins(eL, eR), L.yb, L.yb + K, 'Đáy góc');
      if (on(m, 'noc')) pl(cover ? Lp(0, 0) : ins(eL, eR), L.top - K, L.top, cover ? 'Mặt trên góc' : 'Nóc góc');
      if (Kz != null) { pl(ins(eL, eR), Kz - K, Kz, 'Nóc thùng dưới góc'); pl(ins(eL, eR), Kz, Kz + K, 'Đáy kho góc'); }
      if (vb) for (const [y0, y1, nm] of Kz != null ? [[L.yb, Kz, 'Hậu góc'], [Kz, L.top, 'Hậu kho góc']] : [[L.yb, yh, 'Hậu góc']]) { R(0, a - eR, 0, BK, y0, y1, 'body', nm); R(0, BK, BK, b - eL, y0, y1, 'body', nm); }
      if (m.t !== 'treo' && on(m, 'chan')) { const s = d - S.back; R(s - K, a - eR, s - K, s, 0, L.yb, 'body', 'Chân'); R(s - K, s, s, b - eL, 0, L.yb, 'body', 'Chân'); }
      if (m.t === 'cao' && on(m, 'tr')) { R(d, a, d, d + K, L.top, st.ceil, 'cap', 'Trương'); R(d, d + K, d + K, b, L.top, st.ceil, 'cap', 'Trương'); R(d - 100, a - eR, d - 100, d, L.top, L.top + K, 'body', 'Thanh liên kết trương'); R(d - 100, d, d, b - eL, L.top, L.top + K, 'body', 'Thanh liên kết trương'); }
      if (on(m, 'canh')) {
        const rows = L.kho != null ? [[L.yb, L.kho], [L.kho, yh]] : [[m.t === 'treo' ? L.y0 : L.yb, yh]];
        const f1 = {o: [d, W1], a: [0, -1], d: [1, 0]};   // nhánh tường 2: mặt cánh ở x = d
        for (const [y0, y1] of rows) {
          doors(f0, d + K, a, y0, y1, d, id); doors(f1, W1 - b, W1 - d - K, y0, y1, 0, id);
          R(d, d + K, d, d + K, y0 + 1, y1 - 1, 'front', 'Nẹp góc');
        }
      }
    }
    return out;
  }

  // ---------- cảnh báo ----------
  function warnings(st) {
    const w = [];
    // khổ ván 1200 × 2400: tấm phẳng nào vượt (cạnh dài > 2400 hoặc cạnh ngắn > 1200) thì cảnh báo
    const lab = m => m?.[0] === 'c' ? 'Khối góc' : m ? WN(m[0]) + ' #' + (m[1] + 1) : '';
    for (const b of model(st)) { if (!/^(body|front|cap)$/.test(b.k)) continue; const s = [b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]].sort((p, q) => p - q);
      if (s[2] > S.board[1] + .5 || s[1] > S.board[0] + .5) { const t = lab(b.m) + ' ' + b.n + ' ' + Math.round(s[2]) + ' × ' + Math.round(s[1]) + ' vượt khổ ván ' + S.board.join(' × '); if (!w.includes(t)) w.push(t); } }
    for (const wi of act(st)) {
      const mods = st.walls[wi].mods, used = mods.reduce((s, m) => s + m.w, 0), lim = limit(st, wi) - start(st, wi);
      if (used > lim) w.push(WN(wi) + ': các module dài ' + used + ' > chỗ trống ' + lim + ' mm (thừa ' + (used - lim) + ')');
      mods.forEach((m, i) => {
        const nm = WN(wi) + ' #' + (i + 1) + ' ' + TYPES[m.t].s;
        if (m.t === 'bo') { const h = host(mods, i); if (m.w > h.d) w.push(nm + ': R ' + m.w + ' > sâu tủ kề ' + h.d + ' – bo lấy R = ' + h.d); if (i > 0 && i < mods.length - 1) w.push(nm + ': hồi bo góc nên ở đầu dãy'); return; }
        if (m.d < S.dMin) w.push(nm + ': sâu ' + m.d + ' < ' + S.dMin + ' mm – thùng quá nông');
        const nk = m.ins.find(i => i.t === 'nk');
        if (nk && m.w > S.nkW) w.push(nm + ': ngăn kéo rộng ' + m.w + ' > ' + S.nkW + ' – nên chia hồi / tách tủ');
        if (nk) { const L = lv(st, m), y0 = m.t === 'treo' ? L.y0 : L.yb, y1 = L.kho ?? L.top - K; if (y0 + nk.at * nk.h > y1) w.push(nm + ': ' + nk.at + ' ngăn kéo × ' + nk.h + ' cao hơn lòng tủ ' + Math.round(y1 - y0)); }
        const L = lv(st, m), body = (L.kho ?? L.top) - L.yb;
        if (on(m, 'canh') && body > S.doorH) w.push(nm + ': cánh cao ' + body + ' > ' + S.doorH + ' dễ cong vênh – bật Kho 500 hoặc chia cánh');
        if (m.t === 'treo' && L.top > st.ceil) w.push(nm + ': đỉnh tủ treo ' + L.top + ' vượt trần ' + st.ceil);
        if (m.dn && m.w / m.dn > S.door) w.push(nm + ': cánh rộng ' + Math.round(m.w / m.dn) + ' > ' + S.door + ' mm');
      });
    }
    const c = corner(st);
    if (c && c.d < S.dMin) w.push('Khối góc: sâu ' + c.d + ' < ' + S.dMin + ' mm');
    return w;
  }

  // ---------- 2D: mọi bản vẽ trích từ khối 3D qua lõi C.view (mặt đứng = chiếu, mặt cắt dọc = cắt đứng, mặt bằng / mặt cắt ngang = cắt bằng) ----------
  const V = C.view;
  const CLS = b => b.n === 'Tay nắm' ? 'kb-knob' : b.k === 'front' ? 'kb-door' : b.k === 'cap' ? 'kb-cap' : b.k === 'plinth' ? 'kb-plinth' : 'kb-panel';
  const toUV = (f, x, z) => { const px = x - f.o[0], pz = z - f.o[1]; return [f.a[0] * px + f.a[1] * pz, f.d[0] * px + f.d[1] * pz]; };
  const mKey = m => m ? String(m) : '';
  const LB = i => String.fromCharCode(65 + i);
  // module của khoá m ('0,2' | 'c') -> hình học để lấy cao độ
  const modOf = (st, k) => k === 'c' ? corner(st) && {...corner(st), t: corner(st).k} : st.walls[+k.split(',')[0]]?.mods[+k.split(',')[1]];
  const levels = (st, ms) => uniq([0, st.ceil, ...ms.filter(m => m && m.t !== 'bo').flatMap(m => { const L = lv(st, m); return [L.y0, L.yb, L.top, ...(L.kho != null ? [L.kho] : [])]; })]);
  // camera mặt đứng tường wi: đứng trong phòng (cách tường 5 m) nhìn vào tường; trục ngang = dọc tường
  const camE = (st, wi) => { const f = frame(st, wi); return {o: at(f, 0, 5000), a: f.a, d: [-f.d[0], -f.d[1]]}; };
  // camera mặt cắt dọc: mặt phẳng vuông góc tường tại u, nhìn theo chiều dọc tường (f = 1 nhìn về phía u tăng); tường luôn ở mép hình
  const camD = (st, c) => { const f = frame(st, c.w), s = c.f; return {o: at(f, c.u, 0), a: s === 1 ? f.d : [-f.d[0], -f.d[1]], d: [f.a[0] * s, f.a[1] * s]}; };
  function elev(st, wi, M, sel, o2 = {}) {
    const W = st.walls[wi].len, Hc = st.ceil, Y = y => Hc - y, o = [];
    o.push('<rect x="0" y="0" width="' + W + '" height="' + Hc + '" class="kb-wall"/>');
    const items = V.viewV(M.filter(b => b.k !== 'wall' && b.n !== 'Bản lề' && (b.m?.[0] === wi || b.m?.[0] === 'c')), camE(st, wi)).filter(q => q.t[0] < 4999 && q.t[1] > 3700 && q.u[1] > -1 && q.u[0] < W + 1);
    const groups = new Map();
    for (const q of items) { const k = mKey(q.b.m); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q); }
    for (const [k, list] of groups) {
      o.push('<g class="kb-m' + (sel && mKey(sel) === k ? ' is-sel' : '') + '" data-mod="' + k + '">' + list.map(q => V.shapeV(q, Y, CLS(q.b))).join(''));
      if (o2.hl) for (const b of M.filter(b => b.n === 'Bản lề' && mKey(b.m) === k)) { const p = toUV(frame(st, wi), (b.x[0] + b.x[1]) / 2, (b.z[0] + b.z[1]) / 2); if (p[0] > 0 && p[0] < W && p[1] < 1300) o.push('<circle cx="' + n(p[0]) + '" cy="' + n(Y((b.y[0] + b.y[1]) / 2)) + '" r="17.5" class="kb-hinge"/>'); }
      // kí hiệu: ngăn kéo chéo; cánh mở nét đứt từ 2 góc phía tay nắm về giữa cạnh bản lề
      for (const {b, u} of list.filter(q => q.b.n === 'Mặt ngăn kéo')) o.push('<path class="kb-sym" d="M' + n(u[0]) + ' ' + n(Y(b.y[0])) + 'L' + n(u[1]) + ' ' + n(Y(b.y[1])) + 'M' + n(u[0]) + ' ' + n(Y(b.y[1])) + 'L' + n(u[1]) + ' ' + n(Y(b.y[0])) + '"/>');
      for (const {b, u} of list.filter(q => q.b.n === 'Cánh')) { const h = b.hl === 'r' ? u[1] : u[0], g = b.hl === 'r' ? u[0] : u[1], ym = (b.y[0] + b.y[1]) / 2;
        o.push('<path class="kb-sym" d="M' + n(g) + ' ' + n(Y(b.y[0])) + 'L' + n(h) + ' ' + n(Y(ym)) + 'L' + n(g) + ' ' + n(Y(b.y[1])) + '"/>'); }
      o.push('</g>');
    }
    // kích thước: rộng từng module (dưới sàn), tổng tường, cao độ mép phải
    const X = xs(st, wi), mods = st.walls[wi].mods, cut = uniq([0, start(st, wi), ...X, ...(X.length ? [X.at(-1) + mods.at(-1).w] : []), W]).filter(v => v >= 0 && v <= W).sort((a, b) => a - b);
    o.push(chainH(cut, Y(0), Y(-150)), dim(0, Y(0), W, Y(0), 'h', Y(-300)));
    o.push(chainV(levels(st, mods).map(Y), W, W + 150));
    o.push('<text x="' + n(W / 2) + '" y="' + n(Y(Hc) - 420) + '" class="kb-dim kb-ttl" style="font-size:90px">MẶT ĐỨNG ' + WN(wi).toUpperCase() + (o2.bare ? ' – BỎ CÁNH' : '') + '</text>');
    // kí hiệu mặt cắt: dọc trên tường này (nét đứng), ngang (nét ngang, nhìn xuống)
    if (!o2.bare) (st.cuts || []).forEach((c, i) => { if (c.k === 'd' && c.w === wi) o.push(V.cutMark([c.u, Y(-120)], [c.u, Y(Hc + 120)], [c.f, 0], LB(i), ' data-cut="' + i + '"'));
      else if (c.k === 'n') o.push(V.cutMark([-150, Y(c.y)], [W + 150, Y(c.y)], [0, 1], LB(i), ' data-cut="' + i + '"')); });
    return o.join('');
  }
  const planBody = (st, items, sel, cutCls) => items.map(q => V.shapeP(q, (q.b.k === 'wall' ? 'kb-wallp' : q.cut && cutCls ? 'kb-cut' : cutCls && !q.cut ? 'kb-sv' + (q.b.n === 'Chân' ? ' kb-leg' : '') : CLS(q.b)) + (sel && mKey(q.b.m) === mKey(sel) ? ' is-sel' : ''), q.b.m ? ' data-mod="' + mKey(q.b.m) + '"' : '')).join('');
  const planDims = (st, title) => { const L0 = st.walls[0].len; return dim(0, -100, L0, -100, 'h', -400) + (st.shape === 'L' ? dim(-100, 0, -100, st.walls[1].len, 'v', -400) : '') +
    '<text x="' + n(L0 / 2) + '" y="' + n((st.shape === 'L' ? st.walls[1].len : 1200) + 350) + '" class="kb-dim kb-ttl" style="font-size:90px">' + title + '</text>'; };
  // mặt bằng = nhìn từ trên xuống toàn bộ khối 3D (trừ chân)
  function plan(st, M, sel) {
    const o = [planBody(st, V.viewP(M.filter(b => b.k !== 'plinth' && b.n !== 'Bản lề')), sel), planDims(st, 'MẶT BẰNG')];
    (st.cuts || []).forEach((c, i) => { if (c.k !== 'd') return; const f = frame(st, c.w); o.push(V.cutMark(at(f, c.u, -250), at(f, c.u, 1100), [f.a[0] * c.f, f.a[1] * c.f], LB(i), ' data-cut="' + i + '"')); });
    return o.join('');
  }
  // mặt cắt ngang = mặt bằng cắt ở cao c.y: tấm bị cắt tô, tấm thấp hơn nét thấy (chân: lớp MO 50%)
  const secN = (st, M, c, lb) => '<g class="kb-secd">' + planBody(st, V.viewP(M.filter(b => b.n !== 'Bản lề'), c.y, 0), null, 1) + '</g>' + planDims(st, 'MẶT CẮT ' + lb + '-' + lb + ' (MẶT BẰNG CAO ' + c.y + ')');
  // mặt cắt dọc: tấm bị cắt tô, phần còn lại của tủ bị cắt nét thấy; trả {svg, x0, x1} để xếp cạnh nhau
  function secD(st, M, c, lb) {
    const cam = camD(st, c), Y = y => st.ceil - y, L = M.filter(b => b.n !== 'Bản lề');
    const ks = new Set(V.viewV(L, cam, {cut: 0}).filter(q => q.cut && q.b.m).map(q => mKey(q.b.m)));
    const items = V.viewV(L.filter(b => b.k === 'wall' || ks.has(mKey(b.m))), cam, {cut: 0}).filter(q => q.cut || q.b.k !== 'wall');
    const u = items.flatMap(q => q.u), x0 = Math.min(-100, ...u), x1 = Math.max(100, ...u), face = Math.max(...items.filter(q => q.b.k !== 'wall').flatMap(q => q.u.map(Math.abs)), 0);
    const R = x1 > -x0 ? x1 : x0;   // mép xa tường (phía tủ)
    const svg = '<g class="kb-secd">' + items.map(q => V.shapeV(q, Y, q.b.k === 'wall' ? 'kb-wallp' : q.cut ? 'kb-cut' : 'kb-sv')).join('') + '</g>' +
      (ks.size ? dim(0, Y(0), Math.sign(R) * face, Y(0), 'h', Y(-150)) : '') + chainV(levels(st, [...ks].map(k => modOf(st, k))).map(Y), R, R + Math.sign(R) * 150) +
      '<line x1="' + n(x0 - 100) + '" y1="' + n(Y(0)) + '" x2="' + n(x1 + 100) + '" y2="' + n(Y(0)) + '" class="kb-floor"/>' +
      '<text x="' + n((x0 + x1) / 2) + '" y="' + n(Y(st.ceil) - 220) + '" class="kb-dim kb-ttl" style="font-size:90px">MẶT CẮT ' + lb + '-' + lb + '</text>';
    return {svg, x0: Math.min(x0, R < 0 ? R - 500 : x0), x1: Math.max(x1, R > 0 ? R + 500 : x1)};
  }
  // o: {hl bản lề, det thêm mặt đứng bỏ cánh, vl vật liệu {b, f: {u ảnh, h màu}}}
  // Bố cục: hàng trên mặt đứng (+ mặt cắt dọc bên phải, cùng cao độ), hàng giữa mặt bằng (+ mặt cắt ngang bên phải), hàng dưới mặt đứng bỏ cánh
  function drawSvg(st, sel, o = {}) {
    const M = model(st), A = act(st), GAP = 900, Hc = st.ceil, L1 = st.shape === 'L' ? st.walls[1].len : 1200, L0 = st.walls[0].len;
    const bare = M.filter(b => b.k !== 'front' && b.n !== 'Tay nắm' && b.n !== 'Bản lề'), yB = 400 + L1 + 900 + Hc + 600;
    const ex = []; let x = 0;
    for (const wi of [...A].reverse()) { ex[wi] = x; x += st.walls[wi].len + GAP; }   // tường 2 bên trái, tường 1 bên phải (nhìn từ trong phòng)
    const yE = -(Hc + 900), PX = ex[0];
    let body = A.map(wi => '<g data-layer="elev" data-wall="' + wi + '" transform="translate(' + ex[wi] + ' ' + yE + ')">' + elev(st, wi, M, sel, {hl: o.hl}) + '</g>').join('') +
      '<g data-layer="plan" transform="translate(' + PX + ' 400)">' + plan(st, M, sel) + '</g>' +
      (o.det ? A.map(wi => '<g data-layer="elevbare" data-wall="' + wi + '" transform="translate(' + ex[wi] + ' ' + (yB - Hc) + ')">' + elev(st, wi, bare, sel, {bare: 1}) + '</g>').join('') : '');
    let xd = x, xn = Math.max(x, PX + L0 + GAP);
    (st.cuts || []).forEach((c, i) => {
      if (c.k === 'd') { if (!A.includes(c.w)) return; const s = secD(st, M, c, LB(i)); body += '<g data-layer="sec" data-cut="' + i + '" transform="translate(' + n(xd - s.x0) + ' ' + yE + ')">' + s.svg + '</g>'; xd += s.x1 - s.x0 + GAP; }
      else { body += '<g data-layer="secn" data-cut="' + i + '" transform="translate(' + n(xn + 600) + ' 400)">' + secN(st, M, c, LB(i)) + '</g>'; xn += L0 + 600 + GAP; }
    });
    const W = Math.max(xd, xn) - GAP, x0 = -700, y0 = yE - 600, w = W + 1600, h = (o.det ? yB + 600 : 400 + L1 + 800) - y0;
    return '<svg viewBox="' + [x0, y0, w, h].map(n).join(' ') + '" data-vb="' + [x0, y0, w, h].map(n).join(' ') + '" role="img" aria-label="Tủ module: mặt đứng, mặt bằng, mặt cắt">' + matDefs(o.vl) + body + '</svg>';
  }
  // vật liệu 2D (Hiện vật liệu): map 2440 × 1220 tô thùng (kb-panel) / cánh + trương (kb-door, kb-cap) ở mặt đứng
  function matDefs(vl) {
    const E = Object.entries(vl || {}).filter(([, v]) => v && (v.u || v.h)); if (!E.length) return '';
    const q = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    return '<defs>' + E.map(([k, v]) => '<pattern id="kmm-' + k + '" patternUnits="userSpaceOnUse" width="2440" height="1220">' + (v.u ? '<image href="' + q(v.u) + '" width="2440" height="1220" preserveAspectRatio="none"/>' : '<rect width="2440" height="1220" fill="' + q(v.h) + '"/>') + '</pattern>').join('') + '</defs><style>' +
      E.map(([k]) => (k === 'b' ? ['kb-panel'] : ['kb-door', 'kb-cap']).map(c => '[data-layer^=elev] .' + c + '{fill:url(#kmm-' + k + ')}').join('')).join('') + '</style>';
  }
  // thống kê ván (tấm phẳng gom theo tên + kích thước, m²) và phụ kiện – như bảng thống kê tủ bếp
  function stats(st, M = model(st)) {
    const ps = {}, bo = {};
    for (const b of M) { if (!/^(body|front|cap)$/.test(b.k)) continue;
      const nm = b.n.replace(/ (trái|phải)\b/, ''), mt = b.k === 'body' ? 'Thùng' : 'Cánh';
      if (b.pl) { const k2 = nm + (b.w2 ? ' (tấm chữ L)' : ' (uốn cong)'); bo[k2] = (bo[k2] || 0) + 1; continue; }
      const s = [b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]].map(Math.round).sort((p, q) => q - p), k = nm + '|' + s.join('|') + '|' + mt;
      (ps[k] ||= {n: nm, s, mt, c: 0}).c++; }
    const P = Object.values(ps).sort((a, b) => a.mt.localeCompare(b.mt) || a.n.localeCompare(b.n) || b.s[0] - a.s[0]).map(p => ({...p, m2: p.c * p.s[0] * p.s[1] / 1e6}));
    const cnt = nm => M.filter(b => b.n === nm).length, tn = ['Tay nắm thanh', 'Tay nắm sò', 'Núm'][st.opt?.tn || 0];
    const A = [['Bản lề giảm chấn', cnt('Bản lề') + ' cái'], ['Ray bi giảm chấn', cnt('Ray bi') / 2 + ' bộ'], [tn, cnt('Tay nắm') + ' cái'], ...Object.entries(bo).map(([k, v]) => [k, v + ' tấm'])].filter(r => !/^0 /.test(r[1]));
    return {P, A, m2: {b: P.filter(p => p.mt === 'Thùng').reduce((s, p) => s + p.m2, 0), f: P.filter(p => p.mt === 'Cánh').reduce((s, p) => s + p.m2, 0)}};
  }

  // ---------- bảng ----------
  const doorsOf = M => M.filter(b => b.n === 'Cánh');
  function rows(st) {
    const M = model(st), r = [];
    for (const wi of act(st)) st.walls[wi].mods.forEach((m, i) => {
      const mine = M.filter(b => mKey(b.m) === mKey([wi, i])), dr = doorsOf(mine), h = host(st.walls[wi].mods, i), L = lv(st, m.t === 'bo' ? h : m);
      r.push({nm: WN(wi) + ' #' + (i + 1), t: TYPES[m.t].s, size: m.w + ' × ' + Math.round(L.top - L.y0) + ' × ' + (m.t === 'bo' ? h.d : m.d), dr: dr.length ? dr.length + ' × ' + Math.round(Math.max(dr[0].x[1] - dr[0].x[0], dr[0].z[1] - dr[0].z[0])) : '—',
        dot: mine.filter(b => b.n === 'Đợt').length, chia: mine.filter(b => b.n === 'Chia hồi').length, nk: mine.filter(b => b.n === 'Mặt ngăn kéo').length});
    });
    const c = corner(st);
    if (c) { const mine = M.filter(b => b.m?.[0] === 'c'); r.unshift({nm: 'Góc', t: 'Góc ' + TYPES[c.k].s.toLowerCase(), size: c.a + ' × ' + c.b + ' sâu ' + c.d, dr: doorsOf(mine).length + ' cánh', dot: 0, chia: 0, nk: 0}); }
    return r;
  }
  function summary(st) {
    return 'TỦ MODULE · trần ' + st.ceil + '\n' + rows(st).map(x => x.nm + ': ' + x.t + ' ' + x.size + (x.dr !== '—' ? ' · cánh ' + x.dr : '') + (x.dot ? ' · ' + x.dot + ' đợt' : '') + (x.chia ? ' · ' + x.chia + ' chia hồi' : '') + (x.nk ? ' · ' + x.nk + ' ngăn kéo' : '')).join('\n');
  }

  // ---------- giao diện ----------
  function mount(rootEl, opts = {}) {
    const client = opts.mode === 'client';
    let st, sel = null, cur = 0;   // sel: [tường, thứ tự] | ['c'] ; cur: tường thêm module
    const U = C.ui(rootEl, {
      key: KEY, path: '/tu-mod', client, toast: opts.toast, plan: opts.plan, normalize, decode, encode, summary, palLabel: 'Module cấu kiện', title: 'Mặt đứng · mặt bằng',
      hint: 'Bấm / kéo module bên trái thả vào hình · bấm tủ trên hình / 3D để sửa: kích thước, bật tắt chân / hồi / nóc / đáy / hậu / trương / kho / cánh, đợt, chia hồi, chia đợt, ngăn kéo · kéo tủ trên mặt đứng để đổi chỗ',
      // thiết lập chia nhóm như tủ bếp: hình dạng · kích thước · cánh / tay nắm / bản lề · hiển thị · vật liệu
      bar: '<details class="kb-grp" open><summary>Hình dạng</summary><div class="kb-seg" role="group" aria-label="Dạng"><button type="button" data-shape="I">Chữ I</button><button type="button" data-shape="L">Chữ L</button></div>' +
        '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="corner" title="Khối góc chữ L ở góc tường 1 – tường 2">Khối góc</button></details>' +
        '<details class="kb-grp" open><summary>Kích thước (mm)</summary><label>Tường 1 <input type="number" data-len="0" step="50" min="300" max="12000"></label><label data-lw="1">Tường 2 <input type="number" data-len="1" step="50" min="300" max="12000"></label>' +
        '<label>Trần <input type="number" data-ceil step="10" min="' + M0.ceilMin + '" max="' + M0.ceilMax + '"></label></details>' +
        '<details class="kb-grp" open><summary>Cánh · tay nắm · bản lề</summary><label title="Tay nắm cánh mở / ngăn kéo">Tay nắm <select data-tn><option value="0">Thanh</option><option value="1">Sò</option><option value="2">Núm</option></select></label>' +
        '<label title="Khe hở giữa các cánh: 0 (mô hình), 2 / 3 mm khi xuất sản xuất">Khe hở cánh <select data-gap><option value="0">0 mm</option><option value="2">2 mm</option><option value="3">3 mm</option></select></label></details>' +
        '<details class="kb-grp" open><summary>Hiển thị</summary><button type="button" class="btn btn-outline btn-sm kb-det" data-act="matv" title="Mặt đứng tô vật liệu đã chọn (map 2440 × 1220)">Hiện vật liệu</button>' +
        '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="detail" title="Bật: thêm mặt đứng bỏ cánh (ruột tủ) · Tắt: vẽ gọn">Chi tiết</button>' +
        '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="hinge" title="Hiện / ẩn bản lề trên mặt đứng và 3D (thống kê vẫn đếm)">Bản lề</button></details>' +
        '<details class="kb-grp" open><summary>Mặt cắt</summary><button type="button" class="btn btn-outline btn-sm kb-det" data-act="cutd" title="Mặt cắt đứng: bấm vị trí trên mặt đứng / mặt bằng – bản vẽ thêm bên cạnh mặt đứng">＋ Cắt dọc</button>' +
        '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="cutn" title="Mặt cắt ngang = mặt bằng cắt ở cao đó: bấm cao độ trên mặt đứng – bản vẽ thêm bên cạnh mặt bằng">＋ Cắt ngang</button><span class="kb-cuts"></span></details>' +
        '<details class="kb-grp" open><summary>Vật liệu</summary><div class="kb-mats" role="group" aria-label="Vật liệu tủ">' + [['b', 'Thùng'], ['f', 'Cánh']].map(([k, l]) => '<button type="button" class="kb-mat" data-mat="' + k + '" title="Chọn mã gỗ ' + l.toLowerCase() + ' từ Dữ liệu dùng chung (map 1220 × 2440) · chuột phải: bỏ"><i></i><span>' + l + '</span><b></b></button>').join('') + '</div></details>',
      state: () => st, full: () => drawSvg(st, null, {hl: showHL, det: true, vl: vl()}), onDelete: () => { if (sel || multi.length) del(); },
      load: x => { st = normalize(x); sel = null; commit(); },
      reset: () => { st = normalize(sample()); sel = null; commit(); },
      // 3D: vật liệu thùng (thùng, chân) / cánh (cánh, mặt ngăn kéo, trương); bản lề ẩn được
      model: () => model(st).filter(b => showHL || b.n !== 'Bản lề').map(b => { const on = b.k !== 'wall' && [sel, ...multi].some(s => s && mKey(b.m) === mKey(s)), tx = b.k === 'body' ? st.mat.b : b.k === 'front' || b.k === 'cap' ? st.mat.f : null;
        return on ? {...b, on: 1} : tx ? {...b, tex: tx} : b; }),
      name3: m => m?.[0] === 'c' ? 'Khối góc' : (st.walls[m[0]]?.mods[m[1]] ? WN(m[0]) + ' #' + (m[1] + 1) + ' ' + TYPES[st.walls[m[0]].mods[m[1]].t].s : ''),
      pick: m => { sel = m && (m[0] === 'c' || st.walls[m[0]]?.mods[m[1]]) ? (m[0] === 'c' ? ['c'] : [m[0], m[1]]) : null; if (sel && sel[0] !== 'c') cur = sel[0]; render(); },
    });
    st = U.initial() || normalize(sample());
    const {q, draw, say} = U;
    let det = true, matv = false, showHL = true, pick = null, cdrag = null;   // pick: đang chọn vị trí mặt cắt 'd' | 'n'
    try { det = localStorage.getItem(KEY + '-chi-tiet') !== '0'; showHL = localStorage.getItem(KEY + '-ban-le') !== '0'; } catch { /* mặc định */ }
    const murl = {};   // URL ảnh map đã lấy (theo mã ảnh)
    const vl = () => matv ? Object.fromEntries(['b', 'f'].map(k => { const m = st.mat[k]; if (m?.a && !(m.a in murl)) { murl[m.a] = null; C.matUrl(m).then(u => { murl[m.a] = u; render(); }).catch(() => {}); } return [k, m && {u: m.a && murl[m.a], h: m.h}]; })) : null;
    const selMod = () => !sel ? null : sel[0] === 'c' ? corner(st) && {...corner(st), t: corner(st).k} : st.walls[sel[0]]?.mods[sel[1]];
    const partBtns = (m, t) => TYPES[t].parts.map(p => '<button type="button" data-part="' + p + '"' + (m.off.includes(p) ? '' : ' class="is-on"') + '>' + PART[p] + '</button>').join('');
    function insp() {
      if (multi.length > 1) { const L = multi.map(([wi, i]) => st.walls[wi].mods[i]), tot = L.reduce((s, m) => s + m.w, 0), wi = multi[0][0], free = limit(st, wi) - start(st, wi) - st.walls[wi].mods.reduce((s, m) => s + m.w, 0);
        return '<b>' + multi.length + ' module ' + WN(wi) + '</b> · tổng ' + tot + ' · tường còn trống ' + free +
          '<button type="button" class="btn btn-outline btn-sm" data-even title="Chia đều rộng (giữ tổng)">⇔ Chia đều</button><button type="button" class="btn btn-outline btn-sm" data-fill title="Dàn kín: chia phần tường còn trống đều cho các module đang chọn">⇹ Dàn kín</button><button type="button" class="btn btn-outline btn-sm" data-mdel>✕ Xoá ' + multi.length + '</button>'; }
      const m = selMod();
      if (!m) return '<span class="kb-muted">Chưa chọn – bấm 1 tủ trên hình (hoặc 3D) để sửa. Tường đang thêm: ' + WN(cur) + '</span>';
      if (sel[0] === 'c') {
        const c = corner(st);
        return '<b>Khối góc</b><select data-ck aria-label="Loại khối góc">' + KINDS.map(k => '<option value="' + k + '"' + (k === c.k ? ' selected' : '') + '>' + TYPES[k].name + '</option>').join('') + '</select>' +
          '<label>Nhánh tường 1 <input type="number" data-ca step="50" min="400" max="2000" value="' + c.a + '"></label><label>Nhánh tường 2 <input type="number" data-cb step="50" min="400" max="2000" value="' + c.b + '"></label>' +
          '<label>Sâu <input type="number" data-cd step="10" min="250" max="900" value="' + c.d + '"></label><span class="kb-seg kb-parts" role="group" aria-label="Thành phần">' + partBtns(c, c.k) + '</span>';
      }
      const T = TYPES[m.t], h = m.t === 'bo' ? host(st.walls[sel[0]].mods, sel[1]) : null;
      return '<b>' + WN(sel[0]) + ' #' + (sel[1] + 1) + '</b><select data-type aria-label="Loại module">' + Object.entries(TYPES).map(([k, x]) => '<option value="' + k + '"' + (k === m.t ? ' selected' : '') + '>' + x.name + '</option>').join('') + '</select>' +
        '<label>' + (m.t === 'bo' ? 'R' : 'Rộng') + ' <input type="number" data-w step="10" min="50" max="3000" value="' + m.w + '"></label>' +
        (m.t === 'bo' ? '<span class="kb-muted">theo ' + TYPES[h.t].s.toLowerCase() + ' kề: sâu ' + h.d + (h.t !== 'cao' ? ', mặt trên liền' : '') + '</span>' :
          '<label>Sâu <input type="number" data-d step="10" min="150" max="1200" value="' + m.d + '"></label>' +
          (T.h ? '<label>Cao <input type="number" data-h step="10" min="100" max="2600" value="' + m.h + '"></label>' : '') +
          (T.e != null ? '<label title="Đáy tủ treo cách sàn">Cách sàn <input type="number" data-e step="10" min="0" max="2400" value="' + m.e + '"></label>' : '') +
          '<label title="Số cánh mở (trống = tự chia ≤ 650 / cánh)">Số cánh <input type="number" data-dn min="1" max="8" placeholder="tự" value="' + (m.dn || '') + '"></label>') +
        '<span class="kb-seg kb-parts" role="group" aria-label="Thành phần">' + partBtns(m, m.t) + '</span>' +
        (m.t === 'bo' ? '' : '<button type="button" class="btn btn-outline btn-sm" data-ins="dot" title="Thêm đợt vào lòng tủ (chỉnh cao trong danh sách)">＋ Đợt</button><button type="button" class="btn btn-outline btn-sm" data-ins="chia" title="Thêm tấm chia hồi đứng">＋ Chia hồi</button><button type="button" class="btn btn-outline btn-sm" data-ins="cdot" title="Chia đều đợt trong từng khoang (bấm thêm = thêm 1 đợt)">＋ Chia đợt</button><button type="button" class="btn btn-outline btn-sm" data-ins="nk" title="Ngăn kéo xếp từ đáy lên (bấm thêm = thêm 1 ngăn)">＋ Ngăn kéo</button>' +
          m.ins.map((x, j) => '<label class="kb-insr">' + INS[x.t] + ' <input type="number" data-insv="' + j + '" step="' + (x.t === 'cdot' || x.t === 'nk' ? 1 : 10) + '" value="' + x.at + '">' + (x.t === 'nk' ? ' cao <input type="number" data-insh="' + j + '" step="10" value="' + x.h + '">' : '') + '<button type="button" class="kb-x" data-insx="' + j + '" title="Bỏ">✕</button></label>').join('')) +
        '<button type="button" class="btn btn-outline btn-sm" data-move="-1">◀</button><button type="button" class="btn btn-outline btn-sm" data-move="1">▶</button><button type="button" class="btn btn-outline btn-sm" data-dup>⧉ Nhân đôi</button><button type="button" class="btn btn-outline btn-sm" data-del>✕ Xoá</button>';
    }
    function render() {
      if (sel && !selMod()) sel = null;
      if (!act(st).includes(cur)) cur = 0;
      rootEl.querySelectorAll('[data-shape]').forEach(b => b.classList.toggle('is-on', b.dataset.shape === st.shape));
      rootEl.querySelectorAll('[data-len]').forEach(i => { i.value = st.walls[i.dataset.len].len; });
      q('[data-lw="1"]').hidden = st.shape !== 'L'; q('[data-ceil]').value = st.ceil;
      q('[data-act=corner]').hidden = st.shape !== 'L'; q('[data-act=corner]').classList.toggle('is-on', !!st.corner);
      q('.kb-pal').innerHTML = (st.shape === 'L' ? '<div class="kb-seg kb-cur" role="group" aria-label="Thêm vào tường">' + act(st).map(i => '<button type="button" data-cur="' + i + '"' + (cur === i ? ' class="is-on"' : '') + '>' + WN(i) + '</button>').join('') + '</div>' : '') +
        '<h4>Thùng tủ</h4><div class="kb-pal-list kb-pal-tall">' + Object.entries(TYPES).map(([k, t]) => '<button type="button" draggable="true" data-add="' + k + '" title="Thêm ' + t.name.toLowerCase() + ' vào ' + WN(cur).toLowerCase() + '">' + t.name + '<small>' + (t.d ? t.w + '×' + (t.h || 'trần') + '×' + t.d : 'R ' + t.w) + '</small></button>').join('') + '</div>' +
        '<h4>Trong thùng (tủ đang chọn)</h4><div class="kb-pal-list kb-pal-lo"><button type="button" data-ins="dot">Đợt<small>giữa khoang trống</small></button><button type="button" data-ins="chia">Chia hồi<small>giữa khoang rộng</small></button><button type="button" data-ins="cdot">Chia đợt<small>đợt cách đều</small></button><button type="button" data-ins="nk">Ngăn kéo<small>mặt ' + S.nkH + ', từ đáy lên</small></button></div>';
      q('.kb-insp').innerHTML = insp();
      const wn = warnings(st), used = act(st).map(wi => WN(wi) + ' ' + st.walls[wi].mods.reduce((s, m) => s + m.w, 0) + '/' + (limit(st, wi) - start(st, wi)));
      rootEl.querySelectorAll('[data-act=matv]').forEach(b => b.classList.toggle('is-on', matv)); rootEl.querySelectorAll('[data-act=detail]').forEach(b => b.classList.toggle('is-on', det)); rootEl.querySelectorAll('[data-act=hinge]').forEach(b => b.classList.toggle('is-on', showHL));
      q('.kb-cuts').innerHTML = st.cuts.map((c, i) => '<button type="button" class="kb-chip" data-cutx="' + i + '" title="Bỏ mặt cắt ' + LB(i) + '-' + LB(i) + ' (kéo nét cắt trên hình để dời, chuột phải: đảo hướng nhìn)">' + LB(i) + '-' + LB(i) + ' ' + (c.k === 'd' ? 'dọc' : 'ngang ' + c.y) + ' ✕</button>').join('');
      rootEl.querySelectorAll('[data-act=cutd],[data-act=cutn]').forEach(b => b.classList.toggle('is-on', pick === b.dataset.act.slice(3))); draw.classList.toggle('kb-picking', !!pick);
      q('[data-tn]').value = st.opt.tn; q('[data-gap]').value = st.opt.gap;
      rootEl.querySelectorAll('[data-mat]').forEach(b => C.paintMat(b, st.mat[b.dataset.mat]));
      U.show({warn: wn, svg: drawSvg(st, sel, {hl: showHL, det, vl: vl()}), info: used.join(' · ') + ' · trần ' + st.ceil});
      for (const [wi, i] of multi) draw.querySelectorAll('[data-mod="' + wi + ',' + i + '"]').forEach(g => g.classList.add('is-sel'));
      q('.kb-sum').innerHTML = '<table class="kb-table"><thead><tr><th>Vị trí</th><th>Module</th><th>R × C × S</th><th>Cánh</th><th>Đợt</th><th>Chia</th><th>Ngăn kéo</th></tr></thead><tbody>' +
        rows(st).map((x, i) => '<tr class="kb-w' + (i % 2) + '"><td>' + x.nm + '</td><td>' + esc(x.t) + '</td><td>' + x.size + '</td><td>' + x.dr + '</td><td>' + (x.dot || '') + '</td><td>' + (x.chia || '') + '</td><td>' + (x.nk || '') + '</td></tr>').join('') + '</tbody></table>' + statsHtml();
    }
    // bảng thống kê ván + phụ kiện (copy Excel như tủ bếp)
    const TB = () => { const S = stats(st); return [{id: 'van', t: 'THỐNG KÊ VÁN (tấm phẳng ≤ 1200 × 2400)', h: ['Tấm', 'Dài × rộng × dày', 'SL', 'Vật liệu', 'm²'], r: S.P.map(p => [p.n, p.s.join(' × '), p.c, p.mt + (st.mat[p.mt === 'Thùng' ? 'b' : 'f'] ? ' · ' + st.mat[p.mt === 'Thùng' ? 'b' : 'f'].n : ''), p.m2.toFixed(2)])
      .concat([['Tổng thùng', '', '', '', S.m2.b.toFixed(2)], ['Tổng cánh', '', '', '', S.m2.f.toFixed(2)]])}, {id: 'pk', t: 'PHỤ KIỆN', h: ['Phụ kiện', 'Số lượng'], r: S.A}]; };
    const statsHtml = () => TB().map(tb => '<h4 class="kb-qh">' + tb.t + ' <button type="button" class="btn btn-outline btn-sm" data-qcopy="' + tb.id + '">⧉ Copy Excel</button></h4><table class="kb-table"><thead><tr>' + tb.h.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' +
      tb.r.map((r, i) => '<tr class="kb-w' + (i % 2) + '">' + r.map(c => '<td>' + esc(String(c)) + '</td>').join('') + '</tr>').join('') + '</tbody></table>').join('');
    function commit() { U.save(st); render(); }
    function del() { if (multi.length > 1) { const wi = multi[0][0], L = multi.map(([, i]) => st.walls[wi].mods[i]); st.walls[wi].mods = st.walls[wi].mods.filter(m => !L.includes(m)); multi = []; sel = null; return commit(); }
      if (!sel) return; if (sel[0] === 'c') st.corner = null; else st.walls[sel[0]].mods.splice(sel[1], 1); sel = null; commit(); }
    // đợt mới: giữa khoảng trống lớn nhất của lòng tủ; chia hồi mới: giữa khoang rộng nhất
    function addIns(t) {
      const m = selMod();
      if (!m || sel[0] === 'c' || m.t === 'bo') return say('Chọn 1 tủ cao / thấp / treo trước');
      const L = lv(st, m);
      if (t === 'cdot' || t === 'nk') { const x = m.ins.find(i => i.t === t); if (x) x.at = Math.min(x.at + 1, t === 'nk' ? 8 : 12); else m.ins.push(t === 'nk' ? {t, at: 2, h: S.nkH} : {t, at: 2}); return commit(); }
      if (t === 'dot') { const top = (L.kho ?? L.top - K) - L.yb, ys = [K, ...m.ins.filter(i => i.t === 'dot').map(i => i.at).sort((a, b) => a - b), top]; let best = 0;
        for (let i = 1; i < ys.length; i++) if (ys[i] - ys[i - 1] > ys[best + 1] - ys[best]) best = i - 1;
        m.ins.push({t, at: Math.round((ys[best] + ys[best + 1]) / 2 / 10) * 10}); }
      else { const xs0 = [0, ...m.ins.filter(i => i.t === 'chia').map(i => i.at).sort((a, b) => a - b), m.w]; let best = 0;
        for (let i = 1; i < xs0.length; i++) if (xs0[i] - xs0[i - 1] > xs0[best + 1] - xs0[best]) best = i - 1;
        m.ins.push({t, at: Math.round((xs0[best] + xs0[best + 1]) / 2)}); }
      commit();
    }
    // ---- thao tác như tủ bếp: kéo đổi chỗ trên mặt đứng, kéo module từ danh sách thả vào hình, chuột phải đổi nhanh, Ctrl + bấm chọn nhiều -> chia đều / dàn kín / xoá
    let drag = null, swallow = false, multi = [];
    const uAt = (layer, e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(layer.getScreenCTM().inverse()).x;
    const idxAt = (wi, u, skip) => { const X = xs(st, wi), l = st.walls[wi].mods; return X.filter((x, i) => i !== skip && x + l[i].w / 2 < u).length; };
    // kéo nét cắt trên mặt đứng / mặt bằng để dời vị trí cắt (bắt nấc 10)
    const ptIn = (layer, e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(layer.getScreenCTM().inverse());
    const cutAt = (k, layer, e) => { const p = ptIn(layer, e), L = layer.dataset.layer;
      if (k === 'n') return L === 'elev' ? {k: 'n', y: clamp(Math.round((st.ceil - p.y) / 10) * 10, 10, st.ceil - 10)} : null;
      if (L === 'elev') return {k: 'd', w: +layer.dataset.wall, u: clamp(Math.round(p.x / 10) * 10, 0, st.walls[+layer.dataset.wall].len), f: 1};
      if (L !== 'plan') return null;
      const hit = act(st).map(wi => [wi, toUV(frame(st, wi), p.x, p.y)]).filter(([wi, uv]) => uv[0] >= 0 && uv[0] <= st.walls[wi].len && uv[1] > -300 && uv[1] < 1400).sort((a, b) => a[1][1] - b[1][1])[0];
      return hit ? {k: 'd', w: hit[0], u: Math.round(hit[1][0] / 10) * 10, f: 1} : null; };
    draw.addEventListener('pointerdown', e => {
      const ct = e.button === 0 && !pick && e.target.closest('[data-layer="elev"] [data-cut], [data-layer="plan"] [data-cut]');
      if (ct) { e.stopPropagation(); const L = ct.closest('[data-layer]'); cdrag = {i: +ct.dataset.cut, q: '[data-layer="' + L.dataset.layer + '"]' + (L.dataset.wall ? '[data-wall="' + L.dataset.wall + '"]' : ''), moved: false}; }   // vẽ lại thay svg: giữ bộ chọn, không giữ phần tử
    }, true);
    addEventListener('pointermove', e => {
      if (!cdrag) return; const c = st.cuts[cdrag.i], L = draw.querySelector(cdrag.q), p = L && cutAt(c.k, L, e); if (!p || c.k === 'd' && p.w !== c.w) return;
      cdrag.moved = true; if (c.k === 'd') c.u = p.u; else c.y = p.y; say('Mặt cắt ' + LB(cdrag.i) + '-' + LB(cdrag.i) + (c.k === 'd' ? ' tại ' + c.u : ' cao ' + c.y)); render();
    });
    addEventListener('pointerup', () => { if (!cdrag) return; const d = cdrag; cdrag = null; if (d.moved) { swallow = true; setTimeout(() => { swallow = false; }, 0); commit(); } });
    addEventListener('keydown', e => { if (e.key === 'Escape' && pick) { pick = null; render(); } });
    draw.addEventListener('pointerdown', e => {
      if (cdrag) return;
      const g = e.button === 0 && !e.ctrlKey && !e.metaKey && e.target.closest('[data-layer="elev"] [data-mod]'); if (!g || g.dataset.mod[0] === 'c') return;
      const [wi, i] = g.dataset.mod.split(',').map(Number), layer = g.closest('[data-layer]'), u = uAt(layer, e), x1 = xs(st, wi)[i] + st.walls[wi].mods[i].w;
      // bấm sát mép phải tủ (≤ 60 mm): kéo đổi rộng (bắt nấc 10, bắt kín tường khi gần); còn lại: kéo đổi chỗ
      drag = {wi, i, layer, x: e.clientX, y: e.clientY, s: u, d: 0, moved: false, rs: Math.abs(u - x1) <= 60 ? st.walls[wi].mods[i].w : 0};
    });
    addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.moved = true;
      if (drag.rs) { const L = draw.querySelector('[data-layer="elev"][data-wall="' + drag.wi + '"]'), l = st.walls[drag.wi].mods, m = l[drag.i], free = limit(st, drag.wi) - start(st, drag.wi) - l.reduce((s, x) => s + x.w, 0) + m.w;
        let w = Math.round((uAt(L, e) - xs(st, drag.wi)[drag.i]) / 10) * 10; if (Math.abs(w - free) <= 30) w = free; m.w = clamp(w, m.t === 'bo' ? 50 : 150, 3000); say('Rộng ' + m.w + (m.w === free ? ' (kín tường)' : '')); return render(); }
      drag.d = uAt(drag.layer, e) - drag.s;
      drag.layer.querySelectorAll('[data-mod="' + drag.wi + ',' + drag.i + '"]').forEach(g => { g.setAttribute('transform', 'translate(' + n(drag.d) + ' 0)'); g.classList.add('is-drag'); });
    });
    addEventListener('pointerup', () => {
      if (!drag) return;
      const d = drag; drag = null; if (!d.moved) return;
      swallow = true; setTimeout(() => { swallow = false; }, 0);
      if (d.rs) { sel = [d.wi, d.i]; return commit(); }
      const l = st.walls[d.wi].mods, mid = xs(st, d.wi)[d.i] + l[d.i].w / 2 + d.d, to = idxAt(d.wi, mid, d.i), m = l.splice(d.i, 1)[0];
      l.splice(Math.min(to, l.length), 0, m); sel = [d.wi, l.indexOf(m)]; multi = []; commit();
    });
    rootEl.addEventListener('dragstart', e => { const b = e.target.closest?.('[data-add]'); if (b) { e.dataTransfer.setData('text/x-md', b.dataset.add); e.dataTransfer.effectAllowed = 'copy'; } });
    draw.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('text/x-md')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
    draw.addEventListener('drop', e => {
      const t = e.dataTransfer.getData('text/x-md'), layer = e.target.closest?.('[data-layer="elev"]'); if (!TYPES[t]) return;
      e.preventDefault();
      const wi = layer ? +layer.dataset.wall : cur, at = layer ? idxAt(wi, uAt(layer, e), -1) : st.walls[wi].mods.length;
      st.walls[wi].mods.splice(at, 0, mod(t)); sel = [wi, at]; cur = wi; multi = []; commit();
    });
    const WSET = [300, 400, 450, 500, 600, 800, 900, 1000, 1200];
    draw.addEventListener('contextmenu', e => {
      const ct = e.target.closest('[data-cut]');
      if (ct) { e.preventDefault(); const i = +ct.dataset.cut; U.openMenu('<div class="kb-menu-h">Mặt cắt ' + LB(i) + '-' + LB(i) + '</div>' + (st.cuts[i].k === 'd' ? '<button type="button" data-cutf="' + i + '">⇄ Đảo hướng nhìn</button>' : '') + '<button type="button" data-cutx="' + i + '">✕ Bỏ mặt cắt</button>', e.clientX, e.clientY); return; }
      const g = e.target.closest('[data-mod]'); if (!g || g.dataset.mod[0] === 'c') return;
      e.preventDefault(); const [wi, i] = g.dataset.mod.split(',').map(Number); sel = [wi, i]; cur = wi; multi = []; render();
      const m = st.walls[wi].mods[i];
      U.openMenu('<div class="kb-menu-h">Rộng (mm)</div><div class="kb-menu-ws">' + WSET.map(v => '<button type="button" data-mw="' + v + '"' + (v === m.w ? ' class="is-on"' : '') + '>' + v + '</button>').join('') + '</div>' +
        '<div class="kb-menu-h">Đổi loại</div>' + Object.entries(TYPES).map(([k, t]) => '<button type="button" data-mt="' + k + '"' + (k === m.t ? ' class="is-on"' : '') + '>' + t.name + '</button>').join('') +
        '<div class="kb-menu-h">Lắp trong thùng</div>' + (m.t === 'bo' ? '' : Object.entries(INS).map(([k, t]) => '<button type="button" data-mi="' + k + '">＋ ' + ({dot: 'Đợt', chia: 'Chia hồi', cdot: 'Chia đợt', nk: 'Ngăn kéo'}[k]) + '</button>').join('')) +
        '<button type="button" data-mdup>⧉ Nhân đôi</button><button type="button" data-mx>✕ Xoá</button>', e.clientX, e.clientY);
    });
    rootEl.addEventListener('contextmenu', e => { const b = e.target.closest('[data-mat]'); if (!b) return; e.preventDefault(); e.stopPropagation(); st.mat[b.dataset.mat] = null; commit(); }, true);
    U.menu.addEventListener('click', e => {
      const b = e.target.closest('button'), m = selMod();
      if (b?.dataset.cutf != null) { U.closeMenu(); const c = st.cuts[+b.dataset.cutf]; c.f = -c.f; return commit(); }
      if (b?.dataset.cutx != null) { U.closeMenu(); st.cuts.splice(+b.dataset.cutx, 1); return commit(); }
      if (!b || !m || sel[0] === 'c') return;
      const l = st.walls[sel[0]].mods; U.closeMenu();
      if (b.dataset.mw) m.w = +b.dataset.mw;
      else if (b.dataset.mt) l[sel[1]] = normMod({...mod(b.dataset.mt), w: m.w, ins: m.ins});
      else if (b.dataset.mi) return addIns(b.dataset.mi);
      else if (b.hasAttribute('data-mdup')) { l.splice(sel[1] + 1, 0, JSON.parse(JSON.stringify(m))); sel = [sel[0], sel[1] + 1]; }
      else if (b.hasAttribute('data-mx')) return del();
      commit();
    });
    rootEl.addEventListener('click', e => {
      if (swallow || U.menu.contains(e.target)) return;
      const t = e.target, b = t.closest('button');
      if (multi.length > 1 && b && (b.hasAttribute('data-even') || b.hasAttribute('data-fill') || b.hasAttribute('data-mdel'))) {
        const wi = multi[0][0], l = st.walls[wi].mods, L = multi.map(([, i]) => l[i]);
        if (b.hasAttribute('data-mdel')) { st.walls[wi].mods = l.filter(m => !L.includes(m)); multi = []; sel = null; return commit(); }
        const tot = L.reduce((s, m) => s + m.w, 0) + (b.hasAttribute('data-fill') ? Math.max(0, limit(st, wi) - start(st, wi) - l.reduce((s, m) => s + m.w, 0)) : 0), w = Math.floor(tot / L.length);
        L.forEach((m, k) => { m.w = k === L.length - 1 ? tot - w * (L.length - 1) : w; }); return commit();
      }
      const gm = t.closest('[data-layer] [data-mod]');
      if (gm && draw.contains(gm) && (e.ctrlKey || e.metaKey) && gm.dataset.mod[0] !== 'c') {
        const k = gm.dataset.mod.split(',').map(Number), base = multi.length ? multi : sel && sel[0] !== 'c' ? [sel] : [];
        multi = base.some(x => x[0] === k[0] && x[1] === k[1]) ? base.filter(x => !(x[0] === k[0] && x[1] === k[1])) : base.filter(x => x[0] === k[0]).concat([k]);
        sel = multi.at(-1) || null; return render();
      }
      if (pick && draw.contains(t)) { const layer = t.closest('[data-layer]'), c = layer && cutAt(pick, layer, e);
        if (!c) return say(pick === 'n' ? 'Bấm lên mặt đứng để chọn cao độ cắt ngang (Esc: thôi)' : 'Bấm lên mặt đứng hoặc mặt bằng (trong dãy tủ) để đặt mặt cắt dọc (Esc: thôi)');
        if (st.cuts.length >= 8) { pick = null; say('Tối đa 8 mặt cắt'); return render(); }
        st.cuts.push(c); pick = null; say('Đã thêm mặt cắt ' + LB(st.cuts.length - 1) + '-' + LB(st.cuts.length - 1) + ' – kéo nét cắt để dời, chuột phải để đảo hướng / bỏ'); return commit(); }
      if (b?.dataset.act === 'cutd' || b?.dataset.act === 'cutn') { const k = b.dataset.act.slice(3); pick = pick === k ? null : k; if (pick) say(k === 'd' ? 'Bấm vị trí cắt trên mặt đứng / mặt bằng (Esc: thôi)' : 'Bấm cao độ cắt trên mặt đứng (Esc: thôi)'); return render(); }
      if (b?.dataset.cutx != null && !U.menu.contains(b)) { st.cuts.splice(+b.dataset.cutx, 1); return commit(); }
      if (gm && draw.contains(gm)) multi = [];
      if (b?.dataset.act === 'matv') { matv = !matv; return render(); }
      if (b?.dataset.act === 'detail') { det = !det; try { localStorage.setItem(KEY + '-chi-tiet', det ? '1' : '0'); } catch { /* bỏ qua */ } return render(); }
      if (b?.dataset.act === 'hinge') { showHL = !showHL; try { localStorage.setItem(KEY + '-ban-le', showHL ? '1' : '0'); } catch { /* bỏ qua */ } return render(); }
      if (b?.dataset.mat) { const k = b.dataset.mat; C.pickMat(b, 'Mã gỗ · ' + (k === 'b' ? 'Thùng' : 'Cánh'), m => { st.mat[k] = m; commit(); }).catch(err => say(err.message)); return; }
      if (b?.dataset.qcopy) { const tb = TB().find(x => x.id === b.dataset.qcopy); navigator.clipboard?.writeText([tb.h, ...tb.r].map(r => r.join('\t')).join('\n')).then(() => say('Đã copy bảng "' + tb.t + '" – dán vào Excel (Ctrl+V)'), () => say('Không copy được – trình duyệt chặn clipboard')); return; }
      if (b?.dataset.shape) { st.shape = b.dataset.shape; return commit(); }
      if (b?.dataset.cur) { cur = +b.dataset.cur; return render(); }
      if (b?.dataset.act === 'corner') { st.corner = st.corner ? null : {k: 'cao', a: 1000, b: 1000, d: 600, off: [], ins: []}; sel = st.corner ? ['c'] : null; return commit(); }
      if (b?.dataset.add) { const wi = sel && sel[0] !== 'c' ? sel[0] : cur, at = sel && sel[0] === wi ? sel[1] + 1 : st.walls[wi].mods.length; st.walls[wi].mods.splice(at, 0, mod(b.dataset.add)); sel = [wi, at]; return commit(); }
      if (b?.dataset.ins) return addIns(b.dataset.ins);
      const m = selMod();
      if (m && b?.dataset.part) { const tgt = sel[0] === 'c' ? st.corner : m, p = b.dataset.part; tgt.off = tgt.off.includes(p) ? tgt.off.filter(x => x !== p) : [...tgt.off, p]; return commit(); }
      if (m && b?.dataset.insx != null) { m.ins.splice(+b.dataset.insx, 1); return commit(); }
      if (m && b?.hasAttribute('data-del')) return del();
      if (m && sel[0] !== 'c' && b?.hasAttribute('data-dup')) { const l = st.walls[sel[0]].mods; l.splice(sel[1] + 1, 0, JSON.parse(JSON.stringify(m))); sel = [sel[0], sel[1] + 1]; return commit(); }
      if (m && sel[0] !== 'c' && b?.dataset.move) { const l = st.walls[sel[0]].mods, j = sel[1] + +b.dataset.move; if (j < 0 || j >= l.length) return; [l[sel[1]], l[j]] = [l[j], l[sel[1]]]; sel = [sel[0], j]; return commit(); }
      const g = t.closest('[data-mod]');
      if (g && draw.contains(g)) { const k = g.dataset.mod.split(','); sel = k[0] === 'c' ? ['c'] : [+k[0], +k[1]]; if (sel[0] !== 'c') cur = sel[0]; return render(); }
      if (draw.contains(t) && !g) { sel = null; multi = []; return render(); }
    });
    rootEl.addEventListener('change', e => {
      const t = e.target, m = selMod();
      if (t.dataset.len != null) { st.walls[+t.dataset.len].len = clamp(t.value, 300, 12000); return commit(); }
      if (t.hasAttribute('data-ceil')) { st.ceil = clamp(t.value, M0.ceilMin, M0.ceilMax); return commit(); }
      if (t.hasAttribute('data-tn')) { st.opt.tn = +t.value; return commit(); }
      if (t.hasAttribute('data-gap')) { st.opt.gap = +t.value; return commit(); }
      if (!m) return;
      if (sel[0] === 'c') {
        const c = st.corner;
        if (t.hasAttribute('data-ck')) c.k = t.value; else if (t.hasAttribute('data-ca')) c.a = clamp(t.value, 400, 2000); else if (t.hasAttribute('data-cb')) c.b = clamp(t.value, 400, 2000); else if (t.hasAttribute('data-cd')) c.d = clamp(t.value, 250, 900);
        return commit();
      }
      const l = st.walls[sel[0]].mods;
      if (t.hasAttribute('data-type')) { l[sel[1]] = normMod({...mod(t.value), w: m.w, ins: m.ins}); return commit(); }
      if (t.hasAttribute('data-w')) m.w = clamp(t.value, m.t === 'bo' ? 50 : 150, 3000);
      else if (t.hasAttribute('data-d')) m.d = clamp(t.value, 150, 1200);
      else if (t.hasAttribute('data-h')) m.h = clamp(t.value, 100, 2600);
      else if (t.hasAttribute('data-e')) m.e = clamp(t.value, 0, 2400);
      else if (t.hasAttribute('data-dn')) { if (t.value) m.dn = clamp(t.value, 1, 8); else delete m.dn; }
      else if (t.dataset.insv != null) { const x = m.ins[+t.dataset.insv]; x.at = x.t === 'nk' ? clamp(t.value, 1, 8) : x.t === 'cdot' ? clamp(t.value, 1, 12) : clamp(t.value, 0, 3000); }
      else if (t.dataset.insh != null) m.ins[+t.dataset.insh].h = clamp(t.value, 100, 600);
      else return;
      commit();
    });
    render();
    return {get state() { return st; }};
  }

  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => { const el = document.getElementById('md-root'); if (el) mount(el, {mode: 'client'}); });
  const api = {TYPES, S, stats, sample, normalize, encode, decode, model, warnings, drawSvg, rows, summary, lv, host, limit, mount};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDModule = api;
})(typeof window !== 'undefined' ? window : globalThis);
