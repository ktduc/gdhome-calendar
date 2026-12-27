/* Bố trí layout – tự kê đồ theo loại phòng. Thử mọi chỗ áp tường, bỏ chỗ vướng (tường, cột, cửa, lối đi, đồ khác) rồi chấm điểm; lượt sau lấy phương án kế tiếp.
   Khoảng hở và cỡ đồ ở đây là số phổ thông (chưa phải luật GD HOME); nhu cầu lấy từ phiếu khảo sát của dự án nếu có (wishFrom). */
(function (root, factory) {
  const n = typeof require !== 'undefined', api = factory(root.GDPlanCore || (n ? require('./ve-hien-trang-core.js') : null), root.GDLayoutCore || (n ? require('./bo-tri-core.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api; else root.GDLayoutAuto = api;
})(typeof self !== 'undefined' ? self : this, (C, L) => {
  const {add, sub, mul, dot, len, unit} = C, {TYPES} = L;
  const KINDS = {khachbep: 'Khách + bếp', khach: 'Phòng khách', bep: 'Bếp + ăn', ngu: 'Phòng ngủ', ngucon: 'Phòng ngủ con', wc: 'Vệ sinh', lam: 'Làm việc', tho: 'Phòng thờ', giat: 'Giặt phơi', kho: 'Kho', sanh: 'Sảnh, lối đi', bancong: 'Ban công', khac: 'Khác'};
  const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  function kindOf(name) {
    const s = ' ' + fold(name).replace(/[^a-z0-9]+/g, ' ') + ' ', has = re => re.test(s);
    if (has(/ (wc|ve sinh|tam|toilet|vs) /)) return 'wc';
    if (has(/ khach /) && has(/ (bep|an) /)) return 'khachbep';
    if (has(/ ngu /) || has(/ (master|pn\d*) /)) return has(/ (con|be|tre|hoc sinh) /) ? 'ngucon' : 'ngu';
    if (has(/ (khach|sinh hoat) /)) return 'khach';
    if (has(/ (bep|an) /)) return 'bep';
    if (has(/ tho /)) return 'tho';
    if (has(/ (giat|phoi) /)) return 'giat';
    if (has(/ (ban cong|logia|lo gia|san phoi|san thuong|san truoc|san sau|san) /)) return 'bancong';
    if (has(/ (lam viec|doc sach|hoc) /)) return 'lam';
    if (has(/ kho /)) return 'kho';
    if (has(/ (sanh|loi vao|loi di|hanh lang|thang|tien sanh) /)) return 'sanh';
    return 'khac';
  }
  // Câu trả lời khảo sát (khao-sat-data.js) -> nhu cầu bố trí
  function wishFrom(a = {}) {
    const has = (q, v) => Array.isArray(a[q]) ? a[q].includes(v) : a[q] === v, w = {};
    if (has('pk_sofa', 'goc_l')) w.sofa = 'sofaL'; else if (has('pk_sofa', 'van')) w.sofa = 'sofa3';
    if (has('pk_tv', 'khong_tv')) w.tv = false;
    if (has('pk_chuc_nang', 'ke_sach') || has('pk_chuc_nang', 'doc_sach')) w.sach = true;
    if (Array.isArray(a.sanh)) w.giay = has('sanh', 'tu_giay');
    w.bep = {chu_i: 'I', chu_l: 'L', chu_u: 'U'}[a.bep_kieu] || '';
    if (a.bep_dao) w.dao = a.bep_dao === 'dao' || a.bep_dao === 'bar';
    w.eq = ['lanh', 'chau', 'bep', ...(has('bep_thiet_bi', 'rua_bat') ? ['rua'] : []), ...(has('bep_thiet_bi', 'lo_nuong') ? ['lo'] : [])];
    if (a.so_nguoi) w.nguoi = {'1': 1, '2': 2, '3_4': 4, '5_6': 6, '7': 8}[a.so_nguoi] || 4;
    if (has('wc_thiet_bi', 'bon_tam')) w.bontam = true;
    if (a.dieu_hoa) w.ac = {treo: 'dhl', am_tran: 'dho', trung_tam: 'dho'}[a.dieu_hoa] || 'dhl';
    if (Array.isArray(a.pn_phong)) w.ngu = a.pn_phong.map(p => ({who: p?.who || '', bed: {'1m': 1000, '1m2': 1200, '1m4': 1400, '1m6': 1600, '1m8': 1800, '2m': 2000}[p?.bed] || 0, items: Array.isArray(p?.items) ? p.items : []}));
    return w;
  }
  const btu = area => (area <= 15 ? 9000 : area <= 20 ? 12000 : area <= 30 ? 18000 : 24000);   // m² -> công suất phổ thông

  // Môi trường 1 phòng: tường, vùng cấm, chỗ đã có đồ
  function scene(plan, floor, room, kept) {
    const W = L.walls(plan, floor).filter(s => s.room === room), solid = (floor.columns || []).filter(c => c.kind !== 'beam').map(c => C.structPoly(c)), S = {plan, floor, room, W, solid, placed: [...kept], zones: [], all: kept};
    const box = (r, seg, a, w, deep) => { const [p, q] = C.segEnds(r, seg), d = unit(sub(q, p)), n = C.normal(r, seg), at = (u, v) => add(add(p, mul(d, u)), mul(n, -v)); return [at(a, -20), at(a + w, -20), at(a + w, deep), at(a, deep)]; };
    // cửa, lối mở của phòng này và phòng bên (cửa vẽ ở phòng kia nhưng thông sang đây)
    S.doors = [];
    const door = (r, o, mine) => {
      const [p, q] = C.segEnds(r, o.seg), d = unit(sub(q, p)), n = C.normal(r, o.seg), t = C.segInfo(plan, r, o.seg).t, c = add(add(p, mul(d, o.at + o.w / 2)), mul(n, mine ? 0 : t));
      if (!mine && !C.pointInPoly(add(c, mul(n, 60)), room.pts)) return;
      const dir = mine ? mul(n, -1) : n, opens = o.type === 'door' && (mine ? o.swing !== 'out' : o.swing === 'out'), deep = Math.max(opens ? o.w / (o.leaves === 2 ? 2 : 1) : 0, 750), h = o.w / 2;
      S.doors.push({c, dir, out: mine && !C.across(floor, r, o.seg, o.at + o.w / 2), pts: [[-h, -20], [h, -20], [h, deep], [-h, deep]].map(([u, v]) => add(add(c, mul(d, u)), mul(dir, v)))});
    };
    for (const r of floor.rooms) if (r.closed) for (const o of r.openings || []) if (o.type !== 'window' && o.seg < C.segCount(r)) door(r, o, r === room);
    for (let i = 0; i < C.segCount(room); i++) if (C.segInfo(plan, room, i).k === 'open') S.zones.push(box(room, i, 0, C.segLen(room, i), 700));
    S.zones.push(...S.doors.map(d => d.pts));
    S.win = (room.openings || []).filter(o => o.type === 'window').map(o => ({seg: o.seg, a: o.at, b: o.at + o.w, pts: box(room, o.seg, o.at, o.w, 300)}));
    S.area = C.area(room) / 1e6;
    return S;
  }
  const front = (it, need, side = 0) => { const R = L.toW({...it, mir: false}), x = it.w / 2 + side, y = it.d / 2; return [[-x, y], [x, y], [x, y + need], [-x, y + need]].map(R); };
  const inside = (S, pts) => pts.every(p => C.pointInPoly(add(p, mul(unit(sub(C.centroid({pts}), p)), 12)), S.room.pts));
  // Đặt được không: trong phòng, không đè tường / cột / đồ / vùng cửa; phía trước còn chỗ đứng
  function fits(S, it, o = {}) {
    const [q] = L.prep(S.plan, S.floor, [it]), P = L.shapes(q);
    if (!it.run && !it.hug && !P.every(p => inside(S, p) && !S.W.some(s => crosses(p, s)))) return false;
    if (P.some(p => S.solid.some(c => L.polysHit(p, c)) || (S.zones.concat(S.keep || [])).some(z => L.polysHit(p, z)))) return false;
    if (S.placed.some(b => !TYPES[b.t].over && L.shapes(L.prep(S.plan, S.floor, [b])[0]).some(z => P.some(p => L.polysHit(shrink(p), z))))) return false;
    if (o.noWin && S.win.some(w => P.some(p => L.polysHit(p, w.pts)))) return false;
    if (o.need) { const f = shrink(front(it, o.need)); if (!inside(S, f) || S.solid.some(c => L.polysHit(f, c)) || S.placed.some(b => !TYPES[b.t].over && b.t !== 'bantra' && L.shapes(L.prep(S.plan, S.floor, [b])[0]).some(z => L.polysHit(f, z)))) return false; }
    return true;
  }
  const shrink = (p, k = 8) => { const c = mul(p.reduce((a, b) => add(a, b), [0, 0]), 1 / p.length); return p.map(v => add(v, mul(unit(sub(c, v)), k))); };
  const crosses = (p, s) => { const q = shrink(p, 12), x = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return q.some((a, i) => { const b = q[(i + 1) % q.length]; return x(a, b, s.a) * x(a, b, s.b) < 0 && x(s.a, s.b, a) * x(s.a, s.b, b) < 0; }); };
  // Mọi vị trí áp tường (bước 100, kèm sát 2 góc)
  function spots(S, t, over = {}, o = {}) {
    const out = [];
    S.W.forEach((s, k) => {
      const it0 = L.make(t, over), rot = Math.round(Math.atan2(s.n[0], -s.n[1]) * 1800 / Math.PI) / 10, h = it0.w / 2;
      if (s.L < it0.w * .6) return;
      const us = new Set([h, s.L - h, s.L / 2]); for (let u = h; u <= s.L - h; u += 100) us.add(u);
      for (const b of S.placed) for (const p of L.shapes(L.prep(S.plan, S.floor, [b])[0]).flat()) if (Math.abs(dot(sub(p, s.a), s.n)) < 60) { const u = dot(sub(p, s.a), s.d); us.add(u + h); us.add(u - h); }
      for (const u of us) { if (u < h - 1 || u > s.L - h + 1) continue; const c = add(add(s.a, mul(s.d, u)), mul(s.n, -it0.d / 2)), it = {...it0, x: C.round(c[0], .5), y: C.round(c[1], .5), rot: (rot + 360) % 360}; if (fits(S, it, o)) out.push({it, wall: k, s, u, corner: Math.min(u - h, s.L - h - u)}); }
    });
    return out;
  }
  // Điểm cao nhất; pick > 0: phương án thứ pick (mỗi bức tường / cụm 1 phương án)
  function best(list, score, pick = 0, group = c => c.wall) {
    const top = new Map();
    for (const c of list) { const v = score(c); if (v === null || !Number.isFinite(v)) continue; const g = group(c), t = top.get(g); if (!t || v > t.v) top.set(g, {...c, v}); }
    const l = [...top.values()].sort((a, b) => b.v - a.v).filter((c, i, x) => c.v > x[0].v - 4000);
    return l.length ? l[pick % l.length] : null;
  }
  const put = (S, it) => { it.auto = true; S.placed.push(it); return it; };
  const gap = (S, it, dir, max = 6000) => { const R = L.toW({...it, mir: false}), O = R([0, 0]), e = unit(sub(R(dir), O)), p = R([dir[0] * it.w / 2, dir[1] * it.d / 2]), segs = [...S.W.map(s => [s.a, s.b]), ...S.placed.filter(b => b !== it && !TYPES[b.t].over).flatMap(b => L.shapes(L.prep(S.plan, S.floor, [b])[0])).flatMap(q => q.map((v, i) => [v, q[(i + 1) % q.length]]))]; return L.cast(p, e, max, segs) ?? 0; };
  const doorDist = (S, it) => S.doors.length ? Math.min(...S.doors.map(d => len(sub(d.c, [it.x, it.y])))) : 3000;

  function bedroom(S, o) {
    const w = o.wish.ngu?.[o.nth] || {}, kid = o.kind === 'ngucon' || /con_|em_be/.test(w.who || ''), mats = [w.bed || (kid ? 1200 : S.area >= 13 ? 1800 : S.area >= 9 ? 1600 : 1400), 1600, 1400, 1200, 1000].filter((v, i, l) => !i || v < l[0]);
    let bed = null;
    for (const m of mats) {
      const list = spots(S, m >= 1400 ? 'giuong' : 'giuongdon', {w: m + 100, d: 2100}, {need: 550});
      bed = best(list, c => {
        const a = gap(S, c.it, [-1, 0]), b = gap(S, c.it, [1, 0]), f = gap(S, c.it, [0, 1]), lo = Math.min(a, b), hi = Math.max(a, b);
        if (hi < 500) return null;
        return Math.min(lo, 600) * (m >= 1400 ? 1.2 : -.2) + (lo > 30 && lo < 350 ? -500 : 0) + Math.min(hi, 1800) * .5 + Math.min(f, 1600) * .4 + Math.min(doorDist(S, c.it), 3000) * .25 - (S.win.some(z => z.seg === c.s.seg) ? 500 : 0) - (S.doors.some(d => Math.abs(dot(sub(d.c, [c.it.x, c.it.y]), c.s.d)) < c.it.w / 2 && dot(d.dir, c.s.n) > .9) ? 700 : 0);
      }, o.pick);
      if (bed) break;
    }
    if (!bed) return;
    put(S, bed.it);
    // tủ áo: kín 1 đoạn tường, càng dài càng tốt
    let ao = null;
    for (const W of [2800, 2400, 2000, 1800, 1600, 1400, 1200, 1000, 800]) { ao = best(spots(S, 'ao', {w: W, d: 600}, {need: 600, noWin: true}), c => 1000 - c.corner * .8 - doorDist(S, c.it) * .1 - (c.wall === bed.wall ? 250 : 0)); if (ao) break; }
    if (ao) put(S, ao.it);
    if (!kid || w.items?.includes('ban_hoc') === false) for (const k of [-1, 1]) { const R = L.toW(bed.it), g = gap(S, bed.it, [k, 0]), tw = Math.min(500, Math.floor(g / 10) * 10); if (tw < 350) continue; const c = R([k * (bed.it.w / 2 + tw / 2), -bed.it.d / 2 + 200]), t = L.make('tab', {w: tw, d: 400, x: C.round(c[0], .5), y: C.round(c[1], .5), rot: bed.it.rot}); if (fits(S, t)) put(S, t); }
    const want = [];
    if (kid || w.items?.some(v => /ban_hoc|lam_viec/.test(v))) want.push(['lam', [1200, 1000, 900]]);
    if (w.items?.includes('trang_diem') || !w.items && !kid && S.area >= 11) want.push(['phan', [1000, 800]]);
    if (w.items?.includes('tv')) want.push(['tivi', [1600, 1200]]);
    for (const [t, ws] of want) for (const W of ws) { const c = best(spots(S, t, {w: W}, {need: 600}), c => (S.win.some(z => z.seg === c.s.seg) && t !== 'tivi' ? 400 : 0) - c.corner * .5 + (t === 'tivi' && Math.abs(c.it.rot - bed.it.rot) % 360 === 180 ? 3000 - Math.abs(dot(sub([c.it.x, c.it.y], [bed.it.x, bed.it.y]), c.s.d)) : 0)); if (c) { put(S, c.it); break; } }
  }
  function kitchen(S, o) {
    const r = S.room, n = C.segCount(r), cum = [0]; for (let i = 0; i < n; i++) cum.push(cum[i] + C.segLen(r, i));
    const P = cum[n], small = o.kind === 'khachbep', shape = o.wish.bep || '', full = {I: 3600, L: 4400, U: 6000}, eq = (o.wish.eq || ['lanh', 'chau', 'bep']).map(k => ({k, at: 0})), list = [];
    const push = (s, l, k) => { const it = L.make('bep', {run: {room: r.id, s: Math.round(((s % P) + P) % P), len: Math.round(l)}, w: Math.round(l), eq}), g = L.runGeom(S.floor, it); if (!g || g.tight || !g.legs.every(q => q.in1 - q.in0 > 250) || g.legs.some(q => C.segInfo(S.plan, r, q.seg).k === 'open')) return; if (!fits(S, it)) return; list.push({it, wall: k + ':' + g.legs.map(q => q.seg).join('-'), g, k}); };
    for (let i = 0; i < n; i++) {
      const a = cum[i], La = C.segLen(r, i), Lb = C.segLen(r, (i + 1) % n), Lc = C.segLen(r, (i + 2) % n);
      if (!shape || shape === 'I') for (const l of [3600, 3000, 2600, 2200, 1800]) if (l <= La + 1) for (const s of [a, a + La - l, a + (La - l) / 2]) push(s, l, 'I');
      if (!shape || shape === 'L') for (const p of [La, 2800, 2200, 1700]) for (const q of [Lb, 2800, 2200, 1700]) if (p <= La + 1 && q <= Lb + 1 && p >= 1500 && q >= 1300 && p + q <= 6200) push(a + La - p, p + q, 'L');
      if (shape === 'U') for (const p of [Math.min(La, 2400), 1700]) for (const q of [Math.min(Lc, 2400), 1700]) if (p <= La + 1 && q <= Lc + 1 && Lb >= 1900 && Lb < 4200) push(a + La - p, p + Lb + q, 'U');
    }
    const c = best(list, c => {
      const q = {...c.it, eq: L.autoEq(S.floor, c.it)}, lost = q.eq.filter((e, k, l) => { const p = L.eqPlace(c.g, e.at, L.EQ[e.k].slot); return !p || l.slice(0, k).some(z => { const v = L.eqPlace(c.g, z.at, L.EQ[z.k].slot); return v && Math.abs(v.at - p.at) < (L.EQ[e.k].slot + L.EQ[z.k].slot) / 2 - 5; }); }).length;
      const m = c.g.at, entry = S.doors.find(d => d.out), win = c.g.legs.some(l => S.win.some(w => w.seg === l.seg && w.b > l.u0 && w.a < l.u1)), want = small && S.area < 25 ? Math.min(full[c.k], 3800) : full[c.k];
      const fr = q.eq.find(e => e.k === 'lanh'), mid = fr && !L.fridgeEnds(c.g).some(e => Math.abs(e - fr.at) < 30);   // tủ lạnh lọt vào giữa: né
      return (mid ? -3000 : 0) + 2000 - Math.abs(c.it.run.len - want) * .5 - lost * 1500 + (win ? 350 : 0) + (c.k === 'L' ? 500 : 0) + (entry ? Math.min(len(sub(entry.c, m)), 6000) * .12 : 0) - (c.g.legs.length > {I: 1, L: 2, U: 3}[c.k] ? 200 : 0);
    }, small ? o.pick2 : o.pick);
    if (!c) return;
    c.it.eq = L.autoEq(S.floor, c.it); put(S, c.it);
    // chừa lối đứng nấu 900
    S.keep = c.g.legs.filter(l => l.in1 > l.in0).map(l => [l.at2w(l.in0, c.it.d), l.at2w(l.in1, c.it.d), l.at2w(l.in1, c.it.d + 850), l.at2w(l.in0, c.it.d + 850)]);
    if (o.wish.dao) { const l = c.g.legs.reduce((a, b) => b.in1 - b.in0 > a.in1 - a.in0 ? b : a), m = l.at2w((l.in0 + l.in1) / 2, c.it.d + 1000 + 400), it = L.make('dao', {w: Math.min(1800, Math.round((l.in1 - l.in0) / 100) * 100), d: 800, x: C.round(m[0], 10), y: C.round(m[1], 10), rot: l.rot}); if (it.w >= 1000 && fits(S, it)) put(S, it); }
    return c;
  }
  function dining(S, o, near) {
    const n = o.wish.nguoi || 4, tries = [...(n > 4 && S.area > 18 ? [['ban6', 1600, 800]] : []), ['ban4', 1200, 800], ['ban4', 1100, 700]], xs = S.room.pts.map(p => p[0]), ys = S.room.pts.map(p => p[1]);
    for (const [t, w, d] of tries) {
      const list = [];
      for (let x = Math.min(...xs) + 600; x < Math.max(...xs) - 500; x += 100) for (let y = Math.min(...ys) + 600; y < Math.max(...ys) - 500; y += 100) for (const rot of [0, 90]) { const it = L.make(t, {w, d, x, y, rot}), big = {...it, d: d + 1100, w: w + 200}; if (fits(S, big)) list.push({it, wall: 0}); }
      const c = best(list, c => -(near ? len(sub(near, [c.it.x, c.it.y])) : 0) - Math.min(0, 900 - doorDist(S, c.it)) * 0);
      if (c) { put(S, c.it); return; }
    }
  }
  function living(S, o) {
    const entry = S.doors.find(d => d.out);
    if (entry && o.wish.giay !== false) for (const W of [1600, 1200, 900]) { const c = best(spots(S, 'giay', {w: W}, {need: 600, noWin: true}), c => -len(sub(entry.c, [c.it.x, c.it.y]))); if (c && len(sub(entry.c, [c.it.x, c.it.y])) < 2600) { put(S, c.it); break; } }
    const big = o.wish.sofa === 'sofaL' || !o.wish.sofa && S.area >= 20, tries = [...(big ? [['sofaL', 2700], ['sofaL', 2400]] : []), ['sofa3', 2200], ['sofa3', 1800], ['sofa3', 1500]];
    for (const [k, [t, W]] of [...tries, ...tries].entries()) {   // lượt đầu chỉ nhận chỗ đặt được tivi đối diện
      const list = spots(S, t, {w: W}, {need: 450}).filter(c => gap(S, c.it, [0, 1]) >= 1600), scored = [];
      for (const c of list) {
        const g = gap(S, c.it, [0, 1]), R = L.toW(c.it), tvd = o.wish.tv === false ? 0 : 400, m = R([0, c.it.d / 2 + g - tvd / 2]), tv = o.wish.tv === false ? null : L.make('tivi', {w: Math.min(1800, W), d: 400, x: C.round(m[0], .5), y: C.round(m[1], .5), rot: (c.it.rot + 180) % 360}), before = S.placed; S.placed = [...before, c.it]; const ok = !tv || fits(S, tv); S.placed = before;
        scored.push({...c, tv: ok ? tv : null, g, ok});
      }
      const c = best(scored, c => k < tries.length && !c.ok ? null : (c.ok ? 1500 : 0) - Math.abs(c.g - 2600) * .4 + (S.win.some(w => w.seg === c.s.seg) ? 0 : 200) - c.corner * .05 + Math.min(doorDist(S, c.it), 2500) * .1, o.pick);
      if (!c) continue;
      put(S, c.it); if (c.tv) put(S, c.tv);
      const R = L.toW(c.it), bw = t === 'sofaL' ? 900 : 1100, m = R([t === 'sofaL' ? c.it.w / 2 - 900 : 0, (t === 'sofaL' ? -c.it.d / 2 + 900 : c.it.d / 2) + 350 + 300]), bt = L.make('bantra', {w: bw, d: 600, x: C.round(m[0], 5), y: C.round(m[1], 5), rot: c.it.rot});
      if (gap(S, c.it, [0, 1]) >= 1400 && fits(S, bt)) put(S, bt);
      if (o.wish.sach) { const k = best(spots(S, 'sach', {}, {need: 500, noWin: true}), c => -c.corner); if (k) put(S, k.it); }
      return;
    }
  }
  function wc(S, o) {
    const far = c => doorDist(S, c.it);
    const sen = (o.wish.bontam && best(spots(S, 'bontam', {}), c => far(c) - c.corner * 2)) || best([...spots(S, 'sen', {w: 900, d: 900}), ...spots(S, 'sen', {w: 800, d: 800})], c => far(c) - c.corner * 3 + c.it.w, o.pick);
    if (sen) put(S, sen.it);
    const xi = best(spots(S, 'xi', {}, {need: 450}), c => { const a = gap(S, c.it, [-1, 0]), b = gap(S, c.it, [1, 0]); return a < 180 || b < 180 ? null : far(c) * .3 - Math.abs(Math.min(a, b) - 250); });
    if (xi) put(S, xi.it);
    for (const W of [1000, 800, 600, 500]) { const c = best(spots(S, 'lavabo', {w: W, d: W < 700 ? 450 : 500}, {need: 550}), c => -far(c) * .3 - c.corner * .3); if (c) { put(S, c.it); break; } }
  }
  const simple = (S, t, ws, o, score = c => -c.corner) => { for (const w of ws) { const c = best(spots(S, t, {w}, {need: TYPES[t].need || 500, ...o}), score, o?.pick || 0); if (c) return put(S, c.it); } return null; };

  // Kê đồ 1 phòng. kept: đồ giữ nguyên; trả danh sách đồ mới
  function furnish(plan, floor, room, {kind = kindOf(room.name), wish = {}, pick = 0, nth = 0, kept = [], ac = true} = {}) {
    if (!room.closed) return [];
    const S = scene(plan, floor, room, kept), base = kept.length, o = {kind, wish, pick, pick2: Math.floor(pick / 2), nth};
    if (kind === 'ngu' || kind === 'ngucon') bedroom(S, o);
    else if (kind === 'khach') living(S, o);
    else if (kind === 'bep') { const c = kitchen(S, o); dining(S, o, c?.g.at || null); }
    else if (kind === 'khachbep') { const c = kitchen(S, o); living(S, o); dining(S, o, c?.g.at || null); }
    else if (kind === 'wc') wc(S, o);
    else if (kind === 'lam') { simple(S, 'lam', [1400, 1200, 1000], {need: 700, pick}, c => (S.win.some(w => w.seg === c.s.seg) ? 500 : 0) - c.corner * .2); simple(S, 'sach', [1800, 1200, 900], {need: 500, noWin: true}); }
    else if (kind === 'tho') simple(S, 'tho', [1530, 1270, 1070], {need: 900, noWin: true, pick}, c => doorDist(S, c.it) - Math.abs(c.u - c.s.L / 2));
    else if (kind === 'kho') simple(S, 'kho', [2400, 1800, 1200, 800], {need: 600, noWin: true, pick}, c => c.it.w - c.corner);
    else if (kind === 'giat') { simple(S, 'giat', [600], {need: 500, pick}); simple(S, 'kho', [1200, 800, 600], {need: 500, noWin: true}); }
    else if (kind === 'sanh' && S.doors.some(d => d.out) && wish.giay !== false) simple(S, 'giay', [1600, 1200, 900], {need: 600, noWin: true, pick}, c => -doorDist(S, c.it));
    if (ac && ['khach', 'khachbep', 'ngu', 'ngucon', 'lam'].includes(kind) ) aircon(S, wish.ac || 'dhl');
    return S.placed.slice(base);
  }
  // Dàn lạnh: không trên cửa sổ, không thổi thẳng đầu giường, ưu tiên tường ngoài (gần dàn nóng) và bên hông giường / sofa
  function aircon(S, t) {
    const hold = S.placed, bed = hold.find(i => /^giuong/.test(i.t)), sofa = hold.find(i => /^sofa/.test(i.t)), who = bed || sofa, keep = S.zones, keep2 = S.keep; S.placed = []; S.zones = []; S.keep = [];
    const list = spots(S, t, {name: 'Điều hoà ' + btu(S.area) + ' BTU', w: S.area > 20 && t === 'dhl' ? 1050 : TYPES[t].w}, {noWin: true}), head = bed && L.toW(bed)([0, -bed.d / 2 + 350]);
    S.placed = hold; S.zones = keep; S.keep = keep2;
    const c = best(list, c => { const n = c.s.n, out = !C.across(S.floor, S.room, c.s.seg, c.u, 600) && !entryWall(S.floor, S.room, c.s.seg); let v = (out ? 500 : 0) - Math.abs(c.u - c.s.L / 2) * .1; if (head) { const rel = sub(head, [c.it.x, c.it.y]); if (Math.abs(dot(rel, c.s.d)) < (c.it.w + bed.w) / 2) v -= 1500; } if (who && Math.abs(dot(n, sub(L.toW(who)([0, 1]), L.toW(who)([0, 0])))) < .3) v += 300; return v; });
    if (c) put(S, c.it);
  }
  // Tường có cửa vào nhà: phía ngoài là hành lang / mặt tiền, không treo dàn nóng
  const entryWall = (floor, r, seg) => (r.openings || []).some(o => o.type !== 'window' && o.seg === seg && !C.across(floor, r, seg, o.at + o.w / 2));
  // Dàn nóng cho cả tầng: ban công / lô gia trước, không có thì mặt ngoài tường gần dàn lạnh
  function outdoor(plan, floor, items, kinds = {}) {
    const lanh = items.filter(i => ['dhl', 'dhc', 'dho'].includes(i.t)), out = [], rooms = floor.rooms.filter(r => r.closed && (kinds[r.id] || kindOf(r.name)) === 'bancong');
    for (const it of lanh.slice(items.filter(i => i.t === 'dhn').length)) {
      let c = null;
      for (const r of rooms) { const S = scene(plan, floor, r, [...items, ...out]); c = best(spots(S, 'dhn', {}), c => -len(sub([c.it.x, c.it.y], [it.x, it.y]))); if (c) break; }
      if (!c) { const list = []; for (const s of L.walls(plan, floor)) for (let u = 500; u < s.L - 450; u += 100) { if (C.across(floor, s.room, s.seg, u, 1500) || (s.room.openings || []).some(o => o.seg === s.seg && o.at < u + 450 && o.at + o.w > u - 450)) continue; const p = add(add(s.a, mul(s.d, u)), mul(s.n, s.t + 160)), z = L.make('dhn', {x: C.round(p[0], .5), y: C.round(p[1], .5), rot: (Math.round(Math.atan2(-s.n[0], s.n[1]) * 1800 / Math.PI) / 10 + 360) % 360}), door = entryWall(floor, s.room, s.seg); if (!out.concat(items).some(b => b.t === 'dhn' && L.polysHit(L.shapes(b)[0], L.quad(z, 100)))) list.push({it: z, wall: 0, door}); } c = best(list, c => (c.door ? -20000 : 0) - len(sub([c.it.x, c.it.y], [it.x, it.y]))); }
      if (c) out.push({...c.it, auto: true});
    }
    return out;
  }
  // Cả tầng. only: id phòng cần kê; phòng khác giữ nguyên. Trả danh sách đồ mới của cả tầng
  function furnishFloor(plan, floor, items, {kinds = {}, wish = {}, pick = 0, only = null, ac = true, nguFrom = 0} = {}) {
    const rooms = floor.rooms.filter(r => r.closed && (!only || only.includes(r.id))), of = i => L.roomAt(floor, [L.prep(plan, floor, [i])[0]].map(q => [q.x, q.y])[0]);
    let keep = items.filter(i => { const r = of(i); return !(r && rooms.includes(r)) && !(i.t === 'dhn' && i.auto); });
    const ngu = floor.rooms.filter(r => /^ngu/.test(kinds[r.id] || kindOf(r.name))).sort((a, b) => (/master/i.test(b.name) - /master/i.test(a.name)));
    for (const r of rooms) keep = [...keep, ...furnish(plan, floor, r, {kind: kinds[r.id] || kindOf(r.name), wish, pick, nth: nguFrom + Math.max(0, ngu.indexOf(r)), kept: keep, ac})];
    return ac ? [...keep, ...outdoor(plan, floor, keep, kinds)] : keep;
  }
  return {KINDS, kindOf, wishFrom, btu, furnish, furnishFloor, outdoor};
});
