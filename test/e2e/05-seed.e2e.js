/* v36 오류 심어 보기: 시험 만들기 → 숨긴 프롬프트 → 답 반영 → 집계, 실제 번역은 그대로 */
const { assert } = require('./lib.js');
module.exports = async (A, W) => {
  const before = await A.evaluate(() => sheetRows(cur().data, 'en').map(r => r.tr).join('\n'));
  await A.evaluate(() => { promptLang = 'en'; rvTab = 'cross'; render(true); document.querySelector('.seedbox').open = true; }); await W(300);
  await A.click('[data-seedmake="4"]'); await W(2500);
  const s1 = await A.evaluate(() => { const t = cur().data, test = seedOf(t, 'en'); return { n: test.cases.length, cats: test.cases.reduce((m, c) => (m[c.cat] = (m[c.cat] || 0) + 1, m), {}), short: test.short, prog: test.prog, cases: test.cases, same: sheetRows(t, 'en').map(r => r.tr).join('\n') }; });
  assert.strictEqual(s1.same, before, '실제 번역이 바뀌면 안 됨');
  assert.ok(s1.n >= 12, `오류 ${s1.n}개 ${JSON.stringify(s1.short)}`);
  /* 프롬프트: 복사 전엔 비어 있고, 복사하면 오류 넣은 번역이 들어가고 ‘심음’ 같은 표시는 없음 */
  const pr = await A.evaluate(async () => { const pre = document.querySelector('#pt-p-seed'), e0 = pre.textContent === ''; document.querySelector('[data-copy="p-seed"]').click(); await new Promise(r => setTimeout(r, 300)); return { e0, txt: pre.textContent }; });
  assert.ok(pr.e0, "e0");
  s1.cases.forEach(c => assert.ok(pr.txt.includes(c.to.replace(/\n/g, ' / ')), `${c.id} 오류 번역이 프롬프트에 없음`));
  assert.doesNotMatch(pr.txt, /오류 심어|심은 오류|넣은 오류/);
  /* 시험용 답: 정확성·오탈자는 잡고 나머지는 놓침, 대조 줄 하나 오탐 */
  await A.evaluate(async cases => { const t = cur().data, rows = [['번호', '판정', '오류 유형', '이유']]; const C = new Map(cases.map(c => [c.id, c]));
    const ctl = sheetRows(t, 'en').find(r => !C.has(r.id)).id; sheetRows(t, 'en').forEach(r => { const c = C.get(r.id); rows.push([r.id, c ? (c.cat === '정확성' ? 'FAIL' : c.cat === '오탈자' ? 'REVIEW' : 'PASS') : r.id === ctl ? 'REVIEW' : 'PASS', c && c.cat === '오탈자' ? '오탈자' : c && c.cat === '정확성' ? '누락' : '없음', 'x']); });
    rows.sheet = '줄 검수'; await applySeedAns([rows]); }, s1.cases); await W(2500);
  const r = await A.evaluate(() => { const t = cur().data, test = seedOf(t, 'en'), S = Seed.score(test, test.ans, test.prog, ERR3_SUB); return { by: S.by, ctl: S.ctl, html: document.querySelector('.seedbox') && document.querySelector('.seedbox').innerText }; });
  assert.strictEqual(r.by['오탈자'].ai, r.by['오탈자'].n); assert.strictEqual(r.by['오탈자'].type, r.by['오탈자'].n);
  assert.strictEqual(r.by['정확성'].ai, r.by['정확성'].n); assert.strictEqual(r.by['가독성'].ai, 0); assert.strictEqual(r.by['통사구조'].ai, 0);
  assert.ok(r.ctl.flagged >= 1, "ctl " + JSON.stringify(r.ctl));
  /* 프로그램 점검은 숫자 바꾼 정확성 오류를 잡아야 함 (있다면) */
  const numCase = s1.cases.find(c => /숫자/.test(c.how)); if (numCase) assert.ok((s1.prog[numCase.id] || []).length > 0, '숫자 오류를 프로그램이 못 잡음');
  /* 새 시험을 만들면 지난 결과가 기록으로 남음 */
  await A.evaluate(() => { const d = document.querySelector('.seedbox'); d.open = true; }); await A.click('[data-seedmake="2"]'); await W(2500);
  const runs = await A.evaluate(() => ((cur().data.work.en || {}).seedRuns || []).length);
  assert.strictEqual(runs, 1);
  assert.strictEqual(await A.evaluate(() => sheetRows(cur().data, 'en').map(r => r.tr).join('\n')), before);
};
