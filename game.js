(() => {
'use strict';

// ── Settings ────────────────────────────────────────────────
const params = new URLSearchParams(location.search);
const C = Object.assign({
  signupUrl: 'https://aiesec.org/',
  eventName: '',
  gameSeconds: 60,
  lives: 3,
  leaderboardSize: 10,
  kioskResetSeconds: 90,
  storageKey: 'julia-world-swim',
}, window.JULIA_CONFIG || {});
if (params.get('seconds')) C.gameSeconds = Math.max(5, +params.get('seconds') || C.gameSeconds);

const $ = (s) => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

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

// ── Canvas ──────────────────────────────────────────────────
const canvas = $('#game');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, U = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.min(W, H) / 10;
}
addEventListener('resize', resize);
resize();

const playTop = () => H * 0.13;
const playBot = () => H * 0.9;
const juliaSize = () => clamp(U * 0.95, 30, 70);
const juliaX = () => Math.max(W * 0.2, juliaSize() * 1.5);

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

function drawJulia(g, x, y, s, tilt, t, hurt = false) {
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

// ── Drawing: stamps, trash, star ────────────────────────────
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

function drawStamp(g, e, t) {
  const r = e.r;
  g.save();
  g.translate(e.x, e.y);
  const pulse = 1 + Math.sin(t * 4 + e.ph) * 0.04;
  g.scale(pulse, pulse);
  // glow
  g.fillStyle = 'rgba(255,255,255,.18)';
  g.beginPath(); g.arc(0, 0, r * 1.25, 0, Math.PI * 2); g.fill();
  // flag
  g.save();
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.clip();
  paintFlag(g, FLAGS[e.country], r);
  // shine
  g.fillStyle = 'rgba(255,255,255,.22)';
  g.beginPath(); g.ellipse(-r * 0.3, -r * 0.45, r * 0.55, r * 0.3, -0.5, 0, Math.PI * 2); g.fill();
  g.restore();
  g.lineWidth = Math.max(3, r * 0.13); g.strokeStyle = '#fff';
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
  // label
  const fs = Math.max(11, r * 0.42);
  g.font = `800 ${fs}px Nunito, ui-rounded, system-ui, sans-serif`;
  const tw = g.measureText(e.country).width;
  g.fillStyle = 'rgba(11,37,69,.72)';
  roundRect(g, -tw / 2 - 7, r + 4, tw + 14, fs + 8, (fs + 8) / 2); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(e.country, 0, r + 4 + (fs + 8) / 2 + 1);
  g.restore();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawTrash(g, e, t) {
  const r = e.r;
  g.save();
  g.translate(e.x, e.y); g.rotate(e.rot);
  g.lineJoin = 'round';
  if (e.kind === 'bottle') {
    g.fillStyle = 'rgba(190,240,225,.85)'; g.strokeStyle = 'rgba(40,110,100,.8)'; g.lineWidth = r * 0.08;
    roundRect(g, -r * 0.42, -r * 0.6, r * 0.84, r * 1.5, r * 0.25); g.fill(); g.stroke();
    roundRect(g, -r * 0.22, -r * 0.95, r * 0.44, r * 0.4, r * 0.1); g.fill(); g.stroke();
    g.fillStyle = '#2F80ED'; roundRect(g, -r * 0.26, -r * 1.12, r * 0.52, r * 0.22, r * 0.06); g.fill();
    g.fillStyle = 'rgba(248,90,64,.85)'; g.fillRect(-r * 0.42, -r * 0.15, r * 0.84, r * 0.4);
  } else if (e.kind === 'can') {
    g.fillStyle = '#E63946'; g.strokeStyle = '#7A1C24'; g.lineWidth = r * 0.08;
    roundRect(g, -r * 0.5, -r * 0.75, r * 1.0, r * 1.5, r * 0.15); g.fill(); g.stroke();
    g.fillStyle = '#C9D3DD';
    g.fillRect(-r * 0.5, -r * 0.75, r, r * 0.18); g.fillRect(-r * 0.5, r * 0.57, r, r * 0.18);
    g.fillStyle = '#fff'; g.fillRect(-r * 0.5, -r * 0.1, r, r * 0.12);
    // dent
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(-r * 0.1, -r * 0.4); g.lineTo(r * 0.2, r * 0.3); g.stroke();
  } else { // bag
    const wob = Math.sin(t * 3 + e.ph) * r * 0.12;
    g.fillStyle = 'rgba(255,255,255,.78)'; g.strokeStyle = 'rgba(120,140,160,.9)'; g.lineWidth = r * 0.07;
    g.beginPath();
    g.moveTo(-r * 0.7, -r * 0.4);
    g.quadraticCurveTo(-r * 0.9 - wob, r * 0.4, -r * 0.5, r * 0.85);
    g.quadraticCurveTo(0, r * 1.05 + wob, r * 0.5, r * 0.85);
    g.quadraticCurveTo(r * 0.9 + wob, r * 0.4, r * 0.7, -r * 0.4);
    g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(-r * 0.4, -r * 0.6, r * 0.22, r * 0.32, 0, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.ellipse(r * 0.4, -r * 0.6, r * 0.22, r * 0.32, 0, 0, Math.PI * 2); g.stroke();
  }
  g.restore();
}

function drawStar(g, e, t) {
  const r = e.r;
  g.save();
  g.translate(e.x, e.y); g.rotate(t * 1.5);
  g.shadowColor = '#FFE08A'; g.shadowBlur = r * 0.9;
  g.fillStyle = '#FFC845'; g.strokeStyle = '#fff'; g.lineWidth = r * 0.12;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath(); g.fill(); g.shadowBlur = 0; g.stroke();
  g.restore();
}

// ── Background ──────────────────────────────────────────────
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
}

const bubbles = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: rand(1.5, 5), s: rand(0.03, 0.09), w: rand(0, 6) }));

