/* 리셋: AI 오류 교훈 + 스타일 사례를 언어 프로필로 옮기고, 리셋 뒤에도 학습 사례가 남음 */
const { assert, uploadHuman, fakeHdiff } = require('./lib.js');
module.exports = async (A, W, fx) => {
  await uploadHuman(A, W, fx.human); await fakeHdiff(A, W);
  const before = await A.evaluate(() => learnCases('en').cases.length);
  const r = await A.evaluate(async () => { const t = cur().data; await fetch('/api/admin/reset-backup?game=chris-mas&langs=en', { credentials: 'same-origin' });
    return fetch('/api/admin/reset', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: 'chris-mas', langs: ['en'], confirm: t.name, lessons: { en: lessonsOfGame({ id: 'chris-mas', data: t }, 'en') }, styleCases: { en: styleCasesOfGame({ id: 'chris-mas', data: t }, 'en') } }) }).then(r => r.json()); });
  assert.ok(r.ok);
  await A.evaluate(async () => { await Store.reload('settings'); await Store.reload('themes'); }); await W(2500);
  const after = await A.evaluate(() => ({ n: learnCases('en').cases.length, rows: sheetRows(cur().data, 'en').length, les: ((langProf.en || {}).lessons || []).length, st: ((langProf.en || {}).styleCases || []).length }));
  assert.strictEqual(after.rows, 0); assert.ok(after.les > 0 && after.st > 0); assert.strictEqual(after.n, before);
};
