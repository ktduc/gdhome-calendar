// Khung mục KTD (cá nhân): không chứa nội dung riêng, kể cả tên danh mục. Server chỉ trả khi đúng nick chủ (private-pages.js).
(() => {
  const main = document.getElementById('private-page'), esc = GDHomeShell.escape;
  if (location.pathname.startsWith('/ca-nhan')) history.replaceState(null, '', '/ktd' + location.pathname.slice(8) + location.hash);   // đường dẫn cũ
  const slug = location.pathname.split('/')[2] || '', side = document.getElementById('private-side');
  const say = html => { main.innerHTML = '<p class="gd-no-access">' + html + '</p>'; };
  // Dữ liệu của trang: gửi lần lượt từng thay đổi; hỏng thì trả màn hình về bản server đang giữ. Trang gắn onchange để vẽ lại
  function pageStore(url, first, also) {
    let saved = first, waiting = 0, queue = Promise.resolve();
    const status = (state, detail) => GDHomeShell.saveStatus(document.getElementById('save-status'), state, detail);
    const kho = {
      data: structuredClone(first), also, onchange() {},
      send(op) {
        waiting++; status('saving');
        return queue = queue.then(() => GDHomeShell.api(url, {method: 'POST', body: op})).then(next => { saved = next; return true; }, error => { GDHomeShell.toast('Chưa lưu được: ' + error.message); return false; }).then(ok => {
          if (!--waiting) { kho.data = structuredClone(saved); kho.onchange(); status(ok ? 'saved' : 'error', ok ? '' : 'Thay đổi vừa rồi chưa lưu, làm lại giúp em.'); }
          return ok;
        });
      },
    };
    // Quay lại trang: lấy bản mới (điện thoại và máy tính cùng dùng); mất mạng thì giữ bản đang xem
    kho.refresh = async () => {
      if (document.hidden || waiting) return;
      const next = await GDHomeShell.api(url).catch(() => null);
      if (next && !waiting) { saved = next; kho.data = structuredClone(next); kho.onchange(); }
    };
    document.addEventListener('visibilitychange', kho.refresh);
    setTimeout(status, 0, 'saved');
    return kho;
  }
  function saveFile(copy, date) {
    const file = new Blob([JSON.stringify(copy, null, 1)], {type: 'application/json'}), url = URL.createObjectURL(file);
    Object.assign(document.createElement('a'), {href: url, download: 'KTD-sao-luu-' + date + '.json'}).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    GDHomeShell.toast('Đã tải bản sao, ' + Math.max(1, Math.round(file.size / 1024)) + ' KB.');
  }
  // Các bản server tự chép mỗi ngày: chọn 1 bản để khôi phục hoặc tải về. Tên bản: 2026-12-23, hoặc 2026-12-23T153000 = bản lưu ngay trước một lần khôi phục
  const dmy = date => date.slice(0, 10).split('-').reverse().join('/') + (date[10] ? ' ' + date.slice(11, 13) + ':' + date.slice(13, 15) : '');
  const copyList = copies => copies.length ? '<details class="kt-copies"><summary>Tự sao lưu mỗi ngày, bản gần nhất ' + dmy(copies[0].date) + '</summary><label>Chọn bản sao<select>' +
    copies.map(c => '<option value="' + esc(c.date) + '">' + dmy(c.date) + (c.date[10] ? ', trước khi khôi phục' : '') + '</option>').join('') + '</select></label><div class="kt-chips"><button type="button" class="kt-btn" data-copy="restore">Khôi phục bản này</button><button type="button" class="kt-chip" data-copy="save">Tải về máy</button></div></details>' : '';
  async function copyClick(event) {
    const b = event.target.closest('[data-copy]'); if (!b) return;
    const list = b.closest('.kt-copies'), date = list.querySelector('select').value, url = '/api/ca-nhan/sao-luu/' + date, restore = b.dataset.copy === 'restore';
    if (restore && !await GDHomeShell.confirm({title: 'Khôi phục về bản ' + dmy(date) + '?', message: 'Mọi danh mục KTD trở về như trong bản này, những gì nhập sau đó không còn trên trang. Bản hiện tại được lưu lại trước, nên vẫn quay về được.', okText: 'Khôi phục', danger: true})) return;
    b.disabled = true;
    try {
      if (restore) { const {copies} = await GDHomeShell.api(url, {method: 'POST', body: {}}); list.outerHTML = copyList(copies); GDHomeShell.toast('Đã khôi phục về bản ' + dmy(date) + '.'); }
      else saveFile(await GDHomeShell.api(url), date);
    } catch (error) { GDHomeShell.toast((restore ? 'Chưa khôi phục được: ' : 'Chưa tải được: ') + error.message); }
    b.disabled = false;
  }
  // Tải dữ liệu mọi danh mục về máy thành 1 tệp
  async function download(pages, button) {
    button.disabled = true;
    try {
      const data = Object.fromEntries(await Promise.all(pages.map(async p => [p.slug, await GDHomeShell.api('/api/ca-nhan/' + p.slug + '/data')])));
      saveFile({format: 'ktd-backup/v1', createdAt: new Date().toISOString(), data}, new Date().toLocaleDateString('en-CA'));
    } catch (error) { GDHomeShell.toast('Chưa tải được: ' + error.message); }
    button.disabled = false;
  }
  // Thanh bên: danh mục, rồi các màn của danh mục đang mở (và của trang con). Điện thoại hiện thành 2 dòng tab
  function sidebar(pages) {
    const now = pages.find(p => p.slug === slug), top = now?.in ? pages.find(p => p.slug === now.in) : now;
    const link = (href, label, icon, on) => '<a href="' + href + '"' + (on ? ' class="is-on" aria-current="page"' : '') + '>' + icon + '<span>' + esc(label) + '</span></a>';
    const group = (name, links, more = '') => links ? '<details class="sb-collapsible" open' + more + '><summary class="sb-head">' + esc(name) + '</summary><nav class="sb-body sb-nav" aria-label="' + esc(name) + '">' + links + '</nav></details>' : '';
    const views = p => (p.views || []).map(([id, label, icon]) => link((p === now ? '' : '/ktd/' + p.slug) + '#' + id, label, icon)).join('');
    side.innerHTML = group('Danh mục KTD', link('/ktd', 'Tổng quan', '<i data-lucide="layout-dashboard"></i>', !slug) + pages.filter(p => !p.in).map(p => link('/ktd/' + p.slug, p.label, p.icon, p === top)).join('')) +
      (top ? group(top.label, views(top) + pages.filter(p => p.in === top.slug).map(p => link('/ktd/' + p.slug, p.label, p.icon, p === now)).join(''), top === now ? '' : ' data-parent') : '') + (now?.in ? group(now.label, views(now)) : '');
    const strip = side.querySelector('a.is-on'); strip.parentElement.scrollLeft = strip.offsetLeft - 60;
  }
  // Màn theo #mã trên địa chỉ: hiện đúng phần data-view, tô mục trên thanh bên
  function route() {
    const views = [...main.querySelectorAll('[data-view]')]; if (!views.length) return;
    const want = location.hash.slice(1), view = (views.find(v => v.dataset.view === want) || views[0]).dataset.view;
    for (const v of views) v.hidden = v.dataset.view !== view;
    side.querySelectorAll('a[href^="#"]').forEach(a => { const on = a.getAttribute('href') === '#' + view; a.classList.toggle('is-on', on); if (on) { a.setAttribute('aria-current', 'page'); if (a.parentElement.scrollWidth > a.parentElement.clientWidth) a.parentElement.scrollLeft = a.offsetLeft - 60; } else a.removeAttribute('aria-current'); });
    main.scrollTo(0, 0); scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  const run = js => document.body.append(Object.assign(document.createElement('script'), {textContent: js}));
  async function open() {
    try {
      const page = await GDHomeShell.api('/api/ca-nhan' + (slug ? '/' + encodeURIComponent(slug) : ''));
      document.head.append(Object.assign(document.createElement('style'), {textContent: page.css}));
      main.className = 'gd-app-main kt'; sidebar(page.pages);
      main.innerHTML = slug ? page.html : '<div class="kt-home"><h1>Tổng quan</h1><p class="kt-mute">Chỉ nick của anh mở được mục này.</p><div id="kt-soon"></div><div class="kt-tiles">' +
        page.pages.map(p => '<a class="kt-tile" href="/ktd/' + p.slug + '"><span>' + p.icon + '</span><b>' + esc(p.label) + '</b><small>' + esc(p.note) + '</small></a>').join('') + '</div><button type="button" class="kt-btn kt-chip kt-save"><i data-lucide="download"></i>Tải bản sao về máy</button>' + copyList(page.copies) + '</div>';
      if (slug) {
        window.GDHomePrivate = pageStore('/api/ca-nhan/' + slug + '/data', page.data, page.also);
        run(page.js); route();
      } else { window.GDHomePrivate = {also: page.also}; run(page.js); main.querySelector('.kt-save').onclick = event => download(page.pages, event.currentTarget); main.addEventListener('click', copyClick); }
      GDHomeShell.icons();
    } catch (error) {
      if (error.status === 401) say('Mục này cần đăng nhập. <a href="/tools">Đăng nhập ở Trang chủ</a>');
      else if (error.status === 404) say('Không có trang này. <a href="/tools">Về Trang chủ</a>');
      else { say('Chưa mở được: ' + esc(error.message) + ' <button type="button" class="btn btn-outline">Thử lại</button>'); main.querySelector('button').onclick = open; }
    }
    main.removeAttribute('aria-busy');
  }
  open();
})();
