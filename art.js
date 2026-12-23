// Shared artwork: Julia, flags, ocean background. Used by the game and the stand display.
(() => {
'use strict';
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);

// ── World data ──────────────────────────────────────────────
// Simple flags that read well as small round stamps.
// ── Countries & flags (countries.js + assets/flags.webp, built by tools/build-flags.js) ──
const DATA = window.JULIA_COUNTRIES || { cell: 128, cols: 1, list: [] };
const COUNTRY = {};
DATA.list.forEach(([, name], i) => { COUNTRY[name] = i; });
const inSea = (n) => DATA.list.filter((c) => c[2] === n).map((c) => c[1]);

const REGIONS = [
  { name: 'Atlantic Ocean',     top: '#35B8EE', bot: '#0A4F8F', countries: inSea(0) },
  { name: 'Mediterranean Sea',  top: '#3FD0E6', bot: '#0B6AA8', countries: inSea(1) },
  { name: 'North Sea & Baltic', top: '#5AA6D6', bot: '#173F73', countries: inSea(2) },
  { name: 'Indian Ocean',       top: '#2CCBC4', bot: '#0B5E87', countries: inSea(3) },
  { name: 'Pacific Ocean',      top: '#4E9BF5', bot: '#122B6B', countries: inSea(4) },
];

// Recruitment version: the "countries" are AIESEC values & skills, one sea per group.
// ITEM_COLOR gives each item its group's colour for the bubble Julia collects.
const ITEMS = window.JULIA_CONFIG && window.JULIA_CONFIG.items;
const ITEM_COLOR = {};
if (ITEMS && ITEMS.length) {
  const seas = REGIONS.slice();
  REGIONS.length = 0;
  ITEMS.forEach((grp, i) => {
    const sea = seas[i % seas.length];
    REGIONS.push({ name: grp.group, top: sea.top, bot: sea.bot, countries: grp.list.slice(), color: grp.color });
    grp.list.forEach((item) => { ITEM_COLOR[item] = grp.color || '#037EF3'; });
  });
}
const itemColor = (name) => ITEM_COLOR[name];

// Same version tag as this script, so a new deploy also loads new flags.
const VERSION = (document.currentScript && new URL(document.currentScript.src, location.href).searchParams.get('v')) || '';
const flagSprite = new Image();
const flagsReady = new Promise((res) => { flagSprite.onload = res; flagSprite.onerror = res; });
flagSprite.src = 'assets/flags.webp' + (VERSION ? `?v=${VERSION}` : '');
const flagsLoaded = () => flagSprite.complete && flagSprite.naturalWidth > 0;

// ── Drawing: Julia ──────────────────────────────────────────
// Julia: a friendly turquoise dolphin, drawn facing right in units where her body
// runs from x = -1 (tail) to x = 1 (snout). Styled after the AIESEC mascot.
function bodyPath(g) {
  g.moveTo(1.16, 0.05);
  g.bezierCurveTo(1.17, -0.04, 1.02, -0.08, 0.8, -0.12);   // top of the (longer) snout
  g.bezierCurveTo(0.73, -0.13, 0.69, -0.2, 0.62, -0.32);   // up to the forehead
  g.bezierCurveTo(0.5, -0.5, 0.2, -0.54, -0.12, -0.49);    // round head
  g.bezierCurveTo(-0.7, -0.44, -1.25, -0.3, -1.7, -0.36);  // long arched back, tail curving up
  g.bezierCurveTo(-1.77, -0.37, -1.79, -0.24, -1.73, -0.22); // slim tail stock
  g.bezierCurveTo(-1.35, -0.14, -0.85, 0.36, 0.0, 0.37);   // belly
  g.bezierCurveTo(0.45, 0.38, 0.75, 0.27, 0.92, 0.18);     // chin
  g.bezierCurveTo(1.04, 0.13, 1.15, 0.12, 1.16, 0.05);
  g.closePath();
}

const JULIA = {
  body: '#5CC6E6', bodyDark: '#3DB0DF', belly: '#D9F4F9', stripe: '#2F8CD6', stripe2: '#4AA7E0',
  fin: '#3AA9DC', iris: '#2F6FD8', ink: '#163A6E', lip: '#7C5AA8', blush: 'rgba(255,130,170,.45)',
};
const HURT = { ...JULIA, body: '#FF9AAE', bodyDark: '#F0708A', stripe: '#D9506C', stripe2: '#E7728A', fin: '#E9677F' };

function drawJuliaVector(g, x, y, s, tilt, t, hurt = false) {
  const P = hurt ? HURT : JULIA;
  const flap = Math.sin(t * 9) * 0.16;
  g.save();
  g.translate(x, y); g.rotate(tilt); g.scale(s, s);
  g.lineCap = 'round'; g.lineJoin = 'round';

  // tail flukes
  g.save();
  g.translate(-1.72, -0.29); g.rotate(-0.28 + flap);
  g.fillStyle = P.fin;
  g.beginPath();                                   // wide, flat dolphin flukes
  g.moveTo(0.06, 0);
  g.bezierCurveTo(-0.1, -0.06, -0.3, -0.2, -0.46, -0.24);
  g.quadraticCurveTo(-0.34, -0.06, -0.26, 0);
  g.quadraticCurveTo(-0.34, 0.08, -0.44, 0.24);
  g.bezierCurveTo(-0.3, 0.2, -0.1, 0.07, 0.06, 0);
  g.fill();
  g.restore();

  // dorsal fin with a darker stripe
  g.fillStyle = P.fin;
  g.beginPath();
  g.moveTo(-0.14, -0.47);
  g.quadraticCurveTo(-0.3, -0.84, -0.66, -0.88);
  g.quadraticCurveTo(-0.5, -0.6, -0.68, -0.38);
  g.closePath(); g.fill();
  g.strokeStyle = P.stripe; g.lineWidth = 0.05;
  g.beginPath(); g.moveTo(-0.23, -0.52); g.quadraticCurveTo(-0.35, -0.74, -0.58, -0.8); g.stroke();

  // body
  const grad = g.createLinearGradient(0, -0.5, 0, 0.36);
  grad.addColorStop(0, P.bodyDark);
  grad.addColorStop(0.55, P.body);
  g.fillStyle = grad;
  g.beginPath(); bodyPath(g); g.fill();

  g.save();
  g.beginPath(); bodyPath(g); g.clip();
  // pale belly and lower jaw
  g.fillStyle = P.belly;
  g.beginPath(); g.ellipse(-0.1, 0.4, 1.2, 0.27, -0.1, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(0.88, 0.17, 0.32, 0.1, -0.12, 0, Math.PI * 2); g.fill();
  // curved stripes along the back
  g.strokeStyle = P.stripe; g.lineWidth = 0.075;
  g.beginPath(); g.moveTo(0.56, -0.38); g.bezierCurveTo(0.2, -0.32, -0.5, -0.38, -1.25, -0.28); g.stroke();
  g.strokeStyle = P.stripe2; g.lineWidth = 0.05;
  g.beginPath(); g.moveTo(0.3, -0.5); g.bezierCurveTo(-0.1, -0.44, -0.9, -0.44, -1.62, -0.3); g.stroke();
  g.beginPath(); g.moveTo(0.86, -0.12); g.quadraticCurveTo(0.7, -0.2, 0.52, -0.25); g.stroke();
  // inflatable shine
  g.fillStyle = 'rgba(255,255,255,.45)';
  g.beginPath(); g.ellipse(0.1, -0.39, 0.3, 0.045, -0.08, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(1.0, -0.03, 0.09, 0.025, -0.15, 0, Math.PI * 2); g.fill();
  g.restore();

  // pectoral fin
  g.fillStyle = P.fin;
  g.beginPath();
  g.moveTo(0.3, 0.17);
  g.quadraticCurveTo(0.22, 0.48, -0.03, 0.55 + flap * 0.4);
  g.quadraticCurveTo(0.08, 0.32, 0.08, 0.18);
  g.closePath(); g.fill();

  // big friendly eye
  g.fillStyle = '#fff'; g.strokeStyle = P.ink; g.lineWidth = 0.018;
  g.beginPath(); g.ellipse(0.5, -0.19, 0.11, 0.13, -0.1, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = P.iris;
  g.beginPath(); g.arc(0.53, -0.17, 0.078, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#0E1C33';
  g.beginPath(); g.arc(0.545, -0.165, 0.042, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(0.565, -0.195, 0.022, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(0.515, -0.135, 0.011, 0, Math.PI * 2); g.fill();
  // eyebrow
  g.strokeStyle = P.ink; g.lineWidth = 0.018;
  g.beginPath(); g.moveTo(0.42, -0.39); g.quadraticCurveTo(0.52, -0.45, 0.62, -0.39); g.stroke();

  // blush and smile
  g.fillStyle = P.blush;
  g.beginPath(); g.ellipse(0.6, -0.02, 0.06, 0.032, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = P.lip; g.lineWidth = 0.035;
  g.beginPath(); g.moveTo(1.12, 0.08); g.quadraticCurveTo(0.86, 0.18, 0.63, 0.07); g.stroke();
  g.lineWidth = 0.025;
  g.beginPath(); g.moveTo(0.63, 0.07); g.lineTo(0.6, 0.03); g.stroke();

  g.restore();
}

// Draws a country's flag filling the square -r..r around the origin (callers clip it round).
function paintFlag(g, name, r) {
  const i = COUNTRY[name];
  if (i === undefined || !flagsLoaded()) {
    g.fillStyle = '#DCEBFA'; g.fillRect(-r, -r, r * 2, r * 2);
    return;
  }
  const c = DATA.cell;
  g.drawImage(flagSprite, (i % DATA.cols) * c, Math.floor(i / DATA.cols) * c, c, c, -r, -r, r * 2, r * 2);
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

window.JuliaArt = { REGIONS, itemColor, flagsReady, flagsLoaded, drawJulia, paintFlag, drawBackground, makeBubbles, brand, brandReady, roundRectPath };
})();
