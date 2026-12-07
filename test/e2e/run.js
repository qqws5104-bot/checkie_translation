/* 화면 회귀 시험 (Playwright). 실행: npm run e2e  [시험 이름 일부]
   시험마다: 시험 데이터(test/fixtures/e2e)를 새 폴더에 복사 → GitHub 흉내 서버 + 사이트 서버를 새로 띄움 → 브라우저로 로그인 → 시험 → 끔.
   실데이터 Chris×Mas EN(2026-11-30 사이트에서 읽기만 해서 복사) + 예은 사람 번역 90줄. */
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..', '..'), FX = path.join(__dirname, '..', 'fixtures', 'e2e');
const PORT = 3999, GH = 4010, PW = 'e2e-test-pw';
const W = ms => new Promise(r => setTimeout(r, ms));
function freshData() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'checkie-e2e-')); fs.mkdirSync(path.join(dir, 'data'));
  const w = (n, o) => fs.writeFileSync(path.join(dir, 'data', n + '.json'), JSON.stringify(o));
  w('themes', { 'chris-mas': JSON.parse(fs.readFileSync(path.join(FX, 'chris-mas.json'), 'utf8')) }); w('settings', {}); w('terms', {}); w('fonts', {});
  return dir;
}
async function up(dir) {
  const mock = spawn(process.execPath, [path.join(__dirname, 'mock-gh.js'), dir, String(GH)], { stdio: 'ignore' });
  const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], env: Object.assign({}, process.env, { GITHUB_API_URL: `http://localhost:${GH}`, GITHUB_REPO: 'x/y', GITHUB_TOKEN: 't', ADMIN_PASSWORD: PW, PORT: String(PORT) }) });
  await new Promise((res, rej) => { const to = setTimeout(() => rej(new Error('서버가 뜨지 않음')), 8000); srv.stdout.on('data', d => { if (/listening/.test(d)) { clearTimeout(to); res(); } }); });
  return () => { srv.kill(); mock.kill(); };
}
(async () => {
  const { chromium } = require('playwright');
  const only = process.argv[2] || '', files = fs.readdirSync(__dirname).filter(f => f.endsWith('.e2e.js') && f.includes(only)).sort();
  let fail = 0;
  for (const f of files) {
    const dir = freshData(), down = await up(dir), b = await chromium.launch(), A = await b.newPage({ viewport: { width: 1280, height: 1000 } }), errs = [];
    A.on('pageerror', e => errs.push(e.message));
    const t0 = Date.now();
    try {
      await A.goto(`http://localhost:${PORT}/`); await A.fill('#li-id', 'yeun'); await A.fill('#li-pw', PW); await A.click('#login-form button[type=submit]'); await A.waitForSelector('.dash', { timeout: 15000 });
      await A.click('[data-goto="chris-mas|en"]'); await W(1500);
      await require(path.join(__dirname, f))(A, W, { human: JSON.parse(fs.readFileSync(path.join(FX, 'human-en.json'), 'utf8')) });
      if (errs.length) throw new Error('화면 오류: ' + errs.join(' / '));
      console.log(`ok   ${f} (${((Date.now() - t0) / 1000).toFixed(0)}초)`);
    } catch (e) { fail++; console.log(`FAIL ${f}: ${e.message}`); }
    finally { await b.close(); down(); fs.rmSync(dir, { recursive: true, force: true }); await W(300); }
  }
  console.log(fail ? `\n${fail}개 실패` : `\n${files.length}개 모두 통과`); process.exit(fail ? 1 : 0);
})();
