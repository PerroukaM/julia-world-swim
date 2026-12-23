// Makes the recruitment pages (/rec/) from the main ones: the same pages, with
// recruitment mode switched on and every file loaded from the main folder.
//   node tools/build-rec-pages.js <site folder>     (the deploy runs this; locally: node tools/build-rec-pages.js .)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(process.argv[2] || root, 'rec');
fs.mkdirSync(out, { recursive: true });
for (const page of ['index.html', 'display.html']) {
  const html = fs.readFileSync(path.join(process.argv[2] || root, page), 'utf8');
  if (!html.includes('<head>')) throw new Error(`${page}: no <head>`);
  const rec = html.replace('<head>', '<head>\n  <base href="../">\n  <script>window.JULIA_MODE = "rec";</script>');
  fs.writeFileSync(path.join(out, page), rec);
}
console.log('recruitment pages written to', out);
