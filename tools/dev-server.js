// Local test server: serves the game and runs backend/Code.gs against an
// in-memory fake Google Sheet, so the full flow can be tried without Google.
//   node tools/dev-server.js [port]
// Then set apiUrl to "/api" (open http://localhost:8080/?api=/api).
const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const port = +process.argv[2] || 8080;

// ── Minimal Apps Script stand-ins ───────────────────────────
function makeSheet(name) {
  const rows = [];
  const sh = {
    name, rows,
    appendRow: (r) => { rows.push(r.map((v) => (typeof v === 'string' ? v.replace(/^'/, '') : v))); },
    setFrozenRows() {},
    getRange(a, col, nr, nc) {
      if (typeof a === 'string') return { setNumberFormat() {} };
      return {
        setValues(vals) { vals.forEach((v, i) => v.forEach((x, j) => { rows[a - 1 + i][col - 1 + j] = x; })); },
      };
    },
    getDataRange: () => ({ getValues: () => rows.map((r) => r.slice()) }),
  };
  return sh;
}
const sheets = {};
const cacheStore = new Map();
const sandbox = {
  console,
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = makeSheet(n)) }) },
  CacheService: { getScriptCache: () => ({
    get: (k) => { const v = cacheStore.get(k); return v && v.exp > Date.now() ? v.val : null; },
    put: (k, val, ttl) => cacheStore.set(k, { val, exp: Date.now() + ttl * 1000 }),
    remove: (k) => cacheStore.delete(k),
  }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ body: s, setMimeType() { return this; } }) },
  Utilities: {
    DigestAlgorithm: { SHA_256: 'sha256' },
    getUuid: () => crypto.randomUUID(),
    computeDigest: (_, s) => [...crypto.createHash('sha256').update(String(s)).digest()].map((b) => (b > 127 ? b - 256 : b)),
  },
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'backend/Code.gs'), 'utf8'), sandbox);
sandbox.__sheets = sheets;

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.md': 'text/plain' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const out = req.method === 'POST'
        ? sandbox.doPost({ postData: { contents: body } })
        : sandbox.doGet({ parameter: Object.fromEntries(url.searchParams) });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(out.body);
    });
    return;
  }
  if (url.pathname === '/__sheet') { // debug view of the fake sheet
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(Object.fromEntries(Object.entries(sheets).map(([k, v]) => [k, v.rows])), null, 1));
  }
  const file = path.join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(port, () => console.log(`Dev server on http://localhost:${port}  (game: /?api=/api, stand: /display.html?api=/api)`));