function drawBackground(t, regA, regB, blend, scroll) {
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

// ── Sound ───────────────────────────────────────────────────
let actx = null;
let muted = localStorage.getItem(C.storageKey + ':muted') === '1';
function tone(f, d, type = 'sine', v = 0.12, f2) {
  if (muted) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const now = actx.currentTime;
    const o = actx.createOscillator(), gn = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, now);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, now + d);
    gn.gain.setValueAtTime(v, now); gn.gain.exponentialRampToValueAtTime(0.0001, now + d);
    o.connect(gn).connect(actx.destination); o.start(now); o.stop(now + d + 0.02);
  } catch (_) { /* audio not available */ }
}
const seq = (notes, step, type, v) => notes.forEach((f, i) => setTimeout(() => tone(f, step * 1.6, type, v), i * step * 1000));
const sfx = {
  collect: () => seq([660, 990], 0.06, 'triangle', 0.12),
  country: () => seq([523, 659, 784], 0.07, 'triangle', 0.12),
  star:    () => seq([523, 659, 784, 1047, 1319], 0.06, 'square', 0.05),
  hit:     () => tone(220, 0.35, 'sawtooth', 0.1, 60),
  count:   () => tone(440, 0.12, 'sine', 0.12),
  go:      () => tone(880, 0.25, 'sine', 0.14),
  end:     () => seq([784, 659, 523, 659, 784, 1047], 0.11, 'triangle', 0.1),
};
function setMuted(m) {
  muted = m; localStorage.setItem(C.storageKey + ':muted', m ? '1' : '0');
  $('#muteBtn').textContent = m ? '🔇' : '🔊';
}

// ── Leaderboard storage ─────────────────────────────────────
function loadScores() {
  try { return JSON.parse(localStorage.getItem(C.storageKey + ':scores')) || []; } catch (_) { return []; }
}
function saveScores(list) { localStorage.setItem(C.storageKey + ':scores', JSON.stringify(list.slice(0, 5000))); }
function sorted(list) { return [...list].sort((a, b) => b.score - a.score || a.ts - b.ts); }
function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 5; i++) s += A[(Math.random() * A.length) | 0];
  return 'JW-' + s;
}

