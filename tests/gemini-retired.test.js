const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../integrations');

test('Gemini: chọn bản flash mới nhất, model ngừng thì gọi lại model Google gợi ý', async () => {
  assert.equal(I.pickModel('gemini', ['gemini-2.5-flash', 'gemini-3.5-flash-lite']), 'gemini-3.5-flash-lite');
  assert.equal(I.pickModel('gemini', ['gemini-3.5-flash', 'gemini-3.5-flash-lite']), 'gemini-3.5-flash');
  assert.equal(I.pickModel('gemini', []), 'gemini-3.5-flash-lite');
  const seen = [], old = global.fetch;
  global.fetch = async url => { seen.push(url);
    return seen.length === 1 ? new Response(JSON.stringify({error: {message: 'This model models/gemini-2.5-flash is no longer available to new users. Please update your code to use models/gemini-3.5-flash-lite.'}}), {status: 404})
      : Response.json({ok: 1}); };
  try { assert.deepEqual(await I.aiFetch('gemini', 'https://x/v1beta/models/gemini-2.5-flash:generateContent', {method: 'POST'}, {}, 5000), {ok: 1}); }
  finally { global.fetch = old; }
  assert.match(seen[1], /models\/gemini-3\.5-flash-lite:generateContent$/);
});
