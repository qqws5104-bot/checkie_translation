const test = require('node:test'), assert = require('node:assert');
const Style = require('../public/style.js');
const C = (n, v = '둘 다 가능', ko) => ({ k: `g|S${n}|h${n}`, g: 'G', id: `S${n}`, ko: ko || `원문 ${n}`, ai: 'a', hu: 'b', v });
const imp = (list, cands) => Style.applyOp(list, { type: 'import', cands }, '김예은', '2026-11-30T00:00:00Z', 'en', 'v33');

test('사례 3건 미만은 분석 중, 승인 불가', () => {
  const r = imp([], [{ kind: '스타일', rule: '빈칸 문장의 군더더기를 뺀다', cases: [C(1), C(2)] }]);
  assert.strictEqual(r.list[0].state, '분석 중');
  assert.strictEqual(r.list[0].conf, '추정되는 번역 판단 규칙');
  const a = Style.applyOp(r.list, { type: 'state', id: 'EN-R001', to: '승인', why: '좋음' }, 'x', 't', 'en');
  assert.match(a.err, /바꿀 수 없음|3건 이상/);
});

test('같은 원문은 한 번만 셈 (개굴 30번 = 1건)', () => {
  const r = imp([], [{ kind: '스타일', rule: '효과음은 문장 첫 글자를 대문자로', cases: [C(1, '둘 다 가능', '개굴!'), C(2, '둘 다 가능', '개굴!'), C(3, '둘 다 가능', '개굴!')] }]);
  assert.strictEqual(r.list[0].n, 1);
  assert.strictEqual(r.list[0].state, '분석 중');
});

test('3건 이상 → 검증 필요 → 이유 없이 승인 불가 → 이유 쓰면 승인, 프롬프트 버전 기록', () => {
  let L = imp([], [{ kind: '번역 판단', rule: '노래 인용은 원곡 가사로', cat: '현지화 주의', cases: [C(1), C(2, 'AI 오류'), C(3)] }]).list;
  assert.strictEqual(L[0].state, '검증 필요');
  assert.strictEqual(L[0].conf, '확인된 사람 번역 특성');
  assert.match(Style.applyOp(L, { type: 'state', id: 'EN-R001', to: '승인', why: '' }, 'x', 't', 'en').err, /이유/);
  L = Style.applyOp(L, { type: 'state', id: 'EN-R001', to: '승인', why: '5건 확인' }, '김예은', 't2', 'en', '2026.11-v33').list;
  assert.strictEqual(L[0].state, '승인');
  assert.strictEqual(L[0].appr.pv, '2026.11-v33');
});

test('반례가 많으면 신뢰도 추정, 오류 방지는 AI 오류 사례만 셈, 원문 판독 오류는 사례 아님', () => {
  const L = imp([], [
    { kind: '스타일', rule: '군더더기 단어를 뺀다', cases: [C(1), C(2), C(3), C(4)], counters: [C(5), C(6)] },
    { kind: '오류 방지', rule: '시간 표현 전치사를 확인한다', cases: [C(7, 'AI 오류'), C(8), C(9)] },
    { kind: '오류 방지', rule: '원문을 다시 읽는다', cases: [Object.assign(C(10, 'AI 오류'), { why: '원문 판독·누락' })] },
  ]).list;
  assert.strictEqual(L[0].conf, '추정되는 번역 판단 규칙');
  assert.strictEqual(L[1].n, 1);
  assert.strictEqual(L.length, 2);
});

test('같은 규칙 문장을 다시 가져오면 새로 만들지 않고 사례만 더함', () => {
  let L = imp([], [{ kind: '스타일', rule: '군더더기 단어를 뺀다.', cases: [C(1), C(2)] }]).list;
  const r = imp(L, [{ kind: '스타일', rule: '군더더기 단어를 뺀다', cases: [C(2), C(3)] }]);
  assert.strictEqual(r.list.length, 1); assert.deepStrictEqual(r.out.same, ['EN-R001']);
  assert.strictEqual(r.list[0].n, 3); assert.strictEqual(r.list[0].state, '검증 필요');
});

test('취향 차이는 보류로 들어감', () => {
  const L = imp([], [{ kind: '스타일', rule: 'gifts 대신 presents', impact: '취향', cases: [C(1), C(2), C(3)] }]).list;
  assert.strictEqual(L[0].state, '보류');
});

