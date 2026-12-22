/* Dữ liệu trao đổi → Ghi chú chung: kho ý tưởng chia thành các vùng tự đặt tên, mỗi vùng là danh sách gạch đầu dòng.
   Kéo việc từ "Việc cần làm" (hoặc chữ bất kỳ) thả vào vùng → thành gạch đầu dòng; kéo gạch đầu dòng giữa các vùng.
   Lưu chung tài liệu /api/reply-templates (phần notes) qua window.GDHomeReply. */
(() => {
  const S = window.GDHomeShell, R = window.GDHomeReply, esc = v => S.escape(String(v));
  const panel = document.getElementById('nt-panel'), box = document.getElementById('nt-zones');
  if (!panel || !R) return;
  const NOTE_DRAG = 'application/x-gd-note';
  const uid = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const DEFAULT = ['Ý tưởng mới', 'Chờ phân loại', 'Sẽ thực hiện'];
  const notes = () => {
    R.state.saved.notes ||= {zones: []};
    if (!R.state.saved.notes.zones.length) R.state.saved.notes.zones = DEFAULT.map(name => ({id: uid(), name, items: []}));
    return R.state.saved.notes;
  };
  const zoneOf = id => notes().zones.find(z => z.id === id);
  let timer = 0;
  const save = () => { clearTimeout(timer); S.saveStatus(document.getElementById('save-status'), 'pending'); timer = setTimeout(() => R.persist(), 600); };

  function render() {
    box.innerHTML = notes().zones.map(z => '<section class="nt-zone" data-zone="' + esc(z.id) + '">' +
      '<header><input class="nt-zone-name" value="' + esc(z.name) + '" maxlength="60" aria-label="Tên vùng"><small>' + z.items.length + '</small>' +
      '<button type="button" class="nt-x" data-del-zone title="Xoá vùng">×</button></header>' +
      '<ul>' + z.items.map(i => '<li draggable="true" data-item="' + esc(i.id) + '"><span class="nt-text" contenteditable="plaintext-only" spellcheck="false">' + esc(i.text) + '</span>' +
        '<button type="button" class="nt-x" data-del-item title="Xoá dòng">×</button></li>').join('') + '</ul>' +
      '<input class="nt-add" placeholder="+ Thêm ý (Enter)" maxlength="500" aria-label="Thêm ý vào vùng"></section>').join('') +
      '<button type="button" class="nt-zone nt-new-zone" data-new-zone>+ Thêm vùng</button>';
  }

  function addItems(zone, text) {
    const lines = String(text).split(/\r?\n/).map(t => t.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean).slice(0, 50);
    for (const line of lines) zone.items.push({id: uid(), text: line.slice(0, 500)});
    return lines.length;
  }

  box.addEventListener('click', async event => {
    if (event.target.closest('[data-new-zone]')) { notes().zones.push({id: uid(), name: 'Vùng mới', items: []}); render(); save(); box.querySelector('.nt-zone:nth-last-child(2) .nt-zone-name')?.select(); return; }
    const zoneEl = event.target.closest('[data-zone]'), zone = zoneEl && zoneOf(zoneEl.dataset.zone);
    if (!zone) return;
    if (event.target.closest('[data-del-zone]')) {
      if (zone.items.length && !(await S.confirm({title: 'Xoá vùng “' + zone.name + '”?', message: 'Xoá luôn ' + zone.items.length + ' ý trong vùng.', okText: 'Xoá', danger: true}))) return;
      notes().zones = notes().zones.filter(z => z !== zone); render(); save();
    }
    if (event.target.closest('[data-del-item]')) { const id = event.target.closest('[data-item]').dataset.item; zone.items = zone.items.filter(i => i.id !== id); render(); save(); }
  });
  box.addEventListener('input', event => {
    const zone = zoneOf(event.target.closest('[data-zone]')?.dataset.zone);
    if (!zone) return;
    if (event.target.matches('.nt-zone-name')) { zone.name = event.target.value; save(); }
    if (event.target.matches('.nt-text')) { const item = zone.items.find(i => i.id === event.target.closest('[data-item]').dataset.item); if (item) { item.text = event.target.textContent.slice(0, 500); save(); } }
  });
  box.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    const zone = zoneOf(event.target.closest('[data-zone]')?.dataset.zone);
    if (!zone) return;
    if (event.target.matches('.nt-add') && event.target.value.trim()) {
      event.preventDefault(); addItems(zone, event.target.value); render(); save();
      box.querySelector('[data-zone="' + zone.id + '"] .nt-add')?.focus();
    } else if (event.target.matches('.nt-text, .nt-zone-name')) { event.preventDefault(); event.target.blur(); }
  });
  // Kéo thả: gạch đầu dòng giữa các vùng; việc từ "Việc cần làm" / chữ từ nơi khác thành dòng mới
  box.addEventListener('dragstart', event => {
    const li = event.target.closest?.('[data-item]');
    if (!li) return;
    event.dataTransfer.setData(NOTE_DRAG, li.closest('[data-zone]').dataset.zone + '/' + li.dataset.item);
    event.dataTransfer.setData('text/plain', li.textContent.replace(/×$/, '').trim());
    event.dataTransfer.effectAllowed = 'move';
  });
  box.addEventListener('dragover', event => {
    const zoneEl = event.target.closest?.('.nt-zone[data-zone]');
    if (!zoneEl) return;
    event.preventDefault();
    box.querySelectorAll('.is-drop').forEach(z => z !== zoneEl && z.classList.remove('is-drop'));
    zoneEl.classList.add('is-drop');
  });
  box.addEventListener('dragleave', event => { if (!event.relatedTarget || !box.contains(event.relatedTarget)) box.querySelectorAll('.is-drop').forEach(z => z.classList.remove('is-drop')); });
  box.addEventListener('drop', event => {
    const zoneEl = event.target.closest?.('.nt-zone[data-zone]'), zone = zoneEl && zoneOf(zoneEl.dataset.zone);
    box.querySelectorAll('.is-drop').forEach(z => z.classList.remove('is-drop'));
    if (!zone) return;
    event.preventDefault();
    const moved = event.dataTransfer.getData(NOTE_DRAG);
    if (moved) {
      const [fromId, itemId] = moved.split('/'), from = zoneOf(fromId), item = from?.items.find(i => i.id === itemId);
      if (!item) return;
      from.items = from.items.filter(i => i !== item);
      const before = event.target.closest('[data-item]'), at = before ? zone.items.findIndex(i => i.id === before.dataset.item) : -1;
      zone.items.splice(at < 0 ? zone.items.length : at, 0, item);
    } else if (!addItems(zone, event.dataTransfer.getData('text/plain'))) return;
    else S.toast('Đã thêm vào “' + zone.name + '”');
    render(); save();
  });
  document.addEventListener('gd-reply-reload', render);
  // Mở mục Ghi chú chung ở cột menu: ẩn phần mẫu trả lời
  document.getElementById('mt-nav').addEventListener('click', event => {
    const b = event.target.closest('button[data-kho]');
    if (!b) return;
    const on = b.dataset.kho === 'note';
    for (const sel of ['.mt-grid', '.mt-bar', '#sv-panel']) if (on) document.querySelector(sel).hidden = true;
    if (on) { document.getElementById('mt-new').hidden = true; if (!document.activeElement?.closest?.('#nt-zones')) render(); }
  });
})();
