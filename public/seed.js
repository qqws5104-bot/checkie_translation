/* 오류 심어 보기 (v36): 번역 복사본에 정답이 분명한 오류를 일부러 넣고, 검수(프로그램 + 검수 AI)가 몇 개를 잡는지 센다.
   실제 번역·검수 기록은 건드리지 않는다. 같은 씨앗(seed)이면 같은 오류가 만들어진다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Seed = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const CATS = ['정확성', '가독성', '통사구조', '오탈자'];
  const rng = seed => { let s = (Number(seed) >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
  const pick = (L, r) => L[Math.floor(r() * L.length)];
  const isCJK = lk => lk === 'ja' || lk === 'zh';
  const PROTECT = /\(\s*\)|~|♪|♬/;
  /* 단어 위치 목록 (영어: 알파벳 단어) */
  const words = s => { const out = []; const re = /[A-Za-z][A-Za-z'’]*/g; let m; while ((m = re.exec(s))) out.push({ w: m[0], i: m.index }); return out; };
  const put = (s, i, len, v) => s.slice(0, i) + v + s.slice(i + len);
  /* 단어 하나 빼기: 그 단어와 뒤 공백 하나만 (빈칸 괄호 안 공백은 그대로) */
  const cutWord = (s, x) => { const end = x.i + x.w.length, sp = s[end] === ' ' ? 1 : x.i > 0 && s[x.i - 1] === ' ' ? -1 : 0; return sp === 1 ? s.slice(0, x.i) + s.slice(end + 1) : sp === -1 ? s.slice(0, x.i - 1) + s.slice(end) : s.slice(0, x.i) + s.slice(end); };
  const SKIP = /^(ribbit|kero|gua)$/i;   /* 효과음(용어집 고정)은 건드리지 않음 */

  /* 오탈자: 영어 = 4글자 이상 단어의 가운데 두 글자 바꾸기 / 일본어·중국어 = 이웃한 두 글자 바꾸기 */
  function typo(lk, s, r) {
    if (isCJK(lk)) { const P = []; for (let i = 0; i < s.length - 1; i++) if (/[぀-ヿ一-鿿]/.test(s[i]) && /[぀-ヿ一-鿿]/.test(s[i + 1]) && s[i] !== s[i + 1]) P.push(i); if (!P.length) return null; const i = pick(P, r); return { to: put(s, i, 2, s[i + 1] + s[i]), sub: '오탈자', how: `‘${s.slice(i, i + 2)}’ 글자 순서 바꿈` }; }
    const W = words(s).filter(x => x.w.length >= 4 && !SKIP.test(x.w)); if (!W.length) return null;
    const x = pick(W, r), j = 1 + Math.floor(r() * (x.w.length - 2)); if (j + 1 >= x.w.length || x.w[j] === x.w[j + 1]) return null;
    const nw = x.w.slice(0, j) + x.w[j + 1] + x.w[j] + x.w.slice(j + 2);
    return { to: put(s, x.i, x.w.length, nw), sub: '오탈자', how: `${x.w} → ${nw}` };
  }
  /* 통사구조 (영어만): 관사 빼기 → be동사 수 바꾸기 */
  function syntax(lk, s, r) {
    if (lk !== 'en') return null;
    const art = words(s).filter(x => /^(a|an|the)$/i.test(x.w));
    if (art.length) { const x = pick(art, r); return { to: cutWord(s, x), sub: '문법 오류', how: `관사 ‘${x.w}’ 뺌` }; }
    const be = words(s).filter(x => /^(is|are|was|were)$/i.test(x.w));
    if (be.length) { const x = pick(be, r), sw = { is: 'are', are: 'is', was: 'were', were: 'was' }[x.w.toLowerCase()]; return { to: put(s, x.i, x.w.length, x.w[0] === x.w[0].toUpperCase() ? sw[0].toUpperCase() + sw.slice(1) : sw), sub: '문법 오류', how: `${x.w} → ${sw}` }; }
    return null;
  }
  /* 정확성: 숫자 바꾸기 → (선택지면) 다른 선택지로 바꾸기 → 내용어 하나 빼기(누락) */
  function accuracy(lk, s, r, ctx) {
    const nums = [...s.matchAll(/\d+/g)];
    if (nums.length) { const m = pick(nums, r), n = String(Number(m[0]) + 1); return { to: put(s, m.index, m[0].length, n), sub: '부정확한 의미', how: `숫자 ${m[0]} → ${n}` }; }
    if (ctx && ctx.other && ctx.other !== s) return { to: ctx.other, sub: '부정확한 의미', how: `선택지를 다른 선택지(‘${ctx.other}’)로 바꿈` };
    if (isCJK(lk)) { const seg = s.split(/([、，。,!！?？])/); const cand = seg.map((x, i) => [x, i]).filter(([x]) => x.length >= 3 && !PROTECT.test(x)); if (!cand.length) return null; const [x, i] = pick(cand, r), cut = x.slice(0, Math.ceil(x.length / 2)); seg[i] = cut; return { to: seg.join(''), sub: '누락', how: `‘${x}’ 뒷부분 뺌` }; }
    const W = words(s).filter(x => x.w.length >= 4 && !/^(this|that|with|from|have|your|ribbit)$/i.test(x.w)); if (W.length < 2) return null;
    const x = W.reduce((a, b) => (b.w.length > a.w.length ? b : a));
    return { to: cutWord(s, x), sub: '누락', how: `‘${x.w}’ 뺌` };
  }
  /* 가독성: 단어 순서 바꾸기 (영어 = 이웃한 두 단어, 일본어·중국어 = 쉼표 앞뒤) */
  function fluency(lk, s, r) {
    if (isCJK(lk)) { const m = s.match(/^(.+?)([、，,])(.+)$/); if (!m || m[1].length < 2 || m[3].length < 2) return null; const tail = m[3].match(/^(.*?)([。!！?？]*)$/); return { to: `${tail[1]}${m[2]}${m[1]}${tail[2]}`, sub: '배열 오류', how: '쉼표 앞뒤 순서 바꿈' }; }
    const W = words(s), P = []; for (let k = 1; k < W.length - 1; k++) { const a = W[k], b = W[k + 1]; if (/^\s+$/.test(s.slice(a.i + a.w.length, b.i)) && !SKIP.test(a.w) && !SKIP.test(b.w) && a.w.toLowerCase() !== b.w.toLowerCase()) P.push(k); }
    if (!P.length) return null;
    const k = pick(P, r), a = W[k], b = W[k + 1], mid = s.slice(a.i + a.w.length, b.i);
    return { to: s.slice(0, a.i) + b.w + mid + a.w + s.slice(b.i + b.w.length), sub: '배열 오류', how: `${a.w} ↔ ${b.w}` };
  }
  const FN = { 정확성: accuracy, 가독성: fluency, 통사구조: syntax, 오탈자: typo };

  /* rows: [{id, tr, other?}] → 유형마다 per개씩 고른 오류 목록. 같은 줄은 한 번만 */
  function build(lk, rows, opt) {
    const o = Object.assign({ per: 4, seed: 1 }, opt), r = rng(o.seed), used = new Set(), out = [], miss = {};
    const pool = rows.filter(x => String(x.tr || '').trim().length >= 2).map(x => x);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    CATS.forEach(cat => {
      let n = 0;
      for (const x of pool) { if (n >= o.per) break; if (used.has(x.id)) continue; const m = FN[cat](lk, String(x.tr), r, x); if (!m || m.to === x.tr || !m.to.trim()) continue; used.add(x.id); out.push({ id: x.id, cat, sub: m.sub, how: m.how, from: x.tr, to: m.to }); n++; }
      if (n < o.per) miss[cat] = o.per - n;
    });
    return { cases: out, short: miss };
  }
  /* 결과 집계: ans = {id: {v, err:[sub], why}}, prog = {id: [점검 키]}; ERR_SUB = 세부 유형 → 분류 */
  function score(test, ans, prog, ERR_SUB) {
    const by = {}; CATS.forEach(c => { by[c] = { n: 0, prog: 0, ai: 0, any: 0, type: 0 }; });
    const rows = test.cases.map(c => { const a = (ans || {})[c.id] || null, p = ((prog || {})[c.id] || []).length > 0, ai = !!(a && a.v && a.v !== 'PASS'), cats = a ? (a.err || []).map(e => ERR_SUB[e] || e) : [];
      const b = by[c.cat]; b.n++; if (p) b.prog++; if (ai) b.ai++; if (p || ai) b.any++; if (ai && cats.includes(c.cat)) b.type++;
      return Object.assign({}, c, { prog: p, ai, typeOk: ai && cats.includes(c.cat), ans: a }); });
    const seeded = new Set(test.cases.map(c => c.id)), ctl = Object.entries(ans || {}).filter(([id]) => !seeded.has(id)), flagged = ctl.filter(([, a]) => a.v && a.v !== 'PASS').length;
    return { by, rows, ctl: { n: ctl.length, flagged }, answered: test.cases.filter(c => (ans || {})[c.id]).length };
  }
  return { CATS, build, score, rng };
});