test('수정: 이유 필수, 예전 문장 보존, 승인된 규칙을 고치면 다시 승인 필요, 고치면서 승인 가능', () => {
  let L = imp([], [{ kind: '스타일', rule: '빈칸 문장의 군더더기를 뺀다', cases: [C(1), C(2), C(3)] }]).list;
  L = Style.applyOp(L, { type: 'state', id: 'EN-R001', to: '승인', why: 'ok' }, 'x', 't', 'en').list;
  assert.match(Style.applyOp(L, { type: 'edit', id: 'EN-R001', fields: { rule: '단서는 남기고 군더더기만 뺀다' } }, 'x', 't', 'en').err, /이유/);
  let r = Style.applyOp(L, { type: 'edit', id: 'EN-R001', fields: { rule: '단서는 남기고 군더더기만 뺀다' }, why: '반례 반영' }, 'x', 't', 'en');
  assert.strictEqual(r.list[0].state, '검증 필요'); assert.strictEqual(r.list[0].prev[0].rule, '빈칸 문장의 군더더기를 뺀다');
  r = Style.applyOp(r.list, { type: 'edit', id: 'EN-R001', fields: { except: '단서 단어' }, why: '예외 추가', approve: true }, 'x', 't', 'en', 'v33');
  assert.strictEqual(r.list[0].state, '승인');
});

test('지우기 작업 없음, 상태 이동 제한, 거절도 기록으로 남음', () => {
  let L = imp([], [{ kind: '스타일', rule: '군더더기 단어를 뺀다', cases: [C(1)] }]).list;
  assert.match(Style.applyOp(L, { type: 'delete', id: 'EN-R001' }, 'x', 't', 'en').err, /모르는 작업/);
  assert.match(Style.applyOp(L, { type: 'state', id: 'EN-R001', to: '승인', why: 'x' }, 'x', 't', 'en').err, /바꿀 수 없음/);
  L = Style.applyOp(L, { type: 'state', id: 'EN-R001', to: '거절', why: '근거 부족' }, 'x', 't', 'en').list;
  assert.strictEqual(L.length, 1); assert.strictEqual(L[0].state, '거절');
});

test('승인 규칙만, 그 언어·그 게임 범위만 프롬프트에', () => {
  let L = imp([], [
    { kind: '스타일', rule: '빈칸 문장의 군더더기를 뺀다', cat: '빈칸·선택지 규칙', cases: [C(1), C(2), C(3)] },
    { kind: '번역 판단', rule: '노래 인용은 원곡 가사로', scope: 'chris-mas', cases: [C(4), C(5), C(6)] },
    { kind: '스타일', rule: '아직 검증 안 된 규칙', cases: [C(7), C(8), C(9)] },
  ]).list;
  L = Style.applyOp(L, { type: 'state', id: 'EN-R001', to: '승인', why: 'ok' }, 'x', 't', 'en').list;
  L = Style.applyOp(L, { type: 'state', id: 'EN-R002', to: '승인', why: 'ok' }, 'x', 't', 'en').list;
  const p1 = Style.promptBlock(L, 'en', 'chris-mas'), p2 = Style.promptBlock(L, 'en', 'fix-pix'), p3 = Style.promptBlock(L, 'ja', 'chris-mas');
  assert.match(p1, /EN-R001/); assert.match(p1, /EN-R002/); assert.doesNotMatch(p1, /EN-R003/);
  assert.match(p2, /EN-R001/); assert.doesNotMatch(p2, /EN-R002/);
  assert.strictEqual(p3, '');
  assert.match(p1, /규칙 묶음 S2-/);
});

test('통합 후보·충돌 표시, 합치기', () => {
  let L = imp([], [
    { kind: '스타일', rule: '빈칸 문장의 군더더기 단어를 뺀다', cases: [C(1), C(2)] },
    { kind: '스타일', rule: '빈칸 문장의 군더더기 단어는 뺀다', cases: [C(3)] },
    { kind: '오류 방지', rule: '노래 가사는 직역한다', cases: [C(1, 'AI 오류')], conflict: 'EN-R001' },
  ]).list;
  const F = Style.flagsOf(L);
  assert.deepStrictEqual(F['EN-R001'].dup, ['EN-R002']);
  assert.ok(F['EN-R001'].conflict.includes('EN-R003'));
  L = Style.applyOp(L, { type: 'merge', keep: 'EN-R001', id: 'EN-R002' }, 'x', 't', 'en').list;
  assert.strictEqual(L[0].n, 3); assert.strictEqual(L[0].state, '검증 필요'); assert.strictEqual(L[1].state, '거절'); assert.strictEqual(L[1].mergedInto, 'EN-R001');
});

test('AI가 ‘같음: EN-R001’로 표시하면 새로 만들지 않고 사례만 더함, ‘보완’은 새 후보 + 통합 후보', () => {
  let L = imp([], [{ kind: '스타일', rule: '빈칸 문장의 군더더기를 뺀다', cases: [C(1), C(2)] }]).list;
  let r = imp(L, [{ kind: '스타일', rule: '빈칸 문장에서 불필요한 말을 없앤다', same: '같음: EN-R001', cases: [C(3)] }]);
  assert.strictEqual(r.list.length, 1); assert.strictEqual(r.list[0].n, 3);
  r = imp(r.list, [{ kind: '스타일', rule: '빈칸 문장 군더더기는 빼되 단서는 남긴다', same: '보완: EN-R001 — 단서 예외', cases: [C(4)] }]);
  assert.strictEqual(r.list.length, 2); assert.ok(Style.flagsOf(r.list)['EN-R002'].dup.includes('EN-R001'));
});
