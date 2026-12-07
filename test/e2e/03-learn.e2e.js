/* 규칙 추출 → 서버 검증 → 승인·수정 → 프롬프트 → A/B → 엑셀 (v33) */
const { assert, uploadHuman, fakeHdiff, post } = require('./lib.js');
module.exports = async (A, W, fx) => {
  await uploadHuman(A, W, fx.human); await fakeHdiff(A, W);
  const ex = await A.evaluate(async () => { const t = cur().data, P = ruleExtractPrompt('en'), { cases, skipped } = learnCases('en'), HU = hUnits(t);
    const pick = us => us.flatMap(u => cases.map((c, i) => [c, 'C' + String(i + 1).padStart(2, '0')]).filter(([c]) => c.unit === u && c.id === (HU.U.find(x => x.id === u) || {}).q).map(([, n]) => n)).join(', ');
    const rows = [['규칙명', '종류', '프로필 항목', '규칙 설명', '적용 상황', '예외', '범위', '근거 사례', '반례', '영향', '대표 예', '사람이 고른 이유', '기존 규칙·고정 규칙과 관계', '다른 언어 일반 원칙', '가설'],
      ['노래 인용', '번역 판단', '현지화 주의', '원문이 노래 문제면 원곡 가사로 내고 정답은 가사와 같게', '노래 빈칸', '새 노래 문제 금지', '언어 공통', pick(['round3_3', 'round3_20', 'round3_21', 'round3_26', 'round3_27']), '-', '의미·기능', 'a → b', '이유', '-', '예', 'E'],
      ['군더더기', '스타일', '빈칸·선택지 규칙', '빈칸 문장의 한국어 군더더기는 뺀다', '빈칸 문장', '단서', '언어 공통', pick(['round3_1', 'round3_5', 'round3_25']), pick(['round3_9', 'round3_14']), '자연스러움', 'c → d', '이유', '-', '아니오', 'C'],
      ['선물', '스타일', '선호 표현', 'gifts 대신 presents를 쓴다', '-', '-', '이 게임만: Chris×Mas', pick(['round3_8', 'round3_11', 'round3_12']), '-', '취향', '-', '-', '-', '아니오', ''],
      ['작품명', '스타일', '빈칸·선택지 규칙', '작품명은 따옴표와 called로 쓴다', '-', '-', '언어 공통', pick(['round3_29']), '-', '자연스러움', '-', '-', '-', '아니오', '']];
    rows.sheet = '규칙 후보'; await applyRuleCands([rows]);
    return { hyp: /- G\./.test(P), skipped, n: cases.length }; }); await W(1500);
  assert.ok(ex.hyp); assert.strictEqual(ex.skipped, 2); assert.strictEqual(ex.n, 50);
  const fake = await post(A, { lang: 'en', op: { type: 'import', cands: [{ kind: '스타일', rule: '가짜 사례만 있는 규칙입니다', cases: [{ k: 'chris-mas|S004|zzz', id: 'S004', ko: 'x', v: '둘 다 가능' }] }] } });
  assert.strictEqual(fake.unverified, 1); assert.deepStrictEqual(fake.out.added, []);
  const st = await A.evaluate(() => Object.fromEntries(rulesOf('en').map(r => [r.id, [r.state, r.n, r.nc, r.conf]])));
  assert.deepStrictEqual(st['EN-R001'].slice(0, 2), ['검증 필요', 5]); assert.strictEqual(st['EN-R002'][3], '추정되는 번역 판단 규칙');
  assert.strictEqual(st['EN-R003'][0], '보류'); assert.strictEqual(st['EN-R004'][0], '분석 중');
  assert.match((await post(A, { lang: 'en', op: { type: 'state', id: 'EN-R004', to: '승인', why: 'x' } })).message, /바꿀 수 없음/);
  assert.match((await post(A, { lang: 'en', op: { type: 'state', id: 'EN-R001', to: '승인', why: '' } })).message, /이유/);
  await A.evaluate(async () => { await ruleOp('en', { type: 'state', id: 'EN-R001', to: '승인', why: '5건 같은 판단' }); await ruleOp('en', { type: 'edit', id: 'EN-R002', approve: true, why: '반례 반영', fields: { rule: '빈칸 문장의 한국어 군더더기는 빼되 정답 단서는 남긴다' } }); }); await W(1500);
  const put = await A.evaluate(() => fetch('/api/data/settings', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ set: { stylerules: {} } }) }).then(r => r.status));
  assert.strictEqual(put, 403);
  const pr = await A.evaluate(() => { const t = cur().data, id = cur().id, mk = makePrompt(id, t, 'en'); return { mk, ja: makePrompt(id, t, 'ja'), cr: crossPrompt(id, t, 'en'), cd: cardTrPrompt(t, 'en', 'Claude'), off: withoutRules(() => makePrompt(id, t, 'en')) }; });
  assert.match(pr.mk, /학습 규칙 S2-/); assert.match(pr.mk, /EN-R001/); assert.match(pr.mk, /EN-R002/); assert.doesNotMatch(pr.mk, /EN-R003/);
  assert.doesNotMatch(pr.ja, /사람 번역에서 확인한/); assert.doesNotMatch(pr.cr, /EN-R001/); assert.match(pr.cd, /EN-R001/); assert.doesNotMatch(pr.off, /EN-R001/);
  /* A/B: 프롬프트 차이 = 머리 한 줄 + 규칙 블록, B에 예문 없음 */
  const ab = await A.evaluate(() => { const t = cur().data, a = abPrompt(t, 'en', false).split('\n'), b = abPrompt(t, 'en', true).split('\n'), sa = new Set(a), sb = new Set(b);
    return { onlyA: a.filter(x => !sb.has(x)).length, onlyB: b.filter(x => !sa.has(x)).filter(x => !/^(# 사람 번역에서|- 실제 사람|- 기계적으로|## |- \[EN-R|  - )/.test(x)).length, ex: b.some(x => /^  - 예: /.test(x)), ids: abIds(t, 'en') }; });
  assert.strictEqual(ab.onlyA, 1); assert.strictEqual(ab.onlyB, 1); assert.strictEqual(ab.ex, false);
  for (const side of ['A', 'B']) { await A.evaluate(async ([side, ids]) => { const rows = [['번호', '번역', '번역 이유'], ...ids.map(i => [i, side + ' ' + i, '-'])]; rows.sheet = '비교 번역'; await applyAbTr([rows], side); }, [side, ab.ids]); await W(3000); }
  await A.evaluate(async () => { const t = cur().data, J = [['번호', '항목별', 'X 중요 오류', 'Y 중요 오류', '설명']]; abIds(t, 'en').forEach(i => { const f = abFlip(i), b = f ? 'X' : 'Y', a = f ? 'Y' : 'X'; J.push([i, `의미=같음; 자연=${b}; 정답=${i === 'S064' ? a : '같음'}`, i === 'S064' && f ? '정답 바뀜' : '없음', i === 'S064' && !f ? '정답 바뀜' : '없음', 'x']); }); J.sheet = '비교 평가'; await applyAbJudge([J]); }); await W(3000);
  const S = await A.evaluate(() => abSummary(abOf(cur().data, 'en')));
  assert.strictEqual(S.n, ab.ids.length); assert.strictEqual(S.it['자연']['개선'], ab.ids.length); assert.deepStrictEqual(S.newCrit, [['S064', '정답 바뀜']]); assert.strictEqual(S.ok, false);
  const xl = await A.evaluate(() => learnSheets(cur().data, 'en').map(x => x.name));
  assert.deepStrictEqual(xl, ['04b 학습 규칙 EN', '04c AB 비교 EN']);
  await A.evaluate(() => { rvTab = 'hcmp'; render(true); }); await W(500);
  assert.ok(await A.evaluate(() => !!document.querySelector('details.learn .rulecard')));
  /* v34: 프롬프트는 복사·펼칠 때 만듦 */
  const lz = await A.evaluate(async () => { const pre = document.querySelector('#pt-p-rules'), empty = pre.textContent === ''; document.querySelector('[data-copy="p-rules"]').click(); await new Promise(r => setTimeout(r, 300));
    const d = document.querySelector('#pt-p-abA').closest('details'); const e0 = document.querySelector('#pt-p-abA').textContent === ''; d.open = true; await new Promise(r => setTimeout(r, 300));
    return { empty, filled: /시트 `규칙 후보`/.test(pre.textContent), e0, ab: /비교 시험 번역/.test(document.querySelector('#pt-p-abA').textContent) }; });
  assert.deepStrictEqual(lz, { empty: true, filled: true, e0: true, ab: true });
};
