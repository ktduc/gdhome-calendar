/* Tủ module (/ban-ve-tu loại "Tủ module"): dựng tủ từ module cấu kiện cơ bản – thùng tủ cao (kịch trần), tủ thấp, tủ treo,
   khối góc chữ L, hồi bo góc; trong thùng đặt đợt / chia hồi; cánh mở tự chia (≤ 650 / cánh). Mỗi thành phần (chân, hồi, nóc, đáy,
   hậu, trương, kho, cánh) bật / tắt được. Mô hình 3D là gốc (model), mặt đứng + mặt bằng chiếu từ khối 3D.
   Mục đích: lõi dựng chung để sau này tủ áo / tủ bếp / tủ khác ghép từ cùng bộ module. Nạp sau tu-core.js, tu-3d.js. */
(function (root) {
  const C = root.GDCabinet || (typeof require !== 'undefined' ? require('./tu-core.js') : null);
  const KH = root.GDKhoang || (typeof require !== 'undefined' ? require('./khoang.js') : null);   // luật khoang dùng chung với plugin SketchUp (đợt chỉnh thông thủy, ngăn kéo trong cánh)
  const {n, clamp, esc, dim, chainH, chainV, uniq} = C;
  const M0 = C.method, K = M0.panel, BK = 8;   // ván 18, hậu 8
  const KEY = 'gd-tu-module';
  // quy chuẩn module (mm): tủ cao kịch trần – trương 40, chân 80, kho 500 tính từ trương xuống; tủ thấp không trương; tủ treo không chân
  const ARCN = 24;   // số đoạn cung bo góc (plugin SketchUp dựng khối bao trùng các đoạn này)
  const S = {tr: 40, chan: 80, kho: 500, door: 650, doorH: 2400, dMin: 300, back: 18, board: [1200, 2400], nkH: 200, nkW: 900};   // ngăn kéo: mặt cao 200, rộng > 900 thì cảnh báo
  const TYPES = {
    cao: {name: 'Tủ cao kịch trần', s: 'Tủ cao', w: 1200, d: 600, parts: ['chan', 'hoiL', 'hoiR', 'noc', 'day', 'hau', 'tr', 'kho', 'canh']},
    thap: {name: 'Tủ thấp', s: 'Tủ thấp', w: 1200, d: 400, h: 850, parts: ['chan', 'hoiL', 'hoiR', 'noc', 'day', 'hau', 'canh', 'da']},
    treo: {name: 'Tủ treo (kệ tivi / bàn treo)', s: 'Tủ treo', w: 1200, d: 350, h: 300, e: 250, parts: ['hoiL', 'hoiR', 'noc', 'day', 'hau', 'canh']},
    bo: {name: 'Hồi bo góc (R = rộng, theo tủ kề)', s: 'Bo góc', w: 100, parts: ['day', 'noc', 'hau']},
  };
  const PART = {chan: 'Chân', hoiL: 'Hồi trái', hoiR: 'Hồi phải', noc: 'Nóc / mặt trên', day: 'Đáy', hau: 'Hậu', tr: 'Trương', kho: 'Kho 500', canh: 'Cánh', da: 'Mặt đá'};   // da: tủ thấp có mặt đá (bật riêng, mặc định tắt – cờ m.da)
  const KINDS = ['cao', 'thap', 'treo'];
  // module lắp trong thùng: đợt (cao tự đặt), chia hồi (cách trái), chia đợt đều (at = số đợt / khoang), ngăn kéo (at = số ngăn, h = cao mặt mỗi ngăn, xếp từ đáy lên)
  // nkt: ngăn kéo trong cánh (at = số ngăn, c = khoang thứ c tính từ trái, 0 = mọi khoang) – mặt phẳng lùi, phía bản lề có tấm chặn + hồi phụ
  const INS = {dot: 'Đợt cao', chia: 'Chia hồi cách trái', cdot: 'Chia đều số đợt', nk: 'Số ngăn kéo', nkt: 'Ngăn kéo trong cánh'};
  // quy ước chỉnh được theo bản vẽ (st.qu, ô trống = chuẩn GD) – cùng bộ số với tab Cài đặt của plugin
  const QU = [['tr', 'Trương', 40, 0, 600], ['chan', 'Chân', 80, 0, 300], ['kho', 'Kho', 500, 200, 1200], ['door', 'Cánh rộng ≤', 650, 300, 1200], ['nkH', 'Mặt ngăn kéo cao', 200, 100, 600],
    ['nkmax', 'Đỉnh ngăn kéo ≤ (so sàn)', 1300, 600, 2400], ['mat', 'Mặt NK trong lùi sau mặt cánh', 70, 30, 200], ['nw', 'Tấm chặn bản lề rộng', 45, 40, 50], ['blp', 'Tấm chặn lùi – cánh phủ', 90, 60, 200], ['bll', 'Tấm chặn lùi – cánh lọt', 110, 60, 200], ['dl', 'Đợt di động lùi', 20, 0, 100]];
  const Q = st => { const o = {...S}; for (const [k, , d] of QU) o[k] = st?.qu?.[k] ?? d; return o; };
  const WN = i => i === 3 ? 'Đảo' : 'Tường ' + (i + 1);
  // hình dạng như tủ bếp: tường 1 thẳng, tường 2 bên trái (L / U) hoặc đối diện (song song), tường 3 bên phải (U); đảo (wi 3) đứng giữa phòng
  const SHAPES = {I: 'Chữ I', L: 'Chữ L', U: 'Chữ U', II: 'Song song'};
  const HS = M0.hs;
  const BSK = C.setup.bs, BST = [0, 20, 10, 10], ST = 20, SLAB = 2400, BSL = 2440;   // đá mặt dày 20, đua 20; ốp đá 20, gạch / kính 10; khổ đá 2400, kính 2440
  const MATS = C.setup.mats;   // trên = tủ treo (trống thì theo dưới); tủ cao theo dưới

  // ---------- phương án ----------
  const mod = (t, o = {}) => ({t, w: TYPES[t].w, ...(TYPES[t].d ? {d: TYPES[t].d} : {}), ...(TYPES[t].h ? {h: TYPES[t].h} : {}), ...(TYPES[t].e != null ? {e: TYPES[t].e} : {}), off: [], ins: [], ...o});
  const sample = () => ({shape: 'L', ceil: M0.ceil, corner: {k: 'cao', a: 1000, b: 1000, d: 600, off: [], ins: []},
    walls: [{len: 4200, mods: [mod('cao'), mod('thap', {w: 1000}), mod('bo', {w: 300})]}, {len: 3000, mods: [mod('bo', {w: 300}), mod('treo', {w: 1500})]}]});
  const normMod = (x, wall) => {
    const t = TYPES[x?.t] ? x.t : 'cao', T = TYPES[t], o = {t, w: clamp(x.w ?? T.w, t === 'bo' ? 50 : 150, 3000), off: (Array.isArray(x.off) ? x.off : []).filter(p => PART[p]), ins: []};
    if (t !== 'bo') { o.d = clamp(x.d ?? T.d, 150, 1200); if (T.h) o.h = clamp(x.h ?? T.h, 100, 2600); if (T.e != null) o.e = clamp(x.e ?? T.e, 0, 2400); }
    o.ins = (Array.isArray(x.ins) ? x.ins : []).slice(0, 40).filter(i => i && INS[i.t]).map(i => i.t === 'nk' ? {t: 'nk', at: clamp(i.at, 1, 8), h: clamp(i.h ?? S.nkH, 100, 600)} : i.t === 'cdot' ? {t: 'cdot', at: clamp(i.at, 1, 12), ...(Array.isArray(i.g) && i.g.some(v => v != null && v !== '') ? {g: i.g.slice(0, 12).map(v => v == null || v === '' || !isFinite(+v) ? null : clamp(v, 0, 3000))} : {})} : i.t === 'nkt' ? {t: 'nkt', at: clamp(i.at, 1, 6), c: clamp(i.c ?? 0, 0, 9)} : {t: i.t, at: clamp(i.at, 0, 3000)});
    if (x.dn) o.dn = clamp(x.dn, 1, 8);
    // fc: kiểu từng ô cánh 'hàng,cột' (hàng 0 dưới / 1 kho; cột theo chia hồi người đặt): c cánh mở · n1..n6 ngăn kéo · h để hở; không có = tự động
    if (x.fc && typeof x.fc === 'object') { const fc = {}; for (const [k, v] of Object.entries(x.fc).slice(0, 40)) if (/^[01],\d$/.test(k) && /^(c|h|n[1-6])$/.test(v)) fc[k] = v; if (Object.keys(fc).length) o.fc = fc; }
    if (x.da && t === 'thap') o.da = 1;
    if (x.ch != null) o.ch = clamp(x.ch, 0, 300);   // cao chân riêng (mặc định S.chan)
    if (x.trh != null) o.trh = clamp(x.trh, 0, 600);   // cao trương riêng (mặc định S.tr) – phào cổ trần
    if (x.cl != null) o.cl = clamp(x.cl, 0, 200);   // chân lùi sau mặt cánh (không có = chân thụt S.back sau thùng)
    if (x.cp) o.cp = 1;   // chân phủ: chân chạy hết rộng phủ 2 hồi, hồi khấu theo chân
    if (Array.isArray(x.fx)) { const fx = ['w', 'h', 'd'].filter(a => x.fx.includes(a)); if (fx.length) o.fx = fx; }   // chiều cố định (mẫu tủ của tôi gắn tag "cố định")
    if (x.mn) o.mn = String(x.mn).slice(0, 60);   // tên mẫu đã chèn
    if (Array.isArray(x.hb)) o.hb = [clamp(x.hb[0], 3, 18), clamp(x.hb[1], 0, 50)];   // hậu [dày, lùi từ lưng thùng]; lùi > 0: hậu lọt giữa đáy – nóc, đáy / nóc chạy hết sâu
    return o;
  };
  function normalize(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const walls = [0, 1, 2, 3].map(i => { const w = s.walls?.[i] || {}; return {len: clamp(w.len ?? [4200, 3000, 3000, 1500][i], 300, 12000), mods: (Array.isArray(w.mods) ? w.mods : []).slice(0, 30).map(normMod)}; });
    const c = s.corner && typeof s.corner === 'object' ? s.corner : null, shape = Object.hasOwn(SHAPES, s.shape) ? s.shape : 'L', op = s.opt || {}, b = s.bs || {};
    const arr = (a, k) => (Array.isArray(a?.[k]) ? a[k] : []).slice(0, 10).map(x => clamp(x, 0, 12000)).sort((p, q) => p - q);
    return {shape, ceil: clamp(s.ceil ?? M0.ceil, M0.ceilMin, M0.ceilMax), walls,
      island: !!s.island && shape !== 'II', aisle: clamp(s.aisle ?? 1200, 800, 3000), ix: s.ix == null || s.ix === '' ? null : clamp(s.ix, 0, 9000),
      ends: [0, 1, 2].map(i => (+s.ends?.[i] || 0) & 3), own: [0, 1].map(i => s.own?.[i] ? 1 : 0),   // own[0]: góc trái tường 2 giữ góc · own[1]: góc phải tường 3 giữ góc (0 = tường 1)
      bs: {k: [0, 1, 2, 3].includes(+b.k) ? +b.k : 0, h: clamp(b.h ?? 600, 100, 1200), c: /^#[0-9a-f]{6}$/i.test(b.c || '') ? b.c : '#e3eaec', tw: clamp(b.tw ?? 300, 50, 1200), th: clamp(b.th ?? 600, 50, 1200), m: clamp(b.m ?? 2, 0, 10)},
      jt: {ct: [0, 1, 2, 3].map(i => arr(s.jt?.ct, i)), bs: [0, 1, 2].map(i => arr(s.jt?.bs, i))},   // mạch mặt đá / mạch ốp tự đặt (mm từ đầu trái dãy), trống = tự chia
      corner: c ? {k: KINDS.includes(c.k) ? c.k : 'cao', a: clamp(c.a ?? 1000, 400, 2000), b: clamp(c.b ?? 1000, 400, 2000), d: clamp(c.d ?? 600, 250, 900), off: (Array.isArray(c.off) ? c.off : []).filter(p => PART[p]), ins: [],
        ...(() => { const x = normMod({...c, t: KINDS.includes(c.k) ? c.k : 'cao', w: 1000}), o = {}; for (const k of ['h', 'e', 'ch', 'trh', 'cl', 'cp', 'hb']) if (c[k] != null && x[k] != null) o[k] = x[k]; return o; })()} : null,   // cao / cách sàn / chân / trương / hậu riêng (plugin SketchUp); web không gửi thì như cũ
      mat: {lb: C.normMat1(s.mat?.lb ?? s.mat?.b), lf: C.normMat1(s.mat?.lf ?? s.mat?.f), ub: C.normMat1(s.mat?.ub), uf: C.normMat1(s.mat?.uf), st: C.normMat1(s.mat?.st)},
      qu: Object.fromEntries(QU.filter(([k]) => s.qu?.[k] != null && s.qu[k] !== '' && isFinite(+s.qu[k])).map(([k, , , a, b]) => [k, clamp(s.qu[k], a, b)])),
      opt: {gap: [0, 2, 3].includes(+op.gap) ? +op.gap : 0, tn: +op.tn === 1 ? 1 : 0, khe: !!op.khe, lot: !!op.lot, pano: !!op.pano, hs: HS[op.hs | 0] != null ? op.hs | 0 : 0},
      // mặt cắt: dọc {k: 'd', w tường, u vị trí dọc tường, f hướng nhìn ±1} · ngang (= mặt bằng cắt) {k: 'n', y cao}
      cuts: (Array.isArray(s.cuts) ? s.cuts : []).slice(0, 8).filter(c => c && (c.k === 'd' || c.k === 'n')).map(c => c.k === 'd' ? {k: 'd', w: [1, 2, 3].includes(c.w) ? c.w : 0, u: clamp(c.u, 0, 12000), f: c.f === -1 ? -1 : 1} : {k: 'n', y: clamp(c.y, 1, 4000)})};
  }
  const encode = st => btoa(unescape(encodeURIComponent(JSON.stringify(st)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const decode = code => { try { return normalize(JSON.parse(decodeURIComponent(escape(atob(String(code).replace(/-/g, '+').replace(/_/g, '/')))))); } catch { return null; } };
  const LU = st => st.shape === 'L' || st.shape === 'U';
  const act = st => [0, ...(st.shape !== 'I' ? [1] : []), ...(st.shape === 'U' ? [2] : []), ...(st.island && st.shape !== 'II' ? [3] : [])];
  const corner = st => LU(st) ? st.corner : null;
  const on = (m, p) => TYPES[m.t].parts.includes(p) && (p === 'da' ? !!m.da : !m.off.includes(p));
  const NWc = st => C.methodOf ? C.methodOf(st).nep : st.opt?.khe ? 20 : 40;   // nẹp góc khối góc: khe móc 20 / núm, tay nắm 40 (như tủ bếp)
  const fr = (st, m) => on(m, 'canh') && (!st.opt?.lot || m.nolot) ? K : 0;   // cánh phủ nhô 18 trước thùng; lọt hồi: cánh nằm trong lòng
  // sâu tới mặt cánh của tủ đầu / cuối dãy (bỏ bo) và sâu lớn nhất dãy (trống: 600 + cánh)
  const endD = (st, wi, last) => { const l = st.walls[wi].mods, m = (last ? [...l].reverse() : l).find(m => m.t !== 'bo'); return m ? m.d + fr(st, m) : 600 + K; };
  const rowD = (st, wi) => Math.max(0, ...st.walls[wi].mods.filter(m => m.t !== 'bo').map(m => m.d + fr(st, m))) || 600 + K;
  // tủ kề quyết định loại / sâu / cao của hồi bo góc
  const host = (mods, i) => { for (const j of [i - 1, i + 1, i - 2, i + 2]) if (mods[j] && mods[j].t !== 'bo') return mods[j]; return mod('thap'); };
  // hình học tủ (cao độ): y0 đáy cả khối (sàn / đáy tủ treo), yb mặt dưới đáy thùng, top đỉnh thùng, kho mặt dưới đợt kho
  function lv(st, m) {
    const k = m.t, y0 = k === 'treo' ? m.e : 0, q = Q(st), top = k === 'cao' ? st.ceil - (on(m, 'tr') ? m.trh ?? q.tr : 0) : y0 + m.h;
    const yb = y0 + (k !== 'treo' && on(m, 'chan') ? m.ch ?? q.chan : 0), kho = k === 'cao' && on(m, 'kho') ? top - q.kho : null;
    return {y0, yb, top, kho};
  }
  // đầu dãy mỗi tường: góc trái do khối góc / tường giữ góc (own[0]) quyết định – tường kia dừng trước (tường 2) hoặc bắt đầu sau (tường 1) sâu dãy giữ góc;
  // góc phải (U) tương tự giữa tường 1 và tường 3. Song song / đảo: chạy hết chiều dài
  function start(st, wi) {
    if (wi === 0) return corner(st) ? corner(st).a : LU(st) && st.own[0] ? endD(st, 1, true) : 0;
    if (wi === 2) return st.own[1] ? 0 : endD(st, 0, true);
    return 0;
  }
  function limit(st, wi) {
    const L = st.walls[wi].len;
    if (wi === 0) return L - (st.shape === 'U' && st.own[1] ? endD(st, 2, false) : 0);
    if (wi === 1 && LU(st)) return L - (corner(st) ? corner(st).b : st.own[0] ? 0 : endD(st, 0, false));
    return L;
  }
  const xs = (st, wi) => { let x = start(st, wi); return st.walls[wi].mods.map(m => { const a = x; x += m.w; return a; }); };
  // khung tường: điểm (u dọc tường nhìn từ trong phòng, v sâu từ tường) -> mặt bằng (x, z). Tường 2 = tường trái, u = 0 ở đầu ngoài
  // tường 3 = tường phải, u = 0 ở góc; song song: tường 2 đối diện cách tường 1 = sâu 2 dãy + lối đi; đảo: mặt cánh quay về tường 1, lưng cách mặt tủ tường 1 = lối đi + sâu đảo
  const islX = st => { const l = st.walls[3].len, a = LU(st) ? rowD(st, 1) : 0, b = st.walls[0].len - (st.shape === 'U' ? rowD(st, 2) : 0); return st.ix == null ? Math.round((a + b - l) / 2) : a + st.ix; };
  const zOpp = (st, wi) => rowD(st, 0) + st.aisle + rowD(st, wi);
  function frame(st, wi) {
    if (wi === 1 && LU(st)) return {o: [0, st.walls[1].len], a: [0, -1], d: [1, 0]};
    if (wi === 1) return {o: [st.walls[1].len, zOpp(st, 1)], a: [-1, 0], d: [0, -1]};
    if (wi === 2) return {o: [st.walls[0].len, 0], a: [0, 1], d: [-1, 0]};
    if (wi === 3) return {o: [islX(st) + st.walls[3].len, zOpp(st, 3)], a: [-1, 0], d: [0, -1]};
    return {o: [0, 0], a: [1, 0], d: [0, 1]};
  }
  // đầu dãy (k 0 trái, 1 phải) là góc thì không có tường đầu; st.ends bit 1 trái, bit 2 phải
  const cornerEnd = (st, wi, k) => wi === 0 ? (k ? st.shape === 'U' : LU(st)) : wi === 1 ? LU(st) && k === 1 : wi === 2 && k === 0;
  const stubs = (st, wi) => wi > 2 ? [] : [0, 1].filter(k => (st.ends[wi] >> k & 1) && !cornerEnd(st, wi, k)).map(k => k ? [st.walls[wi].len, st.walls[wi].len + 100] : [-100, 0]);
  // chia tấm đá / kính dài: mạch tự đặt nằm trong đoạn, trống thì chia đều ≤ khổ
  const joints = (u0, u1, man, max) => { const c = (man || []).filter(x => x > u0 + 50 && x < u1 - 50), k = c.length ? 0 : Math.ceil((u1 - u0) / max) - 1;
    const pts = [u0, ...(c.length ? c : Array.from({length: k}, (_, i) => Math.round(u0 + (u1 - u0) * (i + 1) / (k + 1)))), u1]; return pts.slice(1).map((x, i) => [pts[i], x]); };
  // dãy mặt đá trên 1 tường: các tủ thấp có đá liền nhau cùng cao
  const runs = (st, wi) => { const r = [], X = xs(st, wi); st.walls[wi].mods.forEach((m, i) => { if (!on(m, 'da')) return; const a = X[i], top = lv(st, m).top, d = m.d + fr(st, m), p = r.at(-1);
    if (p && Math.abs(p.u1 - a) < 1 && p.top === top) { p.u1 = a + m.w; p.d = Math.max(p.d, d); } else r.push({u0: a, u1: a + m.w, top, d, i}); }); return r; };
  const at = (f, u, v) => [f.o[0] + f.a[0] * u + f.d[0] * v, f.o[1] + f.a[1] * u + f.d[1] * v];

  // ---------- mô hình 3D ----------
  // khối: x, y, z (mm) · k body / front / cap / plinth / wall · n tên · m [tường, thứ tự] hoặc ['c'] (khối góc) · pl đa giác mặt bằng
  function model(st) {
    const out = [], errs = [], gp = {}, qv = Q(st);
    // đồng bộ cánh theo dãy (lõi C.syncDoors): mọi ô cánh trên 1 tường (kể cả nhánh khối góc) chia cánh gần cùng bề rộng; ô người đặt số cánh giữ nguyên
    const DK = {}, cn = corner(st), cOn = cn && on({...cn, t: cn.k}, 'canh');
    for (const wi of act(st)) { const cells = [], keys = [];
      st.walls[wi].mods.forEach((m, i) => { if (m.t !== 'bo' && on(m, 'canh')) { cells.push({w: m.w - (st.opt.lot ? 2 * K : 0), k: m.dn || 0}); keys.push(wi + ',' + i); } });
      if (cOn && wi < 2) { cells.push({w: (wi ? cn.b : cn.a - NWc(st)) - cn.d - K, kmax: 2}); keys.push('c' + wi); }
      C.syncDoors(cells, qv.door).forEach((k, j) => { DK[keys[j]] = k; }); }
    const put = (f, u0, u1, v0, v1, y0, y1, k, nm, m, extra) => {
      if (u1 - u0 < .5 || v1 - v0 < .5 || y1 - y0 < .5) return;
      const p = at(f, u0, v0), q = at(f, u1, v1);
      const b = {x: [Math.min(p[0], q[0]), Math.max(p[0], q[0])], y: [y0, y1], z: [Math.min(p[1], q[1]), Math.max(p[1], q[1])], k, n: nm, m, ...extra}; out.push(b); return b;
    };
    const poly = (f, P, y0, y1, k, nm, m) => { const W = P.map(([u, v]) => at(f, u, v)); out.push({x: [Math.min(...W.map(p => p[0])), Math.max(...W.map(p => p[0]))], y: [y0, y1], z: [Math.min(...W.map(p => p[1])), Math.max(...W.map(p => p[1]))], k, n: nm, m, pl: W}); };
    // tường minh hoạ
    for (const wi of act(st)) { if (wi === 3) continue; const f = frame(st, wi), L = st.walls[wi].len;
      put(f, wi === 0 && LU(st) ? -100 : 0, L + (wi === 0 && st.shape === 'U' ? 100 : 0), -100, 0, 0, st.ceil, 'wall', 'Tường', null);
      for (const [a, b] of stubs(st, wi)) put(f, a, b, -100, 800, 0, st.ceil, 'wall', 'Tường đầu', null); }
    // cánh mở / mặt ngăn kéo qua lõi C.doorKit – cùng luật tủ bếp (khe hở, khe móc + nẹp chặn, huỳnh pano 8 kiểu, bản lề, núm / tay nắm thanh / sò).
    // Ô cánh truyền vào đã tính lọt hồi (cánh giữa 2 hồi, đáy – nóc) nên lõi nhận lot: false; loại bản lề vẫn theo lọt hồi. side = phía tay nắm.
    const syms = [];
    const kit = (f, m, w, c) => C.doorKit({P: (u0, u1, v0, v1, y0, y1, k, nm) => put(f, u0, u1, v0, v1, y0, y1, k, nm, m), f, O: {...st.opt, lot: false}, hingeLot: st.opt.lot && !m.nolot, sym: q => syms.push({w, m, ...q}), fixFront: !st.opt.lot || !!m.nolot, inset: !!st.opt.lot && !m.nolot, ...c});   // phủ hồi: tấm cố định chạy tới sau lưng cánh (tự che khe) · lọt hồi: ô cánh đã nằm trong thùng
    // cánh chia đều ≤ 650 / cánh; nửa trái bản lề trái (tay nắm phải); tay nắm: cánh cao ngang tầm tay (dọc), cánh trên cao để dưới, cánh thấp để trên
    const doors = (f, u0, u1, y0, y1, v, m, dn, o = {}) => {
      const w = u1 - u0, k = dn || Math.max(1, Math.ceil(w / qv.door)), dw = w / k, edge = y0 < 1000 && y1 > 1500 ? 'v' : y0 >= 1400 ? 'b' : 't';
      const R = kit(f, m, o.w ?? m.cw ?? m[0], {CB: v, a: u0, b: u1, yd: y0, y1, xa: o.xa ?? u0, xb: o.xb ?? u1, up: y0 >= 1400, rail: !!o.rail});   // rail: tấm ngang sau lưng đỉnh ô cánh (che khe móc)
      (o.fx || []).forEach(z => R.addFix(z, 0, 0));
      if (o.nk) { R.door(u0, u1, y0, y1, 'Mặt ngăn kéo', 't', 'r', true); o.dbox(y0 + 20, y1 - 50); return; }   // cánh ngang dẹt -> ngăn kéo
      for (let i = 0; i < k; i++) R.door(u0 + i * dw, u0 + (i + 1) * dw, y0, y1, 'Cánh', edge, k === 1 && o.flip ? 'l' : C.doorSide(i, k));
    };
    // thùng chữ nhật (tủ cao / thấp / treo) tại u0..u1 trên tường f
    // nb: {l, r} bên trái / phải có tủ cao kề (hồi không lộ). Tủ cao = 2 module chồng: thùng dưới (sàn -> Kz) + tủ kho (Kz -> top), mỗi tấm ≤ khổ ván 1200 × 2400;
    // hồi lộ (không có tủ cao kề) của tủ cao băng lên trần
    function box(f, m, u0, u1, id, cut, nb = {}) {
      const L = lv(st, m), d = m.d, hl = on(m, 'hoiL'), hr = on(m, 'hoiR'), cover = m.t !== 'cao' && on(m, 'noc') && !on(m, 'da');   // tủ thấp / treo: mặt trên phủ hồi (có mặt đá: nóc lọt giữa hồi, đá phủ trên)
      const LOT = st.opt.lot && on(m, 'canh') && !m.nolot;   // lọt hồi: cánh / mặt ngăn kéo nằm giữa 2 hồi, giữa đáy – nóc, mặt cánh bằng mặt thùng
      const [bt, bv] = m.hb || [BK, 0], ua = u0 + (hl ? K : 0), ub = u1 - (hr ? K : 0), vb = on(m, 'hau') ? bt + bv : 0, vn = bv ? 0 : vb, yh = cover ? L.top - K : L.top;   // vb: lòng thùng bắt đầu sau hậu · vn: đáy / nóc
      const tall = m.t === 'cao', TL = LOT && tall && on(m, 'tr'), Kz = tall ? L.kho : null, yH0 = m.t === 'treo' ? L.y0 : 0, dF = d + fr(st, m);   // dF: mặt trước cánh
      const fu0 = Math.max(LOT ? ua : u0, nb.f0 ?? -1e9), fu1 = Math.min(LOT ? ub : u1, nb.f1 ?? 1e9), fv = LOT ? d - K : d;   // ô cánh + mặt sau cánh
      const cv = m.cl != null ? dF - m.cl : d - S.back, cvK = cv - K;   // mặt trước / sau chân
      const yH = m.cp && m.t !== 'treo' && on(m, 'chan') ? L.yb : yH0;   // chân phủ: hồi đứng trên chân, khấu phần sau chân xuống sàn
      const hoi = (a, b, nm, exp) => { if (yH > yH0) put(f, a, b, 0, cvK, yH0, yH, 'body', nm, id); if (Kz != null) { put(f, a, b, 0, d, yH, Kz, 'body', nm, id); put(f, a, b, 0, d, Kz, exp ? st.ceil : L.top, 'body', nm + ' kho', id); } else put(f, a, b, 0, d, yH, tall && exp ? st.ceil : yh, 'body', nm, id); };
      if (hl) hoi(u0, u0 + K, 'Hồi trái', !nb.l);
      if (hr) hoi(u1 - K, u1, 'Hồi phải', !nb.r);
      if (on(m, 'day')) put(f, ua, ub, vn, d, L.yb, L.yb + K, 'body', 'Đáy', id);
      if (on(m, 'noc') && !cut?.noc) { if (cover) put(f, u0, u1, 0, dF, L.top - K, L.top, 'body', 'Mặt trên', id); else put(f, ua, ub, vn, TL ? fv : d, L.top - K, L.top, 'body', 'Nóc', id); }   // lọt hồi tủ cao có trương: cánh phủ cả nóc, nóc dừng sau lưng cánh
      const hK = bv ? K : 0;   // hậu lọt: nằm giữa đáy và nóc
      if (Kz != null) { put(f, ua, ub, vn, LOT ? d - K - (st.opt.khe ? K : 0) : d, Kz - K, Kz, 'body', 'Nóc thùng dưới', id); put(f, ua, ub, vn, LOT ? d - K - (st.opt.khe ? K : 0) : d, Kz, Kz + K, 'body', 'Đáy kho', id);   /* lọt hồi: tấm giữa 2 hàng cánh lùi sau cánh – chỉ hồi / đáy / nóc ngoài lộ */ if (vb) { put(f, ua, ub, bv, bv + bt, L.yb + hK, Kz - hK, 'body', 'Hậu', id); put(f, ua, ub, bv, bv + bt, Kz + hK, L.top - hK, 'body', 'Hậu kho', id); } }
      else if (vb) put(f, ua, ub, bv, bv + bt, L.yb + hK, bv ? (cover ? yh : L.top - K) : yh, 'body', 'Hậu', id);
      if (m.t !== 'treo' && on(m, 'chan')) put(f, m.cp ? u0 : ua, m.cp ? u1 : ub, cv - K, cv, 0, L.yb, 'body', 'Chân', id);   // chân cùng vật liệu thùng, thụt 18 sau thùng (hoặc m.cl sau mặt cánh)
      if (tall && on(m, 'tr')) { put(f, Math.max(nb.t0 ?? -1e9, dF - K < d - .5 && hl && !nb.l ? ua : u0), dF - K < d - .5 && hr && !nb.r ? ub : u1, dF - K, dF, L.top, st.ceil, 'cap', 'Trương', id); put(f, Math.max(nb.t0 ?? -1e9, ua), ub, dF - K - 50, dF - K, L.top, L.top + K, 'body', 'Thanh liên kết trương', id); }   // nẹp gia cố rộng 50   // thanh nằm trên nóc bắt vít trương
      // chia hồi: tấm đứng từ đáy tới nóc (hoặc nóc thùng dưới); đợt: cả lòng giữa 2 hồi / chia kề nhau, lùi 20 sau mặt trước
      const y1 = Kz != null ? Kz - K : L.top - K, yF = LOT ? L.yb + K : m.t === 'treo' ? L.y0 : L.yb;   // yF: mép dưới mặt cánh / mặt ngăn kéo
      // ngăn kéo: xếp từ đáy lên, mặt phủ cả rộng tủ; thùng gỗ (hồi, đầu, hậu, đáy 9) trên ray bi 13 mỗi bên; trên cùng 1 đợt cố định ngăn với khoang cánh
      const ua0 = ua, ub0 = ub;
      // thùng ngăn kéo gỗ trên ray bi 13 mỗi bên (hồi, đầu, hậu, đáy 9)
      const dbox = (z0, z1, A = Math.max(ua0, fu0), Bb = Math.min(ub0, fu1)) => { z1 = Math.min(z1, z0 + 350); const ua = A, ub = Bb, a2 = ua + 13, b2 = ub - 13, FK = fv - (st.opt.khe ? K : 0), RL = Math.max(250, Math.floor((FK - vb - 40) / 50) * 50), v1 = FK - 2, v0 = v1 - RL; if (z1 - z0 < 60) return;   // khe móc: thùng ngăn kéo sau nẹp chặn
        put(f, ua, a2, v0, v1, z0 + 30, z0 + 45, 'acc', 'Ray bi', id); put(f, b2, ub, v0, v1, z0 + 30, z0 + 45, 'acc', 'Ray bi', id);
        put(f, a2, a2 + K, v0, v1, z0, z1, 'body', 'Hồi ngăn kéo', id); put(f, b2 - K, b2, v0, v1, z0, z1, 'body', 'Hồi ngăn kéo', id);
        put(f, a2 + K, b2 - K, v1 - K, v1, z0, z1, 'body', 'Đầu ngăn kéo', id); put(f, a2 + K, b2 - K, v0, v0 + K, z0 + 19, z1, 'body', 'Hậu ngăn kéo', id);
        put(f, a2 + K, b2 - K, v0, v1 - K, z0 + 10, z0 + 19, 'body', 'Đáy ngăn kéo', id); };
      const nk = m.ins.find(i => i.t === 'nk'), nkN = nk ? nk.at : 0, yz = nk ? Math.min(yF + nkN * nk.h, y1) : yF;
      if (nk) {
        const hh = (yz - yF) / nkN, NK = kit(f, id, id.cw ?? id[0], {CB: fv, a: fu0, b: fu1, yd: yF, y1: yz, xa: ua, xb: ub, rail: !LOT && yz < y1 - K}), a2 = ua + 13, b2 = ub - 13, RL = Math.max(250, Math.floor((fv - vb - 40) / 50) * 50), v1 = fv - 2, v0 = v1 - RL;
        for (let i = 0; i < nkN; i++) {
          const z0 = Math.max(yF + i * hh, L.yb + K) + 20, z1 = yF + (i + 1) * hh - 50;
          NK.door(fu0, fu1, yF + i * hh, yF + (i + 1) * hh, 'Mặt ngăn kéo', 't', 'r', true);   // mặt ngăn kéo liền cánh trên (khe 0), đợt trên ngăn kéo lùi sau mặt
          if (z1 - z0 < 60) continue;
          dbox(z0, z1);
        }
        if (yz < y1 - K) put(f, ua, ub, vb, fv - (LOT && st.opt.khe ? K : 0), yz - K, yz, 'body', 'Đợt trên ngăn kéo', id);   // che ngăn kéo + để đồ, không lộ ra ngoài mặt cánh
      }
      const yA = nk ? yz : L.yb + K;
      const cs = m.ins.filter(i => i.t === 'chia').map(i => u0 + i.at).filter(u => u > ua + K && u < ub - K).sort((a, b) => a - b);
      // số cánh lẻ > 1: cánh giữa bắt bản lề ở mép chung với cánh trái -> tự thêm chia hồi ở đó (cả tầng kho)
      // khe móc: chia lệch về cánh trái để che luôn khe đứng của cánh trái (20) – bản lề cánh giữa vẫn bắt được
      const dn = m.dn || DK[id.join()] || 0, dk = on(m, 'canh') ? dn || Math.max(1, Math.ceil((fu1 - fu0) / qv.door)) : 1;
      // chia hồi dừng sau lưng cánh (lọt hồi: cánh nằm trong thùng) và sau nẹp chặn khe móc
      const ve = fv - (st.opt.khe ? K : 0);
      const top = cover || LOT && !TL ? L.top - K : L.top, kl = 0, dz = nk ? yz : yF;   // dz: mép dưới ô cánh phía trên ngăn kéo
      const rt = !(cover || LOT) && on(m, 'noc');   // đỉnh ô cánh có nóc sau lưng cánh
      // cánh ngang dẹt (rộng 1 cánh / cao > 2) mặc định = ngăn kéo phủ cả ô; ô dưới có chia / đợt người đặt thì giữ cánh
      const flat = (a, b) => on(m, 'canh') && b - a > 100 && (fu1 - fu0) / dk / (b - a) > 2;
      const nLo = (L.kho != null ? flat(dz, L.kho - kl) : flat(dz, top)) && !m.ins.some(i => /^(chia|dot|cdot)$/.test(i.t)), nKo = L.kho != null && flat(L.kho + kl, top);
      // cánh theo cặp (lõi C.doorSide): mép chung 2 cặp có 2 bản lề -> tự thêm chia hồi ở đó (cả tầng kho), trừ khi đã có chia hồi gần
      // ô cánh theo lựa chọn (m.fc): hàng nào có chọn thì dựng từng ô giữa các chia hồi người đặt – mỗi ô tự động / cánh mở / ngăn kéo n / để hở
      const csU = [...cs], CR = new Map(), cellKind = (r, c, fa, fb, y0, y1) => { const v = m.fc?.[r + ',' + c]; if (v) return v; const kc = Math.max(1, Math.ceil((fb - fa) / qv.door)); return (fb - fa) / kc / (y1 - y0) > 2 ? 'n1' : 'c'; };
      if (on(m, 'canh') && m.fc) for (const [y0, y1r, r, c0, c1] of L.kho != null ? [[dz, L.kho - kl, 0, yA, y1], [L.kho + kl, top, 1, Kz + K, L.top - K]] : [[dz, top, 0, yA, y1]]) {
        if (y1r - y0 <= 100 || !Object.keys(m.fc).some(k => +k[0] === r)) continue;
        const cells = csU.concat([null]).map((u, c) => { const a = c ? csU[c - 1] + K / 2 : ua, b = u != null ? u - K / 2 : ub, fa = c ? csU[c - 1] : fu0, fb = u != null ? u : fu1; /* lọt hồi cũng vậy: cánh giáp nhau giữa chia hồi, chia hồi lùi sau cánh */ return {c, a, b, fa, fb, y0, y1: y1r, kind: cellKind(r, c, fa, fb, y0, y1r)}; });
        CR.set(r, cells);
        if (r === 1) csU.forEach(u => put(f, u - K / 2, u + K / 2, vb, ve, c0, c1, 'body', 'Chia hồi', id));   // hàng kho chia theo ô
        for (const q of cells) if (q.kind === 'c') for (const u of C.hingeEdges(q.fa, q.fb, Math.max(1, Math.ceil((q.fb - q.fa) / qv.door)))) { if (r === 0) cs.push(u); else put(f, u - K / 2, u + K / 2, vb, ve, c0, c1, 'body', 'Chia hồi', id); }
      }
      for (const u of C.hingeEdges(fu0, fu1, dk)) if (!cs.some(x => Math.abs(x - u) < 30)) { if (!nLo && !CR.has(0)) cs.push(u); if (Kz != null && !nKo && !CR.has(1)) put(f, u - K / 2, u + K / 2, vb, ve, Kz + K, L.top - K, 'body', 'Chia hồi', id); }
      cs.sort((a, b) => a - b);
      cs.forEach(u => put(f, u - K / 2, u + K / 2, vb, ve, yA, y1, 'body', 'Chia hồi', id));
      const edges = [ua, ...cs.flatMap(u => [u - K / 2, u + K / 2]), ub];
      const nc = edges.length / 2, colOf = u => cs.filter(x => x < u).length, vD = Math.min(d - qv.dl, ve - 2);   // đợt di động lùi qv.dl sau mặt trước thùng
      const dots = m.ins.filter(i => i.t === 'dot').map(i => ({y: L.yb + i.at, c: colOf(u0 + (i.u ?? (ua + ub) / 2 - u0))})).filter(x => x.y > yA && x.y + K < y1);
      // ngăn kéo trong cánh – luật khoang.js (chung plugin): toạ độ khoang (x dọc tường, y sâu tính từ mặt trước cánh dF, z cao) ↔ (u, v, y) của tường
      const base = Array(nc).fill(yA), nt = m.ins.find(i => i.t === 'nkt');
      if (nt && KH) {
        const rT = L.kho != null ? L.kho - kl : top, DR = [];   // cánh hàng dưới: [a, b, mo] – mo = phía bản lề (tay nắm phải -> bản lề trái)
        const push = (a, b, k, fl) => { for (let i = 0; i < k; i++) { const sd = k === 1 && fl ? 'l' : C.doorSide(i, k); DR.push([a + i * (b - a) / k, a + (i + 1) * (b - a) / k, sd === 'r' ? 'trai' : 'phai']); } };
        if (CR.has(0)) for (const c of CR.get(0)) { if (c.kind === 'c') push(c.fa, c.fb, Math.max(1, Math.ceil((c.fb - c.fa) / qv.door)), nb.flip); } else if (on(m, 'canh') && !nLo) push(fu0, fu1, dk, nb.flip);
        const PN = DR.map(([a, b, mo]) => ({k: 'front', mo, w: {min: [a, 0, dz], max: [b, K, rT]}}));
        for (let c = 0; c < nc; c++) { if (nt.c && nt.c !== c + 1) continue;
          const zt = Math.min(y1, ...dots.filter(x => x.c === c).map(x => x.y)), k = {x: [edges[2 * c], edges[2 * c + 1]], z: [yA, zt], y: [dF - d, dF - vb]};
          const R = KH.fill(k, PN, {t: 'nk', n: nt.at, nkmax: qv.nkmax, nw: qv.nw, mat: qv.mat, blp: qv.blp, bll: qv.bll, khe: st.opt.khe, lot: LOT});
          if (R.err) { errs.push([id, 'khoang ' + (c + 1) + ': ' + R.err]); continue; }
          for (const p of R.parts) { const [x0, y0, z0, x1, y1p, z1] = p.p, tn = p.loai === 'tay_nam'; put(f, x0, x1, dF - y1p, dF - y0, z0, z1, p.k, tn ? 'Tay nắm' : p.n, id, tn ? {hk: 'bar'} : undefined); }
          base[c] = Math.max(yA, ...R.parts.filter(p => p.n === 'Đợt trên ngăn kéo').map(p => p.p[5]), ...R.parts.filter(p => p.n === 'Hồi ngăn kéo').map(p => p.p[5] + 50)); }
      }
      for (const x of dots) if (x.y > base[x.c]) put(f, edges[2 * x.c], edges[2 * x.c + 1], vb, vD, x.y, x.y + K, 'body', 'Đợt', id);
      // chia đợt: n đợt trong từng khoang – thông thủy từng ô chỉnh được (cd.g, từ dưới lên; trống = chia đều, ô trên cùng lấy phần còn lại – luật khoang.gaps)
      const cd = m.ins.find(i => i.t === 'cdot');
      if (cd) for (let c = 0; c < nc; c++) { const G = KH ? KH.gaps({z: [base[c], y1]}, cd.at, cd.g) : {g: []};
        if (!c) gp[id.join()] = G;
        if (G.err) { if (!c) errs.push([id, 'chia đợt: ' + G.err]); continue; }
        let zb = base[c]; for (let k = 0; k < cd.at; k++) { zb += G.g[k]; put(f, edges[2 * c], edges[2 * c + 1], vb, vD, zb, zb + K, 'body', 'Đợt', id); zb += K; } }
      if (on(m, 'canh')) {
        if (L.kho != null) { if (L.kho - kl - dz > 100 && !CR.has(0)) doors(f, fu0, fu1, dz, L.kho - kl, fv, id, dn, {xa: ua, xb: ub, rail: !LOT, flip: nb.flip, nk: nLo, dbox}); if (!CR.has(1)) doors(f, fu0, fu1, L.kho + kl, top, fv, id, dn, {xa: ua, xb: ub, fx: [L.kho + kl], rail: rt, flip: nb.flip, nk: nKo, dbox}); } else if (top - dz > 100 && !CR.has(0)) doors(f, fu0, fu1, dz, top, fv, id, dn, {xa: ua, xb: ub, rail: rt, flip: nb.flip, nk: nLo, dbox});
        for (const [r, cells] of CR) for (const q of cells) {
          const o = {xa: q.a, xb: q.b, rail: r === 1 || L.kho == null ? rt : !LOT, flip: nb.flip, ...(r === 1 ? {fx: [L.kho + kl]} : {}), dbox: (z0, z1) => dbox(z0, z1, q.a, q.b)};
          if (q.kind === 'c') doors(f, q.fa, q.fb, q.y0, q.y1, fv, id, 0, o);
          else if (q.kind[0] === 'n') { const n = +q.kind[1], hh = (q.y1 - q.y0) / n; for (let i = 0; i < n; i++) doors(f, q.fa, q.fb, q.y0 + i * hh, q.y0 + (i + 1) * hh, fv, id, 0, {...o, nk: 1}); }
        }
      }
    }
    // hồi bo góc đầu dãy: R = rộng (≤ sâu tủ kề), cung ở góc ngoài phía trước; mặt trên tủ thấp / treo liền với tủ kề
    const arc = (cx, cv, r, a0, a1, sg) => Array.from({length: ARCN + 1}, (_, i) => { const t = a0 + (a1 - a0) * i / ARCN; return [cx + sg * r * Math.sin(t), cv + r * Math.cos(t)]; });
    function bo(f, mods, i, x, id) {
      const b = mods[i], h = host(mods, i), d = h.d + fr(st, h), R = Math.min(b.w, d), L = lv(st, h), right = i > 0 && mods[i - 1]?.t !== 'bo' || i === mods.length - 1 && i > 0, sg = right ? 1 : -1;
      const e = right ? x : x + b.w, o = right ? x + b.w : x;   // e: mép giáp tủ kề, o: mép ngoài
      const cx = e + sg * (b.w - R);   // tâm cung (u), cung bán kính R tâm (cx, d - R)
      const cover = h.t !== 'cao' && !on(h, 'da'), y0 = h.t === 'treo' ? L.y0 : 0, yh = cover && on(h, 'noc') ? L.top - K : L.top, yb = L.yb;
      const outer = [[e, d], ...(b.w > R ? [[cx, d]] : []), ...arc(cx, d - R, R, 0, Math.PI / 2, sg).slice(1), [o, 0]];
      const inner = [[o - sg * K, 0], ...arc(cx, d - R, R - K, Math.PI / 2, 0, sg), ...(b.w > R ? [[e, d - K]] : [])];
      if (h.t === 'cao') { const Kz = L.kho ?? L.top; poly(f, outer.concat(inner), y0, Kz, 'body', 'Hồi bo', id); poly(f, outer.concat(inner), Kz, st.ceil, 'body', 'Hồi bo kho', id); }   // bo tủ cao: lên trần, tách 2 tấm theo khổ ván
      else poly(f, outer.concat(inner), y0, yh, 'body', 'Hồi bo', id);
      const vb = on(b, 'hau') ? BK : 0;
      const plate = (v0) => [[e, v0], [o - sg * K, v0], ...arc(cx, d - R, R - K, Math.PI / 2, 0, sg), ...(b.w > R ? [[e, d - K]] : [])];   // đủ điểm đầu cung, không trùng điểm cuối (CAD nhận đúng cung)
      if (on(b, 'day')) poly(f, plate(vb), yb, yb + K, 'body', 'Đáy bo', id);
      if (vb) for (const [p0, p1, nm] of h.t === 'cao' && L.kho != null ? [[yb, L.kho, 'Hậu bo'], [L.kho, yh, 'Hậu bo kho']] : [[yb, yh, 'Hậu bo']]) put(f, Math.min(e, o - sg * K), Math.max(e, o - sg * K), 0, BK, p0, p1, 'body', nm, id);   // tủ cao: tách theo kho (khổ ván 2440)
      // đợt hở chia đều ~350
      const n3 = Math.max(0, Math.round((yh - yb - K) / 350) - 1);
      for (let k = 1; k <= n3; k++) { const y = yb + (yh - yb) * k / (n3 + 1); poly(f, plate(vb), y, y + K, 'body', 'Đợt bo', id); }
      if (on(b, 'noc')) {
        const hi = mods.indexOf(h);   // -1: không có tủ kề thật (bo đứng một mình) -> nóc bo riêng
        if (cover && hi >= 0 && on(h, 'noc')) { const hx = xs(st, id[0])[hi], both = mods[hi - 1]?.t === 'bo' && mods[hi + 1]?.t === 'bo', far = right ? (both ? hx + h.w : hx) : hx + h.w;   // bo 2 bên: bo trái phủ cả tủ kề, bo phải chỉ phần mình   // mặt trên liền: phủ cả tủ kề + phần bo
          poly(f, [[far, 0], [o, 0], ...arc(cx, d - R, R, Math.PI / 2, 0, sg), [far, d]].filter((q, k, P) => k === 0 || Math.hypot(q[0] - P[k - 1][0], q[1] - P[k - 1][1]) > .01), L.top - K, L.top, 'body', 'Mặt trên liền bo', [id[0], hi]); }
        else poly(f, plate(hi < 0 ? 0 : vb), L.top - K, L.top, 'body', 'Nóc bo', id);   // bo đứng riêng: nóc phủ cả hậu
      }
    }
    for (const wi of act(st)) {
      const f = frame(st, wi), mods = st.walls[wi].mods, X = xs(st, wi);
      // tủ thấp / treo có bo kề: mặt trên vẽ liền ở bo (bỏ mặt trên riêng)
      const c0 = corner(st), tl = x => !!x && (x.t === 'cao' || x.t === 'bo');
      mods.forEach((m, i) => { if (m.t === 'bo') return; const cut = {noc: m.t !== 'cao' && !on(m, 'da') && [i - 1, i + 1].some(j => mods[j]?.t === 'bo' && on(mods[j], 'noc') && host(mods, j) === m)};
        const nb = {l: tl(mods[i - 1]) || (i === 0 && wi === 0 && c0?.k === 'cao'), r: tl(mods[i + 1]) || (i === mods.length - 1 && wi === 1 && LU(st) && (c0 ? c0.k === 'cao' : st.walls[0].mods[0]?.t === 'cao'))};
        box(f, m, X[i], X[i] + m.w, [wi, i], cut, nb); });
      mods.forEach((m, i) => { if (m.t === 'bo') bo(f, mods, i, X[i], [wi, i]); });
      // mặt đá: dày 20, đua 20 trước mặt cánh (đảo: đua 300 phía ghế); tấm ≤ 2400, mạch tự đặt hoặc chia đều. Ốp tường từ mặt đá lên, dừng dưới tủ treo
      for (const r of runs(st, wi)) {
        for (const [a, b] of joints(r.u0, r.u1, st.jt.ct[wi], SLAB)) put(f, a, b, wi === 3 ? -300 : 0, r.d + 20, r.top, r.top + ST, 'stone', 'Mặt đá', [wi, r.i]);
        if (!st.bs.k || wi === 3) continue;
        const y0 = r.top + ST, cap = Math.min(st.ceil, ...mods.map((m, i) => [m, X[i]]).filter(([m, x]) => m.t === 'treo' && x < r.u1 - 1 && x + m.w > r.u0 + 1).map(([m]) => lv(st, m).y0)), y1 = Math.min(y0 + st.bs.h, cap);
        if (y1 - y0 > 10) for (const [a, b] of st.bs.k === 2 ? [[r.u0, r.u1]] : joints(r.u0, r.u1, st.jt.bs[wi], BSL)) put(f, a, b, 0, BST[st.bs.k], y0, y1, 'splash', 'Ốp tường ' + BSK[st.bs.k].toLowerCase(), [wi, r.i]);
      }
    }
    const c = corner(st);
    if (c) {
      // khối góc = 2 thùng chữ nhật ghép như tủ bếp: thùng A (tường 1) chạy kín vào góc, phần khuất che ván che góc 18 phẳng mặt cánh + nẹp góc;
      // thùng B (tường 2) áp vào trước ván che. Khối góc luôn cánh phủ (lọt hồi chưa áp)
      const m = {...c, t: c.k, w: 0, h: c.h ?? (c.k === 'thap' ? 850 : 300), e: c.e ?? 250, ins: [], nolot: 1}, L = lv(st, m), d = c.d, W1 = st.walls[1].len, FD = d + fr(st, m), NW = NWc(st);
      const tl = x => !!x && (x.t === 'cao' || x.t === 'bo'), w0 = st.walls[0].mods[0], w1 = st.walls[1].mods.at(-1);
      const idA = Object.assign(['c'], {cw: 0, nolot: 1}), idB = Object.assign(['c'], {cw: 1, nolot: 1});
      box(frame(st, 0), {...m, off: m.off.filter(p => p !== 'hoiL'), dn: DK.c0 || 0}, 0, c.a, idA, null, {l: 1, r: tl(w0), f0: FD + (on(m, 'canh') ? NW : 0), t0: d});
      box(frame(st, 1), {...m, off: m.off.filter(p => p !== 'hoiR'), dn: DK.c1 || 0}, W1 - c.b, W1 - FD, idB, null, {l: tl(w1), r: 1, flip: 1});
      if (on(m, 'canh')) { const f0 = frame(st, 0), y0 = m.t === 'treo' ? L.y0 : 0, y1 = m.t !== 'cao' && on(m, 'noc') && !on(m, 'da') ? L.top - K : L.top;
        for (const [z0, z1] of L.kho != null ? [[L.yb, L.kho], [L.kho, y1]] : [[y0 + (m.t === 'treo' ? 0 : L.yb), y1]]) { put(f0, 0, FD, d, FD, z0, z1, 'body', 'Ván che góc', idA); put(f0, FD, FD + NW, d, FD, z0, z1, 'front', 'Nẹp góc', idA); }
        // đố góc 18 × 100 sau mép cánh phía góc (giữa đáy / đáy kho và nóc): bản lề cánh sát góc bắt vào; khe móc: lùi sau nẹp chặn
        for (const [z0, z1] of L.kho != null ? [[L.yb + K, L.kho - K], [L.kho + K, L.top - K]] : [[L.yb + K, L.top - K]]) put(f0, FD + NW, FD + NW + K, d - 100, d - (st.opt.khe ? K : 0), z0, z1, 'body', 'Đố góc', idA); }   // tủ cao: tách theo kho (khổ ván 2400)
    }
    // hàng trên (tủ treo): vật liệu thùng / cánh trên
    for (const b of out) if (b.m && (b.m[0] === 'c' ? c?.k === 'treo' : st.walls[b.m[0]]?.mods[b.m[1]]?.t === 'treo')) b.up = 1;
    C.joinRun(out, /^(Trương|Thanh liên kết trương)$/);   // trương + thanh liên kết chạy liền theo dãy, không ngắt ở hồi; chia theo khổ ván
    out.errs = errs; out.gp = gp;   // lỗi đặt ngăn kéo trong / chia đợt (cảnh báo) · thông thủy các ô chia đợt theo module
    out.syms = syms;   // kí hiệu mở cánh (không phải khối) để mặt đứng / bảng trích ra
    return out;
  }

  // ---------- cảnh báo ----------
  function warnings(st) {
    const w = [];
    // khổ ván 1200 × 2400: tấm phẳng nào vượt (cạnh dài > 2400 hoặc cạnh ngắn > 1200) thì cảnh báo
    const lab = m => m?.[0] === 'c' ? 'Khối góc' : m ? WN(m[0]) + ' #' + (m[1] + 1) : '';
    const MM = model(st);
    const PHY = C.physics(MM);
    for (const m of PHY) w.push(m);
    for (const [id, t] of MM.errs || []) w.push(lab(id) + ': ' + t);   // ngăn kéo trong cánh / chia đợt không đặt được   // lõi: va chạm, liên kết, mảnh thừa, luật cánh (bản lề – hồi, ngăn kéo – ray – hồi, khe móc – thanh che)
    // bố trí: 2 dãy khác tường chồng nhau trên mặt bằng (đảo / song song / góc) – báo ở mức dãy để biết dời gì
    { const fp = {}; for (const b of MM) if (b.m && b.m[0] !== 'c' && b.m.length > 1 && /^(body|front)$/.test(b.k)) { const k = b.m[0] + ',' + b.m[1], o = fp[k] ||= {w: b.m[0], i: b.m[1], x: [1e9, -1e9], z: [1e9, -1e9], y: [1e9, -1e9]}; for (const a of ['x', 'y', 'z']) { o[a][0] = Math.min(o[a][0], b[a][0]); o[a][1] = Math.max(o[a][1], b[a][1]); } }
      const L = Object.values(fp), seen = new Set(), ov = (p, q, a) => Math.min(p[a][1], q[a][1]) - Math.max(p[a][0], q[a][0]);
      for (const p of L) for (const q of L) if (p.w < q.w && ['x', 'y', 'z'].every(a => ov(p, q, a) > 1)) { const t = WN(p.w) + ' – ' + WN(q.w); if (!seen.has(t)) { seen.add(t); w.push('Bố trí: ' + WN(q.w) + ' #' + (q.i + 1) + ' chồng lên ' + WN(p.w) + ' #' + (p.i + 1) + ' – ' + (q.w === 3 ? 'dời đảo (Cách trái / Lối đi) hoặc giảm dài đảo' : 'giảm dài dãy hoặc đổi tường giữ góc')); } } }
    // tắt hồi mà vẫn có cánh / ngăn kéo: nói rõ vì sao luật cánh báo thiếu chỗ bắt
    act(st).forEach(wi => st.walls[wi].mods.forEach((m, i) => { const off = ['hoiL', 'hoiR'].filter(p => TYPES[m.t].parts.includes(p) && m.off.includes(p)), tag = '[' + (wi + 1) + ' ' + (i + 1) + ']';
      if (off.length && PHY.some(x => x.includes(tag) && /bản lề|Ray/.test(x))) w.push(WN(wi) + ' #' + (i + 1) + ': đang tắt ' + off.map(p => p === 'hoiL' ? 'hồi trái' : 'hồi phải').join(' + ') + ' – bản lề / ray không có chỗ bắt: bật lại hồi hoặc thêm chia hồi'); }));
    for (const b of MM) { if (!/^(body|front|cap)$/.test(b.k)) continue; const s = [b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]].sort((p, q) => p - q);
      if (s[2] > S.board[1] + .5 || s[1] > S.board[0] + .5) { const t = lab(b.m) + ' ' + b.n + ' ' + Math.round(s[2]) + ' × ' + Math.round(s[1]) + ' vượt khổ ván ' + S.board.join(' × '); if (!w.includes(t)) w.push(t); } }
    for (const wi of act(st)) {
      const mods = st.walls[wi].mods, used = mods.reduce((s, m) => s + m.w, 0), lim = limit(st, wi) - start(st, wi);
      if (used > lim) w.push(WN(wi) + ': các module dài ' + used + ' > chỗ trống ' + lim + ' mm (thừa ' + (used - lim) + ')');
      mods.forEach((m, i) => {
        const nm = WN(wi) + ' #' + (i + 1) + ' ' + TYPES[m.t].s;
        if (m.t === 'bo') { const h = host(mods, i); if (m.w > h.d) w.push(nm + ': R ' + m.w + ' > sâu tủ kề ' + h.d + ' – bo lấy R = ' + h.d); if (i > 0 && i < mods.length - 1) w.push(nm + ': hồi bo góc nên ở đầu dãy'); return; }
        if (m.d < S.dMin) w.push(nm + ': sâu ' + m.d + ' < ' + S.dMin + ' mm – thùng quá nông');
        const nk = m.ins.find(i => i.t === 'nk');
        const nkw = Math.round(Math.max(0, ...MM.filter(b => b.n === 'Mặt ngăn kéo' && b.m?.[0] === wi && b.m[1] === i).map(b => Math.max(b.x[1] - b.x[0], b.z[1] - b.z[0]))));   // mặt ngăn kéo rộng nhất (cả ô chọn ngăn kéo)
        if (nkw > S.nkW) w.push(nm + ': ngăn kéo rộng ' + nkw + ' > ' + S.nkW + ' – nên chia hồi / tách tủ');
        if (nk) { const L = lv(st, m), y0 = m.t === 'treo' ? L.y0 : L.yb, y1 = L.kho ?? L.top - K; if (y0 + nk.at * nk.h > y1) w.push(nm + ': ' + nk.at + ' ngăn kéo × ' + nk.h + ' cao hơn lòng tủ ' + Math.round(y1 - y0)); if (Math.min(y1, y0 + nk.at * nk.h) > Q(st).nkmax) w.push(nm + ': đỉnh ngăn kéo ' + Math.round(Math.min(y1, y0 + nk.at * nk.h)) + ' > ' + Q(st).nkmax + ' so với sàn – khó với, giảm số / cao ngăn'); }
        const L = lv(st, m), body = (L.kho ?? L.top) - L.yb;
        if (on(m, 'canh') && body > S.doorH) w.push(nm + ': cánh cao ' + body + ' > ' + S.doorH + ' dễ cong vênh – bật Kho 500 hoặc chia cánh');
        if (m.t === 'treo' && L.top > st.ceil) w.push(nm + ': đỉnh tủ treo ' + L.top + ' vượt trần ' + st.ceil);
        if (m.dn && m.w / m.dn > Q(st).door) w.push(nm + ': cánh rộng ' + Math.round(m.w / m.dn) + ' > ' + Q(st).door + ' mm');
      });
    }
    const c = corner(st);
    if (c && c.d < S.dMin) w.push('Khối góc: sâu ' + c.d + ' < ' + S.dMin + ' mm');
    if (st.opt.lot && c) w.push('Khối góc vẫn dựng cánh phủ hồi (lọt hồi chưa áp cho khối góc)');
    if ((st.shape === 'II' || act(st).includes(3)) && st.aisle < 900) w.push('Lối đi ' + st.aisle + ' < 900 – hẹp, cánh / ngăn kéo 2 dãy mở vướng nhau');
    // tường đầu dãy: tủ có cánh sát tường thì cánh mở không hết, tay nắm đập tường
    for (const wi of act(st)) for (const [a] of stubs(st, wi)) { const l = st.walls[wi].mods, k = a < 0 ? 0 : 1, m = k ? l.at(-1) : l[0], X = xs(st, wi);
      if (m && m.t !== 'bo' && on(m, 'canh') && (k ? st.walls[wi].len - X.at(-1) - m.w : X[0]) < 50) w.push(WN(wi) + ': tủ sát tường đầu ' + (k ? 'phải' : 'trái') + ' – chừa nẹp ≥ 50 để cánh mở hết, tay nắm không đập tường'); }
    return w;
  }

  // ---------- 2D: mọi bản vẽ trích từ khối 3D qua lõi C.view (mặt đứng = chiếu, mặt cắt dọc = cắt đứng, mặt bằng / mặt cắt ngang = cắt bằng) ----------
  const V = C.view;
  const CLS = b => (b.n === 'Tay nắm' ? 'kb-knob' : b.glass ? 'kb-gl' : b.k === 'front' ? (/lõi pano/.test(b.n) ? 'kb-door kb-pano' : 'kb-door') : b.k === 'cap' ? 'kb-cap' : b.k === 'plinth' ? 'kb-plinth' : b.k === 'stone' ? 'kb-top' : b.k === 'splash' ? 'kb-splash' : 'kb-panel') + (b.up ? ' kb-r-up' : '');
  const toUV = (f, x, z) => { const px = x - f.o[0], pz = z - f.o[1]; return [f.a[0] * px + f.a[1] * pz, f.d[0] * px + f.d[1] * pz]; };
  const mKey = m => m ? String(m) : '';
  const LB = i => String.fromCharCode(65 + i);
  // module của khoá m ('0,2' | 'c') -> hình học để lấy cao độ
  const modOf = (st, k) => k === 'c' ? corner(st) && {...corner(st), t: corner(st).k} : st.walls[+k.split(',')[0]]?.mods[+k.split(',')[1]];
  const levels = (st, ms) => uniq([0, st.ceil, ...ms.filter(m => m && m.t !== 'bo').flatMap(m => { const L = lv(st, m); return [L.y0, L.yb, L.top, ...(L.kho != null ? [L.kho] : []), ...(on(m, 'da') ? [L.top + ST] : [])]; })]);
  // camera mặt đứng tường wi: đứng trong phòng (cách tường 5 m) nhìn vào tường; trục ngang = dọc tường
  const camE = (st, wi) => { const f = frame(st, wi); return {o: at(f, 0, 5000), a: f.a, d: [-f.d[0], -f.d[1]]}; };
  // camera mặt cắt dọc: mặt phẳng vuông góc tường tại u, nhìn theo chiều dọc tường (f = 1 nhìn về phía u tăng); tường luôn ở mép hình
  const camD = (st, c) => { const f = frame(st, c.w), s = c.f; return {o: at(f, c.u, 0), a: s === 1 ? f.d : [-f.d[0], -f.d[1]], d: [f.a[0] * s, f.a[1] * s]}; };
  function elev(st, wi, M, sel, o2 = {}) {
    const W = st.walls[wi].len, Hc = st.ceil, Y = y => Hc - y, o = [];
    o.push(wi === 3 ? '<line x1="-200" y1="' + Hc + '" x2="' + (W + 200) + '" y2="' + Hc + '" class="kb-floor"/>' : '<rect x="0" y="0" width="' + W + '" height="' + Hc + '" class="kb-wall"/>');
    for (const [a, b] of stubs(st, wi)) o.push('<rect x="' + a + '" y="0" width="' + (b - a) + '" height="' + Hc + '" class="kb-wallp"/>');   // tường đầu dãy
    const items = V.viewV(M.filter(b => b.k !== 'wall' && b.n !== 'Bản lề' && (b.m?.[0] === wi || b.m?.[0] === 'c' && wi < 2)), camE(st, wi)).filter(q => q.t[0] < 4999 && q.t[1] > 3700 && q.u[1] > -1 && q.u[0] < W + 1);
    const groups = new Map();
    for (const q of items) { const k = mKey(q.b.m); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q); }
    for (const [k, list] of groups) {
      o.push('<g class="kb-m' + (sel && mKey(sel) === k ? ' is-sel' : '') + '" data-mod="' + k + '">' + list.map(q => V.shapeV(q, Y, CLS(q.b))).join(''));
      if (o2.hl) for (const b of M.filter(b => b.n === 'Bản lề' && mKey(b.m) === k)) { const p = toUV(frame(st, wi), (b.x[0] + b.x[1]) / 2, (b.z[0] + b.z[1]) / 2); if (p[0] > 0 && p[0] < W && p[1] < 1300) o.push('<circle cx="' + n(p[0]) + '" cy="' + n(Y((b.y[0] + b.y[1]) / 2)) + '" r="17.5" class="kb-hinge"/>'); }
      // kí hiệu mở cánh (từ lõi C.doorKit, side = phía tay nắm): cánh mở nét đứt từ 2 góc phía tay nắm về giữa cạnh bản lề; ngăn kéo chéo; cánh nâng chữ V ngược
      if (!o2.bare) for (const s of (M.syms || []).filter(s => s.w === wi && mKey(s.m) === k)) { const [a, c] = s.u, [y0, y1] = s.y, Pt = q => '<path class="kb-sym" d="' + q.map(([t, x, y]) => t + n(x) + ' ' + n(Y(y))).join('') + '"/>';
        if (s.kind === 'swing') { const h = s.side === 'l' ? a : c, g = s.side === 'l' ? c : a; o.push(Pt([['M', h, y0], ['L', g, (y0 + y1) / 2], ['L', h, y1]])); }
        else if (s.kind === 'pull') o.push(Pt([['M', a, y0], ['L', c, y1], ['M', a, y1], ['L', c, y0]]));
        else o.push(Pt([['M', a, y0], ['L', (a + c) / 2, y1], ['L', c, y0]])); }
      // ốp gạch: lưới mạch theo cỡ gạch
      if (st.bs.k === 2) for (const {b, u} of list.filter(q => q.b.k === 'splash')) { const sx = st.bs.tw + st.bs.m, sy = st.bs.th + st.bs.m, d = [];
        for (let x = u[0] + sx; x < u[1] - 1; x += sx) d.push('M' + n(x) + ' ' + n(Y(b.y[0])) + 'V' + n(Y(b.y[1])));
        for (let y = b.y[0] + sy; y < b.y[1] - 1; y += sy) d.push('M' + n(u[0]) + ' ' + n(Y(y)) + 'H' + n(u[1]));
        if (d.length) o.push('<path class="kb-tile" d="' + d.join('') + '"/>'); }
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
  // khung mặt bằng (bao các khối) để xếp bản vẽ + đặt tên
  const bbox = M => { const P = M.flatMap(b => V.outline(b)); return P.length ? {x0: Math.min(...P.map(p => p[0])), x1: Math.max(...P.map(p => p[0])), z1: Math.max(1200, ...P.map(p => p[1]))} : {x0: 0, x1: 1000, z1: 1200}; };
  function planDims(st, title, bb) {
    const L0 = st.walls[0].len, A = act(st); let o = dim(0, -100, L0, -100, 'h', -400);
    if (LU(st)) o += dim(-100, 0, -100, st.walls[1].len, 'v', -400);
    if (st.shape === 'U') o += dim(L0 + 100, 0, L0 + 100, st.walls[2].len, 'v', L0 + 400);
    if (st.shape === 'II') { const z = zOpp(st, 1); o += dim(0, z + 100, st.walls[1].len, z + 100, 'h', z + 400) + dim(-150, rowD(st, 0), -150, z - rowD(st, 1), 'v', -450); }
    if (A.includes(3)) { const z = zOpp(st, 3), x = islX(st), l = st.walls[3].len; o += dim(x, z + 400, x + l, z + 400, 'h', z + 700) + dim(x - 150, rowD(st, 0), x - 150, z - rowD(st, 3), 'v', x - 450); }   // dài đảo + lối đi
    return o + '<text x="' + n(L0 / 2) + '" y="' + n(bb.z1 + (A.includes(3) || st.shape === 'II' ? 1000 : 350)) + '" class="kb-dim kb-ttl" style="font-size:90px">' + title + '</text>';
  }
  // mặt bằng = nhìn từ trên xuống toàn bộ khối 3D (trừ chân)
  function plan(st, M, sel) {
    const o = [planBody(st, V.viewP(M.filter(b => b.k !== 'plinth' && b.n !== 'Bản lề')), sel), planDims(st, 'MẶT BẰNG', bbox(M))];
    (st.cuts || []).forEach((c, i) => { if (c.k !== 'd') return; const f = frame(st, c.w); o.push(V.cutMark(at(f, c.u, -250), at(f, c.u, 1100), [f.a[0] * c.f, f.a[1] * c.f], LB(i), ' data-cut="' + i + '"')); });
    return o.join('');
  }
  // mặt cắt ngang = mặt bằng cắt ở cao c.y: tấm bị cắt tô, tấm thấp hơn nét thấy (chân: lớp MO 50%)
  const secN = (st, M, c, lb) => '<g class="kb-secd">' + planBody(st, V.viewP(M.filter(b => b.n !== 'Bản lề'), c.y, 0), null, 1) + '</g>' + planDims(st, 'MẶT CẮT ' + lb + '-' + lb + ' (MẶT BẰNG CAO ' + c.y + ')', bbox(M));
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
    const M = model(st), A = act(st), GAP = 900, Hc = st.ceil, bb = bbox(M), L1 = bb.z1 + (A.includes(3) || st.shape === 'II' ? 700 : 0);
    const bare = M.filter(b => b.k !== 'front' && b.n !== 'Tay nắm' && b.n !== 'Bản lề'), yB = 400 + L1 + 900 + Hc + 600;
    const ex = []; let x = 0;
    for (const wi of [1, 0, 2, 3].filter(i => A.includes(i))) { ex[wi] = x; x += st.walls[wi].len + GAP; }   // mặt đứng: tường 2 (trái) · tường 1 · tường 3 (phải) · đảo
    const yE = -(Hc + 900), PX = ex[0];
    let body = A.map(wi => '<g data-layer="elev" data-wall="' + wi + '" transform="translate(' + ex[wi] + ' ' + yE + ')">' + elev(st, wi, M, sel, {hl: o.hl}) + '</g>').join('') +
      '<g data-layer="plan" transform="translate(' + PX + ' 400)">' + plan(st, M, sel) + '</g>' +
      (o.det ? A.map(wi => '<g data-layer="elevbare" data-wall="' + wi + '" transform="translate(' + ex[wi] + ' ' + (yB - Hc) + ')">' + elev(st, wi, bare, sel, {bare: 1}) + '</g>').join('') : '');
    let xd = x, xn = Math.max(x, PX + bb.x1 + GAP);
    (st.cuts || []).forEach((c, i) => {
      if (c.k === 'd') { if (!A.includes(c.w)) return; const s = secD(st, M, c, LB(i)); body += '<g data-layer="sec" data-cut="' + i + '" transform="translate(' + n(xd - s.x0) + ' ' + yE + ')">' + s.svg + '</g>'; xd += s.x1 - s.x0 + GAP; }
      else { body += '<g data-layer="secn" data-cut="' + i + '" transform="translate(' + n(xn + 600 - bb.x0) + ' 400)">' + secN(st, M, c, LB(i)) + '</g>'; xn += bb.x1 - bb.x0 + 600 + GAP; }
    });
    const W = Math.max(xd, xn) - GAP, x0 = -700, y0 = yE - 600, w = W + 1600, h = (o.det ? yB + 600 : 400 + L1 + 800) - y0;
    return '<svg viewBox="' + [x0, y0, w, h].map(n).join(' ') + '" data-vb="' + [x0, y0, w, h].map(n).join(' ') + '" role="img" aria-label="Tủ module: mặt đứng, mặt bằng, mặt cắt">' + matDefs(o.vl) + body + '</svg>';
  }
  // vật liệu 2D (Hiện vật liệu): map 2440 × 1220 tô thùng / cánh dưới – trên (kb-r-up), mặt đá, ốp tường ở mặt đứng
  const MSEL = {lb: ['.kb-panel:not(.kb-r-up)'], ub: ['.kb-panel.kb-r-up'], lf: ['.kb-door:not(.kb-r-up)', '.kb-cap'], uf: ['.kb-door.kb-r-up'], st: ['.kb-top'], bs: ['.kb-splash']};
  function matDefs(vl) {
    const E = Object.entries(vl || {}).filter(([, v]) => v && (v.u || v.h)); if (!E.length) return '';
    const q = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    return '<defs>' + E.map(([k, v]) => '<pattern id="kmm-' + k + '" patternUnits="userSpaceOnUse" width="2440" height="1220">' + (v.u ? '<image href="' + q(v.u) + '" width="2440" height="1220" preserveAspectRatio="none"/>' : '<rect width="2440" height="1220" fill="' + q(v.h) + '"/>') + '</pattern>').join('') + '</defs><style>' +
      E.map(([k]) => (MSEL[k] || []).map(c => '[data-layer^=elev] ' + c + '{fill:url(#kmm-' + k + ')}').join('')).join('') + '</style>';
  }
  // thống kê ván (tấm phẳng gom theo tên + kích thước, m²) và phụ kiện – như bảng thống kê tủ bếp
  function stats(st, M = model(st)) {
    const ps = {}, bo = {};
    for (const b of M) { if (!/^(body|front|cap)$/.test(b.k)) continue;
      const nm = b.n.replace(/ (trái|phải)\b/, ''), mt = (b.k === 'body' ? 'Thùng' : 'Cánh') + (b.up ? ' trên' : '');
      if (b.pl) { const k2 = nm + (b.w2 ? ' (tấm chữ L)' : ' (uốn cong)'); bo[k2] = (bo[k2] || 0) + 1; continue; }
      const s = [b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]].map(Math.round).sort((p, q) => q - p), k = nm + '|' + s.join('|') + '|' + mt;
      (ps[k] ||= {n: nm, s, mt, c: 0}).c++; }
    const P = Object.values(ps).sort((a, b) => a.mt.localeCompare(b.mt) || a.n.localeCompare(b.n) || b.s[0] - a.s[0]).map(p => ({...p, m2: p.c * p.s[0] * p.s[1] / 1e6}));
    const cnt = nm => M.filter(b => b.n === nm).length, tn = ['Tay nắm thanh', 'Tay nắm sò'][st.opt?.tn || 0], hk = k => M.filter(b => b.n === 'Tay nắm' && (k === 'knob' ? b.hk === 'knob' : b.hk !== 'knob')).length;
    const ar = (k, f) => M.filter(b => b.k === k).reduce((s, b) => s + f(b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]), 0) / 1e6;
    const da = ar('stone', (x, y, z) => x * z), op = ar('splash', (x, y, z) => Math.max(x, z) * y);
    const A = [['Bản lề giảm chấn', cnt('Bản lề') + ' cái'], ['Ray bi giảm chấn', cnt('Ray bi') / 2 + ' bộ'], ...(st.opt?.khe ? [['Khe móc (không tay nắm)', '']] : [['Núm', hk('knob') + ' cái'], [tn, hk('bar') + ' cái']]), ...Object.entries(bo).map(([k, v]) => [k, v + ' tấm']),
      ...(da ? [['Mặt đá' + (st.mat?.st ? ' · ' + st.mat.st.n : ''), da.toFixed(2) + ' m² · ' + cnt('Mặt đá') + ' tấm']] : []), ...(op ? [['Ốp tường ' + BSK[st.bs.k].toLowerCase(), op.toFixed(2) + ' m²']] : [])].filter(r => !/^0 /.test(r[1]));
    return {P, A, m2: {b: P.filter(p => p.mt.startsWith('Thùng')).reduce((s, p) => s + p.m2, 0), f: P.filter(p => p.mt.startsWith('Cánh')).reduce((s, p) => s + p.m2, 0)}};
  }

  // ---------- bảng ----------
  const symOf = (M, k) => (M.syms || []).filter(s => mKey(s.m) === k);
  function rows(st) {
    const M = model(st), r = [];
    for (const wi of act(st)) st.walls[wi].mods.forEach((m, i) => {
      const mine = M.filter(b => mKey(b.m) === mKey([wi, i])), sy = symOf(M, mKey([wi, i])), dr = sy.filter(s => s.kind === 'swing'), h = host(st.walls[wi].mods, i), L = lv(st, m.t === 'bo' ? h : m);
      r.push({nm: WN(wi) + ' #' + (i + 1), t: TYPES[m.t].s, size: m.w + ' × ' + Math.round(L.top - L.y0) + ' × ' + (m.t === 'bo' ? h.d : m.d), dr: dr.length ? dr.length + ' × ' + Math.round(dr[0].u[1] - dr[0].u[0] + (st.opt.gap || 0)) : '—',
        dot: mine.filter(b => b.n === 'Đợt').length, chia: mine.filter(b => b.n === 'Chia hồi').length, nk: sy.filter(s => s.kind === 'pull').length, da: on(m, 'da')});
    });
    const c = corner(st);
    if (c) { const mine = M.filter(b => b.m?.[0] === 'c'); r.unshift({nm: 'Góc', t: 'Góc ' + TYPES[c.k].s.toLowerCase(), size: c.a + ' × ' + c.b + ' sâu ' + c.d, dr: symOf(M, 'c').filter(s => s.kind === 'swing').length + ' cánh', dot: 0, chia: 0, nk: 0}); }
    return r;
  }
  function summary(st) {
    return 'TỦ MODULE ' + SHAPES[st.shape].toUpperCase() + (act(st).includes(3) ? ' + ĐẢO' : '') + ' · trần ' + st.ceil + ' · cánh ' + (st.opt.lot ? 'lọt hồi' : 'phủ hồi') + ', ' + (st.opt.pano ? HS[st.opt.hs].toLowerCase() : 'phẳng') + (st.opt.khe ? ', khe móc' : '') + '\n' + rows(st).map(x => x.nm + ': ' + x.t + (x.da ? ' mặt đá' : '') + ' ' + x.size + (x.dr !== '—' ? ' · cánh ' + x.dr : '') + (x.dot ? ' · ' + x.dot + ' đợt' : '') + (x.chia ? ' · ' + x.chia + ' chia hồi' : '') + (x.nk ? ' · ' + x.nk + ' ngăn kéo' : '')).join('\n');
  }

  // ---------- giao diện ----------
  function mount(rootEl, opts = {}) {
    const client = opts.mode === 'client';
    let st, sel = null, cur = 0;   // sel: [tường, thứ tự] | ['c'] ; cur: tường thêm module
    const U = C.ui(rootEl, {
      key: KEY, path: '/tu-mod', client, toast: opts.toast, plan: opts.plan, normalize, decode, encode, summary, palLabel: 'Module cấu kiện', title: 'Mặt đứng · mặt bằng',
      hint: 'Bấm / kéo module bên trái thả vào hình · bấm tủ trên hình / 3D để sửa: kích thước, bật tắt chân / hồi / nóc / đáy / hậu / trương / kho / cánh, đợt, chia hồi, chia đợt, ngăn kéo · kéo tủ trên mặt đứng để đổi chỗ',
      // thiết lập cùng bộ với tủ bếp (lõi chung); mục nào không áp dụng thì ẩn theo điều kiện (xem render: vis)
      bar: C.setup.html([['Hình dạng', ['shape', 'own', 'corner', 'island']], ['Kích thước (mm)', ['len', 'aisle', 'isx', 'ceil']], ['Cánh · tay nắm · bản lề', ['opts', 'hs', 'tn', 'gap']],
        ['Mặt đá · ốp tường (mm)', ['noda', 'bs', 'bsc', 'bsh', 'bst', 'ct', 'bj']], ['Hiển thị', ['matv', 'detail', 'hinge']], ['Mặt cắt', ['cuts']], ['Vật liệu', ['mats']],
        ['Quy ước (mm) · ô trống = chuẩn GD', ['<div class="kb-qu">' + QU.map(([k, t, d, a, b]) => '<label>' + t + ' <input type="number" data-qu="' + k + '" min="' + a + '" max="' + b + '" step="5" placeholder="' + d + '" style="width:64px"></label>').join('') + '</div>'], true]],
        {shapes: SHAPES, shortShape: true, hs: [5, 0, 1, 2, 3, 4, 6], ceilMin: M0.ceilMin, ceilMax: M0.ceilMax, detailTitle: 'Bật: thêm mặt đứng bỏ cánh (ruột tủ) · Tắt: vẽ gọn',
          own: [['0', [[0, 'Góc trái: T1', 'Tường 1 chạy kín góc, tường 2 dừng trước góc'], [1, 'T2', 'Tường 2 chạy kín góc, tường 1 bắt đầu sau góc']], 'Góc trái: tường nào chạy kín góc'],
            ['1', [[0, 'Góc phải: T1', 'Tường 1 chạy kín góc, tường 3 bắt đầu sau góc'], [1, 'T3', 'Tường 3 chạy kín góc, tường 1 dừng trước góc']], 'Góc phải: tường nào chạy kín góc']]}),
      state: () => st, full: () => drawSvg(st, null, {hl: showHL, det: true, vl: vl()}), onDelete: () => { if (sel || multi.length) del(); },
      load: x => { st = normalize(x); sel = null; commit(); },
      reset: () => { st = normalize(sample()); sel = null; commit(); },
      // 3D: vật liệu thùng / cánh dưới – trên (tủ treo), mặt đá, ốp tường (đá theo mặt đá, gạch / kính theo màu); bản lề ẩn được
      model: () => model(st).filter(b => showHL || b.n !== 'Bản lề').map(b => { const sl = b.k !== 'wall' && [sel, ...multi].some(s => s && mKey(b.m) === mKey(s)), tx = matOf(b);
        return sl ? {...b, on: 1} : b.glass ? {...b, col: 'glass'} : tx ? {...b, tex: tx} : b; }),
      name3: m => m?.[0] === 'c' ? 'Khối góc' : (st.walls[m[0]]?.mods[m[1]] ? WN(m[0]) + ' #' + (m[1] + 1) + ' ' + TYPES[st.walls[m[0]].mods[m[1]].t].s : ''),
      // công cụ kiểu SketchUp trong 3D: m = [tường, i]; dọc tường = đổi thứ tự như kéo 2D, tủ treo (có cao treo e) dời lên xuống; đẩy / kéo = rộng / cao / sâu
      axis3: m => { const x = m?.[0] !== 'c' && st.walls[m[0]]?.mods[m[1]]; return x ? {h: frame(st, m[0]).a, v: x.e != null} : null; },
      move3: ([wi, i], d, v) => { const l = st.walls[wi].mods, x = l[i]; multi = []; cur = wi;
        if (d === 'v') { x.e = clamp(x.e + v, 0, 2400); sel = [wi, i]; return commit(); }
        const to = idxAt(wi, xs(st, wi)[i] + x.w / 2 + v, i); l.splice(i, 1); l.splice(Math.min(to, l.length), 0, x); sel = [wi, l.indexOf(x)]; commit(); },
      size3: (m, ai, sg, v) => { if (m?.[0] === 'c') { render(); return 'Khối góc: sửa kích thước ở bảng bên'; } const [wi, i] = m, x = st.walls[wi]?.mods[i]; if (!x) return; sel = [wi, i]; multi = []; cur = wi;
        { const fa = ai === 1 ? 'h' : Math.abs(frame(st, wi).a[ai ? 1 : 0]) > .5 ? 'w' : 'd'; if (fixed(x, fa)) { render(); return 'Chiều này cố định theo mẫu ' + (x.mn || ''); } }
        if (ai === 1) { if (x.h == null) { render(); return 'Module này không có cao riêng'; }
          if (sg > 0) x.h = clamp(x.h + v, 100, 2600); else if (x.e != null) { const e = clamp(x.e - v, 0, 2400); x.h = clamp(x.h + x.e - e, 100, 2600); x.e = e; } else { render(); return 'Tủ đứng sàn: kéo mặt trên để đổi cao'; }
          return commit(); }
        const f = frame(st, wi), c = ai ? 1 : 0;
        if (Math.abs(f.a[c]) > .5) x.w = clamp(x.w + v, x.t === 'bo' ? 50 : 150, 3000); else if (x.d != null) x.d = clamp(x.d + v, 150, 1200); else { render(); return 'Module này không có sâu riêng'; }
        commit(); },
      pick: m => { sel = m && (m[0] === 'c' || st.walls[m[0]]?.mods[m[1]]) ? (m[0] === 'c' ? ['c'] : [m[0], m[1]]) : null; if (sel && sel[0] !== 'c') cur = sel[0]; render(); },
    });
    st = U.initial() || normalize(sample());
    const {q, draw, say} = U;
    let det = true, matv = false, showHL = true, pick = null, cdrag = null;   // pick: đang chọn vị trí mặt cắt 'd' | 'n'
    try { det = localStorage.getItem(KEY + '-chi-tiet') !== '0'; showHL = localStorage.getItem(KEY + '-ban-le') !== '0'; } catch { /* mặc định */ }
    const murl = {};   // URL ảnh map đã lấy (theo mã ảnh)
    const mt = k => k === 'ub' ? st.mat.ub || st.mat.lb : k === 'uf' ? st.mat.uf || st.mat.lf : k === 'bs' ? (st.bs.k === 1 ? st.mat.st : st.bs.k ? {h: st.bs.c} : null) : st.mat[k];
    const matOf = b => b.k === 'stone' ? mt('st') : b.k === 'splash' ? mt('bs') : b.k === 'body' ? mt(b.up ? 'ub' : 'lb') : b.k === 'front' || b.k === 'cap' ? mt(b.up ? 'uf' : 'lf') : null;
    const vl = () => matv ? Object.fromEntries(['lb', 'lf', 'ub', 'uf', 'st', 'bs'].map(k => { const m = mt(k); if (m?.a && !(m.a in murl)) { murl[m.a] = null; C.matUrl(m).then(u => { murl[m.a] = u; render(); }).catch(() => {}); } return [k, m && {u: m.a && murl[m.a], h: m.h}]; })) : null;
    const selMod = () => !sel ? null : sel[0] === 'c' ? corner(st) && {...corner(st), t: corner(st).k} : st.walls[sel[0]]?.mods[sel[1]];
    const fxA = (m, a) => m.fx?.includes(a) ? ' disabled' : '', fxL = (m, a) => m.fx?.includes(a) ? ' 🔒' : '', fixed = (m, a) => !!m?.fx?.includes(a);
    const partBtns = (m, t, cn) => TYPES[t].parts.filter(p => !(cn && p === 'da')).map(p => '<button type="button" data-part="' + p + '"' + ((p === 'da' ? m.da : !m.off.includes(p)) ? ' class="is-on"' : '') + '>' + PART[p] + '</button>').join('');
    function insp() {
      if (multi.length > 1) { const L = multi.map(([wi, i]) => st.walls[wi].mods[i]), tot = L.reduce((s, m) => s + m.w, 0), wi = multi[0][0], free = limit(st, wi) - start(st, wi) - st.walls[wi].mods.reduce((s, m) => s + m.w, 0);
        return '<b>' + multi.length + ' module ' + WN(wi) + '</b> · tổng ' + tot + ' · tường còn trống ' + free +
          '<button type="button" class="btn btn-outline btn-sm" data-even title="Chia đều rộng (giữ tổng)">⇔ Chia đều</button><button type="button" class="btn btn-outline btn-sm" data-fill title="Dàn kín: chia phần tường còn trống đều cho các module đang chọn">⇹ Dàn kín</button><button type="button" class="btn btn-outline btn-sm" data-mdel>✕ Xoá ' + multi.length + '</button>' + saveHtml(); }
      const m = selMod();
      if (!m) return '<span class="kb-muted">Chưa chọn – bấm 1 tủ trên hình (hoặc 3D) để sửa. Tường đang thêm: ' + WN(cur) + '</span>';
      if (sel[0] === 'c') {
        const c = corner(st);
        return '<b>Khối góc</b><select data-ck aria-label="Loại khối góc">' + KINDS.map(k => '<option value="' + k + '"' + (k === c.k ? ' selected' : '') + '>' + TYPES[k].name + '</option>').join('') + '</select>' +
          '<label>Nhánh tường 1 <input type="number" data-ca step="50" min="400" max="2000" value="' + c.a + '"></label><label>Nhánh tường 2 <input type="number" data-cb step="50" min="400" max="2000" value="' + c.b + '"></label>' +
          '<label>Sâu <input type="number" data-cd step="10" min="250" max="900" value="' + c.d + '"></label><span class="kb-seg kb-parts" role="group" aria-label="Thành phần">' + partBtns(c, c.k, 1) + '</span>';
      }
      const T = TYPES[m.t], h = m.t === 'bo' ? host(st.walls[sel[0]].mods, sel[1]) : null;
      return '<b>' + WN(sel[0]) + ' #' + (sel[1] + 1) + '</b><select data-type aria-label="Loại module">' + Object.entries(TYPES).map(([k, x]) => '<option value="' + k + '"' + (k === m.t ? ' selected' : '') + '>' + x.name + '</option>').join('') + '</select>' +
        (m.mn ? '<span class="kb-muted" title="Chèn từ mẫu tủ của tôi – chiều 🔒 cố định theo tag của mẫu">mẫu ' + esc(m.mn) + '</span>' : '') +
        '<label>' + (m.t === 'bo' ? 'R' : 'Rộng') + fxL(m, 'w') + ' <input type="number" data-w step="10" min="50" max="3000" value="' + m.w + '"' + fxA(m, 'w') + '></label>' +
        (m.t === 'bo' ? '<span class="kb-muted">theo ' + TYPES[h.t].s.toLowerCase() + ' kề: sâu ' + h.d + (h.t !== 'cao' ? ', mặt trên liền' : '') + '</span>' :
          '<label>Sâu' + fxL(m, 'd') + ' <input type="number" data-d step="10" min="150" max="1200" value="' + m.d + '"' + fxA(m, 'd') + '></label>' +
          (T.h ? '<label>Cao' + fxL(m, 'h') + ' <input type="number" data-h step="10" min="100" max="2600" value="' + m.h + '"' + fxA(m, 'h') + '></label>' : '') +
          (T.e != null ? '<label title="Đáy tủ treo cách sàn">Cách sàn <input type="number" data-e step="10" min="0" max="2400" value="' + m.e + '"></label>' : '') +
          '<label title="Số cánh mở (trống = tự chia ≤ 650 / cánh)">Số cánh <input type="number" data-dn min="1" max="8" placeholder="tự" value="' + (m.dn || '') + '"></label>') +
        '<span class="kb-seg kb-parts" role="group" aria-label="Thành phần">' + partBtns(m, m.t) + '</span>' +
        (m.t === 'bo' ? '' : '<button type="button" class="btn btn-outline btn-sm" data-ins="dot" title="Thêm đợt vào lòng tủ (chỉnh cao trong danh sách)">＋ Đợt</button><button type="button" class="btn btn-outline btn-sm" data-ins="chia" title="Thêm tấm chia hồi đứng">＋ Chia hồi</button><button type="button" class="btn btn-outline btn-sm" data-ins="cdot" title="Chia đều đợt trong từng khoang (bấm thêm = thêm 1 đợt)">＋ Chia đợt</button><button type="button" class="btn btn-outline btn-sm" data-ins="nk" title="Ngăn kéo lộ (không cánh che) xếp từ đáy lên (bấm thêm = thêm 1 ngăn)">＋ Ngăn kéo</button><button type="button" class="btn btn-outline btn-sm" data-ins="nkt" title="Ngăn kéo trong cánh: mặt phẳng lùi sau cánh, phía bản lề có tấm chặn + hồi phụ (quy ước chỉnh ở Thiết lập)">＋ NK trong cánh</button>' +
          m.ins.map((x, j) => '<label class="kb-insr">' + INS[x.t] + ' <input type="number" data-insv="' + j + '" step="' + (/^(cdot|nk|nkt)$/.test(x.t) ? 1 : 10) + '" value="' + x.at + '">' + (x.t === 'nk' ? ' cao <input type="number" data-insh="' + j + '" step="10" value="' + x.h + '">' : '') +
            (x.t === 'nkt' ? ' khoang <input type="number" data-insc="' + j + '" min="0" max="9" step="1" value="' + (x.c || '') + '" placeholder="tất cả" title="Khoang thứ mấy tính từ trái (giữa các chia hồi) · trống = mọi khoang">' : '') +
            (x.t === 'cdot' ? gapHtml(x, j) : '') + '<button type="button" class="kb-x" data-insx="' + j + '" title="Bỏ">✕</button></label>').join('')) +
        fcHtml(m) +
        '<button type="button" class="btn btn-outline btn-sm" data-move="-1">◀</button><button type="button" class="btn btn-outline btn-sm" data-move="1">▶</button><button type="button" class="btn btn-outline btn-sm" data-dup>⧉ Nhân đôi</button><button type="button" class="btn btn-outline btn-sm" data-del>✕ Xoá</button>' + saveHtml();
    }
    // ---- mẫu tủ của tôi: lưu theo tài khoản (/api/cabinet-plans/_mau-tu, kind 'mod') – chỉ trong Bản vẽ tủ (cần đăng nhập)
    // mẫu = {tag nhóm, ax: {w, h, d}: 'g' nhập được / 'c' cố định, mods: 1 hoặc nhiều module liền}; chèn vào tường đang thêm, chiều 'c' khoá 🔒
    const MURL = '/api/cabinet-plans/_mau-tu', SH = root.GDHomeShell;
    let mdoc = null;   // null: chưa có (trang khách / chưa đăng nhập)
    const mload = () => SH?.api && opts.plan ? SH.api(MURL).then(d => { mdoc = d; render(); }).catch(() => {}) : null;
    root.addEventListener?.('gd-mau-reload', mload);   // plugin SketchUp: bản mẫu mới từ web về sau bản nhớ trên máy
    const msave = plans => SH.api(MURL, {method: 'POST', body: {plans, baseAt: mdoc.updatedAt}}).then(d => { mdoc = d; render(); return d; }, err => { say(err.message); mload(); throw err; });
    const AXN = {w: 'Rộng', h: 'Cao', d: 'Sâu'};
    const mSize = d => { const L = d.mods || []; return L.reduce((s, m) => s + m.w, 0) + '×' + Math.max(0, ...L.map(m => m.h || 0)) + '×' + Math.max(0, ...L.map(m => m.d || 0)); };
    function mauHtml() {
      if (!mdoc) return '';
      const P = mdoc.plans.filter(p => p.kind === 'mod' && p.data?.mods?.length), tags = [...new Set(P.map(p => p.data.tag || 'Chưa phân nhóm'))].sort();
      return '<h4>Mẫu tủ của tôi' + (root.sketchup ? '' : ' <button type="button" class="btn btn-outline btn-sm" data-sutok title="Copy mã kết nối để plugin SketchUp (Tủ module như web) dùng chung thư viện mẫu này – dùng được 30 ngày, không gửi mã cho người khác">⧉ Mã cho SketchUp</button>') + '</h4>' + (P.length ? '' : '<small class="kb-muted">Chọn tủ trên hình → Lưu mẫu (ô sửa phía trên)</small>') +
        tags.map(t => '<div class="kb-mtag">' + esc(t) + '</div><div class="kb-pal-list kb-pal-mau">' + P.filter(p => (p.data.tag || 'Chưa phân nhóm') === t).map(p =>
          '<button type="button" data-mau="' + esc(p.id) + '" title="Chèn vào ' + WN(cur).toLowerCase() + ' · ' + Object.entries(p.data.ax || {}).map(([a, v]) => AXN[a] + ' ' + (v === 'c' ? 'cố định' : 'nhập')).join(', ') + ' · chuột phải: xoá mẫu">' + esc(p.name || 'Mẫu') +
          '<small>' + mSize(p.data) + ' · ' + ['w', 'h', 'd'].map(a => p.data.ax?.[a] === 'c' ? '🔒' : '↔').join('') + '</small></button>').join('') + '</div>').join('') +
        '<datalist id="kb-mtags">' + tags.map(t => '<option value="' + esc(t) + '">').join('') + '</datalist>';
    }
    const saveHtml = () => !mdoc ? '' : '<span class="kb-msave" title="Lưu tủ đang chọn (hoặc nhiều tủ Ctrl + bấm) làm mẫu của tôi. Tag Rộng / Cao / Sâu: nhập = chèn xong sửa được, cố định = khoá 🔒">' +
      '<input data-mname placeholder="Tên mẫu" style="width:110px"><input data-mtag list="kb-mtags" placeholder="Nhóm: tủ áo, kệ tivi…" style="width:120px">' +
      ['w', 'h', 'd'].map(a => '<select data-max="' + a + '" aria-label="' + AXN[a] + '"><option value="g">' + AXN[a] + ' nhập</option><option value="c">' + AXN[a] + ' cố định</option></select>').join('') +
      '<button type="button" class="btn btn-outline btn-sm" data-msave>☆ Lưu mẫu</button></span>';
    rootEl.addEventListener('click', e => {
      if (e.target.closest('[data-sutok]')) {   // phiên đăng nhập web (cùng chỗ shell.js đọc) -> plugin SketchUp gọi API mẫu tủ thay trình duyệt
        let t = ''; try { t = localStorage.getItem('gdhome_token') || JSON.parse(localStorage.getItem('gdhome_session') || 'null')?.token || ''; } catch { /* không có phiên */ }
        if (!t) return say('Cần đăng nhập web trước');
        return navigator.clipboard.writeText(t).then(() => say('Đã copy mã – trong SketchUp: Tủ module (như web) → 🔑 Kết nối web → dán'), () => say('Không copy được mã'));
      }
      const b = e.target.closest('[data-msave], [data-mau]'); if (!b || !mdoc) return;
      if (b.dataset.mau) { const p = mdoc.plans.find(x => x.id === b.dataset.mau); if (!p) return;
        const wi = sel && sel[0] !== 'c' ? sel[0] : cur, at = sel && sel[0] === wi ? sel[1] + 1 : st.walls[wi].mods.length, fx = ['w', 'h', 'd'].filter(a => p.data.ax?.[a] === 'c');
        const L = p.data.mods.map(x => normMod({...JSON.parse(JSON.stringify(x)), ...(fx.length ? {fx} : {}), mn: p.name}));
        st.walls[wi].mods.splice(at, 0, ...L); sel = [wi, at]; multi = []; cur = wi; say('Đã chèn mẫu ' + p.name + ' vào ' + WN(wi).toLowerCase()); return commit(); }
      const L = (multi.length > 1 ? multi : sel && sel[0] !== 'c' ? [sel] : []).map(([wi, i]) => st.walls[wi].mods[i]).filter(Boolean);
      if (!L.length) return say('Chọn 1 tủ (hoặc Ctrl + bấm nhiều tủ) để lưu mẫu');
      const box = b.closest('.kb-msave'), name = box.querySelector('[data-mname]').value.trim().slice(0, 80) || TYPES[L[0].t].s + ' ' + L.reduce((s, m) => s + m.w, 0);
      const ax = Object.fromEntries([...box.querySelectorAll('[data-max]')].map(x => [x.dataset.max, x.value === 'c' ? 'c' : 'g']));
      const mods = L.map(m => { const c = JSON.parse(JSON.stringify(m)); delete c.fx; delete c.mn; return c; });
      msave([...mdoc.plans, {id: 'm' + Date.now().toString(36), kind: 'mod', name, data: {tag: box.querySelector('[data-mtag]').value.trim().slice(0, 40), ax, mods}, updatedAt: Date.now()}]).then(() => say('Đã lưu mẫu ' + name), () => {});
    });
    rootEl.addEventListener('contextmenu', e => { const b = e.target.closest('[data-mau]'); if (!b || !mdoc) return; e.preventDefault();
      const p = mdoc.plans.find(x => x.id === b.dataset.mau); if (p && confirm('Xoá mẫu "' + p.name + '" khỏi thư viện của anh? (không lấy lại được)')) msave(mdoc.plans.filter(x => x !== p)).then(() => say('Đã xoá mẫu ' + p.name), () => {}); });
    // thông thủy các ô chia đợt (từ dưới lên, khoang thứ nhất): n ô nhập được, ô trên cùng = phần còn lại; số mờ = đang chia đều
    const gapHtml = (x, j) => { const G = model(st).gp?.[sel.join()] || {g: []};
      return ' <span class="kb-gaps" title="Thông thủy từng ô giữa các đợt, tính từ dưới lên (mm). Trống = chia đều; ô trên cùng lấy phần còn lại">ô' + Array.from({length: x.at}, (_, k) => ' <input type="number" data-insg="' + j + ',' + k + '" step="10" min="0" style="width:58px" value="' + (x.g?.[k] ?? '') + '" placeholder="' + (G.g[k] != null ? Math.round(G.g[k]) : '') + '">').join('') +
        ' · trên ' + (G.g[x.at] != null ? Math.round(G.g[x.at]) : '–') + '</span>'; };
    // ô cánh: hàng (dưới / kho) × cột (giữa các chia hồi người đặt) – chọn tự động / cánh mở / ngăn kéo n / để hở (m.fc)
    const FCK = [['', 'Tự động'], ['c', 'Cánh mở'], ['n1', 'Ngăn kéo 1'], ['n2', 'Ngăn kéo 2'], ['n3', 'Ngăn kéo 3'], ['n4', 'Ngăn kéo 4'], ['h', 'Để hở']];
    const fcHtml = m => { if (m.t === 'bo' || !on(m, 'canh')) return ''; const nc = m.ins.filter(i => i.t === 'chia').length + 1, rows = lv(st, m).kho != null ? [[0, 'dưới'], [1, 'kho']] : [[0, '']];
      return '<span class="kb-fc" title="Kiểu từng ô cánh: tự động (cánh ngang dẹt rộng/cao > 2 thành ngăn kéo), cánh mở, ngăn kéo, để hở">' + rows.flatMap(([r, rn]) => Array.from({length: nc}, (_, c) => { const k = r + ',' + c;
        return '<label>Ô' + (rn ? ' ' + rn : '') + (nc > 1 ? ' ' + (c + 1) : '') + ' <select data-fc="' + k + '">' + FCK.map(([v, t]) => '<option value="' + v + '"' + ((m.fc?.[k] || '') === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>'; })).join('') + '</span>'; };
    function render() {
      if (sel && !selMod()) sel = null;
      if (!act(st).includes(cur)) cur = 0;
      rootEl.querySelectorAll('[data-shape]').forEach(b => b.classList.toggle('is-on', b.dataset.shape === st.shape));
      rootEl.querySelectorAll('[data-len]').forEach(i => { i.value = st.walls[i.dataset.len].len; });
      rootEl.querySelectorAll('[data-end]').forEach(i => { i.value = st.ends[i.dataset.end]; i.hidden = cornerEnd(st, +i.dataset.end, 0) && cornerEnd(st, +i.dataset.end, 1); });
      q('[data-ceil]').value = st.ceil; q('[data-aisle]').value = st.aisle; q('[data-ix]').value = st.ix ?? '';
      q('[data-act=corner]').classList.toggle('is-on', !!st.corner); q('[data-act=island]').classList.toggle('is-on', st.island);
      rootEl.querySelectorAll('[data-own]').forEach(g => g.querySelectorAll('[data-ov]').forEach(b => b.classList.toggle('is-on', +b.dataset.ov === st.own[g.dataset.own])));
      rootEl.querySelectorAll('[data-opt]').forEach(b => b.classList.toggle('is-on', +!!st.opt[b.dataset.opt] === +b.dataset.v));
      q('[data-hs]').value = st.opt.hs; q('[data-bs]').value = st.bs.k; q('[data-bsc]').value = st.bs.c;
      rootEl.querySelectorAll('[data-bsk]').forEach(i => { i.value = st.bs[i.dataset.bsk]; });
      rootEl.querySelectorAll('[data-ctj]').forEach(i => { if (document.activeElement !== i) i.value = st.jt.ct[i.dataset.ctj].join(', '); });
      rootEl.querySelectorAll('[data-bsj]').forEach(i => { if (document.activeElement !== i) i.value = st.jt.bs[i.dataset.bsj].join(', '); });
      // ẩn / hiện theo điều kiện: mục nào không áp dụng cho phương án đang dựng thì ẩn
      const A = act(st), allM = A.flatMap(wi => st.walls[wi].mods), da = allM.some(m => on(m, 'da')), up = allM.some(m => m.t === 'treo') || corner(st)?.k === 'treo', run = wi => A.includes(wi) && runs(st, wi).length;
      const VIS = {aisle: st.shape === 'II' || A.includes(3), isx: A.includes(3), hs: st.opt.pano, tn: !st.opt.khe, noda: !da, bs: da, bsc: da && st.bs.k > 1, bsh: da && st.bs.k > 0, bst: da && st.bs.k === 2,
        ...Object.fromEntries([0, 1, 2, 3].map(i => ['ct' + i, run(i)])), ...Object.fromEntries([0, 1, 2].map(i => ['bj' + i, run(i) && (st.bs.k === 1 || st.bs.k === 3) && i !== 3]))};
      C.setup.vis(rootEl, {...VIS, ...Object.fromEntries([0, 1, 2, 3].map(i => ['lw' + i, A.includes(i)])), own0: LU(st) && !corner(st), own1: st.shape === 'U', corner: LU(st), island: st.shape !== 'II', mub: up, muf: up, mst: da});
      q('.kb-pal').innerHTML = (act(st).length > 1 ? '<div class="kb-seg kb-cur" role="group" aria-label="Thêm vào tường">' + act(st).map(i => '<button type="button" data-cur="' + i + '"' + (cur === i ? ' class="is-on"' : '') + '>' + WN(i) + '</button>').join('') + '</div>' : '') +
        '<h4>Thùng tủ</h4><div class="kb-pal-list kb-pal-tall">' + Object.entries(TYPES).map(([k, t]) => '<button type="button" draggable="true" data-add="' + k + '" title="Thêm ' + t.name.toLowerCase() + ' vào ' + WN(cur).toLowerCase() + '">' + t.name + '<small>' + (t.d ? t.w + '×' + (t.h || 'trần') + '×' + t.d : 'R ' + t.w) + '</small></button>').join('') + '</div>' +
        '<h4>Trong thùng (tủ đang chọn)</h4><div class="kb-pal-list kb-pal-lo"><button type="button" data-ins="dot">Đợt<small>giữa khoang trống</small></button><button type="button" data-ins="chia">Chia hồi<small>giữa khoang rộng</small></button><button type="button" data-ins="cdot">Chia đợt<small>đợt cách đều</small></button><button type="button" data-ins="nk">Ngăn kéo lộ<small>mặt ' + Q(st).nkH + ', từ đáy lên</small></button><button type="button" data-ins="nkt">NK trong cánh<small>sau cánh, tấm chặn bản lề</small></button></div>' + mauHtml();
      q('.kb-insp').innerHTML = insp();
      const wn = warnings(st), used = act(st).map(wi => WN(wi) + ' ' + st.walls[wi].mods.reduce((s, m) => s + m.w, 0) + '/' + (limit(st, wi) - start(st, wi)));
      rootEl.querySelectorAll('[data-act=matv]').forEach(b => b.classList.toggle('is-on', matv)); rootEl.querySelectorAll('[data-act=detail]').forEach(b => b.classList.toggle('is-on', det)); rootEl.querySelectorAll('[data-act=hinge]').forEach(b => b.classList.toggle('is-on', showHL));
      q('.kb-cuts').innerHTML = st.cuts.map((c, i) => '<button type="button" class="kb-chip" data-cutx="' + i + '" title="Bỏ mặt cắt ' + LB(i) + '-' + LB(i) + ' (kéo nét cắt trên hình để dời, chuột phải: đảo hướng nhìn)">' + LB(i) + '-' + LB(i) + ' ' + (c.k === 'd' ? 'dọc' : 'ngang ' + c.y) + ' ✕</button>').join('');
      rootEl.querySelectorAll('[data-act=cutd],[data-act=cutn]').forEach(b => b.classList.toggle('is-on', pick === b.dataset.act.slice(3))); draw.classList.toggle('kb-picking', !!pick);
      q('[data-tn]').value = st.opt.tn; q('[data-gap]').value = st.opt.gap;
      rootEl.querySelectorAll('[data-qu]').forEach(i => { if (document.activeElement !== i) i.value = st.qu[i.dataset.qu] ?? ''; });
      rootEl.querySelectorAll('[data-mat]').forEach(b => C.paintMat(b, st.mat[b.dataset.mat]));
      U.show({warn: wn, svg: drawSvg(st, sel, {hl: showHL, det, vl: vl()}), info: used.join(' · ') + ' · trần ' + st.ceil});
      for (const [wi, i] of multi) draw.querySelectorAll('[data-mod="' + wi + ',' + i + '"]').forEach(g => g.classList.add('is-sel'));
      // bảng gọn 5 cột cho cột bên 340px: số đo không xuống dòng, đợt / chia / ngăn kéo gộp 1 cột
      q('.kb-sum').innerHTML = '<table class="kb-table kb-tnw"><thead><tr><th>Vị trí</th><th>Module</th><th>R × C × S</th><th>Cánh</th><th>Lắp trong</th></tr></thead><tbody>' +
        rows(st).map((x, i) => '<tr class="kb-w' + (i % 2) + '"><td>' + x.nm + '</td><td>' + esc(x.t) + (x.da ? ' · đá' : '') + '</td><td>' + x.size.replace(/ × /g, '×') + '</td><td>' + x.dr.replace(/ × /g, '×') + '</td><td>' +
          [x.dot && x.dot + ' đợt', x.chia && x.chia + ' chia', x.nk && x.nk + ' NK'].filter(Boolean).join(' · ') + '</td></tr>').join('') + '</tbody></table>' + statsHtml();
    }
    // bảng thống kê ván + phụ kiện (copy Excel như tủ bếp)
    const TB = () => { const S = stats(st); return [{id: 'van', t: 'THỐNG KÊ VÁN (tấm phẳng ≤ 1200 × 2400)', h: ['Tấm', 'Dài × rộng × dày', 'SL', 'Vật liệu', 'm²'], r: S.P.map(p => { const k = (p.mt.endsWith('trên') ? 'u' : 'l') + (p.mt.startsWith('Thùng') ? 'b' : 'f'), x = mt(k); return [p.n, p.s.join('×'), p.c, p.mt + (x ? ' · ' + x.n : ''), p.m2.toFixed(2)]; })
      .concat([['Tổng thùng', '', '', '', S.m2.b.toFixed(2)], ['Tổng cánh', '', '', '', S.m2.f.toFixed(2)]])}, {id: 'pk', t: 'PHỤ KIỆN', h: ['Phụ kiện', 'Số lượng'], r: S.A}]; };
    const statsHtml = () => TB().map(tb => '<h4 class="kb-qh">' + tb.t + ' <button type="button" class="btn btn-outline btn-sm" data-qcopy="' + tb.id + '">⧉ Copy Excel</button></h4><table class="kb-table kb-tnw"><thead><tr>' + tb.h.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' +
      tb.r.map((r, i) => '<tr class="kb-w' + (i % 2) + '">' + r.map(c => '<td>' + esc(String(c)) + '</td>').join('') + '</tr>').join('') + '</tbody></table>').join('');
    function commit() { U.save(st); render(); }
    function del() { if (multi.length > 1) { const wi = multi[0][0], L = multi.map(([, i]) => st.walls[wi].mods[i]); st.walls[wi].mods = st.walls[wi].mods.filter(m => !L.includes(m)); multi = []; sel = null; return commit(); }
      if (!sel) return; if (sel[0] === 'c') st.corner = null; else st.walls[sel[0]].mods.splice(sel[1], 1); sel = null; commit(); }
    // đợt mới: giữa khoảng trống lớn nhất của lòng tủ; chia hồi mới: giữa khoang rộng nhất
    function addIns(t) {
      const m = selMod();
      if (!m || sel[0] === 'c' || m.t === 'bo') return say('Chọn 1 tủ cao / thấp / treo trước');
      const L = lv(st, m);
      if (t === 'cdot' || t === 'nk' || t === 'nkt') { const x = m.ins.find(i => i.t === t); if (x) x.at = Math.min(x.at + 1, {nk: 8, nkt: 6, cdot: 12}[t]); else m.ins.push(t === 'nk' ? {t, at: 2, h: Q(st).nkH} : {t, at: 2}); return commit(); }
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
      drag = {wi, i, layer, x: e.clientX, y: e.clientY, s: u, d: 0, moved: false, rs: Math.abs(u - x1) <= 60 && !fixed(st.walls[wi].mods[i], 'w') ? st.walls[wi].mods[i].w : 0};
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
        '<div class="kb-menu-h">Lắp trong thùng</div>' + (m.t === 'bo' ? '' : Object.entries(INS).map(([k, t]) => '<button type="button" data-mi="' + k + '">＋ ' + ({dot: 'Đợt', chia: 'Chia hồi', cdot: 'Chia đợt', nk: 'Ngăn kéo lộ', nkt: 'Ngăn kéo trong cánh'}[k]) + '</button>').join('')) +
        '<button type="button" data-mdup>⧉ Nhân đôi</button><button type="button" data-mx>✕ Xoá</button>', e.clientX, e.clientY);
    });
    rootEl.addEventListener('contextmenu', e => { const b = e.target.closest('[data-mat]'); if (!b) return; e.preventDefault(); e.stopPropagation(); st.mat[b.dataset.mat] = null; commit(); }, true);
    U.menu.addEventListener('click', e => {
      const b = e.target.closest('button'), m = selMod();
      if (b?.dataset.cutf != null) { U.closeMenu(); const c = st.cuts[+b.dataset.cutf]; c.f = -c.f; return commit(); }
      if (b?.dataset.cutx != null) { U.closeMenu(); st.cuts.splice(+b.dataset.cutx, 1); return commit(); }
      if (!b || !m || sel[0] === 'c') return;
      const l = st.walls[sel[0]].mods; U.closeMenu();
      if (b.dataset.mw) { if (fixed(m, 'w')) return say('Rộng cố định theo mẫu ' + (m.mn || '')); m.w = +b.dataset.mw; }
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
      if (b?.dataset.mat) { const k = b.dataset.mat; C.pickMat(b, (k === 'st' ? 'Đá · ' : 'Mã gỗ · ') + MATS.find(x => x[0] === k)[1], m => { st.mat[k] = m; commit(); }, k === 'st').catch(err => say(err.message)); return; }
      if (b?.dataset.qcopy) { const tb = TB().find(x => x.id === b.dataset.qcopy); navigator.clipboard?.writeText([tb.h, ...tb.r].map(r => r.join('\t')).join('\n')).then(() => say('Đã copy bảng "' + tb.t + '" – dán vào Excel (Ctrl+V)'), () => say('Không copy được – trình duyệt chặn clipboard')); return; }
      if (b?.dataset.shape) { st.shape = b.dataset.shape; if (st.shape === 'II') st.island = false; return commit(); }
      if (b?.dataset.ov != null && b.closest('[data-own]')) { st.own[+b.closest('[data-own]').dataset.own] = +b.dataset.ov; return commit(); }
      if (b?.dataset.opt) { st.opt[b.dataset.opt] = b.dataset.v === '1'; return commit(); }
      if (b?.hasAttribute('data-ixmid')) { st.ix = null; return commit(); }
      if (b?.dataset.act === 'island') { st.island = !st.island; if (st.island && !st.walls[3].mods.length) st.walls[3].mods.push(normMod({...mod('thap'), w: st.walls[3].len, d: 600, da: 1})); if (st.island) cur = 3; return commit(); }   // đảo mới: 1 tủ thấp có mặt đá dài bằng đảo
      if (b?.dataset.cur) { cur = +b.dataset.cur; return render(); }
      if (b?.dataset.act === 'corner') { st.corner = st.corner ? null : {k: 'cao', a: 1000, b: 1000, d: 600, off: [], ins: []}; sel = st.corner ? ['c'] : null; return commit(); }
      if (b?.dataset.add) { const wi = sel && sel[0] !== 'c' ? sel[0] : cur, at = sel && sel[0] === wi ? sel[1] + 1 : st.walls[wi].mods.length; st.walls[wi].mods.splice(at, 0, mod(b.dataset.add)); sel = [wi, at]; return commit(); }
      if (b?.dataset.ins) return addIns(b.dataset.ins);
      const m = selMod();
      if (m && b?.dataset.part) { const tgt = sel[0] === 'c' ? st.corner : m, p = b.dataset.part; if (p === 'da') { if (tgt.da) delete tgt.da; else tgt.da = 1; } else tgt.off = tgt.off.includes(p) ? tgt.off.filter(x => x !== p) : [...tgt.off, p]; return commit(); }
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
      if (t.dataset.qu) { const r = QU.find(x => x[0] === t.dataset.qu); if (t.value === '') delete st.qu[r[0]]; else st.qu[r[0]] = clamp(t.value, r[3], r[4]); return commit(); }
      if (t.hasAttribute('data-ceil')) { st.ceil = clamp(t.value, M0.ceilMin, M0.ceilMax); return commit(); }
      if (t.hasAttribute('data-tn')) { st.opt.tn = +t.value; return commit(); }
      if (t.hasAttribute('data-gap')) { st.opt.gap = +t.value; return commit(); }
      if (t.dataset.end != null) { st.ends[+t.dataset.end] = +t.value & 3; return commit(); }
      if (t.hasAttribute('data-aisle')) { st.aisle = clamp(t.value, 800, 3000); return commit(); }
      if (t.hasAttribute('data-ix')) { st.ix = t.value === '' ? null : clamp(t.value, 0, 9000); return commit(); }
      if (t.hasAttribute('data-hs')) { st.opt.hs = +t.value; return commit(); }
      if (t.hasAttribute('data-bs')) { st.bs.k = +t.value; return commit(); }
      if (t.hasAttribute('data-bsc')) { st.bs.c = t.value; return commit(); }
      if (t.dataset.bsk) { const k = t.dataset.bsk; st.bs[k] = k === 'm' ? clamp(t.value, 0, 10) : clamp(t.value, k === 'h' ? 100 : 50, 1200); return commit(); }
      if (t.dataset.ctj != null || t.dataset.bsj != null) { const L = (t.value.match(/\d+/g) || []).map(Number).filter(v => v > 0).slice(0, 10).sort((a, b) => a - b); if (t.dataset.ctj != null) st.jt.ct[+t.dataset.ctj] = L; else st.jt.bs[+t.dataset.bsj] = L; return commit(); }
      if (!m) return;
      if (sel[0] === 'c') {
        const c = st.corner;
        if (t.hasAttribute('data-ck')) c.k = t.value; else if (t.hasAttribute('data-ca')) c.a = clamp(t.value, 400, 2000); else if (t.hasAttribute('data-cb')) c.b = clamp(t.value, 400, 2000); else if (t.hasAttribute('data-cd')) c.d = clamp(t.value, 250, 900);
        return commit();
      }
      const l = st.walls[sel[0]].mods;
      if (t.dataset.fc) { const k = t.dataset.fc; m.fc ||= {}; if (t.value) m.fc[k] = t.value; else delete m.fc[k]; if (!Object.keys(m.fc).length) delete m.fc; return commit(); }
      if (t.hasAttribute('data-type')) { l[sel[1]] = normMod({...mod(t.value), w: m.w, ins: m.ins}); return commit(); }
      if (['w', 'h', 'd'].some(a => t.hasAttribute('data-' + a) && fixed(m, a))) return render();
      if (t.hasAttribute('data-w')) m.w = clamp(t.value, m.t === 'bo' ? 50 : 150, 3000);
      else if (t.hasAttribute('data-d')) m.d = clamp(t.value, 150, 1200);
      else if (t.hasAttribute('data-h')) m.h = clamp(t.value, 100, 2600);
      else if (t.hasAttribute('data-e')) m.e = clamp(t.value, 0, 2400);
      else if (t.hasAttribute('data-dn')) { if (t.value) m.dn = clamp(t.value, 1, 8); else delete m.dn; }
      else if (t.dataset.insv != null) { const x = m.ins[+t.dataset.insv]; x.at = x.t === 'nk' ? clamp(t.value, 1, 8) : x.t === 'nkt' ? clamp(t.value, 1, 6) : x.t === 'cdot' ? clamp(t.value, 1, 12) : clamp(t.value, 0, 3000); }
      else if (t.dataset.insc != null) { const x = m.ins[+t.dataset.insc]; x.c = t.value === '' ? 0 : clamp(t.value, 0, 9); }
      else if (t.dataset.insg) { const [j, k] = t.dataset.insg.split(',').map(Number), x = m.ins[j], g = (x.g || []).slice(0, x.at); while (g.length < x.at) g.push(null); g[k] = t.value === '' ? null : clamp(t.value, 0, 3000); if (g.some(v => v != null)) x.g = g; else delete x.g; }
      else if (t.dataset.insh != null) m.ins[+t.dataset.insh].h = clamp(t.value, 100, 600);
      else return;
      commit();
    });
    render(); mload();
    return {get state() { return st; }};
  }

  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => { const el = document.getElementById('md-root'); if (el) mount(el, {mode: 'client'}); });
  const api = {TYPES, S, stats, sample, normalize, encode, decode, model, warnings, drawSvg, rows, summary, lv, host, limit, start, mount};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDModule = api;
})(typeof window !== 'undefined' ? window : globalThis);
