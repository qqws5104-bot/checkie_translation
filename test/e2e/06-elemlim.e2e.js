/* v37·v39 요소별 칸 폭: 기본 = 가장 긴 원문 폭(REVIEW) · 원문 준비 화면에서 요소 한도 입력 → 그 요소 줄만 longF(FAIL) → 프롬프트에 ‘N폭 (칸)’ → 지우면 원래대로 */
const { assert } = require('./lib.js');
module.exports = async (A, W) => {
  const info = await A.evaluate(() => { const t = cur().data, d = document.createElement('div'); d.id = 'elx'; d.innerHTML = elemLimHTML(t); document.body.appendChild(d);
    const ids = baseRows(t).filter(b => elemsOf({ b }).includes('선택지')).map(b => b.id);
    return { html: d.innerText, ids, inp: !!d.querySelector('[data-elemname="선택지"]') }; });
  assert.match(info.html, /요소별 칸 폭/); assert.ok(info.inp, '선택지 입력칸 없음'); assert.ok(info.ids.length > 0);
  /* v39 기본 한도: 요소의 가장 긴 한국어 원문 폭. 넘는 줄은 REVIEW(long), 메시지·프롬프트 표시 */
  const auto = await A.evaluate(() => { const t = cur().data, k = Rules.elemKey('선택지'), mx = Math.max(...baseRows(t).filter(b => elemsOf({ b }).includes('선택지')).map(b => Rules.cellW(b.ko)));
    const F = flowState(t, 'en').rows, longs = F.filter(r => (r.open || []).some(c => c[0] === 'long' && /가장 긴 원문 폭/.test(c[1])));
    const bad = longs.filter(r => { const L = limOf('en', r, t); return !(L && L.auto && Rules.cellW(r.tr) > L.n); }).map(r => r.id);
    const should = F.filter(r => r.tr && (() => { const L = limOf('en', r, t); return L && L.auto && Rules.cellW(r.tr) > L.n; })()).length;
    return { mapv: elemAutoMap(t).get(k), mx, n: longs.length, should, bad, prompt: /\d+폭 \(원문 최장\)/.test(srcTableBlock(t, 'en')) }; });
  assert.strictEqual(auto.mapv, auto.mx); assert.ok(auto.prompt, '프롬프트에 원문 최장 없음');
  assert.strictEqual(auto.n, auto.should); assert.deepStrictEqual(auto.bad, []); assert.ok(auto.n > 0, '기본 한도로 걸리는 줄이 하나도 없음 (시험 데이터 확인)');
  const fails = () => A.evaluate(() => flowState(cur().data, 'en').rows.filter(r => (r.open || []).some(c => c[0] === 'longF')).map(r => r.id));
  const base = await fails();
  await A.evaluate(() => { const i = document.querySelector('#elx [data-elemname="선택지"]'); i.value = '3'; i.dispatchEvent(new Event('change', { bubbles: true })); }); await W(2000);
  const st = await A.evaluate(() => Object.values(cur().data.elemLim || {}));
  assert.strictEqual(st.length, 1); assert.strictEqual(st[0].n, 3); assert.strictEqual(st[0].name, '선택지');
  const now = await fails(), added = now.filter(id => !base.includes(id));
  assert.ok(added.length > 0, '한도 3인데 FAIL이 안 생김');
  added.forEach(id => assert.ok(info.ids.includes(id), `${id}는 선택지 줄이 아닌데 FAIL`));
  const msg = await A.evaluate(id => flowState(cur().data, 'en').rows.find(x => x.id === id).open.find(c => c[0] === 'longF')[1], added[0]);
  assert.match(msg, /칸 폭을 넘음/); assert.match(msg, /‘선택지’ 칸 폭 3/);
  assert.match(await A.evaluate(() => srcTableBlock(cur().data, 'en')), /3폭 \(칸\)/);
  await A.evaluate(() => { const d = document.querySelector('#elx'); d.innerHTML = elemLimHTML(cur().data); const i = d.querySelector('[data-elemname="선택지"]'); i.value = ''; i.dispatchEvent(new Event('change', { bubbles: true })); }); await W(2000);
  assert.deepStrictEqual((await fails()).sort(), base.sort());
};
