/* Bố trí layout (/bo-tri): thư viện đồ (mm), bắt tường, soát vướng, nét vẽ. Nền là bản đo của /ve-hien-trang (GDPlanCore), không sửa bản đo.
   Món đồ: {id, t: loại, x, y (tâm, mm), rot (độ), w, d, mir, name?, cab? (bản vẽ tủ), fp? (hình chiếu bằng tủ thật)}; lưng đồ ở cạnh y = -d/2.
   Tường chéo: hug = mặt đồ giữ thẳng theo nhà, lưng + hồi cắt ôm theo tường; run = {room, s, len} hệ tủ chạy theo chu vi phòng từ mốc s (mm), dài len, qua góc nào cũng tự nối mặt trước.
   Hình phụ thuộc bản đo (hug, run) tính bằng prep() -> _g, không lưu. */
(function (root, factory) {
  const api = factory(root.GDPlanCore || (typeof require !== 'undefined' ? require('./ve-hien-trang-core.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api; else root.GDLayoutCore = api;
})(typeof self !== 'undefined' ? self : this, C => {
  const {add, sub, mul, dot, len, unit} = C, mod = (a, b) => ((a % b) + b) % b, cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  // wall: lưng áp tường · need: khoảng trống nên có phía trước · over: được nằm chồng (thảm, người, thiết bị trên tủ) · inwall: nằm trong bề dày tường · lead: có gióng tên ra ngoài
  const TYPES = {
    sofa3: {g: 'Phòng khách', label: 'Sofa', w: 2200, d: 900, wall: 1, lead: 1},
    sofaL: {g: 'Phòng khách', label: 'Sofa góc', w: 2700, d: 1600, wall: 1, lead: 1},
    ghe: {g: 'Phòng khách', label: 'Ghế đơn', w: 750, d: 750},
    bantra: {g: 'Phòng khách', label: 'Bàn trà', w: 1100, d: 600, lead: 1},
    tratron: {g: 'Phòng khách', label: 'Bàn trà tròn', w: 800, d: 800, lead: 1},
    tivi: {sys: 1, g: 'Phòng khách', label: 'Kệ tivi', w: 1800, d: 400, wall: 1, lead: 1},
    giay: {sys: 1, g: 'Phòng khách', label: 'Hệ tủ giày', w: 1200, d: 350, wall: 1, need: 700, lead: 1},
    tho: {sys: 1, g: 'Phòng khách', label: 'Tủ thờ', w: 1270, d: 480, wall: 1, need: 700, lead: 1},
    bep: {sys: 1, g: 'Bếp + ăn', label: 'Hệ tủ bếp', w: 3000, d: 600, wall: 1, need: 900, lead: 1},
    beptu: {g: '', label: 'Bếp nấu', w: 730, d: 430, over: 1},
    chau: {g: '', label: 'Chậu rửa', w: 780, d: 450, over: 1},
    tulanh: {g: 'Bếp + ăn', label: 'Tủ lạnh', w: 912, d: 700, wall: 1, need: 900, lead: 1},
    dao: {g: 'Bếp + ăn', label: 'Bàn đảo', w: 1800, d: 900, lead: 1},
    ban4: {g: 'Bếp + ăn', label: 'Bàn ăn 4 ghế', w: 1200, d: 800, lead: 1},
    ban6: {g: 'Bếp + ăn', label: 'Bàn ăn 6 ghế', w: 1600, d: 800, lead: 1},
    bantron: {g: 'Bếp + ăn', label: 'Bàn tròn', w: 1200, d: 1200, lead: 1},
    giuong: {g: 'Phòng ngủ', label: 'Giường đôi', w: 1900, d: 2100, wall: 1, lead: 1},
    giuongdon: {g: 'Phòng ngủ', label: 'Giường đơn', w: 1300, d: 2100, wall: 1, lead: 1},
    tab: {g: 'Phòng ngủ', label: 'Tab đầu giường', w: 500, d: 400, wall: 1},
    ao: {sys: 1, g: 'Phòng ngủ', label: 'Tủ quần áo', w: 1800, d: 600, wall: 1, need: 700, lead: 1},
    phan: {sys: 1, g: 'Phòng ngủ', label: 'Bàn phấn', w: 1000, d: 450, wall: 1, need: 600, lead: 1},
    lam: {sys: 1, g: 'Phòng ngủ', label: 'Bàn làm việc', w: 1200, d: 600, wall: 1, need: 700, lead: 1},
    sach: {sys: 1, g: 'Phòng ngủ', label: 'Giá sách', w: 1200, d: 300, wall: 1, lead: 1},
    xi: {g: 'Vệ sinh', label: 'Bồn cầu', w: 380, d: 700, wall: 1, need: 450},
    lavabo: {g: 'Vệ sinh', label: 'Tủ lavabo', w: 800, d: 500, wall: 1, need: 600},
    sen: {g: 'Vệ sinh', label: 'Buồng tắm', w: 900, d: 900, wall: 1},
    bontam: {g: 'Vệ sinh', label: 'Bồn tắm', w: 1600, d: 750, wall: 1},
    giat: {g: 'Vệ sinh', label: 'Máy giặt', w: 600, d: 600, wall: 1, need: 600, lead: 1},
    dhl: {g: 'Điều hoà', label: 'Điều hoà treo tường', w: 900, d: 230, wall: 1, over: 1, ac: 1, lead: 1},
    dhc: {g: 'Điều hoà', label: 'Điều hoà cassette', w: 840, d: 840, over: 1, ac: 1, lead: 1},
    dho: {g: 'Điều hoà', label: 'Điều hoà nối ống gió', w: 1000, d: 700, wall: 1, over: 1, ac: 1, lead: 1},
    dhn: {g: 'Điều hoà', label: 'Dàn nóng', w: 850, d: 320, wall: 1, ac: 1, out: 1, lead: 1},
    kho: {sys: 1, g: 'Khác', label: 'Tủ kho', w: 800, d: 600, wall: 1, need: 700, lead: 1},
    khoi: {g: 'Khác', label: 'Khối tuỳ ý', w: 1000, d: 600, lead: 1},
    tham: {g: 'Khác', label: 'Thảm', w: 2400, d: 1700, over: 1},
    cay: {g: 'Khác', label: 'Chậu cây', w: 500, d: 500, over: 1},
    nguoi: {g: 'Khác', label: 'Người', w: 500, d: 300, over: 1},
    xay: {g: 'Cải tạo', label: 'Tường xây mới', w: 2000, d: 100, build: 1},
    pha: {g: 'Cải tạo', label: 'Phá tường', w: 900, d: 140, inwall: 1, over: 1},
    cua: {g: 'Cải tạo', label: 'Cửa mới', w: 900, d: 140, inwall: 1, over: 1},
    cab: {g: '', label: 'Tủ', w: 1000, d: 600, wall: 1, need: 700, lead: 1}
  };
  // Thiết bị nằm trong hệ tủ bếp. slot: bề rộng khoang chiếm (tủ lạnh: 2 hồi 18 + khe 45 mỗi bên – LUẬT ĐỒ NỘI THẤT)
  const EQ = {
    lanh: {label: 'Tủ lạnh', t: 'tulanh', w: 912, d: 700, slot: 1038}, chau: {label: 'Chậu rửa', t: 'chau', w: 780, d: 450, slot: 800}, rua: {label: 'Máy rửa bát', w: 600, d: 560, slot: 600},
    bep: {label: 'Bếp nấu', t: 'beptu', w: 730, d: 430, slot: 800}, lo: {label: 'Lò nướng', w: 600, d: 560, slot: 600}
  };
  // Họ đồ: đổi qua lại tại chỗ, khỏi xoá rồi thêm lại
  const FAMILY = [
    ['Sofa', {sofa3: 'Sofa thẳng', sofaL: 'Sofa góc chữ L', ghe: 'Ghế đơn'}], ['Bàn trà', {bantra: 'Chữ nhật', tratron: 'Tròn'}], ['Bàn ăn', {ban4: 'Chữ nhật 4 ghế', ban6: 'Chữ nhật 6 ghế', bantron: 'Tròn'}],
    ['Giường', {giuong: 'Giường đôi', giuongdon: 'Giường đơn'}], ['Tủ, kệ', {tivi: 'Kệ tivi', giay: 'Tủ giày', ao: 'Tủ quần áo', sach: 'Giá sách', tho: 'Tủ thờ', kho: 'Tủ kho'}], ['Bàn', {lam: 'Bàn làm việc', phan: 'Bàn phấn'}],
    ['Chỗ tắm', {sen: 'Buồng tắm đứng', bontam: 'Bồn tắm'}], ['Điều hoà', {dhl: 'Treo tường', dhc: 'Cassette', dho: 'Nối ống gió'}]];
  const familyOf = t => FAMILY.find(f => Object.hasOwn(f[1], t));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, d) => Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d;
  const make = (t, over) => ({id: C.uid(), t, x: 0, y: 0, rot: 0, w: TYPES[t].w, d: TYPES[t].d, ...(t === 'bep' ? {eq: [{k: 'lanh', at: 0}, {k: 'chau', at: 0}, {k: 'bep', at: 0}]} : {}), ...over});
  const nameOf = it => it.name || TYPES[it.t].label;

  // Dữ liệu đã lưu -> chỉ nhận loại đã biết, số đo hợp lý
  function normalize(data) {
    const items = list => (Array.isArray(list) ? list : []).slice(0, 400).filter(i => i && Object.hasOwn(TYPES, i.t)).map(i => ({
      id: /^[\w-]{1,40}$/.test(String(i.id || '')) ? i.id : C.uid(), t: i.t, x: num(i.x, 0), y: num(i.y, 0), rot: num(i.rot, 0) % 360, w: clamp(num(i.w, TYPES[i.t].w), 30, 30000), d: clamp(num(i.d, TYPES[i.t].d), 30, 30000),
      ...(i.mir ? {mir: true} : {}), ...(i.hug ? {hug: true} : {}), ...(i.t === 'tivi' && num(i.inch, 0) ? {inch: clamp(Math.round(num(i.inch, 55)), 20, 120)} : {}), ...(i.auto ? {auto: true} : {}),
      ...(i.run && /^[\w-]{1,40}$/.test(String(i.run.room || '')) && TYPES[i.t].sys ? {run: {room: i.run.room, s: num(i.run.s, 0), len: clamp(num(i.run.len, 2400), 200, 60000)}} : {}),
      ...(i.t === 'bep' && Array.isArray(i.eq) ? {eq: i.eq.filter((q, k, l) => q && Object.hasOwn(EQ, q.k) && l.findIndex(z => z?.k === q.k) === k).map(q => ({k: q.k, at: num(q.at, 0)}))} : {}), ...(i.name ? {name: String(i.name).slice(0, 60)} : {}),
      ...(i.cab ? {cab: String(i.cab).slice(0, 60)} : {}), ...(Array.isArray(i.fp) ? {fp: i.fp.slice(0, 80).filter(r => Array.isArray(r) && r.length === 4).map(r => r.map(v => num(v, 0)))} : {})}));
    const floors = {};
    for (const [k, f] of Object.entries(data?.floors || {}).slice(0, 30)) if (/^[\w-]{1,40}$/.test(k)) floors[k] = {items: items(f?.items), ...(f?.base && typeof f.base === 'object' ? {base: Object.fromEntries(Object.entries(f.base).filter(([a, b]) => /^[\w-]{1,40}$/.test(a) && Array.isArray(b)).slice(0, 100).map(([a, b]) => [a, b.slice(0, 200).map(q => [num(q?.[0], 0), num(q?.[1], 0)])]))} : {}), ...(f?.kinds && typeof f.kinds === 'object' ? {kinds: Object.fromEntries(Object.entries(f.kinds).filter(([a, b]) => /^[\w-]{1,40}$/.test(a) && /^[a-z]{1,12}$/.test(b)).slice(0, 100))} : {})};
    const show = data?.show || {}, info = data?.info || {}, s = v => String(v || '').slice(0, 160);
    return {site: /^[\w-]{1,60}$/.test(String(data?.site || '')) ? data.site : '', floors, show: {dims: !!show.dims, lead: show.lead !== false, sizes: show.sizes !== false, dim: !!show.dim, ac: show.ac !== false}, info: {owner: s(info.owner), work: s(info.work), addr: s(info.addr)}, sync: data?.sync !== false,
      ...(Array.isArray(data?.sheets) ? {sheets: data.sheets.slice(0, 60).filter(q => q && Array.isArray(q.zones)).map(q => ({id: /^[\w-]{1,40}$/.test(String(q.id || '')) ? q.id : C.uid(), dir: ['ngang', 'doc'].includes(q.dir) ? q.dir : '', scale: clamp(num(q.scale, 0), 0, 2000),
        zones: q.zones.slice(0, 40).filter(z => z && /^[\w-]{1,40}$/.test(String(z.floor || ''))).map(z => ({floor: z.floor, rooms: (Array.isArray(z.rooms) ? z.rooms : []).filter(v => /^[\w-]{1,40}$/.test(String(v))).slice(0, 200), ...(z.title ? {title: s(z.title)} : {})}))}))} : {})};
  }

  // ---------- Hình học ----------
  const rad = it => (it.rot || 0) * Math.PI / 180;
  const toW = it => { const c = Math.cos(rad(it)), s = Math.sin(rad(it)); return ([u, v]) => { const x = it.mir ? -u : u; return [it.x + x * c - v * s, it.y + x * s + v * c]; }; };
  const quad = (it, pad = 0) => { const R = toW({...it, mir: false}), x = it.w / 2 + pad, y = it.d / 2 + pad; return [[-x, -y], [x, -y], [x, y], [-x, y]].map(R); };
  // Hình chiếu thật: sofa góc chữ L, tủ góc lấy từ bản vẽ tủ
  function shapes(it, pad = 0) {
    const R = toW(it), q = (x0, y0, x1, y1) => [[x0 - pad, y0 - pad], [x1 + pad, y0 - pad], [x1 + pad, y1 + pad], [x0 - pad, y1 + pad]].map(R), x = it.w / 2, y = it.d / 2;
    if (it._g) return it._g.parts;
    if (it.t === 'sofaL') return [q(-x, -y, x, -y + Math.min(900, it.d)), q(-x, -y, -x + Math.min(900, it.w), y)];
    if (it.fp?.length) return it.fp.map(([a, b, c, d]) => q(a - x, b - y, c - x, d - y));
    return [quad(it, pad)];
  }
  function polysHit(a, b) {   // 2 đa giác lồi có chồng nhau (trục tách)
    if (a.length < 3 || b.length < 3) return false;
    for (const [p, q] of [[a, b], [b, a]]) for (let i = 0; i < p.length; i++) {
      const e = unit(sub(p[(i + 1) % p.length], p[i])), ax = [e[1], -e[0]], P = p.map(v => dot(v, ax)), Q = q.map(v => dot(v, ax));
      if (Math.max(...P) <= Math.min(...Q) + .5 || Math.max(...Q) <= Math.min(...P) + .5) return false;
    }
    return true;
  }
  const itemsHit = (a, b, pad = -5) => shapes(a, pad).some(p => shapes(b, pad).some(q => polysHit(p, q)));
  const walls = (plan, floor) => floor.rooms.flatMap(r => Array.from({length: C.segCount(r)}, (_, i) => ({room: r, seg: i, info: C.segInfo(plan, r, i)}))).filter(s => s.info.k !== 'open')
    .map(s => { const [a, b] = C.segEnds(s.room, s.seg); return {...s, a, b, d: unit(sub(b, a)), n: C.normal(s.room, s.seg), L: C.segLen(s.room, s.seg), t: s.info.t}; });

  // ---------- Áp tường chéo ----------
  // Khoảng từ điểm p theo hướng dir tới nét đầu tiên (null: không gặp trong max)
  function cast(p, dir, max, segs) {
    let best = null;
    for (const [a, b] of segs) { const e = sub(b, a), den = cross(dir, e); if (Math.abs(den) < 1e-9) continue; const w = sub(a, p), t = cross(w, e) / den, k = cross(w, dir) / den; if (t > .5 && t <= max && k > -1e-6 && k < 1 + 1e-6 && (best === null || t < best)) best = t; }
    return best;
  }
  const clipHalf = (pts, o, n) => { const out = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], a = dot(sub(p, o), n), b = dot(sub(q, o), n); if (a <= 0) out.push(p); if (a * b < 0) out.push(add(p, mul(sub(q, p), a / (a - b)))); }); return out; };
  // Mặt đồ giữ thẳng, lưng và 2 hồi kéo tới tường rồi cắt theo đúng góc tường (luôn là đa giác lồi)
  function hugPoly(it, W) {
    const R = toW({...it, mir: false}), x = it.w / 2, y = it.d / 2, F = R([0, y - 1]), O = R([0, 0]), back = unit(sub(R([0, -1]), O)), right = unit(sub(R([1, 0]), O)), segs = W.map(s => [s.a, s.b]), MAX = 1500;
    const eb = Math.max(0, ...[-1, 0, 1].map(k => cast(R([k * (x - 2), -y + 2]), back, MAX, segs) || 0)), es = [-1, 1].map(k => { const dir = mul(right, k), g = cast(R([k * (x - 2), y - 2]), dir, 60, segs); return g === null ? 0 : Math.max(g, ...[0, eb].map(b => cast(R([k * (x - 2), -y + 2 - b * .98]), dir, MAX, segs) || 0)); });
    let pts = [[-x - es[0], -y - eb], [x + es[1], -y - eb], [x + es[1], y], [-x - es[0], y]].map(R);
    for (const s of W) {
      if (dot(sub(F, s.a), s.n) >= 0) continue;
      const cutsIn = [s.a, s.b].some(p => C.pointInPoly(p, pts)) || pts.some((p, i) => segHit(p, pts[(i + 1) % pts.length], s.a, s.b)) || pts.some(p => Math.abs(dot(sub(p, s.a), s.n)) < 1);
      if (cutsIn) pts = clipHalf(pts, s.a, s.n);
    }
    return pts.length > 2 ? pts : quad(it);
  }
  const starts = r => { const out = [0]; for (let i = 0; i < C.segCount(r); i++) out.push(out[i] + C.segLen(r, i)); return out; };   // mốc chu vi của từng đỉnh phòng
  const roomAt = (floor, p) => floor.rooms.find(r => r.closed && C.pointInPoly(p, r.pts));
  function perimAt(r, p) {   // điểm gần nhất trên chu vi phòng -> {s, seg, u, dist}
    const S = starts(r); let best = null;
    for (let i = 0; i < C.segCount(r); i++) { const [a, b] = C.segEnds(r, i), L = C.segLen(r, i), d = unit(sub(b, a)), u = clamp(dot(sub(p, a), d), 0, L), dist = len(sub(p, add(a, mul(d, u)))); if (!best || dist < best.dist) best = {s: S[i] + u, seg: i, u, dist, L}; }
    return best;
  }
  // Hệ tủ chạy theo tường: từng đoạn (leg) theo từng bức, mặt trước giao nhau ở góc (góc 135° mặt trước lùi sâu/2.414)
  function runGeom(floor, it) {
    const r = floor.rooms.find(q => q.id === it.run.room && q.closed);
    if (!r) return null;
    const S = starts(r), n = C.segCount(r), P = S[n], L = Math.min(it.run.len, P - 1), s0 = mod(it.run.s, P), turn = C.signedArea(r.pts) >= 0 ? 1 : -1, D = it.d, legs = [];
    let i = 0; while (i < n - 1 && S[i + 1] <= s0 + .5) i++;
    for (let left = L, u = s0 - S[i], at = 0; left > .5; i = (i + 1) % n, u = 0) { const [a, b] = C.segEnds(r, i), sl = C.segLen(r, i), k = Math.min(left, sl - u); if (k > .5) legs.push({seg: i, a, d: unit(sub(b, a)), n: C.normal(r, i), u0: u, u1: u + k, L: sl, at}); left -= k; at += k; }
    const at = (g, u, v) => add(add(g.a, mul(g.d, u)), mul(g.n, -v)), meet = (g, h, v) => { const p = at(g, 0, v), q = at(h, 0, v), den = cross(g.d, h.d); return Math.abs(den) < .02 ? null : add(p, mul(g.d, cross(sub(q, p), h.d) / den)); };
    // đầu hệ tủ đúng góc phòng lồi: hồi cắt theo bức tường bên cạnh, khỏi hở nêm
    const side = (g, end) => { const j = mod(g.seg + (end ? 1 : -1), n), [a, b] = C.segEnds(r, j), e = unit(sub(b, a)), z = cross(end ? g.d : e, end ? e : g.d) * turn; return z > .05 ? (v) => { const p = at(g, 0, v), den = cross(g.d, e), m = add(p, mul(g.d, cross(sub(a, p), e) / den)); return Math.abs(dot(sub(m, at(g, end ? g.u1 : g.u0, v)), g.d)) < 4 * v ? m : null; } : null; };
    const first = legs[0], last = legs[legs.length - 1], line = v => {   // đường song song tường, cách v
      const out = [(first.u0 < 1 && side(first, 0)?.(v)) || at(first, first.u0, v)];
      for (let k = 1; k < legs.length; k++) out.push(meet(legs[k - 1], legs[k], v) || at(legs[k], legs[k].u0, v));
      out.push((last.u1 > last.L - 1 && side(last, 1)?.(v)) || at(last, last.u1, v));
      return out;
    };
    const back = line(0), front = line(D);
    legs.forEach((g, k) => { g.f0 = dot(sub(front[k], g.a), g.d); g.f1 = dot(sub(front[k + 1], g.a), g.d); g.in0 = Math.max(g.u0, g.f0); g.in1 = Math.min(g.u1, g.f1); g.rot = Math.round(Math.atan2(g.n[0], -g.n[1]) * 1800 / Math.PI) / 10; g.at2w = (u, v) => at(g, u, v); });
    const m = legs.reduce((a, b) => b.in1 - b.in0 > a.in1 - a.in0 ? b : a), mid = at(m, (m.in0 + m.in1) / 2, D / 2);
    return {room: r, legs, line, back, front, parts: legs.map((g, k) => [back[k], back[k + 1], front[k + 1], front[k]]), outline: [...back, ...front.slice().reverse()], at: mid, len: L, P, tight: legs.some(g => g.f1 - g.f0 < 1)};
  }
  // Mốc dọc hệ tủ (mm từ đầu) -> đoạn + chỗ đặt vừa khoang, không lọt vào góc
  function eqPlace(g, at, slot) {
    let best = null;
    for (const l of g.legs) { if (l.in1 - l.in0 < slot - 1) continue; const u = clamp(at - l.at + l.u0, l.in0 + slot / 2, l.in1 - slot / 2), a = l.at + u - l.u0, e = Math.abs(a - at); if (!best || e < best.e) best = {l, u, at: a, e}; }
    return best;
  }
  const windowsOn = (r, seg) => (r.openings || []).filter(o => o.type === 'window' && o.seg === seg);
  // Tự xếp thiết bị: tủ lạnh ở đầu xa cửa sổ, chậu dưới cửa sổ, rửa bát sát chậu, bếp cách chậu >= 600 và không sát tủ cao, không dưới cửa sổ
  // Tủ lạnh chỉ đứng ở 2 đầu hệ tủ (đầu nào đủ khoang); trả các mốc đặt được
  function fridgeEnds(g) {
    const s = EQ.lanh.slot, a = g.legs[0], b = g.legs.at(-1), out = [];
    if (a.in1 - a.in0 >= s - 1) out.push(a.at + a.in0 - a.u0 + s / 2);
    if (b.in1 - b.in0 >= s - 1) out.push(b.at + b.in1 - b.u0 - s / 2);
    return out;
  }
  const clash = (g, eq) => eq.some((q, k) => { const p = eqPlace(g, q.at, EQ[q.k].slot); return !p || eq.slice(0, k).some(z => { const o = eqPlace(g, z.at, EQ[z.k].slot); return o && Math.abs(o.at - p.at) < (EQ[q.k].slot + EQ[z.k].slot) / 2 - 5; }); });
  // Hệ tủ vừa đổi dài / đổi dáng: đưa tủ lạnh về đúng đầu, các thiết bị khác giữ chỗ nếu còn vừa. side: đầu tủ lạnh đang đứng trước khi đổi
  function settle(floor, it, side = null) {
    const g = it.eq && it.run && runGeom(floor, it), q = g && it.eq.find(z => z.k === 'lanh'); if (!g) return it;
    const ends = q ? fridgeEnds(g) : [], to = ends.length && ends.reduce((a, b) => side === null ? Math.abs(b - q.at) < Math.abs(a - q.at) ? b : a : side ? Math.max(a, b) : Math.min(a, b));
    const eq = ends.length ? it.eq.map(z => z.k === 'lanh' ? {...z, at: Math.round(to)} : z) : it.eq;
    return {...it, eq: clash(g, eq) ? autoEq(floor, {...it, eq}, ends.length ? to : null) : eq};
  }
  function autoEq(floor, it, fridge = null) {
    const g = it.run && runGeom(floor, it), want = (it.eq || []).map(q => q.k);
    if (!g) return it.eq || [];
    const used = [], hit = (a, w, pad = 0) => used.some(q => Math.abs(q.at - a) < (q.w + w) / 2 + pad - .5), out = {}, put = (k, p) => { if (p) { out[k] = Math.round(p.at); used.push({k, at: p.at, w: EQ[k].slot}); } };
    const wins = g.legs.flatMap(l => windowsOn(g.room, l.seg).map(o => [l.at + Math.max(o.at, l.u0) - l.u0, l.at + Math.min(o.at + o.w, l.u1) - l.u0])).filter(([a, b]) => b - a > 300), wc = wins.length ? (wins[0][0] + wins[0][1]) / 2 : null;
    const all = (k, score) => { let best = null; for (let a = 0; a <= g.len; a += 50) { const p = eqPlace(g, a, EQ[k].slot); if (!p || hit(p.at, EQ[k].slot)) continue; const v = score(p); if (!best || v > best.v) best = {...p, v}; } put(k, best); };
    const ends = fridge === null ? fridgeEnds(g) : [fridge];
    if (want.includes('lanh') && ends.length) put('lanh', {at: ends.reduce((a, b) => wc === null || Math.abs(b - wc) >= Math.abs(a - wc) ? b : a)});
    else if (want.includes('lanh')) all('lanh', p => (wc === null ? p.at : Math.abs(p.at - wc)) + (Math.min(p.at, g.len - p.at) < EQ.lanh.slot ? 5000 : 0));
    const end = out.lanh === undefined ? 0 : out.lanh > g.len / 2 ? 0 : g.len;
    if (want.includes('chau')) all('chau', p => wc !== null ? -Math.abs(p.at - wc) : -Math.abs(Math.abs(p.at - end) - Math.max(700, g.len * .3)));
    if (want.includes('rua')) all('rua', p => -Math.abs(p.at - (out.chau ?? end)));
    if (want.includes('bep')) all('bep', p => Math.min(out.chau === undefined ? 1400 : Math.abs(p.at - out.chau), 1400) - (used.some(q => q.k === 'lanh' && Math.abs(q.at - p.at) < 1220) ? 500 : 0) - (wins.some(([a, b]) => p.at > a - 300 && p.at < b + 300) ? 600 : 0) - (Math.min(p.at, g.len - p.at) < 600 ? 300 : 0));
    if (out.chau !== undefined && out.bep !== undefined && Math.abs(out.chau - out.bep) < 1355) {   // chưa đủ 600 sơ chế: nhường chậu khỏi giữa cửa sổ, xếp lại rửa bát
      const drop = k => { const i = used.findIndex(q => q.k === k); if (i >= 0) used.splice(i, 1); }, c0 = out.chau; drop('chau'); drop('rua');
      all('chau', p => Math.min(Math.abs(p.at - out.bep), 1355) * 3 - Math.abs(p.at - c0));
      if (want.includes('rua')) all('rua', p => -Math.abs(p.at - out.chau));
    }
    if (want.includes('lo')) all('lo', p => -Math.abs(p.at - (out.lanh ?? out.bep ?? 0)));
    return it.eq.map(q => ({...q, at: out[q.k] ?? q.at}));
  }
  // Hình tính theo bản đo; trả bản sao, không đụng dữ liệu lưu
  function prep(plan, floor, items) {
    let W = null;
    return items.map(it => {
      if (it.t === 'tivi') it = {...it, _inch: it.inch || tvInfo(plan, floor, items, it).inch};
      if (it.run) { const g = runGeom(floor, it); if (g) return {...it, x: g.at[0], y: g.at[1], _g: g}; const {run, ...rest} = it; return rest; }
      if (it.hug && !it.fp) { W ||= walls(plan, floor); const F = toW(it)([0, it.d / 2 - 1]), r = roomAt(floor, F), p = hugPoly(it, W.filter(s => !r || s.room === r)); return {...it, _g: {hug: true, parts: [p], outline: p}}; }
      return it;
    });
  }
  // Cỡ tivi theo khoảng xem: màn chiếm góc nhìn 30° (SMPTE: xa = 1,6 × đường chéo), ngồi gần nhất 40° (THX: 1,2 ×); không rộng hơn kệ
  const TV_SIZES = [32, 43, 50, 55, 65, 75, 85, 98], tvW = inch => inch * 25.4 * .8716;
  function tvInfo(plan, floor, items, it) {
    const R = toW({...it, mir: false}), P = R([0, -it.d / 2 + 90]), f = unit(sub(R([0, 1]), R([0, 0]))), r = roomAt(floor, R([0, 0])); let dist = null, who = '';
    for (const o of items) {
      if (!/^(sofa|giuong|ghe)/.test(o.t)) continue;
      const v = sub(toW({...o, mir: false})([0, /^giuong/.test(o.t) ? -o.d / 2 + 500 : 0]), P), a = dot(v, f);   // mắt người: giữa ghế, đầu giường
      if (a > 800 && Math.abs(cross(f, v)) < Math.max(1500, o.w / 2) && (!r || roomAt(floor, [o.x, o.y]) === r) && (dist === null || a < dist)) { dist = a; who = o.t; }
    }
    if (dist === null) return {inch: TV_SIZES.filter(n => n <= 55 && tvW(n) <= it.w).at(-1) || 32, dist, who};
    return {inch: TV_SIZES.filter(n => n <= dist / 25.4 / 1.6 + 2 && tvW(n) <= it.w).at(-1) || 32, max: Math.floor(dist / 25.4 / 1.2), dist: Math.round(dist), who};
  }
  const mainAxis = floor => { let best = [0, 0]; for (const r of floor.rooms) for (let i = 0; i < C.segCount(r); i++) { const L = C.segLen(r, i), [a, b] = C.segEnds(r, i), e = sub(b, a); if (L > best[0]) best = [L, mod(Math.atan2(e[1], e[0]) * 180 / Math.PI, 90)]; } return best[1]; };
  // Hệ tủ theo con trỏ: vào bức gần nhất, dính góc; grab: mốc đang nắm (khi kéo dời cả hệ, trượt được qua góc)
  function snapRun(floor, it, p, grab = null) {
    const r = roomAt(floor, p) || floor.rooms.find(q => q.id === it.run?.room) || C.nearestSeg(floor, p, q => q.closed)?.room;
    if (!r?.closed) return null;
    const q = perimAt(r, p), S = starts(r), L = it.run?.len || it.w;
    let s = q.s - (grab ?? L / 2);
    if (grab === null) s = L <= q.L ? clamp(s, S[q.seg], S[q.seg + 1] - L) : S[q.seg];
    s = stick(floor, r, s, 150, L);
    return {...it, run: {room: r.id, s: Math.round(mod(s, S[S.length - 1])), len: Math.round(L)}, on: true};
  }
  function runStops(floor, r) {   // góc phòng, mép cửa, mép cột
    const S = starts(r), out = S.slice(0, -1);
    for (const o of r.openings || []) if (o.type !== 'window') out.push(S[o.seg] + o.at, S[o.seg] + o.at + o.w);
    for (let i = 0; i < C.segCount(r); i++) for (const c of floor.columns || []) { const on = C.structOnSeg({}, r, i, c); if (on) out.push(S[i] + on.at0, S[i] + on.at1); }
    return out;
  }
  function stick(floor, r, s, tol, L = 0) {
    const P = starts(r).at(-1); let dv = null;
    for (const k of runStops(floor, r)) for (const v of L ? [s, s + L] : [s]) { const e = mod(k - v + P / 2, P) - P / 2; if (Math.abs(e) < tol && (dv === null || Math.abs(e) < Math.abs(dv))) dv = e; }
    return dv === null ? C.round(s, 10) : s + dv;
  }
  // Kéo 1 đầu hệ tủ dọc tường, qua góc sang bức khác
  function dragEnd(floor, it, end, p, tol = 120) {
    const g = runGeom(floor, it); if (!g) return it;
    const s = stick(floor, g.room, perimAt(g.room, p).s, tol), s0 = it.run.s, P = g.P, e = s0 + it.run.len;
    let L = end ? mod(s - s0, P) : mod(e - s, P);
    if (Math.abs(L - it.run.len) > P / 2) L = 300;   // kéo ngược qua đầu kia
    L = Math.round(clamp(L, 300, P - 100));
    const out = {...it, w: L, run: {...it.run, s: end ? s0 : Math.round(mod(e - L, P)), len: L}, ...(it.eq && !end ? {eq: it.eq.map(q => ({...q, at: q.at + L - it.run.len}))} : {})}, side = (it.eq?.find(q => q.k === 'lanh')?.at || 0) > it.run.len / 2 ? 1 : 0;
    return settle(floor, out, side);
  }
  // Dời 1 thiết bị dọc hệ tủ: chỗ trống gần con trỏ nhất, không đè thiết bị khác
  function moveEq(floor, it, k, p) {
    const g = runGeom(floor, it); if (!g) return it;
    const near = g.legs.map(l => { const u = clamp(dot(sub(p, l.a), l.d), l.u0, l.u1); return {at: l.at + u - l.u0, d: len(sub(p, l.at2w(u, it.d / 2)))}; }).sort((a, b) => a.d - b.d)[0].at;
    if (k === 'lanh') { const e = fridgeEnds(g); if (e.length) { const to = e.reduce((a, b) => Math.abs(b - near) < Math.abs(a - near) ? b : a); return Math.abs(to - it.eq.find(q => q.k === k).at) < 1 ? it : {...it, eq: autoEq(floor, it, to)}; } }
    const other = it.eq.filter(q => q.k !== k).map(q => ({q, p: eqPlace(g, q.at, EQ[q.k].slot)})).filter(z => z.p); let best = null;
    for (let a = 0; a <= g.len; a += 10) { const z = eqPlace(g, a, EQ[k].slot); if (z && !other.some(o => Math.abs(o.p.at - z.at) < (EQ[o.q.k].slot + EQ[k].slot) / 2 - .5) && (!best || Math.abs(z.at - near) < Math.abs(best - near))) best = z.at; }
    return best === null ? it : {...it, eq: it.eq.map(q => q.k === k ? {...q, at: Math.round(best)} : q)};
  }
  // Đổi dáng hệ tủ quanh bức tường đang dài nhất: I 1 bức, L thêm bức kế, U cả 2 bên
  function runShape(floor, it, k) {
    const g = runGeom(floor, it); if (!g) return it;
    const r = g.room, S = starts(r), n = C.segCount(r), i = g.legs.reduce((a, b) => b.u1 - b.u0 > a.u1 - a.u0 ? b : a).seg, A = C.segLen(r, i), B = Math.min(1800, C.segLen(r, (i + 1) % n)), Z = Math.min(1800, C.segLen(r, (i + n - 1) % n));
    const [s, L] = k === 'U' ? [S[i] - Z, Z + A + B] : k === 'L' ? [S[i] + Math.max(0, A - 2800), Math.min(A, 2800) + B] : [S[i], Math.min(A, 3600)], out = {...it, w: Math.round(L), run: {room: r.id, s: Math.round(mod(s, g.P)), len: Math.round(L)}};
    return out.eq ? {...out, eq: autoEq(floor, out)} : out;
  }
  // Đổi loại trong cùng họ: giữ chỗ (lưng đứng yên), hướng, tên riêng; tủ giữ chiều rộng
  function convert(plan, floor, items, it, t) {
    if (!familyOf(it.t) || familyOf(it.t) !== familyOf(t)) return it;
    const a = TYPES[it.t], b = TYPES[t], {auto, inch, ...out} = it; out.t = t;
    if (!a.sys) out.w = b.w; out.d = b.d;
    if (!b.sys) delete out.run; if (!b.wall || b.ac) delete out.hug;
    if (out.run) return out;
    if (a.wall && b.wall) { const c = toW({...it, mir: false})([0, (b.d - it.d) / 2]); out.x = C.round(c[0], .5); out.y = C.round(c[1], .5); }
    const {on, ...q} = snap(plan, floor, items.filter(i => i.id !== it.id), out, 60, false); return q;
  }
  // Gióng tâm nhiều món về 1 trục qua món chọn đầu tiên. dir: 'ngang' | 'doc' | '' (tự chọn trục đang gần thẳng hơn)
  function alignTo(ref, list, dir = '') {
    const a = (mod(ref.rot || 0, 90) > 45 ? mod(ref.rot || 0, 90) - 90 : mod(ref.rot || 0, 90)) * Math.PI / 180, ex = [Math.cos(a), Math.sin(a)], ey = [-ex[1], ex[0]], off = (i, e) => dot(sub([i.x, i.y], [ref.x, ref.y]), e);
    const e = dir === 'ngang' ? ey : dir === 'doc' ? ex : list.reduce((s, i) => s + Math.abs(off(i, ex)), 0) < list.reduce((s, i) => s + Math.abs(off(i, ey)), 0) ? ex : ey;
    return list.map(i => { const k = off(i, e); return {...i, x: C.round(i.x - e[0] * k, .5), y: C.round(i.y - e[1] * k, .5)}; });
  }
  // Bản đo đổi: đồ đi theo 2 bức tường gần nhất, hệ tủ đi theo góc phòng. base = {id phòng: đỉnh cũ}. Trả {items, n: số món dời, odd: tên phòng đổi hẳn dáng}
  const baseOf = floor => Object.fromEntries(floor.rooms.filter(r => r.closed).map(r => [r.id, r.pts.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10])]));
  function follow(base, floor, items) {
    const now = baseOf(floor), diff = floor.rooms.filter(r => base[r.id] && now[r.id] && JSON.stringify(base[r.id]) !== JSON.stringify(now[r.id])), old = diff.filter(r => base[r.id].length === r.pts.length).map(r => ({r, o: {...r, pts: base[r.id]}})), odd = diff.filter(r => base[r.id].length !== r.pts.length).map(r => r.name);
    let n = 0;
    const out = items.map(it => {
      if (it.run) {
        const z = old.find(q => q.r.id === it.run.room); if (!z) return it;
        const A = starts(z.o), B = starts(z.r), P = A.at(-1), Q = B.at(-1), at = s => { s = mod(s, P); let i = A.findLastIndex((v, k) => k < A.length - 1 && v <= s + 1); return {i, u: Math.max(0, s - A[i]), L: A[i + 1] - A[i]}; }, a = at(it.run.s), b = at(it.run.s + it.run.len), many = a.i !== b.i && !(b.u < 2 && mod(a.i + 1, A.length - 1) === b.i), end = b.u < 2;
        const s = many || a.u > a.L / 2 ? a.u < 2 ? B[a.i] : B[a.i + 1] - (a.L - a.u) : B[a.i] + a.u, L = a.u < 2 && end || many ? mod(B[b.i] + b.u - s, Q) : it.run.len;
        if (Math.abs(mod(s - it.run.s + Q / 2, Q) - Q / 2) < 1 && Math.abs(L - it.run.len) < 1) return it;
        n++; const o = {...it, w: Math.round(L), run: {...it.run, s: Math.round(mod(s, Q)), len: Math.round(L)}}; return settle(floor, o, (it.eq?.find(q => q.k === 'lanh')?.at || 0) > it.run.len / 2 ? 1 : 0);
      }
      const p = [it.x, it.y], z = old.find(q => C.pointInPoly(p, q.o.pts)) || (roomAt(floor, p) ? null : old.map(q => ({q, d: perimAt(q.o, p).dist})).filter(q => q.d < 1000).sort((a, b) => a.d - b.d)[0]?.q);
      if (!z) return it;
      const segs = z.o.pts.map((a, i) => { const [, b] = C.segEnds(z.o, i), m = C.normal(z.o, i), d = unit(sub(b, a)), u = dot(sub(p, a), d); return {m, v: Math.abs(dot(sub(p, a), m)) + (u < 0 ? -u : Math.max(0, u - len(sub(b, a)))), k: dot(sub(z.r.pts[i], a), m)}; }).sort((a, b) => a.v - b.v), one = segs[0], two = segs.find(s => Math.abs(cross(s.m, one.m)) > .5); if (!two) return it;
      const den = cross(one.m, two.m), x = (one.k * two.m[1] - two.k * one.m[1]) / den, y = (one.m[0] * two.k - two.m[0] * one.k) / den;
      if (Math.abs(x) + Math.abs(y) < 1) return it;
      n++; return {...it, x: C.round(it.x + x, .5), y: C.round(it.y + y, .5)};
    });
    return {items: out, n, odd};
  }
  // Đổi cách áp tường của 1 món: '' xoay theo tường | 'hug' mặt thẳng, lưng ôm tường | 'run' chạy theo tường
  function setMode(plan, floor, items, it, mode) {
    const g = it.run && runGeom(floor, it), out = {...it};
    delete out.hug; delete out.run;
    if (g) { const l = g.legs.reduce((a, b) => b.u1 - b.u0 > a.u1 - a.u0 ? b : a), c = l.at2w((l.u0 + l.u1) / 2, it.d / 2); Object.assign(out, {x: C.round(c[0], .5), y: C.round(c[1], .5), rot: mod(l.rot, 360), w: Math.max(300, Math.round(l.u1 - l.u0))}); }
    if (mode === 'run') { const q = snapRun(floor, out, g ? g.at : [out.x, out.y]); if (q) { const {on, ...z} = q; z.eq = z.eq && autoEq(floor, z); return z.eq ? z : (({eq, ...k}) => k)(z); } }
    if (mode === 'hug') out.hug = true;
    if (mode === 'hug' || g) { const {on, ...z} = snap(plan, floor, items.filter(i => i.id !== it.id), out, 600); return z; }
    return out;
  }

  // Bắt tường / góc / cột / món bên cạnh. turn: tự xoay lưng vào tường
  function snap(plan, floor, items, it, tol = 250, turn = true) {
    const spec = TYPES[it.t], out = {...it}, W = walls(plan, floor), p = [it.x, it.y];
    if (spec.out && !roomAt(floor, p)) {   // dàn nóng ngoài nhà: áp mặt ngoài tường
      let best = null;
      for (const s of W) { const u = dot(sub(p, s.a), s.d), v = dot(sub(p, s.a), s.n) - s.t - it.d / 2; if (u > 0 && u < s.L && v > -s.t - it.d && Math.abs(v) < Math.max(tol, 400) && (!best || Math.abs(v) < Math.abs(best.v))) best = {s, u, v}; }
      if (best) { const {s, u} = best, c = add(add(s.a, mul(s.d, Math.round(u - it.w / 2) + it.w / 2)), mul(s.n, s.t + it.d / 2)); return {...out, x: C.round(c[0], .5), y: C.round(c[1], .5), rot: mod(Math.round(Math.atan2(-s.n[0], s.n[1]) * 1800 / Math.PI) / 10, 360), on: true}; }
    }
    if (it.hug) {   // giữ mặt theo trục nhà, đẩy tới khi góc lưng chạm tường (tường chéo nào cũng được)
      const s = W.map(q => ({q, u: dot(sub(p, q.a), q.d), v: -dot(sub(p, q.a), q.n)})).filter(q => q.u > -it.w / 2 && q.u < q.q.L + it.w / 2 && q.v > -it.d).sort((a, b) => a.v - b.v)[0];
      if (s && turn && s.v < tol + it.d + it.w / 2) { const ax = mainAxis(floor), want = Math.atan2(s.q.n[0], -s.q.n[1]) * 180 / Math.PI; it = {...it, rot: C.round(mod(ax + Math.round((want - ax) / 90) * 90, 360), .1)}; out.rot = it.rot; }
    }
    if (!it.hug && (spec.inwall || spec.wall)) {
      let best = null;
      for (const s of W) {
        const u = dot(sub(p, s.a), s.d), v = -dot(sub(p, s.a), s.n);   // v: khoảng cách vào trong phòng
        if (u < -it.w / 4 || u > s.L + it.w / 4) continue;
        const gap = spec.inwall ? Math.abs(v + s.t / 2) : Math.abs(v - it.d / 2), rot = Math.round(Math.atan2(s.n[0], -s.n[1]) * 1800 / Math.PI) / 10;
        if (gap > (spec.inwall ? Math.max(tol, 400) : tol) || !turn && Math.abs(((rot - (it.rot || 0)) % 360 + 540) % 360 - 180) > 1) continue;
        if (!best || gap < best.gap) best = {s, u, gap, rot};
      }
      if (best) {
        const {s, rot} = best;
        let u = best.u;
        const stops = [0 + acute(s, 0, it.d), s.L - acute(s, 1, it.d)], half = it.w / 2;
        if (spec.inwall) out.d = Math.round(s.t);
        for (const c of floor.columns || []) { const on = C.structOnSeg(plan, s.room, s.seg, c); if (on) stops.push(on.at0, on.at1); }
        for (const o of items) if (o.id !== it.id && !TYPES[o.t].over) for (const q of shapes(o)) if (q.some(v => Math.abs(dot(sub(v, s.a), s.n)) < 60)) { const us = q.map(v => dot(sub(v, s.a), s.d)); stops.push(Math.min(...us), Math.max(...us)); }
        let dv = null;
        for (const k of stops) for (const e of [k - (u - half), k - (u + half)]) if (Math.abs(e) < Math.min(tol, 150) && (dv === null || Math.abs(e) < Math.abs(dv))) dv = e;
        u += dv ?? Math.round(u - half) - (u - half);
        const c = add(add(s.a, mul(s.d, u)), mul(s.n, spec.inwall ? s.t / 2 : -it.d / 2));
        return {...out, x: C.round(c[0], .5), y: C.round(c[1], .5), rot: (rot + 360) % 360, on: true};
      }
    }
    // đồ đứng giữa phòng, đồ ôm tường, tường xây mới: áp cạnh vào tường / món khác khi đủ gần
    const near = [], h = n => { const c = Math.cos(rad(it)), s = Math.sin(rad(it)); return Math.abs(c * n[0] + s * n[1]) * it.w / 2 + Math.abs(-s * n[0] + c * n[1]) * it.d / 2; };
    for (const s of W) { const u = dot(sub(p, s.a), s.d), v = -dot(sub(p, s.a), s.n), e = v - h(s.n); if (u > 0 && u < s.L && Math.abs(e) < (it.hug ? tol : Math.min(tol, 120))) near.push({n: s.n, e}); }
    near.sort((a, b) => Math.abs(a.e) - Math.abs(b.e));
    const one = near[0], two = one && near.find(s => Math.abs(cross(s.n, one.n)) > .2);
    if (two) { const den = cross(one.n, two.n), x = (one.e * two.n[1] - two.e * one.n[1]) / den, y = (one.n[0] * two.e - two.n[0] * one.e) / den; out.x += x; out.y += y; }   // chạm cả 2 tường, góc bất kỳ
    else if (one) { out.x += one.n[0] * one.e; out.y += one.n[1] * one.e; }
    out.x = C.round(out.x, near.length ? .5 : 10); out.y = C.round(out.y, near.length ? .5 : 10);
    if (it.hug && one) out.on = true;
    return out;
  }
  // Góc phòng nhọn (< 90°): đồ xoay theo tường phải dừng sớm hơn để mặt trước không đâm vào tường kia
  function acute(s, end, d) {
    const r = s.room, n = C.segCount(r); if (!r.closed) return 0;
    const j = mod(s.seg + (end ? 1 : -1), n), [a, b] = C.segEnds(r, j), e = unit(sub(b, a)), into = end ? e : mul(e, -1), c = dot(into, end ? mul(s.d, -1) : s.d), h = -dot(into, s.n);
    return c > .02 && h > .05 ? d * c / h : 0;
  }

  // ---------- Soát vướng ----------
  const segHit = (a, b, c, d) => { const x = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return x(a, b, c) * x(a, b, d) < 0 && x(c, d, a) * x(c, d, b) < 0; };
  function doorZones(plan, floor, items) {   // vùng cánh cửa quét
    const out = [];
    for (const r of floor.rooms) for (const op of r.openings || []) {
      if (op.type !== 'door' || op.seg >= C.segCount(r)) continue;
      const [a, b] = C.segEnds(r, op.seg), d = unit(sub(b, a)), n = C.normal(r, op.seg), into = op.swing === 'out' ? n : mul(n, -1), depth = op.leaves === 2 ? op.w / 2 : op.w;
      const p = add(add(a, mul(d, op.at)), mul(n, op.swing === 'out' ? C.segInfo(plan, r, op.seg).t : 0)), q = add(p, mul(d, op.w));
      out.push({name: 'Cửa ' + r.name, pts: [p, q, add(q, mul(into, depth)), add(p, mul(into, depth))]});
    }
    for (const it of items) if (it.t === 'cua') { const R = toW(it), y = it.d / 2; out.push({name: nameOf(it), pts: [[-it.w / 2, y], [it.w / 2, y], [it.w / 2, y + it.w], [-it.w / 2, y + it.w]].map(R)}); }
    return out;
  }
  function audit(plan, floor, items) {
    items = prep(plan, floor, items);
    const warn = [], bad = new Set(), W = walls(plan, floor), hard = items.filter(i => !TYPES[i.t].over), gone = items.filter(i => TYPES[i.t].inwall);
    const say = (text, ...ids) => { warn.push({text, ids}); ids.forEach(i => bad.add(i)); };
    const rooms = floor.rooms.filter(r => r.closed), solid = (floor.columns || []).filter(c => c.kind !== 'beam');
    const wallCut = pts => W.some(s => pts.some((p, i) => { const q = pts[(i + 1) % pts.length]; if (!segHit(p, q, s.a, s.b)) return false; return !gone.some(g => shapes(g, 30).some(z => { const den = (q[0] - p[0]) * (s.b[1] - s.a[1]) - (q[1] - p[1]) * (s.b[0] - s.a[0]), t = ((s.a[0] - p[0]) * (s.b[1] - s.a[1]) - (s.a[1] - p[1]) * (s.b[0] - s.a[0])) / den; return C.pointInPoly(add(p, mul(sub(q, p), t)), z); })); }));
    for (const it of hard) {
      if (TYPES[it.t].build) continue;
      if (it._g?.legs) {
        if (it._g.tight) say(nameOf(it) + ': góc tường quá gấp, mặt trước không nối được.', it.id);
        if (it._g.legs.some(l => (it._g.room.openings || []).some(o => o.type !== 'window' && o.seg === l.seg && o.at < l.u1 - 20 && o.at + o.w > l.u0 + 20))) say(nameOf(it) + ' che cửa / lối đi.', it.id);
        const lost = (it.eq || []).filter((q, k, l) => { const p = eqPlace(it._g, q.at, EQ[q.k].slot); return !p || l.slice(0, k).some(z => { const o = eqPlace(it._g, z.at, EQ[z.k].slot); return o && Math.abs(o.at - p.at) < (EQ[q.k].slot + EQ[z.k].slot) / 2 - 5; }); });
        if (lost.length) say(nameOf(it) + ' thiếu chỗ cho ' + lost.map(q => EQ[q.k].label.toLowerCase()).join(', ') + '.', it.id);
        const fr = it.eq?.find(z => z.k === 'lanh'), fp = fr && eqPlace(it._g, fr.at, EQ.lanh.slot);
        if (fp && !fridgeEnds(it._g).some(e => Math.abs(e - fp.at) < 30)) say('Tủ lạnh đang nằm giữa hệ tủ bếp: kéo dài một đầu tủ tới hơn ' + EQ.lanh.slot + ' để đưa tủ lạnh ra đầu.', it.id);
        const at = k => { const q = it.eq?.find(z => z.k === k); return q && eqPlace(it._g, q.at, EQ[k].slot)?.at; }, a = at('chau'), b = at('bep');
        if (a != null && b != null && Math.abs(a - b) - 755 < 595) say('Mặt sơ chế giữa chậu và bếp chỉ còn ' + Math.max(0, Math.round(Math.abs(a - b) - 755)) + ' (nên từ 600).', it.id);
      } else if (TYPES[it.t].out && !rooms.some(r => C.pointInPoly([it.x, it.y], r.pts))) { /* dàn nóng đặt ngoài nhà */ }
      else if (rooms.length && !rooms.some(r => C.pointInPoly([it.x, it.y], r.pts))) say(nameOf(it) + ' nằm ngoài phòng.', it.id);
      else if (!it.hug && shapes(it, -15).some(wallCut)) say(nameOf(it) + ' đè vào tường.', it.id);
      const c = solid.find(c => shapes(it, -10).some(p => polysHit(p, C.structPoly(c))));
      if (c) say(nameOf(it) + ' vướng ' + C.STRUCT[c.kind || 'col'].label.toLowerCase() + '.', it.id);
    }
    hard.forEach((a, i) => hard.slice(i + 1).forEach(b => { if (itemsHit(a, b)) say(nameOf(a) + ' chồng lên ' + nameOf(b).toLowerCase() + '.', a.id, b.id); }));
    for (const z of doorZones(plan, floor, items)) for (const it of hard) if (shapes(it, -10).some(p => polysHit(p, z.pts))) say(z.name + ' mở ra vướng ' + nameOf(it).toLowerCase() + '.', it.id);
    for (const it of hard) {   // khoảng trống phía trước đồ có cánh / chỗ đứng
      const need = TYPES[it.t].need;
      if (!need || it.fp?.length > 1 || bad.has(it.id)) continue;
      for (const at of it._g?.legs ? it._g.legs.filter(l => l.in1 - l.in0 > 200).map(l => { const c = l.at2w((l.in0 + l.in1) / 2, it.d / 2); return {...it, _g: null, x: c[0], y: c[1], rot: l.rot, w: l.in1 - l.in0}; }) : [it]) {
      const R = toW(at), dir = sub(R([0, 1]), R([0, 0]));
      let free = Infinity;
      for (const k of [-.4, 0, .4]) {
        const from = R([at.w * k, it.d / 2 + 2]), to = add(from, mul(dir, need));
        const hits = [...W.map(s => [s.a, s.b]), ...hard.filter(o => o !== it).flatMap(o => shapes(o)).flatMap(p => p.map((v, i) => [v, p[(i + 1) % p.length]]))];
        for (const [a, b] of hits) if (segHit(from, to, a, b)) { const e = sub(b, a), den = dir[0] * e[1] - dir[1] * e[0]; free = Math.min(free, ((a[0] - from[0]) * e[1] - (a[1] - from[1]) * e[0]) / den + 2); }
      }
      if (free < need) say('Trước ' + nameOf(it).toLowerCase() + ' chỉ còn ' + Math.round(free) + ' (nên từ ' + need + ').', it.id);
      }
    }
    if (items.some(i => ['dhl', 'dhc', 'dho'].includes(i.t)) && !items.some(i => i.t === 'dhn')) say('Có dàn lạnh nhưng tầng này chưa đặt dàn nóng.', items.find(i => ['dhl', 'dhc', 'dho'].includes(i.t)).id);
    return {warn, bad};
  }

  // ---------- Nét vẽ ----------
  const INK = '#3f3f46', FILL = '#c4bfbd', SOFT = '#d6d2d0', WHITE = '#fff';
  // Cỡ chữ trên giấy (mm, đọc thẳng từ chữ trong 5 PDF LAYOUT cũ 28/12/2026: cao chữ hoa tên phòng 2.67, dim 1.8, chú thích 1.6, tên bản vẽ 4.0, khung tên 3.25; cỡ font = cao / 0.7) × tỉ lệ = cỡ trong mặt bằng
  const TEXT = {room: 3.8, area: 2.57, lead: 2.29, dim: 2.57, small: 1.59, title: 5.71, info: 4.64};
  function itemPrims(it, o = {}) {
    if (it._g?.legs) return runPrims(it, o);
    if (it._g) {   // đồ ôm tường chéo: thân theo đúng góc tường, chi tiết mặt vẽ như đồ thường
      const hit = 'it:' + it.id, body = {t: 'poly', pts: it._g.outline, close: true, fill: FILL, stroke: INK, w: 1.1, layer: 'DO', hit}, inner = itemPrims({...it, _g: null}, o).filter(p => p.t !== 'poly' || p.fill !== FILL);
      return [body, ...inner];
    }
    const out = [], R = toW(it), x = it.w / 2, y = it.d / 2, hit = 'it:' + it.id, T = it.t, spec = TYPES[T], U = o.scale || 45, thin = {stroke: '#71717a', w: .7, layer: 'MANH', hit}, st = {stroke: INK, w: 1.1, layer: 'DO', hit}, eqp = {layer: 'THIETBI'};
    const poly = (pts, p) => out.push({t: 'poly', pts: pts.map(R), close: true, fill: 'none', ...st, ...p});
    // chữ nhật bo góc: r 1 số hoặc [trái-sau, phải-sau, phải-trước, trái-trước]
    const box = (x0, y0, x1, y1, p, r = 0) => { const q = Array.isArray(r) ? r : [r, r, r, r], m = Math.min(x1 - x0, y1 - y0) / 2, c = [[x0, y0, 1, 1, Math.PI], [x1, y0, -1, 1, 1.5 * Math.PI], [x1, y1, -1, -1, 0], [x0, y1, 1, -1, .5 * Math.PI]]; poly(c.flatMap(([a, b, i, j, a0], k) => { const e = Math.min(q[k], m); return e < 1 ? [[a, b]] : [0, 1, 2, 3, 4].map(n => [a + i * e + Math.cos(a0 + n * Math.PI / 8) * e, b + j * e + Math.sin(a0 + n * Math.PI / 8) * e]); }), p); };
    const L = (a, b, p) => out.push({t: 'line', a: R(a), b: R(b), ...thin, ...p});
    const O = (c, r, p) => out.push({t: 'circle', c: R(c), r, fill: 'none', ...thin, ...p});
    const path = (pts, p) => out.push({t: 'poly', pts: pts.map(R), close: false, fill: 'none', ...thin, ...p});
    const oval = (cx, cy, rx, ry, p) => poly(Array.from({length: 24}, (_, i) => [cx + Math.cos(i / 12 * Math.PI) * rx, cy + Math.sin(i / 12 * Math.PI) * ry]), p);
    const face = r => { const a = mod(r, 180); return a > 90.5 ? a - 180 : a; };
    const txt = (s, c, size, p) => out.push({t: 'text', p: R(c), s, size, rot: face(it.rot || 0), fill: '#52525b', layer: 'CHU', hit, ...p});
    const at = (cx, cy, r) => { const c = Math.cos(r), s = Math.sin(r); return ([u, v]) => [cx + u * c - v * s, cy + u * s + v * c]; };
    // ghế: mặt ngồi bo + lưng cong ở phía +v (xa bàn)
    const chair = (cx, cy, r, w = 430) => { const q = at(cx, cy, r), h = w / 2, arc = (k, a) => Array.from({length: 9}, (_, i) => { const t = (i / 8 - .5) * 2; return [t * h * k, a - Math.abs(t) ** 2.4 * 90]; });
      poly([[-h * .86, -h], [h * .86, -h], [h, -h * .7], [h * .94, h * .55], [h * .7, h * .75], [-h * .7, h * .75], [-h * .94, h * .55], [-h, -h * .7]].map(q), {fill: SOFT, ...thin}); poly([...arc(1.04, h + 25), ...arc(.9, h - 35).reverse()].map(q), {fill: FILL, ...thin}); };
    const office = (cx, cy, r) => { const q = at(cx, cy, r); poly(Array.from({length: 20}, (_, i) => q([Math.cos(i / 10 * Math.PI) * 235, Math.sin(i / 10 * Math.PI) * 225])), {fill: SOFT, ...thin}); poly([...Array.from({length: 11}, (_, i) => [Math.cos(i / 10 * Math.PI) * 285, Math.sin(i / 10 * Math.PI) * 285]), ...Array.from({length: 11}, (_, i) => [Math.cos((10 - i) / 10 * Math.PI) * 225, Math.sin((10 - i) / 10 * Math.PI) * 225])].map(q), {fill: FILL, ...thin}); };
    // hàng gối tựa cong: từ x0 tới x1, lưng ở y0
    const backs = (x0, x1, y0, n, front) => { const w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + w * i; path([0, .1, .25, .5, .75, .9, 1].map((t, k) => [a + w * t, y0 + [0, 45, 62, 68, 62, 45, 0][k]])); if (i) L([a, y0], [a, front]); } };
    const tap = (cx, cy) => { L([cx, cy], [cx, cy + 150], {w: 2, ...eqp}); L([cx - 45, cy], [cx + 45, cy], {w: 1.6, ...eqp}); };
    const fronts = (n, f = y) => { L([-x, f - 20], [x, f - 20]); for (let i = 1; i < n; i++) L([-x + it.w * i / n, -y], [-x + it.w * i / n, f]); };
    if (T === 'sofa3') { const n = it.w > 1900 ? 3 : it.w > 1300 ? 2 : 1, a = Math.min(150, it.w * .1); box(-x, -y, x, y, {fill: FILL}, 60); L([-x + a, -y + 110], [x - a, -y + 110]); L([-x + a, -y + 110], [-x + a, y]); L([x - a, -y + 110], [x - a, y]); backs(-x + a, x - a, -y + 210, n, y - 8); }
    else if (T === 'sofaL') { const s = Math.min(900, it.d), k = Math.min(900, it.w), a = 150, n = Math.max(1, Math.round((it.w - k - a) / 750)); poly([[-x, -y], [x, -y], [x, -y + s], [-x + k, -y + s], [-x + k, y], [-x, y]], {fill: FILL}); L([-x + 110, -y + 110], [x - a, -y + 110]); L([-x + 110, -y + 110], [-x + 110, y - 20]); L([x - a, -y + 110], [x - a, -y + s]); L([-x + k, -y + 210], [-x + k, -y + s]); backs(-x + k, x - a, -y + 210, n, -y + s); backs(-x + 210, -x + k, -y + 210, 1, 0); L([-x + 210, -y + 210], [-x + 210, y - 60]); L([-x + 210, y - 60], [-x + k, y - 60]); }
    else if (T === 'ghe') { box(-x, -y, x, y, {fill: FILL}, [260, 260, 90, 90]); poly([[-x + 120, y], [-x + 120, -y + 330], [-x + 190, -y + 200], [0, -y + 150], [x - 190, -y + 200], [x - 120, -y + 330], [x - 120, y]], {fill: SOFT, ...thin}); }
    else if (T === 'bantra') { box(-x, -y, x, y, {fill: FILL}, 70); box(-x + 35, -y + 35, x - 35, y - 35, thin, 50); }
    else if (T === 'tratron') { const r = Math.min(x, y); O([0, 0], r, {...st, fill: FILL}); O([0, 0], r - 35); }
    else if (T === 'tivi') { box(-x, -y, x, y, {fill: FILL}, [0, 0, 60, 60]); const inch = it.inch || it._inch || 55, w = tvW(inch) / 2; if (o.sizes !== false) txt('TIVI ' + inch + '"', [0, -y + 105 + TEXT.small * U * .7], TEXT.small * U); poly([[-w, -y + 60], [w, -y + 60], [w, -y + 85], [w * .5, -y + 100], [-w * .5, -y + 100], [-w, -y + 85]], {fill: '#52525b', ...thin}); }
    else if (T === 'beptu') { box(-x, -y, x, y, {fill: WHITE, ...eqp}, 25); [[-.48, -.1], [.48, -.1], [0, .35]].slice(0, it.w > 800 ? 3 : 2).forEach(([k, v]) => { const r = Math.min(x, y) * .55; O([k * x, v * y], r, eqp); L([k * x - r * 1.25, v * y], [k * x + r * 1.25, v * y], eqp); L([k * x, v * y - r * 1.25], [k * x, v * y + r * 1.25], eqp); }); }
    else if (T === 'chau') { box(-x, -y, x, y, {fill: WHITE, ...eqp}, 45); box(-x + 35, -y + 85, x - 35, y - 35, {...thin, ...eqp}, 60); O([0, 25], 48, eqp); O([0, 25], 14, eqp); tap(0, -y + 40); }
    else if (T === 'tulanh') { box(-x, -y, x, y, {fill: FILL, ...eqp}, 15); box(-x + 25, -y + 25, x - 25, y - 85, {...thin, ...eqp}); L([-x, y - 60], [x, y - 60], eqp); L([0, y - 60], [0, y], eqp); L([-60, y + 22], [-20, y + 22], {w: 1.8, ...eqp}); L([60, y + 22], [20, y + 22], {w: 1.8, ...eqp}); }
    else if (T === 'ban4' || T === 'ban6' || T === 'dao') { const k = T === 'dao' ? Math.max(2, Math.floor(it.w / 600)) : T === 'ban6' ? 3 : 2; for (let i = 0; i < k; i++) { const u = -x + it.w * (i + .5) / k; chair(u, y + 110, 0); if (T !== 'dao') chair(u, -y - 110, Math.PI); } box(-x, -y, x, y, {fill: FILL}, T === 'dao' ? 0 : 60); if (T === 'dao') L([-x, y - 300], [x, y - 300], {dash: '8 6'}); }
    else if (T === 'bantron') { const r = Math.min(x, y), n = r > 650 ? 6 : 4; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI + Math.PI / 4; chair(Math.cos(a) * (r + 110), Math.sin(a) * (r + 110), a - Math.PI / 2); } O([0, 0], r, {...st, fill: FILL}); O([0, 0], r - 40); }
    else if (T === 'giuong' || T === 'giuongdon') {
      const n = T === 'giuong' ? 2 : 1, f = Math.min(it.w * .28, 480), h = -y + 90; box(-x, -y, x, y, {fill: FILL}); box(-x + 35, h, x - 35, y - 35, thin, 25); L([-x, -y + 55], [x, -y + 55]);
      for (let i = 0; i < n; i++) { const c = n === 1 ? 0 : (i ? 1 : -1) * it.w * .235, w = Math.min(330, it.w * (n === 1 ? .36 : .2)); box(c - w, h + 45, c + w, h + 395, {fill: SOFT, ...thin}, 60); box(c - w + 45, h + 90, c + w - 45, h + 350, thin, 50); }
      const b = h + 480; path([[-x + 35, b], [x - 35 - f, b], [x - 35, b + f]]); poly([[x - 35 - f, b], [x - 35, b + f], [x - 35 - f, b + f]], {fill: SOFT, ...thin});   // chăn gấp góc
      if (o.sizes !== false) { const z = Math.min(TEXT.dim * U, it.w * .09); txt('KT ĐỆM', [0, y - 640], z); txt(Math.round((it.w - 100) / 100) * 100 + ' x ' + Math.round((it.d - 100) / 100) * 100, [0, y - 640 + z * 1.35 * (Math.abs(face(it.rot || 0) - (it.rot || 0)) % 360 > 1 ? -1 : 1)], z * .9); }
    } else if (T === 'tab') { box(-x, -y, x, y, {fill: FILL}); O([0, 0], Math.min(x, y) * .55); O([0, 0], Math.min(x, y) * .3); }
    else if (T === 'ao') { box(-x, -y, x, y, {fill: FILL}); hangers(-x, x, -y, y - 20, L); L([-x, y - 20], [x, y - 20]); }
    else if (T === 'phan' || T === 'lam') { if (T === 'lam') office(0, y + 130, 0); else { poly(Array.from({length: 20}, (_, i) => [Math.cos(i / 10 * Math.PI) * 200, y + 110 + Math.sin(i / 10 * Math.PI) * 200]), {fill: SOFT, ...thin}); } box(-x, -y, x, y, {fill: FILL}, [0, 0, 40, 40]); if (T === 'phan') L([-x * .6, -y + 40], [x * .6, -y + 40], {w: 1.8}); else { box(-260, -y + 60, 260, -y + 95, {fill: '#52525b', ...thin}); box(-200, 20, 200, 150, thin, 15); } }
    else if (T === 'xi') { box(-x, -y, x, -y + 190, {fill: WHITE, ...eqp}, 40); const c = -y + 190, h = it.d - 190; poly([[-x * .55, c], [-x * .8, c + h * .25], ...Array.from({length: 13}, (_, i) => [-Math.cos(i / 12 * Math.PI) * x * .95, c + h * .5 + Math.sin(i / 12 * Math.PI) * h * .5]), [x * .8, c + h * .25], [x * .55, c]], {fill: WHITE, ...eqp}); oval(0, c + h * .55, x * .62, h * .34, {...thin, ...eqp}); box(-45, -y + 70, 45, -y + 115, {...thin, ...eqp}, 20); }
    else if (T === 'lavabo') { box(-x, -y, x, y, {fill: FILL}, [0, 0, 25, 25]); const w = Math.min(x - 60, 270), n = it.w >= 1200 ? 2 : 1; for (let i = 0; i < n; i++) { const c = n === 1 ? 0 : (i ? 1 : -1) * x / 2; box(c - w, -y + 90, c + w, y - 45, {fill: WHITE, ...thin, ...eqp}, 60); box(c - w + 30, -y + 125, c + w - 30, y - 75, {...thin, ...eqp}, 50); O([c, 30], 24, eqp); tap(c, -y + 50); } }
    else if (T === 'sen') { box(-x, -y, x, y, {fill: 'rgba(219,234,254,.3)', ...eqp}); L([-x, y - 25], [x, y - 25], eqp); O([-x + 200, -y + 170], 110, {fill: WHITE, ...eqp}); O([-x + 200, -y + 170], 25, eqp); L([-x + 200, -y], [-x + 200, -y + 60], {w: 2, ...eqp}); box(x - 170, -y + 60, x - 60, -y + 170, {...thin, ...eqp}); L([x - 170, -y + 60], [x - 60, -y + 170], eqp); L([x - 60, -y + 60], [x - 170, -y + 170], eqp); }
    else if (T === 'bontam') { box(-x, -y, x, y, {fill: WHITE, ...eqp}, 40); box(-x + 60, -y + 60, x - 60, y - 60, {...thin, ...eqp}, 260); O([-x + 230, 0], 28, eqp); L([-x + 20, 0], [-x + 130, 0], {w: 2, ...eqp}); }
    else if (T === 'giat') { box(-x, -y, x, y, {fill: WHITE, ...eqp}, 25); O([0, 40], Math.min(x, y) * .66, eqp); O([0, 40], Math.min(x, y) * .5, eqp); L([-x, -y + 110], [x, -y + 110], eqp); O([x - 70, -y + 58], 22, eqp); }
    else if (T === 'tham') { box(-x, -y, x, y, {fill: 'rgba(214,204,190,.35)', ...thin}); box(-x + 80, -y + 80, x - 80, y - 80, {...thin, dash: '6 5'}); }
    else if (T === 'cay') { const r = Math.min(x, y), g = {stroke: '#7c8a7f', fill: 'rgba(236,240,236,.7)', w: .7, layer: 'CAY'}; for (let i = 0; i < 9; i++) { const q = at(0, 0, i / 9 * 2 * Math.PI), k = i % 2 ? .82 : 1; poly([[0, 0], [r * .3 * k, -r * .13], [r * .7 * k, -r * .12], [r * k, 0], [r * .7 * k, r * .12], [r * .3 * k, r * .13]].map(q), g); L(q([0, 0]), q([r * k * .9, 0]), g); } O([0, 0], r * .09, {...g, fill: '#7c8a7f'}); }
    else if (T === 'nguoi') { const g = {fill: 'rgba(200,200,205,.35)', stroke: '#a1a1aa', w: .7}; oval(-x * .55, y * .7, 55, 130, g); oval(x * .5, y * .2, 55, 130, g); oval(0, 0, x, y * .55, g); O([0, 0], 95, {fill: '#71717a', stroke: '#71717a'}); }
    else if (T === 'dhl') { box(-x, -y, x, y, {fill: '#eef2f7', layer: 'DH', stroke: '#475569'}, 25); L([-x + 30, y - 50], [x - 30, y - 50], {layer: 'DH'}); L([-x + 30, y - 85], [x - 30, y - 85], {layer: 'DH'}); blow([-.6, 0, .6].map(k => [k * x, y + 30]), 0); }
    else if (T === 'dhc') { box(-x, -y, x, y, {fill: 'rgba(238,242,247,.85)', layer: 'DH', stroke: '#475569'}, 40); box(-x * .55, -y * .55, x * .55, y * .55, {...thin, layer: 'DH'}); for (let i = 0; i < 4; i++) { const q = at(0, 0, i * Math.PI / 2); L(q([-x * .6, y - 70]), q([x * .6, y - 70]), {layer: 'DH'}); blow([q([0, y + 30])], i * 90); } }
    else if (T === 'dho') { box(-x, -y, x, y, {fill: 'rgba(238,242,247,.5)', layer: 'DH', stroke: '#475569', dash: '9 6'}); L([-x, -y], [x, y - 110], {layer: 'DH', dash: '9 6'}); L([x, -y], [-x, y - 110], {layer: 'DH', dash: '9 6'}); box(-x, y - 110, x, y, {fill: WHITE, layer: 'DH', stroke: '#475569'}); for (let u = -x + 60; u < x - 30; u += 60) L([u, y - 110], [u, y], {layer: 'DH'}); blow([-.5, .5].map(k => [k * x, y + 30]), 0); }
    else if (T === 'dhn') { box(-x, -y, x, y, {fill: '#eef2f7', layer: 'DH', stroke: '#475569'}, 15); const r = y * .8; O([-x * .3, 0], r, {layer: 'DH'}); for (let i = 0; i < 3; i++) { const q = at(-x * .3, 0, i * Math.PI / 3); L(q([-r, 0]), q([r, 0]), {layer: 'DH'}); } L([x * .45, -y], [x * .45, y], {layer: 'DH'}); }
    else if (T === 'xay') { box(-x, -y, x, y, {fill: WHITE, layer: 'TUONG', w: 1.8}); C.hatchLines(quad(it), 70).forEach(([a, b]) => out.push({t: 'line', a, b, ...thin, layer: 'HATCH'})); }
    else if (T === 'pha') { const g = {stroke: '#b91c1c', dash: '9 6', layer: 'PHA'}; box(-x, -y - 4, x, y + 4, {fill: WHITE, w: 1.4, ...g}); L([-x, -y], [x, y], g); L([x, -y], [-x, y], g); }
    else if (T === 'cua') { box(-x, -y - 4, x, y + 4, {fill: WHITE, stroke: 'none', layer: 'BG'}); L([-x, -y], [-x, y], {...st, layer: 'CUA'}); L([x, -y], [x, y], {...st, layer: 'CUA'}); L([-x, y], [-x, y + it.w], {...st, w: 2, layer: 'CUA'}); path(Array.from({length: 19}, (_, i) => [-x + Math.sin(i / 36 * Math.PI) * it.w, y + Math.cos(i / 36 * Math.PI) * it.w]), {dash: '8 6', layer: 'CUA'}); }
    else if (it.fp?.length) for (const s of shapes(it)) out.push({t: 'poly', pts: s, close: true, fill: FILL, ...st});
    else {
      box(-x, -y, x, y, {fill: FILL});
      if (['giay', 'kho', 'tho', 'sach', 'bep'].includes(T)) { const n = Math.max(1, Math.round(it.w / (T === 'giay' ? 850 : 600))); fronts(n); if (T === 'giay' || T === 'kho') for (let i = 0; i < n; i++) L([-x + it.w * i / n, y - 20], [-x + it.w * (i + 1) / n, -y], {dash: '8 6'}); if (T === 'tho') { box(-110, -y + 60, 110, -y + 170, thin, 20); O([-230, 0], 45); O([230, 0], 45); } }
    }
    function blow(ps, deg) { for (const p of ps) { const q = at(p[0], p[1], deg * Math.PI / 180), g = {stroke: '#3b82c4', layer: 'DH', w: .8}; L(q([0, 0]), q([0, 230]), g); L(q([-45, 165]), q([0, 230]), g); L(q([45, 165]), q([0, 230]), g); } }
    if (o.sizes !== false && !o.dim && (spec.wall || spec.build || T === 'khoi' || T === 'dao' || T === 'bantra') && !['giuong', 'giuongdon', 'tab', 'xi', 'sen', 'bontam', 'giat', 'dhl', 'dhn', 'dho', 'tulanh'].includes(T) && it.w >= 350) txt(String(Math.round(it.w)), T === 'xay' ? [0, y + 110] : it.fp?.length > 1 || T === 'sofaL' ? [0, -y + 130] : [0, y - Math.min(TEXT.dim * U * .8, it.d * .3)], Math.min(TEXT.dim * U, it.d * .3), {fill: '#3f3f46'});
    return out;
  }
  // Suốt treo + móc áo so le (kiểu tờ LAYOUT)
  function hangers(x0, x1, y0, y1, L) { const m = (y0 + y1) / 2, h = (y1 - y0) * .32; for (const e of [-14, 14]) L([x0 + 25, m + e], [x1 - 25, m + e]); for (let u = x0 + 80, i = 0; u < x1 - 50; u += 78, i++) L([u, m - h - (i % 2 ? 0 : 35)], [u, m + h + (i % 2 ? 35 : 0)], {w: 2.4, stroke: '#5b5b63'}); }
  // Hệ tủ chạy theo tường
  function runPrims(it, o) {
    const g = it._g, hit = 'it:' + it.id, T = it.t, U = o.scale || 45, thin = {stroke: '#71717a', w: .7, layer: 'MANH', hit}, out = [{t: 'poly', pts: g.outline, close: true, fill: FILL, stroke: INK, w: 1.1, layer: 'DO', hit}], L = (a, b, p) => out.push({t: 'line', a, b, ...thin, ...p});
    const eqs = (it.eq || []).map(q => ({...q, p: eqPlace(g, q.at, EQ[q.k].slot)})).filter(q => q.p);
    g.legs.forEach((l, k) => {
      const D = it.d, cut = u => L(l.at2w(u, 0), l.at2w(u, D)), W = l.in1 - l.in0;
      if (W < 50) return;
      if (l.in0 > l.u0 + 5 || k) cut(l.in0); if (l.in1 < l.u1 - 5) cut(l.in1);   // hết góc -> bắt đầu tủ thẳng
      if (T === 'ao') { const base = l.at2w(0, 0), e = l.d; hangers(l.in0, l.in1, 0, D - 20, (a, b, p) => L(add(add(base, mul(e, a[0])), mul(l.n, -a[1])), add(add(base, mul(e, b[0])), mul(l.n, -b[1])), p)); }
      const taken = eqs.filter(q => q.p.l === l).map(q => [q.p.u - EQ[q.k].slot / 2, q.p.u + EQ[q.k].slot / 2]).sort((a, b) => a[0] - b[0]);
      for (const [a, b] of taken) { if (a > l.in0 + 5) cut(a); if (b < l.in1 - 5) cut(b); }
      let u = l.in0; for (const [a, b] of [...taken, [l.in1, l.in1]]) { const n = Math.round((a - u) / (T === 'giay' ? 850 : T === 'ao' ? 900 : 600)); for (let i = 1; i < n; i++) cut(u + (a - u) * i / n); if (T === 'giay' || T === 'kho') for (let i = 0; i < Math.max(1, n); i++) L(l.at2w(u + (a - u) * i / Math.max(1, n), D - 20), l.at2w(u + (a - u) * (i + 1) / Math.max(1, n), 0), {dash: '8 6'}); u = b; }
    });
    const along = (v, p) => { const q = g.line(v); for (let i = 1; i < q.length; i++) L(q[i - 1], q[i], p); };
    if (T === 'bep') along(350, {dash: '9 6'}); else along(it.d - 20);   // nét đứt: tủ trên sâu 350
    for (const q of eqs) {
      const e = EQ[q.k], c = q.p.l.at2w(q.p.u, q.k === 'lanh' ? e.d / 2 : it.d / 2), h = 'eq:' + it.id + ':' + q.k;
      if (e.t) out.push(...itemPrims(make(e.t, {id: it.id, x: c[0], y: c[1], rot: q.p.l.rot, w: e.w, d: e.d}), {sizes: false}).map(p => ({...p, hit: h})));
      else { const z = make('khoi', {x: c[0], y: c[1], rot: q.p.l.rot, w: e.w, d: e.d}), a = quad(z, -20); out.push({t: 'poly', pts: a, close: true, fill: q.k === 'rua' ? WHITE : FILL, ...thin, layer: 'THIETBI', hit: h}); if (q.k === 'lo') out.push({t: 'line', a: a[0], b: a[2], ...thin, hit: h}, {t: 'line', a: a[1], b: a[3], ...thin, hit: h}); else out.push({t: 'circle', c, r: 170, fill: 'none', ...thin, layer: 'THIETBI', hit: h}, {t: 'circle', c, r: 60, fill: 'none', ...thin, layer: 'THIETBI', hit: h}); }
    }
    if (o.sizes !== false && !o.dim) for (const l of g.legs) if (l.u1 - l.u0 > 400) { const p = l.at2w((l.in0 + l.in1) / 2, it.d - Math.min(90, it.d * .2)), a = mod(l.rot, 180); out.push({t: 'text', p, s: String(Math.round(l.u1 - l.u0)), size: Math.min(TEXT.dim * U, it.d * .28), rot: a > 90.5 ? a - 180 : a, fill: '#3f3f46', layer: 'CHU', hit}); }
    return out;
  }
  const centerOf = it => { if (it._g?.legs) return it._g.at; const q = shapes(it)[0]; return mul(q.reduce((a, b) => add(a, b), [0, 0]), 1 / q.length); };

  // ---------- Dim tự động: dọc từng bức tường (đồ + khoảng trống), sâu đồ, lối đi trước đồ ----------
  function autoDims(plan, floor, items, o = {}) {
    const f = TEXT.dim * (o.scale || 45), out = [], W = walls(plan, floor), list = prep(plan, floor, items).filter(i => !TYPES[i.t].over && !TYPES[i.t].build && !TYPES[i.t].inwall && !['dhn', 'tab', 'xi', 'lavabo', 'sen', 'bontam', 'cay'].includes(i.t));
    const done = [], dim = (a, b, side, soft) => {   // nét mảnh đỏ + gạch chéo, số nằm sát nét về phía side
      const L = len(sub(b, a)); if (L < 60) return;
      const d = unit(sub(b, a)), s = String(Math.round(L)), over = q => { const u = [q.a, q.b].map(p => dot(sub(p, a), d)); return Math.min(L, Math.max(...u)) - Math.max(0, Math.min(...u)) > L * .3; };
      if (soft && done.some(q => Math.abs(cross(q.d, d)) < .02 && Math.abs(cross(sub(q.a, a), d)) < f * 1.6 && over(q))) return;   // khoảng hở trùng chỗ dim khác: bỏ
      done.push({a, b, d});
      const k = Math.min(1, L / (s.length * f * .62)), ang = C.readable(Math.atan2(d[1], d[0]) * 180 / Math.PI), g = {stroke: '#a5747b', layer: 'DIM'}, tk = mul(unit(add(d, [d[1], -d[0]])), f * .3);
      out.push({t: 'line', a, b, w: .7, ...g}); for (const p of [a, b]) out.push({t: 'line', a: sub(p, tk), b: add(p, tk), w: 1.1, ...g});
      if (k > .55) out.push({t: 'text', p: add(mul(add(a, b), .5), mul(side, f * .62)), s, size: f * k, rot: ang, fill: '#52525b', layer: 'DIM'});
    };
    const touch = new Map(), rows = [];
    for (const w of W) {
      const on = [];
      for (const it of list) {
        if (it._g?.legs) { for (const l of it._g.legs) if (it._g.room === w.room && l.seg === w.seg) on.push({it, a: l.u0, b: l.u1, v: it.d, mark: (it.eq || []).map(q => ({q, p: eqPlace(it._g, q.at, EQ[q.k].slot)})).filter(z => z.p?.l === l && z.q.k === 'lanh').flatMap(z => [z.p.u - EQ.lanh.slot / 2, z.p.u + EQ.lanh.slot / 2])}); continue; }
        if (it._g && Math.abs(cross(w.d, [Math.cos(rad(it)), Math.sin(rad(it))])) > .02 && Math.abs(dot(w.d, [Math.cos(rad(it)), Math.sin(rad(it))])) > .02) continue;   // ôm tường chéo: dim theo mặt đồ ở dưới
        const q = it._g ? it._g.outline : shapes(it).flat(), us = q.map(p => dot(sub(p, w.a), w.d)), vs = q.map(p => -dot(sub(p, w.a), w.n)), a = Math.min(...us), b = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
        if (v0 > 60 || v0 < -60 || b < 50 || a > w.L - 50 || !q.some((p, i) => { const e = sub(q[(i + 1) % q.length], p); return Math.abs(dot(e, w.n)) < 20 && len(e) > 150 && Math.abs(vs[i] - v0) < 20; })) continue;
        on.push({it, a: Math.max(0, a), b: Math.min(w.L, b), v: v1, mark: []});
      }
      if (on.length) rows.push({w, on});
    }
    // bức nào nhiều đồ làm trước; món đã có dim rộng ở bức kia thì thôi
    rows.sort((p, q) => q.on.length - p.on.length || q.w.L - p.w.L);
    for (const {w, on} of rows) {
      const key = it => it.id + ':' + (Math.abs(w.d[0]) > .7 ? 'x' : Math.abs(w.d[1]) > .7 ? 'y' : 'c') + (it._g?.legs ? w.seg : '');
      if (on.every(z => touch.has(key(z.it)))) continue;
      const v = Math.max(...on.map(z => z.v)) - f * .28, xs = [...new Set([0, w.L, ...on.flatMap(z => [z.a, z.b, ...z.mark])].map(n => Math.round(n)))].sort((a, b) => a - b).filter((n, i, l) => !i || n - l[i - 1] > 8), P = u => add(add(w.a, mul(w.d, u)), mul(w.n, -v));
      const room = w.room.closed ? w.room.pts : null;
      for (let i = 1; i < xs.length; i++) { const m = (xs[i] + xs[i - 1]) / 2, inOn = on.some(z => z.a < m && z.b > m), p = P(m); if (room && !C.pointInPoly(p, room) || !inOn && list.some(z => !on.some(e => e.it === z) && shapes(z).some(q => C.pointInPoly(p, q)))) continue; dim(P(xs[i - 1]), P(xs[i]), w.n); }
      on.forEach(z => touch.set(key(z.it), 1));
    }
    // chiều sâu đồ lớn + khoảng hở từ mặt đồ tới món / tường đối diện
    const seen = new Set(), segs = it => [...W.map(s => ({s: [s.a, s.b], id: 'w'})), ...list.filter(z => z !== it).flatMap(z => shapes(z).flatMap(q => q.map((p, i) => ({s: [p, q[(i + 1) % q.length]], id: z.id}))))];
    for (const it of list) {
      if (it._g?.legs || it.fp || ['tab', 'cay', 'nguoi', 'xi', 'ghe'].includes(it.t)) continue;
      const R = toW(it), x = it.w / 2, y = it.d / 2, ax = Math.abs(Math.cos(rad(it))) > .7 ? 'y' : 'x';
      if (['giuong', 'giuongdon', 'sofa3', 'sofaL', 'ban4', 'ban6', 'bantra', 'dao'].includes(it.t) && !touch.has(it.id + ':' + ax)) { const n = unit(sub(R([-1, 0]), R([0, 0]))); dim(R([x - f * .28, -y]), R([x - f * .28, y]), n); }
      if (['ban4', 'ban6', 'bantra', 'dao', 'khoi'].includes(it.t)) dim(R([-x, y - f * .28]), R([x, y - f * .28]), unit(sub(R([0, -1]), R([0, 0]))));
      if (it._g && ![...touch.keys()].some(k => k.startsWith(it.id + ':'))) {   // rộng mặt + sâu 2 hồi thật
        const F = R([0, y]), e = unit(sub(R([1, 0]), R([0, 0]))), inn = unit(sub(R([0, -1]), R([0, 0]))), at = it._g.outline.filter(p => Math.abs(dot(sub(p, F), inn)) < 5).sort((a, b) => dot(sub(a, F), e) - dot(sub(b, F), e)), a = at[0], b = at.at(-1);
        if (a && b && a !== b) { const k = mul(inn, f * .28); dim(add(a, k), add(b, k), inn); for (const [c, z] of [[a, 1], [b, -1]]) { const t = Math.max(...it._g.outline.filter(p => Math.abs(dot(sub(p, c), e)) < 30).map(p => dot(sub(p, c), inn))); const g = add(c, mul(e, z * f * .28)); dim(g, add(g, mul(inn, t)), mul(e, z)); } }
      }
      const O = R([0, 0]);
      for (const [p0, dir, need] of [[[-x * .55, y], [0, 1], TYPES[it.t].lead], ...(TYPES[it.t].wall ? [] : [[[-x, 0], [-1, 0], TYPES[it.t].lead], [[x, 0], [1, 0], TYPES[it.t].lead], [[-x * .55, -y], [0, -1], TYPES[it.t].lead]])]) {
        if (!need || !['giuong', 'giuongdon', 'sofa3', 'sofaL', 'ban4', 'ban6', 'bantron', 'dao', 'ao', 'bantra'].includes(it.t)) continue;
        const p = R(p0), e = unit(sub(R(dir), O)); let hit = null;
        for (const {s, id} of segs(it)) { const t = cast(p, e, 2600, [s]); if (t !== null && (!hit || t < hit.t)) hit = {t, id}; }
        if (!hit || hit.t < 150) continue;
        const k = [it.id, hit.id].sort().join() + (Math.abs(e[0]) > .7 ? 'x' : 'y'); if (hit.id !== 'w' && seen.has(k)) continue; seen.add(k);
        dim(p, add(p, mul(e, hit.t)), [e[1], -e[0]], true);
      }
    }
    return out;
  }

  // Tên đồ gióng ra cạnh gần nhất (trái / phải ưu tiên, trên / dưới khi đồ nằm sát mép đó), xếp hàng không đè nhau
  function leaders(items, box, font) {
    const rows = {l: [], r: [], t: [], b: []}, out = [], G = 500, step = font * 2.1;
    for (const it of items) if (TYPES[it.t].lead) { const c = centerOf(it), far = {l: c[0] - box.x0, r: box.x1 - c[0], t: c[1] - box.y0 + 1200, b: box.y1 - c[1] + 1200}; rows[Object.keys(far).reduce((a, k) => far[k] < far[a] ? k : a)].push({it, c, s: nameOf(it).toUpperCase() + (it.t === 'tivi' ? ' - TIVI ' + (it.inch || it._inch || 55) + ' INCH' : '')}); }
    const spread = (v, gap, hi) => { for (let k = 1; k < v.length; k++) v[k] = Math.max(v[k], v[k - 1] + gap(k)); const over = v.length ? v.at(-1) - Math.max(hi, v.at(-1) - (v.at(-1) - hi)) : 0; if (over > 0) for (let k = v.length - 1; k >= 0; k--) v[k] = k === v.length - 1 ? v[k] - over : Math.min(v[k], v[k + 1] - gap(k + 1)); return v; };
    const put = (z, mid, end, tp) => { const st = {stroke: '#b27a83', w: .7, layer: 'GHICHU', hit: 'it:' + z.it.id}; out.push({t: 'circle', c: z.c, r: font * .22, fill: '#7a1f2b', ...st, stroke: '#7a1f2b'}, {t: 'line', a: z.c, b: mid, ...st}, {t: 'line', a: mid, b: end, ...st}, {t: 'text', p: tp, s: z.s, size: font, fill: '#27272a', layer: 'GHICHU', hit: st.hit}); };
    for (const side of ['l', 'r']) { const l = rows[side].sort((a, b) => a.c[1] - b.c[1]), sx = side === 'l' ? -1 : 1, X = (side === 'l' ? box.x0 : box.x1) + sx * G, ys = spread(l.map(z => z.c[1]), () => step, Math.max(box.y1, l.at(-1)?.c[1] || 0)); l.forEach((z, k) => { const w = z.s.length * font * .66; put(z, [X, ys[k]], [X + sx * w, ys[k]], [X + sx * w / 2, ys[k] - font * .7]); }); }
    for (const side of ['t', 'b']) { const l = rows[side].sort((a, b) => a.c[0] - b.c[0]), sy = side === 't' ? -1 : 1, Y = (side === 't' ? box.y0 : box.y1) + sy * G, w = l.map(z => z.s.length * font * .66), xs = spread(l.map(z => z.c[0]), k => w[k] + font, Infinity); l.forEach((z, k) => put(z, [xs[k], Y], [xs[k] - w[k], Y], [xs[k] - w[k] / 2, Y - font * .7])); }
    return out;
  }
  // Ống đồng: mỗi dàn lạnh nối về dàn nóng gần nhất
  function pipes(items) {
    const nong = items.filter(i => i.t === 'dhn'), out = [];
    if (nong.length) for (const it of items) if (['dhl', 'dhc', 'dho'].includes(it.t)) { const b = nong.reduce((p, q) => len(sub([p.x, p.y], [it.x, it.y])) <= len(sub([q.x, q.y], [it.x, it.y])) ? p : q), g = {stroke: '#3b82c4', w: .9, dash: '10 5', layer: 'DH'}, m = [b.x, it.y]; out.push({t: 'line', a: [it.x, it.y], b: m, ...g}, {t: 'line', a: m, b: [b.x, b.y], ...g}); }
    return out;
  }
  // o: scale (mẫu số tỉ lệ, quyết cỡ chữ), only (id các phòng), dims, dim, lead, sizes, ac
  function prims(plan, floor, items, o = {}) {
    const U = o.scale || 45, rooms = o.only ? floor.rooms.filter(r => o.only.includes(r.id)) : floor.rooms, near = p => { const r = roomAt(floor, p); if (r) return rooms.includes(r); const q = C.nearestSeg(floor, p); return !q || rooms.includes(q.room); };
    items = prep(plan, floor, items).filter(i => (o.ac !== false || !TYPES[i.t].ac) && (!o.only || near([i.x, i.y])));
    const under = items.filter(i => i.t === 'tham'), wallFix = items.filter(i => TYPES[i.t].inwall), rest = items.filter(i => !under.includes(i) && !wallFix.includes(i)), top = rest.filter(i => TYPES[i.t].over), main = rest.filter(i => !TYPES[i.t].over);
    const base = C.floorPrimitives({...plan, showDims: !!o.dims}, floor, {names: false, schedule: false, wallFill: '#6f6f74', roomFill: '#fff', dims: !!o.dims, font: TEXT.dim * U, ...(o.only ? {only: o.only} : {})}).map(p => ({...p, hit: undefined, ...(p.layer === 'TUONG' && p.fill ? {stroke: p.fill, w: .6} : /^CUA/.test(p.layer) ? {stroke: INK} : p.layer === 'DIM' ? {...(p.stroke ? {stroke: '#7a1f2b'} : {}), ...(p.t === 'text' ? {fill: '#27272a'} : {})} : {})}));
    const out = [...base];
    for (const it of [...under, ...main]) out.push(...itemPrims(it, o));
    out.push(...base.filter(p => p.layer === 'COT' || p.layer === 'HATCH'));   // cột nổi trên tủ
    for (const it of [...top, ...wallFix]) out.push(...itemPrims(it, o));
    if (o.ac !== false) out.push(...pipes(items));
    const dims = o.dim ? autoDims(plan, {...floor, rooms}, items, o) : [];
    out.push(...dims);
    const f = TEXT.room * U;
    for (const r of rooms) if (r.pts.length > 2) { const g = TEXT.area * U, p = labelSpot(r, items, f, [...doorZones(plan, floor, items).map(z => z.pts), ...dims.filter(p => p.t === 'text').map(p => C.dimBox(p))]); out.push({t: 'text', p: [p[0], p[1] - g * .6], s: r.name.toUpperCase(), size: f, weight: 900, fill: '#111', layer: 'CHU'}); if (r.closed) out.push({t: 'text', p: [p[0], p[1] + f * .75], s: (C.area(r) / 1e6).toFixed(1).replace('.', ',') + ' m²', size: g, fill: '#52525b', layer: 'CHU'}); }
    if (o.lead !== false) { const b = C.bounds(base.filter(p => p.layer === 'TUONG' || p.layer === 'DIM')); if (b) out.push(...leaders(items, b, TEXT.lead * U)); }
    return out;
  }
  // Tên phòng đặt chỗ trống nhất trong phòng (xa đồ, xa tường)
  function labelSpot(room, items, font = 158, avoid = []) {
    const xs = room.pts.map(p => p[0]), ys = room.pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), c = C.centroid(room);
    const polys = items.filter(i => !['tham', 'nguoi'].includes(i.t)).flatMap(i => shapes(i));
    let best = [c, -Infinity];
    const polysAll = [...polys, ...avoid.filter(q => q.some(p => C.pointInPoly(p, room.pts)))];
    for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
      const p = [x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * j / 12];
      if (!C.pointInPoly(p, room.pts) || polysAll.some(q => C.pointInPoly(p, q))) continue;
      const half = room.name.length * font * .36, near = pts => { const b = pts.map(q => [q[0] - p[0], q[1] - p[1]]); let m = Infinity; for (let k = 0; k < b.length; k++) { const a = b[k], e = sub(b[(k + 1) % b.length], a), t = clamp(-dot(a, e) / (dot(e, e) || 1), 0, 1), v = add(a, mul(e, t)); m = Math.min(m, Math.max(Math.abs(v[0]) - half, 0) + Math.abs(v[1])); } return m; };
      const s = Math.min(1200, near(room.pts), ...polysAll.map(near)) - len(sub(p, c)) * .08;
      if (s > best[1]) best = [p, s];
    }
    return best[0];
  }
  // Bản vẽ tủ của web (tủ bếp / tủ module) -> hình chiếu bằng thật: mỗi module 1 ô, gốc ở góc trái lưng tủ
  function cabFootprint(parts) {
    const by = new Map();
    for (const p of parts) {
      if (p.k === 'wall' || !p.x || !p.z || p.x[1] - p.x[0] < 1 && p.z[1] - p.z[0] < 1 || !p.m) continue;
      const k = JSON.stringify(p.m), b = by.get(k);
      by.set(k, b ? [Math.min(b[0], p.x[0]), Math.min(b[1], p.z[0]), Math.max(b[2], p.x[1]), Math.max(b[3], p.z[1])] : [p.x[0], p.z[0], p.x[1], p.z[1]]);
    }
    const all = [...by.values()], fp = [...new Map(all.map(r => r.map(Math.round)).map(r => [r.join(), r])).values()].filter((r, i, l) => !l.some((q, j) => j !== i && q[0] <= r[0] && q[1] <= r[1] && q[2] >= r[2] && q[3] >= r[3]));
    if (!fp.length) return null;
    const x0 = Math.min(...fp.map(r => r[0])), y0 = Math.min(...fp.map(r => r[1]));
    const out = fp.map(r => [r[0] - x0, r[1] - y0, r[2] - x0, r[3] - y0]);
    return {fp: out, w: Math.max(...out.map(r => r[2])), d: Math.max(...out.map(r => r[3]))};
  }
  return {TYPES, EQ, TEXT, FAMILY, familyOf, TV_SIZES, tvInfo, settle, fridgeEnds, convert, alignTo, baseOf, follow, walls, prep, runGeom, eqPlace, moveEq, runShape, autoEq, snapRun, dragEnd, setMode, perimAt, roomAt, cast, doorZones, autoDims, toW, centerOf, make, nameOf, normalize, snap, audit, prims, itemPrims, leaders, shapes, quad, polysHit, cabFootprint, labelSpot};
});