// ── Game state ──────────────────────────────────────────────
let state = 'menu';    // menu | countdown | play | over
let G = null;
let time = 0;
let countdown = 0;
let particles = [];
let floats = [];
let menuRegion = 0, menuPrev = 0, menuBlend = 1, menuTimer = 0;

function newGame() {
  return {
    t: 0, score: 0, lives: C.lives, combo: 0, mult: 1,
    entities: [], spawnT: 0.8, region: 0, prevRegion: 0, regionBlend: 1,
    banner: { text: REGIONS[0].name, life: 2.2 },
    visited: new Map(), stamps: 0, stars: 0, hits: 0,
    inv: 0, shake: 0, jy: (playTop() + playBot()) / 2, ty: (playTop() + playBot()) / 2,
    tilt: 0, scroll: 0, endReason: '', code: '',
  };
}

// ── Input ───────────────────────────────────────────────────
const keys = {};
let pointerDown = false;
function setTarget(clientY) {
  if (!G) return;
  const rect = canvas.getBoundingClientRect();
  G.ty = clamp(clientY - rect.top, playTop(), playBot());
}
canvas.addEventListener('pointerdown', (e) => { pointerDown = true; setTarget(e.clientY); });
canvas.addEventListener('pointermove', (e) => { if (pointerDown || e.pointerType === 'mouse') setTarget(e.clientY); });
addEventListener('pointerup', () => { pointerDown = false; });
addEventListener('pointercancel', () => { pointerDown = false; });
addEventListener('keydown', (e) => {
  keys[e.key] = true;
  if ((e.key === ' ' || e.key === 'Enter') && state === 'menu' && !$('#start').hidden) { e.preventDefault(); startGame(); }
});
addEventListener('keyup', (e) => { keys[e.key] = false; });

// ── Flow ────────────────────────────────────────────────────
const screens = ['#start', '#over', '#boardScreen', '#admin'];
function show(id) { screens.forEach((s) => { $(s).hidden = s !== id; }); }

function startGame() {
  G = newGame();
  particles = []; floats = [];
  state = 'countdown'; countdown = 3.0;
  show(null);
  $('#hud').hidden = false;
  updateHud(true);
  sfx.count();
}

function endGame(reason) {
  if (state !== 'play') return;
  state = 'over';
  G.endReason = reason;
  G.code = makeCode();
  sfx.end();
  setTimeout(showResults, 700);
}

function goMenu() {
  state = 'menu'; G = null;
  $('#hud').hidden = true;
  renderBest();
  show('#start');
}

// ── Update ──────────────────────────────────────────────────
function addBurst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), sp = rand(60, 220);
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.4, 0.8), max: 0.8, r: rand(2, 5), color });
  }
}
function addFloat(x, y, text, color = '#fff', big = false) {
  floats.push({ x, y, text, color, life: 1.1, big });
}

function spawn(g) {
  const p = g.t / C.gameSeconds;
  const region = REGIONS[g.region];
  const trashChance = 0.3 + 0.25 * p;
  const roll = Math.random();
  let e;
  if (roll < 0.05 && g.t > 6) e = { type: 'star', r: U * 0.42 };
  else if (roll < 0.05 + trashChance) e = { type: 'trash', kind: pick(['bottle', 'bag', 'can']), r: U * 0.5 };
  else {
    // favour countries not yet visited, so a good run "travels" more
    const fresh = region.countries.filter((c) => !g.visited.has(c));
    const country = fresh.length && Math.random() < 0.6 ? pick(fresh) : pick(region.countries);
    e = { type: 'stamp', country, r: U * 0.52 };
  }
  e.r = clamp(e.r, 18, 46);
  const top = playTop() + e.r * 1.2, bot = playBot() - e.r * 1.8;
  e.baseY = rand(top, bot);
  // keep a little vertical space between consecutive objects
  const last = g.entities[g.entities.length - 1];
  if (last && last.x > W - U * 2 && Math.abs(last.baseY - e.baseY) < U * 1.2) {
    e.baseY = last.baseY < (top + bot) / 2 ? Math.min(bot, last.baseY + U * 2) : Math.max(top, last.baseY - U * 2);
  }
  e.x = W + e.r * 2; e.y = e.baseY;
  e.ph = rand(0, 6.3); e.rot = rand(-0.6, 0.6); e.vr = rand(-1.2, 1.2);
  e.speedMul = e.type === 'trash' ? rand(0.95, 1.25) : 1;
  g.entities.push(e);
}

