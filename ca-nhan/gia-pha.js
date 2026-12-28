// Cây gia phả. Phần tính cây (GP) không đụng tới trang nên test được bằng Node
(() => {
  const TINH = typeof module === 'object' && module.exports ? require('./gia-pha-tinh.js') : window.GDHomeGiaPha;
  const W = 150, H = 76, PAD = 40;
  // khoảng cách: gap = vợ chồng, sib = anh em, far = 2 nhánh cạnh nhau ở các đời dưới, row = từ đời này sang đời kia
  const SPACE = {sat: {gap: 4, sib: 12, far: 20, row: 134}, roi: {gap: 24, sib: 32, far: 64, row: 172}};
  // xem ngang: mỗi đời 1 cột từ trái sang, anh em xếp từ trên xuống, vợ / chồng đứng bên phải; col = khe giữa 2 cột
  const FLAT = {sat: {gap: 4, sib: 8, far: 14, col: 46}, roi: {gap: 16, sib: 26, far: 44, col: 90}};
  const yearOf = s => /\d{4}/.exec(s || '')?.[0] || '';
  function index(data) {
    const by = new Map(data.people.map((p, i) => [p.id, {...p, i}]));
    const mates = new Map(), children = new Map(), add = (map, id, v) => map.get(id)?.push(v) || map.set(id, [v]);
    for (const [a, b] of data.couples) { add(mates, a, b); add(mates, b, a); }
    for (const p of by.values()) for (const id of p.parents) add(children, id, p);
    TINH.number(by);   // p.seq = con thứ mấy, tự đánh số khi chưa ghi
    return {by, spouses: id => mates.get(id) || [], kids: id => children.get(id) || []};
  }
  // Xếp 1 cây từ người đứng đầu: mỗi đời 1 hàng, vợ / chồng đứng cạnh, con nằm dưới, theo từng bà rồi thứ tự con, năm sinh
  function layout(data, root, ix = index(data), by1 = () => 0, {gap: GAP, sib: SIB, far, row: ROW, col: COL} = SPACE.sat) {
    const wide = [], half = (COL ? H : W) / 2;   // wide[đời] = có vợ / chồng đứng cạnh
    const {by, spouses, kids} = ix, cards = [], lines = [], placed = new Set();
    const order = (a, b) => by1(a, b) || (a.seq || 99) - (b.seq || 99) || (yearOf(a.birth) || 9999) - (yearOf(b.birth) || 9999) || a.i - b.i;
    function build(id, depth = 0) {
      placed.add(id);
      const mates = spouses(id).filter(s => !placed.has(s)); mates.forEach(s => placed.add(s)); wide[depth] ||= mates.length > 0;
      const side = k => mates.findIndex(m => k.parents.includes(m));   // -1 = chưa ghi cha / mẹ còn lại
      // con riêng của vợ / chồng (chỉ ghi 1 cha hoặc mẹ) cũng nằm dưới người đó
      const children = [...kids(id), ...mates.flatMap(m => kids(m).filter(k => k.parents.length === 1))].filter(k => !placed.has(k.id)).sort((a, b) => side(a) - side(b) || order(a, b)).map(k => placed.has(k.id) ? null : {...build(k.id, depth + 1), side: side(k)}).filter(Boolean);
      const own = COL ? Math.max(1, mates.length) * (H + GAP) - GAP : W + mates.length * (W + GAP), node = {id, mates, children, own, low: [0], high: [own]};
      if (!children.length) return node;
      pack(children);
      const last = children.at(-1), move = (own - last.at - last.own) / 2, reach = [stem(node, -1), ...children.map(c => { c.at += move; return stem(node, c.side); }), ...children.map(c => c.at + half)];
      node.low[1] = Math.min(...reach); node.high[1] = Math.max(...reach);
      for (const c of children) c.low.forEach((v, k) => { node.low[k + 2] = Math.min(node.low[k + 2] ?? Infinity, c.at + v); node.high[k + 2] = Math.max(node.high[k + 2] ?? -Infinity, c.at + c.high[k]); });
      return node;
    }
    // chỗ đường nối xuống con bắt đầu, tính từ mép trái (xem ngang: mép trên) ô người chồng (vợ) đứng đầu
    const stem = (node, side) => COL ? (side >= 0 ? side * (H + GAP) + half : node.mates.length ? H + GAP / 2 : half) : side < 0 ? W / 2 : (side + 1) * (W + GAP) - GAP / 2;
    // Ghép các nhánh anh em sát nhau theo từng tầng (low / high = mép trái / phải của nhánh ở mỗi tầng: ô, đường nối, ô…), nhánh ngắn lọt vào chỗ trống cạnh nhánh dài.
    // Dồn hết sang trái rồi hết sang phải, lấy giữa: vẫn không đè nhau mà khoảng cách đều
    function pack(list) {
      const gap = k => k ? far : SIB, left = []; let wall = [];
      list.forEach((c, i) => { left[i] = Math.max(0, ...c.low.map((v, k) => k in wall ? wall[k] + gap(k) - v : 0)); c.high.forEach((v, k) => { wall[k] = Math.max(wall[k] ?? -Infinity, left[i] + v); }); });
      wall = [];
      for (let i = list.length - 1; i >= 0; i--) {
        const c = list[i], right = wall.length ? Math.min(...c.high.map((v, k) => k in wall ? wall[k] - gap(k) - v : Infinity)) : left[i];
        c.low.forEach((v, k) => { wall[k] = Math.min(wall[k] ?? Infinity, right + v); });
        c.at = (left[i] + right) / 2;
      }
      const first = list[0].at; for (const c of list) c.at -= first;
    }
    function place(node, x, depth) {
      const y = PAD + depth * ROW, mid = y + H / 2;
      cards.push({id: node.id, x, y, depth});
      node.mates.forEach((id, i) => {
        const mx = x + (i + 1) * (W + GAP);
        cards.push({id, x: mx, y, depth, mate: node.id});
        lines.push({couple: true, d: 'M' + (mx - GAP) + ' ' + mid + 'H' + mx});
      });
      for (const c of node.children) {
        const from = x + stem(node, c.side), bus = y + H + Math.round((ROW - H) * .3) + (c.side + 1) * 7;
        lines.push({alt: c.side > 0 && c.side % 2 > 0, d: 'M' + from + ' ' + (c.side < 0 ? y + H : mid) + 'V' + bus + 'H' + (x + c.at + W / 2) + 'V' + (y + ROW)});
        place(c, x + c.at, depth + 1);
      }
    }
    // Xem ngang: y = vị trí theo hàng; con nối từ mép phải người mẹ (cha), chưa rõ mẹ thì từ dưới ô người cha
    function placeFlat(node, y, depth) {
      const x = cols[depth], mid = y + H / 2, right = x + W + GAP;
      cards.push({id: node.id, x, y, depth});
      node.mates.forEach((id, i) => {
        const my = y + i * (H + GAP);
        cards.push({id, x: right, y: my, depth, mate: node.id});
        lines.push({couple: true, d: i ? 'M' + (x + W + GAP / 2) + ' ' + mid + 'V' + (my + H / 2) + 'H' + right : 'M' + (x + W) + ' ' + mid + 'H' + right});
      });
      for (const c of node.children) {
        const from = y + stem(node, c.side), loose = c.side < 0 && node.mates.length, bus = cols[depth + 1] - COL + Math.round(COL * .3) + (c.side + 1) * 7;
        lines.push({alt: c.side > 0 && c.side % 2 > 0, d: (loose ? 'M' + (x + W / 2) + ' ' + (y + H) + 'V' + from : 'M' + (c.side < 0 ? x + W : right + W) + ' ' + from) + 'H' + bus + 'V' + (y + c.at + H / 2) + 'H' + cols[depth + 1]});
        placeFlat(c, y + c.at, depth + 1);
      }
    }
    const top = build(root), low = Math.min(...top.low), size = Math.max(...top.high) - low + PAD * 2, cols = [PAD];
    if (COL) {
      wide.forEach((two, d) => { cols[d + 1] = cols[d] + W + (two ? W + GAP : 0) + COL; });
      placeFlat(top, PAD - low, 0);
      return {cards, lines, w: cols.pop() - COL + PAD, h: size, ids: placed, by, cols};
    }
    place(top, PAD - low, 0);
    return {cards, lines, w: size, h: PAD * 2 + H + ROW * Math.max(...cards.map(c => c.depth)), ids: placed, by, row: ROW};
  }
  // Những người đứng đầu 1 cây. Cây chính (đứng đầu danh sách) = họ của người nhập đầu tiên, đi ngược theo cha.
  // Rồi tới các nhà khác: không có cha mẹ, không phải dâu / rể của nhà đã có cha mẹ; vợ chồng cùng đời đầu thì lấy ông. Không sót ai
  function roots(data, ix = index(data)) {
    const {by, spouses} = ix, list = [], seen = new Set(), all = [...by.values()];
    const push = id => { if (!list.includes(id)) { list.push(id); layout(data, id, ix).ids.forEach(x => seen.add(x)); } };
    const climb = p => { const path = new Set(); while (p.parents.length && !path.has(p.id)) { path.add(p.id); const up = p.parents.map(id => by.get(id)); p = up.find(x => x.sex === 'm') || up[0]; } return p; };
    const leads = (p, s) => !s.parents.length && (p.sex !== s.sex ? p.sex === 'm' : p.i < s.i);
    const husband = p => p.sex === 'f' && spouses(p.id).map(id => by.get(id)).find(s => s.sex === 'm' && !s.parents.length);
    if (all.length) { const top = climb(all[0]); push((husband(top) || top).id); }
    for (const p of all) if (!p.parents.length && spouses(p.id).every(id => leads(p, by.get(id)))) push(p.id);
    for (const p of all) for (const head of [husband(climb(p)), climb(p), p]) if (head && !seen.has(p.id)) push(head.id);
    return list;
  }
  // Sắp xếp: dùng cho dòng trong Danh sách và thứ tự anh em trong Sơ đồ. Chưa ghi thì đứng cuối
  const fold = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
  const gioOf = p => { const [d, m] = String(p.gio || '').split('/').map(Number); return d && m ? m * 100 + d : 0; };
  const low = f => (a, b) => (f(a) || 1e9) - (f(b) || 1e9), high = f => (a, b) => (f(b) || 0) - (f(a) || 0);
  const given = p => p.name.split(' ').at(-1) + ' ' + p.name;   // theo tên gọi, trùng thì theo họ
  // today = ngày âm hôm nay dạng tháng*100+ngày
  const sorts = today => ({doi: ['Thứ bậc trong họ', () => 0], ten: ['Tên A đến Z', (a, b) => given(a).localeCompare(given(b), 'vi')],
    sinh: ['Lớn tuổi trước', low(p => day(p.birth))], tre: ['Nhỏ tuổi trước', high(p => day(p.birth))],
    mat: ['Mất gần đây trước', high(p => day(p.death))], gio: ['Ngày giỗ sắp tới', low(p => gioOf(p) && (gioOf(p) - today + 1300) % 1300 + 1)]});
  // Bấm tiêu đề cột trong Danh sách: giá trị để so của từng cột; để trống thì luôn đứng cuối dù tăng hay giảm
  const day = text => { const w = TINH.when(text); return w ? w.y * 10000 + (w.date ? w.date.m * 100 + w.date.d : 0) : ''; };
  const COLS = {doi: ['Đời', (p, c) => c.depth + 1], ten: ['Họ tên', given], gt: ['Giới tính', p => p.sex === 'f' ? 'Nữ' : 'Nam'], sinh: ['Sinh', p => day(p.birth)], mat: ['Mất', p => day(p.death)],
    gio: ['Giỗ (âm)', p => gioOf(p) || ''], chame: ['Cha mẹ', (p, c, ix) => p.parents.length ? given(ix.by.get(p.parents[0])) : ''], vc: ['Vợ, chồng', (p, c, ix) => ix.spouses(p.id).length ? given(ix.by.get(ix.spouses(p.id)[0])) : '']};
  function byCol({key, down}, ix) {
    const of = c => COLS[key][1](ix.by.get(c.id), c, ix);
    return (a, b) => { const x = of(a), y = of(b); return x === '' || y === '' ? (x === '') - (y === '') : (typeof x === 'number' ? x - y : x.localeCompare(y, 'vi')) * (down ? -1 : 1); };
  }
  const MISS = {sinh: p => !p.birth, chame: p => p.parents.length < 2, mat: p => p.gone && !p.death, gio: p => p.gone && !p.gio, mo: p => p.gone && !p.grave};
  // Lọc 1 người; c = ô của người đó trên cây (đời, dâu / rể)
  function match(p, f, c) {
    const text = fold([p.name, p.alias, p.place, p.grave, p.note].join(' ')), year = +yearOf(p.birth), limit = v => /^\d{4}$/.test(v || '') ? +v : 0;
    return fold(f.q).split(/\s+/).every(w => text.includes(w)) && (!f.gen || c.depth + 1 === +f.gen) && (!f.sex || p.sex === f.sex) && (!f.life || !!p.gone === (f.life === 'mat')) &&
      (!f.kind || !!c.mate === (f.kind === 'dau')) && year >= limit(f.from) && (!limit(f.to) || (year > 0 && year <= limit(f.to))) && (!f.gio || Math.floor(gioOf(p) / 100) === +f.gio) && (!f.miss || !!MISS[f.miss]?.(p));
  }
  // Danh sách lì xì của người me: người còn sống, vai dưới (em, con, cháu, chắt…), chưa có con. Ai đã có con thì chỉ các con nhận.
  // Trả [{heads: tên nhà, pair: vợ chồng chưa có con, list: [{p, k: xưng hô}]}], theo thứ tự trên cây; con ở nhà cha mẹ, cặp chưa có con là 1 nhà riêng
  // old: danh sách người lớn = vai bố mẹ trở lên (kể cả dâu, rể, bên vợ / chồng), có con hay không đều kể; anh chị và thông gia thì không. Vai cao đứng trước
  const ELDER = [['tổ'], ['kỵ'], ['cụ'], ['ông', 'bà'], ['bố', 'mẹ', 'bố (dượng)', 'mẹ (dì)', 'bác', 'chú', 'thím', 'cô', 'dượng', 'cậu', 'mợ', 'dì']], YOUNG = ['em', 'con', 'cháu', 'chắt', 'chút', 'chít'];
  function lixi(data, me, ix = index(data), old = false) {
    const {by, spouses, kids} = ix, alive = id => !by.get(id).gone, parent = id => [id, ...spouses(id)].some(x => kids(x).some(k => !k.gone)), at = new Map(), houses = new Map();
    for (const r of roots(data, ix)) for (const c of layout(data, r, ix).cards.sort((a, b) => a.x - b.x)) if (!at.has(c.id)) at.set(c.id, at.size);
    for (const p of [...by.values()].sort((a, b) => at.get(a.id) - at.get(b.id))) {
      if (p.id === me || p.gone || spouses(me).includes(p.id) || (!old && parent(p.id))) continue;
      const k = TINH.kin(me, p.id, ix); const tier = k ? ELDER.findIndex(t => t.includes(k.call)) : -1;
      if (!k || (old ? tier < 0 || /thông gia/.test(k.title) : !YOUNG.includes(k.call))) continue;
      const mate = spouses(p.id).filter(alive), pair = mate.length > 0, heads = pair ? [p.id, ...mate].sort((a, b) => at.get(a) - at.get(b)) : !old && p.parents.length ? p.parents : [p.id], key = [...heads].sort().join();
      if (!houses.has(key)) houses.set(key, {heads, pair, tier, list: []});
      houses.get(key).list.push({p, k});
    }
    for (const h of houses.values()) if (!h.pair) h.list.sort((a, b) => (a.p.seq || 99) - (b.p.seq || 99));
    return [...houses.values()].sort((a, b) => old ? a.tier - b.tier : 0);
  }
  const GP = {lixi, SPACE, FLAT, index, layout, roots, yearOf, sorts, match, byCol};
  if (typeof module === 'object' && module.exports) { module.exports = GP; return; }

  const kho = window.GDHomePrivate, esc = GDHomeShell.escape, $ = id => document.getElementById('gp-' + id), view = $('view'), box = $('dialog');
  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('');
  const now = TINH.today(), today = new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'});
  const SORTS = sorts(now.m * 100 + now.d), filter = $('filter'), KEY = 'ktd-gia-pha-xem', saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  let data = kho.data, ix = index(data), root = '', focus = '', zoom = 1, tree = null, mode = ['ds', 'li'].includes(saved.mode) ? saved.mode : 'cay', space = saved.space === 'roi' ? 'roi' : 'sat', flat = !!saved.flat, lists = ['y', 'o', 'yo'].includes(saved.lists) ? saved.lists : saved.old ? 'o' : 'y', branch = '', sort = Object.hasOwn(SORTS, saved.sort) ? saved.sort : 'doi', loc = {}, col = Object.hasOwn(COLS, saved.col?.key) ? saved.col : null, pick = null;   // branch = đang xem riêng nhà của người này; pick = [người thứ nhất, người thứ hai] khi đang xem xưng hô
  filter.elements.sort.innerHTML = Object.entries(SORTS).map(([k, [name]]) => '<option value="' + k + '">Xếp: ' + name + '</option>').join(''); filter.elements.sort.value = sort;
  filter.elements.gio.innerHTML = '<option value="">Tất cả</option>' + Array.from({length: 12}, (x, i) => '<option value="' + (i + 1) + '">Tháng ' + (i + 1) + '</option>').join('');
  const person = id => ix.by.get(id);
  const ages = p => TINH.ageText(p, today), withAge = p => [life(p), TINH.ageTag(p, today)].filter(Boolean).join(' · ');
  const life = p => { const a = yearOf(p.birth) || p.birth, b = yearOf(p.death) || p.death; return p.gone ? (a || b ? (a || '?') + ' – ' + (b || '?') : 'đã mất') : a ? [TINH.solar(p.birth).split('-').reverse().join('/') || 'sinh ' + a, TINH.menh(p.birth)].filter(Boolean).join(' · ') : ''; };

  // go: người cần đưa ra giữa khung (vừa thêm, vừa chọn)
  // Mục không dùng ở cách xem này thì làm mờ, không ẩn: các nút khác đứng nguyên chỗ
  const dim = (e, off) => { e.classList.toggle('is-dim', off); e.inert = off; };
  function render(go) {
    ix = index(data);
    const all = roots(data, ix); let base = 0;
    if (branch && (!person(branch) || (go && !layout(data, branch, ix).ids.has(go)))) branch = '';   // người cần xem nằm ngoài nhà này: trở lại cả cây
    if (branch) for (const id of all) { const c = layout(data, id, ix).cards.find(c => c.id === branch); if (c) { base = c.depth; break; } }   // vẫn ghi đúng đời thứ mấy của họ
    const list = branch ? [branch] : all, by1 = SORTS[sort][1], many = Object.entries(loc).filter(([k, v]) => k !== 'q' && v).length, active = !!(many || loc.q);
    if (go) focus = go;
    if (!person(focus)) focus = '';
    // xếp theo ngày mất, ngày giỗ trong Danh sách: chỉ kể người đã mất / có ngày giỗ, không chia theo đời
    const only = mode === 'ds' && !col && {mat: p => p.gone, gio: gioOf}[sort];
    const trees = list.map(id => { const t = layout(data, id, ix, by1, (flat ? FLAT : SPACE)[space]); for (const c of t.cards) c.depth += base; return {id, ...t, hit: t.cards.filter(c => match(person(c.id), loc, c) && (!only || only(person(c.id))))}; });
    tree = trees.find(t => t.id === root && (!focus || t.ids.has(focus))) || trees.find(t => focus && t.ids.has(focus)) || trees[0];
    root = tree?.id || '';
    const gens = tree ? Math.max(...tree.cards.map(c => c.depth)) + 1 : 0, off = tree && active ? new Set(tree.hit.map(c => c.id)) : null;
    $('count').textContent = !tree ? '' : active || only ? 'Khớp ' + tree.hit.length + ' / ' + tree.cards.length + ' người' : (branch ? tree.cards.length : data.people.length) + ' người, ' + (gens - base) + ' đời';
    $('whole').innerHTML = branch ? '<span>Đang xem nhà <b>' + esc([branch, ...ix.spouses(branch)].map(id => person(id).name).join(' – ')) + '</b></span><button type="button" class="kt-chip" data-whole><i data-lucide="undo-2"></i>Về cả cây</button>' : '';
    $('roots').innerHTML = all.length > 1 ? all.map(id => '<button type="button" class="kt-chip" data-root="' + id + '" aria-pressed="' + (id === root) + '">Nhà ' + esc(person(id).name) + (active && !branch ? ' (' + trees.find(t => t.id === id).hit.length + ')' : '') + '</button>').join('') : '';
    filter.elements.gen.innerHTML = '<option value="">Tất cả</option>' + Array.from({length: Math.max(gens, +loc.gen || 0)}, (x, i) => '<option value="' + (i + 1) + '">Đời ' + (i + 1) + '</option>').join(''); filter.elements.gen.value = loc.gen || '';
    $('more').textContent = 'Lọc' + (many ? ' (' + many + ')' : ''); dim($('clear'), !active);
    for (const b of filter.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === mode);
    for (const b of filter.querySelectorAll('[data-space]')) b.setAttribute('aria-pressed', b.dataset.space === space);
    const li = mode === 'li'; if (li) pick = null;
    for (const e of [$('space'), $('flat'), document.querySelector('.gp-zoom')]) dim(e, mode !== 'cay');
    for (const e of [$('more'), $('adv'), $('pick'), $('roots'), filter.elements.sort]) dim(e, li); $('flat').setAttribute('aria-pressed', flat);
    filter.hidden = !tree; document.querySelector('.gp-zoom').hidden = !tree; view.classList.toggle('is-list', mode !== 'cay');
    if (!tree || mode !== 'cay') $('stage').style.cssText = '';
    pair();
    if (!tree) {
      $('stage').innerHTML = '<div class="gp-empty"><h2>Chưa có ai trong gia phả</h2><p class="kt-mute">Bắt đầu từ cụ cao nhất mà anh biết rồi thêm con cháu xuống dưới. Hoặc bắt đầu từ chính anh rồi thêm cha mẹ lên trên.</p><button type="button" class="kt-btn" data-first>Thêm người đầu tiên</button></div>';
      return;
    }
    if (li) { $('stage').innerHTML = envelopes(); if (go) center(go); return; }
    if (mode === 'ds') {
      $('stage').innerHTML = table(tree.hit.sort((a, b) => (col && byCol(col, ix)(a, b)) || by1(person(a.id), person(b.id)) || a.depth - b.depth || a.x - b.x));
      if (go) center(go);
      return;
    }
    const depths = [...new Set(tree.cards.map(c => c.depth))];
    $('stage').innerHTML = '<svg width="' + tree.w + '" height="' + tree.h + '" aria-hidden="true">' + tree.lines.map(l => '<path d="' + l.d + '"' + (l.couple ? ' class="is-couple"' : l.alt ? ' class="is-alt"' : '') + '/>').join('') + '</svg>' +
      depths.map(d => '<div class="gp-gen' + (flat ? ' is-flat" style="left:' + tree.cols[d - base] : '" style="top:' + (PAD + (d - base) * tree.row - 28)) + 'px"><span>Đời ' + (d + 1) + '</span></div>').join('') +
      tree.cards.map(c => { const p = person(c.id); return '<button type="button" class="gp-card' + (p.sex === 'f' ? ' is-f' : '') + (p.gone ? ' is-gone' : '') + (p.id === focus ? ' is-focus' : '') + (pick?.includes(p.id) ? ' is-pick' : '') + (off && !off.has(p.id) ? ' is-off' : '') + '" data-id="' + p.id + '" style="left:' + c.x + 'px;top:' + c.y + 'px"><b>' + (p.seq ? p.seq + '. ' : '') + esc(p.name) + '</b><span class="gp-who' + (p.gone ? '' : ' is-live') + '">' + (p.alias ? '<i title="' + esc(p.alias) + '">' + esc(p.alias) + '</i>' : '') + '<span>' + esc(life(p) || (p.sex === 'f' ? 'nữ' : 'nam')) + '</span></span>' + (TINH.ageTag(p, today) ? '<small>' + TINH.ageTag(p, today) + '</small>' : '') + '</button>'; }).join('');
    fitNames(); setZoom(zoom); if (branch) GDHomeShell.icons();
    if (go) center(go);
  }
  function table(cards) {
    if (!cards.length) return '<div class="gp-empty"><h2>Không có ai khớp</h2><p class="kt-mute">Bớt điều kiện lọc hoặc chọn nhà khác ở phía trên.</p></div>';
    const names = ids => esc(ids.map(id => person(id).name).join(', '));
    return '<table class="gp-table"><thead><tr>' + Object.entries(COLS).map(([k, [name]]) => '<th aria-sort="' + (col?.key !== k ? 'none' : col.down ? 'descending' : 'ascending') + '"><button type="button" data-col="' + k + '">' + name + '</button></th>').join('') + '</tr></thead><tbody>' + cards.map(c => {
      const p = person(c.id), sub = [withAge(p), p.gio && 'giỗ ' + p.gio, p.parents.length && 'con ' + p.parents.map(id => person(id).name).join(', ')].filter(Boolean).join(' · ');
      return '<tr data-id="' + p.id + '"' + ' class="' + (p.id === focus || pick?.includes(p.id) ? 'is-focus' : '') + (p.gone ? ' is-gone' : '') + (p.sex === 'f' ? ' is-f' : ' is-m') + '"><td>' + (c.depth + 1) + '</td><td><button type="button"' + (p.seq ? ' data-seq="' + p.seq + '. "' : '') + '>' + esc(p.name) + '</button>' + (p.alias ? '<small>' + esc(p.alias) + '</small>' : '') + '<small class="gp-sub">' + esc(sub) + '</small></td><td>' + (p.sex === 'f' ? 'Nữ' : 'Nam') + '</td><td>' + esc(p.birth) + '<small>' + esc([TINH.lunarText(p.birth), !p.gone && ages(p), TINH.grade(p, today)].filter(Boolean).join(', ')) + '</small>' + '</td><td>' + esc(p.death || (p.gone ? 'đã mất' : '')) + (p.gone && ages(p) ? '<small>' + ages(p).replace(/^mất (năm|lúc) /, '') + '</small>' : '') + '</td><td>' + esc(p.gio) + '</td><td>' + names(p.parents) + '</td><td>' + names(ix.spouses(p.id)) + '</td></tr>';
    }).join('') + '</tbody></table>';
  }
  // Lì xì: chọn 1 lần "người lì xì là ai", danh sách tự ra theo gia phả
  // Số tiền ghi theo nghìn đồng, riêng từng Tết; từ tháng 9 âm thì chuyển sang Tết tới
  const tet = now.y + (now.m >= 9 ? 1 : 0), gift = id => data.gifts?.[tet]?.[id] || {k: 0, done: false}, dong = k => (k * 1000).toLocaleString('vi-VN') + ' đ'; NOTES = [50, 100, 200, 500], LISTS = {y: 'Em, con cháu', o: 'Người lớn'}; let takers = [], others = [];   // lists = danh sách đang bật (y, o hoặc yo); others = người ở danh sách đang tắt
  function sumUp() {
    const more = others.reduce((n, id) => n + gift(id).k, 0), got = takers.map(gift), sum = list => list.reduce((n, g) => n + g.k, 0), done = got.filter(g => g.done);
    return 'Tết ' + TINH.canChi(tet) + ' ' + tet + ': tổng <b>' + dong(sum(got)) + '</b>, đã đưa <b>' + done.length + '/' + got.length + '</b> người (' + dong(sum(done)) + ')' + (more ? '. Cả hai danh sách: <b>' + dong(sum(got) + more) + '</b>' : '');
  }
  // Đang gõ dở ở bảng: chỉ cập nhật số, không vẽ lại để khỏi mất chỗ gõ
  function syncGifts() {
    for (const x of $('stage').querySelectorAll('[data-money],[data-done]')) { const g = gift(x.closest('tr').dataset.id); if ('done' in x.dataset) x.checked = g.done; else if (x !== document.activeElement) x.value = g.k || ''; }
    for (const b of $('stage').querySelectorAll('[data-note]')) b.setAttribute('aria-pressed', gift(b.closest('tr').dataset.id).k === +b.dataset.note);
    $('stage').querySelector('.gp-sum').innerHTML = sumUp();
  }
  function envelopes() {
    const me = data.me || '', parts = Object.keys(LISTS).map(key => ({key, on: lists.includes(key), homes: me ? lixi(data, me, ix, key === 'o') : []})), ids = on => parts.filter(x => x.on === on).flatMap(x => x.homes.flatMap(h => h.list.map(v => v.p.id))); takers = ids(true); others = ids(false);
    const all = parts.filter(x => x.on).flatMap(({key, homes}) => homes.map(h => ({...h, key, list: h.list.filter(x => match(x.p, {q: loc.q}, {}))})).filter(h => h.list.length)), total = all.reduce((n, h) => n + h.list.length, 0); let n = 0;
    $('count').textContent = me ? total + ' người nhận, ' + all.length + ' nhà' : ''; dim($('clear'), !loc.q);
    const names = data.people.filter(p => !p.gone).sort((a, b) => given(a).localeCompare(given(b), 'vi')).map(p => '<option value="' + p.id + '"' + (p.id === me ? ' selected' : '') + '>' + esc(p.name + (yearOf(p.birth) ? ' (' + yearOf(p.birth) + ')' : '')) + '</option>').join('');
    const top = '<div class="gp-li"><label>Người lì xì<select data-me><option value="">Chọn anh trong gia phả</option>' + names + '</select></label><div class="kt-seg" role="group" aria-label="Danh sách lì xì">' + Object.entries(LISTS).map(([key, name]) => '<button type="button" data-list="' + key + '" aria-pressed="' + lists.includes(key) + '" title="Bật, tắt; bật được cả hai">' + name + '</button>').join('') + '</div><p class="kt-mute">' + (lists === 'yo' ? 'Đang gộp cả hai danh sách.' : lists === 'o' ? 'Vai bố mẹ trở lên, còn sống, cả hai bên nội ngoại. Không kèm anh chị.' : 'Vai dưới, còn sống, chưa có con thì nhận, kể cả đã cưới. Ai có con rồi thì chỉ các con nhận.') + '</p>' + (takers.length ? '<p class="gp-sum" role="status">' + sumUp() + '</p>' : '') + '</div>';
    if (!all.length) return top + (me ? '<div class="gp-empty"><h2>Không có ai</h2><p class="kt-mute">' + (loc.q ? 'Không ai trong danh sách khớp chữ đang tìm.' : lists === 'o' ? 'Gia phả chưa có ai còn sống ở vai bố mẹ trở lên.' : lists === 'yo' ? 'Cả hai danh sách chưa có ai.' : 'Chưa có em, con, cháu nào thuộc diện nhận lì xì.') + '</p></div>' : '');
    return top + '<table class="gp-table gp-lixi"><thead><tr><th>Số</th><th>Họ tên</th><th>Quan hệ</th><th>Tuổi</th><th>Nghìn đồng</th><th>Đã đưa</th></tr></thead>' + all.map((h, i) =>
      (lists === 'yo' && h.key !== all[i - 1]?.key ? '<tbody><tr class="gp-home gp-part"><th colspan="6" scope="rowgroup">' + LISTS[h.key] + ' <span>' + all.filter(x => x.key === h.key).reduce((n, x) => n + x.list.length, 0) + ' người</span></th></tr></tbody>' : '') + '<tbody><tr class="gp-home"><th colspan="6" scope="rowgroup">Nhà ' + esc(h.heads.map(id => person(id).name).join(' – ')) + ' <span>' + (h.pair && h.key === 'y' ? 'đã cưới, chưa có con' : h.list.length + ' người') + '</span></th></tr>' + h.list.map(({p, k}) => { const old = [ages(p), TINH.grade(p, today)].filter(Boolean).join(', ');
        return '<tr data-id="' + p.id + '" class="' + (p.sex === 'f' ? 'is-f' : 'is-m') + (p.id === focus ? ' is-focus' : '') + '"><td>' + ++n + '</td><td><button type="button">' + esc(p.name) + '</button>' + (p.alias ? '<small>' + esc(p.alias) + '</small>' : '') + '<small class="gp-sub">' + esc([p.alias, k.title, old].filter(Boolean).join(' · ')) + '</small></td><td>' + esc(k.title) + '</td><td>' + esc(old) + '</td><td class="gp-give"><div class="gp-notes" role="group" aria-label="Chọn nhanh cho ' + esc(p.name) + '">' + NOTES.map(v => '<button type="button" data-note="' + v + '" aria-pressed="' + (gift(p.id).k === v) + '">' + v + 'k</button>').join('') + '</div><input data-money inputmode="numeric" autocomplete="off" maxlength="11" aria-label="Số tiền cho ' + esc(p.name) + ', nghìn đồng" value="' + (gift(p.id).k || '') + '"></td><td class="gp-give"><label><input type="checkbox" data-done aria-label="Đã đưa cho ' + esc(p.name) + '"' + (gift(p.id).done ? ' checked' : '') + '></label></td></tr>'; }).join('') + '</tbody>').join('') + '</table>';
  }
  $('stage').addEventListener('change', event => {
    const x = event.target, id = x.closest('tr')?.dataset.id; if (!id) return;
    if ('done' in x.dataset) return void kho.send({gift: {year: tet, id, done: x.checked}});
    const n = +x.value.replace(/\D/g, ''), k = n >= 10000 ? Math.round(n / 1000) : n;   // gõ đủ 200.000 thì hiểu là đồng
    x.value = k || ''; kho.send({gift: {year: tet, id, k}});
  });
  $('stage').addEventListener('change', event => { if (event.target.matches('[data-me]') && event.target.value) kho.send({me: event.target.value}); });
  // Tên luôn 1 dòng: chữ hẹp ngang, tên quá dài thì nhỏ dần cho vừa ô
  const pen = document.createElement('canvas').getContext('2d'), NAME = 15, ROOM = W - 12;
  function fitNames() {
    pen.font = '700 ' + NAME + 'px "Roboto Condensed","Arial Narrow",sans-serif';
    for (const b of $('stage').querySelectorAll('.gp-card b')) b.style.fontSize = Math.max(7, Math.min(NAME, NAME * ROOM / pen.measureText(b.textContent).width)) + 'px';
    pen.font = '400 13px "Roboto Condensed","Arial Narrow",sans-serif';   // ngày sinh và mệnh nằm gọn 1 dòng
    for (const s of $('stage').querySelectorAll('.gp-who.is-live>span')) s.style.fontSize = Math.min(13, 13 * ROOM / pen.measureText(s.textContent).width) + 'px';
  }
  document.fonts.load('700 15px "Roboto Condensed"', 'AĂỄ').then(fitNames, () => {});
  function setZoom(next) {
    zoom = Math.min(1.6, Math.max(Math.min(.3, whole()), next));   // cây rất rộng: thu nhỏ được tới khi thấy cả cây
    // chừa đáy để nút Việc cần làm và R&D không che đời cuối
    Object.assign($('stage').style, {width: tree.w + 'px', height: tree.h + 90 / zoom + 'px', zoom});
  }
  // thấy cả cây nếu chữ còn đọc được, không thì về cỡ thật, đứng ở người đang chọn hoặc người đứng đầu
  function start() { if (!tree || mode !== 'cay') return; if (whole() >= (view.clientWidth < 700 ? .75 : .6)) return fit(); setZoom(1); center(focus || root); }
  const whole = () => Math.min(1, view.clientWidth / tree.w, (view.clientHeight - 90) / tree.h);
  const fit = () => { setZoom(whole()); view.scrollTo(0, 0); };
  function center(id) {
    if (mode !== 'cay') return card(id)?.scrollIntoView({block: 'nearest'});
    const c = tree.cards.find(x => x.id === id);
    if (c) view.scrollTo((c.x + W / 2) * zoom - view.clientWidth / 2, (c.y + H / 2) * zoom - view.clientHeight / 2);
  }

  const who = ids => ids.map(id => '<button type="button" class="gp-who" data-show="' + id + '">' + esc(person(id).name) + '</button>').join('');
  const close = '<button type="button" class="kt-del gp-close" data-close aria-label="Đóng">×</button>';
  const open = html => { box.innerHTML = html; GDHomeShell.icons(); if (!box.open) box.showModal(); box.scrollTop = 0; };
  const show = id => form({of: id});
  // người đứng đầu 1 nhà trên cây đang xem: dâu, rể thì lấy vợ / chồng là người trong họ
  const headOf = id => tree?.cards.find(c => c.id === id)?.mate || id;
  // Phần chỉ có khi sửa: người thân (bấm để chuyển sang), thêm con / vợ chồng / cha mẹ, xưng hô
  function family(p) {
    const missing = p.parents.length > 1 ? [] : p.parents.length ? [person(p.parents[0]).sex === 'm' ? 'f' : 'm'] : ['m', 'f'], chip = (attr, name) => '<button type="button" class="kt-chip" ' + attr + '>' + name + '</button>';
    const near = [['Cha mẹ', p.parents], [p.sex === 'm' ? 'Vợ' : 'Chồng', ix.spouses(p.id)], ['Con', [...ix.kids(p.id)].sort((a, b) => a.seq - b.seq).map(k => k.id)]].filter(r => r[1].length);
    return '<div class="gp-acts">' + chip('data-add="child"', 'Thêm con') + chip('data-add="spouse"', 'Thêm ' + (p.sex === 'm' ? 'vợ' : 'chồng')) + missing.map(s => chip('data-add="parent" data-sex="' + s + '"', 'Thêm ' + (s === 'm' ? 'cha' : 'mẹ'))).join('') +
      (headOf(p.id) !== root && (ix.spouses(p.id).length || ix.kids(p.id).length) ? chip('data-house', 'Xem riêng nhà này') : '') + (data.people.length > 1 ? chip('data-kin', 'Xưng hô với…') : '') + roots(data, ix).filter(r => r !== root && layout(data, r, ix).ids.has(p.id)).map(r => chip('data-goto="' + r + '"', 'Xem cây nhà ' + esc(person(r).name))).join('') + '</div>' +
      (near.length ? '<div class="gp-near">' + near.map(([name, ids]) => '<span><small>' + name + '</small>' + who(ids) + '</span>').join('') + '</div>' : '');
  }
  // Chữ đã lưu -> [ngày, tháng, năm], phần chưa rõ là ''. '3/1950' = tháng 3; '12/?/1950' = chưa rõ tháng; chữ tự do thì chỉ lấy năm
  const parts = text => {
    const day = TINH.solar(text), list = day ? day.split('-').reverse().map(v => String(+v)) : /^[\d?/]+$/.test(text || '') ? text.split('/').slice(-3).map(v => v === '?' ? '' : v) : [yearOf(text)];
    return ['', '', ...list].slice(-3);
  };
  // Form thêm / sửa 1 người. as = first | child | spouse | parent; bỏ trống = sửa người đang mở
  function form({as, of, sex = 'm'}) {
    const p = as ? {sex, parents: [], rank: as === 'child' ? Math.max(0, ...[of, ix.spouses(of).at(-1)].filter(Boolean).flatMap(ix.kids).map(k => k.seq)) + 1 : ''} : {...person(of)}, base = as && of ? person(of) : null;
    const title = !as ? 'Sửa thông tin' : as === 'first' ? 'Người đầu tiên' : (as === 'child' ? 'Thêm con của ' : as === 'spouse' ? 'Thêm ' + (sex === 'f' ? 'vợ' : 'chồng') + ' của ' : 'Thêm ' + (sex === 'f' ? 'mẹ' : 'cha') + ' của ') + base.name;
    const known = as === 'child' ? of : as ? '' : p.parents[0], mates = known ? ix.spouses(known) : [], chosen = as ? mates.at(-1) : p.parents[1];
    if (!as && p.parents.length) p.rank ||= p.seq;
    const field = (label, name, extra = '', cls = '', after = '') => '<label' + (cls && ' class="' + cls + '"') + '>' + label + '<input name="' + name + '" value="' + esc(p[name] || '') + '" ' + extra + '>' + after + '</label>';
    // Sinh, Mất: 1 ô gồm 3 phần ngày / tháng / năm, phần nào không nhớ thì bỏ trống (ô ngày của trình duyệt bắt điền đủ cả 3). Chữ sẽ lưu nằm ở input ẩn
    const date = (label, name, cls) => {
      const [d, m, y] = parts(p[name]), seg = (v, tip, kind, max) => '<input data-seg="' + name + '" inputmode="numeric" autocomplete="off" maxlength="' + max + '" placeholder="' + tip + '" aria-label="' + label + ', ' + kind + '" value="' + v + '">';
      return '<div class="gp-date ' + cls + '" role="group" aria-label="' + label + '"><span>' + label + '</span><div class="gp-segs">' + seg(d.padStart(d && 2, '0'), 'dd', 'ngày', 2) + '/' + seg(m.padStart(m && 2, '0'), 'mm', 'tháng', 2) + '/' + seg(y, 'yyyy', 'năm', 4) +
        '<input type="date" tabindex="-1" aria-hidden="true"><button type="button" data-pick aria-label="Chọn từ lịch"><i data-lucide="calendar"></i></button></div><input type="hidden" name="' + name + '" value="' + esc(p[name] || '') + '"><small data-lunar="' + name + '"></small></div>';
    };
    box.setAttribute('data-no-backdrop-close', ''); box.classList.add('is-form');   // tắt qua leave() để không mất chữ đang gõ
    open('<form>' + close + '<h2 id="gp-name" tabindex="-1">' + esc(title) + '</h2><div class="gp-fields' + (mates.length ? ' has-mate' : '') + '">' + field('Họ tên', 'name', 'required maxlength="120" autocomplete="off"', 'is-wide') +
      '<fieldset aria-label="Giới tính">' + [['m', 'Nam'], ['f', 'Nữ']].map(([v, t]) => '<label class="kt-inline"><input type="radio" name="sex" value="' + v + '"' + ((p.sex || 'm') === v ? ' checked' : '') + '>' + t + '</label>').join('') +
      '<label class="kt-inline"><input type="checkbox" name="gone"' + (p.gone ? ' checked' : '') + '>Đã mất</label></fieldset>' +
      (mates.length ? '<label>' + (person(known).sex === 'm' ? 'Mẹ' : 'Cha') + '<select name="other">' + mates.map(m => '<option value="' + m + '"' + (m === chosen ? ' selected' : '') + '>' + esc(person(m).name) + '</option>').join('') + '<option value=""' + (chosen ? '' : ' selected') + '>Chưa rõ</option></select></label>' : '') +
      field('Con thứ', 'rank', 'type="number" min="0" max="30" inputmode="numeric"') + date('Sinh', 'birth', 'is-birth') +
      date('Mất', 'death', 'if-gone') + field('Ngày giỗ (âm lịch)', 'gio', 'maxlength="5" placeholder="15/7"', 'if-gone gp-day', '<input type="date" tabindex="-1" aria-hidden="true"><button type="button" data-pick aria-label="Chọn từ lịch" title="Chọn ngày dương, tự đổi sang ngày âm"><i data-lucide="calendar"></i></button>') + field('Nơi an táng', 'grave', 'maxlength="200"', 'if-gone') +
      field('Tên ở nhà, tên khác', 'alias', 'maxlength="120"') + field('Quê quán, nơi ở', 'place', 'maxlength="200"', 'is-place') +
      '<label class="is-all">Ghi chú<textarea name="note" rows="2" maxlength="3000">' + esc(p.note || '') + '</textarea></label></div><div class="gp-foot"><button class="kt-btn">Lưu</button><button type="button" class="kt-btn kt-chip" data-close="bo">Không lưu</button>' + (as ? '' : '<button type="button" class="kt-del" data-remove aria-label="Xoá ' + esc(p.name) + '" title="Xoá"><i data-lucide="trash-2"></i></button>') + '</div><p class="kt-error" role="alert"></p>' + (as ? '' : family(p)) + '</form>');
    box.dataset.id = as ? '' : of;
    const el = box.querySelector('form'), id = as ? uid() : of;
    if (as) el.elements.name.focus(); else $('name').focus();   // mở để xem thì không bật bàn phím điện thoại
    const segs = name => [...el.querySelectorAll('[data-seg=' + name + ']')];
    // thiếu phần nào thì chỉ nhắc bằng chữ, vẫn lưu được
    const lack = text => {
      const [d, m, y] = parts(text);
      return !text || TINH.solar(text) ? '' : !/^[\d?/]+$/.test(text) ? 'Đang ghi “' + text + '”' : !y ? 'Chưa có năm' : y.length < 4 ? 'Năm chưa đủ 4 số' : d && m ? 'Ngày này không có trong lịch' : d ? 'Chưa có tháng' : m ? 'Chưa có ngày' : 'Chưa có ngày tháng';
    };
    const hint = () => {
      const live = {birth: el.elements.birth.value, death: el.elements.death.value, gone: el.elements.gone.checked};
      for (const x of el.querySelectorAll('.if-gone')) dim(x, !live.gone);
      for (const s of el.querySelectorAll('[data-lunar]')) { const name = s.dataset.lunar, warn = lack(live[name]); s.innerHTML = esc([TINH.lunarText(live[name]), (name === 'death') === live.gone && TINH.ageText(live, today)].filter(Boolean).join(', ')) + (warn ? ' <em>' + esc(warn) + '.</em>' : ''); }
    };
    // ngày giỗ tự điền theo ngày âm hôm mất, trừ khi anh đã tự ghi
    const setDate = (name, text) => {
      el.elements[name].value = text; hint();
      const day = name === 'death' && TINH.solar(text), gio = el.elements.gio; if (!day || (gio.value && gio.value !== gio.dataset.auto)) return;
      const [y, m, d] = day.split('-').map(Number), l = TINH.lunar(d, m, y); gio.value = gio.dataset.auto = l.d + '/' + l.m;
    };
    const fill = (name, text) => { const [d, m, y] = parts(text), list = segs(name); [d.padStart(d && 2, '0'), m.padStart(m && 2, '0'), y].forEach((v, i) => { list[i].value = v; }); setDate(name, text); };
    el.addEventListener('input', event => {
      const x = event.target, name = x.dataset.seg; if (!name) return hint();
      x.value = x.value.replace(/\D/g, '');
      const list = segs(name), i = list.indexOf(x), [d, m, y] = list.map((s, n) => n < 2 && s.value ? String(+s.value || '') : s.value);
      setDate(name, !d && !m ? y : (d ? d + '/' : '') + (m || '?') + '/' + (y || '?'));
      if (event.inputType !== 'deleteContentBackward' && i < 2 && (x.value.length === 2 || +x.value > [3, 1][i])) list[i + 1].focus();   // đủ số thì nhảy sang phần sau
    });
    el.addEventListener('keydown', event => {
      const x = event.target; if (!x.dataset.seg) return;
      const list = segs(x.dataset.seg), i = list.indexOf(x), at = x.selectionStart === x.selectionEnd ? x.selectionStart : -1;
      const to = (['/', '-', '.'].includes(event.key) && x.value) || (event.key === 'ArrowRight' && (at < 0 || at === x.value.length)) ? i + 1 : (event.key === 'Backspace' && !x.value) || (event.key === 'ArrowLeft' && at <= 0) ? i - 1 : i;
      if (to !== i || /^[/.-]$/.test(event.key)) { event.preventDefault(); list[to]?.focus(); }
    });
    el.addEventListener('focusin', event => event.target.dataset.seg && event.target.select());
    el.addEventListener('focusout', event => { const x = event.target; if (x.dataset.seg && x.maxLength === 2 && x.value.length === 1) x.value = x.value.padStart(2, '0'); });
    el.addEventListener('paste', event => {
      const name = event.target.dataset.seg, text = event.clipboardData?.getData('text') || '', day = TINH.solar(text); if (!name || !day) return;
      event.preventDefault(); fill(name, day.split('-').reverse().map(Number).join('/'));
    });
    el.addEventListener('click', event => {
      const b = event.target.closest('[data-pick]'); if (!b) return;
      event.preventDefault(); const cal = b.previousElementSibling, name = b.closest('.gp-date')?.querySelector('[name]').name; if (name) cal.value = TINH.solar(el.elements[name].value);
      try { cal.showPicker(); } catch { cal.focus(); }
    });
    // chọn từ lịch: ô ngày giỗ thì đổi sang ngày âm
    el.addEventListener('change', event => {
      const x = event.target; if (x.type !== 'date' || !x.value) return;
      const [y, m, d] = x.value.split('-').map(Number), l = TINH.lunar(d, m, y), name = x.closest('.gp-date')?.querySelector('[name]').name;
      if (name) fill(name, d + '/' + m + '/' + y); else el.elements.gio.value = l.d + '/' + l.m;
    });
    hint();
    // thêm mới: chỉ tính chữ đã gõ; sửa: tính mọi thay đổi
    const typed = () => JSON.stringify(as ? [...el.querySelectorAll('input:not([type=radio],[type=checkbox]),textarea')].map(x => x.value) : [...new FormData(el)]), start = typed();
    let after = null;   // việc làm tiếp sau khi lưu xong (thêm con, sang người khác…)
    leave = next => { if (typed() !== start) { after = next; el.requestSubmit(); } else { box.close(); if (next) next(); else focusCard(focus); } };
    el.querySelector('.kt-btn').onclick = () => { after = null; };
    el.onsubmit = async event => {
      event.preventDefault();
      const button = el.querySelector('.kt-btn'); if (button.disabled) return;
      const input = {...Object.fromEntries(new FormData(el)), id, gone: el.elements.gone.checked}, error = el.querySelector('.kt-error');
      if (!input.gone) input.death = input.gio = input.grave = '';
      error.textContent = input.gio && !/^\d{1,2}\/\d{1,2}$/.test(input.gio.trim()) ? 'Ngày giỗ ghi ngày/tháng âm lịch, ví dụ 15/7.' : '';
      if (error.textContent) return el.elements.gio.focus();
      button.disabled = true; button.textContent = 'Đang lưu…';
      const ok = await kho.send(as ? {person: input, as, of, other: input.other} : {edit: input});
      button.disabled = false; button.textContent = 'Lưu';
      if (ok) { box.close(); render(id); focusCard(id); after?.(); }
    };
  }
  GDHomeShell.onMenu($('stage'), '[data-id]', el => {
    const id = el.dataset.id, p = person(id); if (!p || mode === 'cay' && dragged) return;
    const add = (as, sex, name) => ['Thêm ' + name, () => form({as, of: id, sex})], has = s => p.parents.some(x => person(x)?.sex === s);
    return [p.name, [['Xem, sửa thông tin', () => { focus = id; show(id); }], '-', add('child', 'm', 'con trai'), add('child', 'f', 'con gái'), p.sex === 'm' ? add('spouse', 'f', 'vợ') : add('spouse', 'm', 'chồng'), p.parents.length < 2 && !has('m') && add('parent', 'm', 'cha'), p.parents.length < 2 && !has('f') && add('parent', 'f', 'mẹ'), '-',
      data.people.length > 1 && ['Xưng hô với…', () => { pick = [id]; still(render); }], mode === 'cay' && headOf(id) !== root && (ix.spouses(id).length || ix.kids(id).length) && ['Xem riêng nhà này', () => { branch = headOf(id); focus = ''; render(); start(); }],
      ['Copy họ tên', () => GDHomeShell.copyText(p.name)],
      ['Xoá khỏi gia phả…', async () => { if (await GDHomeShell.confirm({title: 'Xoá khỏi gia phả?', message: p.name + '. Xoá rồi phải nhập lại từ đầu.', okText: 'Xoá', danger: true})) kho.send({del: id}); }, {danger: true}]]];
  });
  GDHomeShell.onMenu(view, '#gp-view', () => ['Cây gia phả', [branch && ['Xem lại cả cây', () => { focus = branch; branch = ''; render(); start(); }], mode === 'cay' && ['Vừa màn hình', fit], mode === 'cay' && ['Cỡ thật', () => setZoom(1)], data.people.length > 1 && ['Xưng hô giữa 2 người', () => $('pick').click()]]]);
  const card = id => $('stage').querySelector('[data-id="' + id + '"]');
  const focusCard = id => { const el = card(id); (el?.querySelector('button') || el)?.focus({preventScroll: true}); };

  $('stage').addEventListener('click', event => {
    const note = event.target.closest('[data-note]');
    if (note) {   // bấm lại mệnh giá đang chọn thì bỏ
      const k = note.getAttribute('aria-pressed') === 'true' ? 0 : +note.dataset.note, cell = note.closest('td'); cell.querySelector('[data-money]').value = k || '';
      for (const b of cell.querySelectorAll('[data-note]')) b.setAttribute('aria-pressed', +b.dataset.note === k);
      return void kho.send({gift: {year: tet, id: note.closest('tr').dataset.id, k}});
    }
    if (event.target.closest('.gp-give')) return;
    const list = event.target.closest('[data-list]')?.dataset.list;
    if (list) { lists = Object.keys(LISTS).filter(k => (k === list) !== lists.includes(k)).join('') || lists; keep(); render(); view.scrollTo(0, 0); return $('stage').querySelector('[data-list="' + list + '"]').focus(); }   // luôn còn ít nhất 1 danh sách bật
    if (event.target.closest('[data-first]')) return form({as: 'first'});
    const head = event.target.closest('[data-col]')?.dataset.col;
    if (head) { col = {key: head, down: col?.key === head && !col.down}; keep(); render(); return $('stage').querySelector('[data-col="' + head + '"]')?.focus(); }
    const el = event.target.closest('[data-id]');
    if (!el || dragged) return;
    const id = el.dataset.id;
    if (!pick) { focus = id; return show(id); }
    pick = !pick[0] ? [id] : id === pick[0] ? [] : [pick[0], id];   // đã đủ 2 người: bấm tiếp là đổi người thứ hai
    render();
  });
  $('whole').addEventListener('click', event => { if (event.target.closest('[data-whole]')) { focus = branch; branch = ''; render(); start(); } });
  $('roots').addEventListener('click', event => { const b = event.target.closest('[data-root]'); if (b) { branch = ''; root = b.dataset.root; render(root); } });
  document.querySelector('.gp-zoom').addEventListener('click', event => { const b = event.target.closest('[data-zoom]'); if (b) +b.dataset.zoom ? zoomAt(zoom * (b.dataset.zoom > 0 ? 1.25 : .8)) : fit(); });
  // giữ nguyên điểm giữa khung khi phóng to thu nhỏ
  function zoomAt(next, px = view.clientWidth / 2, py = view.clientHeight / 2) {
    const x = (view.scrollLeft + px) / zoom, y = (view.scrollTop + py) / zoom;
    setZoom(next); view.scrollTo(x * zoom - px, y * zoom - py);
  }
  // Lăn chuột = phóng to thu nhỏ tại con trỏ; Shift + lăn hoặc vuốt ngang trên bàn di = dời sơ đồ; điện thoại chụm 2 ngón
  view.addEventListener('wheel', event => {
    if (!tree || mode !== 'cay' || event.shiftKey || (event.deltaX && !event.ctrlKey)) return;
    event.preventDefault(); const r = view.getBoundingClientRect(), dy = event.deltaY * (event.deltaMode ? 33 : 1);
    zoomAt(zoom * Math.exp(-dy * (event.ctrlKey && Math.abs(dy) < 50 ? .01 : .0015)), event.clientX - r.left, event.clientY - r.top);
  }, {passive: false});
  let pinch = null;
  const two = event => { const [a, b] = event.touches, r = view.getBoundingClientRect(); return {gap: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top}; };
  view.addEventListener('touchstart', event => { pinch = event.touches.length === 2 && tree && mode === 'cay' ? {...two(event), zoom} : null; }, {passive: true});
  view.addEventListener('touchmove', event => { if (!pinch || event.touches.length !== 2) return; event.preventDefault(); const t = two(event); zoomAt(pinch.zoom * t.gap / pinch.gap, t.x, t.y); }, {passive: false});
  // Kéo nền bằng chuột để dời sơ đồ (điện thoại vuốt sẵn có)
  let dragged = false;
  view.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button || mode !== 'cay') return;
    const from = {x: event.clientX, y: event.clientY, l: view.scrollLeft, t: view.scrollTop}; dragged = false;
    const move = e => { if (!dragged && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 5) return; dragged = true; view.classList.add('is-drag'); view.scrollTo(from.l - e.clientX + from.x, from.t - e.clientY + from.y); };
    addEventListener('pointermove', move);
    addEventListener('pointerup', () => { removeEventListener('pointermove', move); view.classList.remove('is-drag'); setTimeout(() => { dragged = false; }); }, {once: true});
  });
  // Đang ở form: bấm ra ngoài, Esc hay × đều tắt; có sửa gì thì lưu trước khi tắt. Chỉ nút "Không lưu" mới bỏ
  let leave = null, down = false;
  box.addEventListener('pointerdown', event => { down = event.target === box; });
  box.addEventListener('click', event => {
    if (event.target !== box || !down || !leave) return;
    const r = box.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) leave();
  });
  box.addEventListener('cancel', event => { if (leave) { event.preventDefault(); leave(); } });
  // Dòng xưng hô hiện / tắt: cuộn bù đúng phần cao thêm để cây đứng yên trên màn hình
  function still(change) {
    const el = $('stage'), top = () => el.getBoundingClientRect().top, was = top(); change(); el.style.marginBottom = '';
    const by = top() - was; if (by > 0 && mode === 'cay') el.style.marginBottom = Math.max(0, view.scrollTop + by + view.clientHeight - el.getBoundingClientRect().height + 1) / zoom + 'px';
    view.scrollTop += by;
  }
  // Xưng hô giữa 2 người đang chọn
  function pair() {
    const el = $('pair'); if (pick) pick = pick.filter(person);
    $('pick').setAttribute('aria-pressed', !!pick); $('pick').hidden = data.people.length < 2; el.hidden = !pick;
    if (!pick) return;
    const [a, b] = pick.map(person), quit = '<div class="gp-pair-acts">' + (b ? '<button type="button" class="kt-chip" data-pair="swap">Đổi chỗ</button>' : '') + (a ? '<button type="button" class="kt-chip" data-pair="again">Chọn lại</button>' : '') + '<button type="button" class="kt-chip" data-pair="quit">Thoát</button></div>';
    if (!b) { el.innerHTML = '<p>' + (a ? '<b>' + esc(a.name) + '</b> gọi ai? Bấm chọn người thứ hai.' : 'Bấm chọn người thứ nhất (người gọi).') + '</p>' + quit; return; }
    const ab = TINH.kin(a.id, b.id, ix), ba = TINH.kin(b.id, a.id, ix), gap = TINH.gap(a, b), top = ab?.via && person(ab.via), line = (x, y, k) => '<p><b>' + esc(y.name) + '</b> là <strong>' + k.title + '</strong> của <b>' + esc(x.name) + '</b>, gọi là <strong>' + k.call + '</strong>' + (/ của |cùng |đời|\(/.test(k.rel) ? ' <span class="kt-mute">(' + esc(k.rel) + ')</span>' : '') + '</p>';
    el.innerHTML = '<div>' + (ab && ba ? line(a, b, ab) + line(b, a, ba) : '<p><b>' + esc(a.name) + '</b> và <b>' + esc(b.name) + '</b>: chưa thấy quan hệ trong gia phả này.</p>') +
      '<p class="kt-mute">' + (gap === null ? 'Chưa đủ năm sinh để so tuổi.' : gap ? esc((gap > 0 ? b : a).name) + ' hơn ' + Math.abs(gap) + ' tuổi.' : 'Hai người bằng tuổi.') + (top ? ' Cùng gốc: ' + esc(top.name) + '.' : '') + '</p></div>' + quit;
  }
  $('pair').addEventListener('click', event => {
    const d = event.target.closest('[data-pair]')?.dataset.pair; if (!d) return;
    pick = d === 'quit' ? null : d === 'swap' ? [pick[1], pick[0]] : []; still(render);
  });
  // Lọc, sắp xếp, đổi cách xem
  function keep() { try { localStorage.setItem(KEY, JSON.stringify({mode, space, flat, lists, sort, col})); } catch { /* trình duyệt chặn lưu: lần sau về mặc định */ } }
  function look() {
    const {sort: by, ...rest} = Object.fromEntries(new FormData(filter)); if (by !== sort) { col = null; if (by === 'mat' || by === 'gio') mode = 'ds'; } sort = by; loc = rest;
    keep(); render();
    const first = Object.values(loc).some(Boolean) && tree?.hit[0];
    if (first && mode === 'cay') center(first.id);
  }
  filter.addEventListener('input', look);
  filter.addEventListener('submit', event => event.preventDefault());
  filter.addEventListener('click', event => {
    const b = event.target.closest('button'); if (!b) return;
    if (b.dataset.mode) { mode = b.dataset.mode; look(); if (mode === 'cay') center(focus || root); else view.scrollTo(0, 0); }
    else if (b.dataset.space) {   // đổi khoảng cách mà vẫn nhìn đúng người đang ở giữa khung
      const mx = (view.scrollLeft + view.clientWidth / 2) / zoom, my = (view.scrollTop + view.clientHeight / 2) / zoom, far = c => Math.hypot(c.x + W / 2 - mx, c.y + H / 2 - my);
      const near = tree.cards.reduce((a, c) => far(c) < far(a) ? c : a).id; space = b.dataset.space; keep(); render(); center(near);
    }
    else if (b.id === 'gp-flat') { flat = !flat; keep(); render(); start(); }
    else if (b.id === 'gp-more') b.setAttribute('aria-expanded', filter.classList.toggle('is-open'));
    else if (b.id === 'gp-clear') { const by = sort; filter.reset(); filter.elements.sort.value = by; look(); }
    else if (b.id === 'gp-pick') { pick = pick ? null : []; still(render); }
  });
  box.addEventListener('click', async event => {
    const b = event.target.closest('button'), id = box.dataset.id; if (!b) return;
    const d = b.dataset, p = person(id);
    if ('close' in d) { if (d.close !== 'bo') return leave(); box.close(); focusCard(focus); }
    else if ('kin' in d) leave(() => { pick = [id]; still(render); });
    else if (d.show) leave(() => { render(d.show); show(d.show); });
    else if (d.add) leave(() => form({as: d.add, of: id, sex: d.sex || (d.add === 'spouse' && person(id).sex === 'm' ? 'f' : 'm')}));
    else if ('house' in d) leave(() => { branch = headOf(id); focus = ''; render(); start(); view.focus({preventScroll: true}); });
    else if (d.goto) leave(() => { branch = ''; root = d.goto; render(id); focusCard(id); });
    else if ('remove' in d && await GDHomeShell.confirm({title: 'Xoá khỏi gia phả?', message: p.name + '. Xoá rồi phải nhập lại từ đầu.', okText: 'Xoá', danger: true}) && await kho.send({del: id})) box.close();
  });
  kho.onchange = () => { data = kho.data; if (mode === 'li' && document.activeElement.closest('.gp-give')) syncGifts(); else render(); };
  render();
  // mở ra thấy cả cây nếu chữ còn đọc được, không thì đứng ở người đầu dòng họ
  start();
  GDHomeShell.icons();
})();
