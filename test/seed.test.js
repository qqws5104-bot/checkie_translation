const test = require('node:test'), assert = require('node:assert');
const Seed = require('../public/seed.js');
const rows = [
  { id: 'S1', tr: 'Christmas is on December (   ), ribbit!' }, { id: 'S2', tr: 'Santa carries gifts in a (   ), ribbit!' },
  { id: 'S3', tr: 'Rudolph', other: 'A donkey' }, { id: 'S4', tr: 'The day before Christmas is called Christmas (   ), ribbit!' },
  { id: 'S5', tr: 'Press the red button 3 times.' }, { id: 'S6', tr: 'Winter is (   ), ribbit!' }, { id: 'S7', tr: 'Santa puts gifts in (   ), ribbit!' },
  { id: 'S8', tr: 'Christmas trees are decorated with (   ), ribbit!' }, { id: 'S9', tr: 'Another name for Christmas is (   ), ribbit!' },
];
test('같은 씨앗이면 같은 오류, 줄마다 한 번, 유형마다 원하는 개수', () => {
  const a = Seed.build('en', rows, { per: 2, seed: 7 }), b = Seed.build('en', rows, { per: 2, seed: 7 });
  assert.deepStrictEqual(a, b);
  assert.strictEqual(new Set(a.cases.map(c => c.id)).size, a.cases.length);
  Seed.CATS.forEach(c => assert.ok(a.cases.filter(x => x.cat === c).length + (a.short[c] || 0) === 2, c));
  a.cases.forEach(c => assert.notStrictEqual(c.to, c.from));
});
test('유형별 변형이 실제로 그 유형', () => {
  const a = Seed.build('en', rows, { per: 2, seed: 3 });
  a.cases.forEach(c => {
    if (c.cat === '통사구조') assert.match(c.how, /관사|→/);
    if (c.cat === '오탈자') assert.strictEqual(c.to.length, c.from.length);
    if (c.cat === '정확성') assert.match(c.how, /숫자|선택지|뺌/);
  });
});
test('일본어: 통사구조는 만들지 않음(부족 개수로 표시), 오탈자는 글자 순서', () => {
  const a = Seed.build('ja', [{ id: 'J1', tr: 'クリスマスは冬です、ケロ！' }, { id: 'J2', tr: 'サンタは夜に来る、ケロ！' }, { id: 'J3', tr: '赤いボタンを3回押す' }], { per: 1, seed: 1 });
  assert.strictEqual(a.short['통사구조'], 1);
  assert.ok(!a.cases.some(c => c.cat === '통사구조'));
});
test('집계: 프로그램·검수 AI·유형 일치, 대조 줄 오탐', () => {
  const t = { cases: [{ id: 'S1', cat: '오탈자' }, { id: 'S2', cat: '정확성' }, { id: 'S3', cat: '통사구조' }] };
  const r = Seed.score(t, { S1: { v: 'REVIEW', err: ['오탈자'] }, S2: { v: 'PASS', err: [] }, S3: { v: 'FAIL', err: ['부정확한 의미'] }, S9: { v: 'FAIL', err: [] }, S8: { v: 'PASS' } }, { S2: ['num'] }, { 오탈자: '오탈자', '부정확한 의미': '정확성', '문법 오류': '통사구조' });
  assert.deepStrictEqual(r.by['오탈자'], { n: 1, prog: 0, ai: 1, any: 1, type: 1 });
  assert.deepStrictEqual(r.by['정확성'], { n: 1, prog: 1, ai: 0, any: 1, type: 0 });
  assert.deepStrictEqual(r.by['통사구조'], { n: 1, prog: 0, ai: 1, any: 1, type: 0 });
  assert.deepStrictEqual(r.ctl, { n: 2, flagged: 1 });
});
