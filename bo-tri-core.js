/* Bố trí layout (/bo-tri): thư viện đồ (mm), bắt tường, soát vướng, nét vẽ. Nền là bản đo của /ve-hien-trang (GDPlanCore), không sửa bản đo.
   Món đồ: {id, t: loại, x, y (tâm, mm), rot (độ), w, d, mir, name?, cab? (bản vẽ tủ), fp? (hình chiếu bằng tủ thật)}; lưng đồ ở cạnh y = -d/2. */
(function (root, factory) {
  const api = factory(root.GDPlanCore || (typeof require !== 'undefined' ? require('./ve-hien-trang-core.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api; else root.GDLayoutCore = api;
})(typeof self !== 'undefined' ? self : this, C => {
  const {add, sub, mul, dot, len, unit} = C;
  // wall: lưng áp tường · need: khoảng trống nên có phía trước · over: được nằm chồng (thảm, người, thiết bị trên tủ) · inwall: nằm trong bề dày tường · lead: có gióng tên ra ngoài
  const TYPES = {
    sofa3: {g: 'Phòng khách', label: 'Sofa', w: 2200, d: 900, wall: 1, lead: 1},
    sofaL: {g: 'Phòng khách', label: 'Sofa góc', w: 2700, d: 1600, wall: 1, lead: 1},
    ghe: {g: 'Phòng khách', label: 'Ghế đơn', w: 750, d: 750},
    bantra: {g: 'Phòng khách', label: 'Bàn trà', w: 1100, d: 600, lead: 1},
    tivi: {g: 'Phòng khách', label: 'Kệ tivi', w: 1800, d: 400, wall: 1, lead: 1},
    giay: {g: 'Phòng khách', label: 'Hệ tủ giày', w: 1200, d: 350, wall: 1, need: 700, lead: 1},
    tho: {g: 'Phòng khách', label: 'Tủ thờ', w: 1270, d: 480, wall: 1, need: 700, lead: 1},
    bep: {g: 'Bếp + ăn', label: 'Hệ tủ bếp', w: 2400, d: 600, wall: 1, need: 900, lead: 1},
    beptu: {g: 'Bếp + ăn', label: 'Bếp nấu', w: 730, d: 430, over: 1},
    chau: {g: 'Bếp + ăn', label: 'Chậu rửa', w: 780, d: 450, over: 1},
    tulanh: {g: 'Bếp + ăn', label: 'Tủ lạnh', w: 912, d: 700, wall: 1, need: 900, lead: 1},
    dao: {g: 'Bếp + ăn', label: 'Bàn đảo', w: 1800, d: 900, lead: 1},
    ban4: {g: 'Bếp + ăn', label: 'Bàn ăn 4 ghế', w: 1200, d: 800, lead: 1},
    ban6: {g: 'Bếp + ăn', label: 'Bàn ăn 6 ghế', w: 1600, d: 800, lead: 1},
    bantron: {g: 'Bếp + ăn', label: 'Bàn tròn', w: 1200, d: 1200, lead: 1},
    giuong: {g: 'Phòng ngủ', label: 'Giường đôi', w: 1900, d: 2100, wall: 1, lead: 1},
    giuongdon: {g: 'Phòng ngủ', label: 'Giường đơn', w: 1300, d: 2100, wall: 1, lead: 1},
    tab: {g: 'Phòng ngủ', label: 'Tab đầu giường', w: 500, d: 400, wall: 1},
    ao: {g: 'Phòng ngủ', label: 'Tủ quần áo', w: 1800, d: 600, wall: 1, need: 700, lead: 1},
    phan: {g: 'Phòng ngủ', label: 'Bàn phấn', w: 1000, d: 450, wall: 1, need: 600, lead: 1},
    lam: {g: 'Phòng ngủ', label: 'Bàn làm việc', w: 1200, d: 600, wall: 1, need: 700, lead: 1},
    sach: {g: 'Phòng ngủ', label: 'Giá sách', w: 1200, d: 300, wall: 1, lead: 1},
    xi: {g: 'Vệ sinh', label: 'Bồn cầu', w: 380, d: 700, wall: 1, need: 450},
    lavabo: {g: 'Vệ sinh', label: 'Tủ lavabo', w: 800, d: 500, wall: 1, need: 600},
    sen: {g: 'Vệ sinh', label: 'Buồng tắm', w: 900, d: 900, wall: 1},
    bontam: {g: 'Vệ sinh', label: 'Bồn tắm', w: 1600, d: 750, wall: 1},
    giat: {g: 'Vệ sinh', label: 'Máy giặt', w: 600, d: 600, wall: 1, need: 600, lead: 1},
    kho: {g: 'Khác', label: 'Tủ kho', w: 800, d: 600, wall: 1, need: 700, lead: 1},
    khoi: {g: 'Khác', label: 'Khối tuỳ ý', w: 1000, d: 600, lead: 1},
    tham: {g: 'Khác', label: 'Thảm', w: 2400, d: 1700, over: 1},
    cay: {g: 'Khác', label: 'Chậu cây', w: 500, d: 500, over: 1},
    nguoi: {g: 'Khác', label: 'Người', w: 500, d: 300, over: 1},
    xay: {g: 'Cải tạo', label: 'Tường xây mới', w: 2000, d: 100, build: 1},
    pha: {g: 'Cải tạo', label: 'Phá tường', w: 900, d: 140, inwall: 1, over: 1},
    cua: {g: 'Cải tạo', label: 'Cửa mới', w: 900, d: 140, inwall: 1, over: 1},
    cab: {g: '', label: 'Tủ', w: 1000, d: 600, wall: 1, need: 700, lead: 1}
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, d) => Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d;
  const make = (t, over) => ({id: C.uid(), t, x: 0, y: 0, rot: 0, w: TYPES[t].w, d: TYPES[t].d, ...over});
  const nameOf = it => it.name || TYPES[it.t].label;

  // Dữ liệu đã lưu -> chỉ nhận loại đã biết, số đo hợp lý
  function normalize(data) {
    const items = list => (Array.isArray(list) ? list : []).slice(0, 400).filter(i => i && Object.hasOwn(TYPES, i.t)).map(i => ({
      id: /^[\w-]{1,40}$/.test(String(i.id || '')) ? i.id : C.uid(), t: i.t, x: num(i.x, 0), y: num(i.y, 0), rot: num(i.rot, 0) % 360, w: clamp(num(i.w, TYPES[i.t].w), 30, 30000), d: clamp(num(i.d, TYPES[i.t].d), 30, 30000),
      ...(i.mir ? {mir: true} : {}), ...(i.name ? {name: String(i.name).slice(0, 60)} : {}),
      ...(i.cab ? {cab: String(i.cab).slice(0, 60)} : {}), ...(Array.isArray(i.fp) ? {fp: i.fp.slice(0, 80).filter(r => Array.isArray(r) && r.length === 4).map(r => r.map(v => num(v, 0)))} : {})}));
    const floors = {};
    for (const [k, f] of Object.entries(data?.floors || {}).slice(0, 30)) if (/^[\w-]{1,40}$/.test(k)) floors[k] = {items: items(f?.items)};
    const show = data?.show || {}, info = data?.info || {}, s = v => String(v || '').slice(0, 160);
    return {site: /^[\w-]{1,60}$/.test(String(data?.site || '')) ? data.site : '', floors, show: {dims: !!show.dims, lead: show.lead !== false, sizes: show.sizes !== false}, info: {owner: s(info.owner), work: s(info.work), addr: s(info.addr)}};
  }

  // ---------- Hình học ----------
  const rad = it => (it.rot || 0) * Math.PI / 180;
  const toW = it => { const c = Math.cos(rad(it)), s = Math.sin(rad(it)); return ([u, v]) => { const x = it.mir ? -u : u; return [it.x + x * c - v * s, it.y + x * s + v * c]; }; };
  const quad = (it, pad = 0) => { const R = toW({...it, mir: false}), x = it.w / 2 + pad, y = it.d / 2 + pad; return [[-x, -y], [x, -y], [x, y], [-x, y]].map(R); };
  // Hình chiếu thật: sofa góc chữ L, tủ góc lấy từ bản vẽ tủ
  function shapes(it, pad = 0) {
    const R = toW(it), q = (x0, y0, x1, y1) => [[x0 - pad, y0 - pad], [x1 + pad, y0 - pad], [x1 + pad, y1 + pad], [x0 - pad, y1 + pad]].map(R), x = it.w / 2, y = it.d / 2;
    if (it.t === 'sofaL') return [q(-x, -y, x, -y + Math.min(900, it.d)), q(-x, -y, -x + Math.min(900, it.w), y)];
    if (it.fp?.length) return it.fp.map(([a, b, c, d]) => q(a - x, b - y, c - x, d - y));
    return [quad(it, pad)];
  }
  function polysHit(a, b) {   // 2 đa giác lồi có chồng nhau (trục tách)
    for (const [p, q] of [[a, b], [b, a]]) for (let i = 0; i < p.length; i++) {
      const e = unit(sub(p[(i + 1) % p.length], p[i])), ax = [e[1], -e[0]], P = p.map(v => dot(v, ax)), Q = q.map(v => dot(v, ax));
      if (Math.max(...P) <= Math.min(...Q) + .5 || Math.max(...Q) <= Math.min(...P) + .5) return false;
    }
    return true;
  }
  const itemsHit = (a, b, pad = -5) => shapes(a, pad).some(p => shapes(b, pad).some(q => polysHit(p, q)));
  const walls = (plan, floor) => floor.rooms.flatMap(r => Array.from({length: C.segCount(r)}, (_, i) => ({room: r, seg: i, info: C.segInfo(plan, r, i)}))).filter(s => s.info.k !== 'open')
    .map(s => { const [a, b] = C.segEnds(s.room, s.seg); return {...s, a, b, d: unit(sub(b, a)), n: C.normal(s.room, s.seg), L: C.segLen(s.room, s.seg), t: s.info.t}; });

  // Bắt tường / góc / cột / món bên cạnh. turn: tự xoay lưng vào tường
  function snap(plan, floor, items, it, tol = 250, turn = true) {
    const spec = TYPES[it.t], out = {...it}, W = walls(plan, floor), p = [it.x, it.y];
    if (spec.inwall || spec.wall) {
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
        const stops = [0, s.L], half = it.w / 2;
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
    // đồ đứng giữa phòng, tường xây mới: áp cạnh vào tường / món khác khi đủ gần
    const near = [], h = n => { const c = Math.cos(rad(it)), s = Math.sin(rad(it)); return Math.abs(c * n[0] + s * n[1]) * it.w / 2 + Math.abs(-s * n[0] + c * n[1]) * it.d / 2; };
    for (const s of W) { const u = dot(sub(p, s.a), s.d), v = -dot(sub(p, s.a), s.n), e = v - h(s.n); if (u > 0 && u < s.L && Math.abs(e) < Math.min(tol, 120)) near.push({n: s.n, e}); }
    near.sort((a, b) => Math.abs(a.e) - Math.abs(b.e));
    const two = near[0] && near.find(s => Math.abs(dot(s.n, near[0].n)) < .01);
    for (const s of [near[0], two]) if (s) { out.x += s.n[0] * s.e; out.y += s.n[1] * s.e; }
    out.x = C.round(out.x, near.length ? .5 : 10); out.y = C.round(out.y, near.length ? .5 : 10);
    return out;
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
    const warn = [], bad = new Set(), W = walls(plan, floor), hard = items.filter(i => !TYPES[i.t].over), gone = items.filter(i => TYPES[i.t].inwall);
    const say = (text, ...ids) => { warn.push({text, ids}); ids.forEach(i => bad.add(i)); };
    const rooms = floor.rooms.filter(r => r.closed), solid = (floor.columns || []).filter(c => c.kind !== 'beam');
    const wallCut = pts => W.some(s => pts.some((p, i) => { const q = pts[(i + 1) % pts.length]; if (!segHit(p, q, s.a, s.b)) return false; return !gone.some(g => shapes(g, 30).some(z => { const den = (q[0] - p[0]) * (s.b[1] - s.a[1]) - (q[1] - p[1]) * (s.b[0] - s.a[0]), t = ((s.a[0] - p[0]) * (s.b[1] - s.a[1]) - (s.a[1] - p[1]) * (s.b[0] - s.a[0])) / den; return C.pointInPoly(add(p, mul(sub(q, p), t)), z); })); }));
    for (const it of hard) {
      if (TYPES[it.t].build) continue;
      if (rooms.length && !rooms.some(r => C.pointInPoly([it.x, it.y], r.pts))) say(nameOf(it) + ' nằm ngoài phòng.', it.id);
      else if (shapes(it, -15).some(wallCut)) say(nameOf(it) + ' đè vào tường.', it.id);
      const c = solid.find(c => shapes(it, -10).some(p => polysHit(p, C.structPoly(c))));
      if (c) say(nameOf(it) + ' vướng ' + C.STRUCT[c.kind || 'col'].label.toLowerCase() + '.', it.id);
    }
    hard.forEach((a, i) => hard.slice(i + 1).forEach(b => { if (itemsHit(a, b)) say(nameOf(a) + ' chồng lên ' + nameOf(b).toLowerCase() + '.', a.id, b.id); }));
    for (const z of doorZones(plan, floor, items)) for (const it of hard) if (shapes(it, -10).some(p => polysHit(p, z.pts))) say(z.name + ' mở ra vướng ' + nameOf(it).toLowerCase() + '.', it.id);
    for (const it of hard) {   // khoảng trống phía trước đồ có cánh / chỗ đứng
      const need = TYPES[it.t].need;
      if (!need || it.fp?.length > 1 || bad.has(it.id)) continue;
      const R = toW(it), dir = sub(R([0, 1]), R([0, 0]));
      let free = Infinity;
      for (const k of [-.4, 0, .4]) {
        const from = R([it.w * k, it.d / 2 + 2]), to = add(from, mul(dir, need));
        const hits = [...W.map(s => [s.a, s.b]), ...hard.filter(o => o !== it).flatMap(o => shapes(o)).flatMap(p => p.map((v, i) => [v, p[(i + 1) % p.length]]))];
        for (const [a, b] of hits) if (segHit(from, to, a, b)) { const e = sub(b, a), den = dir[0] * e[1] - dir[1] * e[0]; free = Math.min(free, ((a[0] - from[0]) * e[1] - (a[1] - from[1]) * e[0]) / den + 2); }
      }
      if (free < need) say('Trước ' + nameOf(it).toLowerCase() + ' chỉ còn ' + Math.round(free) + ' (nên từ ' + need + ').', it.id);
    }
    return {warn, bad};
  }

  // ---------- Nét vẽ ----------
  const INK = '#3f3f46', FILL = '#c9c4c2', SOFT = '#dcd8d6';
  function itemPrims(it, o = {}) {
    const out = [], R = toW(it), x = it.w / 2, y = it.d / 2, hit = 'it:' + it.id, T = it.t, spec = TYPES[T], thin = {stroke: '#71717a', w: .7, layer: 'MANH', hit}, st = {stroke: INK, w: 1.1, layer: 'DO', hit};
    const box = (x0, y0, x1, y1, p) => out.push({t: 'poly', pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(R), close: true, fill: 'none', ...st, ...p});
    const L = (a, b, p) => out.push({t: 'line', a: R(a), b: R(b), ...thin, ...p});
    const O = (c, r, p) => out.push({t: 'circle', c: R(c), r, fill: 'none', ...thin, ...p});
    const face = r => { const a = ((r % 180) + 180) % 180; return a > 90.5 ? a - 180 : a; };
    const txt = (s, c, size, p) => out.push({t: 'text', p: R(c), s, size, rot: face(it.rot || 0), fill: '#52525b', layer: 'CHU', hit, ...p});
    const chair = (cx, cy, r) => { const c = Math.cos(r), s = Math.sin(r), q = ([u, v]) => [cx + u * c - v * s, cy + u * s + v * c]; out.push({t: 'poly', pts: [[-220, -220], [220, -220], [220, 220], [-220, 220]].map(q).map(R), close: true, fill: SOFT, ...thin}); L(q([-220, 170]), q([220, 170])); };
    const cushions = (x0, x1, y0, y1, n) => { for (let i = 1; i < n; i++) L([x0 + (x1 - x0) * i / n, y0], [x0 + (x1 - x0) * i / n, y1]); };
    if (T === 'sofa3') { box(-x, -y, x, y, {fill: FILL}); box(-x + 150, -y + 220, x - 150, y - 20, {fill: SOFT, ...thin}); cushions(-x + 150, x - 150, -y + 220, y - 20, it.w > 1900 ? 3 : 2); }
    else if (T === 'sofaL') { const s = Math.min(900, it.d), k = Math.min(900, it.w); out.push({t: 'poly', pts: [[-x, -y], [x, -y], [x, -y + s], [-x + k, -y + s], [-x + k, y], [-x, y]].map(R), close: true, fill: FILL, ...st}); L([-x + 200, -y + 220], [x - 150, -y + 220]); L([-x + 200, -y + 220], [-x + 200, y - 20]); L([x - 150, -y + 220], [x - 150, -y + s]); L([-x + k, -y + 220], [-x + k, -y + s]); L([(-x + k + x - 150) / 2, -y + 220], [(-x + k + x - 150) / 2, -y + s]); }
    else if (T === 'ghe') { box(-x, -y, x, y, {fill: FILL}); box(-x + 110, -y + 160, x - 110, y, {fill: SOFT, ...thin}); }
    else if (T === 'tivi') { box(-x, -y, x, y, {fill: FILL}); const w = Math.min(700, x - 60); box(-w, -y + 50, w, -y + 100, {fill: '#52525b', ...thin}); }
    else if (T === 'beptu') { box(-x, -y, x, y, {fill: '#fff', layer: 'THIETBI'}); [[-.5, 0], [.5, 0]].forEach(([k]) => { O([k * x, 0], y * .55, {layer: 'THIETBI'}); O([k * x, 0], y * .25, {layer: 'THIETBI'}); }); }
    else if (T === 'chau') { box(-x, -y, x, y, {fill: '#fff', layer: 'THIETBI'}); box(-x + 40, -y + 80, x - 40, y - 40, {...thin, layer: 'THIETBI'}); O([0, 20], 45, {layer: 'THIETBI'}); L([0, -y + 40], [0, -y + 200], {w: 1.6, layer: 'THIETBI'}); }
    else if (T === 'tulanh') { box(-x, -y, x, y, {fill: '#fff', layer: 'THIETBI'}); L([-x, y - 80], [x, y - 80]); L([0, y - 80], [0, y]); L([-x, -y], [x, y - 80]); L([x, -y], [-x, y - 80]); }
    else if (T === 'ban4' || T === 'ban6' || T === 'dao') {
      const n = Math.max(1, T === 'ban6' ? 3 : 2), k = T === 'dao' ? Math.max(2, Math.floor(it.w / 600)) : n;
      for (let i = 0; i < k; i++) { const u = -x + it.w * (i + .5) / k; chair(u, y + 130, 0); if (T !== 'dao') chair(u, -y - 130, Math.PI); }
      box(-x, -y, x, y, {fill: FILL});
      if (T === 'dao') L([-x, y - 300], [x, y - 300], {dash: '8 6'});
    } else if (T === 'bantron') { const r = Math.min(x, y); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; chair(Math.cos(a) * (r + 130), Math.sin(a) * (r + 130), a - Math.PI / 2); } O([0, 0], r, {...st, fill: FILL}); }
    else if (T === 'giuong' || T === 'giuongdon') {
      const n = T === 'giuong' ? 2 : 1; box(-x, -y, x, y, {fill: FILL}); box(-x + 50, -y + 80, x - 50, y - 20, {fill: SOFT, ...thin});
      for (let i = 0; i < n; i++) { const c = n === 1 ? 0 : (i ? 1 : -1) * it.w * .235, h = Math.min(330, it.w * .2); box(c - h, -y + 130, c + h, -y + 500, {fill: '#f4f4f5', ...thin}); }
      L([-x + 50, -y + 700], [x - 50, -y + 700]); L([x - 50, -y + 700], [x - 450, -y + 1050]); L([-x + 50, -y + 1050], [x - 450, -y + 1050]);
      if (o.sizes !== false) txt('KT ĐỆM ' + Math.round((it.w - 100) / 100) * 100 + ' x ' + Math.round((it.d - 100) / 100) * 100, [0, y - 500], 85);
    } else if (T === 'ao') { box(-x, -y, x, y, {fill: FILL}); L([-x + 20, 0], [x - 20, 0], {w: 1}); for (let u = -x + 90; u < x - 60; u += 75) L([u, -y + 70], [u + 12, y - 70]); L([-x, y - 20], [x, y - 20]); }
    else if (T === 'phan' || T === 'lam') { chair(0, y + 90, 0); box(-x, -y, x, y, {fill: FILL}); }
    else if (T === 'xi') { box(-x, -y, x, -y + 190, {fill: '#fff', layer: 'THIETBI'}); const p = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * 2 * Math.PI; p.push(R([Math.cos(a) * (x - 15), (-y + 190 + y) / 2 + Math.sin(a) * (it.d - 190) / 2])); } out.push({t: 'poly', pts: p, close: true, fill: '#fff', ...st, layer: 'THIETBI'}); }
    else if (T === 'lavabo') { box(-x, -y, x, y, {fill: FILL}); box(-Math.min(x - 60, 260), -y + 110, Math.min(x - 60, 260), y - 50, {fill: '#fff', ...thin, layer: 'THIETBI'}); O([0, 20], 25, {layer: 'THIETBI'}); L([0, -y + 40], [0, -y + 160], {w: 1.6, layer: 'THIETBI'}); }
    else if (T === 'sen') { box(-x, -y, x, y, {fill: 'rgba(219,234,254,.35)', layer: 'THIETBI'}); L([-x, -y], [x, y]); L([x, -y], [-x, y]); O([-x + 160, -y + 160], 70, {fill: '#fff', layer: 'THIETBI'}); }
    else if (T === 'bontam') { box(-x, -y, x, y, {fill: '#fff', layer: 'THIETBI'}); box(-x + 70, -y + 70, x - 70, y - 70, {...thin, layer: 'THIETBI'}); O([-x + 200, 0], 30, {layer: 'THIETBI'}); }
    else if (T === 'giat') { box(-x, -y, x, y, {fill: '#fff', layer: 'THIETBI'}); O([0, 0], Math.min(x, y) * .7, {layer: 'THIETBI'}); L([-x, -y + 90], [x, -y + 90]); }
    else if (T === 'tham') { box(-x, -y, x, y, {fill: 'rgba(214,204,190,.35)', ...thin}); box(-x + 80, -y + 80, x - 80, y - 80, {...thin, dash: '6 5'}); }
    else if (T === 'cay') { const r = Math.min(x, y); O([0, 0], r * .35, {layer: 'CAY'}); for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * Math.PI; L([0, 0], [Math.cos(a) * r, Math.sin(a) * r], {stroke: '#4d7c5b', layer: 'CAY'}); L([Math.cos(a - .18) * r * .6, Math.sin(a - .18) * r * .6], [Math.cos(a) * r, Math.sin(a) * r], {stroke: '#4d7c5b', layer: 'CAY'}); L([Math.cos(a + .18) * r * .6, Math.sin(a + .18) * r * .6], [Math.cos(a) * r, Math.sin(a) * r], {stroke: '#4d7c5b', layer: 'CAY'}); } }
    else if (T === 'nguoi') { const p = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * 2 * Math.PI; p.push(R([Math.cos(a) * x, Math.sin(a) * y * .8])); } out.push({t: 'poly', pts: p, close: true, fill: 'rgba(161,161,170,.35)', ...thin}); O([0, 10], 95, {fill: '#a1a1aa'}); }
    else if (T === 'xay') { box(-x, -y, x, y, {fill: '#fff', layer: 'TUONG', w: 1.8}); const q = quad(it); C.hatchLines(q, 70).forEach(([a, b]) => out.push({t: 'line', a, b, ...thin, layer: 'HATCH'})); }
    else if (T === 'pha') { box(-x, -y - 4, x, y + 4, {fill: '#fff', stroke: '#b91c1c', dash: '9 6', layer: 'PHA', w: 1.4}); L([-x, -y], [x, y], {stroke: '#b91c1c', dash: '9 6', layer: 'PHA'}); L([x, -y], [-x, y], {stroke: '#b91c1c', dash: '9 6', layer: 'PHA'}); }
    else if (T === 'cua') {
      box(-x, -y - 4, x, y + 4, {fill: '#fff', stroke: 'none', layer: 'BG'}); L([-x, -y], [-x, y], {...st, layer: 'CUA'}); L([x, -y], [x, y], {...st, layer: 'CUA'}); L([-x, y], [-x, y + it.w], {...st, w: 2, layer: 'CUA'});
      const p = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI / 2; p.push(R([-x + Math.sin(a) * it.w, y + Math.cos(a) * it.w])); } out.push({t: 'poly', pts: p, close: false, fill: 'none', ...thin, dash: '8 6', layer: 'CUA'});
    } else if (it.fp?.length) { for (const s of shapes(it)) out.push({t: 'poly', pts: s, close: true, fill: FILL, ...st}); }
    else { box(-x, -y, x, y, {fill: FILL}); if (['bep', 'giay', 'kho', 'tho', 'sach'].includes(T)) { L([-x, y - 20], [x, y - 20]); const n = Math.max(1, Math.round(it.w / 450)); for (let i = 1; i < n; i++) L([-x + it.w * i / n, y - 20], [-x + it.w * i / n, y]); if (T === 'kho') L([-x, -y], [x, y - 20]); } }
    if (o.sizes !== false && (spec.wall || spec.build || T === 'khoi' || T === 'dao') && !['giuong', 'giuongdon', 'tab', 'xi', 'sen', 'bontam', 'giat'].includes(T) && it.w >= 350) txt(String(Math.round(it.w)), T === 'xay' ? [0, y + 110] : it.fp?.length > 1 || T === 'sofaL' ? [0, -y + 130] : [0, y - Math.min(110, it.d * .3)], Math.min(95, it.d * .3), {fill: '#3f3f46'});
    return out;
  }
  // Tên đồ gióng ra 2 bên mặt bằng, xếp hàng không đè nhau
  function leaders(items, box, font) {
    const rows = {l: [], r: []}, mid = (box.x0 + box.x1) / 2, out = [];
    for (const it of items) if (TYPES[it.t].lead) rows[it.x < mid ? 'l' : 'r'].push(it);
    for (const [side, list] of Object.entries(rows)) {
      const gap = font * 2.1, sx = side === 'l' ? -1 : 1, X = side === 'l' ? box.x0 : box.x1;
      list.sort((a, b) => a.y - b.y);
      const ys = list.map(i => i.y);
      for (let k = 1; k < ys.length; k++) ys[k] = Math.max(ys[k], ys[k - 1] + gap);
      const over = ys.length ? ys[ys.length - 1] - Math.max(box.y1, list[list.length - 1].y) : 0;
      if (over > 0) for (let k = ys.length - 1; k >= 0; k--) ys[k] = Math.min(ys[k] - (k === ys.length - 1 ? over : 0), k < ys.length - 1 ? ys[k + 1] - gap : Infinity);
      list.forEach((it, k) => {
        const s = nameOf(it).toUpperCase(), W = s.length * font * .62, q = shapes(it)[0], c = mul(add(q[0], q[2]), .5), e = [X + sx * 500, ys[k]], end = [e[0] + sx * W, ys[k]], st = {stroke: '#7a1f2b', w: .7, layer: 'GHICHU', hit: 'it:' + it.id};
        out.push({t: 'circle', c, r: 28, fill: '#7a1f2b', ...st}, {t: 'line', a: c, b: e, ...st}, {t: 'line', a: e, b: end, ...st},
          {t: 'text', p: [(e[0] + end[0]) / 2, ys[k] - font * .7], s, size: font, fill: '#3f3f46', layer: 'GHICHU', hit: st.hit});
      });
    }
    return out;
  }
  function prims(plan, floor, items, o = {}) {
    const under = items.filter(i => ['tham'].includes(i.t)), wallFix = items.filter(i => TYPES[i.t].inwall), rest = items.filter(i => !under.includes(i) && !wallFix.includes(i)), top = rest.filter(i => TYPES[i.t].over), main = rest.filter(i => !TYPES[i.t].over);
    const base = C.floorPrimitives({...plan, showDims: !!o.dims}, floor, {names: false, schedule: false, wallFill: '#6f6f74', roomFill: '#fff', dims: !!o.dims}).map(p => ({...p, hit: undefined, ...(p.layer === 'TUONG' && p.fill ? {stroke: p.fill, w: .6} : /^CUA/.test(p.layer) ? {stroke: INK} : {})}));
    const out = [...base];
    for (const it of [...under, ...main, ...top, ...wallFix]) out.push(...itemPrims(it, o));
    const f = o.font || 130;
    for (const r of floor.rooms) if (r.pts.length > 2) { const p = labelSpot(r, items); out.push({t: 'text', p, s: r.name.toUpperCase(), size: f * 1.05, weight: 700, fill: '#111', layer: 'CHU'}); }
    if (o.lead !== false) { const b = C.bounds(base.filter(p => p.layer === 'TUONG' || p.layer === 'DIM')); if (b) out.push(...leaders(items, b, f * .85)); }
    return out;
  }
  // Tên phòng đặt chỗ trống nhất trong phòng (xa đồ, xa tường)
  function labelSpot(room, items) {
    const xs = room.pts.map(p => p[0]), ys = room.pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), c = C.centroid(room);
    const polys = items.filter(i => !['tham', 'nguoi'].includes(i.t)).flatMap(i => shapes(i));
    let best = [c, -Infinity];
    for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
      const p = [x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * j / 12];
      if (!C.pointInPoly(p, room.pts) || polys.some(q => C.pointInPoly(p, q))) continue;
      const half = room.name.length * 45, near = pts => { const b = pts.map(q => [q[0] - p[0], q[1] - p[1]]); let m = Infinity; for (let k = 0; k < b.length; k++) { const a = b[k], e = sub(b[(k + 1) % b.length], a), t = clamp(-dot(a, e) / (dot(e, e) || 1), 0, 1), v = add(a, mul(e, t)); m = Math.min(m, Math.max(Math.abs(v[0]) - half, 0) + Math.abs(v[1])); } return m; };
      const s = Math.min(1200, near(room.pts), ...polys.map(near)) - len(sub(p, c)) * .08;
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
  return {TYPES, make, nameOf, normalize, snap, audit, prims, itemPrims, leaders, shapes, quad, polysHit, cabFootprint, labelSpot};
});