function collide(g, e, jx, jy, s) {
  if (e.type === 'stamp') {
    const isNew = !g.visited.has(e.country);
    g.visited.set(e.country, (g.visited.get(e.country) || 0) + 1);
    g.stamps++; g.combo++;
    g.mult = Math.min(5, 1 + Math.floor(g.combo / 5));
    const pts = 10 * g.mult + (isNew ? 20 : 0);
    g.score += pts;
    addBurst(e.x, e.y, '#FFFFFF');
    addFloat(e.x, e.y - e.r, isNew ? `New country! +${pts}` : `+${pts}`, isNew ? '#FFE27A' : '#fff', isNew);
    (isNew ? sfx.country : sfx.collect)();
  } else if (e.type === 'star') {
    g.stars++;
    g.score += 50;
    addBurst(e.x, e.y, '#FFC845', 24);
    addFloat(e.x, e.y - e.r, '⭐ +50', '#FFE27A', true);
    sfx.star();
  } else {
    if (g.inv > 0) return false;
    g.lives--; g.hits++; g.combo = 0; g.mult = 1;
    g.inv = 1.3; g.shake = 0.35;
    addBurst(jx, jy, '#FF6B6B', 18);
    addFloat(jx, jy - s, g.lives > 0 ? 'Ouch! Plastic!' : 'Oh no!', '#FFB3B3', true);
    sfx.hit();
    if (navigator.vibrate) navigator.vibrate(120);
  }
  return true;
}

function update(dt) {
  time += dt;
  for (const b of bubbles) { b.y -= b.s * dt; if (b.y < 0.05) { b.y = 1; b.x = Math.random(); } }
  particles = particles.filter((p) => (p.life -= dt) > 0);
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; }
  floats = floats.filter((f) => (f.life -= dt) > 0);
  for (const f of floats) f.y -= 40 * dt;

  if (state === 'menu' || state === 'over') {
    menuTimer += dt;
    if (menuTimer > 6) { menuTimer = 0; menuPrev = menuRegion; menuRegion = (menuRegion + 1) % REGIONS.length; menuBlend = 0; }
    menuBlend = Math.min(1, menuBlend + dt / 2);
    return;
  }
  if (!G) return;
  const g = G;

  if (state === 'countdown') {
    const before = Math.ceil(countdown);
    countdown -= dt;
    const after = Math.ceil(countdown);
    if (after !== before) { if (after > 0) sfx.count(); else sfx.go(); }
    if (countdown <= 0) state = 'play';
    g.jy += (g.ty - g.jy) * (1 - Math.exp(-10 * dt));
    g.banner.life = 2.2;
    return;
  }

  // play
  g.t += dt;
  const p = Math.min(1, g.t / C.gameSeconds);
  const speed = W * (0.3 + 0.32 * p);
  g.scroll += speed * dt;

  const r = Math.min(REGIONS.length - 1, Math.floor(g.t / (C.gameSeconds / REGIONS.length)));
  if (r !== g.region) {
    g.prevRegion = g.region; g.region = r; g.regionBlend = 0;
    g.banner = { text: REGIONS[r].name, life: 2.2 };
  }
  g.regionBlend = Math.min(1, g.regionBlend + dt / 1.5);
  g.banner.life -= dt;

  g.spawnT -= dt;
  if (g.spawnT <= 0) { spawn(g); g.spawnT = lerp(0.85, 0.42, p) * rand(0.8, 1.2); }

  // player movement
  const kdir = (keys.ArrowDown || keys.s || keys.S ? 1 : 0) - (keys.ArrowUp || keys.w || keys.W ? 1 : 0);
  if (kdir) g.ty = clamp(g.ty + kdir * H * 1.1 * dt, playTop(), playBot());
  const prevY = g.jy;
  g.jy += (g.ty - g.jy) * (1 - Math.exp(-10 * dt));
  const vy = (g.jy - prevY) / Math.max(dt, 0.001);
  g.tilt += (clamp(vy * 0.0016, -0.55, 0.55) - g.tilt) * (1 - Math.exp(-8 * dt));

  const s = juliaSize(), jx = juliaX();
  const hx = jx + s * 0.2, hy = g.jy;
  for (const e of g.entities) {
    e.x -= speed * e.speedMul * dt;
    e.y = e.baseY + Math.sin(time * 2.2 + e.ph) * U * 0.18;
    e.rot += e.vr * dt;
    if (!e.dead) {
      const d = Math.hypot(e.x - hx, e.y - hy);
      const reach = e.type === 'trash' ? s * 0.42 + e.r * 0.62 : s * 0.55 + e.r * 0.9;
      if (d < reach && collide(g, e, jx, g.jy, s)) e.dead = true;
    }
  }
  g.entities = g.entities.filter((e) => !e.dead && e.x > -e.r * 4);
  g.inv = Math.max(0, g.inv - dt);
  g.shake = Math.max(0, g.shake - dt);

  updateHud();
  if (g.lives <= 0) endGame('lives');
  else if (g.t >= C.gameSeconds) endGame('time');
}

