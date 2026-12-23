const { test } = require('node:test');
const assert = require('node:assert/strict');

test('GistStore: thay đổi đến lúc đang gửi vẫn được gửi tiếp', async () => {
  const { GistStore } = require('../server');
  const local = { init:async () => {}, put:async () => {}, get:async () => null };
  const gist = new GistStore('token','gist-id',local);
  const sent = [];
  let release;
  gist.api = async (method,url,body) => {
    sent.push(Object.keys(body.files));
    if (sent.length === 1) await new Promise(resolve => { release = resolve; });
    return {};
  };
  await gist.put('a@example.com',{v:1});
  const first = gist.flush();              // lượt 1 bắt đầu và đang treo
  await new Promise(resolve => setImmediate(resolve));
  await gist.put('b@example.com',{v:2});  // đến trong lúc đang gửi
  await new Promise(resolve => setTimeout(resolve,1700)); // hẹn giờ 1,5 s nổ khi lượt 1 vẫn đang gửi
  release();
  await first;
  await new Promise(resolve => setTimeout(resolve,1700));
  clearTimeout(gist.timer);
  assert.equal(sent.length,2,'phải có lượt gửi thứ hai');
  assert.deepEqual(sent[1],['user-b_at_example.com.json']);
  assert.equal(gist.dirty.size,0);
});

test('GistStore: GitHub hết hạn mức -> Chốt mã vẫn lưu được (giữ chờ), không gọi GitHub tới giờ mở lại', async () => {
  const { GistStore } = require('../server');
  const local = { init:async () => {}, put:async () => {}, get:async () => null };
  const gist = new GistStore('token','gist-id',local);
  let calls = 0;
  gist.api = async () => {
    calls++;
    throw Object.assign(new Error('GitHub Gist HTTP 403: API rate limit exceeded'),{upstreamStatus:403,rateLimited:true,resetAt:Date.now() + 3600000});
  };
  await gist.putMaterials([['materials',{v:1}]]);          // không ném lỗi
  await gist.putMaterials([['materials',{v:2}]]);          // đang khoá: không gọi GitHub nữa
  await gist.flush();
  clearTimeout(gist.timer);
  assert.equal(calls,1);
  assert.deepEqual(await gist.get('materials'),{v:2});
  assert.ok(gist.dirty.size >= 1,'còn chờ đẩy lên Gist');
  assert.ok(gist.info().githubBlockedUntil);
});

test('GistStore: chép dự phòng sang B2; GitHub khoá lúc khởi động -> mở từ B2, phần chưa lên Gist đẩy khi mở lại', async () => {
  const { GistStore } = require('../server');
  const local = { init:async () => {}, put:async () => {}, get:async () => null };
  const bucket = new Map();
  const objects = {
    ready:() => true,
    put:async (key,buf) => { bucket.set(key,Buffer.from(buf)); },
    get:async key => { if (!bucket.has(key)) throw Object.assign(new Error('404'),{status:404}); const buf = bucket.get(key); return {buf,buffer:buf}; }
  };
  // Máy 1: GitHub khoá giữa chừng, tắt server -> chép sang B2 cả phần đang chờ
  const a = new GistStore('token','gist-id',local);
  a.objects = objects;
  a.api = async () => { throw Object.assign(new Error('rate limit'),{upstreamStatus:403,rateLimited:true,resetAt:Date.now() + 3600000}); };
  a.cache.set('data.json',{v:'cũ'});
  await a.put('a@example.com',{v:'mới'});
  clearTimeout(a.timer);
  await a.flush();                                   // lỗi -> đánh dấu đang khoá
  clearTimeout(a.timer);
  await a.mirror();
  assert.deepEqual(JSON.parse(bucket.get('gist-mirror/user-a_at_example.com.json')),{v:'mới'});
  // Máy 2 khởi động khi GitHub vẫn khoá: đọc từ B2, không gọi PATCH tới giờ mở lại
  const b = new GistStore('token','gist-id',local);
  b.objects = objects;
  let patches = 0;
  b.api = async method => { if (method === 'PATCH') patches++; throw Object.assign(new Error('rate limit'),{upstreamStatus:403,rateLimited:true,resetAt:Date.now() + 3600000}); };
  await b.init();
  clearTimeout(b.timer);
  assert.equal((await b.get('a@example.com')).v,'mới');
  assert.deepEqual([...b.dirty],['user-a_at_example.com.json'],'chỉ phần chưa lên Gist mới chờ đẩy');
  assert.match(b.info().lastError,/bản dự phòng B2/);
  await b.flush();
  clearTimeout(b.timer);
  assert.equal(patches,0);
});

test('GistStore: lưu Chốt mã liên tục chỉ gọi GitHub tối đa 1 lần / 2 giây, gửi kèm tệp khác đang chờ', async () => {
  const { GistStore } = require('../server');
  const local = { init:async () => {}, put:async () => {}, get:async () => null };
  const gist = new GistStore('token','gist-id',local);
  const sent = [];
  gist.api = async (method,url,body) => { sent.push({at:Date.now(),files:Object.keys(body.files)}); return {}; };
  await gist.put('shared',{v:1});
  clearTimeout(gist.timer);
  await gist.putMaterials([['materials',{v:1}]]);
  await gist.putMaterials([['materials',{v:2}]]);
  clearTimeout(gist.timer);
  assert.equal(sent.length,2);
  assert.ok(sent[0].files.includes('data.json'),'tệp Lịch đang chờ đi kèm');
  assert.ok(sent[1].at - sent[0].at >= 1900,'giãn nhịp 2 giây');
  assert.deepEqual(await gist.get('materials'),{v:2});
});

