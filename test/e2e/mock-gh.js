/* GitHub Contents API 최소 흉내 (로컬 시험용). 파일 = sdata 폴더 */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const DIR = process.argv[2]; const sha = b => crypto.createHash('sha1').update(b).digest('hex');
const fp = p => path.join(DIR, decodeURIComponent(p));
const PORT = Number(process.argv[3] || 4010);
http.createServer((req, res) => {
  let body = ''; req.on('data', c => body += c); req.on('end', () => {
    const u = new URL(req.url, 'http://x'), p = u.pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '');
    const send = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (p.startsWith('/branches/')) return send(200, { name: 'data' });
    if (p.startsWith('/contents/')) {
      const f = fp(p.slice('/contents/'.length));
      if (req.method === 'GET') {
        if (fs.existsSync(f) && fs.statSync(f).isDirectory()) return send(200, fs.readdirSync(f).map(n => ({ name: n, type: 'file', size: fs.statSync(path.join(f, n)).size, sha: sha(fs.readFileSync(path.join(f, n))) })));
        if (!fs.existsSync(f)) return send(404, {});
        const b = fs.readFileSync(f); return send(200, { content: b.toString('base64'), sha: sha(b), size: b.length });
      }
      if (req.method === 'PUT') { const j = JSON.parse(body); const cur = fs.existsSync(f) ? sha(fs.readFileSync(f)) : null; if (cur && j.sha !== cur) return send(409, {}); fs.mkdirSync(path.dirname(f), { recursive: true }); const b = Buffer.from(j.content, 'base64'); fs.writeFileSync(f, b); return send(200, { content: { sha: sha(b) } }); }
      if (req.method === 'DELETE') { if (fs.existsSync(f)) fs.unlinkSync(f); return send(200, {}); }
    }
    send(404, {});
  });
}).listen(PORT);
