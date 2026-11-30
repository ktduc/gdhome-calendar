/* Bảng trắng (/bang-trang): mỗi dự án 1 bảng kiểu Miro – ảnh, giấy ghi chú, chữ, mũi tên; phiếu khảo sát của dự án tự vào bảng. */
(() => {
  const Shell = window.GDHomeShell, esc = v => Shell.escape(String(v ?? ''));
  const $ = id => document.getElementById(id);
  const board = $('wb-board'), world = $('wb-world'), bar = $('wb-bar'), fileInput = $('wb-file');
  const NOTE_COLORS = ['#fde68a', '#fecaca', '#bbf7d0', '#bfdbfe', '#fed7aa', '#ffffff'];
  const INK_COLORS = ['#b91c1c', '#111827', '#1d4ed8', '#15803d', '#c2410c'];
  const S = {pid: '', items: [], updatedAt: 0, view: {x: 0, y: 0, k: 1}, tool: 'select', sel: new Set(), hist: [], fut: [], editing: null, drag: null, ptr: null, touches: new Map()};
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const byIdItem = id => S.items.find(it => it.id === id);

  // ---------- ảnh từ kho chung ----------
  const urls = new Map(), loading = new Set();
  function imgUrl(name) {
    if (urls.has(name)) return urls.get(name);
    if (!loading.has(name)) {
      loading.add(name);
      fetch('/api/materials/assets/' + encodeURIComponent(name), {headers: Shell.authHeaders()})
        .then(r => r.ok ? r.blob() : Promise.reject(new Error('HTTP ' + r.status)))
        .then(b => { urls.set(name, URL.createObjectURL(b)); render(); }, () => {});
    }
    return '';
  }

  // ---------- vẽ ----------
  const toWorld = (cx, cy) => { const r = board.getBoundingClientRect(); return [(cx - r.left - S.view.x) / S.view.k, (cy - r.top - S.view.y) / S.view.k]; };
  const toScreen = (x, y) => [x * S.view.k + S.view.x, y * S.view.k + S.view.y];
  function applyView() {
    world.style.transform = `translate(${S.view.x}px, ${S.view.y}px) scale(${S.view.k})`;
    board.style.backgroundSize = 24 * S.view.k + 'px ' + 24 * S.view.k + 'px';
    board.style.backgroundPosition = S.view.x + 'px ' + S.view.y + 'px';
    $('wb-zoom').textContent = Math.round(S.view.k * 100) + '%';
    placeBar();
  }
  const box = it => `left:${it.x}px;top:${it.y}px;width:${it.w}px;`;
  function surveyHtml(text) {
    const [head, ...blocks] = String(text || '').split('\n\n');
    return '<h3>' + esc(head.replace(/^NHU CẦU KHÁCH\s*-?\s*/, 'Phiếu khảo sát ')) + '</h3><small>Tự đồng bộ từ phiếu khảo sát khách điền</small>' +
      blocks.map(b => { const [t, ...lines] = b.split('\n'); return '<h4>' + esc(t) + '</h4>' + lines.map(l => '<p>' + esc(l) + '</p>').join(''); }).join('');
  }
  function itemHtml(it) {
    const sel = S.sel.has(it.id) ? ' is-sel' : '';
    if (it.t === 'note') return `<div class="wb-item wb-note${sel}" data-id="${it.id}" style="${box(it)}height:${it.h}px;background:${it.color || NOTE_COLORS[0]};font-size:${it.size || 22}px">${esc(it.text)}</div>`;
    if (it.t === 'text') return `<div class="wb-item wb-text${sel}" data-id="${it.id}" style="${box(it)}color:${it.color || INK_COLORS[0]};font-size:${it.size || 28}px">${esc(it.text)}</div>`;
    if (it.t === 'survey') return `<div class="wb-item wb-survey${sel}" data-id="${it.id}" style="${box(it)}">${surveyHtml(it.text)}</div>`;
    if (it.t === 'img') { const u = imgUrl(it.name); return `<div class="wb-item wb-img${sel}${u ? '' : ' is-missing'}" data-id="${it.id}" style="${box(it)}height:${it.h}px">${u ? `<img src="${u}" alt="">` : ''}</div>`; }
    return '';
  }
  function lineSvg(it) {
    const [[x1, y1], [x2, y2]] = it.pts, c = it.color || '#111827', w = it.size || 3, a = Math.atan2(y2 - y1, x2 - x1), L = 8 + w * 3;
    const head = it.arrow ? `<polygon points="${x2},${y2} ${x2 - L * Math.cos(a - .45)},${y2 - L * Math.sin(a - .45)} ${x2 - L * Math.cos(a + .45)},${y2 - L * Math.sin(a + .45)}" fill="${c}"/>` : '';
    const sel = S.sel.has(it.id) ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2563eb" stroke-width="${w + 6}" opacity=".25"/>` : '';
    return sel + `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>${head}` +
      `<line class="wb-hit" data-id="${it.id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${Math.max(16, w + 12) / S.view.k}"/>`;
  }
  function render() {
    if (S.editing) return;
    const lines = S.items.filter(it => it.t === 'line');
    let handles = '';
    const one = S.sel.size === 1 && byIdItem([...S.sel][0]);
    if (one?.t === 'line') handles = one.pts.map((p, i) => `<div class="wb-handle is-pt" data-h="p${i}" style="left:${p[0]}px;top:${p[1]}px;transform:scale(${1 / S.view.k})"></div>`).join('');
    else if (one && one.t !== 'survey') { const h = elH(one); handles = `<div class="wb-handle" data-h="se" style="left:${one.x + one.w}px;top:${one.y + h}px;transform:scale(${1 / S.view.k})"></div>`; }
    world.innerHTML = S.items.filter(it => it.t !== 'line').map(itemHtml).join('') +
      `<svg class="wb-lines" width="1" height="1">${lines.map(lineSvg).join('')}</svg>` + handles + (S.drag?.type === 'box' ? boxHtml(S.drag) : '');
    $('wb-empty').hidden = !!S.items.length;
    $('wb-empty').textContent = S.pid ? 'Bảng trống. Dán ảnh (Ctrl+V), kéo thả ảnh, hoặc chọn công cụ bên trái.' : 'Chọn dự án ở góc phải trên để mở bảng.';
    document.querySelector('[data-act=undo]').disabled = !S.hist.length;
    document.querySelector('[data-act=redo]').disabled = !S.fut.length;
    applyView();
  }
  const elH = it => it.t === 'text' || it.t === 'survey' ? (world.querySelector(`[data-id="${it.id}"]`)?.offsetHeight || it.h) : it.h;
  const boxHtml = d => { const [x0, y0] = d.a, [x1, y1] = d.b; return `<div class="wb-box" style="left:${Math.min(x0, x1)}px;top:${Math.min(y0, y1)}px;width:${Math.abs(x1 - x0)}px;height:${Math.abs(y1 - y0)}px"></div>`; };
  function bounds(list = S.items) {
    if (!list.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const it of list) {
      const pts = it.t === 'line' ? it.pts : [[it.x, it.y], [it.x + it.w, it.y + elH(it)]];
      for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    }
    return {x0, y0, x1, y1};
  }
  function fit() {
    const b = bounds(), r = board.getBoundingClientRect();
    if (!b) { S.view = {x: r.width / 2, y: r.height / 2, k: 1}; return applyView(); }
    const k = Math.min(1, (r.width - 120) / Math.max(b.x1 - b.x0, 200), (r.height - 80) / Math.max(b.y1 - b.y0, 200));
    S.view = {k, x: (r.width - (b.x1 - b.x0) * k) / 2 - b.x0 * k, y: (r.height - (b.y1 - b.y0) * k) / 2 - b.y0 * k};
    render();
  }
  function zoomAt(cx, cy, f) {
    const r = board.getBoundingClientRect(), [wx, wy] = toWorld(cx, cy), k = Math.min(8, Math.max(0.03, S.view.k * f));
    S.view = {k, x: cx - r.left - wx * k, y: cy - r.top - wy * k};
    render();
  }

  // ---------- thanh sửa nhanh trên đối tượng đang chọn ----------
  function placeBar() {
    const list = [...S.sel].map(byIdItem).filter(Boolean);
    if (!list.length || S.drag || S.editing) { bar.hidden = true; return; }
    const one = list.length === 1 ? list[0] : null, t = one?.t;
    const colors = t === 'note' ? NOTE_COLORS : (t === 'text' || t === 'line') ? INK_COLORS : [];
    bar.innerHTML = colors.map(c => `<button type="button" class="wb-sw${(one.color || colors[0]) === c ? ' is-on' : ''}" style="background:${c}" data-color="${c}" aria-label="Màu ${c}"></button>`).join('') +
      (colors.length ? '<span class="wb-sep"></span>' : '') +
      (t === 'note' || t === 'text' || t === 'line' ? '<button type="button" data-bar="smaller" title="Nhỏ hơn">A−</button><button type="button" data-bar="bigger" title="To hơn">A+</button>' : '') +
      (t === 'line' ? `<button type="button" data-bar="arrow" title="Bật / tắt đầu mũi tên">${one.arrow ? '→' : '—'}</button>` : '') +
      '<button type="button" data-bar="front" title="Đưa lên trên">⤒</button><button type="button" data-bar="back" title="Đưa xuống dưới">⤓</button>' +
      '<button type="button" data-bar="dup" title="Nhân bản (Ctrl+D)">⧉</button><button type="button" data-bar="del" title="Xoá (Delete)">🗑</button>';
    bar.hidden = false;
    const b = bounds(list), [sx, sy] = toScreen(b.x0, b.y0), [ex] = toScreen(b.x1, b.y0), r = board.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.width - bar.offsetWidth - 8, (sx + ex) / 2 - bar.offsetWidth / 2));
    bar.style.left = left + 'px';
    bar.style.top = Math.max(8, sy - bar.offsetHeight - 14) + 'px';
  }
  bar.addEventListener('pointerdown', e => e.stopPropagation());
  bar.addEventListener('click', e => {
    const list = [...S.sel].map(byIdItem).filter(Boolean), c = e.target.closest('[data-color]')?.dataset.color, act = e.target.closest('[data-bar]')?.dataset.bar;
    if (c) return change(() => list.forEach(it => { it.color = c; }));
    if (act === 'del') return removeSel();
    if (act === 'dup') return duplicate();
    if (act === 'arrow') return change(() => list.forEach(it => { it.arrow = !it.arrow; }));
    if (act === 'smaller' || act === 'bigger') return change(() => list.forEach(it => { const d = {note: 22, text: 28, line: 3}[it.t]; it.size = Math.max(it.t === 'line' ? 1 : 10, Math.round((it.size || d) * (act === 'bigger' ? 1.25 : 0.8))); }));
    if (act === 'front' || act === 'back') return change(() => { const rest = S.items.filter(it => !S.sel.has(it.id)); S.items = act === 'front' ? [...rest, ...list] : [...list, ...rest]; });
  });

  // ---------- sửa + hoàn tác + lưu ----------
  const snap = () => JSON.stringify(S.items);
  function pushHist(before) { S.hist.push(before); if (S.hist.length > 100) S.hist.shift(); S.fut = []; }
  function change(fn) { const before = snap(); fn(); if (snap() !== before) { pushHist(before); save(); } render(); }
  function undo() { if (!S.hist.length) return; S.fut.push(snap()); S.items = JSON.parse(S.hist.pop()); S.sel.clear(); save(); render(); }
  function redo() { if (!S.fut.length) return; S.hist.push(snap()); S.items = JSON.parse(S.fut.pop()); S.sel.clear(); save(); render(); }
  function removeSel() { if (S.sel.size) change(() => { S.items = S.items.filter(it => !S.sel.has(it.id)); S.sel.clear(); }); }
  function duplicate() {
    const copies = [...S.sel].map(byIdItem).filter(it => it && it.t !== 'survey').map(it => ({...JSON.parse(JSON.stringify(it)), id: uid(), x: it.x + 30, y: it.y + 30, ...(it.pts ? {pts: it.pts.map(p => [p[0] + 30, p[1] + 30])} : {})}));
    if (copies.length) change(() => { S.items.push(...copies); S.sel = new Set(copies.map(c => c.id)); });
  }
  let saveTimer = 0;
  function save() { if (!S.pid) return; clearTimeout(saveTimer); Shell.saveStatus($('save-status'), 'saving'); saveTimer = setTimeout(post, 800); }
  async function post(force = false) {
    const pid = S.pid;
    try {
      const res = await Shell.api('/api/boards/' + encodeURIComponent(pid), {method: 'POST', body: {items: S.items, baseAt: S.updatedAt, force}});
      if (pid === S.pid) S.updatedAt = res.updatedAt;
      Shell.saveStatus($('save-status'), 'saved');
    } catch (error) {
      if (error.status === 409) {
        if (await Shell.ask({title: 'Bảng đã được sửa ở nơi khác', message: 'Máy hoặc tab khác vừa lưu bản mới hơn. Ghi đè bằng bản trên máy này?\nChọn Huỷ: tải lại bản mới nhất (bỏ thay đổi vừa rồi).', okText: 'Ghi đè', danger: true})) return post(true);
        return open(pid);
      }
      Shell.saveStatus($('save-status'), 'error');
      Shell.toast('Không lưu được bảng: ' + error.message);
    }
  }

  // ---------- viết chữ trực tiếp trên bảng ----------
  function startEdit(id, selectAll) {
    const it = byIdItem(id), el = world.querySelector(`[data-id="${id}"]`);
    if (!it || !el || (it.t !== 'note' && it.t !== 'text')) return;
    S.sel = new Set([id]); render();
    const node = world.querySelector(`[data-id="${id}"]`);
    S.editing = {id, before: snap()};
    bar.hidden = true;
    node.contentEditable = 'true';
    node.focus();
    const range = document.createRange(); range.selectNodeContents(node); if (!selectAll) range.collapse(false);
    getSelection().removeAllRanges(); getSelection().addRange(range);
    node.addEventListener('blur', () => {
      const ed = S.editing; S.editing = null;
      const cur = byIdItem(id);
      if (cur) { cur.text = node.innerText.replace(/\n$/, ''); if (cur.t === 'text') cur.h = node.offsetHeight; }
      if (cur?.t === 'text' && !cur.text.trim()) S.items = S.items.filter(x => x.id !== id);
      if (snap() !== ed.before) { pushHist(ed.before); save(); }
      render();
    }, {once: true});
    node.addEventListener('keydown', e => { if (e.key === 'Escape') node.blur(); e.stopPropagation(); });
  }
  function addAt(t, [x, y]) {
    const it = t === 'note' ? {id: uid(), t, x: x - 120, y: y - 120, w: 240, h: 240, text: '', color: NOTE_COLORS[0]}
      : {id: uid(), t: 'text', x, y: y - 18, w: 360, h: 40, text: '', color: INK_COLORS[0]};
    const before = snap();
    S.items.push(it);
    setTool('select');
    render();
    startEdit(it.id, true);
    S.editing.before = before;   // hoàn tác 1 lần xoá luôn đối tượng mới
  }

  // ---------- ảnh: chọn tệp, dán, kéo thả ----------
  async function addImages(files, at) {
    files = [...files].filter(f => /^image\//.test(f.type));
    if (!files.length || !S.pid) return S.pid || Shell.toast('Chọn dự án trước.');
    Shell.toast('Đang tải ' + files.length + ' ảnh lên…');
    const added = [];
    for (const [i, file] of files.entries()) {
      try {
        const {full} = await window.GDHomeImages.compress(file);
        const res = await window.GDHomeImages.uploadAsset(full, Shell.authHeaders), name = typeof res === 'string' ? res : res?.name;
        const bm = await createImageBitmap(full), s = Math.min(1, 600 / bm.width), w = Math.round(bm.width * s), h = Math.round(bm.height * s);
        bm.close?.();
        added.push({id: uid(), t: 'img', name, x: Math.round(at[0] - w / 2 + i * 40), y: Math.round(at[1] - h / 2 + i * 40), w, h});
      } catch (error) { Shell.toast('Không tải được ảnh ' + file.name + ': ' + error.message); }
    }
    if (added.length) change(() => { S.items.push(...added); S.sel = new Set(added.map(a => a.id)); });
  }
  const pointerWorld = () => S.ptr ? toWorld(S.ptr.x, S.ptr.y) : (r => toWorld(r.left + r.width / 2, r.top + r.height / 2))(board.getBoundingClientRect());
  fileInput.addEventListener('change', () => { const files = [...fileInput.files]; fileInput.value = ''; addImages(files, pointerWorld()); });
  board.addEventListener('dragover', e => { e.preventDefault(); });
  board.addEventListener('drop', e => { e.preventDefault(); addImages(e.dataTransfer.files, toWorld(e.clientX, e.clientY)); });
  // dán chữ thường (không phải ảnh) = 1 khối chữ ở chỗ chuột; ảnh do bộ dán chung trong shell.js đưa vào #wb-file
  window.addEventListener('paste', e => {
    if (S.editing || !S.pid || e.target.closest?.('input,textarea,select,[contenteditable=true]') || Shell.clipboardFiles(e.clipboardData).length) return;
    const text = e.clipboardData.getData('text/plain').trim();
    if (!text) return;
    e.preventDefault();
    const [x, y] = pointerWorld();
    change(() => { const it = {id: uid(), t: 'text', x, y, w: 420, h: 40, text: text.slice(0, 8000), color: INK_COLORS[1], size: 22}; S.items.push(it); S.sel = new Set([it.id]); });
  });

  // ---------- chuột / chạm ----------
  function setTool(t) {
    S.tool = t;
    document.querySelectorAll('.wb-tools [data-tool]').forEach(b => b.classList.toggle('is-on', b.dataset.tool === t));
    board.className = 'wb-board tool-' + t;
  }
  board.addEventListener('pointermove', e => { S.ptr = {x: e.clientX, y: e.clientY}; }, {passive: true});
  board.addEventListener('pointerdown', e => {
    if (S.editing && e.target.closest('[contenteditable=true]')) return;
    if (e.button === 2) return;
    S.touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (S.touches.size === 2) { const [a, b] = [...S.touches.values()]; S.drag = {type: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1])}; return; }
    if (S.editing) document.activeElement?.blur();
    if (!S.pid) return;
    board.setPointerCapture(e.pointerId);
    board.focus({preventScroll: true});
    const w = toWorld(e.clientX, e.clientY), before = snap(), h = e.target.closest('[data-h]')?.dataset.h;
    const hitId = e.target.closest('[data-id]')?.dataset.id;
    if (e.button === 1) { S.drag = {type: 'pan', sx: e.clientX, sy: e.clientY, v: {...S.view}}; return; }
    if (h) { const it = byIdItem([...S.sel][0]); S.drag = {type: h === 'se' ? 'resize' : 'pt', h, it, base: JSON.parse(JSON.stringify(it)), w, before, hgt: elH(it)}; return; }
    if (S.tool === 'note' || S.tool === 'text') { e.preventDefault(); addAt(S.tool, w); return; }
    if (S.tool === 'line') { const it = {id: uid(), t: 'line', x: 0, y: 0, w: 1, h: 1, pts: [w, w], arrow: true, color: INK_COLORS[0], size: 3}; S.items.push(it); S.drag = {type: 'pt', h: 'p1', it, base: JSON.parse(JSON.stringify(it)), w, before, fresh: true}; return; }
    if (hitId) {
      if (e.shiftKey) { S.sel.has(hitId) ? S.sel.delete(hitId) : S.sel.add(hitId); }
      else if (!S.sel.has(hitId)) S.sel = new Set([hitId]);
      S.drag = {type: 'move', w, before, base: new Map([...S.sel].map(id => [id, JSON.parse(JSON.stringify(byIdItem(id)))]))};
      render(); return;
    }
    if (e.shiftKey) { S.drag = {type: 'box', a: w, b: w}; return; }
    S.drag = {type: 'pan', sx: e.clientX, sy: e.clientY, v: {...S.view}, clear: true};
  });
  board.addEventListener('pointermove', e => {
    if (S.touches.has(e.pointerId)) S.touches.set(e.pointerId, [e.clientX, e.clientY]);
    const d = S.drag;
    if (!d) return;
    if (d.type === 'pinch') {
      const [a, b] = [...S.touches.values()]; if (!b) return;
      const nd = Math.hypot(a[0] - b[0], a[1] - b[1]); zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, nd / d.d); d.d = nd; return;
    }
    if (d.type === 'pan') {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 3) { d.moved = true; board.classList.add('is-panning'); }
      S.view = {...d.v, x: d.v.x + e.clientX - d.sx, y: d.v.y + e.clientY - d.sy}; applyView(); return;
    }
    const w = toWorld(e.clientX, e.clientY), dx = w[0] - d.w[0], dy = w[1] - d.w[1];
    d.moved = true;
    if (d.type === 'box') d.b = w;
    else if (d.type === 'move') for (const [id, b] of d.base) { const it = byIdItem(id); it.x = Math.round(b.x + dx); it.y = Math.round(b.y + dy); if (b.pts) it.pts = b.pts.map(p => [Math.round(p[0] + dx), Math.round(p[1] + dy)]); }
    else if (d.type === 'pt') { const i = Number(d.h[1]), p = [Math.round(d.base.pts[i][0] + dx), Math.round(d.base.pts[i][1] + dy)]; if (e.shiftKey) { const o = d.base.pts[1 - i]; if (Math.abs(p[0] - o[0]) > Math.abs(p[1] - o[1])) p[1] = o[1]; else p[0] = o[0]; } d.it.pts[i] = p; }
    else if (d.type === 'resize') {
      const b = d.base, w2 = Math.max(30, Math.round(b.w + dx));
      d.it.w = w2;
      if (b.t === 'img') d.it.h = Math.round(w2 * b.h / b.w);   // ảnh giữ tỷ lệ
      else if (b.t === 'note') d.it.h = Math.max(30, Math.round(d.hgt + dy));
    }
    render();
  });
  function endDrag(e) {
    S.touches.delete(e.pointerId);
    const d = S.drag;
    if (!d || (d.type === 'pinch' && S.touches.size)) return;
    S.drag = null;
    board.classList.remove('is-panning');
    if (d.type === 'pan') { if (d.clear && !d.moved && S.sel.size) { S.sel.clear(); render(); } return; }
    if (d.type === 'box') {
      const x0 = Math.min(d.a[0], d.b[0]), x1 = Math.max(d.a[0], d.b[0]), y0 = Math.min(d.a[1], d.b[1]), y1 = Math.max(d.a[1], d.b[1]);
      S.sel = new Set(S.items.filter(it => { const b = bounds([it]); return b.x0 >= x0 && b.x1 <= x1 && b.y0 >= y0 && b.y1 <= y1; }).map(it => it.id));
      return render();
    }
    if (d.fresh) {
      const [[ax, ay], [bx, by]] = d.it.pts;
      if (Math.hypot(bx - ax, by - ay) < 8) { S.items = S.items.filter(it => it !== d.it); return render(); }
      setTool('select'); S.sel = new Set([d.it.id]);
    }
    if (d.moved && snap() !== d.before) { pushHist(d.before); save(); }
    render();
  }
  board.addEventListener('pointerup', endDrag);
  board.addEventListener('pointercancel', endDrag);
  board.addEventListener('dblclick', e => {
    if (!S.pid || S.editing) return;
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (id) return startEdit(id, false);
    addAt('text', toWorld(e.clientX, e.clientY));
  });
  board.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey || !e.deltaX) zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
    else { S.view.x -= e.deltaX; S.view.y -= e.deltaY; applyView(); }   // bàn di chuột 2 ngón: cuộn
  }, {passive: false});
  document.addEventListener('keydown', e => {
    if (S.editing || e.target.closest?.('input,textarea,select,[contenteditable=true],dialog')) return;
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (ctrl && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (ctrl && k === 'y') { e.preventDefault(); redo(); }
    else if (ctrl && k === 'd') { e.preventDefault(); duplicate(); }
    else if (ctrl && k === 'a') { e.preventDefault(); S.sel = new Set(S.items.map(it => it.id)); render(); }
    else if (ctrl) return;
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); }
    else if (e.key === 'Escape') { S.sel.clear(); setTool('select'); render(); }
    else if (e.key === 'Enter' && S.sel.size === 1) { e.preventDefault(); startEdit([...S.sel][0], false); }
    else if ({v: 'select', n: 'note', t: 'text', a: 'line'}[k]) setTool({v: 'select', n: 'note', t: 'text', a: 'line'}[k]);
  });
  document.querySelector('.wb-tools').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tool) setTool(b.dataset.tool);
    else if (b.dataset.act === 'image') S.pid ? (S.ptr = null, fileInput.click()) : Shell.toast('Chọn dự án trước.');
    else if (b.dataset.act === 'undo') undo();
    else if (b.dataset.act === 'redo') redo();
  });
  document.querySelector('.wb-zoom').addEventListener('click', e => {
    const act = e.target.closest('button')?.dataset.act, r = board.getBoundingClientRect();
    if (act === 'fit') fit();
    else if (act) zoomAt(r.left + r.width / 2, r.top + r.height / 2, act === 'in' ? 1.25 : 0.8);
  });
  new ResizeObserver(() => applyView()).observe(board);

  // ---------- phiếu khảo sát: tự vào bảng, cập nhật mỗi lần mở ----------
  async function syncSurvey(pid, name) {
    let info;
    try { info = await Shell.api('/api/surveys/' + encodeURIComponent(pid)); } catch { return; }
    const text = window.GDHomeSurveyData?.summarize(info?.answers, name);
    if (!text || pid !== S.pid) return;
    const cur = S.items.find(it => it.t === 'survey');
    if (cur?.text === text) return;
    if (cur) cur.text = text;
    else { const b = bounds(); S.items.unshift({id: 'survey-' + uid(), t: 'survey', x: b ? Math.round(b.x0 - 720) : 0, y: b ? Math.round(b.y0) : 0, w: 640, h: 400, text}); }
    save(); render();
    if (!cur) fit();
    Shell.toast(cur ? 'Đã cập nhật phiếu khảo sát mới nhất vào bảng.' : 'Đã thêm phiếu khảo sát của dự án vào bảng.');
  }

  // ---------- dự án ----------
  let projects = [];
  async function open(pid) {
    clearTimeout(saveTimer);
    S.pid = pid; S.items = []; S.sel.clear(); S.hist = []; S.fut = []; S.updatedAt = 0;
    const url = new URL(location.href);
    pid ? url.searchParams.set('p', pid) : url.searchParams.delete('p');
    history.replaceState(null, '', url);
    try { localStorage.setItem('gd-board-last', pid); } catch { /* bỏ qua */ }
    if (pid) {
      try { const doc = await Shell.api('/api/boards/' + encodeURIComponent(pid)); if (pid !== S.pid) return; S.items = doc.items || []; S.updatedAt = doc.updatedAt || 0; }
      catch (error) { Shell.toast('Không tải được bảng: ' + error.message); }
    }
    Shell.saveStatus($('save-status'), 'saved');
    render(); fit();
    if (pid) syncSurvey(pid, projects.find(p => p.id === pid)?.name || '');
  }
  async function init() {
    try {
      const data = await Shell.api('/api/project-hub/overview');
      const key = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z]/g, '');
      const stageOf = p => key(p.profile?.stage || (p.profile?.constructionSignedAt ? 'Thi công' : 'Thiết kế'));
      const rank = p => ({thicong: 0, thietke: 1, hoanthanh: 3}[stageOf(p)] ?? 2);
      projects = (data.projects || []).sort((a, b) => rank(a) - rank(b)).map(p => ({id: p.id, name: p.name || p.id, done: stageOf(p) === 'hoanthanh'}));
    } catch (error) { Shell.toast('Không tải được danh sách dự án: ' + error.message); }
    $('wb-project').innerHTML = '<option value="">- Chọn dự án -</option>' + projects.map(p => `<option value="${esc(p.id)}">${esc(p.name)}${p.done ? ' (xong)' : ''}</option>`).join('');
    let last = new URLSearchParams(location.search).get('p') || '';
    try { last ||= localStorage.getItem('gd-board-last') || ''; } catch { /* bỏ qua */ }
    if (!projects.some(p => p.id === last)) last = '';
    $('wb-project').value = last;
    open(last);
  }
  $('wb-project').addEventListener('change', e => open(e.target.value));
  window.GDBoard = {state: S, open, render, fit};
  init();
})();
