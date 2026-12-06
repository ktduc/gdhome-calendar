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
  const S = {tr: 40, chan: 80, kho: 500, door: 650, doorH: 2400, dMin: 300, back: 50, nkH: 200, nkW: 900};   // ngăn kéo: mặt cao 200, rộng > 900 thì cảnh báo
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
      corner: c ? {k: KINDS.includes(c.k) ? c.k : 'cao', a: clamp(c.a ?? 1000, 400, 2000), b: clamp(c.b ?? 1000, 400, 2000), d: clamp(c.d ?? 600, 250, 900), off: (Array.isArray(c.off) ? c.off : []).filter(p => PART[p]), ins: []} : null};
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
    const doors = (f, u0, u1, y0, y1, v, m, dn) => {
      const w = u1 - u0, k = dn || Math.max(1, Math.ceil(w / S.door)), dw = w / k;
      for (let i = 0; i < k; i++) put(f, u0 + i * dw + 1, u0 + (i + 1) * dw - 1, v, v + K, y0 + 1, y1 - 1, 'front', 'Cánh', m, {hl: k === 1 ? 'l' : i < k / 2 ? 'l' : 'r'});
    };
    // thùng chữ nhật (tủ cao / thấp / treo) tại u0..u1 trên tường f
    function box(f, m, u0, u1, id, cut) {
      const L = lv(st, m), d = m.d, hl = on(m, 'hoiL'), hr = on(m, 'hoiR'), cover = m.t !== 'cao' && on(m, 'noc');   // tủ thấp / treo: mặt trên phủ hồi
      const ua = u0 + (hl ? K : 0), ub = u1 - (hr ? K : 0), vb = on(m, 'hau') ? BK : 0, yh = cover ? L.top - K : L.top;
      if (hl) put(f, u0, u0 + K, 0, d, m.t === 'treo' ? L.y0 : 0, yh, 'body', 'Hồi trái', id);
      if (hr) put(f, u1 - K, u1, 0, d, m.t === 'treo' ? L.y0 : 0, yh, 'body', 'Hồi phải', id);
      if (on(m, 'day')) put(f, ua, ub, vb, d, L.yb, L.yb + K, 'body', 'Đáy', id);
      if (on(m, 'noc') && !cut?.noc) { if (cover) put(f, u0, u1, 0, d, L.top - K, L.top, 'body', 'Mặt trên', id); else put(f, ua, ub, vb, d, L.top - K, L.top, 'body', 'Nóc', id); }
      if (vb) put(f, ua, ub, 0, BK, L.yb, yh, 'body', 'Hậu', id);
      if (m.t !== 'treo' && on(m, 'chan')) put(f, ua, ub, d - S.back - K, d - S.back, 0, L.yb, 'plinth', 'Chân', id);
      if (L.kho != null) put(f, ua, ub, vb, d, L.kho, L.kho + K, 'body', 'Đợt kho', id);
      if (m.t === 'cao' && on(m, 'tr')) put(f, u0, u1, d, d + K, L.top, st.ceil, 'cap', 'Trương', id);
      // chia hồi: tấm đứng từ đáy tới nóc (hoặc đợt kho); đợt: cả lòng giữa 2 hồi / chia kề nhau, lùi 20 sau mặt trước
      const y1 = (L.kho ?? (cover ? L.top - K : L.top - K)), yF = m.t === 'treo' ? L.y0 : L.yb;   // yF: mép dưới mặt cánh / mặt ngăn kéo
      // ngăn kéo: xếp từ đáy lên, mặt phủ cả rộng tủ; thùng gỗ (hồi, đầu, hậu, đáy 9) trên ray bi 13 mỗi bên; trên cùng 1 đợt cố định ngăn với khoang cánh
      const nk = m.ins.find(i => i.t === 'nk'), nkN = nk ? nk.at : 0, yz = nk ? Math.min(yF + nkN * nk.h, y1) : yF;
      if (nk) {
        const hh = (yz - yF) / nkN, a2 = ua + 13, b2 = ub - 13, RL = Math.max(250, Math.floor((d - vb - 40) / 50) * 50), v1 = d - 2, v0 = v1 - RL;
        for (let i = 0; i < nkN; i++) {
          const z0 = Math.max(yF + i * hh, L.yb + K) + 20, z1 = yF + (i + 1) * hh - 50;
          put(f, u0 + 1, u1 - 1, d, d + K, yF + i * hh + 1, yF + (i + 1) * hh - 1, 'front', 'Mặt ngăn kéo', id);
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
      const b = mods[i], h = host(mods, i), R = Math.min(b.w, h.d), d = h.d, L = lv(st, h), right = i > 0 && mods[i - 1]?.t !== 'bo' || i === mods.length - 1 && i > 0, sg = right ? 1 : -1;
      const e = right ? x : x + b.w, o = right ? x + b.w : x;   // e: mép giáp tủ kề, o: mép ngoài
      const cx = e + sg * (b.w - R);   // tâm cung (u), cung bán kính R tâm (cx, d - R)
      const cover = h.t !== 'cao', y0 = h.t === 'treo' ? L.y0 : 0, yh = cover && on(h, 'noc') ? L.top - K : L.top, yb = L.yb;
      const outer = [[e, d], ...(b.w > R ? [[cx, d]] : []), ...arc(cx, d - R, R, 0, Math.PI / 2, sg).slice(1), [o, 0]];
      const inner = [[o - sg * K, 0], ...arc(cx, d - R, R - K, Math.PI / 2, 0, sg), ...(b.w > R ? [[e, d - K]] : [[e, d - K]])];
      poly(f, outer.concat(inner), y0, yh, 'body', 'Hồi bo', id);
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
      mods.forEach((m, i) => { if (m.t === 'bo') return; const cut = {noc: m.t !== 'cao' && [i - 1, i + 1].some(j => mods[j]?.t === 'bo' && on(mods[j], 'noc') && host(mods, j) === m)}; box(f, m, X[i], X[i] + m.w, [wi, i], cut); });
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
      if (eR) R(a - K, a, 0, d, m.t === 'treo' ? L.y0 : 0, yh, 'body', 'Hồi phải');
      if (eL) R(0, d, b - K, b, m.t === 'treo' ? L.y0 : 0, yh, 'body', 'Hồi trái');
      const ins = (e1, e2) => [[vb, vb], [a - e2, vb], [a - e2, d], [d, d], [d, b - e1], [vb, b - e1]];
      if (on(m, 'day')) pl(ins(eL, eR), L.yb, L.yb + K, 'Đáy góc');
      if (on(m, 'noc')) pl(cover ? Lp(0, 0) : ins(eL, eR), L.top - K, L.top, cover ? 'Mặt trên góc' : 'Nóc góc');
      if (L.kho != null) pl(ins(eL, eR), L.kho, L.kho + K, 'Đợt kho góc');
      if (vb) { R(0, a - eR, 0, BK, L.yb, yh, 'body', 'Hậu góc'); R(0, BK, BK, b - eL, L.yb, yh, 'body', 'Hậu góc'); }
      if (m.t !== 'treo' && on(m, 'chan')) { const s = d - S.back; R(s - K, a - eR, s - K, s, 0, L.yb, 'plinth', 'Chân'); R(s - K, s, s, b - eL, 0, L.yb, 'plinth', 'Chân'); }
      if (m.t === 'cao' && on(m, 'tr')) { R(d, a, d, d + K, L.top, st.ceil, 'cap', 'Trương'); R(d, d + K, d + K, b, L.top, st.ceil, 'cap', 'Trương'); }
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

  // ---------- 2D: mặt đứng từng tường + mặt bằng, chiếu từ khối 3D ----------
  const CLS = b => b.k === 'front' ? 'kb-door' : b.k === 'cap' ? 'kb-cap' : b.k === 'plinth' ? 'kb-plinth' : 'kb-panel';
  const toUV = (f, x, z) => { const px = x - f.o[0], pz = z - f.o[1]; return [f.a[0] * px + f.a[1] * pz, f.d[0] * px + f.d[1] * pz]; };
  const mKey = m => m ? String(m) : '';
  function elev(st, wi, M, sel) {
    const f = frame(st, wi), W = st.walls[wi].len, Hc = st.ceil, Y = y => Hc - y, o = [];
    o.push('<rect x="0" y="0" width="' + W + '" height="' + Hc + '" class="kb-wall"/>');
    const mine = M.filter(b => b.k !== 'wall').map(b => { const P = b.pl || [[b.x[0], b.z[0]], [b.x[1], b.z[1]], [b.x[0], b.z[1]], [b.x[1], b.z[0]]], uv = P.map(p => toUV(f, p[0], p[1]));
      return {b, u: [Math.min(...uv.map(p => p[0])), Math.max(...uv.map(p => p[0]))], v: [Math.min(...uv.map(p => p[1])), Math.max(...uv.map(p => p[1]))]}; })
      .filter(q => q.v[1] > 1 && q.v[0] < 1300 && q.u[1] > -1 && q.u[0] < W + 1 && (q.b.m?.[0] === wi || q.b.m?.[0] === 'c'))
      .sort((p, q) => p.v[1] - q.v[1]);
    const groups = new Map();
    for (const q of mine) { const k = mKey(q.b.m); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q); }
    for (const [k, list] of groups) {
      const isSel = sel && mKey(sel) === k;
      o.push('<g class="kb-m' + (isSel ? ' is-sel' : '') + '" data-mod="' + k + '">' + list.map(({b, u}) => '<rect x="' + n(u[0]) + '" y="' + n(Y(b.y[1])) + '" width="' + n(u[1] - u[0]) + '" height="' + n(b.y[1] - b.y[0]) + '" class="' + CLS(b) + '"/>').join(''));
      // kí hiệu mở cánh: nét đứt từ 2 góc phía tay nắm về giữa cạnh bản lề
      for (const {b, u} of list.filter(q => q.b.n === 'Mặt ngăn kéo')) o.push('<path class="kb-sym" d="M' + n(u[0]) + ' ' + n(Y(b.y[0])) + 'L' + n(u[1]) + ' ' + n(Y(b.y[1])) + 'M' + n(u[0]) + ' ' + n(Y(b.y[1])) + 'L' + n(u[1]) + ' ' + n(Y(b.y[0])) + '"/>');   // kéo: chéo
      for (const {b, u} of list.filter(q => q.b.n === 'Cánh')) { const h = b.hl === 'r' ? u[1] : u[0], g = b.hl === 'r' ? u[0] : u[1], ym = (b.y[0] + b.y[1]) / 2;
        o.push('<path class="kb-sym" d="M' + n(g) + ' ' + n(Y(b.y[0])) + 'L' + n(h) + ' ' + n(Y(ym)) + 'L' + n(g) + ' ' + n(Y(b.y[1])) + '"/>'); }
      o.push('</g>');
    }
    // kích thước: rộng từng module (dưới sàn), tổng tường, cao độ mép phải
    const X = xs(st, wi), mods = st.walls[wi].mods, cut = uniq([0, start(st, wi), ...X, ...(X.length ? [X.at(-1) + mods.at(-1).w] : []), W]).filter(v => v >= 0 && v <= W).sort((a, b) => a - b);
    o.push(chainH(cut, Y(0), Y(-150)), dim(0, Y(0), W, Y(0), 'h', Y(-300)));
    const lvls = uniq([0, Hc, ...mods.filter(m => m.t !== 'bo').flatMap(m => { const L = lv(st, m); return [L.y0, L.yb, L.top, ...(L.kho != null ? [L.kho] : [])]; })]).sort((a, b) => a - b);
    o.push(chainV(lvls.map(Y), W, W + 150));
    o.push('<text x="' + n(W / 2) + '" y="' + n(Y(Hc) - 220) + '" class="kb-dim kb-ttl" style="font-size:90px">MẶT ĐỨNG ' + WN(wi).toUpperCase() + '</text>');
    return o.join('');
  }
  function plan(st, M, sel) {
    const o = [], P = b => b.pl || [[b.x[0], b.z[0]], [b.x[1], b.z[0]], [b.x[1], b.z[1]], [b.x[0], b.z[1]]];
    const list = M.filter(b => b.k !== 'plinth').sort((p, q) => p.y[1] - q.y[1]);
    for (const b of list) o.push('<path d="M' + P(b).map(p => n(p[0]) + ' ' + n(p[1])).join('L') + 'Z" class="' + (b.k === 'wall' ? 'kb-wallp' : CLS(b)) + (sel && mKey(b.m) === mKey(sel) ? ' is-sel' : '') + '"' + (b.m ? ' data-mod="' + mKey(b.m) + '"' : '') + '/>');
    const L0 = st.walls[0].len;
    o.push(dim(0, -100, L0, -100, 'h', -400));
    if (st.shape === 'L') o.push(dim(-100, 0, -100, st.walls[1].len, 'v', -400));
    o.push('<text x="' + n(L0 / 2) + '" y="' + n((st.shape === 'L' ? st.walls[1].len : 1200) + 350) + '" class="kb-dim kb-ttl" style="font-size:90px">MẶT BẰNG</text>');
    return o.join('');
  }
  function drawSvg(st, sel) {
    const M = model(st), A = act(st), GAP = 900, Hc = st.ceil, L1 = st.shape === 'L' ? st.walls[1].len : 1200;
    const ex = []; let x = 0;
    for (const wi of [...A].reverse()) { ex[wi] = x; x += st.walls[wi].len + GAP; }   // tường 2 bên trái, tường 1 bên phải (nhìn từ trong phòng)
    const yE = -(Hc + 900), PX = ex[0];
    const body = A.map(wi => '<g data-layer="elev" data-wall="' + wi + '" transform="translate(' + ex[wi] + ' ' + yE + ')">' + elev(st, wi, M, sel) + '</g>').join('') +
      '<g data-layer="plan" transform="translate(' + PX + ' 400)">' + plan(st, M, sel) + '</g>';
    const W = x - GAP, x0 = -700, y0 = yE - 600, w = W + 1600, h = -y0 + 400 + L1 + 800;
    return '<svg viewBox="' + [x0, y0, w, h].map(n).join(' ') + '" data-vb="' + [x0, y0, w, h].map(n).join(' ') + '" role="img" aria-label="Tủ module: mặt đứng, mặt bằng">' + body + '</svg>';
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
      hint: 'Bấm module bên trái để thêm vào tường đang chọn (sau tủ đang chọn) · bấm tủ trên hình / 3D để sửa: kích thước, bật tắt chân / hồi / nóc / đáy / hậu / trương / kho / cánh, thêm đợt, chia hồi',
      bar: '<div class="kb-seg" role="group" aria-label="Dạng"><button type="button" data-shape="I">Chữ I</button><button type="button" data-shape="L">Chữ L</button></div>' +
        '<label>Tường 1 <input type="number" data-len="0" step="50" min="300" max="12000"></label><label data-lw="1">Tường 2 <input type="number" data-len="1" step="50" min="300" max="12000"></label>' +
        '<label>Trần <input type="number" data-ceil step="10" min="' + M0.ceilMin + '" max="' + M0.ceilMax + '"></label>' +
        '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="corner" title="Khối góc chữ L ở góc tường 1 – tường 2">Khối góc</button>',
      state: () => st, full: () => drawSvg(st, null), onDelete: () => { if (sel) del(); },
      load: x => { st = normalize(x); sel = null; commit(); },
      reset: () => { st = normalize(sample()); sel = null; commit(); },
      model: () => model(st).map(b => sel && mKey(b.m) === mKey(sel) && b.k !== 'wall' ? {...b, on: 1} : b),
      name3: m => m?.[0] === 'c' ? 'Khối góc' : (st.walls[m[0]]?.mods[m[1]] ? WN(m[0]) + ' #' + (m[1] + 1) + ' ' + TYPES[st.walls[m[0]].mods[m[1]].t].s : ''),
      pick: m => { sel = m && (m[0] === 'c' || st.walls[m[0]]?.mods[m[1]]) ? (m[0] === 'c' ? ['c'] : [m[0], m[1]]) : null; if (sel && sel[0] !== 'c') cur = sel[0]; render(); },
    });
    st = U.initial() || normalize(sample());
    const {q, draw, say} = U;
    const selMod = () => !sel ? null : sel[0] === 'c' ? corner(st) && {...corner(st), t: corner(st).k} : st.walls[sel[0]]?.mods[sel[1]];
    const partBtns = (m, t) => TYPES[t].parts.map(p => '<button type="button" data-part="' + p + '"' + (m.off.includes(p) ? '' : ' class="is-on"') + '>' + PART[p] + '</button>').join('');
    function insp() {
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
        '<h4>Thùng tủ</h4><div class="kb-pal-list kb-pal-tall">' + Object.entries(TYPES).map(([k, t]) => '<button type="button" data-add="' + k + '" title="Thêm ' + t.name.toLowerCase() + ' vào ' + WN(cur).toLowerCase() + '">' + t.name + '<small>' + (t.d ? t.w + '×' + (t.h || 'trần') + '×' + t.d : 'R ' + t.w) + '</small></button>').join('') + '</div>' +
        '<h4>Trong thùng (tủ đang chọn)</h4><div class="kb-pal-list kb-pal-lo"><button type="button" data-ins="dot">Đợt<small>giữa khoang trống</small></button><button type="button" data-ins="chia">Chia hồi<small>giữa khoang rộng</small></button><button type="button" data-ins="cdot">Chia đợt<small>đợt cách đều</small></button><button type="button" data-ins="nk">Ngăn kéo<small>mặt ' + S.nkH + ', từ đáy lên</small></button></div>';
      q('.kb-insp').innerHTML = insp();
      const wn = warnings(st), used = act(st).map(wi => WN(wi) + ' ' + st.walls[wi].mods.reduce((s, m) => s + m.w, 0) + '/' + (limit(st, wi) - start(st, wi)));
      U.show({warn: wn, svg: drawSvg(st, sel), info: used.join(' · ') + ' · trần ' + st.ceil});
      q('.kb-sum').innerHTML = '<table class="kb-table"><thead><tr><th>Vị trí</th><th>Module</th><th>R × C × S</th><th>Cánh</th><th>Đợt</th><th>Chia</th><th>Ngăn kéo</th></tr></thead><tbody>' +
        rows(st).map((x, i) => '<tr class="kb-w' + (i % 2) + '"><td>' + x.nm + '</td><td>' + esc(x.t) + '</td><td>' + x.size + '</td><td>' + x.dr + '</td><td>' + (x.dot || '') + '</td><td>' + (x.chia || '') + '</td><td>' + (x.nk || '') + '</td></tr>').join('') + '</tbody></table>';
    }
    function commit() { U.save(st); render(); }
    function del() { if (!sel) return; if (sel[0] === 'c') st.corner = null; else st.walls[sel[0]].mods.splice(sel[1], 1); sel = null; commit(); }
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
    rootEl.addEventListener('click', e => {
      const t = e.target, b = t.closest('button');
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
      if (draw.contains(t) && !g) { sel = null; return render(); }
    });
    rootEl.addEventListener('change', e => {
      const t = e.target, m = selMod();
      if (t.dataset.len != null) { st.walls[+t.dataset.len].len = clamp(t.value, 300, 12000); return commit(); }
      if (t.hasAttribute('data-ceil')) { st.ceil = clamp(t.value, M0.ceilMin, M0.ceilMax); return commit(); }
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
  const api = {TYPES, S, sample, normalize, encode, decode, model, warnings, drawSvg, rows, summary, lv, host, limit, mount};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDModule = api;
})(typeof window !== 'undefined' ? window : globalThis);
