const test = require('node:test'), assert = require('node:assert');
const R = require('../public/rules.js');
test('폭: 영문 1, 한글·한자·가나 2', () => {
  assert.strictEqual(R.dispW('Press!'), 6);
  assert.strictEqual(R.dispW('위의 도형'), 9);
  assert.strictEqual(R.dispW('押して'), 6);
  assert.strictEqual(R.dispW('按下！'), 6);
});
test('칸 폭: 줄·‘ · ’ 조각 중 가장 넓은 것', () => {
  assert.strictEqual(R.cellW('Q · R · Wednesday'), 9);
  assert.strictEqual(R.cellW('ab\nabcd'), 4);
  assert.strictEqual(R.widestCell('I · majored · in'), 'majored');
});
test('요소 키: 띄어쓰기 무시', () => {
  assert.strictEqual(R.elemKey('하단 안내문'), R.elemKey('하단안내문'));
  assert.notStrictEqual(R.elemKey('하단 안내문'), R.elemKey('중앙 큰 글자'));
});
