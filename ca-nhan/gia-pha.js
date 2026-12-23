// Cây gia phả. Phần tính cây (GP) không đụng tới trang nên test được bằng Node
(() => {
  const W = 168, H = 76, GAP = 18, SIB = 30, ROW = 156, PAD = 40;
  const yearOf = s => /\d{4}/.exec(s || '')?.[0] || '';
  function index(data) {
    const by = new Map(data.people.map((p, i) => [p.id, {...p, i}]));
    const mates = new Map(), children = new Map(), add = (map, id, v) => map.get(id)?.push(v) || map.set(id, [v]);
    for (const [a, b] of data.couples) { add(mates, a, b); add(mates, b, a); }
    for (const p of by.values()) for (const id of p.parents) add(children, id, p);
    return {by, spouses: id => mates.get(id) || [], kids: id => children.get(id) || []};
  }
  // Xếp 1 cây từ người đứng đầu: mỗi đời 1 hàng, vợ / chồng đứng cạnh, con nằm dưới, theo từng bà rồi thứ tự con, năm sinh
  function layout(data, root, ix = index(data)) {
    const {by, spouses, kids} = ix, cards = [], lines = [], placed = new Set();
    const order = (a, b) => (a.rank || 99) - (b.rank || 99) || (yearOf(a.birth) || 9999) - (yearOf(b.birth) || 9999) || a.i - b.i;
    function build(id) {
      placed.add(id);
      const mates = spouses(id).filter(s => !placed.has(s)); mates.forEach(s => placed.add(s));
      const side = k => mates.findIndex(m => k.parents.includes(m));   // -1 = chưa ghi cha / mẹ còn lại
      // con riêng của vợ / chồng (chỉ ghi 1 cha hoặc mẹ) cũng nằm dưới người đó
      const children = [...kids(id), ...mates.flatMap(m => kids(m).filter(k => k.parents.length === 1))].filter(k => !placed.has(k.id)).sort((a, b) => side(a) - side(b) || order(a, b)).map(k => placed.has(k.id) ? null : {...build(k.id), side: side(k)}).filter(Boolean);
      const own = W + mates.length * (W + GAP), below = children.reduce((sum, c) => sum + c.w, 0) + SIB * Math.max(0, children.length - 1);
      return {id, mates, children, own, below, w: Math.max(own, below)};
    }
    function place(node, left, depth) {
      const x = left + (node.w - node.own) / 2, y = PAD + depth * ROW, mid = y + H / 2;
      cards.push({id: node.id, x, y, depth});
      node.mates.forEach((id, i) => {
        const mx = x + (i + 1) * (W + GAP);
        cards.push({id, x: mx, y, depth, mate: node.id});
        lines.push({couple: true, d: 'M' + (mx - GAP) + ' ' + mid + 'H' + mx});
      });
      let cx = left + (node.w - node.below) / 2;
      for (const c of node.children) {
        const from = c.side < 0 ? x + W / 2 : x + (c.side + 1) * (W + GAP) - GAP / 2, bus = y + H + 22 + (c.side + 1) * 7;
        lines.push({alt: c.side > 0 && c.side % 2 > 0, d: 'M' + from + ' ' + (c.side < 0 ? y + H : mid) + 'V' + bus + 'H' + (cx + (c.w - c.own) / 2 + W / 2) + 'V' + (y + ROW)});
        place(c, cx, depth + 1);
        cx += c.w + SIB;
      }
    }
    const top = build(root);
    place(top, PAD, 0);
    return {cards, lines, w: top.w + PAD * 2, h: PAD * 2 + H + ROW * Math.max(...cards.map(c => c.depth)), ids: placed, by};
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
  const GP = {index, layout, roots, yearOf};
  if (typeof module === 'object' && module.exports) { module.exports = GP; return; }

  const kho = window.GDHomePrivate, esc = GDHomeShell.escape, $ = id => document.getElementById('gp-' + id), view = $('view'), box = $('dialog');
  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('');
  let data = kho.data, ix = index(data), root = '', focus = '', zoom = 1, tree = null;
  const person = id => ix.by.get(id);
  const life = p => { const a = yearOf(p.birth) || p.birth, b = yearOf(p.death) || p.death; return p.gone ? (a || b ? (a || '?') + ' – ' + (b || '?') : 'đã mất') : a ? 'sinh ' + a : ''; };

  // go: người cần đưa ra giữa khung (vừa thêm, vừa chọn)
  function render(go) {
    ix = index(data);
    const list = roots(data, ix);
    if (go) focus = go;
    if (!person(focus)) focus = '';
    const trees = list.map(id => ({id, ...layout(data, id, ix)}));
    tree = trees.find(t => t.id === root && (!focus || t.ids.has(focus))) || trees.find(t => focus && t.ids.has(focus)) || trees[0];
    root = tree?.id || '';
    $('count').textContent = data.people.length ? data.people.length + ' người, ' + (Math.max(...tree.cards.map(c => c.depth)) + 1) + ' đời' : '';
    $('roots').innerHTML = list.length > 1 ? list.map(id => '<button type="button" class="kt-chip" data-root="' + id + '" aria-pressed="' + (id === root) + '">Nhà ' + esc(person(id).name) + '</button>').join('') : '';
    document.querySelector('.gp-zoom').hidden = !tree;
    if (!tree) {
      $('stage').style.cssText = '';
      $('stage').innerHTML = '<div class="gp-empty"><h2>Chưa có ai trong gia phả</h2><p class="kt-mute">Bắt đầu từ cụ cao nhất mà anh biết rồi thêm con cháu xuống dưới. Hoặc bắt đầu từ chính anh rồi thêm cha mẹ lên trên.</p><button type="button" class="kt-btn" data-first>Thêm người đầu tiên</button></div>';
      return;
    }
    const depths = [...new Set(tree.cards.map(c => c.depth))];
    $('stage').innerHTML = '<svg width="' + tree.w + '" height="' + tree.h + '" aria-hidden="true">' + tree.lines.map(l => '<path d="' + l.d + '"' + (l.couple ? ' class="is-couple"' : l.alt ? ' class="is-alt"' : '') + '/>').join('') + '</svg>' +
      depths.map(d => '<div class="gp-gen" style="top:' + (PAD + d * ROW - 28) + 'px"><span>Đời ' + (d + 1) + '</span></div>').join('') +
      tree.cards.map(c => { const p = person(c.id); return '<button type="button" class="gp-card' + (p.sex === 'f' ? ' is-f' : '') + (p.gone ? ' is-gone' : '') + (p.id === focus ? ' is-focus' : '') + '" data-id="' + p.id + '" style="left:' + c.x + 'px;top:' + c.y + 'px"><b>' + esc(p.name) + '</b><span>' + esc(life(p) || (p.sex === 'f' ? 'nữ' : 'nam')) + '</span></button>'; }).join('');
    setZoom(zoom);
    if (go) center(go);
  }
  function setZoom(next) {
    zoom = Math.min(1.6, Math.max(Math.min(.3, whole()), next));   // cây rất rộng: thu nhỏ được tới khi thấy cả cây
    // chừa đáy để nút Việc cần làm và R&D không che đời cuối
    Object.assign($('stage').style, {width: tree.w + 'px', height: tree.h + 90 / zoom + 'px', zoom});
  }
  const whole = () => Math.min(1, view.clientWidth / tree.w, view.clientHeight / tree.h);
  const fit = () => { setZoom(whole()); view.scrollTo(0, 0); };
  function center(id) {
    const c = tree.cards.find(x => x.id === id);
    if (c) view.scrollTo((c.x + W / 2) * zoom - view.clientWidth / 2, (c.y + H / 2) * zoom - view.clientHeight / 2);
  }

  const who = ids => ids.map(id => '<button type="button" class="gp-who" data-show="' + id + '">' + esc(person(id).name) + '</button>').join('');
  const close = '<button type="button" class="kt-del gp-close" data-close aria-label="Đóng">×</button>';
  const open = html => { box.innerHTML = html; GDHomeShell.icons(); if (!box.open) box.showModal(); box.scrollTop = 0; };
  function show(id) {
    const p = person(id), mates = ix.spouses(id), kids = ix.kids(id).map(k => k.id), missing = p.parents.length > 1 ? [] : p.parents.length ? [person(p.parents[0]).sex === 'm' ? 'f' : 'm'] : ['m', 'f'];
    const rows = [['Tên khác', esc(p.alias)], ['Sinh', esc(p.birth)], ['Mất', p.gone && esc(p.death || 'đã mất')], ['Ngày giỗ', p.gio && esc(p.gio) + ' âm lịch'], ['An táng', esc(p.grave)], ['Quê, nơi ở', esc(p.place)],
      ['Cha mẹ', who(p.parents)], [p.sex === 'm' ? 'Vợ' : 'Chồng', who(mates)], ['Con', who(kids)], ['Con thứ', p.rank || ''], ['Ghi chú', esc(p.note)]].filter(r => r[1]);
    const other = roots(data, ix).filter(r => r !== root && layout(data, r, ix).ids.has(id));
    box.removeAttribute('data-no-backdrop-close');
    open('<div>' + close + '<h2 id="gp-name">' + esc(p.name) + '</h2><p class="kt-mute">' + (p.sex === 'f' ? 'Nữ' : 'Nam') + '</p>' + (rows.length ? '<dl>' + rows.map(r => '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>').join('') + '</dl>' : '<p></p>') +
      '<div class="kt-chips"><button type="button" class="kt-chip" data-add="child">Thêm con</button><button type="button" class="kt-chip" data-add="spouse">Thêm ' + (p.sex === 'm' ? 'vợ' : 'chồng') + '</button>' +
      missing.map(s => '<button type="button" class="kt-chip" data-add="parent" data-sex="' + s + '">Thêm ' + (s === 'm' ? 'cha' : 'mẹ') + '</button>').join('') +
      other.map(r => '<button type="button" class="kt-chip" data-goto="' + r + '">Xem cây nhà ' + esc(person(r).name) + '</button>').join('') +
      '<button type="button" class="kt-chip" data-edit>Sửa thông tin</button><button type="button" class="kt-del" data-remove aria-label="Xoá ' + esc(p.name) + '" title="Xoá"><i data-lucide="trash-2"></i></button></div></div>');
    box.dataset.id = id;
  }
  // Form thêm / sửa 1 người. as = first | child | spouse | parent; bỏ trống = sửa người đang mở
  function form({as, of, sex = 'm'}) {
    const p = as ? {sex, parents: []} : person(of), base = as && of ? person(of) : null;
    const title = !as ? 'Sửa thông tin' : as === 'first' ? 'Người đầu tiên' : (as === 'child' ? 'Thêm con của ' : as === 'spouse' ? 'Thêm ' + (sex === 'f' ? 'vợ' : 'chồng') + ' của ' : 'Thêm ' + (sex === 'f' ? 'mẹ' : 'cha') + ' của ') + base.name;
    const known = as === 'child' ? of : as ? '' : p.parents[0], mates = known ? ix.spouses(known) : [], chosen = as ? mates.at(-1) : p.parents[1];
    const field = (label, name, extra = '') => '<label>' + label + '<input name="' + name + '" value="' + esc(p[name] || '') + '" ' + extra + '></label>';
    box.setAttribute('data-no-backdrop-close', '');   // bấm nhầm ra ngoài không mất chữ đang gõ
    open('<form>' + close + '<h2 id="gp-name">' + esc(title) + '</h2><p class="kt-mute">Chỉ cần họ tên, phần khác bổ sung sau.</p>' + field('Họ tên', 'name', 'required maxlength="120" autocomplete="off"') +
      '<fieldset aria-label="Giới tính">' + [['m', 'Nam'], ['f', 'Nữ']].map(([v, t]) => '<label class="kt-inline"><input type="radio" name="sex" value="' + v + '"' + ((p.sex || 'm') === v ? ' checked' : '') + '>' + t + '</label>').join('') +
      '<label class="kt-inline"><input type="checkbox" name="gone"' + (p.gone ? ' checked' : '') + '>Đã mất</label></fieldset>' +
      (mates.length ? '<label>' + (person(known).sex === 'm' ? 'Mẹ' : 'Cha') + '<select name="other">' + mates.map(m => '<option value="' + m + '"' + (m === chosen ? ' selected' : '') + '>' + esc(person(m).name) + '</option>').join('') + '<option value=""' + (chosen ? '' : ' selected') + '>Chưa rõ</option></select></label>' : '') +
      '<div class="kt-row">' + field('Sinh', 'birth', 'maxlength="40" placeholder="Năm hoặc ngày"') + field('Con thứ', 'rank', 'type="number" min="0" max="30" inputmode="numeric"') + '</div>' +
      '<div data-gone' + (p.gone ? '' : ' hidden') + '><div class="kt-row">' + field('Mất', 'death', 'maxlength="40" placeholder="Năm hoặc ngày"') + field('Ngày giỗ (âm lịch)', 'gio', 'maxlength="5" placeholder="15/7"') + '</div>' + field('Nơi an táng', 'grave', 'maxlength="200"') + '</div>' +
      field('Tên khác (tên huý, tên thường gọi)', 'alias', 'maxlength="120"') + field('Quê quán, nơi ở', 'place', 'maxlength="200"') +
      '<label>Ghi chú<textarea name="note" rows="3" maxlength="3000">' + esc(p.note || '') + '</textarea></label><p class="kt-error" role="alert"></p><div class="gp-foot"><button class="kt-btn">Lưu</button><button type="button" class="kt-btn kt-chip" data-close>Huỷ</button></div></form>');
    const el = box.querySelector('form'), id = as ? uid() : of;
    el.elements.name.focus();
    el.elements.gone.onchange = () => { box.querySelector('[data-gone]').hidden = !el.elements.gone.checked; };
    el.onsubmit = async event => {
      event.preventDefault();
      const input = {...Object.fromEntries(new FormData(el)), id, gone: el.elements.gone.checked}, error = el.querySelector('.kt-error');
      if (!input.gone) input.death = input.gio = input.grave = '';
      error.textContent = input.gio && !/^\d{1,2}\/\d{1,2}$/.test(input.gio.trim()) ? 'Ngày giỗ ghi ngày/tháng âm lịch, ví dụ 15/7.' : '';
      if (error.textContent) return el.elements.gio.focus();
      const button = el.querySelector('.kt-btn'); button.disabled = true;
      const ok = await kho.send(as ? {person: input, as, of, other: input.other} : {edit: input});
      button.disabled = false;
      if (ok) { box.close(); render(id); focusCard(id); }
    };
  }
  const focusCard = id => document.querySelector('.gp-card[data-id="' + id + '"]')?.focus({preventScroll: true});

  $('stage').addEventListener('click', event => {
    if (event.target.closest('[data-first]')) return form({as: 'first'});
    const card = event.target.closest('.gp-card');
    if (card && !dragged) { focus = card.dataset.id; show(focus); }
  });
  $('roots').addEventListener('click', event => { const b = event.target.closest('[data-root]'); if (b) { root = b.dataset.root; render(root); } });
  document.querySelector('.gp-zoom').addEventListener('click', event => { const b = event.target.closest('[data-zoom]'); if (b) +b.dataset.zoom ? zoomAt(zoom * (b.dataset.zoom > 0 ? 1.25 : .8)) : fit(); });
  // giữ nguyên điểm giữa khung khi phóng to thu nhỏ
  function zoomAt(next, px = view.clientWidth / 2, py = view.clientHeight / 2) {
    const x = (view.scrollLeft + px) / zoom, y = (view.scrollTop + py) / zoom;
    setZoom(next); view.scrollTo(x * zoom - px, y * zoom - py);
  }
  view.addEventListener('wheel', event => { if (!event.ctrlKey || !tree) return; event.preventDefault(); const r = view.getBoundingClientRect(); zoomAt(zoom * (event.deltaY < 0 ? 1.1 : .9), event.clientX - r.left, event.clientY - r.top); }, {passive: false});
  // Kéo nền bằng chuột để dời sơ đồ (điện thoại vuốt sẵn có)
  let dragged = false;
  view.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button) return;
    const from = {x: event.clientX, y: event.clientY, l: view.scrollLeft, t: view.scrollTop}; dragged = false;
    const move = e => { if (!dragged && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 5) return; dragged = true; view.classList.add('is-drag'); view.scrollTo(from.l - e.clientX + from.x, from.t - e.clientY + from.y); };
    addEventListener('pointermove', move);
    addEventListener('pointerup', () => { removeEventListener('pointermove', move); view.classList.remove('is-drag'); setTimeout(() => { dragged = false; }); }, {once: true});
  });
  box.addEventListener('click', async event => {
    const b = event.target.closest('button'), id = box.dataset.id; if (!b) return;
    const d = b.dataset, p = person(id);
    if ('close' in d) { box.close(); focusCard(focus); }
    else if (d.show) { focus = d.show; render(focus); show(focus); }
    else if (d.add) form({as: d.add, of: id, sex: d.sex || (d.add === 'spouse' && p.sex === 'm' ? 'f' : 'm')});
    else if ('edit' in d) form({of: id});
    else if (d.goto) { box.close(); root = d.goto; render(id); focusCard(id); }
    else if ('remove' in d && await GDHomeShell.confirm({title: 'Xoá khỏi gia phả?', message: p.name + '. Xoá rồi phải nhập lại từ đầu.', okText: 'Xoá', danger: true}) && await kho.send({del: id})) box.close();
  });
  kho.onchange = () => { data = kho.data; render(); };
  render();
  if (tree) { view.scrollLeft = (tree.w - view.clientWidth) / 2; if (tree.w > view.clientWidth) center(root); }
  GDHomeShell.icons();
})();