test('GistStore: chuyển kho cũ (mã đã lộ) sang Gist mới đủ tệp, giữ bản đang sửa, không trả mã ra ngoài; khởi động lại mở đúng kho mới', async () => {
  const { GistStore } = require('../server');
  const local = { init:async () => {}, put:async () => {}, get:async () => null };
  const OLD = 'GD HOME - du lieu lich tien do', NEW = OLD + ' (v2)';
  const make = (gists,clock = {t:1000}) => async (method,url,body) => {
    const id = url.split('/')[2]?.split('?')[0], g = gists.get(id);
    if (method === 'GET' && !id) return [...gists.values()].map(({id,description,updated_at}) => ({id,description,updated_at}));
    if (method === 'GET') return structuredClone(g);
    if (method === 'DELETE') { gists.delete(id); return {}; }
    const target = method === 'POST' ? {id:'moi-' + gists.size,files:{}} : g;
    if (body.description) target.description = body.description;
    for (const [name,file] of Object.entries(body.files || {})) target.files[name] = {content:file.content};
    target.updated_at = new Date(clock.t += 1000).toISOString();
    gists.set(target.id,target);
    return structuredClone(target);
  };
  const start = () => new Map([['cu',{id:'cu',description:OLD,updated_at:new Date(500).toISOString(),files:{'data.json':{content:'{"v":1}'},'user-a_at_example.com.json':{content:'{"v":1}'}}}]]);
  const gists = start(), api = make(gists), store = new GistStore('token','cu',local);
  store.api = api;
  await store.init();
  assert.equal(store.oldGist,true);
  gists.get('cu').files['data.json'].content = '{"v":"server cũ ghi nốt"}';
  const moving = store.moveToNewGist();
  await store.put('a@example.com',{v:'sửa lúc đang chuyển'});
  assert.equal(await moving,true);
  clearTimeout(store.timer);
  await store.flush();
  clearTimeout(store.timer);
  const moved = [...gists.values()].find(g => g.description === NEW);
  assert.equal(JSON.parse(moved.files['data.json'].content).v,'server cũ ghi nốt');
  assert.equal(JSON.parse(moved.files['user-a_at_example.com.json'].content).v,'sửa lúc đang chuyển');
  assert.equal((await store.get('shared')).v,'server cũ ghi nốt');
  assert.ok(gists.has('cu'),'không tự xoá kho cũ');
  store.lastError = 'lỗi ở ' + moved.id;
  assert.ok(!JSON.stringify(store.info()).includes(moved.id),'info() (trả ở /api/health) không có mã kho');
  const again = new GistStore('token','cu',local);           // GIST_ID trên Render vẫn trỏ kho cũ
  again.api = api;
  await again.init();
  assert.equal(again.gistId,moved.id);
  assert.equal(again.oldGist,false);
  // Chép thiếu tệp: bỏ bản chép, vẫn dùng kho cũ
  const bad = start(), badApi = make(bad), broken = new GistStore('token','',local);
  broken.api = async (method,url,body) => { if (method === 'POST') delete body.files['data.json']; return badApi(method,url,body); };
  await broken.init();
  const log = console.error; console.error = () => {};
  try { assert.equal(await broken.moveToNewGist(),false); } finally { console.error = log; }
  assert.equal(broken.gistId,'cu');
  assert.deepEqual([...bad.keys()],['cu']);
});

test('Đẩy từ Dự án sang Chốt mã lúc Chốt mã đang lưu: giữ đủ cả hai', async () => {
  const { GistStore } = require('../server');
  const { MaterialStore } = require('../materials');
  const { handleProjectHub } = require('../project-hub');
  const local = { init:async () => {}, put:async () => {}, get:async () => null };
  const store = new GistStore('token','gist-id',local);
  store.api = () => new Promise(resolve => setTimeout(() => resolve({}),60));
  const materials = new MaterialStore(store,'shared');
  await store.put(materials.key,{_version:1,sheets:[{id:'s1',note:'cũ',groups:[]}]});   // bản do trang Dự án tạo: chưa có revisions
  const saving = materials.update(undefined,data => { data.sheets[0].note = 'sửa ở Chốt mã'; });
  await new Promise(resolve => setTimeout(resolve,10));
  const reply = await new Promise((resolve,reject) => handleProjectHub({method:'POST',url:'/'},'/api/project-hub/push/materials',{store,dataKey:'shared',res:{},dataDir:require('node:os').tmpdir(),
    readJsonBody:async () => ({projectId:'p1',apply:true}),sendJson:(res,status,body) => resolve({status,body})}).catch(reject));
  assert.equal(reply.status,200);
  await saving;
  clearTimeout(store.timer);
  const {sheets} = await store.get(materials.key);
  assert.equal(sheets.length,2);
  assert.equal(sheets[0].note,'sửa ở Chốt mã');
});

test('Đếm lượt gọi GitHub: tách phần web gọi và phần cả tài khoản đã dùng', async () => {
  const {GistStore} = require('../server'), gist = new GistStore('token','gist-id',{}), nativeFetch = globalThis.fetch, reset = Math.floor(Date.now()/1000)+1800; let used = 4000;
  const headers = (extra = 0) => ({'x-ratelimit-reset':String(reset+extra),'x-ratelimit-used':String(++used),'x-ratelimit-limit':'5000'});
  globalThis.fetch = async url => url.endsWith('/rate_limit') ? Response.json({resources:{core:{reset,used:4500,limit:5000}}},{headers:headers()}) : Response.json({},{headers:headers(1)});
  try {
    await gist.api('GET','/gists/x'); await gist.api('GET','/gists/x'); await gist.checkUsage();
    const row = gist.info().github.at(-1); assert.deepEqual([row.used,row.web,row.limit],[4500,2,5000]);
  } finally { globalThis.fetch = nativeFetch; }
});
