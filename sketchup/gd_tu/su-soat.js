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
  const isNK = p => p.loai ? p.loai === 'mat_nk' : /nk|ng[aă]n k[eé]o/.test(low(p.n));
  // trục SketchUp (x, y, z đứng) -> trục luật tủ (x dọc tường, y đứng, z sâu)
  const box = (p, k) => ({x: [p.w.min[0], p.w.max[0]], y: [p.w.min[2], p.w.max[2]], z: [p.w.min[1], p.w.max[1]], k, n: (p.n || 'Tấm') + ' #' + p.i});
  const ids = s => [...String(s).matchAll(/#(\d+)/g)].map(m => +m[1]);
  const clean = s => String(s).replace(/ #\d+/g, '');

  function check(panels) {
    const warns = [], unk = [], by = new Map(panels.map(p => [p.i, p]));
    const add = (msg, I) => warns.push({msg: clean(msg), ids: I});
    const ok = [];
    for (const p of panels) {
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
      if (p.t >= 5 && (s[0] > SHEET[0] + 0.5 || s[1] > SHEET[1] + 0.5)) add('Vượt khổ ván 1220 × 2440: ' + (p.n || 'Tấm') + ' ' + s.map(Math.round).join(' × '), [p.i]);
      if (k === 'front' && p.t >= 15) {
        if (isNK(p)) { if (wdt > 900) add('Mặt ngăn kéo rộng > 900: ' + p.n + ' ' + Math.round(wdt), [p.i]); }
        else if (wdt > 650) add('Cánh mở rộng > 650: ' + p.n + ' ' + Math.round(wdt) + ' × ' + Math.round(v), [p.i]);
      }
    }
    const noMat = ok.filter(p => !p.mat).length, noName = ok.filter(p => !p.n).length, noLoai = ok.filter(p => !p.loai).length;
    return {warns, unk, stats: {total: panels.length, ok: ok.length, unk: unk.length, noMat, noName, noLoai,
      kinds: boxes.reduce((o, b) => (o[b.k] = (o[b.k] || 0) + 1, o), {})}};
  }
  const api = {check, kind};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDSoat = api;
})(typeof window !== 'undefined' ? window : globalThis);
