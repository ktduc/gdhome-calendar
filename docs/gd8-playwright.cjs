// node docs/gd8-playwright.cjs [8.1 ... 9.6]
// PLAYWRIGHT_PATH may point to a local Playwright installation. Uses installed Edge.
const assert = require('node:assert/strict');
const { mkdtemp,rm,writeFile } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const cases = {};
// Trả lời hộp xác nhận / nhập chữ của web (GDHomeShell.ask) – thay cho dialog.accept() của Chrome
function autoAccept(page,value = null,times = 1) {
  return page.evaluate(({value,times}) => {
    let left = times;
    const answer = () => {
      const box = document.querySelector('dialog.gd-ask[open]:not([data-auto])');
      if (!box) return;
      box.dataset.auto = '1';
      const input = box.querySelector('.gd-ask-input');
      if (input && value !== null) input.value = value;
      setTimeout(() => box.querySelector('[data-ask="ok"]').click(),0);
      if (--left <= 0) observer.disconnect();
    };
    const observer = new MutationObserver(answer);
    observer.observe(document.body,{childList:true});
  },{value,times});
}
function webPhoto(label,width = 320,height = 320) {
  const {PNG} = require('pngjs');
  const color = require('node:crypto').createHash('sha256').update(label).digest();
  const png = new PNG({width,height});
  png.data.fill(Buffer.from([color[0],color[1],color[2],255]));
  return PNG.sync.write(png);
}

cases['24.2'] = async page => {
  for (const width of [1280,1920,2560]) {
    await page.setViewportSize({width,height:900});
    for (const [name,url] of [['Lịch','/'],['Chốt mã','/chot-ma'],['Dự án','/du-an'],['Tools','/tools'],['Giao việc','/giao-viec']]) {
      if (url === '/chot-ma') await openMaterials(page);
      else {
        await page.goto(url);
        if (url === '/') await page.locator('.project-owner-header').first().waitFor();
        if (url === '/du-an') await page.locator('#project-select option[value=p1]').waitFor({state:'attached'});
        if (url === '/giao-viec') await page.locator('#work-project-select option[value=p1]').waitFor({state:'attached'});
      }
      await page.locator('.gd-tools-menu summary').waitFor();
      const result = await page.evaluate(async () => {
        await new Promise(resolve => setTimeout(resolve,2000));
        const toggle = document.getElementById('btn-toggle-sidebar'), menu = document.querySelector('.gd-tools-menu');
        let mutations = 0, detached = false;
        const observer = new MutationObserver(records => {
          mutations += records.length;
          for (const record of records) for (const node of record.removedNodes) {
            if (node === toggle || node === menu || node.contains?.(toggle) || node.contains?.(menu)) detached = true;
          }
        });
        observer.observe(document.body,{childList:true,subtree:true});
        await new Promise(resolve => setTimeout(resolve,2000));
        observer.disconnect();
        return {mutations,detached,same:toggle === document.getElementById('btn-toggle-sidebar') && menu === document.querySelector('.gd-tools-menu') && toggle.isConnected && menu.isConnected};
      });
      assert.ok(result.mutations <= 20,JSON.stringify({name,width,...result}));
      assert.equal(result.detached,false,JSON.stringify({name,width,...result}));
      assert.equal(result.same,true,JSON.stringify({name,width,...result}));
      const sidebar = page.locator('.app-sidebar,.material-sidebar,.shell-sidebar').first();
      const toggle = page.locator('#btn-toggle-sidebar');
      if (await sidebar.count()) {
        const before = await page.locator('body').evaluate(body => body.classList.contains('is-sidebar-collapsed'));
        await toggle.click();
        assert.equal(await page.locator('body').evaluate(body => body.classList.contains('is-sidebar-collapsed')),!before);
        await page.waitForFunction(hidden => {
          const sidebar = document.querySelector('.app-sidebar,.material-sidebar,.shell-sidebar'), rect = sidebar.getBoundingClientRect();
          return (getComputedStyle(sidebar).display === 'none' || rect.right <= 0 || rect.width === 0) === hidden;
        },!before);
        await toggle.click();
        assert.equal(await page.locator('body').evaluate(body => body.classList.contains('is-sidebar-collapsed')),before);
      } else {
        assert.equal(url,'/tools');
        assert.equal(await toggle.isVisible(),false,'Trang chủ Tools chủ động ẩn nút khi không có thanh bên');
      }
      const menu = page.locator('.gd-tools-menu');
      await menu.locator('summary').click();
      assert.equal(await menu.evaluate(menu => menu.open),true);
      await menu.locator('nav').waitFor();
      await menu.locator('summary').click();
      console.log('24.2 '+width+'px '+name+' '+result.mutations+' mutations; nút và menu giữ nguyên node');
    }
  }
};

cases['lich-active'] = async page => {
  // Lịch chỉ hiện dự án Thiết kế / Thi công; dự án Hoàn thành ẩn, có nút hiện lại và nhớ sau khi tải lại
  await page.goto('/', {waitUntil: 'domcontentloaded'});
  await page.locator('.project-owner-header').first().waitFor();
  await page.locator('#btn-view-msproject').click();
  await page.locator('.msp-task-bar[data-task-id="la-on"]').waitFor();
  {   // thanh trượt ngang luôn thấy dù danh sách dài hơn màn hình
    await page.setViewportSize({width:1280,height:700}); await page.evaluate(() => { document.getElementById('msp-table-body').style.minHeight = '2500px'; document.getElementById('msp-gantt-canvas').style.minWidth = '4000px'; }); await page.waitForTimeout(150);
    const r = await page.evaluate(() => { const b = document.getElementById('msp-hscroll').getBoundingClientRect(), g = document.getElementById('msp-gantt-pane').getBoundingClientRect(); return {top:b.top,bottom:b.bottom,h:innerHeight,dx:Math.abs(b.left-g.left),dw:Math.abs(b.width-g.width),tall:g.bottom}; });
    assert.ok(r.bottom <= r.h+1 && r.bottom >= r.h-2 && r.tall > r.h,'thanh trượt trong màn hình '+JSON.stringify(r)); assert.ok(r.dx < 3 && r.dw < 3,JSON.stringify(r));
    assert.equal(await page.evaluate(async () => { document.getElementById('msp-hscroll').scrollLeft = 300; await new Promise(f => setTimeout(f,120)); return document.getElementById('msp-gantt-pane').scrollLeft; }),300);
    if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'tl-truot.png')});
    await page.evaluate(() => { document.getElementById('msp-table-body').style.minHeight = document.getElementById('msp-gantt-canvas').style.minWidth = ''; });
  }
  assert.equal(await page.locator('.msp-task-bar[data-task-id="la-done"]').count(),0,'Dự án Hoàn thành không hiện');
  assert.equal(await page.locator('.project-owner-header').count(),1,'Thanh bên chỉ có dự án đang làm');
  assert.equal(await page.evaluate(() => getVisibleTasks().map(t => t.id).join()),'la-on');
  assert.equal(await page.evaluate(() => AppState.calendars.every(c => c.visible !== false)),true,'Không đổi dữ liệu lưu');
  const toggle = page.locator('#toggle-inactive-projects');
  assert.equal((await toggle.textContent()).trim(),'Hiện 1 dự án đã xong / tạm dừng');
  await toggle.click();
  await page.locator('.msp-task-bar[data-task-id="la-done"]').waitFor();
  assert.equal(await page.locator('.project-owner-header').count(),2);
  assert.equal((await toggle.textContent()).trim(),'Ẩn dự án đã xong');
  await page.waitForTimeout(1500);   // chờ lưu nền xong, tránh hộp xung đột phiên bản
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.locator('.project-owner-header').first().waitFor();
  assert.equal(await page.locator('.project-owner-header').count(),2,'Nhớ trạng thái sau khi tải lại');
  await page.locator('#toggle-inactive-projects').click();
  await page.waitForFunction(() => document.querySelectorAll('.project-owner-header').length === 1);
};

cases['lich-shift'] = async page => {
  // Shift+bấm ô giai đoạn: đặt cùng trạng thái cho cả đoạn giữa, lưu 1 lần; tên dự án dài không bị nút che
  await page.goto('/', {waitUntil: 'domcontentloaded'});
  await page.locator('.cal-visibility-check').nth(3).waitFor();
  await page.evaluate(() => { window.__saves = 0; const f = saveToBackend; saveToBackend = (...a) => { window.__saves++; return f(...a); }; });
  const boxes = page.locator('.cal-visibility-check');
  const states = () => page.evaluate(() => [...document.querySelectorAll('.cal-visibility-check')].map(b => b.checked).slice(0,4).join());
  await boxes.nth(0).click();
  await boxes.nth(3).click({modifiers:['Shift']});
  assert.equal(await states(),'false,false,false,false');
  assert.equal(await page.evaluate(() => window.__saves),2,'Shift+bấm chỉ lưu 1 lần');
  await boxes.nth(1).click();
  await boxes.nth(2).click({modifiers:['Shift']});
  assert.equal(await states(),'false,true,true,false');
  assert.equal(await page.evaluate(() => AppState.calendars.filter(c => c.visible !== false).length),3);
  // Shift+bấm ô dự án: tắt cả dải dự án
  await page.evaluate(() => { AppState.projectOwners.push({id:'p2',name:'Dự án Shift'}); AppState.calendars.push({id:'cal-p2',ownerId:'p2',name:'GIAI ĐOẠN 1',visible:true,color:'#cc0000'}); renderCalendarSidebar(); });
  const owners = page.locator('[data-range-key^="owner:"]');
  assert.equal(await owners.count(),2);
  await owners.first().click();
  await owners.last().click({modifiers:['Shift']});
  assert.equal(await page.evaluate(() => AppState.calendars.filter(c => c.visible !== false).length),0,'Shift+bấm ô dự án tắt cả dải');
  for (const width of [1280,2560]) {
    await page.setViewportSize({width,height:900});
    const title = page.locator('.project-owner-title').first();
    const header = page.locator('.project-owner-header').first();
    const before = await title.evaluate(el => el.getBoundingClientRect().width);
    await header.hover();
    assert.equal(await title.evaluate(el => el.getBoundingClientRect().width),before,'Nút không chiếm chỗ tên dự án');
    assert.ok((await title.getAttribute('title')).length > 0);
  }
};

cases['todo'] = async page => {
  await page.goto('/');
  await page.locator('.project-owner-header').first().waitFor();
  await page.locator('#gd-todo-toggle').waitFor();   // Todo hiện ở mọi trang, cả Bảng Lịch
  await page.locator('#btn-view-msproject').click();
  for (const width of [1280,1440,1920,2560]) {
    await page.setViewportSize({width,height:900});
    const box = await page.locator('#gd-todo-toggle').boundingBox();
    assert.ok(box && box.x + box.width <= width,'Nút Todo nằm trong màn hình '+width);
  }
  await page.setViewportSize({width:1440,height:900});
  await page.locator('#gd-todo-toggle').click();
  const panel = page.locator('#gd-todo-panel');
  await panel.waitFor();
  assert.match(await panel.locator('.gd-todo-ms').textContent(),/chưa cấu hình/);
  // Nút "Ẩn ✕" ở đáy cửa sổ đóng nhanh, nằm trong khung nhìn
  const hideBtn = panel.locator('.gd-todo-ms [data-act="close"]');
  const hb = await hideBtn.boundingBox();
  assert.ok(hb && hb.y + hb.height <= 900,'Nút Ẩn nằm trong màn hình');
  await hideBtn.click();
  await panel.waitFor({state:'hidden'});
  await page.locator('#gd-todo-toggle').click();
  await panel.waitFor();
  await panel.locator('.gd-todo-add textarea').fill('Gọi thợ điện');
  await panel.locator('.gd-todo-add textarea').press('Enter');
  await panel.locator('li[draggable="true"]').getByText('Gọi thợ điện').waitFor();
  await panel.locator('.gd-todo-add textarea').fill('Đặt rèm');
  await panel.locator('.gd-todo-add textarea').press('Enter');
  await panel.locator('li[draggable="true"]').getByText('Đặt rèm').waitFor();
  await panel.locator('.gd-todo-add textarea').fill('Hỏi BQL');
  await panel.locator('.gd-todo-add textarea').press('Enter');
  await panel.locator('li[draggable="true"]').getByText('Hỏi BQL').waitFor();
  const titles = () => panel.locator('li[draggable="true"] .gd-todo-title').allTextContents();
  assert.deepEqual(await titles(),['Hỏi BQL','Đặt rèm','Gọi thợ điện'],'Việc mới lên đầu');
  // Kéo thả đổi thứ tự: "Gọi thợ điện" lên đầu
  await panel.locator('li[draggable="true"]',{hasText:'Gọi thợ điện'}).dragTo(panel.locator('li[draggable="true"]',{hasText:'Hỏi BQL'}),{targetPosition:{x:40,y:3}});
  await page.waitForFunction(() => document.querySelector('#gd-todo-list li .gd-todo-title').textContent === 'Gọi thợ điện');
  assert.deepEqual(await titles(),['Gọi thợ điện','Hỏi BQL','Đặt rèm']);
  // Sao ưu tiên: "Đặt rèm" lên đầu
  await panel.locator('li',{hasText:'Đặt rèm'}).locator('.gd-todo-star').click();
  await page.waitForFunction(() => document.querySelector('#gd-todo-list li .gd-todo-title').textContent === 'Đặt rèm');
  let saved = await page.request.get('/api/todos').then(r => r.json());
  assert.equal(saved.items.find(i => i.title === 'Đặt rèm').star,true);
  const sortedSaved = saved.items.filter(i => !i.star).sort((a,b) => a.order-b.order).map(i => i.title);
  assert.deepEqual(sortedSaved,['Gọi thợ điện','Hỏi BQL'],'Thứ tự lưu trên server');
  // Thả lên Timeline (không giữ Shift) -> vào dự án TODO riêng, nằm cuối (dưới NOTION)
  await page.evaluate(() => { AppState.projectOwners.push({id:'owner_notion',name:'NOTION'}); });
  const row = page.locator('#msp-gantt-rows-layer .msp-gantt-row[data-cal-id="c1"]').first();
  await row.scrollIntoViewIfNeeded();
  const colWidth = await page.evaluate(() => _mspTimelineInfo.colWidth);
  await panel.locator('li[draggable="true"]',{hasText:'Gọi thợ điện'}).dragTo(row,{targetPosition:{x:colWidth*3+5,y:8}});
  const day3 = await page.evaluate(() => mspDateFromIndex(3));
  const todoTask = await page.waitForFunction(() => AppState.tasks.find(t => t.title === 'Gọi thợ điện' && t.todoId)).then(h => h.jsonValue());
  assert.equal(todoTask.calendarId,'cal_todo');
  assert.equal(todoTask.startDate,day3);
  assert.deepEqual(todoTask.predecessors,[],'Việc TODO không tự nối');
  assert.deepEqual(await page.evaluate(() => AppState.projectOwners.slice(-2).map(o => o.id)),['owner_notion','owner_todo']);
  await page.locator('#msp-gantt-rows-layer .msp-gantt-row[data-cal-id="cal_todo"]').first().waitFor();
  await page.locator('#msp-table-body [data-cal-id="cal_todo"]').first().waitFor();
  const tableText = await page.evaluate(() => [...document.querySelectorAll('#msp-table-body input, #msp-table-body .msp-tr')].map(e => e.value || e.textContent).join(' | '));
  assert.match(tableText,/TODO/,'Dự án TODO hiện trong bảng: '+tableText.slice(-300));
  await panel.locator('li',{hasText:'Gọi thợ điện'}).locator('.gd-todo-due.linked').waitFor();
  // Bấm 📁 chọn dự án khác -> chuyển hạng mục sang dự án đó
  const li = panel.locator('li',{hasText:'Gọi thợ điện'});
  await li.hover();
  await li.locator('[data-act="assign"]').click();
  await li.locator('.gd-todo-assign-select').selectOption('c1');
  await page.waitForFunction(id => AppState.tasks.find(t => t.id === id).calendarId === 'c1',todoTask.id);
  const task = await page.evaluate(id => AppState.tasks.find(t => t.id === id),todoTask.id);
  saved = await page.request.get('/api/todos').then(r => r.json());
  let todo = saved.items.find(i => i.title === 'Gọi thợ điện');
  assert.equal(todo.taskId,task.id);
  assert.equal(todo.due,day3);
  // Xoá hạng mục trên Timeline -> việc bỏ liên kết, trở lại danh sách
  await page.evaluate(id => { AppState.tasks = AppState.tasks.filter(t => t.id !== id); syncAllFromMSProject(); },task.id);
  await page.waitForFunction(() => !GDTimelineTodo.state.items.find(i => i.title === 'Gọi thợ điện').taskId);
  await panel.locator('li',{hasText:'Gọi thợ điện'}).locator('[data-act="assign"]').waitFor({state:'attached'});
  await page.waitForFunction(() => fetch('/api/todos').then(r => r.json()).then(v => {
    const i = v.items.find(x => x.title === 'Gọi thợ điện');
    return !i.taskId && !i.due;                                  // xoá hạng mục -> bỏ luôn ngày
  }));
  // Xếp lại vào dự án rồi tick xong
  await li.hover();
  await li.locator('[data-act="assign"]').click();
  await li.locator('.gd-todo-assign-select').selectOption('c1');
  const task2 = await page.waitForFunction(() => AppState.tasks.find(t => t.title === 'Gọi thợ điện' && t.todoId)).then(h => h.jsonValue());
  await panel.locator('li',{hasText:'Gọi thợ điện'}).locator('.gd-todo-due.linked').waitFor();
  // Đổi ngày hạng mục trên Timeline -> hạn của việc đổi theo
  await page.evaluate(id => { const t = AppState.tasks.find(x => x.id === id); t.endDate = mspDateFromIndex(6); syncAllFromMSProject(); },task2.id);
  await page.waitForFunction(() => GDTimelineTodo.state.items.find(i => i.title === 'Gọi thợ điện').due === mspDateFromIndex(6));
  const taskId2 = task2.id;
  // Tick hoàn thành -> ẩn khỏi danh sách, hạng mục lên 100%
  await panel.locator('li',{hasText:'Gọi thợ điện'}).locator('.gd-todo-chk').click();
  await panel.locator('li',{hasText:'Gọi thợ điện'}).waitFor({state:'detached'});
  assert.equal(await page.evaluate(id => AppState.tasks.find(t => t.id === id).progress,taskId2),100);
  assert.match(await page.locator('#gd-todo-toggle').textContent(),/2/);
  await panel.locator('[data-act="done"]').click();
  await panel.locator('li.done',{hasText:'Gọi thợ điện'}).waitFor();
  saved = await page.request.get('/api/todos').then(r => r.json());
  assert.equal(saved.items.find(i => i.title === 'Gọi thợ điện').done,true);
  // Hạng mục gõ thẳng trong dự án TODO -> tự có việc trong danh sách; xoá việc -> thanh TODO xoá theo
  await page.evaluate(() => { AppState.tasks.push({id:'task_manual_todo',calendarId:'cal_todo',title:'Mua sơn lót',startDate:mspDateFromIndex(8),endDate:mspDateFromIndex(8),predecessors:[]}); syncAllFromMSProject(); });
  await panel.locator('li',{hasText:'Mua sơn lót'}).locator('.gd-todo-due.linked').waitFor();
  assert.equal(await page.evaluate(() => GDTimelineTodo.state.items.find(i => i.title === 'Mua sơn lót').due),await page.evaluate(() => mspDateFromIndex(8)));
  const manual = panel.locator('li',{hasText:'Mua sơn lót'});
  await manual.hover();
  await manual.locator('[data-act="del"]').click();
  const ask = page.locator('dialog.gd-ask');                     // hộp xác nhận giao diện web, không phải của Chrome
  await ask.getByText('Mua sơn lót').waitFor();
  await ask.locator('[data-ask="ok"]').click();
  await page.waitForFunction(() => !AppState.tasks.some(t => t.id === 'task_manual_todo'));
  // Nhập nhiều dòng: Shift+Enter xuống dòng, Enter lưu; ô sửa cao đúng bằng chữ hiển thị
  const addBox = panel.locator('.gd-todo-add textarea');
  await addBox.click();
  await page.keyboard.type('Dòng một');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('Dòng hai');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('Dòng ba');
  const addHeight = (await addBox.boundingBox()).height;
  assert.ok(addHeight > 50,'Ô thêm việc cao theo 3 dòng: '+addHeight);
  await page.keyboard.press('Enter');
  const multiTitle = panel.locator('li .gd-todo-title',{hasText:'Dòng một'});
  await multiTitle.waitFor();
  assert.equal(await multiTitle.textContent(),'Dòng một\nDòng hai\nDòng ba');
  const shown = await multiTitle.boundingBox();
  assert.ok(shown.height >= 50,'Hiện đủ 3 dòng: '+shown.height);
  await page.waitForFunction(() => !GDTimelineTodo.state.items.some(i => String(i.id).startsWith('tmp_')));
  await multiTitle.dblclick();
  const editBox = panel.locator('textarea.gd-todo-edit');
  const editing = await editBox.boundingBox();
  assert.ok(Math.abs(editing.height - shown.height) <= 2 && Math.abs(editing.width - shown.width) <= 2,
    'Ô sửa trùng khung chữ: '+JSON.stringify({shown,editing}));
  await page.keyboard.press('Escape');
  // Đậm nhạt theo tuỳ chọn Timeline
  await page.evaluate(() => { AppState.mspFontWeight = 'bold'; applyMspFontWeight(); });
  assert.equal(await panel.evaluate(el => getComputedStyle(el.querySelector('.gd-todo-title')).fontWeight),'600');
  await page.evaluate(() => { AppState.mspFontWeight = 'light'; applyMspFontWeight(); });
  assert.equal(await panel.evaluate(el => getComputedStyle(el.querySelector('.gd-todo-title')).fontWeight),'300');
  await page.evaluate(() => { AppState.mspFontWeight = 'normal'; applyMspFontWeight(); });
  // ★ cạnh ô nhập: bật -> việc mới tự gắn sao (nhớ sau khi tải lại); tắt -> việc mới không sao
  const starNew = panel.locator('.gd-todo-star-new');
  assert.equal(await starNew.getAttribute('aria-pressed'),'false');
  await starNew.click();
  assert.equal(await starNew.getAttribute('aria-pressed'),'true');
  await addBox.fill('Việc gấp có sao');
  await addBox.press('Enter');
  await panel.locator('li.starred',{hasText:'Việc gấp có sao'}).waitFor();
  await page.waitForFunction(() => fetch('/api/todos').then(r => r.json()).then(v => v.items.find(i => i.title === 'Việc gấp có sao')?.star === true));
  await starNew.click();
  await addBox.fill('Việc thường');
  await addBox.press('Enter');
  await panel.locator('li[draggable="true"]',{hasText:'Việc thường'}).waitFor();
  assert.equal(await panel.locator('li',{hasText:'Việc thường'}).getAttribute('class').then(c => c.includes('starred')),false);
  await starNew.click();
  assert.equal(await page.evaluate(() => localStorage.getItem('gd_todo_star_new')),'1');
  await starNew.click();
  // Cửa sổ cao gần hết màn hình, nút nổi ẩn khi đang mở
  const panelBox = await panel.boundingBox();
  assert.ok(panelBox.height >= 900 - 90,'Cửa sổ Todo cao hết màn hình: '+panelBox.height);
  assert.equal(await page.locator('#gd-todo-toggle').isVisible(),false);
  // Về Bảng Lịch: cửa sổ Todo vẫn hiện (dùng ở mọi trang)
  await page.locator('#btn-view-calendar').click();
  await page.waitForTimeout(200);
  assert.equal(await panel.isVisible(),true);
  // Timeline ẩn vẫn kéo sắp xếp được trong danh sách
  const firstOpen = () => page.evaluate(() => document.querySelector('#gd-todo-list li[draggable="true"]:not(.starred) .gd-todo-title').textContent);
  const lastLi = panel.locator('li[draggable="true"]:not(.starred)').last(), lastTitle = await lastLi.locator('.gd-todo-title').textContent();
  await lastLi.dragTo(panel.locator('li[draggable="true"]:not(.starred)').first(),{targetPosition:{x:40,y:3}});
  await page.waitForFunction(t => document.querySelector('#gd-todo-list li[draggable="true"]:not(.starred) .gd-todo-title').textContent === t,lastTitle);
  assert.equal(await firstOpen(),lastTitle);
  // Trang Lịch: Todo không gọi API trước khi app.js đọc cấu hình/đăng nhập xong (trước đây gọi sớm thiếu token -> 401 -> kẹt "Đăng nhập Gmail")
  const early = await page.evaluate(async () => {
    const calls = [], f = window.fetch;
    window.fetch = (u, o) => { if (String(u).includes('/api/todos')) calls.push(u); return f(u, o); };
    GDTimelineTodo.state.loaded = false; _scheduleReady = false;
    await GDTimelineTodo.tick(); await new Promise(r => setTimeout(r, 100));
    _scheduleReady = true; window.fetch = f;
    return calls.length;
  });
  assert.equal(early,0,'Chưa sẵn sàng thì chưa gọi /api/todos');
};

cases['multi-delete'] = async page => {
  await page.goto('/');
  await page.locator('.project-owner-header').first().waitFor();
  await page.locator('#btn-view-msproject').click();
  await page.locator('.msp-task-bar[data-task-id="md-a1"]').waitFor();
  // Chọn nhiều việc ở 2 dự án khác nhau (như giữ Shift/Ctrl bấm chọn)
  await page.evaluate(() => { AppState.selectedTaskIds = ['md-a1','md-a2','md-b1']; renderMSProjectView(); });
  await page.locator('.msp-task-bar[data-task-id="md-b1"]').click({button:'right'});
  const menu = page.locator('#custom-context-menu');
  await menu.getByText('Xóa 3 công việc đã chọn').click();
  const ask = page.locator('dialog.gd-ask');
  await ask.waitFor();
  assert.equal(await ask.locator('h2').textContent(),'Xoá 3 hạng mục?');
  const groups = await ask.locator('.gd-ask-group').allTextContents();
  assert.deepEqual(groups.map(g => g.replace(/\s*\(\d+\)$/,'')),['Căn hộ mẫu GĐ8 · Thi công','Nhà phố B · Phần thô']);
  assert.deepEqual(await ask.locator('li').allTextContents(),['Đổ trần','Xây tường','Ép cọc']);
  // Huỷ -> không xoá gì
  await ask.locator('[data-ask="cancel"]').click();
  await ask.waitFor({state:'detached'});
  assert.equal(await page.evaluate(() => AppState.tasks.filter(t => t.id.startsWith('md-')).length),4);
  // Đồng ý -> xoá đúng 3 việc đã chọn, giữ việc còn lại
  await page.locator('.msp-task-bar[data-task-id="md-a1"]').click({button:'right'});
  await menu.getByText('Xóa 3 công việc đã chọn').click();
  await ask.locator('[data-ask="ok"]').click();
  await page.waitForFunction(() => AppState.tasks.filter(t => t.id.startsWith('md-')).map(t => t.id).join() === 'md-a3');
  assert.deepEqual(await page.evaluate(() => AppState.selectedTaskIds),[]);
  // Xoá 1 việc lẻ cũng dùng hộp của web
  await page.locator('.msp-task-bar[data-task-id="md-a3"]').click({button:'right'});
  await menu.getByText('Xóa công việc này').click();
  assert.equal(await ask.locator('h2').textContent(),'Xoá hạng mục?');
  await ask.locator('[data-ask="ok"]').click();
  await page.waitForFunction(() => !AppState.tasks.some(t => t.id === 'md-a3'));
  for (const width of [1280,2560]) {
    await page.setViewportSize({width,height:900});
    await page.evaluate(() => { GDHomeShell.confirm({title:'Thử',groups:[{title:'A',items:['1']}]}); });
    await ask.waitFor();
    const box = await ask.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width,'Hộp xác nhận nằm trong màn hình '+width);
    await page.keyboard.press('Escape');
    await ask.waitFor({state:'detached'});
  }
};

cases['sort-time'] = async page => {
  await page.goto('/');
  await page.locator('.project-owner-header').first().waitFor();
  await page.locator('#btn-view-msproject').click();
  // 3 nút nối/sắp xếp nằm gọn trong thanh bên ở mọi độ rộng
  for (const width of [1280,1440,1920,2560]) {
    await page.setViewportSize({width,height:900});
    for (const id of ['btn-auto-link-stages','btn-auto-relink-stages','btn-sort-stages-by-time']) {
      const fit = await page.locator('#'+id).evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= el.closest('.sb-autolink-row').getBoundingClientRect().right + 1);
      assert.ok(fit,id+' không tràn chữ ở '+width);
    }
  }
  const before = await page.evaluate(() => AppState.tasks.filter(t => t.id.startsWith('st-')).map(t => t.id).join());
  await page.locator('#btn-sort-stages-by-time').click();
  await page.waitForFunction(() => AppState.tasks.filter(t => t.id.startsWith('st-')).map(t => t.id).join() === 'st-a,st-b,st-y,st-x');
  assert.equal(await page.evaluate(() => AppState.calendars.find(c => c.id === 'c1').hasManualTaskOrder),true);
  // Ctrl+Z trả lại thứ tự cũ
  await page.locator('body').click({position:{x:5,y:300}});
  await page.keyboard.press('Control+z');
  await page.waitForFunction(b => AppState.tasks.filter(t => t.id.startsWith('st-')).map(t => t.id).join() === b,before);
};

cases['library-undo'] = async page => {
  await page.goto('/du-lieu');   // Dữ liệu dùng chung là trang riêng, /tools không nạp asset-library.js
  await page.locator('.gd-tools-menu summary').waitFor();
  await page.evaluate(() => GDHomeAssets.loadLibrary(true));
  const dialog = page.locator('.asset-library-dialog.is-page');
  const history = dialog.locator('.asset-history');
  await history.waitFor();
  const name = 'Hạng mục thử hoàn tác';
  await page.evaluate(n => fetch('/api/library/categories',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:n})}),name);
  await page.evaluate(() => GDHomeAssets.loadLibrary(true));
  await history.getByRole('button',{name:'↶ Hoàn tác'}).click();
  await page.waitForFunction(n => GDHomeAssets.loadLibrary().then(l => !l.categories.some(c => c.name === n)),name);
  await dialog.locator('.asset-library-navigation').click({position:{x:4,y:4}});
  await page.keyboard.press('Control+y');                     // phím tắt Làm lại
  await page.waitForFunction(n => GDHomeAssets.loadLibrary().then(l => l.categories.some(c => c.name === n)),name);
  const box = await history.boundingBox(), head = await dialog.locator('.asset-library-navigation button:visible').first().boundingBox();
  assert.ok(Math.abs(box.y + box.height / 2 - (head.y + head.height / 2)) < 20,'Nút Hoàn tác/Làm lại ngang hàng thẻ Mẫu vật liệu');   // trang riêng: không có nút đóng
};

cases['so-sanh'] = async page => {
  const col = (name,kicker = '') => ({kicker,name,desc:'Mô tả '+name,stats:'',pros:['Ưu 1','Ưu 2','Ưu 3'],cons:['Nhược 1','Nhược 2','Nhược 3']});
  const ideas = [];
  // AI chạy nền trên server: giả lập hàm soạn bảng của server
  const integrations = require('../integrations'), original = integrations.compareBoard;
  const {normalizeBoard,mergeFill} = require('../compare');
  const fills = [];
  integrations.compareBoard = async (store,dataKey,idea,categories,onStep,fill) => {
    if (fill) {                                   // bảng tự làm: AI điền chỗ trống
      fills.push(fill);
      await onStep('AI đang soạn bảng');
      return {board:mergeFill(fill.seed,normalizeBoard({heading:'TAY NẮM',columns:[col('Tay nắm tròn'),col('Tay nắm AI')]})),issues:[]};
    }
    ideas.push({idea,categories});
    await onStep('AI đang soạn bảng');
    await new Promise(r => setTimeout(r,2500));
    const board = idea.includes('cửa')
      ? {category:'CỬA',title:'SO SÁNH',heading:'CỬA CÓ KHUÔN VÀ GIẤU KHUÔN',columns:[col('CỬA CÓ KHUÔN','PHƯƠNG ÁN A:'),col('CỬA GIẤU KHUÔN','PHƯƠNG ÁN B:')],idea}
      : {category:'VẬT LIỆU MỚI',title:'SO SÁNH',heading:'CÁC LOẠI CỐT GỖ',columns:[col('MFC'),col('MDF'),col('HDF')],idea};
    return {board:normalizeBoard(board),issues:[]};
  };
  const catOf = name => page.locator('#cmp-tree .cmp-cat',{has:page.locator('.cmp-cat-name',{hasText:new RegExp('^'+name+'$')})});
  try {
    await page.goto('/so-sanh');
    await page.locator('#cmp-tree .cmp-cat').first().waitFor();
    await page.locator('#cmp-ideas').fill('So sánh cửa có khuôn và giấu khuôn\n\nCốt gỗ MFC, MDF, HDF');
    await page.locator('#cmp-run').click();
    // Có tiến trình: số bảng, bước đang làm
    const progress = page.locator('#cmp-progress');
    await progress.getByText('AI đang làm 2 bảng').waitFor();
    await progress.getByText('AI đang soạn bảng').waitFor({timeout:6000});
    // F5 giữa chừng: server vẫn làm tiếp, mở lại nhận đủ 2 bảng
    await page.reload();
    await page.locator('#cmp-tree li.is-new').nth(1).waitFor({timeout:15000});
    await page.waitForFunction(() => document.getElementById('cmp-progress').hidden && !document.querySelector('#cmp-queue li'),null,{timeout:15000});
    assert.equal(ideas.length,2);
    assert.deepEqual(ideas[0].categories,['VẬT LIỆU','CỬA'],'Gửi danh mục có sẵn cho AI');
    assert.deepEqual(await page.locator('#cmp-tree .cmp-cat-name').allTextContents(),['VẬT LIỆU','CỬA','VẬT LIỆU MỚI'],'Hạng mục mới tự tạo');
    // Kéo thả: hạng mục "VẬT LIỆU MỚI" lên đầu
    await catOf('VẬT LIỆU MỚI').locator('.cmp-cat-head').dragTo(page.locator('#cmp-tree .cmp-cat').first(),{targetPosition:{x:20,y:4}});
    assert.deepEqual(await page.locator('#cmp-tree .cmp-cat-name').allTextContents(),['VẬT LIỆU MỚI','VẬT LIỆU','CỬA']);
    // Kéo bảng "CÁC LOẠI CỐT GỖ" sang hạng mục VẬT LIỆU
    await page.locator('#cmp-tree li[data-board-id]',{hasText:'CÁC LOẠI CỐT GỖ'}).dragTo(catOf('VẬT LIỆU').locator('.cmp-cat-head'));
    await catOf('VẬT LIỆU').getByText('CÁC LOẠI CỐT GỖ').waitFor();
    // Hoàn tác / Làm lại
    await page.locator('#cmp-undo').click();
    await catOf('VẬT LIỆU MỚI').getByText('CÁC LOẠI CỐT GỖ').waitFor();
    await page.locator('#cmp-redo').click();
    await catOf('VẬT LIỆU').getByText('CÁC LOẠI CỐT GỖ').waitFor();
    // Mở bảng cửa
    await page.locator('#cmp-tree [data-board]',{hasText:'CỬA CÓ KHUÔN'}).click();
    const sheet = page.locator('#cs-sheet');
    await sheet.waitFor();
    assert.equal(await sheet.locator('.cs-tab').textContent(),'CỬA');
    // Bố cục 3 cột rồi về 2 cột
    await page.locator('#cmp-layout').selectOption('3');
    assert.equal(await sheet.locator('.cs-band .cs-name').count(),3);
    // 3 phương án = tờ ngang 14600×12500 (1460×1250 px), cả trang thu vừa vùng làm việc; chữ hạng mục xoay (không dùng writing-mode)
    const box = () => page.evaluate(() => { const s = document.getElementById('cs-sheet'), st = document.getElementById('cmp-stage').getBoundingClientRect(), r = s.getBoundingClientRect();
      return {w: s.offsetWidth, h: s.offsetHeight, pages: [...s.querySelectorAll('.cs-sheet')].map(p => p.offsetWidth), multi: s.classList.contains('is-multi'),
        fits: r.bottom <= st.bottom + 1 && r.right <= st.right + 1, wm: getComputedStyle(s.querySelector('.cs-tab span')).writingMode,
        img: [...s.querySelectorAll('.cs-img')].map(i => i.offsetWidth + 'x' + i.offsetHeight)[0]}; });
    assert.deepEqual(await box(),{w:1460,h:1250,pages:[1460],multi:false,fits:true,wm:'horizontal-tb',img:'400x400'});
    // 5 phương án ngang + dọc: 2 tờ ghép cạnh nhau, có vệt màu trên cùng
    await page.locator('#cmp-layout').selectOption('3+2');
    assert.equal(await sheet.locator('.cs-band .cs-name').count(),5);
    assert.deepEqual(await box(),{w:2460,h:1250,pages:[1460,1000],multi:true,fits:true,wm:'horizontal-tb',img:'400x400'});
    assert.ok(parseFloat(await page.evaluate(() => getComputedStyle(document.querySelector('#cs-sheet .cs-head')).borderTopWidth)) > 2,'Nhiều tờ: có vệt trên');
    // Bảng 2 tờ: Copy ảnh cả bảng / tờ trái / tờ phải; sọc chìm vẫn thấy khi ảnh bị thu nhỏ còn ~1200 px (như dán Zalo/Word)
    const copyShot = mode => page.evaluate(async mode => {
      let got = null;
      navigator.clipboard.write = async items => { got = await items[0].getType('image/png'); };
      document.querySelector(`#cmp-image-actions [data-out="${mode}"]`).click();
      for (let k = 0; k < 300 && !got; k++) { document.querySelector('dialog.gd-ask[open] [data-ask="ok"]')?.click(); await new Promise(r => setTimeout(r, 100)); }
      const bmp = await createImageBitmap(got), w = bmp.width, h = bmp.height;
      const c = Object.assign(document.createElement('canvas'), {width: w, height: h}), x = c.getContext('2d');
      x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h);
      const row = x.getImageData(20, h - 30, 300, 1).data, v = [];
      for (let k = 0; k < row.length; k += 4) v.push(row[k]);
      return {w: bmp.width, h: bmp.height, stripe: Math.max(...v) - Math.min(...v)};
    }, mode);
    assert.ok(await page.locator('#cmp-image-actions [data-out="copy-0"]').evaluate(el => !el.hidden),'Có mục Copy tờ trái khi 2 tờ');
    const whole = await copyShot('copy'), leftPage = await copyShot('copy-0'), rightPage = await copyShot('copy-1');
    assert.deepEqual([whole.w, leftPage.w, rightPage.w],[4920, 2920, 2000],'Cả bảng / tờ trái (ngang) / tờ phải (dọc)');
    assert.ok([whole, leftPage, rightPage].every(x => x.stripe >= 3),'Có sọc chìm (cùng độ đậm các tool khác): ' + JSON.stringify([whole, leftPage, rightPage]));
    const consTops = await page.evaluate(() => [...document.querySelectorAll('#cs-sheet .cs-sec.cons')].map(e => Math.round(e.getBoundingClientRect().top)));
    assert.equal(new Set(consTops).size,1,'NHƯỢC ĐIỂM thẳng hàng qua 2 tờ: '+consTops);
    await page.locator('#cmp-layout').selectOption('2');
    // Giảm 5 -> 2: hộp cho chọn đúng 3 phương án muốn bỏ (mặc định 3 phương án cuối)
    const pick = page.locator('.cmp-pick-dlg');
    await pick.waitFor();
    assert.equal(await pick.locator('input:checked').count(),3);
    await pick.locator('input').nth(4).uncheck();
    assert.ok(await pick.locator('[data-a="ok"]').isDisabled(),'Chưa đủ số phương án thì chưa cho bỏ');
    await pick.locator('input').nth(4).check();
    await pick.locator('[data-a="ok"]').click();
    await pick.waitFor({state:'detached'});
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#cs-sheet .cs-head')).borderTopWidth),'0px','1 tờ: không có vệt trên');
    assert.equal(await page.locator('#cs-sheet .cs-band .cs-name').count(),2);
    // Ctrl+V ảnh (chụp màn hình / file đã copy) vào ô ảnh đang chọn
    await page.locator('#cs-sheet .cs-img[data-col="1"]').click({position:{x:20,y:20}});
    await page.evaluate(async () => {
      const canvas = Object.assign(document.createElement('canvas'),{width:60,height:60});
      canvas.getContext('2d').fillRect(0,0,60,60);
      const blob = await new Promise(r => canvas.toBlob(r,'image/png'));
      const data = new DataTransfer();
      data.items.add(new File([blob],'man-hinh.png',{type:'image/png'}));
      document.body.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
    });
    await page.locator('#cs-sheet .cs-img[data-col="1"] img[data-asset]').waitFor({timeout:8000});
    // Sửa trực tiếp: tiêu đề + mô tả -> lưu server
    await page.locator('#cs-sheet [data-f="heading"]').click();
    await page.keyboard.press('End');
    await page.keyboard.type(' (2026)');
    await page.locator('#cs-sheet .cs-band [data-col="0"] [data-f="desc"]').click();
    await page.keyboard.press('End');
    await page.keyboard.type(' sửa');
    // Duyệt OK -> hết tô nền
    await page.locator('#cmp-approve').click();
    await page.waitForFunction(() => fetch('/api/compare').then(r => r.json()).then(d => {
      const b = d.boards.find(x => x.heading.startsWith('CỬA CÓ KHUÔN'));
      return b && b.status === 'ok' && b.heading.endsWith('(2026)') && b.columns[0].desc.endsWith(' sửa') && b.columns[1].image?.full;
    }));
    assert.equal(await page.locator('#cmp-tree li.is-new').count(),1);
    // Logo chuẩn + menu Copy ảnh ▾ trên header: PDF toàn bộ danh mục (mỗi trang rộng 210 mm)
    assert.ok(await page.locator('#cs-sheet .cs-logo img[src="/gdhome-logo-sq.png"]').count());
    await page.locator('#cmp-image-actions summary').click();
    // Thay hàm lưu file của jsPDF để đọc số trang / khổ trang (trình duyệt test không nhận tải về)
    await page.evaluate(() => loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'));   // jsPDF nạp lười khi bấm PDF
    await page.evaluate(() => { window.jspdf.jsPDF.API.save = function (name) {
      window.__pdf = {name, sizes: Array.from({length: this.getNumberOfPages()}, (_, i) => { this.setPage(i + 1); return [this.getPageWidth(), Math.round(this.getPageHeight())]; })};
    }; });
    await page.locator('#cmp-image-actions [data-out="pdf-all"]').click();
    const pdf = await (await page.waitForFunction(() => window.__pdf,null,{timeout:30000})).jsonValue();
    assert.equal(pdf.name,'So-sanh_toan-bo-danh-muc.pdf');
    assert.deepEqual(pdf.sizes,[[210,180],[210,263]],'Tờ ngang và tờ dọc cùng chiều rộng 210 mm');
    // Header: tài khoản sát phải, có nút sáng/tối và Todo
    const right = await page.locator('.shell-account').evaluate(el => el.getBoundingClientRect().right);
    assert.ok(right > page.viewportSize().width - 40,'Ô tài khoản sát phải: '+right);
    await page.locator('.shell-tone summary').waitFor();
    await page.locator('#gd-todo-toggle').waitFor();
    // Vừa khổ ở mọi độ rộng
    for (const width of [1280,1440,1920,2560]) {
      await page.setViewportSize({width,height:900});
      await page.waitForTimeout(100);
      const fits = await page.evaluate(() => {
        const stage = document.getElementById('cmp-stage'), s = document.getElementById('cs-sheet');
        return document.documentElement.scrollWidth <= innerWidth && s.getBoundingClientRect().right <= stage.getBoundingClientRect().right + 1;
      });
      assert.ok(fits,'Vừa khổ ở '+width);
    }
    // Xoá bảng dùng hộp xác nhận của web
    await page.locator('#cmp-delete').click();
    await page.locator('dialog.gd-ask [data-ask="ok"]').click();
    await page.waitForFunction(() => document.querySelectorAll('#cmp-tree [data-board]').length === 1);
    // Bảng tự làm: + Bảng mới -> gõ tiêu đề, dán ảnh, dán chữ, sửa tên 1 cột -> ✨ AI điền chỗ trống
    await page.locator('#cmp-add-board').click();
    await page.waitForFunction(() => document.querySelectorAll('#cmp-tree [data-board]').length === 2);
    assert.deepEqual(await page.locator('#cs-sheet .cs-name').allTextContents(),['',''],'Bảng mới: tên phương án để trống, không ghi Phương án A/B');
    await page.keyboard.type('Tay nắm cửa');
    await page.locator('#cs-sheet .cs-img[data-col="0"]').click({position:{x:20,y:20}});
    await page.evaluate(async () => {
      const canvas = Object.assign(document.createElement('canvas'),{width:60,height:60});
      canvas.getContext('2d').fillRect(0,0,60,60);
      const blob = await new Promise(r => canvas.toBlob(r,'image/png'));
      const data = new DataTransfer();
      data.items.add(new File([blob],'tay-nam.png',{type:'image/png'}));
      document.body.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
    });
    await page.locator('#cs-sheet .cs-img[data-col="0"] img[data-asset]').waitFor({timeout:8000});
    await page.locator('#cmp-notes').fill('Tay nắm inox 304, dài 30cm');
    await page.locator('#cs-sheet .cs-band [data-col="1"] [data-f="name"]').click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('Tay nắm dài');
    await page.locator('#cmp-fill').click();
    await page.waitForFunction(() => document.querySelector('#cs-sheet .cs-band [data-col="0"] [data-f="name"]')?.textContent === 'Tay nắm tròn',null,{timeout:8000});
    assert.equal(fills.length,1);
    assert.equal(fills[0].seed.heading,'TAY NẮM CỬA');
    assert.equal(fills[0].seed.notes,'Tay nắm inox 304, dài 30cm');
    assert.equal(fills[0].images.length,1,'Gửi ảnh cột 1 cho AI');
    assert.equal(fills[0].images[0].col,0);
    assert.equal(await page.locator('#cs-sheet .cs-band [data-col="1"] [data-f="name"]').textContent(),'Tay nắm dài','Giữ tên anh đã gõ');
    assert.equal(await page.locator('#cs-sheet [data-f="heading"]').textContent(),'Tay nắm cửa');
    await page.locator('#cs-sheet .cs-img[data-col="0"] img[data-asset]').waitFor();
    assert.equal(await page.locator('#cs-sheet [data-col="0"] [data-f="pros"] li').count(),3,'AI điền ưu điểm');
    // Không còn dòng "Phương án A" nhỏ; mô tả + giá thành 1 ô, Shift+Enter xuống dòng
    assert.equal(await page.locator('#cs-sheet [data-f="kicker"], #cs-sheet [data-f="stats"]').count(),0);
    await page.locator('#cs-sheet .cs-band [data-col="1"] [data-f="desc"]').click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('Mô tả mới');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('Giá thành: 2');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => fetch('/api/compare').then(r => r.json()).then(d => d.boards.some(b => b.columns[1].desc === 'Mô tả mới\nGiá thành: 2')));
    // Ưu/nhược 1 bên nhiều dòng: tiêu đề NHƯỢC ĐIỂM vẫn thẳng hàng; khổ cố định A4 dọc, nhiều dòng thì tự sát lại
    const pros1 = page.locator('#cs-sheet [data-col="1"] [data-f="pros"]');
    await pros1.click();
    await page.keyboard.press('Control+End');
    for (let i = 0; i < 16; i++) { await page.keyboard.press('Enter'); await page.keyboard.type('Ý thêm số ' + i + ' khá dài để xuống dòng trong cột so sánh, thêm vài chữ cho chắc chắn xuống dòng'); }
    const layout = await page.evaluate(() => {
      const s = document.getElementById('cs-sheet'), cons = [...s.querySelectorAll('.cs-sec.cons')].map(el => el.getBoundingClientRect().top);
      const bd = s.querySelector('.cs-body'); return {cons, h: s.offsetHeight, w: s.offsetWidth, k: Number(getComputedStyle(s).getPropertyValue('--k')), dbg: [bd.scrollHeight, bd.clientHeight, s.querySelectorAll('[data-col="1"] [data-f=pros] li').length]};
    });
    assert.ok(Math.abs(layout.cons[0] - layout.cons[1]) < 1,'NHƯỢC ĐIỂM thẳng hàng '+layout.cons);
    assert.deepEqual([layout.w,layout.h],[1000,1250],'Khổ cố định');
    assert.ok(layout.k < 1,'Nhiều dòng thì dòng sát lại: '+JSON.stringify(layout));
    // Prompt cho AI khác -> dán câu trả lời về
    await page.locator('#cmp-prompt').click();
    await page.locator('#cmp-prompt-dlg[open]').waitFor();
    // Hộp prompt không khoá trang: sửa thông tin cho AI ở panel phải -> prompt tự cập nhật
    await page.locator('#cmp-notes').fill('Tay nắm inox 304, dài 30cm – bản sửa');
    await page.waitForFunction(() => document.getElementById('cmp-prompt-text').value.includes('bản sửa'),null,{timeout:8000});
    assert.ok((await page.locator('#cmp-prompt-text').inputValue()).includes('Tay nắm inox 304'));
    assert.match(await page.locator('#cmp-img-all').inputValue(),/Create 2 SEPARATE[\s\S]*1\. "Tay nắm tròn"[\s\S]*2\. "Tay nắm dài"[\s\S]*square 1:1/);
    // Logo Gemini (ngôi sao ở góc dưới phải ảnh vuông) tự xoá trên máy; ảnh không có logo giữ nguyên
    const gem = await page.evaluate(async () => {
      const make = withStar => { const c = Object.assign(document.createElement('canvas'),{width:1024,height:1024}), x = c.getContext('2d');
        x.fillStyle = '#5a5040'; x.fillRect(0,0,1024,1024);
        if (withStar) { x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath();
          for (let t = 0; t <= Math.PI * 2; t += 0.01) { const px = 904 + 26 * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 3, py = 904 + 26 * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 3; t ? x.lineTo(px,py) : x.moveTo(px,py); }
          x.fill(); }
        return new Promise(r => c.toBlob(r,'image/png')); };
      const out = await removeGeminiMark(await make(true)), none = await removeGeminiMark(await make(false));
      const px = out && (() => createImageBitmap(out).then(b => { const c = Object.assign(document.createElement('canvas'),{width:1024,height:1024}).getContext('2d'); c.drawImage(b,0,0); return [...c.getImageData(904,904,1,1).data].slice(0,3); }))();
      return {removed: !!out, none, center: px && await px};
    });
    assert.equal(gem.removed,true,'Thấy và xoá logo Gemini');
    assert.equal(gem.none,null,'Ảnh không có logo thì không đụng');
    // Ảnh ghép 3:2 (6 phương án): logo cỡ / lề khác vị trí quen thuộc vẫn tìm thấy nhờ quét cả góc
    const gem32 = await page.evaluate(async () => {
      const c = Object.assign(document.createElement('canvas'),{width:1248,height:832}), x = c.getContext('2d');
      x.fillStyle = '#e8e2d8'; x.fillRect(0,0,1248,832);
      x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath();
      for (let t = 0; t <= Math.PI * 2; t += 0.01) { const px = 1148 + 21.6 * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 3, py = 732 + 21.6 * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 3; t ? x.lineTo(px,py) : x.moveTo(px,py); }
      x.fill();
      const out = await removeGeminiMark(await new Promise(r => c.toBlob(r,'image/png')));
      if (!out) return null;
      const b = await createImageBitmap(out), cc = Object.assign(document.createElement('canvas'),{width:1248,height:832}).getContext('2d'); cc.drawImage(b,0,0);
      return [...cc.getImageData(1148,732,1,1).data].slice(0,3);
    });
    assert.ok(gem32 && Math.abs(gem32[0] - 0xe8) < 6,'Ảnh ghép 3:2: đã xoá logo Gemini: ' + gem32);
    assert.ok(Math.abs(gem.center[0] - 0x5a) < 6,'Tâm ngôi sao đã lấp bằng màu nền: ' + gem.center);
    await page.locator('#cmp-prompt-answer').fill('```json\n' + JSON.stringify({heading:'X',columns:[col('Khác 1'),col('Khác 2')]}) + '\n```');
    await page.locator('#cmp-prompt-dlg [data-pr="apply"]').click();
    // Điền bảng xong: hộp vẫn mở, prompt ảnh ghép dựng lại theo tên vừa điền và đã copy sẵn
    await page.waitForFunction(() => document.getElementById('cmp-prompt-dlg').open && document.querySelector('#cs-sheet .cs-band [data-col="1"] [data-f="name"]')?.textContent === 'Tay nắm dài');
    assert.ok(await page.locator('#cmp-prompt-dlg').evaluate(d => d.open),'Điền bảng không tắt hộp');
    assert.match(await page.locator('#cmp-img-collage').inputValue(),/Panel 2: "Tay nắm dài"/);
    await page.locator('#cmp-prompt-dlg [data-pr="close"]').click();
    assert.equal(await page.locator('#cs-sheet .cs-band [data-col="1"] [data-f="name"]').textContent(),'Tay nắm dài','Dán kết quả vẫn giữ chữ của anh');
    // Tiêu đề dài: luôn 1 dòng, chữ tự co cho vừa
    const head = page.locator('#cs-sheet [data-f="heading"]').first();
    await head.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('KHÓA CỬA TAY NẮM TRÒN, TAY GẠT DÀI VÀ KHÓA ĐIỆN TỬ VÂN TAY CHO CĂN HỘ CHUNG CƯ CAO CẤP');
    const hd = await head.evaluate(el => ({fits: el.scrollWidth <= el.clientWidth + 1, size: parseFloat(getComputedStyle(el).fontSize), lines: Math.round(el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight))}));
    assert.ok(hd.fits && hd.size < 25 && hd.lines === 1,'Tiêu đề 1 dòng tự co: ' + JSON.stringify(hd));
    // Ảnh ghép Gemini (2 ô có khe trắng): Ctrl+V khi hộp prompt mở -> tự cắt vào 2 cột
    await page.locator('#cmp-prompt').click();
    await page.locator('#cmp-prompt-dlg[open]').waitFor();
    assert.match(await page.locator('#cmp-img-collage').inputValue(),/ONE single image \(aspect ratio 1:1\)[\s\S]*Panel 1: "Tay nắm tròn"[\s\S]*Panel 2: "Tay nắm dài"/);
    assert.match(await page.locator('#cmp-img-collage').inputValue(),/crystal-clear[\s\S]*2K or 4K/,'Prompt ảnh trong trẻo + độ phân giải cao');
    assert.ok(await page.locator('#cmp-prompt-dlg .cmp-pr-row [data-pr="copy"]').isVisible() && await page.locator('#cmp-prompt-dlg .cmp-pr-row [data-pr="apply"]').isVisible(),'Nút Copy prompt / Điền bảng nằm sát ô');
    await page.evaluate(async () => {
      const c = Object.assign(document.createElement('canvas'),{width:1024,height:1024}), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0,0,1024,1024);
      x.fillStyle = '#c0392b'; x.fillRect(8,8,496,496);
      x.fillStyle = '#2980b9'; x.fillRect(520,8,496,496);
      const blob = await new Promise(r => c.toBlob(r,'image/png')), data = new DataTransfer();
      data.items.add(new File([blob],'ghep.png',{type:'image/png'}));
      document.getElementById('cmp-prompt-answer').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
    });
    await page.locator('#cs-sheet .cs-img[data-col="1"] img[data-asset]').waitFor({timeout:15000});
    await page.waitForFunction(() => document.querySelector('#cs-sheet .cs-img[data-col="0"] img')?.complete && document.querySelector('#cs-sheet .cs-img[data-col="1"] img')?.complete && document.querySelector('#cs-sheet .cs-img[data-col="1"] img').naturalWidth > 0);
    const tileColors = await page.evaluate(() => [0, 1].map(i => { const img = document.querySelector(`#cs-sheet .cs-img[data-col="${i}"] img`), c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.drawImage(img,0,0);
      return {w: img.naturalWidth, h: img.naturalHeight, corner: [...x.getImageData(2,2,1,1).data].slice(0,3), mid: [...x.getImageData(img.naturalWidth >> 1,img.naturalHeight >> 1,1,1).data].slice(0,3)}; }));
    assert.ok(tileColors.every(t => t.w === t.h),'Ô cắt ra vuông: ' + JSON.stringify(tileColors));
    assert.ok(tileColors[0].mid[0] > 150 && tileColors[0].mid[2] < 90 && tileColors[1].mid[2] > 150,'Đúng thứ tự ô -> cột');
    assert.ok(tileColors.every(t => t.corner.some(v => v < 230)),'Đã gọt khe trắng ở mép ô');
    await page.locator('#cmp-prompt-dlg [data-pr="close"]').click();
  } finally { integrations.compareBoard = original; }
};

cases['so-sanh-ui'] = async page => {
  // Danh mục: lưới thẳng hàng, bảng chọn màu, menu chuột phải; prompt cập nhật theo từng phím ở ô Thông tin cho AI
  const names = () => page.locator('#cmp-tree .cmp-cat-name').allTextContents();
  // hộp hỏi đóng rồi trang mới vẽ lại: chờ danh sách đổi xong mới so
  const namesWhen = async ok => { for (let i = 0; i < 30; i++) { const list = await names(); if (ok(list)) return list; await page.waitForTimeout(100); } return names(); };
  const menu = label => page.locator('.cmp-menu button',{hasText:label});
  for (const width of [1280,1920,2560]) {
    await page.setViewportSize({width,height:900});
    await page.goto('/so-sanh',{waitUntil:'domcontentloaded'});
    await page.locator('#cmp-tree .cmp-cat').first().waitFor();
    const rows = await page.evaluate(() => [...document.querySelectorAll('#cmp-tree .cmp-cat-head')].map(h => {
      const r = x => Math.round(h.querySelector(x).getBoundingClientRect().left);
      return {h: Math.round(h.getBoundingClientRect().height), grip: r('.cmp-grip'), sw: r('.cmp-sw'), name: r('.cmp-cat-name')};
    }));
    assert.ok(rows.length >= 2 && rows.every(x => x.h === rows[0].h && x.grip === rows[0].grip && x.sw === rows[0].sw && x.name === rows[0].name),'Hàng hạng mục thẳng cột: ' + JSON.stringify(rows));
  }
  // Bảng chọn màu: 18 ô, đúng màu hiện tại được đánh dấu, chọn xong lưu hex
  const head = page.locator('#cmp-tree .cmp-cat-head').first();
  await head.locator('.cmp-sw').click();
  assert.equal(await page.locator('.cmp-swatches button').count(),20,'Bảng màu dịu mắt dùng chung 20 màu');
  await page.locator('.cmp-swatches button[data-c="#4a86b0"]').click();
  assert.equal(await page.locator('.cmp-pop').count(),0,'Chọn xong đóng bảng màu');
  assert.equal(await head.locator('.cmp-sw').evaluate(el => getComputedStyle(el).backgroundColor),'rgb(74, 134, 176)');
  await head.locator('.cmp-sw').click();
  assert.equal(await page.locator('.cmp-swatches .is-cur').getAttribute('data-c'),'#4a86b0','Đánh dấu màu hiện tại');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.cmp-pop').count(),0,'Esc đóng');
  // Nút tự đổi màu theo thứ tự: hạng mục 1 lấy màu đầu bảng
  await head.locator('.cmp-sw').click();
  await page.locator('.cmp-pop [data-auto]').click();
  assert.equal(await head.locator('.cmp-sw').evaluate(el => getComputedStyle(el).backgroundColor),'rgb(200, 90, 90)','Tự đổi màu theo thứ tự');
  await page.waitForFunction(() => fetch('/api/compare').then(r => r.json()).then(d => d.categories[0].color === '#2f7fa8'));
  // Menu chuột phải
  const before = await names();
  await head.click({button:'right'});
  await menu('Thêm hạng mục').waitFor();
  assert.ok(await menu('Lên trên').isDisabled(),'Hạng mục đầu không lên được');
  await page.mouse.click(700,500);
  assert.equal(await page.locator('.cmp-menu').count(),0,'Bấm ra ngoài đóng menu');
  await head.click({button:'right'});
  await menu('Xuống dưới').click();
  assert.deepEqual(await names(),[before[1],before[0],...before.slice(2)]);
  await page.locator('#cmp-tree .cmp-cat-head').nth(1).click({button:'right'});
  await menu('Lên trên').click();
  assert.deepEqual(await names(),before);
  await head.click({button:'right'});
  await menu('Đổi tên').click();
  await page.locator('dialog.gd-ask[open] .gd-ask-input').fill('Hạng mục thử');
  await page.locator('dialog.gd-ask[open] [data-ask="ok"]').click();
  assert.equal((await namesWhen(l => l[0] === 'HẠNG MỤC THỬ'))[0],'HẠNG MỤC THỬ');
  await head.click({button:'right'});
  await menu('Thêm hạng mục').click();
  await page.locator('dialog.gd-ask[open] .gd-ask-input').fill('Mới chèn');
  await page.locator('dialog.gd-ask[open] [data-ask="ok"]').click();
  assert.deepEqual((await namesWhen(l => l[1] === 'MỚI CHÈN')).slice(0,2),['HẠNG MỤC THỬ','MỚI CHÈN'],'Thêm ngay sau hạng mục đã chọn');
  await page.locator('#cmp-tree .cmp-cat-head').nth(1).click({button:'right'});
  await menu('Xoá').click();
  await page.locator('dialog.gd-ask[open] [data-ask="ok"]').click();
  assert.equal((await namesWhen(l => !l.includes('MỚI CHÈN'))).includes('MỚI CHÈN'),false,'Xoá hạng mục trống sau khi xác nhận');
  // Prompt cho AI cập nhật gần như ngay khi gõ
  await page.locator('#cmp-add-board').click();
  await page.locator('#cmp-prompt').click();
  await page.locator('#cmp-prompt-dlg[open]').waitFor();
  await page.locator('#cmp-notes').click();
  await page.keyboard.type('Inox304-abc');
  await page.waitForFunction(() => document.getElementById('cmp-prompt-text').value.includes('Inox304-abc'),null,{timeout:1500});
  await page.keyboard.type('xyz');
  await page.waitForFunction(() => document.getElementById('cmp-prompt-text').value.includes('Inox304-abcxyz'),null,{timeout:1500});
};

cases['24.1'] = async page => {
  await page.goto('/');
  await page.locator('.project-owner-header').first().waitFor();
  await page.locator('#design-note-text').getByText('Tiến độ chưa bao gồm thời gian trao đổi công việc',{exact:true}).waitFor();
  assert.equal(await page.locator('#construction-note-text').textContent(),'Các hạng mục thay đổi khi thi công sẽ làm kéo dài thời gian thi công');
  assert.equal(await page.locator('#msp-title-prefix-input').textContent(),'TIẾN ĐỘ THI CÔNG DỰ KIẾN -');
  await page.locator('#design-title-prefix').fill('LỊCH THIẾT KẾ RIÊNG -');
  await page.locator('#design-title-prefix').press('Tab');
  await page.locator('#design-note-text').fill('Ghi chú thiết kế riêng');
  await page.locator('#design-note-text').press('Tab');
  await page.locator('#btn-view-msproject').click();
  await page.locator('#msp-title-prefix-input').fill('THI CÔNG RIÊNG -');
  await page.locator('#msp-title-prefix-input').press('Tab');
  await page.locator('#construction-note-text').fill('Ghi chú thi công riêng');
  await page.locator('#construction-note-text').press('Tab');
  await page.evaluate(async () => { clearTimeout(_saveTimer); await flushSaveToBackend(); });
  const saved = await page.request.get('/api/schedule').then(r => r.json());
  assert.equal(saved.data.designNote,'Ghi chú thiết kế riêng');
  assert.equal(saved.data.constructionNote,'Ghi chú thi công riêng');
  assert.equal(saved.data.mspCustomTitlePrefix,'THI CÔNG RIÊNG -');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('.project-owner-header').first().waitFor();
  await page.locator('#btn-view-msproject').click();
  assert.equal(await page.locator('#msp-title-prefix-input').textContent(),'THI CÔNG RIÊNG -');
  assert.equal(await page.locator('#construction-note-text').textContent(),'Ghi chú thi công riêng');
  await page.locator('#btn-view-calendar').click();
  assert.equal(await page.locator('#design-title-prefix').textContent(),'LỊCH THIẾT KẾ RIÊNG -');
  assert.equal(await page.locator('#design-note-text').textContent(),'Ghi chú thiết kế riêng');
  await page.locator('#btn-project-settings').click();
  const settings = page.locator('#settings-form');
  assert.equal(await settings.locator('#setting-designNote').inputValue(),'Ghi chú thiết kế riêng');
  await settings.locator('#setting-designNote').fill('Sửa từ cài đặt');
  await settings.getByRole('button',{name:'Lưu cài đặt',exact:true}).click();
  assert.equal(await page.locator('#design-note-text').textContent(),'Sửa từ cài đặt');
  assert.equal(await page.locator('#construction-note-text').textContent(),'Ghi chú thi công riêng');
  await page.evaluate(() => {
    AppState.projectOwners.push({id:'gd24-other',name:'DỰ ÁN KHÁC',mspCustomTitlePrefix:'TIÊU ĐỀ NGƯỜI DÙNG',constructionNote:''});
    AppState.calendars.forEach(cal => { cal.visible = false; });
    AppState.calendars.push({id:'gd24-stage',ownerId:'gd24-other',name:'Giai đoạn khác',visible:true,color:'#a00'});
    AppState.activeCalendarId = 'gd24-stage';
    normalizeAppState(); saveToBackend(); updateUIElements(); renderCalendar();
  });
  assert.equal(await page.locator('#design-note-text').textContent(),'Tiến độ chưa bao gồm thời gian trao đổi công việc');
  await page.locator('#btn-view-msproject').click();
  assert.equal(await page.locator('#msp-title-prefix-input').textContent(),'TIÊU ĐỀ NGƯỜI DÙNG');
  assert.equal(await page.locator('#construction-note-text').textContent(),'');
  await page.evaluate(() => {
    AppState.calendars.forEach(cal => { cal.visible = cal.ownerId === 'p1'; });
    AppState.activeCalendarId = 'c1'; updateUIElements(); renderCalendar();
  });
  await page.locator('#btn-view-msproject').click();
  assert.equal(await page.locator('#msp-title-prefix-input').textContent(),'THI CÔNG RIÊNG -');
  assert.equal(await page.locator('#construction-note-text').textContent(),'Ghi chú thi công riêng');
};

cases['24.1-legacy'] = async page => {
  const current = await page.request.get('/api/schedule').then(r => r.json());
  await page.request.post('/api/schedule',{data:{...current.data,_baseVersion:current.version,mspCustomTitlePrefix:'TIÊU ĐỀ ĐÃ TỰ SỬA',designNote:'',constructionNote:''}});
  await page.goto('/');
  await page.locator('.project-owner-header').first().waitFor();
  assert.equal(await page.locator('#design-note-text').textContent(),'');
  await page.locator('#btn-view-msproject').click();
  assert.equal(await page.locator('#msp-title-prefix-input').textContent(),'TIÊU ĐỀ ĐÃ TỰ SỬA');
  assert.equal(await page.locator('#construction-note-text').textContent(),'');
  await page.locator('#msp-title-prefix-input').fill('TIẾN ĐỘ THIẾT KẾ DỰ KIẾN -');
  await page.evaluate(async () => { clearTimeout(_saveTimer); await flushSaveToBackend(); });
  await page.reload();
  await page.locator('.project-owner-header').first().waitFor();
  await page.locator('#btn-view-msproject').click();
  assert.equal(await page.locator('#msp-title-prefix-input').textContent(),'TIẾN ĐỘ THIẾT KẾ DỰ KIẾN -');
};

cases['24.1-export'] = async page => {
  await page.goto('/');
  await page.locator('.project-owner-header').first().waitFor();
  await page.evaluate(() => {
    setScheduleText('designCustomTitlePrefix','LỊCH THIẾT KẾ XUẤT -');
    setScheduleText('mspCustomTitlePrefix','TIMELINE THI CÔNG XUẤT -');
    setScheduleText('designNote','Ghi chú thiết kế xuất');
    setScheduleText('constructionNote','Ghi chú thi công xuất');
    AppState.tasks = [{id:'gd24-export',calendarId:'c1',title:'Thi công mẫu',startDate:'2026-11-02',endDate:'2026-11-03',color:'#a00'}];
    updateUIElements(); renderCalendar();
    window.gd24Captures = []; window.gd24Exports = 0;
    const capture = window.html2canvas;
    window.html2canvas = async (root,options) => {
      const content = {text:root.textContent,title:root.querySelector('.banner-prefix,#msp-title-prefix-input')?.textContent};
      const canvas = await capture(root,options); content.width = canvas.width; content.height = canvas.height;
      window.gd24Captures.push(content); return canvas;
    };
    window.downloadCanvas = () => { window.gd24Exports++; };
    window.printExportCanvas = () => { window.gd24Exports++; };
  });
  for (const mode of ['download','print']) {
    await page.evaluate(mode => executeExportWeeksSlice(currentRenderedWeeks.slice(0,1),true,1,mode),mode);
    const count = mode === 'download' ? 1 : 2;
    await page.waitForFunction(count => window.gd24Exports === count,count,{timeout:20000});
  }
  await page.locator('#btn-view-msproject').click();
  for (const mode of ['download','print']) {
    await page.evaluate(mode => exportMSProjectSheet(1,mode),mode);
    const count = mode === 'download' ? 3 : 4;
    await page.waitForFunction(count => window.gd24Exports === count,count,{timeout:20000});
  }
  const captures = await page.evaluate(() => window.gd24Captures);
  for (const capture of captures.slice(0,2)) { assert.match(capture.text,/Ghi chú thiết kế xuất/); assert.equal(capture.title.trim(),'LỊCH THIẾT KẾ XUẤT -'); }
  for (const capture of captures.slice(2)) { assert.match(capture.text,/Ghi chú thi công xuất/); assert.equal(capture.title,'TIMELINE THI CÔNG XUẤT -'); }
  assert.ok(captures.every(capture => capture.width > 100 && capture.height > 100));
};

cases['23.6'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  await page.evaluate(async () => {
    const file = 'f'.repeat(64)+'.webp';
    await GDHomeAssets.addItems('cat-6',[{name:'GD23 Gạch',code:'FILTER-236',brand:'GD23',tags:['Bóng'],full:file,thumb:file}]);
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
  });
  const library = page.locator('.asset-library-dialog');
  const sidebar = library.locator('.asset-filter-sidebar');
  await sidebar.getByText('BỘ LỌC',{exact:true}).waitFor();
  const search = sidebar.getByRole('searchbox',{name:'Tìm theo mã…',exact:true});
  await search.fill('FILTER-236');
  await library.locator('.asset-card').getByText('FILTER-236',{exact:true}).waitFor();
  // Hộp thư viện có thể vẽ lại khi dữ liệu vừa lưu xong: mở nhóm và đo trong cùng một bước, trên phần tử đang hiển thị
  const placement = await (await page.waitForFunction(() => {
    const label = document.querySelector('.asset-library-dialog .asset-filter-sidebar input[data-facet=brand][data-value=GD23]')?.closest('label');
    if (!label) return null;
    label.closest('details').open = true;
    const input = label.querySelector('input').getBoundingClientRect(), text = label.querySelector('span').getBoundingClientRect();
    return input.width ? {input:input.x,text:text.x,background:getComputedStyle(label.closest('.asset-filter-sidebar')).backgroundColor} : null;
  })).jsonValue();
  assert.ok(placement.input > placement.text);
  assert.notEqual(placement.background,'rgb(0, 0, 0)');
  if (process.env.GD23_SCREENSHOTS) await page.screenshot({path:path.join(process.env.GD23_SCREENSHOTS,'gd23-filter.png')});
  await library.locator('.close-dialog').click();
  await page.evaluate(() => GDHomeAssets.pickLibrary(document.querySelector('[data-row=g1-r1] [data-slot="0"]'),{groupName:'Gạch ốp lát'}));
  const picker = page.locator('.asset-popover');
  await picker.getByText('BỘ LỌC',{exact:true}).waitFor();
  await picker.getByRole('searchbox',{name:'Tìm theo mã…',exact:true}).fill('FILTER-236');
  await picker.locator('.asset-card').getByText(/FILTER-236/).waitFor();
};

cases['library-tools'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  await page.evaluate(async () => {
    const file='e'.repeat(64)+'.webp';
    for (let offset=0;offset<120;offset+=40) await GDHomeAssets.addItems('cat-6',Array.from({length:40},(_,index) => ({code:'MOVE-'+(offset+index),name:'Mẫu chuyển '+(offset+index),full:file,thumb:file,tags:['Tag chuyển'],suppliers:['Kho mẫu'],price:1000000})));
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
  });
  const library=page.locator('.asset-library-dialog');
  const supplier=library.locator('[data-filter-group=suppliers] label').filter({hasText:'Kho mẫu'});
  await supplier.waitFor();
  await supplier.click({button:'right'});
  await library.locator('.asset-library-context').getByRole('button',{name:'Sửa giá trị',exact:true}).click();
  const editor=page.locator('.asset-attribute-editor');
  await editor.getByLabel('Tất cả hạng mục',{exact:true}).uncheck();
  await editor.getByLabel('PHỤ KIỆN BẾP',{exact:true}).check();
  await editor.getByRole('button',{name:'Lưu giá trị',exact:true}).click();
  await editor.waitFor({state:'detached'});
  let data=await page.request.get('/api/library').then(r=>r.json());
  assert.deepEqual(data.attributes.suppliers.find(row=>row.name==='Kho mẫu').categoryIds,['kitchen-accessories']);
  const tag=library.locator('[data-filter-group=tags] label').filter({hasText:'Tag chuyển'});
  await tag.waitFor();
  await tag.click({button:'right'});
  await library.locator('.asset-library-context').getByRole('button',{name:'Chuyển sang hạng mục…',exact:true}).click();
  await editor.getByLabel('Hạng mục đích',{exact:true}).selectOption('cat-5');
  await editor.getByRole('button',{name:'Chuyển 120 mẫu',exact:true}).click();
  await editor.waitFor({state:'detached'});
  data=await page.request.get('/api/library').then(r=>r.json());
  assert.equal(data.items.filter(item=>item.code?.startsWith('MOVE-')&&item.categoryId==='cat-5').length,120);
  assert.equal(new Set(data.items.filter(item=>item.code?.startsWith('MOVE-')).map(item=>item.full)).size,1);
  await library.locator('[data-bulk=undo]').click();
  await library.locator('.asset-card').first().waitFor();
  const search=library.locator('.asset-library-head input[type=search]');
  await search.fill('MOVE-119');
  await page.waitForFunction(()=>document.querySelectorAll('.asset-library-dialog .asset-card').length===1);
  await library.locator('.asset-card figcaption').first().click({button:'right'});
  await library.locator('.asset-library-context').getByRole('button',{name:'Chuyển các mẫu đang lọc sang hạng mục…',exact:true}).click();
  await editor.getByLabel('Hạng mục đích',{exact:true}).selectOption('cat-4');
  await editor.getByRole('button',{name:'Chuyển 1 mẫu',exact:true}).click();
  await editor.waitFor({state:'detached'});
  data=await page.request.get('/api/library').then(r=>r.json());
  assert.equal(data.items.filter(item=>item.code?.startsWith('MOVE-')&&item.categoryId==='cat-4').length,1);
  await library.locator('[data-bulk=undo]').click();
  await search.fill('');
  await library.locator('.asset-card').getByText('MOVE-0',{exact:true}).waitFor();
  await library.locator('.asset-card figcaption').first().dblclick();
  await editor.getByLabel('Chiết khấu (%)',{exact:true}).fill('20');
  assert.equal(await editor.getByLabel('Giá vào (₫) · nội bộ',{exact:true}).inputValue(),'800000');
  await editor.getByRole('button',{name:'Lưu mẫu',exact:true}).click();
  await editor.waitFor({state:'detached'});
  data=await page.request.get('/api/library').then(r=>r.json());
  const priced=data.items.find(item=>item.discountPercent===20);
  assert.equal(priced.purchasePrice,800000);
  await library.getByLabel('Hiện giá',{exact:true}).check();
  const cost=library.locator('[data-asset-id="'+priced.id+'"] .asset-card-purchase-price');
  await cost.waitFor();
  await page.emulateMedia({media:'print'});
  assert.equal(await cost.isVisible(),false);
  await page.emulateMedia({media:'screen'});
  await page.reload();
  const reloaded=await page.request.get('/api/library').then(r=>r.json());
  assert.equal(reloaded.items.find(item=>item.id===priced.id).purchasePrice,800000);
  await openMaterials(page);
  const publication=await page.evaluate(async id=>{
    const item=(await GDHomeAssets.loadLibrary(true)).items.find(item=>item.id===id);
    applyLibraryMaterial(sheet.groups[0].rows[0],0,item);
    await flushSave();
    const result=await post(releasePath(),{_version:materials._version,action:'publish'});
    return {path:result.path,text:materialPaperForExport(sheet).textContent};
  },priced.id);
  assert.doesNotMatch(publication.text,/800000|800\.000|Giá vào|Chiết khấu/);
  const publicData=await page.request.get('/api/review/'+publication.path.split('/').at(-1)).then(r=>r.json());
  assert.doesNotMatch(JSON.stringify(publicData),/purchasePrice|discountPercent/);

};

cases['logo-tools'] = async page => {
  await openMaterials(page);
  const {PNG}=require('pngjs'), png=new PNG({width:100,height:100}); png.data.fill(255);
  for(let y=25;y<75;y++)for(let x=25;x<75;x++)png.data.set([0,0,0,255],(y*100+x)*4);
  const logo=await page.evaluate(async base64=>GDHomeAssets.storeAsset(new Blob([Uint8Array.from(atob(base64),char=>char.charCodeAt(0))],{type:'image/png'})),PNG.sync.write(png).toString('base64'));
  const added=await page.request.post('/api/library/brands',{data:{name:'Logo tách nền',logo}}).then(r=>r.json());
  const brand=added.brands.find(brand=>brand.name==='Logo tách nền');
  await page.evaluate(async()=>{await GDHomeAssets.loadLibrary(true);GDHomeAssets.openLibrary({categoryId:'cat-6'});});
  const library=page.locator('.asset-library-dialog');
  await library.getByRole('tab',{name:'Thương hiệu',exact:true}).click();
  await library.locator('[data-brand-id="'+brand.id+'"]').getByRole('button',{name:'Tách nền / tăng nét',exact:true}).click();
  const modal=page.locator('dialog').filter({has:page.getByRole('heading',{name:'Tách nền / tăng nét · Logo tách nền',exact:true})});
  await modal.locator('canvas').waitFor();
  const alpha=await modal.locator('canvas').evaluate(canvas=>[canvas.getContext('2d').getImageData(0,0,1,1).data[3],canvas.getContext('2d').getImageData(50,50,1,1).data[3]]);
  assert.deepEqual(alpha,[0,255]);
  const cropLogo = async () => {
    await modal.getByRole('button',{name:'Crop logo',exact:true}).click();
    const crop = page.locator('.wood-crop-dialog'), frame = crop.locator('.wood-crop-frame');
    const box = await frame.boundingBox();
    await page.mouse.move(box.x+box.width,box.y+box.height);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width*.8,box.y+box.height*.8,{steps:5});
    await page.mouse.up();
    await crop.getByRole('button',{name:'Áp dụng khung cắt',exact:true}).click();
  };
  await cropLogo();
  const cropped = await modal.locator('canvas').evaluate(canvas=>[canvas.width,canvas.height]);
  assert.ok(cropped.every(size=>size>=78 && size<=82),JSON.stringify(cropped));
  await modal.getByRole('button',{name:'Khôi phục khung gốc',exact:true}).click();
  assert.deepEqual(await modal.locator('canvas').evaluate(canvas=>[canvas.width,canvas.height]),[100,100]);
  await cropLogo();
  await modal.getByRole('button',{name:'Lưu logo đã xử lý',exact:true}).click();
  await modal.waitFor({state:'detached'});
  const result=await page.request.get('/api/library').then(r=>r.json());
  assert.notEqual(result.brands.find(item=>item.id===brand.id).logo,logo);
  await library.locator('[data-brand-id="'+brand.id+'"]').getByRole('button',{name:'Tách nền / tăng nét',exact:true}).click();
  await modal.locator('canvas').waitFor();
  assert.deepEqual(await modal.locator('canvas').evaluate(canvas=>[canvas.width,canvas.height]),cropped);
  assert.equal(await modal.getByLabel('Tách nền theo màu',{exact:true}).isChecked(),false);
  assert.equal(await modal.locator('canvas').evaluate(canvas=>canvas.getContext('2d').getImageData(50,50,1,1).data[3]),255);

};

cases['brand-paste-tools'] = async page => {
  const created = await page.request.post('/api/library/brands',{data:{name:'Hãng dán từ Tools',note:'Giữ ghi chú'}}).then(r => r.json());
  const brand = created.brands.find(brand => brand.name === 'Hãng dán từ Tools');
  await page.goto('/du-lieu');   // Dữ liệu dùng chung là trang riêng (bỏ nút Mở dữ liệu ở /tools)
  const library = page.locator('.asset-library-dialog');
  await library.waitFor();
  await library.getByRole('tab',{name:'Thương hiệu',exact:true}).click();
  const card = library.locator('[data-brand-id="'+brand.id+'"]');
  await card.getByRole('button',{name:'Dán logo',exact:true}).click();
  const modal = page.locator('dialog').filter({has:page.getByRole('heading',{name:'Dán logo · Hãng dán từ Tools',exact:true})});
  await modal.getByRole('region',{name:'Vùng dán logo'}).focus();
  assert.equal(await pasteFixture(page,'items'),true);
  await modal.waitFor({state:'detached'});
  const data = await page.request.get('/api/library').then(r => r.json());
  assert.match(data.brands.find(item => item.id === brand.id).logo,/^[a-f0-9]{64}\.png$/);
  assert.equal(data.brands.find(item => item.id === brand.id).note,'Giữ ghi chú');
  await card.locator('img').evaluate(image=>image.decode());
  const logo = data.brands.find(item => item.id === brand.id).logo;
  await page.evaluate(async ({logo,name}) => {
    await GDHomeAssets.addItems('cat-6',[{kind:'image',name:'Mẫu có logo',brand:name,full:logo,thumb:logo}]);
  },{logo,name:brand.name});
  await library.getByRole('tab',{name:'Mẫu vật liệu',exact:true}).click();
  await library.locator('[data-cat="cat-6"] input').check();
  const image = library.locator('.asset-brand-logo').first();
  await image.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('.asset-brand-logo')?.naturalWidth>0);
  await page.route('**/api/catalogue/logo-search',route=>route.fulfill({json:{items:[{url:'https://logo.example.test/brand.png',title:'Logo đề xuất'}]}}));
  await page.route('**/api/catalogue/logo-image',route=>route.fulfill({body:webPhoto('suggested-logo',100,100),contentType:'image/png'}));
  await page.route('**/api/google/search?*',route=>route.fulfill({json:{configured:false,items:[]}}));
  await library.getByRole('tab',{name:'Thương hiệu',exact:true}).click();
  await card.getByRole('button',{name:'Tìm logo',exact:true}).click();
  const search = page.locator('dialog').filter({has:page.getByRole('heading',{name:'Tìm logo · '+brand.name,exact:true})});
  await search.getByRole('button',{name:'Logo đề xuất',exact:true}).locator('img').evaluate(image=>image.decode());
  await search.getByRole('button',{name:'Logo đề xuất',exact:true}).click();
  await search.waitFor({state:'detached'});
};

cases['brand-paste'] = async page => {
  await openMaterials(page);
  const first = await page.request.post('/api/library/brands',{data:{name:'Hãng dán logo'}}).then(r => r.json());
  const brand = first.brands.find(brand => brand.name === 'Hãng dán logo');
  await page.request.post('/api/library/brands',{data:{name:'Hãng khác'}});
  const before = await page.request.get('/api/library').then(r => r.json());
  await page.evaluate(async () => { await GDHomeAssets.loadLibrary(true); GDHomeAssets.openLibrary({categoryId:'cat-6'}); });
  const library = page.locator('.asset-library-dialog');
  await library.getByRole('tab',{name:'Thương hiệu',exact:true}).click();
  const card = library.locator('[data-brand-id="'+brand.id+'"]');
  await card.getByRole('button',{name:'Dán logo',exact:true}).click();
  const modal = page.locator('dialog').filter({has:page.getByRole('heading',{name:'Dán logo · Hãng dán logo',exact:true})});
  await modal.getByRole('region',{name:'Vùng dán logo'}).focus();
  assert.equal(await pasteFixture(page,'text'),false);
  assert.equal(await pasteFixture(page,'items'),true);
  await modal.waitFor({state:'detached'});
  let data = await page.request.get('/api/library').then(r => r.json());
  const firstLogo = data.brands.find(item => item.id === brand.id).logo;
  assert.match(firstLogo,/^[a-f0-9]{64}\.png$/);
  assert.equal(data.items.length,before.items.length);
  assert.equal(data.brands.find(item => item.name === 'Hãng khác').logo,'');
  // A native clipboard read exercises the explicit paste button as well as browser permissions.
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await page.evaluate(async base64 => {
    const blob = new Blob([Uint8Array.from(atob(base64),char => char.charCodeAt(0))],{type:'image/png'});
    await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
  },webPhoto('native-brand-logo',180,90).toString('base64'));
  await card.getByRole('button',{name:'Dán logo',exact:true}).click();
  await modal.getByRole('button',{name:'Dán ảnh từ clipboard',exact:true}).click();
  await modal.waitFor({state:'detached'});
  data = await page.request.get('/api/library').then(r => r.json());
  const nativeLogo = data.brands.find(item => item.id === brand.id).logo;
  assert.notEqual(nativeLogo,firstLogo);
  const pixels = await page.evaluate(async logo => {
    const blob = await fetch('/api/materials/assets/'+logo).then(r => r.blob());
    const bitmap = await createImageBitmap(blob), canvas = document.createElement('canvas');
    canvas.width = bitmap.width; canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d'); ctx.drawImage(bitmap,0,0);
    return {width:bitmap.width,height:bitmap.height,alpha:ctx.getImageData(0,0,1,1).data[3]};
  },nativeLogo);
  assert.deepEqual(pixels,{width:512,height:512,alpha:0});
  await card.getByRole('button',{name:'Dán logo',exact:true}).click();
  await page.evaluate(() => Object.defineProperty(navigator.clipboard,'read',{configurable:true,value:async () => { throw new DOMException('Denied','NotAllowedError'); }}));
  await modal.getByRole('button',{name:'Dán ảnh từ clipboard',exact:true}).click();
  await modal.getByRole('status').getByText(/Ctrl\+V/).waitFor();
  assert.equal((await page.request.get('/api/library').then(r => r.json())).brands.find(item => item.id === brand.id).logo,nativeLogo);
  await modal.getByRole('button',{name:'Đóng',exact:true}).click();
  await card.focus();
  const filePaste = await card.evaluate((card,base64) => {
    const file = new File([Uint8Array.from(atob(base64),char => char.charCodeAt(0))],'logo.png',{type:'image/png'});
    const event = new ClipboardEvent('paste',{bubbles:true,cancelable:true});
    Object.defineProperty(event,'clipboardData',{value:{files:[file],items:[]}});
    return !card.dispatchEvent(event);
  },imageFixture);
  assert.equal(filePaste,true);
  await page.waitForFunction(async ({id,logo}) => (await fetch('/api/library').then(r => r.json())).brands.find(item => item.id === id)?.logo === logo,{id:brand.id,logo:firstLogo});
  await library.locator('.close-dialog').click();
  await page.reload();
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await library.getByRole('tab',{name:'Thương hiệu',exact:true}).click();
  await card.locator('img').waitFor();
  assert.equal(await card.locator('img').getAttribute('data-lib-asset'),firstLogo);
};

cases['23.5'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/'+'d'.repeat(64)+'.webp',route => route.fulfill({status:404}));
  let searches = 0;
  await page.route('**/api/catalogue/logo-search',route => {
    searches++;
    return route.fulfill({json:{items:[{url:'https://brand.test/logo.png',title:'Logo hãng'}]}});
  });
  await page.route('**/api/catalogue/logo-image',route => route.fulfill({contentType:'image/png',body:webPhoto('brand',180,90)}));
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  let library = page.locator('.asset-library-dialog');
  await library.getByRole('tab',{name:'Thương hiệu',exact:true}).click();
  await library.getByRole('button',{name:'Thêm thương hiệu',exact:true}).click();
  const editor = page.locator('dialog').filter({has:page.getByRole('heading',{name:'Thêm thương hiệu',exact:true})});
  await editor.getByLabel('Tên',{exact:true}).fill('GD23 Brand');
  await editor.getByLabel('Website',{exact:true}).fill('https://brand.test');
  await editor.getByRole('button',{name:'Lưu',exact:true}).click();
  const logos = page.locator('dialog').filter({has:page.getByRole('heading',{name:'Tìm logo · GD23 Brand',exact:true})});
  await logos.locator('.brand-logo-candidates img').waitFor();
  await logos.locator('.brand-logo-candidates button').click();
  await logos.waitFor({state:'detached'});
  if (process.env.GD23_SCREENSHOTS) await page.screenshot({path:path.join(process.env.GD23_SCREENSHOTS,'gd23-brands.png')});
  assert.equal(searches,1);
  let data = await page.request.get('/api/library').then(r => r.json());
  const brand = data.brands.find(brand => brand.name === 'GD23 Brand');
  assert.ok(brand.logo.endsWith('.png'));
  const dimensions = await page.evaluate(async logo => {
    const blob = await fetch('/api/materials/assets/'+logo).then(r => r.blob());
    const image = await createImageBitmap(blob); return [image.width,image.height];
  },brand.logo);
  assert.deepEqual(dimensions,[512,512]);
  await library.locator('.close-dialog').click();
  await page.evaluate(async () => {
    const file = 'd'.repeat(64)+'.webp';
    const result = await GDHomeAssets.addItems('cat-6',[{code:'BRAND-1',name:'Mẫu hãng',brand:'GD23 Brand',full:file,thumb:file}]);
    applyLibraryMaterial(sheet.groups[0].rows[0],0,result.added[0]);
    await flushSave();
  });
  assert.equal(await page.locator('[data-row=g1-r1] [data-slot="0"] .material-brand-logo').count(),1);
  const published = await page.evaluate(async () => {
    const result = await post(releasePath(),{_version:materials._version,action:'publish',showBrandLogos:true});
    return result.path;
  });
  const review = await page.request.get('/api/review/'+published.split('/').at(-1)).then(r => r.json());
  assert.equal(review.sheet.groups[0].rows[0].options[0].brandLogo,brand.logo);
  const response = await page.request.get('/api/review/'+published.split('/').at(-1)+'/assets/'+brand.logo);
  assert.equal(response.status(),200);
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await library.getByRole('tab',{name:'Thương hiệu',exact:true}).click();
  await library.locator('[data-brand-id="'+brand.id+'"]').getByRole('button',{name:'Sửa',exact:true}).click();
  const rename = page.locator('dialog').filter({has:page.getByRole('heading',{name:'Sửa thương hiệu',exact:true})});
  await rename.getByLabel('Tên',{exact:true}).fill('GD23 Brand mới');
  await rename.getByRole('button',{name:'Lưu',exact:true}).click();
  await rename.waitFor({state:'detached'});
  data = await page.request.get('/api/library').then(r => r.json());
  assert.equal(data.items.find(item => item.code === 'BRAND-1').brand,'GD23 Brand mới');
  assert.ok(data.brands.find(item => item.id === brand.id).aliases.includes('GD23 Brand'));
};

cases['23.4-ocr'] = async page => {
  await openMaterials(page);
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 2400; canvas.height = 1600;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,2400,1600);
    ctx.fillStyle = '#aaa'; ctx.fillRect(100,150,900,900);
    ctx.fillStyle = '#111'; ctx.font = '40px monospace';
    const lines = ['GARIS X SERIES','Gia bat nang ha dien ML06H','Inox 304 Bao hanh 5 nam',
      'ML06.75HC R750*S372*C700 750 Bo 56.490.000',
      'ML06.80HK R800*S372*C700 800 Bo 56.990.000'];
    lines.forEach((text,index) => ctx.fillText(text,100,1150+index*85));
    window.jsQR = () => null;
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const {PDFDocument,StandardFonts} = require('pdf-lib');
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica);
  const image = await pdf.embedPng(Buffer.from(png,'base64')), sheet = pdf.addPage([1200,800]);
  sheet.drawImage(image,{x:0,y:0,width:1200,height:800});
  sheet.drawText('*//3 !@#$%^',{x:700,y:20,font,size:8,opacity:0});
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'kitchen-accessories'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=layout]').selectOption('garis');
  await modal.locator('[name=pdf]').setInputFiles({name:'Garis-real-OCR.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await modal.getByRole('button',{name:'Chạy thử 10 mẫu',exact:true}).click();
  await modal.locator('.catalogue-product-line').waitFor({timeout:120000});
  const codes = await modal.locator('[data-wood-code-input]').evaluateAll(nodes => nodes.map(node => node.value));
  assert.deepEqual(codes,['ML06.75HC','ML06.80HK']);
  assert.equal(Number((await modal.locator('[data-line-field=price]').first().inputValue()).replace(/[.,]/g,'')),56490000);
  assert.equal(await modal.locator('.needs-review').count(),2);
  assert.ok(await modal.locator('[data-save-wood]').isDisabled());
};

cases['23.4'] = async page => {
  const {PDFDocument,StandardFonts} = require('pdf-lib');
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica);
  const image = await pdf.embedPng(webPhoto('garis',400,400));
  const sheet = pdf.addPage([1000,700]);
  sheet.drawImage(image,{x:30,y:170,width:420,height:500});
  sheet.drawText('*//3 !@#$%^',{x:500,y:150,font,size:14});
  const buffer = Buffer.from(await pdf.save());
  await openMaterials(page);
  await page.evaluate(() => {
    window.garisOcrCalls = 0;
    const lines = ['X SERIES','Gia bat nang ha dien co say ML06H','Inox 304','Bao hanh 5 nam',
      'ML06.75HC R750*S372*C700 750 (750-753)*350*700 Bo 56.490.000 kem tu',
      'ML06.80HK R800*S372*C700 800 (800-803)*350*700 Bo 56.990.000 khong tu'];
    window.Tesseract = {createWorker:async languages => {
      if (languages.join('+') !== 'vie+eng') throw new Error('Sai ngôn ngữ OCR');
      return {recognize:async () => { window.garisOcrCalls++; return {data:{text:lines.join('\n'),lines:lines.map((text,index) => ({text,bbox:{x0:500,y0:300+index*30,x1:950,y1:320+index*30}}))}}; },terminate:async () => {}};
    }};
    window.jsQR = () => ({data:'https://garis.vn/video/ML06H'});
    GDHomeAssets.openLibrary({categoryId:'kitchen-accessories'});
  });
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=layout]').selectOption('garis');
  await modal.locator('[name=pdf]').setInputFiles({name:'Garis-encoded.pdf',mimeType:'application/pdf',buffer});
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await modal.locator('.catalogue-product-line').waitFor({timeout:20000});
  assert.equal(await modal.locator('.wood-catalogue-card').count(),2);
  assert.equal(await page.evaluate(() => window.garisOcrCalls),1);
  if (process.env.GD23_SCREENSHOTS) {
    await modal.locator('.catalogue-product-line').scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(process.env.GD23_SCREENSHOTS,'gd23-variants.png')});
  }
  const lineId = await modal.getByLabel('Chuyển dòng sản phẩm').first().inputValue();
  const firstVariant = modal.locator('.wood-catalogue-card').first();
  await firstVariant.getByLabel('Chuyển dòng sản phẩm').selectOption('__split');
  assert.equal(await modal.locator('.catalogue-product-line').count(),2);
  await firstVariant.getByLabel('Chuyển dòng sản phẩm').selectOption(lineId);
  assert.equal(await modal.locator('.catalogue-product-line').count(),1);
  for (const input of await modal.locator('[data-wood-include]').all()) await input.check();
  await modal.locator('[data-save-wood]').click();
  await modal.locator('button[type=submit]').first().and(modal.locator(':enabled')).waitFor({timeout:20000});
  await modal.getByText(/Đã lưu 2 mã/).waitFor({timeout:20000});
  const library = await page.request.get('/api/library').then(r => r.json());
  const items = library.items.filter(item => item.brand === 'Garis');
  assert.equal(items.length,2);
  assert.equal(items[0].lineId,items[1].lineId);
  assert.equal(items[0].full,items[1].full);
  assert.ok(items.every(item => item.series === 'X' && item.video === 'https://garis.vn/video/ML06H'));
  assert.equal(items.find(item => item.code === 'ML06.75HC').kemTu,'có');
  assert.equal(items.find(item => item.code === 'ML06.75HC').price,56490000);
};

cases['23.3'] = async page => {
  await openMaterials(page);
  let writes = 0, pages = 0;
  page.on('request',request => { if (request.method() === 'POST' && request.url().includes('/api/library')) writes++; });
  await page.route('**/api/catalogue/web',route => {
    pages++;
    return route.fulfill({json:{items:Array.from({length:12},(_,i) => ({code:'TRIAL-'+i,name:'Mẫu thử '+i,image:'https://catalogue.test/'+i+'.png'}))}});
  });
  await page.route('**/api/catalogue/image',route => route.fulfill({body:webPhoto(route.request().postDataJSON().url),contentType:'image/png'}));
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=urls]').fill('https://catalogue.test/products');
  await modal.locator('[name=brand]').fill('Hãng chạy thử');
  await modal.getByRole('button',{name:'Chạy thử 10 mẫu',exact:true}).click();
  await modal.getByText(/Chạy thử · chưa lưu/).waitFor({timeout:15000});
  assert.equal(await modal.locator('.wood-catalogue-card').count(),10);
  assert.equal(writes,0);
  assert.equal(pages,1);
  assert.ok(await modal.locator('[data-save-wood]').isDisabled());
  await modal.getByRole('button',{name:'Nhập toàn bộ với cài đặt này',exact:true}).click();
  await modal.getByText(/Đã lưu 12 mã/).waitFor({timeout:20000});
  const data = await page.request.get('/api/library').then(r => r.json());
  const imported = data.items.filter(item => item.code?.startsWith('TRIAL-'));
  assert.equal(imported.length,12);
  assert.ok(imported.every(item => item.brand === 'Hãng chạy thử' && item.categoryId === 'cat-6'));
};

cases['23.2'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  await page.evaluate(async () => {
    const file = 'c'.repeat(64)+'.webp';
    await GDHomeAssets.addItems('kitchen-accessories',[75,80,90,91].map((width,i) => ({
      code:'ML06.'+width+(i%2 ? 'HK' : 'HC'),name:'Giá bát',full:file,thumb:file,lineId:'garis-ML06H',lineName:'ML06H',
      spec:'R'+width+'0*S372*C700',price:56000000+i*1000000,size:width+'0x372',brand:'Garis'
    })));
    GDHomeAssets.pickLibrary(document.querySelector('[data-row=g1-r1] [data-slot="0"]'),{
      groupName:'PHỤ KIỆN BẾP',onPick:item => libraryPicked(sheet.groups[0].rows[0],'0',item)
    });
  });
  const picker = page.locator('.asset-popover');
  await picker.getByRole('button',{name:'4 mã',exact:true}).click();
  const variants = page.locator('.asset-variant-dialog');
  assert.equal(await variants.locator('tbody tr').count(),4);
  await variants.locator('tbody tr').filter({hasText:'ML06.80HK'}).getByRole('button',{name:'Chọn mã',exact:true}).click();
  assert.equal(await page.evaluate(() => sheet.groups[0].rows[0].options[0].code),'ML06.80HK');
  assert.deepEqual(await page.evaluate(() => { const pa = sheet.groups[0].rows[0].options[0]; return [pa.finish,pa.size,pa.price]; }),['R800*S372*C700','800x372','57000000']);
  const library = await page.request.get('/api/library').then(r => r.json());
  const items = library.items.filter(item => item.lineId === 'garis-ML06H');
  assert.equal(items.length,4);
  assert.equal(new Set(items.map(item => item.full)).size,1);
  const previousId = items.find(item => item.code === 'ML06.75HC').id;
  await page.evaluate(async () => {
    const item = (await GDHomeAssets.loadLibrary()).items.find(item => item.code === 'ML06.75HC');
    await GDHomeAssets.addItems('kitchen-accessories',[{...item,price:57000000,spec:'R750*S400*C700'}]);
  });
  const updated = (await page.request.get('/api/library').then(r => r.json())).items.filter(item => item.code === 'ML06.75HC');
  assert.equal(updated.length,1); assert.equal(updated[0].id,previousId); assert.equal(updated[0].price,57000000); assert.equal(updated[0].spec,'R750*S400*C700');
  await page.reload();
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'kitchen-accessories'}));
  await page.locator('.asset-library-dialog').getByRole('button',{name:'4 mã',exact:true}).waitFor();
};

cases['23.7'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({contentType:'image/png',body:webPhoto('oak')}));
  await page.route('**/api/ai/material-match',route => route.fulfill({json:{configured:false}}));
  await page.evaluate(async () => {
    const file = 'b'.repeat(64)+'.webp';
    await GDHomeAssets.addItems('cat-6',Array.from({length:6},(_,i) => ({name:'GD23 Mẫu '+i,code:'GD23-'+i,full:file,thumb:file,tone:'Sáng'})));
    modify(() => { sheet.groups[0].name = 'Gạch ốp lát'; sheet.groups[0].rows[0].render = [{full:file,thumb:file}]; });
  });
  const row = page.locator('[data-row=g1-r1]');
  await row.locator('[data-material-match=row]').click();
  await page.getByRole('button',{name:'Tìm 3–6 mẫu',exact:true}).click();
  await page.locator('#material-match-job [data-ai-action],#material-match-job button').first().waitFor();
  await page.getByRole('button',{name:'Duyệt đề xuất',exact:true}).click();
  const review = page.locator('dialog').filter({hasText:'Đề xuất mẫu vật liệu'});
  await review.locator('[data-match-item]').first().click();
  const assigned = await page.evaluate(() => sheet.groups[0].rows[0].options[0].libraryItemId);
  assert.ok(assigned);
  assert.ok(await review.locator('.material-match-grid article').count() >= 3);
  await review.getByRole('button',{name:'Đóng',exact:true}).click();
  let calls = 0;
  await page.route('**/api/ai/material-match',route => {
    calls++;
    return route.fulfill(calls === 1 ? {status:429,json:{message:'Hết hạn mức'}} : {json:{configured:false}});
  });
  await page.evaluate(() => runMaterialMatches([sheet.groups[0].rows[0]]));
  assert.equal(await page.evaluate(() => materialMatchJob().pending.length),1);
  await page.getByRole('button',{name:'Tiếp tục',exact:true}).click();
  await page.waitForFunction(() => materialMatchJob().pending.length === 0);
  assert.equal(calls,2);
};

cases['23.1'] = async page => {
  await page.setViewportSize({width:690,height:560});
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  await page.evaluate(async () => {
    await GDHomeAssets.addItems('cat-6',Array.from({length:48},(_,i) => {
      const file = i.toString(16).padStart(64,'0') + '.webp';
      return {name:'GD23 ' + i,full:file,thumb:file,brand:'GD23',size:'600x600',tags:['GD23']};
    }));
  });
  const anchor = page.locator('[data-row=g2-r15] .image-cell[data-slot="0"]').first();
  await anchor.scrollIntoViewIfNeeded();
  // Exercise document scrolling even when the shell contains the sheet in a scroll panel.
  await page.evaluate(() => { document.body.style.minHeight = '180vh'; window.scrollTo(0,80); });
  const before = await anchor.evaluate(element => {
    GDHomeAssets.pickLibrary(element,{groupName:'Gạch ốp lát'});
    return {y:scrollY,top:element.getBoundingClientRect().top};
  });
  assert.ok(before.y > 0);
  const picker = page.locator('.asset-popover');
  const brand = picker.locator('input[data-facet=brand][data-value=GD23]');
  await brand.waitFor({state:'attached'});
  const body = picker.locator('.asset-body');
  await body.evaluate(element => { element.scrollTop = 100; });
  const gridScroll = await body.evaluate(element => element.scrollTop);
  assert.ok(gridScroll > 0);
  for (const checked of [true,false,true]) {
    const control = checked ? brand : picker.locator('[data-remove-facet=brand][data-value=GD23]');
    await control.evaluate(element => element.click());
    await page.waitForFunction(checked =>
      document.querySelector('.asset-popover input[data-facet=brand][data-value=GD23]')?.checked === checked &&
      Boolean(document.querySelector('.asset-popover [data-remove-facet=brand][data-value=GD23]')) === checked,checked);
    const after = await anchor.evaluate(element => ({y:scrollY,top:element.getBoundingClientRect().top}));
    assert.ok(Math.abs(after.y-before.y) <= 2);
    assert.ok(Math.abs(after.top-before.top) <= 2);
    assert.equal(await body.evaluate(element => element.scrollTop),gridScroll);
  }
};

cases['8.1'] = async page => {
  await openMaterials(page);
  const row = page.locator('[data-row="g8-r1"]');
  const button = row.locator('[data-action="del-row"]');
  await button.scrollIntoViewIfNeeded();
  await button.focus();
  const before = await viewPosition(page);
  assert.ok(before.top > 0 && before.left > 0,'test must start below and to the right of the first row');
  await autoAccept(page);
  await button.click();
  await row.waitFor({state:'detached'});
  await page.waitForFunction(() => document.activeElement?.closest('[data-row]')?.dataset.row === 'g8-r2');
  const after = await viewPosition(page);
  assert.ok(Math.abs(after.top-before.top) <= 75,JSON.stringify({ before,after }));
  assert.equal(after.left,before.left);
  assert.equal(after.page,before.page);

  await page.setViewportSize({width:690,height:560});
  const next = page.locator('[data-row="g8-r2"] [data-action="del-row"]');
  await next.scrollIntoViewIfNeeded();
  const mobileBefore = await viewPosition(page);
  assert.ok(mobileBefore.page > 0,'test phải có cuộn cả trang');
  await autoAccept(page);
  await next.click();
  await page.waitForFunction(() => document.activeElement?.closest('[data-row]')?.dataset.row === 'g8-r3');
  const mobileAfter = await viewPosition(page);
  assert.equal(mobileAfter.page,mobileBefore.page);
  assert.equal(mobileAfter.left,mobileBefore.left);
  assert.ok(Math.abs(mobileAfter.top-mobileBefore.top) <= 75);
};

cases['8.2'] = async page => {
  await page.goto('/');
  const owner = page.locator('.sidebar-compact .project-owner-header').first();
  const stage = page.locator('.sidebar-compact .calendar-list-item:not(.active-selected)').first();
  await owner.waitFor();
  for (const [item,title] of [[owner,'.project-owner-title'],[stage,'.cal-item-left']]) {
    await page.locator('.app-logo').hover();
    const bounds = () => item.evaluate((el,label) => {
      const box = node => {
        const rect = node.getBoundingClientRect();
        return [rect.x,rect.y,rect.width,rect.height];
      };
      return [box(el),box(el.querySelector(label)),box(el.closest('.app-sidebar'))];
    },title);
    const before = await bounds();
    await item.hover();
    assert.deepEqual(await bounds(),before,'Hover phải giữ vị trí và độ rộng');
  }
};

cases['8.3'] = async page => {
  await page.goto('/');
  const metrics = await page.evaluate(() => ({
    height:document.querySelector('.app-header').getBoundingClientRect().height,
    sidebar:document.querySelector('.app-sidebar').getBoundingClientRect().width,
    primary:getComputedStyle(document.querySelector('#btn-add-task')).backgroundColor,
    copy:getComputedStyle(document.querySelector('#btn-quick-copy-clipboard')).backgroundColor
  }));
  await openMaterials(page);
  const header = page.locator('header.app-header');
  assert.equal(await header.count(),1,'Chốt mã phải dùng header chung');
  const order = await header.locator('[data-header-command]').evaluateAll(nodes => nodes.map(node => node.dataset.headerCommand));
  assert.deepEqual(order,['file','ai','copy','undo','redo','add']);
  assert.deepEqual(await page.evaluate(() => ({
    height:document.querySelector('.app-header').getBoundingClientRect().height,
    sidebar:document.querySelector('.material-sidebar').getBoundingClientRect().width,
    primary:getComputedStyle(document.querySelector('#material-add')).backgroundColor,
    copy:getComputedStyle(document.querySelector('#material-copy')).backgroundColor
  })),metrics);
  await header.getByText('Thêm dòng/nhóm').click();
  await header.getByRole('button',{name:'Thêm danh mục',exact:true}).click();
  await page.locator('[data-field="groupName"][value="Nhóm mới"]').waitFor();
};

cases['8.4'] = async page => {
  await openMaterials(page);
  const select = id => page.locator('[data-select-row="' + id + '"]');
  await select('g1-r1').click();
  await select('g1-r4').click({modifiers:['Shift']});
  await select('g1-r6').click({modifiers:['Control']});
  await page.getByText('Đã chọn 5 dòng',{exact:true}).waitFor();
  await autoAccept(page);
  await page.keyboard.press('Delete');
  assert.equal(await page.locator('tr[data-row]').count(),145);
  await page.keyboard.press('Control+z');
  assert.equal(await page.locator('tr[data-row]').count(),150);
  await page.locator('input[data-select-group="g1"]').click();
  await page.getByText('Đã chọn 15 dòng',{exact:true}).waitFor();
  await page.keyboard.press('Escape');
  await page.getByText('Đã chọn 15 dòng',{exact:true}).waitFor({state:'hidden'});
  await page.locator('input[data-select-all]').click();
  await page.getByText('Đã chọn 150 dòng',{exact:true}).waitFor();
  await page.keyboard.press('Escape');
  await select('g1-r1').click();
  await select('g1-r2').click();
  await page.getByRole('combobox',{name:'Đổi trạng thái',exact:true}).selectOption('sent');
  assert.equal(await page.locator('[data-row="g1-r1"] [data-field="decision"]').inputValue(),'sent');
  assert.equal(await page.locator('[data-row="g1-r2"] [data-field="decision"]').inputValue(),'sent');
  await page.getByRole('combobox',{name:'Chuyển sang nhóm',exact:true}).selectOption('g2');
  assert.equal(await page.locator('[data-group="g2"] [data-row="g1-r1"]').count(),1);
  await page.locator('#material-multiselect [data-action="bulk-duplicate"]').click();
  assert.equal(await page.locator('tr[data-row]').count(),152);
};

const imageFixture = 'iVBORw0KGgoAAAANSUhEUgAAAMAAAAB4CAIAAAArJ2pIAAABCUlEQVR42u3VQQ3AIAxA0W3hOie42w0BszA5mMAJBrCwcCEp7zko/Sln/Z4DZl2eAAEhIASEgEBACAgBISAQEAJCQAgIBISAEBACAgEhINZKUQd7273tUkvuLhC+MAQEAkJACAgBgYAQEAJCQCAgBISAEBACAgEhIASEgEBACAgBISAQEAJCQAgIBISAEBACQkAgIASEgBAQCAgBISAEBAJCQAgIAYGAEBACQkAICASEgBAQAgIBISAEhIBAQAgIASEgEBACQkAICASEgBAQAkJAICAEhIAQEPyRog5WcrddFwgBISAQEAJCQAgIBISAEBACQkAgIASEgBAQCAgBISAEBAJCQAiIiAZB4QdWS5tt1wAAAABJRU5ErkJggg==';
cases['8.5'] = async page => {
  await openMaterials(page);
  const cell = page.locator('[data-row="g1-r1"] [data-slot="0"]');
  await (cell.locator('.image-plus').or(cell)).first().click();
  assert.equal(await pasteFixture(page,'items'),true,'paste vào ô đã focus');
  await cell.locator('img').waitFor().catch(async error => { throw new Error((await page.locator('#notice').textContent()) || error.message); });
  await page.getByText(/Đã lưu vào Thư viện vật liệu/).waitFor();
  const pasted = await page.evaluate(async () => {
    const group = sheet.groups[0], row = group.rows[0];
    const library = await GDHomeAssets.loadLibrary();
    const category = GDHomeAssets.categoryFor(library,group.name);
    const item = library.items.find(entry => entry.full === row.options[0].images[0].full && entry.categoryId === category?.id);
    return {name:item?.name,rowName:row.name};
  });
  assert.equal(pasted.name,pasted.rowName);
  await pasteFixture(page,'html');
  await cell.locator('.material-image-thumbs img[src]').waitFor();

  const view = page.locator('[data-row="g1-r2"] [data-slot="render"]');
  await page.locator('header.app-header .app-logo').focus();
  await view.hover();
  await pasteFixture(page,'items');
  await view.locator('img').waitFor();

  const fallback = page.locator('[data-row="g1-r3"] [data-slot="render"]');
  await (fallback.locator('.image-plus').or(fallback)).first().click();
  await page.evaluate(base64 => {
    const blob = new Blob([Uint8Array.from(atob(base64),c => c.charCodeAt(0))],{type:'image/png'});
    Object.defineProperty(navigator.clipboard,'read',{configurable:true,value:async () => [
      {types:['image/png'],getType:async () => blob}
    ]});
  },imageFixture);
  await pasteFixture(page,'fallback');
  await fallback.locator('img').waitFor();
  await pasteFixture(page,'url');
  await fallback.locator('.material-image-thumbs img[src]').waitFor();

  const code = cell.locator('[data-field="code"]');
  await code.focus();
  const intercepted = await pasteFixture(page,'text');
  assert.equal(intercepted,false,'Không chiếm Ctrl+V khi nhập mã văn bản');
};

function pasteFixture(page,mode) {
  return page.evaluate(({base64,mode}) => {
    const event = new ClipboardEvent('paste',{bubbles:true,cancelable:true});
    const file = new File([Uint8Array.from(atob(base64),c => c.charCodeAt(0))],'snip.png',{type:'image/png'});
    const item = { kind:'file',type:'image/png',getAsFile:() => file };
    Object.defineProperty(event,'clipboardData',{value:{
      files:[],items:mode === 'items' ? [item] : [],types:mode === 'text' ? ['text/plain'] : [],
      getData:type => mode === 'html' && type === 'text/html' ? '<img src="data:image/png;base64,'+base64+'">' :
        mode === 'url' && type === 'text/html' ? '<img src="/gdhome-icon.png">' :
          mode === 'text' && type === 'text/plain' ? 'Mã PA' : ''
    }});
    return !document.activeElement.dispatchEvent(event);
  },{base64:imageFixture,mode});
}

cases['8.6'] = async page => {
  await openMaterials(page);
  assert.equal(await page.locator('tr[data-row]').count(),150);
  const metrics = await page.evaluate(() => {
    const render = [];
    for (let i=0;i<5;i++) {
      const start = performance.now();
      renderEditor();
      document.querySelector('.sheet-grid').getBoundingClientRect();
      render.push(performance.now()-start);
    }
    const code = document.querySelector('tr[data-row] [data-field=code]');
    const keypress = [];
    code.focus({preventScroll:true});
    for (const letter of 'GD8PERF') {
      const start = performance.now();
      code.value += letter;
      code.dispatchEvent(new InputEvent('input',{bubbles:true,data:letter,inputType:'insertText'}));
      keypress.push(performance.now()-start);
    }
    return { maxRender:Math.max(...render),maxInput:Math.max(...keypress),focusRetained:code === document.activeElement };
  });
  console.log(JSON.stringify(metrics));
  assert.ok(metrics.maxRender < 200,'150 dòng phải render dưới 200 ms');
  assert.ok(metrics.maxInput < 50 && metrics.focusRetained,'Nhập mã không được dựng lại ô');
  await page.keyboard.press('Escape');
  await page.locator('[data-row="g1-r2"] .image-cell[data-slot="0"] [data-action="pick-pa"]').click();
  await page.locator('.toast-notification.show').filter({hasText:'Điền thông tin hoặc thêm ảnh'}).waitFor();
};

cases['9.1'] = async page => {
  await openMaterials(page);
  await page.locator('[data-group-toggle="g2"]').uncheck();
  const form = await openImageScope(page);
  assert.equal(await form.locator('[name="groups"] option:checked').textContent(),'Chỉ nhóm đang bật');
  assert.equal(await form.locator('[name="rows"]').inputValue(),'all');
  assert.equal(await form.locator('[name="room"]').inputValue(),'');
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('#stats-copy').waitFor();
  assert.equal(await page.locator('#print-sheet .print-group').count(),9);
  assert.equal(await page.locator('#print-sheet .print-group').getByText('Nhóm 2',{exact:true}).count(),0);
  await page.locator('#close-print').click();
  await openImageScope(page);
  await form.locator('[name="groups"]').selectOption('all');
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('#stats-copy').waitFor();
  assert.equal(await page.locator('#print-sheet .print-group').count(),10);
  await openMaterials(page);
  await openImageScope(page);
  assert.equal(await form.locator('[name="groups"]').inputValue(),'all','Nhớ lựa chọn sau khi tải lại');
};

cases['9.2'] = async page => {
  await openMaterials(page);
  await page.locator('[data-action=image-fit][data-id=fit]').click();
  await addFixtureImage(page,'render');
  await addFixtureImage(page,'0');
  await page.evaluate(() => modify(() => {
    const row = sheet.groups[0].rows[0];
    row.qty = '141,90';
    row.unit = 'm2';
    row.options[0].code = 'TEST-01';
    sheet.groups = [{ ...sheet.groups[0],rows:[row] }];
  }));
  const form = await openImageScope(page);
  await form.locator('select[name="imageFit"]').selectOption('fit');
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('#stats-copy').waitFor();
  const measure = () => page.locator('#print-sheet').evaluate(root => {
    const images = [...root.querySelectorAll('.image-open img')];
    const bounds = node => {
      const {top,width,height} = node.getBoundingClientRect();
      return {top,width,height};
    };
    return { slots:images.map(img => bounds(img.parentElement)),images:images.map(bounds),
      originals:images.map(img => img.naturalWidth/img.naturalHeight),logo:bounds(root.querySelector('.print-heading img')).width };
  });
  function verifyFit(metrics) {
    assert.equal(metrics.slots.length,2);
    assert.equal(metrics.slots[0].top,metrics.slots[1].top);
    metrics.slots.forEach(slot => assert.ok(Math.abs(slot.width-slot.height) < 1));
    metrics.images.forEach((img,i) => assert.ok(Math.abs(img.width/img.height-metrics.originals[i]) < 0.01));
  }
  const desktop = await measure();
  verifyFit(desktop);
  assert.ok(desktop.logo >= 120*1.8);
  assert.equal(await page.locator('#print-sheet [data-row] [data-column=qty]').textContent(),'141,90');
  assert.equal(await page.locator('#print-sheet [data-row] [data-column=unit]').textContent(),'m²');
  await page.evaluate(() => {
    window.downloadCanvas = canvas => {
      const root = document.querySelector('#print-sheet').getBoundingClientRect();
      const slot = document.querySelector('#print-sheet .image-open').getBoundingClientRect();
      const pixel = (x,y) => [...canvas.getContext('2d').getImageData(Math.round(x*2),Math.round(y*2),1,1).data];
      const x = slot.left-root.left+slot.width/2;
      window.gd9Png = { width:canvas.width,top:pixel(x,slot.top-root.top+4),center:pixel(x,slot.top-root.top+slot.height/2) };
    };
  });
  await page.locator('#stats-download').click();
  await page.waitForFunction(() => window.gd9Png || document.querySelector('#export-image-status')?.textContent,{},{timeout:20000});
  const png = await page.evaluate(() => window.gd9Png);
  assert.ok(png,(await page.locator('#export-image-status').textContent()) || 'Thiếu canvas PNG');
  assert.ok(png.width > 1400);
  assert.deepEqual(png.top,[255,255,255,255],'PNG có khoảng trắng giữ tỷ lệ ảnh');
  assert.notDeepEqual(png.center,png.top,'PNG chứa ảnh thật trong khung');

  await page.setViewportSize({width:375,height:720});
  verifyFit(await measure());
  await page.setViewportSize({width:1050,height:720});
  await page.emulateMedia({media:'print'});
  const print = await measure();
  verifyFit(print);
  const zoom = await page.locator('#print-sheet').evaluate(root => parseFloat(getComputedStyle(root).zoom));
  assert.ok(print.logo/zoom >= 120*1.8);
  assert.ok((await page.pdf({preferCSSPageSize:true})).length > 1000);
  await page.emulateMedia({media:'screen'});
  await page.locator('#close-print').click();
  await page.evaluate(() => modify(() => {
    const row = sheet.groups[0].rows[0];
    row.options[1].images = row.options[0].images.splice(0);
  }));
  await openImageScope(page);
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('#stats-copy').waitFor();
  verifyFit(await measure());
  assert.equal(await page.locator('#print-sheet [data-column=pa1] img').count(),1);
  console.log('Khung ảnh ' + desktop.slots[0].width + '×' + desktop.slots[0].height + ' px, logo ' + desktop.logo + ' px');
};

cases['9.3'] = async page => {
  await openMaterials(page);
  await addFixtureImage(page,'render');
  await addFixtureImage(page,'0');
  const columns = ['select','name','render','pa0','qty','note'];
  const headers = await page.locator('.sheet-grid thead th').evaluateAll((cells,keys) =>
    cells.filter(cell => keys.includes(cell.dataset.column)).map(cell => cell.textContent.trim()),columns);
  const row = page.locator('[data-row="g1-r1"]');
  const images = await row.locator('.image-open').evaluateAll(nodes => nodes.map(node => {
    const {top,width,height} = node.getBoundingClientRect();
    return {top,width,height};
  }));
  assert.equal(images.length,2);
  assert.equal(images[0].top,images[1].top);
  images.forEach(({width,height}) => assert.ok(Math.abs(width-height)<1));
  const groupColor = await page.locator('.sheet-grid .group th').first().evaluate(el => getComputedStyle(el).backgroundColor);
  const form = await openImageScope(page);
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('#stats-copy').waitFor();
  assert.deepEqual(await page.locator('#print-sheet thead th').evaluateAll((cells,keys) =>
    cells.filter(cell => keys.includes(cell.dataset.column)).map(cell => cell.textContent.trim()),columns),headers);
  assert.equal(await page.locator('#print-sheet .print-group th').first().evaluate(el => getComputedStyle(el).backgroundColor),groupColor);
};

cases['9.4'] = async page => {
  await page.goto('/');
  const bodyFont = () => page.locator('body').evaluate(el => getComputedStyle(el).fontFamily);
  const scheduleFont = await bodyFont();
  assert.match(scheduleFont,/Roboto/);
  await openMaterials(page);
  assert.equal(await bodyFont(),scheduleFont);
  await addFixtureImage(page,'0');
  await page.locator('[data-header-command="file"]').click();
  await page.locator('#material-publish').click();
  const issued = await page.locator('#issued-link').inputValue();
  await page.goto(issued);
  await page.locator('#customer-print').click();
  await page.locator('#do-print:enabled').waitFor();
  assert.equal(await bodyFont(),scheduleFont);
  assert.equal(await page.locator('#print-sheet').evaluate(el => getComputedStyle(el).fontFamily),scheduleFont);
  assert.ok((await page.locator('.print-heading img').boundingBox()).width >= 120*1.8);
  assert.doesNotMatch(await page.locator('#print-sheet').textContent(),/CỘNG HÒA XÃ HỘI CHỦ NGHĨA/);
};

cases['9.5'] = async page => {
  await openMaterials(page);
  await addFixtureImage(page,'0');
  await addFixtureImage(page,'0');
  const pa = page.locator('[data-row="g1-r1"] [data-slot="0"]');
  const pick = pa.getByRole('button',{name:'Chốt PA1'});
  const photo = pa.getByRole('button',{name:'Xem ảnh lớn'});
  await photo.click();
  const lightbox = page.locator('dialog.material-lightbox');
  assert.equal(await lightbox.locator('output').textContent(),'1 / 2');
  assert.equal(await pick.getAttribute('aria-pressed'),'false');
  await page.keyboard.press('ArrowRight');
  assert.equal(await lightbox.locator('output').textContent(),'2 / 2');
  await lightbox.getByRole('button',{name:'Chỉnh vùng nhìn'}).click();
  await page.locator('.asset-view-dialog input[type=range]:not([data-light-range])').fill('2');
  await page.locator('.asset-view-dialog').getByRole('button',{name:'Lưu vùng nhìn'}).click();
  await page.locator('.asset-view-dialog').waitFor({state:'detached'});
  assert.match(await pa.locator('.material-image-thumb img').first().getAttribute('style'),/--view:scale\(2\)/);
  assert.equal(await lightbox.locator('output').textContent(),'2 / 2');
  await autoAccept(page);
  await lightbox.getByRole('button',{name:'Xoá ảnh'}).click();
  await page.waitForFunction(() => document.querySelector('dialog.material-lightbox output')?.textContent === '1 / 1');
  await page.keyboard.press('Escape');
  await lightbox.waitFor({state:'detached'});
  await photo.click();
  await page.mouse.click(0,0);
  await lightbox.waitFor({state:'detached'});
  await pick.click();
  assert.equal(await pick.getAttribute('aria-pressed'),'true');
};

// Ctrl+V ảnh chung (shell.js): ô tải ảnh gần chuột nhận ảnh; nút dùng filePicker nhận ảnh không mở hộp chọn tệp; không có ô thì nhắc
cases['paste-generic'] = async page => {
  await page.goto('/so-sanh');   // trang có asset-library.js (filePicker) nhưng không mở sẵn thư viện
  await page.locator('.app-header').waitFor();
  const paste = () => page.evaluate(() => new Promise(done => {
    const c = Object.assign(document.createElement('canvas'),{width:20,height:20});
    c.toBlob(blob => {
      const data = new DataTransfer();
      data.items.add(new File([blob],'image.png',{type:'image/png'}));
      document.activeElement.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
      done();
    },'image/png');
  }));
  await page.evaluate(() => {
    const d = document.createElement('dialog');
    d.innerHTML = '<div id="a" style="height:80px">Ảnh A <input type="file" accept="image/*" id="fa"></div>' +
      '<div id="b" style="height:80px">Ảnh B <button type="button" data-upload id="fb">Tải ảnh</button></div><input type="file" accept=".pdf" id="fpdf">';
    document.body.append(d); d.showModal();
    window.got = {};
    document.getElementById('fa').onchange = e => { window.got.a = e.target.files[0].name; };
    document.getElementById('fb').onclick = async () => { window.got.b = (await GDHomeAssets.filePicker('image/*'))[0]?.name; };
  });
  await page.mouse.move(...await page.locator('#a').boundingBox().then(r => [r.x + 5,r.y + 5]));
  await paste();
  await page.waitForFunction(() => window.got.a);
  assert.match(await page.evaluate(() => window.got.a),/^dan-anh-.*\.png$/);
  await page.mouse.move(...await page.locator('#b').boundingBox().then(r => [r.x + 5,r.y + 5]));
  await paste();
  await page.waitForFunction(() => window.got.b);
  assert.match(await page.evaluate(() => window.got.b),/^dan-anh-/);
  // Ngoài hộp thoại, chuột ở chỗ không có ô ảnh: chỉ nhắc, không làm gì
  await page.evaluate(() => document.querySelector('dialog[open]').remove());
  await page.mouse.move(5,600);
  await paste();
  await page.getByText('Rê chuột vào ô ảnh').waitFor();
};

// Ô Hạng mục nhiều dòng: Shift+Enter xuống dòng, ô cao theo chữ (không khuất), Enter sang dòng dưới; tải lại vẫn giữ xuống dòng
cases['name-multiline'] = async page => {
  await openMaterials(page);
  const names = page.locator('tr[data-row] textarea[data-field="name"]');
  const first = names.first();
  const h1 = (await first.boundingBox()).height;
  await first.click();
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('dòng hai dài thêm');
  const value = await first.inputValue();
  assert.match(value,/\ndòng hai dài thêm$/);
  assert.ok((await first.boundingBox()).height > h1 + 8,'Ô cao thêm theo dòng mới');
  await page.keyboard.press('Enter');
  assert.equal(await first.inputValue(),value,'Enter không chèn xuống dòng');
  assert.equal(await page.evaluate(() => document.activeElement.closest('tr')?.rowIndex > 0 && document.activeElement !== document.querySelector('tr[data-row] textarea[data-field="name"]')),true,'Enter sang dòng dưới');
  await page.waitForFunction(() => document.querySelector('#save-label').textContent === '✓ Đã lưu');
  assert.equal(await page.locator('.app-header #save-label.is-inline').count(),1,'Nút Đã lưu nằm trên thanh trên như các trang khác');
  await openMaterials(page);
  assert.equal(await names.first().inputValue(),value,'Tải lại vẫn giữ xuống dòng');
};

cases['9.6'] = async page => {
  await openMaterials(page);
  await page.evaluate(() => modify(() => {
    const group = sheet.groups[0];
    group.name = 'Sơn tường';
    group.rows[1].note = 'Sơn mẫu tại phòng khách';
    mergeAiRows(sheet.groups,[{group:'Sơn tường',name:'Sơn trần',room:'',note:'So khớp mẫu dưới ánh sáng tự nhiên'}]);
  }));
  const newRow = page.locator('tr[data-row]').filter({has:page.locator('textarea[data-field="name"]',{hasText:'Sơn trần'})});
  const note = newRow.locator('textarea[data-field="note"]');
  assert.equal(await note.inputValue(),'');
  await page.waitForFunction(() => document.querySelector('#save-label').textContent === '✓ Đã lưu');
  await openMaterials(page);
  assert.equal(await note.inputValue(),'','Ghi chú AI chỉ là gợi ý sau khi tải lại');
  await note.click();
  const notes = page.locator('.material-notes-form');
  const find = notes.getByRole('searchbox',{name:'Tìm gợi ý'});
  await find.fill('nuoc phu');
  await notes.getByRole('checkbox',{name:'Sơn 2 nước phủ'}).check();
  await find.fill('anh sang');
  await notes.getByRole('checkbox',{name:'So khớp mẫu dưới ánh sáng tự nhiên'}).check();
  await find.fill('phong khach');
  await notes.getByRole('checkbox',{name:'Sơn mẫu tại phòng khách'}).check();
  await notes.getByRole('button',{name:'Lưu ghi chú'}).click();
  const expected = 'Sơn 2 nước phủ; So khớp mẫu dưới ánh sáng tự nhiên; Sơn mẫu tại phòng khách';
  assert.equal(await note.inputValue(),expected);
  await page.waitForFunction(() => document.querySelector('#save-label').textContent === '✓ Đã lưu');
  await openMaterials(page);
  assert.equal(await note.inputValue(),expected);
};

async function openImageScope(page) {
  const settingsBtn = page.locator('#material-export-settings');
  if (await settingsBtn.count() > 0) {
    await page.locator('.hdr-split-caret').click();
    await settingsBtn.click();
  } else {
    await page.locator('#material-copy').click();
  }
  const form = page.locator('#material-image-scope');
  await form.waitFor();
  return form;
}

async function addFixtureImage(page,slot) {
  const cell = page.locator('[data-row="g1-r1"] [data-slot="' + slot + '"]');
  const previous = await cell.locator('img').count();
  await cell.focus();
  assert.equal(await pasteFixture(page,'items'),true);
  await cell.locator('img[src]').nth(previous).waitFor();
}

cases['10.1'] = async page => {
  const destination = process.env.GD_SHELL_SCREENSHOTS;
  for (const width of [1440,1920]) {
    await page.setViewportSize({width,height:900});
    await page.goto('/');
    await page.locator('.project-owner-header').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const [name,selector] of [['header','.app-header'],['sidebar','.app-sidebar']]) {
      const target = page.locator(selector);
      assert.equal(Math.round((await target.boundingBox())[name === 'header' ? 'height' : 'width']),name === 'header' ? 52 : 260);
      if (destination) await target.screenshot({path:path.join(destination,'lich-'+width+'-'+name+'.png'),animations:'disabled'});
    }
  }
};

cases['10.2'] = async page => {
  await openMaterials(page);
  await page.locator('[data-action="density"][data-id="l"]').click();
  await page.locator('[data-column-toggle="supplier"]').uncheck();
  await page.locator('[data-column-toggle="pa1"]').check();
  await page.locator('[data-group-toggle="g2"]').uncheck();
  await page.locator('[data-group="g3"] [data-action="fold"]').click();
  await page.locator('[data-sidebar="project"] summary').click();
  await page.locator('[data-resize="qty"]').press('ArrowRight');
  await page.locator('[data-catalog="g4"]').dragTo(page.locator('[data-catalog="g1"]'));
  await page.evaluate(() => modify(() => { sheet.groups.find(g => g.id === 'g1').rows[0].room = 'Phòng khách'; }));
  await page.locator('#room-filter').selectOption('Phòng khách');
  await page.locator('#status-filter').selectOption('draft');
  await page.locator('#material-print-view').check();
  const form = await openImageScope(page);
  await form.locator('[name="groups"]').selectOption('all');
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('#stats-copy').waitFor();
  await page.waitForFunction(async () => {
    const data = await fetch('/api/materials/preferences').then(res => res.json());
    return data.viewSettings?.sheets?.['gd8-sheet']?.viewAsPrint && data.viewSettings.export?.groups === 'all';
  });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('#material-table-preview').waitFor();
  assert.equal(await page.locator('#editor-sheet').inputValue(),'gd8-sheet');
  assert.equal(await page.locator('#editor-project').inputValue(),'p1');
  assert.equal(await page.locator('[data-sidebar="project"]').getAttribute('open'),null);
  assert.equal(await page.locator('#room-filter').inputValue(),'Phòng khách');
  assert.equal(await page.locator('#status-filter').inputValue(),'draft');
  assert.equal(await page.locator('[data-group-toggle="g2"]').isChecked(),false);
  assert.equal(await page.locator('[data-catalog]').first().getAttribute('data-catalog'),'g4');
  assert.equal(await page.locator('[data-action="density"][data-id="l"]').getAttribute('aria-pressed'),'true');
  await page.locator('#material-print-view').uncheck();
  await page.locator('#room-filter').selectOption('');
  assert.equal(await page.locator('[data-group="g3"] tr[data-row]').count(),0);
  assert.equal(await page.locator('col[data-column="supplier"]').count(),0);
  assert.equal(await page.locator('col[data-column="pa1"]').count(),1);
  assert.ok(await page.locator('col[data-column="qty"]').evaluate(col => parseInt(col.style.width,10)) > 104);
  await openImageScope(page);
  assert.equal(await form.locator('[name="groups"]').inputValue(),'all');
};

cases['10.3'] = async page => {
  for (const width of [1440,1920]) {
    await page.setViewportSize({width,height:900});
    const buttons = () => page.locator('.app-header [data-shell-slot]').evaluateAll(nodes =>
      Object.fromEntries(nodes.map(node => [node.dataset.shellSlot,Math.round(node.getBoundingClientRect().x)])));
    await page.goto('/');
    await page.locator('.project-owner-header').first().waitFor();
    const schedule = await buttons();
    await openMaterials(page);
    assert.deepEqual(await buttons(),schedule,'Các cụm lệnh cần thẳng vị trí ở ' + width + ' px');
  }
  await page.locator('[data-action="font-weight"][data-id="heavy"]').click();
  await page.locator('.material-sheet.msp-fw-heavy').waitFor();
  await page.locator('[data-header-command="file"]').click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.hdr-dropdown[open]').count(),0);
  const form = await openImageScope(page);
  await form.locator('[name="watermark"]').uncheck();
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('#stats-copy').waitFor();
  assert.equal(await page.locator('#print-sheet.watermark').count(),0);
  await page.keyboard.press('Escape');
  await page.locator('#print-sheet').waitFor({state:'detached'});
  await openImageScope(page);
  assert.equal(await form.locator('[name="watermark"]').isChecked(),false);

  await page.goto('/');
  await page.locator('#btn-image-menu-toggle').click();
  await page.locator('#btn-open-export-modal').click();
  await page.locator('#btn-print-export').click();
  await page.locator('.canvas-print img[src]').waitFor({timeout:20000});
  assert.ok((await page.pdf({preferCSSPageSize:true})).length > 1000);
  await page.keyboard.press('Escape');
  await page.locator('.canvas-print').waitFor({state:'detached'});
};

cases['10.3-guest'] = async page => {
  await page.route('**/api/config',route => route.fulfill({json:{authMode:'google',googleClientId:'test'}}));
  await page.route('https://accounts.google.com/**',route => route.fulfill({body:
    'window.google={accounts:{id:{initialize(){},renderButton(){},prompt(){}}}};'}));
  let materialCalls = 0;
  await page.route('**/api/materials**',route => {
    materialCalls++;
    return route.fulfill({status:401,json:{message:'Cần đăng nhập'}});
  });
  await page.goto('/chot-ma');
  await page.locator('.login-guest-btn').click();
  const initial = materialCalls;
  await page.locator('[data-action="new"]').click();
  await page.locator('.sheet-grid').waitFor();
  await page.locator('.image-cell[data-slot="render"]').first().focus();
  assert.equal(await pasteFixture(page,'items'),true);
  await page.locator('.image-cell[data-slot="render"] img[src]').first().waitFor();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('gdhome_materials::guest'))?.sheets[0]?.groups[0]?.rows[0]?.render.length);
  await page.reload();
  await page.locator('.image-cell[data-slot="render"] img[src]').first().waitFor();
  assert.match(await page.locator('#save-label').textContent(),/Chế độ khách/);
  assert.equal(materialCalls,initial);
};

cases['10.4'] = async page => {
  const config = {
    success:true,notion:{configured:true,source:'user',db:'Bảng Lịch',dateProps:['Ngày','Hạn'],dateProp:'Ngày'},
    notionCustomerDb:'Bảng Khách',notionCustomerMap:{},ai:{configured:true,source:'user',provider:'gemini',providerLabel:'Gemini',model:''},
    providers:[{id:'gemini',label:'Gemini'},{id:'openai',label:'ChatGPT'},{id:'anthropic',label:'Claude'}]
  };
  await page.route('**/api/integrations/settings',route => {
    if (route.request().method() === 'POST') {
      const patch = route.request().postDataJSON();
      if (patch.aiModel !== undefined) config.ai.model = patch.aiModel;
      if (patch.notionDateProp) config.notion.dateProp = patch.notionDateProp;
    }
    return route.fulfill({json:config});
  });
  const openConnections = async () => {
    await page.locator('.gd-tools-menu summary').click();
    await page.locator('.gd-tools-menu [data-open-connections]').click();
    await page.locator('.connection-dialog [name=aiModel]').waitFor();
  };
  await page.goto('/');
  await openConnections();
  await page.locator('[name=aiModel]').fill('model-thu');
  await page.locator('[data-connection-form=ai] button[type]:not([data-clear-connection]), [data-connection-form=ai] .btn-primary').first().click();
  await page.locator('.connection-message').getByText('Đã lưu kết nối.').waitFor();
  await page.locator('[name=notionDateProp]').selectOption('Hạn');
  await page.waitForFunction(() => document.querySelector('[name=notionDateProp]').value === 'Hạn' &&
    document.querySelector('.connection-message').textContent === 'Đã lưu kết nối.');
  await page.keyboard.press('Escape');
  await openMaterials(page);
  await openConnections();
  assert.equal(await page.locator('[name=aiModel]').inputValue(),'model-thu');
  assert.equal(await page.locator('[name=notionDateProp]').inputValue(),'Hạn');
  assert.equal(await page.locator('[name=notionCustomerDb]').inputValue(),'Bảng Khách');
  await page.keyboard.press('Escape');
  await page.route('**/api/ai/materials',route => {
    assert.equal(route.request().postDataJSON().images.length,1);
    return route.fulfill({json:{plan:{groups:[{name:'Sơn',rows:[{name:'Sơn tường'}]}],questions:[]}}});
  });
  await page.locator('#material-ai').click();
  await page.locator('.material-ai-drop').focus();
  assert.equal(await pasteFixture(page,'items'),true);
  await page.locator('#material-ai-file-list button[title="Xem ảnh lớn"]').click();
  await page.locator('.shell-lightbox').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#material-ai-form button.primary').click();
  await page.locator('#material-ai-job').getByRole('button',{name:'Duyệt đề xuất'}).click();
  await page.locator('#material-ai-review').waitFor();
  await page.goto('/');
  await page.route('**/api/ai/schedule',route => {
    assert.equal(route.request().postDataJSON().images.length,1);
    return route.fulfill({json:{success:true,plan:{stageName:'Sơn',tasks:[{name:'Sơn tường',workDays:2,dependsOn:[]}],questions:[]}}});
  });
  await page.locator('#schedule-ai-menu summary').click();
  await page.locator('#btn-open-ai-planner').click();
  await page.locator('#ai-drop-zone').focus();
  assert.equal(await pasteFixture(page,'items'),true);
  await page.locator('#btn-ai-run').click();
  await page.locator('#ai-bg-panel').getByRole('button',{name:'Xem & thêm vào lịch'}).click();
  await page.locator('#ai-review-body tr').first().waitFor();
};

cases['10.5'] = async page => {
  await openMaterials(page);
  await page.locator('[data-action="project-profile"]').click();
  const form = page.locator('.project-profile-form');
  await form.locator('[name=project]').fill('Căn hộ đồng bộ');
  await form.locator('[name=customer]').fill('Anh Kiểm Thử');
  await form.locator('[name=address]').fill('88 Đường Mẫu');
  await form.getByRole('button',{name:'Lưu hồ sơ'}).click();
  await form.waitFor({state:'detached'});
  assert.equal(await page.locator('.material-meta-fields [data-field=customer]').inputValue(),'Anh Kiểm Thử');
  await page.goto('/');
  await page.locator('[data-project-summary]:visible').getByText('Anh Kiểm Thử · 88 Đường Mẫu').waitFor();
  await page.locator('#btn-project-settings').click();
  await page.locator('#btn-project-profile').click();
  assert.equal(await form.locator('[name=project]').inputValue(),'Căn hộ đồng bộ');
  await form.locator('[name=contract]').fill('HD-DONG-BO');
  await form.getByRole('button',{name:'Lưu hồ sơ'}).click();
  await form.waitFor({state:'detached'});
  await openMaterials(page);
  assert.equal(await page.locator('.material-meta-fields [data-field=contract]').inputValue(),'HD-DONG-BO');
  const projects = await page.evaluate(() => fetch('/api/projects').then(response => response.json()));
  assert.deepEqual(projects.projects[0].profile,{project:'Căn hộ đồng bộ',customer:'Anh Kiểm Thử',address:'88 Đường Mẫu',contract:'HD-DONG-BO'});
};

cases['10.6'] = async page => {
  const destination = process.env.GD_SHELL_SCREENSHOTS;
  for (const width of [1440,1920]) {
    await page.setViewportSize({width,height:900});
    for (const [tool,open,sidebar] of [
      ['lich',async () => { await page.goto('/'); await page.locator('.project-owner-header').first().waitFor(); },'.app-sidebar'],
      ['chot-ma',() => openMaterials(page),'.material-sidebar']
    ]) {
      await open();
      await page.evaluate(() => document.fonts.ready);
      for (const [name,selector] of [['header','.app-header'],['sidebar',sidebar]]) {
        const element = page.locator(selector);
        const bounds = await element.boundingBox();
        assert.equal(Math.round(bounds[name === 'header' ? 'height' : 'width']),name === 'header' ? 52 : 260);
        if (destination) await element.screenshot({path:path.join(destination,tool+'-'+width+'-'+name+'.png'),animations:'disabled'});
      }
    }
  }
};

cases['10.6-recovery'] = async page => {
  async function slowReload(routeName,assertLocal,assertRestored) {
    let releaseFirstRead;
    const firstRead = new Promise(resolve => { releaseFirstRead = resolve; });
    let reads = 0;
    const writes = [];
    const requests = request => {
      if (request.method() === 'POST' && /\/api\/(schedule|materials)(?:\/preferences)?$/.test(request.url())) writes.push(request.url());
    };
    page.on('request',requests);
    const pattern = '**' + routeName;
    await page.route(pattern,async route => {
      if (route.request().method() !== 'GET') return route.continue();
      reads++;
      if (reads === 1) {
        await firstRead;
        return route.fulfill({status:503,json:{message:'Đang kết nối máy chủ…'}});
      }
      return route.continue();
    });
    await page.reload({waitUntil:'domcontentloaded'});
    try { await assertLocal(); }
    finally { releaseFirstRead(); }
    await assertRestored();
    assert.ok(reads >= 2,'Tự thử lại sau 503');
    assert.deepEqual(writes,[],'Không ghi dữ liệu hoặc mặc định khi tải chậm/lỗi');
    await page.unroute(pattern);
    page.off('request',requests);
  }

  await page.goto('/');
  await page.waitForFunction(() => document.querySelector('#save-status-indicator').dataset.saveState === 'saved');
  await page.evaluate(async () => {
    AppState.mspVisibility.colProg = false;
    AppState.mspRowHeight = 'tall';
    updateUIElements();
    await saveToBackend();
  });
  await slowReload('/api/schedule',async () => {
    await page.locator('#save-status-indicator').getByText('Đang kết nối máy chủ…').waitFor();
    assert.equal(await page.evaluate(() => AppState.mspVisibility.colProg),false);
    assert.equal(await page.evaluate(() => AppState.mspRowHeight),'tall');
    assert.equal(await page.locator('.app-body-layout').evaluate(node => node.inert),true);
    await page.evaluate(() => Promise.all([saveToBackend(),flushSaveToBackend({force:true})]));
  },async () => {
    await page.locator('#save-status-indicator[data-save-state=saved]').waitFor({timeout:12000});
    assert.equal(await page.evaluate(() => AppState.mspVisibility.colProg),false);
  });

  await openMaterials(page);
  await page.locator('[data-column-toggle=supplier]').uncheck();
  await page.locator('[data-group-toggle=g2]').uncheck();
  await page.waitForFunction(() => {
    const view = JSON.parse(localStorage.getItem('gdhome-tools-snapshot:local'))?.viewSettings;
    return view?.hiddenColumns?.includes('supplier') && view?.sheets?.['gd8-sheet']?.hiddenGroups?.includes('g2');
  });
  await slowReload('/api/materials',async () => {
    await page.locator('#tools-connection').waitFor();
    assert.equal(await page.locator('[data-column-toggle=supplier]').isChecked(),false);
    assert.equal(await page.locator('[data-group-toggle=g2]').isChecked(),false);
    assert.equal(await page.locator('#materials').evaluate(node => node.inert),true);
    await page.evaluate(async () => { setMaterialView({hiddenColumns:[]}); queueSave(); await Promise.all([flushSave(),flushMaterialView()]); });
  },async () => {
    await page.locator('#tools-connection').waitFor({state:'hidden',timeout:12000});
    assert.equal(await page.locator('[data-column-toggle=supplier]').isChecked(),false);
    assert.equal(await page.locator('[data-group-toggle=g2]').isChecked(),false);
  });
};

cases['12.1'] = async page => {
  await openMaterials(page);
  await addFixtureImage(page,'render');
  await addFixtureImage(page,'0');
  await page.locator('[data-resize="name"]').press('ArrowRight');
  const measure = root => root.evaluate(paper => {
    const cols = [...paper.querySelectorAll('thead th[data-column]:not([data-column=actions])')];
    const widths = cols.map(col => col.getBoundingClientRect().width);
    const total = widths.reduce((sum,width) => sum+width,0);
    return {
      columns:cols.map(col => col.dataset.column),ratios:widths.map(width => width/total),
      images:[...paper.querySelectorAll('[data-row="g1-r1"] .image-open')].map(slot => [slot.offsetWidth,slot.offsetHeight]),
      title:paper.querySelector('h1').textContent,logo:paper.querySelector('.print-heading img').getBoundingClientRect().width
    };
  });
  const work = await measure(page.locator('.material-paper'));
  const form = await openImageScope(page);
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('#stats-copy').waitFor();
  const exported = await measure(page.locator('#print-sheet'));
  assert.deepEqual(exported.columns,work.columns);
  assert.equal(exported.images.length,work.images.length);
  exported.images.forEach(([width,height]) => assert.ok(Math.abs(width-height) <= 1 && width > 0));
  assert.equal(exported.title,work.title);
  assert.equal(exported.logo,work.logo);
  exported.ratios.forEach((ratio,index) => assert.ok(Math.abs(ratio-work.ratios[index])/work.ratios[index] <= 0.05));
  assert.equal(await page.locator('#print-sheet :is(button,input,select)').count(),0);
  assert.ok((await page.pdf({preferCSSPageSize:true})).length > 1000);
};

cases['12.2'] = async page => {
  await openMaterials(page);
  const printNote = page.locator('#materials th[data-column=note] button[data-action=print-column]');
  const note = page.locator('[data-row="g1-r1"] td[data-column=note]');
  await printNote.click();
  assert.equal(await printNote.getAttribute('aria-pressed'),'false');
  assert.match(await note.getAttribute('class'),/is-no-print/);
  assert.equal(await note.locator('textarea').isEditable(),true);
  assert.equal(await page.locator('[data-print-column-toggle][value=note]').isChecked(),false);
  const form = await openImageScope(page);
  await form.locator('.export-print-columns summary').click();
  assert.equal(await form.locator('[name=printColumn][value=note]').isChecked(),false);
  await form.locator('[name=printColumn][value=spec]').uncheck();
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('#stats-copy').waitFor();
  assert.equal(await page.locator('#print-sheet [data-column=note], #print-sheet [data-column=spec]').count(),0);
  await page.locator('#close-print').click();
  await page.waitForFunction(async () => {
    const {viewSettings} = await fetch('/api/materials/preferences').then(res => res.json());
    return ['spec','note'].every(key => viewSettings.printHidden?.includes(key));
  });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await printNote.waitFor();
  assert.equal(await printNote.getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('[data-print-column-toggle][value=spec]').isChecked(),false);
  await page.locator('[data-print-column-toggle][value=note]').check();
  assert.equal(await printNote.getAttribute('aria-pressed'),'true');
};

cases['12.3'] = async page => {
  await openMaterials(page);
  await addFixtureImage(page,'render');
  await addFixtureImage(page,'0');
  const row = page.locator('#materials [data-row="g1-r1"]');
  const sizes = root => root.locator('.image-open').evaluateAll(slots => slots.map(slot => {
    const img = slot.querySelector('img');
    return [slot.offsetWidth,slot.offsetHeight,img.offsetWidth,img.offsetHeight];
  }));
  await row.locator('img[data-image-axis]').last().waitFor();
  const fill = await sizes(row);
  assert.equal(fill.length,2);
  for (const [width,height,iw,ih] of fill) {
    assert.equal(width,height);
    assert.equal(ih,height);
    assert.ok(iw > width);
  }
  const form = await openImageScope(page);
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('#stats-copy').waitFor();
  for (const [width,height,iw,ih] of await sizes(page.locator('#print-sheet [data-row="g1-r1"]'))) {
    assert.ok(Math.abs(width-height) <= 1 && Math.abs(height-ih) <= 1 && iw > width);
  }
  await page.locator('#close-print').click();
  await page.locator('[data-action=image-fit][data-id=fit]').click();
  await row.locator('img[data-image-axis]').last().waitFor();
  for (const [width,height,iw,ih] of await sizes(row)) {
    assert.equal(width,height);
    assert.equal(iw,width);
    assert.ok(ih < height);
  }
  await page.locator('[data-action=density][data-id=xs]').click();
  await row.locator('img[data-image-axis]').last().waitFor();
  assert.equal((await sizes(row))[0][0],fill[0][0]);
};

cases['12.4'] = async page => {
  await openMaterials(page);
  await page.evaluate(() => modify(() => {
    const row = sheet.groups[0].rows[0];
    row.note = 'Ghi chú mẫu';
    row.spec = 'Quy cách mẫu';
  }));
  const readSizes = root => root.locator('[data-row="g1-r1"]').evaluate(row =>
    ['name','note','spec'].map(key => parseFloat(getComputedStyle(row.querySelector('[data-field="'+key+'"]')).fontSize)));
  const work = await readSizes(page.locator('#materials'));
  assert.ok(Math.abs(work[1]/work[0]-.85) < .03 && Math.abs(work[2]/work[0]-.85) < .03);
  const form = await openImageScope(page);
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('dialog#print-preview[open]').waitFor();
  assert.deepEqual(await readSizes(page.locator('#print-sheet')),work);
  await page.keyboard.press('Escape');
  await page.locator('#print-preview').waitFor({state:'detached'});
  await openImageScope(page);
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('#stats-copy').waitFor();
  await page.mouse.click(0,0);
  await page.locator('#print-preview').waitFor({state:'detached'});

  await addFixtureImage(page,'0');
  await page.locator('[data-header-command="file"]').click();
  await page.locator('#material-publish').click();
  await page.goto(await page.locator('#issued-link').inputValue());
  await page.locator('#customer-print').click();
  await page.locator('#do-print:enabled').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#print-preview').waitFor({state:'detached'});
};

cases['12.5'] = async page => {
  await openMaterials(page);
  await page.evaluate(() => modify(() => {
    const group = sheet.groups[0];
    group.name = 'Gỗ MDF';
    group.rows[0].name = 'Tủ MDF';
    group.rows[0].options[0].code = 'PA-TEST';
    group.rows[0].chosen = 0;
    group.rows[0].decision = 'chosen';
    group.rows[1].spec = 'MDF 17 mm vân sồi đặt riêng';
    group.rows[2].spec = 'MDF 17 mm vân sồi đặt riêng';
    group.rows[3].spec = 'MDF 18 mm ép vân óc chó';
  }));
  const field = page.locator('[data-row="g1-r1"] textarea[data-field=spec]');
  await field.click();
  const form = page.locator('.material-notes-form');
  const choices = form.locator('input[name=suggestion]');
  assert.ok(await choices.count() >= 15);
  assert.equal(await choices.first().inputValue(),'MDF 17 mm vân sồi đặt riêng');
  const search = form.getByRole('searchbox',{name:'Tìm gợi ý'});
  await search.fill('plywood');
  await form.getByRole('checkbox',{name:'Plywood 18mm phủ Laminate'}).check();
  await search.fill('bong guong');
  await form.getByRole('checkbox',{name:'Cánh Acrylic bóng gương'}).check();
  await form.getByRole('button',{name:'Lưu quy cách'}).click();
  const expected = 'Plywood 18mm phủ Laminate; Cánh Acrylic bóng gương';
  assert.equal(await field.inputValue(),expected);
  assert.equal(await page.evaluate(() => sheet.groups[0].rows[0].options[0].finish),expected);
  await page.locator('[data-row="g1-r1"] textarea[data-field=note]').click();
  assert.ok(await choices.count() >= 15);
  await form.getByRole('checkbox',{name:'Chốt chiều vân theo cánh tủ'}).waitFor();
  await page.keyboard.press('Escape');
  const library = await page.evaluate(() => materialSuggestionLibrary.map(group => [group.spec.length,group.note.length+materialNoteCommon.length]));
  assert.ok(library.length >= 16);
  assert.ok(library.every(([spec,note]) => spec >= 15 && spec <= 30 && note >= 15 && note <= 30));
};

cases['12.6'] = async page => {
  await page.setViewportSize({width:1550,height:900});
  await openMaterials(page);
  const order = root => root.locator('thead th[data-column]').evaluateAll(cells => cells.map(cell => cell.dataset.column));
  const work = page.locator('#materials .sheet-grid');
  const original = await order(work);
  const from = work.locator('[data-column-drag=qty]');
  const target = work.locator('th[data-column=render]');
  await from.dragTo(target,{targetPosition:{x:5,y:10}});
  const moved = await order(work);
  assert.equal(moved.indexOf('qty')+1,moved.indexOf('render'));
  await page.waitForFunction(async () => {
    const {viewSettings} = await fetch('/api/materials/preferences').then(res => res.json());
    const order = viewSettings.columnOrder || [];
    return order.includes('qty') && order.indexOf('qty')+1 === order.indexOf('render');
  });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await work.waitFor();
  assert.deepEqual(await order(work),moved);
  const form = await openImageScope(page);
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('#stats-copy').waitFor();
  assert.deepEqual(await order(page.locator('#print-sheet')),moved.filter(key => key !== 'actions'));
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Về mặc định',exact:true}).click();
  assert.deepEqual(await order(work),original);
};

cases['12.7'] = async page => {
  const schedule = await page.request.get('/api/schedule').then(response => response.json());
  const tasks = [
    {id:'late-paint',title:'Thi công sơn bả',calendarId:'c1',startDate:'2026-11-25',endDate:'2026-11-26'},
    {id:'early-paint',title:'Thi công sơn bả',calendarId:'c1',startDate:'2026-11-12',endDate:'2026-11-13'},
    {id:'tile',title:'Lát gạch phòng khách',calendarId:'c1',startDate:'2026-11-10',endDate:'2026-11-11'}
  ];
  const saved = await page.request.post('/api/schedule',{data:{_baseVersion:schedule.version,tasks}});
  assert.equal(saved.status(),200);
  await openMaterials(page);
  const group = page.locator('[data-group="g1"]');
  const group2 = page.locator('[data-group="g2"]');
  await group.locator('[data-field=groupName]').fill('Sơn tường');
  await group.locator('[data-field=groupName]').blur();
  assert.equal(await group.locator('[data-field=taskId]').inputValue(),'early-paint');
  await group.getByText(/tự động \(độ khớp \d+%\)/).waitFor();
  await group2.locator('[data-field=groupName]').fill('Gạch ốp lát');
  await group2.locator('[data-field=groupName]').blur();
  assert.equal(await group2.locator('[data-field=taskId]').inputValue(),'tile');
  await group.locator('[data-field=taskId]').selectOption('late-paint');
  await page.locator('[data-action=relink-tasks]').click();
  await page.waitForFunction(() => document.querySelector('#save-label').dataset.saveState === 'saved');
  await openMaterials(page);
  assert.equal(await group.locator('[data-field=taskId]').inputValue(),'late-paint');
  assert.equal(await group.locator('.material-auto-link').count(),0);
  assert.equal(await group2.locator('[data-field=taskId]').inputValue(),'tile');
  const timeline = await page.request.get('/api/materials/timeline').then(response => response.json());
  assert.ok(timeline.badges.some(badge => badge.taskId === 'tile'));
};

function viewPosition(page) {
  return page.locator('.sheet-scroll').evaluate(el => ({top:el.scrollTop,left:el.scrollLeft,page:window.scrollY}));
}
cases['rd'] = async page => {
  // Chế độ R&D (admin): bật từ menu tài khoản, chọn thành phần -> góp ý, ghim số, gom nhiều trang, copy prompt
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/thong-ke',{waitUntil:'domcontentloaded'});
  await page.locator('tr[data-row=p1]').waitFor();
  await page.locator('.shell-rd-item:not([hidden])').waitFor({state:'attached'});
  await page.locator('.shell-user-chip').click();
  await page.locator('.shell-rd-item').click();
  await page.locator('.rd-panel').waitFor();
  // Đang chọn: bấm vào ô tìm kiếm không làm gì trên trang, chỉ mở hộp góp ý
  await page.locator('#tk-search').click();
  await page.locator('.rd-pop textarea').fill('Ô tìm kiếm rộng hơn');
  await page.locator('.rd-pop .rd-ok').click();
  await page.locator('.rd-pin').waitFor();
  // Tắt chọn -> dùng giao diện bình thường
  await page.locator('[data-rd=pick]').click();
  await page.locator('#tk-search').fill('abc');
  assert.equal(await page.locator('#tk-search').inputValue(),'abc');
  // Sang trang khác vẫn còn chế độ + góp ý
  await page.goto('/tools',{waitUntil:'domcontentloaded'});
  await page.locator('.rd-panel').waitFor();
  await page.locator('.home-tile').nth(1).locator('strong').click();
  await page.locator('.rd-pop [data-act=up]').click();
  assert.match(await page.locator('.rd-target').innerText(),/a\.home-tile:nth-of-type\(2\)/,'Khối cha = thẻ thứ 2, có số thứ tự');
  await page.locator('.rd-pop textarea').fill('Thẻ này đổi màu');
  await page.locator('.rd-pop textarea').press('Control+Enter');
  assert.equal(new URL(page.url()).pathname,'/tools','Bấm khi đang chọn không chuyển trang');
  const text = await page.evaluate(() => GDHomeRd.prompt());
  assert.match(text,/## Trang \/thong-ke[\s\S]*Ô tìm kiếm rộng hơn[\s\S]*#tk-search/);
  assert.match(text,/## Trang \/tools[\s\S]*2\. Thẻ này đổi màu[\s\S]*Quản lý dự án/);
  // Xoá hết khi đang ở chế độ chọn: hộp xác nhận bấm được (trước đây bị chặn, web đơ)
  if (await page.locator('[data-rd=pick][aria-pressed=false]').count()) await page.locator('[data-rd=pick]').click();
  await page.locator('[data-rd=clear]').click();
  await page.locator('dialog.gd-ask [data-ask="cancel"]').click();
  assert.equal(await page.locator('dialog.gd-ask[open]').count(),0,'Huỷ đóng được hộp xác nhận');
  await page.locator('[data-rd=clear]').click();
  await page.locator('dialog.gd-ask [data-ask="ok"]').click();
  await page.waitForFunction(() => !JSON.parse(localStorage.getItem('gdhome_rd_notes') || '[]').length);
  await page.locator('[data-rd=exit]').click();
  assert.equal(await page.locator('.rd-panel').count(),0);
  // Phiếu mẫu: có thanh tài khoản + bật R&D để góp ý; icon là SVG đơn sắc, không còn emoji
  await page.goto('/khao-sat/mau',{waitUntil:'domcontentloaded'});
  await page.locator('.ks-opt svg').first().waitFor();
  assert.equal(await page.locator('.ks-opt i').evaluateAll(list => list.filter(i => !i.querySelector('svg')).length),0,'Icon lựa chọn đều là SVG');
  await page.locator('.shell-rd-item:not([hidden])').waitFor({state:'attached'});
  await page.locator('.shell-user-chip').click();
  await page.locator('.shell-rd-item').click();
  await page.locator('.rd-panel').waitFor();
  await page.locator('[data-rd=exit]').click();
};

cases['home-nhom'] = async page => {
  // Tùy chỉnh (admin): mở menu không làm trang rộng ra; Sắp xếp trang chủ tạo nhóm mới (hàng mới có tên), kéo ô vào nhóm, lưu cho mọi người
  await page.route('**/api/access', r => r.fulfill({json:{isAdmin:true}}));
  await page.setViewportSize({width:2752,height:991});
  await page.goto('/tools',{waitUntil:'domcontentloaded'});
  await page.locator('.home-custom-btn').click();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),'Mở Tùy chỉnh không hiện thanh cuộn ngang');
  const width0 = await page.evaluate(() => document.documentElement.clientWidth);
  await page.locator('.home-custom [data-act=arrange]').click();
  // Kéo ô cuối vào dải ＋ dưới nhóm đầu: thành hàng mới riêng (nhóm tên trống)
  const lastHref = await page.locator('.home-tile').last().getAttribute('href');
  await page.locator('.home-tile').last().dragTo(page.locator('.home-new-row').first());
  assert.equal(await page.locator('.home-group-title').count(), 5, 'Thả vào dải ＋ tạo hàng mới');
  assert.equal(await page.locator('.home-group-title.is-blank + .home-row .home-tile').first().getAttribute('href'), lastHref);
  await page.locator('.is-blank .home-group-del').click();
  await page.locator('[data-arr=group]').click();
  await page.keyboard.type('Nhóm thử');
  assert.equal(await page.evaluate(() => document.documentElement.clientWidth), width0, 'Bật sắp xếp / thêm nhóm không làm trang xô ngang');
  const tile = page.locator('.home-tile').last(), href = await tile.getAttribute('href');
  await page.setViewportSize({width:2752,height:1700});   // cả nguồn lẫn đích trong khung nhìn: kéo thả giả lập không cuộn giữa chừng được
  await tile.dragTo(page.locator('.home-row.is-empty'));
  await page.setViewportSize({width:2752,height:991});
  await page.locator('[data-arr=save]').click();
  await page.locator('.home-arrange-bar').waitFor({state:'detached'});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => document.querySelectorAll('.home-group-title').length === 5);
  assert.equal(await page.locator('.home-group-name').last().inputValue(),'Nhóm thử');
  assert.equal(await page.locator('.home-row').last().locator('.home-tile').first().getAttribute('href'),href,'Ô đã kéo nằm trong nhóm mới');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),'Không tràn ngang');
  if (process.env.GD8_SHOTS) await page.screenshot({path: path.join(process.env.GD8_SHOTS,'home-nhom-2752.png')});
  // Mặc định: về 4 nhóm
  await page.locator('.home-custom-btn').click();
  await page.locator('.home-custom [data-act=arrange]').click();
  await page.locator('[data-arr=reset]').click();
  await page.locator('[data-arr=save]').click();
  await page.locator('.home-arrange-bar').waitFor({state:'detached'});
  assert.deepEqual(await page.$$eval('.home-group-name', list => list.map(x => x.value)),['Dự án','Thiết kế','Thi công','Dữ liệu chung']);
};
cases['home'] = async page => {
  // Trang chủ: 4 nhóm công cụ đúng thứ tự, menu cùng nhóm + Thư viện vật liệu, logo về trang chủ, ảnh bìa, đổi nền; /du-lieu là trang riêng; gộp dự án
  const order = ['/thong-ke','/du-an','/','/mau-tra-loi','/ve-hien-trang','/bo-tri','/bang-trang','/ban-ve-tu','/so-sanh','/chot-ma','/giao-viec','/nhan-su','/tool-nho'];   // Thư viện vật liệu (/du-lieu): mở từ Chốt mã hoặc menu, không có ô ở trang chủ
  for (const width of [1280,1440,1920,2560]) {
    await page.setViewportSize({width,height:900});
    await page.goto('/tools',{waitUntil:'domcontentloaded'});
    await page.locator('.home-tile').first().waitFor();
    assert.deepEqual(await page.$$eval('.home-row', rows => rows.map(r => r.querySelectorAll('.home-tile').length)),[4,4,1,2,2]);
    assert.deepEqual(await page.$$eval('.home-group-name', list => list.map(x => x.value)),['Dự án','Thiết kế','Thi công','Dữ liệu chung']);
    assert.deepEqual(await page.$$eval('.home-tile', a => a.map(x => x.getAttribute('href'))),order);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),'Không tràn ngang ở ' + width);
  }
  assert.equal(await page.locator('#projects').count(),0,'Bỏ danh sách Dự án của tôi');
  await page.locator('.gd-tools-menu summary').click();
  assert.deepEqual(await page.$$eval('.gd-menu-group a', a => a.map(x => x.getAttribute('href'))),order.toSpliced(11,0,'/du-lieu'));
  await page.keyboard.press('Escape');
  // Ảnh bìa (chế độ không đăng nhập = 1 tài khoản, được sửa)
  await page.locator('.home-cover-actions:not([hidden])').waitFor();
  const cover = 'data:image/png;base64,' + imageFixture;
  await page.evaluate(c => GDHomeShell.api('/api/home',{method:'POST',body:{cover:c}}),cover);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => document.querySelector('#home-cover').classList.contains('has-image'));
  await page.locator('.shell-tone summary').click();
  await page.locator('[data-tone-pick=sage]').click();
  await page.reload({waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('[data-tone-pick=sage]').getAttribute('aria-pressed'),'true','Tone nhớ trên máy');
  await page.locator('.gd-tools-menu summary').click();
  assert.match(await page.locator('.gd-tools-menu nav').evaluate(n => getComputedStyle(n).boxShadow),/\d{3,}px/,'Menu mở làm tối nền');
  assert.equal(await page.locator('.gd-tools-menu nav svg').count(),16,'Icon đơn sắc SVG');
  await page.keyboard.press('Escape');
  // Logo ở trang khác về trang chủ
  await page.goto('/thong-ke',{waitUntil:'domcontentloaded'});
  await page.locator('tr[data-row=p1]').waitFor();
  assert.equal(await page.locator('.app-logo').getAttribute('href'),'/tools');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.tone),'sage','Tone chọn ở trang chủ áp cho trang khác');
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor),'rgb(238, 243, 238)');
  // Gộp dự án qua nút ⋯
  await page.locator('[data-mode=table]').click();
  const before = await page.evaluate(() => GDHomeShell.api('/api/project-hub/overview'));
  if (before.projects.length > 1) {
    const [src, dst] = before.projects;
    const row = page.locator(`tr[data-row="${src.id}"]`);
    await row.hover();
    await row.locator('[data-more]').click();
    await page.locator('.tk-dialog [data-target]').selectOption(dst.id);
    await page.locator('.tk-dialog [data-merge]').click();
    await page.locator('.gd-ask button', {hasText: 'Gộp'}).last().click();
    await page.waitForFunction(async id => !(await GDHomeShell.api('/api/project-hub/overview')).projects.some(p => p.id === id), src.id);
  }
  // Tìm không dấu
  await page.locator('#tk-search').fill('du an');
  // Dữ liệu dùng chung là trang riêng, không có nút đóng
  await page.goto('/du-lieu',{waitUntil:'domcontentloaded'});
  const library = page.locator('.asset-library-dialog.is-page');
  await library.waitFor();
  assert.equal(await library.locator('.close-dialog').count(),0);
  await page.mouse.click(5,300);
  assert.ok(await library.isVisible(),'Bấm ra ngoài không đóng trang');
  // Điện thoại: thanh trên xuống hàng (không đè trang), menu GD HOME Tools nằm gọn trong màn, trang không bị rộng ra
  await page.setViewportSize({width:390,height:844});
  await page.goto('/thong-ke',{waitUntil:'domcontentloaded'});
  await page.locator('.shell-account').waitFor();
  const overlap = await page.evaluate(() => { const h = document.querySelector('.app-header').getBoundingClientRect(); return [...document.querySelectorAll('.app-header *')].some(el => el.getBoundingClientRect().bottom > h.bottom + 1 && el.offsetParent && !el.closest('nav,details[open] > *:not(summary)')); });
  assert.equal(overlap,false,'Nút trên thanh trên không tràn xuống trang');
  await page.locator('.gd-tools-menu summary').click();
  const box = await page.locator('.gd-tools-menu nav').boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 390,'Menu nằm trong màn điện thoại: ' + JSON.stringify(box));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),390,'Trang không bị rộng ra');
  await page.setViewportSize({width:1440,height:900});
};

cases['thong-ke'] = async page => {
  // Bảng thống kê dự án: cột tự từ Lịch, sửa ô lưu server, nhập HĐTK (dán chữ) tạo dự án + mốc, nhập CSV Notion
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/thong-ke', {waitUntil: 'domcontentloaded'});
  const row = page.locator('tr[data-row=p1]');
  await row.waitFor();
  const [tkSide, tkWrap] = await Promise.all(['#tk-sidebar', '#tk-wrap'].map(x => page.locator(x).boundingBox()));
  assert.ok(tkSide.width === 260 && tkSide.x + tkSide.width <= tkWrap.x, 'Khung chuẩn: thanh bên trái 260px');
  assert.equal(await page.locator('.app-header [data-undo]').count(), 1, '↶ ↷ trên thanh tiêu đề');
  assert.equal(await page.locator('.tk-sec[data-sec=tk] tr[data-row=p1]').count(),1,'Mặc định Theo phần: dự án thiết kế nằm ở phần THIẾT KẾ');
  await page.locator('[data-mode=table]').click();
  assert.match(await row.getAttribute('class'),/is-late/,'Dòng có việc trễ hạn tô đỏ');
  assert.match(await row.locator('[data-f=designer3d]').innerText(),/tự: GD-NHẬT/,'Người làm 3D tự từ Lịch');
  assert.match(await row.locator('.tk-col-deadlineLabel').innerText(),/3D/);
  assert.match(await row.locator('.tk-pay').innerText(),/chờ thu 5\.000\.000/);
  assert.equal(await row.locator('[data-f=designValue]').getAttribute('placeholder'),'25.000.000');
  const overview = () => page.evaluate(() => GDHomeShell.api('/api/project-hub/overview'));
  const until = async (test, message) => { for (let i = 0; i < 50; i++) { if (test(await overview())) return; await page.waitForTimeout(100); } throw new Error(message); };
  const sup = o => o.projects.find(p => p.id === 'p1').profile.supervisor;
  // Cột Người = thẻ màu: gõ tên mới + Enter tạo lựa chọn, Esc đóng và lưu
  await row.locator('[data-f=supervisor]').click();
  await page.locator('.tk-pop [data-q]').fill('GD - ĐỨC BÉ');
  await page.locator('.tk-pop [data-q]').press('Enter');
  await page.locator('.tk-pop [data-q]').press('Escape');
  await until(o => sup(o) === 'GD - ĐỨC BÉ', 'Lưu người giám sát');
  assert.match(await row.locator('[data-f=supervisor] .tk-tag').innerText(),/GD - ĐỨC BÉ/);
  // Hoàn tác / làm lại
  await page.locator('[data-undo]').click();
  await until(o => !sup(o), 'Hoàn tác xoá giám sát');
  await page.locator('[data-redo]').click();
  await until(o => sup(o) === 'GD - ĐỨC BÉ', 'Làm lại');
  // Đổi màu + đổi tên lựa chọn: đổi luôn trong mọi dự án
  await row.locator('[data-f=supervisor]').click();
  await page.locator('.tk-pop [data-edit="GD - ĐỨC BÉ"]').click();
  await page.locator('.tk-pop [data-color=green]').click();
  await page.locator('.tk-pop [data-rename-opt]').fill('GD - ĐỨC');
  await page.locator('.tk-pop [data-back]').click();
  await until(o => sup(o) === 'GD - ĐỨC' && o.tableSchema.options?.supervisor?.some(x => x.name === 'GD - ĐỨC' && x.color === 'green'), 'Đổi tên + màu lựa chọn');
  await page.keyboard.press('Escape');
  assert.match(await row.locator('.tk-col-daysLeft').innerText(),/ngày|Hôm nay/,'Cột Số ngày còn');
  // Cột: thêm thuộc tính riêng (Chọn 1), điền giá trị, chỉnh độ rộng, kéo đổi chỗ – lưu trên server
  await page.locator('.tk-cols summary').click();
  await page.locator('.tk-col-add [name=label]').fill('Hướng nhà');
  await page.locator('.tk-col-add [name=type]').selectOption('select');
  await page.locator('.tk-col-add [name=options]').fill('Đông, Tây');
  await page.locator('.tk-col-add button').click();
  await page.locator('.tk-cols summary').click();
  await row.locator('button[data-f^="c_"]').click();
  await page.locator('.tk-pop [data-pick="Tây"]').click();
  await until(o => Object.values(o.projects.find(p => p.id === 'p1').profile.custom || {}).includes('Tây') && o.tableSchema.custom.length, 'Lưu cột riêng + giá trị');
  assert.deepEqual((await overview()).tableSchema.custom.map(c => [c.label, c.type, c.options]), [['Hướng nhà', 'select', ['Đông', 'Tây']]]);
  await page.locator('#tk-wrap').evaluate(wrap => { wrap.scrollLeft = 0; });   // ô cột riêng ở cuối bảng đã cuộn sang phải
  const handle = await page.locator('th[data-sort=address] .tk-resize').boundingBox();
  await page.mouse.move(handle.x + 3, handle.y + 10); await page.mouse.down();
  await page.mouse.move(handle.x + 103, handle.y + 10, {steps: 5}); await page.mouse.up();
  await page.locator('th[data-sort=phone]').dragTo(page.locator('th[data-sort=address]'), {targetPosition: {x: 4, y: 10}});
  await until(o => {
    const cols = o.tableSchema.columns, keys = cols.filter(c => !c.hidden).map(c => c.key);
    return keys.indexOf('phone') < keys.indexOf('address') && cols.find(c => c.key === 'address')?.width > 150;
  }, 'Lưu thứ tự + độ rộng cột');
  assert.deepEqual(await page.$$eval('thead th', ths => ths.slice(0, 3).map(th => th.dataset.sort)), ['project', 'phone', 'address']);
  // Nhập HĐTK bằng dán chữ
  await page.locator('[data-shell-slot=primary]').click();
  await page.locator('.tk-dialog textarea').fill(['HỢP ĐỒNG THIẾT KẾ NỘI THẤT','Số: HDKT/GD-TK/02032026','Hôm nay, ngày 02 tháng 03 năm 2026, tại văn phòng',
    'ĐẠI DIỆN BÊN A\t: CHỦ ĐẦU TƯ','Đại diện\t: Ông Trần Thử','Điện thoại\t: 0900000001','ĐẠI DIỆN BÊN B\t: CÔNG TY GD',
    '- cho bên A có địa chỉ tại Căn 2, Tòa Thử','- Khối lượng thiết kế : 80 m2   Đơn giá thiết kế: 200.000 VNĐ',
    '- Đợt 1: Ngay sau khi 2 bên ký kết hợp đồng này, Bên A đặt cọc cho Bên B số tiền là: 8.000.000 VNĐ',
    ' Sau 10 ngày làm việc kể từ ngày ký hợp đồng và chốt layout mặt bằng, bên B trình cho bên A phương án thiết kế phối cảnh 3D lần 01.',
    ' Thời gian triển khai và bàn giao hồ sơ kỹ thuật chi tiết nội thất: 08 ngày kể từ ngày thống nhất'].join('\n'));
  await page.locator('.tk-dialog [data-read]').click();
  const form = page.locator('.tk-contract-form');
  assert.equal(await form.locator('[name=project]').inputValue(),'Anh Trần Thử');
  assert.equal(await form.locator('.tk-ms tbody tr').count(),2);
  await form.locator('.tk-actions button').click();
  await page.locator('.tk-dialog').waitFor({state:'detached'});
  const added = page.locator('tr', {has: page.locator('input[value="Anh Trần Thử"]')});
  await added.waitFor();
  assert.equal(await added.locator('[data-f=signedAt]').inputValue(),'2026-03-02');
  const schedule = (await page.evaluate(() => GDHomeShell.api('/api/schedule'))).data;
  assert.deepEqual(schedule.tasks.filter(t => /TRẦN THỬ/.test(t.title)).map(t => t.title.split(' - ')[0]),['3D','HSKT']);
  // Nhập CSV Notion: 1 dự án trùng tên (điền ô trống), 1 dự án mới
  const csv = '﻿DỰ ÁN,VỊ TRÍ,NGÀY KÍ HĐTK,TRẠNG THÁI 3D,ĐƠN GIÁ TK,DIỆN TÍCH,CHECK ĐỒ,MÃ VL,LOẠI NHÀ\n' +
    '"Căn hộ mẫu GĐ8","Vị trí khác","14/11/2026","ĐÃ CHỐT",300K,120,Yes,In progress,Chung cư\n"Chị Notion Mới","Ngõ 1, Hà Nội","November 5, 2026","XONG LẦN 1",250K,92,No,Not started,Biệt thự\n';
  await page.locator('summary', {hasText:'Nhập'}).click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'),page.locator('.hdr-menu-item[data-act=csv]').click()]);
  await chooser.setFiles({name:'notion.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await page.locator('.tk-dialog [data-go]').click();
  await page.locator('.tk-dialog').waitFor({state:'detached'});
  const fresh = page.locator('tr', {has: page.locator('input[value="Chị Notion Mới"]')});
  await fresh.waitFor();
  assert.equal(await fresh.locator('[data-f=signedAt]').inputValue(),'2026-11-05');
  assert.equal(await fresh.locator('[data-f=status3d]').innerText(),'Xong lần 1');
  assert.equal(await fresh.locator('[data-f=designPrice]').innerText(),'250.000','Đơn giá TK dạng chọn vẫn hiện số tiền');
  const loai = (await overview()).tableSchema.custom.find(c => c.label === 'LOẠI NHÀ');
  assert.equal(await page.evaluate(() => GDHomeThongKe.csvValue('stage', 'XONG THIẾT KẾ')), 'TK xong chưa QT', 'Trạng thái Notion XONG THIẾT KẾ vào phần TK xong chưa QT');
  assert.ok(loai, 'Cột Notion lạ thành cột riêng');
  assert.equal(await fresh.locator(`[data-f="${loai.id}"]`).inputValue(),'Biệt thự');
  assert.equal(await row.locator('[data-f=address]').inputValue(),'Căn 1, Tòa Mẫu','Không ghi đè ô đã có');
  assert.equal(await row.locator('[data-f=status3d]').innerText(),'Đã chốt');
  assert.equal(await row.locator('[data-f=checkDo]').isChecked(),true);
  // Kanban: kéo thẻ sang cột Thi công
  await page.locator('[data-mode=board]').click();
  await page.locator('.tk-card[data-row=p1]').dragTo(page.locator('.tk-lane[data-lane="Thi công"]'));
  await until(o => o.projects.find(p => p.id === 'p1').profile.stage === 'Thi công', 'Kéo thẻ Kanban đổi giai đoạn');
  // Cột Kanban Thi công cùng màu phần THI CÔNG; tuỳ chỉnh thẻ: thêm SĐT, sắp xếp theo tên
  assert.equal(await page.locator('.tk-lane[data-lane="Thi công"]').evaluate(el => el.style.getPropertyValue('--lane')),'#D06D4E','Màu cột theo màu phần');
  await page.locator('[data-card-cfg]').click();
  await page.locator('.tk-dialog .tk-sec-list input[value=phone]').check();
  await page.locator('.tk-dialog [data-sort-key]').selectOption('project');
  await page.locator('.tk-dialog').press('Escape');
  assert.ok(await page.locator('.tk-card[data-row=p1] [data-f=phone]').count() === 1,'Thẻ hiện trường vừa tick');
  assert.match(await page.locator('.tk-board-bar').innerText(),/Sắp xếp: Dự án/);
  // Tuỳ chỉnh thẻ: ẩn cột Kanban Tạm dừng
  await page.locator('[data-card-cfg]').click();
  await page.locator('.tk-dialog [data-lane][value="Tạm dừng"]').uncheck();
  await page.locator('.tk-dialog').press('Escape');
  assert.equal(await page.locator('.tk-lane[data-lane="Tạm dừng"]').count(),0,'Ẩn cột Kanban');
  assert.equal(await page.locator('.tk-lane[data-lane="Thi công"]').count(),1);
  // Rê chuột vào ô ngày: hiện ngày âm
  await page.locator('[data-mode=table]').click();
  const dateInput = page.locator('tr[data-row=p1] input[type=date]').first();
  await dateInput.fill('2026-02-17');
  await dateInput.hover();
  assert.equal(await page.locator('.gd-lunar-tip').innerText(),'Âm lịch 1/1','Ngày âm khi rê chuột (Tết 2026)');
  // Theo phần: p1 sang phần THI CÔNG; chọn cột riêng cho phần THI CÔNG
  await page.locator('[data-mode=sections]').click();
  await page.locator('.tk-sec[data-sec=tc] tr[data-row=p1]').waitFor();
  await page.locator('[data-sec-cols=tc]').click();
  await page.locator('.tk-dialog .tk-sec-list input[value=address]').uncheck();
  await page.locator('.tk-dialog').press('Escape');
  await until(o => o.tableSchema.sections?.tc?.hidden?.includes('address'), 'Lưu cột hiện riêng phần THI CÔNG');
  assert.equal(await page.locator('.tk-sec[data-sec=tc] th[data-sort=address]').count(),0);
  // ⚙ của phần: thêm thuộc tính mới kiểu Ngày, hiện luôn trong phần
  await page.locator('[data-sec-cols=tc]').click();
  await page.locator('.tk-dialog .tk-col-add [name=label]').fill('Ngày bàn giao');
  await page.locator('.tk-dialog .tk-col-add [name=type]').selectOption('date');
  await page.locator('.tk-dialog .tk-col-add button').click();
  await until(o => o.tableSchema.custom.some(c => c.label === 'Ngày bàn giao' && c.type === 'date'), 'Thêm cột từ ⚙ của phần');
  await page.locator('.tk-dialog').press('Escape');
  assert.equal(await page.locator('.tk-sec[data-sec=tc] th', {hasText: 'Ngày bàn giao'}).count(),1,'Cột mới hiện trong phần');
  assert.equal(await page.locator('.tk-sec.is-collapsed:not(.is-empty) .tk-sec-side').first().evaluate(el => getComputedStyle(el).backgroundImage.startsWith('linear-gradient')),true,'Thanh thu gọn 2 tông');
  assert.equal(await page.locator('.tk-sec[data-sec=tk] th[data-sort=address]').count(),1,'Phần khác vẫn hiện cột');
  assert.deepEqual(await page.$$eval('.tk-sec', ss => ss.slice(0, 2).map(s => s.dataset.sec)), ['tc', 'tk'], 'Thiết kế ngay dưới Thi công');
  // Xoá dự án: ⋯ ở ô Dự án, gõ đúng tên
  await page.locator('[data-mode=table]').click();
  const gone = page.locator('tr', {has: page.locator('input[value="Chị Notion Mới"]')});
  await gone.hover();
  await gone.locator('[data-more]').click();
  await page.locator('.tk-dialog [data-confirm]').fill('Chị Notion Mới');
  await page.locator('.tk-dialog [data-delete]').click();
  await until(o => !o.projects.some(p => p.name === 'Chị Notion Mới'), 'Xoá dự án');
};

cases['mau-tra-loi'] = async page => {
  // Mẫu trả lời khách: đổi xưng hô, xem trước thay biến, sửa mẫu lưu server, tải lại vẫn còn
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/mau-tra-loi',{waitUntil:'domcontentloaded'});
  await page.locator('.mt-item[data-id=chao]').waitFor();
  await page.locator('.mt-item[data-id=chao]').click();
  assert.match(await page.locator('#mt-preview').innerText(),/^Em chào chị - em Đức/);
  await page.locator('#mt-kh [data-kh=anh]').click();
  assert.match(await page.locator('#mt-preview').innerText(),/^Em chào anh - em Đức/);
  await page.locator('#mt-kh [data-kh=em]').click();
  assert.match(await page.locator('#mt-preview').innerText(),/^Anh chào em - anh Đức/);
  await page.locator('#mt-kh [data-kh=anh]').click();
  await page.locator('.mt-item[data-id=note-thiet-bi]').click();
  await page.locator('#mt-checks input[data-i="0"]').uncheck();
  assert.doesNotMatch(await page.locator('#mt-preview').innerText(),/Robot hút bụi/);
  await page.locator('.mt-item[data-id=chao]').click();
  await page.locator('[data-act=edit]').click();
  await page.locator('#mt-form [name=title]').fill('Chào khách mới (đã sửa)');
  await page.locator('#mt-form button[type=submit]').click();
  await page.locator('.mt-item[data-id=chao] .mt-tag').waitFor();
  const saved = () => page.evaluate(() => GDHomeShell.api('/api/reply-templates'));
  assert.equal((await saved()).items[0].title,'Chào khách mới (đã sửa)');
  await page.reload({waitUntil:'domcontentloaded'});
  assert.match(await page.locator('.mt-item[data-id=chao] strong').innerText(),/Chào khách mới \(đã sửa\)/);
  await page.locator('.mt-item[data-id=chao]').click();
  await page.locator('[data-act=reset]').click();
  await page.locator('.mt-item[data-id=chao] strong').filter({hasText:'Lời chào nhận dự án'}).waitFor();
  assert.deepEqual((await saved()).items,[]);
  // Khách xưng "em": không kết câu bằng "ạ"
  await page.locator('#mt-kh [data-kh=em]').click();
  assert.match(await page.locator('#mt-preview').innerText(),/nhà mình nhé$/);
  await page.locator('#mt-kh [data-kh=chị]').click();
  assert.match(await page.locator('#mt-preview').innerText(),/nhà mình ạ$/);
  // Tìm không dấu
  await page.locator('#mt-search').fill('loi chao nhan du an');
  await page.locator('.mt-item[data-id=chao]').waitFor();
  assert.equal(await page.locator('.mt-item').count(),1);
  await page.locator('#mt-search').fill('');
  // Chuột phải: nhân bản rồi xoá (có xác nhận); Esc đóng menu
  await page.locator('.mt-item[data-id=chao]').click({button:'right'});
  await page.locator('.mt-menu').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.mt-menu').count(),0);
  await page.locator('.mt-item[data-id=chao]').click({button:'right'});
  await page.locator('.mt-menu button',{hasText:'Nhân bản'}).click();
  const copyItem = page.locator('.mt-item',{hasText:'(bản sao)'});
  await copyItem.waitFor();
  await copyItem.click({button:'right'});
  await page.evaluate(() => { window.GDHomeReply.state.saved.notes = {zones:[{id:'z1',name:'Ý tưởng',items:[]}]}; });
  await page.locator('.mt-menu button',{hasText:'Xoá mẫu'}).click();
  await page.locator('.gd-ask [data-ask=ok]').click();
  await copyItem.waitFor({state:'detached'});
  assert.deepEqual((await saved()).items,[]);
  assert.equal((await saved()).notes.zones[0].name,'Ý tưởng','xoá mẫu không được xoá theo Ghi chú chung');
  // Chuột phải nhóm: menu 3 mục; ý tick chọn: menu 3 mục
  await page.locator('#mt-groups button[data-g]:not([data-g=""])').first().click({button:'right'});
  assert.equal(await page.locator('.mt-menu button').count(),3);
  await page.keyboard.press('Escape');
  await page.locator('.mt-item[data-id=note-thiet-bi]').click();
  await page.locator('#mt-checks label').first().click({button:'right'});
  assert.deepEqual(await page.locator('.mt-menu button').allInnerTexts(),['Thêm ý','Sửa ý','Xoá ý']);
  await page.keyboard.press('Escape');
};

cases['khao-sat'] = async (page,{browser}) => {
  // Khảo sát khách: anh tạo link cho dự án p1 -> khách (ngữ cảnh riêng, màn điện thoại) chọn Nhà phố, tick vài ý, Gửi -> anh thấy "Đã gửi" + tóm tắt
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/mau-tra-loi',{waitUntil:'domcontentloaded'});
  await page.locator('.mt-tabs [data-tab=khao-sat]').click();
  await page.locator('#sv-project option[value=p1]').waitFor({state:'attached'});
  // Không chọn dự án: gõ tên tạm -> tạo dự án tạm (giai đoạn "Dự án tạm") + link
  await page.locator('#sv-temp').fill('Khách tạm GĐ8');
  await page.locator('#sv-create').click();
  await page.waitForFunction(() => /\/khao-sat\/[\w-]{20,}$/.test(document.getElementById('sv-link').value));
  const tempId = await page.locator('#sv-project').inputValue();
  assert.match(tempId,/^owner_/,'Tạo dự án tạm');
  assert.equal(await page.locator('#sv-temp-wrap').isHidden(),true);
  await page.locator('#sv-project').selectOption('p1');
  await page.waitForFunction(() => /Chưa tạo link/.test(document.getElementById('sv-status').textContent));
  await page.locator('#sv-create').click();
  await page.waitForFunction(() => /\/khao-sat\/[\w-]{20,}$/.test(document.getElementById('sv-link').value));
  const link = await page.locator('#sv-link').inputValue();
  assert.equal(link.startsWith(new URL(page.url()).origin),true);

  const context = await browser.newContext({baseURL:new URL(page.url()).origin,viewport:{width:390,height:844}});
  const guest = await context.newPage();
  guest.setDefaultTimeout(4000);
  const errors = [];
  guest.on('pageerror',error => errors.push(error.message));
  try {
    await guest.goto(link,{waitUntil:'domcontentloaded'});
    await guest.locator('.ks-opt').first().waitFor();
    assert.equal(await guest.locator('#ks-next').isDisabled(),true,'Chưa chọn loại nhà thì chưa qua được bước 1');
    await guest.locator('.ks-opt',{hasText:'Nhà phố'}).click();
    const next = guest.locator('#ks-next');
    for (let i = 0; i < 20 && (await guest.locator('.ks-title').innerText()) !== 'Nhà phố / biệt thự'; i++) await next.click();
    assert.equal(await guest.locator('.ks-title').innerText(),'Nhà phố / biệt thự');
    assert.equal(await guest.getByText('Nhà có mấy tầng').count(),1);
    assert.equal(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true,'Không tràn ngang trên điện thoại');
    await guest.locator('.ks-opt',{hasText:'Sẽ lắp thang máy'}).click();
    await guest.locator('.ks-opt',{hasText:'Tầng trên cùng rất nóng'}).click();
    for (let i = 0; i < 20 && (await next.innerText()) !== 'Gửi cho GD HOME'; i++) await next.click();
    await next.click();
    await guest.locator('.ks-thanks').waitFor();
    // mở lại link: câu trả lời còn, báo đã gửi
    await guest.goto(link,{waitUntil:'domcontentloaded'});
    await guest.locator('.ks-notice',{hasText:'đã gửi khảo sát'}).waitFor();
    assert.equal(await guest.locator('.ks-opt input:checked').count(),1);
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }

  await page.locator('#sv-refresh').click();
  await page.locator('#sv-status',{hasText:'Đã gửi lúc'}).waitFor();
  const summary = await page.locator('#sv-summary').textContent();
  assert.match(summary,/Loại công trình: Nhà phố/);
  assert.match(summary,/Thang máy: Sẽ lắp thang máy/);
  assert.match(summary,/Tầng trên cùng rất nóng/);
  // Bản dễ nhìn: thẻ theo nhóm, dòng câu hỏi | trả lời
  assert.ok(await page.locator('#sv-summary-view .sv-card').count() > 1,'Tóm tắt chia thẻ theo nhóm');
  assert.equal(await page.locator('#sv-summary-view dt',{hasText:'Thang máy'}).locator('xpath=following-sibling::dd[1]').innerText(),'Sẽ lắp thang máy');
  // Phiếu mẫu: mở được, không gọi API khảo sát
  const sampleContext = await browser.newContext({baseURL:new URL(page.url()).origin});
  const sample = await sampleContext.newPage();
  const calls = [];
  sample.on('request',r => { if (r.url().includes('/api/survey/')) calls.push(r.url()); });
  await sample.goto('/khao-sat/mau',{waitUntil:'domcontentloaded'});
  await sample.locator('.ks-opt').first().waitFor();
  assert.match(await sample.locator('#ks-project').innerText(),/Phiếu mẫu/);
  await sample.locator('.ks-opt',{hasText:'Nhà phố'}).click();
  // Nút Quay lại / Tiếp tục ở giữa màn hình
  const navMid = await sample.evaluate(() => { const a = document.getElementById('ks-back').getBoundingClientRect(), b = document.getElementById('ks-next').getBoundingClientRect(); return Math.abs((a.left + b.right) / 2 - innerWidth / 2); });
  assert.ok(navMid < 20,'Hai nút điều hướng ở giữa: lệch ' + navMid);
  // Tổng thể trước kĩ thuật; tích "Âm tủ" dưới Lò nướng thì Lò nướng tự được chọn
  const titles = [];
  for (let i = 0; i < 20 && (await sample.locator('.ks-title').innerText()) !== 'Bếp & phòng ăn'; i++) { titles.push(await sample.locator('.ks-title').innerText()); await sample.locator('#ks-next').click(); }
  assert.ok(titles.indexOf('Phong cách & màu sắc') < titles.indexOf('Kĩ thuật điện - nước - trần'),titles.join(' > '));
  const oven = sample.locator('.ks-optbox',{has:sample.locator('.ks-opt',{hasText:'Lò nướng'})});
  await oven.locator('.ks-sub',{hasText:'Âm tủ'}).click();
  assert.equal(await oven.locator('.ks-opt input').isChecked(),true,'Tích Âm tủ thì chọn luôn Lò nướng');
  // Âm tủ / Âm tường của tủ lạnh: chỉ 1
  const fridge = sample.locator('.ks-optbox',{has:sample.locator('.ks-opt',{hasText:'Tủ lạnh lớn'})});
  await fridge.locator('.ks-sub',{hasText:'Âm tủ'}).click();
  await fridge.locator('.ks-sub',{hasText:'Âm tường'}).click();
  assert.equal(await fridge.locator('.ks-sub input:checked').count(),1,'Âm tủ / Âm tường loại trừ nhau');
  // Nút không xê dịch khi đổi bước; thanh trượt nhảy về bước 2, chọn "Không nuôi" bỏ các ô khác
  const navX = () => sample.evaluate(() => ['ks-back','ks-next'].map(id => Math.round(document.getElementById(id).getBoundingClientRect().left)).join());
  const x1 = await navX();
  await sample.$eval('#ks-range',r => { r.value = 2; r.dispatchEvent(new Event('change',{bubbles:true})); });
  await sample.locator('.ks-title',{hasText:'Gia đình'}).waitFor();
  assert.equal(await navX(),x1,'Hai nút đứng yên khi đổi bước');
  await sample.locator('.ks-opt',{hasText:'Chó'}).click();
  await sample.locator('.ks-opt',{hasText:'Không nuôi'}).click();
  assert.equal(await sample.locator('input[name=thu_cung]:checked').count(),1,'Chọn "Không" thì bỏ các ô khác');
  // Bảng phòng ngủ: chọn số phòng -> P1 + các phòng cột, lựa chọn theo người ở
  for (let i = 0; i < 20 && (await sample.locator('.ks-title').innerText()) !== 'Phòng ngủ'; i++) await sample.locator('#ks-next').click();
  await sample.locator('.ks-opt',{hasText:'3 phòng'}).click();
  assert.equal(await sample.locator('.ks-room').count(),3);
  await sample.locator('[data-room="1"] [data-room-f=who]').selectOption('con_trai');
  assert.equal(await sample.locator('[data-room="1"] .ks-sub',{hasText:'Bàn học'}).count(),1,'Phòng con có bàn học');
  assert.equal(await sample.locator('[data-room="1"] .ks-sub',{hasText:'Phòng thay đồ'}).count(),0);
  // Làm lại từ đầu (chỉ phiếu mẫu)
  sample.once('dialog',d => d.accept());
  await sample.locator('#ks-reset').click();
  assert.equal(await sample.locator('#ks-main input:checked').count(),0,'Làm lại xoá hết câu trả lời');
  assert.deepEqual(calls,[],'Phiếu mẫu không đọc/ghi server');
  await sampleContext.close();
  assert.equal(await page.locator('.mt-tabs a[href="/khao-sat/mau"]').count(),1,'Có tab Phiếu mẫu');
  await page.locator('#sv-copy-msg').click();
  const info = await page.evaluate(() => GDHomeShell.api('/api/surveys/p1'));
  assert.equal(info.path,new URL(link).pathname);
  // Bỏ chọn dự án: hiện danh sách khách đã trả lời, bấm vào mở chi tiết
  await page.locator('#sv-project').selectOption('');
  await page.locator('#sv-list button[data-id=p1][data-state=sent]').waitFor();
  await page.locator('#sv-list button[data-id=p1]').click();
  await page.locator('#sv-summary-view',{hasText:'Nhà phố'}).waitFor();
};

async function openMaterials(page) {
  await page.goto('/chot-ma',{waitUntil:'domcontentloaded'});   // không chờ CDN ngoài (unpkg, fonts)
  await page.locator('#materials:not([inert])').waitFor();
  const listButton = page.getByRole('button',{name:'Bảng mẫu GĐ8',exact:true});
  const firstRow = page.locator('[data-row="g1-r1"]');
  await listButton.or(firstRow).first().waitFor();
  if (await listButton.isVisible()) await listButton.click();
  await page.locator('[data-row="g1-r1"]').waitFor();
}

cases['nhan-su'] = async page => {
  // Thông tin nhân viên: thêm người, chọn bộ phận / tạo chuyên môn mới, lưu server; TAG hiện trong cột Người bên Thống kê
  for (const width of [1280,1920,2560,390]) {
    await page.setViewportSize({width,height:900});
    await page.goto('/nhan-su',{waitUntil:'domcontentloaded'});
    await page.locator('#ns-wrap .tk-empty, #ns-wrap table').first().waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width,'Trang không rộng ra ở ' + width);
    if (width > 860) assert.equal((await page.locator('#ns-sidebar').boundingBox()).width, 260, 'Thanh bên trái 260px ở ' + width);
  }
  await page.setViewportSize({width:1440,height:900});
  await page.locator('[data-act=add]').click();
  const row = page.locator('#ns-wrap tbody tr').last();
  await row.locator('[data-f=name]').fill('Vũ Đình Khiêm');
  await row.locator('[data-f=tag]').fill('gd - khiêm');
  await row.locator('[data-f=birthday]').fill('2000-02-27');
  await row.locator('[data-f=startAt]').fill('2025-02-05');
  await row.locator('[data-f=startAt]').press('Tab');
  await row.locator('[data-pick=dept]').click();
  await page.locator('.tk-pop [data-opt="Thiết kế"]').click();
  await row.locator('[data-pick=skills]').click();
  await page.locator('.tk-pop [data-opt="3D"]').click();
  await page.locator('.tk-pop [data-q]').fill('Render AI');
  await page.locator('.tk-pop [data-q]').press('Enter');
  await page.keyboard.press('Escape');
  let saved;
  for (let i = 0; i < 30 && saved?.skills !== '3D, Render AI'; i++) { await page.waitForTimeout(300); saved = (await page.evaluate(() => GDHomeShell.api('/api/staff'))).items.at(-1); }
  assert.equal(saved.tag,'GD - KHIÊM','TAG viết hoa');
  assert.equal(saved.dept,'Thiết kế');
  assert.equal(saved.birthday,'2000-02-27','Sinh nhật lưu');
  assert.match(await row.locator('.ns-calc').first().innerText(),/năm|tháng/,'Thâm niên tự tính');
  if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'nhan-su.png')});
  // hoàn tác / làm lại: tạo lựa chọn mới là 1 bước; xoá người rồi hoàn tác; server nhận đúng bản
  { const undo = page.getByRole('button',{name:'Hoàn tác',exact:true}), redo = page.getByRole('button',{name:'Làm lại',exact:true}), skills = row.locator('[data-pick=skills]'), ready = () => page.locator('#save-status[data-save-state=saved]').waitFor();
    const n = await page.locator('#ns-wrap tbody tr').count();
    await undo.click(); assert.equal(await skills.innerText(),'3D','Bỏ cả thẻ vừa tạo'); await page.keyboard.press('Control+y'); assert.match(await skills.innerText(),/Render AI/); await ready();
    await row.locator('.tk-name').hover(); await row.locator('[data-del]').click(); await page.locator('dialog.gd-ask[open]').getByRole('button',{name:'Xoá'}).click(); await page.waitForFunction(k => document.querySelectorAll('#ns-wrap tbody tr[data-id]').length === k,n - 1); await ready();
    await page.keyboard.press('Control+z'); assert.equal(await row.locator('[data-f=name]').inputValue(),'Vũ Đình Khiêm'); assert.equal(await redo.isEnabled(),true); await ready();
    assert.equal((await page.evaluate(() => GDHomeShell.api('/api/staff'))).items.at(-1).skills,'3D, Render AI','Server có lại người vừa xoá');
    await row.locator('[data-f=note]').fill('ghi'); await page.keyboard.press('Control+z'); assert.equal(await row.locator('[data-f=name]').inputValue(),'Vũ Đình Khiêm','Đang gõ thì chỉ hoàn tác chữ'); await row.locator('[data-f=note]').fill(''); }
  // Thống kê: TAG nằm trong lựa chọn cột Người làm 3D
  await page.goto('/thong-ke',{waitUntil:'domcontentloaded'});
  await page.locator('tr[data-row=p1]').waitFor();
  await page.locator('[data-mode=table]').click();
  await page.locator('tr[data-row=p1] [data-f=designer3d]').click();
  await page.locator('.tk-pop [data-pick="GD - KHIÊM"]').waitFor();
  await page.keyboard.press('Escape');
};

cases['giao-viec'] = async page => {
  // Hoàn tác / làm lại: thêm, sửa, xoá nhà thầu và phiếu; nơi khác vừa sửa thì báo, không ghi đè
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/giao-viec',{waitUntil:'domcontentloaded'});
  await page.locator('#work-project-select option[value=p1]').waitFor({state:'attached'});
  const undo = page.getByRole('button',{name:'Hoàn tác',exact:true}), redo = page.getByRole('button',{name:'Làm lại',exact:true});
  const names = () => page.evaluate(async () => (await GDHomeShell.api('/api/work/overview')).contractors.map(c => c.name)), yes = () => page.locator('dialog.gd-ask[open] [data-ask=ok]').click();
  const on = b => b.and(page.locator(':enabled')).waitFor(), before = await names();
  assert.equal(await undo.isDisabled(),true);
  const save = async name => { await page.locator('#contractor-name').fill(name); await page.locator('#form-contractor [type=submit]').click(); await page.locator('#dialog-contractor').waitFor({state:'hidden'}); };
  await page.locator('#btn-add-contractor').click(); await save('Đội mẫu 1');
  await page.locator('[data-tab=contractors]').click();
  const card = text => page.locator('.contractor-card',{hasText:text});
  await card('Đội mẫu 1').locator('[data-action=edit-contractor]').click(); await save('Đội mẫu 2');
  await card('Đội mẫu 2').locator('[data-action=del-contractor]').click(); await yes(); await card('Đội mẫu').waitFor({state:'detached'});
  await undo.click(); await card('Đội mẫu 2').waitFor(); await on(undo); await page.keyboard.press('Control+z'); await card('Đội mẫu 1').waitFor(); await on(undo);
  await page.keyboard.press('Control+z'); await card('Đội mẫu').waitFor({state:'detached'}); await on(redo); assert.equal(await undo.isDisabled(),true); assert.deepEqual(await names(),before);
  await redo.click(); await card('Đội mẫu 1').waitFor(); await on(undo); assert.deepEqual(await names(),['Đội mẫu 1',...before]);
  // máy khác sửa đúng đội đó
  await page.evaluate(async () => { const c = (await GDHomeShell.api('/api/work/overview')).contractors[0]; await GDHomeShell.api('/api/work/contractors',{method:'POST',body:{...c,name:'Đội mẫu 9'}}); });
  await undo.click(); await card('Đội mẫu 9').waitFor(); await page.getByText('Chưa hoàn tác được').waitFor(); assert.equal((await names())[0],'Đội mẫu 9');
  await page.locator('[data-tab=assignments]').click(); await page.locator('#btn-add-assignment').click(); await page.locator('#assign-quantity').fill('12 bộ mẫu'); await page.locator('#assign-category').fill('Sơn bả'); await page.locator('#assign-project').selectOption('p1'); await page.locator('#assign-contractor').selectOption({index:1});
  await page.locator('#form-assignment [type=submit]').click(); const row = page.locator('#tbody-assignments tr',{hasText:'12 bộ mẫu'}); await row.waitFor();
  await row.locator('[data-action=del-assign]').click(); await yes(); await row.waitFor({state:'detached'}); await undo.click(); await row.waitFor();
  if (process.env.GD8_SHOTS) for (const width of [1440,390]) { await page.setViewportSize({width,height:900}); await page.waitForTimeout(300); await page.screenshot({path:path.join(process.env.GD8_SHOTS,'giao-viec-' + width + '.png')}); }
};

cases['rd-lift'] = async page => {
  // Hộp thoại modal đang mở: nút tài khoản vẫn bấm được, đóng hộp thì về chỗ cũ trên thanh trên
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/thong-ke',{waitUntil:'domcontentloaded'});
  await page.locator('.shell-user-chip').waitFor();
  const before = await page.locator('.shell-user-chip').boundingBox();
  await page.evaluate(() => { GDHomeShell.ask({title:'Thử',message:'Hộp thoại'}); });
  await page.locator('dialog.gd-ask[open]').waitFor();
  const after = await page.locator('.shell-user-chip').boundingBox();
  assert.ok(Math.abs(after.x - before.x) < 2 && Math.abs(after.y - before.y) < 2,'Nút giữ nguyên chỗ: ' + JSON.stringify([before,after]));
  const hit = await page.evaluate(({x,y}) => !!document.elementFromPoint(x,y)?.closest('.shell-user-chip'),{x:after.x + after.width / 2,y:after.y + after.height / 2});
  assert.ok(hit,'Nút tài khoản nằm trên hộp thoại');
  await page.locator('.shell-user-chip').click();
  assert.ok(await page.locator('.shell-account-dropdown').evaluate(d => d.open),'Mở được menu tài khoản khi hộp thoại đang mở');
  // Bật R&D ngay trong menu tài khoản khi hộp thoại đang mở, rồi chọn chữ trong hộp thoại để góp ý
  await page.locator('[data-shell-account-action=rd]').evaluate(b => { b.hidden = false; });
  await page.locator('[data-shell-account-action=rd]').click();
  await page.locator('.rd-panel').waitFor();
  await page.locator('dialog.gd-ask .gd-ask-message').click();
  await page.locator('.rd-pop textarea').fill('Chữ to hơn');
  await page.locator('.rd-pop [data-act=ok]').click();
  assert.match(await page.evaluate(() => GDHomeRd.prompt()),/Chữ to hơn\s+- Thành phần: `dialog[^`]*gd-ask-message`/,'Góp ý được thành phần trong hộp thoại');
  await page.locator('.rd-panel [data-rd=exit]').click();
  await page.evaluate(() => document.querySelector('dialog.gd-ask[open]')?.close());
  await page.waitForFunction(() => document.querySelector('.app-header .shell-account') && !document.querySelector('.gd-lift-holder'));
  assert.equal(await page.locator('.shell-user-chip').count(),1,'Chỉ 1 nút tài khoản');
};

cases['giao-dien'] = async page => {
  // Góp ý R&D 01/12/2026: Thư viện vật liệu mở từ Chốt mã; [Tùy chỉnh | tài khoản] một khối + tone bên cạnh; kéo thả trang chủ; giao diện tối thật
  const shots = process.env.GD8_SHOTS, shot = name => shots && page.screenshot({path: path.join(shots, name)});
  await page.route('**/api/access', route => route.fulfill({json: {isAdmin: true, tools: null, allTools: [], trialDays: 7, users: [], seen: {}}}));
  await page.goto('/chot-ma', {waitUntil: 'domcontentloaded'});
  assert.equal(await page.locator('#open-material-library').getAttribute('href'), '/du-lieu');
  assert.equal(await page.locator('#open-material-library').getAttribute('aria-label'), 'Thư viện vật liệu');   // ≤1440px chỉ còn biểu tượng
  await page.goto('/du-lieu', {waitUntil: 'domcontentloaded'});
  assert.match(await page.title(), /^Thư viện vật liệu/);
  for (const width of [1280, 1440, 1920, 2560, 390]) {
    await page.setViewportSize({width, height: 900});
    await page.goto('/tools', {waitUntil: 'domcontentloaded'});
    const custom = page.locator('.shell-account .home-custom');
    await custom.waitFor();
    const [c, chip, tone] = await Promise.all(['.home-custom summary', '.shell-user-chip', '.shell-tone summary'].map(sel => page.locator(sel).boundingBox()));
    assert.ok(Math.abs(c.x + c.width - chip.x) <= 1 && Math.abs(c.y - chip.y) <= 1 && Math.abs(c.height - chip.height) <= 1, 'Tùy chỉnh và tài khoản liền 1 khối ở ' + width + ': ' + JSON.stringify([c, chip]));
    assert.ok(tone.x + tone.width <= c.x + 1, 'Nút tone nằm cạnh khối');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Không tràn ngang ở ' + width);
    if (width === 1440) await shot('giao-dien-tools-1440.png');
  }
  await page.setViewportSize({width: 1440, height: 1700});   // đủ cao để thấy cả 4 nhóm, khỏi cuộn giữa lúc kéo
  // Sắp xếp trang chủ: kéo ô cuối lên đầu, Lưu, tải lại vẫn giữ; Mặc định trả về thứ tự gốc
  await page.locator('.home-custom summary').click();
  await page.locator('[data-act=arrange]').click();
  await page.locator('.home-arrange-bar').waitFor();
  const first = page.locator('.home-tile').first(), last = page.locator('.home-tile').last();
  const lastHref = await last.getAttribute('href');
  await last.dragTo(first, {targetPosition: {x: 10, y: 20}});
  assert.equal(await page.locator('.home-tile').first().getAttribute('href'), lastHref, 'Kéo thả đổi thứ tự');
  await page.locator('[data-arr=save]').click();
  await page.locator('.home-arrange-bar').waitFor({state: 'detached'});
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.waitForFunction(h => document.querySelector('.home-tile')?.getAttribute('href') === h, lastHref);
  await page.locator('.home-custom summary').click();
  await page.locator('[data-act=arrange]').click();
  await page.locator('[data-arr=reset]').click();
  await page.locator('[data-arr=save]').click();
  await page.waitForFunction(() => document.querySelector('.home-tile')?.getAttribute('href') === '/thong-ke');
  // Dữ liệu trao đổi: cột menu trái, nhóm mẫu dịch sang phải; mỗi mục là 1 kho riêng
  await page.goto('/mau-tra-loi', {waitUntil: 'domcontentloaded'});
  assert.match(await page.locator('.app-logo span').innerText(), /Dữ liệu trao đổi/);
  await page.locator('.mt-item').first().waitFor();
  // Khung chuẩn kiểu Lịch: menu + nhóm mẫu trong thanh bên trái 260px cuộn riêng, danh sách mẫu ở vùng nội dung
  const [bar, nav, side, list] = await Promise.all(['#mt-sidebar', '#mt-nav', '.mt-side', '.mt-list'].map(s => page.locator(s).boundingBox()));
  assert.ok(bar.width === 260 && nav.y < side.y && bar.x + bar.width <= list.x, 'Thanh bên trái chứa menu + nhóm mẫu: ' + JSON.stringify([bar, nav, side, list]));
  assert.equal(await page.locator('#mt-sidebar').evaluate(el => getComputedStyle(el).overflowY), 'auto', 'Thanh bên cuộn riêng');
  assert.deepEqual(await page.locator('#mt-nav button').allInnerTexts(), ['Phiếu khảo sát', 'Mẫu trả lời', 'Văn bản lưu ý', 'Quy cách làm việc', 'Mẫu trả lời', 'Ghi chú chung']);
  await page.locator('#mt-nav [data-kho=quy-cach]').click();
  assert.equal(await page.locator('.mt-item').count(), 3, 'Kho Quy cách làm việc riêng: 3 văn bản gốc Chung / 3D / 2D');
  await page.locator('#mt-new').click();
  await page.locator('#mt-form [name=title]').fill('Quy cách nộp bản vẽ');
  await page.locator('#mt-form [name=body]').fill('Nộp PDF trước 17h.');
  await page.locator('#mt-form [type=submit]').click();
  await page.locator('.mt-item', {hasText: 'Quy cách nộp bản vẽ'}).waitFor();
  assert.equal((await page.evaluate(() => GDHomeShell.api('/api/reply-templates'))).items.find(t => t.title === 'Quy cách nộp bản vẽ').kho, 'quy-cach');
  await page.locator('#mt-nav [data-kho=khach]').click();
  assert.equal(await page.locator('.mt-item', {hasText: 'Quy cách nộp bản vẽ'}).count(), 0);
  await page.locator('#mt-nav [data-kho=khao-sat]').click();
  await page.locator('#sv-panel:not([hidden])').waitFor();
  await shot('giao-dien-trao-doi-1440.png');
  // Ghi chú chung: vùng đặt tên, Enter thêm ý, kéo ý sang vùng khác, thả việc từ "Việc cần làm" thành gạch đầu dòng
  await page.locator('#mt-nav [data-kho=note]').click();
  await page.locator('#nt-panel:not([hidden])').waitFor();
  assert.ok(await page.locator('.mt-grid').isHidden() && await page.locator('#sv-panel').isHidden());
  assert.equal(await page.locator('.nt-zone[data-zone]').count(), 3);
  await page.locator('.nt-zone-name').first().fill('Ý tưởng web');
  await page.locator('.nt-add').first().fill('Thêm sơ đồ tư duy');
  await page.locator('.nt-add').first().press('Enter');
  await page.locator('.nt-zone[data-zone] li').first().dragTo(page.locator('.nt-zone[data-zone]').nth(1), {sourcePosition: {x: 4, y: 8}});   // nắm ở dấu chấm đầu dòng: giữa dòng là chữ sửa được
  assert.equal(await page.locator('.nt-zone[data-zone]').nth(1).locator('li').count(), 1, 'Kéo ý sang vùng 2');
  await page.locator('.nt-zone[data-zone]').nth(2).evaluate(zone => {
    const dt = new DataTransfer(); dt.setData('text/plain', 'Gọi thợ đá');
    zone.dispatchEvent(new DragEvent('drop', {dataTransfer: dt, bubbles: true, cancelable: true}));
  });
  await page.locator('.nt-zone[data-zone]').nth(2).locator('li', {hasText: 'Gọi thợ đá'}).waitFor();
  await page.waitForFunction(() => document.getElementById('save-status').dataset.saveState === 'saved' && window.GDHomeReply.state.saved.notes?.zones[2]?.items.length === 1);
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.locator('.mt-item').first().waitFor();
  await page.locator('#mt-nav [data-kho=note]').click();
  assert.equal(await page.locator('.nt-zone-name').first().inputValue(), 'Ý tưởng web', 'Lưu tên vùng');
  assert.match(await page.locator('.nt-zone[data-zone]').nth(1).innerText(), /Thêm sơ đồ tư duy/);
  await shot('giao-dien-ghi-chu-1440.png');
  await page.locator('#mt-nav [data-kho=khach]').click();
  assert.ok(await page.locator('.mt-grid').isVisible() && await page.locator('#nt-panel').isHidden(), 'Quay lại mẫu trả lời');
  // Giao diện tối thật: không dùng filter đảo màu, nền/thẻ/header tối, chữ sáng, màu nhấn giữ nguyên
  const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
  // Bảng tone: 7 tone dịu + thanh trượt Sáng ↔ Tối (giữa = dịu, chữ vẫn tối; cuối = tối)
  await page.goto('/thong-ke', {waitUntil: 'domcontentloaded'});
  await page.locator('.shell-tone summary').click();
  assert.equal(await page.locator('.shell-tone-menu [data-tone-pick]').count(), 7);
  await page.locator('[data-tone-pick=teal]').click();
  const bright = lum(await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
  await page.locator('[data-light-range]').fill('70');
  await page.waitForFunction(() => document.getElementById('gd-dark-sheet')?.textContent.length > 0);
  const soft = await page.evaluate(() => ({bg: getComputedStyle(document.body).backgroundColor, text: getComputedStyle(document.body).color, theme: document.documentElement.dataset.theme}));
  assert.ok(lum(soft.bg) < bright && lum(soft.bg) > 0.6 && soft.theme === 'light', 'Kéo 70: nền dịu xuống, vẫn sáng ' + JSON.stringify(soft));
  await page.locator('[data-light-range]').fill('0');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  await page.keyboard.press('Escape');
  await page.reload({waitUntil: 'domcontentloaded'});
  assert.equal(await page.evaluate(() => document.documentElement.dataset.tone + '/' + document.documentElement.dataset.theme), 'teal/dark', 'Nhớ tone + độ sáng');
  await page.evaluate(() => GDHomeShell.setTone('sand'));
  // Giao diện tối thật: không dùng filter đảo màu, nền/thẻ/header tối, chữ sáng, màu nhấn sáng lên cho dễ đọc
  for (const url of ['/tools', '/thong-ke', '/chot-ma', '/mau-tra-loi', '/', '/bang-trang']) {
    await page.goto(url, {waitUntil: 'domcontentloaded'});
    await page.locator('#gd-dark-sheet').waitFor({state: 'attached'});
    await page.waitForTimeout(300);
    const look = await page.evaluate(() => ({filter: getComputedStyle(document.documentElement).filter, body: getComputedStyle(document.body).backgroundColor,
      header: getComputedStyle(document.querySelector('.app-header') || document.body).backgroundColor, text: getComputedStyle(document.body).color}));
    assert.equal(look.filter, 'none', url + ': không đảo màu');
    assert.ok(lum(look.body) < 0.25 && lum(look.text) > 0.7, url + ': nền tối, chữ sáng ' + JSON.stringify(look));
    if (!/rgba\(0, 0, 0, 0\)/.test(look.header)) assert.ok(lum(look.header) < 0.3, url + ': thanh trên tối ' + look.header);
    assert.ok(lum(await page.locator('.gd-tools-menu summary').evaluate(n => getComputedStyle(n).color)) > 0.45, url + ': chữ màu nhấn đọc được trên nền tối');
    await shot('giao-dien-toi' + url.replace(/\//g, '-') + '.png');
  }
  await page.evaluate(() => GDHomeShell.setLight(100));
};

// Chữ nào khó đọc trên trang đang mở: so màu chữ với nền thật phía sau (gộp cả nền trong suốt), bỏ chữ nằm trên ảnh và nút đang khoá
const hardToRead = page => page.evaluate(() => {
  const cx = Object.assign(document.createElement('canvas'), {width: 1, height: 1}).getContext('2d', {willReadFrequently: true}), seen = new Map();
  const rgba = css => { if (!seen.has(css)) { cx.clearRect(0, 0, 1, 1); cx.fillStyle = css; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; seen.set(css, [d[0], d[1], d[2], d[3] / 255]); } return seen.get(css); };
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const bad = new Map(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const e = walk.currentNode.parentElement, text = walk.currentNode.data.trim();
    if (!text || !/[\p{L}\d]/u.test(text) || e.closest('svg,script,style,option,[disabled],[aria-disabled=true],.lc-big,.tk-sec-tag,.tn-big,.tn-info,.cs-sheet,.msp-summary-label,.msp-task-outside-label') || !e.checkVisibility({opacityProperty: true, visibilityProperty: true})) continue;
    const r = e.getBoundingClientRect(), st = getComputedStyle(e); if (rgba(st.color)[3] < .1) continue; if (r.width < 2 || r.height < 2 || parseFloat(st.fontSize) < 2) continue;
    const layers = []; let n = e, photo = false;
    for (; n; n = n.parentElement) { const c = getComputedStyle(n); if (c.backgroundImage !== 'none') { photo = true; break; } const b = rgba(c.backgroundColor); if (b[3]) layers.push(b); if (b[3] > .99) break; }
    if (photo) continue;
    let bg = n ? [0, 0, 0, 1] : [255, 255, 255, 1]; for (const b of layers.reverse()) bg = over(b, bg);
    const fg = over(rgba(st.color), bg), [x, y] = [lum(fg), lum(bg)].sort((p, q) => q - p), ratio = (x + .05) / (y + .05), big = parseFloat(st.fontSize) >= 24 || (parseFloat(st.fontSize) >= 18.6 && +st.fontWeight >= 700);
    if (ratio < (big ? 3 : 4.5)) { const key = (e.id ? '#' + e.id : e.tagName.toLowerCase() + [...e.classList].map(c => '.' + c).join('')) + ' < ' + (e.parentElement?.className || e.parentElement?.tagName || '').toString().split(' ')[0]; if (!bad.has(key)) bad.set(key, ratio.toFixed(1) + ' ' + key + ' "' + text.slice(0, 24) + '" ' + fg.slice(0, 3).map(Math.round) + ' / ' + bg.slice(0, 3).map(Math.round)); }
  }
  return [...bad.values()].sort();
});
const LOOK_PAGES = ['/tools', '/thong-ke', '/mau-tra-loi', '/', '/chot-ma', '/du-an', '/giao-viec', '/so-sanh', '/du-lieu', '/ve-hien-trang', '/bang-trang', '/nhan-su', '/tool-nho', '/ban-ve-tu', '/bo-tri'];

cases['mau-toi'] = async (first, {browser}) => {
  // Mọi trang nội bộ, chế độ đêm và ban ngày: chữ phải đọc được trên nền thật của nó (cùng bộ màu với mục KTD)
  const shots = process.env.GD8_SHOTS, bad = [];
  await first.goto('/tools'); const baseURL = new URL(first.url()).origin;
  // [tên màn, đường dẫn, thao tác mở]
  const menu = p => p.locator('.gd-tools-menu summary').click(), click = sel => p => p.locator(sel).first().click();
  const views = [...LOOK_PAGES.map(url => [url, url]), ['menu', '/tools', menu], ['tone', '/tools', click('.shell-tone summary')], ['viec-can-lam', '/', click('#gd-todo-toggle')], ['tao-viec', '/', p => p.getByRole('button', {name: 'Tạo việc'}).first().click()],
    ['bang-chot-ma', '/chot-ma', async p => { const b = p.getByRole('button', {name: 'Bảng mẫu GĐ8', exact: true}); if (await b.isVisible()) await b.click(); await p.locator('[data-row="g1-r1"]').waitFor(); }], ['nha-thau', '/giao-viec', click('#btn-add-contractor')], ['phieu', '/giao-viec', click('#btn-add-assignment')],
    ['bang-so-sanh', '/so-sanh', click('#cmp-add-board')], ['them-mau', '/mau-tra-loi', click('#mt-new')], ['bao-gia', '/du-an', click('.tab-button:nth-of-type(2)')], ['kanban', '/thong-ke', p => p.getByText('Kanban').click()],
    ['ve-mau', '/ve-hien-trang', click('[data-home=sample]')], ['tu-bep', '/ban-ve-tu', async p => { await p.locator('#bv-project').selectOption({index: 1}); await p.locator('[data-add=bep]').click(); await p.waitForTimeout(700); }], ['timeline', '/', p => p.evaluate(() => document.getElementById('btn-view-msproject').click())]];
  const only = process.env.LOOK_ONLY && new RegExp(process.env.LOOK_ONLY);
  for (const light of [0, 100]) for (const [name, url, act] of views) {
    if (only && !only.test(name)) continue;
    const page = await browser.newPage({baseURL, viewport: {width: 1440, height: 900}}); page.setDefaultTimeout(8000);   // trang mới tinh, không dính bảng đang mở của màn trước
    await page.goto(url, {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(() => window.GDHomeShell?.setLight); await page.evaluate(light => GDHomeShell.setLight(light), light); await page.waitForTimeout(500); if (act) await act(page).catch(e => bad.push(name + ' không mở được: ' + e.message.slice(0, 90))); await page.waitForTimeout(400);
    if (shots) await page.screenshot({path: path.join(shots, (light ? 'sang-' : 'toi-') + name.replace(/\//g, '_') + '.png')});
    for (const line of await hardToRead(page)) bad.push((light ? 'sáng ' : 'tối ') + name + ' ' + line);
    await page.context().close();
  }
  if (!only || only.test('xuat')) {   // đang xem ban đêm: ảnh xuất ra và bản in vẫn theo màu ban ngày
    const page = await browser.newPage({baseURL}); await page.goto('/chot-ma', {waitUntil: 'load'}); await page.waitForTimeout(600); const b = page.getByRole('button', {name: 'Bảng mẫu GĐ8', exact: true}); if (await b.isVisible()) await b.click(); await page.evaluate(() => GDHomeShell.setLight(0)); await page.waitForTimeout(400);
    const lum = await page.evaluate(async () => { const c = await html2canvas(document.querySelector('.panel') || document.body, {backgroundColor: '#ffffff', scale: .3}), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let t = 0; for (let i = 0; i < d.length; i += 4) t += d[i] + d[i + 1] + d[i + 2]; return t / (d.length / 4) / 765; });
    if (lum < .85) bad.push('ảnh xuất ban đêm bị tối: ' + lum);
    const ink = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--gd-ink').trim());
    await page.evaluate(() => dispatchEvent(new Event('beforeprint'))); if (await ink() !== '#1e293b') bad.push('bản in vẫn màu đêm');
    await page.evaluate(() => dispatchEvent(new Event('afterprint'))); if (await ink() !== '#ececef') bad.push('in xong không về chế độ đêm');
    await page.context().close();
  }
  assert.deepEqual(bad, []);
};

cases['phan-quyen'] = async page => {
  // Bảng Phân quyền (admin): người đã đăng nhập tự hiện, chọn nhân viên từ danh sách Nhân viên, trạng thái dùng thử, lưu chỉ dòng đã sửa
  const now = Date.now(), DAY = 864e5, TOOLS = ['/thong-ke','/mau-tra-loi','/','/chot-ma','/du-an','/giao-viec','/so-sanh','/du-lieu','/ve-hien-trang','/nhan-su'];
  let posted = null;
  await page.route('**/api/access',route => {
    if (route.request().method() === 'POST') { posted = route.request().postDataJSON(); return route.fulfill({json:{isAdmin:true,tools:null,allTools:TOOLS,trialDays:7,users:posted.users,seen:{}}}); }
    return route.fulfill({json:{isAdmin:true,tools:null,allTools:TOOLS,trialDays:7,users:[],
      seen:{'moi@x.com':{name:'Người Mới',firstAt:now - DAY,lastAt:now},'cu@x.com':{name:'Người Cũ',firstAt:now - 9 * DAY,lastAt:now - 2 * DAY}}}});
  });
  await page.route('**/api/staff',route => route.fulfill({json:{items:[{name:'VŨ ĐÌNH KHIÊM'},{name:'BÙI MINH ĐỨC'}],options:{},updatedAt:1}}));
  for (const width of [1280,2560]) {
    await page.setViewportSize({width,height:900});
    await page.goto('/tools',{waitUntil:'domcontentloaded'});
    await page.locator('.home-custom summary').click();
    await page.locator('[data-act=access]').click();
    const dlg = page.locator('dialog.pq-dialog[open]');
    await dlg.locator('tbody tr:not(.pq-guest)').first().waitFor();
    assert.equal(await dlg.locator('tbody tr:not(.pq-guest)').count(),2,'Người đã đăng nhập tự hiện');
    assert.match(await dlg.locator('tbody tr:not(.pq-guest)').first().innerText(),/moi@x\.com[\s\S]*Dùng thử còn 6 ngày/,'Mới đăng nhập lên đầu, còn 6 ngày');
    assert.match(await dlg.locator('tbody tr:not(.pq-guest)').nth(1).innerText(),/Hết hạn/);
    assert.deepEqual(await dlg.locator('tbody tr:not(.pq-guest)').nth(1).locator('select option').allTextContents(),['— Chưa gán (dùng thử 7 ngày)','VŨ ĐÌNH KHIÊM','BÙI MINH ĐỨC'],'Chọn tên từ danh sách Nhân viên');
    const box = await dlg.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width,'Hộp nằm trong màn ' + width);
    await page.keyboard.press('Escape');
  }
  await page.locator('.home-custom summary').click();
  await page.locator('[data-act=access]').click();
  const dlg = page.locator('dialog.pq-dialog[open]');
  await dlg.locator('tbody tr:not(.pq-guest)').nth(1).locator('select').selectOption('VŨ ĐÌNH KHIÊM');
  assert.match(await dlg.locator('tbody tr:not(.pq-guest)').nth(1).innerText(),/Đã cấp/);
  await dlg.locator('[data-save]').click();
  await page.waitForFunction(() => !document.querySelector('dialog.pq-dialog[open]'));
  assert.deepEqual(posted.users.map(u => [u.email,u.staff]),[['cu@x.com','VŨ ĐÌNH KHIÊM']],'Chỉ lưu dòng đã sửa');
  assert.deepEqual(posted.guestTools,[],'Dòng Khách: mặc định không mục nào');
  // Khách chưa đăng nhập: chỉ thấy mục quản trị tick ở dòng Khách (menu + trang chủ)
  await page.unroute('**/api/access');
  await page.route('**/api/access',route => route.fulfill({json:{isAdmin:false,guest:true,tools:['/so-sanh'],allTools:[...TOOLS,'/bang-trang','/tool-nho']}}));
  await page.goto('/tools',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => document.querySelector('#home-tools a[href="/thong-ke"]')?.style.display === 'none');
  assert.deepEqual(await page.$$eval('#home-tools a[href]', a => a.filter(x => x.style.display !== 'none').map(x => x.getAttribute('href'))),['/so-sanh']);
};

cases['ve-hien-trang'] = async (page,{browser}) => {
  // Vẽ hiện trạng: mở bản vẽ mẫu, vẽ phòng bằng ô lệnh, sửa số tường, đặt thiết bị / cửa, hoàn tác, tự lưu, xuất DXF, màn điện thoại
  const shots = process.env.GD8_SHOTS, shot = (p,name) => shots && p.screenshot({path:path.join(shots,name)});
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/ve-hien-trang',{waitUntil:'domcontentloaded'});
  await page.locator('[data-home=sample]').click();
  await page.locator('#vh-draw [data-hit^="seg:"]').first().waitFor({state:'attached'});
  await shot(page,'vh-sample.png');
  const state = () => page.evaluate(() => { const S = GDPlanPage.state, f = S.plan.floors[S.plan.active]; return {rooms:f.rooms, cols:f.columns, hist:S.hist.length, id:S.id}; });
  // Vẽ bằng lệnh: dọc lên 3000, ngang phải 4000, xuống 1200 là cửa sổ, 1800, gợi ý -> khép kín
  await page.locator('[data-tool=draw]').click();
  for (const c of ['dọc 3000','ngang 4000','xuống 1200 cửa sổ','1800','gợi ý']) { await page.fill('#vh-cmd',c); await page.press('#vh-cmd','Enter'); }
  let s = await state();
  const drawn = s.rooms[s.rooms.length - 1];
  assert.equal(drawn.closed,true,'Gợi ý khép kín phòng');
  assert.equal(drawn.pts.length,5,'4 đoạn + đoạn cửa sổ');
  assert.equal(drawn.openings[0].type,'window');
  assert.equal(drawn.openings[0].w,1200);
  // Sửa chiều dài tường: chạm tường đầu của phòng P1 -> ô số
  await page.locator('[data-tool=select]').click();
  const p1 = s.rooms[0].id;
  await page.locator(`#vh-draw polygon[data-hit="seg:${p1}:0"]`).click({force:true});
  await page.locator('#vh-pop [data-f=len]').fill('3500');
  await page.locator('#vh-pop [data-f=len]').press('Enter');
  s = await state();
  assert.deepEqual(s.rooms[0].pts[1],[3500,0],'Tường dài 3500, tường đối diện giãn theo');
  assert.deepEqual(s.rooms[0].pts[2],[3500,3600]);
  // + Cửa đi trên đoạn tường đang chọn
  await page.locator('#vh-pop [data-f=len]').waitFor();
  await page.locator('#vh-pop [data-pop=door]').click();
  s = await state();
  assert.equal(s.rooms[0].openings.filter(o => o.seg === 0 && o.type === 'door').length,1);
  // Thiết bị: chạm sát tường
  await page.locator('[data-tool=device]').click();
  await page.locator('[data-dev=dieu_hoa]').click();
  const box = await page.locator(`#vh-draw polygon[data-hit="seg:${p1}:1"]`).boundingBox();
  await page.mouse.click(box.x + box.width / 2,box.y + box.height / 2);
  s = await state();
  assert.ok(s.rooms[0].devices.some(d => d.type === 'dieu_hoa' && d.seg === 1 && d.h === 2300),'Đặt điều hoà sát tường');
  // Hoàn tác thiết bị vừa đặt
  const before = s.rooms[0].devices.length;
  await page.keyboard.press('Control+z');
  assert.equal((await state()).rooms[0].devices.length,before - 1,'Hoàn tác');
  await shot(page,'vh-edit.png');
  // Tự lưu lên tài khoản
  await page.waitForFunction(() => document.getElementById('save-status').dataset.saveState === 'saved',null,{timeout:10000});
  const saved = await page.evaluate(() => GDHomeShell.api('/api/site-plans'));
  assert.equal(saved.plans.length,1);
  assert.equal(saved.plans[0].rooms,5,'4 phòng mẫu + 1 phòng vẽ');
  // Xuất DXF
  const [dl] = await Promise.all([page.waitForEvent('download'),page.evaluate(() => GDPlanPage.exportDxf())]);
  assert.match(dl.suggestedFilename(),/Tầng 1.dxf$/);
  const dxf = await page.evaluate(() => GDPlanCore.toDxf(GDPlanCore.floorPrimitives(GDPlanPage.state.plan,GDPlanPage.state.plan.floors[0])));
  assert.match(dxf,/AC1015/); assert.match(dxf,/\r\n-GD-TUONG\r\n/);
  // Kéo 1 nét phác quanh phòng -> phòng vuông
  await page.locator('[data-tool=draw]').click();
  const r = await page.locator('#vh-svg').boundingBox(), ox = r.x + 60, oy = r.y + r.height - 200;
  await page.mouse.move(ox,oy); await page.mouse.down();
  for (const [x,y] of [[120,2],[120,120],[0,118],[2,4]]) await page.mouse.move(ox + x,oy + y,{steps:8});
  await page.mouse.up();
  s = await state();
  assert.equal(s.rooms.length,5,'Nét phác thành phòng mới');
  assert.equal(s.rooms[4].closed,true);
  // Mở lại từ danh sách + màn điện thoại không tràn ngang
  const m = await browser.newPage({baseURL:new URL(page.url()).origin,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await m.goto('/ve-hien-trang?plan=' + s.id,{waitUntil:'domcontentloaded'});
  await m.locator('#vh-draw [data-hit^="seg:"]').first().waitFor({state:'attached'});
  assert.ok(await m.evaluate(() => document.documentElement.scrollWidth) <= 390,'Điện thoại không tràn ngang');
  await shot(m,'vh-mobile.png');
  await m.close();
  for (const width of [1280,2560]) {
    await page.setViewportSize({width,height:1000});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width);
  }
  // ----- Đợt 2–3: Trần, ghi chú, lệnh phòng, mặt đứng, nền DXF, xuất, chọn nhiều, điện thoại 375 -----
  await page.setViewportSize({width:1440,height:900});
  await page.evaluate(() => GDPlanPage.fit());
  const fl = () => page.evaluate(() => { const S = GDPlanPage.state; return JSON.parse(JSON.stringify({f:S.plan.floors[S.plan.active], elev:S.elev, multi:S.multiSel.length})); });
  const sb = await page.locator('#vh-svg').boundingBox();
  // Trần: chọn downlight, chạm giữa phòng P1
  await page.locator('#vh-ceil').click();
  await page.locator('[data-cdev=downlight]').click();
  const rb = await page.locator(`#vh-draw [data-hit="room:${p1}"]`).first().boundingBox();
  await page.mouse.click(rb.x + rb.width / 2,rb.y + rb.height / 2);
  let g = await fl();
  assert.equal(g.f.ceilItems.filter(c => c.type === 'downlight').length,1,'Đặt downlight ở Trần');
  await page.locator('#vh-ceil').click();
  // Ghi chú
  await page.locator('[data-tool=note]').click();
  await page.mouse.click(sb.x + 90,sb.y + 90);
  await page.locator('#vh-pop [data-f=ntext]').fill('Tường nứt chân');
  await page.locator('#vh-pop [data-f=ntext]').dispatchEvent('change');
  g = await fl();
  assert.ok(g.f.notes.some(n => n.text === 'Tường nứt chân' && n.mode === 'plan'),'Ghi chú');
  // Lệnh vẽ một phòng
  await page.fill('#vh-cmd','vẽ một phòng 3 mét 5 nhân 4 mét, cửa đi phía trước');
  await page.press('#vh-cmd','Enter');
  g = await fl();
  const nr = g.f.rooms[g.f.rooms.length - 1], xs = nr.pts.map(q => q[0]), ys = nr.pts.map(q => q[1]);
  assert.equal(Math.max(...xs) - Math.min(...xs),3500); assert.equal(Math.max(...ys) - Math.min(...ys),4000);
  assert.ok(nr.openings.some(o => o.type === 'door'),'Phòng có cửa đi');
  // Mặt đứng: chọn đoạn tường -> ▥ Mặt đứng -> đặt ổ cắm -> chuyển đoạn -> đóng
  await page.locator(`#vh-draw polygon[data-hit="seg:${nr.id}:0"]`).click({force:true});
  await page.locator('#vh-pop [data-pop=elev]').click();
  await page.locator('#vh-elev-bar').waitFor();
  assert.match(await page.locator('#vh-elev-title').textContent(),/Mặt đứng · .* đoạn 1\/4/);
  await page.locator('[data-tool=device]').click();
  await page.locator('[data-dev=o_cam]').click();
  await page.mouse.click(sb.x + sb.width / 2,sb.y + sb.height / 2);
  g = await fl();
  const ed = g.f.rooms.find(r => r.id === nr.id).devices.find(d => d.seg === 0 && d.type === 'o_cam');
  assert.ok(ed && ed.h > 0 && ed.at >= 0,'Đặt ổ cắm ở mặt đứng');
  await page.locator('[data-elev=next]').click();
  assert.equal((await fl()).elev.i,1);
  await page.locator('[data-elev=close]').click();
  assert.equal((await fl()).elev,null);
  // Nhập nền DXF (file mẫu từ toDxf của lõi)
  const dxfText = await page.evaluate(() => GDPlanCore.toDxf(GDPlanCore.floorPrimitives(GDPlanCore.newPlan(),{rooms:[GDPlanCore.rectRoom(0,0,5000,4000,'N')],columns:[],dims:[]})));
  await page.setInputFiles('#vh-bg-input',{name:'nen.dxf',mimeType:'application/dxf',buffer:Buffer.from(dxfText)});
  await page.waitForFunction(() => { const S = GDPlanPage.state; return S.plan.floors[S.plan.active].bg?.kind === 'dxf'; });
  assert.ok(await page.locator('#vh-bg path').count(),'Vẽ nền DXF');
  assert.ok(await page.locator('#vh-bg-bar').isVisible());
  await page.locator('[data-bg=close]').click();
  // Xuất: hộp thoại -> DXF; PDF có khung tên GD HOME
  await page.locator('.vh-export summary').click();
  await page.locator('[data-act=export]').click();
  await page.locator('#vh-export-form [name=fmt]').selectOption('dxf');
  await page.locator('#vh-export-form [name=scale]').selectOption('50');
  const [dl2] = await Promise.all([page.waitForEvent('download'),page.locator('#vh-export-form [value=ok]').click()]);
  assert.match(dl2.suggestedFilename(),/\.dxf$/);
  const pdf = await page.evaluate(async () => { GDPlanPage.noPrint = true; return GDPlanPage.exportPdf({paper:'A3'}); });
  assert.match(pdf,/GD HOME/); assert.match(pdf,/A3 landscape/); assert.match(pdf,/Tỷ lệ/);
  // Chọn nhiều: kéo khung cả màn -> Delete -> hoàn tác
  await page.evaluate(() => GDPlanPage.fit());
  await page.locator('#vh-multi').click();
  await page.mouse.move(sb.x + 4,sb.y + 4); await page.mouse.down();
  await page.mouse.move(sb.x + sb.width - 4,sb.y + sb.height - 4,{steps:6}); await page.mouse.up();
  g = await fl();
  assert.ok(g.multi >= 5,'Kéo khung chọn nhiều: ' + g.multi);
  await page.keyboard.press('Delete');
  assert.equal((await fl()).f.rooms.length,0,'Xoá cả nhóm');
  await page.keyboard.press('Control+z');
  assert.equal((await fl()).f.rooms.length,nr && g.f.rooms.length,'Hoàn tác xoá nhóm');
  await page.waitForFunction(() => document.getElementById('save-status').dataset.saveState === 'saved',null,{timeout:10000});
  // Điện thoại 375: không tràn ngang, chọn tường hiện nút tròn nổi
  const m2 = await browser.newPage({baseURL:new URL(page.url()).origin,viewport:{width:375,height:812},hasTouch:true,isMobile:true});
  await m2.goto('/ve-hien-trang?plan=' + s.id,{waitUntil:'domcontentloaded'});
  await m2.locator('#vh-draw [data-hit^="seg:"]').first().waitFor({state:'attached'});
  assert.ok(await m2.evaluate(() => document.documentElement.scrollWidth) <= 375,'375 px không tràn ngang');
  await m2.locator(`#vh-draw polygon[data-hit="seg:${p1}:1"]`).click({force:true});
  await m2.locator('#vh-fab').waitFor();
  assert.ok(await m2.locator("#vh-fab [data-fab=elev]").isVisible(),"Nút ▥ mặt đứng cho tường " + await m2.evaluate(() => JSON.stringify(GDPlanPage.state.sel)));
  assert.ok(await m2.evaluate(() => document.documentElement.scrollWidth) <= 375);
  await shot(m2,'vh-mobile-375.png');
  await m2.close();
};

cases['15.1'] = async page => {
  // Menu thả xuống tự đóng khi bấm ra ngoài hoặc Esc; hộp thoại đóng khi bấm nền tối.
  await openMaterials(page);
  for (const selector of ['.gd-tools-menu','details.hdr-dropdown']) {
    const menu = page.locator(selector).first();
    await menu.locator('summary').click();
    assert.equal(await menu.evaluate(d => d.open),true);
    await page.mouse.click(1000,700);
    assert.equal(await menu.evaluate(d => d.open),false,selector + ' đóng khi bấm ra ngoài');
    await menu.locator('summary').click();
    await page.keyboard.press('Escape');
    assert.equal(await menu.evaluate(d => d.open),false,selector + ' đóng khi Esc');
  }
  await page.locator('.gd-tools-menu summary').click();
  // Dữ liệu dùng chung giờ là trang riêng /du-lieu (25/11/2026)
  await page.locator('.gd-tools-menu nav a[href="/du-lieu"]').click();
  await page.locator('dialog.asset-library-dialog.is-page').waitFor();
};

cases['15.2'] = async page => {
  // Dữ liệu dùng chung: tải ảnh vào hạng mục, chọn nhanh cho ô PA theo nhóm, vùng nhìn lưu lại sau khi tải trang.
  await openMaterials(page);
  await page.locator('[data-sidebar=library] .material-sidebar-actions [data-action=open-library]').click();
  const library = page.locator('dialog.asset-library-dialog');
  await library.waitFor();
  const file = {name:'mau-go.png',mimeType:'image/png',buffer:Buffer.from(imageFixture,'base64')};
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'),library.locator('.asset-drop').click()]);
  await chooser.setFiles(file);
  await library.locator('.asset-card').first().waitFor();
  await page.keyboard.press('Escape');
  const pa = page.locator('[data-row="g1-r2"] [data-slot="0"]');
  await pa.click();
  const picker = page.locator('.asset-popover');
  await picker.locator('.asset-card').first().waitFor();
  await page.keyboard.press('Escape');
  await picker.waitFor({state:'detached'});
  await pa.click();
  await picker.locator('[data-asset-pick][title="mau go"]').click();
  await pa.locator('img[src]').first().waitFor();
  await pa.locator('[data-action=view-image]').first().click();
  await page.getByRole('button',{name:'Chỉnh vùng nhìn'}).click();
  await page.locator('.asset-view-dialog input[type=range]:not([data-light-range])').fill('1.6');
  await page.getByRole('button',{name:'Lưu vùng nhìn'}).click();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelector('#save-label')?.dataset.saveState === 'saved');
  await page.reload();
  await pa.locator('img[src]').first().waitFor();
  assert.match(await pa.locator('img').first().getAttribute('style'),/--view:scale\(1\.6\)/);
};

cases['15.3'] = async page => {
  // Độ đậm chữ giống nhau ở bảng nhập, ảnh xuất và biên bản A4 khi in.
  await openMaterials(page);
  const weights = selector => page.evaluate(selector => {
    const root = document.querySelector(selector);
    const value = query => getComputedStyle(root.querySelector(query)).fontWeight;
    return [value('tbody tr:not(.group):not(.print-group) td:nth-child(2)'),value('tr.group th, tr.print-group th'),value('thead th')];
  },selector);
  for (const weight of ['light','bold','heavy']) {
    await page.evaluate(weight => { setMaterialView({fontWeight:weight}); renderEditor(); },weight);
    const editing = await weights('.material-paper');
    await page.evaluate(() => showPrint({sheet},'/api/materials/assets/',authHeaders(),true,true));
    assert.deepEqual(await weights('#print-sheet'),editing,weight + ': ảnh xuất');
    await page.locator('#close-print').click();
    await page.evaluate(() => showPrint({sheet},'/api/materials/assets/',authHeaders()));
    await page.emulateMedia({media:'print'});
    assert.deepEqual((await weights('#print-sheet')).slice(0,2),editing.slice(0,2),weight + ': biên bản A4 khi in');
    await page.emulateMedia({media:'screen'});
    await page.locator('#close-print').click();
  }
};

cases['13.1'] = async page => {
  await openMaterials(page);
  await page.evaluate(() => {
    ['pa1','pa2'].forEach(key => forcedPA.add(key));
    hiddenColumns.clear();
    materials.columnWidths = Object.fromEntries(printableColumns().map(([key]) => [key,245]));
    sheet.groups[0].rows[0].chosen = 0;
  });
  for (const width of [1050,1440,1920]) {
    await page.setViewportSize({width,height:720});
    for (const count of [6,12]) {
      const preview = page.locator('#print-sheet');
      await page.evaluate(async count => {
        const columns = printableColumns().map(([key]) => key);
        savePrintColumns(columns.slice(0,count));
        await showStatistics({...sheet,groups:[{...sheet.groups[0],rows:[sheet.groups[0].rows[0]]}]},'png',false);
      },count);
      await page.locator('#stats-download').waitFor();
      const layout = await preview.evaluate(paper => {
        const table = paper.querySelector('table');
        const box = paper.getBoundingClientRect();
        const edge = table.getBoundingClientRect().right;
        return {paperRight:box.right,tableRight:edge,paperWidth:box.width,
          frame:paper.parentElement.clientWidth,columns:table.querySelectorAll('thead th').length,
          controls:paper.querySelectorAll('input,textarea,select,button').length,
          dashed:[...table.querySelectorAll('*')].filter(node => node.getBoundingClientRect().width &&
            getComputedStyle(node).borderTopStyle === 'dashed').length};
      });
      assert.equal(layout.columns,count);
      assert.ok(Math.abs(layout.tableRight-layout.paperRight) <= 1,JSON.stringify(layout));
      assert.ok(layout.paperWidth <= Math.min(1054,layout.frame),JSON.stringify(layout));
      assert.equal(layout.controls,0);
      assert.equal(layout.dashed,0);
      await page.locator('#close-print').click();
    }
  }
};

cases['13.2'] = async page => {
  await openMaterials(page);
  await addFixtureImage(page,'render');
  await addFixtureImage(page,'0');
  await page.evaluate(() => modify(() => {
    const row = sheet.groups[0].rows[0];
    row.render.push(row.render[0],row.render[0]);
    row.options[0].code = 'MÃ VUÔNG';
    sheet.groups = [{...sheet.groups[0],rows:sheet.groups[0].rows.slice(0,2)}];
    materials.columnWidths = {render:245,pa0:200};
  }));
  const read = root => root.evaluate(paper => {
    const row = paper.querySelector('[data-row]');
    return {sizes:[...row.querySelectorAll('.image-open')].map(slot => [slot.offsetWidth,slot.offsetHeight,slot.closest('td').offsetWidth]),
      row:row.offsetHeight,empty:row.nextElementSibling.offsetHeight,thumbs:row.querySelectorAll('.material-image-thumbs img').length};
  });
  const work = page.locator('.material-paper');
  const initial = await read(work);
  for (const [w,h,cell] of initial.sizes) assert.ok(Math.abs(w-h)<=1 && cell-w<=10,JSON.stringify(initial));
  assert.ok(initial.row >= 245 && initial.empty < 100);
  assert.equal(initial.thumbs,2);
  await page.locator('[data-action=density][data-id=xs]').click();
  assert.deepEqual((await read(work)).sizes,initial.sizes);
  await page.locator('[data-resize=render]').press('ArrowRight');
  assert.equal((await read(work)).sizes[0][0],initial.sizes[0][0]+12);
  await page.locator('.material-image-thumbs button').first().click();
  assert.equal(await page.locator('.shell-lightbox output').textContent(),'2 / 3');
  await page.keyboard.press('Escape');
  await page.locator('[data-row=g1-r1] [data-slot="0"] [data-action=pick-pa]').click();
  await page.locator('[data-header-command="file"]').click();
  await page.locator('#material-publish').click();
  await page.goto(await page.locator('#issued-link').inputValue());
  const photo = page.locator('#review .print-square img').first();
  await photo.waitFor();
  assert.ok(await photo.evaluate(img => {
    const square = img.closest('.print-square'), parent = square.parentElement;
    return Math.abs(square.offsetWidth-square.offsetHeight) <= 1 && square.offsetWidth >= parent.clientWidth-2;
  }));
  await photo.click();
  await page.locator('.shell-lightbox figure img[src]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#customer-print').click();
  await page.locator('#do-print:enabled').waitFor();
  assert.equal(await page.locator('#print-sheet .print-square img').count(),2);
  assert.equal(await page.locator('#print-sheet .material-image-thumb img').count(),2);
};

cases['13.3'] = async page => {
  await openMaterials(page);
  const field = page.locator('[data-row=g1-r1] [data-field=room]');
  const value = 'Ban công thử GĐ13';
  await field.fill(value);
  await page.locator('.suggestions').getByLabel('Dùng cho mọi nhóm').check();
  await page.locator('.suggestions').getByRole('button',{name:"＋ Thêm '"+value+"' vào gợi ý",exact:true}).click();
  await page.waitForFunction(async value => {
    const {viewSettings} = await fetch('/api/materials/preferences').then(r => r.json());
    return viewSettings.suggestions?.room?.some(item => item.value === value && !item.group);
  },value);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await field.waitFor();
  await field.fill('Ban cong thu');
  await page.locator('.suggestions').getByRole('button',{name:'★ '+value}).waitFor();
  await page.evaluate(() => {
    createSheet('gd13-other','Bảng dự án thứ hai',[newGroup('Nhóm khác',['Dòng khác'])]);
  });
  const other = page.locator('[data-row] [data-field=room]').first();
  await other.focus();
  await page.locator('.suggestions').getByRole('button',{name:'★ '+value}).click();
  assert.equal(await other.inputValue(),value);
  await other.fill('');
  await page.locator('.suggestions').getByRole('button',{name:'Quản lý gợi ý',exact:true}).click();
  const manager = page.getByRole('dialog',{name:'Quản lý gợi ý'});
  const item = manager.locator('[data-suggestion-item]:has(input[value="' + value + '"])');
  await item.getByRole('textbox').fill('Ban công đã sửa GĐ13');
  await item.getByRole('button',{name:'Lưu',exact:true}).click();
  const edited = manager.locator('[data-suggestion-item]:has(input[value="Ban công đã sửa GĐ13"])');
  await edited.getByRole('button',{name:'Xóa',exact:true}).click();
  await manager.getByRole('button',{name:'Xong',exact:true}).click();
  await other.fill('Ban cong thu');
  assert.equal(await page.locator('.suggestions').getByRole('button',{name:'★ '+value}).count(),0);
  await page.waitForFunction(async value => {
    const {viewSettings} = await fetch('/api/materials/preferences').then(r => r.json());
    return viewSettings.suggestions?.room?.some(item => item.value === value && item.disabled) &&
      viewSettings.suggestions.room.some(item => item.value === 'Ban công đã sửa GĐ13' && item.disabled);
  },value);
  await page.locator('[data-row] textarea[data-field=note]').first().click();
  await page.getByRole('searchbox',{name:'Tìm gợi ý'}).fill('Gợi ý mới cho nhóm khác');
  await page.getByRole('button',{name:"＋ Thêm 'Gợi ý mới cho nhóm khác' vào gợi ý",exact:true}).click();
  await page.locator('.material-note-choices').getByText('★ Gợi ý mới cho nhóm khác',{exact:true}).waitFor();
  const scope = await page.evaluate(() => materialView.suggestions.note[0].group);
  assert.equal(scope,'nhom khac');
};

cases['13.4'] = async page => {
  await openMaterials(page);
  const original = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'),{width:4000,height:3000});
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(4000,3000);
    let seed = 12345;
    for (let y=0; y<3000; y++) for (let x=0; x<4000; x++) {
      const i = (y*4000+x)*4;
      for (let c=0; c<3; c++) {
        seed = (Math.imul(seed,1664525)+1013904223)|0;
        pixels.data[i+c] = y < 320 ? seed >>> 24 : (x/19+y/17+c*38)%255;
      }
      pixels.data[i+3] = 255;
    }
    ctx.putImageData(pixels,0,0);
    window.gd13LargeImage = await new Promise(resolve => canvas.toBlob(resolve));
    return window.gd13LargeImage.size;
  });
  assert.ok(original > 4500000 && original < 7000000,original);
  const stored = await page.evaluate(async () => {
    const image = await uploadImage(window.gd13LargeImage);
    const full = await readMaterialAsset(image.full);
    const thumb = await readMaterialAsset(image.thumb);
    const a = await createImageBitmap(full), b = await createImageBitmap(thumb);
    return {image,type:full.type,bytes:full.size,full:[a.width,a.height],thumb:[b.width,b.height]};
  });
  assert.deepEqual(stored.full,[1600,1200]);
  assert.deepEqual(stored.thumb,[480,360]);
  assert.equal(stored.type,'image/webp');
  assert.ok(stored.bytes < 400000,JSON.stringify(stored));
  console.log('Nén ảnh: '+original+' → '+stored.bytes+' byte');

  const small = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'),{width:80,height:40});
    canvas.getContext('2d').fillRect(10,10,20,20);
    const png = await new Promise(resolve => canvas.toBlob(resolve));
    const image = await uploadImage(png);
    const result = await readMaterialAsset(image.full);
    return {equalSize:png.size === result.size,type:result.type,same:image.full === image.thumb};
  });
  assert.deepEqual(small,{equalSize:true,type:'image/png',same:true});
  const jpeg = await page.evaluate(async () => {
    const native = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function(callback,type,quality) {
      return native.call(this,callback,type === 'image/webp' ? 'image/png' : type,quality);
    };
    try {
      const image = await uploadImage(window.gd13LargeImage);
      return (await readMaterialAsset(image.full)).type;
    } finally { HTMLCanvasElement.prototype.toBlob = native; }
  });
  assert.equal(jpeg,'image/jpeg');

  const largePng = await page.evaluate(async () => {
    const reader = new FileReader();
    return new Promise(resolve => { reader.onload = () => resolve(reader.result.split(',')[1]); reader.readAsDataURL(window.gd13LargeImage); });
  });
  await page.goto('/du-an?project=p1');
  await page.getByRole('heading',{name:'Căn hộ mẫu GĐ8',exact:true}).waitFor();
  const fileInput = page.locator('#file-input');
  await fileInput.setInputFiles({name:'Test phối cảnh GĐ13.png',mimeType:'image/png',buffer:Buffer.from(largePng,'base64')});
  // GĐ18B.2: ảnh 3D hiện ở lưới #renders-gallery-container, bấm ảnh mở lightbox chung.
  const row = page.locator('#renders-gallery-container [data-render-doc-id]').filter({hasText:'Test phối cảnh GĐ13.png'});
  await row.waitFor({timeout:15000});
  await row.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('#renders-gallery-container img[data-hub-thumbnail]')?.naturalWidth === 480);
  assert.equal(await row.locator('img').evaluate(img => img.naturalWidth),480);
  assert.equal(await row.locator('img').getAttribute('data-hub-thumbnail'),'render-'+stored.image.thumb);
  await row.locator('.render-card-thumb-wrap').click();
  await page.waitForFunction(() => [...document.querySelectorAll('dialog[open] img')].some(img => img.naturalWidth === 1600),null,{timeout:15000});
  await page.keyboard.press('Escape');
  const {PDFDocument} = require('pdf-lib');
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const pdfBytes = Buffer.from(await pdf.save());
  const upload = page.waitForResponse(response => response.url().includes('documents/upload') && response.url().includes('draw-gd13.pdf'));
  await fileInput.setInputFiles({name:'draw-gd13.pdf',mimeType:'application/pdf',buffer:pdfBytes});
  const {documents} = await (await upload).json();
  const document = documents.find(item => item.name === 'draw-gd13.pdf');
  const response = await page.request.get('/api/project-hub/assets/'+document.assetKey);
  assert.deepEqual(await response.body(),pdfBytes);
};

cases['13.5'] = async page => {
  await page.setViewportSize({width:1600,height:900});
  await openMaterials(page);
  await addFixtureImage(page,'render');
  await addFixtureImage(page,'0');
  await page.evaluate(() => modify(() => {
    const group = sheet.groups[0];
    group.name = 'Gạch ốp lát';
    const [first,second] = group.rows;
    Object.assign(first,{name:'Gạch lát sảnh',room:'Sảnh',note:'Đối chiếu mẫu dưới ánh sáng tự nhiên',qty:'14,50',unit:'m2'});
    Object.assign(first.options[0],{code:'G-601',color:'Trắng ngà',size:'600×600'});
    Object.assign(second,{name:'Gạch ốp tường',room:'Bếp',qty:'5,20',unit:'m2'});
    sheet.groups = [{...group,rows:[first,second]}];
    sheet.title = 'Bảng mẫu GĐ13';
    sheet.meta = {...sheet.meta,project:'Căn hộ mẫu GĐ13',date:'2026-11-08'};
    for (const key of ['spec','supplier','decision']) hiddenColumns.add(key);
    materials.columnWidths = {name:155,render:245,pa0:200,qty:72,unit:52,note:136,room:100};
  }));
  const work = page.locator('#materials .material-paper');
  await work.locator('.image-open img[data-image-axis]').last().waitFor();
  await page.mouse.move(14,14);
  await page.evaluate(() => document.fonts.ready);
  const workPng = await work.screenshot({animations:'disabled'});
  const measure = paper => {
    const bounds = paper.getBoundingClientRect();
    const box = node => {
      const rect = node.getBoundingClientRect();
      return [rect.x-bounds.x,rect.y-bounds.y,rect.width,rect.height].map(Math.round);
    };
    return {
      headings:[...paper.querySelectorAll('thead th[data-column]:not([data-column=actions])')].map(col => [col.textContent.trim(),...box(col)]),
      images:[...paper.querySelectorAll('.image-open')].map(box),width:bounds.width,height:bounds.height
    };
  };
  const workLayout = await work.evaluate(measure);
  const form = await openImageScope(page);
  await form.locator('[name=watermark]').uncheck();
  await form.getByRole('button',{name:'Xem trước'}).click();
  await page.locator('#stats-download').waitFor();
  const preview = page.locator('#print-sheet');
  const printLayout = await preview.evaluate(measure);
  assert.deepEqual(printLayout.headings.map(([name]) => name),workLayout.headings.map(([name]) => name));
  for (const [i,[,x,,width]] of printLayout.headings.entries()) {
    assert.ok(Math.abs(x-workLayout.headings[i][1]) <= 2,JSON.stringify({i,workLayout,printLayout}));
    assert.ok(Math.abs(width-workLayout.headings[i][3]) <= 2,JSON.stringify({i,workLayout,printLayout}));
  }
  assert.deepEqual(printLayout.images.map(([,,w,h]) => [w,h]),workLayout.images.map(([,,w,h]) => [w,h]));
  await page.evaluate(() => { window.downloadCanvas = canvas => { window.gd13Export = canvas.toDataURL('image/png'); }; });
  await page.locator('#stats-download').click();
  await page.waitForFunction(() => window.gd13Export || document.querySelector('#export-image-status')?.textContent,null,{timeout:20000});
  const png = await page.evaluate(async ({workPng,workLayout,printLayout}) => {
    const data = window.gd13Export;
    if (!data) return {error:document.querySelector('#export-image-status').textContent};
    async function sample(source,layout,scale) {
      const image = await createImageBitmap(await fetch(source).then(response => response.blob()));
      const canvas = Object.assign(document.createElement('canvas'),{width:image.width,height:image.height});
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image,0,0);
      return {width:image.width,height:image.height,colors:layout.images.map(([x,y,w,h]) =>
        [0.16,0.5,0.84].map(at => [...ctx.getImageData(Math.round((x+w*at)*scale),Math.round((y+h/2)*scale),1,1).data]))};
    }
    return {data,work:await sample('data:image/png;base64,'+workPng,workLayout,1),exported:await sample(data,printLayout,2)};
  },{workPng:workPng.toString('base64'),workLayout,printLayout});
  assert.ok(png.data,png.error);
  assert.ok(Math.abs(png.exported.width - printLayout.width*2) <= 2);
  assert.ok(Math.abs(png.exported.height - printLayout.height*2) <= 2);
  png.work.colors.forEach((image,i) => image.forEach((pixel,j) => {
    assert.notDeepEqual(pixel,[255,255,255,255]);
    assert.ok(pixel.every((value,channel) => Math.abs(value-png.exported.colors[i][j][channel]) < 20),
      JSON.stringify({pixel,exported:png.exported.colors[i][j]}));
  }));
  const {PDFDocument} = require('pdf-lib');
  const pdf = await PDFDocument.load(await page.pdf({preferCSSPageSize:true}));
  const {width,height} = pdf.getPage(0).getSize();
  assert.ok(Math.abs(width-595.3)<2 && Math.abs(height-841.9)<2,'PDF Chốt mã khổ A4 dọc: '+JSON.stringify({width,height}));
  if (process.env.GD13_SCREENSHOTS) {
    const destination = process.env.GD13_SCREENSHOTS;
    await writeFile(path.join(destination,'2-bang-lam-viec.png'),workPng);
    await writeFile(path.join(destination,'3-anh-xuat.png'),Buffer.from(png.data.split(',')[1],'base64'));
  }
};

cases['16.1'] = async page => {
  await openMaterials(page);
  const cell = page.locator('[data-row="g1-r1"] .image-cell[data-slot="0"]');
  assert.ok(await cell.locator('.image-empty-hint').isVisible(), 'Ô trống phải có chữ gợi ý mờ');
  await cell.click();
  await page.locator('.asset-popover').waitFor();
  await pasteFixture(page, 'items');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.asset-popover').count(), 0, 'Popover thư viện phải đóng sau khi dán');
  await cell.locator('.image-open img').waitFor();
  assert.equal(await cell.locator('[data-action="cell-menu"]').count(), 1, 'Chỉ 1 nút ⋯ góc trên phải');
  await cell.locator('[data-action="cell-menu"]').click();
  await page.locator('.image-cell-dropdown-menu').waitFor();
  assert.ok(await page.locator('.image-cell-dropdown-menu').getByText('Chỉnh vùng nhìn').isVisible());
  assert.ok(await page.locator('.image-cell-dropdown-menu').getByText('Xoá ảnh').isVisible());
  await page.keyboard.press('Escape');
};

cases['16.2'] = async page => {
  await openMaterials(page);
  const cell = page.locator('[data-row="g1-r1"] .image-cell[data-slot="0"]');
  await cell.focus();
  await pasteFixture(page, 'items');
  await cell.locator('.image-open img').waitFor();
  // Chốt PA
  await cell.locator('[data-action="pick-pa"]').click();
  const badge = cell.locator('.image-pick.chosen');
  await badge.waitFor();
  assert.equal(await badge.textContent(), '✓ Đã chốt');
  assert.ok((await badge.getAttribute('title')).includes('bỏ chốt'));
  // Bỏ chốt bằng cách bấm lại vào nhãn
  await badge.click();
  await page.waitForTimeout(200);
  assert.equal(await cell.locator('.image-pick.chosen').count(), 0, 'Đã bỏ chốt PA');
  // Hoàn tác
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  assert.equal(await cell.locator('.image-pick.chosen').count(), 1, 'Hoàn tác khôi phục trạng thái đã chốt');
  // Kiểm tra menu ⋯ có Bỏ chốt
  await cell.locator('[data-action="cell-menu"]').click();
  await page.locator('.image-cell-dropdown-menu').waitFor();
  assert.ok(await page.locator('.image-cell-dropdown-menu').getByText('Bỏ chốt phương án').isVisible());
  await page.locator('.image-cell-dropdown-menu').getByText('Bỏ chốt phương án').click();
  await page.waitForTimeout(200);
  assert.equal(await cell.locator('.image-pick.chosen').count(), 0, 'Bỏ chốt qua menu ⋯');
};

cases['16.3'] = async page => {
  await openMaterials(page);
  const row = page.locator('[data-row="g1-r1"]');
  const codeInput = row.locator('[data-field="code"]').first();
  await codeInput.fill('MFC 7241 T');
  await codeInput.dispatchEvent('change');
  const cell = row.locator('.image-cell[data-slot="0"]');
  await cell.focus();
  await pasteFixture(page, 'items');
  await cell.locator('.image-open img').waitFor();
  await cell.locator('[data-action="pick-pa"]').click();
  await cell.locator('.image-pick.chosen').waitFor();

  const form = await openImageScope(page);
  await form.locator('select[name="imageFit"]').selectOption('fill');
  assert.equal(await form.locator('[name=codePosition]').inputValue(),'above');
  await form.getByRole('button', { name: 'Xem trước' }).click();

  await page.locator('#stats-copy').waitFor();
  const printSheet = page.locator('#print-sheet');
  assert.equal(await printSheet.getAttribute('data-image-fit'), 'fill', 'Bản xuất phải có data-image-fit=fill');
  const tag = printSheet.locator('.image-code-tag').first();
  await tag.waitFor();
  assert.equal(await tag.textContent(), 'MFC 7241 T', 'Tag mã đè lên ảnh cạnh dưới');
  assert.ok(await printSheet.locator('.image-cell.chosen').count() > 0, 'Bản xuất vẫn giữ viền đỏ PA đã chốt');
  await page.locator('#close-print').click();
};

cases['16.4'] = async page => {
  await openMaterials(page);
  // Bấm nút Copy ảnh chính -> chạy trực tiếp, KHÔNG mở modal #material-image-scope
  await page.evaluate(() => { window.html2canvas = async () => document.createElement('canvas'); });
  await page.locator('#material-copy').click();
  const result = page.locator('#material-copy-result[open]');
  await result.waitFor({timeout:20000});
  assert.equal(await page.locator('#material-image-scope').count(),0,'Copy ảnh không hiện modal cài đặt');
  await result.getByRole('button',{name:'Đóng',exact:true}).last().click();
  await result.waitFor({state:'detached'});

  // Mở menu ▾ -> bấm ⚙ Cài đặt xuất…
  await page.locator('.hdr-split-caret').click();
  await page.locator('#material-export-settings').click();
  const form = page.locator('#material-image-scope');
  await form.waitFor();
  assert.ok(await form.isVisible(), 'Modal cài đặt xuất hiển thị');

  // Đổi tuỳ chọn và bấm Lưu cài đặt
  await form.locator('select[name="imageFit"]').selectOption('fit');
  await form.locator('[name=codePosition]').selectOption('below');
  await page.locator('#save-export-settings-only').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#material-image-scope').isVisible(), false, 'Modal đóng sau khi lưu');

  // Mở lại kiểm tra tuỳ chọn đã lưu
  await page.locator('.hdr-split-caret').click();
  await page.locator('#material-export-settings').click();
  await form.waitFor();
  assert.equal(await form.locator('select[name="imageFit"]').inputValue(), 'fit');
  assert.equal(await form.locator('[name=codePosition]').inputValue(),'below');
  await page.locator('#material-dialog').press('Escape');
};

cases['16.5'] = async page => {
  await openMaterials(page);
  await page.evaluate(() => modify(() => {
    sheet.groups[0].name = 'SƠN TƯỜNG + TRẦN';
  }));
  const cell = page.locator('[data-row="g1-r1"] .image-cell[data-slot="0"]');
  await cell.click();
  const popover = page.locator('.asset-popover');
  await popover.waitFor();
  assert.ok(await popover.getByText('Chọn màu sơn').isVisible(), 'Mở bảng chọn màu sơn');

  const searchInput = popover.locator('input[type="search"]');
  await searchInput.fill('30YY');
  await page.waitForTimeout(300);
  const card = popover.locator('[data-paint-code="30YY 72/107"]');
  await card.waitFor();
  await card.click();

  await cell.locator('.paint-swatch-box').waitFor();
  assert.ok(await cell.locator('.image-code-tag').getByText('30YY 72/107').isVisible(), 'Có tag mã màu sơn trên swatch');
  const codeVal = await page.locator('[data-row="g1-r1"] [data-field="code"]').first().inputValue();
  assert.equal(codeVal, '30YY 72/107', 'Tự điền mã sơn vào ô mã PA');

  // Kiểm tra bảng xuất có khối màu
  await page.locator('#material-print-view').check();
  await page.locator('#material-table-preview').waitFor();
  assert.ok(await page.locator('#material-table-preview .paint-swatch-box').count() > 0, 'Bản xuất có khối màu sơn');
};

cases['16.6'] = async page => {
  await openMaterials(page);
  await page.evaluate(() => modify(() => {
    sheet.groups[0].name = 'MÃ GỖ (Melamine, PVC…)';
  }));
  const cell = page.locator('[data-row="g1-r1"] .image-cell[data-slot="0"]');
  await cell.click();
  const popover = page.locator('.asset-popover');
  await popover.waitFor();
  assert.ok(await popover.locator('header').getByText('Mã gỗ',{exact:true}).isVisible(), 'Mở bảng chọn mã gỗ An Cường');

  const searchInput = popover.locator('input[type="search"]');
  await searchInput.fill('7241');
  await page.waitForTimeout(300);
  const card = popover.locator('[data-wood-code="MFC 7241 T"]');
  await card.waitFor();
  await card.click();

  const codeVal = await page.locator('[data-row="g1-r1"] [data-field="code"]').first().inputValue();
  assert.equal(codeVal, 'MFC 7241 T', 'Tự điền mã gỗ');
  const specVal = await page.locator('[data-row="g1-r1"] [data-field="spec"]').inputValue();
  assert.equal(specVal, 'Melamine MFC', 'Tự điền dòng sản phẩm vào quy cách');
};

cases['16.7'] = async page => {
  await openMaterials(page);
  const cell = page.locator('[data-row="g1-r1"] .image-cell[data-slot="0"]');
  await cell.click();
  const popover = page.locator('.asset-popover');
  await popover.waitFor();

  const box = await popover.boundingBox();
  assert.ok(box.width >= 720 && box.width <= 1100, 'Chiều rộng bảng chọn 720–1100 px (thực tế: ' + box.width + ')');
  const bg = await popover.evaluate(el => getComputedStyle(el).backgroundColor);
  assert.ok(bg.includes('246, 243, 238') || bg.includes('244, 241, 236'), 'Màu nền popover là be-ghi nhạt (--gd-overlay-bg): ' + bg);

  const searchInput = popover.locator('input[type="search"]');
  await searchInput.fill('KhongTonTai9999');
  await page.waitForTimeout(300);
  const fallback = popover.locator('.asset-google-fallback');
  await fallback.waitFor();
  assert.ok(await fallback.getByText('Mở Google Ảnh "KhongTonTai9999"').isVisible(), 'Hiện nút mở Google Ảnh kèm từ khoá');
  assert.ok(await fallback.getByText('Ctrl+V').isVisible(), 'Có hướng dẫn dán Ctrl+V');
  await page.keyboard.press('Escape');
};

cases['18.6'] = async page => {
  await openMaterials(page);
  await addFixtureImage(page,'0');
  await page.evaluate(() => modify(() => {
    sheet.groups = [{...sheet.groups[0],rows:sheet.groups[0].rows.slice(0,2)}];
    materialView.export = {watermark:false};
  }));
  await page.locator('.image-open img[data-image-axis]').first().waitFor();
  await page.evaluate(() => {
    const showModal = HTMLDialogElement.prototype.showModal;
    window.printPreviewOpened = false;
    HTMLDialogElement.prototype.showModal = function () {
      if (this.id === 'print-preview') window.printPreviewOpened = true;
      return showModal.call(this);
    };
    Object.defineProperty(navigator,'clipboard',{value:{write:async items => {
      const root = document.querySelector('.material-paper-output[aria-hidden=true]');
      if (!root || root.getBoundingClientRect().left >= 0) throw new Error('Bản xuất phải nằm ngoài màn hình');
      window.gd18CopyBlob = await items[0].getType('image/png');
    }}});
  });
  await page.locator('#material-copy').click();
  const result = page.locator('#material-copy-result');
  const status = result.getByRole('status');
  await status.waitFor({timeout:20000});
  assert.match(await status.textContent(),/Đã copy vào bộ nhớ/);
  const png = await page.evaluate(async () => {
    const image = await createImageBitmap(window.gd18CopyBlob);
    const canvas = Object.assign(document.createElement('canvas'),{width:80,height:80});
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image,0,0,80,80);
    const pixels = ctx.getImageData(0,0,80,80).data;
    let nonwhite = 0;
    for (let i=0; i<pixels.length; i+=4) if (Math.min(pixels[i],pixels[i+1],pixels[i+2]) < 200) nonwhite++;
    return {width:image.width,height:image.height,nonwhite};
  });
  assert.ok(png.width > 200 && png.height > 100 && png.nonwhite > 30,JSON.stringify(png));
  assert.equal(await page.evaluate(() => window.printPreviewOpened),false);
  await result.locator('img').waitFor();
  assert.match(await result.getByRole('link',{name:'Tải PNG'}).getAttribute('href'),/^blob:/);
  await result.getByRole('button',{name:'Mở xem lớn'}).click();
  assert.ok((await result.getAttribute('class')).includes('is-large'));
  await page.keyboard.press('Escape');
  await result.waitFor({state:'detached'});
  await page.evaluate(() => { window.html2canvas = async () => { throw new Error('Test clipboard'); }; });
  await page.locator('#material-copy').click();
  await result.getByText(/Test clipboard/).waitFor();
  assert.equal(await page.evaluate(() => window.printPreviewOpened),false);
  await page.mouse.click(1,1);
  await result.waitFor({state:'detached'});
};

cases['17.3'] = cases['18.6'];

cases['17.2'] = async page => {
  await page.goto('/');
  const deleteButton = page.locator('.project-owner-header').filter({hasText:'Căn hộ mẫu GĐ8'}).locator('.owner-mini-btn.del');
  const dialog = page.locator('#delete-schedule-project');
  await deleteButton.dispatchEvent('click');
  assert.ok(await dialog.getByText('2 giai đoạn · 1 công việc').isVisible());
  assert.ok(await dialog.locator('#move-project-stages').isDisabled());
  assert.ok(await dialog.locator('#delete-project-all').isDisabled());
  await dialog.locator('#delete-project-target').selectOption('gd13-other');
  await dialog.locator('#move-project-stages').click();
  assert.equal(await page.evaluate(() => AppState.calendars.find(c => c.id === 'c1').ownerId),'gd13-other');
  await page.locator('.toast-notification.show').getByRole('button',{name:'Hoàn tác'}).click();
  await deleteButton.dispatchEvent('click');
  await dialog.locator('#delete-project-confirm').fill('Căn hộ mẫu GĐ8');
  await dialog.locator('#delete-project-all').click();
  assert.equal(await page.evaluate(() => AppState.tasks.some(t => t.id === 'gd17-task')),false);
  await page.keyboard.press('Control+z');
  assert.equal(await page.evaluate(() => AppState.tasks.some(t => t.id === 'gd17-task')),true);
};

cases['17.0'] = async page => {
  const asset = 'a'.repeat(64) + '.webp';
  await page.route('**/api/materials/assets/' + asset,route => route.fulfill({status:404}));
  let documents = [{id:'render-test',name:'3D mẫu',type:'render',assetKey:'render-' + asset}];
  await page.route('**/api/project-hub/project?id=p1',route => route.fulfill({json:{project:{hub:{documents}}}}));
  await page.route('**/api/project-hub/documents/delete',route => {
    documents = [];
    return route.fulfill({json:{ok:true}});
  });
  await openMaterials(page);
  const data = await page.evaluate(async asset => {
    const {categories} = await GDHomeAssets.loadLibrary();
    return GDHomeAssets.addItems(categories[0].id,[{name:'Ảnh mẫu',full:asset,thumb:asset}]);
  },asset);
  assert.equal(data.added.length,1);
  await page.locator('[data-library-summary]').filter({hasText:'1 ảnh mẫu'}).waitFor();
  await page.locator('.material-sidebar-actions [data-action=open-library]').click();
  await autoAccept(page,null,1e9);
  await page.locator('.asset-library-dialog [data-asset-remove]').click();
  await page.locator('.asset-library-dialog').getByText('Chưa có ảnh trong hạng mục này.').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('[data-library-summary]').filter({hasText:'0 ảnh mẫu'}).waitFor();
  await page.locator('[data-render-summary]').filter({hasText:'1 ảnh 3D'}).waitFor();
  await page.locator('[data-sidebar=renders] [data-action=open-renders]').click();
  await page.locator('.asset-render-dialog [data-asset-remove]').click();
  await page.locator('.asset-render-dialog').getByText('Dự án chưa có phối cảnh 3D.').waitFor();
  assert.equal(await page.locator('[data-render-strip] [data-id=render-test]').count(),0);
};

cases['18.1'] = async page => {
  const asset = 'a'.repeat(64) + '.webp';
  await page.route('**/api/materials/assets/' + asset,route => route.fulfill({status:404}));
  let documents = [{id:'render-test',name:'3D mẫu',type:'render',assetKey:'render-' + asset}];
  await page.route('**/api/project-hub/project?id=p1',async route => {
    const response = {project:{hub:{documents}}};
    await new Promise(resolve => setTimeout(resolve,1500));
    return route.fulfill({json:response});
  });
  await page.route('**/api/project-hub/documents/delete',async route => {
    await new Promise(resolve => setTimeout(resolve,1500));
    documents = [];
    return route.fulfill({json:{ok:true}});
  });
  for (const pattern of ['**/api/materials*','**/api/library*','**/api/library/items/delete']) {
    await page.route(pattern,async route => { await new Promise(resolve => setTimeout(resolve,1500)); await route.continue(); });
  }
  await openMaterials(page);
  const data = await page.evaluate(async asset => {
    const {categories} = await GDHomeAssets.loadLibrary();
    return GDHomeAssets.addItems(categories[0].id,[{name:'Ảnh mẫu',full:asset,thumb:asset}]);
  },asset);
  assert.equal(data.added.length,1);
  await page.locator('[data-library-summary]').filter({hasText:'1 ảnh mẫu'}).waitFor();
  await page.locator('.material-sidebar-actions [data-action=open-library]').click();
  await autoAccept(page,null,1e9);
  await page.locator('.asset-library-dialog [data-asset-remove]').click();
  await page.locator('.asset-library-dialog [data-asset-remove]').waitFor({state:'detached',timeout:100});
  await page.keyboard.press('Escape');
  await page.locator('[data-library-summary]').filter({hasText:'0 ảnh mẫu'}).waitFor();
  await page.locator('[data-render-summary]').filter({hasText:'1 ảnh 3D'}).waitFor();
  await page.locator('[data-sidebar=renders] [data-action=open-renders]').click();
  await page.locator('.asset-render-dialog [data-asset-remove]').click();
  await page.locator('.asset-render-dialog [data-asset-remove]').waitFor({state:'detached',timeout:100});
  assert.equal(await page.locator('[data-render-strip] [data-id=render-test]').count(),0);
  await page.keyboard.press('Escape');
  await page.evaluate(asset => modify(() => {
    const row = sheet.groups[0].rows[0];
    row.options[0].images = [{full:asset,thumb:asset}];
    row.paCount = 3;
  }),asset);
  const row = page.locator('[data-row="g1-r1"]');
  const cell = row.locator('.image-cell[data-slot="0"]');
  await cell.locator('[data-action=cell-menu]').click();
  await page.locator('.image-cell-dropdown-menu').getByRole('button',{name:/Xoá ảnh/}).click();
  // The save is held for 1.5 s. Allow a frame to render the large sheet while
  // still requiring the image to disappear before any server reply.
  await cell.locator('.image-open').waitFor({state:'detached',timeout:600});
  const removePa = row.locator('[data-action=remove-pa]').last();
  await removePa.click();
  await row.locator('.image-cell[data-slot="2"]').waitFor({state:'detached',timeout:100});
  await page.waitForFunction(() => !saving && !dirty);
  await page.route('**/api/materials',async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    await new Promise(resolve => setTimeout(resolve,1500));
    return route.fulfill({status:503,json:{message:'Máy chủ đang bận'}});
  });
  await row.locator('[data-action=del-row]').dispatchEvent('click');
  await row.waitFor({state:'detached',timeout:1000}); // trước khi máy chủ (chậm 1,5 s) trả lời
  await page.locator('#notice').getByText(/Đã khôi phục mục vừa xoá/).waitFor();
  await row.waitFor();
};

cases['17.1'] = async page => {
  await page.route('**/api/project-hub/project?id=p1',route => route.fulfill({json:{project:{hub:{documents:[
    {id:'quote',type:'quote',name:'Báo giá.pdf',assetKey:'quote.pdf',size:2048},
    {id:'drawing',type:'drawing',name:'Bản vẽ.pdf',assetKey:'drawing.pdf',size:3072},
    {id:'render',type:'render',name:'Phòng khách.jpg',sourcePdf:'Phối cảnh.pdf',pageNumber:1,assetKey:'render-'+'a'.repeat(64)+'.webp'}
  ]}}}}));
  await page.route('**/api/materials/assets/'+'a'.repeat(64)+'.webp',route =>
    route.fulfill({contentType:'image/png',body:webPhoto('render',96,96)}));
  await page.route('**/api/ai/materials',route => {
    const payload = route.request().postDataJSON();
    assert.deepEqual(payload.documentIds,['quote']);
    assert.deepEqual(payload.pdfs,[]);
    assert.equal(payload.projectId,'p1');
    return route.fulfill({json:{plan:{groups:[],questions:[],model:'Test'},aiSkipped:[]}});
  });
  await openMaterials(page);
  await page.locator('#material-ai').click();
  const form = page.locator('#material-ai-form');
  assert.ok(await form.locator('[value=quote]').isChecked());
  assert.ok(!(await form.locator('[value=drawing]').isChecked()));
  const allRenders = form.getByLabel('Chọn tất cả ảnh 3D');
  await form.getByRole('heading',{name:'Phối cảnh.pdf'}).waitFor();
  await page.waitForFunction(() => document.querySelector('.material-ai-render-grid img')?.naturalWidth === 96);
  await allRenders.check();
  assert.ok(await form.getByLabel('Phòng khách.jpg').isChecked());
  await allRenders.uncheck();
  assert.ok(!(await form.getByLabel('Phòng khách.jpg').isChecked()));
  const send = form.getByRole('button',{name:'Gửi AI đề xuất'});
  await form.locator('[value=quote]').uncheck();
  assert.ok(await send.isDisabled());
  await form.locator('[value=quote]').check();
  await send.click();
  await page.getByRole('button',{name:'Duyệt đề xuất'}).waitFor();
};

cases['18.7'] = async page => {
  const asset = 'a'.repeat(64) + '.webp';
  const documents = Array.from({length:13},(_,i) => ({id:'render-' + i,name:'Mẫu ' + i,type:'render',assetKey:'render-' + asset}));
  await page.route('**/api/project-hub/project?id=p1',route => route.fulfill({json:{project:{hub:{documents}}}}));
  await page.route('**/api/materials/assets/' + asset,route => route.fulfill({status:404}));
  await openMaterials(page);
  const strip = page.locator('[data-render-strip]');
  await page.locator('[data-render-summary]').filter({hasText:'13 ảnh 3D'}).waitFor();
  assert.equal(await strip.locator('img').count(),0);
  const display = page.locator('[data-sidebar=display]');
  if (await display.getAttribute('open') === null) await display.locator('summary').click();
  const toggle = display.locator('[data-action=toggle-asset-previews]');
  await toggle.click();
  await strip.getByText('+4',{exact:true}).waitFor();
  assert.equal(await strip.locator('img').count(),9);
  const boxes = await strip.locator('button').evaluateAll(items => items.map(item => item.getBoundingClientRect().toJSON()));
  assert.ok(boxes.every(box => box.width <= 40 && box.height <= 40));
  assert.equal(new Set(boxes.map(box => box.y)).size,2);
  await page.waitForFunction(() => materials.viewSettings?.hideAssetPreviews === false && !Object.keys(sentMaterialView).length);
  await page.reload();
  await strip.getByText('+4',{exact:true}).waitFor();
  await page.waitForFunction(() => !Object.keys(pendingMaterialView).length && !Object.keys(sentMaterialView).length);
};
cases['17.4'] = cases['18.7'];

cases['17.5'] = async page => {
  await openMaterials(page);
  await page.evaluate(() => GDHomeConnections.open('google'));
  const form = page.locator('[data-connection-form=google]');
  assert.equal(await form.locator('[name=imageSearchProvider]').inputValue(),'serper');
  await form.locator('[name=imageSearchProvider]').selectOption('brave');
  await form.locator('[name=imageSearchKey]').fill('test-brave-secret');
  await form.getByRole('button',{name:'Lưu kết nối'}).click();
  await page.getByText('Đã lưu kết nối.').waitFor();
  const cfg = await page.request.get('/api/integrations/settings').then(response => response.json());
  assert.equal(cfg.imageSearch.provider,'brave');
  assert.equal(cfg.imageSearch.configured,true);
  assert.ok(!JSON.stringify(cfg).includes('test-brave-secret'));
  await form.getByRole('button',{name:'Gỡ kết nối'}).click();
  await page.getByText('Đã gỡ kết nối.').waitFor();
  const fallback = await page.request.get('/api/google/search?q=oak').then(response => response.json());
  assert.equal(fallback.configured,false);
};

async function testCatalogue(page,useAi = false,withGuide = false) {
  const {PDFDocument,rgb,StandardFonts} = require('pdf-lib');
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const colors = [];
  for (let n=0;n<2;n++) {
    const sheet = pdf.addPage([600,600]);
    for (let i=0;i<9;i++) {
      const id = n*9+i;
      const color = [((id*71+70)%200+20)/255,((id*37+80)%200+20)/255,((id*131+90)%200+20)/255];
      colors.push(color.map(value => Math.round(value*255)));
      const x = 30+(i%3)*190, y = 430-Math.floor(i/3)*190;
      sheet.drawRectangle({x,y,width:150,height:130,color:rgb(...color)});
      sheet.drawText('MS ' + (3000+id) + ' - Oak ' + (id+1) + ' 60x60',{x:x+12,y:y-10,size:10,font});
    }
  }
  if (process.env.PDFJS_TEST_DIR) await page.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/**',route => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1);
    return route.fulfill({path:path.join(process.env.PDFJS_TEST_DIR,name),contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}});
  });
  let aiRequests = 0;
  if (useAi) {
    await page.route('**/api/ai/jobs/start',route => {
      aiRequests++;
      const body = route.request().postDataJSON();
      assert.equal(body.kind,'catalogue');
      assert.equal(body.pages.length,2);
      assert.match(body.pages[0].image,/^data:image\/jpeg;base64,/);
      assert.ok(body.pages[0].text.some(label => /MS 3000/.test(label.text) && label.x > 0));
      if (withGuide) {
        assert.equal(body.guide.prompt,'Chỉ lấy ô vân hình chữ nhật.');
        const [example] = body.guide.examples;
        assert.match(example.image,/^data:image\/jpeg;base64,/);
        assert.ok(example.crop.x > .2 && example.codeBox);
      }
      return route.fulfill({json:{success:true,job:{id:'test-catalogue',status:'running'}}});
    });
    await page.route('**/api/project-hub/jobs/status?jobId=test-catalogue',route => route.fulfill({json:{job:{status:'done',result:{items:colors.map((_,id) => {
      const i = id%9;
      return {page:Math.floor(id/9)+1,code:'MS '+(3000+id),name:'Oak '+(id+1),size:'60x60',confidence:.95,
        bbox:{x:(30+(i%3)*190)/600,y:(40+Math.floor(i/3)*190)/600,w:150/600,h:130/600}};
    })}}}}));
  }
  await openMaterials(page);
  await page.locator('[data-sidebar=library] .material-sidebar-actions [data-action=open-library]').click();
  await page.locator('.asset-library-dialog [data-cat=ancuong-wood]').click();
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=pdf]').setInputFiles({name:'fixture-ancuong.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await modal.locator('[name=collection]').fill('Vân gỗ thử');
  await modal.locator('[name=finish]').fill('Mờ');
  if (useAi) {
    await modal.locator('[name=useAi]').check();
    await modal.locator('[name=suppliers]').fill('Kho A');
  }
  if (withGuide) {
    await modal.locator('[name=includeCode]').uncheck();
    const example = await page.evaluate(() => {
      const canvas = Object.assign(document.createElement('canvas'),{width:200,height:100});
      canvas.getContext('2d').fillRect(0,0,200,100);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await modal.locator('details:has([data-catalogue-guide])>summary').click();
    await modal.locator('[name=guidePrompt]').fill('Chỉ lấy ô vân hình chữ nhật.');
    await modal.locator('[name=guideImages]').setInputFiles({name:'mau.png',mimeType:'image/png',buffer:Buffer.from(example,'base64')});
    for (const field of ['crop','codeBox']) {
      await modal.locator('[data-guide-box=' + field + ']').click();
      const crop = page.locator('.wood-crop-dialog');
      const box = await crop.locator('.wood-crop-frame').boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
      await page.mouse.down();
      await page.mouse.move(box.x+box.width/2+10,box.y+box.height/2);
      await page.mouse.up();
      await crop.getByRole('button',{name:'Áp dụng khung cắt'}).click();
    }
    await modal.locator('[name=guideName]').fill('Vân ngang');
    await modal.locator('[data-guide-save]').click();
    await modal.locator('[name=guidePrompt]').fill('');
    await modal.locator('[name=guidePreset]').selectOption('');
    await modal.locator('[name=guidePreset]').selectOption('Vân ngang');
    assert.equal(await modal.locator('[name=guidePrompt]').inputValue(),'Chỉ lấy ô vân hình chữ nhật.');
  }
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  const save = modal.locator('[data-save-wood]');
  await page.waitForFunction(() => !document.querySelector('.wood-catalogue-controls [type=submit]')?.disabled,null,{timeout:25000});
  assert.ok(await save.isEnabled(),await modal.getByRole('status').textContent());
  const cards = modal.locator('.wood-catalogue-card');
  assert.equal(await cards.count(),18);
  assert.equal(aiRequests,0,'Giữ nhận dạng cục bộ khi trang đã ghép ảnh với mã');
  const pixels = await cards.evaluateAll(cards => cards.map(card => {
    const canvas = card.querySelector('canvas'), ctx = canvas.getContext('2d');
    return {code:card.querySelector('[data-wood-code-input]').value,ratio:canvas.width/canvas.height,
      rgb:[...ctx.getImageData(Math.floor(canvas.width/2),Math.floor(canvas.height/2),1,1).data.slice(0,3)]};
  }));
  for (const [i,entry] of pixels.entries()) {
    assert.equal(entry.code,'MS ' + (3000+i));
    if (withGuide) assert.ok(Math.abs(entry.ratio-150/130) < .03);
    assert.ok(entry.rgb.every((value,ch) => Math.abs(value-colors[i][ch]) < 12),JSON.stringify(entry));
  }
  await cards.first().locator('[data-show-catalogue-detail]').click();
  await modal.locator('[data-edit-wood-crop]').click();
  const crop = page.locator('.wood-crop-dialog');
  const frame = crop.locator('.wood-crop-frame');
  const before = await frame.boundingBox();
  await page.mouse.move(before.x+before.width/2,before.y+before.height/2);
  await page.mouse.down();
  await page.mouse.move(before.x+before.width/2+8,before.y+before.height/2+3);
  await page.mouse.up();
  assert.ok((await frame.boundingBox()).x > before.x);
  await crop.getByRole('button',{name:'Áp dụng khung cắt'}).click();
  await cards.last().locator('[data-wood-include]').uncheck();
  await save.click();
  await modal.getByText('Đã lưu 17 mã · bỏ qua 0 mã trùng.').waitFor({timeout:25000});
  await save.click();
  await modal.getByText('Đã lưu 0 mã · bỏ qua 17 mã trùng.').waitFor();
  if (useAi) {
    await modal.locator('[name=suppliers]').fill('Kho B');
    await save.click();
    await modal.getByText('Đã lưu 0 mã · bỏ qua 17 mã trùng.').waitFor();
    const library = await page.request.get('/api/library').then(response => response.json());
    const matches = library.items.filter(item => item.code === 'MS 3000');
    assert.equal(matches.length,1);
    assert.deepEqual(matches[0].suppliers,['Kho A','Kho B']);
    assert.equal(matches[0].size,'600x600');
  }
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.evaluate(() => modify(() => { sheet.groups[0].name = 'MÃ GỖ'; }));
  const cell = page.locator('[data-row="g1-r1"] .image-cell[data-slot="0"]');
  await cell.click();
  const picker = page.locator('.asset-popover');
  await picker.getByLabel('Dòng sản phẩm').selectOption('Vân gỗ thử');
  await picker.locator('input[type=search]').fill('van go thu');
  await picker.locator('[data-wood-code="MS 3000"]').click();
  assert.equal(await page.locator('[data-row="g1-r1"] [data-field=code]').first().inputValue(),'MS 3000');
  await cell.locator('.image-open img').waitFor();
}
cases['17.6'] = page => testCatalogue(page);
cases['19.5'] = page => testCatalogue(page,true);
cases['20.6'] = page => testCatalogue(page,true,true);

cases['18.2'] = async page => {
  await openMaterials(page);
  await page.evaluate(() => {
    const anchor = document.createElement('button');
    anchor.style.cssText = 'position:fixed;top:90vh;left:50vw';
    document.body.append(anchor);
    GDHomeAssets.pickLibrary(anchor,{});
  });
  const panel = page.locator('.asset-popover');
  await panel.waitFor();
  const bounds = await panel.boundingBox();
  const {height,width} = page.viewportSize();
  assert.equal(await panel.getAttribute('data-direction'),'left');
  assert.ok(bounds.y >= 0 && bounds.y+bounds.height <= height && bounds.height >= 400);
  assert.ok(bounds.x >= 0 && bounds.x+bounds.width <= width);
};

cases['18.5'] = async page => {
  await openMaterials(page);
  const cell = page.locator('[data-row="g1-r1"] .image-cell[data-slot="0"]');
  await cell.focus();
  await pasteFixture(page,'items');
  await cell.locator('.image-open img').waitFor();
  await page.evaluate(() => modify(() => Object.assign(sheet.groups[0].rows[0].options[0],{code:'MFC 416 EV',autoName:true})));
  const check = position => page.evaluate(position => {
    materialView.export = {codePosition:position};
    const cell = materialPaperForExport(sheet).querySelector('[data-row="g1-r1"] .image-cell[data-slot="0"]');
    return [!!cell.querySelector('.image-code-tag'),!!cell.querySelector('.pa-caption')];
  },position);
  assert.deepEqual(await check('above'),[true,false]);
  assert.deepEqual(await check('below'),[false,true]);
  assert.deepEqual(await check('both'),[true,true]);
  await cell.locator('[data-action=cell-menu]').click();
  await page.locator('.image-cell-dropdown-menu').getByRole('button',{name:/Xoá ảnh/}).click();
  assert.equal(await cell.locator('[data-field=code]').inputValue(),'');
  await page.evaluate(() => undo(false));
  assert.equal(await cell.locator('[data-field=code]').inputValue(),'MFC 416 EV');
  await cell.locator('[data-field=code]').fill('Mã gõ tay');
  await cell.locator('[data-action=cell-menu]').click();
  await page.locator('.image-cell-dropdown-menu').getByRole('button',{name:/Xoá ảnh/}).click();
  assert.equal(await cell.locator('[data-field=code]').inputValue(),'Mã gõ tay');
};

cases['18.4'] = async page => {
  await openMaterials(page);
  const label = 'MFC 612 T · Óc Chó Walnut Elegance với tên rất dài để kiểm tra xuống dòng';
  const code = page.locator('[data-row="g1-r1"] .pa-caption textarea').first();
  await code.fill(label);
  assert.ok(await code.evaluate(field => field.clientHeight > 2*parseFloat(getComputedStyle(field).lineHeight)));
  await page.evaluate(() => { materialView.export = {codePosition:'below'}; });
  await page.locator('.hdr-split-caret').click();
  await page.locator('[data-image-mode=preview]').click();
  const printed = page.locator('#print-sheet [data-row="g1-r1"] .pa-caption .sheet-value').first();
  assert.equal(await printed.textContent(),label);
  assert.ok(await printed.evaluate(field => field.offsetHeight > 2*parseFloat(getComputedStyle(field).lineHeight)));
};

cases['18.3'] = async page => {
  await openMaterials(page);
  const asset = 'a'.repeat(64) + '.webp';
  await page.route('**/api/materials/assets/' + asset,route => route.fulfill({status:404}));
  const brands = await page.evaluate(async asset => {
    await GDHomeAssets.addItems('ancuong-wood',[
      {code:'MS 7241',brand:'Minh Long',name:'Gỗ óc chó',collection:'Vân gỗ',full:asset,thumb:asset},
      {code:'MS 7241',brand:'Hãng thử',name:'Sồi trắng',collection:'Laminate',full:asset,thumb:asset}
    ]);
    const {woods} = await GDHomeAssets.loadWoodData();
    return woods.filter(item => item.code === 'MS 7241' || item.code === 'MFC 7241 T').map(item => item.brand).sort();
  },asset);
  assert.deepEqual(brands,['An Cường','Hãng thử','Minh Long']);
  await page.evaluate(() => modify(() => { sheet.groups[0].name = 'MÃ GỖ'; }));
  const cell = page.locator('[data-row="g1-r1"] .image-cell[data-slot="0"]');
  await cell.click();
  const picker = page.locator('.asset-popover');
  await picker.getByLabel('Hãng',{exact:true}).selectOption('Minh Long');
  await picker.getByLabel('Dòng sản phẩm').selectOption('Vân gỗ');
  await picker.locator('input[type=search]').fill('go oc cho');
  await picker.locator('[data-wood-code="MS 7241"]').click();
  assert.equal(await page.evaluate(() => sheet.groups[0].rows[0].options[0].brand),'Minh Long');
  await page.locator('[data-sidebar=library] .material-sidebar-actions [data-action=open-library]').click();
  await page.locator('.asset-library-dialog [data-cat=ancuong-wood]').click();
  await page.locator('[data-import-wood]').click();
  await page.locator('.wood-catalogue-dialog [name=brand]').fill('Hãng tự nhập');
  assert.equal(await page.locator('.wood-catalogue-dialog [name=brand]').inputValue(),'Hãng tự nhập');
};

cases['18.10'] = async page => {
  const asset = 'a'.repeat(64) + '.webp';
  let uploads = 0;
  await page.route('**/api/materials/assets**',route => {
    if (route.request().method() === 'POST') uploads++;
    return route.fulfill({status:404});
  });
  await openMaterials(page);
  await page.evaluate(asset => modify(() => {
    const row = sheet.groups[0].rows[0];
    row.render = [{full:asset,thumb:asset}];
    row.options[0].images = [{full:asset,thumb:asset}];
  }),asset);
  const from = slot => page.locator('[data-row=g1-r1] [data-slot="' + slot + '"] .image-open');
  const to = slot => page.locator('[data-row=g1-r2] [data-slot="' + slot + '"]');
  await from('render').dragTo(to('render'));
  await to('render').locator('.image-open').waitFor();
  await from('render').waitFor();
  const dataTransfer = await page.evaluateHandle(() => new DataTransfer());
  await from('0').dispatchEvent('dragstart',{dataTransfer});
  await to('0').dispatchEvent('dragover',{dataTransfer,shiftKey:true});
  assert.ok((await to('0').getAttribute('class')).includes('material-image-drop-target'));
  await to('0').dispatchEvent('drop',{dataTransfer,shiftKey:true});
  await to('0').locator('.image-open').waitFor();
  assert.equal(await from('0').count(),0);
  const target = await page.evaluate(() => sheet.groups[0].rows[1]);
  assert.equal(target.render[0].full,asset);
  assert.equal(target.options[0].images[0].thumb,asset);
  assert.equal(uploads,0);
  await page.evaluate(() => undo(false));
  await from('0').waitFor();
  assert.equal(await to('0').locator('.image-open').count(),0);
};

cases['18.9'] = async page => {
  await openMaterials(page);
  const candidates = await page.evaluate(() => {
    const original = materials.sheets;
    try {
      materials.sheets = [
        {projectId:'p1',title:'Tủ bếp - V2'},
        {projectId:'p2',title:'Tủ bếp - V1'}
      ];
      return [
        versionedMaterialTitle('p1','Tủ bếp - V2 (bản sao)','2026-11-09'),
        versionedMaterialTitle('p2','Tủ bếp','2026-11-09'),
        versionedMaterialTitle('p3','Tủ bếp','2026-11-09')
      ];
    } finally { materials.sheets = original; }
  });
  assert.deepEqual(candidates,['Tủ bếp - V2 (09/11)','Tủ bếp - V2','Tủ bếp - V1']);
  await page.evaluate(() => {
    createSheet('p1','Bảng chốt mã mới',[newGroup('Nhóm',['Dòng'])]);
  });
  await page.waitForFunction(() => sheet.id && sheet.title === 'Bảng chốt mã mới - V1');
  await page.evaluate(() => createSheet('p1',sheet.title,[newGroup('Nhóm',['Dòng'])]));
  await page.waitForFunction(() => sheet.id && sheet.title === 'Bảng chốt mã mới - V2');
  const list = await page.request.get('/api/materials').then(r => r.json());
  assert.deepEqual(list.sheets.filter(item => item.title.startsWith('Bảng chốt mã mới')).map(item => item.title).sort(),
    ['Bảng chốt mã mới - V1','Bảng chốt mã mới - V2']);
};

cases['18.8'] = async page => {
  const asset = 'a'.repeat(64) + '.webp';
  await page.route('**/api/materials/assets/' + asset,route => route.fulfill({status:404}));
  await page.route('**/api/project-hub/project?id=p1',route => route.fulfill({json:{project:{hub:{documents:[]}}}}));
  await page.route('**/api/google/search?*',route => route.fulfill({json:{configured:true,items:[
    {title:'Mẫu trực tuyến',link:'https://example.com/oak.png',thumbnail:'data:image/png;base64,' + imageFixture}
  ]}}));
  await page.route('**/api/google/proxy-image',route => {
    assert.equal(route.request().postDataJSON().url,'https://example.com/oak.png');
    return route.fulfill({contentType:'image/png',body:Buffer.from(imageFixture,'base64')});
  });
  await openMaterials(page);
  const category = await page.evaluate(async asset => {
    const data = await GDHomeAssets.loadLibrary();
    const category = data.categories[0].id;
    await GDHomeAssets.addItems(category,[{name:'Oak mẫu trong kho',full:asset,thumb:asset}]);
    return category;
  },asset);
  const cell = id => page.locator('[data-row="g1-r' + id + '"] .image-cell[data-slot="0"]');
  const panel = page.locator('.asset-popover');
  await cell(1).click();
  await panel.locator('[data-picker-category="' + category + '"]').check();
  await panel.locator('input[type=search]').fill('Oak');
  await panel.getByRole('heading',{name:'Tìm trên mạng'}).waitFor();
  assert.equal(await panel.locator('.asset-card').count(),1);
  assert.ok(await panel.locator('[data-save-online-image]').isChecked());
  const saved = page.waitForResponse(response => response.url().endsWith('/api/library/items') && response.request().method() === 'POST');
  await panel.locator('[data-google-idx="0"]').click();
  await saved;
  await cell(1).locator('.image-open img').waitFor();
  assert.ok((await page.request.get('/api/library').then(r => r.json())).items.some(item => item.name === 'Mẫu trực tuyến' && item.categoryId === category));
  await cell(2).click();
  await panel.locator('input[type=search]').fill('Riêng');
  await panel.locator('[data-save-online-image]').uncheck();
  let saves = 0;
  page.on('request',request => { if (request.url().endsWith('/api/library/items') && request.method() === 'POST') saves++; });
  await panel.locator('[data-google-idx="0"]').click();
  await cell(2).locator('.image-open img').waitFor();
  assert.equal(saves,0);
  await page.locator('[data-sidebar=library] .material-sidebar-actions [data-action=open-library]').click();
  const library = page.locator('.asset-library-dialog');
  await library.locator('input[type=search]').fill('Oak');
  await library.getByRole('heading',{name:'Tìm trên mạng'}).waitFor();
  await library.locator('.close-dialog').click();
  await library.waitFor({state:'detached'});
  for (const picker of ['pickPaint','pickWood','pickRender']) {
    await page.evaluate(picker => GDHomeAssets[picker](document.querySelector('.image-cell'),{projectId:'p1'}),picker);
    const search = panel.locator('input[type=search]');
    await search.fill('Catalogue999');
    assert.equal(await search.inputValue(),'Catalogue999',picker);
    await panel.getByRole('heading',{name:'Tìm trên mạng'}).waitFor().catch(async error => { throw new Error(picker + ': ' + await panel.textContent(),{cause:error}); });
    await page.keyboard.press('Escape');
  }
};

cases['19.1'] = async page => {
  await openMaterials(page);
  assert.ok(await page.locator('.image-empty-hint').count());
  await page.locator('.hdr-split-caret').click();
  await page.locator('[data-image-mode=preview]').click();
  const paper = page.locator('#print-sheet');
  await paper.waitFor();
  assert.doesNotMatch(await paper.innerHTML(),/Bấm để chọn|Ctrl\+V/);
  assert.equal(await paper.locator('.image-empty-hint').count(),0);
};

cases['19.2'] = async page => {
  await openMaterials(page);
  const library = () => page.request.get('/api/library').then(r => r.json());
  const seeded = await library();
  const paint = seeded.items.find(item => item.kind === 'paint' && item.code === '30YY 72/107');
  assert.ok(paint.builtin && !paint.full);
  assert.equal((await library()).items.length,seeded.items.length);
  await page.evaluate(() => modify(() => { sheet.groups[0].name = 'SƠN TƯỜNG'; }));
  await page.locator('[data-row=g1-r1] [data-slot="0"]').click();
  await page.locator('[data-paint-code="30YY 72/107"]').click();
  await page.waitForFunction(async id => (await fetch('/api/library').then(r => r.json())).items.find(item => item.id === id)?.used === 1,paint.id);
  await page.request.post('/api/library/items/delete',{data:{ids:[paint.id]}});
  assert.ok(!(await library()).items.some(item => item.id === paint.id));
  assert.ok(!(await library()).items.some(item => item.kind === 'paint' && item.code === paint.code && item.brand === paint.brand));
};

cases['19.3'] = async page => {
  await openMaterials(page);
  await page.evaluate(async () => {
    await GDHomeAssets.addItems('cat-6',[
      {name:'Gạch 60x60',brand:'Hãng A',tags:['mờ'],suppliers:['Kho A','Kho B'],full:'a'.repeat(64)+'.webp',thumb:'a'.repeat(64)+'.webp'},
      {name:'Gạch 30x60',brand:'Hãng A',tags:['bóng'],suppliers:['Kho B'],full:'b'.repeat(64)+'.webp',thumb:'b'.repeat(64)+'.webp'}
    ]);
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
  });
  const dialog = page.locator('.asset-library-dialog');
  await dialog.getByLabel('600×600 (1)').check();
  await dialog.getByLabel('Kho A (1)').check();
  assert.equal(await dialog.locator('.asset-card').count(),1);
  assert.match(await dialog.locator('.asset-card').textContent(),/600×600.*Hãng A/s);
};

cases['19.4'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  const ids = await page.evaluate(async () => {
    const {added} = await GDHomeAssets.addItems('cat-6',['a','b','c'].map(letter => ({
      name:letter,full:letter.repeat(64)+'.webp',thumb:letter.repeat(64)+'.webp'
    })));
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
    return added.map(item => item.id);
  });
  const dialog = page.locator('.asset-library-dialog');
  await dialog.locator('[data-bulk-select]').first().click();
  await dialog.locator('[data-bulk-select]').last().click({modifiers:['Shift']});
  assert.equal(await dialog.locator('[data-bulk-select]:checked').count(),3);
  await autoAccept(page,'mờ');
  await dialog.locator('[data-bulk=addTags]').click();
  await dialog.locator('[data-facet=tags][data-value="mờ"]').waitFor();
  const read = () => page.request.get('/api/library').then(r => r.json()).then(data => data.items.filter(item => ids.includes(item.id)));
  assert.ok((await read()).every(item => item.tags.includes('mờ')));
  await dialog.locator('[data-bulk=undo]').click();
  await dialog.locator('[data-facet=tags][data-value="mờ"]').waitFor({state:'detached'});
  assert.ok((await read()).every(item => !item.tags.includes('mờ')));
};

cases['19.7'] = async page => {
  let saved;
  await page.route('**/api/integrations/settings',route => {
    if (route.request().method() === 'POST') saved = route.request().postDataJSON().notionCustomerMap;
    return route.fulfill({json:{ai:{},notion:{},providers:[],notionCustomerDb:'Mẫu'}});
  });
  await page.route('**/api/notion/customers?preview=1',route => route.fulfill({json:{
    columns:[{name:'Cột lạ',type:'place'}],map:{},items:['Phố A','Phố B','Phố C'].map(value => ({values:{'Cột lạ':value}}))
  }}));
  await page.goto('/');
  await page.evaluate(() => GDHomeConnections.open('notion-profile'));
  const form = page.locator('[data-profile-map-form]');
  await form.locator('[name=address]').selectOption('Cột lạ');
  await form.getByText('Phố A · Phố B · Phố C').waitFor();
  await form.getByRole('button',{name:'Lưu ánh xạ'}).click();
  await page.getByText('Đã lưu ánh xạ hồ sơ.').waitFor();
  assert.equal(saved.address,'Cột lạ');
};

cases['19.6'] = async page => {
  await page.route('**/api/catalogue/web',route => {
    assert.deepEqual(route.request().postDataJSON().urls,['https://example.com/gach']);
    return route.fulfill({json:{items:[{name:'Gạch mẫu',code:'G-19',size:'60x60',brand:'Hãng mẫu',supplier:'example.com',
      image:'https://example.com/gach.png'}]}});
  });
  await page.route('**/api/catalogue/image',route => {
    assert.equal(route.request().postDataJSON().url,'https://example.com/gach.png');
    return route.fulfill({contentType:'image/png',body:webPhoto('gach')});
  });
  await openMaterials(page);
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=autoSave]').uncheck();
  await modal.locator('[name=urls]').fill('https://example.com/gach');
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  const card = modal.locator('.wood-catalogue-card');
  await card.waitFor();
  const supplier = modal.locator('[data-catalogue-details] [data-catalogue-supplier]');
  assert.equal(await supplier.inputValue(),'example.com');
  await supplier.fill('Kho gạch');
  await modal.locator('[data-save-wood]').click();
  await modal.getByText('Đã lưu 1 mã · bỏ qua 0 mã trùng.').waitFor();
  const library = await page.request.get('/api/library').then(r => r.json());
  const item = library.items.find(item => item.code === 'G-19');
  assert.equal(item.categoryId,'cat-6');
  assert.equal(item.size,'600x600');
  assert.deepEqual(item.suppliers,['Kho gạch']);
};

cases['19.11'] = async page => {
  await openMaterials(page);
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await page.locator('[data-folder-input]').evaluate((input,base64) => {
    const file = new File([Uint8Array.from(atob(base64),c => c.charCodeAt(0))],'Mẫu.png',{type:'image/png'});
    Object.defineProperty(file,'webkitRelativePath',{value:'SÀN/LOẠI 1 - AMBON FLOOR/Mẫu.png'});
    Object.defineProperty(input,'files',{value:[file]});
    input.dispatchEvent(new Event('change'));
  },imageFixture);
  const review = page.locator('.asset-folder-dialog');
  assert.equal(await review.getByLabel('Tag thư mục').inputValue(),'Sàn, Loại 1, Ambon Floor');
  let writes = 0;
  page.on('request',request => { if (request.method() === 'POST' && request.url().includes('/api/library')) writes++; });
  await review.getByRole('button',{name:'Chạy thử 10 mẫu',exact:true}).click();
  await review.getByText(/Chạy thử 1 mẫu · chưa lưu/).waitFor();
  assert.equal(writes,0);
  await review.locator('[data-folder-save]').click();
  await review.getByText(/Hoàn tất/).waitFor();
  const data = await page.request.get('/api/library').then(r => r.json());
  assert.deepEqual(data.items.find(item => item.name === 'Mẫu').tags,['Sàn','Loại 1','Ambon Floor']);
};

async function drawAnCuongTile(pdf,sheet,x,y,code) {
  const {rgb} = require('pdf-lib');
  const qr = await pdf.embedPng(await require('qrcode').toBuffer('GDHOME-' + code,{margin:0,scale:6}));
  sheet.drawRectangle({x:x+5,y:y+67,width:139,height:213,color:rgb(.65,.48,.32)});
  sheet.drawText('MFC-MS ' + code + ' SC01',{x:x+5,y:y+43,size:10});
  sheet.drawText('SONOMA OAK',{x:x+5,y:y+24,size:9});
  sheet.drawImage(qr,{x:x+104,y:y+5,width:40,height:40});
}

async function openAnCuongReview(page,pdf) {
  if (process.env.PDFJS_TEST_DIR) await page.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/**',route =>
    route.fulfill({path:path.join(process.env.PDFJS_TEST_DIR,new URL(route.request().url()).pathname.split('/').at(-1)),
      contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
  await openMaterials(page);
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'ancuong-wood'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=layout]').selectOption('ancuong');
  await modal.locator('[name=collection]').fill('An Cường mẫu');
  await modal.locator('[name=useAi]').check();
  await modal.locator('[name=pdf]').setInputFiles({name:'demo.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await page.waitForFunction(() => !document.querySelector('.wood-catalogue-dialog [type=submit]').disabled);
  return modal;
}

function anCuongCropContainsCard(canvas) {
  const {width,height} = canvas;
  const ctx = canvas.getContext('2d');
  const [red] = ctx.getImageData(Math.floor(width/2),Math.floor(height/3),1,1).data;
  const countDark = (left,top,w,h) => {
    const pixels = ctx.getImageData(left,top,w,h).data;
    return pixels.filter((value,i) => i%4 === 0 && value < 85).length;
  };
  return red > 100 && red < 210 &&
    countDark(0,Math.floor(height*.80),Math.floor(width*.66),Math.floor(height*.16)) > width*.15 &&
    countDark(Math.floor(width*.72),Math.floor(height*.83),Math.floor(width*.27),Math.floor(height*.16)) > width;
}

cases['19.8'] = async page => {
  const pdf = await require('pdf-lib').PDFDocument.create();
  await drawAnCuongTile(pdf,pdf.addPage([150,287]),0,0,461);
  const modal = await openAnCuongReview(page,pdf);
  const card = modal.locator('.wood-catalogue-card');
  await card.waitFor({timeout:15000});
  assert.equal(await card.locator('[data-wood-code-input]').inputValue(),'MS 461');
  assert.equal(await card.locator('[data-wood-name-input]').inputValue(),'SONOMA OAK');
  assert.equal(await modal.locator('[data-catalogue-field=finish]').inputValue(),'SC01');
  assert.equal(await modal.locator('[data-catalogue-field=material]').inputValue(),'MFC');
  await page.waitForFunction(() => !document.querySelector('[data-save-wood]').disabled);
  assert.ok(await card.locator('canvas').evaluate(anCuongCropContainsCard),'Khung gồm ô vân, dòng mã và QR');
};

cases['20.1'] = async page => {
  const pdf = await require('pdf-lib').PDFDocument.create();
  const certificate = pdf.addPage([450,861]);
  certificate.drawText('ISO 9001 / SA 8000',{x:40,y:700,size:30});
  certificate.drawText('MFC-MS 777 SC01',{x:40,y:200,size:12});
  const sheet = pdf.addPage([450,861]);
  for (let i=0; i<9; i++) await drawAnCuongTile(pdf,sheet,(i%3)*150,Math.floor(i/3)*287,461+i);
  await page.addInitScript(() => { Object.defineProperty(window,'BarcodeDetector',{value:undefined}); });
  let calls = 0;
  await page.route('**/api/ai/jobs/start',route => {
    calls++;
    return route.abort();
  });
  const modal = await openAnCuongReview(page,pdf);
  const cards = modal.locator('.wood-catalogue-card');
  assert.equal(await cards.count(),9,await modal.locator('[role=status]').innerText());
  assert.deepEqual((await cards.locator('[data-wood-code-input]').evaluateAll(inputs => inputs.map(input => input.value))).sort(),
    Array.from({length:9},(_,i) => 'MS ' + (461+i)));
  assert.equal(calls,0,'Không gọi AI cho trang chứng chỉ hoặc trang có lớp văn bản');
  assert.equal(await cards.locator('[data-wood-include]:checked').count(),9);
  for (const canvas of await cards.locator('canvas').all()) assert.ok(await canvas.evaluate(anCuongCropContainsCard));
  await modal.locator('[data-save-wood]').click();
  await modal.getByText(/Đã lưu 9 mã/).waitFor();
  const data = await page.request.get('/api/library').then(r => r.json());
  const saved = data.items.find(item => item.code === 'MS 461' && item.full);
  assert.ok(saved?.view?.y < .45,'Vùng nhìn mặc định đặt vào ô vân');
};

cases['20.5'] = async page => {
  await page.setViewportSize({width:1440,height:900});
  const pdf = await require('pdf-lib').PDFDocument.create();
  const sheet = pdf.addPage([450,861]);
  for (let i=0; i<9; i++) await drawAnCuongTile(pdf,sheet,(i%3)*150,Math.floor(i/3)*287,800+i);
  const modal = await openAnCuongReview(page,pdf);
  const cards = modal.locator('.wood-catalogue-card');
  assert.equal(await cards.count(),9);
  await modal.locator('[data-catalogue-select=clear]').click();
  await cards.first().scrollIntoViewIfNeeded();
  const a = await cards.first().locator('canvas').boundingBox();
  const c = await cards.nth(2).locator('canvas').boundingBox();
  const f = await cards.nth(5).locator('canvas').boundingBox();
  assert.equal(a.y,f.y,'Ít nhất 6 thẻ cùng hàng');
  assert.ok((await cards.first().boundingBox()).height <= 122);
  async function marquee(from,to) {
    await page.mouse.move(from.x+18,from.y+30);
    await page.mouse.down();
    await page.mouse.move(to.x+42,to.y+58,{steps:5});
    await page.mouse.up();
  }
  await marquee(a,c);
  assert.equal(await modal.locator('[data-catalogue-count]').textContent(),'Đã chọn 3/9');
  await page.keyboard.down('Alt');
  await marquee(a,a);
  await page.keyboard.up('Alt');
  assert.equal(await modal.locator('[data-catalogue-count]').textContent(),'Đã chọn 2/9');
  await modal.locator('[data-catalogue-filter]').selectOption('selected');
  assert.equal(await modal.locator('.wood-catalogue-card:visible').count(),2);
  await modal.locator('[data-catalogue-filter]').selectOption('all');
  await cards.first().focus();
  await page.keyboard.press('Control+a');
  assert.equal(await modal.locator('[data-catalogue-count]').textContent(),'Đã chọn 9/9');
  await modal.locator('[data-batch-collection]').fill('Dòng vân mới');
  await modal.locator('[data-catalogue-assign]').click();
  await cards.first().locator('[data-show-catalogue-detail]').click();
  assert.equal(await modal.locator('[data-catalogue-field=collection]').inputValue(),'Dòng vân mới');
  await cards.first().locator('canvas').dblclick({position:{x:35,y:40}});
  const preview = page.locator('.asset-view-dialog');
  await preview.waitFor();
  await page.keyboard.press('ArrowRight');
  await preview.locator('[data-view=previous]:enabled').waitFor();
  await page.keyboard.press('Escape');
  await preview.waitFor({state:'detached'});
};

cases['20.2'] = async page => {
  const pdf = await require('pdf-lib').PDFDocument.create();
  const sheet = pdf.addPage([300,287]);
  await drawAnCuongTile(pdf,sheet,0,0,8761);
  await drawAnCuongTile(pdf,sheet,150,0,8762);
  const modal = await openAnCuongReview(page,pdf);
  await modal.locator('[name=category]').selectOption('cat-1');
  await page.evaluate(() => {
    window.libraryChanges = 0;
    document.addEventListener('gdhome:library-changed',() => window.libraryChanges++);
  });
  await modal.locator('[data-save-wood]').click();
  await modal.getByText(/Đã lưu 2 mã/).waitFor();
  assert.ok(await page.evaluate(() => window.libraryChanges > 0));
  await modal.locator('.close-dialog').click();
  await page.locator('.asset-library-dialog .close-dialog').click();
  await page.evaluate(() => modify(() => { sheet.groups[0].name = 'MÃ GỖ'; }));
  await page.locator('[data-row=g1-r1] .image-cell[data-slot="0"]').click();
  const picker = page.locator('.asset-popover');
  await picker.locator('input[type=search]').fill('876');
  for (const code of ['MS 8761','MS 8762']) {
    const sample = picker.locator('[data-wood-code="' + code + '"] img');
    await sample.waitFor();
    await page.waitForFunction(node => !!node.naturalWidth,await sample.elementHandle());
  }
};

cases['20.3'] = async page => {
  await openMaterials(page);
  const [a,b] = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'),{width:200,height:100});
    const ctx = canvas.getContext('2d'), items = [];
    for (const [i,color] of ['#bb5533','#2277aa'].entries()) {
      ctx.fillStyle = color;
      ctx.fillRect(0,0,200,100);
      const full = await GDHomeAssets.storeAsset(await new Promise(resolve => canvas.toBlob(resolve)));
      items.push({full,thumb:full,kind:'wood',code:'TEST205'+i,name:'Vân '+i,brand:'Hãng '+i,...(i ? {view:{x:.6,y:.5,z:1.2}} : {})});
    }
    modify(() => { sheet.groups[0].name = 'MÃ GỖ'; });
    return (await GDHomeAssets.addItems('cat-1',items)).added;
  });
  const cell = page.locator('[data-row=g1-r1] .image-cell[data-slot="0"]');
  async function pick(code) {
    await cell.locator('[data-action=cell-menu]').click();
    await page.getByRole('button',{name:'Chọn mã gỗ'}).click();
    const picker = page.locator('.asset-popover');
    await picker.locator('input[type=search]').fill(code);
    await picker.locator('[data-wood-code="' + code + '"]').click();
  }
  await pick(a.code);
  assert.equal(await cell.locator('.image-open img').getAttribute('data-asset'),a.thumb);
  await pick(b.code);
  assert.equal(await cell.locator('.image-open img').getAttribute('data-asset'),b.thumb);
  assert.equal(await page.locator('[data-row=g1-r1] [data-field=code]').first().inputValue(),b.code);
  await page.waitForFunction(async id => {
    const data = await fetch('/api/materials').then(r => r.json());
    return data.sheets[0].groups[0].rows[0].options[0].libraryItemId === id;
  },b.id);
  const current = await page.evaluate(() => sheet.groups[0].rows[0].options[0]);
  assert.deepEqual(current.images,[{full:b.full,thumb:b.thumb,view:b.view}]);
  assert.equal(current.brand,b.brand);
  assert.equal(current.color,b.name);
  assert.equal(current.imageSource,'library');
  await page.locator('#material-header-actions [data-action=undo]').click();
  assert.equal(await cell.locator('.image-open img').getAttribute('data-asset'),a.thumb);
  assert.equal(await page.locator('[data-row=g1-r1] [data-field=code]').first().inputValue(),a.code);
  await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'),{width:20,height:20});
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    await attachImages(sheet.groups[0].rows[0],'0',[new File([blob],'manual.png',{type:'image/png'})],true);
  });
  const manual = await page.evaluate(() => sheet.groups[0].rows[0].options[0]);
  assert.equal(manual.imageSource,'manual');
  assert.notEqual(manual.images[0].full,a.full);
  assert.equal(manual.images[1].full,a.full);
};

cases['20.4'] = async page => {
  await openMaterials(page);
  const [target,source,near,byHash] = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'),{width:75,height:50});
    const ctx = canvas.getContext('2d'), assets = [];
    for (const color of ['#aa8866','#446688','#337744']) {
      ctx.fillStyle = color;
      ctx.fillRect(0,0,75,50);
      assets.push(await GDHomeAssets.storeAsset(await new Promise(resolve => canvas.toBlob(resolve))));
    }
    const specs = [
      ['ZQF-Á 87654321 X01','Hãng A',assets[0]],
      ['zqfa87654321x01','Hãng B',assets[1]],
      ['ZQFA87654321X02','Hãng C',assets[2]],
      ['Mã khác','Hãng D',assets[2]]
    ];
    const {added} = await GDHomeAssets.addItems('cat-1',specs.map(([code,brand,full],index) =>
      ({code,brand,full,thumb:full,name:'Mẫu gộp '+index,tags:['Tag '+index],suppliers:['Kho '+index]})));
    libraryPicked(sheet.groups[0].rows[0],'0',added[1]);
    await flushSave();
    GDHomeAssets.openLibrary({categoryId:'cat-1'});
    return added;
  });
  const loadPa = () => page.request.get('/api/materials').then(r => r.json()).then(data => data.sheets[0].groups[0].rows[0].options[0]);
  assert.equal((await loadPa()).libraryItemId,source.id);
  await page.locator('[data-find-duplicates]').click();
  const dialog = page.locator('.asset-merge-dialog');
  const group = dialog.locator('fieldset').filter({has:page.locator('[data-asset-id="' + target.id + '"]')});
  for (const item of [target,source,near,byHash]) await group.locator('[data-asset-id="' + item.id + '"]').waitFor();
  await group.locator('input[type=radio][value="' + target.id + '"]').check();
  await group.locator('[data-merge-include][value="' + source.id + '"]').check();
  const optional = group.locator('[data-merge-include][value="' + byHash.id + '"]');
  if (await optional.isChecked()) await optional.uncheck();
  await group.locator('[data-merge-group]').click();
  await dialog.getByText(/Đã gộp mã/).waitFor();
  const loadLibrary = () => page.request.get('/api/library').then(r => r.json());
  let data = await loadLibrary();
  const saved = data.items.find(item => item.id === target.id);
  assert.equal(saved.full,target.full);
  assert.ok(saved.brands.includes(source.brand) && saved.tags.includes('Tag 1') && saved.suppliers.includes('Kho 1'));
  assert.ok(!data.items.some(item => item.id === source.id));
  assert.equal((await loadPa()).libraryItemId,target.id);
  assert.equal(await page.evaluate(() => sheet.groups[0].rows[0].options[0].libraryItemId),target.id);
  await dialog.locator('[data-merge-undo]').click();
  await dialog.getByText(/Đã hoàn tác/).waitFor();
  data = await loadLibrary();
  assert.ok(data.items.some(item => item.id === source.id));
  assert.equal((await loadPa()).libraryItemId,source.id);
};

cases['20.15'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  const emptyId = await page.evaluate(async () => {
    await GDHomeAssets.addItems('cat-6',['Chỉ A','Gạch khác'].map((name,i) => ({
      name,tags:[i ? 'thô' : 'bóng'],full:(i ? 'b' : 'a').repeat(64)+'.webp',thumb:(i ? 'b' : 'a').repeat(64)+'.webp'
    })));
    await GDHomeAssets.addItems('cat-5',['Đá B1','Đá B2'].map((name,i) => ({
      name,tags:[i ? 'thô' : 'bóng'],full:(i ? 'd' : 'c').repeat(64)+'.webp',thumb:(i ? 'd' : 'c').repeat(64)+'.webp'
    })));
    await GDHomeAssets.addItems('cat-4',Array.from({length:48},(_,i) => {
      const file = i.toString(16).padStart(64,'e')+'.webp';
      return {name:'Mẫu nhiều '+i,full:file,thumb:file};
    }));
    const {category} = await GDHomeAssets.saveCategory('Hạng mục rỗng kiểm thử');
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
    return category.id;
  });
  const library = page.locator('.asset-library-dialog');
  await library.locator('.asset-card').getByText('Chỉ A').waitFor();
  const bounds = await library.boundingBox();
  const filter = root => root.locator('[data-facet=tags][data-value="bóng"]');
  await filter(library).click();
  assert.equal(await library.locator('.asset-card').count(),1);
  await library.locator('input[type=search]').fill('Gạch khác');
  await library.getByText('Không có mẫu khớp bộ lọc', {exact:false}).waitFor();
  await library.locator('[data-clear-facets]').click();
  await library.locator('.asset-card').getByText('Gạch khác').waitFor();
  await library.locator('input[type=search]').fill('');
  await filter(library).click();
  await library.locator('[data-cat=cat-5]').click();
  await library.locator('.asset-card').getByText('Đá B2').waitFor();
  assert.equal(await library.locator('.asset-card').count(),2);
  assert.deepEqual(await library.boundingBox(),bounds);
  await library.locator('[data-cat=cat-4]').click();
  await library.locator('.asset-card').getByText('Mẫu nhiều 47',{exact:true}).waitFor();
  assert.deepEqual(await library.boundingBox(),bounds);
  assert.ok(await library.locator('.asset-library-main').evaluate(main => main.scrollHeight > main.clientHeight));
  const emptyCategory = '[data-cat="' + emptyId + '"]';
  await library.locator(emptyCategory).click();
  await library.locator(emptyCategory+'[aria-current=true]').waitFor();
  assert.equal(await library.locator('.asset-card').count(),0);
  assert.deepEqual(await library.boundingBox(),bounds);
  await library.locator('.close-dialog').click();
  await page.evaluate(() => GDHomeAssets.pickLibrary(document.querySelector('[data-row=g1-r1] .image-cell[data-slot="0"]'),{
    groupName:'Gạch ốp lát',onPick:() => {}
  }));
  const picker = page.locator('.asset-popover');
  await filter(picker).click();
  assert.equal(await picker.locator('.asset-card').count(),1);
  await picker.locator('[data-picker-category=cat-5]').check();
  await picker.locator('.asset-card').getByText('Đá B2').waitFor();
  assert.equal(await picker.locator('.asset-card').count(),2);
};

cases['20-drive-menu'] = async page => {
  await openMaterials(page);
  let linked = true, manual = 0;
  const status = () => ({available:true,linked,folderUrl:linked ? 'https://drive.google.com/drive/folders/test-folder' : undefined,
    lastAt:manual ? '2026-11-09T19:00:00Z' : undefined,files:4});
  await page.route('**/api/drive-backup',route => route.fulfill({json:status()}));
  await page.route('**/api/drive-backup/run',route => {
    manual++;
    return route.fulfill({json:status()});
  });
  await page.route('**/api/drive-backup/unlink',route => {
    linked = false;
    return route.fulfill({json:status()});
  });
  await page.evaluate(() => GDHomeConnections.open('backup'));
  const section = page.locator('[data-drive-backup]');
  await section.getByRole('button',{name:'Sao lưu ngay'}).click();
  await section.getByText(/Lần gần nhất.*4 tệp/).waitFor();
  assert.equal(manual,1);
  assert.equal(await section.getByRole('link',{name:'Mở thư mục Drive'}).getAttribute('href'),'https://drive.google.com/drive/folders/test-folder');
  await autoAccept(page);
  await section.getByRole('button',{name:'Hủy liên kết'}).click();
  await section.getByRole('button',{name:'Liên kết thư mục Drive'}).waitFor();
  assert.equal(linked,false);
};

cases['20-library-ui'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  const {sourceId,itemId} = await page.evaluate(async () => {
    const {category} = await GDHomeAssets.saveCategory('Kho gạch cũ');
    const sample = (name,size,letter) => {
      const file = letter.repeat(64)+'.webp';
      return {name,size,full:file,thumb:file,tags:['Nội thất']};
    };
    await GDHomeAssets.addItems('cat-6',[sample('Gạch A','400x400','a'),sample('Gạch B','300x300','b')]);
    const {added} = await GDHomeAssets.addItems(category.id,[sample('Mẫu kho cũ','400x400','c')]);
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
    return {sourceId:category.id,itemId:added[0].id};
  });
  const library = page.locator('.asset-library-dialog'), sidebar = library.locator('.asset-filter-sidebar');
  const menu = library.locator('.asset-library-context');
  const editor = page.locator('.asset-attribute-editor');
  const size = value => sidebar.locator('[data-facet=size][data-value="' + value + '"]');
  await size('300x300').waitFor();
  const measure = () => Promise.all([library,sidebar,library.locator('.asset-library-navigation')].map(locator => locator.boundingBox()));
  const originalBounds = await measure();
  await library.getByRole('tab',{name:'Thuộc tính'}).click();
  await library.locator('[data-attribute-row]').first().waitFor();
  assert.deepEqual(await measure(),originalBounds);
  await library.getByRole('tab',{name:'Mẫu vật liệu'}).click();
  await size('300x300').waitFor();
  assert.deepEqual(await measure(),originalBounds);

  await size('300x300').click({button:'right'});
  await menu.getByRole('button',{name:'Sửa giá trị',exact:true}).click();
  await editor.locator('[name=value]').fill('600x600');
  await editor.getByRole('button',{name:'Lưu giá trị'}).click();
  await size('600x600').waitFor();
  await size('600x600').click({button:'right'});
  await menu.getByRole('button',{name:'Gộp vào giá trị…'}).click();
  await editor.locator('[name=target]').selectOption('400x400');
  await editor.getByRole('button',{name:'Gộp',exact:true}).click();
  await size('600x600').waitFor({state:'detached'});
  assert.equal(await sidebar.getByLabel('400×400 (2)').count(),1);

  await sidebar.locator('[data-filter-group=tags] summary').click({button:'right'});
  await menu.getByRole('button',{name:'Xem bảng giá trị'}).click();
  await library.getByRole('table').waitFor();
  assert.equal(await library.locator('[data-attribute-key]').inputValue(),'tags');
  await library.getByRole('row').getByText('Nội thất',{exact:true}).waitFor();
  assert.deepEqual(await measure(),originalBounds);

  const source = library.locator('[data-cat="' + sourceId + '"]');
  await source.click({button:'right'});
  await autoAccept(page,'Kho gạch cũ đã đổi tên');
  await menu.getByRole('button',{name:'Sửa tên hạng mục'}).click();
  await source.getByText('Kho gạch cũ đã đổi tên',{exact:true}).waitFor();
  await source.click({button:'right'});
  await menu.getByRole('button',{name:'Gộp vào hạng mục…'}).click();
  await editor.locator('[name=target]').selectOption('cat-6');
  await editor.getByRole('button',{name:'Gộp',exact:true}).click();
  await source.waitFor({state:'detached'});
  await library.getByRole('tab',{name:'Mẫu vật liệu'}).click();
  await library.locator('[data-asset-id="' + itemId + '"]').waitFor();
  const {items,categories} = await page.request.get('/api/library').then(response => response.json());
  assert.equal(items.find(item => item.id === itemId).categoryId,'cat-6');
  assert.deepEqual(categories.find(category => category.id === 'cat-6').aliases,['Kho gạch cũ đã đổi tên']);
  assert.deepEqual(await measure(),originalBounds);

  await page.goto('/chot-ma');   // trang Lịch không nạp thư viện vật liệu nữa
  await page.waitForFunction(() => window.GDHomeAssets);
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await library.getByRole('tab',{name:'Thuộc tính'}).click();
  await library.getByRole('table').waitFor();
};

cases['20-category-merge-target'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  const {sourceId,itemId} = await page.evaluate(async () => {
    const {category} = await GDHomeAssets.saveCategory('Kho gỗ cũ');
    const {added} = await GDHomeAssets.addItems(category.id,[{
      name:'Mẫu kho gỗ cũ',full:'a'.repeat(64)+'.webp',thumb:'a'.repeat(64)+'.webp'
    }]);
    GDHomeAssets.openLibrary({categoryId:category.id});
    return {sourceId:category.id,itemId:added[0].id};
  });
  const library = page.locator('.asset-library-dialog');
  const menu = library.locator('.asset-library-context');
  const target = library.locator('[data-cat=ancuong-wood]');
  await library.locator('[data-cat="' + sourceId + '"]').click({button:'right'});
  await menu.getByRole('button',{name:'Gộp vào hạng mục…'}).click();
  const merge = page.locator('.asset-attribute-editor');
  await merge.locator('[name=target]').selectOption('ancuong-wood');
  await merge.getByRole('button',{name:'Gộp',exact:true}).click();
  await library.locator('[data-asset-id="' + itemId + '"]').waitFor();
  await library.getByLabel('Thao tác hạng mục').click();
  assert.ok(await library.locator('[data-cat-rename]').isVisible());
  assert.ok(await library.locator('[data-cat-delete]').isVisible());
  await library.getByLabel('Thao tác hạng mục').click();

  await target.click({button:'right'});
  await menu.getByRole('button',{name:'Xoá hạng mục'}).waitFor();
  await autoAccept(page,'Kho gỗ hợp nhất');
  await menu.getByRole('button',{name:'Sửa tên hạng mục'}).click();
  await target.getByText('Kho gỗ hợp nhất',{exact:true}).waitFor();
  await library.getByLabel('Thao tác hạng mục').click();
  await autoAccept(page);
  await library.locator('[data-cat-delete]').click();
  await page.getByText(/Hạng mục còn mẫu/).waitFor();

  const data = await page.request.get('/api/library').then(response => response.json());
  assert.equal(data.categories.find(category => category.id === 'ancuong-wood').name,'Kho gỗ hợp nhất');
  const ids = data.items.filter(item => item.categoryId === 'ancuong-wood').map(item => item.id);
  const moved = await page.request.post('/api/library/items/bulk',{data:{ids,categoryId:'cat-5'}});
  assert.ok(moved.ok());
  await page.evaluate(() => GDHomeAssets.loadLibrary(true));
  await target.click({button:'right'});
  await autoAccept(page);
  await menu.getByRole('button',{name:'Xoá hạng mục'}).click();
  await target.waitFor({state:'detached'});
  const reloaded = await page.request.get('/api/library').then(response => response.json());
  assert.equal(reloaded.categories.some(category => category.id === 'ancuong-wood'),false);
  assert.equal(reloaded.items.find(item => item.id === itemId).categoryId,'cat-5');
};

cases['21.6'] = async page => {
  await page.setViewportSize({width:1280,height:720});
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  const empty = await page.evaluate(async () => {
    const {category} = await GDHomeAssets.saveCategory('Hạng mục kiểm thử với tên rất dài trên một dòng');
    await GDHomeAssets.addItems('cat-6',Array.from({length:24},(_,i) => {
      const file = i.toString(16).padStart(64,'a')+'.webp';
      return {name:'Mẫu '+i,full:file,thumb:file};
    }));
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
    return category.id;
  });
  const library = page.locator('.asset-library-dialog');
  const option = id => library.locator('[data-cat="'+id+'"]');
  await library.locator('.asset-card').first().waitFor();
  for (const [width,height] of [[1280,720],[1440,900],[1920,1080],[1100,720]]) {
    await page.setViewportSize({width,height});
    const dimensions = await library.evaluate(dialog => {
      const column = dialog.querySelector('.asset-category-column'), add = column.querySelector('[data-cat-add]');
      const row = dialog.querySelector('.asset-grid');
      return {fit:dialog.scrollHeight <= dialog.clientHeight,
        bottom:column.getBoundingClientRect().bottom-add.getBoundingClientRect().bottom,
        columns:getComputedStyle(row).gridTemplateColumns.split(' ').length};
    });
    assert.ok(dimensions.fit);
    assert.ok(dimensions.bottom <= 2);
    assert.ok(dimensions.columns >= 4);
  }
  assert.match(await option(empty).locator('span').getAttribute('title'),/rất dài/);
  const strip = library.locator('.asset-upload-strip');
  await strip.locator('summary').click();
  await strip.locator('.asset-drop').waitFor({state:'hidden'});
  await option(empty).click();
  await library.getByText('Chưa có ảnh trong hạng mục này.').waitFor();
  assert.ok(await library.locator('.asset-library-main').evaluate(main => main.scrollHeight <= main.clientHeight));
  assert.ok(await library.locator('.asset-facets').evaluate(facets => facets.scrollHeight <= facets.clientHeight));
};

cases['21.4'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  await page.evaluate(async () => {
    await GDHomeAssets.addItems('cat-6',[{name:'Gạch A',price:320000,priceUnit:'m²'},
      {name:'Gạch B',price:200000,priceUnit:'viên'},{name:'Gạch C'}].map((item,index) => {
      const file = String(index).repeat(64)+'.webp';
      return {...item,full:file,thumb:file};
    }));
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
  });
  const library = page.locator('.asset-library-dialog');
  const toggle = library.getByLabel('Hiện giá');
  await toggle.waitFor();
  assert.equal(await toggle.isChecked(),false);
  assert.equal(await library.locator('.asset-card-price').count(),0);
  await toggle.check();
  await library.locator('.asset-card-price').first().waitFor();
  await library.getByLabel('Sắp xếp').selectOption('priceUp');
  assert.deepEqual(await library.locator('.asset-card figcaption strong').allTextContents(),['Gạch B','Gạch A','Gạch C']);
  const min = library.getByLabel('Giá từ');
  await min.fill('300000');
  await min.press('Tab');
  assert.deepEqual(await library.locator('.asset-card figcaption strong').allTextContents(),['Gạch A']);
  await min.clear();
  await min.press('Tab');
  await library.getByLabel('Chọn Gạch A').click();
  await library.getByLabel('Chọn Gạch B').click();
  await library.getByRole('button',{name:'Đặt giá',exact:true}).click();
  const editor = page.locator('.asset-attribute-editor');
  await editor.getByLabel('Giá (₫)').fill('100000');
  await editor.getByLabel('Đơn vị giá').fill('tấm');
  await editor.getByLabel('Ghi chú giá').fill('Nội bộ');
  await editor.getByRole('button',{name:'Lưu giá'}).click();
  await editor.waitFor({state:'detached'});
  assert.equal(await library.locator('.asset-card-price[title="Nội bộ"]').count(),2);
  await library.getByLabel('Chọn Gạch A').click();
  await library.getByLabel('Chọn Gạch B').click();
  await library.getByRole('button',{name:'Đặt giá',exact:true}).click();
  await editor.getByLabel('Chiết khấu (%)',{exact:true}).fill('25');
  await editor.getByRole('button',{name:'Lưu giá',exact:true}).click();
  await editor.waitFor({state:'detached'});
  const discounted=(await page.request.get('/api/library').then(r=>r.json())).items.filter(item=>['Gạch A','Gạch B'].includes(item.name));
  assert.ok(discounted.every(item=>item.price===100000 && item.purchasePrice===75000 && item.priceUnit==='tấm' && item.priceNote==='Nội bộ'));
  await page.reload();
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await library.locator('.asset-card-price').first().waitFor();
  assert.equal(await toggle.isChecked(),true);
  await toggle.uncheck();
  await library.locator('.asset-card-price').first().waitFor({state:'detached'});
  assert.equal(await library.getByLabel('Sắp xếp').locator('option[value=priceUp]').count(),0);
};

cases['21.5'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  await page.evaluate(async () => {
    await GDHomeAssets.addItems('cat-6',Array.from({length:12},(_,i) => {
      const file = i.toString(16).padStart(64,'a')+'.webp';
      return {name:'Mẫu lọc '+(i+1),size:'600x600',tags:['Tag '+(i+1)],full:file,thumb:file};
    }));
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
  });
  const library = page.locator('.asset-library-dialog');
  await library.getByRole('tab',{name:'Thuộc tính'}).click();
  await autoAccept(page,'Chống trượt');
  await library.getByRole('button',{name:'Thêm nhóm tuỳ chỉnh'}).click();
  await library.locator('[data-attribute-key] option:checked').filter({hasText:'Chống trượt'}).waitFor({state:'attached'});
  const custom = await library.locator('[data-attribute-key]').inputValue();
  await library.getByRole('tab',{name:'Mẫu vật liệu'}).click();
  await library.locator('figcaption').filter({hasText:/^Mẫu lọc 1$/}).dblclick();
  const editor = page.locator('.asset-attribute-editor');
  await editor.getByLabel('Chống trượt').fill('R11');
  await editor.getByRole('button',{name:'Lưu mẫu'}).click();
  await editor.waitFor({state:'detached'});
  await library.getByRole('button',{name:'Tuỳ chỉnh cột lọc'}).click();
  await editor.getByLabel('Hiện Chống trượt').check();
  await editor.getByLabel('Hiện Kích thước').uncheck();
  await editor.getByLabel('Tên nhóm Tag').fill('Nhãn riêng');
  await editor.locator('[data-filter-key=tags] [draggable]').dragTo(editor.locator('[data-filter-key=review]'),{targetPosition:{x:10,y:1}});
  await editor.getByRole('button',{name:'Lưu bộ lọc'}).click();
  const tags = library.locator('[data-filter-group=tags]');
  await tags.locator('summary').filter({hasText:'Nhãn riêng'}).waitFor();
  assert.equal(await library.locator('[data-filter-group=size]').count(),0);
  assert.equal(await tags.locator('[data-filter-value]:visible').count(),8);
  await tags.getByRole('button',{name:'Xem thêm'}).click();
  assert.equal(await tags.locator('[data-filter-value]:visible').count(),12);
  await tags.getByRole('searchbox').fill('Tag 12');
  assert.equal(await tags.locator('[data-filter-value]:visible').count(),1);
  await tags.locator('summary').click();
  await page.waitForFunction(async () => (await fetch('/api/library').then(r => r.json())).filterPreferences['cat-6'][0].collapsed);
  await library.locator('[data-cat=cat-5]').click();
  await library.locator('[data-cat=cat-6]').click();
  assert.equal(await tags.getAttribute('open'),null);
  await library.locator('[data-filter-group="'+custom+'"]').getByLabel('R11 (1)').check();
  assert.equal(await library.locator('.asset-card').count(),1);
  await library.getByRole('button',{name:'Tuỳ chỉnh cột lọc'}).click();
  await editor.getByRole('button',{name:'Về mặc định'}).click();
  await library.locator('[data-filter-group=size]').waitFor();
  assert.equal(await library.locator('[data-filter-group="'+custom+'"]').count(),0);
};

cases['20.17'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  await page.evaluate(async () => {
    await GDHomeAssets.addItems('cat-6',[
      {name:'Gạch A',size:['600x600','300x600'],full:'a'.repeat(64)+'.webp',thumb:'a'.repeat(64)+'.webp'},
      {name:'Gạch B',size:'300x600, 600x600',full:'b'.repeat(64)+'.webp',thumb:'b'.repeat(64)+'.webp'}
    ]);
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
  });
  const library = page.locator('.asset-library-dialog');
  const choose = value => library.locator('[data-facet=size][data-value="' + value + '"]').click();
  await choose('600x600');
  assert.equal(await library.locator('.asset-card').count(),1);
  await library.locator('.asset-card').getByText('Gạch A').waitFor();
  await choose('300x600');
  assert.equal(await library.locator('.asset-card').count(),1);
  await library.locator('.asset-card').getByText('Gạch B').waitFor();
  await choose('');
  assert.equal(await library.locator('.asset-card').count(),2);
};

cases['20.16'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  await page.evaluate(async () => {
    await GDHomeAssets.addItems('cat-6',[{name:'Mẫu có lọc',brand:'Hãng A',size:'600x600',tags:['bóng'],
      full:'a'.repeat(64)+'.webp',thumb:'a'.repeat(64)+'.webp'}]);
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
  });
  const library = page.locator('.asset-library-dialog'), sidebar = library.locator('.asset-filter-sidebar');
  const brand = sidebar.locator('[data-filter-group=brand]');
  assert.ok(await sidebar.locator('[data-filter-group=category]').count());
  await brand.getByLabel('Hãng A (1)').waitFor();
  const categories = await sidebar.locator('.asset-category-column').boundingBox();
  const attributes = await sidebar.locator('.asset-facets').boundingBox();
  assert.ok(attributes.x >= categories.x+categories.width && Math.abs(attributes.y-categories.y) <= 2);
  await brand.locator('summary').click();
  assert.equal(await brand.getByLabel('Hãng A (1)').isVisible(),false);
  await page.setViewportSize({width:850,height:740});
  await sidebar.waitFor({state:'hidden'});
  const toggle = library.locator('[data-asset-filter-toggle]');
  await toggle.click();
  await sidebar.waitFor();
  await sidebar.getByLabel('600×600 (1)').check();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await toggle.click();
  await sidebar.waitFor({state:'hidden'});
};

cases['20.18'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  const [a,b] = await page.evaluate(async () => (await GDHomeAssets.addItems('cat-6',['Mẫu A','Mẫu B'].map((name,i) => ({
    name,full:(i ? 'b' : 'a').repeat(64)+'.webp',thumb:(i ? 'b' : 'a').repeat(64)+'.webp'
  })))).added);
  const picker = page.locator('.asset-popover');
  const openPicker = () => page.evaluate(() => GDHomeAssets.pickLibrary(document.querySelector('[data-row=g1-r1] .image-cell[data-slot="0"]'),{
    groupName:'Gạch ốp lát',onPick:() => {}
  }));
  for (const item of [a,b,b,b]) {
    await openPicker();
    const done = page.waitForResponse(r => r.url().endsWith('/api/library/items/update') && r.ok());
    await picker.locator('[data-asset-id="' + item.id + '"] [data-asset-pick]').click();
    await done;
  }
  await openPicker();
  await picker.locator('.asset-card').first().waitFor();
  const first = () => picker.locator('.asset-card').first().getAttribute('data-asset-id');
  assert.equal(await first(),b.id);
  assert.equal(await picker.locator('.asset-card').first().locator('.asset-usage').textContent(),'3');
  await picker.locator('[data-asset-favorite="' + a.id + '"]').click();
  await picker.locator('[data-asset-favorite="' + a.id + '"][aria-pressed=true]').waitFor();
  assert.equal(await first(),a.id);
  await picker.getByLabel('Sắp xếp').selectOption('name');
  assert.equal(await first(),a.id);
  await picker.getByLabel('Chỉ mục yêu thích (1)').check();
  assert.equal(await picker.locator('.asset-card').count(),1);
  await picker.locator('[data-favorite-undo]').click();
  await picker.locator('[data-asset-favorite="' + a.id + '"][aria-pressed=false]').waitFor();
  await picker.getByLabel('Sắp xếp').selectOption('used');
  assert.equal(await first(),b.id);
  const data = await page.request.get('/api/library').then(r => r.json());
  assert.equal(data.items.find(item => item.id === a.id).used,1);
  assert.ok(data.items.find(item => item.id === b.id).lastUsedAt > 0);
};

cases['20.11'] = async page => {
  await openMaterials(page);
  await page.route('**/api/materials/assets/*',route => route.fulfill({status:404}));
  await page.evaluate(async () => {
    await GDHomeAssets.addItems('cat-6',['Hãng mẫu A','Hãng mẫu B'].map((brand,i) => ({
      name:'Gạch mẫu '+i,brand,full:(i ? 'b' : 'a').repeat(64)+'.webp',thumb:(i ? 'b' : 'a').repeat(64)+'.webp'
    })));
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
  });
  const library = page.locator('.asset-library-dialog'), editor = page.locator('.asset-attribute-editor');
  const row = name => library.locator('[data-attribute-row]').filter({has:page.getByLabel(name,{exact:true})});
  await library.getByRole('tab',{name:'Thuộc tính'}).click();
  await library.locator('[data-attribute-key]').selectOption('brand');
  await row('Hãng mẫu A').locator('[data-attribute-action=edit]').click();
  await editor.locator('[name=value]').fill('Hãng mẫu C');
  await editor.getByLabel('Tất cả hạng mục',{exact:true}).uncheck();
  await editor.locator('[name=categories][value=cat-6]').check();
  await editor.getByRole('button',{name:'Lưu giá trị'}).click();
  await editor.waitFor({state:'detached'});
  await row('Hãng mẫu C').getByText('GẠCH ỐP LÁT',{exact:true}).waitFor();
  await row('Hãng mẫu C').locator('input').check();
  await row('Hãng mẫu B').locator('input').check();
  await library.locator('[data-attribute-target]').selectOption('Hãng mẫu B');
  await library.locator('[data-attribute-merge]').click();
  await row('Hãng mẫu B').getByText('2',{exact:true}).waitFor();
  await autoAccept(page);
  await row('Hãng mẫu B').locator('[data-attribute-action=delete]').click();
  await row('Hãng mẫu B').waitFor({state:'detached'});
  const data = await page.request.get('/api/library').then(r => r.json());
  assert.ok(data.items.filter(item => item.full).every(item => !item.brand));
  await library.getByRole('tab',{name:'Mẫu vật liệu'}).click();
  await library.locator('.asset-card figcaption').first().dblclick();
  await editor.locator('[name=finish]').fill('Bề mặt mới');
  await editor.getByRole('button',{name:'Lưu mẫu'}).click();
  await editor.waitFor({state:'detached'});
  const attrs = await page.request.get('/api/library/attributes').then(r => r.json());
  assert.equal(attrs.attributes.finish.find(row => row.name === 'Bề mặt mới').count,1);
};

cases['20.9'] = async page => {
  await openMaterials(page);
  let reads = 0;
  await page.route('**/api/catalogue/web',route => {
    reads++;
    const row = (code,image) => ({code,name:code,image:'https://example.com/' + image + '.png',brand:'Hãng lịch sử'});
    return route.fulfill({json:{items:reads === 1 ? [row('G-01','a')] :
      [row('g 01','c'),row('G-02','a'),row('G-03','b')]}});
  });
  await page.route('**/api/catalogue/image',route => route.fulfill({contentType:'image/png',
    body:webPhoto(route.request().postDataJSON().url)}));
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=autoSave]').uncheck();
  await modal.locator('[name=urls]').fill('https://example.com/gach/?utm_source=a#anh');
  const read = modal.getByRole('button',{name:'Bắt đầu nhập'});
  await read.click();
  await modal.locator('[data-save-wood]').click();
  await modal.getByText(/Đã lưu 1 mã/).waitFor();
  await modal.getByRole('tab',{name:'Đã nhập'}).click();
  await modal.getByRole('button',{name:'Xem kết quả'}).click();
  const result = page.locator('.catalogue-history-result');
  await result.getByText(/G-01/).waitFor();
  await result.locator('.close-dialog').click();
  await modal.getByRole('button',{name:'Nhập lại'}).click();
  assert.equal(await modal.locator('[name=urls]').inputValue(),'https://example.com/gach');
  await read.click();
  const duplicate = page.locator('.catalogue-duplicate-dialog');
  await duplicate.locator('[data-choice=cancel]').click();
  await modal.getByText('Đã huỷ nhập.').waitFor();
  assert.equal(reads,1);
  await read.click();
  await duplicate.locator('[data-choice=new]').click();
  await modal.locator('[data-save-wood]').click();
  await modal.getByText('Đã lưu 1 mã · bỏ qua 2 mã trùng.').waitFor();
  const data = await page.request.get('/api/library').then(r => r.json());
  assert.deepEqual(data.items.filter(item => item.brand === 'Hãng lịch sử').map(item => item.code).sort(),['G-01','G-03']);
  assert.ok(data.imports.every(entry => entry.status === 'done' && entry.count === 1));
};

cases['20.10'] = async page => {
  await openMaterials(page);
  const requests = [], aiRequests = [], images = [];
  await page.route('**/api/catalogue/web',route => {
    const {urls:[url],useAi} = route.request().postDataJSON();
    requests.push(url);
    aiRequests.push(useAi);
    const parsed = new URL(url), n = Number(parsed.searchParams.get('page') || 1);
    const prefix = parsed.pathname === '/stop' ? 'Y' : 'X';
    const row = code => ({code,name:code,image:'https://example.com/' + code + '.png'});
    const aiWarning = useAi ? 'Google Gemini · Đã hết hạn mức API. Model gemini-2.5-flash.' : undefined;
    return route.fulfill({json:{items:[row(prefix+n),...(n > 1 ? [row(prefix+'1')] : [])],total:3,aiWarning,
      next:n < 3 ? parsed.origin+parsed.pathname+'?page='+(n+1) : null}});
  });
  await page.route('**/api/catalogue/image',route => {
    images.push(route.request().postDataJSON().url);
    return route.fulfill({contentType:'image/png',body:webPhoto(images.at(-1))});
  });
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=urls]').fill('https://example.com/gach');
  assert.ok(await modal.locator('[name=autoSave]').isChecked());
  assert.equal(await modal.locator('[name=useWebAi]').isChecked(),false);
  await modal.locator('[name=useWebAi]').check();
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await modal.locator('[role=status]').filter({hasText:/Trang 2\/3 · [12] mẫu/}).waitFor();
  await modal.getByText('Đã lưu 3 mã · bỏ qua 0 mã trùng.').waitFor();
  assert.equal(requests.length,3);
  assert.deepEqual(aiRequests,[true,false,false]);
  assert.equal(images.length,3);
  assert.equal(await modal.locator('.wood-catalogue-card').count(),0);
  const data = await page.request.get('/api/library').then(r => r.json());
  assert.equal(data.imports.find(entry => entry.source.endsWith('/gach')).status,'done');
  const fallbackNotice = modal.locator('[data-source-warning]');
  await fallbackNotice.waitFor();
  assert.match(await fallbackNotice.textContent(),/Đã tiếp tục đọc HTML/);
  const items = data.items.filter(item => /^X[1-3]$/.test(item.code || ''));
  assert.equal(items.length,3);
  assert.ok(items.every(item => item.tags.includes('chua-duyet') && item.tags.includes('example.com')));
  await modal.locator('.close-dialog').click();
  const library = page.locator('.asset-library-dialog');
  await library.getByLabel('Chưa duyệt (3)').check();
  await library.locator('[data-bulk-select]').first().focus();
  await page.keyboard.press('Control+a');
  await library.locator('[data-bulk=reviewed]').click();
  await library.getByLabel('Chưa duyệt (3)').waitFor({state:'detached'});
  const saved = await page.request.get('/api/library').then(r => r.json());
  assert.ok(saved.items.filter(item => /^X[1-3]$/.test(item.code || '')).every(item => !item.tags.includes('chua-duyet')));
  await library.locator('[data-import-wood]').click();
  await modal.locator('[name=urls]').fill('https://example.com/stop');
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await modal.locator('[role=status]').filter({hasText:/Trang 1\/3 · 1 mẫu/}).waitFor();
  await modal.locator('[data-catalogue-cancel]').click();
  await modal.getByText(/Đã lưu 1 mã/).waitFor();
  assert.equal(requests.filter(url => new URL(url).pathname === '/stop').length,1);
  const partial = (await page.request.get('/api/library/imports').then(r => r.json())).imports.find(entry => entry.source.endsWith('/stop'));
  assert.deepEqual([partial.status,partial.count],['partial',1]);
};

cases['20.12'] = async page => {
  await openMaterials(page);
  if (process.env.PDFJS_TEST_DIR) await page.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/**',route =>
    route.fulfill({path:path.join(process.env.PDFJS_TEST_DIR,new URL(route.request().url()).pathname.split('/').at(-1)),
      contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
  const {PDFDocument} = require('pdf-lib');
  const files = [];
  for (const code of [8831,8832]) {
    const pdf = await PDFDocument.create();
    await drawAnCuongTile(pdf,pdf.addPage([150,287]),0,0,code);
    files.push({name:'go-'+code+'.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  }
  await page.route('**/api/catalogue/web',route => {
    const url = route.request().postDataJSON().urls[0];
    if (url.endsWith('/loi')) return route.fulfill({status:502,json:{message:'Nguồn kiểm thử bị lỗi'}});
    const code = url.endsWith('/a') ? 'WEB-A' : 'WEB-B';
    const aiWarning = code === 'WEB-A' ? 'Gemini · Đã hết hạn mức API.' : undefined;
    return route.fulfill({json:{items:[{code,name:code,image:url+'.png'}],aiWarning}});
  });
  await page.route('**/api/catalogue/image',route => route.fulfill({contentType:'image/png',body:webPhoto(route.request().postDataJSON().url)}));
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'ancuong-wood'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=useWebAi]').check();
  await modal.locator('[name=autoSave]').uncheck();
  await modal.locator('[name=layout]').selectOption('ancuong');
  await modal.locator('[name=collection]').fill('Catalogue thử');
  await modal.locator('[name=pdf]').setInputFiles(files);
  await modal.locator('[name=urls]').fill('https://example.com/a\nhttps://example.com/b\nhttps://example.com/loi');
  const dropped = await page.evaluateHandle(encoded => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([Uint8Array.from(atob(encoded),letter => letter.charCodeAt(0))],'Ảnh thư mục.png',{type:'image/png'}));
    return transfer;
  },imageFixture);
  await modal.locator('[data-catalogue-drop]').dispatchEvent('drop',{dataTransfer:dropped});
  const rows = modal.locator('[data-catalogue-source]');
  assert.equal(await rows.count(),6);
  // Ctrl+V ảnh (ảnh chụp màn hình) cũng vào hàng đợi; dán chữ vào ô link vẫn như thường
  await page.evaluate(encoded => {
    const data = new DataTransfer();
    data.items.add(new File([Uint8Array.from(atob(encoded),letter => letter.charCodeAt(0))],'image.png',{type:'image/png'}));
    document.querySelector('.wood-catalogue-dialog h2').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
  },imageFixture);
  assert.equal(await rows.count(),7,'Ctrl+V ảnh vào hàng đợi');
  const pasted = rows.filter({hasText:'dan-anh-'});
  await pasted.locator('[data-remove-source]').click();
  assert.equal(await rows.count(),6);
  const webB = rows.filter({hasText:'https://example.com/b'});
  await webB.locator('summary').click();
  await webB.locator('[data-source-setting=categoryId]').selectOption('cat-5');
  await webB.locator('[data-source-setting=brand]').fill('Hãng riêng');
  await webB.locator('[data-source-setting=suppliers]').fill('Kho riêng');
  await page.evaluate(() => {
    window.maxCatalogueWorkers = 0;
    const queue = document.querySelector('[data-catalogue-queue]');
    new MutationObserver(() => {
      window.maxCatalogueWorkers = Math.max(window.maxCatalogueWorkers,queue.querySelectorAll('[data-source-state=running]').length);
    }).observe(queue,{attributes:true,subtree:true});
  });
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await modal.locator('[data-save-wood]:enabled').waitFor();
  const quotaNotice = rows.filter({hasText:'https://example.com/a'}).locator('[data-source-warning]');
  await quotaNotice.waitFor();
  assert.match(await quotaNotice.textContent(),/Gemini.*hết hạn mức API/);
  assert.equal(await page.evaluate(() => window.maxCatalogueWorkers),2);
  assert.equal(await modal.locator('[data-source-state=done]').count(),5);
  assert.equal(await modal.locator('[data-source-state=error]').count(),1);
  assert.equal(await modal.locator('.wood-catalogue-card').count(),5);
  await modal.locator('[data-save-wood]').click();
  await modal.getByText(/Đã lưu 5 mã/).waitFor();
  assert.ok(await quotaNotice.isVisible());
  const data = await page.request.get('/api/library').then(r => r.json());
  const own = data.items.find(item => item.code === 'WEB-B');
  assert.deepEqual([own.categoryId,own.brand,own.suppliers],['cat-5','Hãng riêng',['Kho riêng']]);
  assert.equal(data.imports.filter(entry => entry.status === 'done').length,5);
  assert.equal(data.imports.find(entry => entry.source === 'https://example.com/a').status,'done');
};

cases['ai-name-filters'] = async page => {
  await openMaterials(page);
  const photo=webPhoto('ai-filter-material',320,320).toString('base64');
  await page.evaluate(async base64=>{
    const full=await GDHomeAssets.storeAsset(new Blob([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],{type:'image/png'}));
    const items=Array.from({length:220},(_,i)=>({code:'AI-'+i,name:(i%2 ? 'Phào nẹp tường ' : 'Phào chân tường ')+i,full,thumb:full,tags:['Giữ tag']}));
    for(let i=0;i<items.length;i+=50) await GDHomeAssets.addItems('cat-6',items.slice(i,i+50));
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
  },photo);
  let requests=0;
  await page.route('**/api/ai/library-filters',route=>{
    const body=route.request().postDataJSON(); requests++;
    assert.ok(body.items.length<=200);
    return route.fulfill({json:{groups:[{label:'Phào chân tường',ids:[...body.items.filter(item=>item.name.includes('chân')).map(item=>item.id),'unknown']},
      {label:'Phào nẹp tường',ids:body.items.filter(item=>item.name.includes('nẹp')).map(item=>item.id)}]}});
  });
  const library=page.locator('.asset-library-dialog');
  await library.locator('input[placeholder="Tìm theo tên / mã"]').fill('chân');
  await library.getByRole('button',{name:'✦ Lọc bằng AI theo tên',exact:true}).click();
  const modal=page.locator('.asset-ai-filter-dialog');
  await modal.getByRole('button',{name:'Áp dụng nhóm lọc',exact:true}).waitFor();
  await page.waitForFunction(()=>!document.querySelector('[data-apply-ai-filters]')?.disabled);
  assert.equal(requests,2);
  assert.equal(await modal.locator('[data-ai-filter-group]').count(),2);
  await modal.getByRole('button',{name:'Áp dụng nhóm lọc',exact:true}).click();
  await modal.waitFor({state:'detached'});
  let data=await page.request.get('/api/library').then(r=>r.json());
  const samples=data.items.filter(item=>item.code?.startsWith('AI-'));
  assert.equal(samples.length,220);
  assert.equal(samples.filter(item=>item.tags.includes('Phào chân tường')).length,110);
  assert.equal(samples.filter(item=>item.tags.includes('Phào nẹp tường')).length,110);
  assert.ok(samples.every(item=>item.tags.includes('Giữ tag')));
  await library.locator('input[placeholder="Tìm theo tên / mã"]').fill('');
  await library.locator('input[data-facet="tags"][data-value="Phào chân tường"]').check();
  await page.waitForFunction(()=>[...document.querySelectorAll('.asset-grid-managed .asset-card figcaption')].every(node=>node.textContent.includes('chân')));
  assert.ok(await library.locator('.asset-card').count()>0);
  await library.getByRole('button',{name:'Hoàn tác',exact:true}).click();
  data=await page.request.get('/api/library').then(r=>r.json());
  assert.ok(data.items.filter(item=>item.code?.startsWith('AI-')).every(item=>item.tags.length===1 && item.tags[0]==='Giữ tag'));
  await page.unroute('**/api/ai/library-filters');
  await library.getByRole('button',{name:'✦ Lọc bằng AI theo tên',exact:true}).click();
  await modal.getByRole('status').getByText(/Chưa kết nối AI/).waitFor();
};

cases['halinh-pagination'] = async page => {
  await openMaterials(page);
  const sources=[], root='https://halinhjsc.vn/phao-chi-ha-linh/60.htm/p';
  await page.route('**/api/catalogue/web',route=>{
    const url=route.request().postDataJSON().urls[0]; sources.push(url);
    const n=Number(url.slice(-1));
    return route.fulfill({json:{items:[{code:'PAGE-'+n,name:'Phào trang '+n,image:'https://example.com/page'+n+'.png'}],total:3,next:n<2?root+(n+1):null}});
  });
  await page.route('**/api/catalogue/image',route=>route.fulfill({contentType:'image/png',body:webPhoto(route.request().postDataJSON().url)}));
  await page.evaluate(()=>GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await page.locator('[data-import-wood]').click();
  const modal=page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=autoSave]').uncheck();
  await modal.locator('[name=urls]').fill(root+'0');
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.wood-catalogue-card').length===3);
  assert.deepEqual(sources,[root+'0',root+'1',root+'2']);
};

cases['vicostone-web'] = async page => {
  await openMaterials(page);
  await page.route('**/api/catalogue/web',route=>route.fulfill({json:{items:['BQ6984','BC3020','BS110'].map(code=>({code,name:'Đá '+code,brand:'VICOSTONE',
    image:'https://vicostone.com/-/media/'+code+'-fullslab.jpg',imageAlternates:['https://vicostone.com/-/media/'+code+'-fullslab.jpg?h=260']})),warnings:[]}}));
  await page.route('**/api/catalogue/image',route=>route.fulfill({contentType:'image/jpeg',body:webPhoto(route.request().postDataJSON().url,1000,500)}));
  await page.evaluate(()=>GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await page.locator('[data-import-wood]').click();
  const modal=page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=autoSave]').uncheck();
  await modal.locator('[name=urls]').fill('https://vicostone.com/vi-vn/product');
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await modal.locator('[data-save-wood]:enabled').waitFor({timeout:20000});
  assert.deepEqual(await modal.locator('[data-wood-code-input]').evaluateAll(nodes=>nodes.map(node=>node.value)),['BQ6984','BC3020','BS110']);
  assert.equal(await modal.locator('.wood-catalogue-card canvas').first().evaluate(canvas=>canvas.width/canvas.height),2);
  assert.doesNotMatch(await modal.locator('[data-source-warning]').innerText(),/raster|tải chưa thành công/);
};

cases['halinh-web'] = async page => {
  await openMaterials(page);
  const listing='https://halinhjsc.vn/phao-chi-ha-linh/62-phao-co-tran-pu.htm';
  const detail='https://halinhjsc.vn/phao-chi/2237-phao-tran-hoa-van-pupt-256.htm';
  const image='https://halinhjsc.vn/data/Product/pupt-256_1641442548.jpg';
  const large='https://halinhjsc.vn/data/PUPT-256(4).jpg';
  const sources=[];
  await page.route('**/api/catalogue/web',route=>{
    const url=route.request().postDataJSON().urls[0]; sources.push(url);
    return route.fulfill({json:{items:[{code:'PUPT-256',name:'Phào trần hoa văn PUPT-256',brand:'HÀ LINH',image,
      ...(url===listing ? {detail} : {imageAlternates:[large]})}],warnings:[]}});
  });
  await page.route('**/api/catalogue/image',route=>{
    const url=route.request().postDataJSON().url;
    return route.fulfill({contentType:'image/png',body:url===large ? webPhoto('large-halinh',1741,928) : webPhoto('thumb-halinh',400,213)});
  });
  await page.evaluate(()=>GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await page.locator('[data-import-wood]').click();
  const modal=page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=autoSave]').uncheck();
  await modal.locator('[name=urls]').fill(listing);
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await modal.locator('[data-save-wood]:enabled').waitFor({timeout:20000});
  assert.deepEqual(sources,[listing,detail]);
  assert.equal(await modal.locator('.wood-catalogue-card').count(),1);
  const ratio=await modal.locator('.wood-catalogue-card canvas').evaluate(canvas=>canvas.width/canvas.height);
  assert.ok(Math.abs(ratio-1741/928)<.02,String(ratio));
  await modal.locator('[data-save-wood]').click();
  await modal.getByText(/Đã lưu 1 mã/).waitFor();
  const saved=await page.request.get('/api/library').then(r=>r.json());
  const file=saved.items.find(item=>item.code==='PUPT-256').full;
  const dimensions=await page.evaluate(async file=>{
    const bitmap=await createImageBitmap(await fetch(await GDHomeAssets.assetUrl(file)).then(r=>r.blob()));
    const size=[bitmap.width,bitmap.height]; bitmap.close(); return size;
  },file);
  assert.ok(dimensions[0]>=1000 && Math.abs(dimensions[0]/dimensions[1]-1741/928)<.02,JSON.stringify(dimensions));
};

cases['21.3'] = async page => {
  await openMaterials(page);
  const seen = [], base = 'https://example.com/';
  await page.route('**/api/catalogue/web',route => route.fulfill({json:{items:[
    {code:'GD-211',name:'Ảnh gốc',image:base+'missing.png',imageAlternates:[base+'thumb.png',base+'large.png',base+'missing2.png']},
    {code:'GD-212',name:'Trùng nội dung',image:base+'copy.png'},
    {code:'GD-213',name:'Ảnh nhỏ',image:base+'icon.png'}
  ]}}));
  await page.route('**/api/catalogue/image',route => {
    const file = new URL(route.request().postDataJSON().url).pathname.slice(1);
    seen.push(file);
    if (file.startsWith('missing')) return route.fulfill({status:404});
    const body = file === 'thumb.png' ? webPhoto('thumbnail',400,400) : file === 'icon.png' ? webPhoto('small',200,200) : webPhoto('original',800,400);
    return route.fulfill({contentType:'image/png',body});
  });
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=autoSave]').uncheck();
  await modal.locator('[name=urls]').fill(base+'catalogue');
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await modal.locator('[data-save-wood]:enabled').waitFor();
  assert.deepEqual(seen,['missing.png','thumb.png','large.png','missing2.png','copy.png','icon.png']);
  assert.deepEqual(await modal.locator('[data-wood-code-input]').evaluateAll(nodes => nodes.map(node => node.value)),['GD-211']);
  assert.equal(await modal.locator('.wood-catalogue-card canvas').evaluate(canvas => canvas.width/canvas.height),2);
  assert.match(await modal.locator('[data-source-warning]').innerText(),/300 px/);
};

cases['20.12-bulk'] = async page => {
  await openMaterials(page);
  const png = Buffer.from(imageFixture,'base64');
  let processed = 0, transient = false, allowRetry = false;
  const aiRequests = [];
  await page.route('**/api/catalogue/web',route => {
    const {urls:[source],useAi} = route.request().postDataJSON();
    aiRequests.push(useAi);
    const url = new URL(source);
    const n = Number(url.searchParams.get('page') || 1), end = Math.min(n*60,161);
    const items = Array.from({length:end-(n-1)*60},(_,i) => {
      const code = 'LOT-' + ((n-1)*60+i+1);
      return {code,name:code,image:url.origin+'/'+code+'.png'};
    });
    return route.fulfill({json:{items,total:3,next:n < 3 ? url.origin+'/tiles?page='+(n+1) : null}});
  });
  await page.route('**/api/catalogue/image',route => route.fulfill({contentType:'image/png',body:webPhoto(route.request().postDataJSON().url)}));
  await page.route('**/api/materials/assets/*',route => route.fulfill({contentType:'image/png',body:png}));
  await page.route('**/api/materials/assets',route => {
    const index = processed+1;
    if (index === 99 && !transient) {
      transient = true;
      return route.fulfill({status:429,headers:{'Retry-After':'0'},json:{}});
    }
    processed++;
    if (index === 101 && !allowRetry) return route.fulfill({status:400,json:{message:'Ảnh kiểm thử chưa lưu được.'}});
    return route.fulfill({json:{name:'a'.repeat(64)+'.png'}});
  });
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=urls]').fill('https://example.com/tiles');
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await modal.getByText(/Đã lưu 160 mã.*1 mẫu chưa lưu/).waitFor({timeout:45000});
  assert.deepEqual(aiRequests,[false,false,false]);
  assert.equal(processed,161);
  assert.ok(transient);
  assert.equal(await modal.locator('.wood-catalogue-card').count(),1);
  assert.equal(await modal.locator('[data-wood-code-input]').inputValue(),'LOT-101');
  allowRetry = true;
  await modal.locator('[data-save-wood]').click();
  await modal.getByText(/Đã lưu 1 mã/).waitFor();
  const data = await page.request.get('/api/library').then(r => r.json());
  assert.equal(data.items.filter(item => item.categoryId === 'cat-6' && item.code?.startsWith('LOT-')).length,161);
  assert.deepEqual([data.imports[0].status,data.imports[0].count],['done',161]);
};

cases['20.6-code'] = async page => {
  await openMaterials(page);
  if (process.env.PDFJS_TEST_DIR) await page.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/**',route =>
    route.fulfill({path:path.join(process.env.PDFJS_TEST_DIR,new URL(route.request().url()).pathname.split('/').at(-1)),
      contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
  const {PDFDocument,rgb} = require('pdf-lib');
  await page.evaluate(async () => {
    await GDHomeAssets.addItems('cat-6',[{code:'MS 9381',brand:'Hãng mẫu',name:'Mẫu cũ',
      full:'a'.repeat(64)+'.png',thumb:'a'.repeat(64)+'.png'}]);
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
  });
  await page.route('**/api/materials/assets/' + 'a'.repeat(64) + '.png',route =>
    route.fulfill({contentType:'image/png',body:Buffer.from(imageFixture,'base64')}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=brand]').fill('Hãng mẫu');
  await modal.locator('[name=collection]').fill('Gạch thử');
  await modal.locator('[name=useAi]').uncheck();
  assert.ok(await modal.locator('[name=includeCode]').isChecked());
  async function read(includeCode) {
    const pdf = await PDFDocument.create();
    pdf.setTitle(includeCode ? 'Có dòng mã' : 'Ảnh riêng');
    const sheet = pdf.addPage([240,240]);
    sheet.drawRectangle({x:24,y:82,width:166,height:128,color:rgb(.1,.45,.65)});
    sheet.drawText('MS 9381',{x:30,y:62,size:15,color:rgb(.8,.05,.05)});
    await modal.locator('[name=includeCode]').setChecked(includeCode);
    await modal.locator('[name=pdf]').setInputFiles({name:'nhan-ma.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
    await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
    await modal.locator('[data-save-wood]:enabled').waitFor();
    return modal.locator('.wood-catalogue-card canvas').evaluate(canvas => {
      const rgba = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      return rgba.some((value,index) => index%4 === 0 && value > 120 && rgba[index+1] < 70 && rgba[index+2] < 70);
    });
  }
  assert.equal(await read(false),false,'Chế độ chỉ ảnh loại vùng chữ đỏ');
  await modal.locator('[data-remove-source]').click();
  assert.equal(await read(true),false,'Bố cục tự động giữ toàn bộ vùng mẫu và tách dòng mã khỏi ảnh');
  await modal.locator('[data-catalogue-destination]').selectOption('cat-5');
  await modal.locator('[data-assign-destination]').click();
  assert.match(await modal.locator('[data-catalogue-destination-label]').textContent(),/ĐÁ ỐP LÁT/);
  await modal.locator('[data-save-wood]').click();
  await modal.getByText(/Đã lưu 1 mã/).waitFor();
  const data = await page.request.get('/api/library').then(r => r.json());
  assert.deepEqual(data.items.filter(item => item.code === 'MS 9381' && item.brand === 'Hãng mẫu').map(item => item.categoryId).sort(),['cat-5','cat-6']);
};

cases['21.1'] = async page => {
  if (process.env.PDFJS_TEST_DIR) await page.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/**',route =>
    route.fulfill({path:path.join(process.env.PDFJS_TEST_DIR,new URL(route.request().url()).pathname.split('/').at(-1)),
      contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
  const {PDFDocument,rgb} = require('pdf-lib');
  const pdf = await PDFDocument.create();
  const embedded = await pdf.embedPng(Buffer.from(imageFixture,'base64'));
  const expected = [];
  for (const [columns,rows,right,vector] of [[3,3,false,false],[2,2,true,false],[1,1,false,true]]) {
    const sheet = pdf.addPage([600,600]);
    for (let row=0;row<rows;row++) for (let col=0;col<columns;col++) {
      const x = 40+col*(right ? 270 : 180), y = 435-row*(right ? 230 : 170);
      const width = 125, height = 105, code = 'MS ' + (4100+expected.length);
      if (vector) sheet.drawRectangle({x,y,width,height,color:rgb(.27,.54,.8)});
      else sheet.drawImage(embedded,{x,y,width,height});
      sheet.drawText(code,right ? {x:x+width+12,y:y+height/2,size:12} : {x:x+9,y:y-20,size:12});
      expected.push({code,x:x/600,y:(600-y-height)/600,w:width/600,h:height/600});
    }
  }
  pdf.addPage([600,600]).drawText('ISO QUALITY CERTIFICATE',{x:70,y:400,size:32});
  await openMaterials(page);
  let requests = 0;
  await page.route('**/api/ai/jobs/start',route => { requests++; return route.abort(); });
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  assert.equal(await modal.locator('[name=useAi]').isChecked(),false);
  await modal.locator('[name=useAi]').check();
  await modal.locator('[name=pdf]').setInputFiles({name:'bien-anh.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await modal.locator('[data-save-wood]:enabled').waitFor({timeout:20000});
  assert.equal(await modal.locator('.wood-catalogue-card').count(),expected.length);
  assert.equal(await modal.locator('.wood-catalogue-card.needs-review').count(),0);
  assert.equal(requests,0);
  for (const [i,box] of expected.entries()) {
    const card = modal.locator('.wood-catalogue-card').nth(i);
    assert.equal(await card.locator('[data-wood-code-input]').inputValue(),box.code);
    await card.locator('[data-show-catalogue-detail]').click();
    await modal.locator('[data-edit-wood-crop]').click();
    const crop = page.locator('.wood-crop-dialog');
    const actual = await crop.locator('.wood-crop-stage').evaluate(stage => {
      const src = stage.querySelector('img').getBoundingClientRect(), frame = stage.querySelector('.wood-crop-frame').getBoundingClientRect();
      return {x:(frame.left-src.left)/src.width,y:(frame.top-src.top)/src.height,w:frame.width/src.width,h:frame.height/src.height};
    });
    const tolerance = .002;
    assert.ok(actual.x >= box.x-tolerance && actual.y >= box.y-tolerance);
    assert.ok(actual.x+actual.w <= box.x+box.w+tolerance && actual.y+actual.h <= box.y+box.h+tolerance);
    assert.ok(actual.w*actual.h >= .97*box.w*box.h,JSON.stringify({actual,box}));
    await page.keyboard.press('Escape');
  }
};

cases['21.2'] = async page => {
  if (process.env.PDFJS_TEST_DIR) await page.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/**',route =>
    route.fulfill({path:path.join(process.env.PDFJS_TEST_DIR,new URL(route.request().url()).pathname.split('/').at(-1)),
      contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
  await openMaterials(page);
  const pdf = await require('pdf-lib').PDFDocument.create();
  for (let i=0;i<2;i++) pdf.addPage([180,180]).drawRectangle({x:20,y:40,width:100,height:100});
  const items = [1,2].map(number => ({page:number,code:'MS '+(4200+number),bbox:{x:.15,y:.25,w:.5,h:.5},confidence:.9}));
  let starts = 0, resumed = false;
  await page.route('**/api/ai/jobs/start',route => {
    starts++;
    assert.deepEqual(route.request().postDataJSON().pages.map(page => page.number),starts === 1 ? [1,2] : [2]);
    return route.fulfill({json:{success:true,job:starts === 1 ? {id:'quota21',status:'paused',
      step:'Đã hết hạn mức AI hôm nay – đã lưu 1/2 trang',result:{items:[items[0]],completedPages:[1],totalPages:2}} :
      {id:'quota21-restarted',status:'done',result:{items:[items[1]],completedPages:[2],totalPages:1}}}});
  });
  await page.route('**/api/ai/jobs/resume',route => {
    assert.equal(route.request().postDataJSON().jobId,'quota21');
    resumed = true;
    return route.fulfill({status:404,json:{message:'Máy chủ đã khởi động lại'}});
  });
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=useAi]').check();
  await modal.locator('[name=pdf]').setInputFiles({name:'quota.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await modal.locator('[data-source-progress]').filter({hasText:'đã lưu 1/2 trang'}).waitFor();
  await modal.getByRole('button',{name:'Tiếp tục',exact:true}).click();
  await modal.locator('.wood-catalogue-card').nth(1).waitFor();
  assert.ok(resumed);
  assert.equal(starts,2);
  assert.deepEqual(await modal.locator('[data-wood-code-input]').evaluateAll(nodes => nodes.map(node => node.value)),['MS 4201','MS 4202']);
};

cases['20-pdf-fallback'] = async page => {
  await openMaterials(page);
  if (process.env.PDFJS_TEST_DIR) await page.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/**',route =>
    route.fulfill({path:path.join(process.env.PDFJS_TEST_DIR,new URL(route.request().url()).pathname.split('/').at(-1)),
      contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
  const {PDFDocument,rgb} = require('pdf-lib');
  const pdf = await PDFDocument.create();
  for (let i=1;i<=7;i++) {
    const sheet = pdf.addPage([240,240]);
    sheet.drawRectangle({x:25,y:85,width:160,height:120,color:rgb(.4,.5,.6)});
    if (i === 1 || i === 7) sheet.drawText('MS 778' + i,{x:30,y:55,size:14});
  }
  await page.evaluate(() => {
    window.pdfAiCalls = [];
    GDHomeAI.startJob = async ({pages}) => {
      pdfAiCalls.push(pages.map(page => page.number));
      throw Object.assign(new Error('Google Gemini · Đã hết hạn mức API. Model gemini-2.5-flash.'),{code:'quota'});
    };
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
  });
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  assert.equal(await modal.locator('[name=useAi]').isChecked(),false);
  await modal.locator('[name=useAi]').check();
  await modal.locator('[name=pdf]').setInputFiles({name:'text-va-scan.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await modal.locator('[data-save-wood]:enabled').waitFor({timeout:15000});
  assert.deepEqual(await page.evaluate(() => pdfAiCalls),[[2,3,4,5]]);
  assert.equal(await modal.locator('.wood-catalogue-card').count(),7);
  assert.equal(await modal.locator('.wood-catalogue-card.needs-review').count(),5);
  assert.deepEqual(await modal.locator('[data-wood-code-input]').evaluateAll(inputs => inputs.map(input => input.value).filter(Boolean)),['MS 7781','MS 7787']);
  assert.match(await modal.locator('[data-source-warning]').textContent(),/đọc PDF cục bộ.*5 trang scan/);
};

cases['20.13'] = async page => {
  await page.setViewportSize({width:1600,height:900});
  await openMaterials(page);
  const open = left => page.evaluate(left => {
    let anchor = document.getElementById('test-picker-anchor');
    if (!anchor) {
      anchor = document.createElement('button');
      anchor.id = 'test-picker-anchor';
      document.body.append(anchor);
    }
    anchor.style.cssText = 'position:fixed;top:260px;left:'+left+'px;width:84px;height:30px';
    GDHomeAssets.pickLibrary(anchor,{groupName:'Gạch ốp lát'});
  },left);
  await open(160);
  const panel = page.locator('.asset-popover');
  const handle = panel.locator('[data-picker-resize]');
  await handle.waitFor();
  const initial = await panel.boundingBox();
  const header = await page.locator('.material-header').boundingBox();
  assert.ok(initial.height >= 900-(header.y+header.height)-24);
  assert.ok(initial.x >= 244 && initial.width >= 720 && initial.width <= 1100);
  assert.equal(await panel.getAttribute('data-direction'),'right');
  const grip = await handle.boundingBox();
  await page.mouse.move(grip.x+grip.width/2,grip.y+150);
  await page.mouse.down();
  await page.mouse.move(grip.x+grip.width/2+100,grip.y+150,{steps:5});
  await page.mouse.up();
  const resized = await panel.boundingBox();
  assert.ok(resized.width < initial.width-70);
  await page.waitForFunction(async width => (await fetch('/api/materials/preferences').then(r => r.json())).viewSettings.pickerWidth === width,Math.round(resized.width));
  await page.keyboard.press('Escape');
  await open(1320);
  await panel.locator('input[type=search]').waitFor();
  assert.equal(await panel.getAttribute('data-direction'),'left');
  assert.equal(Math.round((await panel.boundingBox()).width),Math.round(resized.width));
  await page.setViewportSize({width:850,height:720});
  const mobile = await panel.boundingBox();
  assert.deepEqual([mobile.x,mobile.y,mobile.width,mobile.height],[0,0,850,720]);
};

async function googleCatalogueFixture({fixture,schedule,dir}) {
  const email = 'gd20-fixture@example.test', client = 'gd20-fixture.apps.googleusercontent.com';
  const childCode = `
    const nativeFetch = globalThis.fetch;
    globalThis.fetch = (input,options) => {
      const url = typeof input === 'string' && new URL(input);
      if (url?.origin !== 'https://oauth2.googleapis.com' || url.pathname !== '/tokeninfo') return nativeFetch(input,options);
      if (url.searchParams.get('id_token') !== 'gd20-test-credential') return Promise.resolve(new Response('',{status:401}));
      return Promise.resolve(Response.json({aud:process.env.GOOGLE_CLIENT_ID,iss:'accounts.google.com',
        email_verified:true,email:process.env.GD20_TEST_EMAIL,name:'Tài khoản Google thử',exp:Math.floor(Date.now()/1000)+3600}));
    };
    process.once('message',async ({fixture,schedule}) => {
      const {server,initStore,getStore} = require('./server');
      const {MaterialStore} = require('./materials');
      await initStore();
      const email = process.env.GD20_TEST_EMAIL;
      await getStore().put(email,schedule);
      await new MaterialStore(getStore(),email).update(undefined,data => { data.sheets = [fixture]; });
      server.listen(0,'127.0.0.1',() => process.send({port:server.address().port}));
    });
  `;
  const child = spawn(process.execPath,['-e',childCode],{cwd:path.resolve(__dirname,'..'),windowsHide:true,
    env:{...process.env,DATA_DIR:path.join(dir,'google-fixture'),GIST_TOKEN:'',GITHUB_TOKEN:'',GOOGLE_CLIENT_ID:client,
      ALLOWED_EMAILS:email,SESSION_SECRET:'gd20-test-session-secret',GD20_TEST_EMAIL:email},stdio:['ignore','ignore','pipe','ipc']});
  let errors = '';
  child.stderr.on('data',chunk => { errors = (errors+chunk).slice(-4000); });
  try {
    const port = await new Promise((resolve,reject) => {
      const timer = setTimeout(() => reject(new Error('Google fixture chưa khởi động: ' + errors)),10000);
      child.once('message',data => { clearTimeout(timer); resolve(data.port); });
      child.once('error',error => { clearTimeout(timer); reject(error); });
      child.once('exit',code => { clearTimeout(timer); reject(new Error('Google fixture thoát ' + code + ': ' + errors)); });
      child.send({fixture,schedule});
    });
    return {child,baseURL:'http://127.0.0.1:'+port};
  } catch (error) { child.kill(); throw error; }
}

async function checkAnCuongGroups(page) {
  const {PDFDocument} = require('pdf-lib');
  for (const [index,code] of [8891,8892].entries()) {
    const pdf = await PDFDocument.create();
    await drawAnCuongTile(pdf,pdf.addPage([150,287]),0,0,code);
    const modal = await openAnCuongReview(page,pdf);
    if (index) await modal.locator('[name=category]').selectOption('cat-5');
    await modal.locator('[data-save-wood]').click();
    await modal.getByText(/Đã lưu 1 mã/).waitFor();
    await modal.locator('.close-dialog').click();
    await page.locator('.asset-library-dialog .close-dialog').click();
  }
  const picture = await page.evaluate(async () => {
    const data = await GDHomeAssets.loadLibrary();
    const item = data.items.find(item => item.code === 'MS 8892');
    const {added} = await GDHomeAssets.addItems('cat-5',[{name:'Gỗ ngoài hạng mục',kind:'wood',brand:'Hãng thử',
      code:'WOOD-8893',full:item.full,thumb:item.thumb}]);
    modify(() => ['GỖ CÔNG NGHIỆP','TỦ BẾP','SƠN GỖ','Cửa gỗ','Sàn gỗ'].forEach((name,i) => { sheet.groups[i].name = name; }));
    return [data.items.find(item => item.code === 'MS 8891'),item,added[0]];
  });
  assert.equal(picture[1].categoryId,'cat-5');
  assert.equal(picture[1].kind,'image','Nhận ra gỗ theo hãng dù bản ghi ở hạng mục đá');
  for (let i=0; i<5; i++) {
    const item = picture[i%picture.length], row = page.locator('[data-row=g'+(i+1)+'-r1]');
    const cell = row.locator('.image-cell[data-slot="0"]');
    await cell.click();
    const picker = page.locator('.asset-popover');
    await picker.locator('input[type=search]').fill(item.code);
    const code = picker.locator('[data-wood-code="'+item.code+'"]');
    const waitForImage = async locator => {
      const image = locator.locator('img');
      await image.waitFor();
      await page.waitForFunction(node => node.naturalWidth > 0,await image.elementHandle());
    };
    await waitForImage(code);
    await picker.getByRole('tab',{name:'Ảnh mẫu'}).click();
    const photo = picker.locator('[data-asset-id="'+item.id+'"] [data-asset-pick]');
    await waitForImage(photo);
    await photo.click();
    assert.equal(await row.locator('[data-field=code]').first().inputValue(),item.code);
    assert.equal(await cell.locator('.image-open img').getAttribute('data-asset'),item.thumb);
  }
}

cases['20.14'] = async (page,context) => {
  await checkAnCuongGroups(page);
  const {child,baseURL} = await googleCatalogueFixture(context);
  let signedIn;
  try {
    signedIn = await context.browser.newPage({baseURL,viewport:{width:1050,height:720}});
    signedIn.setDefaultTimeout(6000);
    assert.equal((await signedIn.request.get('/api/library')).status(),401);
    const login = await signedIn.request.post('/api/auth/google',{data:{credential:'gd20-test-credential'}});
    assert.equal(login.status(),200);
    const {token,user} = await login.json();
    assert.equal(user.email,'gd20-fixture@example.test');
    await signedIn.addInitScript(({token,user}) => localStorage.setItem('gdhome_session',JSON.stringify({token,user})),{token,user});
    await signedIn.route('https://accounts.google.com/**',route => route.abort());
    const errors = [];
    signedIn.on('pageerror',error => errors.push(error.message));
    await checkAnCuongGroups(signedIn);
    assert.equal(await signedIn.evaluate(() => materialGuest),false);
    assert.deepEqual(errors,[]);
  } finally {
    await signedIn?.close();
    if (child.exitCode === null && child.signalCode === null) {
      const exited = new Promise(resolve => child.once('exit',resolve));
      child.kill();
      await exited;
    }
  }
};

cases['19.9'] = async page => {
  await openMaterials(page);
  const {PDFDocument,rgb} = require('pdf-lib');
  const pdf = await PDFDocument.create();
  const sheet = pdf.addPage([360,160]);
  sheet.drawRectangle({x:0,y:0,width:360,height:160,color:rgb(.1,.3,.55)});
  sheet.drawRectangle({x:12,y:34,width:275,height:90,color:rgb(.95,.95,.95)});
  sheet.drawText('30',{x:335,y:132,size:12,color:rgb(1,1,1)});
  sheet.drawText('120',{x:307,y:74,size:12,color:rgb(1,1,1)});
  sheet.drawText('KT1210',{x:135,y:8,size:14,color:rgb(1,1,1)});
  if (process.env.PDFJS_TEST_DIR) await page.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/**',route =>
    route.fulfill({path:path.join(process.env.PDFJS_TEST_DIR,new URL(route.request().url()).pathname.split('/').at(-1)),
      contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-4'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=layout]').selectOption('phao');
  await modal.locator('[name=useAi]').uncheck();
  await modal.locator('[name=brand]').fill('Mẫu');
  await modal.locator('[name=collection]').fill('Phào');
  await modal.locator('[name=pdf]').setInputFiles({name:'phao.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  const card = modal.locator('.wood-catalogue-card');
  await card.waitFor({timeout:15000});
  assert.equal(await card.locator('[data-wood-code-input]').inputValue(),'KT1210');
  assert.equal(await modal.locator('[data-catalogue-field=size]').inputValue(),'30x120');
  assert.equal(await modal.locator('[name=display]').inputValue(),'pad');
  await modal.locator('[data-save-wood]').click();
  await modal.getByText(/Đã lưu 1 mã/).waitFor();
  const item = (await page.request.get('/api/library').then(r => r.json())).items.find(item => item.code === 'KT1210');
  assert.equal(item.size,'30x120');
  assert.equal(item.display,'pad');
  assert.equal(item.sourceFacets.find(group => group.key === 'ac-mau-sac').values[0],'Trắng');
  assert.ok(!item.square && !item.originalFull);
  await modal.locator('.close-dialog').click();
  const library = page.locator('.asset-library-dialog');
  const saved = library.locator('[data-asset-id="' + item.id + '"]');
  await saved.locator('summary').click();
  await saved.locator('[data-asset-display]').selectOption('fit');
  await page.waitForFunction(async id => (await fetch('/api/library').then(r => r.json())).items.find(item => item.id === id)?.display === 'fit',item.id);
  assert.equal((await page.request.get('/api/library').then(r => r.json())).items.find(entry => entry.id === item.id).full,item.full);
};

cases['21.8'] = async page => {
  if (process.env.PDFJS_TEST_DIR) await page.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/**',route =>
    route.fulfill({path:path.join(process.env.PDFJS_TEST_DIR,new URL(route.request().url()).pathname.split('/').at(-1)),
      contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
  const {PDFDocument,StandardFonts,rgb} = require('pdf-lib');
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const w = 736, h = 1045, white = rgb(.95,.95,.95);
  const sheet = pdf.addPage([w,h]);
  const rect = (x,y,width,height,color) => sheet.drawRectangle({x,y:h-y-height,width,height,color});
  const text = (value,x,y,size = 14) => sheet.drawText(value,{x,y:h-y,size,color:white,font});
  rect(0,0,w,h,rgb(.06,.31,.55));
  rect(260,0,165,h,rgb(.10,.37,.61));
  text('Catalogue',470,38);
  const expected = new Map();
  for (let col=0;col<2;col++) for (let row=0;row<10;row++) {
    const x = 52+col*328, y = 81+row*(col ? 90 : 91)+(row%3)*3+col*7-(col && row === 9 ? 12 : 0);
    const width = 248, height = 33+(row%4)*3;
    const code = (col ? 'NC' : 'KT') + (320+row*10) + (row%2 ? 'A' : '');
    const depth = String(12+row), breadth = String(30+row+col*30);
    rect(x,y,width,height,white);
    rect(x+8,y+height*.66,width-18,height*.23,rgb(.75,.76,.77));
    const profile = x+width+32;
    rect(profile,y,12,height,white);
    rect(profile+12,y+4,8,height*.42,white);
    text(depth,profile-1,y-8,12);
    text(breadth,profile-20,y+height*.66,12);
    text(code,x+(width-font.widthOfTextAtSize(code,14))/2,y+height+19);
    expected.set(code,{x,y,width,height,profileEnd:profile+20,codeBottom:y+height+19,
      dimensionsTop:y-8-12,size:depth+'x'+breadth});
  }
  pdf.addPage([w,h]).drawText('ISO QUALITY CERTIFICATE',{x:90,y:750,size:25});
  await openMaterials(page);
  let aiRequests = 0;
  await page.route('**/api/ai/jobs/start',route => { aiRequests++; return route.abort(); });
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-4'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=layout]').waitFor();
  assert.equal(await modal.locator('[name=layout]').inputValue(),'phao');
  assert.equal(await modal.locator('[name=includeCode]').isChecked(),true);
  const run = async filename => {
    await modal.locator('[name=pdf]').setInputFiles({name:filename,mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
    await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
    await modal.locator('[data-save-wood]:enabled').waitFor({timeout:20000});
    const cards = modal.locator('.wood-catalogue-card');
    const codes = await cards.locator('[data-wood-code-input]').evaluateAll(inputs => inputs.map(input => input.value));
    assert.deepEqual([...codes].sort(),[...expected.keys()].sort());
    assert.equal(await modal.locator('.wood-catalogue-card.needs-review').count(),0);
    const ratios = await cards.locator('canvas').evaluateAll(images => images.map(img => img.width/img.height));
    assert.ok(ratios.every(ratio => ratio > 3 && ratio < 8),JSON.stringify(ratios));
    return cards;
  };
  await modal.locator('[name=useAi]').check();
  const cards = await run('phao-hai-cot.pdf');
  async function checkCrop(code,includeCode) {
    const box = expected.get(code);
    await cards.getByRole('button',{name:'Chi tiết '+code,exact:true}).click();
    assert.equal(await modal.locator('[data-catalogue-field=size]').inputValue(),box.size);
    await modal.locator('[data-edit-wood-crop]').click();
    const crop = page.locator('.wood-crop-dialog');
    const bounds = await crop.locator('.wood-crop-stage').evaluate((stage,{w,h}) => {
      const src = stage.querySelector('img').getBoundingClientRect(), frame = stage.querySelector('.wood-crop-frame').getBoundingClientRect();
      return {left:(frame.left-src.left)/src.width*w,right:(frame.right-src.left)/src.width*w,
        top:(frame.top-src.top)/src.height*h,bottom:(frame.bottom-src.top)/src.height*h};
    },{w,h});
    assert.ok(bounds.left <= box.x+1 && bounds.left >= box.x-5 && bounds.right >= box.profileEnd-1 &&
      bounds.right <= box.profileEnd+7,JSON.stringify({code,bounds,box}));
    assert.ok(bounds.top <= box.dimensionsTop+2 && bounds.top >= box.dimensionsTop-8,JSON.stringify({code,bounds,box}));
    assert.ok(includeCode ? bounds.bottom >= box.codeBottom && bounds.bottom <= box.codeBottom+10 :
      bounds.bottom >= box.y+box.height-1 && bounds.bottom < box.codeBottom-7,JSON.stringify({code,bounds,box}));
    await page.keyboard.press('Escape');
  }
  for (const code of ['KT320','KT370A','KT410A','NC320','NC410A']) await checkCrop(code,true);
  pdf.setTitle('Phào bỏ dòng mã');
  await modal.getByRole('button',{name:'Bỏ nguồn phao-hai-cot.pdf'}).click();
  await modal.locator('[name=includeCode]').uncheck();
  await run('phao-khong-dong-ma.pdf');
  await checkCrop('KT320',false);
  assert.equal(aiRequests,0);
};

cases['21.11'] = async page => {
  await openMaterials(page);
  await page.route(/\/api\/materials\/assets\/([123])\1{63}\.webp$/,route =>
    route.fulfill({body:webPhoto('mau-loc'),contentType:'image/png'}));
  await page.evaluate(async () => {
    const items = [
      ['MS 7011','Mẫu sồi đẹp','SH','Oak','Nâu'],
      ['MS 7012','Mẫu óc chó','SH','Walnut','Xám'],
      ['MS 7013','Mẫu sồi mờ','EV','Oak','Xám']
    ].map(([code,name,finish,grain,color],index) => {
      const file = String(index+1).repeat(64)+'.webp';
      return {code,name,finish,full:file,thumb:file,tags:['Gỗ tự nhiên'],sourceFacets:[
        {key:'ac-loai-van-go',label:'Loại Vân Gỗ',order:1,values:[grain]},
        {key:'ac-mau-sac',label:'Màu Sắc',order:2,values:[color]}
      ]};
    });
    await GDHomeAssets.addItems('cat-6',items);
    GDHomeAssets.openLibrary({categoryId:'cat-6'});
  });
  const library = page.locator('.asset-library-dialog');
  const search = library.locator('.asset-library-head input[type=search]');
  const card = code => library.locator('.asset-card').filter({hasText:code});
  await search.fill('oak sh');
  await card('MS 7012').waitFor({state:'detached'});
  assert.equal(await library.locator('.asset-card').count(),1);
  assert.ok(await card('MS 7011').isVisible());
  assert.equal(await library.locator('datalist option').count(),1);
  await search.fill('go tu nhien soi');
  await card('MS 7013').waitFor();
  assert.equal(await library.locator('.asset-card').count(),2);
  await search.clear();
  await card('MS 7012').waitFor();
  const ev = library.locator('[data-facet=finish][data-value=EV]');
  const oak = library.locator('[data-facet=ac-loai-van-go][data-value=Oak]');
  const walnut = library.locator('[data-facet=ac-loai-van-go][data-value=Walnut]');
  await ev.check();
  assert.equal(await oak.getAttribute('data-filter-count'),'1');
  assert.equal(await walnut.getAttribute('data-filter-count'),'0');
  assert.equal(await walnut.isEnabled(),true);
  await walnut.check();
  await library.getByText('Không có mẫu khớp bộ lọc',{exact:false}).waitFor();
  await library.getByRole('button',{name:'Bỏ Loại Vân Gỗ Walnut'}).click();
  await card('MS 7013').waitFor();
  await oak.check();
  await autoAccept(page,'Gỗ sồi mờ');
  await library.getByRole('button',{name:'Lưu bộ lọc',exact:true}).click();
  await library.locator('[data-filter-preset] option').filter({hasText:'Gỗ sồi mờ'}).waitFor({state:'attached'});
  await page.reload();
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
  await library.getByLabel('Bộ lọc nhanh').selectOption({label:'Gỗ sồi mờ'});
  assert.equal(await library.locator('.asset-card').count(),1);
  await library.getByRole('button',{name:'Xoá lọc',exact:true}).click();
  assert.equal(await library.locator('.asset-card').count(),3);

  const {PNG} = require('pngjs');
  const image = new PNG({width:340,height:340});
  image.data.fill(Buffer.from([216,196,163,255]));
  const chooser = page.waitForEvent('filechooser');
  await library.locator('.asset-drop').click();
  await (await chooser).setFiles({name:'mau-doan-mau.png',mimeType:'image/png',buffer:PNG.sync.write(image)});
  const uploaded = card('mau doan mau');
  await uploaded.getByText('Tự đoán',{exact:true}).waitFor();
  await uploaded.locator('figcaption').dblclick();
  const editor = page.locator('.asset-attribute-editor');
  assert.equal(await editor.getByLabel('Màu Sắc',{exact:true}).inputValue(),'Be');
  assert.equal(await editor.getByLabel('Tông màu',{exact:true}).inputValue(),'Sáng');
  assert.equal(await editor.getByLabel('Loại vật liệu',{exact:true}).inputValue(),'Đơn sắc');
  await editor.getByLabel('Màu Sắc',{exact:true}).fill('Trắng');
  await editor.getByRole('button',{name:'Lưu mẫu'}).click();
  await editor.waitFor({state:'detached'});
  const item = (await page.request.get('/api/library').then(r => r.json())).items.find(item => item.name === 'mau doan mau');
  assert.deepEqual(item.sourceFacets.find(group => group.key === 'ac-mau-sac').values,['Trắng']);
  assert.deepEqual(item.inferredFields,['tone','material']);
};

cases['21.10'] = async page => {
  await openMaterials(page);
  const source = 'https://ancuong.com/melamine.html';
  const generic = 'https://catalogue.test/products';
  let round = 0;
  const facet = (key,label,order,values) => ({key,label,order,values});
  const type = facet('ac-loai-san-pham','Loại Sản Phẩm',0,['Melamine']);
  const shade = facet('ac-mau-sac','Màu Sắc',1,['Nâu','Vàng']);
  const grain = facet('ac-loai-van-go','Loại Vân Gỗ',2,['Oak']);
  await page.route('**/api/catalogue/web',route => {
    const url = route.request().postDataJSON().urls[0];
    if (url === generic) return route.fulfill({json:{items:[{code:'WEB-701',name:'Mẫu web',image:'https://catalogue.test/test.png',
      sourceFacets:[facet('web-nhan','Nhãn nguồn',0,['Sồi']),facet('web-bo','Nhóm bỏ',1,['Ẩn'])]}]}});
    assert.equal(url,source);
    round++;
    return route.fulfill({json:{sourceFilterGroups:[type,shade,grain],items:[{
      code:'MS 7654',rawCode:'MFC - MS 7654 SH',name:'Mẫu thử Sồi',brand:'An Cường',material:'MFC',finish:'SH',
      sourceFacets:[type,facet(shade.key,shade.label,1,[round === 1 ? 'Nâu' : 'Vàng'])],
      image:'https://ancuong.com/products/products-full/'+round+'.png'
    }]}});
  });
  await page.route('**/api/catalogue/image',route => {
    const url = route.request().postDataJSON().url;
    const size = url.includes('/2.png') ? 480 : 320;
    return route.fulfill({body:webPhoto(url,size,size),contentType:'image/png'});
  });
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'ancuong-wood'}));
  const library = page.locator('.asset-library-dialog');
  await library.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=urls]').fill(source);
  const start = () => modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  const saved = async () => {
    await modal.getByRole('button',{name:'Bắt đầu nhập'}).and(modal.locator(':enabled')).waitFor({timeout:15000});
    await modal.getByText(/Đã lưu 1 mã/).waitFor({timeout:15000});
  };
  const items = async () => (await page.request.get('/api/library').then(r => r.json())).items.filter(item => item.code === 'MS 7654');
  await start();
  await saved();
  const [before] = await items();
  await start();
  await page.locator('.catalogue-duplicate-dialog [data-choice=retry]').click();
  await saved();
  const after = await items();
  assert.equal(after.length,1);
  assert.equal(after[0].id,before.id);
  assert.notEqual(after[0].full,before.full);
  assert.deepEqual(after[0].sourceFacets.find(group => group.key === shade.key).values,['Nâu','Vàng']);
  assert.deepEqual([after[0].material,after[0].finish,after[0].rawCode],['MFC','SH','MFC - MS 7654 SH']);
  await modal.locator('[name=urls]').fill(generic);
  await start();
  await modal.getByRole('button',{name:'Xem trước ánh xạ'}).click();
  const mapping = page.locator('.asset-attribute-editor');
  await mapping.locator('[name=web-nhan]').fill('Nhãn đã đổi');
  await mapping.getByLabel('Giữ nhóm Nhóm bỏ').uncheck();
  await mapping.getByRole('button',{name:'Áp dụng ánh xạ'}).click();
  await modal.locator('[data-save-wood]').click();
  await saved();
  const web = (await page.request.get('/api/library').then(r => r.json())).items.find(item => item.code === 'WEB-701');
  assert.deepEqual(web.sourceFacets.map(group => group.label),['Nhãn đã đổi']);
  await modal.locator('.close-dialog').click();
  await library.locator('[data-filter-group=ac-mau-sac] .asset-facet-color').first().waitFor();
  await library.getByRole('tab',{name:'Thuộc tính'}).click();
  await library.locator('[data-attribute-key]').selectOption('ac-mau-sac');
  assert.match(await library.locator('.asset-attributes-panel table').textContent(),/Nâu.*Vàng/);
};

cases['21.9'] = async page => {
  if (process.env.PDFJS_TEST_DIR) await page.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/**',route =>
    route.fulfill({path:path.join(process.env.PDFJS_TEST_DIR,new URL(route.request().url()).pathname.split('/').at(-1)),
      contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
  const {PDFDocument,StandardFonts,rgb} = require('pdf-lib');
  const {PNG} = require('pngjs');
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica);
  const raster = new PNG({width:240,height:109});
  raster.data.fill(Buffer.from([19,77,125,255]));
  for (const [x,y,w,h] of [[0,0,223,20],[0,69,223,20],[221,0,2,89]]) {
    for (let row=y;row<y+h;row++) raster.data.fill(230,(row*240+x)*4,(row*240+x+w)*4);
  }
  const image = await pdf.embedPng(PNG.sync.write(raster));
  const background = sheet => sheet.drawRectangle({x:0,y:0,width:700,height:450,color:rgb(.08,.29,.5)});
  const first = pdf.addPage([700,450]);
  background(first);
  first.drawImage(image,{x:55,y:285,width:240,height:109});
  for (const [code,y] of [['KT900',356],['KT901',287]]) {
    first.drawText(code,{x:150,y,size:14,color:rgb(1,1,1),font});
  }
  const white = rgb(.92,.92,.92);
  first.drawRectangle({x:390,y:370,width:225,height:24,color:white});
  first.drawRectangle({x:390,y:343,width:225,height:24,color:white});
  first.drawRectangle({x:610,y:367,width:2,height:3,color:rgb(.72,.73,.75)});
  first.drawText('NT900',{x:499,y:368,size:1.7,color:white,font});
  first.drawText('NT901',{x:486,y:332,size:11,color:white,font});
  pdf.addPage([700,450]);
  const scanned = pdf.addPage([700,450]);
  background(scanned);
  scanned.drawRectangle({x:55,y:350,width:230,height:28,color:rgb(.92,.92,.92)});
  for (let i=4;i<40;i++) pdf.addPage([50,50]);
  const last = pdf.addPage([700,450]);
  background(last);
  last.drawRectangle({x:390,y:330,width:230,height:28,color:rgb(.92,.92,.92)});
  last.drawText('NT903',{x:475,y:310,size:14,color:rgb(1,1,1),font});
  await openMaterials(page);
  let ai = 0;
  await page.route('**/api/ai/jobs/start',route => { ai++; return route.abort(); });
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-4'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=useAi]').check();
  await modal.locator('[role=status]').evaluate(status => {
    window.gd21ReadPages = [];
    new MutationObserver(() => {
      const progress = status.textContent.match(/Đang đọc trang (\d+)\/40/);
      if (progress) window.gd21ReadPages.push(Number(progress[1]));
    }).observe(status,{childList:true});
  });
  await modal.locator('[name=pdf]').setInputFiles({name:'phao-lien-hang.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  await modal.locator('[data-save-wood]:enabled').waitFor({timeout:20000});
  const cards = modal.locator('.wood-catalogue-card');
  assert.deepEqual(await cards.locator('[data-wood-code-input]').evaluateAll(nodes => nodes.map(node => node.value)),
    ['KT900','KT901','NT900','NT901','','NT903']);
  assert.equal(await cards.filter({hasText:'T3 · 55%'}).locator('input[type=checkbox]').isChecked(),false);
  assert.equal(await cards.filter({hasText:'T40 · 95%'}).count(),1);
  assert.deepEqual(await page.evaluate(() => [...new Set(window.gd21ReadPages)]),Array.from({length:40},(_,i) => i+1));
  assert.match(await modal.locator('[data-source-warning]').textContent(),/Trang 2 không tách được mẫu/);
  assert.match(await modal.locator('[data-source-warning]').textContent(),/Trang 39 không tách được mẫu/);
  const ratios = await cards.locator('canvas').evaluateAll(nodes => nodes.map(node => node.width/node.height));
  assert.ok(ratios.every(value => value > 3.6),JSON.stringify(ratios));
  assert.equal(ai,0);
  await modal.locator('[data-catalogue-details]:not([hidden])').waitFor();
  await modal.locator('[data-catalogue-select="clear"]').click();
  await modal.locator('[data-catalogue-details]:not([hidden])').waitFor();
  await cards.first().locator('[data-show-catalogue-detail]').click();
  await cards.first().locator('[data-show-catalogue-detail]').click();
  await modal.locator('[data-catalogue-details]:not([hidden])').waitFor();
  assert.equal(await cards.first().locator('[data-wood-include]').isChecked(),false);
  await modal.locator('[data-edit-wood-crop]').click();
  const crop = page.locator('.wood-crop-dialog');
  const action = await crop.getByRole('button',{name:'Áp dụng khung cắt',exact:true}).boundingBox();
  const cropBody = await crop.locator('.asset-dialog-body').boundingBox();
  assert.ok(Math.abs(action.x+action.width-cropBody.x-cropBody.width)<5);
  await page.keyboard.press('Enter');
  await crop.waitFor({state:'detached'});
  assert.equal(await cards.first().locator('[data-wood-include]').isChecked(),true);
  assert.equal(await modal.locator('[data-save-wood]').isEnabled(),true);
  for (const width of [1050,1280,1440,1920,2560,600]) {
    await page.setViewportSize({width,height:720});
    await cards.nth(0).locator('[data-show-catalogue-detail]').click();
    assert.equal(await cards.nth(0).locator('[data-show-catalogue-detail]').getAttribute('aria-pressed'),'true');
    await cards.nth(1).locator('[data-show-catalogue-detail]').click();
    assert.equal(await cards.nth(0).locator('[data-show-catalogue-detail]').getAttribute('aria-pressed'),'false');
    assert.equal(await cards.nth(1).locator('[data-show-catalogue-detail]').getAttribute('aria-pressed'),'true');
    // Simulate a long catalogue without repeating PDF extraction work.
    await modal.locator('.wood-catalogue-results').evaluate(list=>list.style.minHeight='1800px');
    await modal.locator('.asset-dialog-body').evaluate(body=>body.scrollTop=body.querySelector('.catalogue-review').offsetTop+150);
    await page.waitForTimeout(100);
    const panel = await modal.locator('[data-catalogue-details]').boundingBox();
    const toolbar = await modal.locator('.catalogue-review-toolbar').boundingBox();
    const scrollport = await modal.locator('.asset-dialog-body').boundingBox();
    assert.ok(panel.y>=toolbar.y+toolbar.height,JSON.stringify({panel,toolbar}));
    assert.ok(panel.y+panel.height<=scrollport.y+scrollport.height+2,JSON.stringify({panel,scrollport}));
    const before = panel.y;
    await modal.locator('.asset-dialog-body').evaluate(body=>body.scrollTop+=160);
    assert.ok(Math.abs((await modal.locator('[data-catalogue-details]').boundingBox()).y-before)<2);
  }
};

cases['20.7'] = async page => {
  await openMaterials(page);
  const result = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'),{width:2000,height:1000});
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#115588';
    ctx.fillRect(0,0,2000,1000);
    ctx.fillStyle = '#cc4422';
    ctx.fillRect(250,200,1500,600);
    const file = new File([await new Promise(resolve => canvas.toBlob(resolve))],'test-pad.png',{type:'image/png'});
    const [item] = await GDHomeAssets.uploadToLibrary('cat-4',[file],() => {},'pad');
    const dimensions = await Promise.all([item.full,item.thumb].map(async name => {
      const bitmap = await createImageBitmap(await fetch(await GDHomeAssets.assetUrl(name)).then(r => r.blob()));
      return [bitmap.width,bitmap.height];
    }));
    const print = document.createElement('div');
    print.dataset.imageFit = 'fill';
    print.style.width = '160px';
    print.innerHTML = printImages([item],'/api/materials/assets/',true);
    document.body.append(print);
    const img = print.querySelector('img');
    img.src = await GDHomeAssets.assetUrl(item.full);
    await decodeMaterialThumbnail(img);
    const fit = getComputedStyle(img).objectFit;
    const pad = img.parentElement.style.getPropertyValue('--pad-color');
    const sample = (canvas,y) => [...canvas.getContext('2d').getImageData(Math.floor(canvas.width/2),Math.floor(canvas.height*y),1,1).data];
    const padCanvas = await captureStatsImage(print);
    img.dataset.display = 'fit';
    const fitCanvas = await captureStatsImage(print);
    return {dimensions,display:item.display,fit,pad,padPixel:sample(padCanvas,.18),fitPixel:sample(fitCanvas,.18),center:sample(fitCanvas,.5)};
  });
  assert.deepEqual(result.dimensions,[[1600,800],[480,240]]);
  assert.equal(result.display,'pad');
  assert.equal(result.fit,'contain');
  assert.ok(result.pad.startsWith('rgb('));
  assert.ok(result.padPixel[2] > 105 && result.padPixel[0] < 40,'PNG lấy màu nền mép ảnh khi dùng pad');
  assert.deepEqual(result.fitPixel,[255,255,255,255],'PNG giữ viền trắng khi dùng fit');
  assert.ok(result.center[0] > 170 && result.center[2] < 55,'PNG có nội dung ảnh');
};

cases['20.8'] = async page => {
  await openMaterials(page);
  const items = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'),{width:300,height:150});
    const ctx = canvas.getContext('2d');
    for (const [index,color] of ['#ad9966','#335577'].entries()) {
      ctx.fillStyle = color;
      ctx.fillRect(0,0,300,150);
      const blob = await new Promise(resolve => canvas.toBlob(resolve));
      await GDHomeAssets.uploadToLibrary('cat-4',[new File([blob],'Xem '+index+'.png',{type:'image/png'})]);
    }
    GDHomeAssets.openLibrary({categoryId:'cat-4'});
    return (await GDHomeAssets.loadLibrary()).items.filter(item => item.categoryId === 'cat-4').sort((a,b) => a.name.localeCompare(b.name,'vi'));
  });
  const cards = page.locator('.asset-library-dialog .asset-card');
  await cards.first().locator('.asset-thumb').dblclick();
  const preview = page.locator('.asset-view-dialog');
  const stage = preview.locator('.asset-view-stage');
  await stage.waitFor();
  const box = await stage.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width/2+54,box.y+box.height/2);
  await page.mouse.up();
  await page.keyboard.press('ArrowRight');
  await preview.getByRole('heading',{name:items[1].name}).waitFor();
  let data = await page.request.get('/api/library').then(r => r.json());
  assert.ok(data.items.find(item => item.id === items[0].id).view?.x < .48);
  await page.keyboard.press('F2');
  await preview.locator('[name=code]').fill('KT301');
  await preview.locator('[name=name]').fill('Mẫu đã đổi');
  await preview.locator('[name=name]').press('Enter');
  await preview.getByRole('heading',{name:'KT301 · Mẫu đã đổi'}).waitFor();
  await page.keyboard.press('Escape');
  await preview.waitFor({state:'detached'});
  await cards.first().locator('.asset-thumb').focus();
  await page.keyboard.press('F2');
  await cards.first().locator('[name=name]').fill('Huỷ thay đổi');
  await page.keyboard.press('Escape');
  assert.equal(await cards.first().locator('.asset-identity-editor').count(),0);
  data = await page.request.get('/api/library').then(r => r.json());
  assert.equal(data.items.find(item => item.id === items[0].id).name,items[0].name);
  assert.equal(data.items.find(item => item.id === items[1].id).code,'KT301');
};

cases['19.10'] = async page => {
  const {PDFDocument,rgb} = require('pdf-lib');
  const pdf = await PDFDocument.create();
  const sheet = pdf.addPage([400,500]);
  sheet.drawRectangle({x:10,y:155,width:380,height:330,color:rgb(.5,.65,.7)});
  sheet.drawText('Ma dat hang    Quy cach    Kich thuoc tu    Don gia',{x:12,y:132,size:10});
  for (let i=0;i<3;i++) {
    const width = 700+i*100;
    sheet.drawText('GL06.'+(70+i*10)+'AG   R'+(width-36)+'*S265*C550   '+width+'   '+(width-36)+'   Bo   15.390.000',
      {x:12,y:104-i*25,size:10});
  }
  if (process.env.PDFJS_TEST_DIR) await page.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/**',route =>
    route.fulfill({path:path.join(process.env.PDFJS_TEST_DIR,new URL(route.request().url()).pathname.split('/').at(-1)),
      contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
  await openMaterials(page);
  await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'kitchen-accessories'}));
  await page.locator('[data-import-wood]').click();
  const modal = page.locator('.wood-catalogue-dialog');
  await modal.locator('[name=useAi]').uncheck();
  await modal.locator('[name=brand]').fill('Garis');
  await modal.locator('[name=collection]').fill('Mẫu bếp');
  await modal.locator('[name=pdf]').setInputFiles({name:'bep.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await modal.getByRole('button',{name:'Bắt đầu nhập'}).click();
  const cards = modal.locator('.wood-catalogue-card');
  await cards.last().waitFor({timeout:15000});
  assert.equal(await cards.count(),3);
  await cards.first().locator('[data-show-catalogue-detail]').click();
  assert.equal(await modal.locator('[data-catalogue-field=spec]').inputValue(),'R664*S265*C550');
  assert.equal(await modal.locator('[data-catalogue-field=cabinetWidth]').inputValue(),'700');
  await modal.locator('[data-save-wood]').click();
  await modal.getByText(/Đã lưu 3 mã/).waitFor();
  const library = await page.request.get('/api/library').then(r => r.json());
  const items = library.items.filter(item => item.categoryId === 'kitchen-accessories');
  assert.equal(items.length,3);
  assert.equal(new Set(items.map(item => item.full)).size,1);
  const item = items.find(item => item.code === 'GL06.70AG');
  assert.equal(item.price,15390000);
  assert.equal(item.innerWidth,664);
  assert.ok(item.tags.includes('Tủ 700'));
};

cases['21.7'] = async page => {
  const phase = process.env.GD21_SCREENSHOTS;
  const before = phase === 'before';
  const widths = [1280,1440,1920,390];
  const dimensions = {};
  const photo = webPhoto('gd21-ui-fixture',80,80);
  let reads = 0;
  await page.route('**/api/materials/assets/*',route => {
    reads++;
    return route.fulfill({body:photo,contentType:'image/png'});
  });
  const inspect = async (width,key,selector) => {
    const node = page.locator(selector);
    await node.waitFor();
    const state = await node.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return {left:Math.round(rect.left),right:Math.round(rect.right),top:Math.round(rect.top),bottom:Math.round(rect.bottom),
        overflow:el.scrollWidth-el.clientWidth,height:window.innerHeight};
    });
    dimensions[width + ' ' + key] = state;
    if (!before) assert.ok(state.left >= -1 && state.right <= width+1 && state.top >= -1 &&
      state.bottom <= state.height+1 && state.overflow <= 1,key + ' ' + width + ' ' + JSON.stringify(state));
  };
  const close = async selector => {
    const node = page.locator(selector);
    const button = node.locator('.close-dialog,.close-modal,[data-close]').first();
    if (await button.count()) await button.click();
    else await page.keyboard.press('Escape');
    await node.waitFor({state:'hidden'});
  };
  const save = async (key,width) => {
    if (['before','after'].includes(phase) && [1280,390].includes(width)) {
      await page.screenshot({path:path.join(__dirname,'gd21',phase+'-'+key+'-'+width+'.png'),animations:'disabled'});
    }
  };
  for (const width of widths) {
    await page.setViewportSize({width,height:width === 390 ? 844 : 860});
    await page.goto('/');
    await inspect(width,'Lịch','.app-header');
    await page.locator('.gd-tools-menu summary').click();
    await inspect(width,'Menu công cụ','.gd-tools-menu[open] nav');
    await page.keyboard.press('Escape');
    await page.locator('#btn-add-task').click();
    await inspect(width,'Thêm việc','#task-modal .modal-card');
    if (!before) {
      await page.locator('#btn-save-task').focus();
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id),'btn-close-task-modal');
    }
    await close('#task-modal .modal-card');
    await page.locator('#schedule-ai-menu summary').click();
    await page.locator('#btn-open-ai-planner').click();
    await inspect(width,'AI lập tiến độ','#ai-planner-modal .modal-card');
    await close('#ai-planner-modal .modal-card');
    await page.locator('#schedule-ai-menu summary').click();
    await page.locator('#btn-ai-review-timeline').click();
    await inspect(width,'AI soát tiến độ','#ai-timeline-review-dialog');
    await close('#ai-timeline-review-dialog');
    await page.locator('#btn-project-settings').click();
    await inspect(width,'Cài đặt lịch','#settings-modal .modal-card');
    await close('#settings-modal .modal-card');
    if (!await page.locator('#btn-open-new-calendar-modal').isVisible()) await page.locator('#btn-toggle-sidebar').click();   // điện thoại: thanh bên là ngăn kéo đóng sẵn
    await page.locator('#btn-open-new-calendar-modal').click();
    await inspect(width,'Thêm giai đoạn','#calendar-category-modal .modal-card');
    await close('#calendar-category-modal .modal-card');
    await page.locator('#btn-image-menu-toggle').click();
    await inspect(width,'Menu xuất lịch','#hdr-image-dropdown .hdr-dropdown-menu');
    await page.locator('#btn-open-export-modal').click();
    await inspect(width,'Tùy chọn xuất lịch','#export-modal .modal-card');
    await close('#export-modal .modal-card');
    await page.locator('#hdr-file-dropdown .hdr-dropdown-toggle').click();
    await page.locator('#btn-open-notion-sync').click();
    await inspect(width,'Đồng bộ Notion','#notion-sync-modal .modal-card');
    await close('#notion-sync-modal .modal-card');
    await openMaterials(page);
    await inspect(width,'Chốt mã','.app-header');
    await page.locator('#material-ai').click();
    const aiMaterials = 'dialog:has(#material-ai-form)';
    await inspect(width,'AI chốt mã',aiMaterials);
    await close(aiMaterials);
    await page.locator('#image-actions .hdr-split-caret').click();
    await page.locator('#material-export-settings').click();
    const exportMaterials = 'dialog:has(#material-image-scope)';
    await inspect(width,'Xuất chốt mã',exportMaterials);
    await close(exportMaterials);
    await page.evaluate(() => GDHomeAssets.openLibrary({categoryId:'cat-6'}));
    const library = page.locator('.asset-library-dialog');
    await library.locator('.asset-card').first().waitFor();
    await page.waitForFunction(() => document.querySelector('.asset-library-dialog .asset-card img')?.naturalWidth);
    await inspect(width,'Dữ liệu dùng chung','.asset-library-dialog');
    await inspect(width,'Cột nội dung thư viện','.asset-library-main');
    await save('thu-vien',width);
    if (width === 390 && !before) {
      const drawer = library.locator('[data-asset-filter-toggle]');
      await drawer.click();
      await library.locator('.asset-categories.is-drawer-open').waitFor();
      await drawer.click();
      assert.equal(await drawer.getAttribute('aria-expanded'),'false');
    }
    await library.getByRole('tab',{name:'Thuộc tính'}).click();
    await inspect(width,'Bảng thuộc tính','.asset-attributes-panel');
    if (!before) assert.equal(await page.evaluate(() => document.activeElement.dataset.libraryTab),'attributes');
    await library.getByRole('tab',{name:'Mẫu vật liệu'}).click();
    if (width === 390) await library.locator('[data-asset-filter-toggle]').click();
    await library.getByRole('button',{name:'Tuỳ chỉnh cột lọc'}).click();
    await inspect(width,'Tùy chỉnh cột lọc','.asset-attribute-editor');
    await close('.asset-attribute-editor');
    if (width === 390) await library.locator('[data-asset-filter-toggle]').click();
    await library.locator('[data-import-wood]').click();
    await inspect(width,'Nhập catalogue','.wood-catalogue-dialog');
    await save('catalogue',width);
    await close('.wood-catalogue-dialog');
    await library.locator('[data-find-duplicates]').click();
    await inspect(width,'Tìm mã trùng','.asset-merge-dialog');
    await close('.asset-merge-dialog');
    await close('.asset-library-dialog');
    await page.evaluate(() => GDHomeAssets.openRenders({projectId:'p1'}));
    await inspect(width,'Phối cảnh 3D','.asset-render-dialog');
    if (width === 1440 && !before) {
      // Ctrl+V ảnh trong hộp Phối cảnh 3D -> tải lên kho dự án
      const uploads = [];
      await page.route('**/api/project-hub/documents/upload**',route => { uploads.push(new URL(route.request().url()).searchParams.get('name')); route.fulfill({json:{success:true}}); });
      await page.evaluate(() => new Promise(done => {
        const c = Object.assign(document.createElement('canvas'),{width:40,height:40});
        c.toBlob(blob => {
          const data = new DataTransfer();
          data.items.add(new File([blob],'image.png',{type:'image/png'}));
          document.querySelector('.asset-render-dialog').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
          done();
        },'image/png');
      }));
      await page.waitForFunction(() => /Đã thêm 1 ảnh 3D/.test(document.querySelector('.asset-render-dialog .asset-status')?.textContent || ''));
      assert.match(uploads[0] || '',/^dan-anh-/);
      await page.unroute('**/api/project-hub/documents/upload**');
    }
    await close('.asset-render-dialog');
    for (const picker of ['pickLibrary','pickWood','pickPaint','pickRender']) {
      await page.evaluate(picker => GDHomeAssets[picker](document.querySelector('.image-cell'),{groupName:'SÀN GỖ',projectId:'p1'}),picker);
      await inspect(width,picker,'.asset-popover');
      await page.keyboard.press('Escape');
      await page.locator('.asset-popover').waitFor({state:'detached'});
    }
    await page.goto('/du-an?project=p1');
    await inspect(width,'Quản lý dự án','.app-header');
    const fileMenu = page.locator('details[data-shell-slot=file]');
    await fileMenu.locator('summary').click();
    await page.locator('#btn-file-new-project').click();
    await inspect(width,'Tạo dự án','#profile-dialog');
    await close('#profile-dialog');
    await page.goto('/tools');
    await inspect(width,'Tools','.app-header');
    await page.evaluate(() => GDHomeConnections.open('ai'));
    await inspect(width,'Kết nối AI','.connection-dialog');
    await close('.connection-dialog');
  }
  if (before) {
    console.log('21.7 trước '+JSON.stringify(dimensions));
    return;
  }
  await page.setViewportSize({width:1440,height:860});
  await openMaterials(page);
  const requestsBeforeOpen = reads;
  const opening = await page.evaluate(async () => {
    const start = performance.now();
    const dialog = GDHomeAssets.openLibrary({categoryId:'cat-6'});
    await new Promise(resolve => {
      const observer = new MutationObserver(() => {
        if (!dialog.querySelector('.asset-card')) return;
        observer.disconnect();
        resolve();
      });
      observer.observe(dialog,{childList:true,subtree:true});
      setTimeout(() => { observer.disconnect(); resolve(); },2000);
    });
    return {open:performance.now()-start,cards:dialog.querySelectorAll('.asset-card').length,
      lazy:dialog.querySelectorAll('img[loading=lazy]').length};
  });
  assert.ok(opening.open < 300,JSON.stringify(opening));
  assert.equal(opening.cards,96);
  assert.equal(opening.lazy,opening.cards);
  await page.waitForFunction(() => document.querySelector('.asset-library-dialog .asset-card img')?.naturalWidth);
  const initialReads = reads-requestsBeforeOpen;
  assert.ok(initialReads > 0 && initialReads < opening.cards,'Chỉ yêu cầu ảnh gần vùng nhìn');
  const timing = await page.evaluate(async () => {
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const until = async ready => {
      const deadline = window.performance.now()+2000;
      while (!ready()) {
        if (window.performance.now() > deadline) throw new Error('Hết thời gian đo lưới mẫu.');
        await frame();
      }
    };
    const dialog = document.querySelector('.asset-library-dialog');
    const first = () => dialog.querySelector('.asset-card figcaption strong')?.textContent;
    dialog.querySelector('[data-page-dir="1"]').click();
    await until(() => first() === 'Gạch mẫu 0097');
    const facetStart = window.performance.now();
    dialog.querySelector('[data-facet=size][data-value="600x600"]').click();
    await until(() => first() === 'Gạch mẫu 0002');
    const filter = window.performance.now()-facetStart;
    const search = dialog.querySelector('.asset-library-head input[type=search]');
    search.focus();
    const queryStart = window.performance.now();
    search.value = 'Gạch mẫu 0720';
    search.dispatchEvent(new Event('input'));
    await until(() => first() === 'Gạch mẫu 0720');
    return {filter,search:window.performance.now()-queryStart};
  });
  assert.ok(timing.filter < 100,JSON.stringify(timing));
  assert.ok(timing.search < 100,JSON.stringify(timing));
  await page.waitForFunction(() => document.querySelector('.asset-library-dialog .asset-card img')?.naturalWidth);
  console.log('21.7 720 mẫu '+JSON.stringify({...opening,...timing,initialReads}));
};

// Bản vẽ tủ (/ban-ve-tu): dự án giả, xoá bản vẽ cũ + nháp máy, tạo 1 bản vẽ mới loại kind
async function openCabinet(page, kind) {
  await page.route('**/api/projects', route => route.fulfill({json: {projects: [{id: 'pw-tu', name: 'Dự án test tủ'}], version: 1}}));
  await page.goto('/ban-ve-tu?du-an=pw-tu', {waitUntil: 'domcontentloaded'});
  await page.evaluate(k => { try { localStorage.removeItem('gd-tu-' + k); } catch {} return GDHomeShell.api('/api/cabinet-plans/pw-tu', {method: 'POST', body: {plans: []}}); }, kind);
  await page.goto('/ban-ve-tu?du-an=pw-tu', {waitUntil: 'domcontentloaded'});
  await page.locator('#bv-add [data-add=' + kind + ']').click();
  await page.locator('#bv-tool .kb-draw svg').waitFor();
}

cases['su-link'] = async page => {
  // Bản vẽ tủ ⇄ SketchUp: nút hiện ở bản vẽ bếp / tủ module; SketchUp (plugin, cổng 47824) không mở thì báo, không lỗi trang
  await page.setViewportSize({width: 1440, height: 900});
  await openCabinet(page, 'mod');
  await page.locator('#bv-su').waitFor();
  await page.waitForFunction(() => document.getElementById('bv-su-msg').textContent);
  const msg0 = await page.locator('#bv-su-msg').textContent();
  await page.locator('#bv-su-live').click();
  if (/chưa mở/.test(msg0)) { await page.waitForFunction(() => /chưa mở|không thấy/i.test(document.getElementById('bv-su-msg').textContent)); }
  else await page.waitForFunction(() => /đã dựng/.test(document.getElementById('bv-su-msg').textContent), null, {timeout: 20000});
  const msg = await page.locator('#bv-su-msg').textContent();
  await page.locator('#bv-su-live').click();   // tắt lại: lần chạy sau không tự dựng
  console.log('su-link', msg0, '->', msg);
};

cases['tu-bep'] = async page => {
  // Công năng tủ bếp: danh mục trong Tool nhỏ – 1 hình chung (mặt đứng gióng thẳng mặt bằng), kéo thả module, chuột phải đổi loại + cỡ,
  // link gửi khách mở /tu-bep không cần đăng nhập, khách Chốt copy lại link
  await page.setViewportSize({width:2139,height:1043});
  await openCabinet(page, 'bep');
  assert.equal(await page.locator('[data-layer=elev]').count(), 1, 'Bếp chữ I: 1 mặt đứng');
  assert.ok(await page.locator('.kb-len2').isHidden(), 'Chữ I: ẩn ô dài tường 2');
  assert.equal(await page.locator('.kb-warn li').count(), 0, 'Mẫu gợi ý hợp lệ');
  {   // tay nắm ↔ đổi rộng: kéo ngang đổi rộng tủ
    await page.locator('[data-layer=elev] [data-row=lo][data-i="2"] .kb-box').first().click({force: true});
    const w0 = +await page.locator('[data-w]').inputValue(), hd = page.locator('[data-layer=elev] .kb-wa[data-wa="1"] rect'), hb = await hd.boundingBox();
    assert.ok(hb && hb.width > 30 && hb.width < 60, 'Tay nắm ↔ cỡ cố định: ' + JSON.stringify(hb));
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down(); await page.mouse.move(hb.x + hb.width / 2 + 60, hb.y + hb.height / 2, {steps: 6}); await page.mouse.up();
    assert.notEqual(+await page.locator('[data-w]').inputValue(), w0, 'Kéo tay nắm đổi rộng');
    {   // hít điểm: kéo từng bước nhỏ, phải có lúc hiện vạch dẫn (mép tủ trên / đầu tường) và thả xong thì vạch mất
      const h2 = await page.locator('[data-layer=elev] .kb-wa[data-wa="1"] rect').boundingBox(); let seen = 0;
      await page.mouse.move(h2.x + h2.width / 2, h2.y + h2.height / 2); await page.mouse.down();
      for (let k = 1; k <= 40; k++) { await page.mouse.move(h2.x + h2.width / 2 - 100 + k * 5, h2.y + h2.height / 2); seen += await page.locator('.kb-snapl').count() > 0; }
      await page.mouse.up();
      assert.ok(seen > 0, 'Kéo đổi rộng: hít điểm có vạch dẫn');
      assert.equal(await page.locator('.kb-snapl').count(), 0, 'Thả chuột: vạch dẫn mất');
    }
    for (let i = 0; i < 200 && await page.locator('[data-act=undo]').isEnabled(); i++) await page.locator('[data-act=undo]').click();
    await page.locator('body').click({position: {x: 3, y: 3}});
  }
  // gióng thẳng: cùng 1 tủ ở mặt bằng và mặt đứng có cùng toạ độ ngang trên màn hình
  const box = sel => page.locator(sel).boundingBox();
  const [pl, el] = await Promise.all(['[data-layer=plan] [data-row=lo][data-i="2"] .kb-box', '[data-layer=elev] [data-row=lo][data-i="2"] .kb-box'].map(box));
  assert.ok(Math.abs(pl.x - el.x) < 2 && Math.abs(pl.width - el.width) < 2 && el.y < pl.y, 'Mặt đứng trên, mặt bằng dưới, gióng thẳng: ' + JSON.stringify([pl, el]));
  // bảng công năng bên phải hình
  const [sum, drw] = await Promise.all([box('.kb-side'), box('.kb-draw')]);
  assert.ok(sum.x >= drw.x + drw.width, 'Bảng công năng nằm bên phải');
  // tủ lạnh: 2 hồi gỗ + đợt, tủ kho phía trên; nhập rộng tủ lạnh -> thùng tràn ra (2 hồi 18 + 2 khe 45), tủ trên gióng theo
  assert.equal(await page.locator('[data-layer=elev] [data-i="0"][data-row=lo] .kb-app').count(), 1);
  assert.ok(await page.locator('[data-layer=elev] [data-i="0"][data-row=lo] .kb-panel').count() >= 3, 'tủ lạnh: 2 hồi + đợt (chiếu từ 3D)');
  await page.locator('[data-layer=plan] [data-row=lo][data-i="0"]').click();
  await page.locator('.kb-insp [data-fw]').fill('800');
  await page.locator('.kb-insp [data-fw]').press('Enter');
  assert.match(await page.locator('[data-layer=elev] [data-row=lo][data-i="0"] title').textContent(), /Tủ lạnh \(kho trên\) 926$/);
  assert.match(await page.locator('[data-layer=elev] [data-row=up][data-i="0"] title').textContent(), /Khoảng trống 951$/, 'Khoảng trống trên tủ lạnh nới theo');
  assert.equal(await page.locator('.kb-warn li').count(), 0, 'Tủ trên vẫn gióng thẳng');
  // mặt đứng bỏ cánh cũng bấm chọn được khối
  await page.locator('[data-layer=elevbare] [data-row=lo][data-i="2"] .kb-hitbox').click();
  assert.match(await page.locator('.kb-insp b').first().textContent(), /#3$/, 'Chọn tủ từ mặt đứng bỏ cánh');
  assert.equal(await page.locator('[data-layer=elev] [data-row=lo][data-i="2"].is-sel').count(), 1, 'Chọn đồng bộ sang mặt đứng thường');
  // trần nhập được, nút Chi tiết bật/tắt
  await page.locator('[data-ceil]').fill('3000');
  await page.locator('[data-ceil]').press('Enter');
  assert.equal(await page.locator('[data-layer=elev] .kb-dg text', {hasText: /^3000$/}).count(), 1, 'Dim tổng cao trần');
  // ốp tường gạch: cỡ gạch + mạch quyết định cao hở giữa tủ dưới và tủ trên; về lại kính 600
  await page.locator('summary', {hasText: 'Ốp tường'}).click();   // nhóm Ốp tường thu gọn mặc định
  await page.locator('[data-bs]').selectOption('2');
  await page.locator('[data-bsk=th]').fill('200');
  await page.locator('[data-bsk=th]').press('Enter');
  await page.locator('.kb-bst b', {hasText: 'cao 604 (3 hàng)'}).waitFor();
  assert.ok(await page.locator('[data-layer=elev] .kb-splash').count() > 10, 'Ốp gạch vẽ từng viên');
  await page.locator('[data-bs]').selectOption('3');
  await page.locator('.kb-bsh').waitFor();
  await page.locator('[data-act=detail]').click();
  assert.equal(await page.locator('.kb-draw .kb-panel, .kb-draw .kb-gio, .kb-draw .kb-dimline').count(), 0, 'Tắt chi tiết: vẽ gọn');
  await page.locator('[data-act=detail]').click();
  assert.ok(await page.locator('.kb-draw .kb-panel').count() > 0 && await page.locator('[data-act=detail].is-on').count() === 1);
  // kéo tủ lạnh trên mặt bằng sang sau ngăn kéo -> mặt đứng đổi theo
  const fr = await box('[data-layer=plan] [data-row=lo][data-i="0"] .kb-box');
  const nk = await box('[data-layer=plan] [data-row=lo][data-i="2"] .kb-box');
  await page.mouse.move(fr.x + fr.width / 2, fr.y + fr.height / 2);
  await page.mouse.down();
  let snapSeen = 0;
  for (let k = 1; k <= 60; k++) { await page.mouse.move(fr.x + fr.width / 2 + (nk.x + nk.width * .8 - fr.x - fr.width / 2) * k / 60, fr.y + fr.height / 2); snapSeen += await page.locator('.kb-snapl').count() > 0; }
  assert.ok(snapSeen > 0, 'Kéo tủ: hít mép tủ kề / hàng kia có vạch dẫn');
  await page.mouse.up();
  assert.equal(await page.locator('.kb-snapl').count(), 0, 'Thả tủ: vạch dẫn mất');
  assert.match(await page.locator('[data-layer=elev] [data-row=lo][data-i="2"] title').textContent(), /Tủ lạnh/, 'Kéo trên mặt bằng: mặt đứng đổi theo');
  assert.match(await page.locator('.kb-insp').innerText(), /#3/, 'Tủ vừa kéo đang chọn');
  // kéo module từ danh sách thả vào mặt đứng (khu tủ trên)
  const nUp = await page.locator('[data-layer=elev] [data-row=up]:not(.kb-g-gap)').count();
  await page.locator('[data-add=ke]').scrollIntoViewIfNeeded();   // danh sách dài: cuộn tới nút trước khi đo vị trí thả
  const wb = await box('[data-layer=elev] .kb-wall');   // tủ trên kịch trần: thả vào khoảng hở tường, cao 1300 (trên nửa hở -> khu tủ trên)
  await page.locator('[data-add=ke]').dragTo(page.locator('[data-layer=elev] .kb-wall'), {targetPosition: {x: 5, y: wb.height * (3000 - 1300) / 3000}});
  assert.equal(await page.locator('[data-layer=elev] [data-row=up]:not(.kb-g-gap)').count(), nUp + 1, 'Thả module từ danh sách vào hình');
  assert.match(await page.locator('[data-layer=elev] [data-row=up][data-i="0"] title').textContent(), /Kệ hở/, 'Thả ở đầu trái -> đứng đầu');
  // chuột phải: đổi loại, chọn cỡ ngay sau đó
  await page.locator('[data-layer=plan] [data-row=lo][data-i="0"]').click({button: 'right'});
  await page.locator('.kb-menu [data-menu-type=nk]').click();
  await page.locator('.kb-menu [data-menu-w="450"]').click();
  assert.ok(await page.locator('.kb-menu').isHidden());
  assert.match(await page.locator('[data-layer=elev] [data-row=lo][data-i="0"] title').textContent(), /Tủ ngăn kéo 450/);
  // thêm ngăn kéo vào tường 1 -> vượt tường: báo đỏ ở cả mặt bằng và mặt đứng
  await page.locator('.kb-insp [data-del]').click();
  await page.locator('[data-layer=plan] [data-row=lo][data-i="0"]').click();
  await page.locator('.kb-insp [data-w]').fill('2000');
  await page.locator('.kb-insp [data-w]').press('Enter');
  assert.match(await page.locator('.kb-warn').textContent(), /dài quá \d+ mm/);
  await page.locator('[data-layer=plan] .is-over').first().waitFor();
  assert.ok(await page.locator('[data-layer=elev] [data-row=lo].is-over').count() >= 1, 'Vượt tường: đỏ cả 2 hình');
  await page.locator('[data-act=reset]').click();
  // xem 3D: bật 3D ra canvas, bấm 2D về hình vẽ (three.js nạp từ CDN)
  await page.locator('[data-v3="1"]').click();
  await page.locator('.kb-3d canvas').waitFor({timeout: 20000});
  assert.ok(await page.locator('.kb-draw').isHidden(), '3D thay hình 2D');
  // công cụ kiểu SketchUp: P đẩy mép phải tủ dưới #2 gõ 100 + Enter; M dời tủ +1200 đổi chỗ; T thước 2 điểm
  await page.waitForFunction(() => document.querySelector('.kb-3d canvas')?.gd3d?.bbox([0, 'lo', 1]));
  const g3 = (fn, ...a) => page.evaluate(([f, a]) => { const H = document.querySelector('.kb-3d canvas').gd3d; return H[f](...a); }, [fn, a]);
  const wOf = async m => { const b = await g3('bbox', m); return Math.round(b[1][0] - b[0][0]); };
  const w3a = await wOf([0, 'lo', 1]);
  await page.evaluate(() => document.activeElement?.blur());   // phím tắt không ăn khi đang gõ trong ô nhập
  await page.keyboard.press('p');
  const bb3 = await g3('bbox', [0, 'lo', 1]);   // bấm gần mép phải mặt trước = kéo mặt phải (đổi rộng)
  let pt = await g3('at', [bb3[1][0] - (bb3[1][0] - bb3[0][0]) * .08, 400, bb3[1][2]]); await page.mouse.click(pt.x, pt.y);
  await page.keyboard.type('100'); await page.keyboard.press('Enter');
  await page.waitForFunction(w => { const b = document.querySelector('.kb-3d canvas').gd3d.bbox([0, 'lo', 1]); return Math.round(b[1][0] - b[0][0]) === w; }, w3a + 100);
  // cao / sâu riêng tủ trên: bấm gần mép dưới mặt trước = kéo đáy xuống 100; giữa mặt = sâu +50
  await page.keyboard.press('p');
  const ub = await g3('bbox', [0, 'up', 2]), ucx = (ub[0][0] + ub[1][0]) / 2;
  pt = await g3('at', [ucx, ub[0][1] + (ub[1][1] - ub[0][1]) * .05, 349]); await page.mouse.click(pt.x, pt.y);
  await page.keyboard.type('100'); await page.keyboard.press('Enter');
  await page.waitForFunction(y => Math.round(document.querySelector('.kb-3d canvas').gd3d.bbox([0, 'up', 2])[0][1]) === y, Math.round(ub[0][1]) - 100);
  pt = await g3('at', [ucx, ub[0][1] + (ub[1][1] - ub[0][1]) * .35, 349]); await page.mouse.click(pt.x, pt.y);
  await page.keyboard.type('50'); await page.keyboard.press('Enter');
  await page.waitForFunction(z => Math.round(document.querySelector('.kb-3d canvas').gd3d.bbox([0, 'up', 2])[1][2]) === z, Math.round(ub[1][2]) + 50);
  assert.equal(await page.locator('.kb-insp [data-od]').inputValue(), '400', 'Ô Sâu riêng hiện 400');
  await page.locator('.kb-insp [data-own0]').click();
  await page.waitForFunction(z => Math.round(document.querySelector('.kb-3d canvas').gd3d.bbox([0, 'up', 2])[1][2]) === z, Math.round(ub[1][2]));
  const w3b = await wOf([0, 'lo', 2]);
  await page.keyboard.press('m');
  pt = await g3('face', [0, 'lo', 1], 2, 1); await page.mouse.click(pt.x, pt.y);
  const far = await g3('at', [3500, 400, 600]); await page.mouse.move(far.x, far.y);
  assert.match(await page.locator('.gd3d-vcb').textContent(), /Dọc tường/);
  await page.keyboard.type('1500'); await page.keyboard.press('Enter');
  await page.waitForFunction(w => { const b = document.querySelector('.kb-3d canvas').gd3d.bbox([0, 'lo', 1]); return Math.round(b[1][0] - b[0][0]) === w; }, w3b);
  await page.keyboard.press('t');
  const b0 = await g3('bbox', [0, 'lo', 0]), ta = await g3('at', [b0[0][0] + 200, 400, b0[1][2]]), tb = await g3('at', [b0[1][0] - 200, 400, b0[1][2]]);
  await page.mouse.click(ta.x, ta.y); await page.mouse.click(tb.x, tb.y);
  assert.match(await page.locator('.gd3d-tape').textContent(), /^\d+ mm/);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  assert.ok(await page.locator('.gd3d-tape').isHidden(), 'Esc xoá thước');
  await page.locator('[data-act=reset]').click();
  await page.locator('[data-v3="0"]').click();
  assert.ok(await page.locator('.kb-draw svg').isVisible(), 'Về 2D');
  // chọn nhiều tủ (Ctrl) -> Dàn kín tường: phần trống của hàng chia vào các tủ chọn
  await page.locator('[data-layer=plan] [data-row=lo][data-i="1"]').click();
  await page.locator('[data-layer=plan] [data-row=lo][data-i="2"]').click({modifiers: ['Control']});
  await page.locator('.kb-insp [data-fill]').click();
  assert.match(await page.locator('.kb-info').innerText(), /Tường 1: dưới (\d+)\/\1,/, 'Dàn kín tường');
  await page.locator('[data-act=reset]').click();
  // Ctrl chọn lẫn tủ dưới + tủ trên -> nút Thẳng trục
  await page.locator('[data-layer=plan] [data-row=lo][data-i="1"]').click();
  await page.locator('[data-layer=elev] [data-wall="0"][data-row=up][data-i="1"]').first().click({modifiers: ['Control']});
  assert.match(await page.locator('.kb-insp').innerText(), /1 tủ dưới \+ 1 tủ trên/, 'Chọn lẫn tủ trên + dưới');
  await page.locator('.kb-insp [data-axis]').click();
  assert.doesNotMatch(await page.locator('.kb-insp').innerText(), /tủ dưới \+/, 'Thẳng trục xong bỏ chọn nhiều');
  // chữ L: góc luôn là tủ góc; mặt đứng tường 2 trải lên trên, bên trái (có tường cắt ở giữa) mặt đứng tường 1; đường gióng bẻ góc
  await page.locator('[data-shape=L]').click();
  assert.equal(await page.locator('[data-layer=elev]').count(), 2);
  assert.match(await page.locator('.kb-info').innerText(), /Tường 2: dưới 1800\/1800/);
  assert.equal(await page.locator('.kb-warn li').filter({hasNotText: /ốp (kính|đá) dài|mặt đá dài/}).count(), 0, 'Mẫu chữ L hợp lệ (ốp dài > 2440 chỉ nhắc ghép mạch)');
  assert.match(await page.locator('[data-layer=plan] [data-wall="0"][data-i="0"] title').textContent(), /Tủ góc/);
  const [w1, w2] = await Promise.all(['[data-layer=elev][data-wall="0"] .kb-wall', '[data-layer=elev][data-wall="1"] .kb-wall'].map(box));
  assert.ok(Math.abs(w1.y - w2.y) < 2 && w2.x + w2.width < w1.x && w1.x - w2.x - w2.width < w1.width / 4, 'Mặt đứng tường 2 bên trái mặt đứng tường 1, chừa tường ở giữa: ' + JSON.stringify([w1, w2]));
  assert.equal(await page.locator('.kb-gio').count(), 1);
  assert.equal(await page.locator('.kb-draw .kb-human').count(), 2, 'Hình người mờ ở mặt đứng + mặt bằng');
  assert.equal(await page.locator('.kb-draw .kb-human').first().evaluate(e => getComputedStyle(e).pointerEvents), 'none', 'Hình người không chọn được');
  assert.equal(await page.locator('[data-layer=elev] .kb-secg').count(), 2, 'Mặt cắt tủ tường vuông góc ở cả 2 mặt đứng');
  assert.ok(await page.locator('.kb-table tr.kb-w0').count() > 0 && await page.locator('.kb-table tr.kb-w1').count() > 0, 'Bảng tô màu theo tường');
  assert.ok(await page.locator('[data-layer=elev] .kb-sym').count() > 10, 'Kí hiệu cánh nét đứt');
  assert.ok(await page.locator('[data-layer=elev] .kb-knob').count() > 10, 'Cánh mở dùng núm');
  await page.locator('[data-opt=khe][data-v="1"]').click();
  assert.equal(await page.locator('[data-layer=elev] :is(.kb-knob, .kb-handle)').count(), 3, 'Khe móc: bỏ núm cánh ngang (còn tay nắm tủ lạnh + núm cánh đứng tủ kho)');
  await page.locator('[data-opt=pano][data-v="1"]').click();
  assert.ok(await page.locator('.kb-pano').count() > 10, 'Huỳnh pano');
  await page.locator('[data-opt=khe][data-v="0"]').click(); await page.locator('[data-opt=pano][data-v="0"]').click();
  assert.match(await page.locator('[data-layer=elev][data-wall="0"] [data-row=up][data-i="0"] title').textContent(), /Tủ trên góc 1075$/, 'Ô góc tủ trên có tủ trên góc');
  // kéo chậu rửa từ tường 1 sang tường 2 trên mặt bằng: giá bát phía trên đi theo, tủ tường 2 tự co
  const src = await box('[data-layer=plan] [data-wall="0"][data-row=lo][data-i="1"] .kb-box');
  const dst = await box('[data-layer=plan] [data-wall="1"][data-row=lo][data-i="0"] .kb-box');
  await page.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
  await page.mouse.down();
  await page.mouse.move(dst.x + dst.width / 2, dst.y + dst.height * .8, {steps: 10});
  await page.mouse.up();
  const t2 = (r, i) => page.locator('[data-layer=elev][data-wall="1"] [data-row=' + r + '][data-i="' + i + '"] title').textContent();
  assert.match(await t2('lo', 0), /Tủ chậu/, 'Sang tường vuông góc');
  assert.match(await t2('up', 1), /Giá bát cố định \(cánh mở\) 800$/, 'Tủ trên đi theo tủ dưới, giá bát giữ 800');
  const [bu, bl] = await Promise.all([['up', 1], ['lo', 0]].map(([r, i]) => box('[data-layer=elev][data-wall="1"] [data-row=' + r + '][data-i="' + i + '"] .kb-box')));
  assert.ok(Math.abs(bu.x + bu.width / 2 - bl.x - bl.width / 2) < 3, 'Giá bát cùng trục chậu: ' + JSON.stringify([bu, bl]));
  assert.match(await t2('lo', 1), /Tủ lạnh \(kho trên\) 876$/, 'Tủ lạnh là thiết bị: giữ rộng, tường thừa thì báo');
  assert.equal(await page.locator('[data-layer=plan] [data-wall="0"][data-row=lo]').count(), 3);
  // chữ U (mẫu khi chưa sửa), bàn đảo, song song; mặt cắt tủ dưới / tủ trên; dim; copy AutoCAD
  await page.locator('[data-act=reset]').click();
  await page.locator('[data-shape=U]').click();
  assert.equal(await page.locator('[data-layer=elev]').count(), 3, 'Chữ U: 3 mặt đứng');
  assert.equal(await page.locator('.kb-warn li').filter({hasNotText: /ốp (kính|đá) dài|mặt đá dài/}).count(), 0, 'Mẫu chữ U hợp lệ (ốp dài > 2440 chỉ nhắc ghép mạch)');
  assert.match(await page.locator('[data-layer=plan] [data-wall="2"][data-i="0"] title').textContent(), /Tủ góc/, 'Tường 3 bắt đầu bằng tủ góc');
  assert.equal(await page.locator('.kb-secd').count(), 3, 'Mặt bằng cắt tủ dưới + tủ trên + mặt cắt 1-1');
  const vbw = () => page.evaluate(() => document.querySelector('.kb-draw svg').viewBox.baseVal.width);
  const vb0 = await vbw();
  await page.locator('.kb-draw svg').dblclick({position: {x: 40, y: 40}});
  assert.ok(Math.abs(await vbw() - vb0 / 3) < 1, 'Nháy đúp phóng to x3');
  const vbx = () => page.evaluate(() => document.querySelector('.kb-draw svg').viewBox.baseVal.x);
  const bx = await page.locator('.kb-draw svg').boundingBox(), x0 = await vbx();
  await page.mouse.move(bx.x + 200, bx.y + 200); await page.mouse.down({button: 'middle'}); await page.mouse.move(bx.x + 100, bx.y + 200); await page.mouse.up({button: 'middle'});
  assert.ok(await vbx() > x0, 'Chuột giữa kéo (pan) khi phóng to');
  await page.locator('.kb-draw svg').dblclick({position: {x: 40, y: 40}});
  assert.equal(await vbw(), vb0, 'Nháy đúp lần nữa về toàn bộ');
  assert.ok(await page.locator('.kb-dg').count() > 40, 'Có dim');
  assert.ok(await page.locator('[data-layer=plan] .kb-pdiv').count() > 5 && await page.locator('[data-layer=plan] .kb-ctop').count() >= 3, 'Mặt bằng: chia khoang mờ + viền mặt đá');
  await page.locator('[data-act=island]').click();
  assert.equal(await page.locator('[data-layer=elev][data-wall="3"]').count(), 1, 'Có mặt đứng đảo');
  assert.ok(await page.locator('[data-lw="3"]').isVisible() && await page.locator('.kb-aisle').isVisible(), 'Ô dài đảo + lối đi');
  await page.evaluate(() => { navigator.clipboard.writeText = async t => { window.__cad = t; }; });
  await page.locator('[data-act=cad]').click();
  const cad = await page.evaluate(() => window.__cad);
  assert.match(cad, /^\(progn[\s\S]*\(gdh "D" 5 \(list [\d. -]+"_[HV]"\)\)[\s\S]*\(command "_\.UNDO" "_E"\)/, 'Lệnh AutoCAD: nét + dim thật, gói 1 lần undo');
  assert.match(cad, /\(gdh "T" 3 .*\\\\U\+1EB6T B/, 'Chữ tiếng Việt mã \\U+ (font Arial)');
  assert.ok(cad.split('\n').every(l => l.length < 600), 'Mỗi dòng ngắn');
  // mọi toạ độ (cả điểm cuối nét LINE) đã dời về gốc bản vẽ: không số âm lớn
  assert.ok([...cad.matchAll(/\(gdh "[LP]" \d \(list ([^)]*)\)/g)].every(m => m[1].split(' ').every(v => +v > -100)), 'Nét không bị kéo về gốc toạ độ cũ');
  await page.locator('[data-shape=II]').click();
  assert.ok(await page.locator('[data-act=island]').isHidden(), 'Song song: không có đảo');
  assert.equal(await page.locator('[data-layer=elev]').count(), 2);
  await page.locator('[data-act=reset]').click();
  await page.locator('[data-shape=L]').click();   // phần sau: link khách chữ L
  for (const width of [1280,1440,1920,2560,390]) {
    await page.setViewportSize({width,height:900});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width,'Không tràn ngang ở ' + width);
  }
  await page.setViewportSize({width:1440,height:900});
  // link gửi khách
  await page.evaluate(() => { navigator.clipboard.writeText = async t => { window.__copied = t; }; });
  await page.locator('[data-act=share]').click();
  const link = await page.evaluate(() => window.__copied);
  assert.match(link, /\/tu-bep#p=[\w-]+$/);
  // khách mở link (máy khác: bộ nhớ trống) -> đúng phương án; chỉnh rồi Chốt: copy bảng công năng + link mới
  await page.evaluate(() => { try { localStorage.removeItem('gd-tu-bep'); } catch {} });
  await page.goto(link.replace(/^https?:\/\/[^/]+/, ''), {waitUntil:'domcontentloaded'});
  await page.locator('#kb-root [data-layer=elev][data-wall="1"]').waitFor();
  assert.equal(await page.locator('[data-shape=L].is-on').count(), 1, 'Khách thấy đúng chữ L');
  await page.locator('[data-act=reset]').click();
  await page.locator('#kb-root [data-layer=plan] [data-row=lo][data-i="0"]').click();
  await page.locator('.kb-insp [data-fpaste]').fill('912 x 654 x 1780 mm');
  await page.locator('.kb-insp [data-fpaste]').press('Enter');
  assert.equal(await page.locator('#kb-root [data-layer=elev] .kb-g-gap :is(.kb-door, .kb-handle, .kb-sym)').count(), 0, 'Khoảng trống không vẽ cánh chồng lên tủ lạnh');
  await page.evaluate(() => { navigator.clipboard.writeText = async t => { window.__copied = t; }; });
  await page.locator('[data-act=share]').click();
  const back = await page.evaluate(() => window.__copied);
  assert.match(back, /PHƯƠNG ÁN CÔNG NĂNG TỦ BẾP – chữ I[\s\S]*mặt bếp 850[\s\S]*Tủ lạnh \(kho trên\) 1038 \(tủ lạnh ngang 912 × sâu 654 × cao 1780\)[\s\S]*Link phương án: .*\/tu-bep#p=/);
  assert.match(await page.locator('#kb-toast').innerText(), /Đã copy phương án/);
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),390,'Trang khách vừa điện thoại');
  if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'tu-bep-390.png'),fullPage:true});
  {   // thanh địa chỉ bản vẽ dự án mang phương án #p= – dán vào plugin SketchUp (GD Khối > Bếp từ web) đọc được
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto('/ban-ve-tu?du-an=pw-tu', {waitUntil: 'domcontentloaded'}); await page.locator('#bv-list .bv-item').first().click(); await page.locator('#bv-tool .kb-draw svg').waitFor();   // mở lại bản vẽ đã lưu: link có phương án ngay
    await page.waitForFunction(() => /^#p=[\w-]+$/.test(location.hash) && /project=pw-tu/.test(location.search));
    const url = await page.evaluate(() => location.href);
    globalThis.GDCabinet = require(require('path').join(__dirname, '..', 'tu-core.js')); globalThis.GDKitchen = require(require('path').join(__dirname, '..', 'tu-bep.js')); globalThis.GDLoai = require(require('path').join(__dirname, '..', 'sketchup', 'gd_tu', 'loai.json'));
    const r = require(require('path').join(__dirname, '..', 'sketchup', 'gd_tu', 'khoi.js')).bep(url);
    assert.ok(!r.err && r.mods.length > 3, 'Plugin đọc link thanh địa chỉ bản vẽ dự án: ' + (r.err || r.mods.length));
  }
};

cases['noi-that'] = async page => {
  // Web nội thất (demo, trang khách): mọi mục mở được, đủ ảnh, không tràn ngang; lưu, tìm bỏ dấu, xem ảnh, soạn lời nhắn
  const shots = process.env.GD8_SHOTS, bad = [];
  page.on('pageerror',e => bad.push(e.message));
  page.on('response',r => { if (r.url().includes('/noi-that') && r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  await page.emulateMedia({reducedMotion:'reduce'});   // như máy Windows tắt hoạt ảnh: hiệu ứng vẫn phải chạy
  await page.goto('/noi-that',{waitUntil:'domcontentloaded'});
  await page.locator('.nt-hero h1').waitFor();
  await page.locator('[data-calm]').click(); assert.equal(await page.locator('[data-calm]').textContent(),'Bật chuyển động');   // đo bố cục khi đứng yên, chuyển động thử riêng ở dưới
  const views = ['','cong-trinh','cong-trinh/can-ho','cong-trinh/van-yen','khong-gian/bep','cam-hung','cam-hung/gam-toi','do-roi','gioi-thieu','lien-he'];
  for (const width of [390,1000,1280,1440,1920,2560,3058]) {
    await page.setViewportSize({width,height:width < 500 ? 800 : 1000});
    for (const v of views) {
      await page.evaluate(h => { location.hash = '#/' + h; },v);
      await page.waitForFunction(v => location.hash === '#/' + v && document.querySelector('#nt-main').children.length,v);
      const w = await page.evaluate(() => [document.documentElement.scrollWidth,document.documentElement.clientWidth]);
      assert.ok(w[0] <= w[1],'Tràn ngang ở ' + width + ' mục ' + v);
      if (shots && [390,1440,3058].includes(width)) {
        await page.evaluate(async () => { document.querySelectorAll('img').forEach(i => { i.loading = 'eager'; }); await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
        await page.screenshot({path:path.join(shots,'noithat-' + width + '-' + (v.replace('/','_') || 'home') + '.jpg'),type:'jpeg',quality:70,fullPage:true});
      }
    }
  }
  await page.setViewportSize({width:1440,height:900});
  await page.evaluate(() => { location.hash = '#/'; });
  // mở đầu vừa 1 màn hình; rê tên phòng đổi ảnh mà khung không nhảy
  assert.ok(await page.evaluate(() => document.querySelector('.nt-hero').getBoundingClientRect().bottom) <= 901,'Mở đầu vừa 1 màn hình');
  await page.locator('[data-hero="1"]').click(); assert.equal(await page.locator('.nt-name').textContent(),'Vũ Yên');
  await page.locator('[data-hero="-1"]').click(); assert.equal(await page.locator('.nt-name').textContent(),'Văn Yên');
  // chuyển động: ảnh mở đầu tự đổi, dải công trình tự trôi, dừng khi rê chuột / bấm Dừng, trôi tiếp khi bỏ tay
  await page.locator('[data-calm]').click(); await page.reload(); await page.locator('.nt-hero').waitFor(); await page.mouse.move(5,5);
  await page.waitForFunction(() => document.querySelector('.nt-name').textContent === 'Vũ Yên',null,{timeout:9000});
  // logo to lúc mới vào, thu về chỗ cũ khi cuộn, không đè menu
  const logoBox = () => page.evaluate(() => { const q = document.querySelector('.nt-logo img').getBoundingClientRect(), z = q.width / 1144 * 60, r = {width:q.width - 2 * z,top:q.top + z,bottom:q.bottom - z,right:q.right - z}; return {w:r.width,b:r.bottom,r:r.right,t:r.top,nav:document.querySelector('.nt-top nav a').getBoundingClientRect().left}; });
  for (const [w,h] of [[3058,1100],[2560,1200],[1920,928],[1440,900],[1280,680],[820,1100],[390,800],[360,640]]) {
    await page.setViewportSize({width:w,height:h}); await page.evaluate(() => scrollTo(0,0)); await page.waitForTimeout(900);
    const a = await logoBox(); assert.ok(w < 500 ? a.w > 220 : w < 1100 ? a.w > 400 : a.w > 150 * 4,'Logo lớn ở ' + w + ': ' + a.w); assert.ok(await page.evaluate(() => { const q = document.querySelector('.nt-logo img').getBoundingClientRect(), z = q.width / 1144 * 60, l = {top:q.top + z,left:q.left + z,right:q.right - z,bottom:q.bottom - z}, t = document.querySelector('.nt-slides').getBoundingClientRect(); return l.top > t.top + 8 && l.left > t.left + 8 && l.right < t.right - 8 && l.bottom < t.top + t.height * .6; }),'Logo nằm trọn trong ảnh ở ' + w);
    // khung thông tin: nằm trọn trong ảnh, không đụng logo, chữ không tràn khung
    assert.deepEqual(await page.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(), f = b('.nt-info'), i = b('.nt-slides'), q = b('.nt-logo img'), z = q.width / 1144 * 60, l = {right:q.right - z,bottom:q.bottom - z}, k = document.querySelector('.nt-info a'); return [f.left > i.left + 8 && f.right < i.right - 8 && f.top > i.top + 8 && f.bottom < i.bottom - 8,f.left > l.right || f.top > l.bottom,k.scrollWidth <= k.clientWidth && b('.nt-info a').bottom <= f.bottom + 1]; }),[true,true,true],'Khung thông tin ở ' + w + 'x' + h);
    if (shots) await page.screenshot({path:path.join(shots,'noithat-logo-' + w + 'x' + h + '.jpg'),type:'jpeg',quality:80});
    for (const y of [0.1,0.25,0.4,0.55]) { await page.evaluate(y => scrollTo(0,innerHeight * y),y); await page.waitForTimeout(500); const m = await logoBox(); assert.ok(w < 1100 || m.t >= 70 || m.r < m.nav,'Logo đè menu ở ' + w + ' cuộn ' + y); if (shots && w === 1440 && y === 0.25) await page.screenshot({path:path.join(shots,'noithat-logo-mid.jpg'),type:'jpeg',quality:80}); }
    await page.evaluate(() => scrollTo(0,innerHeight * 0.8)); await page.waitForTimeout(900); assert.ok((await logoBox()).w < 152,'Logo về cỡ thường');
  }
  await page.setViewportSize({width:1440,height:900}); await page.evaluate(() => scrollTo(0,0)); await page.waitForTimeout(900);
  // màn dài: nội dung đứng giữa, rộng tối đa 1560, ảnh dọc xem trọn trong 1 màn
  await page.setViewportSize({width:3058,height:1100}); await page.waitForTimeout(300);
  const wide = await page.evaluate(() => { const r = document.querySelector('.nt-three').getBoundingClientRect(), f = document.querySelector('.nt-post figure').getBoundingClientRect(); return {w:r.width,l:r.left,r:document.body.getBoundingClientRect().right - r.right,h:f.height}; });
  assert.ok(wide.w <= 1561 && Math.abs(wide.l - wide.r) < 2 && wide.h < 1100 * .65,'Màn dài ' + JSON.stringify(wide));
  // vuốt nhanh lên xuống + trang nảy quá mép (scrollY âm như iPhone): logo luôn còn trong khung
  await page.setViewportSize({width:390,height:800}); await page.waitForTimeout(400);
  const wild = await page.evaluate(async () => { let y = 0, worst = [9e9,0,9e9,0]; const real = Object.getOwnPropertyDescriptor(window,'scrollY'); Object.defineProperty(window,'scrollY',{configurable:true,get:() => y});
    for (const v of [0,3000,-500,200,-900,5000,0,-300,700,-1200,0]) { y = v; dispatchEvent(new Event('scroll')); for (let n = 0; n < 4; n++) { await new Promise(requestAnimationFrame); const r = document.querySelector('.nt-logo img').getBoundingClientRect(); worst = [Math.min(worst[0],r.width),Math.max(worst[1],r.width),Math.min(worst[2],r.top),Math.max(worst[3],r.bottom)]; } }
    Object.defineProperty(window,'scrollY',real); dispatchEvent(new Event('scroll')); return worst; });
  assert.ok(wild[0] > 130 && wild[1] < 330 && wild[2] > -20 && wild[3] < 300,'Logo không vọt mất ' + wild); await page.setViewportSize({width:1440,height:900}); await page.waitForTimeout(700);
  // con lăn: cuộn trượt dần tới đích chứ không nhảy 1 nấc
  await page.mouse.move(700,500); const ys = page.evaluate(async () => { const a = []; for (let i = 0; i < 60; i++) { await new Promise(requestAnimationFrame); a.push(Math.round(scrollY)); } return a; }); await page.mouse.wheel(0,300); const yy = await ys;
  assert.ok(new Set(yy).size > 8,'Cuộn mượt ' + yy); await page.waitForTimeout(500); assert.equal(await page.evaluate(() => Math.round(scrollY)),300); await page.evaluate(() => scrollTo(0,0)); await page.waitForTimeout(900);
  // vuốt ảnh mở đầu: đổi ảnh, không mở công trình
  const hero0 = await page.locator('.nt-name').textContent(); await page.mouse.move(900,500); await page.mouse.down(); await page.mouse.move(600,505,{steps:4}); await page.mouse.up(); await page.waitForTimeout(200);
  assert.notEqual(await page.locator('.nt-name').textContent(),hero0,'Vuốt đổi ảnh'); assert.equal(await page.evaluate(() => location.hash),'#/','Vuốt không tính là bấm');
  await page.mouse.move(5,5);
  const railX = () => page.evaluate(() => document.querySelector('.nt-rail').scrollLeft);
  await page.locator('.nt-works').scrollIntoViewIfNeeded(); await page.evaluate(() => document.querySelector('.nt-works').scrollIntoView()); await page.waitForTimeout(500);
  if (shots) await page.screenshot({path:path.join(shots,'noithat-rail.jpg'),type:'jpeg',quality:80});
  let x0 = await railX(); await page.waitForTimeout(900); assert.ok(await railX() > x0 + 10,'Dải công trình tự trôi');
  await page.locator('.nt-rail').hover(); await page.waitForTimeout(900); x0 = await railX(); await page.waitForTimeout(900); assert.ok(await railX() > x0 + 4,'Rê chuột vẫn trôi, chậm lại'); x0 = await railX();
  const rb = await page.locator('.nt-rail').boundingBox(); await page.mouse.move(rb.x + 700,rb.y + 200); await page.mouse.down(); await page.mouse.move(rb.x + 300,rb.y + 200,{steps:6}); await page.mouse.up();
  assert.ok(await railX() > x0 + 300,'Kéo chuột cuộn được'); assert.equal(await page.evaluate(() => location.hash),'#/','Kéo không tính là bấm');
  await page.mouse.move(5,5); await page.waitForTimeout(2700); x0 = await railX(); await page.locator('[data-rail="1"]').click(); await page.waitForTimeout(700); assert.ok(Math.abs(await railX() - x0) > 200,'Mũi tên cuộn');
  await page.evaluate(() => document.querySelector('.nt-tones').scrollIntoView()); await page.locator('.nt-fold a').nth(4).hover(); await page.waitForTimeout(1100);
  assert.ok(await page.evaluate(() => { const a = [...document.querySelectorAll('.nt-fold a')].map(e => e.offsetWidth); return a[4] > a[0] * 4; }),'Dải tông màu mở rộng');
  if (shots) await page.screenshot({path:path.join(shots,'noithat-tones.jpg'),type:'jpeg',quality:80});
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0,y); await new Promise(r => setTimeout(r,60)); } }); await page.waitForTimeout(300);
  assert.equal(await page.locator('.rv:not(.in)').count(),0,'Cuộn hết trang thì mọi phần đều đã hiện');
  // chuyển trang khi có chuyển động: vào công trình rồi quay lại, logo về cỡ thường
  await page.locator('.nt-post a').first().click(); await page.waitForTimeout(1300); assert.match(await page.evaluate(() => location.hash),/^#\/cam-hung\//); assert.ok((await logoBox()).w < 152); assert.equal(await page.locator('.nt-article h1').count(),1);
  await page.goBack(); await page.locator('.nt-hero').waitFor(); await page.waitForTimeout(1300);
  await page.locator('.nt-works').scrollIntoViewIfNeeded();
  assert.equal(await page.evaluate(() => Math.round(document.querySelector('.nt-top').getBoundingClientRect().top)),0,'Thanh đầu luôn hiện');
  // công trình kế tiếp: ảnh trượt liền mạch tới ảnh bìa, khung hình cuối trùng khít ảnh thật
  await page.evaluate(() => { location.hash = '#/cong-trinh/van-yen'; }); await page.locator('.nt-next').waitFor(); await page.waitForTimeout(900);
  await page.evaluate(() => document.querySelector('.nt-next').scrollIntoView({block:'end'})); await page.waitForTimeout(500);
  const track = page.evaluate(async () => { const pts = [], t0 = performance.now(), im0 = document.querySelector('.nt-next img').getBoundingClientRect(); let last = null, real = null;
    while (performance.now() - t0 < 4000) { await new Promise(requestAnimationFrame); const f = document.querySelector('.nt-fly img'); if (f) { const r = f.getBoundingClientRect(); last = [r.left,r.top,r.width,r.height]; pts.push(r.top); } else if (last) { const r = document.querySelector('.nt-cover img').getBoundingClientRect(); real = [r.left,r.top,r.width,r.height]; break; } }
    return {first:pts[0] - im0.top,last,real,jump:Math.max(...pts.slice(1).map((v,i) => v - pts[i]))}; });
  await page.locator('.nt-next a').click({position:{x:300,y:200}}); const tr = await track;
  assert.ok(Math.abs(tr.first) < 1.5,'Ảnh bay bắt đầu đúng chỗ ' + tr.first); assert.ok(tr.real && tr.last.every((v,i) => Math.abs(v - tr.real[i]) < 1.5),'Ảnh bay kết thúc trùng ảnh bìa ' + JSON.stringify(tr)); assert.ok(tr.jump < 2,'Chỉ đi lên, không giật ngược ' + tr.jump);
  assert.equal(await page.locator('.nt-story h1').textContent(),'Biệt thự Vũ Yên');
  // tìm không dấu
  await page.locator('[data-open=nt-search]').click(); await page.locator('#nt-q').fill('biet thu hai phong');
  assert.equal(await page.locator('#nt-found .nt-row').count(),1); await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash === '#/cong-trinh/vu-yen'); assert.equal(await page.locator('dialog[open]').count(),0,'Chuyển mục thì đóng hộp');
  // lưu công trình + ảnh, tải lại còn
  await page.locator('.nt-story [data-save]').click(); await page.locator('[data-img]').first().click();
  await page.locator('#nt-box[open]').waitFor(); await page.waitForTimeout(900);
  // lăn chuột phóng to quanh con trỏ, kéo dời, nháy đúp về cỡ vừa, bấm vùng trống thì thoát
  const imgBox = () => page.locator('.nt-stage img').boundingBox(); const i0 = await imgBox();
  if (shots) await page.screenshot({path:path.join(shots,'noithat-box.jpg'),type:'jpeg',quality:80});
  await page.mouse.move(i0.x + i0.width * .3,i0.y + i0.height * .4); await page.mouse.wheel(0,-600); await page.waitForTimeout(900); const i1 = await imgBox();
  assert.ok(i1.width > i0.width * 2,'Lăn chuột phóng to'); assert.ok(Math.abs((i0.x + i0.width * .3 - i1.x) / i1.width - .3) < .03,'Phóng quanh con trỏ');
  await page.mouse.down(); await page.mouse.move(i0.x + i0.width * .3 + 120,i0.y + i0.height * .4 + 40,{steps:5}); await page.mouse.up(); await page.waitForTimeout(700); assert.ok((await imgBox()).x > i1.x + 60,'Kéo dời ảnh');
  assert.ok(await page.locator('#nt-box[open]').count(),'Kéo không làm thoát'); await page.mouse.dblclick(720,400); await page.waitForFunction(w => Math.abs(document.querySelector('.nt-stage img').getBoundingClientRect().width - w) < 2,i0.width,{timeout:5000}).catch(() => {}); assert.ok(Math.abs((await imgBox()).width - i0.width) < 2,'Nháy đúp về cỡ vừa');
  await page.mouse.click(20,300); await page.waitForTimeout(900); assert.equal(await page.locator('#nt-box[open]').count(),0,'Bấm ra ngoài thì thoát'); assert.equal(await page.locator('.nt-fly').count(),0);
  await page.locator('[data-img]').first().click(); await page.locator('#nt-box[open]').waitFor(); await page.waitForTimeout(900);
  await page.keyboard.press('ArrowRight'); assert.match(await page.locator('#nt-box span').textContent(),/2\/7/);
  await page.locator('#nt-box [data-save]').click(); await page.locator('#nt-box [data-close]').click();
  await page.waitForTimeout(700); await page.reload(); await page.locator('.nt-story').waitFor(); assert.equal(await page.locator('#nt-count').textContent(),'2');
  await page.locator('[data-open=nt-saved]').click(); await page.locator('#nt-saved-list [data-drop]').last().click();
  assert.equal(await page.locator('#nt-saved-list .nt-row').count(),1,'Bỏ lưu được');
  await page.locator('#nt-saved-list .nt-btn').click(); await page.locator('#nt-form').waitFor();
  // soạn lời nhắn: kèm mục đã lưu, không chạy mã trong ô nhập, nói rõ chưa gửi
  await page.locator('[name=ten]').fill('Khách <b>Mẫu</b>'); await page.locator('[name=sdt]').fill('0900000000'); await page.locator('#nt-form .nt-btn').click();
  const out = await page.locator('#nt-out pre').textContent(); assert.ok(out.includes('<b>Mẫu</b>') && out.includes('Biệt thự Vũ Yên'),out);
  assert.match(await page.locator('#nt-out').textContent(),/chưa gửi/);
  // người GD HOME đã đăng nhập: có Việc cần làm / R&D, giao diện trang giữ nguyên
  const look = () => page.evaluate(() => { location.hash = '#/'; const c = s => { const e = document.querySelector(s), r = e.getBoundingClientRect(), g = getComputedStyle(e); return [r.left.toFixed(1),r.width.toFixed(1),r.height.toFixed(1),g.fontSize,g.fontFamily,g.color,g.backgroundColor,g.filter].join('|'); }; return ['body','.nt-logo img','.nt-top','.nt-cta','.nt-intro p','.nt-card h3','.nt-half .nt-btn'].map(c); });
  await page.evaluate(() => { location.hash = '#/'; }); await page.locator('.nt-hero').waitFor(); await page.waitForTimeout(1800); const before = await look();
  await page.evaluate(() => { localStorage.setItem('gdhome_token','mau'); localStorage.setItem('gdhome_light','0'); localStorage.setItem('gdhome_theme','dark'); }); await page.reload();   // đang bật giao diện tối
  await page.waitForFunction(() => window.GDHomeShell && document.querySelector('script[src*="timeline-todo"]')); await page.waitForTimeout(1800);
  assert.deepEqual(await look(),before,'shell không đổi giao diện trang');
  assert.deepEqual(await page.evaluate(() => ['html','body','main'].map(q => getComputedStyle(document.querySelector(q)).backgroundColor)),['rgb(56, 19, 15)','rgb(56, 19, 15)','rgb(245, 243, 239)'],'Nền gốc đỏ cho thanh Safari, nội dung nền kem');
  // đã đăng nhập, con trỏ nằm trên ảnh: vẫn tự đổi ảnh; hộp xem ảnh phủ kín, ảnh đúng giữa màn hình, ảnh bay đáp trùng chỗ
  await page.evaluate(() => scrollTo(0,0)); await page.mouse.move(700,400); const nm = await page.locator('.nt-name').textContent(); await page.waitForFunction(n => document.querySelector('.nt-name').textContent !== n,nm,{timeout:9000});
  await page.evaluate(() => { location.hash = '#/cong-trinh/van-yen'; }); await page.locator('[data-img]').first().waitFor(); await page.waitForTimeout(900); await page.locator('[data-img]').nth(1).scrollIntoViewIfNeeded(); await page.waitForTimeout(900);
  const path2 = page.evaluate(async () => { const pts = []; const t0 = performance.now(); let last; while (performance.now() - t0 < 3000) { await new Promise(requestAnimationFrame); const f = document.querySelector('#nt-box .nt-fly'); if (f) { const r = f.getBoundingClientRect(); last = [r.left,r.top,r.width,r.height]; pts.push(r.width); } else if (last) { const r = document.querySelector('.nt-stage img').getBoundingClientRect(); return {last,real:[r.left,r.top,r.width,r.height],back:Math.min(...pts.slice(1).map((v,i) => v - pts[i]))}; } } return null; });
  await page.locator('[data-img]').nth(1).click(); const fl = await path2;
  assert.ok(fl && fl.last.every((v,i) => Math.abs(v - fl.real[i]) < 1.5) && fl.back > -1,'Ảnh phóng đáp đúng chỗ ' + JSON.stringify(fl));
  const mid = [fl.real[0] + fl.real[2] / 2,fl.real[1] + fl.real[3] / 2]; assert.ok(Math.abs(mid[0] - 720) < 10 && Math.abs(mid[1] - 450) < 4,'Ảnh giữa màn hình ' + mid);
  assert.deepEqual(await page.evaluate(() => { const r = document.querySelector('#nt-box').getBoundingClientRect(), g = getComputedStyle(document.querySelector('#nt-box')); return [r.top,r.height,g.backgroundImage,g.backdropFilter]; }),[0,900,'none','none']);
  if (shots) await page.screenshot({path:path.join(shots,'noithat-box-staff.jpg'),type:'jpeg',quality:80});
  // vừa thoát (Esc) vừa lăn chuột: ảnh bay vẫn bám ô ảnh, đáp trùng khít, không nhảy
  const back = page.evaluate(async () => { const t0 = performance.now(); let gap = null, moved = 0; const y0 = scrollY; while (performance.now() - t0 < 2500) { await new Promise(requestAnimationFrame); const f = document.querySelector('body>.nt-fly'); if (f) { const a = f.getBoundingClientRect(), b = document.querySelectorAll('[data-img]')[1].getBoundingClientRect(); gap = Math.max(Math.abs(a.top - b.top),Math.abs(a.left - b.left),Math.abs(a.width - b.width)); moved = Math.abs(scrollY - y0); } else if (gap !== null) break; } return {gap,moved}; });
  await page.keyboard.press('Escape'); await page.mouse.wheel(0,200); const bk = await back;
  assert.ok(bk.moved > 60 && bk.gap < 4,'Thu ảnh về khi đang lăn ' + JSON.stringify(bk)); await page.waitForTimeout(500); assert.equal(await page.locator('#nt-box[open]').count(),0);
  if (shots) await page.screenshot({path:path.join(shots,'noithat-staff.jpg'),type:'jpeg',quality:70});
  assert.deepEqual(bad,[]);
};
cases['tu-mod'] = async page => {
  // Tủ module = lõi chung: mọi bản vẽ trích từ 3D; thêm mặt cắt dọc / ngang bằng cách bấm lên hình -> bản vẽ thêm bên cạnh, kéo nét cắt để dời
  for (const width of [1280,2560]) {
    await page.setViewportSize({width,height:1000});
    await openCabinet(page, 'mod');
    const R = '#bv-tool ';
    assert.equal(await page.locator(R + '[data-layer=elev]').count(), 2, 'Mặt đứng 2 tường');
    assert.equal(await page.locator(R + '[data-layer=sec], ' + R + '[data-layer=secn]').count(), 0, 'Chưa có mặt cắt');
    // cắt dọc: bấm nút rồi bấm giữa tủ cao trên mặt đứng tường 1
    await page.locator(R + '[data-act=cutd]').click();
    const box = await page.locator(R + '[data-layer=elev][data-wall="0"] [data-mod="0,0"]').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.locator(R + '[data-layer=sec] .kb-cut').first().waitFor();
    assert.ok(await page.locator(R + '[data-layer=sec] .kb-cut').count() >= 5, 'Mặt cắt dọc có tấm bị cắt');
    assert.equal(await page.locator(R + '[data-layer=plan] [data-cut="0"]').count(), 1, 'Kí hiệu A-A trên mặt bằng');
    // cắt ngang: bấm cao ~1000 trên mặt đứng
    await page.locator(R + '[data-act=cutn]').click();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.6);
    await page.locator(R + '[data-layer=secn] .kb-cut').first().waitFor();
    const cuts = await page.evaluate(() => GDBanVeTu.plan()?.data?.cuts);
    assert.equal(cuts.length, 2); assert.equal(cuts[0].k, 'd'); assert.equal(cuts[1].k, 'n');
    assert.equal(await page.locator(R + '.kb-cuts .kb-chip').count(), 2, 'Chip A-A, B-B');
    // kéo nét cắt dọc sang phải 
    const mk = await page.locator(R + '[data-layer=elev][data-wall="0"] [data-cut="0"] .kb-cuthit').boundingBox(), u0 = cuts[0].u;
    await page.mouse.move(mk.x + mk.width / 2, mk.y + mk.height / 2); await page.mouse.down();
    await page.mouse.move(mk.x + mk.width / 2 + 40, mk.y + mk.height / 2, {steps: 4}); await page.mouse.up();
    assert.ok(await page.evaluate(() => GDBanVeTu.plan()?.data?.cuts?.[0]?.u) > u0, 'Kéo nét cắt dời vị trí');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, 'Không tràn ngang ' + width);
    // bỏ mặt cắt bằng chip
    await page.locator(R + '.kb-cuts [data-cutx="1"]').click();
    assert.equal(await page.locator(R + '[data-layer=secn]').count(), 0, 'Bỏ mặt cắt ngang');
    if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'tu-mod-' + width + '.png')});
  }
  // chọn kiểu từng ô cánh: tủ cao tường 1, ô dưới = 2 ngăn kéo
  { const b = await page.locator('#bv-tool [data-layer=elev][data-wall="0"] [data-mod="0,0"]').boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.3);
    await page.locator('#bv-tool [data-fc="0,0"]').selectOption('n2');
    assert.equal(await page.evaluate(() => GDBanVeTu.plan()?.data?.walls?.[0]?.mods?.[0]?.fc?.['0,0']), 'n2', 'Lưu kiểu ô cánh vào phương án');
    assert.equal(await page.locator('#bv-tool [data-fc="0,0"]').inputValue(), 'n2', 'Ô chọn giữ giá trị sau vẽ lại'); }
  // 3D kiểu SketchUp: tủ treo tường 2 – P kéo mặt trên +100 (cao), M dời lên +50 (cao treo)
  await page.locator('#bv-tool [data-v3="1"]').click();
  await page.waitForFunction(() => document.querySelector('#bv-tool .kb-3d canvas')?.gd3d?.bbox([1, 0]));
  const g3 = (fn, ...a) => page.evaluate(([f, a]) => document.querySelector('#bv-tool .kb-3d canvas').gd3d[f](...a), [fn, a]);
  const top = () => g3('bbox', [1, 0]).then(b => [Math.round(b[0][1]), Math.round(b[1][1])]);
  const [y0, y1] = await top();
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('p');
  let p3 = await g3('face', [1, 0], 1, 1); await page.mouse.click(p3.x, p3.y); await page.keyboard.type('100'); await page.keyboard.press('Enter');
  await page.waitForFunction(y => Math.round(document.querySelector('#bv-tool .kb-3d canvas').gd3d.bbox([1, 0])[1][1]) === y, y1 + 100);
  await page.keyboard.press('m');
  p3 = await g3('face', [1, 0], 1, 1); await page.mouse.click(p3.x, p3.y);
  const up = await g3('at', [0, y1 + 900, 2850]); await page.mouse.move(up.x, up.y);
  assert.match(await page.locator('#bv-tool .gd3d-vcb').textContent(), /Lên \/ xuống/);
  await page.keyboard.type('50'); await page.keyboard.press('Enter');
  await page.waitForFunction(y => Math.round(document.querySelector('#bv-tool .kb-3d canvas').gd3d.bbox([1, 0])[0][1]) === y, y0 + 50);
  await page.keyboard.press('Escape');
  await page.locator('#bv-tool [data-v3="0"]').click();
};

cases['tool-nho-note'] = async page => {
  await page.route('**/api/projects',route => route.fulfill({json:{projects:[{id:'a',name:'Nhà A',profile:{stage:'Thi công'}},{id:'b',name:'Nhà B',profile:{stage:'Thiết kế'}},{id:'c',name:'Nhà C',profile:{constructionSignedAt:'2026-01-01'}},{id:'d',name:'Nhà D',profile:{stage:'Hoàn thành'}},{id:'k',name:'VP Mẫu',profile:{stage:'Thi công'}},{id:'l',name:'VP Kim Liên',profile:{stage:'Thi công'}}]}}));
  // Phân loại note: dán hàng loạt → 3 kiểu xem, đổi hàng loạt, tên đội mới, copy theo đội, tải lại còn nguyên. GD8_NOTE = file note thật để chụp ảnh
  await page.goto('/tool-nho',{waitUntil:'domcontentloaded'});
  await page.locator('.tn-card').first().waitFor();
  await page.locator('[data-cat=note]').click();
  assert.ok(await page.locator('#tn-pages').isHidden(),'Ẩn phần bìa');
  await page.locator('[data-act=parse]').click();
  assert.equal(await page.locator('.tn-n-row').count(),0,'Chưa dán gì thì không tạo bảng');
  await page.locator('#tn-n-raw').fill(process.env.GD8_NOTE ? require('node:fs').readFileSync(process.env.GD8_NOTE,'utf8')
    : '19.12.2026 - VP MẪU\nSảnh\n\n* Lắp tủ điện\n* Đi keo\n\nP. Bếp\n\n* Ốp vách nhựa (PS)\n* Sơn trần\n* Defect, vệ sinh <b>');
  await page.locator('[data-act=parse]').click();
  const total = await page.locator('.tn-n-row').count(), rooms = await page.locator('.tn-n-group').count();
  assert.ok(total >= 5 && rooms >= 2,'Có việc và không gian');
  assert.ok((await page.locator('[data-title]').inputValue()).startsWith('19.12.2026 - VP'));
  for (const width of [1280,1440,1920,2560,3058,390]) {
    await page.setViewportSize({width,height:1100});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width,'Không tràn ngang ở ' + width);
    if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'note-room-' + width + '.png')});
  }
  await page.setViewportSize({width:1440,height:900});
  await page.locator('[data-by=team]').click();
  const none = page.locator('.tn-n-group[data-group=""]'), left = await none.locator('.tn-n-row').count();
  assert.ok(left >= 1,'Việc không rõ đội nằm ở Chưa phân');
  await none.locator('[data-pick-group]').click();
  await page.locator('[data-bulk=team]').selectOption('+');
  await page.locator('.gd-ask-input').fill('Vệ sinh');
  await page.locator('dialog.gd-ask [data-ask=ok]').click();
  const vs = page.locator('.tn-n-group[data-group="Vệ sinh"]');
  await vs.waitFor();
  assert.equal(await vs.locator('.tn-n-row').count(),left,'Đổi hàng loạt sang đội mới');
  assert.equal(await none.count(),0);
  if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'note-team.png')});
  await page.locator('[data-act=unsel]').click();
  await page.evaluate(() => { navigator.clipboard.write = async ([i]) => { window.__html = await (await i.getType('text/html')).text(); window.__copied = await (await i.getType('text/plain')).text(); }; });
  await vs.locator('[data-act=copy-group]').click();
  await page.waitForFunction(() => window.__copied);
  assert.match(await page.evaluate(() => window.__copied),/^19\.12\.2026 - VP[^\n]*\n\nVỆ SINH\n[^\n]+\n\* /,'Copy riêng 1 đội');
  assert.match(await page.evaluate(() => window.__html),/<b><u>VỆ SINH<\/u><\/b><\/div><div><b>[^<]+<\/b><\/div><div>\* /,'Cấp 1 đậm + gạch chân, cấp 2 chỉ đậm');
  // lịch trên đầu nhóm: copy kèm, tải lại còn
  await vs.locator('[data-date="0"]').fill('2026-12-23');
  await vs.locator('[data-date="1"]').fill('2026-12-25');
  await vs.locator('[data-act=copy-group]').click();
  await page.waitForFunction(() => window.__copied.includes('\nVỆ SINH (23/12 – 25/12/2026)\n'));
  // chọn dự án đang Thi công cho tên bảng, giữ ngày
  assert.match(await page.locator('[data-act=project]').innerText(),/^Dự án: VP /,'Tên bảng trùng tên dự án thì tự gắn');
  await page.locator('[data-act=project]').click();
  assert.deepEqual(await page.locator('.tn-projects [data-pid]').allInnerTexts(),['Nhà A','Nhà C','VP Mẫu','VP Kim Liên'],'Chỉ dự án đang Thi công');
  if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'note-project.png')});
  await page.locator('.tn-projects [data-pid=c]').click();
  assert.equal(await page.locator('[data-title]').inputValue(),'19.12.2026 - Nhà C');
  assert.equal(await page.locator('.tn-n-proj').innerText(),'Nhà C','Cột trái gom theo dự án');
  // sửa chữ + đổi 1 việc
  await vs.locator('[data-text]').last().click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Dọn vệ sinh cuối');
  await page.keyboard.press('Enter');
  await vs.locator('[data-set=kind]').last().selectOption('=Phát sinh');
  await page.locator('[data-by=kind]').click();
  assert.ok(await page.locator('.tn-n-group[data-group="Phát sinh"] .tn-n-row',{hasText:'Dọn vệ sinh cuối'}).count(),'Đổi loại 1 việc');
  // đổi tên nhóm: loại (có sẵn) và không gian; trùng tên thì hỏi gộp
  await page.locator('.tn-n-group[data-group="Phát sinh"] [data-rename]').fill('Báo giá thêm');
  await page.keyboard.press('Enter');
  await page.locator('.tn-n-group[data-group="Báo giá thêm"] .is-ps').first().waitFor();
  assert.equal(await page.locator('.tn-n-group[data-group="Phát sinh"]').count(),0);
  await page.locator('[data-by=room]').click();
  await page.locator('.tn-n-group').first().locator('[data-rename]').fill('Sảnh lễ tân');
  await page.keyboard.press('Tab');
  await page.locator('.tn-n-group[data-group="Sảnh lễ tân"]').waitFor();
  await page.locator('.tn-n-group').nth(1).locator('[data-rename]').fill('Sảnh lễ tân');
  await page.keyboard.press('Enter');
  await page.locator('dialog.gd-ask [data-ask=ok]').click();
  await page.waitForFunction(k => document.querySelectorAll('.tn-n-group').length === k,rooms - 1);
  if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'note-rename.png')});
  await page.locator('[data-by=kind]').click();
  // Shift chọn cả đoạn
  await page.locator('[data-pick-item]').first().click();
  await page.locator('[data-pick-item]').nth(3).click({modifiers:['Shift']});
  assert.equal(await page.locator('[data-pick-item]:checked').count(),4,'Shift chọn cả đoạn');
  await page.locator('[data-act=unsel]').click();
  // nhập thêm vào bảng cũ, rồi tải lại
  await page.locator('[data-act=add]').click();
  await page.locator('#tn-n-raw').fill('Kho\n- Thay ổ cắm (PS)');
  const saved = page.waitForResponse(r => r.url().endsWith('/api/tool-nho') && r.request().method() === 'POST');
  await page.locator('[data-act=parse]').click();
  assert.equal((await saved).status(),200);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('.tn-n-row').first().waitFor();
  assert.equal(await page.locator('.tn-n-row').count(),total + 1,'Tải lại còn đủ việc');
  assert.equal(await page.locator('[data-by=kind]').getAttribute('aria-pressed'),'true','Nhớ kiểu xem');
  assert.ok(await page.locator('.tn-n-group[data-group="Báo giá thêm"] .tn-n-row',{hasText:'Thay ổ cắm'}).count(),'Nhập thêm ra tên đã đổi');
  await page.locator('[data-by=team]').click();
  assert.equal(await page.locator('.tn-n-group[data-group="Vệ sinh"] [data-date="1"]').inputValue(),'2026-12-25','Lịch còn sau khi tải lại');
  for (const width of [1280,390]) {
    await page.setViewportSize({width,height:900});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width,'Có lịch vẫn không tràn ở ' + width);
    if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'note-date-' + width + '.png')});
  }
  // đánh dấu xong → chuyển xuống khu Đã xong, không copy vào bảng; tick nhiều; bỏ xong → về nhóm cũ
  await page.setViewportSize({width:1440,height:900});
  const fin = page.locator('.tn-n-finished'), open = page.locator('.tn-n-groups .tn-n-row');
  const n0 = await open.count(), firstText = await open.first().locator('[data-text]').innerText();
  await open.first().locator('[data-act=done]').click();
  assert.deepEqual([await open.count(),await fin.locator('.tn-n-row').count()],[n0 - 1,1]);
  assert.equal(await fin.locator('[data-text]').innerText(),firstText);
  await page.evaluate(() => { navigator.clipboard.write = async ([i]) => { window.__copied = await (await i.getType('text/plain')).text(); }; });
  await page.locator('[data-act=copy]').click();
  await page.waitForFunction(() => window.__copied);
  assert.ok(!(await page.evaluate(() => window.__copied)).split('\n').some(l => l.startsWith('* ' + firstText)),'Copy cả bảng bỏ việc đã xong');
  await fin.locator('[data-act=copy-group]').click();
  await page.waitForFunction(t => window.__copied.includes('ĐÃ XONG') && window.__copied.includes('* ' + t),firstText);
  await open.nth(0).locator('[data-pick-item]').click();
  await open.nth(1).locator('[data-pick-item]').click();
  await page.locator('[data-act=done-sel]').click();
  assert.equal(await fin.locator('.tn-n-row').count(),3,'Xong hàng loạt');
  if (process.env.GD8_SHOTS) { await fin.scrollIntoViewIfNeeded(); await page.screenshot({path:path.join(process.env.GD8_SHOTS,'note-done.png')}); }
  const doneSaved = page.waitForResponse(r => r.url().endsWith('/api/tool-nho') && r.request().method() === 'POST');
  await fin.locator('[data-act=done]').first().click();
  await doneSaved;
  await page.reload({waitUntil:'domcontentloaded'});
  await fin.waitFor();
  assert.deepEqual([await open.count(),await fin.locator('.tn-n-row').count()],[n0 - 2,2],'Bỏ xong về nhóm cũ, tải lại còn');
  await page.setViewportSize({width:390,height:900});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),390);
  if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'note-done-390.png')});
  await page.setViewportSize({width:1440,height:900});
  assert.equal(await page.locator('[data-act=project]').innerText(),'Dự án: Nhà C ▾','Dự án còn sau khi tải lại');
  await page.evaluate(() => { navigator.clipboard.write = async ([i]) => { window.__copied = await (await i.getType('text/plain')).text(); }; });
  await page.locator('[data-act=copy-all]').click();
  await page.waitForFunction(n => window.__copied?.includes('\nĐÃ XONG\n') && window.__copied.split('\n').filter(l => l.startsWith('* ')).length === n,n0);
  for (const width of [1280,1440,3058]) {
    await page.setViewportSize({width,height:900});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width);
    if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'note-link-' + width + '.png')});
  }
  // Tắt việc phát sinh khi xem theo không gian / đội: không hiện, không copy, nhớ sau khi tải lại; theo Loại thì luôn hiện
  { const extra = page.locator('#tn-note-nav [data-extra="Phát sinh"]'), fix = page.locator('#tn-note-nav [data-extra="Điều chỉnh"]'), rows = page.locator('#tn-note .tn-n-row'), all = await rows.count(), ps = await page.locator('#tn-note .is-ps').count(); assert.ok(ps > 0);
    await page.locator('[data-by=team]').click(); await extra.uncheck(); assert.equal(await rows.count(),all - ps); assert.equal(await page.locator('.tn-n-hidden').innerText(),'Đang ẩn ' + ps + ' việc: Báo giá thêm'); assert.deepEqual(await page.locator('#tn-note-nav .tn-n-extra span').allInnerTexts(),['Điều chỉnh','Báo giá thêm'],'tên đúng như loại trong bảng');
    { const one = page.locator('#tn-note .tn-n-row').first(), pick = one.locator('[data-set=kind]'); await pick.selectOption('+'); await page.locator('.gd-ask-input').fill('Bảo hành'); await page.locator('dialog.gd-ask [data-ask=ok]').click(); const more = page.locator('#tn-note-nav [data-extra="Bảo hành"]'); await more.uncheck(); assert.equal(await rows.count(),all - ps - 1,'loại tự thêm cũng tắt được'); assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('tool-nho-note-an'))),['Phát sinh','Bảo hành'],'nhớ theo tên gốc'); await more.check(); await rows.locator('[data-set=kind]').evaluateAll(l => { const s = l.find(x => x.value === '=Bảo hành'); s.value = '=Điều chỉnh'; s.dispatchEvent(new Event('change',{bubbles:true})); }); await more.waitFor({state:'detached'}); }
    if (process.env.GD8_SHOTS) { await page.setViewportSize({width:1920,height:1000}); await page.screenshot({path:path.join(process.env.GD8_SHOTS,'note-an-ps.png')}); }
    await page.evaluate(() => { window.__copied = ''; }); await page.locator('.tn-bar [data-act=copy-all]').click(); await page.waitForFunction(() => window.__copied); assert.ok(!(await page.evaluate(() => window.__copied)).includes('Báo giá thêm'));
    await page.locator('[data-by=kind]').click(); assert.equal(await rows.count(),all); assert.ok(await extra.isDisabled());
    await page.locator('[data-by=room]').click(); assert.equal(await rows.count(),all - ps); await extra.check(); assert.equal(await rows.count(),all);
    await fix.uncheck(); assert.equal(await rows.count(),ps,'chỉ còn phát sinh'); await extra.uncheck(); assert.equal(await rows.count(),0); await page.getByText('bật lại ở menu trái').waitFor(); await extra.check(); await fix.check(); assert.equal(await rows.count(),all); }
  // Copy việc chưa xong / toàn bộ: nhóm và thứ tự đúng như kiểu đang chọn trên màn hình
  for (const by of ['team','kind','room']) for (const act of ['copy','copy-all']) {
    await page.locator('[data-by=' + by + ']').click();
    await page.evaluate(() => { window.__copied = ''; });
    await page.locator('.tn-bar [data-act=' + act + ']').click();
    await page.waitForFunction(() => window.__copied);
    const [copied,shown] = await page.evaluate(() => [window.__copied.split('\n\nĐÃ XONG')[0].split('\n\n').slice(1).map(b => b.split('\n')[0].replace(/ \(\d\d\/.*$/,'')),
      [...document.querySelectorAll('.tn-n-groups .tn-n-group')].map(g => (g.dataset.group || 'Chưa phân').toUpperCase())]);
    assert.deepEqual(copied,shown,act + ' theo ' + by);
  }
  // trang Dự án: thẻ Note hoàn thiện chỉ hiện bảng đã gắn dự án đó; mở để sửa về đúng bảng
  await page.evaluate(async () => { const d = await GDHomeShell.api('/api/tool-nho'); d.notes[0].projectId = 'p1'; await GDHomeShell.api('/api/tool-nho',{method:'POST',body:{...d,force:true}}); });
  await page.goto('/du-an?project=p1',{waitUntil:'domcontentloaded'});
  const tab5 = page.locator('[data-tab=tab-notes]');
  await page.waitForFunction(n => document.querySelector('[data-tab=tab-notes] b').textContent === ' (' + n + ')',n0 - 2);
  await tab5.click();
  await page.locator('#tab-notes .tn-n-row').first().waitFor();
  assert.equal(await page.locator('#tab-notes .tn-n-row').count(),n0);
  assert.equal(await page.locator('#tab-notes .tn-n-finished .tn-n-row').count(),2);
  for (const width of [1280,2560,1440]) {
    await page.setViewportSize({width,height:900});
    assert.ok(await page.locator('#tab-notes').evaluate(el => el.scrollWidth <= el.clientWidth + 1),'Note trong Dự án không tràn ở ' + width);
    if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'note-du-an-' + width + '.png')});
  }
  await page.evaluate(() => { navigator.clipboard.write = async ([i]) => { window.__copied = await (await i.getType('text/plain')).text(); }; });
  await page.locator('#tab-notes [data-copy=open]').click();
  await page.waitForFunction(n => window.__copied?.split('\n').filter(l => l.startsWith('* ')).length === n,n0 - 2);
  await page.locator('#tab-notes a.btn-primary').click();
  await page.locator('#tn-note .tn-n-row').first().waitFor();
  assert.equal(new URL(page.url()).search,'');
  // + Thêm trên đầu nhóm: Enter là vào đúng nhóm, ô vẫn mở để gõ tiếp
  await page.locator('[data-by=room]').click();
  const g1 = page.locator('.tn-n-groups .tn-n-group').first(), g1n = await g1.locator('.tn-n-row').count();
  await g1.locator('[data-act=add-here]').click();
  await page.keyboard.type('Thay công tắc hành lang');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Sơn trần (PS)');
  await page.keyboard.press('Enter');
  assert.equal(await g1.locator('.tn-n-row').count(),g1n + 2);
  assert.equal(await g1.locator('.tn-n-row').nth(g1n).locator('[data-set=team]').inputValue(),'=Điện','Tự đoán đội');
  assert.ok(await g1.locator('.tn-n-row').nth(g1n + 1).evaluate(el => el.classList.contains('is-ps')),'(PS) vào phát sinh');
  if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'note-add.png')});
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.tn-n-add').count(),0);
  await page.locator('[data-act=project]').click();
  await page.locator('[data-unlink]').click();
  assert.equal(await page.locator('[data-act=project]').innerText(),'Chọn dự án ▾');
  // xoá bảng → về ô dán; Bìa 3D vẫn như cũ
  await page.locator('[data-act=del-note]').click();
  await page.locator('dialog.gd-ask [data-ask=ok]').click();
  await page.locator('#tn-n-raw').waitFor();
  await page.locator('[data-cat=bia]').click();
  assert.equal(await page.locator('.tn-card').count(),3);
  assert.ok(await page.locator('#tn-note').isHidden());
};
cases['tool-nho'] = async page => {
  // Tool nhỏ: Bìa 3D / Văn bản lưu ý – sửa chữ, nhân đôi bằng chuột phải, dán ảnh vào ô chờ, chọn nhiều trang tải ảnh lẻ (JPG đúng rộng + PPI)
  for (const width of [1280,1440,1920,2560,390]) {
    await page.setViewportSize({width,height:900});
    await page.goto('/tool-nho',{waitUntil:'domcontentloaded'});
    await page.locator('.tn-card').first().waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width,'Trang không rộng ra ở ' + width);
    assert.ok(await page.locator('.tn-stage').first().evaluate(el => el.offsetHeight > 50),'Trang bìa hiện thu nhỏ ở ' + width);
  }
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/tool-nho',{waitUntil:'domcontentloaded'});
  await page.locator('[data-cat=bia]').click();
  assert.equal(await page.locator('.tn-card').count(),3,'3 mẫu bìa');
  const tang = page.locator('.tn-card').nth(1);
  await tang.locator('[data-f=t]').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('TẦNG 2');
  await tang.locator('.tn-stage').click({button:'right'});
  await page.locator('.tn-menu [data-m=dup]').click();
  assert.equal(await page.locator('.tn-card').count(),4,'Nhân đôi trang');
  let saved;
  for (let i = 0; i < 30 && saved?.pages?.length !== 6; i++) { await page.waitForTimeout(300); saved = await page.evaluate(() => GDHomeShell.api('/api/tool-nho')); }
  assert.deepEqual(saved.pages.filter(p => p.tpl === 'bia-tang').map(p => p.f.t),['TẦNG 2','TẦNG 2'],'Lưu chữ + bản nhân đôi');
  // Văn bản lưu ý: dán ảnh vào ô chờ
  await page.locator('[data-cat=luu-y]').click();
  const tk = page.locator('.tn-card').first();
  const png = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 600; c.height = 400; const g = c.getContext('2d'); g.fillStyle = '#3a7'; g.fillRect(0,0,600,400);
    return [...new Uint8Array(await (await new Promise(r => c.toBlob(r,'image/png'))).arrayBuffer())]; });
  await tk.locator('[data-slot=s1] input').setInputFiles({name:'render.png',mimeType:'image/png',buffer:Buffer.from(png)});
  await tk.locator('[data-slot=s1].has-img img').waitFor();
  for (let i = 0; i < 30 && !saved.pages.find(p => p.tpl === 'luu-y-tk')?.img?.s1; i++) { await page.waitForTimeout(300); saved = await page.evaluate(() => GDHomeShell.api('/api/tool-nho')); }
  assert.match(saved.pages.find(p => p.tpl === 'luu-y-tk').img.s1,/^[a-f0-9]{64}\.\w+$/,'Ảnh dán lưu vào kho');
  if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'tool-nho-luu-y.png')});
  // chọn 2 trang -> tải 2 ảnh lẻ
  await page.evaluate(() => { window.__dl = []; const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { if (!this.download) return click.call(this);
      window.__dl.push(fetch(this.href).then(r => r.blob()).then(async b => { const bm = await createImageBitmap(b); const head = [...new Uint8Array(await b.slice(0,18).arrayBuffer())];
        if (window.__keep) window.__keep[this.download] = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
        return {name:this.download,w:bm.width,h:bm.height,head}; })); }; window.__keep = {}; });
  await page.locator('#tn-all').check();
  await page.locator('#tn-download').click();
  await page.waitForFunction(() => window.__dl.length === 2,null,{timeout:30000});
  let files = await page.evaluate(() => Promise.all(window.__dl));
  assert.deepEqual(files.map(f => f.name),['01 - Lưu ý thiết kế - TIẾN ĐỘ TRIỂN KHAI - LƯU Ý TRONG QUÁ TRÌNH THIẾT KẾ.jpg','02 - Lưu ý thi công - TIẾN ĐỘ TRIỂN KHAI THI CÔNG NỘI THẤT VÀ PHẦN THÔ.jpg']);
  assert.equal(files[0].w,2601,'Văn bản lưu ý rộng 2601px');
  await page.locator('[data-cat=bia]').click();
  await page.evaluate(() => { window.__dl.length = 0; });
  await page.locator('#tn-all').check();
  await page.locator('#tn-download').click();
  await page.waitForFunction(() => window.__dl.length === 4,null,{timeout:30000});
  files = await page.evaluate(() => Promise.all(window.__dl));
  assert.deepEqual(files.map(f => [f.w,f.h]),[[2000,800],[2000,800],[2000,800],[2000,800]],'Bìa 2000×800');
  assert.deepEqual(files[1].head.slice(13,18),[1,0,240,0,240],'Bìa ghi 240 ppi');
  assert.equal(files[1].name,'02 - Bìa tầng - TẦNG 2.jpg');
  if (process.env.GD8_SHOTS) {
    const keep = await page.evaluate(() => window.__keep);
    for (const [name,url] of Object.entries(keep)) require('node:fs').writeFileSync(path.join(process.env.GD8_SHOTS,'tn-' + name.slice(0,12).replace(/\W+/g,'_') + '.jpg'),Buffer.from(url.split(',')[1],'base64'));
    await page.screenshot({path:path.join(process.env.GD8_SHOTS,'tool-nho-bia.png')});
  }
  // Góp ý 01/12: trang gốc không xoá được; cột danh sách tạo bìa hàng loạt + sửa danh sách; ô Công trình sổ danh sách; kéo đổi thứ tự
  await page.locator('#tn-all').uncheck();
  await page.locator('.tn-card').first().locator('.tn-card-h .tn-more').click();
  await page.locator('.tn-menu [data-m=del]').click();
  assert.equal(await page.locator('dialog.gd-ask[open]').count(),0,'Trang gốc: không hỏi xoá');
  assert.equal(await page.locator('.tn-card').count(),4,'Trang gốc không xoá được');
  const tangList = page.locator('.tn-list[data-list=tang]');
  for (const v of ['TẦNG 3','TẦNG 4']) await tangList.locator('[data-pick][value="' + v + '"]').check();
  await tangList.locator('[data-make]').click();
  assert.equal(await page.locator('.tn-card').count(),6,'Tạo 2 bìa tầng từ danh sách');
  assert.equal(await page.locator('.tn-card').last().locator('[data-f=t]').innerText(),'TẦNG 4');
  const v2 = page.locator('.tn-card').first().locator('[data-f=v2]');
  await v2.click();
  await page.locator('.tn-menu [data-ct="nhà phố"]').click();
  assert.equal(await page.locator('.tn-card').first().locator('[data-f=v2]').innerText(),'Thiết kế thi công nội thất nhà phố');
  await page.locator('.tn-card').first().locator('[data-f=v2]').dblclick();
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.f),'v2','Nháy đúp để gõ tay');
  const phong = page.locator('.tn-list[data-list=phong]');
  await phong.locator('[data-edit-list]').click();
  await phong.locator('textarea').fill('PHÒNG A\nPHÒNG B');
  await page.locator('.tn-list[data-list=phong] [data-edit-list]').click();
  assert.deepEqual(await page.locator('.tn-list[data-list=phong] [data-pick]').evaluateAll(l => l.map(i => i.value)),['PHÒNG A','PHÒNG B']);
  await page.setViewportSize({width:1440,height:3400}); await page.waitForTimeout(100);   // khỏi cuộn giữa lúc kéo (Playwright cuộn tới đích làm lệch điểm bắt đầu kéo)
  await page.waitForTimeout(900); await page.waitForFunction(() => /Đã lưu/.test(document.querySelector('#save-status').textContent));
  await page.reload({waitUntil:'domcontentloaded'}); await page.locator('.tn-card').nth(5).waitFor();   // tải lại: thấy đủ 6 bìa đã lưu, rồi kéo
  await page.locator('.tn-card').last().locator('.tn-grip').dragTo(page.locator('.tn-card').first(),{targetPosition:{x:5,y:40}});
  assert.equal(await page.locator('.tn-card').first().locator('[data-f=t]').innerText(),'TẦNG 4','Kéo thả đổi thứ tự');
  assert.match(await page.locator('.tn-card').first().locator('.tn-card-h').innerText(),/^⠿\s*1\. Bìa tầng/);
  for (let i = 0; i < 30 && saved.pages[0]?.f?.t !== 'TẦNG 4'; i++) { await page.waitForTimeout(300); saved = await page.evaluate(() => GDHomeShell.api('/api/tool-nho')); }
  assert.equal(saved.pages[0].f.t,'TẦNG 4','Lưu thứ tự mới');
  assert.deepEqual(saved.lists.phong,['PHÒNG A','PHÒNG B'],'Lưu danh sách đã sửa');
  assert.ok(saved.pages.some(p => p.id === 'goc-bia-du-an'),'Có trang gốc');
  for (const width of [1280,1920,2560,390]) {
    await page.setViewportSize({width,height:900});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),'Cột danh sách không làm tràn ngang ở ' + width);
  }
  if (process.env.GD8_SHOTS) { await page.setViewportSize({width:1440,height:900}); await page.screenshot({path:path.join(process.env.GD8_SHOTS,'tool-nho-danh-sach.png')}); }
  // Góp ý 01/12 (2): bìa dự án nhập từ dự án; lưu trạng thái gốc; reset toàn bộ chỉ còn 3 trang gốc; ô sửa danh sách không co
  await page.setViewportSize({width:1440,height:900});
  await page.evaluate(() => GDHomeShell.api('/api/projects',{method:'POST',body:{projectId:'p1',profile:{customer:'Anh Mẫu',buildingType:'Biệt thự',address:'Khu đô thị mẫu'}}}));
  const duAn = page.locator('.tn-card[data-id=goc-bia-du-an]');
  await duAn.locator('[data-more]').click();
  await page.locator('.tn-menu [data-m=project]').click();
  await page.locator('.tn-projects input').fill('mau gd8');
  await page.locator('.tn-projects [data-pid=p1]').click();
  assert.deepEqual(await duAn.locator('[data-f=v1], [data-f=v2], [data-f=v3]').allInnerTexts(),['Anh Mẫu','Thiết kế thi công nội thất biệt thự','Khu đô thị mẫu'],'Nhập từ dự án');
  await duAn.locator('[data-more]').click();
  await page.locator('.tn-menu [data-m=base-save]').click();
  await duAn.locator('[data-f=v1]').click();
  await page.keyboard.press('Control+A'); await page.keyboard.type('Gõ thử');
  await page.locator('#tn-reset').click();
  await page.locator('dialog.gd-ask [data-ask="ok"]').click();
  await page.waitForFunction(() => document.querySelectorAll('.tn-card').length === 3);
  assert.deepEqual(await page.locator('.tn-card').evaluateAll(l => l.map(c => c.dataset.id)),['goc-bia-du-an','goc-bia-tang','goc-bia-phong'],'Reset chỉ còn 3 trang gốc');
  assert.equal(await page.locator('.tn-card[data-id=goc-bia-du-an] [data-f=v1]').innerText(),'Anh Mẫu','Về trạng thái gốc đã lưu');
  assert.equal(await page.locator('.tn-card[data-id=goc-bia-tang] [data-f=t]').innerText(),'TẦNG 1','Trang gốc chưa lưu trạng thái: về mặc định');
  const ph = page.locator('.tn-list[data-list=phong]'), before = await ph.boundingBox();
  await ph.locator('[data-edit-list]').click();
  const after = await page.locator('.tn-list[data-list=phong]').boundingBox(), ta = page.locator('.tn-list[data-list=phong] textarea');
  assert.ok(after.height >= before.height - 40,'Bấm Sửa không co cụm lại: ' + before.height + ' → ' + after.height);
  assert.ok(await ta.evaluate(t => t.scrollHeight <= t.clientHeight + 1),'Ô sửa không cuộn bên trong');
  for (let i = 0; i < 30 && saved.pages.length !== 5; i++) { await page.waitForTimeout(300); saved = await page.evaluate(() => GDHomeShell.api('/api/tool-nho')); }
  assert.equal(saved.base['bia-du-an'].f.v1,'Anh Mẫu','Lưu trạng thái gốc');
  if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'tool-nho-reset.png')});
  // Góp ý 01/12 (3): bìa 3 cột, lưu ý nhiều cột ở màn 2139; Shift tick cả đoạn; 1 nút thêm trang theo mẫu điển hình
  await page.setViewportSize({width:2139,height:1043});
  const cols = () => page.locator('#tn-grid').evaluate(g => getComputedStyle(g).gridTemplateColumns.split(' ').length);
  assert.equal(await cols(),3,'Bìa 3 cột');
  const tl = page.locator('.tn-list[data-list=tang]');
  await tl.locator('[data-pick][value="TẦNG 1"]').click();
  await tl.locator('[data-pick][value="TẦNG 4"]').click({modifiers:['Shift']});
  assert.deepEqual(await tl.locator('[data-pick]:checked').evaluateAll(l => l.map(i => i.value)),['TẦNG 1','TẦNG LỬNG','TẦNG 2','TẦNG 3','TẦNG 4'],'Shift tick cả đoạn');
  assert.equal(await page.locator('#tn-add button').count(),1,'Chỉ 1 nút thêm');
  await page.locator('#tn-add button').click();
  assert.equal(await page.locator('.tn-card').last().locator('[data-f=t]').innerText(),'TẦNG 1','Thêm theo mẫu điển hình');
  await page.locator('[data-cat=luu-y]').click();
  assert.ok(await cols() >= 3,'Văn bản lưu ý nhiều cột');
  if (process.env.GD8_SHOTS) await page.screenshot({path:path.join(process.env.GD8_SHOTS,'tool-nho-2139.png')});
};

cases['tool-ghep'] = async page => {
  // Ghép ảnh 3D: bìa + ảnh thả vào giữa, đổi thứ tự, điền từ công trình, thông tin / logo trên ảnh, 4 kiểu hiện đại, PDF rộng đều 2000 px ở 240 ppi
  const shots = process.env.GD8_SHOTS, shot = name => shots && page.screenshot({path:path.join(shots,'ghep-' + name + '.png')});
  await page.setViewportSize({width:1920,height:1000});
  await page.goto('/tool-nho',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('#tn-nav button').first().innerText(),'Ghép ảnh 3D','Mục ghép ở trên cùng');
  await page.locator('[data-cat=ghep]').click();
  const cards = page.locator('#tn-grid .tn-card');
  assert.equal(await cards.count(),1,'Bộ mới có sẵn bìa tổng');
  for (const v of ['PHÒNG KHÁCH','PHÒNG NGỦ 1']) await page.locator('.tn-list[data-list=phong] [data-pick][value="' + v + '"]').check();
  await page.locator('.tn-list[data-list=phong] [data-make]').click();
  assert.equal(await cards.count(),3);
  // ảnh mẫu đủ cỡ; thả từ máy vào sau bìa phòng khách (nửa phải thẻ)
  const drop = (sizes,sel,side,prefix) => page.evaluate(async ({sizes,sel,side,prefix}) => {
    const dt = new DataTransfer();
    for (const [i,[w,h]] of sizes.entries()) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), hue = (i * 47 + prefix.length * 31) % 360;
      const bg = g.createLinearGradient(0,0,w,h); bg.addColorStop(0,'hsl(' + hue + ' 28% 78%)'); bg.addColorStop(1,'hsl(' + hue + ' 24% 42%)'); g.fillStyle = bg; g.fillRect(0,0,w,h);
      g.fillStyle = 'hsl(' + hue + ' 18% 30%)'; g.fillRect(w * .12,h * .55,w * .5,h * .25); g.fillStyle = 'hsl(' + hue + ' 40% 90%)'; g.fillRect(w * .66,h * .15,w * .22,h * .4);
      dt.items.add(new File([await new Promise(r => c.toBlob(r,'image/png'))],prefix + ' ' + (i + 1) + '.png',{type:'image/png'}));
    }
    const el = document.querySelector(sel), r = el.getBoundingClientRect(), at = {bubbles:true,cancelable:true,dataTransfer:dt,clientX:r.left + r.width * side,clientY:r.top + r.height * side};
    el.dispatchEvent(new DragEvent('dragover',at)); el.dispatchEvent(new DragEvent('drop',at));
  },{sizes,sel,side,prefix});
  const names = () => page.evaluate(() => GDHomeShell.api('/api/tool-nho').then(d => d.ghep[0].items.map(i => i.tpl === 'anh' ? 'anh' : i.tpl)));
  const until = async (fn,want,msg) => { let got; for (let i = 0; i < 40; i++) { got = await fn(); if (JSON.stringify(got) === JSON.stringify(want)) return; await page.waitForTimeout(250); } assert.deepEqual(got,want,msg); };
  await drop([[1600,900],[3000,2000],[1000,1400],[2560,1440],[2000,1125],[1920,1080]],'#tn-grid .tn-card:nth-child(2)',.8,'khach');
  await page.waitForFunction(() => document.querySelectorAll('#tn-grid .tn-card').length === 9,null,{timeout:15000});
  await drop([[1600,900],[2400,1350]],'#tn-grid .tn-card:nth-child(9)',.8,'ngu');
  await page.waitForFunction(() => document.querySelectorAll('#tn-grid .tn-card').length === 11,null,{timeout:15000});
  await until(names,['bia-du-an','bia-phong','anh','anh','anh','anh','anh','anh','bia-phong','anh','anh'],'Ảnh nằm giữa các bìa');
  assert.deepEqual(await page.evaluate(() => GDHomeShell.api('/api/tool-nho').then(d => d.ghep[0].items.filter(i => i.h).map(i => i.h))),[1125,1333,2800,1125,1125,1125,1125,1125],'Đúng thứ tự tên file, cao theo rộng 2000');
  // điền từ công trình đang thiết kế / thi công
  await page.evaluate(() => GDHomeShell.api('/api/projects',{method:'POST',body:{projectId:'p1',profile:{customer:'Anh Mẫu',buildingType:'Chung cư',address:'Căn hộ mẫu, Hà Nội',stage:'Thiết kế'}}}));
  await page.locator('[data-g-act=project]').click();
  await page.locator('.tn-projects [data-pid=p1]').click();
  assert.equal(await cards.first().locator('[data-f=v1]').innerText(),'Anh Mẫu');
  const main0 = () => page.locator('.gd-app-main').evaluate(m => { m.scrollTop = 0; });
  // thông tin trên ảnh
  await page.locator('[data-g="date"]').fill('2026-12-30');
  for (const k of ['show.pa','show.project','show.room']) await page.locator('[data-g="' + k + '"]').check();
  const info = i => cards.nth(i).locator('.tn-inf').innerText();
  assert.match(await info(2),/PHÒNG KHÁCH\s+Căn hộ mẫu, Hà Nội – Anh Mẫu\s+PA1 · 30-12-2026/);
  assert.match(await info(9),/PHÒNG NGỦ 1/);
  await page.locator('[data-g="pa"]').fill('PA2');
  assert.match(await info(9),/PA2 · 30-12-2026/,'Đổi phương án cập nhật ngay');
  assert.equal(await page.locator('[data-g=title]').inputValue(),'Căn hộ mẫu GĐ8','Tên bộ tự điền theo công trình');
  await page.locator('[data-g=title]').fill('Bộ mẫu');
  // logo GD HOME mặc định luôn hiện, tắt được, đổi được
  assert.equal(await page.locator('#tn-grid .tn-lg').count(),8,'Logo mặc định có sẵn trên mọi ảnh');
  assert.ok(await page.locator('#tn-grid .tn-lg img').first().evaluate(i => i.decode().then(() => i.naturalWidth > 400)));
  await main0(); await shot('logo-gd');
  await page.locator('[data-g="logo.on"]').uncheck(); assert.equal(await page.locator('#tn-grid .tn-lg').count(),0);
  await page.locator('[data-g="logo.on"]').check();
  const logo = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = 'bold 110px Arial'; g.fillText('LOGO',20,120); return [...new Uint8Array(await (await new Promise(r => c.toBlob(r,'image/png'))).arrayBuffer())]; });
  await page.locator('[data-g-logo]').setInputFiles({name:'logo.png',mimeType:'image/png',buffer:Buffer.from(logo)});
  await page.locator('#tn-grid .tn-lg img[data-asset]').first().waitFor();
  assert.equal(await page.locator('#tn-grid .tn-lg').count(),8,'Logo chỉ trên ảnh');
  await page.locator('[data-at=tl]').click();
  await page.locator('[data-g="logo.w"]').fill('20');
  const lg = await cards.nth(2).evaluate(c => { const s = c.querySelector('.tn-stage').getBoundingClientRect(), l = c.querySelector('.tn-lg img').getBoundingClientRect(); return [(l.left - s.left) / s.width,(l.top - s.top) / s.width,l.width / s.width].map(v => Math.round(v * 100)); });
  assert.deepEqual(lg,[3,3,20],'Logo góc trên trái, cách 3%, rộng 20%');
  // kéo đổi thứ tự, rồi hoàn tác
  await page.setViewportSize({width:1920,height:2600}); await page.waitForTimeout(200);
  await cards.nth(10).locator('.tn-grip').dragTo(cards.nth(8),{targetPosition:{x:5,y:60}});
  await until(names,['bia-du-an','bia-phong','anh','anh','anh','anh','anh','anh','anh','bia-phong','anh'],'Kéo ảnh sang phòng khác');
  assert.match(await info(8),/PHÒNG KHÁCH/,'Tên không gian đổi theo chỗ mới');
  await page.waitForTimeout(950);
  await page.locator('.hdr-undo-group button').first().click();
  await until(names,['bia-du-an','bia-phong','anh','anh','anh','anh','anh','anh','bia-phong','anh','anh'],'Hoàn tác');
  // góp ý 30/12: nắm giữa ảnh cũng kéo được, thả vào khe trống, tự cuộn khi tới mép, zoom, độ mờ chữ
  const order1 = ['bia-du-an','bia-phong','anh','anh','anh','anh','anh','anh','bia-phong','anh','anh'];
  await cards.nth(10).locator('.tn-stage').dragTo(cards.nth(8),{targetPosition:{x:5,y:60}});
  await until(names,['bia-du-an','bia-phong','anh','anh','anh','anh','anh','anh','anh','bia-phong','anh'],'Nắm giữa ảnh để kéo');
  await page.waitForTimeout(200); await page.locator('.hdr-undo-group button').first().click(); await until(names,order1,'Hoàn tác');
  await page.setViewportSize({width:1920,height:650}); await page.waitForTimeout(200);
  const main = page.locator('.gd-app-main'), top = () => main.evaluate(m => m.scrollTop), first = await cards.nth(2).getAttribute('data-id');
  await main.evaluate(m => { m.scrollTop = 0; });
  const b0 = await cards.nth(2).locator('.tn-stage').boundingBox();
  await page.mouse.move(b0.x + b0.width / 2,b0.y + b0.height / 2); await page.mouse.down();
  await page.mouse.move(b0.x + 40,b0.y + 60,{steps:4});
  const hold = async (y,ok) => { for (let i = 0; i < 60 && !await ok(); i++) { await page.mouse.move(700 + i % 2,y); await page.waitForTimeout(50); } };
  await hold(640,async () => (await top()) > 350);
  assert.ok(await top() > 350,'Kéo xuống mép dưới: tự cuộn xuống');
  await page.mouse.move(780,350); await page.waitForTimeout(150);
  assert.equal(await page.locator('.is-drop-before, .is-drop-after').count(),1,'Có đúng 1 vạch chèn'); await shot('dang-keo');
  // khe trên thanh công cụ: phần che phải cùng màu nền trang và phủ kín tới mép trên vùng cuộn
  assert.ok(await page.locator('#tn-pages > .tn-bar').evaluate(b => { const s = getComputedStyle(b).boxShadow, m = document.querySelector('.gd-app-main'), n = s.match(/-?[\d.]+px/g).map(parseFloat); return s.startsWith(getComputedStyle(document.body).backgroundColor) && b.getBoundingClientRect().top + n[1] - n[3] <= m.getBoundingClientRect().top; }),'Không hở phía trên thanh công cụ');
  await hold(70,async () => (await top()) < 20);
  assert.ok(await top() < 20,'Kéo lên mép trên: tự cuộn lên');
  const b1 = await cards.first().boundingBox(); await page.mouse.move(b1.x + 6,b1.y + 60,{steps:3}); await page.waitForTimeout(100); await page.mouse.up();
  assert.equal(await cards.first().getAttribute('data-id'),first,'Thả lên đầu');
  await page.locator('.hdr-undo-group button').first().click(); await until(names,order1,'Hoàn tác lần 2');
  await page.setViewportSize({width:1920,height:1000});
  // bấm vào chữ vẫn sửa được, không bị thành kéo
  await cards.nth(1).locator('[data-f=t]').click(); assert.equal(await page.evaluate(() => document.activeElement?.dataset.f),'t');
  const w0 = (await cards.first().boundingBox()).width;
  // zoom: đổi số trang / hàng, luôn dàn khít bề ngang
  const fits = () => page.locator('#tn-grid').evaluate(g => { const r = g.getBoundingClientRect(), n = getComputedStyle(g).gridTemplateColumns.split(' ').length, c = [...g.children].slice(0,n).map(x => x.getBoundingClientRect()); return [n,Math.abs(c[0].left - r.left) < 1 && Math.abs(c.at(-1).right - r.right) < 1.5]; });
  const [n0,ok0] = await fits(); assert.ok(ok0);
  await page.locator('[data-zoom="1"]').click(); assert.deepEqual(await fits(),[n0 - 1,true],'Phóng to: bớt 1 trang / hàng, vẫn khít');
  await page.locator('#tn-zoom').fill('-1'); assert.deepEqual(await fits(),[1,true],'Hết cỡ: 1 trang vừa bề ngang');
  await page.waitForTimeout(100); await shot('zoom-to');
  await page.locator('#tn-zoom').fill(String(-n0 * 2)); assert.deepEqual(await fits(),[n0 * 2,true],'Thu nhỏ vẫn khít');
  assert.ok(await cards.nth(2).evaluate(c => { const s = c.querySelector('.tn-stage'), i = c.querySelector('.tn-photo').getBoundingClientRect(); return Math.abs(i.width - s.clientWidth) < 1.5 && Math.abs(i.height - s.clientHeight) < 2; }),'Ảnh khít thẻ sau khi zoom');
  await page.waitForTimeout(100); await shot('zoom-50');
  await page.locator('[data-zoom="0"]').click(); assert.equal((await cards.first().boundingBox()).width,w0,'Về 100%');
  await page.locator('[data-g="inf.o"]').fill('50'); await page.locator('[data-g="inf.b"]').fill('20');
  assert.deepEqual(await cards.nth(2).locator('.tn-inf').evaluate(e => [getComputedStyle(e.querySelector('.tn-inf-l')).opacity,/0\.2\)/.test(getComputedStyle(e).backgroundImage)]),['0.5',true],'Độ đậm chữ và nền');
  await until(() => page.evaluate(() => GDHomeShell.api('/api/tool-nho').then(d => d.ghep[0].inf)),{o:50,b:20},'Lưu độ mờ');
  await main.evaluate(m => { m.scrollTop = 0; }); await page.waitForTimeout(100); await shot('truyen-thong');
  // PDF: đọc lại bằng pdf-lib, bề rộng mọi trang bằng nhau
  await page.evaluate(() => { window.__pdf = []; const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (!this.download) return click.call(this); window.__pdf.push(fetch(this.href).then(r => r.arrayBuffer()).then(b => ({name:this.download,b:[...new Uint8Array(b)]}))); }; });
  const {PDFDocument} = require('pdf-lib');
  const pdf = async label => { const n = await page.evaluate(() => window.__pdf.length); await page.locator('[data-g-act=pdf]').click(); await page.waitForFunction(k => window.__pdf.length > k,n,{timeout:90000}); const f = await page.evaluate(k => window.__pdf[k],n);
    if (shots) require('node:fs').writeFileSync(path.join(shots,'ghep-' + label + '.pdf'),Buffer.from(f.b)); return {name:f.name,sizes:(await PDFDocument.load(Buffer.from(f.b))).getPages().map(p => [p.getWidth(),p.getHeight()].map(v => Math.round(v * 10) / 10))}; };
  const old = await pdf('truyen-thong');
  assert.equal(old.name,'Bộ mẫu - PA2 - 30-12-2026.pdf');
  assert.deepEqual(old.sizes,[[600,240],[600,240],[600,337.5],[600,399.9],[600,840],[600,337.5],[600,337.5],[600,337.5],[600,240],[600,337.5],[600,337.5]],'Trang rộng đều 600pt = 2000px ở 240 ppi');
  // lưu vào dự án: như tải PDF 3D lên (mỗi trang 1 ảnh); lưu lại thì thay, bỏ trang thừa
  const saved = () => page.evaluate(() => GDHomeShell.api('/api/project-hub/project?id=p1').then(d => (d.project.hub.documents || []).filter(x => x.type === 'render').map(x => [x.sourcePdf,x.pageNumber,x.room,x.version].join('|'))));
  const store = async () => { await page.locator('[data-g-act=luu]').click(); await page.locator('.tn-projects [data-pid=p1]').click(); };
  const src = 'Bộ mẫu - PA2 - 30-12-2026.pdf', rooms = ['Cả nhà','Cả nhà',...Array(6).fill('PHÒNG KHÁCH'),'Cả nhà','PHÒNG NGỦ 1','PHÒNG NGỦ 1'];
  await store(); await page.waitForFunction(() => /Đã lưu 11 trang/.test(document.body.innerText),null,{timeout:25000});
  assert.deepEqual(await saved(),rooms.map((r,i) => [src,i + 1,r,1].join('|')),'Lưu đủ trang vào Phối cảnh 3D');
  await page.locator('[data-style=tap-chi]').click(); const sheets = await cards.count(); assert.ok(sheets < 11);
  await store(); await page.locator('.gd-ask [data-ask=ok]').click();
  await page.waitForFunction(n => new RegExp('Đã lưu ' + n + ' trang').test(document.body.innerText),sheets,{timeout:25000});
  const again = await saved(); assert.equal(again.length,sheets,'Lưu lại: thay, không để trang thừa'); assert.ok(again.every(v => v.endsWith('|2')));
  // hiện đại
  for (const style of ['tap-chi','bo-goc','moodboard','dien-anh']) {
    await page.locator('[data-style=' + style + ']').click();
    assert.equal(await page.locator('.tn-ph').count(),8,style + ': đủ 8 ảnh');
    assert.ok(await page.locator('.tn-ph').evaluateAll(l => l.every(p => { const i = p.querySelector('img'), border = parseFloat(getComputedStyle(p).borderLeftWidth) * 2; return Math.abs((p.offsetWidth - border) / (p.offsetHeight - border) - i.naturalWidth / i.naturalHeight) < .06; })),style + ': ảnh không méo');
    assert.equal(await page.locator('.tn-sh').count() > 0,style === 'moodboard','Bóng ảnh chỉ có ở Moodboard');
    await page.waitForTimeout(250); await shot(style);
    if (shots || style === 'moodboard') { const f = await pdf(style); assert.ok(f.sizes.every(([w]) => w === 600),style + ': PDF rộng đều'); assert.ok(f.sizes.length < 9,'Gom nhiều ảnh / tờ'); }
  }
  const order = () => page.locator('.tn-ph').evaluateAll(l => l.map(p => p.dataset.id));
  const a = await order();
  await page.locator('.tn-ph').nth(0).dragTo(page.locator('.tn-ph').nth(1));
  const b = await order();
  assert.deepEqual([b[0],b[1]].sort(),[a[0],a[1]].sort()); assert.notEqual(a[0],b[0],'Kéo ảnh lên ảnh khác: đổi chỗ');
  await page.locator('[data-g-act=mix]').click();
  assert.deepEqual((await order()).sort(),[...a].sort(),'Xáo trộn không mất ảnh');
  await page.locator('[data-g=per]').selectOption('2');
  assert.deepEqual(await page.locator('.tn-card-m').evaluateAll(l => l.map(c => c.querySelectorAll('.tn-ph').length).filter(Boolean)),[2,2,2,2],'2 ảnh / tờ');
  await page.locator('[data-mp=more]').first().click();
  assert.equal(await page.locator('.tn-card-m').nth(1).locator('.tn-ph').count(),3,'Thêm 1 ảnh vào tờ');
  await page.locator('[data-new-album]').click();
  assert.equal(await page.locator('[data-album]').count(),2,'Bộ ghép mới');
  assert.equal(await page.locator('[data-style=dien-anh]').getAttribute('aria-pressed'),'true','Bộ mới giữ kiểu đang dùng');
  await page.locator('[data-album]').nth(1).click();
  await page.locator('[data-style=""]').click();
  for (const width of [1280,1440,2560,3058,390]) {
    await page.setViewportSize({width,height:900}); await page.waitForTimeout(150);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),'Không tràn ngang ở ' + width);
    await shot(width);
  }
  await page.locator('[data-cat=bia]').click();
  assert.equal(await page.locator('#tn-g-panel').isVisible(),false,'Bìa 3D giữ nguyên');
  assert.equal(await cards.count(),3);
};

async function main() {
  const dir = await mkdtemp(path.join(os.tmpdir(),'gdhome-gd8-'));
  Object.assign(process.env,{ DATA_DIR:dir,GIST_TOKEN:'',GOOGLE_CLIENT_ID:'',APP_PASSWORD:'',R2_ACCOUNT_ID:'' });
  const { server,initStore,getStore } = require('../server');
  const { MaterialStore } = require('../materials');
  const {libraryKey,defaultLibrary} = require('../shared-library');
  let browser;
  try {
    await initStore();
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    const schedule = { _version:1,startMonth:'2026-11',endMonth:'2026-11',activeCalendarId:'c1',
      projectOwners:[{id:'p1',name:'Căn hộ mẫu GĐ8'}],calendars:[
        {id:'c1',ownerId:'p1',name:'Thi công',visible:true,color:'#a00'},
        {id:'c2',ownerId:'p1',name:'Giai đoạn chưa chọn',visible:true,color:'#900'}
      ],tasks:[] };
    await getStore().put('shared',schedule);
    const repository = new MaterialStore(getStore(),'shared');
    const fixture = { id:'gd8-sheet',projectId:'p1',title:'Bảng mẫu GĐ8',meta:{project:'Căn hộ mẫu GĐ8'},groups:Array.from({length:10},(_,g)=>({
      id:'g'+(g+1),name:'Nhóm '+(g+1),rows:Array.from({length:15},(_,r)=>({
        id:'g'+(g+1)+'-r'+(r+1),name:'Dòng '+(g+1)+' / '+(r+1),room:'',decision:'draft',chosen:null,render:[],
        options:[{images:[]},{images:[]},{images:[]}]
      }))
    })) };
    browser = await chromium.launch({ channel:'msedge',headless:true });
    for (const key of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(cases)) {
      const caseSchedule = structuredClone(schedule);
      if (key === '24.1') caseSchedule.mspCustomTitlePrefix = 'TIẾN ĐỘ THIẾT KẾ DỰ KIẾN -';
      if (['13.3','17.2'].includes(key)) caseSchedule.projectOwners.push({id:'gd13-other',name:'Dự án thứ hai'});
      if (key === 'sort-time') caseSchedule.tasks.push(
        {id:'st-x',calendarId:'c1',title:'X',startDate:'2026-11-08',endDate:'2026-11-08',predecessors:[]},
        {id:'st-b',calendarId:'c1',title:'B',startDate:'2026-11-10',endDate:'2026-11-11',predecessors:[{id:'st-a',type:'FS',lag:0}]},
        {id:'st-y',calendarId:'c1',title:'Y',startDate:'2026-11-05',endDate:'2026-11-05',predecessors:[]},
        {id:'st-a',calendarId:'c1',title:'A',startDate:'2026-11-02',endDate:'2026-11-03',predecessors:[]});
      if (key === 'du-an-chung') {
        caseSchedule.projectOwners.push({id:'pB',name:'Nhà phố B'});
        caseSchedule.calendars.push({id:'cB',ownerId:'pB',name:'Phần thô',visible:true,color:'#06c'});
      }
      if (key === 'multi-delete') {
        caseSchedule.projectOwners.push({id:'pB',name:'Nhà phố B'});
        caseSchedule.calendars.push({id:'cB',ownerId:'pB',name:'Phần thô',visible:true,color:'#06c'});
        caseSchedule.tasks.push(
          {id:'md-a1',calendarId:'c1',title:'Đổ trần',startDate:'2026-11-02',endDate:'2026-11-03',predecessors:[]},
          {id:'md-a2',calendarId:'c1',title:'Xây tường',startDate:'2026-11-04',endDate:'2026-11-05',predecessors:[]},
          {id:'md-a3',calendarId:'c1',title:'Trát',startDate:'2026-11-06',endDate:'2026-11-07',predecessors:[]},
          {id:'md-b1',calendarId:'cB',title:'Ép cọc',startDate:'2026-11-02',endDate:'2026-11-04',predecessors:[]});
      }
      if (key === 'mau-toi') {
        caseSchedule.projectOwners.push({id:'pB',name:'Nhà phố B'});
        caseSchedule.calendars.push({id:'cB',ownerId:'pB',name:'Phần thô',visible:true,color:'#06c'});
        const day = n => { const d = new Date(); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10); };
        caseSchedule.startMonth = caseSchedule.endMonth = day(0).slice(0,7);
        caseSchedule.projectOwners[0].profile = {address:'Căn 1, Tòa Mẫu',area:'100',designPrice:'250000',stage:'Thi công',payments:[{label:'Đợt 1',milestone:'Ký hợp đồng',amount:'5000000',paidAt:''}]};
        caseSchedule.tasks.push({id:'mt-1',calendarId:'c1',title:'3D - CĂN HỘ MẪU',startDate:day(-1),endDate:day(1),assignee:'GD-NHẬT'},{id:'mt-2',calendarId:'c1',title:'GỬI HỒ SƠ',startDate:day(-5),endDate:day(-3)},{id:'mt-3',calendarId:'cB',title:'Ép cọc',startDate:day(0),endDate:day(4),note:'Ghi chú mẫu'});
      }
      if (key === 'lich-active') {
        caseSchedule.projectOwners[0].profile = {stage:'Thi công'};
        caseSchedule.projectOwners.push({id:'la-p2',name:'Nhà đã xong',profile:{stage:'Hoàn thành'}});
        caseSchedule.calendars.push({id:'la-c2',ownerId:'la-p2',name:'Xong',visible:true,color:'#06c'});
        caseSchedule.tasks.push({id:'la-on',calendarId:'c1',title:'Việc đang làm',startDate:'2026-11-02',endDate:'2026-11-04'},
          {id:'la-done',calendarId:'la-c2',title:'Việc đã xong',startDate:'2026-11-02',endDate:'2026-11-04'});
      }
      if (key === 'lich-shift') {
        caseSchedule.calendars.push({id:'ls-2',ownerId:'p1',name:'Giai đoạn 2',visible:true,color:'#06c'},{id:'ls-3',ownerId:'p1',name:'Giai đoạn 3',visible:true,color:'#0a6'},{id:'ls-4',ownerId:'p1',name:'Giai đoạn 4',visible:true,color:'#a60'});
        caseSchedule.projectOwners[0].name = 'Dự án có tên rất dài để kiểm tra việc nút thao tác không che mất tên hiển thị';
      }
      if (key === 'todo') caseSchedule.tasks.push({id:'todo-base',calendarId:'c1',title:'Việc mẫu',startDate:'2026-11-02',endDate:'2026-11-06'});
      if (key === 'thong-ke') {
        const day = n => { const d = new Date(); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10); };
        caseSchedule.projectOwners[0].profile = {address:'Căn 1, Tòa Mẫu',area:'100',designPrice:'250000',payments:[{label:'Đợt 1',milestone:'Ký hợp đồng',amount:'5000000',paidAt:''}]};
        caseSchedule.tasks.push({id:'tk-1',calendarId:'c1',title:'3D - CĂN HỘ MẪU',startDate:day(-1),endDate:day(1),assignee:'GD-NHẬT'},
          {id:'tk-2',calendarId:'c1',title:'GỬI HỒ SƠ - CĂN HỘ MẪU',startDate:day(-5),endDate:day(-3)});
      }
      if (key === '17.2') {
        caseSchedule.calendars.push({id:'other-cal',ownerId:'gd13-other',name:'Khác',visible:true,color:'#a00'});
        caseSchedule.tasks.push({id:'gd17-task',calendarId:'c1',title:'Việc mẫu',startDate:'2026-11-02',endDate:'2026-11-03'});
      }
      await getStore().put('shared',caseSchedule);
      const library = defaultLibrary();
      if (key === '21.7') for (let i=1; i<=720; i++) {
        const file = i.toString(16).padStart(64,'0')+'.webp';
        library.items.push({id:'gd21-'+i,kind:'image',categoryId:'cat-6',name:'Gạch mẫu '+String(i).padStart(4,'0'),
          size:i%2 ? '300x300' : '600x600',brand:'Hãng mẫu',tags:['Tag '+(i%30+1)],full:file,thumb:file,createdAt:i});
      }
      await getStore().put(libraryKey('shared'),library);
      await repository.update(undefined,data => { data.sheets = [structuredClone(fixture)]; data.viewSettings = {}; return {}; });
      const page = await browser.newPage({ baseURL:'http://127.0.0.1:'+server.address().port,viewport:{width:1050,height:720},acceptDownloads:false });
      page.setDefaultTimeout(4000);
      const pageErrors = [];
      page.on('pageerror',error => pageErrors.push(error.message));
      // Không còn hộp confirm/alert/prompt của Chrome – mọi hộp phải là GDHomeShell
      page.on('dialog',dialog => {
        if (dialog.type() === 'beforeunload') return dialog.accept().catch(() => {});
        pageErrors.push('Hộp Chrome: '+dialog.message()); dialog.dismiss().catch(() => {});
      });
      try {
        await cases[key](page,{browser,fixture,schedule:caseSchedule,dir});
        assert.deepEqual(pageErrors,[],'Lỗi JavaScript trên trang');
        console.log(key+' đạt');
      }
      catch (error) {
        console.error(key+' lỗi',error);
        process.exitCode = 1;
      } finally { await page.close(); }
    }
  } finally {
    if (browser) await browser.close();
    if (server.listening) await new Promise(resolve => server.close(resolve));
    await rm(dir,{ recursive:true,force:true });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });

cases['vh-ca-can'] = async (page) => {
  // Đo cả căn: phòng kề chung tường, chia phòng, cột / thang áp tường, tường chung đi theo, tổng diện tích + cảnh báo
  const shots = process.env.GD8_SHOTS, shot = name => shots && page.screenshot({path:path.join(shots,name)});
  const ask = async v => { await page.locator('.shell-ask input, dialog[open] input').first().fill(v); await page.keyboard.press('Enter'); await page.waitForTimeout(150); };
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/ve-hien-trang',{waitUntil:'domcontentloaded'});
  await page.locator('[data-home=new]').click();
  await page.fill('#vh-new [name=name]','Căn hộ mẫu');
  await page.locator('#vh-new .btn-primary').click();
  await page.locator('.vh-tools [data-act=quick-room]').click();
  const state = () => page.evaluate(() => { const S = GDPlanPage.state, f = S.plan.floors[S.plan.active]; return JSON.parse(JSON.stringify({rooms:f.rooms, cols:f.columns, sel:S.sel})); });
  const pick = (room,i) => page.evaluate(([room,i]) => { const S = GDPlanPage.state; S.sel = {kind:'seg', room, i}; GDPlanPage.renderAll(); },[room,i]);
  let s = await state(); const a = s.rooms[0].id;
  await pick(a,1); await page.locator('[data-pop=attach]').click(); await ask('4000 x 5000');
  s = await state(); assert.equal(s.rooms.length,2);
  const x0 = Math.max(...s.rooms[0].pts.map(p => p[0]));
  assert.equal(Math.min(...s.rooms[1].pts.map(p => p[0])) - x0,140,'phòng kề cách đúng 1 bức tường');
  await pick(s.rooms[1].id,1); await page.locator('[data-pop=split]').click(); await ask('2000 x 100');
  s = await state(); assert.equal(s.rooms.length,3,'chia thành 2 phòng');
  await pick(a,0); await page.locator('#vh-pop [data-f=len]').fill('3600'); await page.keyboard.press('Enter');
  s = await state();
  assert.equal(Math.min(...s.rooms[1].pts.map(p => p[0])) - Math.max(...s.rooms[0].pts.map(p => p[0])),140,'sửa dài phòng này, tường chung đi theo');
  await page.locator('[data-tool=column]').click(); await page.locator('[data-struct=stairU]').click();
  await page.evaluate(() => GDPlanPage.fit());
  const pt = async p => page.evaluate(p => { const v = GDPlanPage.state.view, r = document.getElementById('vh-svg').getBoundingClientRect(); return [p[0]*v.k+v.x+r.left,p[1]*v.k+v.y+r.top]; },p);
  const r0 = s.rooms[0].pts, c = await pt([r0[0][0]+1050,r0[0][1]+1550]);
  await page.mouse.click(...c);
  s = await state(); assert.equal(s.cols[0].kind,'stairU');
  assert.deepEqual([s.cols[0].x - r0[0][0],s.cols[0].y - r0[0][1]],[950,1450],'thang tự áp vào góc phòng');
  await page.locator('[data-tool=column]').click(); await page.locator('[data-struct=col]').click();
  await page.mouse.click(...await pt([s.rooms[1].pts[1][0]-80,s.rooms[1].pts[1][1]+80]));
  await page.locator('[data-tool=select]').click();
  assert.match(await page.locator('#vh-total-sum').textContent(),/Cả tầng \d+,\d m² · phủ bì \d+ × \d+$/,'không cảnh báo');
  await shot('vh-ca-can.png');
};
cases['bo-tri'] = async (page,{browser}) => {
  // Bố trí layout: dự án giả + bản đo mẫu -> tạo phương án, kéo đồ vào, tự áp tường, soát vướng, hoàn tác, lưu, in A3, 5 bề rộng
  const shots = process.env.GD8_SHOTS, shot = name => shots && page.screenshot({path:path.join(shots,name)});
  const plan = require('../tests/can-ho-mau.js')(require('../ve-hien-trang-core.js'));
  let doc = {plans:[],updatedAt:0};
  await page.route('**/api/projects',r => { if (r.request().method() !== 'POST') return r.fulfill({json:{projects:[{id:'pw-bt',name:'Căn hộ mẫu'}]}}); saved.push(r.request().postDataJSON()); return r.fulfill({json:{project:{profile:saved.at(-1).profile}}}); });
  await page.route('**/api/site-plans',r => r.fulfill({json:{plans:[{id:'site-mau',name:'Đo căn hộ mẫu',projectId:'pw-bt',rooms:6,updatedAt:siteAt}]}})); let siteAt = 1, renamed = null;
  await page.route('**/api/site-plans/site-mau',r => { if (r.request().method() === 'POST') { renamed = r.request().postDataJSON(); assert.equal(renamed.baseAt,siteAt); plan.floors = renamed.data.floors; return r.fulfill({json:{id:'site-mau',updatedAt:++siteAt}}); } return r.fulfill({json:{name:'Đo căn hộ mẫu',projectId:'pw-bt',data:plan,updatedAt:siteAt}}); });
  await page.route('**/api/cabinet-plans/pw-bt',r => r.fulfill({json:{plans:[{id:'tu1',kind:'bep',name:'bếp chữ I',data:require('../tu-bep.js').sample()}],updatedAt:1}}));
  // tầng 2: 2 khu rời nhau, có phòng tường chéo
  { const C = require('../ve-hien-trang-core.js'), mk = (id,name,pts,openings) => ({...C.rectRoom(0,0,1000,1000,name),id,name,pts,openings:(openings || []).map((o,i) => ({id:id+i,hinge:'l',swing:'in',...o}))});
    plan.floors.push({...JSON.parse(JSON.stringify(plan.floors[0])),id:'t2',name:'Tầng 2',columns:[],rooms:[
      mk('xeo','Khách bếp xéo',[[0,0],[4400,0],[4400,7000],[900,7000],[-900,5400],[0,4400]],[{seg:0,at:2600,w:950,type:'door'},{seg:2,at:1200,w:1400,type:'window'}]),
      mk('roi','Phòng làm việc',[[9000,0],[12600,0],[12600,3600],[9000,3600]],[{seg:3,at:300,w:850,type:'door'}])]}); }
  const saved = [];
  await page.route('**/api/surveys/pw-bt',r => r.fulfill({json:{answers:{bep_thiet_bi:['rua_bat'],pn_phong:[{who:'vo_chong',bed:'1m6',items:['trang_diem']}]}}}));
  await page.route('**/api/layouts/pw-bt',r => { if (r.request().method() === 'POST') doc = {plans:r.request().postDataJSON().plans,updatedAt:doc.updatedAt + 1}; return r.fulfill({json:doc}); });
  await page.setViewportSize({width:1920,height:900});
  await page.goto('/bo-tri?project=pw-bt',{waitUntil:'domcontentloaded'});
  await page.locator('#bt-add').click();
  await page.locator('#bt-draw polygon').first().waitFor({state:'attached'});
  const at = p => page.evaluate(p => { const v = GDLayoutPage.state.view, r = document.getElementById('bt-svg').getBoundingClientRect(); return [p[0]*v.k+v.x+r.left,p[1]*v.k+v.y+r.top]; },p);
  const items = () => page.evaluate(() => JSON.parse(JSON.stringify(GDLayoutPage.items())));
  // kéo thả từ thư viện
  await page.locator('[data-t=giuong]').scrollIntoViewIfNeeded(); const tile = await page.locator('[data-t=giuong]').boundingBox();
  await page.mouse.move(tile.x+30,tile.y+30); await page.mouse.down(); await page.mouse.move(...await at([6000,1500]),{steps:4}); await page.mouse.move(...await at([6750,1650]),{steps:4}); await page.mouse.up();
  let l = await items();
  assert.equal(l.length,1); assert.equal(l[0].rot,90,'lưng giường tự quay vào tường'); assert.equal(l[0].x,6850);
  await shot('bt-1.png');
  // bấm rồi đặt
  const put = async (t,p) => { await page.locator(`[data-t=${t}]`).click(); await page.mouse.click(...await at(p)); };
  await put('sofaL',[1000,3500]); await put('ban4',[2900,5200]); await put('ao',[5200,350]); await put('tivi',[4000,2000]);
  l = await items(); assert.equal(l.length,5);
  // chuột phải: món -> xoay, đổi loại; chỗ trống trong phòng -> tự bố trí
  { const menu = page.locator('.gd-quick'), right = async p => { await page.mouse.click(...await at(p),{button:'right'}); await menu.waitFor(); }, rot = l.find(i => i.t === 'ban4').rot || 0;
    await right([2900,5200]); await menu.getByRole('menuitem',{name:'Nhân đôi'}).waitFor(); assert.equal(await menu.getByRole('menuitem',{name:'Xoay 90°'}).evaluate(b => b.className.includes('danger')),false); await shot('bt-menu.png'); await menu.getByRole('menuitem',{name:'Xoay 90°'}).click(); assert.equal((await items()).find(i => i.t === 'ban4').rot,(rot + 90) % 360); await page.keyboard.press('Control+z'); await page.waitForTimeout(80); await page.keyboard.press('Escape');
    await right([1800,5900]); await menu.getByRole('menuitem',{name:'Tự bố trí phòng'}).waitFor(); await shot('bt-menu-phong.png'); await page.keyboard.press('Escape'); await menu.waitFor({state:'detached'}); await page.keyboard.press('Escape'); }
  // đè lên nhau -> cảnh báo; hoàn tác -> hết
  await put('khoi',[2900,5200]);
  assert.match(await page.locator('#bt-warn-sum').textContent(),/chỗ cần xem/);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(80);
  assert.equal((await items()).length,5,'hoàn tác');
  // tủ thật của dự án
  await page.locator('[data-cab=tu1]').click(); await page.waitForFunction(() => GDLayoutPage.state.place); await page.mouse.click(...await at([2200,7450]));
  l = await items(); assert.ok(l[5].fp.length > 1,'hình chiếu lấy từ bản vẽ tủ');
  // kéo dời, đổi cỡ
  await page.locator('#bt-pop [data-f=name]').waitFor();
  await page.keyboard.press('Escape');
  const s0 = await at([5200,300]); await page.mouse.move(...s0); await page.mouse.down(); await page.mouse.move(s0[0]+20,s0[1]+3,{steps:5}); await page.mouse.up();
  await page.locator('#bt-pop [data-f=w]').fill('2000'); await page.keyboard.press('Enter');
  assert.equal((await items())[3].w,2000);
  await page.waitForTimeout(1000); assert.equal(doc.plans[0].data.floors[plan.floors[0].id].items.length,6,'tự lưu');
  await page.keyboard.press('Escape'); await page.evaluate(() => { document.activeElement.blur(); GDLayoutPage.state.sel=''; GDLayoutPage.noPrint = true; });
  await page.locator('[data-act=fit]').click();
  await page.locator('[data-act=pdf]').click(); await page.waitForFunction(() => GDLayoutPage.lastPrint);
  const html = await page.evaluate(() => GDLayoutPage.lastPrint);
  assert.match(html,/MẶT BẰNG BỐ TRÍ NỘI THẤT/); assert.match(html,/CHỦ ĐẦU TƯ/);
  // kéo cạnh đổi cỡ: cạnh kia đứng yên
  const b0 = (await items())[2], hs = await at([b0.x,b0.y]); await page.mouse.click(...hs);
  const edge = await at([b0.x+b0.w/2,b0.y]); await page.mouse.move(...edge); await page.mouse.down(); const e2 = await at([b0.x+b0.w/2+300,b0.y]); await page.mouse.move(...e2,{steps:5}); await shot('bt-keo.png'); await page.mouse.up();
  const b1 = (await items())[2]; assert.ok(Math.abs(b1.w-b0.w-300) <= 15,'kéo cỡ '+b1.w); assert.ok(Math.abs((b1.x-b1.w/2)-(b0.x-b0.w/2)) <= 1,'cạnh trái đứng yên');
  await page.keyboard.press('Control+z'); await page.keyboard.press('Escape');
  // tầng 2: hệ tủ bếp đặt vào tường, kéo đầu qua góc chéo, bật máy rửa bát
  await page.locator('[data-floor="1"]').click();
  await put('bep',[2600,6800]); let bep = (await items())[0]; assert.ok(bep.run && bep.eq.length === 3,'bếp chạy theo tường');
  const end = await page.locator('#bt-over [data-hit="end:1"]').last().boundingBox(), to = await at([-200,6000]);
  await page.mouse.move(end.x+end.width/2,end.y+end.height/2); await page.mouse.down(); await page.mouse.move(...to,{steps:8}); await page.mouse.up();
  const b2 = (await items())[0]; assert.ok(b2.run.len > bep.run.len+500,'qua góc sang bức chéo '+b2.run.len);
  await page.locator('#bt-pop [data-eq=rua]').check(); assert.equal((await items())[0].eq.length,4);
  await page.locator('#bt-pop [data-do=eq]').click(); await shot('bt-bep.png');
  const eq = await page.locator('#bt-draw [data-hit$=":bep"]').first().boundingBox(), ea = (await items())[0].eq.find(q => q.k === 'bep').at;
  await page.mouse.move(eq.x+eq.width/2,eq.y+eq.height/2); await page.mouse.down(); await page.mouse.move(eq.x+eq.width/2+40,eq.y+eq.height/2+20,{steps:4}); await page.mouse.up();
  assert.notEqual((await items())[0].eq.find(q => q.k === 'bep').at,ea,'kéo bếp dọc hệ tủ');
  await page.keyboard.press('Escape');
  // tủ áo ôm tường chéo
  await put('ao',[-300,4900]); await page.locator('#bt-pop [data-f=mode]').selectOption('hug'); assert.equal((await items())[1].hug,true); await page.keyboard.press('Delete');
  // tự bố trí: phòng, rồi cả tầng (có hỏi vì đang có đồ tự kê tay)
  await page.mouse.click(...await at([10800,1800])); await page.locator('#bt-pop [data-room=kind]').waitFor(); assert.equal(await page.locator('#bt-pop [data-room=kind]').inputValue(),'lam');
  await page.locator('#bt-pop [data-do=auto]').click(); await page.waitForFunction(() => GDLayoutPage.items().some(i => i.t === 'lam'));
  await page.locator('[data-act=auto]').click(); await page.locator('dialog[open]').getByRole('button',{name:'Thay'}).click(); await page.waitForFunction(() => GDLayoutPage.items().some(i => i.t === 'dhn'));
  await page.locator('[data-show=dim]').check(); await page.keyboard.press('Escape'); await page.locator('[data-act=fit]').click(); await shot('bt-auto.png');
  assert.ok((await items()).find(i => i.t === 'bep').eq.some(q => q.k === 'rua'),'theo phiếu khảo sát');
  // tờ in: vùng, tỉ lệ, khung tên chung hồ sơ dự án
  await page.locator('[data-mode=sheet]').click(); await page.locator('#bt-page svg').waitFor();
  assert.equal(await page.locator('[data-zc]').count(),2,'nhận 2 khu rời ở tầng 2'); await shot('bt-to.png');
  await page.locator('[data-act=info]').click(); await page.locator('#bt-info [name=customer]').fill('Chủ nhà mẫu'); await page.locator('#bt-info [name=buildingType]').fill('Chung cư'); await page.locator('#bt-info button[value=ok]').click();
  await page.waitForFunction(() => /CĂN HỘ CHUNG CƯ/.test(document.getElementById('bt-page').textContent)); assert.equal(saved[0].profile.customer,'Chủ nhà mẫu');
  await page.locator('[data-zf=t2]').first().uncheck(); await page.locator('[data-zf=t2][data-zc="0"]').check(); await page.locator('[data-shadd]').click(); await page.locator('[data-zf=t2][data-zc="1"]').check();
  await page.locator('[data-sh=dir]').selectOption('doc'); await page.locator('[data-sh=scale]').selectOption('25'); await shot('bt-to2.png');
  const lay = await page.evaluate(() => GDLayoutPage.pages().lay.map(r => [r.dir,r.scale,r.zones.length])); assert.deepEqual(lay.at(-1),['doc',25,1]);
  await page.locator('[data-act=pdf]').click(); await page.waitForFunction(() => /section class="doc"/.test(GDLayoutPage.lastPrint));
  if (shots) { const p2 = await browser.newPage(); await p2.setContent(await page.evaluate(() => GDLayoutPage.lastPrint)); await p2.pdf({path:path.join(shots,'bt.pdf'),preferCSSPageSize:true,printBackground:true}); await p2.close(); }
  for (const w of [1280,2560,375]) { await page.setViewportSize({width:w,height:800}); await page.waitForTimeout(100); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),'tờ in tràn ngang ở '+w); await shot('bt-to-'+w+'.png'); }
  await page.locator('[data-mode=plan]').click(); await page.locator('[data-floor="0"]').click();
  if (shots) { const p2 = await browser.newPage(); await p2.setViewportSize({width:1588,height:1123}); await p2.setContent(html); await p2.screenshot({path:path.join(shots,'bt-a3.png')}); await p2.close(); }
  // đổi loại tại chỗ, tivi tự chọn cỡ, chọn nhiều rồi gióng trục, đổi tên phòng, bản đo đổi thì đồ đi theo, copy ảnh tờ in
  await page.setViewportSize({width:1920,height:900}); await page.locator('[data-act=fit]').click();
  const get = async t => (await items()).find(i => i.t === t), tap = async (i,mod) => { if (mod) await page.keyboard.down('Control'); await page.mouse.click(...await at([i.x,i.y])); if (mod) await page.keyboard.up('Control'); };
  const s1 = await get('sofaL'); await tap(s1); await page.locator('#bt-pop [data-f=type]').selectOption('sofa3'); const s2 = await get('sofa3'); assert.equal(s2.id,s1.id,'đổi loại giữ nguyên món');
  await page.keyboard.press('Escape'); const tv = await get('tivi'); await tap(tv); await page.locator('#bt-pop [data-f=inch]').selectOption('75'); assert.equal((await get('tivi')).inch,75);
  await tap(s2,true); assert.match(await page.locator('#bt-pop h3').textContent(),/2 món/); await shot('bt-nhieu.png');
  await page.locator('#bt-pop [data-do="align:ngang"]').click(); assert.ok(Math.abs((await get('tivi')).y-(await get('sofa3')).y) < 1,'thẳng hàng ngang');
  await page.keyboard.press('Control+z'); await page.keyboard.press('Escape');
  const ng = plan.floors[0].rooms.find(r => /ngủ/i.test(r.name)), mid = await page.evaluate(id => { const S = GDLayoutPage.state, r = S.site.floors[0].rooms.find(r => r.id === id); return GDLayoutCore.labelSpot ? GDLayoutCore.labelSpot(r,GDLayoutPage.items()) : GDPlanCore.centroid(r); },ng.id);
  await page.mouse.click(...await at(mid)); await page.locator('#bt-pop [data-room=name]').fill('Phòng con'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => /PHÒNG CON/.test(document.getElementById('bt-draw').textContent)); assert.ok(renamed.data.floors[0].rooms.some(r => r.name === 'Phòng con')); assert.match(await page.locator('#bt-draw').textContent(),/\d,\d m²/);
  await page.waitForTimeout(3100); const gi = await get('giuong'); for (const r of plan.floors[0].rooms) r.pts = r.pts.map(([x,y]) => [x+500,y]); siteAt++;
  await page.evaluate(() => dispatchEvent(new Event('focus'))); await page.waitForFunction(x => Math.abs(GDLayoutPage.items().find(i => i.t === 'giuong').x-x-500) < 1,gi.x);
  await page.evaluate(() => { navigator.clipboard.write = async l => { window.__png = (await l[0].getType('image/png')).size; }; }); await page.locator('[data-mode=sheet]').click(); await page.locator('#bt-page svg').waitFor(); assert.match(await page.locator('#bt-page').textContent(),/A3 · \d\d\/\d\d\/\d{4}/);
  await page.locator('[data-act=copy]').click(); await page.waitForFunction(() => window.__png > 50000); await shot('bt-to-moi.png'); await page.locator('[data-mode=plan]').click(); await page.keyboard.press('Escape');
  for (const w of [1280,1440,1920,2560,375]) {
    await page.setViewportSize({width:w,height:w === 2560 ? 1080 : 800}); await page.waitForTimeout(120);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),'tràn ngang ở '+w);
    await shot('bt-'+w+'.png');
  }
  await page.reload({waitUntil:'domcontentloaded'}); await page.waitForFunction(() => window.GDLayoutPage?.items().length === 6);
};
cases['vh-crop'] = async (page) => {
  // Cắt phối cảnh: ảnh có tứ giác đỏ méo -> kéo 4 góc vào tứ giác -> nhập 3000×2000 -> ảnh đỏ kín nằm cạnh hình đang vẽ, đúng mm
  const shots = process.env.GD8_SHOTS, shot = (p,name) => shots && p.screenshot({path:path.join(shots,name)});
  const quad = [[100,80],[700,120],[650,520],[150,480]];
  for (const vp of [{width:1280,height:800},{width:390,height:844}]) {
    await page.setViewportSize(vp);
    await page.goto('/ve-hien-trang',{waitUntil:'domcontentloaded'});
    await page.locator('[data-home=sample]').click();
    await page.locator('#vh-draw [data-hit^="seg:"]').first().waitFor({state:'attached'});
    await page.evaluate(async q => {
      const c = document.createElement('canvas'); c.width = 800; c.height = 600;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0,0,800,600); x.fillStyle = '#f00';
      x.beginPath(); q.forEach((p,i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.fill();
      const blob = await new Promise(ok => c.toBlob(ok,'image/png'));
      const r = await GDHomeImages.uploadAsset(blob, GDHomeShell.authHeaders), name = typeof r === 'string' ? r : r.name;
      const S = GDPlanPage.state, f = S.plan.floors[S.plan.active];
      (f.photos ||= []).push({id:'pcrop', x:0, y:0, name, note:'Tường bếp'});
      GDPlanPage.renderAll();
    }, quad);
    const before = await page.evaluate(() => { const S = GDPlanPage.state, f = S.plan.floors[S.plan.active], xs = f.rooms.flatMap(r => r.pts.map(p => p[0])); return {floors:S.plan.floors.length, x1:Math.max(...xs)}; });
    await page.locator('#vh-draw [data-hit="ph:pcrop"]').first().click({force:true});
    await page.locator('#vh-photo-crop').click();
    await page.locator('#vh-crop-dlg[open]').waitFor();
    const cv = page.locator('#vh-crop-canvas');
    await page.waitForFunction(() => document.getElementById('vh-crop-canvas').width === 800);
    const box = await cv.boundingBox(), at = ([x,y]) => [box.x + x * box.width / 800, box.y + y * box.height / 600];
    const start = [[120,90],[680,90],[680,510],[120,510]];
    for (let i = 0; i < 4; i++) {
      await page.mouse.move(...at(start[i])); await page.mouse.down();
      await page.mouse.move(...at(quad[i]),{steps:4}); await page.mouse.up();
    }
    await shot(page,'vh-crop-' + vp.width + '.png');
    await page.fill('#vh-crop-w','3000'); await page.fill('#vh-crop-h','2000');
    await page.locator('#vh-crop-ok').click();
    await page.waitForFunction(() => { const S = GDPlanPage.state; return S.plan.floors[S.plan.active].pimgs?.length; }, null, {timeout:15000});
    const r = await page.evaluate(async () => {
      const S = GDPlanPage.state, im = S.plan.floors[S.plan.active].pimgs[0];
      const res = await fetch('/api/materials/assets/' + encodeURIComponent(im.name), {headers: GDHomeShell.authHeaders()});
      const bm = await createImageBitmap(await res.blob()), c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height;
      const x = c.getContext('2d'); x.drawImage(bm,0,0);
      const px = (u,v) => [...x.getImageData(Math.floor(u * bm.width), Math.floor(v * bm.height), 1, 1).data];
      return {im, sel:S.sel, n:S.plan.floors.length, samples:[px(.04,.04), px(.96,.04), px(.96,.96), px(.04,.96), px(.5,.5)]};
    });
    assert.equal(r.n, before.floors, 'Không tạo trang mới: ảnh nằm trong bản vẽ đang vẽ');
    assert.ok(r.im.w === 3000 && r.im.h === 2000, 'Đúng 3000×2000 mm');
    assert.ok(r.im.x > before.x1, 'Đặt bên phải các hình đang vẽ');
    assert.deepEqual(r.sel, {kind:'pi', id:r.im.id}, 'Chọn sẵn ảnh vừa đưa vào');
    for (const [R,G,B] of r.samples) assert.ok(R > 200 && G < 60 && B < 60, 'Ảnh nắn kín tứ giác đỏ, góc không lẫn nền trắng: ' + JSON.stringify(r.samples));
    await page.locator('#vh-draw image[data-hit^="pi:"]').waitFor({state:'attached'});
    // kéo ảnh sang chỗ khác rồi xoá bằng bảng thuộc tính
    const ib = await page.locator('#vh-draw image[data-hit^="pi:"]').boundingBox();
    await page.mouse.move(ib.x + ib.width / 2, ib.y + ib.height / 2); await page.mouse.down();
    await page.mouse.move(ib.x + ib.width / 2 + 40, ib.y + ib.height / 2 + 30, {steps:5}); await page.mouse.up();
    const moved = await page.evaluate(() => { const S = GDPlanPage.state; return S.plan.floors[S.plan.active].pimgs[0].x; });
    assert.ok(moved > r.im.x, 'Kéo được ảnh');
    await shot(page,'vh-crop-done-' + vp.width + '.png');
    await page.locator('#vh-pop [data-pop=del]').click();
    assert.equal(await page.evaluate(() => { const S = GDPlanPage.state; return S.plan.floors[S.plan.active].pimgs.length; }), 0, 'Xoá được ảnh');
  }
};

cases['vh-giong'] = async (page) => {
  // Vẽ tường: cạnh thứ 3 của hình chữ nhật, đưa chuột lệch 8px so với gióng điểm 1 -> bắt đúng x của điểm 1, có đường gióng
  const shots = process.env.GD8_SHOTS;
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/ve-hien-trang',{waitUntil:'domcontentloaded'});
  await page.locator('[data-home=sample]').click();
  await page.locator('#vh-draw [data-hit^="seg:"]').first().waitFor({state:'attached'});
  await page.evaluate(() => { GDPlanPage.state.view = {x:-800, y:150, k:0.05}; GDPlanPage.renderAll(); });
  await page.locator('[data-tool=draw]').click();
  const at = (wx, wy) => page.evaluate(([wx, wy]) => { const r = document.getElementById('vh-svg').getBoundingClientRect(), v = GDPlanPage.state.view; return [r.left + v.x + wx * v.k, r.top + v.y + wy * v.k]; }, [wx, wy]);
  for (const p of [[20000,0],[24000,0],[24000,3000]]) { const [x,y] = await at(...p); await page.mouse.move(x,y); await page.mouse.click(x,y); }
  const [x,y] = await at(20000,3000);
  await page.mouse.move(x - 40, y, {steps:3}); await page.mouse.move(x + 8, y + 2, {steps:3});
  const d = await page.evaluate(() => ({cursor:GDPlanPage.state.draft.cursor, guides:GDPlanPage.state.draft.guides}));
  assert.deepEqual(d.cursor, [20000,3000], 'Gióng theo điểm 1: ' + JSON.stringify(d));
  assert.deepEqual(d.guides, [[20000,0]], 'Hiện đường gióng từ điểm 1');
  assert.ok(await page.locator('#vh-over line[stroke="#16a34a"]').count() >= 1, 'Vẽ đường gióng');
  if (shots) await page.screenshot({path:path.join(shots,'vh-giong.png')});
  await page.mouse.click(x + 8, y + 2);
  const pts = await page.evaluate(() => GDPlanPage.state.draft.pts);
  assert.deepEqual(pts.at(-1), [20000,3000], 'Pick điểm 4 đúng gióng');
};

cases['dien-thoai'] = async page => {
  // Điện thoại 390px: thanh bên 4 trang này là ngăn kéo (mở trang thì đóng, ☰ mở, bấm ra ngoài đóng), không tràn ngang, nút thanh đầu không đè nhau; về máy tính thì thanh bên hiện lại
  for (const url of ['/', '/du-an', '/giao-viec', '/so-sanh']) {
    await page.setViewportSize({width: 390, height: 844});
    await page.goto(url, {waitUntil: 'domcontentloaded'});
    await page.locator('.shell-account button, .shell-account summary').first().waitFor();
    const side = page.locator('.app-sidebar, .shell-sidebar').first();
    await side.waitFor({state: 'hidden'});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), url + ': không tràn ngang');
    const hit = await page.evaluate(() => {
      const list = [...document.querySelectorAll('.app-header :is(button, a, summary, select)')].filter(e => e.checkVisibility() && !e.closest('.hdr-dropdown-menu, nav')).map(e => [e, e.getBoundingClientRect()]);
      for (const [a, r] of list) for (const [b, q] of list) if (a !== b && !a.contains(b) && !b.contains(a) &&
        Math.min(r.right, q.right) - Math.max(r.left, q.left) > 2 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 2) return (a.id || a.textContent.trim()) + ' đè ' + (b.id || b.textContent.trim());
      return '';
    });
    assert.equal(hit, '', url + ': nút trên thanh đầu đè nhau');
    await page.locator('#btn-toggle-sidebar').click();
    await side.waitFor({state: 'visible'});
    await page.mouse.click(375, 600);
    await side.waitFor({state: 'hidden'});
    await page.setViewportSize({width: 1440, height: 900});
    await side.waitFor({state: 'visible'});
  }
};

cases['ca-nhan'] = async (page, context) => {
  // Mục KTD (cá nhân): không đăng nhập / nick khác thấy trang rỗng, không có mục trên menu; nick chủ dùng đủ Sổ nhắc, không tràn ngang, tab không đè nút Việc cần làm
  await page.goto('/ca-nhan', {waitUntil: 'domcontentloaded'});
  await page.getByText('Không có trang này').waitFor();
  await page.goto('/tools', {waitUntil: 'networkidle'});
  assert.equal(await page.locator('a[href="/ktd"],a[href="/ca-nhan"]').count(), 0, 'người khác không thấy mục KTD');
  process.env.PRIVATE_EMAILS = 'gd20-fixture@example.test';
  const {child, baseURL} = await googleCatalogueFixture(context);
  delete process.env.PRIVATE_EMAILS;
  let own;
  try {
    own = await context.browser.newPage({baseURL, viewport: {width: 390, height: 844}});
    own.setDefaultTimeout(8000);
    await own.clock.setFixedTime(new Date(new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'}) + 'T12:30:00+07:00'));   // giờ trưa: không trùng lời nhắc gợi ý nào
    const errors = []; own.on('pageerror', e => errors.push(e.message));
    await own.route('https://accounts.google.com/**', route => route.abort());
    await own.goto('/ca-nhan', {waitUntil: 'domcontentloaded'});
    await own.getByText('Mục này cần đăng nhập').waitFor();
    const {token, user} = await (await own.request.post('/api/auth/google', {data: {credential: 'gd20-test-credential'}})).json();
    await own.addInitScript(({token, user}) => localStorage.setItem('gdhome_session', JSON.stringify({token, user})), {token, user});
    await own.goto('/tools', {waitUntil: 'domcontentloaded'});
    await own.locator('#home-private a[href="/ktd"]', {hasText: 'KTD'}).click();
    // trang KTD: các danh mục, thanh bên chung (điện thoại là dòng tab) đổi qua lại được
    await own.locator('.kt-tile').first().waitFor();
    assert.deepEqual(await own.locator('.kt-tile b').allTextContents(), ['Lịch cá nhân', 'Hành trình nuôi con', 'Sổ nhắc mẹ bầu', 'Cây gia phả']);
    const [saved1] = await Promise.all([own.waitForEvent('download'), own.getByRole('button', {name: 'Tải bản sao về máy'}).click()]);
    assert.match(saved1.suggestedFilename(), /^KTD-sao-luu-\d{4}-\d{2}-\d{2}\.json$/);
    assert.deepEqual(Object.keys(JSON.parse(await require('node:fs/promises').readFile(await saved1.path(), 'utf8')).data), ['lich', 'nuoi-con', 'me-bau', 'gia-pha'], 'bản sao có đủ danh mục');
    // danh sách bản sao B2 (giả lập): chọn bản rồi tải về hoặc khôi phục (hỏi lại trước)
    const posts = []; await own.route('**/api/ca-nhan', async route => { const r = await route.fetch(); await route.fulfill({json: {...await r.json(), copies: [{date: '2027-01-02', size: 9}, {date: '2027-01-01', size: 9}]}}); });
    await own.route('**/api/ca-nhan/sao-luu/*', route => { posts.push(route.request().method()); return route.fulfill({json: route.request().method() === 'POST' ? {copies: [{date: '2027-01-02T153000'}, {date: '2027-01-02'}, {date: '2027-01-01'}]} : {format: 'ktd-backup/v1', data: {}}}); });
    await own.reload({waitUntil: 'domcontentloaded'}); await own.getByText('bản gần nhất 02/01/2027').click();
    await own.getByLabel('Chọn bản sao').selectOption('2027-01-01');
    const [old1] = await Promise.all([own.waitForEvent('download'), own.getByRole('button', {name: 'Tải về máy', exact: true}).click()]); assert.equal(old1.suggestedFilename(), 'KTD-sao-luu-2027-01-01.json');
    const ask = own.locator('dialog.gd-ask'), back = own.getByRole('button', {name: 'Khôi phục bản này'});
    await back.click(); await ask.getByText('Khôi phục về bản 01/01/2027?').waitFor(); if (process.env.KT_SHOT) await own.screenshot({path: process.env.KT_SHOT + '/kp-hoi.png'});
    await own.keyboard.press('Escape'); await ask.waitFor({state: 'hidden'}); assert.deepEqual(posts, ['GET'], 'chưa đồng ý thì không khôi phục'); if (process.env.KT_SHOT) await own.screenshot({path: process.env.KT_SHOT + '/kp.png'});
    await back.click(); await ask.getByRole('button', {name: 'Khôi phục', exact: true}).click(); await own.getByText('bản gần nhất 02/01/2027 15:30').waitFor(); assert.deepEqual(posts, ['GET', 'POST']);
    assert.match(await own.locator('.kt-copies option').first().textContent(), /15:30, trước khi khôi phục/);
    await own.locator('.kt-tile', {hasText: 'Cây gia phả'}).click();
    await own.getByText('Chưa có ai trong gia phả').waitFor();
    await own.locator('#private-side a', {hasText: 'Hành trình nuôi con'}).click();
    await own.locator('#private-side a', {hasText: 'Sổ nhắc mẹ bầu'}).click();
    await own.getByText('Chưa có ngày dự sinh').waitFor();
    const saved = () => own.locator('#save-status[data-save-state=saved]').waitFor();
    // cài đặt: ngày sai báo ngay tại ô, kỳ kinh cuối tự cộng 280 ngày
    await own.locator('#private-side a[href="#cai-dat"]').click();
    await own.getByLabel('Tên mẹ').fill('Mẫu');
    await own.getByLabel('Ngày dự sinh', {exact: true}).fill('2099-01-01');
    await own.getByRole('button', {name: 'Lưu', exact: true}).click();
    await own.getByText('còn hơn 40 tuần').waitFor();
    const start = await own.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 30 * 7 - 2); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
    await own.getByLabel('Hoặc ngày đầu kỳ kinh cuối').fill(start);
    await own.getByRole('button', {name: 'Lưu', exact: true}).click();
    await own.getByText('Tuần 30').first().waitFor();
    await own.getByRole('heading', {name: 'Sổ nhắc của mẹ Mẫu'}).waitFor();
    // lời nhắc: gợi ý, thêm tay, đánh dấu xong còn sau khi tải lại
    await own.locator('#private-side a[href="#nhac"]').click();
    await own.locator('[data-suggest]').first().click(); await saved();
    await own.locator('[data-suggest]', {hasText: 'Đếm cử động thai'}).click(); await saved();
    const now = await own.evaluate(() => new Date().toTimeString().slice(0, 5));
    await own.getByLabel('Việc cần nhắc').fill('Việc <b>thử</b>');
    await own.locator('#mb-f-rem [name=time]').fill(now);
    await own.getByRole('button', {name: 'Thêm lời nhắc'}).click();
    await own.locator('#mb-banner').getByText('Việc <b>thử</b>').waitFor();
    assert.equal(await own.locator('#mb-rems .mb-line').count(), 3);
    assert.match(await own.locator('#mb-rems a').first().getAttribute('href'), /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE.*FREQ%3DDAILY%3BUNTIL/);
    await own.getByRole('button', {name: 'Đã xong'}).click(); await own.locator('#mb-banner').waitFor({state: 'hidden'}); await saved();
    await own.reload({waitUntil: 'domcontentloaded'});
    await own.locator('#private-side a[href="#hom-nay"]').click();
    assert.equal(await own.locator('#mb-today input:checked').count(), 1, 'đã xong lưu trên server');
    // lịch khám: chép mốc vào form, lưu, hiện ở Hôm nay; xoá có hỏi lại
    await own.locator('#private-side a[href="#lich-kham"]').click();
    await own.locator('#mb-miles li.is-now [data-mile]').first().click();
    await own.locator('#mb-f-appt [name=place]').fill('Bệnh viện Mẫu');
    await own.getByRole('button', {name: 'Lưu lịch hẹn'}).click(); await saved();
    assert.equal(await own.locator('#mb-f-appt [name=title]').inputValue(), '');
    await own.locator('#private-side a[href="#hom-nay"]').click();
    await own.locator('#mb-next').getByText('Bệnh viện Mẫu').waitFor();
    await own.goBack(); await own.locator('#mb-appts [data-del]').click();
    await own.locator('dialog.gd-ask').getByRole('button', {name: 'Xoá'}).click(); await saved();
    await own.locator('#mb-appts').getByText('Chưa có lịch hẹn nào').waitFor();
    await own.locator('#private-side a[href="#tranh"]').click();
    await own.locator('#mb-f-note [name=t]').fill('Đồ mặn'); await own.locator('#mb-f-note button').click();
    await own.locator('#mb-avoid').getByText('Đồ mặn').waitFor(); await saved();
    // server hỏng: báo lỗi, trả dấu tích về như cũ
    await own.locator('#private-side a[href="#hom-nay"]').click();
    await own.route('**/me-bau/data', route => route.fulfill({status: 500, json: {message: 'thử hỏng'}}));
    await own.locator('#mb-today input:not(:checked)').first().check({force: true}).catch(() => {});
    await own.locator('#save-status[data-save-state=error]').waitFor();
    assert.equal(await own.locator('#mb-today input:checked').count(), 1, 'lưu hỏng thì không để dấu tích giả');
    await own.unroute('**/me-bau/data');
    for (const width of [360, 390, 768, 1280, 1440, 1920, 2560]) {
      await own.setViewportSize({width, height: width < 800 ? 844 : 900});
      for (const tab of ['hom-nay', 'lich-kham', 'nhac', 'tranh', 'cai-dat']) {
        await own.locator('#private-side a[href="#' + tab + '"]').click(); await own.locator('[data-view=' + tab + ']').waitFor();
        assert.ok(await own.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tab + ' ' + width + ': không tràn ngang');
        const small = await own.evaluate(() => [...document.querySelectorAll('.mb :is(a,button,label.mb-task,input:not([type=checkbox]),select)')].filter(e => e.checkVisibility() && e.getBoundingClientRect().height < (innerWidth > 860 ? 27.5 : 43.5)).map(e => e.outerHTML.slice(0, 90)));
        assert.deepEqual(small, [], tab + ' ' + width + ': nút đủ cao');
      }
      // cuộn hết trang thì nút Việc cần làm không che nút nào của trang
      await own.locator('#private-side a[href="#nhac"]').click(); await own.locator('[data-view=nhac]').waitFor();
      await own.evaluate(() => { scrollTo(0, 1e6); document.querySelector('main.kt').scrollTo(0, 1e6); });
      assert.equal(await own.evaluate(() => { const t = document.querySelector('.gd-todo-toggle')?.getBoundingClientRect(); return !!t && [...document.querySelectorAll('.mb :is(a,button,input)')].some(e => { const r = e.getBoundingClientRect(); return e.checkVisibility() && r.right > t.left && r.left < t.right && r.bottom > t.top && r.top < t.bottom; }); }), false, width + ': nút Việc cần làm che nút');
    }
    assert.deepEqual(errors, []);
  } finally {
    await own?.close();
    if (child.exitCode === null && child.signalCode === null) { const exited = new Promise(resolve => child.once('exit', resolve)); child.kill(); await exited; }
  }
};

cases['menu-phai'] = async page => {
  // Chuột phải ở các trang dùng chung 1 menu: mở đúng hàng, bấm có tác dụng, Esc tắt, nằm trọn màn hình; đang gõ trong ô thì để menu trình duyệt
  const menu = page.locator('.gd-quick'), item = name => menu.getByRole('menuitem',{name}), shot = name => process.env.GD8_SHOTS && page.screenshot({path:path.join(process.env.GD8_SHOTS,name)});
  const open = async (target,has,opts = {}) => { await target.click({button:'right',...opts}); await menu.waitFor(); for (const h of has) await item(h).first().waitFor(); assert.ok(await menu.evaluate(m => { const r = m.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }),'menu nằm trọn màn hình'); };
  const shut = async () => { await page.keyboard.press('Escape'); await menu.waitFor({state:'detached'}); };
  await page.setViewportSize({width:1440,height:900});
  // Lịch: tiêu đề dự án, giai đoạn, việc, ngày
  await page.goto('/',{waitUntil:'domcontentloaded'}); const ctx = page.locator('#custom-context-menu'), old = async (target,has) => { await target.click({button:'right'}); await ctx.waitFor(); await ctx.getByText(has).first().waitFor(); };
  await page.locator('.project-owner-header').first().waitFor();
  await old(page.locator('.project-owner-header').first(),'Chỉ hiện dự án này'); await shot('mp-lich-duan.png'); await ctx.getByText('Chỉ hiện dự án này').click();
  assert.equal(await page.evaluate(() => { const on = AppState.calendars.filter(c => c.visible !== false); return on.length > 0 && on.every(c => c.ownerId === on[0].ownerId); }),true,'chỉ hiện 1 dự án');
  await old(page.locator('.calendar-list-item').first(),'Chỉ hiện giai đoạn này'); await ctx.getByText('Hiện tất cả').click(); assert.equal(await page.evaluate(() => AppState.calendars.every(c => c.visible)),true);
  { const id = 'mp-viec', title = 'Việc mẫu chuột phải'; await page.evaluate(([id,title]) => { const day = [...document.querySelectorAll('.calendar-day-cell[data-date],[data-date]')].map(x => x.dataset.date).filter(d => new Date(d + 'T00:00').getDay() === 3)[1]; AppState.tasks.push({id,title,calendarId:AppState.calendars[0].id,startDate:day,endDate:day,predecessors:[]}); syncAllFromMSProject(); },[id,title]);
    const get = () => page.evaluate(id => { const t = AppState.tasks.find(t => t.id === id); return {start:t.startDate,n:countWorkingDays(t.startDate,t.endDate,t.skipSundays !== false),p:t.progress || 0}; },id), was = await get(), seg = page.locator('.task-bar-segment',{hasText:title}).first();
    await old(seg,'Dời muộn 1 ngày'); await shot('mp-lich-viec.png'); await ctx.getByText('Dời muộn 1 ngày').click(); const late = await get(); assert.ok(late.start > was.start); assert.equal(late.n,was.n,'giữ đủ ngày làm việc');
    await old(seg,'Đánh dấu xong 100%'); await ctx.getByText('Đánh dấu xong 100%').click(); assert.equal((await get()).p,100); }
  // Thống kê: ô nhập chưa gõ thì ra menu dự án; đang gõ thì thôi
  await page.goto('/thong-ke',{waitUntil:'domcontentloaded'}); const row = page.locator('tr[data-row=p1]'), name = row.locator('[data-f=project]'); await row.waitFor();
  await open(name,['Hồ sơ dự án','Chốt mã vật liệu','Chuyển sang Tạm dừng','Copy tên dự án']); await shot('mp-thong-ke.png'); assert.match(await item('Hồ sơ dự án').getAttribute('href'),/^\/du-an\?project=p1$/); await shut();
  await name.click(); await name.click({button:'right'}); await page.waitForTimeout(150); assert.equal(await menu.count(),0,'đang gõ: menu trình duyệt'); await page.keyboard.press('Escape');
  { const th = page.locator('thead th[data-sort=address]').first(); if (await th.count()) { await open(th,['Sắp xếp giảm dần','Đổi tên cột','Ẩn cột này']); await item('Ẩn cột này').click(); await th.waitFor({state:'detached'}); } }
  // Nhân viên
  await page.goto('/nhan-su',{waitUntil:'domcontentloaded'}); await page.locator('[data-act=add]').click(); const man = page.locator('#ns-wrap tr[data-id]').last();
  await man.locator('[data-f=name]').fill('Người mẫu'); await man.locator('[data-f=phone]').fill('0900 000 000'); await page.keyboard.press('Tab');
  await open(man.locator('[data-f=name]'),['Gọi 0900 000 000','Mở Zalo',/^Xoá/]); await shot('mp-nhan-su.png'); await item('Đổi bộ phận').click(); await page.locator('.tk-pop').waitFor(); await page.keyboard.press('Escape');
  // Việc cần làm, ở mọi trang
  await page.locator('#gd-todo-toggle').click(); const todo = page.locator('#gd-todo-panel'); await todo.locator('.gd-todo-add textarea, .gd-todo-add input').first().fill('Việc mẫu'); await page.keyboard.press('Enter'); const li = todo.locator('li[data-id]:not([data-id^=tmp_])',{hasText:'Việc mẫu'}); await li.waitFor();
  await open(li,['Đánh dấu xong','Sửa nội dung','Hẹn ngày mai']); await shot('mp-todo.png'); await item('Hẹn ngày mai').click(); await li.locator('.gd-todo-due').waitFor(); await open(li,['Bỏ ngày hẹn']); await item('Đánh dấu xong').click(); await todo.locator('li:not(.done)',{hasText:'Việc mẫu'}).waitFor({state:'detached'}); await todo.locator('.gd-todo-ms [data-act=close]').click();
  // Giao việc
  await page.goto('/giao-viec',{waitUntil:'domcontentloaded'}); await page.locator('#btn-add-contractor').click(); await page.locator('#contractor-name').fill('Đội mẫu'); await page.locator('#contractor-phone').fill('0911111111'); await page.locator('#form-contractor [type=submit]').click(); await page.locator('[data-tab=contractors]').click();
  const card = page.locator('.contractor-card',{hasText:'Đội mẫu'}); await open(card,['Giao việc','Sửa','Gọi Đội mẫu']); await shot('mp-giao-viec.png'); await item('Sửa').click(); await page.locator('#dialog-contractor[open]').waitFor(); await page.keyboard.press('Escape');
  // Chốt mã
  await page.goto('/chot-ma',{waitUntil:'domcontentloaded'}); await page.locator('[data-action=new]').click(); const line = page.locator('.material-paper tr[data-row]').first(); await line.waitFor(); const rows = await page.locator('.material-paper tr[data-row]').count();
  await open(line.locator('td').first(),['Thêm phương án','Nhân bản dòng','Bỏ dòng','Chọn dòng']); await shot('mp-chot-ma.png'); await item('Nhân bản dòng').click(); assert.equal(await page.locator('.material-paper tr[data-row]').count(),rows + 1);
  await open(page.locator('.material-paper tr.group').first(),['Gập nhóm','Bỏ nhóm'],{position:{x:6,y:6}}); await shut();
  await open(page.locator('li[data-catalog]').first(),['Chỉ hiện nhóm này']); await item('Chỉ hiện nhóm này').click(); assert.equal(await page.locator('[data-group-toggle]:checked').count(),1); await open(page.locator('li[data-catalog]').first(),['Hiện tất cả các nhóm']); await item('Hiện tất cả các nhóm').click(); assert.equal(await page.locator('[data-group-toggle]:not(:checked)').count(),0);
  await page.locator('.material-paper .image-cell').first().click({button:'right'}); await page.locator('.image-cell-dropdown-menu').waitFor();
  // Hồ sơ dự án: dòng báo giá nhân đôi giữ số đang gõ, đưa lên, xoá
  await page.goto('/du-an?project=p1',{waitUntil:'domcontentloaded'}); await page.locator('[data-tab=tab-quote]').click(); await page.locator('#btn-add-quote-item').click(); const q = page.locator('#quote-tbody tr:not(.empty-row)'), qn = await q.count(); await q.last().locator('input,select').nth(2).fill('Tủ mẫu');
  await open(q.last().locator('td').last(),['Thêm dòng bên dưới','Nhân đôi dòng','Xoá dòng']); await item('Nhân đôi dòng').click(); assert.equal(await q.count(),qn + 1); assert.equal(await q.last().locator('input,select').nth(2).inputValue(),'Tủ mẫu'); assert.equal(await q.last().getAttribute('data-id'),null); await open(q.last().locator('td').last(),['Đưa lên']); await item('Xoá dòng').click(); assert.equal(await q.count(),qn);
  // Vẽ hiện trạng: phòng, chỗ trống, đang vẽ
  await page.goto('/ve-hien-trang',{waitUntil:'domcontentloaded'}); await page.locator('[data-home=sample]').click(); const seg = page.locator('#vh-draw [data-hit^="seg:"]').first(); await seg.waitFor({state:'attached'});
  const sb = await page.locator('#vh-svg').boundingBox(), hits = await page.evaluate(() => { const r = document.getElementById('vh-svg').getBoundingClientRect(), out = {}; for (let y = r.top + 5; y < r.bottom - 5; y += 9) for (let x = r.left + 5; x < r.right - 5; x += 9) { const el = document.elementFromPoint(x,y), h = el?.closest('[data-hit]')?.dataset.hit?.split(':')[0]; if (h) out[h] ||= [x,y]; else if (el?.closest('#vh-svg')) out.none ||= [x,y]; } return out; });
  const at = async (k,has) => { await page.mouse.click(...hits[k],{button:'right'}); await menu.waitFor(); for (const h of has) await item(h).first().waitFor(); };
  await at('seg',['Cửa','Mặt đứng']); await shot('mp-hien-trang.png'); await shut(); await at('none',['Vẽ phòng mới','Vừa màn hình']); await shut();
  if (hits.op) { await at('op',['Xoá']); const n = await page.evaluate(() => GDPlanPage.state.hist.length); await item('Xoá').click(); assert.equal(await page.evaluate(() => GDPlanPage.state.hist.length),n + 1); }
  await page.mouse.move(...hits.none); await page.mouse.down({button:'right'}); await page.mouse.move(hits.none[0] + 80,hits.none[1] + 40,{steps:4}); await page.mouse.up({button:'right'}); await page.waitForTimeout(120); assert.equal(await menu.count(),0,'kéo chuột phải để dời hình thì không mở menu');
};

cases['nuoi-con'] = async (page, context) => {
  // KTD: Hành trình nuôi con + Lịch cá nhân. Đường dẫn cũ tự về /ktd; lịch công việc chỉ đọc
  process.env.PRIVATE_EMAILS = 'gd20-fixture@example.test';
  const {child, baseURL} = await googleCatalogueFixture(context);
  delete process.env.PRIVATE_EMAILS;
  let own;
  try {
    own = await context.browser.newPage({baseURL, viewport: {width: 1440, height: 900}});
    own.setDefaultTimeout(8000);
    const errors = [], writes = []; own.on('pageerror', e => errors.push(e.message));
    await own.route('https://accounts.google.com/**', route => route.abort());
    const {token, user} = await (await own.request.post('/api/auth/google', {data: {credential: 'gd20-test-credential'}})).json();
    await own.addInitScript(({token, user}) => localStorage.setItem('gdhome_session', JSON.stringify({token, user})), {token, user});
    const today = await own.evaluate(() => new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'})), later = n => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10), saved = () => own.locator('#save-status[data-save-state=saved]').waitFor();
    await own.route('**/api/schedule', route => { if (route.request().method() !== 'GET') writes.push(route.request().method()); return route.fulfill({json: {data: {calendars: [{id: 'c', name: 'Dự án mẫu', color: '#2e7d32', visible: true}], tasks: [{id: 't', calendarId: 'c', title: 'HSKT <b>mẫu</b>', startDate: today, endDate: later(1)}]}}}); });
    await own.goto('/ca-nhan/nuoi-con', {waitUntil: 'domcontentloaded'});
    await own.getByText('Chưa có ngày sinh hoặc ngày dự sinh').waitFor(); assert.equal(new URL(own.url()).pathname, '/ktd/nuoi-con');
    const nav = name => own.locator('#private-side').getByRole('link', {name, exact: true});
    // đồ cần mua: tích trước khi nhập tên bé, thêm bé vẫn còn; ghi giá thật; không mua thì trừ khỏi dự toán
    await nav('Đồ cần mua').click();
    const item = name => own.locator('.nc-item:visible', {hasText: name});
    await item('Axit folic').locator('[data-have]').check(); await saved();
    await item('Axit folic').locator('[data-paid]').fill('320'); await item('Axit folic').locator('[data-paid]').press('Enter'); await saved();
    await own.locator('#nc-sums').getByText('đã mua 320 nghìn').waitFor();
    const before = await own.locator('#nc-sums strong').first().textContent();
    await item('Áo ngực bầu').getByRole('button', {name: 'Không mua'}).click(); await saved(); assert.notEqual(await own.locator('#nc-sums strong').first().textContent(), before);
    await own.locator('.nc-group[open] [data-new]').click(); await own.locator('#nc-dialog').getByLabel('Tên món').fill('Món <i>riêng</i>'); await own.locator('#nc-dialog').getByLabel('Giá dự kiến, nghìn đồng').fill('1500'); await own.locator('#nc-dialog').getByRole('button', {name: 'Lưu'}).click();
    await item('Món <i>riêng</i>').getByText('1,5 triệu').waitFor(); { const m = own.locator('.gd-quick'); await item('Món <i>riêng</i>').locator('b').first().click({button: 'right'}); await m.getByRole('menuitem', {name: 'Đánh dấu đã mua'}).click(); await saved(); assert.ok(await item('Món <i>riêng</i>').locator('[data-have]').isChecked()); await item('Món <i>riêng</i>').locator('b').first().click({button: 'right'}); await m.getByRole('menuitem', {name: 'Bỏ đánh dấu đã mua'}).click(); await saved(); }
    await nav('Thông tin bé').click(); await own.getByLabel('Tên bé').fill('Bé Mẫu'); await own.locator('#nc-f-kid [name=birth]').fill(later(-61)); await own.getByRole('button', {name: 'Lưu', exact: true}).click();
    await own.locator('.nc-kid', {hasText: 'Bé Mẫu'}).waitFor();
    await nav('Theo giai đoạn').click(); await own.locator('#nc-steps .is-now', {hasText: '1 đến 3 tháng'}).waitFor();
    await nav('Đồ cần mua').click(); await own.locator('.nc-group', {hasText: '3 tháng đầu'}).first().locator('summary').click(); assert.ok(await item('Axit folic').locator('[data-have]').isChecked(), 'dấu tích còn sau khi thêm bé');
    await nav('Tiêm và khám').click(); await own.locator('.nc-shot:visible', {hasText: 'Viêm gan B sơ sinh'}).getByText('Quá hẹn').waitFor();
    await own.locator('.nc-shot:visible', {hasText: 'Viêm gan B sơ sinh'}).locator('input').check(); await saved(); await own.locator('.nc-shot:visible', {hasText: 'Viêm gan B sơ sinh'}).getByText('Xong').waitFor();
    const fits = async (name, height) => { assert.ok(await own.evaluate(() => { const m = document.querySelector('main.kt'); return document.documentElement.scrollWidth <= innerWidth && m.scrollWidth <= m.clientWidth; }), name + ': không tràn ngang');
      const small = await own.evaluate(() => [...document.querySelectorAll('.kt :is(button:not(.lc-ev),select,summary,input:not([type=checkbox]))')].filter(e => e.checkVisibility() && e.getBoundingClientRect().height < (innerWidth > 860 ? 27.5 : 43.5)).map(e => e.outerHTML.slice(0, 90))); assert.deepEqual(small, [], name + ': nút đủ cao'); };
    for (const width of [360, 390, 768, 1024, 1280, 1920, 2560]) { await own.setViewportSize({width, height: 900}); for (const view of ['Theo giai đoạn', 'Tiêm và khám', 'Đồ cần mua', 'Thông tin bé']) { await nav(view).click(); await fits(view + ' ' + width); } }
    // lịch: thêm việc lặp hằng tuần, sửa, tắt nguồn, xem lịch công việc
    await own.setViewportSize({width: 1440, height: 900}); await nav('Lịch cá nhân').click();
    await own.locator('.lc-side').getByText('HSKT <b>mẫu</b>').waitFor(); await own.locator('.is-now .is-work').waitFor();
    await own.getByRole('button', {name: 'Thêm việc', exact: true}).click(); const box = own.locator('#lc-dialog');
    await box.locator('[name=time]').fill('09:00'); await box.locator('[name=till]').fill('10:00'); await box.locator('[data-notime]').click(); assert.deepEqual([await box.locator('[name=time]').inputValue(), await box.locator('[name=till]').inputValue(), await box.locator('[name=till]').isDisabled()], ['', '', true], 'nút X xoá cả 2 giờ'); { const y = await box.locator('[name=time],[name=till],[data-notime]').evaluateAll(l => l.map(e => Math.round(e.getBoundingClientRect().bottom))); assert.ok(Math.max(...y) - Math.min(...y) < 12, 'giờ, đến giờ, nút X cùng 1 hàng ' + y); }
    await box.locator('[name=date]').fill('2026-02-14'); await box.locator('[name=end]').fill('2026-02-20'); await box.locator('[name=rep]').selectOption('l'); assert.equal(await box.locator('[name=end]').inputValue(), '2026-02-20', 'lặp ngày âm giữ nguyên khoảng ngày'); assert.equal(await box.locator('[name=end]').isDisabled(), false); assert.match(await box.locator('.lc-moon').textContent(), /27\/12 đến 4\/1, 7 ngày/); await box.locator('[name=rep]').selectOption(''); await box.locator('[name=date]').fill(await own.evaluate(() => new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'}))); await box.locator('[name=end]').fill(''); if (process.env.GD8_SHOTS) await own.screenshot({path: path.join(process.env.GD8_SHOTS, 'lich-gio.png')});
    // Việc lặp hằng năm kéo dài nhiều ngày: thanh phủ kín ô, qua tuần sau vẫn nối liền
    { const T = await own.evaluate(() => new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'})), n = Date.parse(T) / 864e5, sun = n + 6 - (n + 3) % 7, iso = k => new Date(k * 864e5).toISOString().slice(0, 10);
      await box.getByLabel('Nội dung').fill('NGHỈ MẪU'); await box.locator('[name=date]').fill(iso(sun)); await box.locator('[name=end]').fill(iso(sun + 6)); await box.locator('[name=rep]').selectOption('l'); await box.getByRole('button', {name: 'Lưu'}).click(); await box.waitFor({state: 'hidden'});
      const part = own.locator('.lc-month .lc-ev', {hasText: 'NGHỈ MẪU'}); await part.nth(1).waitFor(); await saved(); await own.waitForTimeout(300); const gaps = await part.evaluateAll(l => l.slice(0, 2).map(e => { const r = e.getBoundingClientRect(), w = e.closest('.lc-w').querySelector('.lc-cell').getBoundingClientRect().width, c = [...e.closest('.lc-w').querySelectorAll('.lc-cell')].map(x => x.getBoundingClientRect()); return [Math.min(...c.map(b => Math.abs(b.left - r.left))), Math.min(...c.map(b => Math.abs(b.right - r.right))), Math.round(r.width / w * 10) / 10]; }));
      assert.ok(gaps.every(g => g[0] < 8 && g[1] < 8) && gaps[0][2] > .9 && gaps[1][2] > 5.8, 'thanh nhiều ngày phủ kín ô ' + JSON.stringify(gaps)); if (process.env.GD8_SHOTS) await own.screenshot({path: path.join(process.env.GD8_SHOTS, 'lich-tet.png')});
      await part.first().click({button: 'right'}); const m = own.getByRole('menu'); await m.getByRole('menuitem', {name: 'Dời về hôm trước'}).waitFor(); await m.getByRole('menuitem', {name: 'Xoá'}).click(); await own.locator('dialog.gd-ask').getByRole('button', {name: 'Xoá'}).click(); await part.first().waitFor({state: 'detached'}); await saved();
      // mũi tiêm: tích xong ngay trên lịch, hoàn tác được; ẩn cả mục từ menu; nguồn ở menu trái
      const shot = own.locator('.lc-month .is-now .is-care[data-care]').first(); await shot.scrollIntoViewIfNeeded(); const key = await shot.getAttribute('data-care'), one = own.locator('.lc-month [data-care="' + key + '"]'), r = await shot.boundingBox();
      await own.mouse.click(r.x + 20, r.y + 8, {button: 'right'}); if (process.env.GD8_SHOTS) await own.screenshot({path: path.join(process.env.GD8_SHOTS, 'lich-tiem.png')}); await m.getByRole('menuitem', {name: 'Đánh dấu đã xong'}).click(); await one.first().waitFor({state: 'detached'}); await saved(); await own.locator('#kt-undo').click(); await one.first().waitFor(); await saved();
      const src = own.locator('.lc-src[data-src=care]'); await src.click({button: 'right'}); await own.locator('.gd-quick').getByRole('menuitem', {name: 'Chỉ xem mục này'}).click(); assert.equal(await own.locator('.lc-src [data-show]:checked').count(), 1); await src.click({button: 'right'}); await own.locator('.gd-quick').getByRole('menuitem', {name: 'Hiện tất cả các mục'}).click(); assert.equal(await own.locator('.lc-src [data-show]:not(:checked)').count(), 0); }
    await own.getByRole('button', {name: 'Thêm việc', exact: true}).click(); await box.waitFor();
    await box.getByLabel('Nội dung').fill('Tập <b>bơi</b>'); await box.getByLabel('Giờ, bỏ trống là cả ngày').fill('06:00'); await box.getByLabel('Lặp lại').selectOption('w'); assert.ok(await box.getByLabel('Đến ngày').isDisabled());
    await box.getByRole('button', {name: 'Lưu'}).click(); await box.waitFor({state: 'hidden'});
    await own.locator('.is-now .lc-ev', {hasText: '06:00 Tập <b>bơi</b>'}).waitFor(); await own.locator('#lc-soon').getByText('Tập <b>bơi</b>').first().waitFor();
    await own.locator('.lc-side [data-edit]').click(); await box.getByLabel('Nội dung').fill('Đi bơi'); await box.getByRole('button', {name: 'Lưu'}).click(); await own.locator('.is-now .lc-ev', {hasText: 'Đi bơi'}).waitFor();
    await own.getByRole('button', {name: 'Thêm việc', exact: true}).click(); await own.mouse.click(20, 700); await box.waitFor({state: 'hidden'});
    { const b = own.locator('[data-full]'), open = () => own.locator('.lc-w.is-open').count(), n = await own.locator('.lc-w').count(); assert.equal(await b.getAttribute('aria-pressed'), 'false'); await b.click(); assert.equal(await open(), n - 1, 'mọi tuần đều mở'); assert.equal(await own.locator('.lc-more').count(), 0); if (process.env.GD8_SHOTS) await own.screenshot({path: path.join(process.env.GD8_SHOTS, 'lich-trai.png')}); await b.click(); assert.equal(await open(), 0); }
    await own.getByLabel('Lịch công việc', {exact: true}).uncheck(); assert.equal(await own.locator('.lc .is-work').count(), 0);
    await own.reload({waitUntil: 'domcontentloaded'}); await own.locator('.is-now .lc-ev', {hasText: 'Đi bơi'}).waitFor(); assert.equal(await own.getByLabel('Lịch công việc', {exact: true}).isChecked(), false, 'nhớ nguồn đã tắt'); await own.getByLabel('Lịch công việc', {exact: true}).check(); await own.locator('.is-now .is-work').first().waitFor({state: 'attached'});
    // lễ Công giáo: lễ trọng đỏ ô ngày, bỏ tick thì mất; tên tháng cùng 1 cỡ chữ
    { const big = own.locator('.lc-ev.is-cg.is-big').first(); await big.waitFor({state: 'attached'}); const red = () => own.evaluate(() => document.querySelectorAll('.lc-cell.is-red').length), had = await red();
      assert.equal(await own.evaluate(() => new Set([...document.querySelectorAll('.lc-big text:first-child')].map(e => getComputedStyle(e).fontSize)).size), 1); assert.ok(await own.evaluate(() => [...document.querySelectorAll('.lc-big text:first-child')].every(e => e.getBBox().width <= 200)));
      await own.getByLabel('Lễ Công giáo', {exact: true}).uncheck(); assert.equal(await own.locator('.lc .is-cg').count(), 0); assert.ok(await red() < had, 'bỏ tick thì lễ trọng ngày thường hết đỏ'); await own.getByLabel('Lễ Công giáo', {exact: true}).check(); await big.waitFor({state: 'attached'}); }
    // ô thao tác ở menu trái; hoàn tác, làm lại bằng nút và phím; điện thoại thì ô thao tác nằm trong trang
    { const side = own.locator('#private-side'), ev = own.locator('.is-now .lc-ev', {hasText: 'Đi bơi'}), undo = own.getByRole('button', {name: 'Hoàn tác', exact: true}), redo = own.getByRole('button', {name: 'Làm lại', exact: true});
      assert.deepEqual(await side.locator('.kt-tool>summary').allTextContents(), ['Nhảy đến ngày', 'Hiện trên lịch', 'Lịch cố định', 'Kéo chuột trên lịch', 'Màu việc riêng', 'Google, Telegram, iPhone']); assert.equal(await undo.isDisabled(), true, 'mới mở trang chưa có gì để hoàn tác');
      await ev.locator('[data-tick]').click(); await own.locator('.is-now .lc-ev.is-done').waitFor(); await saved(); await undo.click(); await own.locator('.lc-ev.is-done').waitFor({state: 'detached'}); await saved(); await own.keyboard.press('Control+y'); await own.locator('.is-now .lc-ev.is-done').waitFor(); await saved(); await own.keyboard.press('Control+z'); await own.locator('.lc-ev.is-done').waitFor({state: 'detached'}); await saved(); assert.equal(await redo.isEnabled(), true);
      await side.getByText('Hiện trên lịch').click(); await own.waitForTimeout(100); await own.reload({waitUntil: 'domcontentloaded'}); await ev.waitFor(); assert.equal(await own.locator('#lc-show').isVisible(), false, 'nhớ ô đã gấp'); await side.getByText('Hiện trên lịch').click(); await side.locator('#lc-show').waitFor(); await own.waitForTimeout(100);
      await own.setViewportSize({width: 390, height: 844}); await own.locator('.lc-bar #lc-show').waitFor(); assert.equal(await own.locator('.lc-side #lc-palette').isVisible(), true); await own.setViewportSize({width: 1440, height: 900}); await side.locator('#lc-show').waitFor(); }
    // tick xong ở đầu việc: mờ đi, nhớ sau khi tải lại, việc lặp chỉ mờ lần đó; việc ngày đã qua có gạch chéo
    { const r = await own.request.post('/api/staff', {headers: {Authorization: 'Bearer ' + token}, data: {items: [{id: 'nsmau1', name: 'Nguyễn Văn Thử', birthday: '1995' + today.slice(4)}]}}); assert.equal(r.status(), 200);   // sinh nhật đồng nghiệp: mục riêng, tắt được
      await own.reload({waitUntil: 'domcontentloaded'}); const mate = own.locator('.lc-month .lc-ev.is-dn'), show = own.locator('[data-show=dn]'); await mate.first().waitFor(); assert.equal(await mate.first().getAttribute('data-href'), '/nhan-su'); { const age = own.locator('.lc-month .lc-years.is-dn').first(); assert.equal(await age.textContent(), today.slice(0, 4) - 1995 + ' tuổi'); const a = await age.boundingBox(), m = await mate.first().boundingBox(); assert.ok(a.x >= m.x + m.width && a.width >= 20 && a.height <= 28, 'tuổi nằm gọn bên phải thanh'); } if (process.env.GD8_SHOTS) await own.screenshot({path: path.join(process.env.GD8_SHOTS, 'lich-dong-nghiep.png')});
      await show.uncheck(); assert.equal(await mate.count(), 0); await show.check(); await mate.first().waitFor(); }
    { const send = data => own.request.post('/api/ca-nhan/lich/data', {headers: {Authorization: 'Bearer ' + token}, data}); await send({event: {id: 'quakhu1', title: 'Đã qua', date: later(-1), rep: ''}}); await own.reload({waitUntil: 'domcontentloaded'});
      const now = own.locator('.is-now .lc-ev', {hasText: 'Đi bơi'}); await now.locator('[data-tick]').click(); await own.locator('.is-now .lc-ev.is-done', {hasText: 'Đi bơi'}).waitFor(); assert.equal(await box.isVisible(), false, 'tick không mở bảng sửa'); await saved(); await own.reload({waitUntil: 'domcontentloaded'});
      await own.locator('.is-now .lc-ev.is-done', {hasText: 'Đi bơi'}).waitFor(); assert.equal(await own.locator('.lc-ev.is-done').count(), 1, 'tuần sau chưa xong'); assert.equal(await own.locator('.lc-ev.is-own.is-past').count(), 1); assert.match(await own.locator('.lc-ev.is-own.is-past').evaluate(e => getComputedStyle(e).backgroundImage), /repeating/);
      await own.locator('.lc-side').getByRole('checkbox', {name: 'Đã xong: Đi bơi'}).click(); await own.locator('.lc-ev.is-done').waitFor({state: 'detached'}); await saved(); await send({del: 'quakhu1'}); await own.reload({waitUntil: 'domcontentloaded'}); await now.waitFor(); }
    // ghi chú: biểu tượng trên thanh, rê chuột hiện ô nổi; mẫu ghi chú; tên công trình mở tab mới; gạch chéo ngắt đúng mép ngày hôm nay
    { const send = data => own.request.post('/api/ca-nhan/lich/data', {headers: {Authorization: 'Bearer ' + token}, data}), sched = '**/api/schedule';
      const fake = route => route.fulfill({json: {data: {projectOwners: [{id: 'o9', name: 'Nhà mẫu'}], calendars: [{id: 'c', ownerId: 'o9', name: 'Hồ sơ', color: '#2e7d32', visible: true}], tasks: [{id: 't8', calendarId: 'c', title: 'Dài A', note: 'Gọi trước <b>1 ngày</b>', startDate: later(-3), endDate: later(3)}, {id: 't9', calendarId: 'c', title: 'Dài B', startDate: later(-1), endDate: later(1)}]}}});
      await own.route(sched, fake); await send({event: {id: 'ghichu1', title: 'Có ghi chú', date: later(-2), end: later(2), rep: '', note: 'Dòng một\nDòng hai'}}); await own.reload({waitUntil: 'domcontentloaded'});
      const bar = own.locator('.is-now .lc-ev.is-own', {hasText: 'Có ghi chú'}), job = own.locator('.is-now .lc-ev.is-work', {hasText: 'Dài A'}), tip = own.locator('.lc-tip'); await bar.locator('svg.lucide-sticky-note').waitFor(); await job.locator('svg.lucide-sticky-note').waitFor(); assert.equal(await own.locator('.is-now .lc-ev', {hasText: 'Dài B'}).locator('svg.lucide-sticky-note').count(), 0);
      const cuts = await own.evaluate(() => { const edge = document.querySelector('.lc-cell.is-today').getBoundingClientRect().left; return [...document.querySelectorAll('.is-now .lc-ev.is-past')].filter(e => e.getBoundingClientRect().right > edge + 8).map(e => { const r = e.getBoundingClientRect(), p = document.createElement('i'), s = getComputedStyle(e); p.style.cssText = 'position:absolute;height:0;width:' + s.backgroundSize.replace(/ 100%$/, ''); const w = document.createElement('div'); w.style.cssText = 'position:fixed;width:' + r.width + 'px'; w.append(p); document.body.append(w); const at = r.left + p.getBoundingClientRect().width; w.remove(); return Math.round(at - edge); }); });
      if (new Date(today).getUTCDay() !== 1) assert.ok(cuts.length >= 3, 'có thanh vắt qua hôm nay'); assert.ok(cuts.every(n => Math.abs(n) <= 1), 'gạch chéo ngắt đúng mép ngày: ' + cuts);
      await bar.hover(); await tip.waitFor(); assert.match(await tip.innerText(), /Dòng một\nDòng hai/); const r = await job.boundingBox(); await own.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await tip.getByText('Gọi trước <b>1 ngày</b>').waitFor(); if (process.env.GD8_SHOTS) await own.screenshot({path: path.join(process.env.GD8_SHOTS, 'lich-ghi-chu.png')}); await own.mouse.move(5, 5); await tip.waitFor({state: 'detached'});
      const link = own.locator('.lc-jobname a'); assert.deepEqual(await link.evaluate(a => [a.getAttribute('href'), a.target, a.textContent]), ['/?project=o9', '_blank', 'Nhà mẫu']); assert.equal(await own.locator('.lc-side a[data-task=t8]').getAttribute('href'), '/?project=o9');
      await bar.click(); const note = box.locator('[name=note]'); await box.getByRole('button', {name: 'Thêm ghi chú này vào mẫu'}).click(); const tpl = box.locator('[data-tpl]'); await tpl.waitFor(); await saved(); await note.fill('Đầu'); await tpl.click(); assert.equal(await note.inputValue(), 'Đầu\nDòng một\nDòng hai'); if (process.env.GD8_SHOTS) await own.screenshot({path: path.join(process.env.GD8_SHOTS, 'lich-mau-ghi-chu.png')});
      await box.locator('[data-untpl]').click(); await tpl.waitFor({state: 'detached'}); await saved(); assert.equal(await note.inputValue(), 'Đầu\nDòng một\nDòng hai', 'xoá mẫu không mất chữ đang gõ'); await box.locator('[data-close]').click();
      await own.unroute(sched, fake); await send({del: 'ghichu1'}); await own.reload({waitUntil: 'domcontentloaded'}); await own.locator('.is-now .lc-ev', {hasText: 'Đi bơi'}).waitFor(); }
    // 3 ngày: phím 3, từ hôm nay; nút không xê dịch khi đổi kiểu xem; nhảy đến ngày; đổi màu loại lịch; khoá việc cố định, lọc
    { const side = own.locator('#private-side'), now = own.locator('.is-now .lc-ev', {hasText: 'Đi bơi'}), spot = async l => { const b = await l.boundingBox(); return [Math.round(b.x), Math.round(b.y)]; }, bar = own.locator('.lc-bar');
      const all = async () => [await spot(bar.locator('.lc-go')), await spot(bar.locator('.lc-mode')), await spot(bar.locator('[data-new]'))], at = await all();
      for (const [key, n] of [['3', 3], ['w', 7], ['d', 1]]) { await own.keyboard.press(key); await own.waitForFunction(n => document.querySelectorAll('.lc-head').length === n, n); assert.deepEqual(await all(), at, key + ': nút đứng yên'); if (key === '3') assert.equal(await own.locator('.lc-head').first().getAttribute('data-day'), today); }
      await own.keyboard.press('m'); await now.waitFor(); assert.deepEqual(await all(), at);
      await own.getByLabel('Nhảy đến ngày', {exact: true}).last().fill('2030-05-20'); await own.locator('.lc-cell[data-day="2030-05-20"][aria-pressed=true]').waitFor(); assert.match(await own.locator('#lc-title').textContent(), /5.*2030/); await own.getByRole('button', {name: 'Hôm nay'}).click(); await now.waitFor();
      const cg = own.locator('.lc-ev.is-cg').first(), tint = () => cg.evaluate(e => getComputedStyle(e).backgroundColor), was = await tint(); await side.getByRole('button', {name: 'Đổi màu: Lễ Công giáo'}).click(); await own.getByRole('menuitemradio', {name: 'Màu 6', exact: true}).click(); await saved(); assert.notEqual(await tint(), was);
      { const pop = own.getByRole('menu'), big = own.locator('.lc-ev.is-cg.is-big').first(), back = () => big.evaluate(e => getComputedStyle(e).backgroundColor); assert.equal(await pop.getByLabel('Mã màu HEX').isVisible(), false); await pop.getByRole('menuitem', {name: 'Thêm màu'}).click(); assert.equal(await pop.locator('.lc-paint button:visible').count(), 40, 'mở rộng gấp đôi số màu');
        await pop.getByLabel('Mã màu HEX').fill('3366cc'); await own.keyboard.press('Enter'); await saved(); assert.equal(await back(), 'rgb(51, 102, 204)'); await pop.getByRole('button', {name: 'HSL'}).click(); assert.deepEqual(await pop.locator('[data-n]').evaluateAll(l => l.map(e => +e.value)), [220, 60, 50]);
        await pop.locator('[data-n="0"]').press('ArrowRight'); await saved(); assert.notEqual(await back(), 'rgb(51, 102, 204)'); const mine = await back(); await pop.getByRole('menuitemradio', {name: 'Biểu tượng star'}).click(); await saved(); await big.locator('.lucide-star').waitFor(); await side.locator('[data-src=cg] .lucide-star').waitFor();
        await own.keyboard.press('Escape'); await pop.waitFor({state: 'detached'}); await own.getByLabel('Bộ màu').selectOption('flat'); await saved(); assert.equal(await back(), mine, 'đổi bộ màu việc riêng thì màu loại lịch giữ nguyên'); await own.getByLabel('Bộ màu').selectOption('default'); await saved(); }
      await now.click(); assert.equal(await box.locator('.lc-lock').evaluate(e => e.inert), false); const h2 = await spot(box.locator('h2')), ok = await spot(box.getByRole('button', {name: 'Lưu'})); await box.getByLabel('Lặp lại').selectOption(''); assert.equal(await box.getByLabel('Khoá, không cho').isEnabled(), true, 'việc một lần cũng khoá được'); await box.getByLabel('Ghi chú', {exact: true}).fill('dòng 1\ndòng 2'); await box.getByRole('button', {name: 'Xoá hết ghi chú'}).click(); assert.equal(await box.getByLabel('Ghi chú', {exact: true}).inputValue(), ''); assert.deepEqual([await spot(box.locator('h2')), await spot(box.getByRole('button', {name: 'Lưu'}))], [h2, ok]);
      await box.getByLabel('Lặp lại').selectOption('w'); await box.getByLabel('Khoá, không cho').check(); await box.getByRole('button', {name: 'Lưu'}).click(); await own.locator('.is-now .lc-ev.is-lock', {hasText: 'Đi bơi'}).waitFor(); await saved();
      const [ev, cell] = await own.evaluate(() => { const e = document.querySelector('.is-now .lc-ev.is-lock').getBoundingClientRect(), c = document.querySelector('.lc-cell.is-today, .is-now .lc-cell').getBoundingClientRect(); return [e.width, c.width]; }); assert.ok(ev / cell > .65 && ev / cell < .8, 'rộng 3/4 ô: ' + ev / cell);
      await now.click(); assert.ok(await box.getByLabel('Nội dung').isDisabled()); await box.getByRole('button', {name: 'Đóng'}).click();
      await side.getByRole('button', {name: 'Chỉ xem lịch cố định'}).click(); assert.deepEqual(await own.locator('.lc-month :is(.lc-grid,.lc-time:not([hidden])) :is(.is-work,.is-cg)').evaluateAll(l => l.map(e => e.outerHTML.slice(0, 200))), []); await now.waitFor(); await side.getByRole('button', {name: 'Chỉ xem lịch cố định'}).click();
      await side.getByRole('button', {name: 'Quản lý, sửa, khoá'}).click(); await box.getByRole('button', {name: 'Mở khoá: Đi bơi'}).click(); await box.getByRole('button', {name: 'Khoá: Đi bơi', exact: true}).waitFor(); await saved(); await box.getByRole('button', {name: 'Đóng'}).click(); await own.locator('.lc-ev.is-lock').waitFor({state: 'detached'}); }
    // lăn chuột tự do qua các tháng, hai chiều; Hôm nay quay lại; tuần này hiện đủ việc
    const title = () => own.locator('#lc-title').textContent(), home = await title(), cell = n => own.locator('.lc-cell[data-day="' + later(n) + '"]');
    for (const dy of [900, -900]) { await own.locator('#lc-grid').hover(); const seen = new Set(); for (let i = 0; i < 18; i++) { await own.mouse.wheel(0, dy); await own.waitForTimeout(40); seen.add(await title()); } assert.ok(seen.size >= 5, 'lăn qua nhiều tháng: ' + [...seen]);
      assert.ok(await own.locator('.lc-w').count() <= 44); assert.equal(await own.locator('.lc-wk').count(), await own.locator('.lc-w').count(), 'mỗi tuần có số tuần'); assert.ok(await own.evaluate(() => [...document.querySelectorAll('.lc-w')].every(w => { const c = w.querySelector('.lc-cell[data-day$="-01"]'), big = w.querySelector('.lc-big'); return !c === !big && (!c || +big.querySelector('.is-no').textContent === +c.dataset.day.slice(5, 7)); })), 'chỉ ô mùng 1 có tên tháng chìm'); assert.ok(await own.evaluate(() => { const n = [...document.querySelectorAll('.lc-w')].map(w => +w.dataset.week); return n.every((x, i) => !i || x - n[i - 1] === 7); }), 'tuần nối liền'); await own.getByRole('button', {name: 'Hôm nay'}).click(); await own.waitForTimeout(60); assert.equal(await title(), home); }
    await own.getByRole('button', {name: 'Tháng sau'}).click(); await own.waitForTimeout(60); assert.notEqual(await title(), home); await own.getByRole('button', {name: 'Tháng trước'}).click(); await own.waitForTimeout(60); assert.equal(await title(), home); await own.getByRole('button', {name: 'Hôm nay'}).click();
    // kéo qua ô trống: thêm việc nhiều ngày. Kéo giữa: dời. Kéo mép: dài thêm. Tắt nút thì không kéo được
    const low = async n => { const r = await cell(n).boundingBox(); return [r.x + r.width / 2, r.y + r.height - 8]; }, drag = async (a, b, act) => { await own.mouse.move(...a); await own.mouse.down(); await own.mouse.move(a[0] + 9, a[1] - 3); await own.mouse.move(...b, {steps: 6}); await act?.(); await own.mouse.up(); await own.waitForTimeout(90); };
    const monday = (Math.floor(Date.parse(today) / 864e5) + 3) % 7, D = n => 7 - monday + n, bar = own.locator('.lc-ev', {hasText: 'Chuyến đi'}), saw = async () => { await saved(); return (await (await own.request.get('/api/ca-nhan/lich/data', {headers: {Authorization: 'Bearer ' + token}})).json()).events.filter(e => e.title === 'Chuyến đi').map(e => [e.date, e.end]); };
    await drag(await low(D(1)), await low(D(3)), async () => assert.equal(await own.locator('.lc-cell.is-drop').count(), 3));
    assert.deepEqual([await box.getByLabel('Ngày', {exact: true}).inputValue(), await box.getByLabel('Đến ngày').inputValue()], [later(D(1)), later(D(3))]);
    await box.getByLabel('Nội dung').fill('Chuyến đi'); await box.getByRole('button', {name: 'Lưu'}).click(); await box.waitFor({state: 'hidden'}); assert.deepEqual(await saw(), [[later(D(1)), later(D(3))]]);
    assert.equal(await bar.count(), 1, 'việc nhiều ngày là 1 thanh liền');
    const mid = async () => { const r = await bar.first().boundingBox(); return [r.x + 40, r.y + 10]; }, edge = async () => { const r = await bar.last().boundingBox(); return [r.x + r.width - 3, r.y + 10]; };
    await drag(await mid(), await low(D(2))); assert.deepEqual(await saw(), [[later(D(2)), later(D(4))]], 'dời 1 ngày');
    await drag(await edge(), await low(D(5))); assert.deepEqual(await saw(), [[later(D(2)), later(D(5))]], 'kéo mép dài thêm');
    await drag(await mid(), await low(D(0)), () => own.keyboard.press('Escape')); assert.deepEqual(await saw(), [[later(D(2)), later(D(5))]], 'Esc thì thôi'); if (await box.isVisible()) await box.getByRole('button', {name: 'Đóng'}).click();
    await own.getByRole('button', {name: 'Kéo thả việc'}).click(); await own.getByRole('button', {name: 'Kéo nhiều ngày'}).click();
    await drag(await mid(), await low(D(0))); if (await box.isVisible()) await box.getByRole('button', {name: 'Đóng'}).click(); await drag(await low(D(1)), await low(D(3))); assert.equal(await box.isVisible(), false); assert.deepEqual(await saw(), [[later(D(2)), later(D(5))]], 'tắt thì không kéo được');
    await own.getByRole('button', {name: 'Kéo thả việc'}).click(); await own.getByRole('button', {name: 'Kéo nhiều ngày'}).click(); await cell(0).click();
    // Kéo công việc: mặc định tắt; bật thì kéo được việc công ty, lưu vào lịch chung, hoàn tác được; việc vừa bị sửa ở nơi khác thì không ghi đè
    { const S = {version: 5, t: {id: 'cv', calendarId: 'c', title: 'Việc nhà mẫu', skipSundays: false, startDate: later(D(1)), endDate: later(D(2))}}, posts = [], sched = r => { if (r.request().method() === 'POST') { const b = r.request().postDataJSON(); posts.push(b); S.t = b.tasks.find(t => t.id === 'cv'); S.version++; return r.fulfill({json: {success: true, version: S.version}}); } return r.fulfill({json: {version: S.version, data: {projectOwners: [{id: 'o', name: 'Nhà mẫu'}], calendars: [{id: 'c', ownerId: 'o', name: 'Hồ sơ', color: '#2e7d32'}], tasks: [S.t]}}}); };
      await own.setViewportSize({width: 1440, height: 1500}); await own.route('**/api/schedule', sched); await own.reload({waitUntil: 'networkidle'}); const job = own.locator('.lc-ev.is-work', {hasText: 'Việc nhà mẫu'}), at = async () => { const r = await job.first().boundingBox(); return [r.x + 40, r.y + 8]; }, now = () => [S.t.startDate, S.t.endDate];
      await job.waitFor(); assert.equal(await own.locator('.lc-job b').first().textContent(), 'Nhà mẫu'); await drag(await at(), await low(D(3))); if (await box.isVisible()) await box.getByRole('button', {name: 'Đóng'}).click(); assert.equal(posts.length, 0, 'chưa bật thì không dời được');
      await own.getByRole('button', {name: 'Kéo công việc'}).click(); await drag(await at(), await low(D(3))); await saved(); await own.waitForTimeout(150); assert.deepEqual([now(), posts[0]._baseVersion, Object.keys(posts[0]).sort()], [[later(D(3)), later(D(4))], 5, ['_baseVersion', 'tasks']]);
      await own.getByRole('button', {name: 'Hoàn tác', exact: true}).click(); await saved(); await own.waitForTimeout(150); assert.deepEqual(now(), [later(D(1)), later(D(2))]); await own.getByRole('button', {name: 'Làm lại', exact: true}).click(); await saved(); await own.waitForTimeout(150); assert.deepEqual(now(), [later(D(3)), later(D(4))]);
      // kéo đầu mút: đổi ngày cuối, ngày đầu; ở Tuần cũng kéo được
      const edge = async (side, to) => { const r = await own.locator('.lc-month .lc-ev.is-work [data-edge=' + side + ']:visible').first().boundingBox(); await drag([r.x + r.width / 2, r.y + r.height / 2], to); await saved(); await own.waitForTimeout(150); };
      await edge('end', await low(D(5))); assert.deepEqual(now(), [later(D(3)), later(D(5))]); await edge('start', await low(D(4))); assert.deepEqual(now(), [later(D(4)), later(D(5))]);
      { const mon = -((new Date().getDay() + 6) % 7), was = S.t; S.t = {...S.t, startDate: later(mon + 1), endDate: later(mon + 2)}; await own.reload({waitUntil: 'networkidle'}); await own.getByRole('button', {name: 'Tuần', exact: true}).click(); const box = await own.locator('#lc-all').boundingBox(), col = i => [box.x + box.width * (i + .5) / 7, box.y + 12];
        await edge('end', col(4)); assert.deepEqual(now(), [later(mon + 1), later(mon + 4)]); await edge('start', col(0)); assert.deepEqual(now(), [later(mon), later(mon + 4)]); S.t = was; await own.getByRole('button', {name: 'Tháng', exact: true}).click(); await own.reload({waitUntil: 'networkidle'}); await job.first().waitFor(); }
      // tuần đông việc: thả vào thì thanh vẫn hiện, không bị gom vào "+n việc nữa"; đang kéo thì có thanh bám chuột ghi ngày mới, việc khác không mờ
      { const mon = -((new Date().getDay() + 6) % 7), was = S.t, many = Array.from({length: 14}, (_, i) => ({id: 'x' + i, calendarId: 'c', title: 'Việc đông ' + i, startDate: later(mon + 15), endDate: later(mon + 16)}));
        S.t = {...S.t, startDate: later(mon + 1), endDate: later(mon + 2)}; const full = r => r.request().method() === 'POST' ? r.fallback() : r.fulfill({json: {version: S.version, data: {projectOwners: [{id: 'o', name: 'Nhà mẫu'}], calendars: [{id: 'c', ownerId: 'o', name: 'Hồ sơ', color: '#2e7d32'}], tasks: [...many, S.t]}}}); await own.route('**/api/schedule', full);
        await own.setViewportSize({width: 1440, height: 1100}); await own.reload({waitUntil: 'networkidle'}); await job.first().waitFor(); assert.ok(await own.locator('.lc-more').count(), 'tuần sau nữa đang đông');
        await drag(await at(), await low(mon + 15), async () => { assert.equal(await own.locator('.lc-ghost').textContent(), 'Việc nhà mẫu: ' + [mon + 15, mon + 16].map(d => later(d).split('-').reverse().slice(0, 2).join('/')).join(' đến ')); assert.equal(await own.locator('.lc-ev.is-src').count(), 1); assert.equal(await own.locator('.lc-ev.is-care,.lc-ev.is-work:not(.is-src)').first().evaluate(b => getComputedStyle(b).opacity), '1'); });
        await saved(); await own.waitForTimeout(150); assert.deepEqual(now(), [later(mon + 15), later(mon + 16)]); assert.ok(await job.first().isVisible(), 'thả vào tuần đông vẫn thấy'); assert.equal(await own.locator('.lc-ghost').count(), 0);
        await own.unroute('**/api/schedule', full); S.t = was; await own.setViewportSize({width: 1440, height: 1500}); await own.reload({waitUntil: 'networkidle'}); await job.first().waitFor(); }
      S.t = {...S.t, startDate: later(D(2))}; const n = posts.length; await drag(await at(), await low(D(5))); await own.getByText('vừa được sửa ở nơi khác').first().waitFor(); assert.equal(posts.length, n);
      await own.getByRole('button', {name: 'Kéo công việc'}).click(); await own.unroute('**/api/schedule', sched); await own.setViewportSize({width: 1440, height: 900}); await own.reload({waitUntil: 'networkidle'}); await cell(0).click(); }
    // chuột phải: ngày -> thêm việc; việc -> dời, nhân đôi, xoá; Esc thì tắt
    const menu = own.getByRole('menu'), right = async at => { await own.mouse.click(...at, {button: 'right'}); await menu.waitFor(); };
    await right(await low(D(8))); await own.keyboard.press('Escape'); await menu.waitFor({state: 'detached'});
    await right(await low(D(8))); await menu.getByRole('menuitem', {name: 'Thêm việc hằng tuần'}).click(); assert.deepEqual([await box.getByLabel('Ngày', {exact: true}).inputValue(), await box.getByLabel('Lặp lại').inputValue()], [later(D(8)), 'w']); await box.getByRole('button', {name: 'Đóng'}).click(); assert.equal(await menu.count(), 0);
    await right(await mid()); await menu.getByRole('menuitem', {name: 'Dời sang hôm sau'}).click(); assert.deepEqual(await saw(), [[later(D(3)), later(D(6))]], 'menu dời 1 ngày');
    await right(await mid()); await menu.getByRole('menuitem', {name: 'Nhân đôi'}).click(); await box.getByRole('button', {name: 'Lưu'}).click(); await box.waitFor({state: 'hidden'}); assert.equal((await saw()).length, 2);
    // màu: việc tự có màu, đổi trong menu, đổi bộ màu, tô lại theo ngày
    const look = () => bar.first().evaluate(e => getComputedStyle(e).backgroundColor), hex = async (set, i) => own.evaluate(([set, i]) => { const [r, g, b] = COLOR_PALETTES[set][i].match(/[0-9a-f]{2}/gi).map(x => parseInt(x, 16)); return 'rgb(' + r + ', ' + g + ', ' + b + ')'; }, [set, i]);
    await right(await mid()); await menu.getByRole('menuitemradio', {name: 'Màu 5', exact: true}).click(); await saved(); assert.equal(await look(), await hex('default', 4)); await own.getByLabel('Bộ màu').selectOption('olive'); await saved(); assert.equal(await look(), await hex('olive', 4));
    await own.getByRole('button', {name: 'Tô lại'}).click(); await own.locator('dialog.gd-ask').getByRole('button', {name: 'Tô lại'}).click(); await own.getByText('Đã tô lại màu').waitFor(); assert.notEqual(await look(), await hex('olive', 4)); await own.reload({waitUntil: 'domcontentloaded'}); await bar.first().waitFor(); assert.equal(await own.getByLabel('Bộ màu').inputValue(), 'olive', 'nhớ bộ màu'); await own.waitForTimeout(200);
    await right(await mid()); await menu.getByRole('menuitem', {name: 'Xoá'}).click(); await own.locator('dialog.gd-ask').getByRole('button', {name: 'Xoá'}).click(); await own.waitForTimeout(90); assert.equal((await saw()).length, 1);
    await cell(0).click();
    for (const [width, height] of [[360, 780], [390, 844], [768, 900], [1024, 768], [1280, 800], [1440, 900], [1505, 900], [1920, 1000], [2560, 1080]]) { await own.setViewportSize({width, height}); await own.waitForTimeout(200); await fits('Lịch ' + width); if (width > 1100) assert.ok((await own.locator('.lc-bar').boundingBox()).height < 70, width + ': thanh trên 1 dòng'); if (width > 860) assert.ok(await own.evaluate(() => { const m = document.querySelector('main.kt'); return m.scrollHeight <= m.clientHeight + 1 && !document.querySelector('.is-now .lc-more') && [...document.querySelectorAll('.lc-w')].every(c => c.querySelector('.lc-bars').offsetHeight <= c.offsetHeight + 6); }), width + ': lịch vừa 1 màn hình, tuần này đủ việc'); }
    // Tuần, Ngày theo giờ: kéo ô trống = thêm; kéo giữa = đổi giờ, đổi ngày; kéo mép = dài ngắn; thả lên Cả ngày = bỏ giờ và ngược lại
    await own.setViewportSize({width: 1440, height: 900}); await cell(D(1)).click(); await own.getByRole('button', {name: 'Tuần', exact: true}).click();
    const at = async (n, h) => { const p = await own.evaluate(([day, h]) => { const c = document.querySelector('.lc-col[data-day="' + day + '"]').getBoundingClientRect(); return [c.x + c.width / 2, c.y + h * c.height / 24]; }, [later(n), h]); return p; };
    const slot = own.locator('.lc-slot', {hasText: 'Họp mẫu'}), got = async () => { await saved(); const e = (await (await own.request.get('/api/ca-nhan/lich/data', {headers: {Authorization: 'Bearer ' + token}})).json()).events.find(e => e.title === 'Họp mẫu'); return [e.date, e.time, e.till]; };
    assert.equal(await own.locator('.lc-col').count(), 7); assert.equal(await own.locator('.lc-col.is-sun').count(), 1); assert.ok(await own.locator('.lc-col:nth-child(7).is-sun').isVisible(), 'gạch chéo đúng cột Chủ nhật'); await drag(await at(D(1), 9.05), await at(D(1), 10.4), async () => assert.equal(await own.locator('.lc-ghost').textContent(), '09:00 – 10:30'));
    assert.deepEqual([await box.getByLabel('Giờ, bỏ trống').inputValue(), await box.getByLabel('Đến giờ').inputValue()], ['09:00', '10:30']); await box.getByLabel('Nội dung').fill('Họp mẫu'); await box.getByRole('button', {name: 'Lưu'}).click(); await box.waitFor({state: 'hidden'}); assert.deepEqual(await got(), [later(D(1)), '09:00', '10:30']);
    await drag(await at(D(1), 9.55), await at(D(2), 13.55)); assert.deepEqual(await got(), [later(D(2)), '13:00', '14:30'], 'kéo sang ngày và giờ khác');
    await drag(await at(D(2), 14.46), await at(D(2), 15.05)); assert.deepEqual(await got(), [later(D(2)), '13:00', '15:00'], 'kéo mép dưới'); await drag(await at(D(2), 13.04), await at(D(2), 12.3)); assert.deepEqual(await got(), [later(D(2)), '12:15', '15:00'], 'kéo mép trên');
    await drag(await at(D(2), 13.5), await at(D(2), 16), () => own.keyboard.press('Escape')); assert.deepEqual(await got(), [later(D(2)), '12:15', '15:00'], 'Esc thì thôi'); if (await box.isVisible()) await box.getByRole('button', {name: 'Đóng'}).click();
    const all = await own.locator('#lc-all').boundingBox(); await drag(await at(D(2), 13.5), [(await at(D(3), 1))[0], all.y + 10]); assert.deepEqual(await got(), [later(D(3)), '', ''], 'thả lên Cả ngày');
    await own.evaluate(() => { document.getElementById('lc-hours').scrollTop = 0; });   /* kéo qua mép trên thì lưới tự cuộn lên, để ở đầu cho điểm thả không lệch */ const flat = await own.locator('.lc-all .lc-ev', {hasText: 'Họp mẫu'}).boundingBox(); await drag([flat.x + 40, flat.y + 10], await at(D(3), 10.1)); assert.deepEqual(await got(), [later(D(3)), '10:00', '11:00'], 'kéo từ Cả ngày xuống giờ');
    await right(await at(D(3), 10.5)); await menu.getByRole('menuitem', {name: 'Sửa', exact: true}).click(); assert.equal(await box.getByLabel('Nội dung').inputValue(), 'Họp mẫu'); await box.getByRole('button', {name: 'Đóng'}).click();
    await right(await at(D(3), 11.1)); await menu.getByRole('menuitem', {name: 'Thêm việc 11:00'}).click(); assert.equal(await box.getByLabel('Đến giờ').inputValue(), '12:00'); await box.getByRole('button', {name: 'Đóng'}).click();
    await own.getByRole('button', {name: 'Ngày', exact: true}).click(); assert.equal(await own.locator('.lc-col').count(), 1); await slot.waitFor(); await own.getByRole('button', {name: 'Ngày sau'}).click(); assert.equal(await slot.count(), 0); await own.getByRole('button', {name: 'Ngày trước'}).click(); await slot.waitFor();
    await own.reload({waitUntil: 'domcontentloaded'}); await own.locator('.lc-col .lc-now').waitFor(); assert.equal(await own.locator('.lc-col').count(), 1, 'nhớ kiểu xem');
    for (const name of ['Ngày', 'Tuần']) for (const [width, height] of [[360, 780], [390, 844], [768, 900], [1024, 768], [1280, 800], [1920, 1000], [2560, 1080]]) { await own.setViewportSize({width, height}); await own.getByRole('button', {name, exact: true}).click(); await own.waitForTimeout(180); await fits('Lịch ' + name + ' ' + width); if (width > 1100) assert.ok((await own.locator('.lc-bar').boundingBox()).height < 70, name + ' ' + width + ': thanh trên 1 dòng'); }
    // phím tắt W, D, M; đang gõ chữ thì không đổi
    await own.locator('.lc-head').first().focus(); for (const [key, name] of [['w', 'Tuần'], ['d', 'Ngày'], ['m', 'Tháng'], ['w', 'Tuần']]) { await own.keyboard.press(key); await own.locator('.lc-mode [aria-pressed=true]', {hasText: name}).waitFor(); }
    await own.keyboard.press('Control+m'); await own.locator('.lc-bar [data-new]').click(); await box.getByLabel('Nội dung').pressSequentially('md'); assert.equal(await box.getByLabel('Nội dung').inputValue(), 'md'); await box.getByRole('button', {name: 'Đóng'}).click(); assert.equal(await own.locator('.lc-mode [aria-pressed=true]').textContent(), 'Tuần');
    await own.getByRole('button', {name: 'Tháng', exact: true}).click(); await own.getByRole('button', {name: 'Hôm nay'}).click(); await own.locator('.lc-cell.is-today[aria-pressed=true]').waitFor();
    await own.setViewportSize({width: 1440, height: 900}); await own.locator('.lc-side [data-edit]').click(); await box.getByRole('button', {name: 'Xoá', exact: true}).click(); await own.locator('dialog.gd-ask').getByRole('button', {name: 'Xoá'}).click(); await own.locator('.lc-side [data-edit]').waitFor({state: 'detached'});
    // Kéo từ bảng Việc cần làm vào ô ngày, thả lại thì dời, vào cột giờ thì có giờ; việc vẫn ở trong bảng
    await own.waitForLoadState('networkidle'); const headers = {Authorization: 'Bearer ' + token}, cal = async () => { await saved(); return (await (await own.request.get('/api/ca-nhan/lich/data', {headers})).json()).events.filter(e => e.title === 'Gọi thợ mẫu').map(e => [e.date, e.time, e.till]); };
    await own.locator('#gd-todo-toggle').click(); await own.locator('.gd-todo-add textarea').fill('Gọi thợ mẫu'); await own.keyboard.press('Enter'); const todo = own.locator('#gd-todo-list li[data-id^=td_]', {hasText: 'Gọi thợ mẫu'}); await todo.waitFor();
    const toss = async (to, check) => { const b = await todo.boundingBox(); await own.mouse.move(b.x + 60, b.y + b.height / 2); await own.mouse.down(); await own.mouse.move(b.x + 40, b.y + b.height / 2 + 4, {steps: 3}); await own.mouse.move(...to, {steps: 8}); await own.waitForTimeout(80); await own.mouse.move(to[0] + 1, to[1]); if (check) await check(); await own.mouse.up(); await own.waitForTimeout(150); };
    await toss(await low(D(1)), () => own.locator('.lc-cell.is-drop[data-day="' + later(D(1)) + '"]').waitFor()); assert.deepEqual(await cal(), [[later(D(1)), '', '']]); assert.equal(await own.locator('.is-drop').count(), 0);
    await toss(await low(D(2))); assert.deepEqual(await cal(), [[later(D(2)), '', '']], 'thả lại thì dời, không thêm trùng'); assert.equal(await todo.count(), 1);
    await own.getByRole('button', {name: 'Tuần', exact: true}).click(); await own.waitForTimeout(150); await toss(await at(D(3), 10.1), async () => assert.equal(await own.locator('.lc-ghost').textContent(), '10:00 – 11:00')); assert.deepEqual(await cal(), [[later(D(3)), '10:00', '11:00']]);
    await own.locator('#gd-todo-panel [data-act=close], .gd-todo-panel [data-act=close]').first().click(); await own.getByRole('button', {name: 'Tháng', exact: true}).click();
    // Google Lịch: máy chủ chưa có khoá thì báo; đã liên kết thì tự đồng bộ khi mở, báo lỗi từ Google, ngắt được
    const gg = own.locator('#lc-google'); await own.locator('#private-side').getByText('Google, Telegram').click(); await gg.getByText('Chưa bật').waitFor(); let link = {available: true, linked: false, account: 'mau@example.com'}; const calls = [];
    await own.route('**/api/ca-nhan/google**', r => { const act = new URL(r.request().url()).pathname.split('/')[4] || ''; calls.push(act); if (act === 'unlink') link = {...link, linked: false}; return r.fulfill({json: act === 'sync' ? {...link, changed: false, at: new Date().toISOString(), skipped: 2} : link}); });
    await own.goto('/ktd/lich?google=scope', {waitUntil: 'domcontentloaded'}); await gg.getByText('chưa tick quyền').waitFor(); assert.ok(!own.url().includes('google=')); await gg.getByRole('button', {name: 'Liên kết Google Lịch'}).waitFor(); assert.ok(!calls.includes('sync'));
    link.linked = true; await own.reload({waitUntil: 'domcontentloaded'}); await gg.getByText('Đang đồng bộ 2 chiều với mau@example.com, lần gần nhất').waitFor(); await gg.getByText('2 việc Google không cho sửa').waitFor(); assert.equal(calls.filter(c => c === 'sync').length, 1);
    await gg.getByRole('button', {name: 'Ngắt'}).click(); await own.locator('dialog.gd-ask').getByRole('button', {name: 'Ngắt'}).click(); await gg.getByRole('button', {name: 'Liên kết Google Lịch'}).waitFor(); await own.unroute('**/api/ca-nhan/google**');
    // Telegram: chưa có khoá thì báo; liên kết xong trang tự cập nhật, đặt giờ, gửi thử, ngắt
    const tg = own.locator('#lc-tele'); await own.reload({waitUntil: 'domcontentloaded'}); await tg.getByText('Chưa bật').waitFor(); let bot = {available: true, linked: false, hour: '07:00', name: ''}; const acts = [];
    await own.route('**/api/ca-nhan/telegram**', r => { const act = new URL(r.request().url()).pathname.split('/')[4] || ''; if (act) acts.push(act); if (act === 'connect') { bot = {...bot, linked: true, name: 'Mẫu'}; return r.fulfill({json: {url: 'https://t.me/mau_bot?start=x'}}); } if (act === 'time') bot.hour = r.request().postDataJSON().hour; if (act === 'unlink') bot = {...bot, linked: false}; return r.fulfill({json: bot}); });
    await own.reload({waitUntil: 'domcontentloaded'}); await tg.getByRole('button', {name: 'Liên kết Telegram'}).click(); await tg.getByText('Đang nhắn cho Mẫu').waitFor(); await tg.getByLabel('Giờ nhắn').fill('06:30'); await own.waitForFunction(() => document.querySelector('[data-hour]')?.getAttribute('value') === '06:30');
    await tg.getByRole('button', {name: 'Gửi thử'}).click(); await own.getByText('Đã gửi, xem trong Telegram').waitFor(); await tg.getByRole('button', {name: 'Ngắt'}).click(); await own.locator('dialog.gd-ask').getByRole('button', {name: 'Ngắt'}).click(); await tg.getByRole('button', {name: 'Liên kết Telegram'}).waitFor(); assert.deepEqual([...new Set(acts)], ['connect', 'time', 'test', 'unlink']); await own.unroute('**/api/ca-nhan/telegram**');
    // Widget iPhone: tạo mã, copy được, khoá trong mã đọc được lịch, ngắt thì hết đọc
    const wg = own.locator('#lc-widget'); await wg.getByRole('button', {name: 'Tạo widget'}).click(); await wg.getByText('Scriptable').first().waitFor(); await own.evaluate(() => { navigator.clipboard.writeText = async t => { window.copied = t; }; }); await wg.getByRole('button', {name: 'Copy mã'}).click(); await own.waitForFunction(() => window.copied);
    const wcode = await own.evaluate(() => window.copied), wkey = /KEY = '([^']+)'/.exec(wcode)[1], web = new URL(own.url()).origin, seen = () => fetch(web + '/api/lich-widget', {headers: {Authorization: 'Bearer ' + wkey}}); assert.ok(wcode.includes("WEB = '" + web + "'")); assert.equal((await seen()).status, 200); assert.equal((await fetch(web + '/api/lich-widget')).status, 401);
    if (process.env.GD8_SHOTS) await own.screenshot({path: process.env.GD8_SHOTS + '/lich-widget.png'});
    await wg.getByRole('button', {name: 'Ngắt'}).click(); await own.locator('dialog.gd-ask').getByRole('button', {name: 'Ngắt'}).click(); await wg.getByRole('button', {name: 'Tạo widget'}).waitFor(); assert.equal((await seen()).status, 401);
    // thanh bên ẩn hiện như các trang khác; Tổng quan gộp việc sắp tới
    await own.locator('#btn-toggle-sidebar').click(); await own.locator('#private-side').waitFor({state: 'hidden'}); await own.locator('#btn-toggle-sidebar').click();
    await nav('Tổng quan').click(); await own.locator('#kt-soon').getByText('14 ngày tới').waitFor(); await own.locator('#kt-soon').getByText('Bé Mẫu').first().waitFor();
    assert.deepEqual(writes, [], 'không ghi vào lịch công việc'); assert.deepEqual(errors, []);
  } finally {
    await own?.close();
    if (child.exitCode === null && child.signalCode === null) { const exited = new Promise(resolve => child.once('exit', resolve)); child.kill(); await exited; }
  }
};
cases['gia-pha'] = async (page, context) => {
  // Cây gia phả: nhập từ người đầu tiên, thêm vợ, con, cha; lưu hỏng không mất chữ; sửa, xoá; sơ đồ không đè nút nổi, không tràn trang
  process.env.PRIVATE_EMAILS = 'gd20-fixture@example.test';
  const {child, baseURL} = await googleCatalogueFixture(context);
  delete process.env.PRIVATE_EMAILS;
  let own;
  try {
    own = await context.browser.newPage({baseURL, viewport: {width: 390, height: 844}});
    own.setDefaultTimeout(8000);
    const errors = []; own.on('pageerror', e => errors.push(e.message));
    await own.route('https://accounts.google.com/**', route => route.abort());
    const {token, user} = await (await own.request.post('/api/auth/google', {data: {credential: 'gd20-test-credential'}})).json();
    await own.addInitScript(({token, user}) => localStorage.setItem('gdhome_session', JSON.stringify({token, user})), {token, user});
    await own.goto('/ca-nhan/gia-pha', {waitUntil: 'domcontentloaded'});
    const box = own.locator('#gp-dialog'), card = name => own.locator('.gp-card', {hasText: name});
    const save = async () => { await box.getByRole('button', {name: 'Lưu', exact: true}).click(); await box.waitFor({state: 'hidden'}); };
    const add = async (from, what, name, more = async () => {}) => { await card(from).click(); await box.getByRole('button', {name: what, exact: true}).click(); await box.getByLabel('Họ tên').fill(name); await more(); await save(); await card(name).waitFor(); };
    await own.getByRole('button', {name: 'Thêm người đầu tiên'}).click();
    await box.getByLabel('Họ tên').fill('CỤ <B>MẪU</B>');
    await box.getByLabel('Đã mất').check();
    await box.getByLabel('Ngày giỗ (âm lịch)').fill('rằm');
    await box.getByRole('button', {name: 'Lưu', exact: true}).click();
    await box.getByText('ngày/tháng âm lịch').waitFor();
    await box.getByLabel('Ngày giỗ (âm lịch)').fill('15/7');
    // server hỏng: hộp vẫn mở, chữ còn nguyên, bấm lại là được, không thành 2 người
    await own.route('**/gia-pha/data', route => route.fulfill({status: 500, json: {message: 'thử hỏng'}}));
    await box.getByRole('button', {name: 'Lưu', exact: true}).click();
    await own.locator('#save-status[data-save-state=error]').waitFor({state: 'attached'});
    assert.equal(await box.getByLabel('Họ tên').inputValue(), 'CỤ <B>MẪU</B>');
    await own.unroute('**/gia-pha/data');
    await save();
    await add('Cụ', 'Thêm vợ', 'Bà Cả');
    assert.equal(await card('Bà Cả').evaluate(e => e.classList.contains('is-f')), true, 'thêm vợ thì tự chọn Nữ');
    await add('Cụ', 'Thêm vợ', 'Bà Hai');
    await add('Cụ', 'Thêm con', 'Con thứ', async () => { await box.getByLabel('Mẹ').selectOption({label: 'BÀ CẢ'}); await box.getByLabel('Con thứ').fill('2'); });
    await add('Cụ', 'Thêm con', 'Con trưởng', async () => { await box.getByLabel('Mẹ').selectOption({label: 'BÀ CẢ'}); await box.getByLabel('Con thứ').fill('1'); });
    await add('Bà Hai', 'Thêm con', 'Con bà hai');
    await add('Con trưởng', 'Thêm con', 'Cháu đích tôn');
    await add('Bà Cả', 'Thêm cha', 'Cụ Ngoại');   // nhà ngoại thành cây thứ hai
    await own.locator('#gp-roots button').nth(1).waitFor();
    await own.locator('#gp-roots button', {hasText: 'Cụ <b>'}).click();
    const at = async name => (await card(name).boundingBox());
    assert.ok((await at('Con trưởng')).x < (await at('Con thứ')).x, 'con trưởng đứng trước');
    assert.ok((await at('Cháu đích tôn')).y > (await at('Con trưởng')).y);
    await own.reload({waitUntil: 'domcontentloaded'});
    await own.getByText('8 người, 3 đời').waitFor();
    // xem người, đi theo quan hệ, sửa, xoá
    await card('Cụ <b>').click();
    assert.equal(await box.getByLabel('Ngày giỗ (âm lịch)').inputValue(), '15/7', 'bấm vào người là mở luôn bảng sửa');
    await box.locator('.gp-who', {hasText: 'Con trưởng'}).click();
    await box.getByRole('button', {name: 'Xoá Con trưởng'}).click();
    await own.locator('dialog.gd-ask').getByRole('button', {name: 'Xoá'}).click();
    await own.getByText('Xoá các con trước').first().waitFor();
    await box.locator('.gp-who', {hasText: 'Cháu đích tôn'}).click(); await box.getByRole('button', {name: 'Xoá Cháu đích tôn'}).waitFor();
    // bấm ra ngoài: chưa sửa gì thì tắt luôn; đã sửa thì lưu rồi tắt; "Không lưu" thì bỏ
    const outside = () => own.mouse.click(3, 3);
    await outside(); await box.waitFor({state: 'hidden'});
    await card('Cháu đích tôn').click();
    const seg = (kind, of = 'Sinh') => box.getByLabel(of + ', ' + kind); await seg('năm').fill('1888'); await box.getByRole('button', {name: 'Không lưu'}).click(); await box.waitFor({state: 'hidden'});
    await card('Cháu đích tôn').click();
    assert.equal(await seg('năm').inputValue(), '');
    // Sinh, Mất: gõ liền ngày tháng năm tự nhảy ô; chỉ có năm vẫn lưu được, chỉ nhắc bằng chữ; ngày giỗ tự điền ngày âm hôm mất hoặc chọn từ lịch
    await box.getByLabel('Đã mất').check(); const gio = box.getByLabel('Ngày giỗ (âm lịch)'), pickDay = (at, day) => box.locator(at + ' input[type=date]').evaluate((c, day) => { c.value = day; c.dispatchEvent(new Event('change', {bubbles: true})); }, day);
    await seg('ngày', 'Mất').click(); await own.keyboard.type('28122026'); assert.equal(await gio.inputValue(), '20/11'); await seg('ngày', 'Mất').fill('27'); assert.equal(await gio.inputValue(), '19/11', 'sửa ngày mất thì ngày giỗ tự điền đổi theo');
    await pickDay('.gp-day', '2026-12-28'); assert.equal(await gio.inputValue(), '20/11'); await pickDay('.gp-date.is-birth', '1990-03-12'); assert.deepEqual([await seg('ngày').inputValue(), await seg('tháng').inputValue(), await seg('năm').inputValue()], ['12', '03', '1990']);
    await seg('ngày').fill(''); await box.getByText('Chưa có ngày.').waitFor(); await seg('tháng').fill(''); await seg('năm').fill('1950'); await box.getByText('Năm Canh Dần').waitFor(); await box.getByText('Chưa có ngày tháng.').waitFor();
    await box.getByRole('button', {name: 'Lưu', exact: true}).click(); await box.waitFor({state: 'hidden'}); await card('1950 – 2026').click(); assert.deepEqual([await seg('ngày').inputValue(), await seg('năm').inputValue(), await seg('ngày', 'Mất').inputValue()], ['', '1950', '27'], 'chỉ có năm vẫn lưu');
    await box.getByLabel('Đã mất').uncheck(); await seg('ngày').click(); await own.keyboard.type('12/3/1990'); await outside(); await box.waitFor({state: 'hidden'});
    await card('12/03/1990 · Lộ Bàng Thổ').waitFor();
    // ngày dương có ngày âm nhỏ bên dưới; đang sửa dở mà bấm Thêm con thì lưu trước; con thứ tự nhảy số
    await card('Cháu đích tôn').click(); await box.getByText('Âm: 16/2 Canh Ngọ, ').waitFor(); await outside();
    await card('Cụ <b>').click(); await box.getByLabel('Quê quán').fill('Làng Mẫu'); await box.getByRole('button', {name: 'Thêm con', exact: true}).click();
    await box.getByRole('heading', {name: 'Thêm con của'}).waitFor(); assert.equal(await box.getByLabel('Con thứ').inputValue(), '4', 'đã có 3 con thì tự nhảy số 4');
    await outside(); await card('Cụ <b>').click(); assert.equal(await box.getByLabel('Quê quán').inputValue(), 'Làng Mẫu'); await outside(); await box.waitFor({state: 'hidden'});
    // xưng hô: chọn từ bảng sửa, rồi bấm người thứ hai; đổi chỗ; bấm người khác thì đổi người thứ hai
    const pair = own.locator('#gp-pair');
    await card('Cháu đích tôn').click(); await box.getByRole('button', {name: 'Xưng hô với…'}).click(); await pair.getByText('Bấm chọn người thứ hai').waitFor();
    await card('Con thứ').click(); assert.match(await pair.innerText(), /Con thứ là chú ruột của Cháu đích tôn, gọi là chú \(em trai của bố\)[^]*Cháu đích tôn là cháu ruột của Con thứ, gọi là cháu \(con của anh trai\)[^]*Chưa đủ năm sinh/i);
    assert.equal(await own.locator('.gp-card.is-pick').count(), 2);
    await card('Bà Cả').click(); assert.match(await pair.innerText(), /Bà Cả là bà nội của Cháu đích tôn, gọi là bà/i);
    await pair.getByRole('button', {name: 'Đổi chỗ'}).click(); assert.match(await pair.innerText(), /^Cháu đích tôn là cháu nội của Bà Cả/i);
    await pair.getByRole('button', {name: 'Thoát'}).click(); await pair.waitFor({state: 'hidden'});
    // tuổi luôn hiện trên ô
    assert.match(await card('Cháu đích tôn').innerText(), /12\/03\/1990 · Lộ Bàng Thổ\s+Canh Ngọ - \d+ tuổi/); await own.getByText('chưa cộng tuổi mụ').waitFor();
    await card('Cháu đích tôn').click(); await box.getByRole('button', {name: 'Thêm con', exact: true}).click(); await own.keyboard.press('Escape'); await box.waitFor({state: 'hidden'});
    // form mở đủ, không phải cuộn, ở điện thoại và máy tính (cả khi đã mất và có chọn mẹ)
    await card('Con trưởng').click(); await box.getByLabel('Đã mất').check();
    for (const [width, height] of [[360, 740], [390, 844], [1280, 640], [1440, 900], [2560, 1080]]) {
      await own.setViewportSize({width, height});
      assert.deepEqual(await box.evaluate(e => [Math.max(0, e.scrollHeight - e.clientHeight - 1), Math.max(0, e.scrollWidth - e.clientWidth - 1)]), [0, 0], width + 'x' + height + ': bảng sửa không phải cuộn (dọc, ngang)');
    }
    await own.setViewportSize({width: 390, height: 844}); await box.getByRole('button', {name: 'Không lưu'}).click();
    // đổi cách xem: mọi nút đứng nguyên chỗ, mục không dùng thì mờ; bảng sửa: tích Đã mất thì tiêu đề, nút Lưu đứng yên; Xưng hô: cây đứng yên
    { await own.setViewportSize({width: 1440, height: 900}); await own.locator('#private-side #gp-filter').waitFor(); const all = () => own.evaluate(() => [...document.querySelectorAll('#private-side .kt-tool, #gp-filter > *, .gp-zoom')].map(e => { const r = e.getBoundingClientRect(); return [e.id || e.className.replace(' is-dim', ''), Math.round(r.x), Math.round(r.y)]; })), at = await all();
      for (const mode of ['Lì xì', 'Danh sách', 'Sơ đồ']) { await own.getByRole('button', {name: mode, exact: true}).click(); assert.deepEqual(await all(), at, mode + ': nút không nhảy'); assert.equal(await own.locator('#gp-roots').evaluate(e => e.inert), mode === 'Lì xì'); }
      const y = async l => Math.round((await l.boundingBox()).y); await card('Cháu đích tôn').click(); const head = box.locator('h2'), ok = box.getByRole('button', {name: 'Lưu', exact: true}), was = [await y(head), await y(ok)]; await box.getByLabel('Đã mất').check(); assert.deepEqual([await y(head), await y(ok)], was); await box.getByLabel('Đã mất').uncheck(); await outside(); await box.waitFor({state: 'hidden'});
      await card('Con trưởng').click(); assert.deepEqual([await y(head), await y(ok)], was, 'người khác, bảng vẫn y chỗ'); await outside(); await box.waitFor({state: 'hidden'});
      const top = await y(card('Con thứ')); await own.getByRole('button', {name: 'Xưng hô 2 người'}).click(); await pair.waitFor(); assert.ok(Math.abs(await y(card('Con thứ')) - top) < 2, 'bật xưng hô cây đứng yên'); await pair.getByRole('button', {name: 'Thoát'}).click(); assert.ok(Math.abs(await y(card('Con thứ')) - top) < 2); await own.setViewportSize({width: 390, height: 844}); }
    // lọc: sơ đồ làm mờ người không khớp; danh sách chỉ còn người khớp, sắp xếp được, mở được người; xoá lọc
    const q = own.getByLabel('Tìm trong gia phả');
    await q.fill('chau dich'); await own.getByText('Khớp 1 / 7 người').waitFor();
    assert.equal(await own.locator('.gp-card:not(.is-off)').count(), 1);
    await card('Cháu đích tôn').click(); await box.getByLabel('Tên ở nhà, tên khác').fill('Tý'); await box.getByRole('button', {name: 'Lưu', exact: true}).click(); await box.waitFor({state: 'hidden'}); await own.locator('.gp-card', {hasText: /Tý\s*12\/03\/1990/}).waitFor();
    // số con đứng trước tên; đổi 1 người về số 1 thì người kia tự lùi
    const nameOf = name => card(name).locator('b').innerText(), rank = async (name, n) => { await card(name).click(); await box.locator('[name=rank]').fill(n); await box.getByRole('button', {name: 'Lưu', exact: true}).click(); await box.waitFor({state: 'hidden'}); };
    assert.equal(await nameOf('Con trưởng'), '1. CON TRƯỞNG'); await rank('Con thứ', '1'); await card('2. CON TRƯỞNG').waitFor(); assert.equal(await nameOf('Con thứ'), '1. CON THỨ'); await rank('Con trưởng', '1'); await card('2. CON THỨ').waitFor(); assert.ok((await own.locator('.gp-card b').allInnerTexts()).includes('BÀ HAI'), 'chưa ghi cha mẹ thì không có số');
    // Xem riêng 1 nhà: gốc là cặp vợ chồng đã chọn (bấm vào vợ cũng ra nhà đó), vẫn ghi đúng đời; rồi về cả cây. Xem ngang: con nằm bên phải
    const count = () => own.locator('.gp-card').count(), whole = await count(); await card('Con trưởng').click(); await box.getByRole('button', {name: 'Xem riêng nhà này'}).click(); await box.waitFor({state: 'hidden'}); await own.locator('#gp-whole').getByText('Đang xem nhà CON TRƯỞNG').waitFor();
    assert.ok(await count() < whole); assert.equal(await card('Con thứ').count(), 0); assert.equal(await card('Cháu đích tôn').count(), 1); assert.equal(await own.locator('.gp-gen').first().innerText(), 'Đời 2'); await own.getByRole('button', {name: 'Về cả cây'}).click(); assert.equal(await count(), whole);
    if (!await own.locator('#gp-flat').isVisible()) await own.getByRole('button', {name: 'Lọc', exact: true}).click(); await own.getByRole('button', {name: 'Xem ngang'}).click(); assert.equal(await count(), whole); const spot = async name => await card(name).boundingBox(), dad = await spot('Con trưởng'), kid = await spot('Cháu đích tôn'); assert.ok(kid.x > dad.x + dad.width, 'con nằm bên phải'); assert.equal(await own.evaluate(() => JSON.parse(localStorage.getItem('ktd-gia-pha-xem')).flat), true);
    await own.getByRole('button', {name: 'Xem ngang'}).click(); assert.ok((await spot('Cháu đích tôn')).y > (await spot('Con trưởng')).y); if (await own.locator('#gp-more').getAttribute('aria-expanded') === 'true') await own.getByRole('button', {name: 'Lọc', exact: true}).click();
    // Tách rời / Ghép sát: đổi khoảng cách, nhớ lựa chọn; ở Danh sách thì ẩn
    await own.getByRole('button', {name: 'Lọc', exact: true}).click(); const broad = () => own.locator('#gp-stage').evaluate(e => e.offsetWidth), tight = await broad(); await own.getByRole('button', {name: 'Tách rời'}).click(); assert.ok(await broad() > tight); assert.equal(await own.evaluate(() => JSON.parse(localStorage.getItem('ktd-gia-pha-xem')).space), 'roi'); await own.getByRole('button', {name: 'Ghép sát'}).click(); assert.equal(await broad(), tight); await own.getByRole('button', {name: 'Lọc', exact: true}).click();
    await own.getByRole('button', {name: 'Danh sách'}).click(); assert.equal(await own.locator('#gp-space').isVisible(), false);
    assert.equal(await own.locator('.gp-table tbody tr').count(), 1);
    await own.getByRole('button', {name: 'Lọc', exact: true}).click(); await own.getByRole('button', {name: 'Xoá lọc'}).click();
    assert.equal(await own.locator('.gp-table tbody tr').count(), 7);
    await own.getByLabel('Quan hệ').selectOption('dau'); await own.getByRole('button', {name: 'Lọc (1)'}).waitFor();
    assert.deepEqual((await own.locator('.gp-table td button').allTextContents()).sort(), ['BÀ CẢ', 'BÀ HAI']);
    await own.getByRole('button', {name: 'Xoá lọc'}).click();
    // xếp theo ngày mất, ngày giỗ: từ Sơ đồ chọn là sang Danh sách, chỉ kể người đã mất, không theo đời
    await own.getByRole('button', {name: 'Sơ đồ'}).click(); await own.getByLabel('Sắp xếp', {exact: true}).selectOption('mat'); await own.locator('.gp-table').waitFor();
    assert.equal(await own.locator('.gp-table tbody tr').count(), await own.locator('.gp-table tbody tr.is-gone').count()); assert.ok(await own.locator('.gp-table tbody tr').count() >= 1);
    await own.getByLabel('Sắp xếp', {exact: true}).selectOption('ten');
    assert.deepEqual((await own.locator('.gp-table td button').allTextContents()).slice(1, 3), ['BÀ CẢ', 'BÀ HAI'], 'xếp theo tên gọi');
    // bấm tiêu đề cột: tăng, bấm lại: giảm; người chưa ghi năm sinh đứng cuối; nhớ khi mở lại
    await own.setViewportSize({width: 1280, height: 900});
    const born = own.locator('.gp-table th', {has: own.getByRole('button', {name: 'Sinh'})}), firstName = () => own.locator('.gp-table td button').first().textContent();
    await born.getByRole('button').click(); assert.equal(await born.getAttribute('aria-sort'), 'ascending'); assert.equal(await firstName(), 'CHÁU ĐÍCH TÔN');
    await born.getByRole('button').click(); assert.equal(await born.getAttribute('aria-sort'), 'descending'); assert.equal(await firstName(), 'CHÁU ĐÍCH TÔN', 'ô trống vẫn đứng cuối');
    await own.getByRole('columnheader', {name: 'Họ tên'}).getByRole('button').click(); await own.getByRole('columnheader', {name: 'Họ tên'}).getByRole('button').click(); assert.equal(await firstName(), 'CON TRƯỞNG', 'tên Z đến A');
    await own.setViewportSize({width: 390, height: 844});
    await own.reload({waitUntil: 'domcontentloaded'}); await own.locator('.gp-table').waitFor(); assert.equal(await own.locator('.gp-table th[aria-sort=descending]').count(), 1, 'nhớ cột đang xếp');
    assert.equal(await own.getByLabel('Sắp xếp', {exact: true}).inputValue(), 'ten', 'nhớ cách xem và sắp xếp');
    await own.locator('.gp-table tr', {hasText: 'Con thứ'}).first().click(); await box.getByRole('button', {name: 'Xoá Con thứ'}).waitFor(); await outside(); await box.waitFor({state: 'hidden'});
    for (const width of [360, 390, 768, 1280, 1920]) { await own.setViewportSize({width, height: 844}); assert.ok(await own.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.gp-view').scrollWidth <= document.querySelector('.gp-view').clientWidth + 1), width + ': danh sách không tràn ngang'); }
    await own.setViewportSize({width: 390, height: 844});
    await own.getByRole('button', {name: 'Sơ đồ'}).click();
    await card('12/03/1990').click();
    await box.getByRole('button', {name: 'Xoá Cháu đích tôn'}).click();
    await own.locator('dialog.gd-ask').getByRole('button', {name: 'Xoá'}).click();
    await card('Cháu đích tôn').waitFor({state: 'detached'}); await box.waitFor({state: 'hidden'});
    // tên dài vẫn 1 dòng, không bị cắt, rê chuột không đổi chỗ; lăn chuột thu phóng
    await card('Con thứ').click(); await box.getByLabel('Họ tên').fill('NGUYỄN HOÀNG THỊ PHƯƠNG THẢO MẪU'); await save();
    const long = card('PHƯƠNG THẢO'), shape = () => long.locator('b').evaluate(e => [e.offsetHeight, e.offsetWidth, e.offsetTop, e.scrollWidth <= e.clientWidth + 1]);
    await own.mouse.move(2, 2); const still = await shape(); assert.ok(still[0] < 28 && still[3], 'tên 1 dòng, đủ chữ'); await long.hover(); assert.deepEqual(await shape(), still);
    const wide = async () => (await long.boundingBox()).width, was = await wide(); await own.mouse.wheel(0, 300); await own.waitForTimeout(80); assert.ok(await wide() < was * .8, 'lăn chuột thu nhỏ');
    await own.mouse.wheel(0, -300); await own.waitForTimeout(80); assert.ok(Math.abs(await wide() - was) < 2);
    for (const width of [360, 390, 768, 1280, 1440, 1920, 2560]) {
      await own.setViewportSize({width, height: width < 800 ? 844 : 900});
      assert.ok(await own.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1), width + ': trang không cuộn, chỉ sơ đồ cuộn');
      const small = await own.evaluate(() => [...document.querySelectorAll((innerWidth > 860 ? '' : '#private-side a,') + '.gp-bar button,.gp-filter :is(button,input:not([type=checkbox]),select,.gp-age)')].filter(e => e.checkVisibility() && e.getBoundingClientRect().height < (innerWidth > 860 ? 27.5 : 43.5)).length);
      assert.equal(small, 0, width + ': nút đủ to để chạm');
      await own.getByRole('button', {name: 'Xem cả cây'}).click();
      const inside = await own.evaluate(() => { const v = document.querySelector('.gp-view').getBoundingClientRect(); return [...document.querySelectorAll('.gp-card')].every(e => { const r = e.getBoundingClientRect(); return r.left >= v.left - 1 && r.right <= v.right + 1; }); });
      assert.ok(inside, width + ': Xem cả cây thấy đủ mọi người');
      await own.getByRole('button', {name: 'Phóng to', exact: true}).click();
    }
    // Lì xì: chọn mình 1 lần, danh sách tự ra; lưu trên máy chủ nên mở lại vẫn còn
    await own.setViewportSize({width: 390, height: 844}); await own.getByRole('button', {name: 'Lì xì', exact: true}).click(); const me = own.getByLabel('Người lì xì'); await me.selectOption({label: 'CON TRƯỞNG'}).catch(async () => me.selectOption(await me.locator('option', {hasText: 'CON TRƯỞNG'}).getAttribute('value'))); await own.locator('.gp-lixi').waitFor();
    assert.match(await own.locator('#gp-count').textContent(), /^\d+ người nhận, \d+ nhà$/); await own.reload({waitUntil: 'domcontentloaded'}); await own.locator('.gp-lixi tr[data-id] td:nth-child(2)').first().click(); await box.getByRole('button', {name: 'Không lưu'}).click(); await box.waitFor({state: 'hidden'});
    // số tiền và dấu đã đưa: lưu xong vẫn đứng ở ô đang gõ, chữ gõ dở không mất, bấm vào ô không mở bảng sửa
    const money = own.locator('[data-money]').first(), tick = own.locator('[data-done]').first(), saves = () => own.waitForResponse(r => r.url().endsWith('/gia-pha/data') && r.request().method() === 'POST'); await money.fill('200.000'); let sent = saves(); await money.press('Tab'); await sent; await own.getByText('tổng 200.000 đ').waitFor(); assert.equal(await money.inputValue(), '200');
    await own.route('**/gia-pha/data', async r => { await new Promise(ok => setTimeout(ok, 300)); await r.continue(); }); sent = saves(); await tick.click(); await money.click(); await money.pressSequentially('5'); await sent; await own.getByText(/đã đưa 1\//).waitFor(); assert.match(await money.inputValue(), /5/, 'chữ gõ dở còn nguyên'); assert.equal(await box.isVisible(), false);
    await money.fill('150'); sent = saves(); await money.press('Tab'); await sent; await own.unroute('**/gia-pha/data'); await own.getByText('tổng 150.000 đ').waitFor(); await own.reload({waitUntil: 'domcontentloaded'}); await own.getByText('tổng 150.000 đ').waitFor(); assert.equal(await tick.isChecked(), true);
    // nút mệnh giá: bấm là điền, bấm lại là bỏ; mỗi nút bấm không mở bảng sửa
    const note = own.locator('[data-note="500"]').first(); sent = saves(); await note.click(); await sent; await own.getByText('tổng 500.000 đ').waitFor(); assert.equal(await money.inputValue(), '500'); assert.equal(await note.getAttribute('aria-pressed'), 'true'); assert.equal(await box.isVisible(), false);
    sent = saves(); await note.click(); await sent; await own.getByText('tổng 0 đ').waitFor(); assert.equal(await money.inputValue(), ''); await money.fill('150'); sent = saves(); await money.press('Tab'); await sent; await own.getByText('tổng 150.000 đ').waitFor();
    // bật được cả 2 danh sách, luôn còn ít nhất 1
    const young = own.getByRole('button', {name: 'Em, con cháu', exact: true}), adult = own.getByRole('button', {name: 'Người lớn', exact: true}), on = async () => [await young.getAttribute('aria-pressed'), await adult.getAttribute('aria-pressed')].join(), rows = () => own.locator('.gp-lixi tr[data-id]').count(), few = await rows();
    await young.click(); assert.equal(await on(), 'true,false'); await adult.click(); await own.getByText('Đang gộp cả hai').waitFor(); assert.equal(await on(), 'true,true'); assert.ok(await rows() >= few); await own.reload({waitUntil: 'domcontentloaded'}); await own.getByText('Đang gộp cả hai').waitFor();
    await young.click(); await own.getByText('Không kèm anh chị').waitFor(); await own.reload({waitUntil: 'domcontentloaded'}); await own.getByText('Không kèm anh chị').waitFor(); await young.click(); await adult.click(); await own.getByText('tổng 150.000 đ').waitFor();
    for (const width of [390, 1280, 1920]) { await own.setViewportSize({width, height: 850}); assert.ok(await own.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#gp-view').scrollWidth <= document.querySelector('#gp-view').clientWidth), width + ': lì xì không tràn ngang'); }
    await own.getByRole('button', {name: 'Sơ đồ', exact: true}).click(); await own.locator('.gp-card').first().waitFor();
    // chuột phải vào 1 người: thêm con ngay, không phải mở bảng thông tin
    { const m = own.locator('.gd-quick'); await own.locator('.gp-card').first().click({button: 'right'}); await m.getByRole('menuitem', {name: 'Xưng hô với…'}).waitFor(); await m.getByRole('menuitem', {name: 'Xoá khỏi gia phả…'}).waitFor(); if (process.env.GD8_SHOTS) await own.screenshot({path: path.join(process.env.GD8_SHOTS, 'gp-menu.png')}); await m.getByRole('menuitem', {name: 'Thêm con trai'}).click(); await box.getByLabel('Họ tên').waitFor(); await own.keyboard.press('Escape'); }
    assert.deepEqual(errors, []);
  } finally {
    await own?.close();
    if (child.exitCode === null && child.signalCode === null) { const exited = new Promise(resolve => child.once('exit', resolve)); child.kill(); await exited; }
  }
};

cases['du-an-chung'] = async page => {
  // Dự án đang chọn dùng chung: chọn ở 1 trang thì các trang khác mở đúng dự án đó; link ?project= được ưu tiên
  const open = async (url, sel) => { await page.goto(url, {waitUntil: 'domcontentloaded'}); await page.locator(sel).waitFor({state: 'attached'}); };
  const value = (sel, want, name) => page.waitForFunction(([s, w]) => document.querySelector(s)?.value === w, [sel, want], {timeout: 10000}).catch(() => { throw new Error(name + ': chưa vào đúng dự án ' + want); });
  await open('/du-an', '#project-select option[value=pB]');
  await page.locator('#project-select').selectOption('pB');
  await page.waitForURL(/project=pB/);
  await open('/bang-trang', '#wb-project option[value=pB]'); await value('#wb-project', 'pB', 'Bảng trắng');
  assert.match(page.url(), /project=pB/);
  await open('/ban-ve-tu', '#bv-project option[value=pB]'); await value('#bv-project', 'pB', 'Bản vẽ tủ');
  await open('/chot-ma', '#project-filter'); await value('#project-filter', 'pB', 'Chốt mã');
  await open('/giao-viec', '#work-project-select option[value=pB]'); await value('#work-project-select', '', 'Giao việc giữ Tất cả dự án');
  await open('/', '#btn-add-task');
  await page.waitForFunction(() => AppState.calendars.find(c => c.id === AppState.activeCalendarId)?.ownerId === 'pB');
  // chọn giai đoạn dự án khác ở Lịch thì trang khác theo
  await page.evaluate(() => { AppState.activeCalendarId = 'c1'; saveToStorage(); });
  await open('/bang-trang', '#wb-project option[value=pB]'); await value('#wb-project', 'p1', 'Bảng trắng sau khi đổi ở Lịch');
  // link cũ ?p= / ?du-an= vẫn mở đúng
  await open('/bang-trang?p=pB', '#wb-project option[value=pB]'); await value('#wb-project', 'pB', 'Link cũ ?p=');
  await open('/ban-ve-tu?du-an=p1', '#bv-project option[value=p1]'); await value('#bv-project', 'p1', 'Link cũ ?du-an=');
};

cases['bang-trang'] = async (page, {browser}) => {
  // GĐ25.1 + 25.2: Giao diện Miro + Hình khối, Connector bắt điểm, Bút vẽ, Khung kéo vật con, Bình luận, Nhóm, Copy/Paste, Khoá, F5 giữ nguyên
  const shots = process.env.GD8_SHOTS;
  if (shots) await require('node:fs/promises').mkdir(shots, {recursive: true});
  const shot = name => shots && page.screenshot({path: path.join(shots, name)});
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('/bang-trang', {waitUntil: 'domcontentloaded'});

  // 25.1: Kiểm tra thanh công cụ Miro (không emoji, SVG 24x24 nét 1.75, title & aria-label đầy đủ)
  const uiCheck = await page.evaluate(() => {
    const tools = document.querySelector('.wb-tools');
    const svgs = [...tools.querySelectorAll('svg')];
    const btns = [...document.querySelectorAll('.wb-tools button, .wb-zoom button, #wb-btn-export, #wb-btn-share')];
    const hasEmoji = /\p{Extended_Pictographic}/u.test(tools.textContent + document.querySelector('.wb-zoom').textContent);
    const missingLabel = btns.filter(b => !b.getAttribute('title') || !b.getAttribute('aria-label')).length;
    const strokeOk = svgs.every(s => s.getAttribute('stroke-width') === '1.75' && s.getAttribute('viewBox') === '0 0 24 24');
    return {svgCount: svgs.length, hasEmoji, missingLabel, strokeOk};
  });
  assert.equal(uiCheck.hasEmoji, false, 'Không còn emoji trong thanh công cụ');
  assert.ok(uiCheck.svgCount >= 13, 'Đếm đủ icon SVG trong .wb-tools: ' + uiCheck.svgCount);
  assert.equal(uiCheck.missingLabel, 0, 'Mọi nút đều có title và aria-label');
  assert.equal(uiCheck.strokeOk, true, 'Tất cả SVG đồng nhất 24x24 stroke 1.75');

  const pid = await page.evaluate(async () => {
    const {project: p} = await GDHomeShell.api('/api/project-hub/project', {method: 'POST', body: {create: true, profile: {project: 'Căn hộ Mẫu A', stage: 'Thiết kế'}}});
    const link = await GDHomeShell.api('/api/surveys/link', {method: 'POST', body: {projectId: p.id, name: 'Căn hộ Mẫu A'}});
    await GDHomeShell.api('/api/survey/' + link.token, {method: 'POST', body: {answers: {dia_chi: 'Cầu Giấy, Hà Nội'}, submit: true}});
    return p.id;
  });
  await page.goto('/bang-trang?p=' + encodeURIComponent(pid), {waitUntil: 'domcontentloaded'});
  await page.locator('.wb-survey').waitFor();
  assert.match(await page.locator('.wb-survey').innerText(), /Cầu Giấy, Hà Nội/, 'Phiếu khảo sát tự vào bảng');

  // Đặt khung nhìn cố định (k=1) ở vùng trống bên phải phiếu khảo sát (x >= 700) để không đè lên phiếu khảo sát
  await page.evaluate(() => { GDBoard.state.view = {x: -620, y: 80, k: 1}; GDBoard.render(); });
  const scr = (wx, wy) => page.evaluate(([wx, wy]) => {
    const r = document.getElementById('wb-board').getBoundingClientRect(), v = GDBoard.state.view;
    return [r.left + v.x + wx * v.k, r.top + v.y + wy * v.k];
  }, [wx, wy]);

  // 1) Tạo Khung (Frame) chứa 1 Giấy ghi chú -> kéo Khung thì Ghi chú đi theo
  await page.locator('[data-tool="frame"]').click();
  {
    const [x0, y0] = await scr(740, 60), [x1, y1] = await scr(1160, 380);
    await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, {steps: 5}); await page.mouse.up();
  }
  await page.locator('[data-tool="note"]').click();
  {
    const [nx, ny] = await scr(900, 210);
    await page.mouse.move(nx - 20, ny);
    assert.equal(await page.locator('#wb-ghost').isHidden(), false, 'Hiện ghost preview theo chuột');
    await page.mouse.click(nx, ny);
    await page.keyboard.type('Ghi chú trong khung');
    await page.keyboard.press('Escape');
  }
  // Đổi màu ghi chú bằng bảng màu tròn >= 12 màu
  await page.locator('.wb-note').click();
  await page.locator('#wb-bar [data-bar="pop-fill"]').click();
  assert.ok(await page.locator('#wb-bar .wb-sw[data-color]').count() >= 12, 'Bảng màu >= 12 ô tròn');
  await page.locator('#wb-bar [data-color="#bbf7d0"]').click();
  await page.keyboard.press('Escape');

  const noteBeforeFrameDrag = await page.evaluate(() => { const n = GDBoard.state.items.find(i => i.t === 'note'); return {x: n.x, y: n.y}; });
  {
    const fh = await page.locator('.wb-frame-head').boundingBox();
    await page.mouse.move(fh.x + 20, fh.y + fh.height / 2);
    await page.mouse.down();
    await page.mouse.move(fh.x + 80, fh.y + fh.height / 2 + 40, {steps: 5});
    await page.mouse.up();
  }
  const noteAfterFrameDrag = await page.evaluate(() => { const n = GDBoard.state.items.find(i => i.t === 'note'); return {x: n.x, y: n.y}; });
  assert.equal(noteAfterFrameDrag.x - noteBeforeFrameDrag.x, 60, 'Kéo khung -> ghi chú bên trong đi theo trục X');
  assert.equal(noteAfterFrameDrag.y - noteBeforeFrameDrag.y, 40, 'Kéo khung -> ghi chú bên trong đi theo trục Y');

  // 2) Tạo hình chữ nhật + hình elip, nối Connector giữa 2 hình, kéo 1 hình -> điểm đầu Connector đổi theo
  await page.locator('[data-tool="shape"]').click();
  await page.locator('#wb-flyout [data-shape="rect"]').click();
  {
    const [x0, y0] = await scr(1280, 100), [x1, y1] = await scr(1440, 200);
    await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, {steps: 4}); await page.mouse.up();
  }
  await page.locator('[data-tool="shape"]').click();
  await page.locator('#wb-flyout [data-shape="ellipse"]').click();
  {
    const [x0, y0] = await scr(1600, 100), [x1, y1] = await scr(1760, 200);
    await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, {steps: 4}); await page.mouse.up();
  }
  await page.locator('[data-tool="line"]').click();
  {
    const [sx, sy] = await scr(1440, 150), [ex, ey] = await scr(1600, 150);
    await page.mouse.move(sx, sy); await page.mouse.down();
    await page.mouse.move(ex, ey, {steps: 6}); await page.mouse.up();
  }
  const connBefore = await page.evaluate(() => {
    const c = GDBoard.state.items.find(i => i.t === 'connector');
    return {from: c?.from, to: c?.to, p0: c?.pts?.[0]};
  });
  assert.ok(connBefore.from?.id && connBefore.to?.id, 'Connector tự bắt dính vào điểm neo của 2 hình: ' + JSON.stringify(connBefore));
  // Kéo hình chữ nhật xuống 70px -> điểm đầu connector đi theo
  {
    const [rx, ry] = await scr(1360, 150);
    await page.mouse.move(rx, ry); await page.mouse.down();
    await page.mouse.move(rx, ry + 70, {steps: 5}); await page.mouse.up();
  }
  const connAfter = await page.evaluate(() => GDBoard.state.items.find(i => i.t === 'connector').pts[0]);
  assert.ok(connAfter[1] > connBefore.p0[1] + 50, 'Kéo hình -> điểm đầu connector đổi theo: ' + JSON.stringify({before: connBefore.p0, after: connAfter}));

  // 3) Vẽ bút tay (pen)
  await page.locator('[data-tool="pen"]').click();
  await page.keyboard.press('Escape'); // đóng flyout, chọn lại pen
  await page.evaluate(() => GDBoard.setTool('pen'));
  {
    const [px, py] = await scr(1300, 340);
    await page.mouse.move(px, py); await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(px + i * 25, py + (i % 2 ? 18 : -18));
    await page.mouse.up();
  }
  assert.ok(await page.evaluate(() => GDBoard.state.items.some(i => i.t === 'pen' && i.pts.length >= 2)), 'Đã vẽ nét bút polyline');

  // 4) Nhóm 2 hình khối (Ctrl+G) rồi kéo 1 hình -> cả 2 hình cùng đi theo
  await page.evaluate(() => {
    GDBoard.setTool('select');
    const shapes = GDBoard.state.items.filter(i => i.t === 'shape');
    GDBoard.state.sel = new Set(shapes.map(s => s.id));
    GDBoard.render();
  });
  await page.keyboard.press('Control+g');
  const shapesBeforeGrpDrag = await page.evaluate(() => GDBoard.state.items.filter(i => i.t === 'shape').map(s => s.x));
  {
    const elipBox = await page.locator('.wb-shape[data-shape-kind="ellipse"]').boundingBox();
    await page.mouse.move(elipBox.x + elipBox.width / 2, elipBox.y + elipBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(elipBox.x + elipBox.width / 2 + 50, elipBox.y + elipBox.height / 2, {steps: 5});
    await page.mouse.up();
  }
  const shapesAfterGrpDrag = await page.evaluate(() => GDBoard.state.items.filter(i => i.t === 'shape').map(s => s.x));
  assert.equal(shapesAfterGrpDrag[0] - shapesBeforeGrpDrag[0], 50, 'Nhóm 2 đối tượng: kéo hình 2 thì hình 1 đi theo');
  assert.equal(shapesAfterGrpDrag[1] - shapesBeforeGrpDrag[1], 50, 'Nhóm 2 đối tượng: hình 2 dịch đúng 50px');

  // 5) Copy / Paste đối tượng (Ctrl+C -> Ctrl+V)
  const countBeforePaste = await page.evaluate(() => GDBoard.state.items.length);
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Control+v');
  await page.waitForFunction(n => GDBoard.state.items.length >= n + 2, countBeforePaste);

  // 6) Khoá đối tượng -> không kéo được và không xoá được
  await page.locator('.wb-note').click();
  await page.locator('#wb-bar [data-bar="lock"]').click();
  const lockedPos = await page.evaluate(() => { const n = GDBoard.state.items.find(i => i.t === 'note'); return {x: n.x, y: n.y, locked: n.locked}; });
  assert.equal(lockedPos.locked, true, 'Đã khoá ghi chú');
  {
    const nb = await page.locator('.wb-note').boundingBox();
    await page.mouse.move(nb.x + 30, nb.y + 30); await page.mouse.down();
    await page.mouse.move(nb.x + 150, nb.y + 100, {steps: 4}); await page.mouse.up();
  }
  await page.keyboard.press('Delete');
  const afterLockedDrag = await page.evaluate(() => { const n = GDBoard.state.items.find(i => i.t === 'note'); return {x: n?.x, y: n?.y}; });
  assert.deepEqual(afterLockedDrag, {x: lockedPos.x, y: lockedPos.y}, 'Đối tượng đã khoá không bị kéo hoặc xoá');

  // 7) Ghim bình luận & thêm ảnh
  await autoAccept(page, 'Kiểm tra ổ cắm sau kệ TV', 1);
  await page.locator('[data-tool="comment"]').click();
  { const [cmx, cmy] = await scr(1540, 380); await page.mouse.click(cmx, cmy); }
  await page.waitForFunction(() => GDBoard.state.items.some(i => i.t === 'comment'));
  await page.locator('#wb-comment-card [data-cm="resolve"]').click();
  assert.equal(await page.evaluate(() => GDBoard.state.items.find(i => i.t === 'comment').resolved), true, 'Đánh dấu bình luận đã xử lý');
  await page.locator('#wb-comment-card [data-cm="close"]').click();

  await page.locator('#wb-file').setInputFiles({name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(imageFixture, 'base64')});
  await page.waitForFunction(() => GDBoard.state.items.some(i => i.t === 'img'), null, {timeout: 15000});
  await page.locator('.wb-img img').waitFor();

  await page.locator('.wb-zoom [data-act="fit"]').click();
  await shot('25.2-bang-trang-1440.png');

  // 8) Chờ lưu xong, F5 tải lại trang -> mọi thứ còn nguyên vẹn
  await page.waitForFunction(() => document.getElementById('save-status').dataset.saveState === 'saved', null, {timeout: 10000});
  const countSaved = await page.evaluate(() => GDBoard.state.items.length);
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.locator('.wb-note').waitFor();
  const reloadState = await page.evaluate(() => {
    const types = [...new Set(GDBoard.state.items.map(i => i.t))].sort();
    const c = GDBoard.state.items.find(i => i.t === 'connector');
    const n = GDBoard.state.items.find(i => i.t === 'note');
    return {len: GDBoard.state.items.length, types, connAttached: !!(c?.from && c?.to), noteLocked: !!n?.locked};
  });
  assert.equal(reloadState.len, countSaved, 'F5 giữ nguyên số lượng đối tượng');
  assert.deepEqual(reloadState.types, ['comment', 'connector', 'frame', 'img', 'note', 'pen', 'shape', 'survey']);
  assert.equal(reloadState.connAttached, true, 'F5 giữ nguyên liên kết connector');
  assert.equal(reloadState.noteLocked, true, 'F5 giữ nguyên trạng thái khoá');

  // 9) GĐ25.3: Chèn Mẫu dựng sẵn ("Bàn giao hiện trạng"), Tìm kiếm Ctrl+F, Xuất PNG & PDF nhiều trang
  await page.locator('#wb-btn-tpl').click();
  await page.locator('#wb-flyout [data-tpl="handover"]').click();
  const totalFrames = await page.evaluate(() => GDBoard.state.items.filter(i => i.t === 'frame').length);
  assert.equal(totalFrames, 4, 'Đã thêm 3 khung từ mẫu Bàn giao hiện trạng (tổng 4 khung)');

  await page.keyboard.press('Control+f');
  await page.locator('#wb-search-input').fill('cấp thoát nước');
  assert.equal(await page.locator('#wb-search-count').innerText(), '1/1', 'Tìm đúng ghi chú cấp thoát nước');
  assert.equal(await page.locator('.wb-item.is-search-focus').count(), 1, 'Nhảy tới & tô sáng đối tượng tìm thấy');
  await page.locator('#wb-search-panel [data-srch="close"]').click();

  const expInfo = await page.evaluate(async () => {
    const pngAll = await GDBoard.exportPngAll();
    const pngFrame = await GDBoard.exportPngFrame();
    const pdf = await GDBoard.exportPdf();
    const head = new TextDecoder().decode(new Uint8Array(await pdf.blob.slice(0, 8).arrayBuffer()));
    const tail = new TextDecoder().decode(new Uint8Array(await pdf.blob.slice(pdf.blob.size - 12).arrayBuffer()));
    const fullText = new TextDecoder('latin1').decode(new Uint8Array(await pdf.blob.arrayBuffer()));
    return {pngAll, pngFrame, pdfPages: pdf.pages, pdfSize: pdf.size, head, tail, hasCount: fullText.includes('/Count ' + pdf.pages)};
  });
  assert.ok(expInfo.pngAll.width > 300 && expInfo.pngAll.size > 2000, 'Xuất PNG cả bảng hợp lệ');
  assert.ok(expInfo.pngFrame.width > 300 && expInfo.pngFrame.size > 1000, 'Xuất PNG khung hợp lệ');
  assert.equal(expInfo.pdfPages, 4, 'Xuất PDF mỗi khung 1 trang (4 trang)');
  assert.ok(expInfo.head.startsWith('%PDF-1.4') && expInfo.tail.includes('%%EOF') && expInfo.hasCount, 'File PDF chuẩn hợp lệ');

  // 10) GĐ25.3: Chia sẻ link chỉ xem /bang-trang/xem/<token> cho KTV/thợ không cần đăng nhập + Thu hồi
  await page.waitForFunction(() => document.getElementById('save-status').dataset.saveState === 'saved', null, {timeout: 10000});
  await page.locator('#wb-btn-share').click();
  await page.locator('#wb-flyout [data-share="create-token"]').click();
  await page.locator('#wb-share-link-inp').waitFor();
  const shareUrl = await page.locator('#wb-share-link-inp').inputValue();
  assert.match(shareUrl, /\/bang-trang\/xem\/[A-Za-z0-9_-]{20,}$/, 'Tạo link chỉ xem hợp lệ');

  const anonCtx = await browser.newContext({viewport: {width: 1280, height: 800}});
  const anonPage = await anonCtx.newPage();
  try {
    await anonPage.goto(shareUrl, {waitUntil: 'domcontentloaded'});
    await anonPage.locator('.wb-note').first().waitFor();
    assert.match(await anonPage.locator('#wb-readonly-badge').innerText(), /Chỉ xem · Căn hộ Mẫu A/);
    assert.equal(await anonPage.locator('#wb-tools').isVisible(), false, 'Trang chỉ xem ẩn thanh công cụ sửa');
    await anonPage.waitForFunction(() => { const im = document.querySelector('.wb-img img'); return im && im.complete && im.naturalWidth > 0; }, null, {timeout: 10000});
    // Thử pan & xem ảnh lớn ở trang chỉ xem
    const vx0 = await anonPage.evaluate(() => GDBoard.state.view.x);
    await anonPage.mouse.move(400, 400); await anonPage.mouse.down(); await anonPage.mouse.move(520, 440, {steps: 4}); await anonPage.mouse.up();
    assert.notEqual(await anonPage.evaluate(() => GDBoard.state.view.x), vx0, 'Trang chỉ xem pan mượt');
    const nBeforeDel = await anonPage.evaluate(() => GDBoard.state.items.length);
    await anonPage.keyboard.press('Delete');
    assert.equal(await anonPage.evaluate(() => GDBoard.state.items.length), nBeforeDel, 'Trang chỉ xem không xoá được');
    await shot('25.3-bang-trang-1440.png');
    if (shots) await anonPage.screenshot({path: path.join(shots, '25.3-bang-trang-xem-readonly.png')});

    // Chủ bảng bấm Thu hồi -> trang chỉ xem mất hiệu lực ngay
    await page.locator('#wb-flyout [data-share="revoke-token"]').click();
    await page.locator('#wb-flyout [data-share="create-token"]').waitFor();
    await anonPage.reload({waitUntil: 'domcontentloaded'});
    await anonPage.waitForFunction(() => document.getElementById('wb-readonly-badge').textContent.includes('không khả dụng'));
  } finally {
    await anonCtx.close();
  }
  await page.keyboard.press('Escape');

  // 11) GĐ25.4: Nhiều tab (tab sạch tự tải lại khi focus & server mới hơn) + Phiếu khảo sát tự cập nhật
  const tab2Ctx = await browser.newContext({baseURL: new URL(page.url()).origin, viewport: {width: 1280, height: 800}});
  const tab2 = await tab2Ctx.newPage();
  try {
    await tab2.goto('/bang-trang?p=' + encodeURIComponent(pid), {waitUntil: 'domcontentloaded'});
    await tab2.locator('.wb-note').first().waitFor();
    await tab2.evaluate(async p => {
      const cur = GDBoard.state.items;
      await GDHomeShell.api('/api/boards/' + encodeURIComponent(p), {
        method: 'POST',
        body: {items: [...cur, {id: 'note-tab2', t: 'note', x: -200, y: 500, w: 220, h: 180, text: 'Ghi chú từ Tab 2', color: '#fed7aa'}], baseAt: GDBoard.state.updatedAt}
      });
    }, pid);
    // Focus lại tab 1 (đang sạch, không có thay đổi chưa lưu) -> tự tải bản mới nhất
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => GDBoard.state.items.some(i => i.id === 'note-tab2'), null, {timeout: 6000});
  } finally {
    await tab2Ctx.close();
  }

  // Cập nhật câu trả lời phiếu khảo sát -> mở lại bảng tự đồng bộ nội dung mới, không nhân đôi
  await page.evaluate(async p => {
    const link = await GDHomeShell.api('/api/surveys/link', {method: 'POST', body: {projectId: p, name: 'Căn hộ Mẫu A'}});
    await GDHomeShell.api('/api/survey/' + link.token, {method: 'POST', body: {answers: {dia_chi: 'Thanh Xuân, Hà Nội'}, submit: true}});
  }, pid);
  await page.goto('/bang-trang?p=' + encodeURIComponent(pid), {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => document.querySelector('.wb-survey')?.innerText.includes('Thanh Xuân, Hà Nội'));
  assert.equal(await page.locator('.wb-survey').count(), 1, 'Phiếu khảo sát tự đồng bộ, không nhân đôi');

  // Kiểm tra đủ các kích thước 1280 / 1920 / 2560 / 390
  for (const width of [1280, 1920, 2560]) {
    await page.setViewportSize({width, height: 900});
    await page.goto('/bang-trang?p=' + encodeURIComponent(pid), {waitUntil: 'domcontentloaded'});
    await page.locator('.wb-note').first().waitFor();
    assert.equal(await page.locator('.wb-survey').count(), 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Không tràn ngang ở ' + width);
  }
  await page.setViewportSize({width: 390, height: 844});
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.locator('.wb-note').first().waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Không tràn ngang ở 390px');
  await shot('25.4-bang-trang-390.png');

  // 12) GĐ25.4: Hiệu năng 1000 đối tượng – kéo 1 đối tượng giữ nguyên 999 DOM node khác & zoom mượt
  await page.setViewportSize({width: 1440, height: 900});
  const perf = await page.evaluate(() => {
    const bulk = [];
    for (let i = 0; i < 1000; i++) {
      const col = i % 40, row = Math.floor(i / 40);
      if (i % 5 === 0) bulk.push({id: 'pf-s-' + i, t: 'shape', shape: 'round', x: col * 220, y: row * 180, w: 180, h: 120, text: 'Hình ' + i, color: '#bfdbfe', borderColor: '#1e293b', borderWidth: 2});
      else bulk.push({id: 'pf-n-' + i, t: 'note', x: col * 220, y: row * 180, w: 180, h: 140, text: 'Ghi chú #' + i, color: '#fde68a'});
    }
    GDBoard.state.items = bulk;
    GDBoard.render();
    const keepNode = document.querySelector('[data-id="pf-n-999"]');
    const t0 = performance.now();
    for (let step = 1; step <= 10; step++) {
      bulk[1].x += 8;
      GDBoard.render();
    }
    const dragAvgMs = (performance.now() - t0) / 10;
    const sameNode = keepNode === document.querySelector('[data-id="pf-n-999"]') && keepNode.isConnected;
    return {count: document.querySelectorAll('.wb-item').length, dragAvgMs, sameNode};
  });
  assert.equal(perf.count, 1000, 'Hiển thị đủ 1000 đối tượng');
  assert.equal(perf.sameNode, true, 'Đối chiếu DOM từng phần: không dựng lại 999 node không đổi');
  assert.ok(perf.dragAvgMs < 25, '1000 đối tượng kéo mượt (<25ms/khung hình): ' + perf.dragAvgMs.toFixed(2) + 'ms');
  // Lăn chuột zoom trên bảng 1000 đối tượng
  await page.mouse.move(720, 450);
  const tZoom0 = Date.now();
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, -120);
  assert.ok(Date.now() - tZoom0 < 1500, 'Lăn chuột zoom 1000 đối tượng phản hồi tức thì');
  await shot('25.4-bang-trang-1000-items.png');
};

cases['so-do'] = async page => {
  // GĐ26.1: Nhiều bảng mỗi dự án, hộp chọn chế độ (Bảng trắng / Sơ đồ tư duy), bảo toàn bảng cũ & toast 390px trên thanh đáy
  const shots = process.env.GD8_SHOTS;
  if (shots) await require('node:fs/promises').mkdir(shots, {recursive: true});
  const shot = name => shots && page.screenshot({path: path.join(shots, name)});

  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('/bang-trang', {waitUntil: 'domcontentloaded'});

  // Tạo dự án & ghi trước dữ liệu kiểu cũ vào /api/boards/<pid>
  const pid = await page.evaluate(async () => {
    const {project: p} = await GDHomeShell.api('/api/project-hub/project', {
      method: 'POST',
      body: {create: true, profile: {project: 'Dự án Quy trình Mẫu', stage: 'Thiết kế'}}
    });
    await GDHomeShell.api('/api/boards/' + encodeURIComponent(p.id), {
      method: 'POST',
      body: {items: [{id: 'nt-legacy', t: 'note', x: 120, y: 100, w: 220, h: 180, text: 'Ghi chú bảng mặc định cũ', color: '#fde68a'}]}
    });
    return p.id;
  });

  await page.goto('/bang-trang?p=' + encodeURIComponent(pid), {waitUntil: 'domcontentloaded'});
  await page.locator('.wb-note').waitFor();
  assert.match(await page.locator('.wb-note').innerText(), /Ghi chú bảng mặc định cũ/, 'Bảng mặc định cũ được giữ nguyên');
  assert.equal(await page.locator('#wb-board-picker').isHidden(), false, 'Hiện nút chọn danh sách bảng');
  // Nút chuyển chế độ luôn thấy trên thanh trên: chưa có sơ đồ thì mở hộp tạo với Sơ đồ tư duy chọn sẵn
  assert.equal(await page.locator('#wb-mode-switch [data-switch-mode=whiteboard]').getAttribute('aria-pressed'), 'true');
  await page.locator('#wb-mode-switch [data-switch-mode=mindmap]').click();
  await page.locator('#wb-new-dlg[open] [data-new-mode=mindmap].is-on').waitFor();
  await page.locator('#wb-new-dlg [data-new-cancel]').click();
  // Ô chọn dự án: dự án đã Hoàn thành không hiện (trừ dự án đang mở)
  await page.evaluate(() => GDHomeShell.api('/api/project-hub/project', {method: 'POST', body: {create: true, profile: {project: 'Nhà đã bàn giao', stage: 'Hoàn thành'}}}));
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.locator('.wb-note').waitFor();
  const names = await page.$$eval('#wb-project option', o => o.map(x => x.textContent));
  assert.ok(names.includes('Dự án Quy trình Mẫu') && !names.includes('Nhà đã bàn giao'), 'Chỉ dự án đang làm: ' + names);

  // Mở hộp + Bảng mới -> chọn chế độ Sơ đồ tư duy
  await page.locator('#wb-btn-new-board').click();
  await page.locator('#wb-new-dlg[open]').waitFor();
  await page.locator('#wb-new-dlg [data-new-mode="mindmap"]').click();
  await page.locator('#wb-new-name').fill('QT THIẾT KẾ – THI CÔNG');
  await page.locator('#wb-new-submit').click();

  await page.waitForFunction(() => document.body.classList.contains('is-mindmap') && GDBoard.state.mode === 'mindmap');
  assert.match(page.url(), /[?&]b=b-/, 'URL cập nhật mã bảng mới');
  assert.match(await page.locator('#wb-board-picker').innerText(), /QT THIẾT KẾ – THI CÔNG/, 'Header hiển thị tên bảng sơ đồ tư duy');
  assert.equal(await page.locator('.mm-node.is-root').count(), 1, 'Hiển thị chủ đề gốc sơ đồ tư duy');
  const mmBid = await page.evaluate(() => GDBoard.state.bid);

  // Tạo thêm 1 bảng trắng phụ -> đổi tên -> chuyển về bảng mặc định -> xoá bảng phụ
  await page.locator('#wb-btn-new-board').click();
  await page.locator('#wb-new-dlg[open]').waitFor();
  await page.locator('#wb-new-dlg [data-new-mode="whiteboard"]').click();
  await page.locator('#wb-new-name').fill('Bảng trắng phụ');
  await page.locator('#wb-new-submit').click();
  await page.waitForFunction(() => GDBoard.state.mode === 'whiteboard' && GDBoard.state.boardName === 'Bảng trắng phụ');
  const subWbBid = await page.evaluate(() => GDBoard.state.bid);

  await autoAccept(page, 'Bảng mặt bằng phụ', 1);
  await page.locator('#wb-board-picker').click();
  assert.equal(await page.locator('#wb-flyout .wb-board-row').count(), 3, 'Danh sách có đủ 3 bảng');
  await page.locator(`#wb-flyout [data-board-rename="${subWbBid}"]`).click();
  await page.waitForFunction(() => GDBoard.state.boardName === 'Bảng mặt bằng phụ');

  // Chuyển lại về bảng mặc định -> ghi chú cũ còn nguyên
  await page.locator('#wb-board-picker').click();
  await page.locator('#wb-flyout [data-board-open="default"]').click();
  await page.locator('.wb-note').waitFor();
  assert.match(await page.locator('.wb-note').innerText(), /Ghi chú bảng mặc định cũ/, 'Quay lại bảng mặc định không mất dữ liệu');

  // Xoá bảng phụ
  await autoAccept(page, null, 1);
  await page.locator('#wb-board-picker').click();
  await page.locator(`#wb-flyout [data-board-del="${subWbBid}"]`).click();
  await page.waitForFunction(() => GDBoard.state.boards.length === 2);

  // Kiểm tra trên điện thoại 390px: toast thông báo nằm TRÊN thanh công cụ dưới đáy (.wb-tools & .wb-zoom)
  await page.setViewportSize({width: 390, height: 844});
  await page.evaluate(() => GDHomeShell.toast('Đã lưu bảng thành công trên điện thoại'));
  await page.locator('.toast-notification.show').waitFor();
  const toastPos = await page.evaluate(() => {
    const t = document.querySelector('.toast-notification').getBoundingClientRect();
    const tools = document.getElementById('wb-tools').getBoundingClientRect();
    const zoom = document.getElementById('wb-zoom-bar').getBoundingClientRect();
    return {toastBottom: Math.round(t.bottom), toolsTop: Math.round(tools.top), zoomTop: Math.round(zoom.top)};
  });
  assert.ok(toastPos.toastBottom <= toastPos.toolsTop, 'Toast 390px nằm trên thanh công cụ đáy: ' + JSON.stringify(toastPos));
  await shot('26.1-toast-390.png');

  // Mở lại bảng Sơ đồ tư duy để kiểm tra GĐ26.2 & 26.3 đầy đủ
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto(`/bang-trang?p=${encodeURIComponent(pid)}&b=${encodeURIComponent(mmBid)}`, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => GDBoard.state.mode === 'mindmap');
  await page.locator('.mm-node.is-root').waitFor();
  await page.locator('#mm-toolbar').waitFor();
  await page.locator('#mm-panel').waitFor();
  assert.equal(await page.locator('#mm-panel .mm-tab').count(), 3, 'Thanh Format có đủ 3 tab Style / Pitch / Map');
  assert.equal(await page.evaluate(() => document.body.classList.contains('is-mm-dark')), true, 'Mặc định theme Islands dùng giao diện tối');
  assert.match(await page.locator('#mm-topic-count').innerText(), /Chủ đề:\s*\d+/, 'Góc phải dưới hiển thị số lượng chủ đề');

  // 1) Gõ chủ đề trung tâm -> Tab x3, Enter x2
  const countBefore = await page.evaluate(() => GDBoard.state.mmLayout.totalCount);
  await page.locator('.mm-node.is-root').click();
  await page.keyboard.press('F2');
  await page.keyboard.type('QT THIẾT KẾ – THI CÔNG 2026');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => GDBoard.state.mindmap.root.text === 'QT THIẾT KẾ – THI CÔNG 2026');

  // Tab x3 tạo chuỗi con 3 cấp: Mốc A -> Cấp 2 -> Cấp 3
  await page.keyboard.press('Tab');
  await page.keyboard.type('MỐC KHẢO SÁT');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Đo vẽ kích thước');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Cao độ dầm trần');
  await page.keyboard.press('Enter');
  // Enter x2 tạo 2 chủ đề ngang hàng cùng cấp 3
  await page.keyboard.press('Enter');
  await page.keyboard.type('Vị trí hộp kỹ thuật');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Đầu chờ điện nước');
  await page.keyboard.press('Enter');

  const countAfterKeys = await page.evaluate(() => GDBoard.state.mmLayout.totalCount);
  assert.equal(countAfterKeys, countBefore + 5, 'Tab x3 + Enter x2 thêm đúng 5 chủ đề mới');

  // 2) Đổi cấu trúc (Mind Map -> Logic -> Org -> Tree -> Fishbone -> Timeline)
  await page.locator('#mm-panel [data-mm-tab="map"]').click();
  for (const lay of ['mindmap', 'logic', 'org', 'tree', 'fishbone', 'timeline']) {
    await page.locator(`#mm-panel [data-mm-layout="${lay}"]`).click();
    await page.waitForFunction(l => GDBoard.state.mindmap.mapStyle.layout === l, lay);
  }
  assert.ok(await page.locator('.mm-svg line').count() >= 1, 'Bố cục Timeline có trục ngang');

  // 3) Đổi Color Theme (sáng -> tối -> Islands) và kiểm tra giao diện tối tự theo theme
  await page.locator('#mm-panel [data-mm-theme="terracotta"]').click();
  await page.waitForFunction(() => !document.body.classList.contains('is-mm-dark'));
  await page.locator('#mm-panel [data-mm-theme="midnight"]').click();
  await page.waitForFunction(() => document.body.classList.contains('is-mm-dark'));
  await page.locator('#mm-panel [data-mm-theme="islands"]').click();
  await page.waitForFunction(() => document.body.classList.contains('is-mm-dark') && GDBoard.state.mindmap.mapStyle.theme === 'islands');

  // 4) Marker, Style tab, Boundary, Summary
  const firstChildId = await page.evaluate(() => GDBoard.state.mindmap.root.children[0].id);
  const lastChildId = await page.evaluate(() => GDBoard.state.mindmap.root.children.at(-1).id);
  await page.locator(`.mm-node[data-mm-id="${firstChildId}"]`).click();
  await page.locator('#mm-toolbar [data-mm-tb="marker"]').click();
  await page.locator('#wb-flyout [data-mm-marker="dot-red"]').click();
  assert.equal(await page.locator(`.mm-node[data-mm-id="${firstChildId}"] .mm-mk`).count(), 1, 'Gắn chấm đỏ đánh dấu thành công');

  await page.locator('#mm-panel [data-mm-tab="style"]').click();
  await page.locator('#mm-panel [data-mm-st-shape="pill"]').click();
  assert.equal(await page.evaluate(id => GDBoard.state.mindmap.root.children.find(c => c.id === id)?.style?.shape, firstChildId), 'pill');

  // 5) Thêm Relationship giữa 2 chủ đề
  await page.locator(`.mm-node[data-mm-id="${firstChildId}"]`).click();
  await page.locator('#mm-toolbar [data-mm-tb="rel"]').click();
  await page.locator(`.mm-node[data-mm-id="${lastChildId}"]`).click();
  assert.equal(await page.locator('.mm-rel-hit').count(), 1, 'Đã tạo đường quan hệ nét đứt cong');
  assert.equal(await page.locator('.mm-rel-label').count(), 1, 'Đường quan hệ có nhãn');

  // 6) Gập nhánh có con (MỐC KHẢO SÁT) bằng phím /
  await page.locator(`.mm-node[data-mm-id="${lastChildId}"]`).click();
  const visBeforeFold = await page.locator('.mm-node').count();
  await page.keyboard.press('/');
  const visAfterFold = await page.locator('.mm-node').count();
  assert.ok(visAfterFold < visBeforeFold, `Gập nhánh làm ẩn các chủ đề con (${visBeforeFold} -> ${visAfterFold})`);
  assert.equal(await page.locator(`.mm-node[data-mm-id="${lastChildId}"] .mm-fold-btn.is-folded`).count(), 1, 'Hiện huy hiệu số chủ đề bị gập');

  // 7) Đợi lưu xong -> F5 reload -> kiểm tra dữ liệu còn nguyên 100%
  await page.waitForFunction(() => document.getElementById('save-status')?.classList.contains('is-saved') && !GDBoard.state.dirty, null, {timeout: 6000});
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => GDBoard.state.mode === 'mindmap');
  await page.locator('.mm-node.is-root').waitFor();
  const afterReload = await page.evaluate(() => ({
    rootText: GDBoard.state.mindmap.root.text,
    layout: GDBoard.state.mindmap.mapStyle.layout,
    theme: GDBoard.state.mindmap.mapStyle.theme,
    rels: GDBoard.state.mindmap.relationships.length,
    folded: GDBoard.state.mindmap.root.children.at(-1)?.collapsed === true,
    total: GDBoard.state.mmLayout.totalCount
  }));
  assert.equal(afterReload.rootText, 'QT THIẾT KẾ – THI CÔNG 2026', 'F5 giữ nguyên chủ đề gốc');
  assert.equal(afterReload.layout, 'timeline', 'F5 giữ nguyên bố cục Timeline');
  assert.equal(afterReload.theme, 'islands', 'F5 giữ nguyên Color Theme Islands');
  assert.equal(afterReload.rels, 1, 'F5 giữ nguyên đường Relationship');
  assert.equal(afterReload.folded, true, 'F5 giữ nguyên trạng thái gập nhánh');
  assert.equal(afterReload.total, countAfterKeys, 'F5 giữ nguyên toàn bộ số lượng chủ đề');

  // 8) ZEN mode & Pitch mode
  await page.locator('#mm-toolbar [data-mm-tb="zen"]').click();
  await page.locator('#mm-zen-exit').waitFor();
  assert.equal(await page.evaluate(() => document.body.classList.contains('is-mm-zen')), true, 'Bật chế độ ZEN');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.body.classList.contains('is-mm-zen')), false, 'Esc thoát chế độ ZEN');

  await page.locator('#mm-toolbar [data-mm-tb="pitch"]').click();
  await page.locator('#wb-present-bar').waitFor();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(() => GDBoard.state.mmPitchIdx), 1, 'Pitch chuyển sang chủ đề tiếp theo');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => GDBoard.state.mmPitchIdx), -1, 'Esc thoát Pitch');

  // 9) Nhập Markdown dàn ý 3 cấp -> kiểm tra dựng đúng cấu trúc cây 3 cấp
  await page.locator('#mm-toolbar [data-mm-tb="insert"]').click();
  await page.locator('#wb-flyout [data-mm-act="md-outline"]').click();
  await page.locator('#mm-md-text').waitFor();
  const mdSample = [
    'QUY TRÌNH DỰ ÁN',
    '  - Giai đoạn 1: Khảo sát',
    '    - Đo đạc hiện trạng',
    '      - Kiểm tra dầm cột',
    '      - Kiểm tra đường ống',
    '    - Chụp ảnh thực tế',
    '  - Giai đoạn 2: Thiết kế',
    '    - Mặt bằng công năng 2D',
    '    - Phối cảnh 3D'
  ].join('\n');
  await page.locator('#mm-md-text').fill(mdSample);
  await page.locator('#mm-md-apply').click();
  const mdTree = await page.evaluate(() => {
    const r = GDBoard.state.mindmap.root;
    return {
      root: r.text,
      lv1: r.children.map(c => c.text),
      lv2Of0: r.children[0].children.map(c => c.text),
      lv3Of00: r.children[0].children[0].children.map(c => c.text),
      total: GDBoard.state.mmLayout.totalCount
    };
  });
  assert.equal(mdTree.root, 'QUY TRÌNH DỰ ÁN');
  assert.deepEqual(mdTree.lv1, ['Giai đoạn 1: Khảo sát', 'Giai đoạn 2: Thiết kế']);
  assert.deepEqual(mdTree.lv2Of0, ['Đo đạc hiện trạng', 'Chụp ảnh thực tế']);
  assert.deepEqual(mdTree.lv3Of00, ['Kiểm tra dầm cột', 'Kiểm tra đường ống']);
  assert.equal(mdTree.total, 9, 'Dàn ý Markdown 3 cấp tạo đúng 9 chủ đề');

  // 10) Kiểm tra đọc tệp .xmind (ZIP chứa content.json) & Xuất PNG / PDF
  const xmindCheck = await page.evaluate(async () => {
    const contentJson = JSON.stringify([{
      rootTopic: {
        id: 'xr', title: 'SƠ ĐỒ XMIND TEST', structureClass: 'org.xmind.ui.timeline.horizontal',
        children: {attached: [
          {id: 'x1', title: 'Nhánh X1', children: {attached: [{id: 'x1a', title: 'Con X1A'}]}},
          {id: 'x2', title: 'Nhánh X2'}
        ]}
      },
      relationships: [{end1Id: 'x1', end2Id: 'x2', title: 'Liên kết Xmind'}]
    }]);
    // Tự đóng gói 1 file ZIP store (method 0) hợp lệ chứa content.json
    const nameBytes = new TextEncoder().encode('content.json');
    const dataBytes = new TextEncoder().encode(contentJson);
    const localLen = 30 + nameBytes.length + dataBytes.length;
    const cdLen = 46 + nameBytes.length;
    const buf = new ArrayBuffer(localLen + cdLen + 22);
    const dv = new DataView(buf), u8 = new Uint8Array(buf);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(8, 0, true);
    dv.setUint32(18, dataBytes.length, true); dv.setUint32(22, dataBytes.length, true);
    dv.setUint16(26, nameBytes.length, true);
    u8.set(nameBytes, 30); u8.set(dataBytes, 30 + nameBytes.length);
    let o = localLen;
    dv.setUint32(o, 0x02014b50, true); dv.setUint16(o + 10, 0, true);
    dv.setUint32(o + 20, dataBytes.length, true); dv.setUint32(o + 24, dataBytes.length, true);
    dv.setUint16(o + 28, nameBytes.length, true); dv.setUint32(o + 42, 0, true);
    u8.set(nameBytes, o + 46);
    o += cdLen;
    dv.setUint32(o, 0x06054b50, true); dv.setUint16(o + 10, 1, true);
    dv.setUint32(o + 12, cdLen, true); dv.setUint32(o + 16, localLen, true);
    const parsed = await GDBoardCore.parseXmindBuffer(buf);
    const png = await GDBoard.exportPngAll();
    const pdf = await GDBoard.exportPdf();
    const pdfHead = new TextDecoder().decode(new Uint8Array(await pdf.blob.slice(0, 8).arrayBuffer()));
    return {root: parsed.root.text, layout: parsed.mapStyle.layout, rels: parsed.relationships.length, pngW: png.width, pdfHead};
  });
  assert.equal(xmindCheck.root, 'SƠ ĐỒ XMIND TEST');
  assert.equal(xmindCheck.layout, 'timeline');
  assert.equal(xmindCheck.rels, 1);
  assert.ok(xmindCheck.pngW > 200, 'Xuất PNG sơ đồ tư duy hợp lệ');
  assert.equal(xmindCheck.pdfHead, '%PDF-1.4', 'Xuất PDF sơ đồ tư duy chuẩn PDF 1.4');

  // 11) Nạp mẫu QT Thiết kế – Thi công (kiểu ảnh mẫu Xmind) & chụp đủ 5 kích thước 1280/1440/1920/2560/390
  await page.evaluate(() => {
    GDBoard.state.mindmap = GDBoardCore.buildProcessSampleMindmap(() => Math.random().toString(36).slice(2, 8));
    GDBoard.state.mmSel = 'root';
    GDBoard.state.mmTab = 'map';
    GDBoard.state.mmFormatOpen = true;
    GDBoard.fit();
  });
  for (const [w, h, fname] of [
    [1280, 800, '26.3-so-do-1280.png'],
    [1440, 900, '26.3-so-do-1440.png'],
    [1920, 1080, '26.3-so-do-1920.png'],
    [2560, 1440, '26.3-so-do-2560.png'],
    [390, 844, '26.3-so-do-390.png']
  ]) {
    await page.setViewportSize({width: w, height: h});
    await page.evaluate(ww => { GDBoard.state.mmFormatOpen = ww >= 1024; GDBoard.fit(); }, w);
    await page.waitForTimeout(150);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Sơ đồ tư duy không tràn ngang ở ${w}px`);
    await shot(fname);
  }
};
