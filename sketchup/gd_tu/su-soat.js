/* GD Soát (plugin SketchUp): nhận diện tấm ván trong model SketchUp rồi soát theo luật GD HOME.
   Dùng lại GDCabinet.physics (tu-core.js) – sửa luật một chỗ, web và plugin cùng đổi.
   Vào: danh sách tấm do Ruby gửi {i, n, cab, t, sz:[3], w:{min:[x,y,z], max:[x,y,z]} (mm, trục SketchUp: z đứng), f (số mặt), ax (vuông trục), mat}.
   Ra: {warns: [{msg, ids}], unk: [ids], stats}. */
(function (root) {
  const C = root.GDCabinet;   // tu-core.js nạp trước (hộp thoại: thẻ script; test: gán globalThis.GDCabinet)
  const SHEET = [2440, 1220];
  const low = s => String(s || '').toLowerCase().normalize('NFC');
  // loại cấu kiện theo tên (tên Việt có / không dấu); không khớp thì là tấm thùng
  function kind(p) {
    if (p.k) return p.k;   // đã gán thẻ GD (loai.json)
    const s = low(p.n);
    if (/c[aá]nh|m[aặ]t\s*(nk|ng[aă]n k[eé]o)/.test(s)) return 'front';
    if (/^ch[aâ]n|len ch[aâ]n/.test(s)) return 'plinth';
    if (/tr[aá]n|tr[uư][oơ]ng|n[eẹ]p/.test(s)) return 'cap';
    return 'body';
  }
  // đá / gạch / kính ốp nhận theo tên + vật liệu (tấm ≤ 50 mm, không phải cánh / trán / chân); đá thật vào luật vật lí như đá web (k stone)
  const B = '(?:^|[\\s_\\-.(])', E = '(?=$|[\\s_\\-.)\\d])';
  const CLAD = [['da', new RegExp(B + '(?:đá|da)' + E + '|granite|marble|quartz|thạch anh|solid ?surface')], ['gach', /gạch|gach|tile|ceramic|porcelain/], ['kinh', /kính|kinh|glass|gương|mirror/]];
  function clad(p) {
    if (p.k ? p.k !== 'stone' : kind(p) !== 'body') return null;
    const s = low(p.n + ' ' + (p.mat || '')), c = CLAD.find(([, r]) => r.test(s));
    return c ? c[0] : p.k === 'stone' ? 'da' : null;
  }
  const isNK = p => p.loai ? p.loai === 'mat_nk' : /nk|ng[aă]n k[eé]o/.test(low(p.n));
  // trục SketchUp (x, y, z đứng) -> trục luật tủ (x dọc tường, y đứng, z sâu)
  const box = (p, k) => ({x: [p.w.min[0], p.w.max[0]], y: [p.w.min[2], p.w.max[2]], z: [p.w.min[1], p.w.max[1]], k, n: (p.n || 'Tấm') + ' #' + p.i});
  const ids = s => [...String(s).matchAll(/#(\d+)/g)].map(m => +m[1]);
  const clean = s => String(s).replace(/ #\d+/g, '');

  function check(panels) {
    const warns = [], unk = [], by = new Map(panels.map(p => [p.i, p]));
    const add = (msg, I) => warns.push({msg: clean(msg), ids: I});
    const ok = [], cl = {};
    for (let p of panels) {
      const c = p.t <= 50 && clad(p);
      if (c) { const s = p.sz.slice().sort((a, b) => b - a), o = cl[c] || (cl[c] = {n: 0, m2: 0, ids: []}); o.n++; o.m2 += s[0] * s[1] / 1e6; o.ids.push(p.i); if (c !== 'da') continue; p = {...p, k: 'stone', f: 6}; }   // đá khoét chậu / bo: soát theo hộp bao
      if (p.k === 'acc' || p.k === 'app') continue;   // bản lề, ray, tay nắm, thiết bị: không phải tấm ván
      if (!(p.f === 6 || p.k === 'front' && p.f <= 8) || !p.ax || !(p.t > 0.5)) { unk.push(p.i); continue; }   // cánh khe móc vát mép: 7–8 mặt, vẫn soát theo hộp bao   // không phải khối hộp vuông trục: chưa nhận diện
      ok.push(p);
    }
    const boxes = ok.map(p => box(p, kind(p)));
    for (const m of C.physics(boxes)) {
      const I = ids(m), x = /^Lấn ([\d.]+) mm/.exec(m);
      // hậu / đáy ngăn kéo mỏng (≤ 10) ngàm vào rãnh ≤ 10 mm: đúng cấu tạo, không phải lấn
      if (x && +x[1] <= 10 && I.some(i => (by.get(i) || {}).t <= 10)) continue;
      add(m, I);
    }
    for (const p of ok) {
      const s = p.sz.slice().sort((a, b) => b - a), k = kind(p), v = p.w.max[2] - p.w.min[2];
      const wdt = Math.max(p.w.max[0] - p.w.min[0], p.w.max[1] - p.w.min[1]);   // mặt cánh đứng: rộng = cạnh ngang lớn (cạnh kia là bề dày)
      if (p.t >= 5 && k !== 'stone' && (s[0] > SHEET[0] + 0.5 || s[1] > SHEET[1] + 0.5)) add('Vượt khổ ván 1220 × 2440: ' + (p.n || 'Tấm') + ' ' + s.map(Math.round).join(' × '), [p.i]);
      if (k === 'front' && p.t >= 15) {
        if (isNK(p)) { if (wdt > 900) add('Mặt ngăn kéo rộng > 900: ' + p.n + ' ' + Math.round(wdt), [p.i]); }
        else if (wdt > 650) add('Cánh mở rộng > 650: ' + p.n + ' ' + Math.round(wdt) + ' × ' + Math.round(v), [p.i]);
      }
    }
    const noMat = ok.filter(p => !p.mat).length, noName = ok.filter(p => !p.n).length, noLoai = ok.filter(p => !p.loai).length;
    return {warns, unk, stats: {total: panels.length, ok: ok.length, unk: unk.length, noMat, noName, noLoai,
      kinds: boxes.reduce((o, b) => (o[b.k] = (o[b.k] || 0) + 1, o), {}), clad: cl}};
  }
  // soát hở: nhìn vào từng khối tủ từ 6 phía (trước, sau, trái, phải, trên, dưới), có chỗ nào nhìn xuyên vào lòng tủ không bị tấm nào che.
  // Lưới cắt đúng theo mép hình chiếu các tấm (bắt được khe 20 khe móc thiếu nẹp chặn); vùng hở liền nhau gộp 1, bỏ khe < 4 mm (khe cánh 1,5–3).
  // Kệ để hở có chủ ý (đợt bo, ô hở) cũng hiện ra – để anh tự xác nhận.
  const SIDES = [['trước', 1, 0, 2], ['sau', 1, 0, 2], ['trái', 0, 1, 2], ['phải', 0, 1, 2], ['trên', 2, 0, 1], ['dưới', 2, 0, 1]];
  function gaps(panels, min = 4) {
    const out = [], all = panels.filter(p => p.w && p.k !== 'acc' && p.k !== 'app' && p.loai !== 'tay_nam' && p.loai !== 'ban_le' && !/^nk_/.test(p.loai || ''));   // thùng ngăn kéo hở trên là đúng
    // tủ = cụm tấm chạm nhau (1 group có thể chứa nhiều tủ)
    const P = all.map((_, i) => i), up = i => P[i] === i ? i : (P[i] = up(P[i])), touch = (p, q) => [0, 1, 2].every(a => p.w.min[a] <= q.w.max[a] + 3 && q.w.min[a] <= p.w.max[a] + 3);   // cánh lọt cách thùng 2 mm vẫn cùng tủ
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (all[i].cab === all[j].cab && touch(all[i], all[j])) P[up(i)] = up(j);
    const cl = new Map(); all.forEach((p, i) => { const r = up(i); if (!cl.has(r)) cl.set(r, []); cl.get(r).push(p); });
    for (const L of cl.values()) {
      const body = L.filter(p => kind(p) === 'body');
      if (L.length < 4 || body.length < 3) continue;
      // chỉ xét vùng của thùng (tấm thùng), bỏ hốc chân / phần cánh nhô trước thùng
      const lo = [0, 1, 2].map(a => Math.min(...body.map(p => p.w.min[a]))), hi = [0, 1, 2].map(a => Math.max(...body.map(p => p.w.max[a])));
      for (const [nm, , a, b] of SIDES) {
        if (nm === 'dưới' && lo[2] < 1) continue;   // tủ đứng sàn: mặt dưới tựa sàn
        if (nm === 'sau') continue;   // lưng tủ áp tường; hậu thiếu đã có luật khác
        const cut = ax => [...new Set([lo[ax], hi[ax], ...L.flatMap(p => [p.w.min[ax], p.w.max[ax]])].map(v => Math.round(v * 10) / 10))].filter(v => v >= lo[ax] && v <= hi[ax]).sort((x, y) => x - y);
        // tấm che phía nhìn: nằm trong 1/4 ngoài cùng của khối theo hướng nhìn (hậu / hồi phía xa không tính là che mặt này)
        const v = 3 - a - b, z4 = (hi[v] - lo[v]) / 4, near = ['trước', 'trái', 'dưới'].includes(nm) ? p => p.w.min[v] <= lo[v] + z4 : p => p.w.max[v] >= hi[v] - z4, fwd = ['trước', 'trái', 'dưới'].includes(nm), far = p => fwd ? p.w.min[v] >= hi[v] - z4 : p.w.max[v] <= lo[v] + z4;
        // ô được che nếu tấm đầu tiên tia nhìn gặp là tấm che thật: ở 1/4 phía nhìn, là cánh, hoặc không phải hậu / tấm phía xa (tủ góc chữ L: tay sau lõm vào)
        const cover = (ca, cb) => { const H = L.filter(p => p.w.min[a] <= ca && ca <= p.w.max[a] && p.w.min[b] <= cb && cb <= p.w.max[b]); if (!H.length) return false;
          const p = H.reduce((m, q) => (fwd ? q.w.min[v] < m.w.min[v] : q.w.max[v] > m.w.max[v]) ? q : m); return near(p) || p.k === 'front' || p.loai !== 'hau' && !far(p); };
        const A = cut(a), B = cut(b), open = [];
        for (let i = 0; i + 1 < A.length; i++) for (let j = 0; j + 1 < B.length; j++) {
          const ca = (A[i] + A[i + 1]) / 2, cb = (B[j] + B[j + 1]) / 2;
          if (!cover(ca, cb)) open.push([i, j]);
        }
        // gộp ô hở liền nhau (4 hướng) thành vùng
        const key = (i, j) => i + ',' + j, set = new Set(open.map(q => key(...q))), seen = new Set();
        for (const [i0, j0] of open) {
          if (seen.has(key(i0, j0))) continue;
          const st = [[i0, j0]], r = [Infinity, -Infinity, Infinity, -Infinity]; let fat = false; seen.add(key(i0, j0));
          while (st.length) { const [i, j] = st.pop(); fat = fat || Math.min(A[i + 1] - A[i], B[j + 1] - B[j]) >= min; r[0] = Math.min(r[0], A[i]); r[1] = Math.max(r[1], A[i + 1]); r[2] = Math.min(r[2], B[j]); r[3] = Math.max(r[3], B[j + 1]);
            for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + di, j + dj); if (set.has(k) && !seen.has(k)) { seen.add(k); st.push([i + di, j + dj]); } } }
          const w = r[1] - r[0], h = r[3] - r[2];
          if (Math.min(w, h) < min || !fat) continue;
          if (nm !== 'trước' && (a === 1 ? r[1] : r[3]) <= lo[1] + 20) continue;   // nhìn cạnh thấy khe móc / hốc trong lớp dày cánh: không phải hở vào thùng   // khe khít 2–3 mm quanh cánh lọt nối thành khung mảnh: không tính
          // chỉ tính khi nhìn qua chỗ hở thấy lòng tủ: có điểm trên tia mà 4 phía vuông góc đều có tấm bao (hốc chân, phần dưới cánh nhô… không tính)
          const ca = (r[0] + r[1]) / 2, cb = (r[2] + r[3]) / 2;
          const hit = (q, ax, sg) => L.some(p => { const o = [0, 1, 2].filter(k => k !== ax); return o.every(k => p.w.min[k] <= q[k] && q[k] <= p.w.max[k]) && (sg > 0 ? p.w.max[ax] > q[ax] : p.w.min[ax] < q[ax]); });
          const inside = [.1, .3, .5, .7, .9].some(t => { const q = []; q[a] = ca; q[b] = cb; q[v] = lo[v] + (hi[v] - lo[v]) * t; return [a, b].every(ax => hit(q, ax, 1) && hit(q, ax, -1)); });
          if (!inside) continue;
          const ids = L.filter(p => p.w.max[a] >= r[0] - 1 && p.w.min[a] <= r[1] + 1 && p.w.max[b] >= r[2] - 1 && p.w.min[b] <= r[3] + 1).map(p => p.i).slice(0, 8);
          out.push({msg: 'Hở mặt ' + nm + ': ' + Math.round(w) + ' × ' + Math.round(h) + ' (tại ' + 'xyz'[a] + ' ' + Math.round(r[0]) + ', ' + 'xyz'[b] + ' ' + Math.round(r[2]) + ')', ids});
        }
      }
    }
    return out;
  }
  const api = {check, kind, gaps, clad};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDSoat = api;
})(typeof window !== 'undefined' ? window : globalThis);