// ── Render ──────────────────────────────────────────────────
function render() {
  ctx.save();
  if (G && G.shake > 0) ctx.translate(rand(-1, 1) * 8 * G.shake / 0.35, rand(-1, 1) * 8 * G.shake / 0.35);

  if (G && state !== 'menu') {
    drawBackground(time, G.prevRegion, G.region, G.regionBlend, G.scroll);
    for (const e of G.entities) {
      if (e.type === 'stamp') drawStamp(ctx, e, time);
      else if (e.type === 'star') drawStar(ctx, e, time);
      else drawTrash(ctx, e, time);
    }
    const s = juliaSize();
    const blink = G.inv > 0 && Math.floor(G.inv * 12) % 2 === 0;
    if (!blink) drawJulia(ctx, juliaX(), G.jy, s, G.tilt, time, G.inv > 0.9);
  } else {
    drawBackground(time, menuPrev, menuRegion, menuBlend, time * 60);
  }

  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of floats) {
    ctx.globalAlpha = clamp(f.life * 1.5, 0, 1);
    ctx.font = `900 ${f.big ? 24 : 20}px Nunito, ui-rounded, system-ui, sans-serif`;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(11,37,69,.55)';
    ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // region banner
  if (G && G.banner.life > 0 && state !== 'over') {
    const a = clamp(Math.min(G.banner.life, 2.2 - G.banner.life) * 3, 0, 1);
    ctx.globalAlpha = a;
    const y = H * 0.22;
    ctx.font = `800 ${clamp(U * 0.32, 13, 18)}px Nunito, ui-rounded, system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fillText('NOW ENTERING', W / 2, y - clamp(U * 0.5, 18, 28));
    ctx.font = `900 ${clamp(U * 0.7, 26, 44)}px Nunito, ui-rounded, system-ui, sans-serif`;
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(11,37,69,.35)';
    ctx.strokeText(G.banner.text, W / 2, y); ctx.fillStyle = '#fff'; ctx.fillText(G.banner.text, W / 2, y);
    ctx.globalAlpha = 1;
  }

  // countdown
  if (state === 'countdown') {
    const n = Math.ceil(countdown);
    const frac = countdown - Math.floor(countdown);
    ctx.font = `900 ${clamp(U * 2.4, 80, 160) * (0.8 + frac * 0.4)}px Nunito, ui-rounded, system-ui, sans-serif`;
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(11,37,69,.35)';
    ctx.strokeText(String(n), W / 2, H * 0.52); ctx.fillStyle = '#FFC845'; ctx.fillText(String(n), W / 2, H * 0.52);
    ctx.font = `800 ${clamp(U * 0.4, 15, 22)}px Nunito, ui-rounded, system-ui, sans-serif`;
    ctx.fillStyle = '#fff';
    ctx.fillText('Drag up & down to swim', W / 2, H * 0.52 + clamp(U * 1.6, 60, 110));
  }
  ctx.restore();
}

// hero (start screen)
const hero = $('#hero'), hctx = hero.getContext('2d');
hero.width = 640; hero.height = 280;
function renderHero() {
  if ($('#start').hidden) return;
  const g = hctx, w = hero.width, h = hero.height;
  g.clearRect(0, 0, w, h);
  // little globe
  const gx = w * 0.72, gy = h * 0.48, gr = h * 0.3;
  g.save();
  g.beginPath(); g.arc(gx, gy, gr, 0, Math.PI * 2); g.fillStyle = '#BEE3FF'; g.fill(); g.clip();
  g.fillStyle = '#00C16E';
  const sp = time * 30;
  [[-0.5, -0.3, 0.35, 0.25], [0.1, 0.1, 0.3, 0.4], [0.55, -0.4, 0.4, 0.22], [1.2, 0.2, 0.3, 0.3], [1.7, -0.2, 0.35, 0.3]].forEach(([x, y, a, b]) => {
    const px = gx + ((x * gr + sp) % (gr * 2.6)) - gr * 1.1;
    g.beginPath(); g.ellipse(px, gy + y * gr, a * gr, b * gr, 0.4, 0, Math.PI * 2); g.fill();
  });
  g.restore();
  g.lineWidth = 6; g.strokeStyle = '#037EF3';
  g.beginPath(); g.arc(gx, gy, gr, 0, Math.PI * 2); g.stroke();
  // orbit + Julia
  const a = time * 1.2;
  const jx = w * 0.36 + Math.sin(a) * w * 0.05, jy = h * 0.52 + Math.cos(a * 1.3) * h * 0.08;
  drawJulia(g, jx, jy, h * 0.34, Math.sin(a * 1.3) * -0.18, time);
  // bubbles
  g.fillStyle = 'rgba(3,126,243,.35)';
  for (let i = 0; i < 4; i++) {
    const t2 = (time * 0.6 + i / 4) % 1;
    g.beginPath(); g.arc(jx + h * 0.4 + i * 6, jy - h * 0.1 - t2 * h * 0.4, 5 + i * 2, 0, Math.PI * 2); g.fill();
  }
}

// ── HUD ─────────────────────────────────────────────────────
let lastHud = '';
function updateHud(force) {
  if (!G) return;
  const remaining = Math.max(0, C.gameSeconds - G.t);
  const key = `${G.score}|${G.mult}|${G.lives}|${Math.ceil(remaining * 4)}`;
  if (!force && key === lastHud) return;
  lastHud = key;
  $('#score').textContent = G.score;
  $('#mult').textContent = G.mult > 1 ? `×${G.mult}` : '';
  $('#hearts').textContent = '❤️'.repeat(Math.max(0, G.lives)) + '🤍'.repeat(Math.max(0, C.lives - G.lives));
  const bar = $('#timerbar');
  bar.style.width = `${(remaining / C.gameSeconds) * 100}%`;
  bar.classList.toggle('low', remaining < 10);
}

// ── Results & leaderboard UI ────────────────────────────────
const flagCache = {};
function flagDataUrl(name) {
  if (flagCache[name]) return flagCache[name];
  const c = document.createElement('canvas'); c.width = c.height = 44;
  const g = c.getContext('2d');
  g.translate(22, 22);
  g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.clip();
  paintFlag(g, FLAGS[name], 22);
  return (flagCache[name] = c.toDataURL());
}

function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function renderBoard(el, highlightCode) {
  const top = sorted(loadScores()).slice(0, C.leaderboardSize);
  if (!top.length) { el.innerHTML = '<li class="empty">No scores yet. Be the first!</li>'; return; }
  el.innerHTML = top.map((s) =>
    `<li class="${s.code === highlightCode ? 'me' : ''}"><span class="n">${esc(s.name)}</span><span class="c">${s.countries} 🌍</span><span class="s">${s.score}</span></li>`
  ).join('');
}

function renderBest() {
  const best = sorted(loadScores())[0];
  $('#bestLine').textContent = best ? `🏆 Score to beat: ${best.score} by ${best.name}` : 'Be the first on the leaderboard!';
}

function signupUrl(entry) {
  return C.signupUrl.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(entry[k] ?? ''));
}

function showSignup(entry, rank) {
  const url = signupUrl(entry);
  $('#rankLine').textContent = rank ? (rank === 1 ? '🥇 You\'re #1 on the leaderboard!' : `You're #${rank} on the leaderboard!`) : '';
  $('#codeText').textContent = entry.code;
  $('#signupLink').href = url;
  try {
    const qr = qrcode(0, 'M');
    qr.addData(url); qr.make();
    $('#qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  } catch (_) { $('#qr').hidden = true; }
  $('#nameForm').hidden = true;
  $('#signup').hidden = false;
}

function showResults() {
  const g = G;
  $('#hud').hidden = true;
  $('#overTitle').textContent = g.endReason === 'lives' ? 'Too much plastic! 🥤' : 'Time\'s up! What a trip 🌍';
  $('#finalScore').textContent = g.score;
  const n = g.visited.size;
  $('#overStats').textContent = `${n} ${n === 1 ? 'country' : 'countries'} visited · ${g.stamps} stamps${g.stars ? ` · ${g.stars} ⭐` : ''}`;
  $('#chips').innerHTML = [...g.visited.keys()].map((c) => `<span class="chip"><img alt="" src="${flagDataUrl(c)}">${esc(c)}</span>`).join('');
  $('#nameForm').hidden = false;
  $('#signup').hidden = true;
  $('#nameInput').value = '';
  renderBoard($('#overBoard'));
  show('#over');
  armKiosk();
}

function currentEntry(name) {
  return { name, score: G.score, countries: G.visited.size, code: G.code, ts: Date.now() };
}

$('#nameForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#nameInput').value.trim().replace(/\s+/g, ' ').slice(0, 18);
  if (!name) return;
  const entry = currentEntry(name);
  const list = loadScores(); list.push(entry); saveScores(list);
  const rank = sorted(list).findIndex((s) => s.code === entry.code) + 1;
  $('#nameInput').blur();
  renderBoard($('#overBoard'), entry.code);
  showSignup(entry, rank);
});
$('#skipBtn').addEventListener('click', () => showSignup(currentEntry(''), 0));

// ── Kiosk auto-reset ────────────────────────────────────────
let kioskTimer = null;
function armKiosk() {
  clearTimeout(kioskTimer);
  if (!C.kioskResetSeconds || state !== 'over') return;
  kioskTimer = setTimeout(() => { if (state === 'over') goMenu(); }, C.kioskResetSeconds * 1000);
}
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => { if (state === 'over') armKiosk(); }));

