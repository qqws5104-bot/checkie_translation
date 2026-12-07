/* 사람 번역 비교 → 확장 차이 판정 (v33) */
const { assert, uploadHuman, fakeHdiff } = require('./lib.js');
module.exports = async (A, W, fx) => {
  await uploadHuman(A, W, fx.human);
  const p = await A.evaluate(() => { const t = cur().data, L = hcmpRows(flowState(t, 'en').rows, 'en'); return { dif: L.filter(x => !x.same).length, pr: hdiffPrompt(t, 'en') }; });
  assert.strictEqual(p.dif, 52);
  assert.match(p.pr, /# 문제 단위 구조/); assert.match(p.pr, /넣어 읽기: Christmas falls in \[Summer\]/); assert.match(p.pr, /항목별 판정 \(9개/);
  await fakeHdiff(A, W);
  const r = await A.evaluate(() => { const t = cur().data, L = hcmpRows(flowState(t, 'en').rows, 'en').filter(x => !x.same), S = hcmpStats(L), g = id => (L.find(x => x.r.id === id) || {}).hd || {};
    return { done: S.done, v: S.v, s004: g('S004'), s060: g('S060').why, cols: hcmpSheet(t, 'en').rows[0].length }; });
  assert.strictEqual(r.done, 52); assert.strictEqual(r.s004.v, '둘 다 가능');
  assert.strictEqual(r.s004.items['구조'], '사람'); assert.deepStrictEqual(r.s004.stype, ['문장 구조', '불필요한 표현 제거']); assert.strictEqual(r.s004.prin, '빈칸 문장은 한국어 군더더기를 뺀다');
  assert.strictEqual(r.s060, '원문 판독·누락'); assert.strictEqual(r.cols, 21);
};
