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
    // lò âm chỉ 600: thùng rộng hơn thì 2 bên nẹp bù, ngăn kéo trên chạy suốt
    lo: {g: 'lo', name: 'Lò nướng âm dưới', s: 'Lò', w: 600, ws: [600, 650, 700, 750, 800, 900], f: 'oven'},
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
  const SHAPES = {I: 'chữ I', L: 'chữ L', U: 'chữ U', II: 'song song 2 vế'};
  const ROW_NAME = {lo: 'Tủ dưới / tủ cao', up: 'Tủ trên'};
  const KEY = 'gd-tu-bep';
  const EL = st => st.ceil + 1300;
  const TW = 140, GW = TW;   // tường dày 140; 2 mặt đứng gặp nhau ở góc kẹp sát tường cắt ở giữa   // khoảng dời mặt đứng ra khỏi mặt bằng (mm trên hình): sàn mặt đứng cách tường mặt bằng 1300 (chỗ cho dim)
  const clamp = (v, a, b) => Math.min(b, Math.max(a, Math.round(+v || 0)));
  const m = (t, w) => t === 'tl' ? {t, w: w || TYPES[t].w, h: H.fridge, d: H.fdepth} : {t, w: w || TYPES[t].w};
  const TLW = TYPES.tl.w;
  // cao độ theo phương án: mặt bếp theo máy rửa bát, đáy tủ trên = mặt bếp + 600, đỉnh tủ = trần - trương
  function lv(st) {
    const mat = Math.max(H.mat, ...act(st).flatMap(wi => st.walls[wi].lo.map(x => TYPES[x.t].mat || 0)));
    return {mat, upB: mat + H.hop, top: st.ceil - H.cap};
  }

  // mẫu chữ L: tủ góc ở góc, tủ lạnh sang tường 2; tủ trên tường 1 bắt đầu sau mặt cắt tủ trên tường 2 (350)
  const OPT0 = () => ({khe: false, lot: false, pano: false});
  // tường 3 (chữ U) và đảo dùng khi bật; đảo chỉ có tủ dưới
  const EXTRA = () => [{len: 2400, lo: [m('canh'), m('nk', 600)], up: [m('tc'), m('tc', 600)]}, {len: 1800, lo: [m('nk', 600), m('canh', 600), m('canh', 600)], up: []}];
  const sampleL = () => ({shape: 'L', ceil: H.ceil, opt: OPT0(), walls: [
    {len: 3200, lo: [m('goc'), m('chau'), m('nk'), m('bep', 700)], up: [m('tcg', 1075), m('say'), m('tc', 625), m('hut')]},
    {len: 2400, lo: [m('tl'), m('kho'), m('nk', 450)], up: [m('trong', TLW + 450), m('tc', 450)]}, ...EXTRA(),
  ], island: false, aisle: 1200});
  // mẫu chữ U: chậu + máy rửa bát tường 1, tủ lạnh tường 2, bếp nấu tường 3 (tam giác bếp)
  const sampleU = () => ({shape: 'U', ceil: H.ceil, opt: OPT0(), island: false, aisle: 1200, walls: [
    {len: 3600, lo: [m('goc'), m('chau'), m('mrb'), m('nk', 500)], up: [m('tcg', 1075), m('say'), m('tc', 600), m('tc', 775)]},
    {len: 2400, lo: [m('tl'), m('kho'), m('nk', 450)], up: [m('trong', TLW + 450), m('tc', 450)]},
    {len: 2400, lo: [m('goc'), m('bep'), m('nk', 550)], up: [m('tcg', 1100), m('hut'), m('tc', 600)]}, EXTRA()[1],
  ]});
  const sample = () => ({shape: 'I', ceil: H.ceil, opt: OPT0(), walls: [
    {len: 3200, lo: [m('tl'), m('chau'), m('nk'), m('bep')], up: [m('trong', TLW + 25), m('say'), m('tc', 675), m('hut')]},
    {len: 2400, lo: [m('kho'), m('canh'), m('nk', 500)], up: [m('trong', 450), m('tc'), m('tc', 600)]}, ...EXTRA(),
  ], island: false, aisle: 1200});
  // Dữ liệu từ link/bộ nhớ: chỉ nhận loại tủ đã biết, số đo trong khoảng hợp lý (link ai cũng sửa được)
  function normalize(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const row = (list, r) => (Array.isArray(list) ? list : []).slice(0, 40)
      .filter(x => TYPES[x?.t] && ROW_OK[r].includes(TYPES[x.t].g)).map(x => x.t === 'tl' ? {t: x.t, w: clamp(x.w, 500, 3000), h: clamp(x.h || H.fridge, 1200, 2300), d: clamp(x.d || H.fdepth, 400, 1000)} : {t: x.t, w: clamp(x.w, x.t === 'trong' ? 10 : 100, 3000)});
    const walls = [0, 1, 2, 3].map(i => {
      const w = (Array.isArray(src.walls) && src.walls[i]) || {};
      return {len: clamp(w.len || [3200, 2400, 2400, 1800][i], 600, 9000), lo: row(w.lo, 'lo'), up: i === 3 ? [] : row(w.up, 'up')};
    });
    const op = src.opt || {}, opt = {khe: !!op.khe, lot: !!op.lot, pano: !!op.pano}, shape = Object.hasOwn(SHAPES, src.shape) ? src.shape : 'I';
    const ow = src.own || {}, own = {a: ow.a === 1 ? 1 : 0, b: ow.b === 0 ? 0 : 2};
    return tidy({shape, ceil: clamp(src.ceil || H.ceil, 2200, 4500), walls, opt, own, island: !!src.island && shape !== 'II', aisle: clamp(src.aisle || 1200, 800, 3000), ix: src.ix == null || src.ix === '' ? null : clamp(src.ix, 0, 9000)});
  }
  const pack = row => row.map(x => x.t + '.' + x.w + (x.h ? '.' + x.h + '.' + x.d : '')).join(',');
  const unpack = s => String(s || '').split(',').filter(Boolean).map(x => { const [t, w, h, d] = x.split('.'); return {t, w: +w, h: +h || 0, d: +d || 0}; });
  function encode(st) {
    const op = st.opt || {};
    return btoa(JSON.stringify({s: st.shape, c: st.ceil, o: (op.khe ? 1 : 0) | (op.lot ? 2 : 0) | (op.pano ? 4 : 0), i: st.island ? 1 : 0, a: st.aisle, x: st.ix ?? undefined, g: (st.own?.a === 1 ? 1 : 0) | (st.own?.b === 0 ? 2 : 0), w: st.walls.map(w => [w.len, pack(w.lo), pack(w.up)])})).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decode(code) {
    try {
      const o = JSON.parse(atob(String(code).replace(/-/g, '+').replace(/_/g, '/')));
      return normalize({shape: o.s, ceil: o.c, opt: {khe: o.o & 1, lot: o.o & 2, pano: o.o & 4}, island: o.i, aisle: o.a, ix: o.x, own: {a: o.g & 1 ? 1 : 0, b: o.g & 2 ? 0 : 2}, walls: (o.w || []).map(w => ({len: w[0], lo: unpack(w[1]), up: unpack(w[2])}))});
    } catch { return null; }
  }

  // dãy tủ đang dùng: 0-2 tường, 3 đảo. Song song: tường 2 là dãy đối diện tường 1
  const act = st => ({I: [0], L: [0, 1], U: [0, 1, 2], II: [0, 1]}[st.shape] || [0]).concat(st.island ? [3] : []);
  // góc (nhìn từ trong bếp): cs – đầu trái là góc, tủ góc liên hoàn của dãy này lấp ô góc; ce – đầu phải bị tủ dãy kia che (trừ 600 / 350)
  // chữ L: tường 1 cs, tường 2 ce; chữ U: tường 1 cả hai, tường 2 ce, tường 3 cs
  // Tường giữ góc (st.own): a – góc tường 1/tường 2 (0: tường 1 giữ, 1: tường 2 giữ); b – góc tường 1/tường 3 chữ U (2: tường 3 giữ, 0: tường 1 giữ).
  // cs / cE: tủ góc liên hoàn ở đầu / cuối dãy; vS / ce: đầu / cuối dãy bị tủ dãy kia che (đầu bị che giữ bằng 1 khoảng trống khoá p rộng 600 / 350)
  const LU = st => st.shape === 'L' || st.shape === 'U', oa = st => st.own?.a === 1 ? 1 : 0, ob = st => st.own?.b === 0 ? 0 : 2;
  const cs = (st, wi) => (LU(st) && wi === 0 && oa(st) === 0) || (st.shape === 'U' && wi === 2 && ob(st) === 2);
  const cE = (st, wi) => (LU(st) && wi === 1 && oa(st) === 1) || (st.shape === 'U' && wi === 0 && ob(st) === 0);
  const vS = (st, wi) => (LU(st) && wi === 0 && oa(st) === 1) || (st.shape === 'U' && wi === 2 && ob(st) === 0);
  const ce = (st, wi) => (LU(st) && wi === 1 && oa(st) === 0) || (st.shape === 'U' && wi === 0 && ob(st) === 2);
  const nbS = (st, wi) => !(cs(st, wi) || vS(st, wi)) ? -1 : wi === 2 ? 0 : 1;   // dãy vuông góc ở đầu góc
  const nbE = (st, wi) => !(ce(st, wi) || cE(st, wi)) ? -1 : wi === 0 ? 2 : 0;
  const WN = wi => wi === 3 ? 'Đảo' : 'Tường ' + (wi + 1);
  const limit = (st, wi, r) => st.walls[wi].len - (ce(st, wi) ? D[r] : 0);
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
    const free = row.filter(x => !keep.includes(x) && !TYPES[x.t].corner && !x.p);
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
    for (const wi of [0, 1, 2]) {
      // đầu bị che: khoảng trống khoá ở đầu hàng; bỏ khoá thừa (đổi tường giữ góc, kéo thả, đổi loại)
      for (const r of ['lo', 'up']) {
        const row = st.walls[wi][r];
        for (let k = row.length - 1; k >= 0; k--) if (row[k].p && (k > 0 || row[k].t !== 'trong' || !vS(st, wi))) { if (row[k].t === 'trong') row.splice(k, 1); else delete row[k].p; }
        if (vS(st, wi) && (row.length || r === 'lo')) { if (row[0]?.t === 'trong') Object.assign(row[0], {w: D[r], p: 1}); else row.unshift({t: 'trong', w: D[r], p: 1}); }
      }
      if (cs(st, wi)) cornerStart(st, wi);
      if (cE(st, wi)) cornerEnd(st, wi);   // chữ U tường 1 có thể giữ cả 2 góc
      if (!cs(st, wi) && !cE(st, wi) && LU(st)) for (const x of [...st.walls[wi].lo, ...st.walls[wi].up]) if (TYPES[x.t].corner) retype(x, {goc: 'canh', gock: 'xoong', tcg: 'tc'}[x.t]);   // tường thôi giữ góc
    }
    // dãy có đầu phải bị che: tủ cuối (sát mặt cắt tủ dãy kia) nới ra khớp mặt cắt nếu chỉ hở ≤ 450
    for (const wi of [0, 1]) if (ce(st, wi)) for (const r of ['lo', 'up']) {
      const list = st.walls[wi][r], last = list.at(-1), left = limit(st, wi, r) - sum(list);
      if (last && last.t !== 'trong' && TYPES[last.t].g !== 'tall' && left > 0 && left <= H.door) last.w += left;
    }
    return st;
  }
  function cornerStart(st, wi) {
    const row = st.walls[wi].lo, k = row.findIndex(x => TYPES[x.t].corner);
    if (k > 0) row.unshift(row.splice(k, 1)[0]);
    if (k < 0) { row.unshift(m('goc')); fit(row, limit(st, wi, 'lo')); }
    if (row[0].w < TYPES.goc.w) row[0].w = TYPES.goc.w;
    // tủ trên tường 1: đầu hàng luôn là tủ trên góc (350 khuất + nẹp 50 + cánh ≥ 300); kéo tủ khác vào đầu hàng thì đứng sau tủ góc.
    // Phương án cũ (khoảng trống góc + tủ kế bên) gộp thành tủ trên góc
    const up = st.walls[wi].up, kc = up.findIndex(x => TYPES[x.t].corner), MIN = D.up + H.nep + 300;
    if (kc > 0) up.unshift(up.splice(kc, 1)[0]);
    else if (kc < 0 && up.length) {
      if (up[0].t === 'trong') { up[0].t = 'tcg'; if (up[1]?.t === 'tc') up[0].w += up.splice(1, 1)[0].w; }
      else if (up[0].t === 'tc') up[0].t = 'tcg';
      else up.unshift({t: 'tcg', w: MIN});
    }
    if (up[0] && up[0].w < MIN) { const d = MIN - up[0].w; up[0].w = MIN; if (up[1] && !TYPES[up[1].t].axis && up[1].w - d >= 200) up[1].w -= d; }
  }
  // tủ góc ở cuối dãy (tường kia nhường góc): soi gương cornerStart
  function cornerEnd(st, wi) {
    const k0 = cs(st, wi) ? 1 : 0, row = st.walls[wi].lo, k = row.findLastIndex((x, i) => i >= k0 && TYPES[x.t].corner);
    if (k >= 0 && k < row.length - 1) row.push(row.splice(k, 1)[0]);
    if (k < 0) { row.push(m('goc')); fit(row, limit(st, wi, 'lo')); }
    if (row.at(-1).w < TYPES.goc.w) row.at(-1).w = TYPES.goc.w;
    const up = st.walls[wi].up, kc = up.findLastIndex((x, i) => i >= k0 && TYPES[x.t].corner), MIN = D.up + H.nep + 300;
    if (kc >= 0 && kc < up.length - 1) up.push(up.splice(kc, 1)[0]);
    else if (kc < 0 && up.length) {
      const z = up.at(-1);
      if (z.t === 'trong') { z.t = 'tcg'; if (up.at(-2)?.t === 'tc') z.w += up.splice(-2, 1)[0].w; }
      else if (z.t === 'tc') z.t = 'tcg';
      else up.push({t: 'tcg', w: MIN});
    }
    const z = up.at(-1), y = up.at(-2);
    if (z && z.w < MIN) { const d = MIN - z.w; z.w = MIN; if (y && !TYPES[y.t].axis && y.w - d >= 200) y.w -= d; }
  }
  // tủ trên tự lấp khoảng trống: lẻ < 200 thì tủ bên cạnh nới ra bắt vào (ưu tiên bên trái; giá bát / hút mùi giữ rộng nên không nới);
  // ≥ 200 mà nằm trọn trên tủ dưới thì thành tủ trên cánh mở cùng rộng. Khoảng trống trên tủ cao / khoảng trống dưới / góc chữ L giữ nguyên.
  function snapGaps(st) {
    st.walls.forEach((w, wi) => {
      for (let k = w.up.length - 1; k >= 0; k--) {
        const g = w.up[k];
        if (g.t !== 'trong' || g.p || (cs(st, wi) && k === 0) || (cE(st, wi) && k === w.up.length - 1)) continue;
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
    if (dwi === 3 && r === 'up') return i;
    const o = other(r), src = st.walls[wi], dst = st.walls[dwi], s = spans(src[r])[i], d = along - s.x - s.w / 2;
    const it = src[r][i], tied = (dwi === 3 && dwi !== wi ? [] : tiedOf(st, wi, r, i)).map(k => [src[o][k], spans(src[o])[k]]), pairs = pairsAll(st);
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
  // chia đều tổng rộng các khối đã chọn (giữ tổng, lệch tối đa 1 mm), tủ trên gắn đi theo
  function even(st, wi, r, idxs) {
    const row = st.walls[wi][r], items = idxs.map(i => row[i]).filter(Boolean), n = items.length, tot = sum(items), pairs = pairsAll(st);
    items.forEach((x, k) => { x.w = Math.floor(tot * (k + 1) / n) - Math.floor(tot * k / n); });
    realign(st, pairs); tidy(st);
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
    act(st).forEach(wi => { const w = st.walls[wi];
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
  const overOf = st => act(st).flatMap(wi => ['lo', 'up'].map(r => sum(st.walls[wi][r]) - limit(st, wi, r))).filter(v => v > 0);
  // đảo nằm giữa khoảng trống trước tường 1 (chữ L/U trừ phần dãy vuông góc); free: lối đi mỗi đầu đảo
  // ix: lối đi đầu trái đảo (đo từ mặt tủ tường 2, chữ I từ đầu tường 1); null = đảo ở giữa
  function islX(st) {
    const W1 = st.walls[0].len, a = st.shape === 'L' || st.shape === 'U' ? D.lo : 0, b = st.shape === 'U' ? W1 - D.lo : W1, room = b - a - st.walls[3].len;
    const l = st.ix ?? Math.round(room / 2);
    return {x0: a + l, free: Math.min(l, room - l), l, r: room - l, a, b};
  }

  function warnings(st) {
    const out = [];
    act(st).forEach(wi => { const w = st.walls[wi];
      for (const r of ['lo', 'up']) { const over = sum(w[r]) - limit(st, wi, r); if (over > 0) out.push(WN(wi) + ': ' + ROW_NAME[r].toLowerCase() + ' dài quá ' + over + ' mm'); }
      const talls = spans(w.lo).filter(s => TYPES[s.t].g === 'tall');
      spans(w.up).forEach(s => { if (TYPES[s.t].g === 'up' && talls.some(t => s.x < t.x + t.w && t.x < s.x + s.w)) out.push(WN(wi) + ': ' + TYPES[s.t].name + ' chồng lên tủ cao'); });
      const hood = spans(w.up).find(s => s.t === 'hut'), hob = spans(w.lo).find(s => s.t === 'bep');
      const T = WN(wi) + ': ', lo = spans(w.lo), mid = x => x.x + x.w / 2, find = t => lo.find(x => x.t === t);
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
    act(st).filter(wi => ce(st, wi)).forEach(wi => {
      const end = st.walls[wi].lo.filter(x => x.t !== 'trong').at(-1), T2 = WN(wi) + ': ';
      if (end && TYPES[end.t].g === 'tall') out.push(T2 + TYPES[end.t].name + ' sát góc – chặn mặt bếp góc, nên dời ra đầu kia');
      if (end && ['mrb', 'mrbn', 'lo'].includes(end.t)) out.push(T2 + TYPES[end.t].name + ' sát góc – cánh mở xuống vướng tủ góc, nên cách góc 1 tủ');
    });
    if ((st.shape === 'II' || st.island) && st.aisle < 900) out.push('Lối đi giữa 2 dãy tủ ' + st.aisle + ' mm hẹp – nên 1000–1200');
    if (st.island) { const I = islX(st), f = st.shape === 'U' ? I.free : st.shape === 'L' ? I.l : Math.min(I.l, I.r) < 0 ? -1 : 900; if (f < 900) out.push('Lối đi đầu đảo chỉ ' + Math.max(0, f) + ' mm, nên ≥ 900 – rút ngắn đảo hoặc chỉnh "Đầu đảo trái"'); }
    if (st.opt?.khe && st.opt?.lot) out.push('Cánh lọt hồi thường dùng tay nắm – khe móc hợp với cánh phủ hồi');
    const all = act(st).flatMap(wi => st.walls[wi].lo.map(x => x.t));
    if (!all.includes('chau')) out.push('Chưa có tủ chậu rửa');
    if (!all.includes('bep')) out.push('Chưa có tủ bếp nấu');
    return out;
  }

  function summary(st) {
    const op = st.opt || {}, lines = ['PHƯƠNG ÁN CÔNG NĂNG TỦ BẾP – ' + SHAPES[st.shape] + (st.island ? ' + bàn đảo' : '') + (st.shape === 'II' || st.island ? ' · lối đi ' + st.aisle : '') + ' · trần ' + st.ceil + ' · mặt bếp ' + lv(st).mat + ' mm',
      'Cánh: ' + (op.lot ? 'lọt hồi' : 'phủ hồi') + ' · ' + (op.pano ? 'huỳnh pano' : 'phẳng') + ' · ' + (op.khe ? 'khe móc (không tay nắm)' : 'cánh mở núm, ngăn kéo tay nắm ngang')];
    act(st).forEach(wi => { const w = st.walls[wi];
      lines.push(WN(wi) + ' (dài ' + w.len + ' mm)');
      for (const r of ['lo', 'up']) lines.push('  ' + ROW_NAME[r] + ': ' + (w[r].map(x => TYPES[x.t].name + ' ' + x.w + (x.t === 'tl' ? ' (tủ lạnh ngang ' + (x.w - FPAD) + ' × sâu ' + x.d + ' × cao ' + x.h + ')' : '')).join(' · ') || '—'));
    });
    const warn = warnings(st);
    if (warn.length) lines.push('Lưu ý: ' + warn.join('; '));
    return lines.join('\n');
  }

  // ---------- vẽ SVG (đơn vị mm) ----------
  const n = v => Math.round(v);
  // kích thước theo toạ độ SVG (y xuống): o 'h' đo theo x, đường kích thước nằm ở y = at; 'v' đo theo y, đường ở x = at.
  // data-d giữ toạ độ để nút Copy AutoCAD dựng DIMLINEAR thật (AutoCAD tự ghi số)
  function dim(x1, y1, x2, y2, o, at, fs = 55) {
    const v = Math.round(o === 'h' ? Math.abs(x2 - x1) : Math.abs(y2 - y1)), L = (a, b, c, d) => '<line x1="' + n(a) + '" y1="' + n(b) + '" x2="' + n(c) + '" y2="' + n(d) + '"/>', k = 16;
    if (!v) return '';
    const a = o === 'h'
      ? [L(x1, at, x2, at), L(x1, y1, x1, at), L(x2, y2, x2, at), L(x1 - k, at + k, x1 + k, at - k), L(x2 - k, at + k, x2 + k, at - k), '<text x="' + n((x1 + x2) / 2) + '" y="' + n(at - 14) + '" style="font-size:' + fs + 'px">' + v + '</text>']
      : [L(at, y1, at, y2), L(x1, y1, at, y1), L(x2, y2, at, y2), L(at - k, y1 + k, at + k, y1 - k), L(at - k, y2 + k, at + k, y2 - k), '<text x="' + n(at - 14) + '" y="' + n((y1 + y2) / 2) + '" style="font-size:' + fs + 'px" transform="rotate(-90 ' + n(at - 14) + ' ' + n((y1 + y2) / 2) + ')">' + v + '</text>'];
    return '<g class="kb-dg" data-d="' + [x1, y1, x2, y2, at].map(n).join(' ') + ' ' + o + '">' + a.join('') + '</g>';
  }
  // chuỗi kích thước qua các điểm (đã sắp xếp), cùng cao độ / cùng mép
  const chainH = (xs, y, at, fs) => xs.slice(1).map((x, i) => dim(xs[i], y, x, y, 'h', at, fs)).join('');
  const chainV = (ys, x, at, fs) => ys.slice(1).map((y, i) => dim(x, ys[i], x, y, 'v', at, fs)).join('');
  const uniq = a => [...new Set(a.map(Math.round))].sort((p, q) => p - q);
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
      const a = [], O = st.opt || {};
      if (!f) return '';
      // mặt cánh: phủ hồi sát nhau, không khe; lọt hồi lùi vào trong hồi 18, giữa 2 cánh cùng khoang không có hồi (iL/iR/iB/iT: cạnh giáp cánh cùng khoang).
      // Khe móc: rãnh 20 ở mép tay nắm thay cho núm / tay nắm. Huỳnh pano thêm khung trong
      const OUT = O.lot ? H.panel : 0;
      const face = (dx, dw, b0, b1, iL, iR, iB, iT) => {
        const l = iL ? 0 : OUT, r = iR ? 0 : OUT, b = iB ? 0 : OUT, t = iT ? 0 : OUT, f = {x: dx + l, y: b0 + b, w: dw - l - r, h: b1 - b0 - b - t};
        a.push(R(f.x, f.y, f.w, f.h, 'kb-door'));
        f.p = 120;
        if (O.pano && f.w > 150 && f.h > 150) { const p = f.p = Math.min(70, f.w / 5, f.h / 5); a.push(R(f.x + p, f.y + p, f.w - 2 * p, f.h - 2 * p, 'kb-door kb-pano')); }
        return f;
      };
      const kheH = (f, top) => { if (O.khe) a.push(R(f.x, top ? f.y + f.h - 20 : f.y, f.w, 20, 'kb-khe')); };
      const vat = f => { if (O.khe) a.push(Ln(f.x, f.y + 12, f.x + f.w, f.y + 12, 'kb-vat')); };   // cánh móc vát mép dưới
      const kheV = (f, left) => { if (O.khe) a.push(R(left ? f.x : f.x + f.w - 20, f.y, 20, f.h, 'kb-khe')); };
      const knob = (cx, cy) => { if (!O.khe) a.push('<circle cx="' + n(cx) + '" cy="' + n(Y(cy)) + '" r="15" class="kb-knob"/>'); };
      const bar = (x1, y1, x2, y2) => { if (!O.khe) a.push(Ln(x1, y1, x2, y2, 'kb-handle')); };
      // cánh mở: tay nắm phía mở; kí hiệu nét đứt từ 2 góc phía tay nắm về giữa cạnh bản lề
      const door = (dx, dw, b0, b1, side, low, iL, iR) => {
        const fc = face(dx, dw, b0, b1, iL, iR);
        if (!up && !low && b1 - b0 > 1000) kheV(fc, side === 'l'); else if (up) vat(fc); else kheH(fc, !low);
        const c = fc.p / 2, xh = side === 'l' ? fc.x : fc.x + fc.w, xg = side === 'l' ? fc.x + fc.w : fc.x;
        knob(side === 'l' ? fc.x + c : fc.x + fc.w - c, up || low ? fc.y + c : b1 - b0 > 1000 ? b0 + 800 : fc.y + fc.h - c);
        a.push(sym(['M', xh, fc.y], ['L', xg, fc.y + fc.h / 2], ['L', xh, fc.y + fc.h]));
      };
      // số cánh theo rộng khoang: ≤ 450 một cánh, rộng hơn chia đều mỗi cánh ≤ 500 (không cánh nào < 200)
      // 1 cánh sát góc chữ L: bản lề phía góc (hinge 'r' = bản lề phải, tay nắm trái); kk: ép số cánh
      const doors = (dx, dw, b0, b1, low, kk) => { const k = kk || (dw <= H.door ? 1 : Math.ceil(dw / 500)), lw = dw / k; for (let i = 0; i < k; i++) door(dx + i * lw, lw, b0, b1, k === 1 ? (hinge === 'r' ? 'l' : 'r') : i % 2 === 0 ? 'r' : 'l', low, i > 0, i < k - 1); };
      // cánh kéo (ngăn kéo / giá kéo): tay nắm ngang mép trên, kí hiệu nét đứt chéo
      const pull = (dx, dw, b0, b1, iB, iT) => {
        const fc = face(dx, dw, b0, b1, false, false, iB, iT), hy = up ? fc.y + fc.p / 2 : fc.y + fc.h - fc.p / 2, hw = Math.min(90, dw / 4);
        kheH(fc, !up); bar(dx + dw / 2 - hw, hy, dx + dw / 2 + hw, hy);
        a.push(sym(['M', fc.x, fc.y], ['L', fc.x + fc.w, fc.y + fc.h], ['M', fc.x, fc.y + fc.h], ['L', fc.x + fc.w, fc.y]));
      };
      const drawers = (k, dx, dw, b0, b1) => { const hh = (b1 - b0) / k; for (let i = 0; i < k; i++) pull(dx, dw, b0 + i * hh, b0 + (i + 1) * hh, i > 0, i < k - 1); };
      // cánh nâng: tay nắm ngang mép dưới, kí hiệu nét đứt từ 2 góc dưới lên giữa cạnh trên
      const lift = (dx, dw, b0, b1, iB, iT, base) => {
        const fc = face(dx, dw, b0, b1, false, false, iB, iT), by = base ?? fc.y;
        vat(fc); bar(dx + dw / 2 - 90, fc.y + fc.p / 2, dx + dw / 2 + 90, fc.y + fc.p / 2);
        a.push(sym(['M', fc.x, by], ['L', fc.x + fc.w / 2, fc.y + fc.h], ['L', fc.x + fc.w, by]));
      };
      const app = (b0, b1, glass) => { a.push(R(x + 30, b0 + 10, mw - 60, b1 - b0 - 20, 'kb-app')); if (glass) a.push(R(x + 90, b0 + 80, mw - 180, b1 - b0 - 200, 'kb-glass')); };
      // tủ góc: 600 khuất sau tủ tường kia (tấm che), cánh ở phần còn lại
      if (it && TYPES[it.t].corner) {
        const B = up ? D.up : H.corner;
        if (it.cend) { a.push(R(x + mw - B + 8, y0 + 8, B - 16, y1 - y0 - 16, 'kb-blind'), R(x + mw - B - H.nep, y0, H.nep, y1 - y0, 'kb-panel')); mw -= B + H.nep; }
        else { a.push(R(x + 8, y0 + 8, B - 16, y1 - y0 - 16, 'kb-blind'), R(x + B, y0, H.nep, y1 - y0, 'kb-panel')); x += B + H.nep; mw -= B + H.nep; }
      }
      if (up) {
        // tủ trên 2 hàng cánh: hàng dưới ≥ 650 (vừa giá bát), hàng kho trên 400–600; tủ thấp quá thì 1 hàng
        const tot = y1 - y0, low = tot >= H.upLow + 400 ? Math.max(H.upLow, tot - 600) : tot, mid = y0 + low;
        if (f === 'hood') { const cw = Math.max(240, mw / 3); a.push('<polygon class="kb-app" points="' + [[x + 30, y0], [x + mw - 30, y0], [x + mw / 2 + cw / 2, y0 + 220], [x + mw / 2 - cw / 2, y0 + 220]].map(([px, py]) => pt(px, py).replace(' ', ',')).join(' ') + '"/>', R(x + mw / 2 - cw / 2, y0 + 220, cw, mid - y0 - 220, 'kb-app')); }
        else if (f === 'open') a.push(Ln(x, y0 + low / 3, x + mw, y0 + low / 3, 'kb-shelf'), Ln(x, y0 + low * 2 / 3, x + mw, y0 + low * 2 / 3, 'kb-shelf'));
        else if (f === 'lift') lift(x, mw, y0, mid);
        else if (f === 'lift2') { const k2 = O.khe ? 10 : 0, h2 = y0 + low / 2; lift(x, mw, y0, h2 - k2, false, !k2); lift(x, mw, h2 + k2, mid, !k2, false, y0 + OUT); if (k2) a.push(R(x, h2 - k2, mw, 2 * k2, 'kb-khe')); }   // giá bát nâng hạ: hàng dưới 2 tầng cánh ngang nâng
        else doors(x, mw, y0, mid);
        if (mid < y1) { if (f === 'lift') lift(x, mw, mid, y1); else doors(x, mw, mid, y1, true); }   // hàng kho trên: cánh mở (trừ tủ cánh nâng)
        return a.join('');
      }
      if (f === 'c') doors(x, mw, y0, y1);
      else if (f === 'd2') drawers(2, x, mw, y0, y1);
      else if (f === 'd3') drawers(3, x, mw, y0, y1);
      else if (f === 'p1') pull(x, mw, y0, y1);
      else if (f === 'app') app(y0, y1);
      else if (f === 'oven') {
        const ow = Math.min(mw, 600), ox = x + (mw - ow) / 2;
        drawers(1, x, mw, y0, y0 + 150);
        if (ow < mw) a.push(R(x, y0 + 150, ox - x, y1 - y0 - 150, 'kb-panel'), R(ox + ow, y0 + 150, x + mw - ox - ow, y1 - y0 - 150, 'kb-panel'));
        a.push(R(ox + 30, y0 + 160, ow - 60, y1 - y0 - 170, 'kb-app'), R(ox + 90, y0 + 230, ow - 180, y1 - y0 - 370, 'kb-glass'));
      }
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
      const K = H.panel, top = V.mat - H.da, CB = D.lo - 2 * K, B = V.upB, T0 = V.top, UB = D.up - K;
      if (lo) a.push(S(0, CB, H.chan, top - H.chan, 'kb-sv'), S(0, CB, H.chan, K, 'kb-cut'), S(0, 100, top - K, K, 'kb-cut'), S(CB - 100, CB, top - K, K, 'kb-cut'), S(12, 20, H.chan + K, top - 2 * K - H.chan, 'kb-cut'),
        S(CB, CB + K, H.chan + 3, top - H.chan - 6, 'kb-cut'), S(CB - 50, CB - 50 + K, 0, H.chan, 'kb-cut'), S(0, D.lo, top, H.da, 'kb-stone'));
      if (up) a.push(S(0, UB, B, T0 - B, 'kb-sv'), S(0, UB, B, K, 'kb-cut'), S(0, UB, T0 - K, K, 'kb-cut'), S(12, 20, B + K, T0 - B - 2 * K, 'kb-cut'), S(UB, D.up, B, T0 - B, 'kb-cut'), S(UB, D.up, T0, st.ceil - T0, 'kb-cut'));
      return '<g class="kb-secg">' + a.join('') + '</g>';
    };
    // cao độ: chân, mặt bếp, hở 600, tủ trên, trương + tổng trần (kích thước dọc ở mép ngoài cùng)
    const levels = (x, k) => chainV(uniq([0, V.mat, V.upB, V.top, C]).map(Y), x, x + k * 260) + dim(x, Y(0), x, Y(C), 'v', x + k * 480);
    if (wi !== 3) o.push('<rect x="0" y="0" width="' + W + '" height="' + C + '" class="kb-wall"/>');
    o.push(T(W / 2, -560, 'MẶT ĐỨNG ' + WN(wi).toUpperCase(), 90, 'kb-dim kb-ttl'));
    if (ce(st, wi) && !det) o.push(R(W - D.lo, 0, D.lo, V.mat, 'kb-blind'), R(W - D.up, V.upB, D.up, V.top - V.upB, 'kb-blind'), T(W - D.lo / 2, V.mat / 2, 'Góc', 70, 'kb-dim'));
    if (vS(st, wi) && !det) o.push(R(0, 0, D.lo, V.mat, 'kb-blind'), R(0, V.upB, D.up, V.top - V.upB, 'kb-blind'), T(D.lo / 2, V.mat / 2, 'Góc', 70, 'kb-dim'));
    const talls = spans(w.lo).filter(s => TYPES[s.t].g === 'tall');
    for (const r of ['lo', 'up']) {
      const lim = limit(st, wi, r), last = ce(st, wi) || cE(st, wi) ? w[r].findLastIndex(x => x.t !== 'trong') : -1;
      spans(w[r]).forEach(s => {
        if (s.p) return;   // đầu bị che: ô góc thuộc tủ góc dãy kia
        const t = TYPES[s.t], up = r === 'up', fridge = t.f === 'fridge';
        const [y0, y1] = t.g === 'tall' ? [fridge ? 0 : H.chan, V.top] : up ? [V.upB, V.top] : t.g === 'gap' ? [0, V.mat] : [H.chan, V.mat - H.da];
        const hid = up && t.g === 'gap' && (talls.some(a => s.x < a.x + a.w && a.x < s.x + s.w) || (cs(st, wi) && s.i === 0) || (cE(st, wi) && s.i === w.up.length - 1));
        o.push('<g class="kb-m kb-g-' + t.g + (hid ? ' is-hid' : '') + (selOf(sel, wi, r, s.i) ? ' is-sel' : '') + (s.x + s.w > lim ? ' is-over' : '') + '" data-m data-wall="' + wi + '" data-row="' + r + '" data-i="' + s.i + '"><title>' + t.name + ' ' + s.w + '</title>');
        if (t.g === 'lo') o.push(R(s.x, V.mat - H.da, s.w, H.da, 'kb-top'));
        if (t.g === 'tall' || (up && t.g !== 'gap')) o.push(R(s.x, V.top, s.w, C - V.top, 'kb-cap'));
        o.push(R(s.x, y0, s.w, y1 - y0, 'kb-box'), front(t.f, s.x, s.w, y0, y1, up, {...s, cend: t.corner && cE(st, wi) && s.i === w[r].length - 1}, s.i === last ? 'r' : ''));
        if (t.g !== 'gap' || !up) o.push(T(s.x + s.w / 2, up ? y0 - 90 : fridge ? (s.h || H.fridge) - 250 : t.g === 'tall' ? V.top - 160 : V.mat + 90, t.s, Math.min(80, s.w / 4)));
        o.push('</g>');
      });
    }
    let pr = null;
    const pf = () => { if (pr) o.push(R(pr[0], 0, pr[1] - pr[0], H.chan, 'kb-plinth')); pr = null; };
    spans(w.lo).forEach(s => { const t = TYPES[s.t]; if (t.g === 'gap' || t.f === 'fridge') return pf(); if (pr && pr[1] === s.x) pr[1] += s.w; else { pf(); pr = [s.x, s.x + s.w]; } });
    pf();
    // kích thước rộng từng tủ: tủ dưới dưới sàn, tủ trên trên trần, tổng dài tường ngoài cùng
    o.push(chainH(uniq([0, ...spans(w.lo).map(s => s.x + s.w)]), Y(0), Y(-200)));
    if (w.up.length) o.push(chainH(uniq([0, ...spans(w.up).map(s => s.x + s.w)]), Y(C), Y(C + 200)));
    o.push(wi === 3 ? dim(0, Y(0), W, Y(0), 'h', Y(-380)) : dim(0, Y(C), W, Y(C), 'h', Y(C + 420)));
    if (det) for (const [nb, at, k] of [[nbS(st, wi), 0, 1], [nbE(st, wi), W, -1]]) if (nb >= 0) { const ow = st.walls[nb], has = r => ow[r].some(x => TYPES[x.t].g !== 'gap'); o.push(section(at, k, has('lo'), has('up'))); }
    o.push(Ln(-100, 0, W + 100, 0, 'kb-floor'));
    if (det && wi === 0) o.push('<g class="kb-human" aria-hidden="true" transform="translate(' + n(W * .62) + ' ' + (C - 1700) + ')"><ellipse cx="0" cy="112" rx="82" ry="108"/><path d="' + HUMAN + '"/></g>');
    // cao độ ở mép ngoài cùng dải mặt đứng: chữ L/U tường 2 bên trái, tường 1 chữ U thì để tường 3 ghi
    const side = wi === 3 ? 0 : (st.shape === 'L' || st.shape === 'U') && wi === 1 ? -1 : st.shape === 'U' && wi === 0 ? 0 : 1;
    if (side) o.push(side < 0 ? levels(0, -1) : levels(W, 1));
    return o.join('');
  }

  // mặt bằng: điểm theo (dọc dãy u, sâu từ tường v). Tường 1 nằm ngang phía trên, góc trên-trái; tường 2 dọc bên trái (L/U)
  // hoặc dãy đối diện phía dưới (song song); tường 3 dọc bên phải (U); đảo song song tường 1, mặt tủ quay về phía tường 1
  function frame(st, wi) {
    const W1 = st.walls[0].len, W2 = st.walls[1].len, yb = 2 * D.lo + st.aisle;
    if (wi === 1 && st.shape === 'II') return {o: [W2, yb], a: [-1, 0], d: [0, -1]};
    if (wi === 1) return {o: [0, W2], a: [0, -1], d: [1, 0]};
    if (wi === 2) return {o: [W1, 0], a: [0, 1], d: [-1, 0]};
    if (wi === 3) return {o: [islX(st).x0 + st.walls[3].len, yb], a: [-1, 0], d: [0, -1]};
    return {o: [0, 0], a: [1, 0], d: [0, 1]};
  }
  const at = (f, u, v) => [f.o[0] + f.a[0] * u + f.d[0] * v, f.o[1] + f.a[1] * u + f.d[1] * v];
  // khung mặt bằng [x0, y0, x1, y1]: tường + tủ + chỗ ghi kích thước
  function planBox(st) {
    const P = act(st).flatMap(wi => { const f = frame(st, wi), L = st.walls[wi].len, v0 = wi === 3 ? -1000 : -650; return [at(f, -TW, v0), at(f, L + TW, v0), at(f, -TW, D.lo + 450), at(f, L + TW, D.lo + 450)]; });
    return [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))];
  }
  function planBody(st, sel, det) {
    const o = [], A = act(st), pb = planBox(st);
    const box = (f, u, w, v0, v1, cls) => { const [ax, ay] = at(f, u, v0), [bx, by] = at(f, u + w, v1);
      return '<rect x="' + n(Math.min(ax, bx)) + '" y="' + n(Math.min(ay, by)) + '" width="' + n(Math.abs(bx - ax)) + '" height="' + n(Math.abs(by - ay)) + '" class="' + cls + '"/>'; };
    const ln = (f, u1, v1, u2, v2, cls) => { const [a, b] = at(f, u1, v1), [c, d] = at(f, u2, v2); return '<line x1="' + n(a) + '" y1="' + n(b) + '" x2="' + n(c) + '" y2="' + n(d) + '" class="' + cls + '"/>'; };
    const dimU = (f, u1, u2, v, lv) => { const [x1, y1] = at(f, u1, v), [x2, y2] = at(f, u2, v), [lx, ly] = at(f, u1, lv); return f.a[0] ? dim(x1, y1, x2, y2, 'h', ly) : dim(x1, y1, x2, y2, 'v', lx); };
    o.push('<rect x="' + n(pb[0]) + '" y="' + n(pb[1]) + '" width="' + n(pb[2] - pb[0]) + '" height="' + n(pb[3] - pb[1]) + '" class="kb-floorp"/>');
    o.push('<text x="' + n((pb[0] + pb[2]) / 2) + '" y="' + n(pb[3] + 120) + '" class="kb-dim kb-ttl" style="font-size:90px">MẶT BẰNG ' + SHAPES[st.shape].toUpperCase() + (st.island ? ' + ĐẢO' : '') + '</text>');
    A.forEach(wi => {
      const w = st.walls[wi], f = frame(st, wi), isl = wi === 3;
      if (!isl) {
        o.push(box(f, -TW, w.len + 2 * TW, -TW, 0, 'kb-wallp'));
        const [tx, ty] = at(f, Math.min(500, w.len / 4), -75), ang = Math.round(Math.atan2(f.a[1], f.a[0]) * 180 / Math.PI) % 180;
        o.push('<text x="' + n(tx) + '" y="' + n(ty) + '" class="kb-wname" transform="rotate(' + ang + ' ' + n(tx) + ' ' + n(ty) + ')">' + WN(wi) + '</text>');
      }
      spans(w.lo).forEach(s => {
        if (s.p) return;
        const t = TYPES[s.t], lo = t.g === 'lo';
        o.push('<g class="kb-m kb-g-' + t.g + (selOf(sel, wi, 'lo', s.i) ? ' is-sel' : '') + (s.x + s.w > limit(st, wi, 'lo') ? ' is-over' : '') + '" data-m data-wall="' + wi + '" data-row="lo" data-i="' + s.i + '"><title>' + t.name + ' ' + s.w + '</title>');
        // mặt bằng nhìn mặt đá: nét chia khoang mờ, viền mặt đá vẽ riêng phía dưới; tủ cao nét đậm + gạch chéo
        o.push(box(f, s.x, s.w, 0, D.lo, 'kb-box' + (lo || t.g === 'gap' ? ' kb-pdiv' : '')));
        if (t.g === 'tall' && t.f !== 'fridge') o.push(ln(f, s.x, 0, s.x + s.w, D.lo, 'kb-sym'), ln(f, s.x, D.lo, s.x + s.w, 0, 'kb-sym'));
        if (det && t.f === 'fridge') o.push(box(f, s.x, H.panel, 0, D.lo, 'kb-panel'), box(f, s.x + s.w - H.panel, H.panel, 0, D.lo, 'kb-panel'), box(f, s.x + H.panel + H.fgap, s.w - FPAD, 30, 30 + (s.d || H.fdepth), 'kb-app'));
        if (t.top === 'sink') {
          const bw = Math.max(100, s.w - 200), [cx, cy] = at(f, s.x + s.w / 2, 320), [fx, fy] = at(f, s.x + s.w / 2, 60);
          o.push(box(f, s.x + 100, bw, 110, 520, 'kb-sink'), '<circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="28" class="kb-burner"/><circle cx="' + n(fx) + '" cy="' + n(fy) + '" r="30" class="kb-burner"/>');
        }
        if (t.top === 'hob') { o.push(box(f, s.x + 60, s.w - 120, 70, 530, 'kb-sym')); for (const [u, v] of [[.3, 180], [.7, 180], [.3, 420], [.7, 420]]) { const [cx, cy] = at(f, s.x + s.w * u, v); o.push('<circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="' + n(Math.min(90, s.w / 8)) + '" class="kb-burner"/>'); } }
        if (t.corner) { const cx = cE(st, wi) && s.i === w.lo.length - 1 ? s.x + s.w - H.corner : s.x + H.corner; o.push(ln(f, cx, 0, cx, D.lo, 'kb-sym')); }
        const [tx, ty] = at(f, s.x + s.w / 2, t.top ? 570 : 300);
        o.push('<text x="' + n(tx) + '" y="' + n(ty) + '" class="kb-t" style="font-size:' + n(Math.min(t.top ? 60 : 90, s.w / 4)) + 'px">' + t.s + '</text></g>');
      });
      // viền mặt đá liền theo từng đoạn tủ dưới (tủ cao / khoảng trống cắt đoạn); đảo đá đua 300 phía ghế ngồi
      let run = null;
      const flush = () => { if (run) o.push(box(f, run[0], run[1] - run[0], isl ? -300 : 0, D.lo, 'kb-ctop')); run = null; };
      spans(w.lo).forEach(s => { if (TYPES[s.t].g !== 'lo') return flush(); if (run && run[1] === s.x) run[1] = s.x + s.w; else { flush(); run = [s.x, s.x + s.w]; } });
      flush();
      spans(w.up).forEach(s => { if (TYPES[s.t].g !== 'gap') o.push(box(f, s.x, s.w, 0, D.up, 'kb-up-plan')); });
      // kích thước sau lưng dãy (ngoài phòng): chuỗi rộng tủ dưới, ngoài cùng tổng dài
      const vb = isl ? -350 : 0;
      o.push(uniq([0, ...spans(w.lo).map(s => s.x + s.w), w.len]).slice(1).map((u, i, a) => dimU(f, i ? a[i - 1] : 0, u, vb, vb - 330)).join(''), dimU(f, 0, w.len, vb, vb - 560));
      // lối đi quanh đảo: trước mặt tường 1 và 2 đầu đảo
      if (isl) {
        const I = islX(st), ym = D.lo + st.aisle + D.lo / 2, xm = I.x0 + w.len / 2;
        o.push(dim(xm + 250, D.lo, xm + 250, D.lo + st.aisle, 'v', xm + 250), dim(I.a, ym, I.x0, ym, 'h', ym), dim(I.x0 + w.len, ym, I.b, ym, 'h', ym));
      }
      if (det && wi === 0) { const cx = w.len * .62; o.push('<g class="kb-human" aria-hidden="true" transform="translate(' + n(cx) + ' ' + (D.lo + 300) + ')"><path d="M-235 -10C-240 -80 -150 -110 0 -110S240 -80 235 -10C230 60 150 90 0 90S-230 60 -235 -10Z"/><ellipse cx="-200" cy="-90" rx="42" ry="75"/><ellipse cx="200" cy="-90" rx="42" ry="75"/><ellipse cx="0" cy="-15" rx="85" ry="98" stroke="#fff" stroke-width="14"/></g>'); }
    });
    return o.join('');
  }

  // mặt bằng cắt ngang (không phải mặt cắt đứng): tủ dưới cắt ở +500, tủ trên cắt giữa tủ, cùng khung toạ độ mặt bằng chính.
  // Cấu tạo: hồi 18, hậu 8 lùi 12, cánh 18 (tủ dưới thùng 564 + cánh 18, tủ trên 332 + 18); cánh mở vẽ cung mở 90°, ngăn kéo vẽ hộc nét đứt
  function cutPlan(st, low) {
    const o = [], V = lv(st), K = H.panel, pb = planBox(st);
    const box = (f, u, w, v0, v1, cls) => { const [ax, ay] = at(f, u, v0), [bx, by] = at(f, u + w, v1);
      return '<rect x="' + n(Math.min(ax, bx)) + '" y="' + n(Math.min(ay, by)) + '" width="' + n(Math.abs(bx - ax)) + '" height="' + n(Math.abs(by - ay)) + '" class="' + cls + '"/>'; };
    const path = (f, pts, cls) => '<path class="' + cls + '" d="' + pts.map(([u, v], i) => (i ? 'L' : 'M') + at(f, u, v).map(n).join(' ')).join('') + '"/>';
    const dimU = (f, u1, u2, v, lv) => { const [x1, y1] = at(f, u1, v), [x2, y2] = at(f, u2, v), [lx, ly] = at(f, u1, lv); return f.a[0] ? dim(x1, y1, x2, y2, 'h', ly) : dim(x1, y1, x2, y2, 'v', lx); };
    const dimV = (f, v1, v2, u, lu) => { const [x1, y1] = at(f, u, v1), [x2, y2] = at(f, u, v2), [lx, ly] = at(f, lu, v1); return f.a[0] ? dim(x1, y1, x2, y2, 'v', lx) : dim(x1, y1, x2, y2, 'h', ly); };
    const cut = low ? 500 : Math.round((V.upB + V.top) / 2);
    o.push('<rect x="' + n(pb[0]) + '" y="' + n(pb[1]) + '" width="' + n(pb[2] - pb[0]) + '" height="' + n(pb[3] - pb[1]) + '" class="kb-floorp"/>');
    o.push('<text x="' + n((pb[0] + pb[2]) / 2) + '" y="' + n(pb[3] + 520) + '" class="kb-dim kb-ttl" style="font-size:90px">MẶT BẰNG CẮT ' + (low ? 'TỦ DƯỚI' : 'TỦ TRÊN') + ' (cắt +' + cut + ')</text>');
    let depthDone = false;
    act(st).forEach(wi => {
      const w = st.walls[wi], f = frame(st, wi), isl = wi === 3;
      if (!low && isl) return;
      if (!isl) o.push(box(f, -TW, w.len + 2 * TW, -TW, 0, 'kb-wallp'));
      // tủ trên: hàng tủ trên + tủ cao (tủ cao cắt qua cả 2 mặt bằng)
      const mods = low ? spans(w.lo) : spans(w.up).filter(s => TYPES[s.t].g !== 'gap').concat(spans(w.lo).filter(s => TYPES[s.t].g === 'tall'));
      mods.forEach(s => {
        const t = TYPES[s.t], up = t.g === 'up', CB = (up ? D.up : D.lo - K) - K, FV = CB + K;
        if (t.g === 'gap' || s.p) return;
        o.push('<g class="kb-pm"><title>' + t.name + ' ' + s.w + '</title>');
        const [tx, ty] = at(f, s.x + s.w / 2, CB / 2);
        const lab = () => o.push('<text x="' + n(tx) + '" y="' + n(ty) + '" class="kb-t" style="font-size:' + n(Math.min(70, s.w / 5)) + 'px">' + t.s + '</text>');
        if (t.f === 'fridge') {
          const fd = s.d || H.fdepth;
          o.push(box(f, s.x, K, 0, D.lo, 'kb-cut'), box(f, s.x + s.w - K, K, 0, D.lo, 'kb-cut'), box(f, s.x + K + H.fgap, s.w - FPAD, 30, 30 + fd, 'kb-app'));
          lab(); o.push('</g>'); return;
        }
        if (t.f === 'app') { o.push(box(f, s.x + 10, s.w - 20, 30, CB, 'kb-app'), box(f, s.x, s.w, CB, FV, 'kb-cut')); lab(); o.push('</g>'); return; }
        if (t.f === 'hood') { const cw = Math.max(240, s.w / 3); o.push(box(f, s.x + 30, s.w - 60, 0, 480, 'kb-sym'), box(f, s.x + s.w / 2 - cw / 2, cw, 20, 20 + cw * .8, 'kb-app')); lab(); o.push('</g>'); return; }
        // thùng: 2 hồi cắt, hậu 8 lùi 12, đáy / đợt nhìn thấy nét mảnh
        o.push(box(f, s.x, K, 0, CB, 'kb-cut'), box(f, s.x + s.w - K, K, 0, CB, 'kb-cut'), box(f, s.x + K, s.w - 2 * K, 12, 20, 'kb-cut'), box(f, s.x + K, s.w - 2 * K, 20, CB, 'kb-sv'));
        let x = s.x, mw = s.w;
        const rowA = low || t.g === 'tall' ? w.lo : w.up, cend = t.corner && cE(st, wi) && s.i === rowA.length - 1;
        // tủ góc: thùng băng hết vào góc, phần khuất che bằng ván mặt 18 thẳng hàng cánh + nẹp
        if (t.corner) { const B = up ? D.up : H.corner; if (cend) { o.push(box(f, x + mw - B, B - K, CB, FV, 'kb-cut'), box(f, x + mw - B - H.nep, H.nep, CB, FV, 'kb-cut')); } else { o.push(box(f, x + K, B - K, CB, FV, 'kb-cut'), box(f, x + B, H.nep, CB, FV, 'kb-cut')); x += B + H.nep; } mw -= B + H.nep; }
        const f0 = t.f, last = (ce(st, wi) || cE(st, wi)) && rowA.findLastIndex(z => z.t !== 'trong') === s.i;
        if (f0 === 'open') { /* kệ hở: không cánh */ }
        else if (f0 === 'c' || f0 === 'tallc' || f0 === 'ovens' && !low) {
          const k = mw <= H.door ? 1 : Math.ceil(mw / 500), lw = mw / k;
          for (let i = 0; i < k; i++) {
            const dx = x + i * lw, hingeR = k === 1 ? last : i % 2 === 1, hu = hingeR ? dx + lw : dx, tip = hingeR ? dx : dx + lw;
            o.push(box(f, dx, lw, CB, FV, 'kb-cut'));
            // cung mở 90°: gốc ở bản lề, nét đứt mảnh (vẽ đa tuyến để sang CAD)
            const arc = []; for (let j = 0; j <= 12; j++) { const q = j / 12 * Math.PI / 2; arc.push([hu + (tip - hu) * Math.cos(q), FV + Math.abs(tip - hu) * Math.sin(q)]); }
            o.push(path(f, [[hu, FV], [hu, FV + lw]], 'kb-sym'), path(f, arc, 'kb-sym'));
          }
        } else {
          o.push(box(f, x, mw, CB, FV, 'kb-cut'));
          if (/^d|^p/.test(f0) && low) o.push(box(f, x + K + 15, mw - 2 * K - 30, 40, CB - 10, 'kb-sym'));
          if (f0 === 'oven' && low) { const ow = Math.min(mw, 600); o.push(box(f, x + (mw - ow) / 2 + 20, ow - 40, 60, CB, 'kb-app')); if (ow < mw) o.push(box(f, x, (mw - ow) / 2, CB - 60, FV, 'kb-panel'), box(f, x + mw - (mw - ow) / 2, (mw - ow) / 2, CB - 60, FV, 'kb-panel')); }
          if (f0 === 'ovens') o.push(box(f, x + K + 20, mw - 2 * K - 40, 60, CB, 'kb-app'));
        }
        lab(); o.push('</g>');
      });
      // kích thước: chuỗi rộng từng tủ sau lưng dãy, ngoài cùng tổng dài
      const row = low ? w.lo : w.up, vb = isl ? -350 : 0;
      if (row.length) o.push(uniq([0, ...spans(row).map(s => s.x + s.w), w.len]).slice(1).map((u, i, a) => dimU(f, i ? a[i - 1] : 0, u, vb, vb - 330)).join(''), dimU(f, 0, w.len, vb, vb - 560));
      // chiều sâu cấu tạo ở 1 đầu dãy không bị che
      const endFree = !ce(st, wi) && !cE(st, wi), startFree = !cs(st, wi) && !vS(st, wi);
      if (!depthDone && !isl && row.length && (endFree || startFree)) {
        depthDone = true;
        const u = endFree ? w.len + 200 : -200, k = u > 0 ? 1 : -1, d = low ? D.lo - K : D.up;
        o.push(chainV0(f, uniq([0, 20, d - K, d]), u, u + k * 150), dimV(f, 0, d, u, u + k * 380));
      }
      function chainV0(f, vs, u, lu) { return vs.slice(1).map((v, i) => dimV(f, vs[i], v, u, lu)).join(''); }
    });
    return o.join('');
  }

  // mặt cắt 1-1 điển hình kiểu hồ sơ kỹ thuật: tủ dưới + đá + ốp + tủ trên một mặt cắt đứng suốt sàn – trần,
  // dim chi tiết bên trái (ván 18, lòng), cao độ bên phải. x = sâu từ mặt tường, y = cao từ sàn (lật như mặt đứng)
  function section11(st) {
    const V = lv(st), K = H.panel, C = st.ceil, Y = y => C - y, a = [];
    const R = (x0, y0, x1, y1, cls) => a.push('<rect x="' + n(Math.min(x0, x1)) + '" y="' + n(Y(Math.max(y0, y1))) + '" width="' + n(Math.abs(x1 - x0)) + '" height="' + n(Math.abs(y1 - y0)) + '" class="' + cls + '"/>');
    const Ln = (x1, y1, x2, y2, cls) => a.push('<line x1="' + n(x1) + '" y1="' + n(Y(y1)) + '" x2="' + n(x2) + '" y2="' + n(Y(y2)) + '" class="' + cls + '"/>');
    const T = (x, y, s, cls, fs) => a.push('<text x="' + n(x) + '" y="' + n(Y(y)) + '" class="' + cls + '"' + (fs ? ' style="font-size:' + fs + 'px"' : '') + '>' + s + '</text>');
    const M = V.mat, top = M - H.da, CB = D.lo - 2 * K, B = V.upB, T0 = V.top, UB = D.up - K;
    const tot = T0 - B, lowH = tot >= H.upLow + 400 ? Math.max(H.upLow, tot - 600) : tot, mid = B + lowH, sl = Math.round((H.chan + K + top - K) / 2);
    R(-TW, 0, 0, C, 'kb-wallp'); Ln(-TW, 0, D.lo + 150, 0, 'kb-floor'); Ln(-TW, C, D.up + 150, C, 'kb-floor');
    // tủ dưới: chân tăng chỉnh, len chân lùi 50, đáy, hậu 8 lùi 12, đố trên trước + sau, đợt, cánh, đá đua 18
    R(60, 0, 100, H.chan, 'kb-sv'); R(CB - 120, 0, CB - 80, H.chan, 'kb-sv'); R(CB + K - 50 - K, 0, CB + K - 50, H.chan, 'kb-cut');
    R(0, H.chan, CB, top, 'kb-sv'); R(0, H.chan, CB, H.chan + K, 'kb-cut'); R(12, H.chan + K, 20, top - K, 'kb-cut');
    R(0, top - K, 100, top, 'kb-cut'); R(CB - 100, top - K, CB, top, 'kb-cut'); R(20, sl, CB - 20, sl + K, 'kb-cut');
    R(CB, H.chan + 3, CB + K, top - 3, 'kb-cut'); R(0, top, D.lo, M, 'kb-stone'); R(0, M, 10, B, 'kb-sv');
    // tủ trên: đáy, nóc, hậu, thanh treo, đợt cố định giữa 2 hàng cánh, đợt di động, cánh, trương lên trần, LED âm
    R(0, B, UB, T0, 'kb-sv'); R(0, B, UB, B + K, 'kb-cut'); R(0, T0 - K, UB, T0, 'kb-cut'); R(12, B + K, 20, T0 - K, 'kb-cut'); R(20, T0 - K - 100, 38, T0 - K, 'kb-cut');
    if (mid < T0) R(0, mid - K / 2, UB, mid + K / 2, 'kb-cut');
    R(20, B + lowH / 2 - K / 2, UB - 20, B + lowH / 2 + K / 2, 'kb-cut');
    R(UB, B, D.up, mid - 2, 'kb-cut'); if (mid < T0) R(UB, mid + 2, D.up, T0, 'kb-cut');
    R(UB, T0, D.up, C, 'kb-cut'); R(UB - 100, B - 10, UB - 60, B, 'kb-sv');
    Ln(UB - 80, B - 10, UB + 120, B - 160, 'kb-lead'); T(UB + 130, B - 175, 'LED ÂM', 'kb-lab');
    Ln(D.lo - 40, M - 20, D.lo + 120, M + 150, 'kb-lead'); T(D.lo + 130, M + 140, 'ĐÁ ' + H.da + ' ĐUA 18', 'kb-lab');
    // dim: trái chi tiết ván / lòng, rồi cao độ chính, ngoài cùng tổng; phải cao độ mặt cánh; dưới sâu tủ dưới, trên sâu tủ trên, lòng tủ
    a.push(chainV(uniq([0, H.chan, H.chan + K, top - K, top, M, B, B + K, ...(mid < T0 ? [mid - K / 2, mid + K / 2] : []), T0 - K, T0, C]).map(Y), -TW, -360, 40));
    a.push(chainV(uniq([0, M, B, C]).map(Y), -TW, -580), dim(-TW, Y(0), -TW, Y(C), 'v', -800));
    a.push(chainV(uniq([0, H.chan, top, M, B, mid, T0, C]).map(Y), D.lo, D.lo + 250, 45), dim(D.lo, Y(0), D.lo, Y(C), 'v', D.lo + 480));
    a.push(chainH(uniq([0, CB, CB + K, D.lo]), Y(0), Y(-130), 40), dim(0, Y(0), D.lo, Y(0), 'h', Y(-330)));
    a.push(chainH(uniq([0, UB, D.up]), Y(C), Y(C + 130), 40), dim(20, Y(sl + 200), CB, Y(sl + 200), 'h', Y(sl + 200), 40), dim(20, Y(B + lowH / 2 + 150), UB, Y(B + lowH / 2 + 150), 'h', Y(B + lowH / 2 + 150), 40));
    T(D.lo / 2, -560, 'MẶT CẮT 1-1', 'kb-dim kb-ttl', 90);
    return a.join('');
  }

  function drawSvg(st, sel, det) {
    const A = act(st), E = EL(st), fl = st.ceil - E, W = st.walls.map(w => w.len), pb = planBox(st);
    // mặt đứng trải ra 1 dải: L/U tường 2 bên trái, U tường 3 bên phải tường 1 (gặp nhau ở góc); song song / đảo đặt tiếp bên phải
    const ex = {0: 0};
    if (st.shape === 'L' || st.shape === 'U') ex[1] = -W[1] - GW;
    if (st.shape === 'U') ex[2] = W[0] + GW;
    let r = st.shape === 'U' ? W[0] + GW + W[2] : W[0];
    if (st.shape === 'II') { ex[1] = r + 1300; r = ex[1] + W[1]; }
    if (st.island) { ex[3] = r + 1300; r = ex[3] + W[3]; }
    // mặt cắt 1-1 (tủ dưới + tủ trên) đặt cuối dải mặt đứng
    const sx = r + 1700;
    let x0 = Math.min(pb[0], ...A.map(wi => ex[wi])) - 800, x1 = Math.max(pb[2], ...A.map(wi => ex[wi] + W[wi]), det ? sx + D.lo + 700 : 0) + 800, y1 = pb[3] + 300;
    const y0 = -E - 650, PW = pb[2] - pb[0];
    // mặt bằng cắt tủ dưới bên trái, mặt bằng cắt tủ trên bên phải, ngang hàng mặt bằng chính
    let secs = '';
    if (det) {
      const gl = x0 - 600 - pb[2], gu = x1 + 600 - pb[0];
      secs = '<g class="kb-secd kb-cutp" transform="translate(' + n(gl) + ' 0)">' + cutPlan(st, true) + '</g>' +
        '<g class="kb-secd kb-cutp" transform="translate(' + n(gu) + ' 0)">' + cutPlan(st, false) + '</g>';
      x0 -= 600 + PW + 200; x1 += 600 + PW + 200; y1 += 400;
    }
    // đường gióng từ mép tủ dưới trên mặt bằng lên mặt đứng; tường 2 / tường 3 bẻ vuông góc qua đường chéo 45° ở góc
    const edges = wi => [...new Set(spans(st.walls[wi].lo).flatMap(s => [s.x, s.x + s.w]))];
    const side = st.shape === 'L' || st.shape === 'U';
    const gio = !det ? [] : edges(0).map(a => 'M' + n(a) + ' ' + -TW + 'V' + fl)
      .concat(side ? ['M' + (-TW - GW) + ' ' + TW + 'L' + (-W[1] - GW) + ' ' + W[1]].concat(edges(1).map(a => 'M' + -TW + ' ' + n(W[1] - a) + 'H' + n(a - W[1] - GW) + 'V' + fl)) : [])
      .concat(st.shape === 'U' ? ['M' + (W[0] + GW + TW) + ' ' + TW + 'L' + (W[0] + GW + W[2]) + ' ' + W[2]].concat(edges(2).map(a => 'M' + (W[0] + TW) + ' ' + n(a) + 'H' + n(W[0] + GW + a) + 'V' + fl)) : []);
    // tường cắt giữa 2 mặt đứng gặp nhau ở góc: khỏi hiểu nhầm là 1 hệ tủ liền
    const walls = (side ? [-GW / 2] : []).concat(st.shape === 'U' ? [W[0] + GW / 2] : []).map(c => '<rect x="' + n(c - TW / 2) + '" y="' + n(-E - 150) + '" width="' + TW + '" height="' + n(st.ceil + 300) + '" class="kb-wallp"/>').join('');
    return '<svg viewBox="' + n(x0) + ' ' + n(y0) + ' ' + n(x1 - x0) + ' ' + n(y1 - y0) + '" role="img" aria-label="Mặt bằng, mặt đứng, mặt cắt tủ bếp">' +
      '<g data-layer="plan">' + planBody(st, sel, det) + '</g>' +
      (gio.length ? '<path class="kb-gio" d="' + gio.join('') + '"/>' : '') +
      A.map(wi => '<g data-layer="elev" data-wall="' + wi + '" transform="translate(' + ex[wi] + ' ' + -E + ')">' + elevBody(st, wi, sel, det) + '</g>').join('') + walls + secs +
      (det ? '<g class="kb-secd kb-cutp" transform="translate(' + n(sx) + ' ' + -E + ')">' + section11(st) + '</g>' : '') + '</svg>';
  }

  // bấm đúp phóng to 3 lần quanh điểm bấm, bấm đúp lần nữa về toàn cảnh; đang phóng to thì giữ chuột giữa để kéo (pan).
  // Dùng chung tủ bếp + tủ áo; trả về hàm gọi lại sau mỗi lần vẽ lại svg
  function zoomPan(draw) {
    let zoom = null, pan = null;
    const svg = () => draw.querySelector('svg'), apply = () => { if (zoom && svg()) svg().setAttribute('viewBox', zoom.map(n).join(' ')); };
    draw.addEventListener('dblclick', e => {
      const s = svg(); if (!s) return;
      if (zoom) { zoom = null; s.setAttribute('viewBox', s.dataset.vb); return; }
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse()), vb = s.viewBox.baseVal, w = vb.width / 3, h = vb.height / 3;
      s.dataset.vb = s.getAttribute('viewBox'); zoom = [p.x - w / 2, p.y - h / 2, w, h]; apply();
    });
    draw.addEventListener('mousedown', e => {
      if (e.button !== 1 || !zoom || !svg()) return;
      e.preventDefault(); pan = {x: e.clientX, y: e.clientY, z: zoom.slice(), k: 1 / svg().getScreenCTM().a}; draw.classList.add('is-pan');
    });
    addEventListener('mousemove', e => { if (!pan) return; zoom[0] = pan.z[0] - (e.clientX - pan.x) * pan.k; zoom[1] = pan.z[1] - (e.clientY - pan.y) * pan.k; apply(); });
    addEventListener('mouseup', () => { if (pan) { pan = null; draw.classList.remove('is-pan'); } });
    return () => { const s = svg(); if (!s) return; s.dataset.vb = s.getAttribute('viewBox'); apply(); };
  }

  // ---------- xuất AutoCAD: đọc hình đang vẽ (đã có toạ độ thật mm) -> dòng lệnh AutoLISP dán vào ô Command ----------
  // Mỗi dòng 1 biểu thức: nét = entmake (LINE / LWPOLYLINE / CIRCLE / TEXT font Arial), kích thước = DIMLINEAR thật. Đặt bên phải bản vẽ đang có, gói 1 lần Undo.
  const CAD_LAYERS = [['GDH-NET', 7], ['GDH-NETMANH', 8], ['GDH-KYHIEU', 9], ['GDH-CHU', 2], ['GDH-MATCAT', 4], ['GDH-DIM', 3]];
  function cadScript(svg) {
    const inv = svg.getScreenCTM().inverse(), items = [];
    const tr = (m, x, y) => { const p = new DOMPoint(x, y).matrixTransform(m); return [p.x, -p.y]; };
    const num = (v, d = 1) => (+v).toFixed(d);
    const str = t => '"' + String(t).replace(/[\\"]/g, c => '\\' + c).replace(/[^\x20-\x7e]/g, c => '\\\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')) + '"';
    const layer = el => (el.closest('.kb-secd') && !el.closest('.kb-cutp') && !el.matches('text')) || el.matches('.kb-cut') ? 4 : el.matches('text') ? 3 : el.matches('.kb-sym, .kb-lead') ? 2 : el.matches('.kb-pdiv, .kb-up-plan, .kb-blind, .kb-sv, .kb-pano') ? 1 : 0;
    const A = (k, la, ...v) => items.push({k, la, v});
    for (const el of svg.querySelectorAll('rect, line, circle, polygon, path, text')) {
      if (el.closest('.kb-human, .kb-gio, .is-hid, .kb-dg, title') || el.matches('.kb-floorp, .kb-dimline, .kb-glass, .kb-leaddot') || (el.matches('.kb-dim') && !el.matches('.kb-ttl'))) continue;
      const m = inv.multiply(el.getScreenCTM()), la = layer(el), g = k => +el.getAttribute(k) || 0;
      if (el.tagName === 'rect') { const x = g('x'), y = g('y'), w = g('width'), h = g('height'); if (w > 0 && h > 0) A('P', la, 1, ...[[x, y], [x + w, y], [x + w, y + h], [x, y + h]].flatMap(([a, b]) => tr(m, a, b))); }
      else if (el.tagName === 'line') A('L', la, ...tr(m, g('x1'), g('y1')), ...tr(m, g('x2'), g('y2')));
      else if (el.tagName === 'circle') A('C', la, ...tr(m, g('cx'), g('cy')), g('r') * Math.hypot(m.a, m.b));
      else if (el.tagName === 'polygon') { const p = (el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number); A('P', la, 1, ...p.flatMap((v, i) => i % 2 ? [] : tr(m, v, p[i + 1]))); }
      else if (el.tagName === 'path') {
        const d = el.getAttribute('d') || '';
        if (/[^MLZHV\d\s.,-]/i.test(d)) continue;
        let cur = [], x = 0, y = 0;
        const end = c => { if (cur.length >= 4) A('P', la, c ? 1 : 0, ...cur); cur = []; };
        for (const [, c, a, b] of d.matchAll(/([MLHVZ])\s*(-?[\d.]+)?[\s,]*(-?[\d.]+)?/gi)) {
          const C = c.toUpperCase();
          if (C === 'Z') { end(true); continue; }
          if (C === 'M') end(false);
          if (C === 'H') x = +a; else if (C === 'V') y = +a; else { x = +a; y = +b; }
          cur.push(...tr(m, x, y));
        }
        end(false);
      } else if (el.tagName === 'text' && el.textContent.trim()) {
        const cs = getComputedStyle(el), [px, py] = tr(m, g('x'), g('y')), sc = Math.hypot(m.a, m.b);
        A('T', 3, px, py, parseFloat(cs.fontSize) * sc * .72, -Math.atan2(m.b, m.a), {start: 0, end: 2}[cs.textAnchor] ?? 1, /middle|central/.test(cs.dominantBaseline) ? 2 : 0, el.textContent.trim());
      }
    }
    for (const gd of svg.querySelectorAll('.kb-dg')) {
      const [x1, y1, x2, y2, a] = gd.dataset.d.split(' ').map(Number), o = gd.dataset.d.split(' ')[5], m = inv.multiply(gd.getScreenCTM());
      A('D', 5, ...tr(m, x1, y1), ...tr(m, x2, y2), ...(o === 'h' ? tr(m, (x1 + x2) / 2, a) : tr(m, a, (y1 + y2) / 2)), o === 'h' ? '_H' : '_V');
    }
    // dời gốc về góc dưới-trái bản vẽ để đặt cạnh bản vẽ đang có
    const xs = [], ys = [];
    items.forEach(it => { if (it.k === 'L' || it.k === 'D') { xs.push(it.v[0], it.v[2]); ys.push(it.v[1], it.v[3]); } else if (it.k === 'P') it.v.slice(1).forEach((v, i) => (i % 2 ? ys : xs).push(v)); else { xs.push(it.v[0]); ys.push(it.v[1]); } });
    const mx = Math.min(...xs), my = Math.min(...ys), W = Math.max(...xs) - mx, Hh = Math.max(...ys) - my;
    const sh = it => it.k === 'P' ? [it.v[0], ...it.v.slice(1).map((v, i) => v - (i % 2 ? my : mx))] : it.k === 'D' || it.k === 'L' ? it.v.map((v, i) => i < 6 ? v - (i % 2 ? my : mx) : v) : it.v.map((v, i) => i === 0 ? v - mx : i === 1 ? v - my : v);
    const VARS = '"OSMODE" "CMDECHO" "CLAYER" "DIMSCALE" "DIMTSZ" "DIMTAD" "DIMTIH" "DIMTOH" "DIMDEC" "DIMTXSTY" "DIMASZ" "DIMEXO" "DIMEXE" "DIMGAP"';
    const out = [
      '(progn (vl-load-com) (setq gdh-v (list ' + VARS + ') gdh-o (mapcar (quote getvar) gdh-v)) (setvar "CMDECHO" 0) (setvar "OSMODE" 0) (command "_.UNDO" "_BE")' +
        ' (if (not (tblsearch "STYLE" "GDH")) (entmake (list (cons 0 "STYLE") (cons 100 "AcDbSymbolTableRecord") (cons 100 "AcDbTextStyleTableRecord") (cons 2 "GDH") (cons 70 0) (cons 40 0.0) (cons 41 1.0) (cons 50 0.0) (cons 71 0) (cons 42 2.5) (cons 3 "arial.ttf") (cons 4 ""))))' +
        ' (if (not (tblsearch "LTYPE" "DASHED")) (vl-catch-all-apply (function (lambda () (vla-load (vla-get-linetypes (vla-get-activedocument (vlax-get-acad-object))) "DASHED" "acadiso.lin")))))' +
        ' (setq gdh-ly (list ' + CAD_LAYERS.map(l => '"' + l[0] + '"').join(' ') + '))' +
        ' (foreach l (list ' + CAD_LAYERS.map(l => '(list "' + l[0] + '" ' + l[1] + ')').join(' ') + ') (if (not (tblsearch "LAYER" (car l))) (entmake (list (cons 0 "LAYER") (cons 100 "AcDbSymbolTableRecord") (cons 100 "AcDbLayerTableRecord") (cons 2 (car l)) (cons 70 0) (cons 62 (cadr l)) (cons 6 (if (and (= (car l) "GDH-KYHIEU") (tblsearch "LTYPE" "DASHED")) "DASHED" "Continuous"))))))' +
        ' (setq gdh-a (getvar "EXTMIN") gdh-z (getvar "EXTMAX") gdh-b (if (and (> (car gdh-z) (car gdh-a)) (< (car gdh-z) 1e15)) (list (+ (car gdh-z) 3000.0) (cadr gdh-a)) (list 0.0 0.0)))' +
        ' (setvar "DIMSCALE" 25.0) (setvar "DIMTSZ" 0.8) (setvar "DIMTAD" 1) (setvar "DIMTIH" 0) (setvar "DIMTOH" 0) (setvar "DIMDEC" 0) (setvar "DIMTXSTY" "GDH") (setvar "DIMEXO" 0.6) (setvar "DIMEXE" 1.0) (setvar "DIMGAP" 0.4)' +
        ' (defun gdh-p (x y) (list (+ x (car gdh-b)) (+ y (cadr gdh-b)) 0.0)) (defun gdh-q (x y) (list (+ x (car gdh-b)) (+ y (cadr gdh-b))))' +
        ' (defun gdh (k la r / ps c lt) (setq lt (if (= la 2) (list (cons 48 10.0)) nil) la (nth la gdh-ly)) (cond' +
        ' ((= k "L") (entmake (append (list (cons 0 "LINE") (cons 8 la)) lt (list (cons 10 (gdh-p (nth 0 r) (nth 1 r))) (cons 11 (gdh-p (nth 2 r) (nth 3 r)))))))' +
        ' ((= k "P") (setq c (car r) r (cdr r)) (while r (setq ps (cons (cons 10 (gdh-q (car r) (cadr r))) ps) r (cddr r))) (entmake (append (list (cons 0 "LWPOLYLINE") (cons 100 "AcDbEntity") (cons 8 la)) lt (list (cons 100 "AcDbPolyline") (cons 90 (length ps)) (cons 70 (if lt (+ c 128) c))) (reverse ps))))' +
        ' ((= k "C") (entmake (list (cons 0 "CIRCLE") (cons 8 la) (cons 10 (gdh-p (nth 0 r) (nth 1 r))) (cons 40 (nth 2 r)))))' +
        ' ((= k "T") (setq c (gdh-p (nth 0 r) (nth 1 r))) (entmake (list (cons 0 "TEXT") (cons 8 la) (cons 10 c) (cons 11 c) (cons 40 (nth 2 r)) (cons 50 (nth 3 r)) (cons 7 "GDH") (cons 72 (nth 4 r)) (cons 73 (nth 5 r)) (cons 1 (nth 6 r)))))' +
        ' ((= k "D") (setvar "CLAYER" la) (command "_.DIMLINEAR" (gdh-p (nth 0 r) (nth 1 r)) (gdh-p (nth 2 r) (nth 3 r)) (nth 6 r) (gdh-p (nth 4 r) (nth 5 r)))))) (princ))',
      ...items.map(it => '(gdh "' + it.k + '" ' + it.la + ' (list ' + sh(it).map((v, i) => typeof v === 'string' ? str(v) : (it.k === 'P' && i === 0) || (it.k === 'T' && i >= 4) ? String(v) : num(v, it.k === 'T' && i === 3 ? 4 : 1)).join(' ') + '))'),
      '(progn (command "_.UNDO" "_E") (mapcar (quote setvar) gdh-v gdh-o) (command "_.ZOOM" "_W" (gdh-p -500.0 -500.0) (gdh-p ' + num(W + 500) + ' ' + num(Hh + 500) + ')) (princ "\\nGD HOME: da ve xong ban ve tu bep (lop GDH-*).") (princ))',
    ];
    // dòng khởi tạo dài: xuống dòng giữa các vế (ngoặc còn mở thì AutoCAD đọc tiếp), mỗi dòng dưới ~400 ký tự
    out[0] = out[0].replace(/ (\((?:defun|if|setq|foreach|setvar "DIMSCALE"|\(= k))/g, '\n$1');
    return out.join('\n') + '\n';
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
      '<div class="kb-seg" role="group" aria-label="Dạng bếp">' + Object.entries({I: 'Chữ I', L: 'Chữ L', U: 'Chữ U', II: 'Song song'}).map(([k, v]) => '<button type="button" data-shape="' + k + '">' + v + '</button>').join('') + '</div>' +
      '<div class="kb-seg kb-own" data-own="a" role="group" aria-label="Góc tường 1 – tường 2: tường nào giữ tủ góc"><button type="button" data-ov="0" title="Tường 1 giữ tủ góc, tường 2 dừng trước góc">Góc trái: T1</button><button type="button" data-ov="1" title="Tường 2 giữ tủ góc, tường 1 bắt đầu sau góc">T2</button></div>' +
      '<div class="kb-seg kb-own" data-own="b" role="group" aria-label="Góc tường 1 – tường 3: tường nào giữ tủ góc"><button type="button" data-ov="0" title="Tường 1 giữ tủ góc, tường 3 bắt đầu sau góc">Góc phải: T1</button><button type="button" data-ov="2" title="Tường 3 giữ tủ góc, tường 1 dừng trước góc">T3</button></div>' +
      '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="island" title="Thêm / bỏ bàn đảo (tủ dưới, đá đua 300 phía ghế ngồi)">＋ Bàn đảo</button>' +
      ['Tường 1', 'Tường 2', 'Tường 3', 'Đảo dài'].map((t, i) => '<label data-lw="' + i + '"' + (i === 1 ? ' class="kb-len2"' : '') + '>' + t + ' <input type="number" data-len="' + i + '" step="50" min="600" max="9000"> mm</label>').join('') +
      '<label class="kb-aisle">Lối đi <input type="number" data-aisle step="50" min="800" max="3000"> mm</label>' +
      '<label class="kb-isx" title="Lối đi đầu trái đảo (từ mặt tủ tường 2 / đầu tường 1). Để trống = đảo ở giữa">Đầu đảo trái <input type="number" data-ix step="50" min="0" max="9000" placeholder="giữa"> mm</label>' +
      '<label>Trần <input type="number" data-ceil step="50" min="2200" max="4500"> mm</label>' +
      '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="detail" title="Bật: vẽ hồi gỗ, khe tủ lạnh, mặt cắt góc, cao độ, đường gióng · Tắt: vẽ gọn">Chi tiết</button>' +
      OPTS.map(([k, a, b]) => '<div class="kb-seg" role="group" aria-label="' + a + ' / ' + b + '"><button type="button" data-opt="' + k + '" data-v="0">' + a + '</button><button type="button" data-opt="' + k + '" data-v="1">' + b + '</button></div>').join('') +
      '<span class="kb-fill"></span>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="reset" title="Bỏ phương án đang làm, về mẫu gợi ý">↺ Mẫu gợi ý</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="print">In / PDF</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="cad" title="Copy lệnh vẽ (nét + dim thật, lớp GDH-*). Trong AutoCAD bấm vào ô Command rồi Ctrl+V – bản vẽ đặt bên phải bản vẽ đang có, Ctrl+Z 1 lần là gỡ">⧉ Copy AutoCAD</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-act="share">' + (client ? '✓ Chốt &amp; gửi lại GD HOME' : '🔗 Copy link gửi khách') + '</button></div>' +
      '<p class="kb-hint">Kéo module từ danh sách thả vào hình (hoặc bấm để thêm vào tường đang chọn) · Ctrl + bấm chọn nhiều khối để gộp / chia đều · bấm đúp phóng to, giữ chuột giữa để kéo · Delete xoá tủ đang chọn · kéo tủ trên hình để đổi chỗ (tủ trên – dưới đi cùng nhau, chữ L kéo được sang tường kia) · chuột phải vào tủ để đổi loại và chọn kích thước · số đo mm' +
      (client ? '' : ' · link gửi khách giữ nguyên phương án, khách chỉnh xong bấm Chốt sẽ gửi lại link mới') + '</p>' +
      '<div class="kb-body"><aside class="kb-pal" aria-label="Module tủ bếp"></aside><div class="kb-views">' +
      '<div class="kb-insp"></div>' +
      '<section class="kb-card kb-drawcard"><h3>Mặt bằng + mặt đứng<small class="kb-info"></small></h3><div class="kb-draw"></div>' +
      '<details class="kb-warnbox"><summary></summary><ul class="kb-warn"></ul></details><button type="button" class="btn btn-primary btn-sm kb-fitbtn" data-act="fit" hidden></button></section></div>' +
      '<aside class="kb-side"><section class="kb-card"><h3>Bảng công năng</h3><div class="kb-sum"></div></section></aside></div>' +
      '<div class="kb-menu" role="menu" hidden></div>';
    const q = s => rootEl.querySelector(s), draw = q('.kb-draw'), menu = q('.kb-menu'), zp = zoomPan(draw);

    // vừa 1 màn hình từ 1100 px trở lên: không cuộn trang, các cột tự cuộn; màn nhỏ để trang cuộn bình thường
    function fitScreen() {
      if (!rootEl.offsetParent) return;
      const on = innerWidth >= 1100 && innerHeight >= 560;
      rootEl.classList.toggle('is-fit', on);
      rootEl.style.height = on ? Math.max(520, innerHeight - rootEl.getBoundingClientRect().top - 26) + 'px' : '';
    }
    addEventListener('resize', fitScreen);
    function render() {
      const A = act(st);
      if (!A.includes(cur)) cur = 0;
      if (sel && (!A.includes(sel.wi) || !st.walls[sel.wi][sel.row][sel.i])) sel = null;
      rootEl.querySelectorAll('[data-shape]').forEach(b => b.classList.toggle('is-on', b.dataset.shape === st.shape));
      rootEl.querySelectorAll('[data-len]').forEach(i => { i.value = st.walls[i.dataset.len].len; });
      q('[data-ceil]').value = st.ceil;
      q('[data-act=detail]').classList.toggle('is-on', det); q('[data-act=detail]').setAttribute('aria-pressed', det);
      rootEl.querySelectorAll('[data-lw]').forEach(l => { l.hidden = !A.includes(+l.dataset.lw); });
      q('.kb-aisle').hidden = !(st.shape === 'II' || st.island); q('[data-aisle]').value = st.aisle;
      q('.kb-isx').hidden = !st.island; q('[data-ix]').value = st.ix ?? '';
      rootEl.querySelectorAll('[data-own]').forEach(g => { g.hidden = g.dataset.own === 'a' ? !LU(st) : st.shape !== 'U'; g.querySelectorAll('[data-ov]').forEach(b => b.classList.toggle('is-on', +b.dataset.ov === (g.dataset.own === 'a' ? oa(st) : ob(st)))); });
      q('[data-act=island]').classList.toggle('is-on', !!st.island); q('[data-act=island]').hidden = st.shape === 'II';
      rootEl.querySelectorAll('[data-opt]').forEach(b => b.classList.toggle('is-on', !!st.opt[b.dataset.opt] === (b.dataset.v === '1')));
      q('.kb-pal').innerHTML = (A.length > 1 ? '<div class="kb-seg kb-cur" role="group" aria-label="Thêm vào tường">' + A.map(i => '<button type="button" data-cur="' + i + '"' + (cur === i ? ' class="is-on"' : '') + '>' + WN(i) + '</button>').join('') + '</div>' : '') +
        GROUPS.map(([g, label]) => '<h4>' + label + '</h4><div class="kb-pal-list kb-pal-' + g + '">' + Object.entries(TYPES).filter(([, t]) => t.g === g)
          .map(([k, t]) => '<button type="button" draggable="true" data-add="' + k + '" title="Kéo thả vào hình, hoặc bấm để thêm vào tường ' + (cur + 1) + '">' + t.name + '<small>' + t.w + '</small></button>').join('') + '</div>').join('');
      if (msel.length > 1) {
        const row = st.walls[sel.wi][sel.row], ix = msel.map(x => x.i).sort((a, b) => a - b), ok = ix.every((v, k) => !k || v === ix[k - 1] + 1);
        q('.kb-insp').innerHTML = '<b>' + WN(sel.wi) + ' · ' + ROW_NAME[sel.row] + ' · đã chọn ' + msel.length + ' khối, tổng ' + sum(ix.map(i => row[i])) + ' mm</b>' +
          (ok ? '<button type="button" class="btn btn-primary btn-sm" data-merge>⊞ Gộp thành 1 khối</button>' : '<span class="kb-muted">Chỉ gộp được các khối liền nhau</span>') +
          '<button type="button" class="btn btn-outline btn-sm" data-even>⇔ Chia đều</button>' +
          '<button type="button" class="btn btn-outline btn-sm" data-del>✕ Xoá ' + msel.length + ' khối</button><span class="kb-muted">Ctrl + bấm để chọn thêm / bỏ chọn</span>';
      } else if (sel) {
        const it = st.walls[sel.wi][sel.row][sel.i];
        q('.kb-insp').innerHTML = '<b>' + WN(sel.wi) + ' · ' + ROW_NAME[sel.row] + ' #' + (sel.i + 1) + '</b>' +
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
      q('.kb-info').textContent = A.map(wi => [st.walls[wi], wi]).map(([w, wi]) => WN(wi) + ': ' + (wi === 3 ? ['lo'] : ['lo', 'up']).map(r => { const left = limit(st, wi, r) - sum(w[r]); return (r === 'lo' ? 'dưới ' : 'trên ') + sum(w[r]) + '/' + limit(st, wi, r) + (left > 0 ? ' (trống ' + left + ')' : left < 0 ? ' (thừa ' + -left + ')' : ''); }).join(', ')).join(' · ');
      draw.innerHTML = drawSvg(st, msel.length ? msel : sel, det);
      zp();
      const ov = overOf(st), fb = q('.kb-fitbtn');
      fb.hidden = !ov.length; fb.textContent = '⤢ FIT – co ngăn chèn giữa cho vừa (thừa ' + Math.max(0, ...ov) + ' mm)';
      fitScreen();
      let k = 0;
      q('.kb-sum').innerHTML = '<table class="kb-table"><thead><tr><th>#</th><th>Tường</th><th>Khu</th><th>Module</th><th>Rộng</th></tr></thead><tbody>' +
        A.flatMap(wi => ['lo', 'up'].flatMap(r => st.walls[wi][r].filter(x => x.t !== 'trong').map(x => '<tr class="kb-w' + wi + '"><td>' + (++k) + '</td><td>' + (wi === 3 ? 'Đảo' : wi + 1) + '</td><td>' + (r === 'lo' ? 'Dưới' : 'Trên') + '</td><td>' + TYPES[x.t].name + '</td><td>' + x.w + '</td></tr>'))).join('') + '</tbody></table>';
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
      if (wi === 3 && row === 'up') return say('Bàn đảo không có tủ trên');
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
    // vẽ bản đủ chi tiết ở chỗ khuất (cần có trên trang để đọc toạ độ thật) rồi copy lệnh AutoCAD
    async function copyCad() {
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:-10000px;top:0;width:1600px;height:900px;visibility:hidden';
      box.className = 'kb'; box.innerHTML = '<div class="kb-draw">' + drawSvg(st, null, true) + '</div>';
      rootEl.appendChild(box);
      const text = cadScript(box.querySelector('svg'));
      box.remove();
      try { await navigator.clipboard.writeText(text); say('Đã copy ' + (text.split('\n').length - 3) + ' nét – AutoCAD: bấm vào ô Command, Ctrl+V. Ctrl+Z 1 lần là gỡ.'); }
      catch { window.prompt('Copy đoạn này dán vào ô Command của AutoCAD:', text); }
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
      const p = pt.matrixTransform(layer.getScreenCTM().inverse());
      if (layer.dataset.layer === 'elev') return {wi: +layer.dataset.wall, along: p.x, h: st.ceil - p.y, p};
      // mặt bằng: dãy gần điểm nhất (out = 0 là nằm trong dải dãy đó)
      let best = null;
      for (const wi of act(st).filter(i => wiHint == null || i === wiHint)) {
        const f = frame(st, wi), rx = p.x - f.o[0], ry = p.y - f.o[1], u = rx * f.a[0] + ry * f.a[1], v = rx * f.d[0] + ry * f.d[1];
        const out = Math.max(0, -u - 150, u - st.walls[wi].len - 150) + Math.max(0, v - D.lo - 250, -v - (wi === 3 ? 350 : 150));
        if (!best || out < best.out) best = {wi, along: u, h: 0, p, out};
      }
      return best;
    }
    // điểm thả nằm trên tường nào (chữ L kéo được sang tường vuông góc)
    function hit(e) {
      for (const layer of draw.querySelectorAll('[data-layer]')) {
        const a = locate(layer, e), {x, y} = a.p;
        if (layer.dataset.layer === 'elev' ? x >= 0 && x <= st.walls[a.wi].len && y >= 0 && y <= st.ceil + 300
          : !a.out) return a;
      }
      return null;
    }
    // ---------- kéo tủ trên hình để đổi chỗ (mặt bằng và mặt đứng cùng chạy, tủ trên/dưới gắn theo) ----------
    draw.addEventListener('pointerdown', e => {
      const g = e.button === 0 && e.target.closest('[data-m]');
      if (!g) return;
      const wi = +g.dataset.wall, row = g.dataset.row, i = +g.dataset.i, layer = g.closest('[data-layer]');
      if ((cs(st, wi) && row === 'lo' && i === 0) || (cE(st, wi) && row === 'lo' && i === st.walls[wi].lo.length - 1) || st.walls[wi][row][i]?.p) return;   // tủ góc đứng yên
      drag = {wi, row, i, layer, tied: tiedOf(st, wi, row, i), x: e.clientX, y: e.clientY, start: locate(layer, e, wi).along, d: 0, moved: false};
    });
    addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.moved = true;
      drag.d = locate(drag.layer, e, drag.wi).along - drag.start;
      const q = (r, i) => '[data-m][data-wall="' + drag.wi + '"][data-row="' + r + '"][data-i="' + i + '"]';
      draw.querySelectorAll([q(drag.row, drag.i), ...drag.tied.map(i => q(other(drag.row), i))].join(',')).forEach(g => {
        const f = g.closest('[data-layer]').dataset.layer === 'plan' ? frame(st, drag.wi) : {a: [1, 0]};
        g.setAttribute('transform', 'translate(' + n(f.a[0] * drag.d) + ' ' + n(f.a[1] * drag.d) + ')');
        g.classList.add('is-drag');
      });
    });
    addEventListener('pointerup', e => {
      if (!drag) return;
      const d = drag;
      drag = null;
      if (!d.moved) return;
      swallowClick = true; setTimeout(() => { swallowClick = false; }, 0);
      const s = spans(st.walls[d.wi][d.row])[d.i], to = act(st).length > 1 ? hit(e) : null;
      const dwi = to && to.wi !== d.wi ? to.wi : d.wi;
      sel = {wi: dwi, row: d.row, i: relocate(st, d.wi, d.row, d.i, dwi, dwi === d.wi ? s.x + s.w / 2 + d.d : to.along)}; cur = dwi;
      commit();
    });
    // ---------- kéo module từ danh sách thả vào hình ----------
    rootEl.addEventListener('dragstart', e => { const b = e.target.closest?.('[data-add]'); if (b) { e.dataTransfer.setData('text/x-kb', b.dataset.add); e.dataTransfer.effectAllowed = 'copy'; } });
    // nháy đúp: phóng to vùng quanh điểm bấm (x3), nháy đúp lần nữa về toàn bộ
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
      if (b?.dataset.shape) {
        const k = b.dataset.shape;
        const S = {I: sample, L: sampleL, U: sampleU};
        if (S[k] && Object.values(S).some(f => encode(normalize(f())) === encode(st))) st = normalize({...S[k](), opt: st.opt}); else { st.shape = k; if (k === 'II') st.island = false; }
        if (k === 'U' && !st.walls[2].lo.length && !st.walls[2].up.length) st.walls[2] = EXTRA()[0];   // phương án cũ chưa có tường 3
        sel = null; return commit();
      }
      if (b?.dataset.ov) { st.own = {...st.own, [b.closest('[data-own]').dataset.own]: +b.dataset.ov}; sel = null; return commit(); }
      if (b?.dataset.act === 'island') { st.island = !st.island; if (st.island && !st.walls[3].lo.length) st.walls[3] = EXTRA()[1]; sel = null; return commit(); }
      if (b?.dataset.act === 'cad') return copyCad();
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
      if (sel && b?.hasAttribute('data-even')) { even(st, sel.wi, sel.row, msel.map(x => x.i)); return commit(); }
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
      if (t.hasAttribute('data-aisle')) { st.aisle = clamp(t.value, 800, 3000); return commit(); }
      if (t.hasAttribute('data-ix')) { st.ix = t.value === '' ? null : clamp(t.value, 0, 9000); return commit(); }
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

  const api = {TYPES, H, D, FPAD, SHAPES, act, cs, ce, cE, vS, frame, islX, drawSvg, cadScript, dim, chainH, chainV, uniq, zoomPan, lv, parseSize, snapGaps, sample, sampleL, sampleU, normalize, merge, even, autoFit, encode, decode, warnings, summary, limit, indexAt, move, retype, fit, fixCorner, tiedOf, relocate, resize, mount};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.GDKitchen = api;
    // trang khách /tu-bep tự gắn khi tải xong
    document.addEventListener('DOMContentLoaded', () => { const el = document.getElementById('kb-root'); if (el) mount(el, {mode: 'client'}); });
  }
})(typeof window !== 'undefined' ? window : globalThis);
