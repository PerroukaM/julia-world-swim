// Shared artwork: Julia, flags, ocean background. Used by the game and the stand display.
(() => {
'use strict';
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);

// ── World data ──────────────────────────────────────────────
// Simple flags that read well as small round stamps.
const FLAGS = {
  'Ireland':        { v: ['#169B62', '#FFFFFF', '#FF883E'] },
  'Nigeria':        { v: ['#008751', '#FFFFFF', '#008751'] },
  "Côte d'Ivoire":  { v: ['#F77F00', '#FFFFFF', '#009E60'] },
  'Colombia':       { h: ['#FCD116', '#FCD116', '#003893', '#CE1126'] },
  'Italy':          { v: ['#009246', '#FFFFFF', '#CE2B37'] },
  'France':         { v: ['#0055A4', '#FFFFFF', '#EF4135'] },
  'Monaco':         { h: ['#CE1126', '#FFFFFF'] },
  'Germany':        { h: ['#000000', '#DD0000', '#FFCE00'] },
  'Netherlands':    { h: ['#AE1C28', '#FFFFFF', '#21468B'] },
  'Sweden':         { cross: ['#006AA7', '#FECC00'] },
  'Denmark':        { cross: ['#C8102E', '#FFFFFF'] },
  'Finland':        { cross: ['#FFFFFF', '#002F6C'] },
  'Estonia':        { h: ['#0072CE', '#000000', '#FFFFFF'] },
  'India':          { h: ['#FF9933', '#FFFFFF', '#138808'], wheel: '#000080' },
  'Bangladesh':     { disc: ['#006A4E', '#F42A41', -0.1] },
  'Mauritius':      { h: ['#EA2839', '#1A206D', '#FFD500', '#00A551'] },
  'Japan':          { disc: ['#FFFFFF', '#BC002D', 0] },
  'Peru':           { v: ['#D91023', '#FFFFFF', '#D91023'] },
  'Indonesia':      { h: ['#CE1126', '#FFFFFF'] },
  'Thailand':       { h: ['#A51931', '#F4F5F8', '#2D2A4A', '#2D2A4A', '#F4F5F8', '#A51931'] },
};

const REGIONS = [
  { name: 'Atlantic Ocean',     top: '#35B8EE', bot: '#0A4F8F', countries: ['Ireland', 'Nigeria', "Côte d'Ivoire", 'Colombia'] },
  { name: 'Mediterranean Sea',  top: '#3FD0E6', bot: '#0B6AA8', countries: ['Italy', 'France', 'Monaco'] },
  { name: 'North Sea & Baltic', top: '#5AA6D6', bot: '#173F73', countries: ['Germany', 'Netherlands', 'Sweden', 'Denmark', 'Finland', 'Estonia'] },
  { name: 'Indian Ocean',       top: '#2CCBC4', bot: '#0B5E87', countries: ['India', 'Bangladesh', 'Mauritius'] },
  { name: 'Pacific Ocean',      top: '#4E9BF5', bot: '#122B6B', countries: ['Japan', 'Peru', 'Indonesia', 'Thailand', 'Colombia'] },
];

// ── Drawing: Julia ──────────────────────────────────────────
function bodyPath(g) {
  g.moveTo(0.98, 0.03);
  g.bezierCurveTo(0.9, -0.08, 0.76, -0.1, 0.68, -0.2);
  g.bezierCurveTo(0.55, -0.43, 0.25, -0.43, 0.02, -0.4);
  g.bezierCurveTo(-0.4, -0.37, -0.72, -0.16, -0.9, -0.02);
  g.bezierCurveTo(-0.72, 0.1, -0.4, 0.3, 0.05, 0.3);
  g.bezierCurveTo(0.45, 0.3, 0.72, 0.2, 0.98, 0.03);
  g.closePath();
}

function drawJuliaVector(g, x, y, s, tilt, t, hurt = false) {
  const flap = Math.sin(t * 9) * 0.16;
  const fin = hurt ? '#E2556B' : '#0262C2';
  g.save();
  g.translate(x, y); g.rotate(tilt); g.scale(s, s);

  // tail flukes
  g.save();
  g.translate(-0.86, 0); g.rotate(flap); g.translate(0.86, 0);
  g.fillStyle = fin;
  g.beginPath();
  g.moveTo(-0.84, 0);
  g.quadraticCurveTo(-1.02, -0.08, -1.24, -0.36);
  g.quadraticCurveTo(-1.12, 0, -1.24, 0.36);
  g.quadraticCurveTo(-1.02, 0.08, -0.84, 0);
  g.fill();
  g.restore();

  // dorsal fin
  g.fillStyle = fin;
  g.beginPath();
  g.moveTo(0.06, -0.37);
  g.quadraticCurveTo(-0.12, -0.74, -0.4, -0.78);
  g.quadraticCurveTo(-0.28, -0.52, -0.42, -0.32);
  g.closePath(); g.fill();

  // body
  const grad = g.createLinearGradient(0, -0.42, 0, 0.3);
  grad.addColorStop(0, hurt ? '#FF8A9B' : '#2B9BFF');
  grad.addColorStop(1, hurt ? '#E2556B' : '#037EF3');
  g.fillStyle = grad;
  g.beginPath(); bodyPath(g); g.fill();

  // belly
  g.save();
  g.beginPath(); bodyPath(g); g.clip();
  g.fillStyle = '#D6EEFF';
  g.beginPath(); g.ellipse(0.12, 0.33, 0.86, 0.2, 0, 0, Math.PI * 2); g.fill();
  g.restore();

  // pectoral fin
  g.fillStyle = fin;
  g.beginPath();
  g.moveTo(0.3, 0.15);
  g.quadraticCurveTo(0.24, 0.46, -0.02, 0.52 + flap * 0.4);
  g.quadraticCurveTo(0.1, 0.3, 0.1, 0.17);
  g.closePath(); g.fill();

  // eye
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(0.5, -0.12, 0.09, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#0E1C33';
  g.beginPath(); g.arc(0.52, -0.115, 0.06, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(0.54, -0.14, 0.022, 0, Math.PI * 2); g.fill();

  // blush and smile
  g.fillStyle = 'rgba(255,120,150,.5)';
  g.beginPath(); g.ellipse(0.6, 0.05, 0.075, 0.04, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#0B3A6B'; g.lineWidth = 0.032; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0.7, 0.08); g.quadraticCurveTo(0.82, 0.13, 0.95, 0.05); g.stroke();

  g.restore();
}

function paintFlag(g, f, r) {
  // assumes origin at center and a clip of radius r
  const d = r * 2;
  if (f.v) f.v.forEach((c, i) => { g.fillStyle = c; g.fillRect(-r + (d / f.v.length) * i - 0.5, -r, d / f.v.length + 1, d); });
  if (f.h) f.h.forEach((c, i) => { g.fillStyle = c; g.fillRect(-r, -r + (d / f.h.length) * i - 0.5, d, d / f.h.length + 1); });
  if (f.cross) {
    g.fillStyle = f.cross[0]; g.fillRect(-r, -r, d, d);
    g.fillStyle = f.cross[1];
    g.fillRect(-r, -r * 0.2, d, r * 0.4);
    g.fillRect(-r * 0.45, -r, r * 0.4, d);
  }
  if (f.disc) {
    g.fillStyle = f.disc[0]; g.fillRect(-r, -r, d, d);
    g.fillStyle = f.disc[1];
    g.beginPath(); g.arc(f.disc[2] * r, 0, r * 0.46, 0, Math.PI * 2); g.fill();
  }
  if (f.wheel) {
    g.strokeStyle = f.wheel; g.lineWidth = r * 0.06;
    g.beginPath(); g.arc(0, 0, r * 0.2, 0, Math.PI * 2); g.stroke();
  }
}

function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
}

const makeBubbles = (n = 34) => Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), r: rand(1.5, 5), s: rand(0.03, 0.09), w: rand(0, 6) }));

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// view = { W, H, U }
function drawBackground(ctx, view, bubbles, t, regA, regB, blend, scroll) {
  const { W, H, U } = view;
  const A = REGIONS[regA], B = REGIONS[regB];
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, mix(A.top, B.top, blend));
  grad.addColorStop(1, mix(A.bot, B.bot, blend));
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  // light rays
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = ((i * (W + 300)) / 5 - scroll * 0.04 + t * 8) % (W + 300) - 150;
    const sway = Math.sin(t * 0.4 + i) * 40;
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 70, 0);
    ctx.lineTo(x - 60 + sway, H); ctx.lineTo(x - 180 + sway, H);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // surface waves
  const sy = H * 0.055;
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  ctx.beginPath(); ctx.moveTo(0, 0);
  for (let x = 0; x <= W + 20; x += 20) ctx.lineTo(x, sy + Math.sin(x * 0.025 + t * 2 + scroll * 0.01) * 6);
  ctx.lineTo(W, 0); ctx.closePath(); ctx.fill();

  // bubbles
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  for (const b of bubbles) {
    const bx = b.x * W + Math.sin(t * 2 + b.w) * 6;
    ctx.beginPath(); ctx.arc(bx, b.y * H, b.r, 0, Math.PI * 2); ctx.fill();
  }

  // seaweed
  const base = H * 0.93;
  const gap = Math.max(90, W / 7);
  const off = scroll * 0.6 % gap;
  ctx.lineCap = 'round';
  for (let i = -1; i < W / gap + 2; i++) {
    const x = i * gap - off + (i % 2) * gap * 0.35;
    const h = H * (0.08 + ((i * 7919) % 5 + 5) % 5 * 0.012);
    ctx.strokeStyle = i % 2 ? '#1FA97A' : '#18916A';
    ctx.lineWidth = Math.max(5, U * 0.14);
    ctx.beginPath(); ctx.moveTo(x, base + 6);
    ctx.quadraticCurveTo(x + Math.sin(t * 1.6 + i) * 18, base - h * 0.5, x + Math.sin(t * 1.6 + i + 1) * 14, base - h);
    ctx.stroke();
  }

  // sand
  ctx.fillStyle = '#F2D9A6';
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W + 30; x += 30) ctx.lineTo(x, base + Math.sin((x + scroll * 0.6) * 0.012) * 8);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(200,160,100,.35)';
  for (let i = 0; i < 14; i++) {
    const x = ((i * 137 - scroll * 0.6) % (W + 40) + W + 40) % (W + 40) - 20;
    ctx.beginPath(); ctx.arc(x, base + 18 + (i % 3) * 9, 3, 0, Math.PI * 2); ctx.fill();
  }
}

// ── Brand artwork (optional image files, see config.js) ─────
const brand = { julia: null, logo: null };
function loadImage(src) {
  return new Promise((res) => {
    if (!src) return res(null);
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}
const brandReady = Promise.all([
  loadImage(window.JULIA_CONFIG?.brand?.julia).then((i) => { brand.julia = i; }),
  loadImage(window.JULIA_CONFIG?.brand?.logo).then((i) => { brand.logo = i; }),
]);

// Draws Julia centred on (x, y). s = half her body length.
function drawJulia(g, x, y, s, tilt, t, hurt = false) {
  const img = brand.julia;
  if (!img) return drawJuliaVector(g, x, y, s, tilt, t, hurt);
  const w = s * 2.5, h = w * (img.height / img.width);
  const bob = Math.sin(t * 9) * 0.04;
  g.save();
  g.translate(x, y); g.rotate(tilt + bob);
  if (hurt) g.globalAlpha = 0.6;
  g.drawImage(img, -w / 2, -h / 2, w, h);
  g.restore();
}

window.JuliaArt = { FLAGS, REGIONS, drawJulia, paintFlag, drawBackground, makeBubbles, brand, brandReady, roundRectPath };
})();
