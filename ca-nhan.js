// Khung mục KTD (cá nhân): không chứa nội dung riêng, kể cả tên danh mục. Server chỉ trả khi đúng nick chủ (private-pages.js).
(() => {
  const main = document.getElementById('private-page'), esc = GDHomeShell.escape;
  const slug = location.pathname.split('/')[2] || '';
  const say = html => { main.innerHTML = '<p class="gd-no-access">' + html + '</p>'; };
  // Dữ liệu của trang: gửi lần lượt từng thay đổi; hỏng thì trả màn hình về bản server đang giữ. Trang gắn onchange để vẽ lại
  function pageStore(url, first) {
    let saved = first, waiting = 0, queue = Promise.resolve();
    const status = (state, detail) => GDHomeShell.saveStatus(document.getElementById('save-status'), state, detail);
    const kho = {
      data: structuredClone(first), onchange() {},
      send(op) {
        waiting++; status('saving');
        return queue = queue.then(() => GDHomeShell.api(url, {method: 'POST', body: op})).then(next => { saved = next; return true; }, error => { GDHomeShell.toast('Chưa lưu được: ' + error.message); return false; }).then(ok => {
          if (!--waiting) { kho.data = structuredClone(saved); kho.onchange(); status(ok ? 'saved' : 'error', ok ? '' : 'Thay đổi vừa rồi chưa lưu, làm lại giúp em.'); }
          return ok;
        });
      },
    };
    // Quay lại trang: lấy bản mới (điện thoại và máy tính cùng dùng); mất mạng thì giữ bản đang xem
    document.addEventListener('visibilitychange', async () => {
      if (document.hidden || waiting) return;
      const next = await GDHomeShell.api(url).catch(() => null);
      if (next && !waiting) { saved = next; kho.data = structuredClone(next); kho.onchange(); }
    });
    setTimeout(status, 0, 'saved');
    return kho;
  }
  async function open() {
    try {
      const page = await GDHomeShell.api('/api/ca-nhan' + (slug ? '/' + encodeURIComponent(slug) : ''));
      const link = (href, label, on) => '<a href="' + href + '"' + (on ? ' aria-current="page"' : '') + '>' + esc(label) + '</a>';
      const cats = '<nav class="kt-cats" aria-label="Danh mục KTD">' + link('/ca-nhan', 'KTD', !slug) + page.pages.map(p => link('/ca-nhan/' + p.slug, p.label, p.slug === slug)).join('') + '</nav>';
      document.head.append(Object.assign(document.createElement('style'), {textContent: page.css}));
      main.className = 'kt';
      main.innerHTML = slug ? cats + page.html : cats + '<div class="kt-home"><h1>KTD</h1><p class="kt-mute">Chỉ nick của anh mở được mục này.</p><div class="kt-tiles">' +
        page.pages.map(p => '<a class="kt-tile" href="/ca-nhan/' + p.slug + '"><span>' + p.icon + '</span><b>' + esc(p.label) + '</b><small>' + esc(p.note) + '</small></a>').join('') + '</div></div>';
      if (slug) {
        window.GDHomePrivate = pageStore('/api/ca-nhan/' + slug + '/data', page.data);
        document.body.append(Object.assign(document.createElement('script'), {textContent: page.js}));
      } else GDHomeShell.icons();
    } catch (error) {
      if (error.status === 401) say('Mục này cần đăng nhập. <a href="/tools">Đăng nhập ở Trang chủ</a>');
      else if (error.status === 404) say('Không có trang này. <a href="/tools">Về Trang chủ</a>');
      else { say('Chưa mở được: ' + esc(error.message) + ' <button type="button" class="btn btn-outline">Thử lại</button>'); main.querySelector('button').onclick = open; }
    }
    main.removeAttribute('aria-busy');
  }
  open();
})();
