/* Tool nhỏ → Phân loại note: dán note hoàn thiện công trình (gạch đầu dòng theo không gian), tự đoán đội thầu + điều chỉnh / phát sinh,
   xem gom theo không gian / đội / loại, đổi hàng loạt, copy chữ gửi từng đội. Lưu chung /api/tool-nho (doc.notes). */
(() => {
  const NONE = 'Chưa phân';
  const TEAMS = ['Điện', 'Thô', 'Nội thất'], KINDS = ['Điều chỉnh', 'Phát sinh'];
  const MAX = {notes: 100, items: 500, text: 1000};
  // Đoán đội theo từ khoá, xét từ trên xuống: "tủ điện", "ổ cắm cạnh cửa" là Điện; "gia cố tủ (tường)" là Nội thất
  const word = list => new RegExp('(?<!\\p{L})(?:' + list + ')(?!\\p{L})', 'iu');
  const RULES = [
    ['Điện', word('điện|ổ cắm|công tắc|đèn|led|downlight|chiếu sáng|hạt mạng|dây mạng|wifi|camera|báo khói|báo cháy|chấm công|chuông|điều ho[àa]|điều hòa|cục nóng|aptomat|máy lọc')],
    ['Thô', word('thoát|ống|rãnh|chống thấm|thăm trần|dọn trần|trát|xây|đục|láng|cán nền')],
    ['Nội thất', word('tủ|bàn|ghế|kệ|giường|rèm|gỗ|cánh|hồi|đợt|ngăn|nẹp|vách|kính|decal|keo|chữ|chặn cửa|tay nắm|bản lề|ray|khóa|khoá|đá')],
    ['Thô', word('tường|trần|sàn|sơn|gạch|cửa|chậu|nền')]
  ];
  const PS = /\(\s*(?:PS|phát sinh)\s*\)/iu, PS_WORD = word('PS|phát sinh');
  const BULLET = /^\s*(?:[-*•–+·▪☐]\s*|\d{1,3}[.)]\s+)/u, DATE = /\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/;
  const clean = v => String(v).replace(/\s+/g, ' ').trim();

  function classify(text) {
    const kind = PS_WORD.test(text) ? KINDS[1] : KINDS[0];
    return {t: clean(text.replace(PS, ' ')) || clean(text), team: (RULES.find(r => r[1].test(text)) || [''])[0], kind};
  }
  // Có gạch đầu dòng: dòng không gạch = tên không gian. Không có gạch nào: dòng đầu mỗi đoạn (cách nhau dòng trống) = tên không gian.
  // empty = các tiêu đề không có việc nào bên dưới (báo lại, không lặng lẽ bỏ)
  function parse(raw) {
    const lines = String(raw || '').normalize('NFC').replace(/\r/g, '').split('\n');
    const bullets = lines.some(l => BULLET.test(l) && !DATE.test(l.slice(0, 12)));
    const items = [], empty = [];
    let title = '', room = '', used = true, start = true;
    lines.forEach((line, i) => {
      const text = clean(line);
      if (!text) { start = true; return; }
      if (!title && !items.length && DATE.test(text)) { title = text; start = true; return; }
      const isItem = bullets ? BULLET.test(line) : !(start && clean(lines[i + 1] || ''));
      start = false;
      if (isItem) {
        const body = clean(bullets ? line.replace(BULLET, '') : line);
        if (body) { items.push({room, ...classify(body)}); used = true; }
        return;
      }
      if (!used) empty.push(room);
      room = text.replace(/\s*:$/, ''); used = false;
    });
    if (!used) empty.push(room);
    return {title, items, empty};
  }

  // Thêm việc ngay trong 1 nhóm (mỗi dòng 1 việc): trường đang gom lấy theo nhóm, còn lại tự đoán như nhập hàng loạt
  const quickItems = (raw, f, key, names) => String(raw).normalize('NFC').split('\n').map(l => clean(l.replace(BULLET, ''))).filter(Boolean).map(l => {
    const i = classify(l);
    return {room: '', t: i.t, team: i.team && nameOf(names, 'team', i.team), kind: nameOf(names, 'kind', i.kind), [f]: key};
  });

  const FIELDS = {room: 'Không gian', team: 'Đội thầu', kind: 'Loại'};
  // names = tên anh đã đổi của đội / loại có sẵn: {team: {'Điện': 'Điện – anh Nam'}, kind: {…}}, riêng từng bảng
  const BASE = {room: [], team: TEAMS, kind: KINDS};
  const nameOf = (names, f, base) => names?.[f]?.[base] || base;
  const optionsOf = (items, f, names) => [...new Set([...BASE[f].map(b => nameOf(names, f, b)), ...items.map(i => i[f]).filter(Boolean)])];
  // Đổi tên 1 nhóm trong bảng; trùng tên nhóm khác = gộp vào nhóm đó. Lần nhập sau của bảng cũng ra tên mới.
  function rename(note, f, from, to) {
    for (const b of BASE[f]) if (nameOf(note.names, f, b) === from) note.names = {...note.names, [f]: {...note.names?.[f], [b]: to}};
    note.items.forEach(i => { if (i[f] === from) i[f] = to; });
    const {[from]: moved, ...rest} = note.dates?.[f] || {};
    if (moved) note.dates = {...note.dates, [f]: {[to]: moved, ...rest}};
  }
  function group(items, f, names) {
    const keys = optionsOf(items, f, names);
    return [...keys, ''].map(k => [k, items.filter(i => i[f] === k)]).filter(g => g[1].length);
  }
  // Chữ để gửi: giữ kiểu anh nhập (tên nhóm, rồi các dòng *); nhóm theo đội / loại thì bên trong chia theo không gian
  // Lịch của nhóm: note.dates = {room|team|kind: {tên nhóm: [từ, đến]}}, ngày dạng 2026-12-23; đang gõ dở (năm 0002…) thì chưa tính
  const DAY = /^20\d\d-\d\d-\d\d$/;
  function dateText(dates) {
    const [a, b] = [...new Set((dates || []).filter(d => DAY.test(d)))].sort().map(d => d.split('-').reverse());
    return !a ? '' : ' (' + (b ? (a[2] === b[2] ? a.slice(0, 2) : a).join('/') + ' – ' + b.join('/') : a.join('/')) + ')';
  }
  // Copy phân 2 cấp theo kiểu đang xem. Cấp 1 = nhóm đang lọc: IN HOA, đậm + gạch chân (u). Cấp 2: chữ thường hoa đầu, chỉ đậm (b).
  // Không gian → đội thầu; đội thầu / loại → không gian. Việc chưa phân cấp 2 đứng ngay dưới cấp 1, không cần tiêu đề.
  const SUB = {room: 'team', team: 'room', kind: 'room'};
  const KEEP = /^(?:WC|IT|VP|VIP|PCCC|LED)$/;
  // Chỉ hạ chữ khi tên gõ toàn IN HOA ("SÂN NGOÀI TRỜI" → "Sân ngoài trời"); "P. Giám đốc" giữ như anh gõ
  // Tên riêng viết hoa chữ đầu: sau anh / chị / A / chú… ("a HUY" → "A Huy"); tên đội thì cả phần sau dấu gạch, trừ khi đó là tên nghề ("Điện - nước")
  // shortcut: nhận theo từ xưng hô + dấu gạch, tên viết trơn ("thợ huy") không nhận ra; cần thì thêm danh sách tên thầu
  const NAME = '\\.?\\s+(?!(?:và|tổ|đội|thợ|nhà|tầng|trai|gái|cả|em|anh|chị)(?!\\p{L}))\\p{L}+';
  const called = who => new RegExp('(?<!\\p{L})(?<!(?:đội|tổ|nhóm)\\s)(' + who + ')((?:' + NAME + '){1,3})(?!\\p{L})', 'giu');
  const CALLED = {team: called('anh|chị|chú|cô|bác|ông|bà|em|mr|ms|a|c'), room: called('anh|chị|mr|ms')};
  const TRADE = word('nước|điện|sơn|bả|thô|trần|thạch|đá|kính|mộc|gỗ|nội|vệ|điều|sắt|nhôm|rèm|tầng|phòng|đợt|cải|hoàn|lắp|xây|ốp');
  const cap = w => w[0].toUpperCase() + w.slice(1);
  function properNames(text, f) {
    const out = text.replace(CALLED[f] || CALLED.room, (m, who, names) => (who.length === 1 ? who.toUpperCase() : who) + names.replace(/\p{L}+/gu, w => cap(w.toLowerCase())));
    return f !== 'team' ? out : out.replace(/(\s[-–]\s*)([^-–]+)/gu, (m, dash, part) => TRADE.test(part.split(' ')[0]) ? m : dash + part.replace(/\p{L}+/gu, cap));
  }
  const subName = (k, f) => properNames(k === k.toUpperCase() ? k.replace(/\p{L}+/gu, w => KEEP.test(w) ? w : w.toLowerCase()) : k, f).replace(/(^|\.\s*)(\p{L})/gu, (m, a, c) => a + c.toUpperCase());
  function toLines(title, items, by, {names, dates} = {}) {
    const line = i => ['* ' + i.t + (by !== 'kind' && i.kind === nameOf(names, 'kind', KINDS[1]) ? ' (' + i.kind + ')' : ''), ''];
    const part = list => group(list, by, names).map(([k, own]) => [[(k || NONE).toUpperCase() + dateText(dates?.[by]?.[k]), 'u'],
      ...own.filter(i => !i[SUB[by]]).map(line),
      ...group(own.filter(i => i[SUB[by]]), SUB[by], names).flatMap(([s, l]) => [[subName(s, SUB[by]), 'b'], ...l.map(line)])]);
    const done = items.filter(i => i.done), blocks = part(items.filter(i => !i.done));
    if (done.length) blocks.push([['ĐÃ XONG', 'b']], ...part(done));   // việc đã xong luôn nằm cuối, dưới tiêu đề riêng
    if (title) blocks.unshift([[title, 'b']]);
    return blocks.flatMap((b, n) => n ? [['', ''], ...b] : b);
  }
  const toText = (...args) => toLines(...args).map(l => l[0]).join('\n');
  const toHtml = (...args) => toLines(...args).map(([t, style]) => {
    const h = t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return '<div>' + (style === 'u' ? '<b><u>' + h + '</u></b>' : style ? '<b>' + h + '</b>' : h || '<br>') + '</div>';
  }).join('');

  async function copyNote(Shell, note, items, by) {
    const args = [note.title, items, by, note], blob = (type, text) => new Blob([text], {type});
    // 2 bản: có định dạng (Word, Gmail, Docs…) và chữ thường cho nơi không nhận định dạng
    try { await navigator.clipboard.write([new ClipboardItem({'text/html': blob('text/html', toHtml(...args)), 'text/plain': blob('text/plain', toText(...args))})]); Shell.toast('Đã copy ' + items.length + ' việc.'); }
    catch { Shell.toast('Trình duyệt không cho copy. Bấm vào trang rồi thử lại.'); }
  }

  // Trang Dự án: các bảng note đã gắn dự án, chỉ xem + copy (sửa ở Tool nhỏ). Không có quyền Tool nhỏ thì ẩn thẻ.
  let viewing = '';
  async function projectView({tab, root, Shell, projectId}) {
    const esc = Shell.escape;
    viewing = projectId;
    let list;
    try { list = (await Shell.api('/api/tool-nho')).notes || []; }
    catch (error) {
      if (viewing !== projectId) return;
      if (error.status === 403) tab.hidden = true;
      root.innerHTML = '<p class="empty-cell">Không tải được note: ' + esc(error.message) + '</p>';
      return;
    }
    if (viewing !== projectId) return;   // đã chuyển sang dự án khác trong lúc tải
    list = list.filter(n => n.projectId === projectId);
    const left = list.flatMap(n => n.items).filter(i => !i.done).length;
    tab.querySelector('b').textContent = list.length ? ' (' + left + ')' : '';
    const row = i => '<div class="tn-n-row is-view"><span class="tn-n-text">' + esc(i.t) + '</span><small>' + esc(i.team || NONE) + '</small><small>' + esc(i.kind || NONE) + '</small></div>';
    root.innerHTML = list.map(n => {
      const open = n.items.filter(i => !i.done), done = n.items.filter(i => i.done);
      return '<section class="tn-n-view" data-note="' + esc(n.id) + '"><div class="tn-bar"><b class="tn-n-title">' + esc(n.title || 'Chưa đặt tên') + '</b><span>Còn ' + open.length + ' · Xong ' + done.length + '/' + n.items.length + '</span>' +
        '<button type="button" class="btn btn-outline btn-sm" data-copy="open">Copy việc chưa xong</button><button type="button" class="btn btn-outline btn-sm" data-copy="all">Copy toàn bộ</button>' +
        '<a class="btn btn-primary btn-sm" href="/tool-nho?note=' + encodeURIComponent(n.id) + '">Mở để sửa</a></div><div class="tn-n-groups">' +
        [...group(open, 'room', n.names).map(([k, l]) => [k || NONE, l, dateText(n.dates?.room?.[k])]), ...(done.length ? [['Đã xong', done, '']] : [])].map(([k, l, d]) =>
          '<div class="tn-n-group' + (l === done ? ' tn-n-finished' : '') + '"><header><b>' + esc(k.toUpperCase() + d) + '</b><span>' + l.length + '</span></header>' + l.map(row).join('') + '</div>').join('') + '</div></section>';
    }).join('') || '<p class="empty-cell">Dự án chưa có bảng note nào. Vào <a href="/tool-nho?note=">Tool nhỏ → Phân loại note</a>, mở bảng rồi bấm “Chọn dự án”.</p>';
    root.onclick = e => {
      const what = e.target.closest('[data-copy]')?.dataset.copy;
      if (!what) return;
      const n = list.find(x => x.id === e.target.closest('[data-note]').dataset.note);
      copyNote(Shell, n, what === 'all' ? n.items : n.items.filter(i => !i.done), 'room');
    };
  }

  function mount({root, nav, Shell, notes, save, loadProjects, pickProject, open: linked}) {
    const esc = Shell.escape;
    const uid = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    let cur = linked || null, by = 'room', adding = false, last = null, addTo = null, draft = '';   // addTo = nhóm đang mở ô thêm việc, draft = chữ đang gõ dở
    const sel = new Set();
    try { const v = localStorage.getItem('tool-nho-note-by'); if (FIELDS[v]) by = v; } catch { /* mặc định theo không gian */ }
    // Xem theo không gian / đội: bỏ tick loại nào thì bảng và phần copy không kể loại đó. off = các loại đang tắt, loại có sẵn nhớ theo tên gốc nên đổi tên vẫn giữ
    const KEY_OFF = 'tool-nho-note-an', off = new Set();
    try { (JSON.parse(localStorage.getItem(KEY_OFF)) || KINDS.filter((_, k) => localStorage.getItem(['tool-nho-note-dc', 'tool-nho-note-ps'][k]) === '0')).forEach(k => off.add(k)); } catch { /* mặc định hiện hết */ }
    const kindKey = name => KINDS.find(k => nameOf(note()?.names, 'kind', k) === name) || name, shown = items => by === 'kind' ? items : items.filter(i => !off.has(kindKey(i.kind)));
    const kindsOf = items => [...optionsOf(items, 'kind', note()?.names), ...(items.some(i => !i.kind) ? [''] : [])];
    const note = () => notes().find(n => n.id === cur) || null;
    const select = (f, value, items, attr, first) => '<select ' + attr + ' aria-label="' + FIELDS[f] + '">' + first +
      optionsOf(items, f, note()?.names).map(o => '<option value="=' + esc(o) + '"' + (o === value ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '<option value="+">+ Thêm khác…</option></select>';
    const none = v => '<option value="="' + (v ? '' : ' selected') + '>' + NONE + '</option>';

    function rowHtml(i, items) {
      return '<div class="tn-n-row' + (i.kind === nameOf(note().names, 'kind', KINDS[1]) ? ' is-ps' : '') + '" data-item="' + i.id + '"><input type="checkbox" data-pick-item aria-label="Chọn"' + (sel.has(i.id) ? ' checked' : '') + '>' +
        '<span class="tn-n-text" contenteditable="plaintext-only" spellcheck="false" data-text>' + esc(i.t) + '</span>' +
        Object.keys(FIELDS).map(f => select(f, i[f], items, 'data-set="' + f + '"' + (i[f] ? '' : ' class="is-none"'), none(i[f]))).join('') +
        '<button type="button" class="tn-n-done" data-act="done" aria-pressed="' + !!i.done + '" title="' + (i.done ? 'Bấm để đưa về chưa xong' : 'Đánh dấu xong, chuyển xuống Đã xong') + '">✓ Xong</button></div>';
    }
    function datesHtml(n, k) {
      const d = n.dates?.[by]?.[k] || [], label = (k || NONE);
      return '<span class="tn-n-dates"><input type="date" data-date="0" value="' + esc(d[0] || '') + '" title="Lịch làm: từ ngày" aria-label="Từ ngày – ' + esc(label) + '">' +
        '<span' + (d[0] ? '' : ' hidden') + '>– <input type="date" data-date="1" value="' + esc(d[1] || '') + '" title="Đến ngày (bỏ trống nếu làm 1 ngày)" aria-label="Đến ngày – ' + esc(label) + '"></span></span>';
    }
    const addHtml = k => '<div class="tn-n-add"><textarea rows="1" data-add-text placeholder="Gõ việc mới rồi Enter (dán nhiều dòng cũng được)" aria-label="Thêm việc vào ' + esc(k || NONE) + '">' + esc(draft) + '</textarea>' +
      '<button type="button" class="btn btn-primary btn-sm" data-act="add-ok">Thêm</button><button type="button" class="tn-link" data-act="add-close">Đóng</button></div>';
    function addHere() {
      const n = note(), items = quickItems(root.querySelector('[data-add-text]').value, by, addTo, n.names);
      if (!items.length) return;
      if (n.items.length + items.length > MAX.items) return Shell.toast('Tối đa ' + MAX.items + ' việc mỗi bảng.');
      n.items.push(...items.map(i => ({id: uid(), ...i}))); draft = '';
      save(); render();
      root.querySelector('[data-add-text]').focus();   // gõ tiếp việc sau
    }
    function pasteHtml(n) {
      return '<div class="tn-n-paste"><label for="tn-n-raw">' + (n ? 'Nhập thêm vào bảng này' : 'Dán note hàng loạt') + '</label>' +
        '<textarea id="tn-n-raw" placeholder="19.12.2026 - Tên công trình&#10;&#10;Sảnh&#10;* Lắp ổ cắm cho cây nước&#10;* Ốp vách (PS)&#10;&#10;P. Họp&#10;* …"></textarea>' +
        '<p class="tn-hint">Dòng có ngày = tên bảng. Dòng không gạch đầu dòng = không gian. Dòng có * hoặc - = việc. Ghi (PS) hoặc “phát sinh” thì vào Phát sinh, còn lại là Điều chỉnh. Đội thầu tự đoán theo chữ, sửa lại được.</p>' +
        '<div class="tn-n-actions"><button type="button" class="btn btn-primary btn-sm" data-act="parse">Phân loại</button>' + (n ? '<button type="button" class="btn btn-outline btn-sm" data-act="cancel">Huỷ</button>' : '') + '</div></div>';
    }
    function bulkHtml(items) {
      return '<b>Đã chọn ' + sel.size + '</b>' + Object.keys(FIELDS).map(f => select(f, null, items, 'data-bulk="' + f + '"', '<option value="" selected>Đổi ' + FIELDS[f].toLowerCase() + '…</option><option value="=">' + NONE + '</option>')).join('') +
        '<button type="button" class="btn btn-outline btn-sm" data-act="done-sel">✓ Xong</button><button type="button" class="btn btn-outline btn-sm" data-act="copy-sel">Copy</button><button type="button" class="btn btn-outline btn-sm" data-act="del-sel">Xoá</button><button type="button" class="tn-link" data-act="unsel">Bỏ chọn</button>';
    }
    // ---------- dự án: note.projectId ('' = anh chủ động bỏ gắn, chưa có = tự gắn nếu tên bảng trùng tên dự án) ----------
    let projects = null, asked = false;
    const projectName = n => n.projectId ? projects?.find(p => p.id === n.projectId)?.name || n.projectName || 'Dự án' : '';
    const projectLabel = n => (projectName(n) ? 'Dự án: ' + projectName(n) : 'Chọn dự án') + ' ▾';
    function link() {
      const fold = v => clean(v).normalize('NFC').toLocaleLowerCase('vi');
      let changed = false;
      for (const n of notes()) {
        if (typeof n.projectId === 'string') continue;
        const name = fold(n.title.replace(DATE, '').replace(/^[\s\-–:]+/, '')), p = name && projects.find(x => fold(x.name) === name);
        if (p) { n.projectId = p.id; n.projectName = p.name; changed = true; }
      }
      if (changed) save();
    }
    const byHtml = () => { return '<details class="sb-collapsible" open><summary class="sb-head">Phân loại theo</summary><div class="sb-body"><nav class="sb-nav" aria-label="Phân loại theo">' + Object.entries(FIELDS).map(([f, l]) => '<button type="button" data-by="' + f + '" aria-pressed="' + (f === by) + '" class="' + (f === by ? 'is-on' : '') + '">' + l + '</button>').join('') + '</nav>' +
      kindsOf(note()?.items || []).map(k => '<label class="tn-check tn-n-extra" title="Bỏ tick thì bảng và phần copy không có các việc này. Xem theo Loại thì luôn hiện."><input type="checkbox" data-extra="' + esc(kindKey(k)) + '"' + (!off.has(kindKey(k)) || by === 'kind' ? ' checked' : '') + (by === 'kind' ? ' disabled' : '') + '><span>' + esc(k || NONE) + '</span><b>' + (note()?.items.filter(i => i.kind === k).length || 0) + '</b></label>').join('') + '</div></details>'; };
    function renderNav() {
      const groups = [...new Set([...notes().map(projectName).filter(Boolean), ''])].map(p => [p, notes().filter(n => projectName(n) === p)]).filter(g => g[1].length);
      nav.innerHTML = byHtml() + '<details class="sb-collapsible" open><summary class="sb-head">Bảng note</summary><nav class="sb-body sb-nav" aria-label="Bảng note">' +
        groups.map(([p, list]) => (p || groups.length > 1 ? '<p class="tn-n-proj">' + esc(p || 'Chưa gắn dự án') + '</p>' : '') +
          list.map(n => '<button type="button" data-note="' + n.id + '" class="' + (n.id === cur ? 'is-on' : '') + '"><span>' + esc(n.title || 'Chưa đặt tên') + '</span><b title="Việc chưa xong">' + n.items.filter(i => !i.done).length + '</b></button>').join('')).join('') +
        '</nav><div class="sb-body"><button type="button" class="btn btn-outline btn-sm" data-new-note>+ Bảng note mới</button></div></details>';
      const btn = root.querySelector('[data-act=project]');
      if (btn && note()) btn.textContent = projectLabel(note());
    }
    function render() {
      if (cur && !note()) cur = null;
      if (!cur && !adding) cur = notes()[0]?.id || null;
      if (projects) link(); else if (!asked) { asked = true; loadProjects().then(list => { projects = list; link(); renderNav(); }).catch(() => { /* không có quyền xem dự án: dùng tên đã lưu */ }); }
      renderNav();
      const n = note();
      if (!n) { root.innerHTML = pasteHtml(null); return; }
      const seen = shown(n.items), open = seen.filter(i => !i.done), done = seen.filter(i => i.done), hidden = n.items.length - seen.length;
      for (const id of sel) if (!seen.some(i => i.id === id)) sel.delete(id);   // việc đang ẩn thì không còn được chọn
      root.innerHTML = '<div class="tn-bar"><input class="tn-n-title" data-title value="' + esc(n.title) + '" placeholder="Tên bảng note" aria-label="Tên bảng note"><button type="button" class="btn btn-outline btn-sm" data-act="project" title="Gắn bảng này vào dự án đang Thi công">' + esc(projectLabel(n)) + '</button>' +
        (hidden ? '<span class="tn-n-hidden">Đang ẩn ' + hidden + ' việc: ' + esc(kindsOf(n.items).filter(k => off.has(kindKey(k)) && n.items.some(i => i.kind === k)).map(k => k || NONE).join(', ')) + '</span>' : '') +
        '<button type="button" class="btn btn-outline btn-sm" data-act="copy" title="Copy các việc chưa xong để gửi thầu">Copy việc chưa xong</button><button type="button" class="btn btn-outline btn-sm" data-act="copy-all" title="Copy hết nội dung bảng, việc đã xong nằm cuối">Copy toàn bộ</button><button type="button" class="btn btn-outline btn-sm" data-act="add">+ Nhập thêm</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-act="del-note">Xoá bảng</button>' +
        '<div class="tn-n-bulk" ' + (sel.size ? '' : 'hidden') + '>' + (sel.size ? bulkHtml(n.items) : '') + '</div></div>' +
        (adding ? pasteHtml(n) : '') +
        '<div class="tn-n-groups">' + group(open, by, n.names).map(([k, list]) => '<section class="tn-n-group" data-group="' + esc(k) + '"><header><label class="tn-check"><input type="checkbox" data-pick-group' + (list.every(i => sel.has(i.id)) ? ' checked' : '') + ' aria-label="Chọn cả nhóm"></label><input class="tn-n-name" data-rename value="' + esc(k) + '" placeholder="' + NONE + '" maxlength="80" title="Bấm để đổi tên cho cả nhóm" aria-label="Tên ' + FIELDS[by].toLowerCase() + '"><span>' + list.length + '</span>' + datesHtml(n, k) +
          '<button type="button" class="tn-link" data-act="add-here">+ Thêm</button><button type="button" class="tn-link" data-act="copy-group">Copy</button></header>' + list.map(i => rowHtml(i, n.items)).join('') + (addTo === k ? addHtml(k) : '') + '</section>').join('') + '</div>' +
        (open.length ? '' : '<p class="tn-empty">' + (hidden ? 'Các việc còn lại đang ẩn, bật lại ở menu trái.' : done.length ? 'Đã xong hết các việc trong bảng.' : 'Bảng chưa có việc nào. Bấm “+ Nhập thêm”.') + '</p>') +
        (done.length ? '<section class="tn-n-group tn-n-finished"><header><label class="tn-check"><input type="checkbox" data-pick-group' + (done.every(i => sel.has(i.id)) ? ' checked' : '') + ' aria-label="Chọn cả nhóm đã xong"></label><b>ĐÃ XONG</b><span>' + done.length + '</span>' +
          '<button type="button" class="tn-link" data-act="copy-group">Copy</button></header>' + done.map(i => rowHtml(i, n.items)).join('') + '</section>' : '');
    }

    const copy = items => copyNote(Shell, note(), items, by);
    // Đổi 1 trường cho nhiều việc; "+" = gõ tên mới (tên mới tự có trong danh sách chọn)
    async function change(items, f, value) {
      if (value === '+') {
        const name = await Shell.prompt('Tên ' + FIELDS[f].toLowerCase() + ' mới');
        value = name && clean(name) ? '=' + properNames(clean(name).slice(0, 80), f) : '';
      }
      if (value) { items.forEach(i => { i[f] = value.slice(1); }); save(); }
      render();
    }
    async function renameGroup(input, from) {
      const n = note(), f = by, to = properNames(clean(input.value), f);
      if (!to || to === from) return render();
      if (n.items.some(i => i[f] === to) && !await Shell.ask({title: 'Gộp vào “' + to + '”?', message: 'Đã có nhóm tên này. Gộp xong không tách lại tự động được.', okText: 'Gộp'})) return render();
      rename(n, f, from, to); if (addTo === from) addTo = to; save(); render();
    }
    function add() {
      const res = parse(root.querySelector('#tn-n-raw').value), n = note();
      if (!res.items.length) return Shell.toast('Chưa thấy việc nào. Mỗi việc 1 dòng, có dấu * hoặc - ở đầu.');
      if ((n?.items.length || 0) + res.items.length > MAX.items) return Shell.toast('Tối đa ' + MAX.items + ' việc mỗi bảng.');
      if (!n && notes().length >= MAX.notes) return Shell.toast('Tối đa ' + MAX.notes + ' bảng note. Xoá bớt bảng cũ.');
      const names = (n || notes()[0])?.names;   // bảng mới dùng lại tên đội / loại của bảng gần nhất
      const items = res.items.map(i => ({id: uid(), ...i, team: i.team && nameOf(names, 'team', i.team), kind: nameOf(names, 'kind', i.kind)}));
      if (n) n.items.push(...items);
      else { cur = uid(); notes().unshift({id: cur, title: res.title, items, ...(names && {names})}); }
      adding = false; sel.clear(); save(); render();
      const miss = items.filter(i => !i.team).length;
      Shell.toast('Đã phân loại ' + items.length + ' việc' + (miss ? ', ' + miss + ' việc chưa rõ đội' : '') + '.' + (res.empty.length ? ' Bỏ qua tiêu đề không có việc: ' + res.empty.join(', ') + '.' : ''));
    }

    nav.addEventListener('change', e => {
      if (!('extra' in e.target.dataset)) return;
      const k = e.target.dataset.extra; off[e.target.checked ? 'delete' : 'add'](k); try { localStorage.setItem(KEY_OFF, JSON.stringify([...off])); } catch { /* bỏ qua */ }
      render(); [...nav.querySelectorAll('[data-extra]')].find(c => c.dataset.extra === k)?.focus();
    });
    nav.addEventListener('click', e => {
      const view = e.target.closest('[data-by]');
      if (view) { by = view.dataset.by; addTo = null; try { localStorage.setItem('tool-nho-note-by', by); } catch { /* bỏ qua */ } return render(); }
      const b = e.target.closest('[data-note]');
      if (b) { cur = b.dataset.note; adding = false; } else if (e.target.closest('[data-new-note]')) { cur = null; adding = true; } else return;
      sel.clear(); addTo = null; render();
      if (!cur) root.querySelector('#tn-n-raw').focus();
    });
    root.addEventListener('click', async e => {
      const n = note(), item = e.target.closest('[data-item]'), grp = e.target.closest('[data-group]');
      const inGroup = () => shown(n.items).filter(i => grp ? !i.done && i[by] === grp.dataset.group : i.done);   // không có data-group = khu Đã xong
      if (e.target.matches('[data-pick-item]')) {
        const all = [...root.querySelectorAll('[data-item]')].map(r => r.dataset.item), id = item.dataset.item, from = e.shiftKey ? all.indexOf(last) : -1;
        const [a, b] = [from < 0 ? all.indexOf(id) : from, all.indexOf(id)].sort((x, y) => x - y);
        all.slice(a, b + 1).forEach(x => e.target.checked ? sel.add(x) : sel.delete(x));
        last = id; return render();
      }
      if (e.target.matches('[data-pick-group]')) { inGroup().forEach(i => e.target.checked ? sel.add(i.id) : sel.delete(i.id)); return render(); }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'parse') add();
      if (act === 'cancel') { adding = false; render(); }
      if (act === 'add') { adding = true; render(); root.querySelector('#tn-n-raw').focus(); }
      if (act === 'project') pickProject(e.target.closest('[data-act]'), n.projectId, p => {
        n.projectId = p?.id || ''; n.projectName = p?.name || '';
        if (!p) { save(); return render(); }
        const now = new Date(), today = [String(now.getDate()).padStart(2, '0'), String(now.getMonth() + 1).padStart(2, '0'), now.getFullYear()].join('.');
        n.title = (n.title.match(DATE)?.[0] || today) + ' - ' + p.name; save(); render();   // giữ ngày đang có
      });
      if (act === 'add-here') { addTo = grp.dataset.group; draft = ''; render(); root.querySelector('[data-add-text]').focus(); }
      if (act === 'add-ok') addHere();
      if (act === 'add-close') { addTo = null; render(); }
      if (act === 'unsel') { sel.clear(); render(); }
      if (act === 'done') { const i = n.items.find(x => x.id === item.dataset.item); if (i.done) delete i.done; else i.done = true; sel.delete(i.id); save(); render(); }
      if (act === 'done-sel') { n.items.forEach(i => { if (sel.has(i.id)) i.done = true; }); sel.clear(); save(); render(); }
      if (act === 'copy') copy(shown(n.items).filter(i => !i.done));
      if (act === 'copy-all') copy(shown(n.items));
      if (act === 'copy-group') copy(inGroup());
      if (act === 'copy-sel') copy(n.items.filter(i => sel.has(i.id)));
      if (act === 'del-sel' && await Shell.ask({title: 'Xoá ' + sel.size + ' việc?', message: 'Việc đã xoá không lấy lại được.', okText: 'Xoá', danger: true})) { n.items = n.items.filter(i => !sel.has(i.id)); save(); render(); }
      if (act === 'del-note' && await Shell.ask({title: 'Xoá bảng “' + (n.title || 'Chưa đặt tên') + '”?', message: 'Xoá cả ' + n.items.length + ' việc, không lấy lại được.', okText: 'Xoá', danger: true})) { notes().splice(notes().indexOf(n), 1); save(); render(); }
    });
    root.addEventListener('change', e => {
      const n = note(), id = e.target.closest('[data-item]')?.dataset.item;
      if (e.target.dataset.set) change(n.items.filter(i => i.id === id), e.target.dataset.set, e.target.value);
      if (e.target.dataset.bulk) change(n.items.filter(i => sel.has(i.id)), e.target.dataset.bulk, e.target.value);
      if (e.target.dataset.date) {   // không vẽ lại: đang gõ dở ngày sẽ mất con trỏ
        const box = e.target.closest('.tn-n-dates'), [a, b] = [...box.querySelectorAll('[data-date]')], k = e.target.closest('[data-group]').dataset.group;
        if (!a.value) b.value = '';
        b.parentElement.hidden = !a.value;
        n.dates = {...n.dates, [by]: {...n.dates?.[by], [k]: [a.value, b.value].filter(Boolean)}};
        save();
      }
      if ('title' in e.target.dataset) render();
      if ('rename' in e.target.dataset) renameGroup(e.target, e.target.closest('[data-group]').dataset.group);
    });
    root.addEventListener('input', e => {
      if ('addText' in e.target.dataset) draft = e.target.value;
      if ('title' in e.target.dataset) { note().title = e.target.value; save(); }
      if ('text' in e.target.dataset) { note().items.find(i => i.id === e.target.closest('[data-item]').dataset.item).t = e.target.textContent.slice(0, MAX.text); save(); }
    });
    root.addEventListener('keydown', e => {
      if ('addText' in e.target.dataset && !e.isComposing) {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); return addHere(); }
        if (e.key === 'Escape') { addTo = null; return render(); }
      }
      if (e.key === 'Enter' && e.target.matches('[data-text], [data-rename]')) { e.preventDefault(); e.target.blur(); } });
    return {render};
  }

  const api = {parse, classify, quickItems, group, rename, properNames, subName, toText, toHtml, mount, projectView, MAX, NONE, BASE, DAY};
  if (typeof module !== 'undefined') module.exports = api; else window.GDHomeToolNote = api;
})();
