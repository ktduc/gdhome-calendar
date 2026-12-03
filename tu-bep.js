/* Công năng tủ bếp: bộ module tủ dưới / tủ trên / tủ cao, chỉnh trực quan đồng thời mặt bằng + mặt đứng.
   Dùng trong Tool nhỏ (danh mục "Công năng tủ bếp") và trang khách /tu-bep (không cần đăng nhập).
   Phương án nằm gọn trong link (#p=...) nên gửi khách tự chỉnh, khách bấm Chốt là copy lại link + bảng công năng gửi về.
   Không lưu server: máy đang dùng nhớ bản nháp (localStorage), link là bản lưu chính thức.
   3 bản vẽ chung 1 SVG cùng tỉ lệ: mặt bằng dưới, mặt đứng tường 1 phía trên gióng thẳng, mặt đứng tường 2 trải ra bên trái (gióng bẻ góc 45°). */
(function (root) {
  // Cao độ chuẩn GD HOME (mm): chân 100, đá dày 40, mặt bếp 850 (có máy rửa bát âm: 860 tháo nắp / 890 giữ nắp),
  // hở giữa bếp dưới và tủ trên luôn 600, trương 40 trên đỉnh tủ trên / tủ cao đến trần (trần nhập được, mặc định 2700)
  // Tủ trên 2 hàng cánh: hàng dưới ≥ 650 (vừa giá bát), hàng kho phía trên 400–600. Cánh ≤ 450 thì 1 cánh, không cánh nào < 200.
  // Tủ lạnh: 2 hồi gỗ 18 hai bên, khe 45 mỗi bên (40-50), hộc cao hơn tủ lạnh 60, đợt 18 rồi tủ kho phía trên
  const H = {chan: 100, da: 40, mat: 850, hop: 600, cap: 40, ceil: 2700, fridge: 1800, fdepth: 650, panel: 18, fgap: 45, fair: 60, upLow: 650, door: 450, corner: 600, nep: 50};
  const D = {lo: 600, up: 350};
  const FPAD = 2 * (H.panel + H.fgap);   // rộng thùng tủ lạnh = rộng tủ lạnh + FPAD
  const BIG = [600, 700, 800, 900], SMALL = [250, 300, 350, 400, 450];   // khoang lớn / khoang nhỏ
  // g: lo tủ dưới · up tủ trên · tall tủ cao · gap khoảng trống. s: chữ ngắn trên hình. ws: các rộng hay dùng (mm)
  // f: mặt cánh – c cánh mở (tự chia số cánh theo rộng), d2/d3 ngăn kéo, p1 giá kéo, lift cánh nâng, lift2 cánh nâng 2 tầng
  const TYPES = {
    chau: {g: 'lo', name: 'Tủ chậu rửa', s: 'Chậu', w: 850, ws: [600, 700, 800, 850, 900], f: 'c', top: 'sink'},
    bep: {g: 'lo', name: 'Tủ bếp nấu', s: 'Bếp', w: 800, ws: BIG, f: 'd2', top: 'hob'},
    xoong: {g: 'lo', name: 'Giá xoong nồi', s: 'Xoong nồi', w: 800, ws: BIG, f: 'd2'},
    nk: {g: 'lo', name: 'Tủ ngăn kéo', s: 'Ngăn kéo', w: 600, ws: [400, 450, ...BIG], f: 'd3'},
    canh: {g: 'lo', name: 'Tủ cánh mở', s: 'Cánh', w: 800, ws: [400, 450, ...BIG], f: 'c'},
    gv: {g: 'lo', name: 'Giá gia vị', s: 'Gia vị', w: 300, ws: SMALL, f: 'p1'},
    dao: {g: 'lo', name: 'Giá dao thớt', s: 'Dao thớt', w: 300, ws: SMALL, f: 'p1'},
    dn: {g: 'lo', name: 'Giá đa năng', s: 'Đa năng', w: 400, ws: SMALL, f: 'p1'},
    gao: {g: 'lo', name: 'Thùng gạo', s: 'Gạo', w: 300, ws: SMALL, f: 'p1'},
    rac: {g: 'lo', name: 'Thùng rác', s: 'Rác', w: 400, ws: SMALL, f: 'p1'},
    mrb: {g: 'lo', name: 'Máy rửa bát âm (tháo nắp)', s: 'MRB', w: 600, ws: [450, 600], f: 'app', mat: 860},
    mrbn: {g: 'lo', name: 'Máy rửa bát âm (giữ nắp)', s: 'MRB', w: 600, ws: [450, 600], f: 'app', mat: 890},
    lo: {g: 'lo', name: 'Lò nướng âm dưới', s: 'Lò', w: 600, ws: [600], f: 'oven'},
    // tủ góc liên hoàn ≥ 1050: 600 khuất sau tủ tường kia, phần cánh > 450
    goc: {g: 'lo', name: 'Tủ góc liên hoàn cánh mở', s: 'Góc', w: 1050, ws: [1050, 1100, 1150, 1200], f: 'c', corner: true},
    gock: {g: 'lo', name: 'Tủ góc liên hoàn cánh kéo', s: 'Góc kéo', w: 1050, ws: [1050, 1100, 1150, 1200], f: 'd2', corner: true},
    // tủ trên góc chữ L: 350 khuất sau tủ trên tường 2 + nẹp 50, cánh phần còn lại (thường bằng tủ góc dưới)
    tcg: {g: 'up', name: 'Tủ trên góc', s: 'Tủ trên góc', w: 1050, ws: [700, 750, 800, 850, 900, 950, 1000, 1050, 1100, 1150, 1200], f: 'c', corner: true},
    tc: {g: 'up', name: 'Tủ trên cánh mở', s: 'Tủ trên', w: 800, ws: [300, 350, 400, 450, ...BIG], f: 'c'},
    // axis: giữ rộng, gióng cùng tâm với tủ dưới (giá bát 800 cố định theo phụ kiện; hút mùi 800 ít mã nên hay dùng 700 / 900)
    say: {g: 'up', name: 'Giá bát cố định (cánh mở)', s: 'Giá bát', w: 800, ws: [800], f: 'c', axis: true},
    sayn: {g: 'up', name: 'Giá bát nâng hạ (cánh ngang nâng 2 tầng)', s: 'Giá bát nâng', w: 800, ws: [800], f: 'lift2', axis: true},
    hut: {g: 'up', name: 'Hút mùi', s: 'Hút mùi', w: 700, ws: [600, 700, 800, 900], f: 'hood', axis: true},
    nang: {g: 'up', name: 'Tủ cánh nâng', s: 'Cánh nâng', w: 800, ws: BIG, f: 'lift'},
    ke: {g: 'up', name: 'Kệ hở', s: 'Kệ hở', w: 600, ws: [300, 400, 600, 800], f: 'open'},
    tl: {g: 'tall', name: 'Tủ lạnh (kho trên)', s: 'Tủ lạnh', w: 750 + FPAD, ws: [600, 700, 750, 800, 900, 1000].map(v => v + FPAD), f: 'fridge'},
    lc: {g: 'tall', name: 'Tủ lò nướng + vi sóng', s: 'Lò + VS', w: 600, ws: [600], f: 'ovens'},
    kho: {g: 'tall', name: 'Tủ đồ khô cánh kéo', s: 'Đồ khô', w: 450, ws: [300, 400, 450, 600], f: 'tallc'},
    trong: {g: 'gap', name: 'Khoảng trống', s: 'Trống', w: 300, ws: [100, 150, 200, 300, 500], f: ''},
  };
  const GROUPS = [['lo', 'Tủ dưới'], ['up', 'Tủ trên'], ['tall', 'Tủ cao'], ['gap', 'Khác']];
  const ROW_OK = {lo: ['lo', 'tall', 'gap'], up: ['up', 'gap']};
  const OPTS = [['khe', 'Núm / tay nắm', 'Khe móc'], ['lot', 'Phủ hồi', 'Lọt hồi'], ['pano', 'Cánh phẳng', 'Huỳnh pano']];
  const ROW_NAME = {lo: 'Tủ dưới / tủ cao', up: 'Tủ trên'};
  const KEY = 'gd-tu-bep';
  const EL = st => st.ceil + 600;   // khoảng dời mặt đứng ra khỏi mặt bằng (mm trên hình): sàn mặt đứng luôn cách mép mặt bằng 600
  const clamp = (v, a, b) => Math.min(b, Math.max(a, Math.round(+v || 0)));
  const m = (t, w) => t === 'tl' ? {t, w: w || TYPES[t].w, h: H.fridge, d: H.fdepth} : {t, w: w || TYPES[t].w};
  const TLW = TYPES.tl.w;
  // cao độ theo phương án: mặt bếp theo máy rửa bát, đáy tủ trên = mặt bếp + 600, đỉnh tủ = trần - trương
  function lv(st) {
    const mat = Math.max(H.mat, ...st.walls.flatMap(w => w.lo.map(x => TYPES[x.t].mat || 0)));
    return {mat, upB: mat + H.hop, top: st.ceil - H.cap};
  }

  // mẫu chữ L: tủ góc ở góc, tủ lạnh sang tường 2; tủ trên tường 1 bắt đầu sau mặt cắt tủ trên tường 2 (350)
  const OPT0 = () => ({khe: false, lot: false, pano: false});
  const sampleL = () => ({shape: 'L', ceil: H.ceil, opt: OPT0(), walls: [
    {len: 3200, lo: [m('goc'), m('chau'), m('nk'), m('bep', 700)], up: [m('tcg', 1075), m('say'), m('tc', 625), m('hut')]},
    {len: 2400, lo: [m('tl'), m('kho'), m('nk', 450)], up: [m('trong', TLW + 450), m('tc', 450)]},
  ]});
  const sample = () => ({shape: 'I', ceil: H.ceil, opt: OPT0(), walls: [
    {len: 3200, lo: [m('tl'), m('chau'), m('nk'), m('bep')], up: [m('trong', TLW + 25), m('say'), m('tc', 675), m('hut')]},
    {len: 2400, lo: [m('kho'), m('canh'), m('nk', 500)], up: [m('trong', 450), m('tc'), m('tc', 600)]},
  ]});
  // Dữ liệu từ link/bộ nhớ: chỉ nhận loại tủ đã biết, số đo trong khoảng hợp lý (link ai cũng sửa được)
  function normalize(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const row = (list, r) => (Array.isArray(list) ? list : []).slice(0, 40)
      .filter(x => TYPES[x?.t] && ROW_OK[r].includes(TYPES[x.t].g)).map(x => x.t === 'tl' ? {t: x.t, w: clamp(x.w, 500, 3000), h: clamp(x.h || H.fridge, 1200, 2300), d: clamp(x.d || H.fdepth, 400, 1000)} : {t: x.t, w: clamp(x.w, x.t === 'trong' ? 10 : 100, 3000)});
    const walls = [0, 1].map(i => {
      const w = (Array.isArray(src.walls) && src.walls[i]) || {};
      return {len: clamp(w.len || (i ? 2400 : 3200), 600, 9000), lo: row(w.lo, 'lo'), up: row(w.up, 'up')};
    });
    const op = src.opt || {}, opt = {khe: !!op.khe, lot: !!op.lot, pano: !!op.pano};
    return tidy({shape: src.shape === 'L' ? 'L' : 'I', ceil: clamp(src.ceil || H.ceil, 2200, 4500), walls, opt});
  }
  const pack = row => row.map(x => x.t + '.' + x.w + (x.h ? '.' + x.h + '.' + x.d : '')).join(',');
  const unpack = s => String(s || '').split(',').filter(Boolean).map(x => { const [t, w, h, d] = x.split('.'); return {t, w: +w, h: +h || 0, d: +d || 0}; });
  function encode(st) {
    const op = st.opt || {};
    return btoa(JSON.stringify({s: st.shape, c: st.ceil, o: (op.khe ? 1 : 0) | (op.lot ? 2 : 0) | (op.pano ? 4 : 0), w: st.walls.map(w => [w.len, pack(w.lo), pack(w.up)])})).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decode(code) {
    try {
      const o = JSON.parse(atob(String(code).replace(/-/g, '+').replace(/_/g, '/')));
      return normalize({shape: o.s, ceil: o.c, opt: {khe: o.o & 1, lot: o.o & 2, pano: o.o & 4}, walls: (o.w || []).map(w => ({len: w[0], lo: unpack(w[1]), up: unpack(w[2])}))});
    } catch { return null; }
  }

  const walls = st => st.shape === 'L' ? st.walls : st.walls.slice(0, 1);
  // Chữ L: tường 1 có góc ở đầu trái, tường 2 có góc ở đầu phải (nhìn từ trong bếp) – phần góc bị tủ tường 1 che
  const limit = (st, wi, r) => st.walls[wi].len - (st.shape === 'L' && wi === 1 ? D[r] : 0);
  const sum = row => row.reduce((a, x) => a + x.w, 0);
  function spans(row) { let x = 0; return row.map((it, i) => { const s = {...it, i, x}; x += it.w; return s; }); }
  // vị trí chèn theo toạ độ dọc tường: đứng sau mọi tủ có tâm nằm trước điểm thả
  const indexAt = (row, along, skip) => spans(row).filter(s => s.i !== skip && s.x + s.w / 2 < along).length;
  function move(row, from, along) {
    const it = row[from], to = indexAt(row, along, from);
    row.splice(from, 1); row.splice(to, 0, it);
    return to;
  }
  // đổi loại: giữ rộng nếu loại mới có cỡ đó, không thì về cỡ chuẩn của loại mới
  function retype(it, t) { it.t = t; if (!TYPES[t].ws.includes(it.w)) it.w = TYPES[t].w; if (t === 'tl') { it.h = it.h || H.fridge; it.d = it.d || H.fdepth; } else { delete it.h; delete it.d; } }
  // co kéo rộng theo cỡ chuẩn cho vừa chiều dài: thừa thì thu tủ to nhất, còn chỗ thì nới tủ nhỏ nhất; tủ trong keep và tủ góc giữ nguyên
  function fit(row, lim, keep = []) {
    const free = row.filter(x => !keep.includes(x) && !TYPES[x.t].corner);
    const step = (x, dir) => { const ws = TYPES[x.t].ws; return dir < 0 ? ws.filter(v => v < x.w).at(-1) : ws.find(v => v > x.w); };
    for (let k = 0; k < 200 && sum(row) > lim; k++) {
      const x = free.filter(x => step(x, -1)).sort((a, b) => b.w - a.w)[0];
      if (!x) break;
      x.w = step(x, -1);
    }
    for (let k = 0; k < 200; k++) {
      const slack = lim - sum(row), x = free.filter(x => x.t !== 'trong' && step(x, 1) && step(x, 1) - x.w <= slack).sort((a, b) => a.w - b.w)[0];
      if (!x) break;
      x.w = step(x, 1);
    }
  }
  // chữ L: chỗ góc (đầu trái tường 1) bao giờ cũng là tủ góc liên hoàn ≥ 1050;
  // tủ trên tường 1 bắt đầu sau mặt cắt tủ trên tường 2 (sâu 350, cánh không vướng): khoảng góc cố định, tủ kế bên co lại cho khớp
  function fixCorner(st) {
    if (st.shape !== 'L') return st;
    const row = st.walls[0].lo, k = row.findIndex(x => TYPES[x.t].corner);
    if (k > 0) row.unshift(row.splice(k, 1)[0]);
    if (k < 0) { row.unshift(m('goc')); fit(row, limit(st, 0, 'lo')); }
    if (row[0].w < TYPES.goc.w) row[0].w = TYPES.goc.w;
    // tủ trên tường 1: đầu hàng luôn là tủ trên góc (350 khuất + nẹp 50 + cánh ≥ 300); kéo tủ khác vào đầu hàng thì đứng sau tủ góc.
    // Phương án cũ (khoảng trống góc + tủ kế bên) gộp thành tủ trên góc
    const up = st.walls[0].up, kc = up.findIndex(x => TYPES[x.t].corner), MIN = D.up + H.nep + 300;
    if (kc > 0) up.unshift(up.splice(kc, 1)[0]);
    else if (kc < 0 && up.length) {
      if (up[0].t === 'trong') { up[0].t = 'tcg'; if (up[1]?.t === 'tc') up[0].w += up.splice(1, 1)[0].w; }
      else if (up[0].t === 'tc') up[0].t = 'tcg';
      else up.unshift({t: 'tcg', w: MIN});
    }
    if (up[0] && up[0].w < MIN) { const d = MIN - up[0].w; up[0].w = MIN; if (up[1] && !TYPES[up[1].t].axis && up[1].w - d >= 200) up[1].w -= d; }
    // tường 2: tủ cuối (sát mặt cắt tủ tường 1) nới ra khớp mặt cắt nếu chỉ hở ≤ 450
    for (const r of ['lo', 'up']) {
      const list = st.walls[1][r], last = list.at(-1), left = limit(st, 1, r) - sum(list);
      if (last && last.t !== 'trong' && TYPES[last.t].g !== 'tall' && left > 0 && left <= H.door) last.w += left;
    }
    return st;
  }
  // tủ trên tự lấp khoảng trống: lẻ < 200 thì tủ bên cạnh nới ra bắt vào (ưu tiên bên trái; giá bát / hút mùi giữ rộng nên không nới);
  // ≥ 200 mà nằm trọn trên tủ dưới thì thành tủ trên cánh mở cùng rộng. Khoảng trống trên tủ cao / khoảng trống dưới / góc chữ L giữ nguyên.
  function snapGaps(st) {
    st.walls.forEach((w, wi) => {
      for (let k = w.up.length - 1; k >= 0; k--) {
        const g = w.up[k];
        if (g.t !== 'trong' || (st.shape === 'L' && wi === 0 && k === 0)) continue;
        const nb = [w.up[k - 1], w.up[k + 1]].find(x => x && x.t !== 'trong' && !TYPES[x.t].axis);
        if (g.w < 200) { if (nb) { nb.w += g.w; w.up.splice(k, 1); } continue; }
        const x0 = spans(w.up)[k].x, x1 = x0 + g.w, under = spans(w.lo).filter(s => s.x < x1 && x0 < s.x + s.w);
        if (under.length && under[0].x <= x0 && under.at(-1).x + under.at(-1).w >= x1 && under.every(s => TYPES[s.t].g === 'lo')) g.t = 'tc';
      }
    });
    return st;
  }
  const tidy = st => snapGaps(fixCorner(st));
  // dán kích thước tủ lạnh: "Cao 154.5 cm - Ngang 55.5 cm - Sâu 63.7 cm" hoặc "912 x 654 x 1780 mm" (ngang x sâu x cao, số lớn nhất là cao)
  function parseSize(text) {
    const s = String(text || '').toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
    const nums = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    if (nums.length < 3) return null;
    const k = /\bmm\b/.test(s) ? 1 : /\bcm\b/.test(s) || Math.max(...nums) < 300 ? 10 : 1, mm = v => Math.round(v * k);
    const lab = re => { const mt = re.exec(s); return mt ? mm(+mt[1]) : 0; };
    let h = lab(/(?:cao|height)[^\d]{0,12}(\d+(?:\.\d+)?)/), w = lab(/(?:ngang|rộng|width)[^\d]{0,12}(\d+(?:\.\d+)?)/), d = lab(/(?:sâu|depth)[^\d]{0,12}(\d+(?:\.\d+)?)/);
    if (!(h && w && d)) { const v = nums.slice(0, 3).map(mm), hi = v.indexOf(Math.max(...v)); h = v[hi]; [w, d] = v.filter((_, i) => i !== hi); }
    return {w, h, d};
  }
  const other = r => r === 'lo' ? 'up' : 'lo';
  // tủ hàng kia gắn với tủ đang kéo (tủ trên ↔ tủ dưới): tâm nằm trong bề ngang tủ; khoảng trống và tủ cao không gắn
  function tiedOf(st, wi, r, i) {
    const s = spans(st.walls[wi][r])[i];
    if (!s || TYPES[s.t].g === 'tall' || TYPES[s.t].corner) return [];
    return spans(st.walls[wi][other(r)]).filter(x => x.t !== 'trong' && TYPES[x.t].g !== 'tall' && !TYPES[x.t].corner && x.x + x.w / 2 > s.x && x.x + x.w / 2 < s.x + s.w).map(x => x.i);
  }
  // đưa tủ (kèm tủ gắn ở hàng kia) tới điểm along trên tường dwi; sang tường kia thì các tủ còn lại 2 tường tự co kéo rộng
  function relocate(st, wi, r, i, dwi, along) {
    const o = other(r), src = st.walls[wi], dst = st.walls[dwi], s = spans(src[r])[i], d = along - s.x - s.w / 2;
    const it = src[r][i], tied = tiedOf(st, wi, r, i).map(k => [src[o][k], spans(src[o])[k]]), pairs = pairsAll(st);
    if (dwi === wi) {
      move(src[r], i, along);
      for (const [x, sp] of tied) move(src[o], src[o].indexOf(x), sp.x + sp.w / 2 + d);
    } else {
      src[r].splice(i, 1);
      for (const [x] of tied) src[o].splice(src[o].indexOf(x), 1);
      dst[r].splice(indexAt(dst[r], along), 0, it);
      for (const [x, sp] of tied) dst[o].splice(indexAt(dst[o], sp.x + sp.w / 2 + d), 0, x);
      const keep = [it, ...tied.map(t => t[0])];
      for (const row of tied.length ? ['lo', 'up'] : [r]) for (const k of [wi, dwi]) fit(st.walls[k][row], limit(st, k, row), keep);
    }
    realign(st, pairs);
    tidy(st);
    return dst[r].indexOf(it);
  }
  // gióng thẳng tủ trên với tủ dưới gắn nó: cùng rộng + cùng mép trái; giá bát / hút mùi giữ rộng, cùng tâm.
  // Bù bằng khoảng trống ngay trước tủ trên; không có khoảng trống thì co tủ bên trái (hoặc chính tủ này) nhưng không dưới 200
  function align(st, wi, lo, up) {
    if (!lo || !up) return;
    const w = st.walls[wi], ax = TYPES[up.t].axis;
    let k = w.up.indexOf(up), prev = w.up[k - 1];
    if (!ax) up.w = lo.w;
    const ls = spans(w.lo)[w.lo.indexOf(lo)];
    let diff = Math.round((ax ? ls.x + (ls.w - up.w) / 2 : ls.x) - spans(w.up)[k].x);   // mm chẵn: link chỉ giữ số nguyên
    if (prev?.t === 'trong') {
      const v = prev.w + diff;
      if (v > 0) { prev.w = v; return; }
      w.up.splice(k - 1, 1); k--; prev = w.up[k - 1]; diff = v;
    }
    if (diff > 0) w.up.splice(k, 0, {t: 'trong', w: diff});
    else if (diff < 0 && prev && !TYPES[prev.t].axis && prev.w + diff >= 200) prev.w += diff;
    else if (diff < 0 && !ax && up.w + diff >= 200) up.w += diff;
  }
  // shortcut: chỉ gióng khi tủ dưới gắn đúng 1 tủ trên, gắn nhiều tủ (vd 2 tủ trên 400 trên chậu 800) thì để nguyên
  const pairOf = (st, wi, r, i) => { const t = tiedOf(st, wi, r, i); if (t.length !== 1) return []; const a = st.walls[wi][r][i], b = st.walls[wi][other(r)][t[0]]; return r === 'lo' ? [a, b] : [b, a]; };
  // các cặp tủ dưới – tủ trên gắn 1-1 trên mọi tường (chụp trước khi sửa, sửa xong gióng lại từ trái sang)
  const pairsAll = st => st.walls.flatMap((w, wi) => w.lo.map((_, i) => pairOf(st, wi, 'lo', i)).filter(p => p.length));
  function realign(st, pairs) {
    st.walls.forEach((w, wi) => pairs.filter(([lo, up]) => w.lo.includes(lo) && w.up.includes(up))
      .sort((a, b) => w.lo.indexOf(a[0]) - w.lo.indexOf(b[0])).forEach(([lo, up]) => align(st, wi, lo, up)));
  }
  // đổi rộng 1 tủ: các tủ trên gắn tủ dưới đổi / dời theo
  function resize(st, wi, r, i, w) {
    const pairs = pairsAll(st);
    st.walls[wi][r][i].w = w;
    realign(st, pairs);
  }

  // gộp các khối liền nhau cùng hàng thành 1 (giữ loại khối chính nếu có, không thì khối đầu tiên không phải khoảng trống), tủ trên gắn đi theo
  function merge(st, wi, r, idxs) {
    const ix = [...idxs].sort((a, b) => a - b), row = st.walls[wi][r];
    if (ix.length < 2 || ix.some((v, k) => k && v !== ix[k - 1] + 1) || !row[ix.at(-1)]) return -1;
    const pairs = pairsAll(st), items = ix.map(i => row[i]), keep = items.find(x => MAIN.has(x.t)) || items.find(x => x.t !== 'trong') || items[0];
    keep.w = sum(items); row.splice(ix[0], ix.length, keep);
    realign(st, pairs); tidy(st);
    return row.indexOf(keep);
  }
  // FIT: hàng nào dài quá thì co các ngăn chèn giữa (tủ ngăn kéo, cánh, giá kéo…), giữ kích thước khối chính anh chọn;
  // mỗi ngăn không dưới 200, chia theo phần còn co được, làm tròn 5 mm; hàng dưới co xong thì tủ trên gióng lại rồi mới FIT hàng trên
  const MAIN = new Set(['chau', 'bep', 'tl', 'lc', 'mrb', 'mrbn', 'lo', 'say', 'sayn', 'hut']);
  function shrinkRow(row, over) {
    const fl = row.filter(x => x.t !== 'trong' && !MAIN.has(x.t) && !TYPES[x.t].corner && !TYPES[x.t].axis), cap = x => Math.max(0, x.w - 200), tot = fl.reduce((a, x) => a + cap(x), 0);
    const take = Math.min(over, tot);
    let done = 0;
    if (take <= 0) return over;
    fl.forEach(x => { const d = Math.min(cap(x), Math.floor(take * cap(x) / tot / 5) * 5); x.w -= d; done += d; });
    for (const x of [...fl].sort((a, b) => b.w - a.w)) { const d = Math.min(cap(x), take - done); x.w -= d; done += d; }
    return over - done;
  }
  function autoFit(st) {
    walls(st).forEach((w, wi) => {
      for (const r of ['lo', 'up']) {
        const pairs = pairsAll(st);
        let over = sum(w[r]) - limit(st, wi, r);
        if (over <= 0) continue;
        over = shrinkRow(w[r], over);
        if (r === 'lo') for (const g of w.lo.filter(x => x.t === 'trong')) { const d = Math.min(g.w, over); g.w -= d; over -= d; }
        w[r] = w[r].filter(x => x.w > 0);
        if (r === 'lo') realign(st, pairs);
      }
    });
    return tidy(st);
  }
  const overOf = st => walls(st).flatMap((w, wi) => ['lo', 'up'].map(r => sum(w[r]) - limit(st, wi, r))).filter(v => v > 0);

  function warnings(st) {
    const out = [];
    walls(st).forEach((w, wi) => {
      for (const r of ['lo', 'up']) { const over = sum(w[r]) - limit(st, wi, r); if (over > 0) out.push('Tường ' + (wi + 1) + ': ' + ROW_NAME[r].toLowerCase() + ' dài quá ' + over + ' mm'); }
      const talls = spans(w.lo).filter(s => TYPES[s.t].g === 'tall');
      spans(w.up).forEach(s => { if (TYPES[s.t].g === 'up' && talls.some(t => s.x < t.x + t.w && t.x < s.x + s.w)) out.push('Tường ' + (wi + 1) + ': ' + TYPES[s.t].name + ' chồng lên tủ cao'); });
      const hood = spans(w.up).find(s => s.t === 'hut'), hob = spans(w.lo).find(s => s.t === 'bep');
      const T = 'Tường ' + (wi + 1) + ': ', lo = spans(w.lo), mid = x => x.x + x.w / 2, find = t => lo.find(x => x.t === t);
      if (hood && hob && Math.abs(mid(hood) - mid(hob)) > 20) out.push(T + 'hút mùi chưa thẳng trên bếp nấu');
      if (hood && hood.w === 800) out.push(T + 'hút mùi rộng 800 ít mã – nên chọn 700 hoặc 900, giữ cùng trục bếp');
      const rack = spans(w.up).find(x => x.t === 'say' || x.t === 'sayn'), sink = find('chau');
      if (rack && sink && Math.abs(mid(rack) - mid(sink)) > 20) out.push(T + 'giá bát chưa cùng trục tủ chậu');
      const nb = x => [lo[x.i - 1], lo[x.i + 1]].filter(Boolean);
      lo.filter(x => x.t === 'mrb' || x.t === 'mrbn').forEach(x => { if (!nb(x).some(y => y.t === 'chau')) out.push(T + 'máy rửa bát nên đặt sát tủ chậu (chung đường cấp / thoát nước)'); });
      if (hob && nb(hob).some(y => TYPES[y.t].g === 'tall')) out.push(T + 'bếp nấu sát tủ cao / tủ lạnh – nên có mặt bàn ≥ 300 ngăn cách');
      lo.filter(x => (TYPES[x.t].f === 'd2' || TYPES[x.t].f === 'd3') && x.w - (TYPES[x.t].corner ? H.corner : 0) <= 300).forEach(x => out.push(T + TYPES[x.t].name + ' rộng ' + x.w + ' – ngăn kéo ≤ 300 rất bé, nên ≥ 400 hoặc đổi giá kéo'));
      if (hob && sink) { const gap = hob.x > sink.x ? hob.x - sink.x - sink.w : sink.x - hob.x - hob.w; if (gap < 600) out.push(T + 'chậu và bếp chỉ cách ' + gap + ' mm – nên ≥ 600 làm chỗ sơ chế'); }
    });
    if (st.shape === 'L') {
      const end = st.walls[1].lo.filter(x => x.t !== 'trong').at(-1), T2 = 'Tường 2: ';
      if (end && TYPES[end.t].g === 'tall') out.push(T2 + TYPES[end.t].name + ' sát góc – chặn mặt bếp góc, nên dời ra đầu kia');
      if (end && ['mrb', 'mrbn', 'lo'].includes(end.t)) out.push(T2 + TYPES[end.t].name + ' sát góc – cánh mở xuống vướng tủ góc, nên cách góc 1 tủ');
    }
    if (st.opt?.khe && st.opt?.lot) out.push('Cánh lọt hồi thường dùng tay nắm – khe móc hợp với cánh phủ hồi');
    const all = walls(st).flatMap(w => w.lo.map(x => x.t));
    if (!all.includes('chau')) out.push('Chưa có tủ chậu rửa');
    if (!all.includes('bep')) out.push('Chưa có tủ bếp nấu');
    return out;
  }

  function summary(st) {
    const op = st.opt || {}, lines = ['PHƯƠNG ÁN CÔNG NĂNG TỦ BẾP – chữ ' + st.shape + ' · trần ' + st.ceil + ' · mặt bếp ' + lv(st).mat + ' mm',
      'Cánh: ' + (op.lot ? 'lọt hồi' : 'phủ hồi') + ' · ' + (op.pano ? 'huỳnh pano' : 'phẳng') + ' · ' + (op.khe ? 'khe móc (không tay nắm)' : 'cánh mở núm, ngăn kéo tay nắm ngang')];
    walls(st).forEach((w, wi) => {
      lines.push('Tường ' + (wi + 1) + ' (dài ' + w.len + ' mm)');
      for (const r of ['lo', 'up']) lines.push('  ' + ROW_NAME[r] + ': ' + (w[r].map(x => TYPES[x.t].name + ' ' + x.w + (x.t === 'tl' ? ' (tủ lạnh ngang ' + (x.w - FPAD) + ' × sâu ' + x.d + ' × cao ' + x.h + ')' : '')).join(' · ') || '—'));
    });
    const warn = warnings(st);
    if (warn.length) lines.push('Lưu ý: ' + warn.join('; '));
    return lines.join('\n');
  }

  // ---------- vẽ SVG (đơn vị mm) ----------
  const n = v => Math.round(v);
  // bóng người đang lấy đồ tủ trên (nhìn từ sau lưng): tay trái chống mặt bếp, tay phải với lên; cao 1700, gốc ở đỉnh đầu, y xuống dưới
  const HUMAN = 'M' + [[-36, 200], [-42, 250], [-110, 268], [-176, 288], [-208, 320], [-226, 400], [-238, 520], [-236, 640], [-210, 700], [-150, 735], [-120, 730], [-125, 700], [-175, 660], [-190, 560], [-180, 460], [-168, 425],
    [-162, 520], [-150, 640], [-146, 730], [-156, 830], [-170, 910], [-166, 1010], [-156, 1150], [-140, 1300], [-122, 1450], [-112, 1600], [-118, 1648], [-162, 1676], [-166, 1700], [-28, 1700], [-34, 1650], [-38, 1500], [-40, 1300], [-34, 1100], [-18, 985], [0, 962],
    [18, 985], [34, 1100], [40, 1300], [38, 1500], [34, 1650], [28, 1700], [166, 1700], [162, 1676], [118, 1648], [112, 1600], [122, 1450], [140, 1300], [156, 1150], [166, 1010], [170, 910], [156, 830], [146, 730], [150, 640], [162, 520], [168, 425],
    [158, 340], [175, 220], [200, 60], [222, -100], [230, -200], [250, -255], [285, -250], [295, -190], [285, -60], [272, 100], [255, 240], [230, 300], [176, 288], [110, 268], [42, 250], [36, 200]].map(p => p.join(' ')).join('L') + 'Z';

  const selOf = (sel, wi, r, i) => [].concat(sel || []).some(s => s.wi === wi && s.row === r && s.i === i);
  // mặt đứng 1 tường, toạ độ riêng: x dọc tường 0..dài, y SVG 0 = trần, = cao trần ở sàn. det: vẽ chi tiết (hồi, khe tủ lạnh, mặt cắt góc, cao độ)
  function elevBody(st, wi, sel, det) {
    const w = st.walls[wi], W = w.len, C = st.ceil, V = lv(st), Y = y => C - y, o = [];
    const R = (x, y0, rw, h, cls) => '<rect x="' + n(x) + '" y="' + n(Y(y0 + h)) + '" width="' + n(Math.max(0, rw)) + '" height="' + n(Math.max(0, h)) + '" class="' + cls + '"/>';
    const Ln = (x1, y1, x2, y2, cls) => '<line x1="' + n(x1) + '" y1="' + n(Y(y1)) + '" x2="' + n(x2) + '" y2="' + n(Y(y2)) + '" class="' + cls + '"/>';
    const T = (x, y, s, size, cls) => '<text x="' + n(x) + '" y="' + n(Y(y)) + '" class="' + (cls || 'kb-t') + '"' + (size ? ' style="font-size:' + n(size) + 'px"' : '') + '>' + s + '</text>';
    const pt = (x, y) => n(x) + ' ' + n(Y(y));
    const sym = (...pts) => '<path class="kb-sym" d="' + pts.map(([c, x, y]) => c + pt(x, y)).join('') + '"/>';
    function front(f, x, mw, y0, y1, up, it, hinge) {
      const g = 16, a = [], O = st.opt || {};
      if (!f) return '';
      // mặt cánh: phủ hồi sát nhau, không khe; lọt hồi lùi vào trong hồi 18, giữa 2 cánh cùng khoang không có hồi (iL/iR/iB/iT: cạnh giáp cánh cùng khoang).
      // Khe móc: rãnh 20 ở mép tay nắm thay cho núm / tay nắm. Huỳnh pano thêm khung trong
      const OUT = O.lot ? H.panel : 0;
      const face = (dx, dw, b0, b1, iL, iR, iB, iT) => {
        const l = iL ? 0 : OUT, r = iR ? 0 : OUT, b = iB ? 0 : OUT, t = iT ? 0 : OUT, f = {x: dx + l, y: b0 + b, w: dw - l - r, h: b1 - b0 - b - t};
        a.push(R(f.x, f.y, f.w, f.h, 'kb-door'));
        if (O.pano && f.w > 150 && f.h > 150) { const p = Math.min(70, f.w / 5, f.h / 5); a.push(R(f.x + p, f.y + p, f.w - 2 * p, f.h - 2 * p, 'kb-door kb-pano')); }
        return f;
      };
      const kheH = (f, top) => { if (O.khe) a.push(R(f.x, top ? f.y + f.h - 20 : f.y, f.w, 20, 'kb-khe')); };
      const kheV = (f, left) => { if (O.khe) a.push(R(left ? f.x : f.x + f.w - 20, f.y, 20, f.h, 'kb-khe')); };
      const knob = (cx, cy) => { if (!O.khe) a.push('<circle cx="' + n(cx) + '" cy="' + n(Y(cy)) + '" r="15" class="kb-knob"/>'); };
      const bar = (x1, y1, x2, y2) => { if (!O.khe) a.push(Ln(x1, y1, x2, y2, 'kb-handle')); };
      // cánh mở: tay nắm phía mở; kí hiệu nét đứt từ 2 góc phía tay nắm về giữa cạnh bản lề
      const door = (dx, dw, b0, b1, side, low, iL, iR) => {
        const fc = face(dx, dw, b0, b1, iL, iR);
        if (!up && !low && b1 - b0 > 1000) kheV(fc, side === 'l'); else kheH(fc, !(up || low));
        knob(side === 'l' ? dx + 60 : dx + dw - 60, up || low ? b0 + 70 : b1 - b0 > 1000 ? b0 + 800 : b1 - 70);
        const xh = side === 'l' ? dx + g : dx + dw - g, xg = side === 'l' ? dx + dw - g : dx + g;
        a.push(sym(['M', xh, b0 + g], ['L', xg, (b0 + b1) / 2], ['L', xh, b1 - g]));
      };
      // số cánh theo rộng khoang: ≤ 450 một cánh, rộng hơn chia đều mỗi cánh ≤ 500 (không cánh nào < 200)
      // 1 cánh sát góc chữ L: bản lề phía góc (hinge 'r' = bản lề phải, tay nắm trái); kk: ép số cánh
      const doors = (dx, dw, b0, b1, low, kk) => { const k = kk || (dw <= H.door ? 1 : Math.ceil(dw / 500)), lw = dw / k; for (let i = 0; i < k; i++) door(dx + i * lw, lw, b0, b1, k === 1 ? (hinge === 'r' ? 'l' : 'r') : i % 2 === 0 ? 'r' : 'l', low, i > 0, i < k - 1); };
      // cánh kéo (ngăn kéo / giá kéo): tay nắm ngang mép trên, kí hiệu nét đứt chéo
      const pull = (dx, dw, b0, b1, iB, iT) => {
        const hy = up ? b0 + 60 : b1 - 60, hw = Math.min(90, dw / 4);
        kheH(face(dx, dw, b0, b1, false, false, iB, iT), !up); bar(dx + dw / 2 - hw, hy, dx + dw / 2 + hw, hy);
        a.push(sym(['M', dx + g, b0 + g], ['L', dx + dw - g, b1 - g], ['M', dx + g, b1 - g], ['L', dx + dw - g, b0 + g]));
      };
      const drawers = (k, dx, dw, b0, b1) => { const hh = (b1 - b0) / k; for (let i = 0; i < k; i++) pull(dx, dw, b0 + i * hh, b0 + (i + 1) * hh, i > 0, i < k - 1); };
      // cánh nâng: tay nắm ngang mép dưới, kí hiệu nét đứt từ 2 góc dưới lên giữa cạnh trên
      const lift = (dx, dw, b0, b1, iB, iT) => {
        kheH(face(dx, dw, b0, b1, false, false, iB, iT), false); bar(dx + dw / 2 - 90, b0 + 60, dx + dw / 2 + 90, b0 + 60);
        a.push(sym(['M', dx + g, b0 + g], ['L', dx + dw / 2, b1 - g], ['L', dx + dw - g, b0 + g]));
      };
      const app = (b0, b1, glass) => { a.push(R(x + 30, b0 + 10, mw - 60, b1 - b0 - 20, 'kb-app')); if (glass) a.push(R(x + 90, b0 + 80, mw - 180, b1 - b0 - 200, 'kb-glass')); };
      // tủ góc: 600 khuất sau tủ tường kia (tấm che), cánh ở phần còn lại
      if (it && TYPES[it.t].corner) { const B = up ? D.up : H.corner; a.push(R(x + g / 2, y0 + g / 2, B - g, y1 - y0 - g, 'kb-blind'), R(x + B, y0, H.nep, y1 - y0, 'kb-panel')); x += B + H.nep; mw -= B + H.nep; }
      if (up) {
        // tủ trên 2 hàng cánh: hàng dưới ≥ 650 (vừa giá bát), hàng kho trên 400–600; tủ thấp quá thì 1 hàng
        const tot = y1 - y0, low = tot >= H.upLow + 400 ? Math.max(H.upLow, tot - 600) : tot, mid = y0 + low;
        if (f === 'hood') { const cw = Math.max(240, mw / 3); a.push('<polygon class="kb-app" points="' + [[x + 30, y0], [x + mw - 30, y0], [x + mw / 2 + cw / 2, y0 + 220], [x + mw / 2 - cw / 2, y0 + 220]].map(([px, py]) => pt(px, py).replace(' ', ',')).join(' ') + '"/>', R(x + mw / 2 - cw / 2, y0 + 220, cw, mid - y0 - 220, 'kb-app')); }
        else if (f === 'open') a.push(Ln(x, y0 + low / 3, x + mw, y0 + low / 3, 'kb-shelf'), Ln(x, y0 + low * 2 / 3, x + mw, y0 + low * 2 / 3, 'kb-shelf'));
        else if (f === 'lift') lift(x, mw, y0, mid);
        else if (f === 'lift2') { lift(x, mw, y0, y0 + low / 2, false, true); lift(x, mw, y0 + low / 2, mid, true); }   // giá bát nâng hạ: hàng dưới 2 tầng cánh ngang nâng
        else doors(x, mw, y0, mid);
        if (mid < y1) { if (f === 'lift') lift(x, mw, mid, y1); else doors(x, mw, mid, y1, true); }   // hàng kho trên: cánh mở (trừ tủ cánh nâng)
        return a.join('');
      }
      if (f === 'c') doors(x, mw, y0, y1);
      else if (f === 'd2') drawers(2, x, mw, y0, y1);
      else if (f === 'd3') drawers(3, x, mw, y0, y1);
      else if (f === 'p1') pull(x, mw, y0, y1);
      else if (f === 'app') app(y0, y1);
      else if (f === 'oven') { drawers(1, x, mw, y0, y0 + 150); app(y0 + 150, y1, true); }
      else if (f === 'fridge') {
        // tủ lạnh đặt sàn, hộc cao hơn tủ lạnh 60, đợt 18, tủ kho phía trên; chi tiết: 2 hồi gỗ 18, khe 45 mỗi bên
        const fh = it.h || H.fridge, nt = fh + H.fair;
        const fridge = (fx, fw) => {
          a.push(R(fx, 10, fw, fh - 10, 'kb-app'));
          if (fw >= 700) a.push(Ln(fx + fw / 2, 20, fx + fw / 2, fh - 20, 'kb-door'), Ln(fx + fw / 2 - 50, fh * .5, fx + fw / 2 - 50, fh * .7, 'kb-handle'), Ln(fx + fw / 2 + 50, fh * .5, fx + fw / 2 + 50, fh * .7, 'kb-handle'));
          else a.push(Ln(fx, fh * .64, fx + fw, fh * .64, 'kb-door'), Ln(fx + fw - 60, fh * .7, fx + fw - 60, fh * .86, 'kb-handle'), Ln(fx + fw - 60, fh * .42, fx + fw - 60, fh * .58, 'kb-handle'));
        };
        if (det) {
          const P = H.panel, fw = mw - FPAD, fx = x + P + H.fgap, xi = x + P, iw = mw - 2 * P;
          a.push(R(x, 0, P, y1, 'kb-panel'), R(x + mw - P, 0, P, y1, 'kb-panel'), R(xi, nt, iw, P, 'kb-panel'));
          fridge(fx, fw);
          doors(xi, iw, nt + P, y1, true, 2);
          a.push(T(fx + fw / 2, fh * .3, fw + '×' + fh, Math.min(60, fw / 6), 'kb-dim'), T(x + P + H.fgap / 2, fh * .15, H.fgap, 40, 'kb-dim'));
        } else { fridge(x + 30, mw - 60); doors(x, mw, nt, y1, true, 2); }
      }
      else if (f === 'ovens') { drawers(2, x, mw, y0, y0 + 700); app(y0 + 700, y0 + 1300, true); app(y0 + 1300, y0 + 1700, true); doors(x, mw, y0 + 1700, y1, true); }
      else if (f === 'tallc') { doors(x, mw, y0, y0 + 1300); doors(x, mw, y0 + 1300, y1, true); }
      return a.join('');
    }
    // mặt cắt đơn giản tủ tường vuông góc ở đầu góc: thùng dưới 582 + đá 600, chân lùi 70; tủ trên sâu 350 có 2 đợt
    const section = (b, k, lo, up) => {
      const S = (d0, d1, y0, h, cls) => R(Math.min(b + k * d0, b + k * d1), y0, Math.abs(d1 - d0), h, cls), a = [];
      if (lo) a.push(S(0, D.lo - 18, H.chan, V.mat - H.da - H.chan, 'kb-sec'), S(0, D.lo - 70, 0, H.chan, 'kb-sec'), S(0, D.lo, V.mat - H.da, H.da, 'kb-top'), T(b + k * D.lo / 2, V.mat / 2, 'MC', 60, 'kb-dim'));
      if (up) { const hh = V.top - V.upB; a.push(S(0, D.up, V.upB, hh, 'kb-sec'), S(0, D.up, V.upB + hh / 3, 18, 'kb-top'), S(0, D.up, V.upB + hh * 2 / 3, 18, 'kb-top'), S(0, D.up, V.top, H.cap, 'kb-cap')); }
      return '<g class="kb-secg">' + a.join('') + '</g>';
    };
    // cột cao độ: mặt bếp, hở 600, tủ trên, trương, tổng trần
    const levels = (x, k) => {
      const pts = [0, V.mat, V.upB, V.top, C], a = [Ln(x, 0, x, C, 'kb-dimline'), Ln(x + k * 160, 0, x + k * 160, C, 'kb-dimline')];
      const VT = (vx, y, v) => '<text x="' + n(vx) + '" y="' + n(Y(y)) + '" class="kb-dim" style="font-size:60px" transform="rotate(-90 ' + n(vx) + ' ' + n(Y(y)) + ')">' + v + '</text>';
      pts.forEach(p => a.push(Ln(x - 35, p, x + 35, p, 'kb-dimline')));
      for (let i = 1; i < pts.length; i++) a.push(VT(x + k * 55, (pts[i - 1] + pts[i]) / 2, pts[i] - pts[i - 1]));
      a.push(Ln(x + k * 125, 0, x + k * 195, 0, 'kb-dimline'), Ln(x + k * 125, C, x + k * 195, C, 'kb-dimline'), VT(x + k * 215, C / 2, 'Trần ' + C));
      return a.join('');
    };
    o.push('<rect x="0" y="0" width="' + W + '" height="' + C + '" class="kb-wall"/>');
    o.push(T(W / 2, C + 330, 'MẶT ĐỨNG TƯỜNG ' + (wi + 1), 90, 'kb-dim'));
    if (st.shape === 'L' && wi === 1 && !det) o.push(R(W - D.lo, 0, D.lo, V.mat, 'kb-blind'), R(W - D.up, V.upB, D.up, V.top - V.upB, 'kb-blind'), T(W - D.lo / 2, V.mat / 2, 'Góc', 70, 'kb-dim'));
    const talls = spans(w.lo).filter(s => TYPES[s.t].g === 'tall');
    for (const r of ['lo', 'up']) {
      const lim = limit(st, wi, r), last = st.shape === 'L' && wi === 1 ? w[r].findLastIndex(x => x.t !== 'trong') : -1;
      spans(w[r]).forEach(s => {
        const t = TYPES[s.t], up = r === 'up', fridge = t.f === 'fridge';
        const [y0, y1] = t.g === 'tall' ? [fridge ? 0 : H.chan, V.top] : up ? [V.upB, V.top] : t.g === 'gap' ? [0, V.mat] : [H.chan, V.mat - H.da];
        const hid = up && t.g === 'gap' && (talls.some(a => s.x < a.x + a.w && a.x < s.x + s.w) || (st.shape === 'L' && wi === 0 && s.i === 0));
        o.push('<g class="kb-m kb-g-' + t.g + (hid ? ' is-hid' : '') + (selOf(sel, wi, r, s.i) ? ' is-sel' : '') + (s.x + s.w > lim ? ' is-over' : '') + '" data-m data-wall="' + wi + '" data-row="' + r + '" data-i="' + s.i + '"><title>' + t.name + ' ' + s.w + '</title>');
        if (t.g !== 'gap' && !up && !fridge) o.push(R(s.x + 20, 0, s.w - 40, H.chan, 'kb-plinth'));
        if (t.g === 'lo') o.push(R(s.x, V.mat - H.da, s.w, H.da, 'kb-top'));
        if (t.g === 'tall' || (up && t.g !== 'gap')) o.push(R(s.x, V.top, s.w, C - V.top, 'kb-cap'));
        o.push(R(s.x, y0, s.w, y1 - y0, 'kb-box'), front(t.f, s.x, s.w, y0, y1, up, s, s.i === last ? 'r' : ''));
        if (t.g !== 'gap' || !up) o.push(T(s.x + s.w / 2, up ? y0 - 90 : fridge ? (s.h || H.fridge) - 250 : t.g === 'tall' ? V.top - 160 : V.mat + 90, t.s, Math.min(80, s.w / 4)));
        o.push(T(s.x + s.w / 2, up ? C + 160 : -160, s.w, Math.min(70, s.w / 4), 'kb-dim'));
        o.push('</g>');
      });
    }
    if (det && st.shape === 'L') { const ow = st.walls[1 - wi], has = r => ow[r].some(x => TYPES[x.t].g !== 'gap'); o.push(section(wi ? W : 0, wi ? -1 : 1, has('lo'), has('up'))); }
    o.push(Ln(-100, 0, W + 100, 0, 'kb-floor'));
    if (det && wi === 0) o.push('<g class="kb-human" aria-hidden="true" transform="translate(' + n(W * .62) + ' ' + (C - 1700) + ')"><ellipse cx="0" cy="112" rx="82" ry="108"/><path d="' + HUMAN + '"/></g>');
    if (det) o.push(wi ? levels(-150, -1) : levels(W + 150, 1));
    return o.join('');
  }

  // mặt bằng, toạ độ riêng: tường 1 nằm ngang phía trên (y = 0), tường 2 dọc bên trái (x = 0), góc ở trên-trái
  function planBody(st, sel, det) {
    const L = st.shape === 'L', W1 = st.walls[0].len, W2 = st.walls[1].len, o = [];
    const P = (wi, ex, u, v) => wi === 0 ? [ex + u, v] : [v, W2 - ex - u];
    const box = (wi, ex, w, v0, v1, cls) => { const [ax, ay] = P(wi, ex, 0, v0), [bx, by] = P(wi, ex, w, v1);
      return '<rect x="' + n(Math.min(ax, bx)) + '" y="' + n(Math.min(ay, by)) + '" width="' + n(Math.abs(bx - ax)) + '" height="' + n(Math.abs(by - ay)) + '" class="' + cls + '"/>'; };
    o.push('<rect x="-150" y="-150" width="' + (W1 + 150) + '" height="' + (L ? W2 + 150 : D.lo + 450) + '" class="kb-floorp"/>');
    o.push('<rect x="-150" y="-150" width="' + (W1 + 150) + '" height="150" class="kb-wallp"/>');
    if (L) o.push('<rect x="-150" y="-150" width="150" height="' + (W2 + 150) + '" class="kb-wallp"/>');
    o.push('<text x="' + n(W1 / 2) + '" y="-230" class="kb-dim">MẶT BẰNG · Tường 1 · ' + W1 + '</text>');
    if (L) o.push('<text x="-230" y="' + n(W2 / 2) + '" class="kb-dim" transform="rotate(-90 -230 ' + n(W2 / 2) + ')">Tường 2 · ' + W2 + '</text>');
    walls(st).forEach((w, wi) => {
      spans(w.lo).forEach(s => {
        const t = TYPES[s.t];
        o.push('<g class="kb-m kb-g-' + t.g + (selOf(sel, wi, 'lo', s.i) ? ' is-sel' : '') + (s.x + s.w > limit(st, wi, 'lo') ? ' is-over' : '') + '" data-m data-wall="' + wi + '" data-row="lo" data-i="' + s.i + '"><title>' + t.name + ' ' + s.w + '</title>');
        o.push(box(wi, s.x, s.w, 0, D.lo, 'kb-box'));
        if (det && t.f === 'fridge') o.push(box(wi, s.x, H.panel, 0, D.lo, 'kb-panel'), box(wi, s.x + s.w - H.panel, H.panel, 0, D.lo, 'kb-panel'), box(wi, s.x + H.panel + H.fgap, s.w - FPAD, 30, 30 + (s.d || H.fdepth), 'kb-app'));
        if (t.top === 'sink') o.push(box(wi, s.x + 100, Math.max(100, s.w - 200), 110, 500, 'kb-sink'));
        if (t.top === 'hob') for (const [u, v] of [[.3, 170], [.7, 170], [.3, 430], [.7, 430]]) { const [cx, cy] = P(wi, s.x, s.w * u, v); o.push('<circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="' + n(Math.min(90, s.w / 8)) + '" class="kb-burner"/>'); }
        const [tx, ty] = P(wi, s.x, s.w / 2, 300);
        o.push('<text x="' + n(tx) + '" y="' + n(ty) + '" class="kb-t" style="font-size:' + n(Math.min(90, s.w / 4)) + 'px">' + t.s + '</text></g>');
      });
      spans(w.up).forEach(s => { if (TYPES[s.t].g !== 'gap') o.push(box(wi, s.x, s.w, 0, D.up, 'kb-up-plan')); });
      if (det && wi === 0) { const cx = w.len * .62; o.push('<g class="kb-human" aria-hidden="true" transform="translate(' + n(cx) + ' ' + (D.lo + 300) + ')"><path d="M-235 -10C-240 -80 -150 -110 0 -110S240 -80 235 -10C230 60 150 90 0 90S-230 60 -235 -10Z"/><ellipse cx="-200" cy="-90" rx="42" ry="75"/><ellipse cx="200" cy="-90" rx="42" ry="75"/><ellipse cx="0" cy="-15" rx="85" ry="98" stroke="#fff" stroke-width="14"/></g>'); }
    });
    return o.join('');
  }

  function drawSvg(st, sel, det) {
    const L = st.shape === 'L', W1 = st.walls[0].len, W2 = st.walls[1].len, E = EL(st);
    const x0 = L ? -W2 - 450 : -450, y0 = -E - 450, x1 = W1 + 450, y1 = (L ? W2 : D.lo + 300) + 250, fl = st.ceil - E;
    // đường gióng từ mép tủ dưới trên mặt bằng lên mặt đứng; tường 2 bẻ vuông góc qua đường chéo 45° ở góc
    const edges = wi => [...new Set(spans(st.walls[wi].lo).flatMap(s => [s.x, s.x + s.w]))];
    const gio = !det ? [] : edges(0).map(a => 'M' + n(a) + ' -150V' + fl).concat(L ? ['M-150 150L' + -W2 + ' ' + W2].concat(edges(1).map(a => 'M-150 ' + n(W2 - a) + 'H' + n(a - W2) + 'V' + fl)) : []);
    return '<svg viewBox="' + x0 + ' ' + y0 + ' ' + (x1 - x0) + ' ' + (y1 - y0) + '" role="img" aria-label="Mặt bằng và mặt đứng tủ bếp">' +
      '<g data-layer="plan">' + planBody(st, sel, det) + '</g>' +
      (gio.length ? '<path class="kb-gio" d="' + gio.join('') + '"/>' : '') +
      '<g data-layer="elev" data-wall="0" transform="translate(0 ' + -E + ')">' + elevBody(st, 0, sel, det) + '</g>' +
      // mặt đứng tường 2 trải ra bên trái mặt đứng tường 1, gặp nhau ở góc
      (L ? '<g data-layer="elev" data-wall="1" transform="translate(' + -W2 + ' ' + -E + ')">' + elevBody(st, 1, sel, det) + '</g>' : '') + '</svg>';
  }

  // ---------- giao diện ----------
  function mount(rootEl, opts = {}) {
    const client = opts.mode === 'client', esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
    const toast = opts.toast;
    const fromHash = () => { const mt = /[#&]p=([\w-]+)/.exec(location.hash); return mt ? decode(mt[1]) : null; };
    const load = () => { try { const raw = localStorage.getItem(KEY); return raw ? normalize(JSON.parse(raw)) : null; } catch { return null; } };
    const DKEY = KEY + '-chi-tiet';
    let det = true;
    try { det = localStorage.getItem(DKEY) !== '0'; } catch { /* mặc định chi tiết */ }
    let st = (client && fromHash()) || load() || sample(), sel = null, msel = [], cur = 0, drag = null, swallowClick = false;
    rootEl.classList.add('kb');
    rootEl.innerHTML = '<div class="kb-bar">' +
      '<div class="kb-seg" role="group" aria-label="Dạng bếp"><button type="button" data-shape="I">Bếp chữ I</button><button type="button" data-shape="L">Bếp chữ L</button></div>' +
      '<label>Tường 1 <input type="number" data-len="0" step="50" min="600" max="9000"> mm</label>' +
      '<label class="kb-len2">Tường 2 <input type="number" data-len="1" step="50" min="600" max="9000"> mm</label>' +
      '<label>Trần <input type="number" data-ceil step="50" min="2200" max="4500"> mm</label>' +
      '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="detail" title="Bật: vẽ hồi gỗ, khe tủ lạnh, mặt cắt góc, cao độ, đường gióng · Tắt: vẽ gọn">Chi tiết</button>' +
      OPTS.map(([k, a, b]) => '<div class="kb-seg" role="group" aria-label="' + a + ' / ' + b + '"><button type="button" data-opt="' + k + '" data-v="0">' + a + '</button><button type="button" data-opt="' + k + '" data-v="1">' + b + '</button></div>').join('') +
      '<span class="kb-fill"></span>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="reset" title="Bỏ phương án đang làm, về mẫu gợi ý">↺ Mẫu gợi ý</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="print">In / PDF</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-act="share">' + (client ? '✓ Chốt &amp; gửi lại GD HOME' : '🔗 Copy link gửi khách') + '</button></div>' +
      '<p class="kb-hint">Kéo module từ danh sách thả vào hình (hoặc bấm để thêm vào tường đang chọn) · Ctrl + bấm chọn nhiều khối để gộp · Delete xoá tủ đang chọn · kéo tủ trên hình để đổi chỗ (tủ trên – dưới đi cùng nhau, chữ L kéo được sang tường kia) · chuột phải vào tủ để đổi loại và chọn kích thước · số đo mm' +
      (client ? '' : ' · link gửi khách giữ nguyên phương án, khách chỉnh xong bấm Chốt sẽ gửi lại link mới') + '</p>' +
      '<div class="kb-body"><aside class="kb-pal" aria-label="Module tủ bếp"></aside><div class="kb-views">' +
      '<div class="kb-insp"></div>' +
      '<section class="kb-card kb-drawcard"><h3>Mặt bằng + mặt đứng<small class="kb-info"></small></h3><div class="kb-draw"></div>' +
      '<details class="kb-warnbox"><summary></summary><ul class="kb-warn"></ul></details><button type="button" class="btn btn-primary btn-sm kb-fitbtn" data-act="fit" hidden></button></section></div>' +
      '<aside class="kb-side"><section class="kb-card"><h3>Bảng công năng</h3><div class="kb-sum"></div></section></aside></div>' +
      '<div class="kb-menu" role="menu" hidden></div>';
    const q = s => rootEl.querySelector(s), draw = q('.kb-draw'), menu = q('.kb-menu');

    // vừa 1 màn hình từ 1100 px trở lên: không cuộn trang, các cột tự cuộn; màn nhỏ để trang cuộn bình thường
    function fitScreen() {
      if (!rootEl.offsetParent) return;
      const on = innerWidth >= 1100 && innerHeight >= 560;
      rootEl.classList.toggle('is-fit', on);
      rootEl.style.height = on ? Math.max(520, innerHeight - rootEl.getBoundingClientRect().top - 26) + 'px' : '';
    }
    addEventListener('resize', fitScreen);
    function render() {
      const L = st.shape === 'L';
      if (!L) cur = 0;
      if (sel && (!walls(st)[sel.wi] || !st.walls[sel.wi][sel.row][sel.i])) sel = null;
      rootEl.querySelectorAll('[data-shape]').forEach(b => b.classList.toggle('is-on', b.dataset.shape === st.shape));
      rootEl.querySelectorAll('[data-len]').forEach(i => { i.value = st.walls[i.dataset.len].len; });
      q('[data-ceil]').value = st.ceil;
      q('[data-act=detail]').classList.toggle('is-on', det); q('[data-act=detail]').setAttribute('aria-pressed', det);
      q('.kb-len2').hidden = !L;
      rootEl.querySelectorAll('[data-opt]').forEach(b => b.classList.toggle('is-on', !!st.opt[b.dataset.opt] === (b.dataset.v === '1')));
      q('.kb-pal').innerHTML = (L ? '<div class="kb-seg kb-cur" role="group" aria-label="Thêm vào tường">' + [0, 1].map(i => '<button type="button" data-cur="' + i + '"' + (cur === i ? ' class="is-on"' : '') + '>Tường ' + (i + 1) + '</button>').join('') + '</div>' : '') +
        GROUPS.map(([g, label]) => '<h4>' + label + '</h4><div class="kb-pal-list kb-pal-' + g + '">' + Object.entries(TYPES).filter(([, t]) => t.g === g)
          .map(([k, t]) => '<button type="button" draggable="true" data-add="' + k + '" title="Kéo thả vào hình, hoặc bấm để thêm vào tường ' + (cur + 1) + '">' + t.name + '<small>' + t.w + '</small></button>').join('') + '</div>').join('');
      if (msel.length > 1) {
        const row = st.walls[sel.wi][sel.row], ix = msel.map(x => x.i).sort((a, b) => a - b), ok = ix.every((v, k) => !k || v === ix[k - 1] + 1);
        q('.kb-insp').innerHTML = '<b>Tường ' + (sel.wi + 1) + ' · ' + ROW_NAME[sel.row] + ' · đã chọn ' + msel.length + ' khối, tổng ' + sum(ix.map(i => row[i])) + ' mm</b>' +
          (ok ? '<button type="button" class="btn btn-primary btn-sm" data-merge>⊞ Gộp thành 1 khối</button>' : '<span class="kb-muted">Chỉ gộp được các khối liền nhau</span>') +
          '<button type="button" class="btn btn-outline btn-sm" data-del>✕ Xoá ' + msel.length + ' khối</button><span class="kb-muted">Ctrl + bấm để chọn thêm / bỏ chọn</span>';
      } else if (sel) {
        const it = st.walls[sel.wi][sel.row][sel.i];
        q('.kb-insp').innerHTML = '<b>Tường ' + (sel.wi + 1) + ' · ' + ROW_NAME[sel.row] + ' #' + (sel.i + 1) + '</b>' +
          '<select data-type aria-label="Loại tủ">' + Object.entries(TYPES).filter(([, t]) => ROW_OK[sel.row].includes(t.g)).map(([k, t]) => '<option value="' + k + '"' + (k === it.t ? ' selected' : '') + '>' + t.name + '</option>').join('') + '</select>' +
          '<label>Rộng <input type="number" data-w step="50" min="100" max="3000" value="' + it.w + '" list="kb-ws"> mm</label><datalist id="kb-ws">' + TYPES[it.t].ws.map(v => '<option value="' + v + '">').join('') + '</datalist>' +
          (it.t === 'tl' ? '<label>Tủ lạnh rộng <input type="number" data-fw step="10" min="400" max="1500" value="' + (it.w - FPAD) + '"></label><label>cao <input type="number" data-fh step="10" min="1200" max="2300" value="' + it.h + '"></label><label>sâu <input type="number" data-fd step="10" min="400" max="1000" value="' + it.d + '"> mm</label>' +
            '<input type="text" class="kb-paste" data-fpaste placeholder="Dán kích thước: 912 x 654 x 1780 mm / Cao 154.5 cm - Ngang 55.5 cm…" aria-label="Dán kích thước tủ lạnh">' : '') +
          '<button type="button" class="btn btn-outline btn-sm" data-move="-1" title="Dời sang trái">◀</button><button type="button" class="btn btn-outline btn-sm" data-move="1" title="Dời sang phải">▶</button>' +
          '<button type="button" class="btn btn-outline btn-sm" data-dup>⧉ Nhân đôi</button><button type="button" class="btn btn-outline btn-sm" data-del>✕ Xoá</button>';
      } else q('.kb-insp').innerHTML = '<span class="kb-muted">Chưa chọn tủ – bấm vào một tủ trên hình để sửa, chuột phải để đổi loại.</span>';
      const ws = warnings(st);
      q('.kb-warn').innerHTML = ws.map(x => '<li>' + esc(x) + '</li>').join('');
      q('.kb-warnbox').hidden = !ws.length; q('.kb-warnbox summary').textContent = '⚠ ' + ws.length + ' lưu ý';
      q('.kb-info').textContent = walls(st).map((w, wi) => 'Tường ' + (wi + 1) + ': ' + ['lo', 'up'].map(r => { const left = limit(st, wi, r) - sum(w[r]); return (r === 'lo' ? 'dưới ' : 'trên ') + sum(w[r]) + '/' + limit(st, wi, r) + (left > 0 ? ' (trống ' + left + ')' : left < 0 ? ' (thừa ' + -left + ')' : ''); }).join(', ')).join(' · ');
      draw.innerHTML = drawSvg(st, msel.length ? msel : sel, det);
      const ov = overOf(st), fb = q('.kb-fitbtn');
      fb.hidden = !ov.length; fb.textContent = '⤢ FIT – co ngăn chèn giữa cho vừa (thừa ' + Math.max(0, ...ov) + ' mm)';
      fitScreen();
      let k = 0;
      q('.kb-sum').innerHTML = '<table class="kb-table"><thead><tr><th>#</th><th>Tường</th><th>Khu</th><th>Module</th><th>Rộng</th></tr></thead><tbody>' +
        walls(st).flatMap((w, wi) => ['lo', 'up'].flatMap(r => w[r].filter(x => x.t !== 'trong').map(x => '<tr class="kb-w' + wi + '"><td>' + (++k) + '</td><td>' + (wi + 1) + '</td><td>' + (r === 'lo' ? 'Dưới' : 'Trên') + '</td><td>' + TYPES[x.t].name + '</td><td>' + x.w + '</td></tr>'))).join('') + '</tbody></table>';
    }
    function commit() {
      msel = [];
      tidy(st);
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
    const rowFor = (t, hint) => { const g = TYPES[t].g; return g === 'up' ? 'up' : g === 'gap' ? hint || 'lo' : 'lo'; };
    function insert(t, wi, row, at) {
      const list = st.walls[wi][row];
      at = Math.min(at, list.length);
      list.splice(at, 0, m(t));
      sel = {wi, row, i: at}; cur = wi;
      commit();
    }
    function delSel() {
      const list = st.walls[sel.wi][sel.row];
      (msel.length ? msel.map(x => x.i) : [sel.i]).sort((a, b) => b - a).forEach(i => list.splice(i, 1));
      sel = null; commit();
    }
    function add(t) {
      const row = rowFor(t, sel?.wi === cur ? sel.row : ''), list = st.walls[cur][row];
      insert(t, cur, row, sel && sel.wi === cur && sel.row === row ? sel.i + 1 : list.length);
    }
    async function share() {
      const link = location.origin + '/tu-bep#p=' + encode(st), text = client ? summary(st) + '\nLink phương án: ' + link : link;
      try { await navigator.clipboard.writeText(text); say(client ? 'Đã copy phương án – dán gửi lại GD HOME qua Zalo / tin nhắn.' : 'Đã copy link – gửi khách để khách tự chỉnh và chốt.'); }
      catch { window.prompt('Copy nội dung này:', text); }
    }

    // toạ độ con trỏ trong lớp hình (mặt bằng / mặt đứng) -> {wi, along: mm dọc tường, h: mm cao (mặt đứng)}
    function locate(layer, e, wiHint) {
      const svg = layer.ownerSVGElement, pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(layer.getScreenCTM().inverse()), W2 = st.walls[1].len;
      if (layer.dataset.layer === 'elev') return {wi: +layer.dataset.wall, along: p.x, h: st.ceil - p.y, p};
      const wi = wiHint ?? (st.shape === 'L' && p.x < D.lo + 100 && p.y > D.lo ? 1 : 0);
      return {wi, along: wi === 0 ? p.x : W2 - p.y, h: 0, p};
    }
    // điểm thả nằm trên tường nào (chữ L kéo được sang tường vuông góc)
    function hit(e) {
      for (const layer of draw.querySelectorAll('[data-layer]')) {
        const a = locate(layer, e), {x, y} = a.p;
        if (layer.dataset.layer === 'elev' ? x >= 0 && x <= st.walls[a.wi].len && y >= 0 && y <= st.ceil + 300
          : x >= -150 && y >= -150 && x <= st.walls[0].len + 150 && y <= (st.shape === 'L' ? st.walls[1].len : D.lo + 450)) return a;
      }
      return null;
    }
    // ---------- kéo tủ trên hình để đổi chỗ (mặt bằng và mặt đứng cùng chạy, tủ trên/dưới gắn theo) ----------
    draw.addEventListener('pointerdown', e => {
      const g = e.button === 0 && e.target.closest('[data-m]');
      if (!g) return;
      const wi = +g.dataset.wall, row = g.dataset.row, i = +g.dataset.i, layer = g.closest('[data-layer]');
      if (st.shape === 'L' && wi === 0 && row === 'lo' && i === 0) return;   // tủ góc đứng yên
      drag = {wi, row, i, layer, tied: tiedOf(st, wi, row, i), x: e.clientX, y: e.clientY, start: locate(layer, e, wi).along, d: 0, moved: false};
    });
    addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.moved = true;
      drag.d = locate(drag.layer, e, drag.wi).along - drag.start;
      const q = (r, i) => '[data-m][data-wall="' + drag.wi + '"][data-row="' + r + '"][data-i="' + i + '"]';
      draw.querySelectorAll([q(drag.row, drag.i), ...drag.tied.map(i => q(other(drag.row), i))].join(',')).forEach(g => {
        const plan2 = g.closest('[data-layer]').dataset.layer === 'plan' && drag.wi === 1;
        g.setAttribute('transform', plan2 ? 'translate(0 ' + n(-drag.d) + ')' : 'translate(' + n(drag.d) + ' 0)');
        g.classList.add('is-drag');
      });
    });
    addEventListener('pointerup', e => {
      if (!drag) return;
      const d = drag;
      drag = null;
      if (!d.moved) return;
      swallowClick = true; setTimeout(() => { swallowClick = false; }, 0);
      const s = spans(st.walls[d.wi][d.row])[d.i], to = st.shape === 'L' ? hit(e) : null;
      const dwi = to && to.wi !== d.wi ? to.wi : d.wi;
      sel = {wi: dwi, row: d.row, i: relocate(st, d.wi, d.row, d.i, dwi, dwi === d.wi ? s.x + s.w / 2 + d.d : to.along)}; cur = dwi;
      commit();
    });
    // ---------- kéo module từ danh sách thả vào hình ----------
    rootEl.addEventListener('dragstart', e => { const b = e.target.closest?.('[data-add]'); if (b) { e.dataTransfer.setData('text/x-kb', b.dataset.add); e.dataTransfer.effectAllowed = 'copy'; } });
    draw.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('text/x-kb')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
    draw.addEventListener('drop', e => {
      const t = e.dataTransfer.getData('text/x-kb'), layer = e.target.closest?.('[data-layer]') || draw.querySelector('[data-layer=plan]');
      if (!TYPES[t]) return;
      e.preventDefault();
      const at = locate(layer, e), row = rowFor(t, at.h > (lv(st).mat + lv(st).upB) / 2 ? 'up' : 'lo');
      insert(t, at.wi, row, indexAt(st.walls[at.wi][row], at.along));
    });
    // ---------- chuột phải: đổi loại, rồi chọn kích thước ----------
    function openMenu(x, y, step) {
      const it = st.walls[sel.wi][sel.row][sel.i], T = TYPES[it.t];
      menu.innerHTML = step === 'w'
        ? '<div class="kb-menu-h">' + T.name + ' – chọn rộng (mm)</div><div class="kb-menu-ws">' + T.ws.map(v => '<button type="button" data-menu-w="' + v + '"' + (v === it.w ? ' class="is-on"' : '') + '>' + v + '</button>').join('') + '</div>'
        : '<div class="kb-menu-h">Đổi sang loại</div>' + Object.entries(TYPES).filter(([, t]) => ROW_OK[sel.row].includes(t.g))
          .map(([k, t]) => '<button type="button" data-menu-type="' + k + '"' + (k === it.t ? ' class="is-on"' : '') + '>' + t.name + '<small>' + (t.ws.length > 1 ? t.ws[0] + '–' + t.ws.at(-1) : t.w) + '</small></button>').join('');
      menu.hidden = false;
      if (x != null) { menu.style.left = Math.min(x, innerWidth - 250) + 'px'; menu.style.top = Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 8)) + 'px'; }
    }
    const closeMenu = () => { menu.hidden = true; };
    draw.addEventListener('contextmenu', e => {
      const g = e.target.closest('[data-m]');
      if (!g) return;
      e.preventDefault();
      sel = {wi: +g.dataset.wall, row: g.dataset.row, i: +g.dataset.i}; cur = sel.wi;
      render();
      openMenu(e.clientX, e.clientY);
    });
    menu.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || !sel) return;
      const it = st.walls[sel.wi][sel.row][sel.i];
      if (b.dataset.menuType) {
        retype(it, b.dataset.menuType); commit();
        if (TYPES[it.t].ws.length > 1) openMenu(null, null, 'w'); else closeMenu();
      } else if (b.dataset.menuW) { resize(st, sel.wi, sel.row, sel.i, +b.dataset.menuW); commit(); closeMenu(); }
    });
    document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); }, true);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeMenu();
      if (e.key === 'Delete' && sel && rootEl.offsetParent && !e.target.closest?.('input, select, textarea')) delSel();
    });

    rootEl.addEventListener('click', e => {
      if (swallowClick) return;
      const t = e.target, b = t.closest('button');
      if (menu.contains(t)) return;
      if (b?.dataset.shape) { if (b.dataset.shape === 'L' && encode(st) === encode(sample())) st = sampleL(); else st.shape = b.dataset.shape; sel = null; return commit(); }
      if (b?.dataset.opt) { st.opt[b.dataset.opt] = b.dataset.v === '1'; return commit(); }
      if (b?.dataset.cur) { cur = +b.dataset.cur; return render(); }
      if (b?.dataset.add) return add(b.dataset.add);
      if (b?.dataset.act === 'reset') { st = normalize(Object.assign(sample(), {opt: st.opt})); sel = null; return commit(); }
      if (b?.dataset.act === 'print') return window.print();
      if (b?.dataset.act === 'detail') { det = !det; try { localStorage.setItem(DKEY, det ? '1' : '0'); } catch { /* chỉ phiên này */ } return render(); }
      if (b?.dataset.act === 'share') return share();
      if (sel && b?.dataset.move) { const list = st.walls[sel.wi][sel.row], j = sel.i + +b.dataset.move; if (j < 0 || j >= list.length) return; [list[sel.i], list[j]] = [list[j], list[sel.i]]; sel.i = j; return commit(); }
      if (sel && b?.hasAttribute('data-dup')) { const list = st.walls[sel.wi][sel.row]; list.splice(sel.i + 1, 0, {...list[sel.i]}); sel.i++; return commit(); }
      if (sel && b?.hasAttribute('data-del')) return delSel();
      if (sel && b?.hasAttribute('data-merge')) { const i = merge(st, sel.wi, sel.row, msel.map(x => x.i)); if (i >= 0) sel = {wi: sel.wi, row: sel.row, i}; return commit(); }
      if (b?.dataset.act === 'fit') { autoFit(st); return commit(); }
      const g = t.closest('[data-m]');
      if (g) {
        const s = {wi: +g.dataset.wall, row: g.dataset.row, i: +g.dataset.i};
        if ((e.ctrlKey || e.metaKey) && sel && sel.wi === s.wi && sel.row === s.row) {
          const list = msel.length ? msel : [sel], j = list.findIndex(x => x.i === s.i);
          if (j >= 0) list.splice(j, 1); else list.push(s);
          msel = list.length > 1 ? list : []; sel = list.at(-1) || null;
        } else { msel = []; sel = s; }
        cur = s.wi; return render();
      }
      const layer = t.closest('[data-layer=elev]');
      if (layer && cur !== +layer.dataset.wall) { cur = +layer.dataset.wall; render(); }
    });
    rootEl.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.len) { st.walls[t.dataset.len].len = clamp(t.value, 600, 9000); return commit(); }
      if (t.hasAttribute('data-ceil')) { st.ceil = clamp(t.value, 2200, 4500); return commit(); }
      // tủ lạnh: nhập rộng tủ lạnh -> thùng tràn ra theo (2 hồi + 2 khe), tủ trên gắn gióng theo
      if (sel && t.hasAttribute('data-fw')) { resize(st, sel.wi, sel.row, sel.i, clamp(t.value, 400, 1500) + FPAD); return commit(); }
      if (sel && t.hasAttribute('data-fd')) { st.walls[sel.wi][sel.row][sel.i].d = clamp(t.value, 400, 1000); return commit(); }
      if (sel && t.hasAttribute('data-fpaste')) {
        const z = parseSize(t.value), it = st.walls[sel.wi][sel.row][sel.i];
        if (!z) return say('Chưa đọc được kích thước – cần đủ 3 số ngang, sâu, cao.');
        resize(st, sel.wi, sel.row, sel.i, clamp(z.w, 400, 1500) + FPAD); it.h = clamp(z.h, 1200, 2300); it.d = clamp(z.d, 400, 1000);
        say('Tủ lạnh ' + z.w + ' × ' + z.d + ' × ' + z.h + ' mm (ngang × sâu × cao)'); return commit();
      }
      if (sel && t.hasAttribute('data-fh')) { st.walls[sel.wi][sel.row][sel.i].h = clamp(t.value, 1200, 2300); return commit(); }
      if (sel && t.hasAttribute('data-type')) { retype(st.walls[sel.wi][sel.row][sel.i], t.value); return commit(); }
      if (sel && t.hasAttribute('data-w')) { resize(st, sel.wi, sel.row, sel.i, clamp(t.value, 100, 3000)); return commit(); }
    });
    render();
    return {get state() { return st; }};
  }

  const api = {TYPES, H, D, FPAD, lv, parseSize, snapGaps, sample, sampleL, normalize, merge, autoFit, encode, decode, warnings, summary, limit, indexAt, move, retype, fit, fixCorner, tiedOf, relocate, resize, mount};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.GDKitchen = api;
    // trang khách /tu-bep tự gắn khi tải xong
    document.addEventListener('DOMContentLoaded', () => { const el = document.getElementById('kb-root'); if (el) mount(el, {mode: 'client'}); });
  }
})(typeof window !== 'undefined' ? window : globalThis);
