/* Công năng tủ bếp: bộ module tủ dưới / tủ trên / tủ cao, chỉnh trực quan đồng thời mặt bằng + mặt đứng.
   Dùng trong Tool nhỏ (danh mục "Công năng tủ bếp") và trang khách /tu-bep (không cần đăng nhập).
   Phương án nằm gọn trong link (#p=...) nên gửi khách tự chỉnh, khách bấm Chốt là copy lại link + bảng công năng gửi về.
   Không lưu server: máy đang dùng nhớ bản nháp (localStorage), link là bản lưu chính thức. */
(function (root) {
  // Cao độ chuẩn (mm): chân 100, mặt đá 850, đáy tủ trên 1500, đỉnh tủ trên / tủ cao 2200, trần 2400
  const H = {chan: 100, da: 30, mat: 850, upB: 1500, top: 2200, ceil: 2400};
  const D = {lo: 600, up: 350};
  // g: lo tủ dưới · up tủ trên · tall tủ cao · gap khoảng trống. s: chữ ngắn trên mặt bằng. f: kiểu mặt cánh trên mặt đứng
  const TYPES = {
    chau: {g: 'lo', name: 'Tủ chậu rửa', s: 'Chậu', w: 800, f: 'c2', top: 'sink'},
    bep: {g: 'lo', name: 'Tủ bếp nấu', s: 'Bếp', w: 800, f: 'd2', top: 'hob'},
    nk: {g: 'lo', name: 'Tủ ngăn kéo', s: 'Ngăn kéo', w: 600, f: 'd3'},
    canh: {g: 'lo', name: 'Tủ cánh mở', s: 'Cánh', w: 800, f: 'c2'},
    gv: {g: 'lo', name: 'Kéo gia vị', s: 'Gia vị', w: 300, f: 'c1'},
    rac: {g: 'lo', name: 'Tủ thùng rác', s: 'Rác', w: 400, f: 'c1'},
    mrb: {g: 'lo', name: 'Máy rửa bát âm', s: 'MRB', w: 600, f: 'app'},
    lo: {g: 'lo', name: 'Lò nướng âm dưới', s: 'Lò', w: 600, f: 'oven'},
    goc: {g: 'lo', name: 'Tủ góc liên hoàn', s: 'Góc', w: 1000, f: 'c1'},
    tc: {g: 'up', name: 'Tủ trên cánh mở', s: 'Tủ trên', w: 800, f: 'c2'},
    say: {g: 'up', name: 'Giá bát / tủ sấy', s: 'Giá bát', w: 800, f: 'c2'},
    hut: {g: 'up', name: 'Hút mùi', s: 'Hút mùi', w: 800, f: 'hood'},
    nang: {g: 'up', name: 'Tủ cánh nâng', s: 'Cánh nâng', w: 800, f: 'd2'},
    ke: {g: 'up', name: 'Kệ hở', s: 'Kệ hở', w: 600, f: 'open'},
    tl: {g: 'tall', name: 'Tủ lạnh', s: 'Tủ lạnh', w: 900, f: 'fridge'},
    lc: {g: 'tall', name: 'Tủ lò nướng + vi sóng', s: 'Lò + VS', w: 600, f: 'ovens'},
    kho: {g: 'tall', name: 'Tủ đồ khô cánh kéo', s: 'Đồ khô', w: 450, f: 'tallc'},
    trong: {g: 'gap', name: 'Khoảng trống', s: 'Trống', w: 300, f: ''},
  };
  const GROUPS = [['lo', 'Tủ dưới'], ['up', 'Tủ trên'], ['tall', 'Tủ cao'], ['gap', 'Khác']];
  const ROW_OK = {lo: ['lo', 'tall', 'gap'], up: ['up', 'gap']};
  const ROW_NAME = {lo: 'Tủ dưới / tủ cao', up: 'Tủ trên'};
  const KEY = 'gd-tu-bep';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, Math.round(+v || 0)));
  const m = (t, w) => ({t, w: w || TYPES[t].w});

  const sample = () => ({shape: 'I', walls: [
    {len: 3200, lo: [m('tl'), m('chau'), m('nk'), m('bep')], up: [m('trong', 900), m('say'), m('tc', 600), m('hut')]},
    {len: 2400, lo: [m('kho'), m('canh'), m('nk', 500)], up: [m('trong', 450), m('tc'), m('tc', 600)]},
  ]});

  // Dữ liệu từ link/bộ nhớ: chỉ nhận loại tủ đã biết, số đo trong khoảng hợp lý (link ai cũng sửa được)
  function normalize(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const row = (list, r) => (Array.isArray(list) ? list : []).slice(0, 40)
      .filter(x => TYPES[x?.t] && ROW_OK[r].includes(TYPES[x.t].g)).map(x => ({t: x.t, w: clamp(x.w, 100, 3000)}));
    const walls = [0, 1].map(i => {
      const w = (Array.isArray(src.walls) && src.walls[i]) || {};
      return {len: clamp(w.len || (i ? 2400 : 3200), 600, 9000), lo: row(w.lo, 'lo'), up: row(w.up, 'up')};
    });
    return {shape: src.shape === 'L' ? 'L' : 'I', walls};
  }
  const pack = row => row.map(x => x.t + '.' + x.w).join(',');
  const unpack = s => String(s || '').split(',').filter(Boolean).map(x => { const [t, w] = x.split('.'); return {t, w: +w}; });
  function encode(st) {
    return btoa(JSON.stringify({s: st.shape, w: st.walls.map(w => [w.len, pack(w.lo), pack(w.up)])})).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decode(code) {
    try {
      const o = JSON.parse(atob(String(code).replace(/-/g, '+').replace(/_/g, '/')));
      return normalize({shape: o.s, walls: (o.w || []).map(w => ({len: w[0], lo: unpack(w[1]), up: unpack(w[2])}))});
    } catch { return null; }
  }

  const walls = st => st.shape === 'L' ? st.walls : st.walls.slice(0, 1);
  // Chữ L: tường 1 có góc ở đầu trái, tường 2 có góc ở đầu phải (nhìn từ trong bếp) – phần góc bị tủ tường 1 che
  const limit = (st, wi, r) => st.walls[wi].len - (st.shape === 'L' && wi === 1 ? D[r] : 0);
  const sum = row => row.reduce((a, x) => a + x.w, 0);
  function spans(row) { let x = 0; return row.map((it, i) => { const s = {...it, i, x}; x += it.w; return s; }); }

  function warnings(st) {
    const out = [];
    walls(st).forEach((w, wi) => {
      for (const r of ['lo', 'up']) { const over = sum(w[r]) - limit(st, wi, r); if (over > 0) out.push('Tường ' + (wi + 1) + ': ' + ROW_NAME[r].toLowerCase() + ' dài quá ' + over + ' mm'); }
      const talls = spans(w.lo).filter(s => TYPES[s.t].g === 'tall');
      spans(w.up).forEach(s => { if (TYPES[s.t].g === 'up' && talls.some(t => s.x < t.x + t.w && t.x < s.x + s.w)) out.push('Tường ' + (wi + 1) + ': ' + TYPES[s.t].name + ' chồng lên tủ cao'); });
      const hood = spans(w.up).find(s => s.t === 'hut'), hob = spans(w.lo).find(s => s.t === 'bep');
      if (hood && hob && Math.abs(hood.x + hood.w / 2 - hob.x - hob.w / 2) > 100) out.push('Tường ' + (wi + 1) + ': hút mùi chưa thẳng trên bếp nấu');
    });
    const all = walls(st).flatMap(w => w.lo.map(x => x.t));
    if (!all.includes('chau')) out.push('Chưa có tủ chậu rửa');
    if (!all.includes('bep')) out.push('Chưa có tủ bếp nấu');
    if (st.shape === 'L' && st.walls[0].lo[0]?.t !== 'goc') out.push('Chữ L: nên đặt Tủ góc liên hoàn ở đầu trái tường 1 (chỗ góc)');
    return out;
  }

  function summary(st) {
    const lines = ['PHƯƠNG ÁN CÔNG NĂNG TỦ BẾP – chữ ' + st.shape];
    walls(st).forEach((w, wi) => {
      lines.push('Tường ' + (wi + 1) + ' (dài ' + w.len + ' mm)');
      for (const r of ['lo', 'up']) lines.push('  ' + ROW_NAME[r] + ': ' + (w[r].map(x => TYPES[x.t].name + ' ' + x.w).join(' · ') || '—'));
    });
    const warn = warnings(st);
    if (warn.length) lines.push('Lưu ý: ' + warn.join('; '));
    return lines.join('\n');
  }

  // ---------- vẽ SVG (đơn vị mm) ----------
  const n = v => Math.round(v);
  function elevSvg(st, wi, sel) {
    const w = st.walls[wi], W = w.len, Y = y => H.ceil - y, o = [];
    const R = (x, y0, rw, h, cls) => '<rect x="' + n(x) + '" y="' + n(Y(y0 + h)) + '" width="' + n(Math.max(0, rw)) + '" height="' + n(Math.max(0, h)) + '" class="' + cls + '"/>';
    const Ln = (x1, y1, x2, y2, cls) => '<line x1="' + n(x1) + '" y1="' + n(Y(y1)) + '" x2="' + n(x2) + '" y2="' + n(Y(y2)) + '" class="' + cls + '"/>';
    const T = (x, y, s, size, cls) => '<text x="' + n(x) + '" y="' + n(Y(y)) + '" class="' + (cls || 'kb-t') + '"' + (size ? ' style="font-size:' + n(size) + 'px"' : '') + '>' + s + '</text>';
    function front(f, x, mw, y0, y1, up) {
      const g = 16, a = [];
      const door = (dx, dw, b0, b1, side) => {
        a.push(R(dx + g / 2, b0 + g / 2, dw - g, b1 - b0 - g, 'kb-door'));
        const hx = side === 'l' ? dx + 60 : dx + dw - 60, hy = up ? b0 + 60 : b1 - b0 > 1000 ? b0 + 700 : b1 - 200;
        a.push(Ln(hx, hy, hx, hy + 130, 'kb-handle'));
      };
      const drawers = (k, b0, b1) => { const hh = (b1 - b0) / k; for (let i = 0; i < k; i++) { const d0 = b0 + i * hh; a.push(R(x + g / 2, d0 + g / 2, mw - g, hh - g, 'kb-door'), Ln(x + mw / 2 - 90, up ? d0 + 60 : d0 + hh - 60, x + mw / 2 + 90, up ? d0 + 60 : d0 + hh - 60, 'kb-handle')); } };
      const app = (b0, b1, glass) => { a.push(R(x + 30, b0 + 10, mw - 60, b1 - b0 - 20, 'kb-app')); if (glass) a.push(R(x + 90, b0 + 80, mw - 180, b1 - b0 - 200, 'kb-glass')); };
      if (f === 'c1') door(x, mw, y0, y1, 'r');
      else if (f === 'c2') { door(x, mw / 2, y0, y1, 'r'); door(x + mw / 2, mw / 2, y0, y1, 'l'); }
      else if (f === 'd2') drawers(2, y0, y1);
      else if (f === 'd3') drawers(3, y0, y1);
      else if (f === 'app') app(y0, y1);
      else if (f === 'oven') { drawers(1, y0, y0 + 150); app(y0 + 150, y1, true); }
      else if (f === 'hood') { const cw = Math.max(240, mw / 3); a.push('<polygon class="kb-app" points="' + [[x + 30, y0], [x + mw - 30, y0], [x + mw / 2 + cw / 2, y0 + 220], [x + mw / 2 - cw / 2, y0 + 220]].map(([px, py]) => n(px) + ',' + n(Y(py))).join(' ') + '"/>', R(x + mw / 2 - cw / 2, y0 + 220, cw, y1 - y0 - 220, 'kb-app')); }
      else if (f === 'open') a.push(Ln(x, y0 + (y1 - y0) / 3, x + mw, y0 + (y1 - y0) / 3, 'kb-shelf'), Ln(x, y0 + (y1 - y0) * 2 / 3, x + mw, y0 + (y1 - y0) * 2 / 3, 'kb-shelf'));
      else if (f === 'fridge') { if (mw >= 800) { door(x, mw / 2, y0, y1, 'r'); door(x + mw / 2, mw / 2, y0, y1, 'l'); } else { door(x, mw, y0, y0 + 700, 'r'); door(x, mw, y0 + 700, y1, 'r'); } }
      else if (f === 'ovens') { drawers(2, y0, y0 + 700); app(y0 + 700, y0 + 1300, true); app(y0 + 1300, y0 + 1700, true); door(x, mw, y0 + 1700, y1, 'r'); }
      else if (f === 'tallc') { door(x, mw, y0, y0 + 1300, 'r'); door(x, mw, y0 + 1300, y1, 'r'); }
      return a.join('');
    }
    o.push('<rect x="0" y="0" width="' + W + '" height="' + H.ceil + '" class="kb-wall"/>');
    if (st.shape === 'L' && wi === 1) o.push(R(W - D.lo, 0, D.lo, H.mat, 'kb-blind'), R(W - D.up, H.upB, D.up, H.top - H.upB, 'kb-blind'), T(W - D.lo / 2, H.mat / 2, 'Góc', 70, 'kb-dim'));
    for (const r of ['lo', 'up']) {
      const lim = limit(st, wi, r);
      spans(w[r]).forEach(s => {
        const t = TYPES[s.t], up = r === 'up';
        const [y0, y1] = t.g === 'tall' ? [H.chan, H.top] : up ? [H.upB, H.top] : t.g === 'gap' ? [0, H.mat] : [H.chan, H.mat - H.da];
        const on = sel && sel.wi === wi && sel.row === r && sel.i === s.i, over = s.x + s.w > lim;
        o.push('<g class="kb-m kb-g-' + t.g + (on ? ' is-sel' : '') + (over ? ' is-over' : '') + '" data-m data-wall="' + wi + '" data-row="' + r + '" data-i="' + s.i + '"><title>' + t.name + ' ' + s.w + '</title>');
        if (t.g !== 'gap' && !up) o.push(R(s.x + 20, 0, s.w - 40, H.chan, 'kb-plinth'));
        if (t.g === 'lo') o.push(R(s.x, H.mat - H.da, s.w, H.da, 'kb-top'));
        o.push(R(s.x, y0, s.w, y1 - y0, 'kb-box'), front(t.f, s.x, s.w, y0, y1, up));
        if (t.g !== 'gap' || !up) o.push(T(s.x + s.w / 2, up ? y0 - 90 : t.g === 'tall' ? H.top - 160 : H.mat + 90, t.s, Math.min(80, s.w / 4)));
        o.push(T(s.x + s.w / 2, up ? H.top + 160 : -160, s.w, Math.min(70, s.w / 4), 'kb-dim'));
        o.push('</g>');
      });
    }
    o.push(Ln(-100, 0, W + 100, 0, 'kb-floor'));
    return '<svg viewBox="-150 -150 ' + (W + 300) + ' ' + (H.ceil + 450) + '" role="img" aria-label="Mặt đứng tường ' + (wi + 1) + '">' + o.join('') + '</svg>';
  }

  function planSvg(st, sel) {
    const L = st.shape === 'L', W1 = st.walls[0].len, W2 = st.walls[1].len, o = [];
    // toạ độ module (dọc tường u, sâu v) -> mặt bằng: tường 1 nằm ngang phía trên, tường 2 dọc bên trái (góc ở trên-trái)
    const P = (wi, ex, u, v) => wi === 0 ? [ex + u, v] : [v, W2 - ex - u];
    const box = (wi, ex, w, v0, v1, cls, extra) => { const [ax, ay] = P(wi, ex, 0, v0), [bx, by] = P(wi, ex, w, v1);
      return '<rect x="' + n(Math.min(ax, bx)) + '" y="' + n(Math.min(ay, by)) + '" width="' + n(Math.abs(bx - ax)) + '" height="' + n(Math.abs(by - ay)) + '" class="' + cls + '"' + (extra || '') + '/>'; };
    o.push('<rect x="-150" y="-150" width="' + (W1 + 150) + '" height="150" class="kb-wallp"/>');
    if (L) o.push('<rect x="-150" y="-150" width="150" height="' + (W2 + 150) + '" class="kb-wallp"/>');
    o.push('<text x="' + n(W1 / 2) + '" y="-200" class="kb-dim">Tường 1 · ' + W1 + '</text>');
    if (L) o.push('<text x="-200" y="' + n(W2 / 2) + '" class="kb-dim" transform="rotate(-90 -200 ' + n(W2 / 2) + ')">Tường 2 · ' + W2 + '</text>');
    walls(st).forEach((w, wi) => {
      spans(w.lo).forEach(s => {
        const t = TYPES[s.t], on = sel && sel.wi === wi && sel.row === 'lo' && sel.i === s.i, over = s.x + s.w > limit(st, wi, 'lo');
        o.push('<g class="kb-m kb-g-' + t.g + (on ? ' is-sel' : '') + (over ? ' is-over' : '') + '" data-m data-wall="' + wi + '" data-row="lo" data-i="' + s.i + '"><title>' + t.name + ' ' + s.w + '</title>');
        o.push(box(wi, s.x, s.w, 0, D.lo, 'kb-box'));
        if (t.top === 'sink') o.push(box(wi, s.x + 100, Math.max(100, s.w - 200), 110, 500, 'kb-sink'));
        if (t.top === 'hob') for (const [u, v] of [[.3, 170], [.7, 170], [.3, 430], [.7, 430]]) { const [cx, cy] = P(wi, s.x, s.w * u, v); o.push('<circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="' + n(Math.min(90, s.w / 8)) + '" class="kb-burner"/>'); }
        const [tx, ty] = P(wi, s.x, s.w / 2, t.top ? 300 : 300);
        o.push('<text x="' + n(tx) + '" y="' + n(ty) + '" class="kb-t" style="font-size:' + n(Math.min(90, s.w / 4)) + 'px">' + t.s + '</text></g>');
      });
      spans(w.up).forEach(s => { if (TYPES[s.t].g !== 'gap') o.push(box(wi, s.x, s.w, 0, D.up, 'kb-up-plan')); });
    });
    const vh = (L ? W2 : D.lo) + 450;
    return '<svg viewBox="-350 -350 ' + (W1 + 500) + ' ' + vh + '" role="img" aria-label="Mặt bằng tủ bếp">' + o.join('') + '</svg>';
  }

  // ---------- giao diện ----------
  function mount(rootEl, opts = {}) {
    const client = opts.mode === 'client', esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
    let toast = opts.toast;
    const fromHash = () => { const mt = /[#&]p=([\w-]+)/.exec(location.hash); return mt ? decode(mt[1]) : null; };
    const load = () => { try { const raw = localStorage.getItem(KEY); return raw ? normalize(JSON.parse(raw)) : null; } catch { return null; } };
    let st = (client && fromHash()) || load() || sample(), sel = null, cur = 0;
    rootEl.classList.add('kb');
    rootEl.innerHTML = '<div class="kb-bar">' +
      '<div class="kb-seg" role="group" aria-label="Dạng bếp"><button type="button" data-shape="I">Bếp chữ I</button><button type="button" data-shape="L">Bếp chữ L</button></div>' +
      '<label>Tường 1 <input type="number" data-len="0" step="50" min="600" max="9000"> mm</label>' +
      '<label class="kb-len2">Tường 2 <input type="number" data-len="1" step="50" min="600" max="9000"> mm</label>' +
      '<span class="kb-fill"></span>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="reset" title="Bỏ phương án đang làm, về mẫu gợi ý">↺ Mẫu gợi ý</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="print">In / PDF</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-act="share">' + (client ? '✓ Chốt &amp; gửi lại GD HOME' : '🔗 Copy link gửi khách') + '</button></div>' +
      '<p class="kb-hint">Bấm module bên trái để thêm vào tường đang chọn · bấm tủ trên mặt bằng hoặc mặt đứng để chọn rồi đổi loại, đổi rộng, dời ◀ ▶ · số đo mm' +
      (client ? '' : ' · link gửi khách giữ nguyên phương án, khách chỉnh xong bấm Chốt sẽ gửi lại link mới') + '</p>' +
      '<div class="kb-body"><aside class="kb-pal" aria-label="Module tủ bếp"></aside><div class="kb-views">' +
      '<div class="kb-insp"></div><ul class="kb-warn"></ul>' +
      '<section class="kb-card"><h3>Mặt bằng</h3><div class="kb-plan"></div></section><div class="kb-elevs"></div>' +
      '<section class="kb-card"><h3>Bảng công năng</h3><div class="kb-sum"></div></section></div></div>';
    const q = s => rootEl.querySelector(s);

    function render() {
      const L = st.shape === 'L';
      if (!L) cur = 0;
      if (sel && (!walls(st)[sel.wi] || !st.walls[sel.wi][sel.row][sel.i])) sel = null;
      rootEl.querySelectorAll('[data-shape]').forEach(b => b.classList.toggle('is-on', b.dataset.shape === st.shape));
      rootEl.querySelectorAll('[data-len]').forEach(i => { i.value = st.walls[i.dataset.len].len; });
      q('.kb-len2').hidden = !L;
      q('.kb-pal').innerHTML = (L ? '<div class="kb-seg kb-cur" role="group" aria-label="Thêm vào tường">' + [0, 1].map(i => '<button type="button" data-cur="' + i + '"' + (cur === i ? ' class="is-on"' : '') + '>Tường ' + (i + 1) + '</button>').join('') + '</div>' : '') +
        GROUPS.map(([g, label]) => '<h4>' + label + '</h4><div class="kb-pal-list">' + Object.entries(TYPES).filter(([, t]) => t.g === g)
          .map(([k, t]) => '<button type="button" data-add="' + k + '" title="Thêm ' + t.name + ' vào tường ' + (cur + 1) + '">' + t.name + '<small>' + t.w + '</small></button>').join('') + '</div>').join('');
      if (sel) {
        const it = st.walls[sel.wi][sel.row][sel.i];
        q('.kb-insp').innerHTML = '<b>Tường ' + (sel.wi + 1) + ' · ' + ROW_NAME[sel.row] + ' #' + (sel.i + 1) + '</b>' +
          '<select data-type aria-label="Loại tủ">' + Object.entries(TYPES).filter(([, t]) => ROW_OK[sel.row].includes(t.g)).map(([k, t]) => '<option value="' + k + '"' + (k === it.t ? ' selected' : '') + '>' + t.name + '</option>').join('') + '</select>' +
          '<label>Rộng <input type="number" data-w step="50" min="100" max="3000" value="' + it.w + '"> mm</label>' +
          '<button type="button" class="btn btn-outline btn-sm" data-move="-1" title="Dời sang trái">◀</button><button type="button" class="btn btn-outline btn-sm" data-move="1" title="Dời sang phải">▶</button>' +
          '<button type="button" class="btn btn-outline btn-sm" data-dup>⧉ Nhân đôi</button><button type="button" class="btn btn-outline btn-sm" data-del>✕ Xoá</button>';
      } else q('.kb-insp').innerHTML = '<span class="kb-muted">Chưa chọn tủ – bấm vào một tủ trên hình để sửa.</span>';
      q('.kb-warn').innerHTML = warnings(st).map(x => '<li>' + esc(x) + '</li>').join('');
      q('.kb-plan').innerHTML = planSvg(st, sel);
      q('.kb-elevs').innerHTML = walls(st).map((w, wi) => {
        const info = ['lo', 'up'].map(r => { const left = limit(st, wi, r) - sum(w[r]); return (r === 'lo' ? 'dưới ' : 'trên ') + sum(w[r]) + '/' + limit(st, wi, r) + (left > 0 ? ' (trống ' + left + ')' : left < 0 ? ' (thừa ' + -left + ')' : ''); }).join(' · ');
        return '<section class="kb-card' + (L && cur === wi ? ' is-cur' : '') + '" data-wall-card="' + wi + '"><h3>Mặt đứng tường ' + (wi + 1) + '<small>' + info + '</small></h3>' + elevSvg(st, wi, sel) + '</section>';
      }).join('');
      let k = 0;
      q('.kb-sum').innerHTML = '<table class="kb-table"><thead><tr><th>#</th><th>Tường</th><th>Khu</th><th>Module</th><th>Rộng (mm)</th></tr></thead><tbody>' +
        walls(st).flatMap((w, wi) => ['lo', 'up'].flatMap(r => w[r].filter(x => x.t !== 'trong').map(x => '<tr><td>' + (++k) + '</td><td>' + (wi + 1) + '</td><td>' + ROW_NAME[r] + '</td><td>' + TYPES[x.t].name + '</td><td>' + x.w + '</td></tr>'))).join('') + '</tbody></table>';
    }
    function commit() {
      try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* bộ nhớ trình duyệt bị chặn: vẫn còn link */ }
      if (client) history.replaceState(null, '', '#p=' + encode(st));
      render();
    }
    const say = msg => {
      if (toast) return toast(msg);
      const el = document.getElementById('kb-toast');
      if (!el) return;
      el.textContent = msg; el.classList.add('is-on'); clearTimeout(say.t); say.t = setTimeout(() => el.classList.remove('is-on'), 3500);
    };
    function add(t) {
      const g = TYPES[t].g, row = g === 'up' ? 'up' : g === 'gap' && sel?.wi === cur ? sel.row : 'lo', list = st.walls[cur][row];
      const at = sel && sel.wi === cur && sel.row === row ? sel.i + 1 : list.length;
      list.splice(at, 0, m(t));
      sel = {wi: cur, row, i: at};
      commit();
    }
    async function share() {
      const link = location.origin + '/tu-bep#p=' + encode(st), text = client ? summary(st) + '\nLink phương án: ' + link : link;
      try { await navigator.clipboard.writeText(text); say(client ? 'Đã copy phương án – dán gửi lại GD HOME qua Zalo / tin nhắn.' : 'Đã copy link – gửi khách để khách tự chỉnh và chốt.'); }
      catch { window.prompt('Copy nội dung này:', text); }
    }

    rootEl.addEventListener('click', e => {
      const t = e.target, b = t.closest('button');
      if (b?.dataset.shape) { st.shape = b.dataset.shape; return commit(); }
      if (b?.dataset.cur) { cur = +b.dataset.cur; return render(); }
      if (b?.dataset.add) return add(b.dataset.add);
      if (b?.dataset.act === 'reset') { st = sample(); sel = null; return commit(); }
      if (b?.dataset.act === 'print') return window.print();
      if (b?.dataset.act === 'share') return share();
      if (sel && b?.dataset.move) { const list = st.walls[sel.wi][sel.row], j = sel.i + +b.dataset.move; if (j < 0 || j >= list.length) return; [list[sel.i], list[j]] = [list[j], list[sel.i]]; sel.i = j; return commit(); }
      if (sel && b?.hasAttribute('data-dup')) { const list = st.walls[sel.wi][sel.row]; list.splice(sel.i + 1, 0, {...list[sel.i]}); sel.i++; return commit(); }
      if (sel && b?.hasAttribute('data-del')) { st.walls[sel.wi][sel.row].splice(sel.i, 1); sel = null; return commit(); }
      const g = t.closest('[data-m]');
      if (g) { sel = {wi: +g.dataset.wall, row: g.dataset.row, i: +g.dataset.i}; cur = sel.wi; return render(); }
      const card = t.closest('[data-wall-card]');
      if (card && cur !== +card.dataset.wallCard) { cur = +card.dataset.wallCard; render(); }
    });
    rootEl.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.len) { st.walls[t.dataset.len].len = clamp(t.value, 600, 9000); return commit(); }
      if (sel && t.hasAttribute('data-type')) { st.walls[sel.wi][sel.row][sel.i].t = t.value; return commit(); }
      if (sel && t.hasAttribute('data-w')) { st.walls[sel.wi][sel.row][sel.i].w = clamp(t.value, 100, 3000); return commit(); }
    });
    render();
    return {get state() { return st; }};
  }

  const api = {TYPES, H, D, sample, normalize, encode, decode, warnings, summary, limit, mount};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.GDKitchen = api;
    // trang khách /tu-bep tự gắn khi tải xong
    document.addEventListener('DOMContentLoaded', () => { const el = document.getElementById('kb-root'); if (el) mount(el, {mode: 'client'}); });
  }
})(typeof window !== 'undefined' ? window : globalThis);
