/* Công năng tủ bếp: bộ module tủ dưới / tủ trên / tủ cao, chỉnh trực quan đồng thời mặt bằng + mặt đứng.
   Dùng trong Tool nhỏ (danh mục "Công năng tủ bếp") và trang khách /tu-bep (không cần đăng nhập).
   Phương án nằm gọn trong link (#p=...) nên gửi khách tự chỉnh, khách bấm Chốt là copy lại link + bảng công năng gửi về.
   Không lưu server: máy đang dùng nhớ bản nháp (localStorage), link là bản lưu chính thức.
   3 bản vẽ chung 1 SVG cùng tỉ lệ: mặt bằng dưới, mặt đứng tường 1 phía trên gióng thẳng, mặt đứng tường 2 trải ra bên trái (gióng bẻ góc 45°). */
(function (root) {
  const C = root.GDCabinet || (typeof require !== 'undefined' ? require('./tu-core.js') : null);
  const {n, clamp, mmList, mmGroups, dim, chainH, chainV, uniq, cadScript, zoomPan, physics} = C, M0 = C.method, methodOf = C.methodOf;   // M0: luật sản xuất chung (tu-core.js METHOD), methodOf(st): + ghi đè st.opt
  const ST = M0.stone, AP = M0.apron;
  // Cao độ chuẩn GD HOME (mm): chân 100, đá dày 40, mặt bếp 850 (có máy rửa bát âm: 860 tháo nắp / 890 giữ nắp),
  // hở giữa bếp dưới và tủ trên luôn 600, trương 40 trên đỉnh tủ trên / tủ cao đến trần (trần nhập được, mặc định 2700)
  // Tủ trên 2 hàng cánh: hàng dưới ≥ 650 (vừa giá bát), hàng kho phía trên 400–600. Cánh ≤ 450 thì 1 cánh, không cánh nào < 200.
  // Tủ lạnh: 2 hồi gỗ 18 hai bên, khe 45 mỗi bên (40-50), hộc cao hơn tủ lạnh 50, đợt 18 rồi tủ kho phía trên
  const H = {chan: M0.plinth, da: ST + AP, mat: M0.counter, hop: M0.gap, cap: M0.cap, ceil: M0.ceil, fridge: M0.fridge.h, fdepth: M0.fridge.depth, panel: M0.panel, fgap: M0.fridge.gap, fair: M0.fridge.air, upLow: M0.upLow, door: M0.door, corner: M0.corner};   // corner: phần khuất tủ góc dưới = tới mặt cánh tủ dãy vuông góc (600 - cánh 18), nẹp đứng ngay sau
  // nẹp góc (giữa phần khuất tủ góc và cánh): khe móc 20, có núm / tay nắm 40 cho tay nắm không vướng tủ vuông góc
  const nep = st => methodOf(st).nep;
  const D = {lo: M0.depth.lo, up: M0.depth.up};
  const FPAD = 2 * (H.panel + H.fgap);   // rộng thùng tủ lạnh = rộng tủ lạnh + FPAD
  // nấc phụ kiện (rộng mặt cánh, cố định – không phải biên độ; phụ kiện thật = nấc - 36): lớn 600-900 (xoong nồi, giá bát), trung 450 / 600 (tủ kho đồ khô), nhỏ 250-450 (gia vị, dao thớt, đa năng, gạo, rác)
  const BIG = [600, 700, 800, 900], MID = [450, 600], SMALL = [250, 300, 350, 400, 450];
  // g: lo tủ dưới · up tủ trên · tall tủ cao · gap khoảng trống. s: chữ ngắn trên hình. ws: các rộng hay dùng (mm)
  // f: mặt cánh – c cánh mở (tự chia số cánh theo rộng), d2/d3 ngăn kéo, p1 giá kéo, lift cánh nâng, lift2 cánh nâng 2 tầng
  const TYPES = {
    chau: {g: 'lo', name: 'Tủ chậu rửa', s: 'Chậu', w: 850, ws: [600, 700, 800, 850, 900], f: 'c', top: 'sink'},
    // dưới bếp nấu: giá xoong nồi (phụ kiện) / ngăn kéo tự làm (vẫn tính theo nấc xoong nồi để sau đổi được) / lò nướng âm
    bep: {g: 'lo', name: 'Tủ bếp nấu – giá xoong nồi', s: 'Bếp', w: 800, ws: BIG, f: 'd2', top: 'hob'},
    bepk: {g: 'lo', name: 'Tủ bếp nấu – ngăn kéo (nấc xoong nồi)', s: 'Bếp', w: 800, ws: BIG, f: 'd2', top: 'hob'},
    bepl: {g: 'lo', name: 'Tủ bếp nấu – lò nướng âm', s: 'Bếp + lò', w: 600, ws: [600, 700, 800, 900], f: 'oven', top: 'hob'},
    xoong: {g: 'lo', name: 'Giá xoong nồi', s: 'Xoong nồi', w: 800, ws: BIG, f: 'd2'},
    nk: {g: 'lo', name: 'Tủ ngăn kéo', s: 'Ngăn kéo', w: 600, ws: [400, 450, ...BIG], f: 'd3'},
    canh: {g: 'lo', name: 'Tủ cánh mở', s: 'Cánh', w: 800, ws: [400, 450, ...BIG], f: 'c'},
    gv: {g: 'lo', name: 'Giá gia vị', s: 'Gia vị', w: 300, ws: SMALL, f: 'p1'},
    dao: {g: 'lo', name: 'Giá dao thớt', s: 'Dao thớt', w: 300, ws: SMALL, f: 'p1'},
    dn: {g: 'lo', name: 'Giá đa năng', s: 'Đa năng', w: 400, ws: SMALL, f: 'p1'},
    gao: {g: 'lo', name: 'Thùng gạo', s: 'Gạo', w: 300, ws: SMALL, f: 'p1'},
    rac: {g: 'lo', name: 'Thùng rác', s: 'Rác', w: 400, ws: SMALL, f: 'p1'},
    // máy rửa bát: lọt lòng 600 cố định (2 tủ bên cạnh có hồi riêng)
    mrb: {g: 'lo', name: 'Máy rửa bát âm (tháo nắp)', s: 'MRB', w: 600, ws: [600], f: 'app', mat: M0.counterMrb.tao},
    mrbn: {g: 'lo', name: 'Máy rửa bát âm (giữ nắp)', s: 'MRB', w: 600, ws: [600], f: 'app', mat: M0.counterMrb.giu},
    mrbb: {g: 'lo', name: 'Máy rửa bát bán âm (cánh + bảng điều khiển)', s: 'MRB', w: 600, ws: [600], f: 'app', mat: M0.counterMrb.ban},
    mrbd: {g: 'lo', name: 'Máy rửa bát độc lập (không cánh)', s: 'MRB', w: 600, ws: [600], f: 'app'},
    // lò âm chỉ 600: thùng rộng hơn thì 2 bên nẹp bù, ngăn kéo trên chạy suốt
    lo: {g: 'lo', name: 'Lò nướng âm dưới', s: 'Lò', w: 600, ws: [600, 650, 700, 750, 800, 900], f: 'oven'},
    // tủ góc liên hoàn ≥ 1050: 600 khuất sau tủ tường kia, phần cánh > 450
    // tủ góc liên hoàn: ruột là phụ kiện liên hoàn, không đợt; cánh kéo vẫn 1 mặt cánh như cánh mở, chỉ đổi kiểu mở. Tủ góc cánh mở thường: có đợt
    goc: {g: 'lo', name: 'Tủ góc liên hoàn cánh mở', s: 'Góc', w: 1050, ws: [1050], f: 'c', corner: true, lh: true},
    gock: {g: 'lo', name: 'Tủ góc liên hoàn cánh kéo', s: 'Góc kéo', w: 1050, ws: [1050], f: 'p1', corner: true, lh: true},
    gocd: {g: 'lo', name: 'Tủ góc cánh mở (đợt)', s: 'Góc', w: 1050, ws: [1050, 1100, 1150, 1200], f: 'c', corner: true},
    // tủ trên góc chữ L: 350 khuất sau tủ trên tường 2 + nẹp 20 / 40, cánh phần còn lại (thường bằng tủ góc dưới)
    tcg: {g: 'up', name: 'Tủ trên góc', s: 'Tủ trên góc', w: 1050, ws: [700, 750, 800, 850, 900, 950, 1000, 1050, 1100, 1150, 1200], f: 'c', corner: true},
    tc: {g: 'up', name: 'Tủ trên cánh mở', s: 'Tủ trên', w: 800, ws: [300, 350, 400, 450, ...BIG], f: 'c'},
    // axis: giữ rộng, gióng cùng tâm với tủ dưới (giá bát 800 cố định theo phụ kiện; hút mùi 800 ít mã nên hay dùng 700 / 900)
    say: {g: 'up', name: 'Giá bát cố định (cánh mở)', s: 'Giá bát', w: 800, ws: BIG, f: 'c', axis: true},
    sayn: {g: 'up', name: 'Giá bát nâng hạ (cánh ngang nâng 2 tầng)', s: 'Giá bát nâng', w: 800, ws: BIG, f: 'lift2', axis: true},
    hut: {g: 'up', name: 'Hút mùi', s: 'Hút mùi', w: 700, ws: [600, 700, 800, 900], f: 'hood', axis: true},
    // hút mùi âm tủ: thân máy giấu trong tủ, chỉ hở mặt hút 50 dưới đáy; hàng cánh dưới vẫn có cánh che
    huta: {g: 'up', name: 'Hút mùi âm tủ (hở đáy 50, có cánh)', s: 'Hút mùi âm', w: 600, ws: [600, 700, 800, 900], f: 'hoodin', axis: true},
    nang: {g: 'up', name: 'Tủ cánh nâng', s: 'Cánh nâng', w: 800, ws: BIG, f: 'lift'},
    ke: {g: 'up', name: 'Kệ hở', s: 'Kệ hở', w: 600, ws: [300, 400, 600, 800], f: 'open'},
    // đợt ngang treo tường (không thùng, không trương): đợt dày 30 sâu 250, dưới mỗi đợt có LED
    dot: {g: 'up', name: 'Đợt ngang (LED dưới đợt)', s: 'Đợt ngang', w: 800, ws: [300, 400, 450, 600, 800, 900, 1000, 1200], f: 'shelf'},
    tl: {g: 'tall', name: 'Tủ lạnh (kho trên)', s: 'Tủ lạnh', w: 750 + FPAD, ws: [600, 700, 750, 800, 900, 1000].map(v => v + FPAD), f: 'fridge'},
    lc: {g: 'tall', name: 'Tủ lò nướng + vi sóng', s: 'Lò + VS', w: 600, ws: [600], f: 'ovens'},
    // tủ kho đồ khô: khoang cao tối thiểu 1760 – tủ cao chân 100 tới tủ trên (trần ≥ 2200) luôn đủ
    kho: {g: 'tall', name: 'Tủ kho đồ khô (phụ kiện)', s: 'Đồ khô', w: 450, ws: MID, f: 'tallc'},
    // khoang bo góc đầu dãy: ván uốn cong bán kính = rộng khoang (18-250), chỉ đặt ở 2 đầu dãy; mặt đá chạy bo theo
    bo: {g: 'lo', name: 'Khoang bo góc đầu dãy (R = rộng)', s: 'Bo', w: 250, ws: [18, 50, 100, 150, 200, 250], f: 'bo'},
    bot: {g: 'up', name: 'Tủ trên bo góc đầu dãy (R = rộng)', s: 'Bo', w: 250, ws: [18, 50, 100, 150, 200, 250], f: 'bo'},
    trong: {g: 'gap', name: 'Khoảng trống', s: 'Trống', w: 300, ws: [100, 150, 200, 300, 500], f: ''},
  };
  const GROUPS = [['lo', 'Tủ dưới'], ['up', 'Tủ trên'], ['tall', 'Tủ cao'], ['gap', 'Khác']];
  const ROW_OK = {lo: ['lo', 'tall', 'gap'], up: ['up', 'gap']};
  // kiểu cánh huỳnh (khi bật Huỳnh pano): 0 pano ghép vuông · 1 vát · 2 chỉ nổi (shaker mảnh) · 3 đôi (thanh giữa) · 4 kính · 5 pano phẳng (khung + lòng lõm, phay 1 tấm: không mối) · 6 pano ghép chéo (mối 45°) · 7 cánh phẳng (tấm trơn)
  const HS = M0.hs;
  const OPTS = [['khe', 'Núm / tay nắm', 'Khe móc'], ['lot', 'Phủ hồi', 'Lọt hồi'], ['pano', 'Cánh phẳng', 'Huỳnh pano']];
  const SHAPES = {I: 'chữ I', L: 'chữ L', U: 'chữ U', II: 'song song 2 vế'};
  const ROW_NAME = {lo: 'Tủ dưới / tủ cao', up: 'Tủ trên'};
  const KEY = 'gd-tu-bep';
  const EL = st => st.ceil + 1700;
  const TW = M0.wallThick, GW = TW;   // tường dày 140; 2 mặt đứng gặp nhau ở góc kẹp sát tường cắt ở giữa   // khoảng dời mặt đứng ra khỏi mặt bằng (mm trên hình): sàn mặt đứng cách tường mặt bằng 1700 (chỗ cho dim + tên mặt đứng sát bản vẽ của nó)
  const m = (t, w) => t === 'tl' ? {t, w: w || TYPES[t].w, h: H.fridge, d: H.fdepth} : {t, w: w || TYPES[t].w};
  const TLW = TYPES.tl.w;
  // cao độ theo phương án: mặt bếp theo máy rửa bát, đáy tủ trên = mặt bếp + 600, đỉnh tủ = trần - trương
  function lv(st) {
    const mat = Math.max(H.mat, ...act(st).flatMap(wi => st.walls[wi].lo.map(x => TYPES[x.t].mat || 0)));
    return {mat, upB: mat + hopOf(st), top: st.ceil - H.cap};
  }
  // ốp tường giữa tủ dưới và tủ trên: k 0 không · 1 đá · 2 gạch · 3 kính. Gạch: số hàng gạch nguyên + mạch gần 600 nhất = cao hở; đá / kính: cao nhập (mặc định 600).
  // Tấm đá dài tối đa 2400, kính 2440: dài hơn thì cảnh báo + mạch ghép (j: vị trí mạch từng tường, trống = tự chia đều)
  const BSK = ['Không ốp', 'Đá', 'Gạch', 'Kính'], BST = [0, 20, 10, 10], SLAB = 2400, SLAB_MIN = 150;   // tấm đá tự chia ngắn nhất 150; đá dày 20, kính / gạch 10; khổ đá 1200 × 2400, kính 2440
  const splOf = st => st.bs?.k === 1 ? SLAB : 2440;
  const BS0 = () => ({k: 3, h: 600, tw: 300, th: 600, m: 2, j: [[], [], []]});
  const tileRows = b => Math.max(1, Math.round((H.hop + b.m) / (b.th + b.m)));
  function hopOf(st) { const b = st.bs; return !b?.k ? H.hop : b.k === 2 ? tileRows(b) * b.th + (tileRows(b) - 1) * b.m : b.h; }
  function normBs(b) {
    const o = BS0(); if (!b || typeof b !== 'object') return {...o, k: 0};   // phương án / link cũ: không ốp (mẫu mới có sẵn kính 600)
    return {k: [0, 1, 2, 3].includes(+b.k) ? +b.k : 0, h: clamp(b.h || o.h, 300, 1200), tw: clamp(b.tw || o.tw, 50, 1200), th: clamp(b.th || o.th, 50, 1200), m: clamp(b.m ?? o.m, 0, 10), c: /^#[0-9a-f]{6}$/i.test(b.c || '') ? b.c : '',
      j: [0, 1, 2].map(i => (Array.isArray(b.j?.[i]) ? b.j[i] : []).slice(0, 10).map(x => clamp(x, 0, 9000)).sort((p, q) => p - q))};
  }
  // dãy ốp của 1 tường: các đoạn tủ dưới liền nhau có mặt đá (bỏ tủ cao / khoảng trống); ô góc bị tủ dãy kia che vẫn có đá nên ốp tới góc
  function bsRuns(st, wi) {
    if (wi > 2) return [];
    const out = [];
    for (const s of spans(st.walls[wi].lo)) { if (!s.p && TYPES[s.t].g !== 'lo') continue; const l = out.at(-1); if (l && Math.abs(l[1] - s.x) < 1) l[1] = s.x + s.w; else out.push([s.x, s.x + s.w]); }
    const l = out.at(-1), W = st.walls[wi].len;
    if (ce(st, wi) && l && Math.abs(l[1] - (W - DLo(st))) < 1) l[1] = W;
    if ((cs(st, wi) || vS(st, wi)) && out[0]?.[0] < 1) out[0][0] = BST[st.bs?.k] || 0;   // góc: ốp tường kia chạy suốt, ốp tường này áp vào
    return out;
  }
  // thiết bị mặt đá (it.k): chậu [khoét rộng, khoét sâu, sâu chậu], bếp từ [bếp rộng, bếp sâu, khoét rộng, khoét sâu]
  const EQ0 = {sink: [760, 440, 200], hob: [730, 430, 680, 380]};
  const hasEq = it => !!TYPES[it.t].top && it.t !== 'bepl';   // tủ bếp + lò âm: chưa nhập thiết bị mặt đá (lò chiếm chỗ thân bếp)
  const eqOf = it => { const d = EQ0[TYPES[it.t].top]; return d.map((v, i) => it.k?.[i] || v); };
  // lỗ khoét [u0, u1, v0, v1]: giữa tủ theo chiều dọc; chậu cách mép đá trước 90, bếp mặt kính cách mép trước 50 (thu lại nếu tủ hẹp)
  function cutOf(s, eq, x, x1, st) {
    const hob = TYPES[s.t].top === 'hob', cw = Math.min(hob ? eq[2] : eq[0], x1 - x - (hob ? 60 : 2 * H.panel + 40)), cd = Math.min(hob ? eq[3] : eq[1], DLo(st) - 120), c = (x + x1) / 2;
    const vc = hob ? DLo(st) - 50 - Math.min(eq[1], DLo(st) - 70) / 2 : DLo(st) - 90 - cd / 2;
    return [c - cw / 2, c + cw / 2, vc - cd / 2, vc + cd / 2];
  }
  // mạch ghép: bs ốp tường, ct mặt đá – cùng 1 cách lưu / cảnh báo / kéo
  const JK = {bs: {runs: bsRuns, joints: (st, wi, r) => bsJoints(st, wi, r), store: st => st.bs.j, len: splOf}, ct: {runs: ctRuns, joints: (st, wi, r) => ctJoints(st, wi, r), store: st => st.ct.j, len: () => SLAB}};
  const allJ = (st, wi, k = 'bs') => JK[k].runs(st, wi).flatMap(r => JK[k].joints(st, wi, r));
  // mặt đá: các đoạn tủ dưới liền nhau có đá (bỏ tủ cao, khoảng trống, ô góc thuộc dãy kia)
  function ctRuns(st, wi) {
    const out = [];
    for (const s of spans(st.walls[wi].lo)) { if (s.p || TYPES[s.t].g !== 'lo') continue; const l = out.at(-1); if (l && Math.abs(l[1] - s.x) < 1) l[1] = s.x + s.w; else out.push([s.x, s.x + s.w]); }
    // góc: đá ô góc 600 × 600 thuộc dãy giữ tủ góc (mạch nằm trên dãy kia); st.cw[k] = 1 đổi: ô góc thuộc dãy kia, mạch dời sang dãy giữ tủ góc. Hai tấm chạm đúng 1 đường (không hở, không chồng)
    const L = st.walls[wi].len, sw1 = (st.cw || [])[0], sw2 = (st.cw || [])[1], fst = out[0], lst = out.at(-1);
    const s0 = wi === 0 ? sw1 : wi === 2 ? sw2 : 0, e0 = wi === 0 ? sw2 : wi === 1 ? sw1 : 0;
    if (fst && s0) { if (cs(st, wi) && fst[0] < 1) fst[0] = DLo(st); else if (vS(st, wi) && Math.abs(fst[0] - DLo(st)) < 1) fst[0] = 0; }
    if (lst && e0) { if (cE(st, wi) && Math.abs(lst[1] - L) < 1) lst[1] = L - DLo(st); else if (ce(st, wi) && Math.abs(lst[1] - (L - DLo(st))) < 1) lst[1] = L; }
    return out;
  }
  const holesOf = (st, wi) => spans(st.walls[wi].lo).filter(s => !s.p && hasEq(s)).map(s => Object.assign(cutOf(s, eqOf(s), s.x, s.x + s.w, st), {top: TYPES[s.t].top, mt: st.walls[wi].lo[s.i].mt | 0}));
  // mạch mặt đá: theo vị trí nhập; chưa nhập thì chia đều tấm ≤ 2400, tránh lỗ khoét chậu / bếp 100
  function ctJoints(st, wi, [a, b]) {
    const own = st.ct?.j?.[wi] || [];
    if (own.length) return own.filter(x => x > a + 1 && x < b - 1);
    const k = Math.ceil((b - a) / SLAB), H0 = holesOf(st, wi);
    // tấm tự chia không được ngắn hơn SLAB_MIN (né lỗ khoét có thể đẩy mạch sát đầu tấm làm ra mảnh đá vụn): kẹp mạch cách mép tấm trước / sau ≥ SLAB_MIN
    const J = Array.from({length: k - 1}, (_, i) => { let j = a + (b - a) * (i + 1) / k; for (const h of H0) if (j > h[0] - 100 && j < h[1] + 100) j = j - h[0] < h[1] - j ? h[0] - 100 : h[1] + 100; return Math.round(j); });
    return J.map((j, i) => Math.round(Math.min(b - SLAB_MIN * (J.length - i), Math.max(a + SLAB_MIN * (i + 1), j))));
  }
  // mạch ghép trong dãy [a, b]: theo vị trí nhập; tường chưa nhập thì chia đều thành tấm ≤ 2440
  function bsJoints(st, wi, [a, b]) {
    const own = st.bs.j?.[wi] || [];
    if (own.length) return own.filter(x => x > a + 1 && x < b - 1);
    const k = Math.ceil((b - a) / splOf(st)); return Array.from({length: k - 1}, (_, i) => Math.round(a + (b - a) * (i + 1) / k));
  }
  // khối ốp (u0, u1, y0, y1, tên): đá / kính từng tấm hở mạch 2; gạch từng viên (quá 300 viên thì gộp theo hàng)
  function splash(st, wi, B) {
    const b = st.bs, V = lv(st), y0 = V.mat, nm = 'Ốp ' + BSK[b.k].toLowerCase();
    for (const r of bsRuns(st, wi)) {
      if (b.k !== 2) { const e = [r[0], ...bsJoints(st, wi, r), r[1]]; for (let i = 1; i < e.length; i++) B(e[i - 1] + (i > 1 ? 1 : 0), e[i] - (i < e.length - 1 ? 1 : 0), y0, V.upB, nm); continue; }
      const nr = tileRows(b), nc = Math.ceil((r[1] - r[0]) / (b.tw + b.m)), many = nr * nc > 300;
      for (let i = 0; i < nr; i++) { const z = y0 + i * (b.th + b.m);
        if (many) B(r[0], r[1], z, z + b.th, nm); else for (let c = 0; c < nc; c++) { const u = r[0] + c * (b.tw + b.m); B(u, Math.min(u + b.tw, r[1]), z, z + b.th, nm); } }
    }
  }

  // thống kê vật liệu (trích từ khối 3D): đá mặt bếp theo tường (diện tích sau khoét, các tấm giữa mạch), ốp tường diện tích + số viên gạch
  const m2 = a => Math.round(a / 1e4) / 100;
  function qty(st, M = model(st)) {
    const A = act(st), V = lv(st), b = st.bs, ar = (L, f) => L.reduce((a, x) => a + (x.pl && f === 'v' ? areaP(x.pl) : (x[f][1] - x[f][0]) * (x.u[1] - x.u[0])), 0);   // đá tính tấm CHƯA khoét (đá bán theo tấm, không trừ lỗ chậu / bếp)
    const ct = A.map(wi => ({wi, area: ar(M.filter(x => x.w === wi && x.n === 'Đá'), 'v'), pcs: ctRuns(st, wi).flatMap(r => { const e = [r[0], ...ctJoints(st, wi, r), r[1]]; return e.slice(1).map((x, i) => x - e[i]); })}));
    const bs = b?.k ? A.filter(wi => wi < 3).map(wi => ({wi, area: ar(M.filter(x => x.w === wi && x.k === 'splash'), 'y'), n: b.k === 2 ? bsRuns(st, wi).reduce((a, r) => a + tileRows(b) * Math.ceil((r[1] - r[0]) / (b.tw + b.m)), 0) : 0, h: V.upB - V.mat})) : [];
    return {ct, bs, ctArea: ct.reduce((a, x) => a + x.area, 0), bsArea: bs.reduce((a, x) => a + x.area, 0), tiles: bs.reduce((a, x) => a + x.n, 0)};
  }
  const qtyLines = (st, Q = qty(st)) => ['Đá mặt bếp' + (st.mat?.st?.n ? ' ' + st.mat.st.n : '') + ' dày 20: ' + m2(Q.ctArea) + ' m² (tấm chưa khoét) · ' + Q.ct.map(c => WN(c.wi) + ' ' + c.pcs.join(' + ')).join(' · ') + ' (tấm 1200 × 2400)']
    .concat(st.bs?.k ? ['Ốp ' + BSK[st.bs.k].toLowerCase() + (st.bs.k === 1 ? ' (cùng đá mặt bếp)' : st.bs.k === 2 ? ' ' + st.bs.tw + ' × ' + st.bs.th : '') + ' dày ' + BST[st.bs.k] + ': ' + m2(Q.bsArea) + ' m²' + (st.bs.k === 2 ? ' · ' + Q.tiles + ' viên (tính cả viên cắt)' : '') + ' · ' + Q.bs.map(c => WN(c.wi) + ' ' + m2(c.area) + ' m²' + (c.n ? ' / ' + c.n + ' viên' : '')).join(' · ')] : []);

  // kiểu lắp chậu: âm (mặc định) / dương / bán âm – chỉ là ghi chú trên bản vẽ thống kê, hình 3D vẫn vẽ chậu dưới đá
  const MT = ['chậu lắp âm (mặc định)', 'chậu lắp dương', 'chậu lắp bán âm'];
  // thống kê chi tiết từ khối 3D: đá, ốp từng tường, số gạch, LED (dài / số đoạn), tay nắm (thanh) và núm (tròn ≤ 25 mm)
  function stats(st, M = model(st)) {
    const Q = qty(st, M), hd = M.filter(b => /^Tay nắm/.test(b.n)), kn = hd.filter(b => b.u[1] - b.u[0] <= 25 && b.y[1] - b.y[0] <= 25), led = M.filter(b => b.k === 'led');
    const S = {stone: Q.ctArea, walls: Q.bs.map(c => ({wi: c.wi, area: c.area, tiles: c.n})), clad: Q.bsArea, tiles: Q.tiles, apron: M.filter(b => b.n === 'Kẹp lợi' && !b.pl).reduce((a, b) => a + Math.max(b.u[1] - b.u[0], b.v[1] - b.v[0]), 0), ledN: led.length, ledLen: led.reduce((a, b) => a + (b.u[1] - b.u[0]), 0), handles: hd.filter(b => b.hk !== 'cup').length - kn.length, knobs: kn.length, cups: hd.filter(b => b.hk === 'cup').length, hinges: M.filter(b => b.n === 'Bản lề').reduce((a, b) => (a[b.hl] = (a[b.hl] || 0) + 1, a), {}), legs: M.filter(b => b.n === 'Chân tăng').length, rails: M.filter(b => b.n === 'Ray bi' && b.rl).reduce((a, b) => (a[b.rl] = (a[b.rl] || 0) + .5, a), {})};
    S.apronA = S.apron * H.da; S.stoneAll = S.stone + S.apronA;   // kẹp lợi: dài × cao nhìn 40, mm²
    return S;
  }
  // các dòng bảng thống kê (dùng chung cho cửa sổ in và bảng trong bản vẽ); đá = tấm chưa khoét + kẹp lợi (dài × 40), m²
  const statRows = (st, S = stats(st)) => [['Đá mặt bếp (tấm chưa khoét)', m2(S.stone) + ' m²'], ['Kẹp lợi (' + (Math.round(S.apron / 10) / 100) + ' m × 40)', m2(S.apronA) + ' m²'], ['Tổng đá (mặt + kẹp lợi)', m2(S.stoneAll) + ' m²', 1]]
    .concat(S.walls.map(w => ['Ốp ' + WN(w.wi), m2(w.area) + ' m²' + (w.tiles ? ' · ' + w.tiles + ' viên' : '')]), st.bs?.k ? [['Ốp tường – tổng', m2(S.clad) + ' m²', 1], ...(S.tiles ? [['Gạch ốp – tổng', S.tiles + ' viên (tính cả cắt)']] : [])] : [],
      [['LED', S.ledN + ' đoạn · ' + (Math.round(S.ledLen / 10) / 100) + ' m'], ['Tay nắm (thanh)', S.handles + ' cái'], ['Núm', S.knobs + ' cái'], ...(S.cups ? [['Tay nắm sò', S.cups + ' cái']] : []), ...Object.entries(S.hinges || {}).map(([k, v]) => ['Bản lề giảm chấn ' + k, v + ' cái']), ...Object.entries(S.rails || {}).map(([k, v]) => ['Ray bi giảm chấn dài ' + k, v + ' bộ']), ...(S.legs ? [['Chân tăng chỉnh (cao ' + H.chan + ')', S.legs + ' cái']] : [])]);
  // bảng trong bản vẽ: [{id, t (tiêu đề), h (đầu cột), w (rộng cột), r: [{c: ô, b: in đậm, red: thiếu, pk: khoá ô mã, eq: mở bảng thiết bị}]}]
  function qTables(st, M = model(st), S = stats(st, M)) {
    const R0 = statRows(st, S), iL = R0.findIndex(r => r[0] === 'LED'), da = M.filter(b => b.n === 'Đá');
    const dr = R0.slice(0, iL).map(r => ({c: [r[0], r[1]], b: r[2]})).concat(da.flatMap(b => (b.ho || []).filter(h => h.uv).map(h => ({c: ['Khoét ' + (h.top === 'hob' ? 'bếp ' : 'chậu ') + n(h.uv[1] - h.uv[0]) + ' × ' + n(h.uv[3] - h.uv[2]), h.top === 'sink' ? MT[h.mt | 0] : '']}))));
    // phụ kiện: dòng thống kê (LED, tay nắm, bản lề, ray, chân) + phụ kiện trong tủ (rổ, giá…) đếm theo tủ
    // giá bát + giá đĩa của 1 tủ = 1 bộ 2 tầng; giá xoong nồi mỗi tầng kéo 1 bộ
    const accN = b => { const t = b.m[1] === 'up' && st.walls[b.m[0]]?.up[b.m[2]]?.t, w = (b.n.match(/[0-9]+$/) || [''])[0]; return /^Giá (bát|đĩa) /.test(b.n) ? (t === 'sayn' ? 'Giá bát đĩa nâng hạ ' : 'Giá bát đĩa cố định 2 tầng ') + w : b.n; };
    const acc = {}; new Set(M.filter(b => b.k === 'acc' && b.m && !/^(Bản lề|Ray bi|Chân tăng)$/.test(b.n)).map(b => b.m.join('|') + (/^Giá xoong nồi/.test(b.n) ? '|' + b.y[0] : '') + '|' + accN(b))).forEach(k => { const nm = k.split('|').pop(); acc[nm] = (acc[nm] || 0) + 1; });
    const pr = R0.slice(iL).filter(r => !/^\D+: 0|^0 /.test(r[1]) && !/^0 cái/.test(r[1])).map(r => [r[0], r[1]]).concat(Object.entries(acc).map(([k, v]) => [k, v + ' bộ'])).map(([a, b]) => ({c: [a, b, st.pk?.[a] || ''], pk: a}));
    return [{id: 'da', t: 'THỐNG KÊ ĐÁ · ỐP', h: ['Hạng mục', 'Số lượng'], w: [1750, 1250], r: dr},
      {id: 'pk', t: 'PHỤ KIỆN BẾP', h: ['Phụ kiện', 'Số lượng', 'Mã (bấm để ghi)'], w: [1600, 800, 1100], r: pr},
      {id: 'tb', t: 'THIẾT BỊ – KHOANG ĐANG ĐỂ', h: ['Thiết bị', 'Vị trí', 'Khoang R × C × S', 'Mã'], w: [1050, 1050, 1250, 1000], r: equip(st, M).map(e => ({c: [e.n, e.at, e.sz, e.code || 'CHƯA CÓ'], red: !e.code, eq: 1}))},
      {id: 'tm', t: 'THUYẾT MINH – ĐÃ XỬ LÝ / CẢNH BÁO', h: ['Ý', 'Cách xử lý'], r: notes(st, M)}];
  }
  // bảng thuyết minh: luật đã áp (để hiểu công năng) + cảnh báo chưa xử lý (đỏ)
  function notes(st, M) {
    const miss = equip(st, M).filter(e => !e.code).length, r = [
      ['Mặt đá', 'Đá 20 + kẹp lợi 20, đua ' + OV(st) + ' trước mặt cánh'],
      ...(hasDW(st) ? [['Máy rửa bát', 'Rộng 600 × sâu 600, mặt cánh bằng máy → mặt đá sâu ' + DLo(st)]] : []),
      ['Bản vẽ', 'Mặt đứng, mặt cắt, mặt bằng cắt trích từ 3D; khung tủ mặt bằng theo danh sách tủ'],
      ['Copy AutoCAD', 'Nét sau cánh tự bỏ; chân, chân tăng lớp MO 50%; phụ kiện lớp MẢNH; ngăn kéo = nét đồ (không tô cắt)'],
      ['Thiết bị', miss ? miss + ' thiết bị chưa có mã' : 'Đủ mã'],
    ].map(c => ({c, red: c[0] === 'Thiết bị' && miss}));
    return r.concat(warnings(st).map(w => ({c: ['Cảnh báo', w], red: 1})));
  }
  // thiết bị theo tủ: khoang lọt lòng (giữa 2 hồi, theo khối 3D) để gửi khách chọn máy. Mã: chậu / bếp = mã nhập ở 🔌 Thiết bị, máy khác = bảng thiết bị (st.eqt) theo loại, lần lượt
  function equip(st, M = model(st)) {
    const V = lv(st), K = H.panel, used = {}, out = [], take = k => { const L = (st.eqt || []).filter(x => x.k === k), i = used[k] = (used[k] ?? -1) + 1, x = L[i]; return x ? [x.c, x.b].filter(Boolean).join(' ') : ''; };
    const wid = (wi, x, x1) => { const H2 = M.filter(b => b.w === wi && b.n === 'Hồi' && b.y[1] > V.mat), a = Math.max(x, ...H2.filter(b => b.u[1] <= x + K + 1 && b.u[1] >= x - 1).map(b => b.u[1])), c = Math.min(x1, ...H2.filter(b => b.u[0] >= x1 - K - 1 && b.u[0] <= x1 + 1).map(b => b.u[0])); return Math.round(c - a); };
    for (const wi of act(st)) for (const r of ['lo', 'up']) for (const s of spans(st.walls[wi][r] || [])) { if (s.p) continue; const t = TYPES[s.t], it = st.walls[wi][r][s.i], at = WN(wi) + (r === 'up' ? ' · trên #' : ' · dưới #') + (s.i + 1), mm = [wi, r, s.i] + '', mine = M.filter(b => String(b.m) === mm);
      const app = nm => mine.find(b => b.k === 'app' && b.n === nm), hy = b => b ? Math.round(b.y[1] - b.y[0] + 20) : '?', W = wid(wi, s.x, s.x + s.w), DZ = Math.round(Math.max(0, ...mine.filter(b => b.k === 'body').map(b => b.v[1]))) || DLo(st), cut = k => { const c = cutOf(s, k, s.x, s.x + s.w, st); return Math.round(c[1] - c[0]) + ' × ' + Math.round(c[3] - c[2]); };
      if (t.top === 'sink') { const k = eqOf(it); out.push({n: 'Chậu rửa', at, sz: 'khoét ' + cut(k) + ' · sâu chậu ≤ ' + k[2], code: it.mc}, {n: 'Vòi rửa', at, sz: '—', code: take('voi')}); }
      if (t.top === 'hob') { const k = eqOf(it); out.push({n: 'Bếp', at, sz: 'khoét ' + cut(k) + ' · mặt kính ≤ ' + (s.w - 20), code: it.mc}); }
      if (t.f === 'oven') out.push({n: 'Lò nướng âm', at, sz: W + ' × ' + hy(app('Lò nướng')) + ' × ' + DZ, code: take('lo')});
      if (t.f === 'ovens') out.push({n: 'Lò nướng âm', at, sz: W + ' × ' + hy(app('Lò nướng')) + ' × ' + DZ, code: take('lo')}, {n: 'Lò vi sóng âm', at, sz: W + ' × ' + hy(app('Vi sóng')) + ' × ' + DZ, code: take('vs')});
      if (/^mrb/.test(s.t)) out.push({n: 'Máy rửa bát', at, sz: s.w + ' × ' + Math.round(V.mat - H.da) + ' × ' + DZ, code: take('mrb')});
      if (t.f === 'hood' || t.f === 'hoodin') out.push({n: 'Hút mùi', at, sz: (t.f === 'hoodin' ? 'lòng ' + (s.w - 2 * K) : 'rộng ' + s.w), code: take('hut')});
      if (t.f === 'fridge') { const sh = mine.find(b => b.n === 'Đợt trên tủ lạnh'); out.push({n: 'Tủ lạnh', at, sz: W + ' × ' + (sh ? Math.round(sh.y[0]) : '?') + ' × ' + DZ, code: take('tl')}); } }
    return out;
  }
  const tsv = tb => [tb.h, ...tb.r.map(r => r.c)].map(c => c.map(v => String(v).replace(/[\t\n]/g, ' ')).join('\t')).join('\n');   // copy dán thẳng vào Excel
  const statsHtml = (st, S = stats(st)) => '<table class="kb-stat"><thead><tr><th>Hạng mục</th><th>Số lượng</th></tr></thead><tbody>' +
    statRows(st, S).map(r => '<tr' + (r[2] ? ' class="kb-tot"' : '') + '><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') + '</tbody></table>';

  // mẫu chữ L: tủ góc ở góc, tủ lạnh sang tường 2; tủ trên tường 1 bắt đầu sau mặt cắt tủ trên tường 2 (350)
  const OPT0 = () => ({khe: false, lot: false, pano: false, hs: 0, gap: 0, tn: 0});
  // tường 3 (chữ U) và đảo dùng khi bật; đảo chỉ có tủ dưới
  const EXTRA = () => [{len: 2400, lo: [m('canh'), m('nk', 600)], up: [m('tc'), m('tc', 600)]}, {len: 1800, lo: [m('nk', 600), m('canh', 600), m('canh', 600)], up: []}];
  const sampleL = () => ({shape: 'L', ceil: H.ceil, opt: OPT0(), bs: BS0(), walls: [
    {len: 3200, lo: [m('goc'), m('chau'), m('nk'), m('bep', 700)], up: [m('tcg', 1075), m('say'), m('tc', 625), m('hut')]},
    {len: 2400, lo: [m('tl'), m('kho'), m('nk', 450)], up: [m('trong', TLW + 450), m('tc', 450)]}, ...EXTRA(),
  ], island: false, aisle: 1200});
  // mẫu chữ U: chậu + máy rửa bát tường 1, tủ lạnh tường 2, bếp nấu tường 3 (tam giác bếp)
  const sampleU = () => ({shape: 'U', ceil: H.ceil, opt: OPT0(), bs: BS0(), island: false, aisle: 1200, walls: [
    {len: 3600, lo: [m('goc'), m('chau'), m('mrb'), m('nk', 480)], up: [m('tcg', 1075), m('say'), m('tc', 600), m('tc', 775)]},
    {len: 2400, lo: [m('tl'), m('kho'), m('nk', 450)], up: [m('trong', TLW + 450), m('tc', 450)]},
    {len: 2400, lo: [m('goc'), m('bep'), m('nk', 550)], up: [m('tcg', 1100), m('hut'), m('tc', 600)]}, EXTRA()[1],
  ]});
  const sample = () => ({shape: 'I', ceil: H.ceil, opt: OPT0(), bs: BS0(), walls: [
    {len: 3200, lo: [m('tl'), m('chau'), m('nk'), m('bep')], up: [m('trong', TLW + 25), m('say'), m('tc', 675), m('hut')]},
    {len: 2400, lo: [m('kho'), m('canh'), m('nk', 500)], up: [m('trong', 450), m('tc'), m('tc', 600)]}, ...EXTRA(),
  ], island: false, aisle: 1200});
  // Dữ liệu từ link/bộ nhớ: chỉ nhận loại tủ đã biết, số đo trong khoảng hợp lý (link ai cũng sửa được)
  // bảng thiết bị dán hàng loạt / đọc từ ảnh: {k: loại, c: mã, b: hãng, n: tên, p: KT sản phẩm, u: KT khoét đá}
  // mã phụ kiện anh tự ghi trong bảng phụ kiện: {tên dòng: mã}
  const normPk = p => Object.fromEntries(Object.entries(p && typeof p === 'object' ? p : {}).filter(([k, v]) => typeof k === 'string' && k.length <= 80 && typeof v === 'string' && v.trim()).slice(0, 60).map(([k, v]) => [k, v.trim().slice(0, 60)]));
  const EQK = {bep: 'Bếp', chau: 'Chậu', voi: 'Vòi', hut: 'Hút mùi', lo: 'Lò nướng', vs: 'Vi sóng', mrb: 'Máy rửa bát', tl: 'Tủ lạnh', khac: 'Khác'};
  const normEqt = L => (Array.isArray(L) ? L : []).filter(x => x && EQK[x.k]).slice(0, 60).map(x => ({k: x.k, ...Object.fromEntries(['c', 'b', 'n', 'p', 'u'].map(f => [f, String(x[f] || '').slice(0, f === 'n' ? 120 : 80)]))}));
  // đọc kết quả AI trả về theo dòng "LOẠI | MÃ | HÃNG | TÊN | KT sản phẩm | KT khoét" (dùng chung server /api/catalogue/equipment-list và ô "Dán kết quả")
  const parseEqLines = text => { const cell = (v, k) => String(v || '').replace(/[*`]/g, '').trim().slice(0, k);
    return String(text || '').split(/\r?\n/).map(l => l.replace(/^\s*[-•\d.)]+\s*/, '').split('|')).filter(c => c.length >= 3 && EQK[cell(c[0], 8).toLowerCase()])
      .map(c => ({k: cell(c[0], 8).toLowerCase(), c: cell(c[1], 60), b: cell(c[2], 60), n: cell(c[3], 120), p: cell(c[4], 80), u: cell(c[5], 80)})).filter(x => x.c || x.n).slice(0, 60); };
  // prompt để hỏi AI khác (ChatGPT…) khi không dùng khoá Gemini của web
  const eqPrompt = (codes, notes) => 'Danh sách mã thiết bị bếp chưa phân loại: ' + codes.map(c => '"' + c + '"').join(', ') + '.\nVới mỗi thiết bị, tra thông số chính hãng và trả lời MỖI THIẾT BỊ 1 DÒNG, đúng dạng, không giải thích, không đánh số:\nLOẠI | MÃ | HÃNG | TÊN | KT sản phẩm rộng x sâu x cao mm | KT khoét đá rộng x sâu mm\n' +
    'LOẠI chỉ là 1 trong: ' + Object.keys(EQK).map(k => k + ' (' + EQK[k].toLowerCase() + ')').join(', ') + '. Không tìm thấy thì để trống ô, không đoán số.' + (notes && notes.trim() ? '\nThông tin thêm từ người dùng: ' + notes.trim().slice(0, 2000) : '');
  function normalize(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const row = (list, r) => (Array.isArray(list) ? list : []).slice(0, 40)
      .filter(x => TYPES[x?.t] && ROW_OK[r].includes(TYPES[x.t].g)).map(x => Object.assign(x.t === 'tl' ? {t: x.t, w: clamp(x.w, 500, 3000), h: clamp(x.h || H.fridge, 1200, 2300), d: clamp(x.d || H.fdepth, 400, 1000)} : {t: x.t, w: clamp(x.w, x.t === 'trong' ? 10 : BO(x.t) ? 18 : 100, BO(x.t) ? 250 : 3000)}, x.sh ? {sh: 1} : {}, x.fix ? {fix: 1} : {}, hasEq(x) && Array.isArray(x.k) && x.k.length ? {k: x.k.slice(0, 4).map(v => clamp(v, 20, 1500))} : {}, hasEq(x) && (x.mc || x.mn) ? {mc: String(x.mc || '').slice(0, 60), mn: String(x.mn || '').slice(0, 120)} : {}, TYPES[x.t].top === 'sink' && (x.mt === 1 || x.mt === 2) ? {mt: x.mt} : {}, normEd(x.ed)));
    const walls = [0, 1, 2, 3, 4].map(i => {
      const w = (Array.isArray(src.walls) && src.walls[i]) || {};
      return {len: clamp(w.len || [3200, 2400, 2400, 1800, 1800][i], 600, 9000), lo: row(w.lo, 'lo'), up: i >= 3 ? [] : row(w.up, 'up')};
    });
    walls[4].len = walls[3].len;   // mặt sau đảo luôn dài bằng đảo
    const op = src.opt || {}, opt = {khe: !!op.khe, lot: !!op.lot, pano: !!op.pano, hs: op.pano && HS[op.hs | 0] ? op.hs | 0 : 0, gap: [0, 2, 3].includes(+op.gap) ? +op.gap : 0, tn: op.tn == 1 ? 1 : 0}, shape = Object.hasOwn(SHAPES, src.shape) ? src.shape : 'I';
    const ow = src.own || {}, own = {a: ow.a === 1 ? 1 : 0, b: ow.b === 0 ? 0 : 2};
    return tidy({shape, ceil: clamp(src.ceil || H.ceil, M0.ceilMin, M0.ceilMax), walls, opt, own, eqt: normEqt(src.eqt), pk: normPk(src.pk), bs: normBs(src.bs), ct: {j: [0, 1, 2, 3, 4].map(i => (Array.isArray(src.ct?.j?.[i]) ? src.ct.j[i] : []).slice(0, 10).map(x => clamp(x, 0, 9000)).sort((p, q) => p - q))}, mat: normMat(src.mat), ends: [0, 1, 2].map(i => (+src.ends?.[i] || 0) & 3), island: !!src.island && shape !== 'II', aisle: clamp(src.aisle || 1200, 800, 3000), cw: [0, 1].map(i => src.cw?.[i] ? 1 : 0), ix: src.ix == null || src.ix === '' ? null : clamp(src.ix, 0, 9000)});
  }
  // vật liệu: thùng / cánh, tủ dưới / tủ trên độc lập (lb lf ub uf) – mã gỗ từ Dữ liệu dùng chung: n tên, a ảnh map (tên asset), h màu
  const MATS = [['lb', 'Thùng dưới'], ['lf', 'Cánh dưới'], ['ub', 'Thùng trên'], ['uf', 'Cánh trên'], ['st', 'Mặt đá']];   // st: đá mặt bếp, ốp tường đá dùng chung
  // vật liệu khối đá / ốp: đá theo mã đá đã chọn (ốp đá cùng đá mặt bếp); kính / gạch theo màu chọn
  const bsTex = (st, b) => b.k === 'stone' || (b.k === 'splash' && st.bs?.k === 1) ? st.mat?.st : b.k === 'splash' && st.bs?.c ? {h: st.bs.c} : null;
  function normMat(m) {
    const o = {};
    for (const [k] of MATS) { const x = m?.[k]; if (x && typeof x === 'object' && (x.n || x.a || x.h)) o[k] = {n: String(x.n || '').slice(0, 80), a: /^[\w.-]{1,120}$/.test(x.a || '') ? x.a : '', h: /^#[0-9a-f]{6}$/i.test(x.h || '') ? x.h : ''}; }
    return o;
  }
  const pack = row => row.map(x => x.t + (x.sh ? '+' : '') + (x.fix ? '!' : '') + '.' + x.w + (x.h ? '.' + x.h + '.' + x.d : '') + (x.k?.length ? '~' + x.k.join('x') : '') + (x.mc || x.mn ? '@' + encodeURIComponent(x.mc || '') + '@' + encodeURIComponent(x.mn || '') : '') + (x.mt ? '^' + x.mt : '') + (x.ed && Object.keys(x.ed).length ? '$' + encodeURIComponent(JSON.stringify(x.ed)) : '')).join(',');
  const unpack = s => String(s || '').split(',').filter(Boolean).map(z0e => { const [z00, eds] = z0e.split('$'), [z0, mt] = z00.split('^'), [z, mc, mn] = z0.split('@'), [x, e] = z.split('~'), [t, w, h, d] = x.split('.'); const dec = v => { try { return decodeURIComponent(v || ''); } catch { return ''; } }; return {t: t.replace(/[+!]+$/, ''), w: +w, h: +h || 0, d: +d || 0, sh: /\+!?$/.test(t), fix: t.endsWith('!'), ...(e ? {k: e.split('x').map(Number)} : {}), ...(mc || mn ? {mc: dec(mc), mn: dec(mn)} : {}), ...(+mt ? {mt: +mt} : {}), ...(eds ? (() => { try { return {ed: JSON.parse(decodeURIComponent(eds))}; } catch { return {}; } })() : {})}; });
  function encode(st) {
    const op = st.opt || {};
    return btoa(JSON.stringify({s: st.shape, c: st.ceil, o: (op.khe ? 1 : 0) | (op.lot ? 2 : 0) | (op.pano ? 4 : 0) | ((op.hs | 0) << 3) | ({0: 0, 2: 1, 3: 2}[op.gap | 0] << 6) | (op.tn ? 256 : 0), ...(Object.keys(st.pk || {}).length ? {pk: encodeURIComponent(JSON.stringify(st.pk))} : {}), i: st.island ? 1 : 0, e: st.ends, a: st.aisle, x: st.ix ?? undefined, h: st.cw?.some(v => v) ? st.cw : undefined, g: (st.own?.a === 1 ? 1 : 0) | (st.own?.b === 0 ? 2 : 0), q: st.ct?.j.some(a => a.length) ? st.ct.j : undefined, b: st.bs && [st.bs.k, st.bs.h, st.bs.tw, st.bs.th, st.bs.m, st.bs.j, st.bs.c || undefined], w: st.walls.map(w => [w.len, pack(w.lo), pack(w.up)])})).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decode(code) {
    try {
      const o = JSON.parse(atob(String(code).replace(/-/g, '+').replace(/_/g, '/')));
      return normalize({shape: o.s, ceil: o.c, opt: {khe: o.o & 1, lot: o.o & 2, pano: o.o & 4, hs: (o.o >> 3) & 7, gap: [0, 2, 3][(o.o >> 6) & 3] || 0, tn: o.o & 256 ? 1 : 0}, pk: (() => { try { return o.pk ? JSON.parse(decodeURIComponent(o.pk)) : {}; } catch { return {}; } })(), island: o.i, ends: o.e, aisle: o.a, ix: o.x, cw: o.h, own: {a: o.g & 1 ? 1 : 0, b: o.g & 2 ? 0 : 2}, ct: {j: o.q}, bs: o.b && {k: o.b[0], h: o.b[1], tw: o.b[2], th: o.b[3], m: o.b[4], j: o.b[5], c: o.b[6]}, walls: (o.w || []).map(w => ({len: w[0], lo: unpack(w[1]), up: unpack(w[2])}))});
    } catch { return null; }
  }

  // dãy tủ đang dùng: 0-2 tường, 3 đảo. Song song: tường 2 là dãy đối diện tường 1
  const act = st => ({I: [0], L: [0, 1], U: [0, 1, 2], II: [0, 1]}[st.shape] || [0]).concat(st.island ? [3, ...(back2(st) ? [4] : [])] : []);   // mặt sau đảo chỉ vẽ khi đã có tủ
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
  const WN = wi => wi === 3 ? 'Đảo' : wi === 4 ? 'Đảo – mặt sau' : 'Tường ' + (wi + 1);
  const back2 = st => !!(st.island && st.walls[4]?.lo.some(x => x.t !== 'trong'));   // đảo 2 mặt: có tủ mặt sau
  const limit = (st, wi, r) => st.walls[wi].len - (ce(st, wi) ? (r === 'lo' ? DLo(st) : D.up) : 0);
  // nẹp chèn 18 ở đầu dãy bị che (tủ dưới): lấp khe giữa mặt cánh tủ góc dãy kia (582) và thùng tủ đầu dãy này (600), sâu 50 từ mặt cánh vào (bên trong 2 thùng không cần chạm)
  // trả [{u: toạ độ dọc tường, s: tủ kề}] – tủ kề là khoảng trống thì bỏ
  function chen(st, wi) {
    const row = st.walls[wi].lo, sp = spans(row), out = [], K = H.panel;
    if (vS(st, wi)) { const s = sp.find(x => !x.p); if (s && s.x === DLo(st) && TYPES[s.t].g !== 'gap') out.push({u: CRN(st), s}); }
    if (ce(st, wi)) { const s = sp.at(-1), e = st.walls[wi].len - DLo(st); if (s && Math.abs(s.x + s.w - e) < 1 && TYPES[s.t].g !== 'gap') out.push({u: e, s}); }
    return out;
  }
  // tủ đầu / cuối dãy hở (không tường góc, không tủ dãy kia): [trái, phải] – hồi kết ngoài chạm sàn
  // tường vuông góc ở đầu dãy không phải góc (st.ends: bit 1 đầu trái, 2 đầu phải) -> u bắt đầu khối tường dày TW
  // tủ lạnh sát tường đầu dãy: tự thêm nẹp giáp tường FW = 80 giữa tủ lạnh và tường (tường đầu dãy lùi ra 80)
  const FW = M0.fillWall;
  const fwall = (st, wi) => { if (wi > 2) return [0, 0]; const sp = spans(st.walls[wi].lo), e = st.ends?.[wi] || 0; return [0, 1].map(k => { const s = k ? sp.at(-1) : sp[0]; return +!!(s && TYPES[s.t].f === 'fridge' && endsOut(st, wi, s)[k] && (e >> k & 1)); }); };
  const endWalls = (st, wi) => { const fw = fwall(st, wi); return wi > 2 ? [] : [[1, !cs(st, wi) && !vS(st, wi), -TW - FW * fw[0]], [2, !ce(st, wi) && !cE(st, wi), st.walls[wi].len + FW * fw[1]]].filter(([b, free]) => free && st.ends?.[wi] & b).map(e => e[2]); };
  // tường đầu dãy chỉ minh hoạ: sâu 600 (chỉ tủ dưới), 700 khi có thiết bị sâu hơn 600 (tủ lạnh)
  const endDepth = (st, wi) => Math.max(DLo(st), ...st.walls[wi].lo.filter(x => TYPES[x.t].f === 'fridge').map(x => 30 + (x.d || H.fdepth))) > DLo(st) ? M0.wallStub.deep : M0.wallStub.depth;
  // đầu dãy hở: không có tủ góc / tường kia, và không có khoang bo nối tiếp (đảo: khoang bo nằm ngoài chiều dài đảo)
  const boAt = (st, wi, u) => spans(st.walls[wi].lo).some(q => BO(q.t) && (Math.abs(q.x - u) < 1 || Math.abs(q.x + q.w - u) < 1));
  const endsOut = (st, wi, s) => [s.x === 0 && !cs(st, wi) && !vS(st, wi) && !(BO(s.t) || boAt(st, wi, 0)), Math.abs(s.x + s.w - st.walls[wi].len) < 1 && !cE(st, wi) && !ce(st, wi) && !(BO(s.t) || boAt(st, wi, s.x + s.w))];
  const sum = row => row.reduce((a, x) => a + x.w, 0);
  const BO = t => TYPES[t]?.f === 'bo';
  // chỉnh tay (it.ed): giữ tối đa 60 tấm / tủ, số trong ±5000 mm
  const ED_K = new Set(['body', 'front', 'cap', 'plinth', 'acc']), edN = a => Array.isArray(a) && a.length === 2 && a.every(v => Number.isFinite(+v)) ? a.map(v => Math.max(-5000, Math.min(5000, Math.round(+v)))) : null;
  function normEd(ed) { if (!ed || typeof ed !== 'object') return {}; const o = {};
    for (const [k, e] of Object.entries(ed).slice(0, 60)) { if (typeof k !== 'string' || k.length > 60 || !e || typeof e !== 'object') continue; const r = {};
      for (const a of ['u', 'v', 'y']) { const p = edN(e[a]); if (p) r[a] = p; } if (e.x) r.x = 1;
      if (k[0] === '+') { if (!r.u || !r.v || !r.y) continue; r.n = String(e.n || 'Tấm thêm').slice(0, 40); r.k = ED_K.has(e.k) ? e.k : 'body'; }
      if (Object.keys(r).length) o[k] = r; }
    if (Object.keys(o).length && typeof ed._s === 'string') o._s = ed._s.slice(0, 40);
    return Object.keys(o).length ? {ed: o} : {}; }
  // chữ ký tủ lúc chỉnh tay: kiểu tủ + phủ/lọt. Khác chữ ký hiện tại thì bỏ qua chỉnh tay các tấm có sẵn (tấm thêm vẫn giữ)
  const edSig = (st, it) => it.t + (TYPES[it.t]?.g !== 'tall' && st.opt.lot ? '|lot' : '');
  const edN0 = ed => Object.keys(ed || {}).filter(k => k !== '_s').length;
  // cộng dồn v mm vào mép j (0 đầu, 1 cuối) trục a của tấm k; tấm thêm (+n) thì dời mép đó
  function edAdd(st, it, k, a, j, v) { it.ed ||= {}; it.ed._s = edSig(st, it);
    if (k[0] === '+') { const e = it.ed[k]; if (e) { if (j) e[a][1] += v; else e[a][0] -= v; } }
    else { const e = it.ed[k] ||= {}; e[a] = [...(e[a] || [0, 0])]; e[a][j] = Math.max(-5000, Math.min(5000, e[a][j] + v)); if (!e[a][0] && !e[a][1]) delete e[a]; if (!Object.keys(e).length) delete it.ed[k]; }
    if (!edN0(it.ed)) delete it.ed; }
  // cung 1/4 tâm (cu, cv) bán kính r: từ phía trước (v + r) quay sang đầu dãy (u + sg·r); rev: ngược lại
  const arcP = (cu, cv, r, sg, rev) => { const p = Array.from({length: 13}, (_, k) => { const t = k / 12 * Math.PI / 2; return [cu + sg * r * Math.sin(t), cv + r * Math.cos(t)]; }); return rev ? p.reverse() : p; };
  // vành cung r0..r1 (r0 ≈ 0: 1/4 đĩa); vùng trong bo (tường → đầu dãy → cung → mặt trước) bán kính r, cạnh đầu dãy ở cu + sg·r
  const ringP = (cu, cv, r0, r1, sg) => r0 > .5 ? [...arcP(cu, cv, r1, sg), ...arcP(cu, cv, r0, sg, true)] : [[cu, cv], ...arcP(cu, cv, r1, sg)];
  const areaP = P => Math.abs(P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const regP = (cu, cv, r, sg) => [[cu, 0], [cu + sg * r, 0], ...arcP(cu, cv, r, sg, true)];
  // shL: hồi trái dùng chung với tủ bên trái (tủ trước có sh)
  // gộp hồi (sh) không áp cho tủ cao (kho / tủ lạnh / lò): tủ cao luôn có hồi riêng, 2 tủ cao kề nhau dùng chung 1 hồi theo luật riêng
  function spans(row) { let x = 0; const tl = r => r && TYPES[r.t]?.g === 'tall', gh = (a, b) => !!a?.sh && !tl(a) && !tl(b); return row.map((it, i) => { const s = {...it, i, x, sh: gh(it, row[i + 1]), shL: gh(row[i - 1], it)}; x += it.w; return s; }); }
  // gộp hồi: 2 khối liền nhau cùng nhóm, có thùng (không máy âm / khoảng trống / hút mùi hở) dùng chung 1 hồi 18 ở giữa (mỗi bên ăn 9)
  const canShare = (a, b) => !!(a && b) && TYPES[a.t].g === TYPES[b.t].g && TYPES[a.t].g !== 'gap' && ![a, b].some(x => ['app', 'hood', 'shelf', 'bo'].includes(TYPES[x.t].f));
  // tủ i đổi chỗ / thêm / xoá: bỏ chung hồi với 2 bên (khỏi dính nhầm tủ mới cạnh nó)
  const unshare = (row, i) => { if (row[i]) delete row[i].sh; if (row[i - 1]) delete row[i - 1].sh; };
  const fixShare = st => { st.walls.forEach(w => ['lo', 'up'].forEach(r => w[r].forEach((x, i) => { if (x.sh && !canShare(x, w[r][i + 1])) delete x.sh; }))); return st; };
  // phụ kiện lắp trong khoang 2 hồi: lòng chuẩn = rộng chuẩn - 36 (vd thùng gạo cánh 300 -> phụ kiện 264). Gộp hồi thì rộng khối đổi để giữ lòng chuẩn,
  // phần dư dồn vào khoang co giãn: chậu, cánh mở không phụ kiện, tủ góc (cánh 430-450, lên tới 500)
  const ACC = new Set(['xoong', 'bep', 'bepk', 'gv', 'dao', 'dn', 'gao', 'rac', 'say', 'sayn', 'kho']), FLEX = ['chau', 'canh', 'gocd', 'tc', 'tcg'];   // góc liên hoàn cố định 1050, không nhận dư
  // máy rửa bát âm cũng theo nấc (lọt lòng 600)
  const NOTCH = t => ACC.has(t) || DW.has(t) || t === 'goc' || t === 'gock';
  // không tự đổi rộng (FIT, dàn kín, chia đều, gióng, bù tủ bên cạnh): phụ kiện theo nấc, thiết bị đã chốt, tủ anh ghim rộng
  const DW = new Set(['mrb', 'mrbn', 'mrbb', 'mrbd']);
  // máy rửa bát luôn rộng 600 × sâu 600 (gồm mặt máy): có máy thì cả dãy tủ dưới sâu theo máy – mặt cánh 600 bằng mặt máy, đá đua 20 -> 620.
  // DLo(st): mép ngoài mặt đá tủ dưới (không máy: 600, cánh 582, đua 18); OV(st): đá đua khỏi mặt cánh. Tủ cao giữ D.lo
  const hasDW = st => act(st).some(wi => st.walls[wi]?.lo.some(x => DW.has(x.t)));
  const OV = st => hasDW(st) ? M0.dwOver : H.panel, DLo = st => hasDW(st) ? M0.dwDepth + M0.dwOver : D.lo, CRN = st => DLo(st) - OV(st);   // CRN: phần khuất tủ góc dưới = tới mặt cánh dãy vuông góc
  // loại máy rửa bát theo mã / tên thiết bị: âm toàn phần (mrb, mrbn) · bán âm (mrbb) · độc lập (mrbd); không đoán được thì cho chọn đủ
  function dwKinds(text) {
    const s = String(text || '').toLowerCase();
    if (!s.trim()) return [...DW];
    if (/độc lập|doc lap|free-?standing|\b(sms|sgs|sbs|hdw-?f|dw-?f)/.test(s)) return ['mrbd'];
    if (/bán âm|ban am|semi|\b(smi|sbi|hdw-?si|dw-?s)/.test(s)) return ['mrbb'];
    if (/âm toàn|am toan|fully|built-?in|\b(smv|sbv|smu|sbh|hdw-?i)/.test(s)) return ['mrb', 'mrbn'];
    return [...DW];
  }
  const dwText = (st, it) => [it.mc, it.mn].concat((st.eqt || []).filter(x => x.k === 'mrb' && (st.eqt.filter(y => y.k === 'mrb').length === 1)).map(x => x.c + ' ' + x.n)).filter(Boolean).join(' ');
  const typeOk = (st, it, k) => !DW.has(k) || k === it.t || dwKinds(dwText(st, it)).includes(k);
  const FIXT = new Set(['mrb', 'mrbn', 'mrbb', 'mrbd', 'lc', 'hut', 'huta', 'tl']);
  const locked = x => !!x && (!!x.fix || NOTCH(x.t) || FIXT.has(x.t) || BO(x.t));
  // rộng nhập tay của tủ theo nấc: về nấc gần nhất (phụ kiện: lòng = nấc - 36, tính cả gộp hồi)
  const snapW = (s, w) => { const ws = TYPES[s.t].ws, near = v => ws.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); return ACC.has(s.t) ? near(w - lossOf(s) + 36) - 36 + lossOf(s) : near(w); };
  // khoang phụ kiện / máy âm lệch nấc (do chia đều, co dãy, bù tủ bên cạnh…) tự về nấc gần nhất, phần lệch dồn vào chậu / cánh mở / tủ góc / tủ trên cánh mở.
  // Không có khoang co giãn đủ chỗ thì để nguyên (warnings báo)
  function notchFix(st) {
    st.walls.forEach((w, wi) => ['lo', 'up'].forEach(r => {
      const row = w[r], ix = spans(row).filter(s => NOTCH(s.t) && (ACC.has(s.t) ? Math.abs(s.w - lossOf(s) - stdOf(s)) > .5 : !TYPES[s.t].ws.includes(s.w))).map(s => s.i);
      if (!ix.length) return;
      const tmp = row.map(x => ({...x}));
      const f = stdFit({walls: [{[r]: tmp}], opt: st.opt}, 0, r, ix);
      if (!f.d && tmp.every(x => x.t === 'trong' || x.w >= 200)) tmp.forEach((x, i) => { row[i].w = x.w; });
    }));
    return st;
  }
  const lossOf = s => (s.shL ? H.panel / 2 : H.panel) + (s.sh ? H.panel / 2 : H.panel);
  // phụ kiện lắp được: nấc chuẩn lớn nhất (rộng chuẩn - 36) lọt lòng thực; 0 = không lọt nấc nào
  const accOf = s => Math.max(0, ...TYPES[s.t].ws.map(v => v - 36).filter(v => v <= s.w - lossOf(s) + .5));
  const accInfo = s => { const lw = s.w - lossOf(s), ac = accOf(s); return '<span class="kb-muted" title="Phụ kiện lắp trong lòng thùng, chỉ có vài nấc: lòng chuẩn = rộng chuẩn - 36 (vd cánh 300 -> 264)">Lòng ' + lw + ' · phụ kiện ' + (ac || 'không lọt') + '</span>' + (Math.abs(lw - stdOf(s)) > 1 ? '<button type="button" class="btn btn-outline btn-sm" data-std title="Chỉnh rộng cho lòng đúng nấc phụ kiện gần nhất, phần dư dồn vào chậu / cánh mở / tủ góc">↔ Về nấc chuẩn</button>' : ''); };
  const stdOf = s => { const lw = s.w - lossOf(s); return TYPES[s.t].ws.reduce((a, v) => Math.abs(v - 36 - lw) < Math.abs(a - 36 - lw) ? v : a) - 36; };
  // trả về {d: mm còn lệch chưa dồn được, to: tên khoang nhận phần dư}
  // ix: chỉ chỉnh các khối này (cụm đang chọn) – phụ kiện ngoài cụm có rộng riêng thì giữ nguyên
  function stdFit(st, wi, r, ix) {
    const row = st.walls[wi][r]; let d = 0;
    spans(row).forEach(s => { if (!NOTCH(s.t) || (ix && !ix.includes(s.i))) return; const w = ACC.has(s.t) ? stdOf(s) + lossOf(s) : TYPES[s.t].ws.reduce((a, v) => Math.abs(v - s.w) < Math.abs(a - s.w) ? v : a); d += s.w - w; row[s.i].w = w; });
    // dồn theo thứ tự FLEX; tủ góc chỉ nới tới cánh 500 (phần khuất + nẹp + 500)
    let left = d; const got = [];
    for (const t of FLEX) for (const x of row) if (x.t === t && left && !x.fix) {
      const cap = left < 0 ? Math.max(0, x.w - Math.min(...TYPES[t].ws)) : TYPES[t].corner ? Math.max(0, (TYPES[t].g === 'up' ? D.up : CRN(st)) + nep(st) + 500 - x.w) : Infinity, v = Math.sign(left) * Math.min(Math.abs(left), cap);
      if (v) { x.w += v; left -= v; got.push(TYPES[t].name); }
    }
    return {d: left, to: got.join(', '), v: d - left};
  }
  // vị trí chèn theo toạ độ dọc tường: đứng sau mọi tủ có tâm nằm trước điểm thả
  const indexAt = (row, along, skip) => spans(row).filter(s => s.i !== skip && s.x + s.w / 2 < along).length;
  function move(row, from, along) {
    const it = row[from], to = indexAt(row, along, from);
    unshare(row, from); row.splice(from, 1); row.splice(to, 0, it); unshare(row, to);
    return to;
  }
  // đổi loại: giữ rộng nếu loại mới có cỡ đó, không thì về cỡ chuẩn của loại mới
  function retype(it, t) { if (TYPES[t].top !== TYPES[it.t]?.top) delete it.k; it.t = t; if (!TYPES[t].ws.includes(it.w)) it.w = TYPES[t].w; if (t === 'tl') { it.h = it.h || H.fridge; it.d = it.d || H.fdepth; } else { delete it.h; delete it.d; } }
  // co kéo rộng theo cỡ chuẩn cho vừa chiều dài: thừa thì thu tủ to nhất, còn chỗ thì nới tủ nhỏ nhất; tủ trong keep và tủ góc giữ nguyên
  function fit(row, lim, keep = []) {
    const free = row.filter(x => !keep.includes(x) && !TYPES[x.t].corner && !x.p && !locked(x));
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
        if (vS(st, wi) && (row.length || r === 'lo')) { if (row[0]?.t === 'trong') Object.assign(row[0], {w: (r === 'lo' ? DLo(st) : D.up), p: 1}); else row.unshift({t: 'trong', w: (r === 'lo' ? DLo(st) : D.up), p: 1}); }
      }
      if (cs(st, wi)) cornerStart(st, wi);
      if (cE(st, wi)) cornerEnd(st, wi);   // chữ U tường 1 có thể giữ cả 2 góc
    }
    // tủ góc chỉ đứng ở góc: tủ góc nằm chỗ khác (giữa dãy, tường không giữ góc, chữ I / song song / đảo) đổi về tủ thường
    st.walls.forEach((w, wi) => ['lo', 'up'].forEach(r => w[r].forEach((x, i) => {
      if (TYPES[x.t].corner && !(wi < 3 && ((cs(st, wi) && i === 0) || (cE(st, wi) && i === w[r].length - 1)))) retype(x, {goc: 'canh', gock: 'xoong', gocd: 'canh', tcg: 'tc'}[x.t]);
    })));
    // dãy có đầu phải bị che: tủ cuối (sát mặt cắt tủ dãy kia) nới ra khớp mặt cắt nếu chỉ hở ≤ 450
    for (const wi of [0, 1]) if (ce(st, wi)) for (const r of ['lo', 'up']) {
      const list = st.walls[wi][r], last = list.at(-1), left = limit(st, wi, r) - sum(list);
      if (last && last.t !== 'trong' && TYPES[last.t].g !== 'tall' && !TYPES[last.t].corner && !locked(last) && left > 0 && left <= H.door) last.w += left;
    }
    // tủ góc cuối dãy luôn sát góc tường: phần hở / thừa trước nó dồn vào khoảng trống ngay trước (lẻ < 200 thì tủ thường bên cạnh nới ra)
    for (const wi of [0, 1, 2]) if (cE(st, wi)) for (const r of ['lo', 'up']) {
      const row = st.walls[wi][r], z = row.at(-1), y = row.at(-2), left = limit(st, wi, r) - sum(row);
      if (!z || !TYPES[z.t].corner || !y || !left) continue;
      if (y.t === 'trong' && !y.p) { y.w += left; if (y.w <= 0) { row.splice(-2, 1); if (y.w < 0) shrinkRow(row, -y.w, st); } }
      else if (left > 0 && left < 200 && !y.p && !TYPES[y.t].corner && !TYPES[y.t].axis && !MAIN.has(y.t) && !locked(y) && TYPES[y.t].g !== 'tall') y.w += left;
      else if (left > 0) row.splice(-1, 0, {t: 'trong', w: left});
      else {   // dãy dài quá: trừ vào khoảng trống trên tủ dưới trước (snapGaps sẽ biến nó thành tủ trên), rồi co ngăn chèn giữa để tủ góc không lòi qua góc
        let o = -left;
        if (r === 'up') row.forEach((g, k) => { if (o > 0 && g.t === 'trong' && !g.p && overLo(st, wi, k)) { const d = Math.min(o, g.w); g.w -= d; o -= d; } });
        for (let k = row.length - 1; k >= 0; k--) if (row[k].w <= 0) row.splice(k, 1);
        if (o > 0) shrinkRow(row, o, st);
      }
    }
    return st;
  }
  // đặt / đổi tủ góc: luôn bắt vào góc. Tường đang giữ góc thì đổi loại tủ ở góc đó; tường có góc mà chưa giữ thì chuyển quyền giữ góc
  // sang tường này; không có góc (chữ I, song song, đảo) thì -1. at: vị trí thả, để chọn góc gần hơn khi tường 1 chữ U giữ cả 2 góc
  function placeCorner(st, wi, r, t, at = 0) {
    const opts = [[0, 'a', 0], [0, 'b', 0], [1, 'a', 1], [2, 'b', 2]].filter(([w, k]) => w === wi && (k === 'a' ? LU(st) : st.shape === 'U'));
    if (!opts.length) return -1;
    if (!cs(st, wi) && !cE(st, wi)) { const [, k, v] = opts[0]; st.own = {...st.own, [k]: v}; }
    tidy(st);
    const row = st.walls[wi][r], end = cE(st, wi) && (!cs(st, wi) || at > row.length / 2), i = end ? row.length - 1 : 0;
    if (!row[i] || !TYPES[row[i].t].corner) return -1;
    retype(row[i], t); tidy(st);
    return end ? row.length - 1 : 0;
  }
  function cornerStart(st, wi) {
    const row = st.walls[wi].lo, k = row.findIndex(x => TYPES[x.t].corner);
    if (k > 0) row.unshift(row.splice(k, 1)[0]);
    if (k < 0) { row.unshift(m('goc')); fit(row, limit(st, wi, 'lo')); }
    if (row[0].w < TYPES.goc.w) row[0].w = TYPES.goc.w;
    // tủ trên tường 1: đầu hàng luôn là tủ trên góc (350 khuất + nẹp 20 / 40 + cánh ≥ 300); kéo tủ khác vào đầu hàng thì đứng sau tủ góc.
    // Phương án cũ (khoảng trống góc + tủ kế bên) gộp thành tủ trên góc
    const up = st.walls[wi].up, kc = up.findIndex(x => TYPES[x.t].corner), MIN = D.up + nep(st) + 300;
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
    const up = st.walls[wi].up, kc = up.findLastIndex((x, i) => i >= k0 && TYPES[x.t].corner), MIN = D.up + nep(st) + 300;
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
  // ô tủ trên thứ k nằm trọn trên tủ dưới (không trên tủ cao) – trên ô góc của tủ góc dãy kia vẫn tính
  function overLo(st, wi, k) {
    const w = st.walls[wi], x0 = spans(w.up)[k].x, x1 = x0 + w.up[k].w, under = spans(w.lo).filter(s => s.x < x1 && x0 < s.x + s.w);
    return under.length > 0 && under[0].x <= x0 && under.at(-1).x + under.at(-1).w >= x1 && under.every(s => TYPES[s.t].g === 'lo' || s.p);
  }
  function snapGaps(st) {
    st.walls.forEach((w, wi) => {
      // lặp tới khi ổn định: khoảng trống vừa thành tủ có thể làm hàng xóm cho khe lẻ bên cạnh
      for (let again = true; again;) { again = false;
      for (let k = w.up.length - 1; k >= 0; k--) {
        const g = w.up[k];
        if (g.t !== 'trong' || g.p || (cs(st, wi) && k === 0) || (cE(st, wi) && k === w.up.length - 1)) continue;
        const nb = [w.up[k - 1], w.up[k + 1]].find(x => x && x.t !== 'trong' && !TYPES[x.t].axis && !locked(x));
        if (g.w < 200) { if (nb) { nb.w += g.w; w.up.splice(k, 1); again = true; } continue; }
        if (overLo(st, wi, k)) { g.t = 'tc'; again = true; }   // trên ô góc của tủ góc dãy kia vẫn đặt được tủ trên
      } }
    });
    return st;
  }
  // khoang bo góc chỉ ở 2 đầu dãy: đặt giữa dãy thì dời về đầu gần nhất (đầu là tủ góc / ô góc thì sang đầu kia); R 18-250
  function boFix(st) {
    for (const w of st.walls) for (const r of ['lo', 'up']) { const row = w[r];
      row.forEach(x => { if (BO(x.t)) { x.w = clamp(x.w, 18, 250); delete x.sh; } });
      for (let i = 1; i < row.length - 1; i++) if (BO(row[i].t)) { const [x] = row.splice(i, 1), L = i < row.length / 2 && !TYPES[row[0].t].corner; if (L) row.unshift(x); else row.push(x); if (L) delete x.sh; else if (row.at(-2)) delete row.at(-2).sh; }
    }
    return st;
  }
  const tidy = st => fixShare(snapGaps(hoodAxis(notchFix(fixCorner(boFix(st))))));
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
  // ô thiết bị mặt đá: cặp rộng × sâu gõ hoặc dán chung 1 ô; ô dán đọc nhãn "khoét đá", "kích thước / mặt kính", "sâu"
  // thiết bị mặt đá thành chữ: mã, tên, kích thước + lỗ khoét
  const eqText = x => { const k = eqOf(x), hob = TYPES[x.t].top === 'hob'; return [x.mc, x.mn].filter(Boolean).join(' ') + (x.mc || x.mn ? ' · ' : '') + (hob ? 'bếp ' + k[0] + '×' + k[1] + ', khoét ' + k[2] + '×' + k[3] : 'chậu âm khoét ' + k[0] + '×' + k[1] + ', sâu ' + k[2]); };
  function eqHtml(it) {
    const k = eqOf(it), hob = TYPES[it.t].top === 'hob', f = (i, nn, lab, tip) => '<label title="' + tip + '">' + lab + ' <input type="text" class="kb-eq" data-eq="' + i + '" data-eqn="' + nn + '" value="' + k.slice(i, i + nn).join(' × ') + '"> mm</label>';
    return (hob ? f(0, 2, 'Bếp từ', 'Mặt kính rộng × sâu – gõ hoặc dán chữ từ web (vd 73 x 43 cm)') + f(2, 2, 'khoét đá', 'Lỗ khoét đá rộng × sâu') : f(0, 2, 'Chậu âm – khoét đá', 'Lỗ khoét đá rộng × sâu (chậu lắp âm dưới đá) – gõ hoặc dán chữ từ web') + f(2, 1, 'sâu chậu', 'Sâu lòng chậu')) +
      (hob ? '' : '<label title="Chỉ ghi chú lên bản vẽ thống kê đá">Kiểu lắp <select data-mt>' + MT.map((t, i) => '<option value="' + i + '"' + ((it.mt | 0) === i ? ' selected' : '') + '>' + t.replace('chậu lắp ', '').replace(' (mặc định)', ' (mặc định)') + '</option>').join('') + '</select></label>') +
      '<button type="button" class="btn btn-outline btn-sm" data-act="eqdlg" title="Mở bảng thiết bị: nhập mã để tự tìm, hoặc nhập / dán thông số">🔌 Bảng thiết bị</button>' +
      '<input type="text" class="kb-paste" data-eqpaste placeholder="Dán thông số ' + (hob ? 'bếp' : 'chậu') + ' từ web: Kích thước 730 x 430 mm, khoét đá 680 x 380…" aria-label="Dán thông số thiết bị">';
  }
  // đọc thông số theo từng dòng / đoạn: p kích thước sản phẩm [rộng, sâu, cao], c lỗ khoét đá [rộng, sâu].
  // Nhận: "780R x 450S x 59C mm", "R730 x S430 x C82mm", "700-702R x 400-402S" (lấy số đầu), "Ngang 78 cm - Dọc 45 cm - Cao 5.9 cm",
  // "Chiều rộng sản phẩm (mm): 730", tiêu đề 1 dòng ("Kích thước lỗ đá:") áp cho dòng số ngay sau
  const CUTW = /khoét|lỗ|cắt đá|mặt cắt|hộc|cut[- ]?out/, KW = [['w', /ngang|chiều rộng|rộng|width/g], ['d', /dọc|chiều sâu|sâu|depth/g], ['h', /chiều cao|cao|height/g]];
  function parseDims(text) {
    const out = {p: [0, 0, 0], c: [0, 0, 0]};
    let ctx = 'p';
    const segs = String(text || '').toLowerCase().split(/[;\n\r]+|(?=kích thước)/).map(x => x.trim()).filter(Boolean);
    for (let seg of segs) {
      const k = CUTW.test(seg) ? 'c' : /sản phẩm|mặt kính|kích thước|size|dimension/.test(seg) ? 'p' : ctx;
      seg = seg.replace(/(\d+(?:[.,]\d+)?)\s*-\s*\d+(?:[.,]\d+)?/g, '$1').replace(/(^|[^a-zà-ỹ])[rsdcwhl]\s*(?=\d)/g, '$1').replace(/(\d)\s*[rsdcwhl](?![a-zà-ỹ])/g, '$1');
      const body = seg.replace(/\([^)]*x[^)]*\)/g, ' ');   // bỏ chú thích "(RxSxC)"
      if (!/\d/.test(body)) { ctx = k; continue; }
      const T = out[k], g = mmGroups(body).find(v => v.length >= 2);
      if (g) { g.slice(0, 3).forEach((v, i) => { if (!T[i]) T[i] = v; }); ctx = k; continue; }
      const hits = KW.flatMap(([f, re]) => [...body.matchAll(re)].map(m => [m.index, f])).sort((a, b) => a[0] - b[0]);
      hits.forEach(([i, f], j) => { const v = mmGroups(body.slice(i, j + 1 < hits.length ? hits[j + 1][0] : undefined))[0]?.[0], ix = {w: 0, d: 1, h: 2}[f]; if (v && !T[ix]) T[ix] = v; });
      ctx = k;
    }
    return out;
  }
  // đọc thông số dán: trả mảng theo eqOf (0 = không đổi)
  function parseEq(text, top) {
    const P = parseDims(text);
    if (top === 'hob' && (P.p[0] || P.c[0])) return [P.p[0], P.p[1], P.c[0], P.c[1]];
    if (top !== 'hob' && P.c[0] && P.c[1]) return [P.c[0], P.c[1], P.p[2] || P.c[2] || 0];
    const s = String(text || '').toLowerCase(), G = mmGroups(s), two = gs => gs.find(g => g.length >= 2) || null;
    const after = re => { const mt = re.exec(s); return mt ? two(mmGroups(s.slice(mt.index))) : null; };
    const cut = after(/khoét|cut[- ]?out/), size = after(/kích thước(?!\s*khoét)|mặt kính|sản phẩm|size|dimension|\bkt\b(?!\s*khoét)/);
    if (top === 'hob') { const a = size || (!cut ? two(G) : null); return a || cut ? [...(a || [0, 0]).slice(0, 2), ...(cut || [0, 0]).slice(0, 2)] : null; }
    const c = cut || two(G);
    if (!c) return null;
    // sâu chậu: số thứ 3 của nhóm "rộng x sâu x cao", hoặc sau chữ "sâu" (không phải tiêu đề "rộng x sâu x cao")
    const dm = /sâu(?![^\d]*[x×*])/.exec(s), dep = c.length >= 3 ? c[2] : dm ? mmGroups(s.slice(dm.index))[0]?.[0] || 0 : 0;
    return [c[0], c[1], dep];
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
    if (dwi >= 3 && r === 'up') return i;
    const o = other(r), src = st.walls[wi], dst = st.walls[dwi], s = spans(src[r])[i], d = along - s.x - s.w / 2;
    const it = src[r][i], tied = (dwi >= 3 && dwi !== wi ? [] : tiedOf(st, wi, r, i)).map(k => [src[o][k], spans(src[o])[k]]), pairs = pairsAll(st);
    if (dwi === wi) {
      move(src[r], i, along);
      for (const [x, sp] of tied) move(src[o], src[o].indexOf(x), sp.x + sp.w / 2 + d);
    } else {
      unshare(src[r], i); src[r].splice(i, 1);
      for (const [x] of tied) { unshare(src[o], src[o].indexOf(x)); src[o].splice(src[o].indexOf(x), 1); }
      const at = indexAt(dst[r], along); dst[r].splice(at, 0, it); unshare(dst[r], at);
      for (const [x, sp] of tied) { const k = indexAt(dst[o], sp.x + sp.w / 2 + d); dst[o].splice(k, 0, x); unshare(dst[o], k); }
      const keep = [it, ...tied.map(t => t[0])];
      for (const row of tied.length ? ['lo', 'up'] : [r]) for (const k of [wi, dwi]) fit(st.walls[k][row], limit(st, k, row), keep);
    }
    realign(st, pairs);
    tidy(st);
    return dst[r].indexOf(it);
  }
  // điểm hít khi kéo tủ / kéo tay nắm đổi rộng (dọc tường wi): mép tủ kề, mép tủ hàng kia (trừ tủ gắn đang dời theo), đầu tường + đường góc;
  // axes: tâm tủ dưới (tủ trên có trục: hút mùi, giá bát) – chỉ hít bằng tâm
  function snapPts(st, wi, r, i, skip = []) {
    const w = st.walls[wi], P = new Set([0, w.len]), axes = [];
    if (cs(st, wi)) { P.add(DLo(st)); P.add(D.up); }
    if (ce(st, wi) || cE(st, wi)) { P.add(w.len - DLo(st)); P.add(w.len - D.up); }
    for (const k of ['lo', 'up']) for (const s of spans(w[k])) {
      if (k === r && s.i === i || k !== r && skip.includes(s.i)) continue;
      P.add(s.x); P.add(s.x + s.w);
      if (k === 'lo' && r === 'up' && TYPES[s.t].g === 'lo' && TYPES[w[r][i]?.t]?.axis) axes.push(s.x + s.w / 2);
    }
    return {edges: [...P], axes};
  }
  // c: {l, r} mép trái / phải đang kéo tới; tol: ngưỡng (mm); trả {d: cần dời, at: vị trí đường dẫn} hoặc null
  function snapPick(c, pts, tol) {
    let best = null;
    const t = (p, ts) => { for (const q of ts) { const d = q - p; if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = {d, at: q}; } };
    t(c.l, pts.edges); t(c.r, pts.edges); t((c.l + c.r) / 2, pts.axes);
    return best;
  }
  // gióng thẳng tủ trên với tủ dưới gắn nó: cùng rộng + cùng mép trái; giá bát / hút mùi giữ rộng, cùng tâm.
  // Bù bằng khoảng trống ngay trước tủ trên; không có khoảng trống thì co tủ bên trái (hoặc chính tủ này) nhưng không dưới 200
  // cx: tâm đích cho trước (nút Thẳng trục) – giữ rộng, dời tâm tủ trên về cx
  function align(st, wi, lo, up, cx) {
    if ((!lo && cx == null) || !up) return;
    const w = st.walls[wi], ax = cx != null || TYPES[up.t].axis;
    let k = w.up.indexOf(up), prev = w.up[k - 1];
    if (!ax && !locked(up)) up.w = lo.w;
    const ls = lo && spans(w.lo)[w.lo.indexOf(lo)];
    let diff = Math.round((cx != null ? cx - up.w / 2 : ax ? ls.x + (ls.w - up.w) / 2 : ls.x) - spans(w.up)[k].x);   // mm chẵn: link chỉ giữ số nguyên
    if (prev?.t === 'trong' && !prev.p) {   // khoảng khoá đầu bị che (p) giữ nguyên, bù bằng khoảng trống mới sau nó
      const v = prev.w + diff;
      if (v > 0) { prev.w = v; return; }
      w.up.splice(k - 1, 1); k--; prev = w.up[k - 1]; diff = v;
    }
    // tủ trên đầu tiên sau khoảng khoá góc (tường bắt đầu sau góc): kéo dài sát tủ trên góc tường kia, không chừa ô trống chết
    if (diff > 0 && prev?.p && !ax) up.w += diff;
    else if (diff > 0) w.up.splice(k, 0, {t: 'trong', w: diff});
    else if (diff < 0 && prev && !prev.p && !TYPES[prev.t].axis && !locked(prev) && prev.w + diff > 0) { prev.w += diff; if (prev.w < 200) prev.t = 'trong'; }   // tủ trên trước co dưới 200 thì thành khe, tủ bên cạnh lấp
    else if (diff < 0 && !ax && !locked(up) && up.w + diff >= 200) up.w += diff;
  }
  // thẳng trục: cụm tủ trên đang chọn (liền nhau, giữ rộng) dời cho tâm trùng tâm cụm tủ dưới đang chọn
  function axisAlign(st, wi, loIx, upIx) {
    const lo = spans(st.walls[wi].lo).filter(s => loIx.includes(s.i)), up = upIx.map(i => st.walls[wi].up[i]).filter(Boolean);
    if (!lo.length || !up.length) return false;
    const first = st.walls[wi].up[Math.min(...upIx)], cx = (Math.min(...lo.map(s => s.x)) + Math.max(...lo.map(s => s.x + s.w))) / 2;
    align(st, wi, null, first, cx - sum(up) / 2 + first.w / 2);
    return true;
  }
  // hút mùi bao giờ cũng thẳng trục bếp nấu (cùng tường)
  const HOOD = t => t === 'hut' || t === 'huta';
  // tủ trên có rãnh LED đáy: trừ hút mùi, đợt ngang (LED riêng), bo góc, khoảng trống
  const FL = new Set(['hood', 'hoodin', 'shelf', 'bo']), LEDOK = t => TYPES[t].g === 'up' && !FL.has(TYPES[t].f);
  const hoodAxis = st => { st.walls.forEach((w, wi) => { const hs = w.up.filter(x => HOOD(x.t)), b = w.lo.find(x => TYPES[x.t].top === 'hob'); if (hs.length === 1 && b) align(st, wi, b, hs[0]); }); return st; };
  // shortcut: chỉ gióng khi tủ dưới gắn đúng 1 tủ trên, gắn nhiều tủ (vd 2 tủ trên 400 trên chậu 800) thì để nguyên
  const pairOf = (st, wi, r, i) => { const t = tiedOf(st, wi, r, i); if (t.length !== 1) return []; const a = st.walls[wi][r][i], b = st.walls[wi][other(r)][t[0]]; return r === 'lo' ? [a, b] : [b, a]; };
  // các cặp tủ dưới – tủ trên gắn 1-1 trên mọi tường (chụp trước khi sửa, sửa xong gióng lại từ trái sang)
  const pairsAll = st => st.walls.flatMap((w, wi) => w.lo.map((_, i) => pairOf(st, wi, 'lo', i)).filter(p => p.length));
  function realign(st, pairs) {
    st.walls.forEach((w, wi) => pairs.filter(([lo, up]) => w.lo.includes(lo) && w.up.includes(up))
      .sort((a, b) => w.lo.indexOf(a[0]) - w.lo.indexOf(b[0])).forEach(([lo, up]) => align(st, wi, lo, up)));
  }
  // đổi rộng 1 tủ: các tủ trên gắn tủ dưới đổi / dời theo
  // sửa rộng tay: số nhập phải giữ nguyên. Hàng đang kín (hoặc tủ trên) thì phần chênh bù vào tủ / khoảng trống bên cạnh (phải trước),
  // để bước tự căn (tủ cạnh góc hút phần lẻ, tủ trên gióng theo tủ dưới) không trả số về như cũ. Tủ trên sửa tay thôi gióng theo tủ dưới.
  // tủ bù khi đổi rộng: tủ gần nhất không khoá, phải trước (left: trái trước – kéo tay nắm trái thì mép trái dời, mép phải đứng yên)
  function nbOf(st, wi, r, i, d, left) {
    const row = st.walls[wi][r], full = sum(row) === limit(st, wi, r);
    const ok = x => x && !x.p && !TYPES[x.t].corner && !TYPES[x.t].axis && !locked(x) && x.w - d >= (x.t === 'trong' ? 0 : 200), pre = left ? 1 : 0;
    return d && (full || r === 'up') ? row.map((x, k) => [x, k === i ? 0 : Math.abs(k - i) + ((k > i) === !pre ? 0 : .5)]).filter(([x, k]) => k && ok(x)).sort((a, b) => a[1] - b[1])[0]?.[0] : null;
  }
  function resize(st, wi, r, i, w, left) {
    const row = st.walls[wi][r], it = row[i];
    if (NOTCH(it.t)) w = snapW(spans(row)[i], w);
    const d = w - it.w, nb = nbOf(st, wi, r, i, d, left);
    const pairs = pairsAll(st).filter(p => r !== 'up' || (p[1] !== it && p[1] !== nb));
    it.w = w;
    if (nb) { nb.w -= d; if (!nb.w) row.splice(row.indexOf(nb), 1); }
    realign(st, pairs);
  }

  // gộp các khối liền nhau cùng hàng thành 1 (giữ loại khối chính nếu có, không thì khối đầu tiên không phải khoảng trống), tủ trên gắn đi theo
  function merge(st, wi, r, idxs) {
    const ix = [...idxs].sort((a, b) => a - b), row = st.walls[wi][r];
    if (ix.length < 2 || ix.some((v, k) => k && v !== ix[k - 1] + 1) || !row[ix.at(-1)]) return -1;
    // tủ góc giữ loại (gộp vào tủ góc); tủ trên gộp xong thôi gióng theo tủ dưới cũ (không thì bị trả về rộng tủ dưới)
    const items = ix.map(i => row[i]), pairs = pairsAll(st).filter(([, up]) => !items.includes(up));
    const keep = items.find(x => TYPES[x.t].corner) || items.find(x => MAIN.has(x.t)) || items.find(x => x.t !== 'trong') || items[0];
    const tail = items.at(-1).sh;   // gộp hồi: khối gộp chung hồi phải như khối cuối cụm
    keep.w = sum(items); row.splice(ix[0], ix.length, keep); if (tail) keep.sh = 1; else delete keep.sh;
    realign(st, pairs); tidy(st);
    return row.indexOf(keep);
  }
  // chia đều tổng rộng các khối đã chọn (giữ tổng, lệch tối đa 1 mm), tủ trên gắn đi theo
  function even(st, wi, r, idxs) {
    const row = st.walls[wi][r], items = idxs.map(i => row[i]).filter(x => x && !locked(x)), pairs = pairsAll(st);
    C.evenW(items);
    realign(st, pairs); tidy(st);
  }
  // dàn đều diện tường: phần còn trống (hoặc thừa) của hàng chia đều vào các tủ đã chọn để hàng kín đúng chiều dài tường / đảo
  function spread(st, wi, r, idxs) {
    const row = st.walls[wi][r], items = idxs.map(i => row[i]).filter(x => x && x.t !== 'trong' && !locked(x)), left = limit(st, wi, r) - sum(row);
    if (!items.length || !left) return 0;
    const pairs = pairsAll(st), k = items.length, base = Math.trunc(left / k);
    items.forEach((x, i) => { x.w = Math.max(200, x.w + base + (i < Math.abs(left - base * k) ? Math.sign(left) : 0)); });
    realign(st, pairs); tidy(st);
    return left;
  }
  // FIT: hàng nào dài quá thì co các ngăn chèn giữa (tủ ngăn kéo, cánh, giá kéo…), giữ kích thước khối chính anh chọn;
  // mỗi ngăn không dưới 200, chia theo phần còn co được, làm tròn 5 mm; hàng dưới co xong thì tủ trên gióng lại rồi mới FIT hàng trên
  const MAIN = new Set(['chau', 'bep', 'bepk', 'bepl', 'tl', 'lc', 'mrb', 'mrbn', 'mrbb', 'mrbd', 'lo', 'say', 'sayn', 'hut', 'huta']);
  // tủ góc cũng co được, nhưng không dưới cỡ nhỏ nhất (góc dưới 1050, góc trên 350 + nẹp + cánh 300)
  function shrinkRow(row, over, st) {
    const lowest = x => TYPES[x.t].corner ? (TYPES[x.t].g === 'up' ? D.up + nep(st) + 300 : TYPES[x.t].ws[0]) : 200;
    const fl = row.filter(x => x.t !== 'trong' && !MAIN.has(x.t) && !TYPES[x.t].axis && !locked(x)), cap = x => Math.max(0, x.w - lowest(x)), tot = fl.reduce((a, x) => a + cap(x), 0);
    const take = Math.min(over, tot);
    let done = 0;
    if (take <= 0) return over;
    fl.forEach(x => { const d = Math.min(cap(x), Math.floor(take * cap(x) / tot / 5) * 5); x.w -= d; done += d; });
    for (const x of [...fl].sort((a, b) => b.w - a.w)) { const d = Math.min(cap(x), take - done); x.w -= d; done += d; }
    return over - done;
  }
  // chạy lại tới khi ổn định: gióng tủ trên / tủ góc (tidy) có thể làm hàng dài ra lại, bấm FIT lần 2 không được khác lần 1
  function autoFit(st) {
    for (let k = 0, last = ''; k < 6; k++) { fitOnce(st); const now = JSON.stringify(st.walls); if (now === last) break; last = now; }
    return st;
  }
  function fitOnce(st) {
    act(st).forEach(wi => { const w = st.walls[wi];
      for (const r of ['lo', 'up']) {
        const pairs = pairsAll(st);
        let over = sum(w[r]) - limit(st, wi, r);
        if (over <= 0) continue;
        over = shrinkRow(w[r], over, st);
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
    const W1 = st.walls[0].len, a = st.shape === 'L' || st.shape === 'U' ? DLo(st) : 0, b = st.shape === 'U' ? W1 - DLo(st) : W1, room = b - a - st.walls[3].len;
    const l = st.ix ?? Math.round(room / 2);
    return {x0: a + l, free: Math.min(l, room - l), l, r: room - l, a, b};
  }

  function warnings(st) {
    const out = [];
    act(st).forEach(wi => spans(st.walls[wi].lo).filter(hasEq).forEach(s => { const e = eqOf(s), hob = TYPES[s.t].top === 'hob', cw = hob ? e[2] : e[0] + 40, lw = hob ? s.w - 20 : s.w - 2 * H.panel;   // bếp từ: thân bếp nằm trên giằng, được khấu đầu hồi; chậu âm phải lọt lòng
      if (cw > lw) out.push(WN(wi) + ': ' + (hob ? 'bếp từ' : 'chậu') + (hob ? ' khoét đá rộng ' + cw : ' khoét ' + e[0] + ' + vành chậu = ' + cw) + ' > lòng tủ ' + lw);
      if (hob && (e[2] >= e[0] || e[3] >= e[1])) out.push(WN(wi) + ': lỗ khoét bếp phải nhỏ hơn mặt kính bếp'); }));
    act(st).forEach(wi => ctRuns(st, wi).forEach(r => {
      const L = r[1] - r[0], e = [r[0], ...ctJoints(st, wi, r), r[1]], big = e.slice(1).map((x, i) => x - e[i]).filter(d => d > SLAB), hs = holesOf(st, wi);
      if (L > SLAB) out.push(WN(wi) + ': mặt đá dài ' + L + ' > khổ ' + SLAB + (big.length ? ' – còn tấm dài ' + big.join(', ') + ', cần thêm mạch ghép' : ' – ghép mạch tại ' + e.slice(1, -1).join(', ') + ' (chỉnh ở ô Mạch mặt đá hoặc kéo trên mặt đứng)'));
      e.slice(1, -1).filter(j => hs.some(h => j > h[0] - 50 && j < h[1] + 50)).forEach(j => out.push(WN(wi) + ': mạch mặt đá ' + j + ' cắt qua / sát lỗ khoét chậu – bếp'));
    }));
    if (st.bs?.k === 1 || st.bs?.k === 3) act(st).forEach(wi => bsRuns(st, wi).forEach(r => {
      const SPL = splOf(st), L = r[1] - r[0], e = [r[0], ...bsJoints(st, wi, r), r[1]], big = e.slice(1).map((x, i) => x - e[i]).filter(d => d > SPL);
      if (L > SPL) out.push(WN(wi) + ': ốp ' + BSK[st.bs.k].toLowerCase() + ' dài ' + L + ' > ' + SPL + (big.length ? ' – còn tấm dài ' + big.join(', ') + ', cần thêm mạch ghép' : ' – ghép mạch tại ' + e.slice(1, -1).join(', ') + ' (chỉnh ở ô Mạch ghép)'));
    }));
    act(st).forEach(wi => { const w = st.walls[wi];
      for (const r of ['lo', 'up']) { const over = sum(w[r]) - limit(st, wi, r); if (over > 0) out.push(WN(wi) + ': ' + ROW_NAME[r].toLowerCase() + ' dài quá ' + over + ' mm'); }
      const talls = spans(w.lo).filter(s => TYPES[s.t].g === 'tall');
      spans(w.up).forEach(s => { if (TYPES[s.t].g === 'up' && talls.some(t => s.x < t.x + t.w && t.x < s.x + s.w)) out.push(WN(wi) + ': ' + TYPES[s.t].name + ' chồng lên tủ cao'); });
      const hood = spans(w.up).find(s => HOOD(s.t)), hob = spans(w.lo).find(s => TYPES[s.t].top === 'hob');
      const T = WN(wi) + ': ', lo = spans(w.lo), mid = x => x.x + x.w / 2, find = t => lo.find(x => x.t === t);
      if (hood && hob && Math.abs(mid(hood) - mid(hob)) > 20) out.push(T + 'hút mùi chưa thẳng trên bếp nấu');
      // tủ lạnh sát tường đầu dãy: cánh chỉ mở ~90°, khay rau / ngăn kéo khó rút
      if (wi < 3) lo.filter(x => TYPES[x.t].f === 'fridge').forEach(x => endsOut(st, wi, x).forEach((o, k) => { if (o && (st.ends?.[wi] >> k & 1)) out.push(T + 'tủ lạnh sát tường đầu ' + (k ? 'phải' : 'trái') + ' – cánh mở vướng tường, khay khó rút: chừa ≥ 100 với tường hoặc đặt bản lề phía xa tường'); }));
      // phụ kiện chỉ có vài nấc cố định (rộng chuẩn - 36): lòng phải vừa nấc, hở > 3 là lắp lỏng / không lọt
      for (const r of ['lo', 'up']) spans(w[r]).forEach(s => { if (!ACC.has(s.t)) return; const lw = s.w - lossOf(s), ac = accOf(s);
        if (!ac) out.push(T + TYPES[s.t].name + ': lòng ' + lw + ' không lọt phụ kiện nấc nhỏ nhất ' + (TYPES[s.t].ws[0] - 36) + ' – chọn tủ, bấm ↔ Về nấc chuẩn');
        else if (lw - ac > 3) out.push(T + TYPES[s.t].name + ': lòng ' + lw + ', phụ kiện nấc ' + ac + ' hở ' + (lw - ac) + ' mm – chọn tủ, bấm ↔ Về nấc chuẩn'); });
      if (hood && hood.w === 800) out.push(T + 'hút mùi rộng 800 ít mã – nên chọn 700 hoặc 900, giữ cùng trục bếp');
      const rack = spans(w.up).find(x => x.t === 'say' || x.t === 'sayn'), sink = find('chau');
      if (rack && sink && Math.abs(mid(rack) - mid(sink)) > 20) out.push(T + 'giá bát chưa cùng trục tủ chậu – Ctrl + bấm chọn cả 2 rồi bấm ⇕ Thẳng trục');
      const nb = x => [lo[x.i - 1], lo[x.i + 1]].filter(Boolean);
      lo.filter(x => DW.has(x.t)).forEach(x => { if (x.w !== 600) out.push(T + 'máy rửa bát lọt lòng phải 600 (đang ' + x.w + ')'); if (!nb(x).some(y => y.t === 'chau')) out.push(T + 'máy rửa bát nên đặt sát tủ chậu (chung đường cấp / thoát nước)'); });
      if (hob && nb(hob).some(y => TYPES[y.t].g === 'tall')) out.push(T + 'bếp nấu sát tủ cao / tủ lạnh – nên có mặt bàn ≥ 300 ngăn cách');
      lo.filter(x => (TYPES[x.t].f === 'd2' || TYPES[x.t].f === 'd3') && x.w - (TYPES[x.t].corner ? CRN(st) : 0) <= 300).forEach(x => out.push(T + TYPES[x.t].name + ' rộng ' + x.w + ' – ngăn kéo ≤ 300 rất bé, nên ≥ 400 hoặc đổi giá kéo'));
      if (hob && sink) { const gap = hob.x > sink.x ? hob.x - sink.x - sink.w : sink.x - hob.x - hob.w; if (gap < 600) out.push(T + 'chậu và bếp chỉ cách ' + gap + ' mm – nên ≥ 600 làm chỗ sơ chế'); }
    });
    act(st).filter(wi => ce(st, wi)).forEach(wi => {
      const end = st.walls[wi].lo.filter(x => x.t !== 'trong').at(-1), T2 = WN(wi) + ': ';
      if (end && TYPES[end.t].g === 'tall') out.push(T2 + TYPES[end.t].name + ' sát góc – chặn mặt bếp góc, nên dời ra đầu kia');
      if (end && [...DW, 'lo'].includes(end.t)) out.push(T2 + TYPES[end.t].name + ' sát góc – cánh mở xuống vướng tủ góc, nên cách góc 1 tủ');
    });
    if ((st.shape === 'II' || st.island) && st.aisle < 900) out.push('Lối đi giữa 2 dãy tủ ' + st.aisle + ' mm hẹp – nên 1000–1200');
    if (st.island) { const I = islX(st), f = st.shape === 'U' ? I.free : st.shape === 'L' ? I.l : Math.min(I.l, I.r) < 0 ? -1 : 900; if (f < 900) out.push('Lối đi đầu đảo chỉ ' + Math.max(0, f) + ' mm, nên ≥ 900 – rút ngắn đảo hoặc chỉnh "Đầu đảo trái"'); }
    if (st.opt?.khe && st.opt?.lot) out.push('Cánh lọt hồi thường dùng tay nắm – khe móc hợp với cánh phủ hồi');
    const all = act(st).flatMap(wi => st.walls[wi].lo.map(x => x.t));
    if (!all.includes('chau')) out.push('Chưa có tủ chậu rửa');
    if (!all.some(t => TYPES[t].top === 'hob')) out.push('Chưa có tủ bếp nấu');
    return out;
  }

  function summary(st) {
    const op = st.opt || {}, lines = ['PHƯƠNG ÁN CÔNG NĂNG TỦ BẾP – ' + SHAPES[st.shape] + (st.island ? ' + bàn đảo' : '') + (st.shape === 'II' || st.island ? ' · lối đi ' + st.aisle : '') + ' · trần ' + st.ceil + ' · mặt bếp ' + lv(st).mat + ' mm',
      'Cánh: ' + (op.lot ? 'lọt hồi' : 'phủ hồi') + ' · ' + (op.pano ? (op.hs ? HS[op.hs | 0].toLowerCase() : 'huỳnh pano') : 'phẳng') + ' · ' + (op.khe ? 'khe móc (không tay nắm)' : 'cánh mở núm, ngăn kéo tay nắm ngang')];
    const bs = st.bs || {};
    lines.push('Ốp tường: ' + (bs.k ? BSK[bs.k].toLowerCase() + (bs.k === 2 ? ' ' + bs.tw + ' × ' + bs.th + ' mạch ' + bs.m + ', ' + tileRows(bs) + ' hàng' : '') + ' – cao hở ' + hopOf(st) : 'không'));
    act(st).forEach(wi => { const w = st.walls[wi];
      lines.push(WN(wi) + ' (dài ' + w.len + ' mm)');
      for (const r of ['lo', 'up']) lines.push('  ' + ROW_NAME[r] + ': ' + (w[r].map(x => TYPES[x.t].name + ' ' + x.w + (x.t === 'tl' ? ' (tủ lạnh ngang ' + (x.w - FPAD) + ' × sâu ' + x.d + ' × cao ' + x.h + ')' : '') + (hasEq(x) ? ' [' + eqText(x) + ']' : '')).join(' · ') || '—'));
    });
    const mt = MATS.filter(([k]) => st.mat?.[k]?.n).map(([k, l]) => l + ' ' + st.mat[k].n);
    if (mt.length) lines.splice(2, 0, 'Vật liệu: ' + mt.join(' · '));
    lines.push('THỐNG KÊ', ...qtyLines(st).map(x => '  ' + x));
    const warn = warnings(st);
    if (warn.length) lines.push('Lưu ý: ' + warn.join('; '));
    return lines.join('\n');
  }

  // ---------- vẽ SVG (đơn vị mm) ----------
  // bóng người đang lấy đồ tủ trên (nhìn từ sau lưng): tay trái chống mặt bếp, tay phải với lên; cao 1700, gốc ở đỉnh đầu, y xuống dưới
  const HUMAN = 'M' + [[-36, 200], [-42, 250], [-110, 268], [-176, 288], [-208, 320], [-226, 400], [-238, 520], [-236, 640], [-210, 700], [-150, 735], [-120, 730], [-125, 700], [-175, 660], [-190, 560], [-180, 460], [-168, 425],
    [-162, 520], [-150, 640], [-146, 730], [-156, 830], [-170, 910], [-166, 1010], [-156, 1150], [-140, 1300], [-122, 1450], [-112, 1600], [-118, 1648], [-162, 1676], [-166, 1700], [-28, 1700], [-34, 1650], [-38, 1500], [-40, 1300], [-34, 1100], [-18, 985], [0, 962],
    [18, 985], [34, 1100], [40, 1300], [38, 1500], [34, 1650], [28, 1700], [166, 1700], [162, 1676], [118, 1648], [112, 1600], [122, 1450], [140, 1300], [156, 1150], [166, 1010], [170, 910], [156, 830], [146, 730], [150, 640], [162, 520], [168, 425],
    [158, 340], [175, 220], [200, 60], [222, -100], [230, -200], [250, -255], [285, -250], [295, -190], [285, -60], [272, 100], [255, 240], [230, 300], [176, 288], [110, 268], [42, 250], [36, 200]].map(p => p.join(' ')).join('L') + 'Z';

  const selOf = (sel, wi, r, i) => [].concat(sel || []).some(s => s.wi === wi && s.row === r && s.i === i);
  // mặt đứng 1 tường, toạ độ riêng: x dọc tường 0..dài, y SVG 0 = trần, = cao trần ở sàn. det: vẽ chi tiết (hồi, khe tủ lạnh, mặt cắt góc, cao độ)
  function elevBody(st, wi, sel, det, M = model(st)) {
    const w = st.walls[wi], W = w.len, C = st.ceil, V = lv(st), Y = y => C - y, o = [];
    const R = (x, y0, rw, h, cls) => '<rect x="' + n(x) + '" y="' + n(Y(y0 + h)) + '" width="' + n(Math.max(0, rw)) + '" height="' + n(Math.max(0, h)) + '" class="' + cls + '"/>';
    // tay kéo mạch ghép: k 'bs' ốp tường | 'ct' mặt đá
    const jh = (k, wi, i, u, a, b, nm) => '<g class="kb-bsjh" data-jk="' + k + '" data-jw="' + wi + '" data-ji="' + i + '"><title>' + nm + ' ' + u + ' – kéo để chỉnh (bắt mép tủ)</title>' + Ln(u, a, u, b, 'kb-bsj-hit') + Ln(u, a, u, b, 'kb-bsj-l' + (k === 'ct' ? ' kb-ctj' : '')) + '</g>';
    const Ln = (x1, y1, x2, y2, cls) => '<line x1="' + n(x1) + '" y1="' + n(Y(y1)) + '" x2="' + n(x2) + '" y2="' + n(Y(y2)) + '" class="' + cls + '"/>';
    const T = (x, y, s, size, cls) => '<text x="' + n(x) + '" y="' + n(Y(y)) + '" class="' + (cls || 'kb-t') + '"' + (size ? ' style="font-size:' + n(size) + 'px"' : '') + '>' + s + '</text>';
    // cao độ: chân, mặt bếp, hở 600, tủ trên, trương + tổng trần (kích thước dọc ở mép ngoài cùng)
    const levels = (x, k) => chainV(uniq([0, V.mat, V.upB, V.top, C]).map(Y), x, x + k * 120) + dim(x, Y(0), x, Y(C), 'v', x + k * 240);
    if (wi < 3) o.push('<rect x="0" y="0" width="' + W + '" height="' + C + '" class="kb-wall"/>');
    // ốp tường chiếu từ 3D + ghi loại, cao, dài từng dãy; mạch ghép đá / kính đo từ đầu dãy
    if (st.bs?.k) { o.push(proj(M, b => b.w === wi && b.k === 'splash', Y)); for (const r of bsRuns(st, wi)) { o.push(T((r[0] + r[1]) / 2, (V.mat + V.upB) / 2, 'Ốp ' + BSK[st.bs.k].toLowerCase() + ' cao ' + (V.upB - V.mat) + ' · dài ' + (r[1] - r[0]), 55, 'kb-dim')); const J = st.bs.k === 2 ? [] : bsJoints(st, wi, r); if (J.length) o.push(chainH([r[0], ...J, r[1]], Y(V.upB), Y(V.upB - 120))); }
      // mạch ghép đá / kính: kéo trực tiếp trên mặt đứng, bắt điểm mép tủ trên / dưới
      if (st.bs.k !== 2) allJ(st, wi).forEach((u, i) => o.push(jh('bs', wi, i, u, V.mat, V.upB, 'Mạch ốp'))); }
    // LED (âm đáy tủ trên, dưới đợt ngang): dải sáng vàng nhạt dần xuống – LED đáy tủ trên tới mặt đá, LED đợt 350; các đoạn LED sát nhau gộp 1 dải
    { const L = M.filter(b => b.w === wi && b.k === 'led').map(b => ({u: [...b.u], y: b.y[0], e: /đáy tủ trên/.test(b.n) ? V.upB : b.y[1], z: /đáy tủ trên/.test(b.n) ? V.mat : b.y[0] - 350})).sort((p, q) => p.y - q.y || p.u[0] - q.u[0]), G = [];
      for (const l of L) { const g = G.at(-1); if (g && g.y === l.y && l.u[0] - g.u[1] < 80) g.u[1] = Math.max(g.u[1], l.u[1]); else G.push(l); }
      G.forEach(g => o.push('<rect x="' + n(g.u[0]) + '" y="' + n(Y(g.y)) + '" width="' + n(g.u[1] - g.u[0]) + '" height="' + n(g.y - g.z) + '" class="kb-ledglow" fill="url(#kb-ledg)"/>', '<line x1="' + n(g.u[0]) + '" y1="' + n(Y(g.e)) + '" x2="' + n(g.u[1]) + '" y2="' + n(Y(g.e)) + '" class="kb-ledln"/>')); }   // kb-ledln: nét LED trùng mép dưới đợt / đáy tủ trên -> CAD PLINE lớp chiếu sáng
    // mạch mặt đá: kéo trên mặt đứng (vạch qua dày đá xuống mặt tủ)
    allJ(st, wi, 'ct').forEach((u, i) => o.push(jh('ct', wi, i, u, V.mat - 250, V.mat + 40, 'Mạch mặt đá')));
    o.push(T(W / 2, -450, 'MẶT ĐỨNG ' + WN(wi).toUpperCase(), 90, 'kb-dim kb-ttl'));
    if (ce(st, wi) && !det) o.push(R(W - DLo(st), 0, DLo(st), V.mat, 'kb-blind'), R(W - D.up, V.upB, D.up, V.top - V.upB, 'kb-blind'), T(W - DLo(st) / 2, V.mat / 2, 'Góc', 70, 'kb-dim'));
    if (vS(st, wi) && !det) o.push(R(0, 0, DLo(st), V.mat, 'kb-blind'), R(0, V.upB, D.up, V.top - V.upB, 'kb-blind'), T(DLo(st) / 2, V.mat / 2, 'Góc', 70, 'kb-dim'));
    const talls = spans(w.lo).filter(s => TYPES[s.t].g === 'tall');
    for (const r of ['lo', 'up']) {
      const lim = limit(st, wi, r), last = ce(st, wi) || cE(st, wi) ? w[r].findLastIndex(x => x.t !== 'trong') : -1;
      spans(w[r]).forEach(s => {
        if (s.p) return;   // đầu bị che: ô góc thuộc tủ góc dãy kia
        const t = TYPES[s.t], up = r === 'up', fridge = t.f === 'fridge';
        const [y0, y1] = t.g === 'tall' ? [fridge ? 0 : H.chan, V.top] : up ? [V.upB, V.top] : t.g === 'gap' ? [0, V.mat] : [H.chan, V.mat - H.da];
        const hid = up && t.g === 'gap' && (talls.some(a => s.x < a.x + a.w && a.x < s.x + s.w) || (cs(st, wi) && s.i === 0) || (cE(st, wi) && s.i === w.up.length - 1));
        o.push('<g class="kb-m kb-g-' + t.g + (t.f === 'shelf' ? ' kb-shelf' : '') + (hid ? ' is-hid' : '') + (selOf(sel, wi, r, s.i) ? ' is-sel' : '') + (s.x + s.w > lim ? ' is-over' : '') + '" data-m data-wall="' + wi + '" data-row="' + r + '" data-i="' + s.i + '"><title>' + t.name + ' ' + s.w + '</title>');
        // mặt tủ chiếu thẳng từ mô hình 3D (cánh, tay nắm, khe, hồi lộ, thiết bị, đá, chân, trương) + kí hiệu mở cánh
        o.push(R(s.x, y0, s.w, y1 - y0, 'kb-box'), proj(M, b => b.w === wi && b.k !== 'stone' && b.m?.[1] === r && b.m[2] === s.i && (det || (b.k !== 'body' && b.k !== 'acc') || FACE.test(b.n)), Y));   // tắt chi tiết: chỉ mặt ngoài
        if (det && fridge) { const fw = s.w - FPAD, fh = s.h || H.fridge, fx = s.x + H.panel + H.fgap; o.push(T(fx + fw / 2, fh * .3, fw + '×' + fh, Math.min(60, fw / 6), 'kb-dim'), T(s.x + H.panel + H.fgap / 2, fh * .15, H.fgap, 40, 'kb-dim')); }
        if (t.g !== 'gap' || !up) o.push(T(s.x + s.w / 2, up ? y0 - 90 : fridge ? (s.h || H.fridge) - 250 : t.g === 'tall' ? V.top - 160 : V.mat + 90, t.s, Math.min(80, s.w / 4)));
        o.push('</g>');
      });
    }
    // mặt đá + kẹp lợi chạy liền qua nhiều tủ: vẽ 1 lần sau mọi tủ để giằng / hồi tủ bên cạnh không đè lên (khối đá gán cho tủ giữa)
    o.push(proj(M, b => b.w === wi && b.k === 'stone', Y));
    // kích thước rộng từng tủ: tủ dưới dưới sàn, tủ trên trên trần, tổng dài tường ngoài cùng
    o.push(chainH(uniq([0, ...spans(w.lo).map(s => s.x + s.w)]), Y(0), Y(-120)));
    if (w.up.length) o.push(chainH(uniq([0, ...spans(w.up).map(s => s.x + s.w)]), Y(C), Y(C + 120)));
    o.push(wi >= 3 ? dim(0, Y(0), W, Y(0), 'h', Y(-240)) : dim(0, Y(C), W, Y(C), 'h', Y(C + 240)));
    // mặt cắt dãy vuông góc ở đầu góc: cắt từ 3D ngay ngoài ô góc (đầu góc của dãy kia: nbS -> cuối dãy, nbE -> đầu dãy)
    if (det) for (const [nb, at, k, end] of [[nbS(st, wi), 0, 1, 1], [nbE(st, wi), W, -1, 0]]) if (nb >= 0) o.push('<g class="kb-secg">' + slice(M, nb, end ? st.walls[nb].len - DLo(st) - 60 : DLo(st) + 60, at, k, Y) + '</g>');
    // trục mờ: giá bát – chậu, hút mùi – bếp (trùng trục thì chỉ thấy 1 đường), vẽ trên cùng
    for (const s of spans(w.lo).filter(s => TYPES[s.t].top === 'sink' || TYPES[s.t].top === 'hob').concat(spans(w.up).filter(s => ['say', 'sayn', 'hut', 'huta'].includes(s.t)))) o.push(Ln(s.x + s.w / 2, 0, s.x + s.w / 2, C, 'kb-axis'));
    o.push(Ln(-100, 0, W + 100, 0, 'kb-floor'));
    if (det && wi === 0) o.push('<g class="kb-human" aria-hidden="true" transform="translate(' + n(W * .62) + ' ' + (C - 1700) + ')"><ellipse cx="0" cy="112" rx="82" ry="108"/><path d="' + HUMAN + '"/></g>');
    // cao độ ở mép ngoài cùng dải mặt đứng: chữ L/U tường 2 bên trái, tường 1 chữ U thì để tường 3 ghi
    const side = wi >= 3 ? 0 : (st.shape === 'L' || st.shape === 'U') && wi === 1 ? -1 : st.shape === 'U' && wi === 0 ? 0 : 1;
    if (side) o.push(side < 0 ? levels(0, -1) : levels(W, 1));
    // chọn 1 tủ: mũi tên 2 bên mép tủ – hướng ra ngoài nới rộng, hướng vào trong thu hẹp (phụ kiện nhảy theo nấc)
    const one = sel && !Array.isArray(sel) && sel.wi === wi && st.walls[wi][sel.row]?.[sel.i], s1 = one && TYPES[one.t].g !== 'gap' && spans(st.walls[wi][sel.row])[sel.i];
    if (s1) { const t1 = TYPES[s1.t], [a0, a1] = t1.g === 'tall' ? [t1.f === 'fridge' ? 0 : H.chan, V.top] : sel.row === 'up' ? [V.upB, V.top] : [H.chan, V.mat - H.da], yc = Y((a0 + a1) / 2);
      const A = (x, d) => '<g class="kb-wa" data-wa="' + d + '" data-x="' + n(x) + '" data-y="' + n(yc) + '" transform="translate(' + n(x) + ' ' + n(yc) + ') scale(2)"><title>Kéo ngang để đổi rộng · bấm nửa ngoài: nới 50, nửa trong: thu 50</title><rect x="' + (d * 24 - 20) + '" y="-13" width="40" height="26" rx="13"/><text x="' + d * 24 + '" y="0">↔</text></g>';
      o.push(A(s1.x, -1), A(s1.x + s1.w, 1)); }
    return o.join('');
  }

  // mặt bằng: điểm theo (dọc dãy u, sâu từ tường v). Tường 1 nằm ngang phía trên, góc trên-trái; tường 2 dọc bên trái (L/U)
  // hoặc dãy đối diện phía dưới (song song); tường 3 dọc bên phải (U); đảo song song tường 1, mặt tủ quay về phía tường 1
  function frame(st, wi) {
    const W1 = st.walls[0].len, W2 = st.walls[1].len, yb = 2 * DLo(st) + st.aisle;
    if (wi === 1 && st.shape === 'II') return {o: [W2, yb], a: [-1, 0], d: [0, -1]};
    if (wi === 1) return {o: [0, W2], a: [0, -1], d: [1, 0]};
    if (wi === 2) return {o: [W1, 0], a: [0, 1], d: [-1, 0]};
    if (wi === 3) return {o: [islX(st).x0 + st.walls[3].len, yb], a: [-1, 0], d: [0, -1]};
    if (wi === 4) return {o: [islX(st).x0, yb], a: [1, 0], d: [0, 1]};   // mặt sau đảo: lưng chung sống đảo, nhìn ra phía ngược lại
    return {o: [0, 0], a: [1, 0], d: [0, 1]};
  }
  const at = (f, u, v) => [f.o[0] + f.a[0] * u + f.d[0] * v, f.o[1] + f.a[1] * u + f.d[1] * v];
  // khung mặt bằng [x0, y0, x1, y1]: tường + tủ + chỗ ghi kích thước
  function planBox(st) {
    const P = act(st).flatMap(wi => { const f = frame(st, wi), L = st.walls[wi].len, v0 = wi >= 3 ? -1000 : -650; return [at(f, -TW, v0), at(f, L + TW, v0), at(f, -TW, DLo(st) + 450), at(f, L + TW, DLo(st) + 450)]; });
    return [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))];
  }
  function planBody(st, sel, det, M = model(st)) {
    const o = [], A = act(st), pb = planBox(st);
    const box = (f, u, w, v0, v1, cls) => { const [ax, ay] = at(f, u, v0), [bx, by] = at(f, u + w, v1);
      return '<rect x="' + n(Math.min(ax, bx)) + '" y="' + n(Math.min(ay, by)) + '" width="' + n(Math.abs(bx - ax)) + '" height="' + n(Math.abs(by - ay)) + '" class="' + cls + '"/>'; };
    const path = (f, P, cls) => '<path d="M' + P.map(([u, v]) => at(f, u, v).map(n).join(' ')).join('L') + 'Z" class="' + cls + '"/>';
    // khoang bo góc trên mặt bằng: cung bán kính = rộng, mặt trước ở F
    const rpl = (f, s, F, cls) => { const sg = s.i === 0 && s.x === 0 ? -1 : 1, cu = sg > 0 ? s.x : s.x + s.w; return path(f, regP(cu, F - s.w, s.w, sg), cls); };
    const ln = (f, u1, v1, u2, v2, cls) => { const [a, b] = at(f, u1, v1), [c, d] = at(f, u2, v2); return '<line x1="' + n(a) + '" y1="' + n(b) + '" x2="' + n(c) + '" y2="' + n(d) + '" class="' + cls + '"/>'; };
    const ctHandle = (f, wi, i, j, v1, v2) => '<g class="kb-bsjh kb-bsjp" data-jk="ct" data-jw="' + wi + '" data-ji="' + i + '" data-ax="' + f.a[0] + ',' + f.a[1] + '" style="cursor:' + (f.a[0] ? 'ew-resize' : 'ns-resize') + '"><title>Mạch mặt đá ' + j + ' – kéo để chỉnh (bắt mép tủ)</title>' + ln(f, j, v1, j, v2, 'kb-bsj-hit') + ln(f, j, v1, j, v2, 'kb-bsj-l kb-ctj') + '</g>';
    const dimU = (f, u1, u2, v, lv) => { const [x1, y1] = at(f, u1, v), [x2, y2] = at(f, u2, v), [lx, ly] = at(f, u1, lv); return f.a[0] ? dim(x1, y1, x2, y2, 'h', ly) : dim(x1, y1, x2, y2, 'v', lx); };
    o.push('<rect x="' + n(pb[0]) + '" y="' + n(pb[1]) + '" width="' + n(pb[2] - pb[0]) + '" height="' + n(pb[3] - pb[1]) + '" class="kb-floorp"/>');
    o.push('<text x="' + n((pb[0] + pb[2]) / 2) + '" y="' + n(pb[3] + 120) + '" class="kb-dim kb-ttl" style="font-size:90px">MẶT BẰNG ' + SHAPES[st.shape].toUpperCase() + (st.island ? ' + ĐẢO' : '') + '</text>');
    A.forEach(wi => {
      const w = st.walls[wi], f = frame(st, wi), isl = wi >= 3;
      if (!isl) {
        const fw = fwall(st, wi);
        o.push(box(f, -TW - FW * fw[0], w.len + 2 * TW + FW * (fw[0] + fw[1]), -TW, 0, 'kb-wallp'));
        endWalls(st, wi).forEach(u => o.push(box(f, u, TW, -TW, endDepth(st, wi), 'kb-wallp')));
        const [tx, ty] = at(f, Math.min(500, w.len / 4), -75), ang = Math.round(Math.atan2(f.a[1], f.a[0]) * 180 / Math.PI) % 180;
        o.push('<text x="' + n(tx) + '" y="' + n(ty) + '" class="kb-wname" transform="rotate(' + ang + ' ' + n(tx) + ' ' + n(ty) + ')">' + WN(wi) + '</text>');
      }
      spans(w.lo).forEach(s => {
        if (s.p) return;
        const t = TYPES[s.t], lo = t.g === 'lo';
        o.push('<g class="kb-m kb-g-' + t.g + (selOf(sel, wi, 'lo', s.i) ? ' is-sel' : '') + (s.x + s.w > limit(st, wi, 'lo') ? ' is-over' : '') + '" data-m data-wall="' + wi + '" data-row="lo" data-i="' + s.i + '"><title>' + t.name + ' ' + s.w + '</title>');
        // mặt bằng nhìn mặt đá: nét chia khoang mờ, viền mặt đá vẽ riêng phía dưới; tủ cao nét đậm + gạch chéo
        o.push(BO(s.t) ? rpl(f, s, DLo(st) - H.panel, 'kb-box kb-pdiv') : box(f, s.x, s.w, 0, DLo(st), 'kb-box' + (lo || t.g === 'gap' ? ' kb-pdiv' : '')));
        if (t.g === 'tall' && t.f !== 'fridge') o.push(ln(f, s.x, 0, s.x + s.w, DLo(st), 'kb-sym'), ln(f, s.x, DLo(st), s.x + s.w, 0, 'kb-sym'));
        // tủ lạnh / chậu / bếp: hình lấy từ khối 3D của tủ (hồi, thân máy, chậu âm, mặt bếp), chỉ vòng mắt bếp / vòi là kí hiệu
        const mine = M.filter(b => b.w === wi && b.m && b.m[1] === 'lo' && b.m[2] === s.i), rb = (b, cls) => '<rect x="' + n(b.x[0]) + '" y="' + n(b.z[0]) + '" width="' + n(b.x[1] - b.x[0]) + '" height="' + n(b.z[1] - b.z[0]) + '" class="' + cls + '"/>';
        if (det && t.f === 'fridge') for (const b of mine.filter(b => /^Hồi$/.test(b.n) || b.n === 'Tủ lạnh')) o.push(rb(b, b.k === 'app' ? 'kb-app' : 'kb-panel'));
        if (t.top === 'sink') for (const b of mine.filter(b => b.n === 'Chậu âm')) { const [cx, cy] = [(b.x[0] + b.x[1]) / 2, (b.z[0] + b.z[1]) / 2]; o.push(rb(b, 'kb-sink'), '<circle cx="' + n(cx) + '" cy="' + n(b.z[0] + (b.z[1] - b.z[0]) * .12) + '" r="28" class="kb-burner"/>'); }
        if (t.top === 'hob') for (const b of mine.filter(b => b.n === 'Bếp từ')) { o.push(rb(b, 'kb-sym')); for (const [u, v] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) o.push('<circle cx="' + n(b.x[0] + (b.x[1] - b.x[0]) * u) + '" cy="' + n(b.z[0] + (b.z[1] - b.z[0]) * v) + '" r="' + n(Math.min(90, s.w / 8)) + '" class="kb-burner"/>'); }
        if (t.corner) { const cx = cE(st, wi) && s.i === w.lo.length - 1 ? s.x + s.w - CRN(st) : s.x + CRN(st); o.push(ln(f, cx, 0, cx, DLo(st), 'kb-sym')); }
        const [tx, ty] = at(f, s.x + s.w / 2, t.top ? 570 : 300);
        o.push('<text x="' + n(tx) + '" y="' + n(ty) + '" class="kb-t" style="font-size:' + n(Math.min(t.top ? 60 : 90, s.w / 4)) + 'px">' + t.s + '</text></g>');
      });
      // viền mặt đá: vẽ từ chính các tấm Đá của khối 3D (đa giác bo góc, đảo đá đua), không dựng riêng từ danh sách tủ
      for (const b of M.filter(b => b.w === wi && b.n === 'Đá' && b.k === 'stone')) o.push(b.pl ? '<path d="M' + b.pl.map(p => n(p[0]) + ' ' + n(p[1])).join('L') + 'Z" class="kb-ctop"/>' : '<rect x="' + n(b.x[0]) + '" y="' + n(b.z[0]) + '" width="' + n(b.x[1] - b.x[0]) + '" height="' + n(b.z[1] - b.z[0]) + '" class="kb-ctop"/>');
      // mạch ghép mặt đá (cùng vị trí với 3D / thống kê)
      { let ji = 0; for (const r of ctRuns(st, wi)) for (const j of ctJoints(st, wi, r)) o.push(ctHandle(f, wi, ji++, j, isl ? -300 : 0, DLo(st))); }   // kéo được như mạch ốp
      spans(w.up).forEach(s => { if (TYPES[s.t].g === 'gap') return;
        const q = M.filter(b => b.w === wi && b.m && b.m[1] === 'up' && b.m[2] === s.i && /^(body|front|cap)$/.test(b.k));   // tủ trên: bao ngoài của các tấm 3D của tủ (không dựng từ hằng số)
        o.push(BO(s.t) || !q.length ? (BO(s.t) ? rpl(f, s, D.up, 'kb-up-plan') : box(f, s.x, s.w, 0, D.up, 'kb-up-plan')) : '<rect x="' + n(Math.min(...q.map(b => b.x[0]))) + '" y="' + n(Math.min(...q.map(b => b.z[0]))) + '" width="' + n(Math.max(...q.map(b => b.x[1])) - Math.min(...q.map(b => b.x[0]))) + '" height="' + n(Math.max(...q.map(b => b.z[1])) - Math.min(...q.map(b => b.z[0]))) + '" class="kb-up-plan"/>'); });
      // kích thước sau lưng dãy (ngoài phòng): chuỗi rộng tủ dưới, ngoài cùng tổng dài
      const vb = isl ? -350 : 0;
      o.push(uniq([0, ...spans(w.lo).map(s => s.x + s.w), w.len]).slice(1).map((u, i, a) => dimU(f, i ? a[i - 1] : 0, u, vb, vb - 230)).join(''), dimU(f, 0, w.len, vb, vb - 360));
      // lối đi quanh đảo: trước mặt tường 1 và 2 đầu đảo
      if (isl) {
        const I = islX(st), ym = DLo(st) + st.aisle + DLo(st) / 2, xm = I.x0 + w.len / 2;
        o.push(dim(xm + 250, DLo(st), xm + 250, DLo(st) + st.aisle, 'v', xm + 250), dim(I.a, ym, I.x0, ym, 'h', ym), dim(I.x0 + w.len, ym, I.b, ym, 'h', ym));
      }
      if (det && wi === 0) { const cx = w.len * .62; o.push('<g class="kb-human" aria-hidden="true" transform="translate(' + n(cx) + ' ' + (DLo(st) + 300) + ')"><path d="M-235 -10C-240 -80 -150 -110 0 -110S240 -80 235 -10C230 60 150 90 0 90S-230 60 -235 -10Z"/><ellipse cx="-200" cy="-90" rx="42" ry="75"/><ellipse cx="200" cy="-90" rx="42" ry="75"/><ellipse cx="0" cy="-15" rx="85" ry="98" stroke="#fff" stroke-width="14"/></g>'); }
    });
    return o.join('');
  }

  // mặt bằng cắt ngang (không phải mặt cắt đứng): tủ dưới cắt ở +500, tủ trên cắt giữa tủ, cùng khung toạ độ mặt bằng chính.
  // Cấu tạo: hồi 18, hậu 8 lùi 12, cánh 18 (tủ dưới thùng 564 + cánh 18, tủ trên 332 + 18); cánh mở vẽ cung mở 90°, ngăn kéo vẽ hộc nét đứt
  function cutPlan(st, low, M = model(st)) {
    const o = [], V = lv(st), K = H.panel, pb = planBox(st);
    const path = (f, pts, cls) => '<path class="' + cls + '" d="' + pts.map(([u, v], i) => (i ? 'L' : 'M') + at(f, u, v).map(n).join(' ')).join('') + '"/>';
    const dimU = (f, u1, u2, v, lv) => { const [x1, y1] = at(f, u1, v), [x2, y2] = at(f, u2, v), [lx, ly] = at(f, u1, lv); return f.a[0] ? dim(x1, y1, x2, y2, 'h', ly) : dim(x1, y1, x2, y2, 'v', lx); };
    const dimV = (f, v1, v2, u, lu) => { const [x1, y1] = at(f, u, v1), [x2, y2] = at(f, u, v2), [lx, ly] = at(f, lu, v1); return f.a[0] ? dim(x1, y1, x2, y2, 'v', lx) : dim(x1, y1, x2, y2, 'h', ly); };
    const cut = low ? 500 : Math.round((V.upB + V.top) / 2);
    o.push('<rect x="' + n(pb[0]) + '" y="' + n(pb[1]) + '" width="' + n(pb[2] - pb[0]) + '" height="' + n(pb[3] - pb[1]) + '" class="kb-floorp"/>');
    o.push('<text x="' + n((pb[0] + pb[2]) / 2) + '" y="' + n(pb[3] + 520) + '" class="kb-dim kb-ttl" style="font-size:90px">MẶT BẰNG CẮT ' + (low ? 'TỦ DƯỚI' : 'TỦ TRÊN') + ' (cắt +' + cut + ')</text>');
    let depthDone = false;
    act(st).forEach(wi => {
      const w = st.walls[wi], f = frame(st, wi), isl = wi >= 3;
      if (!low && isl) return;
      // tên tủ (tủ trên: hàng tủ trên + tủ cao); hình cắt lấy từ 3D bên dưới
      const mods = low ? spans(w.lo) : spans(w.up).filter(s => TYPES[s.t].g !== 'gap').concat(spans(w.lo).filter(s => TYPES[s.t].g === 'tall'));
      mods.forEach(s => {
        const t = TYPES[s.t], CB = t.g === 'up' ? D.up - K : DLo(st) - K - OV(st);
        if (t.g === 'gap' || s.p) return;
        const [tx, ty] = at(f, s.x + s.w / 2, CB / 2);
        o.push('<g class="kb-pm"><title>' + t.name + ' ' + s.w + '</title><text x="' + n(tx) + '" y="' + n(ty) + '" class="kb-t" style="font-size:' + n(Math.min(70, s.w / 5)) + 'px">' + t.s + '</text></g>');
      });
      // kích thước: chuỗi rộng từng tủ sau lưng dãy, ngoài cùng tổng dài
      const row = low ? w.lo : w.up, vb = isl ? -350 : 0;
      if (row.length) o.push(uniq([0, ...spans(row).map(s => s.x + s.w), w.len]).slice(1).map((u, i, a) => dimU(f, i ? a[i - 1] : 0, u, vb, vb - 230)).join(''), dimU(f, 0, w.len, vb, vb - 360));
      // chiều sâu cấu tạo ở 1 đầu dãy không bị che
      const endFree = !ce(st, wi) && !cE(st, wi), startFree = !cs(st, wi) && !vS(st, wi);
      if (!depthDone && !isl && row.length && (endFree || startFree)) {
        depthDone = true;
        const u = endFree ? w.len + 200 : -200, k = u > 0 ? 1 : -1, d = low ? DLo(st) - K : D.up;
        o.push(chainV0(f, uniq([0, 20, d - K, d]), u, u + k * 150), dimV(f, 0, d, u, u + k * 300));
      }
      function chainV0(f, vs, u, lu) { return vs.slice(1).map((v, i) => dimV(f, vs[i], v, u, lu)).join(''); }
    });
    // hình cắt từ 3D (tủ trên bỏ đảo, nét thấy chỉ phần tủ trên) + cung mở 90° cánh mở bị mặt cắt đi qua (kí hiệu cánh của 3D)
    const keep = b => low || b.w < 3;
    // ngăn kéo / giá kéo tủ dưới: vẽ thêm hộc kéo ra (nét khuất), kéo 300 / 200 so le giữa các tủ kéo liền nhau
    if (low) { const G = new Map(); for (const sy of (M.syms || []).filter(sy => sy.kind === 'pull' && sy.m?.[1] === 'lo')) { const k = sy.m.join(), g = G.get(k); if (g) { g.u = [Math.min(g.u[0], sy.u[0]), Math.max(g.u[1], sy.u[1])]; } else G.set(k, {w: sy.w, i: sy.m[2], u: [...sy.u], v: sy.v}); }
      let prev = null, pl = 200; for (const g of [...G.values()].sort((p, q) => p.w - q.w || p.u[0] - q.u[0])) {
        pl = prev && prev.w === g.w && Math.abs(prev.u[1] - g.u[0]) < 30 && pl === 300 ? 200 : 300; prev = g;
        const f = frame(st, g.w), [a, c] = [Math.min(...g.u), Math.max(...g.u)], v1 = g.v + pl, RL = 450;
        o.push(path(f, [[a + 28, v1 - RL], [a + 28, v1], [c - 28, v1], [c - 28, v1 - RL], [a + 28, v1 - RL]], 'kb-sym'), path(f, [[a, v1], [c, v1], [c, v1 + K], [a, v1 + K], [a, v1]], 'kb-sym'));
      } }
    o.splice(2, 0, hslice(M, cut, low ? 0 : V.upB - 1, keep));
    for (const sy of (M.syms || []).filter(sy => sy.kind === 'swing' && sy.y[0] < cut && cut < sy.y[1] && keep(sy))) {
      const f = frame(st, sy.w), hu = sy.side === 'l' ? sy.u[1] : sy.u[0], tip = sy.side === 'l' ? sy.u[0] : sy.u[1], lw = Math.abs(tip - hu), arc = [];
      for (let j = 0; j <= 12; j++) { const q = j / 12 * Math.PI / 2; arc.push([hu + (tip - hu) * Math.cos(q), sy.v + lw * Math.sin(q)]); }
      o.push(path(f, [[hu, sy.v], [hu, sy.v + lw]], 'kb-sym'), path(f, arc, 'kb-sym'));
    }
    return o.join('');
  }

  // mặt cắt 1-1 điển hình kiểu hồ sơ kỹ thuật: tủ dưới + đá + ốp + tủ trên một mặt cắt đứng suốt sàn – trần,
  // dim chi tiết bên trái (ván 18, lòng), cao độ bên phải. x = sâu từ mặt tường, y = cao từ sàn (lật như mặt đứng)
  function section11(st, M3 = model(st)) {
    const V = lv(st), K = H.panel, C = st.ceil, Y = y => C - y, a = [];
    const R = (x0, y0, x1, y1, cls) => a.push('<rect x="' + n(Math.min(x0, x1)) + '" y="' + n(Y(Math.max(y0, y1))) + '" width="' + n(Math.abs(x1 - x0)) + '" height="' + n(Math.abs(y1 - y0)) + '" class="' + cls + '"/>');
    const Ln = (x1, y1, x2, y2, cls) => a.push('<line x1="' + n(x1) + '" y1="' + n(Y(y1)) + '" x2="' + n(x2) + '" y2="' + n(Y(y2)) + '" class="' + cls + '"/>');
    const T = (x, y, s, cls, fs) => a.push('<text x="' + n(x) + '" y="' + n(Y(y)) + '" class="' + cls + '"' + (fs ? ' style="font-size:' + fs + 'px"' : '') + '>' + s + '</text>');
    const M = V.mat, top = M - H.da, CB = DLo(st) - K - OV(st), B = V.upB, T0 = V.top, UB = D.up - K;
    const tot = T0 - B, lowH = tot >= H.upLow + 400 ? Math.max(H.upLow, tot - 600) : tot, mid = B + lowH, sl = Math.round((H.chan + K + top - K) / 2);
    // hình cắt trích thẳng từ 3D: cắt qua tủ dưới cánh mở thường (ưu tiên tường 1) (có tủ trên cánh mở phía trên nếu có), lệch 0,3 rộng tủ để không trúng khe giữa 2 cánh
    const at3 = s => s.x + s.w * .3, C3 = act(st).filter(wi => wi < 3).flatMap(wi => spans(st.walls[wi].lo).filter(s => TYPES[s.t].g === 'lo' && !s.p && !TYPES[s.t].corner).map(s => ({wi, s, up: spans(st.walls[wi].up)})));
    const plain = c => TYPES[c.s.t].f === 'c' && TYPES[c.s.t].top !== 'sink';
    const c3 = C3.find(c => plain(c) && c.up.some(u => TYPES[u.t].f === 'c' && !ACC.has(u.t) && u.x < at3(c.s) && at3(c.s) < u.x + u.w)) || C3.find(plain) || C3[0];
    a.push(slice(M3, c3 ? c3.wi : 0, c3 ? at3(c3.s) : st.walls[0].len / 2, 0, 1, Y, true));
    Ln(-TW, 0, DLo(st) + 150, 0, 'kb-floor'); Ln(-TW, C, D.up + 150, C, 'kb-floor'); R(UB - 100, B - 10, UB - 60, B, 'kb-sv');
    Ln(UB - 80, B - 10, UB + 120, B - 160, 'kb-lead'); T(UB + 130, B - 175, 'LED ÂM', 'kb-lab');
    Ln(DLo(st) - 40, M - 20, DLo(st) + 120, M + 150, 'kb-lead'); T(DLo(st) + 130, M + 140, 'ĐÁ 20 KẸP LỢI ' + H.da + ' · ĐUA ' + OV(st), 'kb-lab');
    // dim: trái chi tiết ván / lòng, rồi cao độ chính, ngoài cùng tổng; phải cao độ mặt cánh; dưới sâu tủ dưới, trên sâu tủ trên, lòng tủ
    a.push(chainV(uniq([0, H.chan, H.chan + K, top - 50, top, top + 20, M, B, B + K, ...(mid < T0 ? [mid - K / 2, mid + K / 2] : []), T0 - K, T0, C]).map(Y), -TW, -280, 40));
    a.push(chainV(uniq([0, M, B, C]).map(Y), -TW, -400), dim(-TW, Y(0), -TW, Y(C), 'v', -520));
    a.push(chainV(uniq([0, H.chan, top, M, B, mid, T0, C]).map(Y), DLo(st), DLo(st) + 120, 45), dim(DLo(st), Y(0), DLo(st), Y(C), 'v', DLo(st) + 240));
    a.push(chainH(uniq([0, CB, CB + K, DLo(st)]), Y(0), Y(-120), 40), dim(0, Y(0), DLo(st), Y(0), 'h', Y(-240)));
    a.push(chainH(uniq([0, UB, D.up]), Y(C), Y(C + 120), 40), dim(20, Y(sl + 200), CB, Y(sl + 200), 'h', Y(sl + 200), 40), dim(20, Y(B + lowH / 2 + 150), UB, Y(B + lowH / 2 + 150), 'h', Y(B + lowH / 2 + 150), 40));
    T(DLo(st) / 2, -450, 'MẶT CẮT 1-1', 'kb-dim kb-ttl', 90);
    return a.join('');
  }

  // ---------- mô hình 3D: từng tấm ván / khối thật (mm) ----------
  // Trục: x, z = mặt bằng (z = y mặt bằng, sâu vào phòng), y = cao từ sàn. Mỗi khối {x: [a, b], y: [a, b], z: [a, b], k: loại, n: tên tấm, m: [tường, hàng, i]}
  // k: wall tường · body thùng (hồi / đáy / nóc / hậu / giằng / ván che góc / nẹp) · front cánh, mặt ngăn kéo · stone đá · plinth chân · app thiết bị · cap trương
  // Cấu tạo theo hình 2D: ván 18, hậu 8 lùi 12; tủ dưới thùng 564 + cánh 18, đá 600; tủ trên thùng 332 + cánh 18; khe cánh 3
  function model(st) {
    const V = lv(st), K = H.panel, O = st.opt || {}, O0 = O, out = [], syms = [];
    out.syms = syms;   // kí hiệu mở cánh (bản lề / kéo / nâng) để bản vẽ trích ra – không phải khối
    const box = (f, u0, u1, v0, v1, y0, y1, k, nm, mm) => {
      if (u1 - u0 <= 0 || v1 - v0 <= 0 || y1 - y0 <= 0) return;
      const [ax, az] = at(f, u0, v0), [bx, bz] = at(f, u1, v1);
      // u / v: toạ độ dọc tường / sâu từ tường của dãy CW – để chiếu mặt đứng bỏ cánh thẳng từ mô hình
      out.push({x: [Math.min(ax, bx), Math.max(ax, bx)], y: [y0, y1], z: [Math.min(az, bz), Math.max(az, bz)], k, n: nm, m: mm, w: CW, u: [u0, u1], v: [v0, v1]});
    };
    // khối đa giác (u, v) dựng đứng y0..y1: pl = đỉnh mặt bằng (x, z) – khối bo góc
    const poly = (f, P, y0, y1, k, nm, mm) => { if (y1 - y0 <= 0) return; const W = P.map(([u, v]) => at(f, u, v)), xs = W.map(p => p[0]), zs = W.map(p => p[1]), us = P.map(p => p[0]), vs = P.map(p => p[1]);
      out.push({x: [Math.min(...xs), Math.max(...xs)], y: [y0, y1], z: [Math.min(...zs), Math.max(...zs)], k, n: nm, m: mm, w: CW, u: [Math.min(...us), Math.max(...us)], v: [Math.min(...vs), Math.max(...vs)], pl: W}); };
    // khấu tấm đứng mỏng (hồi): ct = [{a: trục ngang trong mặt tấm 'x' | 'z', r, y}] toạ độ thế giới – 3D dựng 1 tấm liền có khấu, không cắt thành nhiều mảnh
    const notch = (f, b, v0, v1, y0, y1, al) => { if (!b || y1 <= y0) return; const p = al ? at(f, v0, b.v[0]) : at(f, b.u[0], v0), q = al ? at(f, v1, b.v[0]) : at(f, b.u[0], v1), i = Math.abs(p[0] - q[0]) > .5 ? 0 : 1;
      const c = {a: i ? 'z' : 'x', r: [Math.min(p[i], q[i]), Math.max(p[i], q[i])], y: [y0, y1]}; if (!(b.ct ||= []).some(o => o.a === c.a && o.r[0] === c.r[0] && o.r[1] === c.r[1] && o.y[0] === c.y[0] && o.y[1] === c.y[1])) b.ct.push(c); };
    // đường LED âm đáy tủ trên = NGUỒN DUY NHẤT: mỗi dải [a, b] (LED) + [ga, gb] (rãnh, nhô 2 ở đầu giáp góc để 2 tường nối liền); rãnh 21 × 9 cách tường 150
    const LS = M0.led.strip.from, LG0 = M0.led.groove.from, LG1 = LG0 + M0.led.groove.w, LR = {}, ledRuns = wi => LR[wi] ||= (() => { const w = st.walls[wi], runs = []; if (wi >= 3) return runs;
      for (const s of spans(w.up)) { if (s.p || !LEDOK(s.t)) continue; const l = runs.at(-1); if (l && Math.abs(l.b - s.x) < 1) l.b = s.x + s.w; else runs.push({a: s.x, b: s.x + s.w, i: s.i}); }
      const c0 = cs(st, wi) || vS(st, wi), c1 = ce(st, wi) || cE(st, wi);
      for (const q of runs) { const k0 = c0 && q.a < D.up + 100, k1 = c1 && q.b > w.len - D.up - 100; q.ga = (q.a = k0 ? LS : q.a + K) - (k0 ? 2 : 0); q.gb = (q.b = k1 ? w.len - LS : q.b - K) + (k1 ? 2 : 0); }
      return runs; })();
    // rãnh của mọi tường đổi về hệ (u, v) của tường wi: [u0, u1, v0, v1]
    const grooves = wi => { const f = frame(st, wi), P = (fj, u, v) => { const [x, z] = at(fj, u, v); return [(x - f.o[0]) * f.a[0] + (z - f.o[1]) * f.a[1], (x - f.o[0]) * f.d[0] + (z - f.o[1]) * f.d[1]]; }, G = [];
      for (const wj of act(st)) for (const q of ledRuns(wj)) { const fj = frame(st, wj), p = P(fj, q.ga, LG0), r = P(fj, q.gb, LG1); G.push([Math.min(p[0], r[0]), Math.max(p[0], r[0]), Math.min(p[1], r[1]), Math.max(p[1], r[1])]); }
      return G; };
    let CW = 0;
    act(st).forEach(wi => {
      const w = st.walls[wi], f = frame(st, wi), isl = wi >= 3;
      CW = wi;
      // cánh trên tủ cao thẳng hàng: đợt chia tủ lạnh (đỉnh tủ lạnh + 60) và đợt chia tủ kho đồ khô cùng 1 cao độ; khoang phụ kiện kho lòng ≥ 1760
      const TZ = (() => { const fz = w.lo.filter(x => TYPES[x.t].f === 'fridge').map(x => (x.h || H.fridge) + H.fair), k = w.lo.some(x => x.t === 'kho'); return fz.length || k ? Math.max(...fz, k ? H.chan + K + 1760 : 0) : 0; })();
      const fw = fwall(st, wi);
      if (!isl) box(f, -TW - FW * fw[0], w.len + TW + FW * fw[1], -TW, 0, 0, st.ceil, 'wall', WN(wi));
      if (!isl && st.bs?.k) splash(st, wi, (u0, u1, y0, y1, nm) => box(f, u0, u1, 0, BST[st.bs.k], y0, y1, 'splash', nm));
      if (!isl) endWalls(st, wi).forEach(u => box(f, u, u + TW, -TW, endDepth(st, wi), 0, st.ceil, 'wall', 'Tường đầu dãy'));
      chen(st, wi).forEach(({u, s}) => { const t = TYPES[s.t]; box(f, u, u + OV(st), CRN(st) - 50, CRN(st), t.f === 'fridge' ? 0 : H.chan, t.g === 'tall' ? V.top : V.mat - H.da, 'body', 'Nẹp chèn', [wi, 'lo', s.i]); });
      for (const r of ['lo', 'up']) { const lastI = ce(st, wi) || cE(st, wi) ? w[r].findLastIndex(x => x.t !== 'trong') : -1; spans(w[r]).forEach(s => {
        const t = TYPES[s.t], mm = [wi, r, s.i], up = t.g === 'up', tall = t.g === 'tall', O = tall ? {...O0, lot: false} : O0;   // tủ cao luôn cánh phủ
        if (t.g === 'gap' || s.p) return;
        const BK = M0.back.inset + M0.back.t, B = (u0, u1, v0, v1, y0, y1, k, nm) => { const n0 = out.length; box(f, u0, u1, v0, v1, y0, y1, k, nm, mm); if (t.top === 'sink' && k === 'body') out.slice(n0).forEach(b => { b.pvc = 1; }); };   // thùng tủ chậu thường bằng PVC (chống ẩm)
        // tủ cao: hồi ra bằng mặt đá + kẹp lợi của dãy (600; lọt 602), cánh phủ chạy trước hồi
        const CB = up ? D.up - K : tall ? D.lo + (O0.lot ? AP - K : 0) : DLo(st) - K - OV(st), FV = CB + K, x = s.x, x1 = s.x + s.w;
        // lọt hồi: thùng (hồi, đáy, nóc) ra tới mặt cánh, cánh nằm trong lòng thùng
        const CZ = O.lot ? FV : CB;
        let y0 = up ? V.upB : t.f === 'fridge' ? 0 : H.chan, kz = null;
        const y1 = up || tall ? V.top : V.mat - H.da;
        if (t.f === 'bo') {   // ván cong 18 bán kính R = rộng khoang, hồi kết phẳng phía sau cung, đáy / nóc theo cung; tủ dưới: chân bo lùi 50
          // cả khối cùng vật liệu / màu cánh (bo: 1). Tủ dưới R lớn: chân bo lùi 68 như chân dãy + chân thẳng dọc hông, hồi + ván cong từ trên chân; R nhỏ: chạm sàn
          const R = s.w, sg = s.i === 0 && w[r].length > 1 ? -1 : 1, F = FV, cu = sg > 0 ? x : x1, cv = F - R, ue = cu + sg * R, yt = up ? st.ceil : V.mat - ST, P = (pp, a, b, k, nm) => poly(f, pp, a, b, k, nm, mm), n0 = out.length;
          const PR = F - (CB - 50), rp = R - PR, ch = !up && rp > K + 5, yb = up ? V.upB : ch ? H.chan : 0, us = (a, b) => [Math.min(a, b), Math.max(a, b)];
          P(ringP(cu, cv, Math.max(0, R - K), R, sg), yb, yt, 'front', 'Ván cong bo góc');
          B(...us(ue, ue - sg * Math.min(K, R)), 0, cv, yb, yt, 'body', 'Hồi');
          if (R > K + 5) { const ri = regP(cu, cv, R - K, sg); P(ri, Math.max(yb, up ? yb : H.chan), Math.max(yb, up ? yb : H.chan) + K, 'body', 'Đáy'); if (up) P(ri, yt - K, yt, 'body', 'Nóc'); }
          if (!up && ch) { P(ringP(cu, cv, rp - K, rp, sg), 0, H.chan, 'plinth', 'Chân'); B(...us(ue - sg * PR, ue - sg * (PR + K)), 0, cv, 0, H.chan, 'plinth', 'Chân'); }
          out.slice(n0).forEach(b => { b.bo = 1; });
          return;
        }
        if (t.f === 'shelf') {   // đợt cách đều trong khoảng tủ trên, khoảng 450 / tầng
          const tot = y1 - y0, k = Math.min(4, Math.max(1, Math.round(tot / 450) - 1)), SD = 250, ST = 30;
          for (let i = 1; i <= k; i++) { const z = Math.round(y0 + tot * i / (k + 1)); B(x + 2, x1 - 2, 0, SD, z, z + ST, 'body', 'Đợt ngang'); B(x + 30, x1 - 30, SD - 45, SD - 30, z - 8, z, 'led', 'LED dưới đợt'); }
          return;
        }
        // tủ lạnh sát tủ cao có thùng (kho…): dùng luôn hồi tủ đó, bỏ hồi tủ lạnh phía ấy cho đỡ chi phí
        const nbT = d => { const o = spans(w[r]).find(q => !q.p && (d < 0 ? Math.abs(q.x + q.w - x) < 1 : Math.abs(q.x - x1) < 1)); return !!o && TYPES[o.t].g === 'tall' && !['fridge', 'app'].includes(TYPES[o.t].f); };
        // lọt: cánh lùi vào lòng giữa 2 hồi; phía không có hồi riêng (máy rửa bát âm, tủ lạnh dùng hồi tủ kho kề) thì không lùi; gộp hồi lùi nửa hồi chung
        const lL = O.lot && !(t.f === 'app' || t.f === 'fridge' && nbT(-1)) ? (s.shL ? K / 2 : K) : 0, lR = O.lot && !(t.f === 'app' || t.f === 'fridge' && nbT(1)) ? (s.sh ? K / 2 : K) : 0;
        // trương: 1 thanh dựng 18 ở mặt trước (như cánh, cùng màu cánh), hồi 2 bên chạy thẳng lên trần
        if (up || tall) { const n0 = out.length; B(x + lL, x1 - lR, CB, FV, V.top, st.ceil, 'cap', 'Trương'); out.slice(n0).forEach(b => { b.bo = 1; }); }
        // đầu dãy hở (máy âm không có hồi nên bỏ qua)
        const [eL, eR] = r === 'lo' && t.f !== 'app' ? endsOut(st, wi, s) : [0, 0];
        if (!up && t.f !== 'fridge') { B(x + (eL ? K : 0), x1 - (eR ? K : 0), CB - 50 - K, CB - 50, 0, H.chan, 'plinth', 'Chân');
          /* chân tăng chỉnh (Ø30, cao bằng chân) đỡ đáy thùng: 4 chân / tủ, sau tấm chân; tủ hẹp < 300 thì 2 chân giữa */ for (const cu of x1 - x < 300 ? [(x + x1) / 2] : [x + K + 50, x1 - K - 50]) for (const cv of [60, CB - 50 - K - 50]) B(cu - 15, cu + 15, cv - 15, cv + 15, 0, H.chan, 'acc', 'Chân tăng'); }
        // đá 20, kẹp lợi 20 dưới mép ngoài (đảo: cả 2 mép) -> nhìn mép dày H.da
        if (!up && !tall) { const sv = isl ? -300 : 0, LG = 50;
          const eq = hasEq(s) ? eqOf(s) : null, hole = eq && cutOf(s, eq, x, x1, st);
          // mặt đá + kẹp lợi dựng liền theo dãy (sau vòng tủ); ở đây chỉ chậu âm / bếp từ trong lỗ khoét
          if (hole) { const [u0, u1, v0, v1] = hole;
            if (t.top === 'sink') B(u0 - 20, u1 + 20, v0 - 20, v1 + 20, V.mat - ST - eq[2], V.mat - ST, 'app', 'Chậu âm');   // chậu lắp âm dưới đá, vành 20
            else { const c = (x + x1) / 2, vc = (v0 + v1) / 2; B(c - eq[0] / 2, c + eq[0] / 2, vc - eq[1] / 2, vc + eq[1] / 2, V.mat, V.mat + 6, 'app', 'Bếp từ'); B(u0 + 5, u1 - 5, v0 + 5, v1 - 5, V.mat - 70, V.mat, 'app', 'Thân bếp từ'); }
          } }
        // ống hút mùi lên trần + hộp gỗ 18 bao 2 bên và mặt trước, cách ống 20 (tường là mặt sau); xuyên qua khoang tủ phía trên
        const duct = (z0) => { const cw = Math.max(240, s.w / 3), c = (x + x1) / 2, dd = Math.min(cw * .8, (up ? D.up : DLo(st)) - 2 * K - 70), u0 = c - cw / 2 - 20, u1 = c + cw / 2 + 20, v1 = 30 + dd + 20;
          B(c - cw / 2, c + cw / 2, 30, 30 + dd, z0, st.ceil, 'app', 'Ống hút mùi');
          B(u0 - K, u0, 20, v1 + K, z0, st.ceil, 'body', 'Hộp gỗ ống hút mùi'); B(u1, u1 + K, 20, v1 + K, z0, st.ceil, 'body', 'Hộp gỗ ống hút mùi'); B(u0, u1, v1, v1 + K, z0, st.ceil, 'body', 'Hộp gỗ ống hút mùi – mặt trước'); };
        // hút mùi hở: mặt hút 50 lộ dưới tủ, ngay trên là đáy gỗ 18 lắp hút mùi; khoang hút mùi vẫn có cánh, mép dưới cánh = mép dưới đáy (không che mặt hút)
        if (t.f === 'hood') B(x, x1, 0, 480, y0, y0 + 50, 'app', 'Hút mùi – mặt hút');   // rộng hút mùi = rộng tủ 600-900, không thụt
        if (s.t === 'mrbd') {   // độc lập: không cánh tủ, thân máy 600 × 600, mặt máy bằng mặt cánh kề, bảng điều khiển trên cửa
          B(x, x1, 0, FV - 6, y0, y1 - 4, 'app', 'Thân máy độc lập'); B(x, x1, FV - 6, FV, y1 - 104, y1 - 4, 'app', 'Bảng điều khiển'); B(x + 60, x1 - 60, FV, FV + 15, y1 - 130, y1 - 120, 'app', 'Tay nắm máy'); return;
        }
        // máy rửa bát âm: mặt máy là 1 cánh như các cánh còn lại (cùng kiểu huỳnh / pano, vật liệu, khe hở, tay nắm) – dựng ở chỗ dựng cánh bên dưới
        const isApp = t.f === 'app';
        if (isApp) { if (s.t === 'mrbb') B(x + 2, x1 - 2, CB, FV, y1 - 90, y1 - 2, 'app', 'Bảng điều khiển'); B(x, x1, 0, CB, y0, y1 - 10, 'app', t.s); }
        // thùng. Gộp hồi: tủ bên trái vẽ hồi chung 18 nằm giữa ranh giới, tủ bên phải bỏ hồi trái; lòng thùng xa..xb
        // 1 hồi chung, không chập 2 hồi thành 36: 2 tủ cao kề nhau (kho / tủ lạnh / lò…) chỉ vẽ 1 hồi giữa. Tủ lạnh nhường tủ kho vẽ; cùng loại thì tủ bên phải bỏ hồi trái
        const nbH = d => { const o = spans(w[r]).find(q => !q.p && (d < 0 ? Math.abs(q.x + q.w - x) < 1 : Math.abs(q.x - x1) < 1)); return o && t.g === 'tall' && TYPES[o.t].g === 'tall' && TYPES[o.t].f !== 'app' && ((t.f === 'fridge') === (TYPES[o.t].f === 'fridge') ? d < 0 : t.f === 'fridge'); };
        const fwW = t.f === 'fridge' ? fwall(st, wi) : [0, 0], fwL = !!fwW[0] && x === 0, fwR = !!fwW[1] && Math.abs(x1 - w.len) < 1;   // tủ lạnh giáp tường: đã có hồi đẩy ra phía tường -> bỏ hồi riêng (không chập 36), thùng kho trên chạm hồi đó
        const skL = !s.shL && !!(nbH(-1) || t.f === 'fridge' && nbT(-1) || fwL), skR = !!(t.f === 'fridge' && !s.sh && (nbT(1) || fwR));   // bỏ hồi phía tủ cao kề: thùng kéo sát tới mép tủ kề để chạm hồi của nó (không hở 18)
        const xa = x + (s.shL ? K / 2 : skL ? 0 : K), xb = x1 - (s.sh ? K / 2 : skR ? 0 : K);
        // hút mùi âm tủ: mặt hút hở 50 dưới đáy, cánh hàng dưới bắt đầu từ yd
        const fr = t.f === 'fridge', hd = t.f === 'hoodin' || t.f === 'hood', yd = hd ? y0 + 50 : y0, bt = fr ? TZ : yd;
        if (t.f === 'hoodin') B(x, x1, 20, CB, y0, yd, 'app', 'Hút mùi âm – mặt hút');
        // tủ trên dùng tay nắm (không khe móc, không lọt): trước hồi ghép lợi gỗ nhô ra, cánh thành cánh lọt ở đầu đó; đầu giáp góc xử lí bằng ván che / nẹp góc
        const cnd = t.corner && cE(st, wi) && s.i === w[r].length - 1, LIP = up && !O.khe && !O.lot && !hd && t.f !== 'open';
        const adj = d => spans(w[r]).some(q => !q.p && TYPES[q.t].g !== 'gap' && Math.abs(d < 0 ? q.x + q.w - x : q.x - x1) < 1), lipL = LIP && !(t.corner && !cnd) && !adj(-1), lipR = LIP && !(t.corner && cnd) && !adj(1), // lợi gỗ cùng màu cánh (k front); đầu dãy giáp góc L (có dãy tủ trên của tường kia): nẹp góc = tấm cánh rộng NW (40, chừa tay nắm) phủ trước hồi, cánh kề phủ lên đó
        cornL = lipL && x <= D.up + 1 && nbS(st, wi) >= 0, cornR = lipR && x1 >= w.len - D.up - 1 && nbE(st, wi) >= 0, NW = K,
        INL = lipL ? (cornL ? NW : s.shL ? K / 2 : K) : lL, INR = lipR ? (cornR ? NW : s.sh ? K / 2 : K) : lR;
        if (!isApp) {
        // hồi kết ngoài (đầu dãy hở) chạm sàn; tủ dưới phủ hồi: hồi khấu chỗ giằng trước 18 × 70
        const kh = !up && !tall && !O.lot;
        // hồi tủ dưới cao tới sát đáy đá (đỡ đá, ngang đỉnh giằng); hồi tủ cao dừng ở mặt sau cánh (cánh phủ hồi)
        const yh = up || tall ? Math.max(y1, st.ceil) : y1 + 20;
        // hồi 1 tấm liền: tủ dưới phủ hồi khấu chỗ giằng trước 18 × 70; tủ trên khoét rãnh LED 21 × 9 xuyên hồi (cách tường 150)
        const hoi = (u, ex, lp, yb = 0, cn = 0) => { const ya = ex ? 0 : Math.max(yd, yb), n0 = out.length; /* hút mùi: hồi bắt đầu trên mặt hút, không thò tai */
          B(u, u + K, 0, CZ, ya, yh, 'body', 'Hồi'); const hb = out.length > n0 ? out.at(-1) : null;
          if (!hb) return; hb.hoi = 1; if (lp) { const nw = cn ? NW : K; B(cn && u > x ? u + K - nw : u, cn && u > x ? u + K : u + nw, CB, FV, ya, y1, 'body', cn ? 'Nẹp góc' : 'Lợi gỗ'); out.at(-1).bo = 1; }   // bo: màu + vân như cánh (2D lẫn 3D)
          if (kh) notch(f, hb, CB - K, CB, y1 - 50, yh); else if (up && !hd) for (const g of grooves(wi)) if (g[0] <= hb.u[0] + .5 && g[1] >= hb.u[1] - .5 && g[3] > 0 && g[2] < CZ) notch(f, hb, Math.max(g[2], 0), Math.min(g[3], CZ), ya, ya + 9); };
// tủ lạnh sát tủ thấp: dùng hồi tủ thấp (đoạn dưới mặt đá), chỉ còn đoạn hồi trên giữ kho trên; tủ lạnh một mình phía đó: hồi suốt như cũ
        const nbLo = d => { const o = spans(w[r]).find(q => !q.p && (d < 0 ? Math.abs(q.x + q.w - x) < 1 : Math.abs(q.x - x1) < 1)); return fr && !!o && TYPES[o.t].g === 'lo'; }, yLo = V.mat - H.da + 20;
        if (!s.shL && !skL) hoi(x, eL, lipL, nbLo(-1) ? yLo : 0, cornL);
        if (!skR) hoi(s.sh ? x1 - K / 2 : x1 - K, eR, lipR, nbLo(1) ? yLo : 0, cornR);
        // đáy tủ trên: khoét rãnh LED âm rộng 21 sâu 9, cách tường 150, chạy suốt dãy tủ trên (tủ hút mùi không có)
        if (up && !hd) { const G = grooves(wi).filter(g => g[1] > xa && g[0] < xb && g[3] > 0 && g[2] < CZ), LD = 9, cut = (a, b, i) => [...new Set([a, b, ...G.flatMap(g => [g[i], g[i + 1]]).filter(x => x > a && x < b)])].sort((p, q) => p - q), us = cut(xa, xb, 0), vs = cut(0, CZ, 2);
          for (let j = 0; j + 1 < vs.length; j++) { let a = xa, gr = null;   // từng hàng v: gộp các ô liền kề cùng kiểu (nguyên 18 / rãnh còn 9)
            for (let i = 0; i + 1 < us.length; i++) { const mu = (us[i] + us[i + 1]) / 2, mv = (vs[j] + vs[j + 1]) / 2, g = G.some(q => mu > q[0] && mu < q[1] && mv > q[2] && mv < q[3]);
              if (gr !== null && g !== gr) { B(a, us[i], vs[j], vs[j + 1], bt + (gr ? LD : 0), bt + K, 'body', 'Đáy'); a = us[i]; } gr = g; }
            B(a, xb, vs[j], vs[j + 1], bt + (gr ? LD : 0), bt + K, 'body', 'Đáy'); } }
        else B(xa, xb, 0, CZ, bt, bt + K, 'body', fr ? 'Đợt trên tủ lạnh' : hd ? 'Đáy gỗ lắp hút mùi' : 'Đáy');
        if (up || tall) B(xa, xb, 0, CZ, y1 - K, y1, 'body', 'Nóc');
        else { if (O.lot) B(xa, xb, CB, FV, y1 - K, y1 + 20, 'body', 'Giằng trước'); else B(kh ? x : xa, kh ? x1 : xb, CB - K, CB, y1 - 50, y1 + 20, 'body', 'Giằng trước'); B(xa, xb, 20, 20 + K, y1 - 50, y1 + 20, 'body', 'Giằng sau'); }   // giằng đứng 70 nhô 20 trên thùng, đỡ sát đáy đá
        B(xa, xb, M0.back.inset, M0.back.inset + M0.back.t, bt + K, y1 - (up || tall ? K : 0), 'body', 'Hậu');
        if (fr) {   // tủ lạnh + tay nắm (2 cánh khi rộng ≥ 700)
          const fx0 = x + K + H.fgap, fx1 = x1 - K - H.fgap, fh = s.h || H.fridge, fd = 30 + (s.d || H.fdepth), cx = (fx0 + fx1) / 2;
          B(fx0, fx1, 30, fd, 0, fh, 'app', 'Tủ lạnh');
          [0, 1].forEach(k => { if (fwall(st, wi)[k] && (k ? Math.abs(x1 - w.len) < 1 : x === 0)) { B(k ? x1 : x - K, k ? x1 + K : x, 0, Math.min(CZ, CB), 0, Math.max(V.top, st.ceil), 'body', 'Hồi'); B(k ? x1 : x - FW, k ? x1 + FW : x, CB, FV, 0, Math.max(V.top, st.ceil), 'cap', 'Nẹp giáp tường'); out.at(-1).bo = 1;   /* nẹp + hồi sát trần */ } });   // hồi đẩy ra 1 thân hồi; nẹp = 1 tấm mỏng phủ ngoài, phẳng mặt cánh
          for (const hx of fx1 - fx0 >= 700 ? [cx - 50, cx + 50] : [fx1 - 60]) B(hx - 8, hx + 8, fd, fd + 30, fh * .5, fh * .7, 'app', 'Tay nắm tủ lạnh');
        }
        }
        // mặt cánh: tủ góc trừ phần khuất (ván che 18 thẳng hàng cánh) + nẹp
        let a = x, b = x1;
        if (t.corner) {
          // nẹp góc bằng mặt cánh (không nhô ra trước cánh)
          const BW = up ? D.up : CRN(st), cend = cE(st, wi) && s.i === w[r].length - 1, nP = out.length;
          if (cend) { B(x1 - BW, x1, CB, FV, y0, y1, 'body', 'Ván che góc'); B(x1 - BW - nep(st), x1 - BW, CB, FV, y0, y1, 'body', 'Nẹp góc'); b = x1 - BW - nep(st); }
          else { B(x, x + BW, CB, FV, y0, y1, 'body', 'Ván che góc'); B(x + BW, x + BW + nep(st), CB, FV, y0, y1, 'body', 'Nẹp góc'); a = x + BW + nep(st); }
          // dải LED tường kia xuyên qua ván che góc: khoét thông (khấu theo trục u)
          if (up && out.length > nP) for (const g of grooves(wi)) if (g[2] <= CB + .5 && g[3] >= FV - .5 && g[0] >= out[nP].u[0] - .5 && g[1] <= out[nP].u[1] + .5) notch(f, out[nP], g[0], g[1], y0, y0 + 9, 1);
        }
        // mặt cánh theo tuỳ chọn như hình 2D: lọt hồi lùi 18 ở mép ngoài khoang; khe móc hụt 20 ở mép tay nắm (lộ rãnh tối), không thì núm / tay nắm;
        // huỳnh pano: khung 18 + lõi mỏng lùi 6. e: mép tay nắm 't' trên · 'b' dưới · 'v' dọc; side 'l' | 'r'; bar: tay nắm thanh giữa cánh
        const G = (O.gap | 0) / 2, IN = O.lot ? K : 0, fix = [], nb = [];   // nb: cao độ không đặt khe móc dưới cánh (khe đã đẩy xuống cánh dưới)   // fix: cao độ đợt cố định giữa 2 hàng cánh (lọt hồi lùi cả ở đó)
        const near = z => fix.some(v => Math.abs(v - z) < 1), fin = {}, addFix = (z, below, above) => { fix.push(z); fin[z] = [below, above]; }, fi = (z, i) => O.lot ? (fin[fix.find(v => Math.abs(v - z) < 1)] ?? [IN, IN])[i] : 0;   // lọt: cánh lùi theo tấm ngang kề nó (đợt giữa: nửa dày; đợt dưới đáy cánh: 0 / 18)
        // khe móc: cánh hụt 20, mép sau cánh giáp khe vát 13 × 13 (cả cánh trên lẫn cánh dưới khe); sau khe có nẹp chặn 18 × 60 sát lưng cánh.
        // kt: cao độ khe -> mép dưới cánh phía trên vát; kb: mép trên cánh phía dưới vát. cf (3D): đỉnh mặt sau dời vào 13 theo trục w
        const kt = [], kb = [], CF = 13, onA = (z, L) => L.some(v => Math.abs(v - z) < 1);
        const cfw = (ax, end) => { const ux = Math.abs(f.a[0]) > .5, dx = Math.abs(f.d[0]) > .5;
          return {a: ax, end, s: CF, bw: dx ? 'x' : 'z', bs: -Math.sign(dx ? f.d[0] : f.d[1]), ...(ax === 'y' ? {w: 'y', sg: end ? 1 : -1} : {w: ux ? 'x' : 'z', sg: (end ? 1 : -1) * Math.sign(ux ? f.a[0] : f.a[1])})}; };
        // mảnh khung ghép chéo 45°: đa giác (u, cao) trong mặt cánh, khối lấy bao ngoài của đa giác; fp.w = cùng đa giác theo trục thế giới để 3D đùn
        const mitre = (x, t) => { const [a, c] = x.u, [y0, y1] = x.y, P = t === 'l' || t === 'r' ? c - a : y1 - y0, ia = Math.abs(f.a[0]) > .5 ? 0 : 1,
          pts = t === 'l' ? [[a, y0], [a, y1], [c, y1 - P], [c, y0 + P]] : t === 'r' ? [[c, y0], [c, y1], [a, y1 - P], [a, y0 + P]] : t === 't' ? [[a - P, y1], [c + P, y1], [c, y0], [a, y0]] : [[a - P, y0], [c + P, y0], [c, y1], [a, y1]];
          if (t === 't' || t === 'b') { const p = at(f, a - P, x.v[0]), q = at(f, c + P, x.v[1]); x.u = [a - P, c + P]; x.x = [Math.min(p[0], q[0]), Math.max(p[0], q[0])]; x.z = [Math.min(p[1], q[1]), Math.max(p[1], q[1])]; }
          x.fp = {ax: ia ? 'z' : 'x', w: pts.map(([u, y]) => [at(f, u, 0)[ia], y]), u: pts}; };
        const door = (u0, u1, z0, z1, nm, e, side, bar, nh) => {
          const cf = [], KH = O.khe && e !== 'n';   // cánh nâng (giá bát nâng, cánh nâng): không khe móc / vát, không tay nắm
          let [p0, p1, q0, q1] = [u0 + (u0 - a < 1 ? INL : 0) + G, u1 - (b - u1 < 1 ? INR : 0) - G, z0 + (z0 - yd < 1 ? IN : near(z0) ? fi(z0, 1) : 0) + G, z1 - (y1 - z1 < 1 ? IN : near(z1) ? fi(z1, 0) : 0) - G];
          if (KH && e === 'b' && (near(z0) || z0 === kz) && !nb.some(v => Math.abs(v - z0) < 1)) { q0 += 20; cf.push(['y', 0]); if (up && !onA(z0, kt)) { kt.push(z0); B(xa, xb, CB - K, CB, z0 - 20, z0 + 40, 'plinth', 'Nẹp chặn khe móc'); } }   // hàng kho trên tủ trên: khe móc dưới + nẹp chặn sau khe
          else if (KH && up && e === 'b' && Math.abs(z0 - yd) < 1) cf.push(['y', 0]);   // mép dưới cánh tủ trên vát làm chỗ móc tay
          if (KH && e !== 'b' && e !== 'n') {
            if (e === 'v') { if (side === 'l') { p0 += 20; cf.push(['u', 0]); } else { p1 -= 20; cf.push(['u', 1]); } }
            else {
              // nẹp chặn sau khe giữa 2 cánh / ngăn kéo: không nhìn thẳng vào lòng thùng; sát nóc / giằng / đợt cố định thì đã kín
              if (y1 - q1 > 60 && !near(z1)) B(xa, xb, CB - K, CB, q1 - 10 - 30, q1 - 10 + 30, 'plinth', 'Nẹp chặn khe móc');
              q1 -= 20; cf.push(['y', 1]); kt.push(z1); }
          }
          if (KH && onA(z0, kt) && !cf.some(c => c[0] === 'y' && !c[1])) cf.push(['y', 0]);
          if (KH && onA(z1, kb) && !cf.some(c => c[0] === 'y' && c[1])) cf.push(['y', 1]);
          const hs = O.pano ? O.hs | 0 : 0, pp = O.pano && hs !== 7 && p1 - p0 > 150 && q1 - q0 > 150 ? Math.min(hs === 2 ? 45 : 70, (p1 - p0) / 5, (q1 - q0) / 5) : 0;
          if (pp) {
            const FB = (a0, a1, b0, b1, d, nx) => B(a0, a1, CB, d, b0, b1, 'front', nx);
            if (hs === 6) { FB(p0, p0 + pp, q0, q1, FV, nm); FB(p1 - pp, p1, q0, q1, FV, nm); FB(p0 + pp, p1 - pp, q0, q0 + pp, FV, nm); FB(p0 + pp, p1 - pp, q1 - pp, q1, FV, nm); out.slice(-4).forEach((x, i) => mitre(x, 'lrbt'[i])); }   // ghép chéo: 4 mảnh hình thang (đa giác fp trong mặt cánh), 3D đùn đúng hình, 2D vẽ lại từ chính đa giác
            else if (hs === 5) { const n5 = out.length; FB(p0, p1, q0, q1, FV, nm); if (out.length > n5) { const ia = Math.abs(f.a[0]) > .5 ? 0 : 1, c = [at(f, p0 + pp, 0)[ia], at(f, p1 - pp, 0)[ia]]; out.at(-1).fh = {u: [p0 + pp, p1 - pp], y: [q0 + pp, q1 - pp], ax: ia ? 'z' : 'x', a: [Math.min(...c), Math.max(...c)]}; } }   // pano phẳng: 1 tấm liền, khung + lòng lõm 6 (lõi riêng), không mối ở góc
            else { FB(p0, p1, q0, q0 + pp, FV, nm); FB(p0, p1, q1 - pp, q1, FV, nm); FB(p0, p0 + pp, q0 + pp, q1 - pp, FV, nm); FB(p1 - pp, p1, q0 + pp, q1 - pp, FV, nm); }
            const a0 = p0 + pp, a1 = p1 - pp, b0 = q0 + pp, b1 = q1 - pp, core = (c0, c1, d0, d1, glass) => { const n0 = out.length; FB(c0, c1, d0, d1, FV - 6, nm + (glass ? ' – lõi kính' : ' – lõi pano')); if (glass) out.slice(n0).forEach(x => { x.glass = 1; }); };
            if (hs === 1) { const bw = Math.min(25, pp / 2); FB(a0, a1, b1 - bw, b1, FV - 3, nm + ' – vát'); FB(a0, a1, b0, b0 + bw, FV - 3, nm + ' – vát'); FB(a0, a0 + bw, b0 + bw, b1 - bw, FV - 3, nm + ' – vát'); FB(a1 - bw, a1, b0 + bw, b1 - bw, FV - 3, nm + ' – vát'); core(a0 + bw, a1 - bw, b0 + bw, b1 - bw); }
            else if (hs === 2) { const g = 15, w = 8; core(a0, a1, b0, b1); FB(a0 + g, a1 - g, b1 - g - w, b1 - g, FV - 2, nm + ' – chỉ nổi'); FB(a0 + g, a1 - g, b0 + g, b0 + g + w, FV - 2, nm + ' – chỉ nổi'); FB(a0 + g, a0 + g + w, b0 + g + w, b1 - g - w, FV - 2, nm + ' – chỉ nổi'); FB(a1 - g - w, a1 - g, b0 + g + w, b1 - g - w, FV - 2, nm + ' – chỉ nổi'); }
            else if (hs === 3) { const r = pp * .8; if (q1 - q0 >= p1 - p0) { const mid = (q0 + q1) / 2; FB(a0, a1, mid - r / 2, mid + r / 2, FV, nm); core(a0, a1, b0, mid - r / 2); core(a0, a1, mid + r / 2, b1); } else { const mid = (p0 + p1) / 2; FB(mid - r / 2, mid + r / 2, b0, b1, FV, nm); core(a0, mid - r / 2, b0, b1); core(mid + r / 2, a1, b0, b1); } }
            else core(a0, a1, b0, b1, hs === 4);
            if (hs === 5) out.slice(-1).forEach(x => { if (/lõi/.test(x.n)) x.cr = 1; });
          }
          else if (cf.length) { B(p0, p1, CB + CF, FV, q0, q1, 'front', nm); const n0 = out.length; B(p0, p1, CB, CB + CF, q0, q1, 'front', nm); if (out.length > n0) out.at(-1).cf = cf.map(([ax, end]) => cfw(ax, end)); }
          else B(p0, p1, CB, FV, q0, q1, 'front', nm);
          syms.push({w: CW, m: mm, u: [p0, p1], y: [q0, q1], v: FV, kind: bar ? (up ? 'lift' : 'pull') : 'swing', side});
          // bản lề (cánh mở): phía ngược tay nắm, cốc Ø35 tâm cách mép cánh 22.5; cách đầu / đuôi cánh 100, giữa chia đều. Số cái theo cao cánh: ≤900: 2, ≤1600: 3, ≤2100: 4, hơn: 5
          // loại: lọt hồi = cong lớn, phủ trên hồi chung 2 cánh = cong nhỏ, còn lại thẳng (phủ hết hồi)
          if (!bar && /^Cánh/.test(nm) && !isApp) { const hz = q1 - q0, nH = hz <= 900 ? 2 : hz <= 1600 ? 3 : hz <= 2100 ? 4 : 5, ux = side === 'l' ? p1 - 22.5 : p0 + 22.5, ty = O.lot ? 'cong lớn' : (side === 'l' ? s.sh : s.shL) ? 'cong nhỏ' : 'thẳng';
            for (let i = 0; i < nH; i++) { const hy0 = q0 + 100 + (hz - 200) * i / (nH - 1), n2 = out.length; B(ux - 17.5, ux + 17.5, CB - 12, CB, hy0 - 17.5, hy0 + 17.5, 'acc', 'Bản lề'); if (out.length > n2) out.at(-1).hl = ty; } }
          if (O.khe || nh) return;   // khe móc / cánh liên kết (không tay nắm) (cánh nâng cũng không vát, không tay nắm)
          // núm / tay nắm cách mép cánh = nửa bề rộng khung huỳnh (cánh phẳng 60) như 2D
          const n1 = out.length, off = pp ? pp / 2 : 60, hy = e === 'b' || e === 'n' ? q0 + off : e === 'v' ? z0 + 800 : q1 - off, hx = bar ? (p0 + p1) / 2 : side === 'l' ? p0 + off : p1 - off, hw = bar ? Math.min(90, (p1 - p0) / 4) : 10;
          if (st.opt?.tn && bar) { const cx = hx;   // tay nắm sò 96 × 40 chỉ thay tay nắm thanh; chỗ dùng núm vẫn là núm
            B(cx - 48, cx + 48, FV, FV + 25, hy - 20, hy + 20, 'app', 'Tay nắm'); if (out.length > n1) out.at(-1).hk = 'cup'; }
          else { B(hx - hw, hx + hw, FV, FV + 25, hy - 8, hy + 8, 'app', 'Tay nắm'); if (out.length > n1) out.at(-1).hk = bar ? 'bar' : 'knob'; }   // kiểu tay nắm: 2D vẽ theo khối này
        };
        const edge = (z0, z1) => up || z0 >= 1400 ? 'b' : z1 - z0 > 1000 ? 'v' : 't';
        const cols = (z0, z1, nm, kk, nh) => { const k = kk || (b - a <= H.door ? 1 : Math.ceil((b - a) / 500)), lw = (b - a) / k; for (let i = 0; i < k; i++) door(a + i * lw, a + (i + 1) * lw, z0, z1, nm, edge(z0, z1), k === 1 ? (s.i === lastI ? 'l' : 'r') : i % 2 === 0 ? 'r' : 'l', false, nh); };   // 1 cánh sát góc: bản lề phía góc
        const rows = (k, z0, z1, nm) => { const hh = (z1 - z0) / k; for (let i = 0; i < k; i++) door(a, b, z0 + i * hh, z0 + (i + 1) * hh, nm, up ? 'n' : 't', 'r', true, up && k > 1 && i > 0); };   // cánh nâng 2 tầng liên kết: chỉ 1 tay nắm (tầng dưới): vát mép như 2D, không khe
        // ruột tủ: phụ kiện lắp trong lòng thùng, rộng theo nấc chuẩn (lòng chuẩn = rộng chuẩn - 36); không lọt thì bỏ (cảnh báo ở warnings). Khoang thường: hộc kéo / đợt
        const ga = Math.max(xa, a), gb = Math.min(xb, b), nmA = s.t === 'bep' ? 'Giá xoong nồi' : s.t === 'bepk' ? 'Hộc kéo (nấc xoong nồi)' : ACC.has(s.t) ? TYPES[s.t].name : 'Hộc kéo';
        const acc = () => { const aw = ACC.has(s.t) ? accOf(s) : gb - ga - 26, cx = (ga + gb) / 2; return aw > 0 ? {aw, tray: (z0, z1, nm) => B(cx - aw / 2, cx + aw / 2, 40, CB - 20, z0, z1, 'acc', nm + ' ' + aw)} : null; };
        if (up) {
          const tot = y1 - y0, low = tot >= H.upLow + 400 ? Math.max(H.upLow, tot - 600) : tot, mid = y0 + low;
          if (mid < y1 && t.f !== 'open') { addFix(mid, K / 2, K / 2); if (O.khe) kb.push(mid); B(xa, xb, BK, O.khe ? Math.min(CZ, CB) - K : CZ, mid - K / 2, mid + K / 2, 'body', 'Đợt cố định'); }   // khe móc: cánh hàng dưới vát mép trên, đợt lùi chừa chỗ nẹp chặn
          if (s.t === 'say' || s.t === 'sayn') { const g = acc(); if (g) { g.tray(yd + 60, yd + 100, 'Giá bát'); g.tray(yd + 330, yd + 370, 'Giá đĩa'); } }
          else if (t.f === 'hoodin') { B(xa + 10, xb - 10, 30, CB - 30, yd + K, yd + K + 250, 'app', 'Thân hút mùi âm'); duct(yd + K + 250); }
          else if (t.f === 'hood') duct(yd + K);   // khoang trên hút mùi: không đợt
          else if (t.f !== 'open') B(xa, xb, 20, CB - 10, (yd + mid) / 2, (yd + mid) / 2 + K, 'body', 'Đợt di động');
          if (t.f === 'open') B(xa, xb, 0, CB, y0 + low / 2, y0 + low / 2 + K, 'body', 'Đợt');
          else if (t.f === 'lift' || t.f === 'lift2') rows(t.f === 'lift2' ? 2 : 1, y0, mid, 'Cánh nâng'); else cols(yd, mid, 'Cánh');
          if (mid < y1 && t.f !== 'open') { if (t.f === 'lift') rows(1, mid, y1, 'Cánh nâng'); else cols(mid, y1, 'Cánh', 0, t.f === 'lift2'); }   // dải trên của giá bát nâng: không tay nắm
        } else if (fr) { cols(O.lot ? bt + K : bt, y1, 'Cánh', 2); const zm = Math.round((bt + K + y1 - K) / 2); if (y1 - bt > 350) B(xa, xb, 20, CB - 10, zm, zm + K, 'body', 'Đợt di động'); }   // mép dưới cánh kho = mép dưới đợt
        else if (isApp) door(a, b, y0, s.t === 'mrbb' ? y1 - 90 : y1, 'Mặt máy', 't', 'r', true);
        else if (t.f === 'c') cols(y0, y1, 'Cánh');
        else if (t.f === 'd2' || t.f === 'd3') rows(t.f === 'd2' ? 2 : 3, y0, y1, 'Mặt ngăn kéo');
        else if (t.f === 'p1') rows(1, y0, y1, 'Mặt giá kéo');
        else if (t.f === 'oven') { door(a, b, y0, y0 + 150, 'Mặt ngăn kéo', 't', 'r', true); const ow = Math.min(b - a, 600), ox = (a + b - ow) / 2; B(ox + 20, ox + ow - 20, 30, FV, y0 + 160, y1 - 10, 'app', 'Lò nướng'); if (ox > a) { B(a, ox, CB, FV, y0 + 150, y1, 'front', 'Ván bù lò'); B(ox + ow, b, CB, FV, y0 + 150, y1, 'front', 'Ván bù lò'); } }
        else if (t.f === 'ovens') { rows(2, y0, y0 + 700, 'Mặt ngăn kéo'); B(a + 20, b - 20, 30, FV, y0 + 700, y0 + 1300, 'app', 'Lò nướng'); B(a + 20, b - 20, 30, FV, y0 + 1300, y0 + 1700, 'app', 'Vi sóng'); cols(y0 + 1700, y1, 'Cánh'); }
        else if (t.f === 'tallc') { const k1 = s.t === 'kho' ? 1 : 0, z = s.t === 'kho' ? TZ : y0 + 1300; if (s.t === 'kho') B(xa, xb, BK, CZ, z, z + K, 'body', 'Đợt cố định'); if (s.t === 'kho') addFix(z, 0, K); else fix.push(z, z + K); if (O.khe && s.t === 'kho') { nb.push(z); kt.push(z); kb.push(z - 20); B(xa, xb, CB - K, CB, z - 50, z, 'plinth', 'Nẹp chặn khe móc'); cols(y0, z - 20, 'Cánh', k1); } else cols(y0, z, 'Cánh', k1); cols(z, y1, 'Cánh', k1); }
        if (!up) {   // ruột tủ dưới / tủ cao
          const g = acc();
          if (t.lh) { const hh = (y1 - y0) / 2; for (const z of [y0 + 60, y0 + hh + 40]) B(xa + 20, xb - 20, 40, CB - 20, z, z + 160, 'acc', 'Phụ kiện góc liên hoàn ' + (cnd ? 'mở trái' : 'mở phải')); }   // mở trái / phải = phía cánh nhìn từ ngoài vào (góc khuất ở phía kia)   // liên hoàn: 2 tầng rổ, không đợt
          else if (t.f === 'p1' && g) { const k = {gv: 3, dao: 2, dn: 3, gao: 1, rac: 1}[s.t] || 2, hh = (y1 - y0 - 2 * K) / k; for (let i = 0; i < k; i++) { const z = y0 + K + i * hh; g.tray(z + 20, z + (k === 1 ? hh - 60 : Math.min(140, hh - 40)), nmA); } }
          else if ((t.f === 'd2' || t.f === 'd3') && !ACC.has(s.t)) {
            // thùng ngăn kéo gỗ: hồi 18 cách thùng tủ 10 (ray bi), đầu + hậu 18, đáy 9 lắp hèm cách mép dưới 10, hậu sập trên đáy
            const k = t.f === 'd2' ? 2 : 3, hh = (y1 - y0) / k, ua = xa + 10, ub = xb - 10, vf = CB - 2, RL = Math.max(250, Math.floor((vf - 40) / 50) * 50), vb = vf - RL, DB = 9, HM = 10;   // ray bi dài chuẩn (bội 50) = sâu thùng ngăn kéo
            for (let i = 0; i < k; i++) {
              const z0 = y0 + i * hh + 40, z1 = y0 + (i + 1) * hh - 50;
              B(xa, ua, vb, vf, z0 + 30, z0 + 45, 'acc', 'Ray bi'); B(ub, xb, vb, vf, z0 + 30, z0 + 45, 'acc', 'Ray bi'); out.slice(-2).forEach(r => { if (r.n === 'Ray bi') r.rl = RL; });
              B(ua, ua + K, vb, vf, z0, z1, 'body', 'Hồi ngăn kéo'); B(ub - K, ub, vb, vf, z0, z1, 'body', 'Hồi ngăn kéo');
              B(ua + K, ub - K, vf - K, vf, z0, z1, 'body', 'Đầu ngăn kéo');
              B(ua + K, ub - K, vb, vf - K, z0 + HM, z0 + HM + DB, 'body', 'Đáy ngăn kéo');
              B(ua + K, ub - K, vb, vb + K, z0 + HM + DB, z1, 'body', 'Hậu ngăn kéo');
            }
          }
          else if ((t.f === 'd2' || t.f === 'd3') && g) { const k = t.f === 'd2' ? 2 : 3, hh = (y1 - y0) / k; for (let i = 0; i < k; i++) g.tray(y0 + i * hh + 40, y0 + (i + 1) * hh - 50, nmA); }
          else if (t.f === 'c' && t.top !== 'sink') B(xa, xb, 20, CB - 10, (y0 + y1) / 2, (y0 + y1) / 2 + K, 'body', 'Đợt di động');
          else if (s.t === 'kho' && g) for (const z of [300, 700, 1100, 1500]) { if (y0 + z + 160 < TZ - 50) g.tray(y0 + z, y0 + z + 160, 'Rổ đồ khô'); }
          else if (t.f === 'tallc') for (const z of [400, 800, 1700, 2100]) if (y0 + z < y1 - 150) B(xa, xb, 20, CB - 10, y0 + z, y0 + z + K, 'body', 'Đợt');
        }
      }); }
      // LED âm đáy tủ trên: 1 dải liền theo dãy tủ trên (xuyên qua các hồi), đứt ở hút mùi / khoảng trống / tủ không thùng;
      // đầu dãy ở góc kéo tới giao với dải LED tường kia (cách tường 150), đầu hở dừng trong hồi kết
      if (!isl) { const V0 = lv(st).upB; for (const q of ledRuns(wi)) box(f, q.a, q.b, LS, LS + M0.led.strip.w, V0 + 2, V0 + 9, 'led', 'LED âm đáy tủ trên', [wi, 'up', q.i]); }
      // mặt đá liền khối theo dãy tủ dưới, chỉ cắt ở mạch ghép (khổ 2400); khoét lỗ chậu / bếp; kẹp lợi 20 dưới mép ngoài, mép trong sát giằng trước
      { const b2 = isl && back2(st), sv = isl && !b2 ? -300 : 0, DL = DLo(st) + (O.lot ? AP - K : 0), CBL = DL - AP, sp = spans(w.lo), HL = holesOf(st, wi);   // lọt: mặt gỗ dừng ở 582, đá đua ra 602 để kẹp lợi vẫn 20 × 20 nằm ngoài gỗ
        for (const r of ctRuns(st, wi)) {
          const e = [r[0], ...ctJoints(st, wi, r), r[1]], bL = sp.find(s => BO(s.t) && s.i === 0 && Math.abs(s.x - r[0]) < 1), bR = sp.find(s => BO(s.t) && s.i === w.lo.length - 1 && s.i > 0 && Math.abs(s.x + s.w - r[1]) < 1);
          for (let i = 1; i < e.length; i++) {
            const a0 = e[i - 1] + (i > 1 ? 1 : 0), b0 = e[i] - (i < e.length - 1 ? 1 : 0), a = i === 1 && bL ? bL.x + bL.w : a0, b = i === e.length - 1 && bR ? bR.x : b0, mm = c => { const s0 = sp.find(s => s.x <= c && c < s.x + s.w); return s0 && [wi, 'lo', s0.i]; };
            const a1 = isl && i === 1 && !bL ? a - AP : a, b1 = isl && i === e.length - 1 && !bR ? b + AP : b;   // đảo: đá đua ra ngoài hồi đầu đảo 20 để kẹp lợi 2 đầu nằm ngoài gỗ (không trùng cạnh hồi)
            const S = (u0, u1, v0, v1, y0, y1, nm) => box(f, u0, u1, v0, v1, y0, y1, 'stone', nm, mm((u0 + u1) / 2));   // khối gán cho tủ ở giữa khối (chọn / ẩn theo tủ)
            // 1 tấm đá liền giữa 2 mạch; lỗ chậu / bếp là lỗ khoét trong tấm (ho: đa giác mặt bằng x, z), không chia đá
            const n0 = out.length, bl = i === 1 && bL, br = i === e.length - 1 && bR;
            if (!bl && !br) S(a1, b1, sv, DL, V.mat - ST, V.mat, 'Đá');
            else {   // đầu dãy bo góc: cung đá là phần đầu của chính tấm kề (1 tấm liền, không tách mảnh vụn): đa giác = cung + chữ nhật
              const P = [], arc = (bo, sg) => { const Rs = bo.w + K, cu = sg > 0 ? bo.x : bo.x + bo.w; return {cu, Rs, A: arcP(cu, DL - K - bo.w, Rs, sg, true)}; };
              if (bl) { const c = arc(bL, -1); P.push([c.cu - c.Rs, sv], ...c.A); } else P.push([a1, sv], [a1, DL]);
              if (br) { const c = arc(bR, 1); P.push(...c.A.slice().reverse(), [c.cu + c.Rs, sv]); } else P.push([b1, DL], [b1, sv]);
              poly(f, P, V.mat - ST, V.mat, 'stone', 'Đá', mm((a1 + b1) / 2)); }
            const hs = HL.filter(h => h[0] >= a && h[1] <= b);
            if (out.length > n0 && hs.length) out.at(-1).ho = hs.map(h => { const [u0, u1, v0, v1] = h; return Object.assign([at(f, u0, v0), at(f, u1, v0), at(f, u1, v1), at(f, u0, v1)], {top: h.top, mt: h.mt, uv: h.slice(0, 4)}); });
            // ô góc (liền với tủ dãy vuông góc): mép đá là đường ghép với đá dãy kia, không có kẹp lợi (tránh đè hồi tủ dãy kia)
            const k0 = i === 1 && r[0] < 1 && (cs(st, wi) || vS(st, wi)) ? DLo(st) : 0, k1 = i === e.length - 1 && r[1] > w.len - 1 && (cE(st, wi) || ce(st, wi)) ? DLo(st) : 0;
            if (a1 + k0 < b1 - k1) S(a1 + k0, b1 - k1, CBL, DL, V.mat - H.da, V.mat - ST, 'Kẹp lợi');
            if (isl) { if (!b2) S(i === 1 && bL ? bL.x - K : a1, i === e.length - 1 && bR ? bR.x + bR.w + K : b1, sv, sv + AP, V.mat - H.da, V.mat - ST, 'Kẹp lợi'); if (i === 1 && !bL) S(a1, a1 + AP, b2 ? sv : sv + AP, CBL, V.mat - H.da, V.mat - ST, 'Kẹp lợi'); if (i === e.length - 1 && !bR) S(b1 - AP, b1, b2 ? sv : sv + AP, CBL, V.mat - H.da, V.mat - ST, 'Kẹp lợi'); }   // đảo: kẹp lợi cả 4 mép
            // đầu dãy bo góc: đá đua 18 chạy theo cung (tâm cung ván cong), kẹp lợi 36 uốn theo
            for (const [bo, sg, ok] of [[bL, -1, i === 1], [bR, 1, i === e.length - 1]]) if (bo && ok) { const Rs = bo.w + K, cu = sg > 0 ? bo.x : bo.x + bo.w, cv = DL - K - bo.w, mo = mm(bo.x + bo.w / 2);
              poly(f, ringP(cu, cv, Math.max(0, Rs - K), Rs, sg), V.mat - H.da, V.mat - ST, 'stone', 'Kẹp lợi', mo);
              const k0 = cu + sg * (Rs - K), k1 = cu + sg * Rs; /* shortcut: kẹp lợi cung dày 18 (ngoài ván cong, trong mép đá đua 18); cần 20 thì phải đua đá 20 cả cung */ box(f, Math.min(k0, k1), Math.max(k0, k1), isl ? (b2 ? 0 : sv + AP) : 0, cv, V.mat - H.da, V.mat - ST, 'stone', 'Kẹp lợi', mo); }   // đảo: kẹp lợi đầu chạy tới mép sau (phía ghế)
          }
        } }
    });
    // hộp gỗ ống hút mùi xuyên nóc / đợt cố định của khoang: khoét lỗ đúng chân hộp (ho, 3D đã đùn lỗ) để tấm không chồng lên hộp
    for (const hb of out.filter(b => b.n === 'Hộp gỗ ống hút mùi')) {
      const bx = out.filter(b => /^Hộp gỗ ống/.test(b.n) && b.w === hb.w && String(b.m) === String(hb.m)), X = [Math.min(...bx.map(b => b.x[0])), Math.max(...bx.map(b => b.x[1]))], Z = [Math.min(...bx.map(b => b.z[0])), Math.max(...bx.map(b => b.z[1]))];
      if (hb !== bx[0]) continue;
      for (const p of out) if (p.w === hb.w && String(p.m) === String(hb.m) && /^(Nóc|Đợt cố định)$/.test(p.n) && p.y[0] < hb.y[1] && p.y[1] > hb.y[0] && p.x[0] < X[1] && p.x[1] > X[0] && p.z[0] < Z[1] && p.z[1] > Z[0]) (p.ho ||= []).push([[X[0], Z[0]], [X[1], Z[0]], [X[1], Z[1]], [X[0], Z[1]]]);
    }
    // lọt hồi: thùng tủ góc dài tới mặt cánh nên ván che / nẹp góc (nằm ở mặt cánh) lọt giữa hồi, đáy, giằng, nóc, đợt: cắt bớt phần chồng
    if ((st.opt || {}).lot) for (const q of out.filter(b => /^(Ván che góc|Nẹp góc)$/.test(b.n))) {
      for (const p of out) {
        if (p.k !== 'body' || p.w !== q.w || String(p.m) !== String(q.m) || !/^(Hồi|Đáy|Giằng trước|Nóc|Đợt cố định)$/.test(p.n)) continue;
        const o = ['x', 'y', 'z'].map(a => Math.min(p[a][1], q[a][1]) - Math.max(p[a][0], q[a][0])); if (o.some(v => v <= .5)) continue;
        const qt = ['x', 'y', 'z'].reduce((m, a) => q[a][1] - q[a][0] < q[m][1] - q[m][0] ? a : m, 'x'), ax = ['x', 'y', 'z'].filter(a => a !== qt).reduce((m, a) => p[a][1] - p[a][0] < p[m][1] - p[m][0] ? a : m);   // cắt theo cạnh mỏng của tấm kia (trừ chiều dày của chính ván che)
        if ((p[ax][0] + p[ax][1]) / 2 < (q[ax][0] + q[ax][1]) / 2) q[ax][0] = p[ax][1]; else q[ax][1] = p[ax][0];
      }
      const f = frame(st, q.w), uv = (x, z) => [(x - f.o[0]) * f.a[0] + (z - f.o[1]) * f.a[1], (x - f.o[0]) * f.d[0] + (z - f.o[1]) * f.d[1]], c = [uv(q.x[0], q.z[0]), uv(q.x[1], q.z[1])];
      q.u = [Math.min(c[0][0], c[1][0]), Math.max(c[0][0], c[1][0])]; q.v = [Math.min(c[0][1], c[1][1]), Math.max(c[0][1], c[1][1])];
    }
    // nẹp góc chữ V: nẹp tủ góc (Q, theo mặt cánh dãy này) + nẹp đầu dãy kia (P, bo) gặp nhau vát 45° ở ô góc S (đang thuộc ván che góc V) – cạnh ngoài liền mạch với vệt cánh
    for (const P of out.filter(b => b.n === 'Nẹp góc' && b.bo && !b.pl)) for (const Q of out.filter(b => b.n === 'Nẹp góc' && !b.bo && !b.pl && b.m && b.m[1] === P.m?.[1])) {
      const tq = Q.x[1] - Q.x[0] < Q.z[1] - Q.z[0] ? 'x' : 'z', tp = tq === 'x' ? 'z' : 'x';   // tq: trục mỏng của Q = trục dài của P
      if (P.w === Q.w || P.y[0] >= Q.y[1] || Q.y[0] >= P.y[1]) continue;
      const S = {[tp]: P[tp], [tq]: Q[tq]}, pS = Math.abs(P[tq][0] - S[tq][1]) < .5 ? 1 : Math.abs(P[tq][1] - S[tq][0]) < .5 ? 0 : -1, qS = Math.abs(Q[tp][0] - S[tp][1]) < .5 ? 1 : Math.abs(Q[tp][1] - S[tp][0]) < .5 ? 0 : -1;
      if (pS < 0 || qS < 0) continue;
      const V = out.find(b => b.n === 'Ván che góc' && String(b.m) === String(Q.m) && b[tq][0] <= S[tq][0] + .5 && b[tq][1] >= S[tq][1] - .5 && b[tp][0] <= S[tp][0] + .5 && b[tp][1] >= S[tp][1] - .5);
      if (!V) continue;
      if (Math.abs(V[tp][1] - S[tp][1]) < .5) V[tp][1] = S[tp][0]; else V[tp][0] = S[tp][1];   // ván che nhường ô góc
      P[tq] = [Math.min(P[tq][0], S[tq][0]), Math.max(P[tq][1], S[tq][1])]; Q[tp] = [Math.min(Q[tp][0], S[tp][0]), Math.max(Q[tp][1], S[tp][1])];
      const O = {[tp]: S[tp][qS], [tq]: S[tq][pS]};
      const poly = (b, drop) => [[b.x[0], b.z[0]], [b.x[1], b.z[0]], [b.x[1], b.z[1]], [b.x[0], b.z[1]]].map(c => Math.abs(c[0] - drop.x) < .5 && Math.abs(c[1] - drop.z) < .5 ? [O.x, O.z] : c);
      P.pl = poly(P, {[tp]: S[tp][qS], [tq]: S[tq][1 - pS]}); Q.pl = poly(Q, {[tp]: S[tp][1 - qS], [tq]: S[tq][pS]});
      for (const q of [P, Q, V]) { const f = frame(st, q.w), uv = (x, z) => [(x - f.o[0]) * f.a[0] + (z - f.o[1]) * f.a[1], (x - f.o[0]) * f.d[0] + (z - f.o[1]) * f.d[1]], c = [uv(q.x[0], q.z[0]), uv(q.x[1], q.z[1])];
        q.u = [Math.min(c[0][0], c[1][0]), Math.max(c[0][0], c[1][0])]; q.v = [Math.min(c[0][1], c[1][1]), Math.max(c[0][1], c[1][1])]; }
    }
    // nẹp chặn khe móc tràn sang 2 bên che mép hồi hở (hồi chung 2 tủ: mỗi bên tới giữa hồi), hồi khấu theo nẹp. Lọt hồi: nẹp nằm trong lòng, giữ nguyên
    if (!(st.opt || {}).lot) {
      const NP = out.filter(b => b.n === 'Nẹp chặn khe móc'), HO = out.filter(b => b.hoi), ov = (p, q) => p.y[0] < q.y[1] && q.y[0] < p.y[1];
      const side = (p, h) => p.w === h.w && ov(p, h) && h.v[1] >= p.v[1] - 1 ? Math.abs(h.u[1] - p.u[0]) < 1 ? -1 : Math.abs(h.u[0] - p.u[1]) < 1 ? 1 : 0 : 0;
      for (const p of NP) {
        const f = frame(st, p.w);
        for (const h of HO) { const sd = side(p, h); if (!sd) continue;
          const both = NP.some(q => q !== p && side(q, h) === -sd && Math.abs(q.y[0] - p.y[0]) < 1);
          if (sd < 0) p.u = [both ? (h.u[0] + h.u[1]) / 2 : h.u[0], p.u[1]]; else p.u = [p.u[0], both ? (h.u[0] + h.u[1]) / 2 : h.u[1]];
          notch(f, h, p.v[0], p.v[1], p.y[0], p.y[1]); }
        const [ax, az] = at(f, p.u[0], p.v[0]), [bx, bz] = at(f, p.u[1], p.v[1]); p.x = [Math.min(ax, bx), Math.max(ax, bx)]; p.z = [Math.min(az, bz), Math.max(az, bz)];
      }
      // nẹp tràn sang hồi tủ kề thì dừng ở giằng trước của tủ kề (cùng chỗ, không chồng)
      for (const p of NP) for (const g of out) if (g.n === 'Giằng trước' && g.w === p.w && ov(p, g) && p.v[0] < g.v[1] - .5 && p.v[1] > g.v[0] + .5 && p.u[0] < g.u[1] - .5 && p.u[1] > g.u[0] + .5) { const f = frame(st, p.w); if (g.u[0] > p.u[0]) p.u[1] = g.u[0]; else p.u[0] = g.u[1]; const [ax, az] = at(f, p.u[0], p.v[0]), [bx, bz] = at(f, p.u[1], p.v[1]); p.x = [Math.min(ax, bx), Math.max(ax, bx)]; p.z = [Math.min(az, bz), Math.max(az, bz)]; }
      // 2 nẹp kề nhau (hồi riêng 2 × 18) không chồng: nẹp bên trái dừng ở chỗ nẹp bên phải bắt đầu
      for (const p of NP) for (const q of NP) if (p !== q && p.w === q.w && Math.abs(p.y[0] - q.y[0]) < 1 && p.u[0] < q.u[0] && p.u[1] > q.u[0] + .5) { const f = frame(st, p.w); p.u[1] = q.u[0]; const [ax, az] = at(f, p.u[0], p.v[0]), [bx, bz] = at(f, p.u[1], p.v[1]); p.x = [Math.min(ax, bx), Math.max(ax, bx)]; p.z = [Math.min(az, bz), Math.max(az, bz)]; }
    }
    // chân ở góc: 2 thanh vuông góc gần nhau (≤ 150) chỉ gặp nhau – đầu gần góc của mỗi thanh cắt / nối tới mép ngoài thanh kia, không chạy vào tường
    // u / v (toạ độ dãy) tính lại từ x / z để mặt đứng, mặt cắt khớp mặt bằng + 3D
    const uv = b => { const f = frame(st, b.w), P = [[b.x[0], b.z[0]], [b.x[1], b.z[1]]].map(([x, z]) => [(x - f.o[0]) * f.a[0] + (z - f.o[1]) * f.a[1], (x - f.o[0]) * f.d[0] + (z - f.o[1]) * f.d[1]]);
      b.u = [Math.min(P[0][0], P[1][0]), Math.max(P[0][0], P[1][0])]; b.v = [Math.min(P[0][1], P[1][1]), Math.max(P[0][1], P[1][1])]; };
    const ch = out.filter(c => c.k === 'plinth' && c.n === 'Chân'), along = c => c.x[1] - c.x[0] > c.z[1] - c.z[0], near = (p, r) => p[1] > r[0] - 150 && p[0] < r[1] + 150;
    for (const p of ch.filter(along)) for (const q of ch.filter(c => !along(c)))
      if (near(q.x, p.x) && near(p.z, q.z)) {
        const m = r => (r[0] + r[1]) / 2;
        if (m(q.x) < m(p.x)) p.x = [q.x[0], p.x[1]]; else p.x = [p.x[0], q.x[1]];
        if (m(p.z) < m(q.z)) q.z = [p.z[1], q.z[1]]; else q.z = [q.z[0], p.z[0]];   // áp vào mặt thanh kia, không chồng
        uv(p); uv(q);
      }
    applyEd(st, out, box);
    return out;
  }
  // chỉnh tay từng tấm: khoá tấm = tên#thứ tự trong tủ (ek). Dời mép theo u (dọc tường) / v (sâu) / y (cao) rồi tính lại x, z; ẩn tấm; thêm tấm (u tính từ đầu tủ)
  // shortcut: khoá theo thứ tự tạo tấm – đổi kiểu tủ / phủ-lọt làm thứ tự đổi thì chỉnh tay có thể rơi sang tấm khác; cần ổn định hơn thì đặt mã riêng cho từng tấm trong model
  function applyEd(st, out, box) {
    const grp = {}, drop = new Set(), r0 = v => Math.round(v);
    for (const b of out) if (b.m) (grp[b.m.join('|') + '|' + b.n] ||= []).push(b);
    // mã tấm = tên#thứ tự theo VỊ TRÍ trong tủ (trái -> phải, dưới -> trên, sau -> trước): không đổi khi sửa code dựng tủ hay đổi kích thước tủ
    for (const g of Object.values(grp)) g.sort((p, q) => r0(p.u[0]) - r0(q.u[0]) || r0(p.y[0]) - r0(q.y[0]) || r0(p.v[0]) - r0(q.v[0])).forEach((b, i) => { b.ek = b.n + '#' + i; });
    for (const b of out) { if (!b.m) continue; const it = st.walls[b.m[0]]?.[b.m[1]]?.[b.m[2]];
      const e = it?.ed?.[b.ek]; if (!e || b.pl || b.fp || b.fh || it.ed._s && it.ed._s !== edSig(st, it)) continue;
      if (e.x) { drop.add(b); continue; }
      for (const a of ['u', 'v', 'y']) if (e[a]) b[a] = [b[a][0] - e[a][0], b[a][1] + e[a][1]];   // dương = kéo dài ra (mép đầu lùi về, mép cuối tiến ra)
      if (['u', 'v', 'y'].some(a => !(b[a][1] - b[a][0] > 0))) { drop.add(b); continue; }
      const f = frame(st, b.w), p = at(f, b.u[0], b.v[0]), q = at(f, b.u[1], b.v[1]); b.x = [Math.min(p[0], q[0]), Math.max(p[0], q[0])]; b.z = [Math.min(p[1], q[1]), Math.max(p[1], q[1])]; delete b.ct; b.ed = 1; }
    for (let i = out.length - 1; i >= 0; i--) if (drop.has(out[i])) out.splice(i, 1);
    act(st).forEach(wi => ['lo', 'up'].forEach(r => spans(st.walls[wi][r]).forEach(s => { const it = st.walls[wi][r][s.i];
      for (const [k, e] of Object.entries(it?.ed || {})) if (k[0] === '+' && e && typeof e === 'object') { const n0 = out.length; box(frame(st, wi), s.x + e.u[0], s.x + e.u[1], e.v[0], e.v[1], e.y[0], e.y[1], e.k, e.n, [wi, r, s.i]); if (out.length > n0) Object.assign(out.at(-1), {ek: k, ed: 1, w: wi}); } })));
  }

  // chiếu khối 3D lên mặt đứng (u dọc tường, cao): khối xa vẽ trước, khối bị 1 khối gần hơn che kín thì bỏ. bare: bỏ cánh / tay nắm / khe.
  // Tay nắm nhỏ -> núm tròn, dài -> thanh; kí hiệu cánh (nét đứt) lấy từ M.syms: mở – từ 2 góc phía tay nắm về giữa cạnh bản lề, kéo – chéo, nâng – từ 2 góc dưới lên giữa cạnh trên
  // tấm gỗ lộ mặt ngoài, theo vật liệu cánh (mặt đứng gọn vẫn vẽ): ván che + nẹp góc, nẹp chèn, đáy / hộp gỗ hút mùi, đợt ngang
  let SHOW_HL = true;   // nút "Bản lề": vẽ / ẩn bản lề (2D + 3D), thống kê vẫn đếm
  const FACE = /^(Ván che góc|Nẹp góc|Nẹp chèn|Đợt ngang)$/, FACEC = /^(Nẹp góc|Nẹp chèn|Đợt ngang)$/;   // FACEC: tô màu cánh (ván che góc màu thùng)
  const PCLS = b => (Math.abs(b.u[1] - b.u[0]) > b.y[1] - b.y[0] ? 'kb-gh ' : '') + PCLS0(b);
  const PCLS0 = b => b.pvc ? 'kb-pvc' : b.bo ? 'kb-door' + (b.m ? ' kb-r-' + b.m[1] : '') : FACEC.test(b.n) ? 'kb-door' + (b.m ? ' kb-r-' + b.m[1] : '') : b.glass ? 'kb-gl' : b.k === 'front' ? (/lõi pano/.test(b.n) ? 'kb-door kb-pano' : 'kb-door') + (b.m ? ' kb-r-' + b.m[1] : '') : /^(Chân|Nẹp chặn khe móc)$/.test(b.n) ? 'kb-plinth' + (b.m ? ' kb-r-' + b.m[1] : '') : b.n === 'Khe móc' ? 'kb-khe' : b.n === 'Ván che góc' ? 'kb-blind' : b.n === 'Chân tăng' ? 'kb-acc kb-leg' : ({body: 'kb-panel', acc: 'kb-acc', app: 'kb-app', stone: 'kb-top', plinth: 'kb-plinth', cap: 'kb-cap', splash: 'kb-splash', led: 'kb-led'}[b.k] || 'kb-panel') + (b.k === 'body' && b.m ? ' kb-r-' + b.m[1] : '');
  function proj(M, pick, Y, bare) {
    const box = b => [Math.min(...b.u), b.y[0], Math.max(...b.u), b.y[1]], keep = [], cover = [];
    for (const b of M.filter(b => pick(b) && b.k !== 'wall' && b.n !== 'Bản lề' && !(bare && (b.k === 'front' || b.bo && /^(Lợi gỗ|Nẹp góc)$/.test(b.n) || /^Tay nắm|^Khe móc$/.test(b.n)))).sort((p, q) => q.v[1] - p.v[1])) {
      const r = box(b);
      if (!b.cr && cover.some(q => q[0] <= r[0] + .5 && q[1] <= r[1] + .5 && q[2] >= r[2] - .5 && q[3] >= r[3] - .5)) continue;
      keep.push(b); if (b.k !== 'acc' && !/^Tay nắm/.test(b.n)) cover.push(r);
    }
    const o = keep.reverse().map(b => { const [a, y0, c, y1] = box(b), ym = (y0 + y1) / 2;
      if (/^Tay nắm/.test(b.n)) { const xm = (a + c) / 2; if (b.hk === 'cup') return '<rect x="' + n(a) + '" y="' + n(Y(y1)) + '" width="' + n(c - a) + '" height="' + n(y1 - y0) + '" rx="' + n((y1 - y0) / 2) + '" class="kb-knob kb-cup"/>'; return b.hk === 'knob' ? (b.rd ? '<circle cx="' + n(xm) + '" cy="' + n(Y(ym)) + '" r="' + n((c - a) / 2) + '" class="kb-knob"/>' : '<rect x="' + n(a) + '" y="' + n(Y(y1)) + '" width="' + n(c - a) + '" height="' + n(y1 - y0) + '" class="kb-knob"/>') : y1 - y0 > c - a ? '<line x1="' + n(xm) + '" y1="' + n(Y(y0)) + '" x2="' + n(xm) + '" y2="' + n(Y(y1)) + '" class="kb-handle"/>' : '<line x1="' + n(a) + '" y1="' + n(Y(ym)) + '" x2="' + n(c) + '" y2="' + n(Y(ym)) + '" class="kb-handle"/>'; }
      if (b.fh) { const h = b.fh, R = (x0, x1, t, u) => 'M' + n(x0) + ' ' + n(Y(u)) + 'L' + n(x1) + ' ' + n(Y(u)) + 'L' + n(x1) + ' ' + n(Y(t)) + 'L' + n(x0) + ' ' + n(Y(t)) + 'Z'; return '<path fill-rule="evenodd" d="' + R(a, c, y1, y0) + R(h.u[0], h.u[1], h.y[1], h.y[0]) + '" class="' + PCLS(b) + '"/>'; }   // pano phẳng: viền ngoài + lòng lõm, không đường mối
      if (b.fp) return '<path d="M' + b.fp.u.map(p => n(p[0]) + ' ' + n(Y(p[1]))).join('L') + 'Z" class="' + PCLS(b) + '"/>';   // mảnh khung đa giác (ghép chéo 45°: hình thang) vẽ từ chính đa giác của khối
      return '<rect x="' + n(a) + '" y="' + n(Y(y1)) + '" width="' + n(c - a) + '" height="' + n(y1 - y0) + '" class="' + PCLS(b) + '"/>'; });
    if (SHOW_HL) for (const b of M.filter(b => pick(b) && b.n === 'Bản lề')) o.push('<circle cx="' + n((b.u[0] + b.u[1]) / 2) + '" cy="' + n(Y((b.y[0] + b.y[1]) / 2)) + '" r="17.5" class="kb-hinge" data-hl="' + b.hl + '"/>');
    if (!bare) for (const s of (M.syms || []).filter(pick)) {
      const [a, c] = s.u, [y0, y1] = s.y, P = pts => '<path class="kb-sym" d="' + pts.map(([k, x, y]) => k + n(x) + ' ' + n(Y(y))).join('') + '"/>';
      if (s.kind === 'swing') { const h = s.side === 'l' ? a : c, g = s.side === 'l' ? c : a; o.push(P([['M', h, y0], ['L', g, (y0 + y1) / 2], ['L', h, y1]])); }
      else if (s.kind === 'pull') o.push(P([['M', a, y0], ['L', c, y1], ['M', a, y1], ['L', c, y0]]));
      else o.push(P([['M', a, y0], ['L', (a + c) / 2, y1], ['L', c, y0]]));
    }
    return o.join('');
  }
  // mặt cắt đứng trích từ 3D: cắt dãy wi tại u = uc, vẽ (sâu v -> x = x0 + k·v, cao). Tấm bị cắt tô theo loại; tấm còn lại của tủ bị cắt vẽ nét thấy.
  // Mặt cắt 1-1 và mặt cắt nhỏ ở góc mặt đứng cùng dùng hàm này nên luôn khớp nhau và khớp 3D.
  const CCLS = b => b.k === 'wall' ? 'kb-wallp' : b.k === 'stone' ? 'kb-stone' : b.k === 'app' ? 'kb-app' : b.k === 'acc' ? 'kb-acc' : b.k === 'splash' ? 'kb-splash' : 'kb-cut';
  // vật liệu cho mặt cắt (khi Hiện vật liệu): cùng khoá map như mặt đứng, tấm đứng xoay vân; matDefs có luật tô + tối hơn 1 tông cho mặt bị cắt
  const mvc = (b, tall) => {
    const rw = b.m && b.m[1] === 'up' ? 'u' : 'l', pl = b.k === 'plinth' && /^(Chân|Nẹp chặn khe móc)$/.test(b.n) || !!b.bo;
    const key = b.pvc ? '' : b.k === 'stone' && b.n === 'Đá' ? 'st' : b.k === 'splash' ? 'bs' : b.m && (b.k === 'front' || pl || FACEC.test(b.n)) ? rw + 'f' : b.m && b.k === 'body' ? rw + 'b' : '';
    return key ? ' kb-mv-' + key + (tall && key !== 'st' && key !== 'bs' ? '-v' : '-h') : '';
  };
  function slice(M, wi, uc, x0, k, Y, wall) {
    const cut = M.filter(b => b.w === wi && (wall || b.k !== 'wall') && b.u[0] < uc && uc < b.u[1]), ms = new Set(cut.filter(b => b.m).map(b => b.m.join()));
    const R = (b, cls) => { const a = x0 + k * b.v[0], c = x0 + k * b.v[1];
      const cy = (b.cf || []).filter(q => q.a === 'y');
      if (cy.length) { const sb = cy.some(q => !q.end) ? b.cf[0].s : 0, stp = cy.some(q => q.end) ? b.cf[0].s : 0; return '<path class="' + cls + '" d="M' + n(c) + ' ' + n(Y(b.y[0])) + 'L' + n(c) + ' ' + n(Y(b.y[1])) + 'L' + n(a) + ' ' + n(Y(b.y[1] - stp)) + 'L' + n(a) + ' ' + n(Y(b.y[0] + sb)) + 'Z"/>'; }
      return '<rect x="' + n(Math.min(a, c)) + '" y="' + n(Y(b.y[1])) + '" width="' + n(Math.abs(c - a)) + '" height="' + n(b.y[1] - b.y[0]) + '" class="' + cls + (cls === 'kb-sv' ? '' : mvc(b, b.y[1] - b.y[0] > Math.abs(c - a))) + '"/>'; };
    const mit = cut.filter(b => b.n === 'Kẹp lợi' && !b.pl).map(b => { const d = cut.find(q => q.n === 'Đá' && q.m && b.m && q.m.join() === b.m.join()); if (!d) return ''; const o = Math.abs(b.v[1] - d.v[1]) < 1 ? b.v[1] : Math.abs(b.v[0] - d.v[0]) < 1 ? b.v[0] : null; if (o === null) return ''; const i = o === b.v[1] ? b.v[0] : b.v[1];   // ghép mòi: đường chéo 45° từ mép ngoài tấm mặt tới mép trong tấm dựng
      return '<line x1="' + n(x0 + k * o) + '" y1="' + n(Y(b.y[1] + 20)) + '" x2="' + n(x0 + k * i) + '" y2="' + n(Y(b.y[1])) + '" class="kb-mitre"/>'; }).join('');
    return M.filter(b => b.w === wi && b.m && ms.has(b.m.join()) && !cut.includes(b) && b.k !== 'front' && !/^Tay nắm/.test(b.n)).map(b => R(b, 'kb-sv')).join('') + cut.map(b => R(b, CCLS(b))).join('') + mit;
  }
  // mặt bằng cắt ngang trích từ 3D tại cao y = cut: tấm bị cắt tô, tấm thấp hơn (từ lo trở lên) nét thấy; toạ độ mặt bằng = (x, z) mô hình
  function hslice(M, cut, lo, keep) {
    const R = (b, cls) => { const c = cls + (/^kb-sv/.test(cls) ? '' : mvc(b, false)); return b.pl ? '<path d="M' + b.pl.map(p => n(p[0]) + ' ' + n(p[1])).join('L') + 'Z" class="' + c + '"/>' : '<rect x="' + n(b.x[0]) + '" y="' + n(b.z[0]) + '" width="' + n(b.x[1] - b.x[0]) + '" height="' + n(b.z[1] - b.z[0]) + '" class="' + c + '"/>'; };
    const L = M.filter(keep), seen = L.filter(b => b.k !== 'wall' && b.k !== 'stone' && b.y[1] < cut && b.y[0] >= lo).sort((p, q) => p.y[1] - q.y[1]);
    return seen.map(b => R(b, b.k === 'plinth' || b.n === 'Chân tăng' ? 'kb-sv kb-leg' : 'kb-sv')).join('')   /* chân, chân tăng thấy dưới mặt cắt: lớp MO 50% */ + L.filter(b => b.y[0] < cut && cut < b.y[1]).map(b => R(b, /ngăn kéo/.test(b.n) ? 'kb-panel' : CCLS(b))).join('');   // ngăn kéo: nét đồ nội thất, không tô cắt
  }
  // mặt đứng bỏ cánh: chiếu thẳng mô hình 3D lên mặt tường (u, cao), ẩn cánh / tay nắm / khe – ruột tủ (hồi, đợt, phụ kiện, thiết bị) đúng như 3D.
  // Vẽ từ sâu ra nông (v lớn đè lên v nhỏ) như nhìn từ trong phòng.
  function bareElev(st, wi, M, sel) {
    const C = st.ceil, W = st.walls[wi].len, Y = y => C - y, o = [];
    if (wi < 3) o.push('<rect x="0" y="0" width="' + W + '" height="' + C + '" class="kb-wall"/>');
    o.push(proj(M, b => b.w === wi, Y, true));
    // ô chọn trong suốt phủ từng tủ (như mặt đứng thường): bấm / kéo / chuột phải chọn được khối
    for (const r of ['lo', 'up']) spans(st.walls[wi][r]).forEach(s => {
      const t = TYPES[s.t], up = r === 'up';
      if (s.p || t.g === 'gap') return;
      const [y0, y1] = t.g === 'tall' ? [t.f === 'fridge' ? 0 : H.chan, lv(st).top] : up ? [lv(st).upB, lv(st).top] : [H.chan, lv(st).mat - H.da];
      o.push('<g class="kb-m kb-g-' + t.g + (selOf(sel, wi, r, s.i) ? ' is-sel' : '') + '" data-m data-wall="' + wi + '" data-row="' + r + '" data-i="' + s.i + '"><title>' + t.name + ' ' + s.w + '</title><rect x="' + n(s.x) + '" y="' + n(Y(y1)) + '" width="' + n(s.w) + '" height="' + n(y1 - y0) + '" class="kb-box kb-hitbox"/></g>');
    });
    for (const [nb, at, k, end] of [[nbS(st, wi), 0, 1, 1], [nbE(st, wi), W, -1, 0]]) if (nb >= 0) o.push('<g class="kb-secg">' + slice(M, nb, end ? st.walls[nb].len - DLo(st) - 60 : DLo(st) + 60, at, k, Y) + '</g>');
    o.push('<text x="' + n(W / 2) + '" y="' + n(Y(-250)) + '" class="kb-dim kb-ttl" style="font-size:90px">MẶT ĐỨNG ' + WN(wi).toUpperCase() + ' – BỎ CÁNH (từ 3D)</text>', '<line x1="-100" y1="' + C + '" x2="' + (W + 100) + '" y2="' + C + '" class="kb-floor"/>');
    return o.join('');
  }

  // hiện vật liệu trên mặt đứng: vl = {lf|lb|uf|ub: {u: URL ảnh map | h: mã màu}}. Map thật 2440 × 1220 nằm ngang;
  // tấm đứng (cao > rộng) xoay vân 90° theo chiều dài tấm như 3D. Cánh: kb-door, thùng: kb-panel; hàng theo kb-r-lo / kb-r-up
  function matDefs(vl) {
    const E = Object.entries(vl || {}).filter(([, f]) => f && (f.u || f.h));
    if (!E.length) return '';
    const q = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    return '<defs>' + E.map(([k, f]) => ['h', 'v', 'hd', 'vd'].map(o => '<pattern id="kbm-' + k + '-' + o + '" patternUnits="userSpaceOnUse" width="2440" height="1220"' + (o[0] === 'v' ? ' patternTransform="rotate(90)"' : '') + '>' +
      (f.u ? '<image href="' + q(f.u) + '" width="2440" height="1220" preserveAspectRatio="none"/>' : '<rect width="2440" height="1220" fill="' + q(f.h) + '"/>') + (o[1] ? '<rect width="2440" height="1220" fill="#000" opacity=".2"/>' : '') + '</pattern>').join('')).join('') + '</defs><style>' +
      E.map(([k]) => ['h', 'v'].map(o => '.kb-secd .kb-mv-' + k + '-' + o + ',.kb-secg .kb-mv-' + k + '-' + o + '{fill:url(#kbm-' + k + '-' + o + 'd)}').join('')).join('') +
      E.map(([k]) => k === 'st' || k === 'bs' ? '[data-layer^=elev] .' + (k === 'st' ? 'kb-top' : 'kb-splash') + '{fill:url(#kbm-' + k + '-h)}' : ['h', 'v'].map(o => (k[1] === 'f' ? ['kb-door', 'kb-plinth'] : ['kb-panel']).map(c => '[data-layer^=elev] .' + c + '.kb-r-' + (k[0] === 'u' ? 'up' : 'lo') + (o === 'h' ? '.kb-gh' : ':not(.kb-gh)')).join(',') + '{fill:url(#kbm-' + k + '-' + o + ')}').join('')).join('') + '</style>';
  }
  // bản vẽ thống kê đá / ốp (từ khối 3D), gióng thẳng với các bản vẽ phía trên: dải ốp từng tường dưới đúng mặt đứng của nó (ex),
  // mặt đá trải theo mặt bằng (toạ độ x của mặt bằng = mặt đứng tường 1). Chỉ có dim thật (dài / rộng từng tấm, lỗ khoét, mạch ghép, ốp), không đoạn văn mô tả;
  // dim ngắn (vị trí lỗ khoét) hàng trong, dim dài (từng tấm, cả dãy) hàng ngoài. Bảng thống kê (cùng nội dung 📊 Thống kê) nằm bên phải bản vẽ đá, ngay trong hình
  function qtyBody(st, M, ex, X0, top) {
    const A = act(st), V = lv(st), Q = qty(st, M), S = stats(st, M), o = [], R = (x, y, w, h, c) => '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" class="' + c + '"/>', T = (x, y, s, c = 'kb-t', fs) => '<text x="' + n(x) + '" y="' + n(y) + '" class="' + c + '"' + (fs ? ' style="font-size:' + fs + 'px"' : '') + '>' + s + '</text>';
    let y = top, xr = X0;
    const yTab = top + 250;   // bảng thống kê cao ngang dải ốp, bên phải cả ốp lẫn bản vẽ đá
    const xl = Math.min(...[...Object.values(ex), ...M.filter(b => b.n === 'Đá').map(b => b.x[0])].filter(Number.isFinite));   // tiêu đề bám mép trái hình, không trôi ra xa
    o.push(T(Number.isFinite(xl) ? xl : X0, y, 'BẢNG THỐNG KÊ ĐÁ – ỐP TƯỜNG (từ 3D, gióng theo mặt đứng / mặt bằng)', 'kb-dim kb-ttl kb-qs', 90)); y += 250;
    const BH = V.upB - V.mat, F1 = 50, F2 = 58;
    if (st.bs?.k) {   // ốp tường: tấm / viên từng tường, dim dài dưới, cao bên trái
      for (const q of Q.bs) { const sp = M.filter(b => b.w === q.wi && b.k === 'splash'), e = ex[q.wi]; if (!sp.length) continue;
        o.push(...sp.map(b => R(e + b.u[0], y + V.upB - b.y[1], b.u[1] - b.u[0], b.y[1] - b.y[0], 'kb-splash kb-qclad')));
        const tile = st.bs.k === 2, bot = y + BH, runs = bsRuns(st, q.wi);
        for (const r of runs) { const E = [r[0], ...bsJoints(st, q.wi, r), r[1]];
          if (tile) { o.push(dim(e + r[0], bot, e + r[0] + st.bs.tw, bot, 'h', bot + 120, F1)); if (r[1] - r[0] > st.bs.tw + 5) o.push(dim(e + r[0], bot, e + r[1], bot, 'h', bot + 240, F2)); }
          else { o.push(chainH(E.map(v => e + v), bot, bot + 120, F2)); if (E.length > 2) o.push(dim(e + r[0], bot, e + r[1], bot, 'h', bot + 240, F2)); } }
        const l0 = e + runs[0][0];
        if (tile) o.push(dim(l0, y + BH - st.bs.th, l0, y + BH, 'v', l0 - 120, F1));
        o.push(dim(l0, y, l0, y + BH, 'v', l0 - (tile ? 240 : 120), F2));
        o.push(T(e + st.walls[q.wi].len / 2, bot + 380, 'Ốp ' + BSK[st.bs.k].toLowerCase() + ' ' + WN(q.wi), 'kb-dim kb-qs kb-qm', 62)); xr = Math.max(xr, e + st.walls[q.wi].len); }
      y += BH + 500;
    }
    const da = M.filter(b => b.n === 'Đá'), z0 = Math.min(...da.map(b => b.z[0])), yTop = y + 450;   // 450: chỗ cho 3 hàng dim (bước 120) phía sau dãy tường 1
    y = yTop;
    const stoneD = b => b.pl ? '<path d="M' + b.pl.map(p => n(p[0]) + ' ' + n(y + p[1] - z0)).join('L') + 'Z" class="kb-qstone"/>' : R(b.x[0], y + b.z[0] - z0, b.x[1] - b.x[0], b.z[1] - b.z[0], 'kb-qstone');
    o.push(...da.map(stoneD), ...da.flatMap(b => (b.ho || []).map(h => '<path d="M' + h.map(p => n(p[0]) + ' ' + n(y + p[1] - z0)).join('L') + 'Z" class="kb-hole"/>')));   // lỗ khoét chậu / bếp
    // tay kéo mạch (kéo được ngay trên bản vẽ thống kê: cùng toạ độ mặt bằng, dời theo y)
    for (const c of Q.ct) { const f = frame(st, c.wi), Q2 = (u, v) => [f.o[0] + u * f.a[0] + v * f.d[0], f.o[1] + u * f.a[1] + v * f.d[1]], P2 = (u, v, k) => Q2(u, v)[k]; let ji = 0, hh = '';
      for (const r of ctRuns(st, c.wi)) for (const j of ctJoints(st, c.wi, r)) { const v1 = c.wi === 3 && !back2(st) ? -300 : 0, L = '<line x1="' + n(P2(j, v1, 0)) + '" y1="' + n(P2(j, v1, 1)) + '" x2="' + n(P2(j, DLo(st), 0)) + '" y2="' + n(P2(j, DLo(st), 1)) + '" class="';
        hh += '<g class="kb-bsjh kb-bsjp" data-jk="ct" data-jw="' + c.wi + '" data-ji="' + ji++ + '" data-ax="' + f.a[0] + ',' + f.a[1] + '" style="cursor:' + (f.a[0] ? 'ew-resize' : 'ns-resize') + '"><title>Mạch mặt đá ' + j + ' – kéo để chỉnh</title>' + L + 'kb-bsj-hit"/>' + L + 'kb-bsj-l kb-ctj"/></g>'; }
      if (hh) o.push('<g data-jl="plan" transform="translate(0 ' + n(y - z0) + ')">' + hh + '</g>'); }
    // dim từng dãy đá theo khung tường: u dọc tường, v từ lưng ra mép trước; hàng ngoài nằm phía sau lưng tủ (v âm)
    const Pt = (f, u, v) => { const [x, z] = at(f, u, v); return [x, y + z - z0]; };
    const horiz = f => Math.abs(f.a[0]) > .5;
    const dU = (f, u0, e0, u1, e1, vA, fs) => { const p = Pt(f, u0, e0), q = Pt(f, u1, e1), r = Pt(f, u0, vA); return horiz(f) ? dim(p[0], p[1], q[0], q[1], 'h', r[1], fs) : dim(p[0], p[1], q[0], q[1], 'v', r[0], fs); };   // đo theo u, ngoài ở v = vA
    const dV = (f, v0, v1, u, fs) => { const p = Pt(f, u, v0), q = Pt(f, u, v1); return horiz(f) ? dim(p[0], p[1], q[0], q[1], 'v', p[0], fs) : dim(p[0], p[1], q[0], q[1], 'h', p[1], fs); };   // đo theo v, đặt ngay tại u
    for (const c of Q.ct) { const f = frame(st, c.wi), sl = da.filter(b => b.w === c.wi).sort((p, q) => p.u[0] - q.u[0]); if (!sl.length) continue;
      const runs = []; for (const b of sl) { const l = runs.at(-1); if (l && b.u[0] - l.at(-1).u[1] <= 3) l.push(b); else runs.push([b]); }
      let depthShown = false;
      for (const run of runs) { const vmin = Math.min(...run.map(b => b.v[0])), vA = [vmin - 120, vmin - 240, vmin - 360];
        const ed = run.map((b, k) => [b.u[0] - (k ? .5 : 0), b.u[1] + (k < run.length - 1 ? .5 : 0)]);   // mạch hở 1: lấy giữa mạch để tấm đúng số tròn
        run.forEach((b, k) => { const [L0, L1] = ed[k], hs = (b.ho || []).filter(h => h.uv).sort((p, q) => p.uv[0] - q.uv[0]), v0 = b.v[0];
          // hàng trong: vị trí + rộng lỗ khoét (dim ngắn); hàng ngoài: dài cả tấm; lỗ khoét thêm dim sâu qua tâm lỗ (sau – lỗ – trước)
          let cu = L0, cv = v0; for (const h of hs) { const [a0, a1, b0] = h.uv; o.push(dU(f, cu, cv, a0, b0, vA[0], F1), dU(f, a0, b0, a1, b0, vA[0], F1)); cu = a1; cv = b0; }
          if (hs.length) o.push(dU(f, cu, cv, L1, v0, vA[0], F1));
          o.push(dU(f, L0, v0, L1, v0, vA[1], F2));
          for (const h of hs) { const [a0, a1, b0, b1] = h.uv; o.push(dV(f, v0, b0, (a0 + a1) / 2, F1), dV(f, b0, b1, (a0 + a1) / 2, F1), dV(f, b1, b.v[1], (a0 + a1) / 2, F1)); }
          // chiều sâu tổng: 1 lần mỗi dãy, đặt giữa khoảng trống rộng nhất của tấm (tránh lỗ khoét)
          if (!depthShown) { const G = [L0, ...hs.flatMap(h => [h.uv[0], h.uv[1]]), L1], gp = []; for (let i = 0; i + 1 < G.length; i += 2) gp.push([G[i], G[i + 1]]); const g = gp.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0];
            o.push(dV(f, v0, b.v[1], (g[0] + g[1]) / 2, F2)); depthShown = true; } });
        if (run.length > 1) o.push(dU(f, ed[0][0], vmin, ed.at(-1)[1], vmin, vA[2], F2)); } }
    let yb = y + Math.max(...da.map(b => b.z[1])) - z0 + (st.island ? 700 : 200);
    // bảng thống kê bên phải bản vẽ đá, ngay trong hình (in cùng tờ)
    let xT = Math.max(xr, ...da.map(b => b.x[1])) + 800; const RH = 128;
    for (const tb of qTables(st, M, S)) {   // các bảng xếp ngang; nút copy Excel trên đầu mỗi bảng (không in, không xuất CAD)
      tb.w = tb.h.map((_, j) => 100 + 31 * Math.max(...[tb.h, ...tb.r].map(r => String((r.c || r)[j] ?? '').length)));   // cột vừa chữ (cỡ 56 ≈ 31/kí tự), không kéo dài
      { const need = Math.max(600, 80 + 38 * tb.t.length) - tb.w.reduce((a, b) => a + b, 0); if (need > 0) tb.w[tb.w.length - 1] += need; }
      const W = tb.w.reduce((a, b) => a + b, 0), TH = RH * (tb.r.length + 2), xs = tb.w.map((_, j) => xT + tb.w.slice(0, j).reduce((a, b) => a + b, 0));
      o.push(R(xT, yTab, W, TH, 'kb-qtb'), R(xT, yTab, W, RH, 'kb-qth'), T(xT + 40, yTab + RH / 2, tb.t, 'kb-dim kb-qs kb-qb', 62),
        '<g class="kb-qcopy" data-qcopy="' + tb.id + '"><rect x="' + n(xT + W - 520) + '" y="' + n(yTab - 150) + '" width="520" height="120" rx="24"/><text x="' + n(xT + W - 260) + '" y="' + n(yTab - 90) + '">⧉ Copy Excel</text></g>');
      [tb.h, ...tb.r].forEach((r, i) => { const yy = yTab + RH * (i + 1), c = r.c || r; if (r.red) o.push(R(xT, yy, W, RH, 'kb-qred'));
        o.push('<line x1="' + n(xT) + '" y1="' + n(yy) + '" x2="' + n(xT + W) + '" y2="' + n(yy) + '" class="kb-qln"/>');
        c.forEach((v, j) => { const e = j && j === c.length - 1 && tb.id === 'da'; if (v !== '') o.push(T(e ? xs[j] + tb.w[j] - 40 : xs[j] + 40, yy + RH / 2, v, 'kb-dim kb-qs' + (e ? ' kb-qe' : '') + (!i || r.b ? ' kb-qb' : '') + (r.red && v === 'CHƯA CÓ' ? ' kb-qredt' : ''), 56)); });
        if (r.pk) o.push('<rect x="' + n(xs.at(-1)) + '" y="' + n(yy) + '" width="' + n(tb.w.at(-1)) + '" height="' + RH + '" class="kb-qhit" data-pk="' + r.pk.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '"><title>Bấm để ghi mã</title></rect>');
        if (r.eq) o.push('<rect x="' + n(xT) + '" y="' + n(yy) + '" width="' + n(W) + '" height="' + RH + '" class="kb-qhit" data-act="eqdlg"><title>Bấm để nhập thông tin thiết bị</title></rect>'); });
      xs.slice(1).forEach(x => o.push('<line x1="' + n(x) + '" y1="' + n(yTab + RH) + '" x2="' + n(x) + '" y2="' + n(yTab + TH) + '" class="kb-qln"/>'));
      yb = Math.max(yb, yTab + TH + 200); xr = xT + W; xT += W + 300; }
    return {svg: o.join(''), h: yb - top, xr};
  }
  function drawSvg(st, sel, det, vl) {
    const A = act(st), E = EL(st), fl = st.ceil - E, W = st.walls.map(w => w.len), pb = planBox(st);
    // mặt đứng trải ra 1 dải: L/U tường 2 bên trái, U tường 3 bên phải tường 1 (gặp nhau ở góc); song song / đảo đặt tiếp bên phải
    const ex = {0: 0};
    if (st.shape === 'L' || st.shape === 'U') ex[1] = -W[1] - GW;
    if (st.shape === 'U') ex[2] = W[0] + GW;
    let r = st.shape === 'U' ? W[0] + GW + W[2] : W[0];
    if (st.shape === 'II') { ex[1] = r + 1300; r = ex[1] + W[1]; }
    if (st.island) { ex[3] = r + 1300; r = ex[3] + W[3]; if (A.includes(4)) { ex[4] = r + 1300; r = ex[4] + W[4]; } }
    // mặt cắt 1-1 (tủ dưới + tủ trên) đặt cuối dải mặt đứng
    const sx = r + 1700;
    let x0 = Math.min(pb[0], ...A.map(wi => ex[wi])) - 800, x1 = Math.max(pb[2], ...A.map(wi => ex[wi] + W[wi]), det ? sx + DLo(st) + 700 : 0) + 800, y1 = pb[3] + 300;
    const M = model(st), BE = det ? st.ceil + 1150 : 0, y0 = -E - BE - 650, PW = pb[2] - pb[0];   // BE: mặt đứng bỏ cánh đặt ngay trên mặt đứng thường
    // mặt bằng cắt tủ dưới bên trái, mặt bằng cắt tủ trên bên phải, ngang hàng mặt bằng chính
    let secs = '';
    if (det) {
      // sát mặt bằng chính, ngoài vùng đường gióng ngang (chữ L / U), 2 bên cách đều
      const lObs = st.shape === 'L' || st.shape === 'U' ? Math.min(pb[0], -W[1] - GW) : pb[0], rObs = st.shape === 'U' ? Math.max(pb[2], W[0] + GW + W[2]) : pb[2];
      const G = Math.max(pb[0] - lObs, rObs - pb[2]) + 300, gl = pb[0] - G - pb[2], gu = pb[2] + G - pb[0];
      secs = '<g class="kb-secd kb-cutp" transform="translate(' + n(gl) + ' 0)">' + cutPlan(st, true, M) + '</g>' +
        '<g class="kb-secd kb-cutp" transform="translate(' + n(gu) + ' 0)">' + cutPlan(st, false, M) + '</g>';
      x0 = Math.min(x0, pb[0] - G - PW - 200); x1 = Math.max(x1, pb[2] + G + PW + 200); y1 += 400;
    }
    let qs = '';
    if (det) { const qy = y1 + 300, QB = qtyBody(st, M, ex, x0 + 800, qy); qs = '<g data-layer="qty" class="kb-qd">' + QB.svg + '</g>'; y1 = qy + QB.h + 300; x1 = Math.max(x1, QB.xr + 300); }
    // đường gióng từ mép tủ dưới trên mặt bằng lên mặt đứng; tường 2 / tường 3 bẻ vuông góc qua đường chéo 45° ở góc
    const edges = wi => [...new Set(spans(st.walls[wi].lo).flatMap(s => [s.x, s.x + s.w]))];
    const side = st.shape === 'L' || st.shape === 'U';
    const gio = !det ? [] : edges(0).map(a => 'M' + n(a) + ' ' + -TW + 'V' + fl)
      .concat(side ? ['M' + (-TW - GW) + ' ' + TW + 'L' + (-W[1] - GW) + ' ' + W[1]].concat(edges(1).map(a => 'M' + -TW + ' ' + n(W[1] - a) + 'H' + n(a - W[1] - GW) + 'V' + fl)) : [])
      .concat(st.shape === 'U' ? ['M' + (W[0] + GW + TW) + ' ' + TW + 'L' + (W[0] + GW + W[2]) + ' ' + W[2]].concat(edges(2).map(a => 'M' + (W[0] + TW) + ' ' + n(a) + 'H' + n(W[0] + GW + a) + 'V' + fl)) : []);
    // tường cắt giữa 2 mặt đứng gặp nhau ở góc: khỏi hiểu nhầm là 1 hệ tủ liền
    const walls = (side ? [-GW / 2] : []).concat(st.shape === 'U' ? [W[0] + GW / 2] : []).map(c => '<rect x="' + n(c - TW / 2) + '" y="' + n(-E - 150) + '" width="' + TW + '" height="' + n(st.ceil + 300) + '" class="kb-wallp"/>').join('');
    return '<svg viewBox="' + n(x0) + ' ' + n(y0) + ' ' + n(x1 - x0) + ' ' + n(y1 - y0) + '" role="img" aria-label="Mặt bằng, mặt đứng, mặt cắt tủ bếp">' + matDefs(vl) +
      '<defs><linearGradient id="kb-ledg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9a65e" stop-opacity=".85"/><stop offset=".3" stop-color="#d8bf98" stop-opacity=".5"/><stop offset="1" stop-color="#c5cdd0" stop-opacity="0"/></linearGradient></defs>' +
      '<g data-layer="plan">' + planBody(st, sel, det, M) + '</g>' +
      (gio.length ? '<path class="kb-gio" d="' + gio.join('') + '"/>' : '') +
      A.map(wi => '<g data-layer="elev" data-wall="' + wi + '" transform="translate(' + ex[wi] + ' ' + -E + ')">' + elevBody(st, wi, sel, det, M) + '</g>' + (det ? '<g data-layer="elevbare" data-wall="' + wi + '" transform="translate(' + ex[wi] + ' ' + (-E - BE) + ')">' + bareElev(st, wi, M, sel) + '</g>' : '')).join('') + walls + secs +
      (det ? '<g class="kb-secd kb-cutp" transform="translate(' + n(sx) + ' ' + -E + ')">' + section11(st, M) + '</g>' : '') + qs + '</svg>';
  }

  // ---------- giao diện ----------
  function mount(rootEl, opts = {}) {
    const client = opts.mode === 'client', DKEY = KEY + '-chi-tiet';
    let det = true, matv = false;
    const murl = {};   // URL ảnh map đã lấy (theo mã ảnh)
    // ảnh map gốc nặng (vài MB) làm bản vẽ / 3D giật -> thu nhỏ 1 lần (2D 1024 px, 3D 2048 px) thành blob URL: chuỗi ngắn trong SVG
    // (data URL dài bị chép vào mỗi lần vẽ lại, giải mã lại), trình duyệt giữ ảnh đã giải mã; ảnh chặn CORS thì dùng nguyên ảnh
    const smallC = {}, small = (u, px = 1024) => smallC[u + '|' + px] ||= new Promise(ok => { const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => { try { const k = Math.min(1, px / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob(b => ok(b ? URL.createObjectURL(b) : u), 'image/jpeg', .85); } catch { ok(u); } };
      im.onerror = () => ok(u); im.src = u; });
    // vật liệu cho mặt đứng: ảnh map (lấy URL xong thì vẽ lại) hoặc màu
    const vl = () => matv ? Object.fromEntries(Object.entries(st.mat || {}).map(([k, m]) => {
      if (m?.a && !(m.a in murl)) { murl[m.a] = null; loadLib().then(() => root.GDHomeAssets.assetUrl(m.a)).then(u => small(u)).then(u => { murl[m.a] = u; render(); }).catch(() => {}); }
      return [k, {u: m?.a && murl[m.a], h: m?.h}];
    }).concat(st.bs.k === 1 && st.mat?.st ? [['bs', null]] : st.bs.k > 1 && st.bs.c ? [['bs', {h: st.bs.c}]] : []).map(([k, v]) => k === 'bs' && !v ? [k, {u: st.mat.st.a && murl[st.mat.st.a], h: st.mat.st.h}] : [k, v])) : null;
    try { det = localStorage.getItem(DKEY) !== '0'; SHOW_HL = localStorage.getItem(KEY + '-ban-le') !== '0'; } catch { /* mặc định chi tiết */ }
    let st, sel = null, msel = [], cur = 0, drag = null, swallowClick = false, pan = null, iso = false;   // iso: đang cô lập tủ sel để chỉnh từng tấm   // pan: khoá tấm đang chỉnh tay (ek) trong tủ sel
    const U = C.ui(rootEl, {
      key: KEY, path: '/tu-bep', client, toast: opts.toast, plan: opts.plan, normalize, decode, encode, summary, palLabel: 'Module tủ bếp', title: 'Mặt bằng + mặt đứng',
      hint: 'Kéo module từ danh sách thả vào hình (hoặc bấm để thêm vào tường đang chọn) · kéo tủ trên hình để đổi chỗ (tủ trên – dưới đi cùng nhau, chữ L kéo được sang tường kia) · chọn nhiều khối liền nhau để gộp',
      bar: '<details class="kb-grp" open><summary>Hình dạng bếp</summary><div class="kb-seg" role="group" aria-label="Dạng bếp">' + Object.entries({I: 'Chữ I', L: 'Chữ L', U: 'Chữ U', II: 'Song song'}).map(([k, v]) => '<button type="button" data-shape="' + k + '">' + v + '</button>').join('') + '</div>' +
      '<div class="kb-seg kb-own" data-own="a" role="group" aria-label="Góc tường 1 – tường 2: tường nào giữ tủ góc"><button type="button" data-ov="0" title="Tường 1 giữ tủ góc, tường 2 dừng trước góc">Góc trái: T1</button><button type="button" data-ov="1" title="Tường 2 giữ tủ góc, tường 1 bắt đầu sau góc">T2</button></div>' +
      '<div class="kb-seg kb-own" data-own="b" role="group" aria-label="Góc tường 1 – tường 3: tường nào giữ tủ góc"><button type="button" data-ov="0" title="Tường 1 giữ tủ góc, tường 3 bắt đầu sau góc">Góc phải: T1</button><button type="button" data-ov="2" title="Tường 3 giữ tủ góc, tường 1 dừng trước góc">T3</button></div>' +
      '<button type="button" class="btn btn-outline btn-sm kb-cwb" data-cwt="0" title="Mạch đá ở tủ góc: đổi ô góc 600 × 600 sang đá của dãy kia (mạch dời sang dãy còn lại)">⇄ Mạch đá góc trái</button><button type="button" class="btn btn-outline btn-sm kb-cwb" data-cwt="1" title="Mạch đá ở tủ góc phải: đổi ô góc sang đá của dãy kia">⇄ Mạch đá góc phải</button>' +
      '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="island" title="Thêm / bỏ bàn đảo (tủ dưới, đá đua 300 phía ghế ngồi)">＋ Bàn đảo</button>' +
      '</details><details class="kb-grp" open><summary>Kích thước (mm)</summary>' +
      ['Tường 1', 'Tường 2', 'Tường 3', 'Đảo dài'].map((t, i) => '<label data-lw="' + i + '"' + (i === 1 ? ' class="kb-len2"' : '') + '>' + t + ' <input type="number" data-len="' + i + '" step="50" min="600" max="9000">' + (i < 3 ? ' <select data-end="' + i + '" title="Điểm kết thúc 2 đầu tường (nhìn từ trong bếp): là tường hay khoảng trống – đầu ở góc bỏ qua. Dùng để cảnh báo cánh tủ lạnh / tủ mở vướng tường"><option value="0">2 đầu trống</option><option value="1">Trái tường</option><option value="2">Phải tường</option><option value="3">2 đầu tường</option></select>' : '') + '</label>').join('') +
      '<label class="kb-aisle">Lối đi <input type="number" data-aisle step="50" min="800" max="3000"></label>' +
      '<label class="kb-isx" title="Lối đi đầu trái đảo (từ mặt tủ tường 2 / đầu tường 1). Để trống = đảo ở giữa">Đầu đảo trái <input type="number" data-ix step="50" min="0" max="9000" placeholder="giữa"> <button type="button" class="btn btn-outline btn-sm" data-ixmid title="Cân giữa: đặt đảo ở giữa, 2 lối đi 2 đầu bằng nhau">⇔ Giữa</button></label>' +
      '<label>Trần <input type="number" data-ceil step="50" min="2200" max="4500"></label>' +
      '</details><details class="kb-grp" open><summary>Cánh · tay nắm · bản lề</summary>' +
      '<label class="kb-hs" title="Kiểu cánh huỳnh (dùng khi chọn Huỳnh pano)">Kiểu huỳnh <select data-hs>' + [5, 7, 6, 0, 1, 2, 3, 4].map(i => '<option value="' + i + '">' + HS[i] + '</option>').join('') + '</select></label>' +
      '<label class="kb-tn" title="Tay nắm thanh (ngăn kéo, cánh kéo) hoặc thay bằng tay nắm sò. Cánh mở dùng núm thì vẫn là núm">Tay nắm <select data-tn><option value="0">Thanh</option><option value="1">Sò</option></select></label>' +
      '<label class="kb-gap" title="Khe hở giữa các cánh: mặc định 0 (mô hình), 2 / 3 mm khi xuất sản xuất">Khe hở cánh <select data-gap><option value="0">0 mm</option><option value="2">2 mm</option><option value="3">3 mm</option></select></label>' +
      '</details><details class="kb-grp"><summary>Ốp tường · mạch ghép (mm)</summary>' +
      '<label>Ốp tường <select data-bs>' + BSK.map((t, i) => '<option value="' + i + '">' + t + '</option>').join('') + '</select></label>' +
      '<label class="kb-bsc" title="Màu kính / gạch ốp (3D + mặt đứng khi Hiện vật liệu)">màu <input type="color" data-bsc></label>' +
      '<label class="kb-bsh" title="Cao ốp = khoảng hở giữa mặt đá và đáy tủ trên">cao <input type="number" data-bsk="h" step="10" min="300" max="1200"></label>' +
      '<label class="kb-bst" title="Gạch rộng × cao, mạch: số hàng gạch nguyên gần 600 nhất → cao hở giữa tủ dưới và tủ trên">Gạch <input type="number" data-bsk="tw" step="10" min="50" max="1200"> × <input type="number" data-bsk="th" step="10" min="50" max="1200"> mạch <input type="number" data-bsk="m" step="1" min="0" max="10"> <b></b></label>' +
      [0, 1, 2, 3].map(i => '<label class="kb-bsj" data-ctjw="' + i + '" title="Khổ đá 1200 × 2400: mặt đá dài hơn phải ghép mạch. Vị trí mạch (mm từ đầu trái dãy), cách nhau dấu phẩy – để trống = tự chia đều, tránh lỗ khoét. Kéo được trên mặt đứng">Mạch mặt đá ' + WN(i) + ' <input type="text" data-ctj="' + i + '" placeholder="tự chia đều"></label>').join('') +
      [0, 1, 2].map(i => '<label class="kb-bsj" data-bsjw="' + i + '" title="Tấm đá / kính dài tối đa 2440: vị trí mạch ghép (mm từ đầu trái tường), cách nhau dấu phẩy. Để trống = tự chia đều">Mạch ghép ' + WN(i) + ' <input type="text" data-bsj="' + i + '" placeholder="tự chia đều"></label>').join('') +
      '</details><details class="kb-grp" open><summary>Hiển thị · thiết bị</summary>' +
      '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="eqdlg" title="Thông tin thiết bị (chậu, bếp): nhập mã tự tìm, hoặc nhập / dán thông số">🔌 Thiết bị</button>' +
      '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="matv" title="Mặt đứng tô vật liệu đã chọn (map 2440 × 1220, vân theo chiều dài tấm)">Hiện vật liệu</button>' +
      '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="detail" title="Bật: vẽ hồi gỗ, khe tủ lạnh, mặt cắt góc, cao độ, đường gióng · Tắt: vẽ gọn">Chi tiết</button>' +
      '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="hinge" title="Hiện / ẩn bản lề trên mặt đứng và 3D (thống kê vẫn đếm)">Bản lề</button>' +
      OPTS.map(([k, a, b]) => '<div class="kb-seg" role="group" aria-label="' + a + ' / ' + b + '"><button type="button" data-opt="' + k + '" data-v="0">' + a + '</button><button type="button" data-opt="' + k + '" data-v="1">' + b + '</button></div>').join('') +
      '</details><details class="kb-grp" open><summary>Vật liệu</summary>' +
      '<div class="kb-mats" role="group" aria-label="Vật liệu tủ">' + MATS.map(([k, l]) => '<button type="button" class="kb-mat" data-mat="' + k + '" title="' + (k === 'st' ? 'Chọn đá mặt bếp (ốp tường đá dùng chung) từ Dữ liệu dùng chung (tấm 1200 × 2400)' : 'Chọn mã gỗ ' + l.toLowerCase() + ' từ Dữ liệu dùng chung (map 1220 × 2440)') + ' · chuột phải: bỏ"><i></i><span>' + l + '</span><b></b></button>').join('') + '</div></details>',
      state: () => st, full: () => drawSvg(st, null, true, vl()), onDelete: () => { if (sel) delSel(); },
      load: x => { st = normalize(x); sel = null; commit(); },
      // vật liệu theo hàng (tủ cao theo tủ dưới): thùng / cánh; ván che góc + nẹp nằm mặt cánh nên theo cánh
      model: () => model(st).filter(b => (SHOW_HL || b.n !== 'Bản lề') && (!iso || !sel || b.k !== 'stone' && String(b.m) === String([sel.wi, sel.row, sel.i]))).map(b => {
        const onM = b.m && b.k !== 'stone' && (msel.length ? msel : sel ? [sel] : []).some(s => b.m[0] === s.wi && b.m[1] === s.row && b.m[2] === s.i), on = iso ? !!pan && onM && b.ek === pan : onM;
        // chân tủ + nẹp khe móc cùng vật liệu / màu với cánh
        if (b.glass) return on ? {...b, on: 1} : {...b, col: 'glass'};
        if (b.pvc) { const tw = b.m && st.mat[(b.m[1] === 'up' ? 'u' : 'l') + 'b']; return on ? {...b, on: 1} : tw ? {...b, tex: tw, dark: 1} : {...b, col: 'pvc'}; }   // thùng tủ chậu PVC: cùng vân gỗ thùng nhưng tối hẳn để phân biệt (sau này ghi chú vật liệu riêng)
        if (b.k === 'splash' && st.bs.k === 1 && !bsTex(st, b)) return on ? {...b, on: 1} : {...b, col: 'stone'};   // ốp đá chưa chọn vật liệu: cùng màu đá mặt bếp
        const pl = b.k === 'plinth' && /^(Chân|Nẹp chặn khe móc)$/.test(b.n) || !!b.bo, fr = b.k === 'front' || pl || FACEC.test(b.n), key = b.m && (b.k === 'body' || b.k === 'front' || pl) ? (b.m[1] === 'up' ? 'u' : 'l') + (fr ? 'f' : 'b') : '', tex = key && st.mat[key];
        const tx = tex || bsTex(st, b);
        return on || tx || pl ? Object.assign({}, b, on ? {on: 1, grip: pan && b.ek === pan ? 1 : 0} : {}, tx ? {tex: tx} : {}, pl ? {col: 'front'} : {}) : b;
      }),
      texUrl: tex => tex.a ? loadLib().then(() => root.GDHomeAssets.assetUrl(tex.a)).then(u => small(u, 2048)) : null,
      name3: ([wi, row, i]) => { const x = st.walls[wi]?.[row]?.[i]; return WN(wi) + ' · ' + ROW_NAME[row] + ' #' + (i + 1) + (x ? ' (' + TYPES[x.t].name + ' ' + x.w + ')' : ''); },
      // 3D: Ctrl / Shift + bấm chọn nhiều tủ cùng tường (như 2D) để gộp hồi, chia đều, xoá…
      pick: (m, e, b) => {
        if (iso) { const p = m && sel && String(m) === String([sel.wi, sel.row, sel.i]) && b?.ek && !(b.pl || b.fp || b.fh) && b.k !== 'stone' ? b.ek : null; if (p !== pan) { pan = p; render(); } return; }   // đang cô lập: bấm = chọn tấm (đa giác / đá chưa chỉnh tay được)
        if (!m) { if (sel || msel.length) { sel = null; msel = []; render(); } return; } const [wi, row, i] = m, s = {wi, row, i}; pan = null;
        if ((e?.ctrlKey || e?.metaKey || e?.shiftKey) && sel && sel.wi === wi) { const list = C.toggle(msel.length ? msel : [sel], s, (a, b) => a.i === b.i && a.row === b.row); msel = list.length > 1 ? list : []; sel = list.at(-1) || null; }
        else { sel = s; msel = []; }
        cur = wi; render(); },
      // kéo mặt tấm trong 3D: trục thế giới (0 x, 1 y, 2 z) + chiều -> mép u / v / y của tủ; dương = kéo mặt ra (dài thêm)
      push: (b, ai, sg, v) => { if (!sel || !pan || b.ek !== pan || String(b.m) !== String([sel.wi, sel.row, sel.i])) return; const f = frame(st, b.w), it = st.walls[sel.wi][sel.row][sel.i];
        let a = 'y', loc = sg; if (ai !== 1) { const c = ai ? 1 : 0; if (Math.abs(f.a[c]) > .5) { a = 'u'; loc = sg * f.a[c]; } else { a = 'v'; loc = sg * f.d[c]; } }
        edAdd(st, it, pan, a, loc > 0 ? 1 : 0, v); commit(); },
      reset: () => { st = normalize(Object.assign(sample(), {opt: st.opt, bs: st.bs})); sel = null; commit(); },
    });
    st = U.initial() || sample(); st.bs ||= BS0(); st.ct ||= {j: [[], [], [], []]};
    const {q, draw, menu, say} = U;
    // Dữ liệu dùng chung (chọn mã gỗ): nạp khi cần, trang tủ bếp không nặng thêm lúc mở
    const LIB = ['/material-template.js', '/ai-client.js', '/library-attributes.js', '/catalogue-import-history.js', '/catalogue-pdf.js', '/asset-library.js'];
    let libP = null;
    function loadLib() {
      if (root.GDHomeAssets) return Promise.resolve();
      if (!libP) {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/asset-library.css'; document.head.appendChild(l);
        libP = LIB.reduce((p, src) => p.then(() => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Không tải được ' + src)); document.head.appendChild(s); })), Promise.resolve())
          .catch(e => { libP = null; throw e; });
      }
      return libP;
    }
    // ---------- bảng thiết bị (chậu / bếp mặt đá): 1 trang nổi riêng ----------
    const dlg = document.createElement('div');
    dlg.className = 'kb-eqdlg'; dlg.hidden = true; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-label', 'Thông tin thiết bị');
    rootEl.appendChild(dlg);
    const E = v => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const eqList = () => act(st).flatMap(wi => spans(st.walls[wi].lo).filter(s => !s.p && hasEq(s)).map(s => ({wi, i: s.i, it: st.walls[wi].lo[s.i]})));
    function paintEq() {
      const L = eqList();
      dlg.innerHTML = '<div class="kb-eqbox"><header><b>Thông tin thiết bị</b><span>Nhập mã rồi bấm 🔎 để tự tìm thông số (cần khoá Gemini ở ⚙ Kết nối), hoặc nhập tay / dán nguyên đoạn thông số từ web</span><button type="button" data-eqx aria-label="Đóng">×</button></header>' + bulkHtml() +
        (L.length ? L.map(({wi, i, it}) => { const k = eqOf(it), hob = TYPES[it.t].top === 'hob', key = wi + '.' + i, F = (j, lab) => '<label>' + lab + ' <input type="number" data-qk="' + j + '" value="' + k[j] + '"></label>';
          return '<section data-q="' + key + '"><h4>' + WN(wi) + ' · ' + TYPES[it.t].name + ' ' + it.w + '</h4>' +
            '<div class="kb-eqrow"><label>Mã <input type="text" data-qm value="' + E(it.mc) + '" placeholder="vd ' + (hob ? 'BHI-730' : 'HS-8245') + '"></label><button type="button" class="btn btn-primary btn-sm" data-qf>🔎 Tìm theo mã</button><label class="kb-eqn">Tên / hãng <input type="text" data-qn value="' + E(it.mn) + '"></label></div>' +
            '<div class="kb-eqrow">' + (hob ? F(0, 'Mặt kính rộng') + F(1, 'sâu') + F(2, 'Khoét đá rộng') + F(3, 'sâu') : F(0, 'Khoét đá rộng') + F(1, 'sâu') + F(2, 'Chậu sâu')) + ' <small>mm</small></div>' +
            '<textarea data-qp rows="3" placeholder="Dán thông số từ web, vd:&#10;Kích thước sản phẩm: 780R x 450S x 59C mm&#10;Kích thước khoét đá (RxS) 700 x 400 mm"></textarea><p class="kb-eqmsg" data-qs></p></section>'; }).join('')
          : '<p class="kb-muted">Chưa có tủ chậu / tủ bếp nấu trong phương án.</p>') + '</div>';
    }
    // dán hàng loạt mã (không cần phân loại) hoặc ảnh bảng tổng hợp thiết bị -> tra + phân loại thành bảng; bếp / chậu tự gán vào tủ tương ứng
    let bulkTxt = '', bulkImg = '', pasteTxt = '', notesTxt = '';
    const TOPK = {bep: 'hob', chau: 'sink'}, eqName = x => [x.b, x.n].filter(Boolean).join(' ').slice(0, 120);
    const eqSpec = x => 'Kích thước sản phẩm: ' + x.p + '\nKích thước khoét đá: ' + x.u;
    function bulkHtml() {
      const L = eqList(), T = (st.eqt || []).map((x, j) => [x, j]).sort((a, b) => Object.keys(EQK).indexOf(a[0].k) - Object.keys(EQK).indexOf(b[0].k));
      return '<section class="kb-eqbulk"><h4>Dán hàng loạt / ảnh bảng thiết bị</h4>' +
        '<textarea data-qb rows="2" placeholder="Dán nhiều mã một lúc, không cần phân loại (mỗi dòng hoặc cách nhau dấu phẩy) – vd: BHI-730, HS-8245, LC-90…">' + E(bulkTxt) + '</textarea>' +
        '<div class="cmp-aibar"><label><strong>Thông tin cho AI</strong> <small>(không in lên bản vẽ)</small></label>' +
        '<textarea data-qnotes rows="3" placeholder="Dán chữ mô tả, thông số, link… Ảnh bảng thiết bị thì dán vào ô ảnh bên dưới.">' + E(notesTxt) + '</textarea>' +
        '<div class="kb-eqimg" tabindex="0" data-qimg title="Bấm vào đây rồi Ctrl+V để dán ảnh, hoặc bấm đúp để chọn ảnh">' + (bulkImg ? '<img src="' + bulkImg + '" alt="Ảnh bảng thiết bị"><button type="button" data-qimgx title="Bỏ ảnh">✕</button>' : '🖼 Dán ảnh bảng tổng hợp thiết bị (Ctrl+V) · bấm đúp chọn ảnh') + '</div>' +
        '<div class="kb-eqrow"><button type="button" class="btn btn-primary btn-sm" data-qcp title="Copy prompt sang ChatGPT / Claude / Gemini web, rồi dán kết quả về ô bên dưới">📋 Prompt cho AI khác</button><button type="button" class="btn btn-outline btn-sm" data-qgo title="AI của web tra và điền bảng (tốn lượt AI)">✨ AI điền bảng</button><span class="kb-eqmsg" data-qbs></span></div></div>' +
        '<textarea data-qpaste rows="3" placeholder="Dán kết quả AI khác trả về (mỗi dòng: LOẠI | MÃ | HÃNG | TÊN | KT sản phẩm | KT khoét)">' + E(pasteTxt) + '</textarea><div class="kb-eqrow"><button type="button" class="btn btn-outline btn-sm" data-qpp>⬇ Đọc kết quả dán</button><span class="kb-eqmsg" data-qps></span></div>' +
        (T.length ? '<table class="kb-eqt"><thead><tr><th>Loại</th><th>Mã</th><th>Hãng / tên</th><th>KT sản phẩm</th><th>KT khoét đá</th><th>Gán vào tủ</th><th></th></tr></thead><tbody>' +
          T.map(([x, j]) => { const top = TOPK[x.k], opts = top ? L.filter(o => TYPES[o.it.t].top === top) : [];
            return '<tr data-qt="' + j + '"><td>' + EQK[x.k] + '</td><td><b>' + E(x.c) + '</b></td><td>' + E(eqName(x)) + '</td><td>' + E(x.p) + '</td><td>' + E(x.u) + '</td><td>' +
              (top ? '<select data-qa><option value="">–</option>' + opts.map(o => '<option value="' + o.wi + '.' + o.i + '"' + (o.it.mc && o.it.mc === x.c ? ' selected' : '') + '>' + WN(o.wi) + ' · ' + TYPES[o.it.t].s + ' ' + o.it.w + '</option>').join('') + '</select>' : '<span class="kb-muted">–</span>') +
              '</td><td><button type="button" class="kb-x" data-qdel title="Bỏ dòng">✕</button></td></tr>'; }).join('') + '</tbody></table>' : '') + '</section>';
    }
    const assignEq = (x, it) => { it.mc = x.c; const nm = eqName(x); if (nm) it.mn = nm; const z = parseEq(eqSpec(x), TYPES[it.t].top); if (z) qSet(it, z); };
    async function loadImg(f) {
      const bm = await createImageBitmap(f), k = Math.min(1, 2000 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
      c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
      bulkImg = c.toDataURL('image/jpeg', .85); paintEq();
    }
    dlg.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(f => /^image\//.test(f.type)); if (!f) return; e.preventDefault(); loadImg(f).catch(() => {}); });
    dlg.addEventListener('dblclick', e => { if (!e.target.closest('[data-qimg]')) return; const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.onchange = () => inp.files[0] && loadImg(inp.files[0]).catch(() => {}); inp.click(); });
    dlg.addEventListener('input', e => { if (e.target.hasAttribute('data-qb')) bulkTxt = e.target.value; if (e.target.hasAttribute('data-qpaste')) pasteTxt = e.target.value; if (e.target.hasAttribute('data-qnotes')) notesTxt = e.target.value; });
    // gộp vào bảng (mã trùng thì cập nhật), rồi tự gán bếp / chậu vào tủ cùng loại còn trống mã
    function applyItems(items) {
      for (const x of items) { const j = st.eqt.findIndex(y => x.c && y.c === x.c); if (j >= 0) st.eqt[j] = x; else st.eqt.push(x); }
      let n = 0; const used = new Set();
      for (const x of items.filter(x => TOPK[x.k])) { const o = eqList().find(o => TYPES[o.it.t].top === TOPK[x.k] && !used.has(o) && (!o.it.mc || o.it.mc === x.c)); if (o) { used.add(o); assignEq(x, o.it); n++; } }
      st.eqt = normEqt(st.eqt); commit(); return n;
    }
    dlg.addEventListener('click', async e => {
      const cp = e.target.closest('[data-qcp]'), pp = e.target.closest('[data-qpp]'); if (!cp && !pp) return;
      if (cp) {
        const codes = [...new Set(bulkTxt.split(/[\n,;\t]+/).map(v => v.trim()).concat(st.eqt.map(x => x.c), eqList().map(o => o.it.mc)).filter(Boolean))].slice(0, 40), msg = dlg.querySelector('[data-qbs]');
        if (!codes.length) { msg.textContent = 'Dán mã thiết bị vào ô trên trước.'; return; }
        try { await navigator.clipboard.writeText(eqPrompt(codes, notesTxt)); msg.textContent = 'Đã copy prompt – dán vào ChatGPT, rồi dán kết quả vào ô bên dưới.'; } catch { msg.textContent = 'Không copy được – trình duyệt chặn clipboard.'; }
        return;
      }
      const items = normEqt(parseEqLines(pasteTxt)), msg = dlg.querySelector('[data-qps]');
      if (!items.length) { msg.textContent = 'Chưa đọc được dòng nào – mỗi dòng cần: LOẠI | MÃ | HÃNG | TÊN | KT sản phẩm | KT khoét (LOẠI: ' + Object.keys(EQK).join(', ') + ').'; return; }
      const n = applyItems(items); pasteTxt = ''; paintEq();
      const m2 = dlg.querySelector('[data-qps]'); if (m2) m2.textContent = 'Đã đọc ' + items.length + ' thiết bị' + (n ? ', tự gán ' + n + ' vào tủ chậu / bếp' : '') + ' – kiểm tra lại với catalogue.';
    });
    dlg.addEventListener('click', async e => {
      if (e.target.closest('[data-qimgx]')) { bulkImg = ''; return paintEq(); }
      const del = e.target.closest('[data-qdel]');
      if (del) { st.eqt.splice(+del.closest('[data-qt]').dataset.qt, 1); commit(); return paintEq(); }
      const go = e.target.closest('[data-qgo]'); if (!go) return;
      const codes = [...new Set(bulkTxt.split(/[\n,;\t]+/).map(v => v.trim()).filter(Boolean))].slice(0, 40), msg = dlg.querySelector('[data-qbs]');
      if (!codes.length && !bulkImg) { msg.textContent = 'Dán mã hoặc ảnh bảng thiết bị trước.'; return; }
      go.disabled = true; msg.textContent = 'Đang tra ' + (bulkImg ? 'ảnh bảng thiết bị' : codes.length + ' mã') + '… (có thể mất 1 phút)';
      try {
        const body = {codes, ...(notesTxt.trim() ? {notes: notesTxt.trim().slice(0, 2000)} : {}), ...(bulkImg ? {image: bulkImg} : {})}, r = root.GDHomeShell?.api ? await root.GDHomeShell.api('/api/catalogue/equipment-list', {method: 'POST', body}) : await (await fetch('/api/catalogue/equipment-list', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)})).json();
        if (!r?.success) { msg.textContent = r?.message || 'Không tra được.'; go.disabled = false; return; }
        const items = normEqt(r.items), n = applyItems(items);
        bulkTxt = ''; bulkImg = ''; paintEq();
        const m2 = dlg.querySelector('[data-qbs]'); if (m2) m2.textContent = 'Đã phân loại ' + items.length + ' thiết bị' + (n ? ', tự gán ' + n + ' vào tủ chậu / bếp' : '') + ' – kiểm tra lại với catalogue.';
      } catch (err) { msg.textContent = err.message || 'Lỗi tra cứu'; go.disabled = false; }
    });
    dlg.addEventListener('change', e => {
      const t = e.target; if (!t.hasAttribute('data-qa')) return;
      e.stopImmediatePropagation();
      const x = st.eqt[+t.closest('[data-qt]').dataset.qt], [wi, i] = t.value.split('.').map(Number), it = t.value && st.walls[wi]?.lo[i];
      if (x && it) { assignEq(x, it); commit(); }
      paintEq();
    });
    const qItem = el => { const [wi, i] = el.closest('[data-q]').dataset.q.split('.').map(Number); return st.walls[wi]?.lo[i]; };
    const qSet = (it, z) => { const k = eqOf(it); z.forEach((x, i) => { if (x) k[i] = x; }); it.k = k.map(x => clamp(x, 20, 1500)); };
    const openEq = () => { paintEq(); dlg.hidden = false; };
    rootEl.addEventListener('click', e => { if (e.target.closest('[data-act=eqdlg]')) openEq(); });
    dlg.addEventListener('click', async e => {
      if (e.target === dlg || e.target.closest('[data-eqx]')) { dlg.hidden = true; return; }
      const b = e.target.closest('[data-qf]'); if (!b) return;
      const sec = b.closest('[data-q]'), it = qItem(b), code = sec.querySelector('[data-qm]').value.trim(), msg = sec.querySelector('[data-qs]');
      if (!code) { msg.textContent = 'Nhập mã thiết bị trước.'; return; }
      it.mc = code; b.disabled = true; msg.textContent = 'Đang tìm thông số ' + code + '…';
      try {
        const body = {code, kind: TYPES[it.t].top}, r = root.GDHomeShell?.api ? await root.GDHomeShell.api('/api/catalogue/equipment', {method: 'POST', body}) : await (await fetch('/api/catalogue/equipment', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)})).json();
        if (!r?.success) { msg.textContent = r?.message || 'Không tìm được – nhập tay hoặc dán thông số bên dưới.'; b.disabled = false; return; }
        const z = parseEq(r.text, TYPES[it.t].top), nm = [/hãng\s*:\s*(.+)/i.exec(r.text)?.[1], /tên\s*:\s*(.+)/i.exec(r.text)?.[1]].filter(Boolean).join(' ').trim();
        if (nm) it.mn = nm.slice(0, 120);
        if (z) qSet(it, z);
        commit(); paintEq();
        const m2 = dlg.querySelector('[data-q="' + sec.dataset.q + '"] [data-qs]');
        if (m2) m2.innerHTML = (z ? 'Đã điền theo kết quả tìm – kiểm tra lại với catalogue. ' : 'Tìm được nhưng chưa đọc ra kích thước. ') + (r.sources || []).slice(0, 3).map(x => '<a href="' + E(x.uri) + '" target="_blank" rel="noopener">' + E(x.title || 'nguồn') + '</a>').join(' · ');
      } catch (err) { msg.textContent = err.message || 'Lỗi tìm kiếm'; b.disabled = false; }
    });
    dlg.addEventListener('change', e => {
      const t = e.target, it = t.closest('[data-q]') && qItem(t); if (!it) return;
      e.stopPropagation();
      if (t.hasAttribute('data-qm')) it.mc = t.value.trim().slice(0, 60);
      else if (t.hasAttribute('data-qn')) it.mn = t.value.trim().slice(0, 120);
      else if (t.dataset.qk != null) { const k = eqOf(it); k[+t.dataset.qk] = mmList(t.value)[0] || k[+t.dataset.qk]; it.k = k.map(x => clamp(x, 20, 1500)); }
      else if (t.hasAttribute('data-qp')) { const z = parseEq(t.value, TYPES[it.t].top), m = t.parentNode.querySelector('[data-qs]'); if (!z) { m.textContent = 'Chưa đọc được kích thước – cần số rộng × sâu (mm / cm).'; return; } qSet(it, z); }
      commit(); paintEq();
    });
    addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.hidden) dlg.hidden = true; });
    function paintMats() {
      rootEl.querySelectorAll('[data-mat]').forEach(b => {
        const m = st.mat[b.dataset.mat], i = b.querySelector('i');
        b.querySelector('b').textContent = m?.n || 'chọn'; b.classList.toggle('is-on', !!m);
        i.style.background = m?.h || '';
        if (m?.a) loadLib().then(() => root.GDHomeAssets.assetUrl(m.a)).then(u => { if (st.mat[b.dataset.mat]?.a === m.a) i.style.background = 'center / cover url("' + u + '")'; }).catch(() => {});
      });
    }
    rootEl.addEventListener('contextmenu', e => { const b = e.target.closest('[data-mat]'); if (!b) return; e.preventDefault(); e.stopPropagation(); delete st.mat[b.dataset.mat]; commit(); }, true);
    // đặt rộng tủ đang chọn (ô Rộng, mũi tên trên hình): phụ kiện / thiết bị ±50 nhảy sang nấc kế tiếp theo chiều bấm
    function setW(v, left) {
      const it = st.walls[sel.wi][sel.row][sel.i], sp = spans(st.walls[sel.wi][sel.row])[sel.i];
      let want = clamp(v, BO(it.t) ? 18 : 100, BO(it.t) ? 250 : 3000);
      if (NOTCH(it.t) && want !== it.w && Math.abs(want - it.w) <= 50) { const W = TYPES[it.t].ws.map(v => ACC.has(it.t) ? v - 36 + lossOf(sp) : v), nx = want > it.w ? W.find(v => v > it.w) : W.filter(v => v < it.w).at(-1); if (nx != null) want = nx; }
      resize(st, sel.wi, sel.row, sel.i, want, left);
      const k = st.walls[sel.wi][sel.row].indexOf(it); if (k >= 0) sel.i = k;   // tủ bù bên trái bị xoá thì chỉ số lùi
      commit();
      return [it, want];
    }
    function render() {
      if (!sel || msel.length) { iso = false; pan = null; }   // bỏ chọn / chọn nhiều: thoát cô lập
      const A = act(st);
      st.mat ||= {};
      if (!A.includes(cur) && !(cur === 4 && st.island)) cur = 0;   // tab Đảo – mặt sau chọn được cả khi chưa có tủ
      if (sel && (!A.includes(sel.wi) || !st.walls[sel.wi][sel.row][sel.i])) sel = null;
      rootEl.querySelectorAll('[data-shape]').forEach(b => b.classList.toggle('is-on', b.dataset.shape === st.shape));
      rootEl.querySelectorAll('[data-len]').forEach(i => { i.value = st.walls[i.dataset.len].len; });
      rootEl.querySelectorAll('[data-end]').forEach(i => { i.value = st.ends?.[i.dataset.end] || 0; });
      q('[data-ceil]').value = st.ceil;
      const bs = st.bs, sh = bs.k === 1 || bs.k === 3; q('[data-bs]').value = bs.k; q('.kb-bsh').hidden = !sh; q('.kb-bst').hidden = bs.k !== 2; q('.kb-bsc').hidden = bs.k < 2; q('[data-bsc]').value = bs.c || (bs.k === 2 ? '#f2efe9' : '#d5dfe2');
      rootEl.querySelectorAll('[data-bsk]').forEach(i => { i.value = bs[i.dataset.bsk]; });
      q('.kb-bst b').textContent = '→ cao ' + hopOf(st) + ' (' + tileRows(bs) + ' hàng)';
      rootEl.querySelectorAll('[data-ctjw]').forEach(l => { const wi = +l.dataset.ctjw; l.hidden = !A.includes(wi) || (!ctRuns(st, wi).some(r => r[1] - r[0] > SLAB) && !st.ct.j[wi].length); l.querySelector('input').value = st.ct.j[wi].join(', '); });
      rootEl.querySelectorAll('[data-bsjw]').forEach(l => { const wi = +l.dataset.bsjw; l.hidden = !sh || !A.includes(wi) || (!bsRuns(st, wi).some(r => r[1] - r[0] > splOf(st)) && !bs.j[wi].length); l.querySelector('input').value = bs.j[wi].join(', '); });
      q('[data-act=matv]').classList.toggle('is-on', matv);
      q('[data-act=hinge]').classList.toggle('is-on', SHOW_HL); q('[data-act=detail]').classList.toggle('is-on', det); q('[data-act=detail]').setAttribute('aria-pressed', det);
      rootEl.querySelectorAll('[data-lw]').forEach(l => { l.hidden = !A.includes(+l.dataset.lw); });
      paintMats();
      q('.kb-aisle').hidden = !(st.shape === 'II' || st.island); q('[data-aisle]').value = st.aisle;
      q('.kb-isx').hidden = !st.island; q('[data-ix]').value = st.ix ?? '';
      rootEl.querySelectorAll('[data-cwt]').forEach(b => { b.hidden = b.dataset.cwt === '0' ? !LU(st) : st.shape !== 'U'; b.classList.toggle('is-on', !!st.cw?.[b.dataset.cwt]); });
      rootEl.querySelectorAll('[data-own]').forEach(g => { g.hidden = g.dataset.own === 'a' ? !LU(st) : st.shape !== 'U'; g.querySelectorAll('[data-ov]').forEach(b => b.classList.toggle('is-on', +b.dataset.ov === (g.dataset.own === 'a' ? oa(st) : ob(st)))); });
      q('[data-act=island]').classList.toggle('is-on', !!st.island); q('[data-act=island]').hidden = st.shape === 'II';
      q('.kb-hs').hidden = !st.opt.pano; q('[data-hs]').value = st.opt.hs | 0; q('[data-gap]').value = st.opt.gap | 0; q('[data-tn]').value = st.opt.tn | 0;
      rootEl.querySelectorAll('[data-opt]').forEach(b => b.classList.toggle('is-on', !!st.opt[b.dataset.opt] === (b.dataset.v === '1')));
      q('.kb-pal').innerHTML = (A.length > 1 ? '<div class="kb-seg kb-cur" role="group" aria-label="Thêm vào tường">' + A.concat(st.island && !A.includes(4) ? [4] : []).map(i => '<button type="button" data-cur="' + i + '"' + (cur === i ? ' class="is-on"' : '') + '>' + WN(i) + '</button>').join('') + '</div>' : '') +
        GROUPS.map(([g, label]) => '<h4>' + label + '</h4><div class="kb-pal-list kb-pal-' + g + '">' + Object.entries(TYPES).filter(([, t]) => t.g === g)
          .map(([k, t]) => '<button type="button" draggable="true" data-add="' + k + '" title="Kéo thả vào hình, hoặc bấm để thêm vào ' + WN(cur).toLowerCase() + '">' + t.name + '<small>' + t.w + '</small></button>').join('') + '</div>').join('');
      const FILL = '<button type="button" class="btn btn-outline btn-sm" data-fill title="Phần trống / thừa của hàng chia đều vào các tủ đang chọn cho kín tường">⇹ Dàn kín tường</button>';
      if (msel.length > 1 && msel.some(x => x.row !== sel.row)) {
        const lo = msel.filter(x => x.row === 'lo'), up = msel.filter(x => x.row === 'up');
        q('.kb-insp').innerHTML = '<b>' + WN(sel.wi) + ' · đã chọn ' + lo.length + ' tủ dưới + ' + up.length + ' tủ trên</b>' +
          '<button type="button" class="btn btn-primary btn-sm" data-axis title="Dời cụm tủ trên đang chọn (giữ rộng) cho tâm trùng tâm cụm tủ dưới – vd giá bát với chậu rửa">⇕ Thẳng trục</button>' +
          '<button type="button" class="btn btn-outline btn-sm" data-del>✕ Xoá</button>';
      } else if (msel.length > 1) {
        const row = st.walls[sel.wi][sel.row], ix = msel.map(x => x.i).sort((a, b) => a - b), ok = ix.every((v, k) => !k || v === ix[k - 1] + 1);
        q('.kb-insp').innerHTML = U.multi(WN(sel.wi) + ' · ' + ROW_NAME[sel.row], msel.length + ' khối', sum(ix.map(i => row[i])),
          FILL + (ok ? '<button type="button" class="btn btn-primary btn-sm" data-merge>⊞ Gộp thành 1 khối</button>' + (ix.slice(1).some((v, k) => canShare(row[ix[k]], row[v])) ? '<button type="button" class="btn btn-outline btn-sm" data-share title="Vẫn là các khối cánh riêng nhưng 2 khối cạnh nhau dùng chung 1 hồi 18 ở giữa (tiết kiệm ván). Phụ kiện (xoong nồi, gia vị, dao thớt, đa năng, gạo, rác, giá bát) giữ lòng chuẩn = rộng chuẩn - 36; phần dư dồn vào chậu / cánh mở / tủ góc">' + (ix.slice(0, -1).every(i => row[i].sh || !canShare(row[i], row[i + 1])) && ix.slice(0, -1).some(i => row[i].sh) ? '⊟ Bỏ gộp hồi' : '⊟ Gộp hồi') + '</button>' : '') : '<span class="kb-muted">Chỉ gộp được các khối liền nhau</span>'));
      } else if (sel) {
        const it = st.walls[sel.wi][sel.row][sel.i];
        q('.kb-insp').innerHTML = '<b>' + WN(sel.wi) + ' · ' + ROW_NAME[sel.row] + ' #' + (sel.i + 1) + '</b>' +
          '<select data-type aria-label="Loại tủ">' + Object.entries(TYPES).filter(([k, t]) => ROW_OK[sel.row].includes(t.g) && typeOk(st, it, k)).map(([k, t]) => '<option value="' + k + '"' + (k === it.t ? ' selected' : '') + '>' + t.name + '</option>').join('') + '</select>' +
          '<label>Rộng <input type="number" data-w step="50" min="' + (BO(it.t) ? 18 : 100) + '" max="' + (BO(it.t) ? 250 : 3000) + '" value="' + it.w + '" list="kb-ws"> mm</label><datalist id="kb-ws">' + TYPES[it.t].ws.map(v => '<option value="' + v + '">').join('') + '</datalist>' +
          (DW.has(it.t) ? '<label title="Nhập mã máy: web lọc loại âm toàn phần / bán âm / độc lập theo mã (vd SMV…, SMI…, SMS…, HDW-I…). Để trống = chọn đủ">Mã máy <input type="text" class="kb-eq" data-dwm value="' + (it.mc || '').replace(/"/g, '&quot;') + '" placeholder="vd SMS6ZCI00E"></label>' : '') +
          (TYPES[it.t].top === 'sink' ? '<span class="kb-muted" title="Thùng tủ chậu thường làm bằng PVC chống ẩm">Thùng PVC</span>' : '') +
          (ACC.has(it.t) ? accInfo(spans(st.walls[sel.wi][sel.row])[sel.i]) : '') +
          (it.t === 'trong' ? '' : NOTCH(it.t) || FIXT.has(it.t) ? '<span class="kb-muted" title="Phụ kiện / thiết bị: rộng theo nấc cố định, không tự co giãn">🔒 Nấc cố định ' + TYPES[it.t].ws.join(' / ') + '</span>' : '<label title="Ghim: FIT, dàn kín, chia đều, gióng tủ trên… không tự đổi rộng tủ này"><input type="checkbox" data-pin' + (it.fix ? ' checked' : '') + '> Ghim rộng</label>') +
          (it.t === 'tl' ? '<label>Tủ lạnh rộng <input type="number" data-fw step="10" min="400" max="1500" value="' + (it.w - FPAD) + '"></label><label>cao <input type="number" data-fh step="10" min="1200" max="2300" value="' + it.h + '"></label><label>sâu <input type="number" data-fd step="10" min="400" max="1000" value="' + it.d + '"> mm</label>' +
            '<input type="text" class="kb-paste" data-fpaste placeholder="Dán kích thước: 912 x 654 x 1780 mm / Cao 154.5 cm - Ngang 55.5 cm…" aria-label="Dán kích thước tủ lạnh">' : '') +
          (hasEq(it) ? eqHtml(it) : '') +
          '<button type="button" class="btn btn-outline btn-sm" data-move="-1" title="Dời sang trái">◀</button><button type="button" class="btn btn-outline btn-sm" data-move="1" title="Dời sang phải">▶</button>' +
          FILL + '<button type="button" class="btn btn-outline btn-sm" data-dup>⧉ Nhân đôi</button><button type="button" class="btn btn-outline btn-sm" data-del>✕ Xoá</button>' + panHtml(it);
      } else q('.kb-insp').innerHTML = '<span class="kb-muted">Chưa chọn tủ – bấm vào một tủ trên hình để sửa, chuột phải để đổi loại.</span>';
      // FIT chạy thử trước: chỉ hiện nút khi co được thật; còn thừa (toàn tủ nấc cố định / thiết bị) thì báo rõ thay vì nút bấm không ăn
      const ov = overOf(st), dry = ov.length ? autoFit(JSON.parse(JSON.stringify(st))) : null, can = dry && JSON.stringify(dry.walls) !== JSON.stringify(st.walls), left = dry ? overOf(dry) : [];
      const wn = warnings(st).concat(ov.length && (!can || left.length) ? ['Dãy thừa ' + Math.max(...(can ? left : ov)) + ' mm sau FIT – các tủ còn lại là phụ kiện / thiết bị nấc cố định (hoặc đã ghim rộng): bỏ bớt tủ, đổi cỡ hoặc bỏ ghim'] : []);
      U.show({warn: wn, fit: can && '⤢ FIT – co tủ cho vừa (thừa ' + Math.max(...ov) + ' mm' + (left.length ? ', co được ' + (Math.max(...ov) - Math.max(...left)) : '') + ')', svg: drawSvg(st, msel.length ? msel : sel, det, vl()), info: A.map(wi => [st.walls[wi], wi]).map(([w, wi]) => WN(wi) + ': ' + (wi >= 3 ? ['lo'] : ['lo', 'up']).map(r => { const left = limit(st, wi, r) - sum(w[r]); return (r === 'lo' ? 'dưới ' : 'trên ') + sum(w[r]) + '/' + limit(st, wi, r) + (left > 0 ? ' (trống ' + left + ')' : left < 0 ? ' (thừa ' + -left + ')' : ''); }).join(', ')).join(' · ')});
      let k = 0;
      q('.kb-sum').innerHTML = '<table class="kb-table"><thead><tr><th>#</th><th>Tường</th><th>Khu</th><th>Module</th><th>Rộng</th></tr></thead><tbody>' +
        A.flatMap(wi => ['lo', 'up'].flatMap(r => st.walls[wi][r].filter(x => x.t !== 'trong').map(x => '<tr class="kb-w' + wi + '"><td>' + (++k) + '</td><td>' + (wi >= 3 ? WN(wi) : wi + 1) + '</td><td>' + (r === 'lo' ? 'Dưới' : 'Trên') + '</td><td>' + TYPES[x.t].name + '</td><td>' + x.w + '</td></tr>'))).join('') + '</tbody></table>';
    }
    function commit() {
      msel = [];
      tidy(st);
      U.save(st);
      render();
    }
    // ô chỉnh tay tấm đang chọn (bấm tấm trên 3D). Số dương = kéo dài mép đó ra; tấm thêm thì mỗi lần nhập là dời thêm
    function panHtml(it) {
      const n = edN0(it.ed), off = n && it.ed._s && it.ed._s !== edSig(st, it), all = n ? '<button type="button" class="btn btn-outline btn-sm" data-edall title="Bỏ mọi chỉnh tay của tủ này (hiện lại tấm đã ẩn)">↺ Bỏ ' + n + ' chỉnh tay</button>' : '';
      const b = pan && model(st).find(q => q.m && q.m[0] === sel.wi && q.m[1] === sel.row && q.m[2] === sel.i && q.ek === pan);
      const warn = off ? '<span class="kb-ped-off">Chỉnh tay đang tắt vì đã đổi kiểu tủ / phủ-lọt – đổi lại thì hiện lại, hoặc bỏ hẳn:</span>' : '';
      const isoB = '<button type="button" class="btn btn-sm ' + (iso ? 'btn-primary' : 'btn-outline') + '" data-iso title="' + (iso ? 'Thoát chỉnh tấm, hiện lại cả bếp (Esc)' : 'Cô lập tủ này trong 3D để chọn / kéo từng tấm') + '">' + (iso ? '✓ Xong chỉnh tấm' : '✎ Chỉnh sửa tấm') + '</button>';
      if (!b) { pan = null; return '<span class="kb-muted kb-ped">' + isoB + (iso ? ' Bấm 1 tấm trong 3D, rồi kéo mặt tấm hoặc nhập số.' : '') + warn + '</span>' + all; }
      const e = pan[0] === '+' ? {} : it.ed?.[pan] || {}, I = (a, j, t) => '<input type="number" step="1" data-ed="' + a + j + '" value="' + ((e[a] || [0, 0])[j]) + '" title="' + t + '">', sz = a => Math.round(b[a][1] - b[a][0]);
      return '<div class="kb-ped"><b>✎ ' + b.n + (pan[0] === '+' ? '' : ' ' + pan.split('#')[1]) + '</b><span class="kb-muted">' + sz('u') + ' × ' + sz('y') + ' × ' + sz('v') + ' (dọc × cao × sâu)</span>' +
        '<label>Dọc tường ' + I('u', 0, 'Mép đầu (trái khi nhìn mặt đứng): + kéo dài ra, − thu vào') + I('u', 1, 'Mép cuối (phải): + kéo dài ra, − thu vào') + '</label>' +
        '<label>Cao ' + I('y', 0, 'Mép dưới: + hạ xuống, − nâng lên') + I('y', 1, 'Mép trên: + nâng lên, − hạ xuống') + '</label>' +
        '<label>Sâu ' + I('v', 0, 'Mép sau (sát tường): + lùi vào tường') + I('v', 1, 'Mép trước: + nhô ra') + '</label>' +
        '<button type="button" class="btn btn-outline btn-sm" data-edx>Ẩn tấm</button><button type="button" class="btn btn-outline btn-sm" data-eda title="Thêm 1 tấm giống tấm này, dời 100 dọc tường – rồi chỉnh tiếp">＋ Thêm tấm</button>' +
        isoB + (pan[0] === '+' ? '<button type="button" class="btn btn-outline btn-sm" data-edr>✕ Xoá tấm thêm</button>' : e.u || e.v || e.y ? '<button type="button" class="btn btn-outline btn-sm" data-edr>↺ Khôi phục tấm</button>' : '') + all + '</div>';
    }
    const rowFor = (t, hint) => { const g = TYPES[t].g; return g === 'up' ? 'up' : g === 'gap' ? hint || 'lo' : 'lo'; };
    function insert(t, wi, row, at) {
      if (wi >= 3 && row === 'up') return say('Bàn đảo không có tủ trên');
      const list = st.walls[wi][row];
      if (TYPES[t].corner) {
        const was = st.own?.a + '' + st.own?.b, i = placeCorner(st, wi, row, t, at);
        if (i < 0) return say('Tủ góc chỉ đặt ở góc bếp chữ L / U (tường có góc)');
        if (was !== st.own?.a + '' + st.own?.b) say('Đã chuyển tủ góc sang ' + WN(wi));
        sel = {wi, row, i}; cur = wi; return commit();
      }
      at = Math.min(at, list.length);
      list.splice(at, 0, m(t)); unshare(list, at);
      if (t === 'bo' && wi < 3) { const U = st.walls[wi].up, it = m('bot'); U.splice(at === 0 ? 0 : U.length, 0, it); fit(U, limit(st, wi, 'up'), [it]); }
      sel = {wi, row, i: at}; cur = wi;
      commit();
    }
    // đổi tủ đang chọn sang tủ góc: tủ góc bắt vào góc của tường, tủ đang chọn giữ nguyên
    function toCorner(t) {
      const i = placeCorner(st, sel.wi, sel.row, t, sel.i);
      if (i < 0) { say('Tủ góc chỉ đặt ở góc bếp chữ L / U (tường có góc)'); return render(); }
      sel = {wi: sel.wi, row: sel.row, i}; commit();
    }
    function delSel() {
      (msel.length ? msel : [sel]).slice().sort((a, b) => b.i - a.i).forEach(x => { unshare(st.walls[x.wi][x.row], x.i); st.walls[x.wi][x.row].splice(x.i, 1); });
      sel = null; commit();
    }
    function add(t) {
      const row = rowFor(t, sel?.wi === cur ? sel.row : ''), list = st.walls[cur][row];
      insert(t, cur, row, sel && sel.wi === cur && sel.row === row ? sel.i + 1 : list.length);
    }
    // toạ độ con trỏ trong lớp hình (mặt bằng / mặt đứng) -> {wi, along: mm dọc tường, h: mm cao (mặt đứng)}
    function locate(layer, e, wiHint) {
      const svg = layer.ownerSVGElement, pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(layer.getScreenCTM().inverse());
      if ((layer.dataset.layer || '').startsWith('elev')) return {wi: +layer.dataset.wall, along: p.x, h: st.ceil - p.y, p};
      // mặt bằng: dãy gần điểm nhất (out = 0 là nằm trong dải dãy đó)
      let best = null;
      for (const wi of act(st).filter(i => wiHint == null || i === wiHint)) {
        const f = frame(st, wi), rx = p.x - f.o[0], ry = p.y - f.o[1], u = rx * f.a[0] + ry * f.a[1], v = rx * f.d[0] + ry * f.d[1];
        const out = Math.max(0, -u - 150, u - st.walls[wi].len - 150) + Math.max(0, v - DLo(st) - 250, -v - (wi >= 3 ? 350 : 150));
        if (!best || out < best.out) best = {wi, along: u, h: 0, p, out};
      }
      return best;
    }
    // điểm thả nằm trên tường nào (chữ L kéo được sang tường vuông góc)
    function hit(e) {
      for (const layer of draw.querySelectorAll('[data-layer]')) {
        const a = locate(layer, e), {x, y} = a.p;
        if (layer.dataset.layer.startsWith('elev') ? x >= 0 && x <= st.walls[a.wi].len && y >= 0 && y <= st.ceil + 300
          : !a.out) return a;
      }
      return null;
    }
    // ---------- kéo tủ trên hình để đổi chỗ (mặt bằng và mặt đứng cùng chạy, tủ trên/dưới gắn theo) ----------
    // kéo mạch ghép ốp đá / kính: bắt mép tủ (trên hoặc dưới) trong 100 mm, không vượt mạch kề / đầu dãy
    // tay nắm ↔ đổi rộng: giữ cỡ trên màn hình bất kể phóng to; kéo ngang = đổi rộng liên tục (nhảy nấc phụ kiện)
    const fixWa = () => draw.querySelectorAll('.kb-wa').forEach(g => { const m = g.ownerSVGElement?.getScreenCTM(); if (m && m.a > 0) g.setAttribute('transform', 'translate(' + g.dataset.x + ' ' + g.dataset.y + ') scale(' + 1 / m.a + ')'); });
    new MutationObserver(fixWa).observe(draw, {childList: true, subtree: true, attributes: true, attributeFilter: ['viewBox']});
    let wd = null;
    // đường dẫn tạm khi hít: vạch dọc tại u trên mặt bằng + các mặt đứng của tường wi (dập khi render lại / thả chuột)
    const SNAP_PX = 8, snapTol = layer => SNAP_PX / (layer.getScreenCTM()?.a || 1);
    const snapOff = () => draw.querySelectorAll('.kb-snapl').forEach(x => x.remove());
    const snapOn = (wi, u) => { snapOff(); if (u == null) return; draw.querySelectorAll('[data-layer]').forEach(L => {
      const el = L.dataset.layer.startsWith('elev'); if (el && +L.dataset.wall !== wi) return; if (!el && L.dataset.layer !== 'plan') return;
      const f = frame(st, wi), [x0, y0] = el ? [u, 0] : at(f, u, -80), [x1, y1] = el ? [u, st.ceil] : at(f, u, DLo(st) + 80);
      L.insertAdjacentHTML('beforeend', '<line class="kb-snapl" x1="' + n(x0) + '" y1="' + n(y0) + '" x2="' + n(x1) + '" y2="' + n(y1) + '"/>'); }); };
    draw.addEventListener('pointerdown', e => {
      const h = e.button === 0 && sel && e.target.closest('.kb-wa');
      if (!h) return;
      e.stopPropagation(); e.preventDefault();
      wd = {x: e.clientX, k: 1 / h.ownerSVGElement.getScreenCTM().a, side: +h.dataset.wa, w: st.walls[sel.wi][sel.row][sel.i].w, r0: spans(st.walls[sel.wi][sel.row])[sel.i].x + st.walls[sel.wi][sel.row][sel.i].w, moved: false};
    }, true);
    addEventListener('pointermove', e => {
      if (!wd || !sel) return;
      if (!wd.moved && Math.abs(e.clientX - wd.x) < 5) return;
      wd.moved = true;
      const it = st.walls[sel.wi][sel.row][sel.i];
      let want = wd.w + wd.side * (e.clientX - wd.x) * wd.k;
      if (NOTCH(it.t)) { const sp = spans(st.walls[sel.wi][sel.row])[sel.i], Ws = TYPES[it.t].ws.map(v => ACC.has(it.t) ? v - 36 + lossOf(sp) : v); want = Ws.reduce((b, v) => Math.abs(v - want) < Math.abs(b - want) ? v : b, Ws[0]); } else want = Math.round(want / 10) * 10;
      // hít mép đang kéo vào điểm gần (≤ 8 px màn hình): tay nắm phải = mép phải, tay nắm trái = mép trái (mép phải đứng yên, tủ trái bù) nếu có tủ bù bên trái; phụ kiện chỉ chọn trong các nấc cho phép
      const sp0 = spans(st.walls[sel.wi][sel.row])[sel.i], pts = snapPts(st, sel.wi, sel.row, sel.i, tiedOf(st, sel.wi, sel.row, sel.i)), tol = snapTol(draw.querySelector('[data-layer]')), raw = wd.w + wd.side * (e.clientX - wd.x) * wd.k;
      const nbL = wd.side < 0 && nbOf(st, sel.wi, sel.row, sel.i, want - it.w, true), left = !!nbL && st.walls[sel.wi][sel.row].indexOf(nbL) < sel.i;
      // vị trí mép đang kéo ứng với rộng v: trái = r0 - v, phải = x + v
      const E = v => left ? wd.r0 - v : sp0.x + v;
      let at = null;
      if (NOTCH(it.t)) { const Ws = TYPES[it.t].ws.map(v => ACC.has(it.t) ? v - 36 + lossOf(sp0) : v), h = Ws.filter(v => Math.abs(v - raw) <= tol).map(v => [v, pts.edges.find(q => Math.abs(E(v) - q) <= .5)]).find(z => z[1] != null); if (h) { want = h[0]; at = h[1]; } }
      else { const p = snapPick({l: E(want), r: E(want)}, {edges: pts.edges, axes: []}, tol); if (p) { want = Math.round(want + (left ? -p.d : p.d)); at = p.at; } }
      if (want !== it.w) setW(want, left);
      snapOn(sel.wi, at);
    });
    addEventListener('pointerup', () => { if (!wd) return; snapOff(); const m = wd.moved; wd = null; if (m) { swallowClick = true; setTimeout(() => { swallowClick = false; }, 0); } });
    addEventListener('pointercancel', () => { wd = null; snapOff(); });
    let jd = null;
    draw.addEventListener('pointerdown', e => {
      const h = e.button === 0 && e.target.closest('[data-jk]');
      if (!h) return;
      e.stopPropagation(); e.preventDefault();
      const wi = +h.dataset.jw, k = h.dataset.jk;
      jd = {wi, k, i: +h.dataset.ji, h, layer: h.closest('[data-jl],[data-layer]'), list: allJ(st, wi, k), org: allJ(st, wi, k)[+h.dataset.ji]};
    }, true);
    addEventListener('pointermove', e => {
      if (!jd) return;
      const {wi, i, list} = jd, u = locate(jd.layer, e, wi).along, r = JK[jd.k].runs(st, wi).find(r => list[i] > r[0] && list[i] < r[1]) || [0, st.walls[wi].len];
      const edges = ['lo', 'up'].flatMap(k => spans(st.walls[wi][k]).flatMap(s => [s.x, s.x + s.w])), sn = edges.reduce((b, x) => Math.abs(x - u) < Math.abs(b - u) ? x : b, Infinity);
      const lo = Math.max(r[0], list[i - 1] ?? -Infinity) + 50, hi = Math.min(r[1], list[i + 1] ?? Infinity) - 50;
      list[i] = Math.round(Math.min(hi, Math.max(lo, Math.abs(sn - u) <= 100 ? sn : u)));
      if (jd.h.dataset.ax) { const [ax, ay] = jd.h.dataset.ax.split(',').map(Number), dd = list[i] - jd.org; jd.h.setAttribute('transform', 'translate(' + dd * ax + ' ' + dd * ay + ')'); }
      else jd.h.querySelectorAll('line').forEach(l => { l.setAttribute('x1', list[i]); l.setAttribute('x2', list[i]); });
      jd.moved = true;
    });
    addEventListener('pointercancel', () => { jd = null; render(); });
    addEventListener('pointerup', () => {
      if (!jd) return;
      const d = jd; jd = null;
      if (!d.moved) return;
      swallowClick = true; setTimeout(() => { swallowClick = false; }, 0);
      const J = JK[d.k], rs = J.runs(st, d.wi), keep = (J.store(st)[d.wi] || []).filter(x => !rs.some(r => x > r[0] + 1 && x < r[1] - 1));
      J.store(st)[d.wi] = d.list.concat(keep).sort((p, q) => p - q); commit();
    });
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
      { const sp = spans(st.walls[drag.wi][drag.row])[drag.i], p = snapPick({l: sp.x + drag.d, r: sp.x + sp.w + drag.d}, snapPts(st, drag.wi, drag.row, drag.i, drag.tied), snapTol(drag.layer)); if (p) drag.d += p.d; snapOn(drag.wi, p?.at); }   // hít mép / trục tủ vào điểm gần ≤ 8 px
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
      drag = null; snapOff();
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
      U.openMenu(step === 'w'
        ? '<div class="kb-menu-h">' + T.name + ' – chọn rộng (mm)</div><div class="kb-menu-ws">' + T.ws.map(v => '<button type="button" data-menu-w="' + v + '"' + (v === it.w ? ' class="is-on"' : '') + '>' + v + '</button>').join('') + '</div>'
        : '<div class="kb-menu-h">Đổi sang loại</div>' + Object.entries(TYPES).filter(([k, t]) => ROW_OK[sel.row].includes(t.g) && typeOk(st, it, k))
          .map(([k, t]) => '<button type="button" data-menu-type="' + k + '"' + (k === it.t ? ' class="is-on"' : '') + '>' + t.name + '<small>' + (t.ws.length > 1 ? t.ws[0] + '–' + t.ws.at(-1) : t.w) + '</small></button>').join(''), x, y);
    }
    const closeMenu = U.closeMenu;
    draw.addEventListener('contextmenu', e => {
      const g = e.target.closest('[data-m]');
      if (!g) return;
      e.preventDefault();
      sel = {wi: +g.dataset.wall, row: g.dataset.row, i: +g.dataset.i}; cur = sel.wi; msel = [];
      render();
      openMenu(e.clientX, e.clientY);
    });
    menu.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || !sel) return;
      const it = st.walls[sel.wi][sel.row][sel.i];
      if (b.dataset.menuType) {
        if (TYPES[b.dataset.menuType].corner) return toCorner(b.dataset.menuType), closeMenu();
        retype(it, b.dataset.menuType); commit();
        if (TYPES[it.t].ws.length > 1) openMenu(null, null, 'w'); else closeMenu();
      } else if (b.dataset.menuW) { resize(st, sel.wi, sel.row, sel.i, +b.dataset.menuW); commit(); closeMenu(); }
    });

    rootEl.addEventListener('click', e => {
      if (swallowClick) return;
      const t = e.target, b = t.closest('button');
      if (menu.contains(t)) return;
      if (b?.dataset.shape) {
        const k = b.dataset.shape;
        const S = {I: sample, L: sampleL, U: sampleU};
        if (S[k] && Object.values(S).some(f => encode(normalize({...f(), bs: st.bs})) === encode(st))) st = normalize({...S[k](), opt: st.opt, bs: st.bs}); else { st.shape = k; if (k === 'II') st.island = false; }
        if (k === 'U' && !st.walls[2].lo.length && !st.walls[2].up.length) st.walls[2] = EXTRA()[0];   // phương án cũ chưa có tường 3
        sel = null; return commit();
      }
      if (b?.dataset.cwt) { const c = (st.cw ||= [0, 0]); c[b.dataset.cwt] = c[b.dataset.cwt] ? 0 : 1; return commit(); }
      if (b?.dataset.ov) { st.own = {...st.own, [b.closest('[data-own]').dataset.own]: +b.dataset.ov}; sel = null; return commit(); }
      if (b?.dataset.act === 'island') { st.island = !st.island; if (st.island && !st.walls[3].lo.length) st.walls[3] = EXTRA()[1]; st.walls[4].len = st.walls[3].len; sel = null; return commit(); }
      if (b?.dataset.opt) { st.opt[b.dataset.opt] = b.dataset.v === '1'; return commit(); }
      if (b?.dataset.cur) { cur = +b.dataset.cur; return render(); }
      if (b?.dataset.add) return add(b.dataset.add);
      if (b?.dataset.act === 'matv') { matv = !matv; return render(); }
      if (b?.dataset.act === 'hinge') { SHOW_HL = !SHOW_HL; try { localStorage.setItem(KEY + '-ban-le', SHOW_HL ? '1' : '0'); } catch { /* chỉ phiên này */ } return render(); }
      if (b?.dataset.act === 'detail') { det = !det; try { localStorage.setItem(DKEY, det ? '1' : '0'); } catch { /* chỉ phiên này */ } return render(); }
      if (sel && b?.dataset.move) { const list = st.walls[sel.wi][sel.row], j = sel.i + +b.dataset.move; if (j < 0 || j >= list.length) return; unshare(list, sel.i); unshare(list, j); [list[sel.i], list[j]] = [list[j], list[sel.i]]; unshare(list, sel.i); unshare(list, j); sel.i = j; return commit(); }
      if (sel && (b?.hasAttribute('data-edx') || b?.hasAttribute('data-edr') || b?.hasAttribute('data-eda') || b?.hasAttribute('data-edall'))) { const it = st.walls[sel.wi][sel.row][sel.i];
        if (b.hasAttribute('data-edall')) { delete it.ed; pan = null; say('Đã bỏ mọi chỉnh tay của tủ này'); return commit(); }
        if (!pan) return; it.ed ||= {}; it.ed._s = edSig(st, it);
        if (b.hasAttribute('data-edx')) { if (pan[0] === '+') delete it.ed[pan]; else it.ed[pan] = {x: 1}; say('Đã ẩn tấm – bấm ↺ Bỏ chỉnh tay để hiện lại'); pan = null; }
        else if (b.hasAttribute('data-edr')) { delete it.ed[pan]; pan = null; }
        else { const q = model(st).find(q => q.m && q.m[0] === sel.wi && q.m[1] === sel.row && q.m[2] === sel.i && q.ek === pan); if (q) { const x0 = spans(st.walls[sel.wi][sel.row])[sel.i].x, k = '+' + (Math.max(0, ...Object.keys(it.ed).filter(k => k[0] === '+').map(k => +k.slice(1))) + 1);
          it.ed[k] = {n: q.n === 'Tấm thêm' || pan[0] === '+' ? q.n : q.n + ' thêm', k: ['body', 'front', 'cap', 'plinth', 'acc'].includes(q.k) ? q.k : 'body', u: [q.u[0] - x0 + 100, q.u[1] - x0 + 100], v: [...q.v], y: [...q.y]}; pan = k; say('Đã thêm tấm – chỉnh vị trí ở ô ✎'); } }
        if (!edN0(it.ed)) delete it.ed; return commit(); }
      const qc = e.target.closest?.('[data-qcopy]'); if (qc) { const tb = qTables(st).find(t => t.id === qc.dataset.qcopy); if (tb) navigator.clipboard?.writeText(tsv(tb)).then(() => say('Đã copy bảng "' + tb.t + '" – dán vào Excel (Ctrl+V)'), () => say('Không copy được – trình duyệt chặn clipboard')); return; }
      const pk = e.target.closest?.('[data-pk]'); if (pk) { const k = pk.dataset.pk, v = prompt('Mã cho "' + k + '" (để trống = xoá):', st.pk?.[k] || ''); if (v == null) return; st.pk = {...st.pk}; if (v.trim()) st.pk[k] = v.trim().slice(0, 60); else delete st.pk[k]; return commit(); }
      if (sel && b?.hasAttribute('data-iso')) { iso = !iso; pan = null; U.show3d(); render(); U.fit3(); return; }
      if (sel && b?.hasAttribute('data-dup')) { const list = st.walls[sel.wi][sel.row]; const cp = {...list[sel.i]}; delete cp.sh; list.splice(sel.i + 1, 0, cp); delete list[sel.i].sh; sel.i++; return commit(); }
      if (sel && b?.hasAttribute('data-del')) return delSel();
      if (sel && b?.hasAttribute('data-fill')) { const ix = msel.length ? msel.map(x => x.i) : [sel.i]; if (!spread(st, sel.wi, sel.row, ix)) say('Hàng này đã kín đúng chiều dài'); return commit(); }
      if (sel && b?.hasAttribute('data-even')) { even(st, sel.wi, sel.row, msel.map(x => x.i)); return commit(); }
      if (sel && b?.hasAttribute('data-axis')) { if (!axisAlign(st, sel.wi, msel.filter(x => x.row === 'lo').map(x => x.i), msel.filter(x => x.row === 'up').map(x => x.i))) say('Chọn ít nhất 1 tủ dưới và 1 tủ trên'); return commit(); }
      if (sel && b?.hasAttribute('data-std')) { const f = stdFit(st, sel.wi, sel.row, [sel.i]); say('Về nấc phụ kiện chuẩn' + (f.to ? ' · ' + (f.v > 0 ? 'dư ' : 'thiếu ') + Math.abs(f.v) + ' mm dồn vào ' + f.to : '') + (f.d ? ' · còn lệch ' + f.d + ' mm: không có chậu / cánh mở / tủ góc để dồn' : '')); return commit(); }
      if (sel && b?.hasAttribute('data-share')) {
        const row = st.walls[sel.wi][sel.row], ix = msel.map(x => x.i).sort((p, q) => p - q), pr = ix.slice(0, -1).filter(i => canShare(row[i], row[i + 1])), on = !pr.every(i => row[i].sh);
        pr.forEach(i => { if (on) row[i].sh = 1; else delete row[i].sh; });
        const f = stdFit(st, sel.wi, sel.row, ix);
        say((on ? 'Gộp hồi ' + pr.length + ' chỗ (bớt ' + pr.length + ' tấm hồi)' : 'Bỏ gộp hồi') + (f.to ? ' · phụ kiện giữ lòng chuẩn, ' + (f.v > 0 ? 'dư ' : 'thiếu ') + Math.abs(f.v) + ' mm dồn vào ' + f.to : '') + (f.d ? ' · còn lệch ' + f.d + ' mm: không có chậu / cánh mở / tủ góc để dồn' : ''));
        return commit();
      }
      if (sel && b?.hasAttribute('data-merge')) { const i = merge(st, sel.wi, sel.row, msel.map(x => x.i)); if (i >= 0) sel = {wi: sel.wi, row: sel.row, i}; return commit(); }
      if (b?.dataset.mat) {
        const k = b.dataset.mat, label = MATS.find(x => x[0] === k)[1];
        loadLib().then(() => root.GDHomeAssets[k === 'st' ? 'pickLibrary' : 'pickWood'](b, {...(k === 'st' ? {groupName: 'Đá', title: 'Vật liệu đá · Mặt đá'} : {title: 'Mã gỗ · ' + label}), onPick: it => {
          if (!it) return;
          st.mat[k] = normMat({[k]: {n: [it.code, it.name].filter(Boolean).join(' ') || it.brand || (k === 'st' ? 'Đá' : 'Mã gỗ'), a: it.full || '', h: it.hex || ''}})[k];
          commit();
        }})).catch(err => say(err.message));
        return;
      }
      if (b?.hasAttribute('data-ixmid')) { st.ix = null; const I = islX(st); say('Đảo ở giữa: lối đi 2 đầu ' + I.l + ' / ' + I.r + ' mm'); return commit(); }
      if (b?.dataset.act === 'fit') { autoFit(st); return commit(); }
      const wa = t.closest('[data-wa]');
      if (wa && sel) { const r = wa.getBoundingClientRect(), grow = (+wa.dataset.wa > 0) === (e.clientX > r.left + r.width / 2); setW(st.walls[sel.wi][sel.row][sel.i].w + (grow ? 50 : -50)); return; }
      const g = t.closest('[data-m]');
      if (g) {
        const s = {wi: +g.dataset.wall, row: g.dataset.row, i: +g.dataset.i};
        if ((e.ctrlKey || e.metaKey) && sel && sel.wi === s.wi) {   // chọn nhiều: cùng tường, được lẫn tủ trên + tủ dưới
          const list = C.toggle(msel.length ? msel : [sel], s, (a, b) => a.i === b.i && a.row === b.row);
          msel = list.length > 1 ? list : []; sel = list.at(-1) || null;
        } else { msel = []; sel = s; }
        cur = s.wi; return render();
      }
      const layer = t.closest('[data-layer^=elev]');
      if (layer && cur !== +layer.dataset.wall) cur = +layer.dataset.wall;
      // bấm vùng trắng của bản vẽ -> bỏ chọn
      if (draw.contains(t) && !b && !t.closest('input, select, textarea, a, label') && (sel || msel.length)) { sel = null; msel = []; }
      else if (!layer) return;
      render();
    });
    // Esc -> bỏ chọn (không cướp Esc của ô nhập / hộp thoại đang mở)
    addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !rootEl.offsetParent || !(sel || msel.length) || !dlg.hidden || e.target.closest?.('input, select, textarea, [contenteditable]')) return;
      if (iso) { iso = false; pan = null; render(); U.fit3(); return; }   // Esc: thoát chỉnh tấm trước, lần nữa mới bỏ chọn
      sel = null; msel = []; render();
    });
    rootEl.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.len) { st.walls[t.dataset.len].len = clamp(t.value, 600, 9000); return commit(); }
      if (t.dataset.end) { (st.ends ||= [0, 0, 0])[t.dataset.end] = +t.value & 3; return commit(); }
      if (t.hasAttribute('data-aisle')) { st.aisle = clamp(t.value, 800, 3000); return commit(); }
      if (t.hasAttribute('data-ix')) { st.ix = t.value === '' ? null : clamp(t.value, 0, 9000); return commit(); }
      if (t.hasAttribute('data-ceil')) { st.ceil = clamp(t.value, M0.ceilMin, M0.ceilMax); return commit(); }
      if (t.hasAttribute('data-bsc')) { st.bs.c = /^#[0-9a-f]{6}$/i.test(t.value) ? t.value : ''; return commit(); }
      if (t.hasAttribute('data-bs')) { st.bs.k = clamp(t.value, 0, 3); return commit(); }
      if (t.dataset.bsk) { const [a, z] = {h: [300, 1200], tw: [50, 1200], th: [50, 1200], m: [0, 10]}[t.dataset.bsk]; st.bs[t.dataset.bsk] = clamp(t.value, a, z); return commit(); }
      if (t.dataset.ctj) { st.ct.j[t.dataset.ctj] = mmList(t.value).slice(0, 10).map(x => clamp(x, 0, 9000)).sort((p, q) => p - q); return commit(); }
      if (t.dataset.bsj) { st.bs.j[t.dataset.bsj] = String(t.value).split(/[,;\s]+/).filter(Boolean).slice(0, 10).map(x => clamp(x, 0, 9000)).sort((p, q) => p - q); return commit(); }
      // tủ lạnh: nhập rộng tủ lạnh -> thùng tràn ra theo (2 hồi + 2 khe), tủ trên gắn gióng theo
      if (sel && t.hasAttribute('data-fw')) { resize(st, sel.wi, sel.row, sel.i, clamp(t.value, 400, 1500) + FPAD); return commit(); }
      if (sel && t.hasAttribute('data-mt')) { const it = st.walls[sel.wi][sel.row][sel.i]; if (+t.value) it.mt = +t.value; else delete it.mt; return commit(); }
      if (sel && t.hasAttribute('data-pin')) { const it = st.walls[sel.wi][sel.row][sel.i]; if (t.checked) it.fix = 1; else delete it.fix; return commit(); }
      if (sel && t.hasAttribute('data-fd')) { st.walls[sel.wi][sel.row][sel.i].d = clamp(t.value, 400, 1000); return commit(); }
      if (sel && t.hasAttribute('data-fpaste')) {
        const z = parseSize(t.value), it = st.walls[sel.wi][sel.row][sel.i];
        if (!z) return say('Chưa đọc được kích thước – cần đủ 3 số ngang, sâu, cao.');
        resize(st, sel.wi, sel.row, sel.i, clamp(z.w, 400, 1500) + FPAD); it.h = clamp(z.h, 1200, 2300); it.d = clamp(z.d, 400, 1000);
        say('Tủ lạnh ' + z.w + ' × ' + z.d + ' × ' + z.h + ' mm (ngang × sâu × cao)'); return commit();
      }
      if (sel && (t.dataset.eq != null || t.hasAttribute('data-eqpaste'))) {   // thiết bị mặt đá: ô nhận chữ dán từ web
        const it = st.walls[sel.wi][sel.row][sel.i], k = eqOf(it), v = mmList(t.value);
        if (t.dataset.eq != null) { const i = +t.dataset.eq; v.slice(0, +t.dataset.eqn || 1).forEach((x, j) => { k[i + j] = x; }); }
        else { const z = parseEq(t.value, TYPES[it.t].top); if (!z) return say('Chưa đọc được kích thước – cần số rộng × sâu (mm / cm).'); z.forEach((x, i) => { if (x) k[i] = x; }); }
        it.k = k.map(x => clamp(x, 20, 1500)); return commit();
      }
      if (sel && t.hasAttribute('data-fh')) { st.walls[sel.wi][sel.row][sel.i].h = clamp(t.value, 1200, 2300); return commit(); }
      if (t.hasAttribute('data-gap')) { st.opt.gap = +t.value; return commit(); }
      if (t.hasAttribute('data-tn')) { st.opt.tn = +t.value; return commit(); }
      if (sel && pan && t.dataset.ed) { const it = st.walls[sel.wi][sel.row][sel.i], a = t.dataset.ed[0], j = +t.dataset.ed[1], v = Math.max(-5000, Math.min(5000, Math.round(+t.value || 0)));
        it.ed ||= {}; it.ed._s = edSig(st, it);
        if (pan[0] === '+') { const e = it.ed[pan]; if (e) { if (j) e[a][1] += v; else e[a][0] -= v; } }   // tấm thêm: dời thêm từ vị trí hiện tại
        else { const e = it.ed[pan] ||= {}; e[a] = [(e[a] || [0, 0])[0], (e[a] || [0, 0])[1]]; e[a][j] = v; if (!e[a][0] && !e[a][1]) delete e[a]; if (!Object.keys(e).length) delete it.ed[pan]; }
        if (!edN0(it.ed)) delete it.ed; return commit(); }
      if (t.hasAttribute('data-hs')) { st.opt.hs = +t.value; return commit(); }
      if (sel && t.hasAttribute('data-dwm')) { const it = st.walls[sel.wi][sel.row][sel.i]; it.mc = t.value.trim().slice(0, 60); if (!it.mc) delete it.mc; const k = dwKinds(dwText(st, it)); if (!k.includes(it.t)) retype(it, k[0]); return commit(); }
      if (sel && t.hasAttribute('data-type')) { if (TYPES[t.value].corner) return toCorner(t.value); retype(st.walls[sel.wi][sel.row][sel.i], t.value); return commit(); }
      if (sel && t.hasAttribute('data-w')) {
        const [it, want] = setW(t.value);
        // không giữ được số nhập (tủ góc dưới cỡ nhỏ nhất, khe < 200 cạnh giá bát / hút mùi tự lấp…): báo lý do thay vì im lặng trả số cũ
        if (it.w !== want) say('Rộng tự căn về ' + it.w + ' mm: ' + (NOTCH(it.t) ? 'phụ kiện / thiết bị chỉ có nấc ' + TYPES[it.t].ws.join(' / ') + (ACC.has(it.t) ? ' (lòng = nấc - 36)' : '') : TYPES[it.t].corner ? 'tủ góc không nhỏ hơn cỡ tối thiểu' : 'khe lẻ < 200 cạnh giá bát / hút mùi / tủ góc được lấp vào tủ này – chỉnh tủ bên cạnh hoặc thêm khoảng trống ≥ 200'));
        return;
      }
    });
    render();
    return {get state() { return st; }};
  }

  // Tự soát 2D – 3D: trả danh sách sai lệch giữa khối 3D (model) và mặt đứng trích ra (rỗng = khớp).
  // Kiểm: dày đá 20 + kẹp lợi 20 · không khối mặt nào nhô ra trước mặt cánh của hàng · tay nắm 3D có kí hiệu 2D cùng kiểu ·
  // cánh / mặt ngăn kéo / đá có hình 2D cùng x, rộng, cao (±1) · hình 2D không sinh từ khối nào · đá vẽ sau cùng (không bị tủ bên cạnh đè)
  function audit(st) {
    const out = [], M = model(st), C = st.ceil, E = 1;
    const say = s => { if (!out.includes(s)) out.push(s); };
    const tag = b => (b.n || '?') + (b.m ? ' [t' + (b.m[0] + 1) + ' ' + b.m[1] + ' #' + (b.m[2] + 1) + ']' : '');
    // đá 20 + kẹp lợi 20 (không có khối đá đặc 40)
    for (const b of M) if (b.k === 'stone' && !b.pl) { const h = b.y[1] - b.y[0]; if (b.n === 'Đá' ? h !== 20 : b.n === 'Kẹp lợi' ? h !== 20 && !(b.u[1] - b.u[0] <= 20 || b.v[1] - b.v[0] <= 20) : h >= 40) say('Đá: ' + tag(b) + ' dày ' + h + ' (phải 20 + kẹp lợi 20)'); }
    // mặt phẳng cánh của hàng = cánh nhô nhất; nẹp / ván che / mặt khác không nhô hơn
    const face = {};
    for (const b of M) if (b.k === 'front' && b.m && !b.glass) { const k = b.w + b.m[1]; face[k] = Math.max(face[k] ?? 0, b.v[1]); }
    for (const b of M) { const k = b.w + (b.m?.[1] || ''); if (b.m && face[k] !== undefined && (b.k === 'front' || FACE.test(b.n)) && b.n !== 'Đợt ngang' && b.v[1] > face[k] + .5) say('Nhô trước mặt cánh: ' + tag(b) + ' v=' + b.v[1] + ' > ' + face[k]); }
    // phủ / lọt: phủ -> hồi, nóc, đáy, giằng dừng sau mặt sau cánh và hồi không lộ trước cánh (quá khe); lọt -> các tấm đó phẳng mặt cánh, cánh nằm trong lòng giữa 2 hồi, khe vừa
    { const lot = !!st.opt?.lot, tl = b => TYPES[st.walls[b.w]?.[b.m[1]]?.[b.m[2]]?.t]?.g === 'tall', cab = {}, mn = b => Math.min(...b.u), mx = b => Math.max(...b.u), ov = (a, b) => Math.min(a.y[1], b.y[1]) - Math.max(a.y[0], b.y[0]);
      for (const b of M) if (b.m) (cab[b.w + '|' + b.m.join('|')] ||= []).push(b);
      const row = {}; for (const b of M) if (b.m) (row[b.w + '|' + b.m[1]] ||= []).push(b);
      for (const g of Object.values(cab)) {
        const D = g.filter(b => b.k === 'front' && /^(Cánh|Mặt)/.test(b.n) && !/lõi/.test(b.n) && !b.glass); if (!D.length) continue;
        const CB = Math.min(...D.map(b => b.v[0])), FV = Math.max(...D.map(b => b.v[1])), R = row[D[0].w + '|' + D[0].m[1]];
        for (const b of g) if (/^(Hồi|Nóc|Đáy|Giằng trước)$/.test(b.n) && b.k === 'body') {
          if ((!lot || tl(b)) && b.v[1] > CB + .5 && !(b.n === 'Hồi' && !D.some(q => Math.min(q.u[1], b.u[1]) - Math.max(q.u[0], b.u[0]) > .5))) say('Phủ: ' + tag(b) + ' nhô trước mặt sau cánh (v=' + b.v[1] + ' > ' + CB + ')');
          if (lot && !tl(b) && b.v[1] < FV - .5 && !g.some(q => q.n === b.n && q.v[1] >= FV - .5 && q.y[0] < b.y[1] + .5 && q.y[1] > b.y[0] - .5)) say('Lọt: ' + tag(b) + ' lùi sau mặt cánh (v=' + b.v[1] + ' < ' + FV + ')'); }
        for (const h of g) if (h.hoi && !lot && h.v[1] <= CB + .5) {   // hồi phủ: bề ngang hồi phải nằm sau cánh / lợi gỗ / ván che / nẹp (chừa khe ≤ 3)
          const cv = R.filter(q => q.m && q.v[0] >= h.v[1] - .5 && q.v[1] > h.v[1] && ov(h, q) >= 50 && (q.k === 'front' && /^(Cánh|Mặt|Ván bù)/.test(q.n) || /^(Lợi gỗ|Ván che góc|Nẹp góc|Nẹp giáp tường)$/.test(q.n))).map(q => [mn(q) - 2, mx(q) + 2]).sort((p, q) => p[0] - q[0]);
          for (const q of R) if (q.n === 'Lợi gỗ' && q.m && q.m[2] !== h.m[2] && (Math.abs(mx(q) - mn(h)) < 40 || Math.abs(mn(q) - mx(h)) < 40) && ov(h, q) >= 50) say('Phủ: lợi gỗ chen giữa 2 tủ kề, cánh phải phủ hồi ' + tag(h));
          let at = mn(h); for (const [a, b] of cv) if (b > at && a <= at + .01) at = b;
          if (at < mx(h) - .5 && cv.length) say('Phủ: hồi lộ trước cánh ' + tag(h) + ' u ' + Math.round(at) + '–' + Math.round(mx(h))); }
        if (lot) for (const d of D.filter(d => !tl(d))) for (const p of g) if (/^(Đáy|Đáy gỗ lắp hút mùi|Nóc|Giằng trước|Đợt cố định)$/.test(p.n) && p.k === 'body' && p.v[1] > d.v[0] + .5 && mn(p) < mx(d) - 1 && mx(p) > mn(d) + 1) {   // lọt: cánh không đè đáy / nóc / giằng / đợt, khe tới tấm ≤ 3
          const ga = d.y[0] - p.y[1], gb = p.y[0] - d.y[1];
          if (Math.min(d.y[1], p.y[1]) - Math.max(d.y[0], p.y[0]) > .5) say('Lọt: cánh đè lên ' + p.n.toLowerCase() + ' ' + tag(d)); else if (!st.opt?.khe && (ga > 3.5 && ga <= 22 && p.n !== 'Nóc' || gb > 3.5 && gb <= 22 && p.n !== 'Đáy')) say('Lọt: khe cánh – ' + p.n.toLowerCase() + ' quá rộng ' + tag(d) + ' (' + Math.round(Math.max(ga, gb) * 10) / 10 + ')'); }
        if (lot) for (const d of D.filter(d => !tl(d))) { const H2 = R.filter(h => h.hoi && ov(d, h) >= 50), L = H2.filter(h => mx(h) <= mn(d) + .5), Rr = H2.filter(h => mn(h) >= mx(d) - .5), lim = st.opt?.khe ? 12 : 22;   // lọt: cánh không đè hồi, khe tới hồi gần nhất ≤ 3
          const gl = L.length ? mn(d) - Math.max(...L.map(mx)) : 0, gr = Rr.length ? Math.min(...Rr.map(mn)) - mx(d) : 0;
          if (H2.some(h => mn(d) < mx(h) - .5 && mx(d) > mn(h) + .5)) say('Lọt: cánh đè lên hồi ' + tag(d)); else if (gl > 3.5 && gl <= lim || gr > 3.5 && gr <= lim) say('Lọt: khe cánh – hồi quá rộng ' + tag(d) + ' (' + Math.round(Math.max(gl, gr) * 10) / 10 + ')'); }
      } }
    const num = s => (s.match(/-?[\d.]+/g) || []).map(Number);
    for (const det of [true, false]) for (const wi of act(st)) {
      const svg = elevBody(st, wi, null, det, M).replace(/<g class="kb-secg">.*?<\/g>/g, ''), el = [], mk = [], Y = y => C - y;   // bỏ mặt cắt nhỏ ở góc (trích từ khối tường kia)
      const re = /<(rect|path|line|circle)\b([^>]*?)\/?>/g; let m, idx = 0;
      while ((m = re.exec(svg))) { const a = m[2], g = k => (new RegExp('(?:^| )' + k + '="([^"]*)"').exec(a) || [])[1], cls = g('class') || '', i = idx++;
        if (m[1] === 'rect') { const x = +g('x'), y = +g('y'), w = +g('width'), h = +g('height'); el.push({t: 'rect', cls, x, y, x1: x + w, y1: y + h, i}); if (/kb-knob/.test(cls)) mk.push({s: /kb-cup/.test(cls) ? 'cup' : 'sq', x: x + w / 2, y: y + h / 2}); }
        else if (m[1] === 'circle') mk.push({s: 'rd', x: +g('cx'), y: +g('cy')});
        else if (m[1] === 'line' && /kb-handle/.test(cls)) mk.push({s: 'bar', x: (+g('x1') + +g('x2')) / 2, y: (+g('y1') + +g('y2')) / 2});
        else if (m[1] === 'path') { const p = num(g('d') || ''), xs = p.filter((_, j) => j % 2 === 0), ys = p.filter((_, j) => j % 2); if (p.length > 3 && !/kb-sym/.test(cls)) el.push({t: 'path', cls, x: Math.min(...xs), y: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), i, pts: xs.map((v, j) => [v, ys[j]])}); } }
      const same = (e, x0, y0, x1, y1) => Math.abs(e.x - x0) <= E && Math.abs(e.x1 - x1) <= E && Math.abs(e.y - Y(y1)) <= E && Math.abs(e.y1 - Y(y0)) <= E;
      const W = M.filter(b => b.w === wi && b.k !== 'wall');
      for (const b of W) {
        let [u0, u1] = [Math.min(...b.u), Math.max(...b.u)];
        const [y0, y1] = b.y;
        if (/^Tay nắm/.test(b.n) && b.hk) {
          if (!det) { /* mặt đứng gọn vẫn vẽ tay nắm */ }
          const s = b.hk === 'bar' ? 'bar' : b.hk === 'cup' ? 'cup' : b.rd ? 'rd' : 'sq', cx = (u0 + u1) / 2, cy = Y((y0 + y1) / 2);
          if (!mk.some(q => q.s === s && Math.abs(q.x - cx) <= E && Math.abs(q.y - cy) <= E)) say('Tay nắm ' + tag(b) + ' (' + b.hk + (b.rd ? ' tròn' : '') + ') không có kí hiệu 2D cùng kiểu');
        } else if (b.fp || b.fh) {   // mảnh đa giác / pano phẳng: hình 2D phải có đúng các đỉnh của khối (trừ khi bị che)
          const P = b.fp ? b.fp.u : [[u0, y0], [u1, y0], [u1, y1], [u0, y1], ...[[b.fh.u[0], b.fh.y[0]], [b.fh.u[1], b.fh.y[0]], [b.fh.u[1], b.fh.y[1]], [b.fh.u[0], b.fh.y[1]]]];
          const hid = W.some(q => q !== b && q.v[1] > b.v[1] && q.k !== 'acc' && !/^Tay nắm/.test(q.n) && Math.min(...q.u) <= u0 + .5 && Math.max(...q.u) >= u1 - .5 && q.y[0] <= y0 + .5 && q.y[1] >= y1 - .5);
          if (!hid && !el.some(e => e.t === 'path' && e.pts && e.pts.length === P.length && P.every(p => e.pts.some(q => Math.abs(q[0] - p[0]) <= E && Math.abs(q[1] - Y(p[1])) <= E)))) say('Mặt đứng ' + (det ? '(chi tiết)' : '(gọn)') + ': hình 2D không trùng đa giác khối ' + tag(b));
        } else if ((b.k === 'front' && b.m && !b.glass && !/lõi/.test(b.n) || b.k === 'stone' && !b.pl) && !el.some(e => same(e, u0, y0, u1, y1))) {
          const hid = W.some(q => q !== b && q.v[1] > b.v[1] && q.k !== 'acc' && !/^Tay nắm/.test(q.n) && Math.min(...q.u) <= u0 + .5 && Math.max(...q.u) >= u1 - .5 && q.y[0] <= y0 + .5 && q.y[1] >= y1 - .5);
          if (!hid) say('Không thấy trên mặt đứng ' + (det ? '(chi tiết)' : '(gọn)') + ': ' + tag(b) + ' ' + Math.round(u0) + '–' + Math.round(u1) + ' × ' + y0 + '–' + y1);
        }
      }
      // hình 2D không sinh từ khối: bỏ nền tường, khung tủ / vùng chọn, ô góc (chế độ gọn), dải LED
      for (const e of el) if (e.t === 'rect' && !/kb-wall|kb-box|kb-hitbox|kb-ledglow|kb-blind(?!.*kb-door)/.test(e.cls) && !W.some(b => same(e, Math.min(...b.u), b.y[0], Math.max(...b.u), b.y[1]))) say('Hình 2D không sinh từ khối 3D ' + (det ? '(chi tiết)' : '(gọn)') + ': tường ' + (wi + 1) + ' ' + e.cls + ' x ' + Math.round(e.x) + '–' + Math.round(e.x1) + ' y ' + Math.round(e.y) + '–' + Math.round(e.y1));
      // đá vẽ sau mọi tấm / hồi tủ chồng lên nó
      for (const s of el.filter(e => e.t === 'rect' && /kb-top/.test(e.cls))) for (const e of el) if (e.i > s.i && e.t === 'rect' && !/kb-top|kb-box|kb-hitbox|kb-wall|kb-door|kb-ledglow|kb-blind/.test(e.cls) && e.x < s.x1 - 1 && e.x1 > s.x + 1 && e.y < s.y1 - 1 && e.y1 > s.y + 1) say('Tấm bị vẽ đè lên đá (mặt đứng): ' + e.cls + ' x ' + Math.round(e.x) + '–' + Math.round(e.x1) + ' y ' + Math.round(e.y) + '–' + Math.round(e.y1));
    }
    // mặt bằng: mỗi tấm Đá của khối 3D có đúng 1 viền đá cùng hình bao (đa giác bo góc / đảo đá đua), không viền thừa
    { const pn = planBody(st, null, true, M), re = /<(rect|path)\b([^>]*?)\/?>/g, bb = []; let m;
      while ((m = re.exec(pn))) if (/kb-ctop/.test(m[2])) { const a = m[2], g = k => (new RegExp('(?:^| )' + k + '="([^"]*)"').exec(a) || [])[1]; if (m[1] === 'rect') bb.push([+g('x'), +g('y'), +g('x') + +g('width'), +g('y') + +g('height')]); else { const p = num(g('d')), xs = p.filter((_, j) => j % 2 === 0), ys = p.filter((_, j) => j % 2); bb.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]); } }
      const D3 = M.filter(b => b.k === 'stone' && b.n === 'Đá');
      for (const b of D3) if (!bb.some(q => Math.abs(q[0] - b.x[0]) <= E && Math.abs(q[2] - b.x[1]) <= E && Math.abs(q[1] - b.z[0]) <= E && Math.abs(q[3] - b.z[1]) <= E)) say('Mặt bằng: không có viền đá trùng tấm Đá ' + tag(b) + ' x ' + Math.round(b.x[0]) + '–' + Math.round(b.x[1]) + ' z ' + Math.round(b.z[0]) + '–' + Math.round(b.z[1]));
      if (bb.length !== D3.length) say('Mặt bằng: ' + bb.length + ' viền đá nhưng khối 3D có ' + D3.length + ' tấm Đá'); }
    for (const m of physics(M)) say(m);   // luật vật lí: không chồng, liên kết >= 2 (tu-core.js physics)
    return out;
  }

  const api = {qTables, equip, tsv, HS, DW, dwKinds, DLo, OV, TYPES, H, D, FPAD, SHAPES, act, cs, ce, cE, vS, frame, islX, drawSvg, cadScript, dim, chainH, chainV, uniq, zoomPan, snapPts, snapPick, lv, parseSize, parseEq, parseEqLines, eqPrompt, normEqt, eqOf, stats, statsHtml, snapGaps, sample, sampleL, sampleU, audit, normalize, merge, even, spread, model, placeCorner, autoFit, encode, decode, warnings, summary, qty, limit, indexAt, move, retype, fit, fixCorner, tiedOf, relocate, resize, axisAlign, stdFit, mount};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.GDKitchen = api;
    // trang khách /tu-bep tự gắn khi tải xong
    document.addEventListener('DOMContentLoaded', () => { const el = document.getElementById('kb-root'); if (el) mount(el, {mode: 'client'}); });
  }
})(typeof window !== 'undefined' ? window : globalThis);
