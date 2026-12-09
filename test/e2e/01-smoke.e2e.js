/* 기존 기능 연기 시험: 검수 탭 렌더, 주요 프롬프트·엑셀 함수, v34 넣어 읽기·원문 점검 문구 */
const { assert } = require('./lib.js');
module.exports = async (A, W) => {
  for (const tab of ['cards', 'auto', 'cross', 'ctx']) { const r = await A.evaluate(tb => { try { rvTab = tb; render(true); return 'ok'; } catch (e) { return e.message; } }, tab); assert.strictEqual(r, 'ok', tab); await W(200); }
  const R = await A.evaluate(() => { const t = cur().data, id = cur().id, R = {}; const run = (k, f) => { try { const v = f(); R[k] = typeof v === 'string' ? v : v ? 'ok' : String(v); } catch (e) { R[k] = 'ERR ' + e.message; } };
    run('make', () => makePrompt(id, t, 'en')); run('cross', () => crossPrompt(id, t, 'en')); run('blind', () => blindPrompt(t, 'en')); run('card', () => cardTrPrompt(t, 'en', 'Claude')); run('cardSolve', () => cardSolvePrompt(t, 'en'));
    run('autofix', () => autoFixPrompt(t, 'en', flowState(t, 'en'))); run('alt', () => altReqPrompt(t, 'en', ['S004'])); run('source', () => sourcePrompt(id, t));
    run('final', () => finalSheet(t, 'en').rows.length > 1); run('reason', () => !!reasonSheet(t, 'en'));
    let saved = null; const sb = window.saveBlob; window.saveBlob = (b, n) => { saved = n; }; run('result', () => { resultXlsx(t, 'en'); return saved; }); window.saveBlob = sb; return R; });
  Object.entries(R).forEach(([k, v]) => assert.ok(v && !String(v).startsWith('ERR'), `${k}: ${v}`));
  assert.match(R.make, /규칙 버전 2026\.12-v39/);
  /* v38: 사람 번역 비교·학습 삭제 — 프롬프트에 흔적 없음, 함수 없음 */
  ['학습 규칙', '사람 번역 비교', '금지 짝', '지난 비교에서'].forEach(w => { assert.ok(!R.make.includes(w), 'make: ' + w); assert.ok(!R.cross.includes(w), 'cross: ' + w); });
  assert.deepStrictEqual(await A.evaluate(() => ['hcmpHTML', 'hdiffPrompt', 'applyHuman', 'styleBlock', 'learnCases', 'abPrompt', 'banBlock', 'Style'].filter(k => typeof window[k] !== 'undefined')), []);
  assert.strictEqual(await A.evaluate(() => document.body.innerText.includes('사람 번역 비교')), false);
  /* v35: 오류 유형 4가지 */
  assert.match(R.cross, /정확성\(Accuracy\)/); assert.match(R.cross, /가독성\(Fluency\)/); assert.match(R.cross, /통사구조\(Syntax\): 미완성 문장\([^)]*\) \/ 문법 오류/); assert.match(R.cross, /오탈자\(Typo\): 오탈자/);
  const e = await A.evaluate(() => ({ p: parseErr3('문법 오류, 오탈자').map(x => ERR3_SUB[x]), v: VSTEPS[1], txt: (() => { const r = { x: { rv: { err3: ['오탈자', '문법 오류'] } }, open: [] }; return err3Txt(r); })() }));
  assert.deepStrictEqual(e.p, ['통사구조', '오탈자']); assert.strictEqual(e.v, '② 통사구조·오탈자'); assert.strictEqual(e.txt, '통사구조: 문법 오류 / 오탈자');
  /* v34: 교차 검수에 문제 단위 넣어 읽기 — 12번 in the (Night) */
  assert.match(R.cross, /# 문제 단위 넣어 읽기/);
  assert.match(R.cross, /round3_12[^\n]*\[Night\]/);
  assert.doesNotMatch(R.blind, /넣어 읽기/);
  /* v34: 원문 분석에 짧은 문구 재대조·공통 문구 목록 */
  assert.match(R.source, /짧은 문구\(2~3글자/); assert.match(R.source, /공통 문구 목록/);
};
