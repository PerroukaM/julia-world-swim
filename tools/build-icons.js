// Builds the tab icons from Julia's drawing in art.js, with her body bent along an arc
// (like a leaping dolphin).  Usage: node tools/build-icons.js   (needs Playwright)
//   assets/favicon.png          64×64, transparent
//   assets/apple-touch-icon.png 180×180, on white
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

const ARC = 3.3;     // how far the body bends, in radians (bigger = rounder)
const TURN = 0.15;  // overall rotation of the finished icon

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.setContent('<body></body>');
  await p.addScriptTag({ content: 'window.JULIA_CONFIG={brand:{}};window.JULIA_COUNTRIES={cell:128,cols:1,list:[]};' });
  await p.addScriptTag({ content: fs.readFileSync(path.join(root, 'art.js'), 'utf8').replace('document.currentScript &&', 'false &&') });
  const out = await p.evaluate(({ ARC, TURN }) => {
    // 1. Julia, straight, on a big canvas
    const S = 200, src = document.createElement('canvas');
    src.width = 900; src.height = 500;
    const sg = src.getContext('2d');
    window.JuliaArt.drawJulia(sg, 480, 250, S, 0, 0.3);   // drawJulia skips the PNG if absent
    // 2. bend it: each 1px column goes onto a circle, turned to follow the curve
    const L = 2 * 2.25 * S;                    // body length in px (tail tip to snout)
    const R = L / ARC;                         // radius of the arc
    const dst = document.createElement('canvas');
    dst.width = dst.height = 1100;
    const g = dst.getContext('2d');
    g.translate(550, 550 + R * 0.5); g.rotate(TURN);
    for (let x = 0; x < src.width; x++) {
      const a = (x - 480) / R;                 // angle along the arc
      g.save();
      g.rotate(a);
      g.translate(0, -R);
      g.drawImage(src, x, 0, 1.6, src.height, -0.3, -250, 1.6, src.height);
      g.restore();
    }
    // 3. trim to the drawn pixels
    const d = g.getImageData(0, 0, 1100, 1100).data;
    let x0 = 1100, y0 = 1100, x1 = 0, y1 = 0;
    for (let y = 0; y < 1100; y++) for (let x = 0; x < 1100; x++) {
      if (d[(y * 1100 + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    const make = (size, pad, bg) => {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const cg = c.getContext('2d');
      if (bg) { cg.fillStyle = bg; cg.fillRect(0, 0, size, size); }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, k = (size - pad * 2) / Math.max(w, h);
      cg.imageSmoothingQuality = 'high';
      cg.drawImage(dst, x0, y0, w, h, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k);
      return c.toDataURL('image/png');
    };
    return { fav: make(64, 2, null), apple: make(180, 18, '#fff'), big: make(512, 20, '#1E8BD8') };
  }, { ARC, TURN });
  const save = (f, u) => fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
  save(path.join(root, 'assets/favicon.png'), out.fav);
  save(path.join(root, 'assets/apple-touch-icon.png'), out.apple);
  if (process.argv[2]) save(process.argv[2], out.big);   // optional large preview
  await b.close();
})();
