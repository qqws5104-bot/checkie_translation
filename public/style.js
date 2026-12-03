/* 사람 번역 학습 규칙 (v33)
   사람 번역 비교의 판정 사례 → AI가 규칙 후보 추출 → 사람이 승인한 규칙만 그 언어(·그 게임) 번역 프롬프트에.
   화면과 서버가 같은 규칙을 쓴다. 규칙은 지우지 않고 상태만 바꾼다 (분석 중 · 검증 필요 · 승인 · 보류 · 거절).
   언어마다 따로 저장하고, 한 언어의 규칙을 다른 언어에 쓰지 않는다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Style = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const LANGS = ['en', 'ja', 'zh'];
  const SHORT = { en: 'EN', ja: 'JA', zh: 'ZH' };
  const KINDS = ['오류 방지', '스타일', '번역 판단'];
  const STATES = ['분석 중', '검증 필요', '승인', '보류', '거절'];
  /* 언어 프로필 항목 (규칙이 어느 칸에 들어가는지) */
  const CATS = ['문장 구조', '자주 나는 기계번역 오류', '선호 표현', '피할 표현', '고정 용어', '현지화 주의', '캐릭터 말투', '빈칸·선택지 규칙'];
  const IMPACTS = ['의미·기능', '자연스러움', '취향'];
  const CONF = ['확인된 사람 번역 특성', '추정되는 번역 판단 규칙', '추가 검증 필요'];
  const MIN_CASES = 3;            // 서로 다른 원문 사례 3건 이상이어야 승인할 수 있음
  const MAX_RULES = 300;          // 언어마다 (거절 포함)
  const NOT_CASE_WHY = /원문\s*판독|원문.*누락/;   // 원문 단계 오류는 번역 규칙의 근거가 아님
  const cut = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
  const norm = s => String(s || '').toLowerCase().replace(/[\s.,·。、，!?！？'"‘’“”()（）\-—:：;；~♪♬]/g, '');

  /* 사례 = 사람 번역 비교에서 판정된 줄 (게임|줄|번역 짝 지문) */
  function cleanCase(c, counter) {
    if (!c || typeof c !== 'object') return null;
    const C = { k: cut(c.k, 240), g: cut(c.g, 80), id: cut(c.id, 20), ko: cut(c.ko, 200), ai: cut(c.ai, 300), hu: cut(c.hu, 300), v: cut(c.v, 10), why: cut(c.why, 40), note: cut(c.note, 300) };
    if (!C.k || !C.id) return null;
    if (counter) return ['AI 오류', '사람 오류', '둘 다 가능', '둘 다 오류'].includes(C.v) ? C : null;
    return (C.v === 'AI 오류' || C.v === '둘 다 가능') && !NOT_CASE_WHY.test(C.why) ? C : null;
  }
  /* 오류 방지 규칙은 ‘AI 오류’ 사례만 셈. 같은 원문(같은 문구가 여러 화면에 나와도)은 한 번만 셈 */
  const caseFits = (kind, c) => kind === '오류 방지' ? c.v === 'AI 오류' : true;
  const uniq = L => new Set(L.map(c => norm(c.ko) || c.k)).size;
  const countOf = r => uniq((r.cases || []).filter(c => caseFits(r.kind, c)));
  const counterOf = r => uniq(r.counters || []);
  /* 신뢰도: 사례 3건 이상 + 반례가 사례의 절반 미만 → 확인됨 / 사례 2건 이상 → 추정 / 그 밖 → 추가 검증 필요 */
  function confOf(r) { const n = countOf(r), c = counterOf(r); return n >= MIN_CASES && c * 2 < n ? CONF[0] : n >= 2 ? CONF[1] : CONF[2]; }
  const ids = v => [...new Set(String(v || '').toUpperCase().match(/\b(EN|JA|ZH)-R\d{3}\b/g) || [])];

  /* 글자 2개씩 비교한 유사도 (0~1) */
  function sim(a, b) {
    const A = norm(a), B = norm(b); if (!A || !B) return 0; if (A === B) return 1;
    const bg = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; };
    const x = bg(A), y = bg(B); let both = 0; x.forEach((n, k) => { both += Math.min(n, y.get(k) || 0); });
    return (2 * both) / (Math.max(1, A.length - 1) + Math.max(1, B.length - 1));
  }
  const SIM_DUP = 0.6;

  function nextId(list, lk) { const n = list.reduce((m, r) => Math.max(m, Number((String(r.id).match(/R(\d+)$/) || [])[1]) || 0), 0); return `${SHORT[lk]}-R${String(n + 1).padStart(3, '0')}`; }
  const autoState = r => r.impact === '취향' ? '보류' : countOf(r) >= MIN_CASES ? '검증 필요' : '분석 중';

  /* 상태 바꾸기 규칙 */
  const MOVES = { '분석 중': ['보류', '거절'], '검증 필요': ['승인', '보류', '거절'], '승인': ['보류', '거절'], '보류': ['검증 필요', '승인', '거절'], '거절': ['보류'] };
  const NEED_WHY = (from, to) => to === '승인' || to === '거절' || from === '승인' || from === '거절';
  const EDIT_FIELDS = { name: 60, rule: 300, when: 200, except: 200, cat: 30, impact: 20, scope: 80 };

  function addCases(r, list, counter) {
    const key = counter ? 'counters' : 'cases', ks = new Set((r[key] || []).map(c => c.k)); let n = 0;
    r[key] = r[key] || [];
    list.forEach(c => { if (c && !ks.has(c.k) && r[key].length < 60) { ks.add(c.k); r[key].push(c); n++; } });
    return n;
  }
  const refresh = r => { r.n = countOf(r); r.nc = counterOf(r); r.conf = confOf(r); };

  /* 작업 하나를 적용한 새 목록을 돌려줌 (원본은 그대로). op: import | state | edit | merge */
  function applyOp(list0, op, by, at, lk, pv) {
    if (!LANGS.includes(lk)) return { err: '언어가 올바르지 않음.' };
    const list = JSON.parse(JSON.stringify(Array.isArray(list0) ? list0 : [])), find = id => list.find(r => r.id === id);
    const hist = (r, from, to, why) => { r.hist = [...(r.hist || []), { at, by, from, to, why: cut(why, 300) }].slice(-60); r.upd = at; };
    if (!op || typeof op !== 'object') return { err: '작업이 없음.' };
    if (op.type === 'import') {
      const out = { added: [], same: [], dropped: 0 };
      (Array.isArray(op.cands) ? op.cands : []).slice(0, 80).forEach(c0 => {
        const kind = KINDS.includes(c0.kind) ? c0.kind : null, rule = cut(c0.rule, 300);
        if (!kind || rule.length < 6) { out.dropped++; return; }
        const cases = (c0.cases || []).map(c => cleanCase(c)).filter(Boolean), counters = (c0.counters || []).map(c => cleanCase(c, true)).filter(Boolean);
        if (!cases.length) { out.dropped++; return; }
        /* 같은 규칙 문장이 이미 있으면 새로 만들지 않고 사례만 더함 (같은 분석이 두 번 저장되지 않게) */
        /* 같은 규칙: 문장이 같거나, AI가 ‘같음: EN-R001’로 표시 (‘보완’은 새 후보로 두고 통합 후보로 표시) */
        const sameId = /같음/.test(String(c0.same || '')) && !/보완/.test(String(c0.same || '')) ? ids(c0.same)[0] : '';
        const dup = list.find(r => r.kind === kind && r.state !== '거절' && (norm(r.rule) === norm(rule) || r.id === sameId));
        if (dup) {
          const add = addCases(dup, cases) + addCases(dup, counters, true);
          refresh(dup);
          if (add && dup.state === '분석 중' && dup.n >= MIN_CASES && dup.impact !== '취향') { hist(dup, '분석 중', '검증 필요', `사례 추가 (${dup.n}건)`); dup.state = '검증 필요'; }
          else if (add) hist(dup, dup.state, dup.state, `같은 규칙 다시 분석 · 사례 ${add}건 추가`);
          out.same.push(dup.id); return;
        }
        if (list.length >= MAX_RULES) { out.dropped++; return; }
        const r = { id: nextId(list, lk), lang: lk, name: cut(c0.name, 60) || rule.slice(0, 30), kind, cat: CATS.includes(c0.cat) ? c0.cat : '', rule,
          when: cut(c0.when, 200), except: cut(c0.except, 200), scope: c0.scope && c0.scope !== 'lang' ? cut(c0.scope, 80) : 'lang', scopeName: cut(c0.scopeName, 80),
          gen: !!c0.gen, impact: IMPACTS.includes(c0.impact) ? c0.impact : '자연스러움', ai: cut(c0.ai, 200), hu: cut(c0.hu, 200), why: cut(c0.why, 400),
          cases: [], counters: [], src: 'AI 분석', by, at, upd: at,
          rel: { same: ids(c0.same).filter(i => find(i)), conflict: ids(c0.conflict).filter(i => find(i)), policy: cut(c0.policy, 200) } };
        addCases(r, cases); addCases(r, counters, true); refresh(r);
        r.state = autoState(r); r.hist = [{ at, by, from: '', to: r.state, why: `AI 분석 · 사례 ${r.n}건 · 반례 ${r.nc}건${r.impact === '취향' ? ' · 취향 차이라 보류' : ''}` }];
        list.push(r); out.added.push(r.id);
      });
      return { list, out };
    }
    if (op.type === 'state' || op.type === 'edit') {
      const r = find(op.id); if (!r) return { err: '없는 규칙임.' };
      const why = cut(op.why, 300);
      if (op.type === 'edit') {
        /* 수정: 사람이 규칙 문장·상황·예외를 고침. 예전 문장은 남김. 승인된 규칙을 고치면 다시 승인 필요 (approve면 고치면서 승인) */
        const f = op.fields || {}, ch = {};
        Object.keys(EDIT_FIELDS).forEach(k => { if (f[k] != null && cut(f[k], EDIT_FIELDS[k]) !== (r[k] || '')) ch[k] = cut(f[k], EDIT_FIELDS[k]); });
        if (ch.cat && !CATS.includes(ch.cat)) return { err: '프로필 항목이 올바르지 않음.' };
        if (ch.impact && !IMPACTS.includes(ch.impact)) return { err: '영향 등급이 올바르지 않음.' };
        if ('rule' in ch && ch.rule.length < 6) return { err: '규칙 설명이 너무 짧음.' };
        if (!Object.keys(ch).length && !op.approve) return { err: '바뀐 내용이 없음.' };
        if (op.approve && r.state === '거절') return { err: '거절된 규칙은 먼저 보류로 되돌린 뒤 승인.' };
        if (why.length < 2) return { err: '수정 이유를 쓰기.' };
        r.prev = [...(r.prev || []), { at, by, name: r.name, rule: r.rule, when: r.when, except: r.except, scope: r.scope }].slice(-20);
        Object.assign(r, ch); r.src = r.src === 'AI 분석' ? 'AI 분석 + 사람 수정' : r.src; refresh(r);
        const from = r.state;
        if (op.approve) {
          if (r.n < MIN_CASES) return { err: `사례가 ${r.n}건임. ${MIN_CASES}건 이상이어야 승인 가능 (한 건으로 규칙을 확정하지 않음).` };
          r.state = '승인'; r.appr = { by, at, why, pv: cut(pv, 40) }; hist(r, from, '승인', `수정 후 승인: ${why}`);
        } else {
          if (from === '승인') { r.state = '검증 필요'; r.appr = Object.assign({}, r.appr, { off: at, offBy: by, offWhy: '수정됨 — 다시 승인 필요' }); }
          hist(r, from, r.state, `수정: ${why}`);
        }
        return { list, out: { id: r.id, to: r.state } };
      }
      const to = op.to, from = r.state;
      if (!STATES.includes(to) || !(MOVES[from] || []).includes(to)) return { err: `${from} → ${to}(으)로는 바꿀 수 없음.` };
      if (NEED_WHY(from, to) && why.length < 2) return { err: `${to} 이유를 쓰기.` };
      if ((to === '승인' || to === '검증 필요') && countOf(r) < MIN_CASES) return { err: `사례가 ${countOf(r)}건임. ${MIN_CASES}건 이상이어야 함 (한 건으로 규칙을 확정하지 않음).` };
      r.state = to; hist(r, from, to, why);
      if (to === '승인') r.appr = { by, at, why, pv: cut(pv, 40) }; else if (from === '승인') r.appr = Object.assign({}, r.appr, { off: at, offBy: by, offWhy: why });
      return { list, out: { id: r.id, to } };
    }
    if (op.type === 'merge') {
      const keep = find(op.keep), other = find(op.id);
      if (!keep || !other || keep === other) return { err: '합칠 규칙을 찾지 못함.' };
      if (keep.state === '거절' || other.state === '거절') return { err: '거절된 규칙은 합칠 수 없음.' };
      if (keep.kind !== other.kind) return { err: '종류가 다른 규칙은 합치지 않음 (충돌이면 하나를 보류·거절).' };
      addCases(keep, other.cases || []); addCases(keep, other.counters || [], true); refresh(keep);
      if (keep.state === '분석 중' && keep.n >= MIN_CASES) { hist(keep, '분석 중', '검증 필요', `${other.id} 사례 합침`); keep.state = '검증 필요'; }
      else hist(keep, keep.state, keep.state, `${other.id} 합침`);
      const f = other.state; other.state = '거절'; other.mergedInto = keep.id; hist(other, f, '거절', `${keep.id}에 합침${op.why ? ' — ' + cut(op.why, 200) : ''}`);
      if (f === '승인') other.appr = Object.assign({}, other.appr, { off: at, offBy: by, offWhy: `${keep.id}에 합침` });
      return { list, out: { keep: keep.id, id: other.id } };
    }
    return { err: '모르는 작업임.' };
  }

  /* 화면 표시: 통합 후보(비슷한 규칙) · 충돌(AI가 표시) · 같은 사례에서 나온 다른 종류 규칙 */
  function flagsOf(list) {
    const act = (list || []).filter(r => r.state !== '거절'), F = {};
    const add = (id, k, v) => { F[id] = F[id] || { dup: [], conflict: [], share: [] }; if (!F[id][k].includes(v)) F[id][k].push(v); };
    act.forEach(a => {
      ((a.rel || {}).conflict || []).forEach(b => { if (act.some(r => r.id === b)) { add(a.id, 'conflict', b); add(b, 'conflict', a.id); } });
      ((a.rel || {}).same || []).forEach(b => { const o = act.find(r => r.id === b); if (o && o.kind === a.kind) { add(a.id, 'dup', b); add(b, 'dup', a.id); } });
      act.forEach(b => {
        if (b.id <= a.id) return;
        if (a.kind === b.kind && sim(a.rule, b.rule) >= SIM_DUP) { add(a.id, 'dup', b.id); add(b.id, 'dup', a.id); }
        if (a.kind !== b.kind && (a.cases || []).some(c => (b.cases || []).some(d => d.k === c.k))) { add(a.id, 'share', b.id); add(b.id, 'share', a.id); }
      });
    });
    return F;
  }

  /* 이 게임 번역에 쓰는 승인 규칙: 그 언어 + (언어 공통 또는 이 게임) */
  const approved = (list, lk, gid) => (list || []).filter(r => r.state === '승인' && r.lang === lk && (!r.scope || r.scope === 'lang' || r.scope === gid));
  /* 규칙 묶음 버전: 쓰인 승인 규칙 번호·승인 시각으로 만든 짧은 값 */
  function ver(A) {
    if (!A || !A.length) return '';
    let h = 5381; A.map(r => r.id + '@' + ((r.appr || {}).at || '')).sort().join(',').split('').forEach(ch => { h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0; });
    return `S${A.length}-${h.toString(36).slice(-4)}`;
  }
  const coveredKeys = A => new Set((A || []).flatMap(r => (r.cases || []).map(c => c.k)));

  /* 번역 프롬프트 블록 (승인된 규칙만) — 프로필 항목별로 묶음 */
  function promptBlock(list, lk, gid, label, opt) {
    const A = approved(list, lk, gid); if (!A.length) return '';
    const one = r => `- [${r.id}${r.scope && r.scope !== 'lang' ? ' · 이 게임만' : ''}] ${r.rule}${r.when ? `\n  - 쓰는 상황: ${r.when}` : ''}${r.except ? `\n  - 쓰지 않는 경우: ${r.except}` : ''}${r.ai && r.hu && !(opt && opt.noEx) ? `\n  - 예: ‘${r.ai}’ → ‘${r.hu}’` : ''}`;
    const groups = [...CATS, ''].map(c => [c, A.filter(r => (r.cat || '') === c)]).filter(([, L]) => L.length);
    return `# 사람 번역에서 확인한 ${label || SHORT[lk]} 번역 규칙 (사람이 승인한 것만 · 규칙 묶음 ${ver(A)})
- 실제 사람 번역 사례 ${MIN_CASES}건 이상에서 반복되고 사람이 승인한 판단 기준이다. 표현을 고를 때 먼저 검토한다.
- 기계적으로 적용하지 않는다. 원문의 의미, 게임 규칙·정답·행동이 우선이다. 규칙과 상황이 맞지 않으면 따르지 않고 번역 이유(카드는 이유 칸)에 ‘규칙 ${SHORT[lk]}-Rxxx 적용 안 함: (이유)’.
${groups.map(([c, L]) => `## ${c || '기타'}\n${L.map(one).join('\n')}`).join('\n')}
`;
  }

  return { LANGS, SHORT, KINDS, STATES, CATS, IMPACTS, CONF, MIN_CASES, cleanCase, countOf, counterOf, confOf, sim, applyOp, flagsOf, ver, approved, coveredKeys, promptBlock, ids, MOVES, NOT_CASE_WHY };
});
