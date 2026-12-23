// Khung mục Cá nhân: không chứa nội dung riêng. Server chỉ trả nội dung trang khi đúng nick chủ (private-pages.js).
(() => {
  const main = document.getElementById('private-page');
  const slug = location.pathname.split('/')[2] || '';
  const say = html => { main.innerHTML = '<p class="gd-no-access">' + html + '</p>'; };
  async function open() {
    try {
      const page = await GDHomeShell.api('/api/ca-nhan' + (slug ? '/' + encodeURIComponent(slug) : ''));
      const url = '/api/ca-nhan/' + page.slug + '/data';
      window.GDHomePrivate = {data: page.data, load: () => GDHomeShell.api(url), send: body => GDHomeShell.api(url, {method: 'POST', body})};
      document.head.append(Object.assign(document.createElement('style'), {textContent: page.css}));
      main.innerHTML = page.html;
      document.body.append(Object.assign(document.createElement('script'), {textContent: page.js}));
    } catch (error) {
      if (error.status === 401) say('Mục này cần đăng nhập. <a href="/tools">Đăng nhập ở Trang chủ</a>');
      else if (error.status === 404) say('Không có trang này. <a href="/tools">Về Trang chủ</a>');
      else { say('Chưa mở được: ' + GDHomeShell.escape(error.message) + ' <button type="button" class="btn btn-outline">Thử lại</button>'); main.querySelector('button').onclick = open; }
    }
    main.removeAttribute('aria-busy');
  }
  open();
})();