// ── Admin ───────────────────────────────────────────────────
function openAdmin() {
  const list = loadScores();
  $('#adminInfo').textContent = `${list.length} saved score${list.length === 1 ? '' : 's'} on this device.`;
  show('#admin');
}
$('#exportBtn').addEventListener('click', () => {
  const rows = [['rank', 'name', 'score', 'countries', 'code', 'time']];
  sorted(loadScores()).forEach((s, i) => rows.push([i + 1, s.name, s.score, s.countries, s.code, new Date(s.ts).toISOString()]));
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `julia-scores-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
});
$('#resetBtn').addEventListener('click', () => {
  if (confirm('Delete every saved score on this device? Download the CSV first if you need it.')) {
    saveScores([]); openAdmin();
  }
});

// ── Wire up buttons ─────────────────────────────────────────
$('#eventName').textContent = C.eventName;
$('#playBtn').addEventListener('click', startGame);
$('#againBtn').addEventListener('click', startGame);
$('#boardBtn').addEventListener('click', () => { renderBoard($('#fullBoard')); show('#boardScreen'); });
document.querySelectorAll('.back').forEach((b) => b.addEventListener('click', goMenu));
$('#muteBtn').addEventListener('click', () => setMuted(!muted));
if (params.has('admin')) { $('#adminBtn').hidden = false; $('#adminBtn').addEventListener('click', openAdmin); }
setMuted(muted);
renderBest();

// ── Main loop ───────────────────────────────────────────────
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  renderHero();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})();
