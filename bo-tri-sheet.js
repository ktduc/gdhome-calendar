/* Bố trí layout – dàn các vùng / tầng lên tờ A3: nhận vùng, tính tỉ lệ, xếp chỗ, khung tên. Số đo tờ (mm) lấy từ các tờ LAYOUT GD HOME. */
(function (root, factory) {
  const n = typeof require !== 'undefined', api = factory(root.GDPlanCore || (n ? require('./ve-hien-trang-core.js') : null), root.GDLayoutCore || (n ? require('./bo-tri-core.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api; else root.GDLayoutSheet = api;
})(typeof self !== 'undefined' ? self : this, (C, L) => {
  // Mặt bằng: 40 / 45 / 50 là hay dùng (QUY UOC FILE CAD 6.3)
  const SCALES = [20, 25, 30, 40, 45, 50, 60, 75, 100, 125, 150, 200, 250, 300, 400, 500];
  const PAPER = {ngang: {w: 420, h: 297, foot: {logo: 80, label: 210, value: 249, y: 262}, area: {x: 14, y: 14, w: 392, h: 236}}, doc: {w: 297, h: 420, foot: {logo: 30, label: 130, value: 169, y: 385}, area: {x: 10, y: 14, w: 277, h: 360}}};
  // Các vùng tách rời trong 1 tầng: phòng cách nhau hơn bề dày tường là vùng khác
  function clusters(plan, floor) {
    const R = floor.rooms.filter(r => r.pts.length > 1), up = R.map((_, i) => i), find = i => up[i] === i ? i : (up[i] = find(up[i])), segs = r => Array.from({length: C.segCount(r)}, (_, i) => C.segEnds(r, i));
    const near = (p, [a, b]) => { const e = C.sub(b, a), t = Math.max(0, Math.min(1, C.dot(C.sub(p, a), e) / (C.dot(e, e) || 1))); return C.len(C.sub(p, C.add(a, C.mul(e, t)))); };
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) if (find(i) !== find(j) && (R[i].pts.some(p => segs(R[j]).some(s => near(p, s) < 650)) || R[j].pts.some(p => segs(R[i]).some(s => near(p, s) < 650)))) up[find(j)] = find(i);
    const by = new Map(); R.forEach((r, i) => { const k = find(i); if (!by.has(k)) by.set(k, []); by.get(k).push(r.id); });
    return [...by.values()].sort((a, b) => b.length - a.length);
  }
  const zonesOf = plan => plan.floors.flatMap(f => { const c = clusters(plan, f); return c.map((rooms, k) => ({floor: f.id, rooms: c.length > 1 ? rooms : [], auto: k})); });
  // rooms rỗng = cả tầng
  const zoneRooms = (plan, z) => { const f = plan.floors.find(x => x.id === z.floor), ids = z.rooms?.length ? z.rooms.filter(id => f?.rooms.some(r => r.id === id)) : null; return f && (!ids || ids.length) ? {f, only: ids} : null; };
  function titleOf(plan, z) {
    if (z.title) return z.title;
    const f = plan.floors.find(x => x.id === z.floor), many = plan.floors.filter(x => x.rooms.length).length > 1, part = z.rooms?.length && f && z.rooms.length < f.rooms.length;
    return 'MẶT BẰNG BỐ TRÍ NỘI THẤT' + (many && f ? ' ' + f.name : '') + (part ? z.rooms.length === 1 ? ' - ' + f.rooms.find(r => r.id === z.rooms[0])?.name : clusters(plan, f).length > 1 ? ' - KHU ' + (clusters(plan, f).findIndex(c => c.includes(z.rooms[0])) + 1) : ' (MỘT PHẦN)' : '');
  }
  const cache = new WeakMap();   // nét của 1 vùng ở 1 tỉ lệ: dựng 1 lần cho 1 lượt tính
  function draw(ctx, z, scale) {
    const key = JSON.stringify([z.floor, z.rooms]) + scale; let m = cache.get(ctx); if (!m) cache.set(ctx, m = new Map());
    if (!m.has(key)) { const r = zoneRooms(ctx.plan, z), ps = r ? L.prims(ctx.plan, r.f, ctx.floors[r.f.id]?.items || [], {...ctx.show, scale, ...(r.only ? {only: r.only} : {})}).filter(p => p.layer !== 'HIT') : [], b = C.bounds(ps); m.set(key, {ps, b}); }
    return m.get(key);
  }
  // Xếp các vùng thành hàng: thử mọi số cột, lấy cách vừa giấy
  function pack(sizes, A, titled) {
    const T = titled ? 13 : 0, GX = 8, GY = 6;
    for (let cols = 1; cols <= sizes.length; cols++) {
      const rows = []; for (let i = 0; i < sizes.length; i += cols) rows.push(sizes.slice(i, i + cols));
      const wide = rows.map(r => r.reduce((s, q) => s + q.w, 0) + GX * (r.length - 1)), high = rows.map(r => Math.max(...r.map(q => q.h)) + T), H = high.reduce((a, b) => a + b, 0) + GY * (rows.length - 1);
      if (Math.max(...wide) > A.w || H > A.h) continue;
      const vy = (A.h - H) / (rows.length + 1), out = []; let y = A.y + vy;
      rows.forEach((r, k) => { const free = (A.w - wide[k]) / (r.length + 1); let x = A.x + free; for (const q of r) { out.push({x, y: y + (high[k] - T - q.h) / 2, w: q.w, h: q.h, ty: y + high[k] - 3}); x += q.w + GX + free; } y += high[k] + GY + vy; });
      return out;
    }
    return null;
  }
  // Tỉ lệ lớn nhất còn vừa giấy; trả {scale, dir, slots}
  function arrange(ctx, sheet, force = 0) {
    const zones = sheet.zones.filter(z => zoneRooms(ctx.plan, z)), dirs = sheet.dir ? [sheet.dir] : ['ngang', 'doc'];
    if (!zones.length) return {scale: force || 50, dir: sheet.dir || 'ngang', zones, slots: []};
    const size = (z, s) => { const b = draw(ctx, z, s).b; return b ? {w: (b.x1 - b.x0) / s, h: (b.y1 - b.y0) / s} : {w: 1, h: 1}; };
    const at = s => { const q = zones.map(z => size(z, s)); for (const d of dirs) { const p = pack(q, PAPER[d].area, zones.length > 1); if (p) return {scale: s, dir: d, zones, slots: p}; } return null; };
    if (force) return at(force) || {...(at(force * 4) || {scale: force, dir: dirs[0], zones, slots: zones.map(z => ({x: 14, y: 14, ty: 24, ...size(z, force)}))}), scale: force, over: true, slots: zones.map(z => { const q = size(z, force), A = PAPER[dirs[0]].area; return {x: A.x + (A.w - q.w) / 2, y: A.y + (A.h - q.h) / 2, ty: A.y + A.h - 3, ...q}; }), dir: dirs[0]};
    const guess = Math.max(...zones.map(z => { const r = zoneRooms(ctx.plan, z), pts = r.f.rooms.filter(q => !r.only || r.only.includes(q.id)).flatMap(q => q.pts), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return Math.max(Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 277, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 392); }));
    for (const s of SCALES) if (s >= guess) { const r = at(s); if (r) return r; }
    return {...arrange(ctx, sheet, 500), over: true};
  }
  // Tự chia tờ: gom các vùng / tầng vào chung tờ khi còn giữ được 1:50 trở lên
  function autoSheets(ctx) {
    const out = [];
    for (const {floor, rooms} of zonesOf(ctx.plan)) { const z = {floor, rooms}, last = out.at(-1), both = last && {...last, zones: [...last.zones, z]}; if (both && both.zones.length <= 4) { const r = arrange(ctx, both); if (!r.over && r.scale <= 50) { last.zones.push(z); continue; } } out.push({id: 's' + (out.length + 1), dir: '', scale: 0, zones: [z]}); }
    return out;
  }
  // Tỉ lệ từng tờ; sync: cả bộ dùng chung tỉ lệ nhỏ nhất đang cần (QUY UOC FILE CAD 6.3)
  function layout(ctx, sheets, sync = true) {
    const own = sheets.map(s => arrange(ctx, s, s.scale)), auto = own.filter((r, i) => !sheets[i].scale && r.zones.length), max = Math.max(0, ...auto.map(r => r.scale));
    return own.map((r, i) => sync && !sheets[i].scale && r.zones.length && r.scale !== max ? arrange(ctx, sheets[i], max) : r);
  }
  // prim: hàm nét -> svg; info {owner, work, addr}; logo: ảnh; esc
  function svg(ctx, r, {prim, info, logo, esc, foot = ''}) {
    const P = PAPER[r.dir], F = P.foot, k = 1 / r.scale, Z = L.TEXT, one = r.slots.length === 1, up = s => esc(String(s).toUpperCase());
    const row = (y, l, v, bold) => '<text x="' + F.label + '" y="' + y + '" font-size="' + Z.info + '">' + l + '</text><text x="' + F.value + '" y="' + y + '" font-size="' + Z.info + '"' + (bold ? ' font-weight="900"' : '') + '>' + up(v) + '</text>';
    const title = (x, y, s) => '<text class="bt-title" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + Z.title + '" font-weight="900">' + up(s) + '</text>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + P.w + ' ' + P.h + '" width="' + P.w + 'mm" height="' + P.h + 'mm" font-family="Segoe UI, Roboto, Arial, sans-serif" font-weight="600"><rect width="' + P.w + '" height="' + P.h + '" fill="#fff"/>' +
      r.slots.map((q, i) => { const {ps, b} = draw(ctx, r.zones[i], r.scale); return b ? '<g data-zone="' + i + '" transform="translate(' + (q.x - b.x0 * k) + ' ' + (q.y - b.y0 * k) + ') scale(' + k + ')">' + ps.map(p => prim({...p, hit: null}, .13 * r.scale)).join('') + '</g>' + title(one ? F.logo : q.x, one ? F.y - 6 : q.ty, titleOf(ctx.plan, r.zones[i])) : ''; }).join('') +
      (logo ? '<image href="' + logo + '" x="' + F.logo + '" y="' + F.y + '" width="84" height="20.5" preserveAspectRatio="xMinYMid meet"/>' : '') +
      row(F.y + 5, 'CHỦ ĐẦU TƯ:', info.owner, true) + row(F.y + 11.7, 'CÔNG TRÌNH:', info.work) + row(F.y + 18.6, 'ĐỊA CHỈ:', info.addr, true) +
      '<text x="' + (P.w - 14) + '" y="' + (P.h - 8) + '" font-size="2.8" fill="#71717a" text-anchor="end">' + esc(foot + (foot ? ' · ' : '') + 'TỈ LỆ 1:' + r.scale + ' · A3 · ' + new Date().toLocaleDateString('vi-VN', {day: '2-digit', month: '2-digit', year: 'numeric'})) + '</text></svg>';
  }
  return {SCALES, PAPER, clusters, zonesOf, zoneRooms, titleOf, arrange, autoSheets, layout, svg, draw};
});
