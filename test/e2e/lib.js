/* 시험 공통: 사람 번역 올리기, 시험용 차이 판정 답 (Claude가 만든 시험용 — 실제 AI 판정 아님) */
const assert = require('assert');
async function uploadHuman(A, W, human) { await A.evaluate(async H => { promptLang = 'en'; await applyHuman([H]); }, human); await W(2500); }
async function fakeHdiff(A, W) {
  await A.evaluate(async () => { const t = cur().data, all = hcmpRows(flowState(t, 'en').rows, 'en').filter(x => !x.same), HU = hUnits(t);
    const AIERR = { round3_12: 1, round3_19: 1, round3_21: 1, round3_27: 1 }, HUERR = { round3_24: 1, round3_30: 1 };
    const rows = [['번호', '차이 요약', '판정', '틀린 쪽의 오류 유형', '차이가 생긴 이유', '설명', '관사·부사·단복수', '원문 의미·게임 기능', '항목별 판정', '판단 근거', '번역 방식', '스타일 차이 유형', '다음 번역 원칙 후보']];
    all.forEach(o => { const u = HU.of.get(o.r.id), uid = u ? u.id : '', f = hpFlipT(t, o.r.id), hu = f ? '1' : '2', ai = f ? '2' : '1';
      let v = '둘 다 맞음', why = '직역·의역 선택';
      if (AIERR[uid]) { v = hu + '만 맞음'; why = uid === 'round3_19' ? '원문 판독·누락' : '문화 현지화'; }
      if (HUERR[uid]) { v = ai + '만 맞음'; why = '문법(관사·단복수·시제)'; }
      rows.push([o.r.id, '요약', v, v === '둘 다 맞음' ? '없음' : '부정확한 의미', why, '설명 — 번역 ' + hu + '은 …', '-', '뜻', `의미=같음; 구조=${hu}; 자연=${hu}; 어휘=같음; 간결=${hu}; 게임=같음; 정답=같음; 현지화=-; 말투=같음`, `번역 ${hu}은 한국어 군더더기를 뺌`, '1=직역, 2=의역', '문장 구조, 불필요한 표현 제거', uid === 'round3_1' ? '빈칸 문장은 한국어 군더더기를 뺀다' : '-']); });
    rows.sheet = '차이 판정'; await applyHdiff([rows]); }); await W(2500);
}
const post = (A, body) => A.evaluate(b => fetch('/api/stylerules', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(async r => Object.assign({ status: r.status }, await r.json())), body);
module.exports = { assert, uploadHuman, fakeHdiff, post };
