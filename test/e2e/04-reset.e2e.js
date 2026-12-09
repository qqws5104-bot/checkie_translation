/* 리셋: 교훈 없이 리셋됨 (v38 사람 번역 비교 삭제) · 남아 있는 학습·교훈·금지 짝 기록은 설정 저장으로 못 바꿈 */
const { assert } = require('./lib.js');
module.exports = async (A, W) => {
  const r = await A.evaluate(async () => { const t = cur().data; await fetch('/api/admin/reset-backup?game=chris-mas&langs=en', { credentials: 'same-origin' });
    return fetch('/api/admin/reset', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: 'chris-mas', langs: ['en'], confirm: t.name }) }).then(r => r.json()); });
  assert.ok(r.ok, JSON.stringify(r));
  await A.evaluate(async () => { await Store.reload('themes'); }); await W(2500);
  assert.strictEqual(await A.evaluate(() => sheetRows(cur().data, 'en').length), 0);
  for (const k of ['stylerules', 'langprof', 'banpairs']) {
    const st = await A.evaluate(k => fetch('/api/data/settings', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ set: { [k]: {} } }) }).then(r => r.status), k);
    assert.strictEqual(st, 403, k);
  }
  const old = await A.evaluate(() => fetch('/api/stylerules', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.status));
  assert.notStrictEqual(old, 200);
};
