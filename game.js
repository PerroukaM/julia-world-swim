(() => {
'use strict';

// ── Settings ────────────────────────────────────────────────
const params = new URLSearchParams(location.search);
const C = Object.assign({
  eventName: '',
  lives: 3,
  leaderboardSize: 50,
  leaderboardRefreshSeconds: 8,
  consentText: 'I agree to be contacted about exchange opportunities.',
  phonePlaceholder: '+351 912 345 678',
}, window.JULIA_CONFIG || {});
C.texts = C.texts || {};
const T = (key, fallback) => (C.texts[key] != null ? C.texts[key] : fallback);

const { REGIONS, itemColor, flagsLoaded, drawJulia, paintFlag, drawBackground, makeBubbles, brand, brandReady, roundRectPath: roundRect } = window.JuliaArt;
const api = window.JuliaAPI;
const storageKey = 'julia-world-swim';

const $ = (s) => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ── Canvas ──────────────────────────────────────────────────
const canvas = $('#game');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, U = 0, DPR = 1;
const view = { W: 0, H: 0, U: 0 };
const bubbles = makeBubbles();
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.min(W, H) / 10;
  view.W = W; view.H = H; view.U = U;
}
addEventListener('resize', resize);
resize();

const playTop = () => H * 0.13;
const playBot = () => H * 0.9;
const juliaSize = () => clamp(U * 0.95, 30, 70);
const juliaX = () => Math.max(W * 0.2, juliaSize() * 2.45);  // room for the tail

// ── Drawing: stamps, trash, star ────────────────────────────

// Recruitment version: a value/skill bubble with its text (up to 3 words, 1–2 lines).
function drawWordBubble(g, e, t, color) {
  const r = e.r;
  g.save();
  g.translate(e.x, e.y);
  const pulse = 1 + Math.sin(t * 4 + e.ph) * 0.04;
  g.scale(pulse, pulse);
  const words = e.country.split(' ');
  const lines = words.length >= 3 ? [words.slice(0, words.length - 1).join(' '), words[words.length - 1]]
    : words.length === 2 && e.country.length > 12 ? words : [e.country];
  const fs = Math.max(12, r * 0.46);
  g.font = `900 ${fs}px Nunito, ui-rounded, system-ui, sans-serif`;
  const tw = Math.max(...lines.map((l) => g.measureText(l).width));
  const lh = fs * 1.1, w = Math.max(r * 1.9, tw + fs * 1.3), h = Math.max(r * 1.5, lines.length * lh + fs * 0.9);
  // glow
  g.fillStyle = 'rgba(255,255,255,.2)';
  roundRect(g, -w / 2 - r * 0.2, -h / 2 - r * 0.2, w + r * 0.4, h + r * 0.4, (h + r * 0.4) / 2); g.fill();
  g.fillStyle = color;
  roundRect(g, -w / 2, -h / 2, w, h, Math.min(h / 2, fs * 1.4)); g.fill();
  g.lineWidth = Math.max(3, r * 0.11); g.strokeStyle = '#fff'; g.stroke();
  // shine
  g.fillStyle = 'rgba(255,255,255,.22)';
  g.beginPath(); g.ellipse(-w * 0.22, -h * 0.28, w * 0.22, h * 0.12, -0.15, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * lh + 1));
  g.restore();
}

function drawStamp(g, e, t) {
  const color = itemColor && itemColor(e.country);
  if (color) return drawWordBubble(g, e, t, color);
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
  paintFlag(g, e.country, r);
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

function drawHeart(g, e, t) {
  const r = e.r * (1 + Math.sin(t * 6) * 0.08);
  g.save();
  g.translate(e.x, e.y);
  g.shadowColor = '#FF9BB0'; g.shadowBlur = r;
  g.fillStyle = '#FF4D6D'; g.strokeStyle = '#fff'; g.lineWidth = r * 0.12;
  g.beginPath();
  g.moveTo(0, r * 0.85);
  g.bezierCurveTo(-r * 1.3, -r * 0.05, -r * 0.65, -r * 1.05, 0, -r * 0.4);
  g.bezierCurveTo(r * 0.65, -r * 1.05, r * 1.3, -r * 0.05, 0, r * 0.85);
  g.closePath(); g.fill(); g.shadowBlur = 0; g.stroke();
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

// ── Sound ───────────────────────────────────────────────────
// One audio graph: music and effects each have their own volume, both go through a
// master volume (mute). Effects play on a single channel so they never pile up, and
// the music dips while an effect plays so effects stay clear.
const MUSIC_SRC = 'assets/audio/take-off.mp3';
const MUSIC_VOL = 0.32, MUSIC_DUCKED = 0.1;
let actx = null, master = null, musicGain = null, sfxGain = null;
let musicBuffer = null, musicNode = null;
let muted = localStorage.getItem(storageKey + ':muted') === '1';
const musicData = fetch(MUSIC_SRC).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);

function audio() {
  if (actx) return actx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  actx = new AC();
  master = actx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(actx.destination);
  musicGain = actx.createGain(); musicGain.gain.value = MUSIC_VOL; musicGain.connect(master);
  sfxGain = actx.createGain(); sfxGain.connect(master);
  musicData.then((data) => data && actx.decodeAudioData(data)).then((buf) => { musicBuffer = buf; startMusic(); }).catch(() => {});
  return actx;
}

// Loop only the audible part: MP3 files have a few ms of silence at each end.
function audibleRange(buf) {
  const d = buf.getChannelData(0), th = 0.002;
  let a = 0, b = d.length - 1;
  while (a < b && Math.abs(d[a]) < th) a++;
  while (b > a && Math.abs(d[b]) < th) b--;
  return [a / buf.sampleRate, (b + 1) / buf.sampleRate];
}
function startMusic(offset = 0) {
  if (!actx || !musicBuffer || musicNode || actx.state !== 'running') return;
  const node = actx.createBufferSource();
  node.buffer = musicBuffer;
  node.loop = true;                   // seamless repeat
  [node.loopStart, node.loopEnd] = audibleRange(musicBuffer);
  node.connect(musicGain);
  // if the browser ever stops the track anyway, start it again
  node.onended = () => { if (musicNode === node) { musicNode = null; startMusic(); } };
  node.start(0, offset);
  musicNode = node;
}

// Phones only allow sound after a tap: unlock on the first one.
function unlockAudio() {
  const a = audio();
  if (!a) return;
  if (a.state !== 'running' && !document.hidden) a.resume().then(() => startMusic()).catch(() => {});
  else startMusic();
}
['pointerdown', 'keydown', 'touchend'].forEach((ev) => addEventListener(ev, unlockAudio, { passive: true }));
document.addEventListener('visibilitychange', () => {
  if (!actx) return;
  if (document.hidden) actx.suspend(); else actx.resume().then(() => startMusic()).catch(() => {});
});
// Safety net: phones can pause audio (calls, notifications, iPhone "interrupted"
// state). Every few seconds, if the page is on screen, make sure the music is playing.
setInterval(() => {
  if (!actx || document.hidden) return;
  if (actx.state !== 'running') actx.resume().then(() => startMusic()).catch(() => {});
  else startMusic();
}, 3000);

// Effects channel: one effect at a time. A new effect replaces the current one only if
// it is at least as important; otherwise it is skipped.
let current = { nodes: [], until: 0, prio: 0 };
function playEffect(prio, notes) {
  const a = actx;
  if (!a || a.state !== 'running' || muted) return;
  const now = a.currentTime;
  if (now < current.until && prio < current.prio) return;
  current.nodes.forEach((n) => { try { n.stop(); } catch (_) {} });
  const nodes = [];
  let end = now;
  for (const [f, start, dur, type, vol, f2] of notes) {
    const t0 = now + start;
    const o = a.createOscillator(), gn = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    gn.gain.setValueAtTime(0.0001, now);
    gn.gain.setValueAtTime(vol, t0);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(gn).connect(sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.02);
    nodes.push(o);
    end = Math.max(end, t0 + dur);
  }
  current = { nodes, until: end, prio };
  // duck the music under the effect, then bring it back
  const g = musicGain.gain;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(MUSIC_DUCKED, now + 0.03);
  g.setValueAtTime(MUSIC_DUCKED, end);
  g.linearRampToValueAtTime(MUSIC_VOL, end + 0.35);
}
// notes: [frequency, start, duration, wave, volume, slideTo]
const arp = (freqs, step, type, vol) => freqs.map((f, i) => [f, i * step, step * 1.6, type, vol]);
const sfx = {
  collect: () => playEffect(1, arp([660, 990], 0.06, 'triangle', 0.16)),
  country: () => playEffect(2, arp([523, 659, 784], 0.07, 'triangle', 0.16)),
  star:    () => playEffect(2, arp([523, 659, 784, 1047, 1319], 0.06, 'square', 0.07)),
  hit:     () => playEffect(3, [[220, 0, 0.35, 'sawtooth', 0.14, 60]]),
  count:   () => playEffect(2, [[440, 0, 0.12, 'sine', 0.16]]),
  go:      () => playEffect(2, [[880, 0, 0.25, 'sine', 0.18]]),
  end:     () => playEffect(4, arp([784, 659, 523, 659, 784, 1047], 0.11, 'triangle', 0.14)),
};

// Test hook, local only.
if (['localhost', '127.0.0.1'].includes(location.hostname)) {
  window.__juliaAudio = () => ({ state: actx && actx.state, playing: !!musicNode, loop: musicNode && musicNode.loop,
    seconds: musicBuffer && Math.round(musicBuffer.duration), music: musicGain && +musicGain.gain.value.toFixed(2),
    master: master && master.gain.value, effect: current.prio, sfx,
    // jump to just before the end of the song, to check that it repeats
    stopTrack: () => musicNode.stop(),
    nearEnd: (sec = 2) => { const n = musicNode; musicNode = null; n.onended = null; n.stop(); startMusic(audibleRange(musicBuffer)[1] - sec); },
    // how loud the music output is right now (0 = silent)
    level: () => { if (!window.__an) { window.__an = actx.createAnalyser(); master.connect(window.__an); }
      const d = new Float32Array(2048); window.__an.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((a, v) => a + v * v, 0) / d.length); } });
}

function setMuted(m) {
  muted = m; localStorage.setItem(storageKey + ':muted', m ? '1' : '0');
  $('#muteBtn').textContent = m ? '🔇' : '🔊';
  $('#muteBtn').setAttribute('aria-pressed', String(m));
  if (master) master.gain.setTargetAtTime(m ? 0 : 1, actx.currentTime, 0.05);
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
  // Each run starts in a random ocean, so players meet different countries.
  const startSea = (Math.random() * REGIONS.length) | 0;
  return {
    t: 0, score: 0, lives: C.lives, combo: 0, mult: 1,
    entities: [], spawnT: 0.8, region: startSea, prevRegion: startSea, regionBlend: 1, startSea,
    banner: { text: REGIONS[startSea].name, life: 2.2 },
    visited: new Map(), stamps: 0, stars: 0, hits: 0,
    inv: 0, shake: 0, jy: (playTop() + playBot()) / 2, ty: (playTop() + playBot()) / 2,
    tilt: 0, scroll: 0, endReason: '', code: '', survival: 0, hearts: 0,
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
  const region = REGIONS[g.region];
  const trashChance = Math.min(0.62, 0.32 + 0.005 * g.t);
  const roll = Math.random();
  let e;
  if (g.lives < C.lives && g.t > 10 && Math.random() < 0.035) e = { type: 'heart', r: U * 0.42 };
  else if (roll < 0.05 && g.t > 6) e = { type: 'star', r: U * 0.42 };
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
    addFloat(e.x, e.y - e.r, isNew ? `${T('newItem', 'New country!')} +${pts}` : `+${pts}`, isNew ? '#FFE27A' : '#fff', isNew);
    (isNew ? sfx.country : sfx.collect)();
  } else if (e.type === 'heart') {
    g.lives = Math.min(C.lives, g.lives + 1); g.hearts++;
    addBurst(e.x, e.y, '#FF6B8A', 20);
    addFloat(e.x, e.y - e.r, '❤️ +1 life', '#FFC2CF', true);
    sfx.country();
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
    g.jy += (g.ty - g.jy) * (1 - Math.exp(-18 * dt));
    g.banner.life = 2.2;
    return;
  }

  // play
  g.t += dt;
  // Endless: starts fast and keeps speeding up, levelling off after about 90 seconds.
  const speed = W * Math.min(1.75, 0.52 + 0.014 * g.t);
  g.scroll += speed * dt;

  const r = (g.startSea + Math.floor(g.t / 15)) % REGIONS.length;
  if (r !== g.region) {
    g.prevRegion = g.region; g.region = r; g.regionBlend = 0;
    g.banner = { text: REGIONS[r].name, life: 2.2 };
  }
  g.regionBlend = Math.min(1, g.regionBlend + dt / 1.5);
  g.banner.life -= dt;

  g.spawnT -= dt;
  if (g.spawnT <= 0) { spawn(g); g.spawnT = Math.max(0.3, 0.72 - 0.0055 * g.t) * rand(0.8, 1.2); }
  // a few points for every second survived
  g.survival += dt * 2;
  if (g.survival >= 1) { const n = Math.floor(g.survival); g.score += n; g.survival -= n; }

  // player movement
  const kdir = (keys.ArrowDown || keys.s || keys.S ? 1 : 0) - (keys.ArrowUp || keys.w || keys.W ? 1 : 0);
  if (kdir) g.ty = clamp(g.ty + kdir * H * 1.8 * dt, playTop(), playBot());
  const prevY = g.jy;
  g.jy += (g.ty - g.jy) * (1 - Math.exp(-18 * dt));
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
}

// ── Render ──────────────────────────────────────────────────
function render() {
  ctx.save();
  if (G && G.shake > 0) ctx.translate(rand(-1, 1) * 8 * G.shake / 0.35, rand(-1, 1) * 8 * G.shake / 0.35);

  if (G && state !== 'menu') {
    drawBackground(ctx, view, bubbles, time, G.prevRegion, G.region, G.regionBlend, G.scroll);
    for (const e of G.entities) {
      if (e.type === 'stamp') drawStamp(ctx, e, time);
      else if (e.type === 'star') drawStar(ctx, e, time);
      else if (e.type === 'heart') drawHeart(ctx, e, time);
      else drawTrash(ctx, e, time);
    }
    const s = juliaSize();
    const blink = G.inv > 0 && Math.floor(G.inv * 12) % 2 === 0;
    if (!blink) drawJulia(ctx, juliaX(), G.jy, s, G.tilt, time, G.inv > 0.9);
  } else {
    drawBackground(ctx, view, bubbles, time, menuPrev, menuRegion, menuBlend, time * 60);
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
    const half = ctx.measureText(f.text).width / 2 + 8;
    const fx = clamp(f.x, half, W - half);
    ctx.strokeText(f.text, fx, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, fx, f.y);
  }
  ctx.globalAlpha = 1;

  // region banner
  if (G && G.banner.life > 0 && state !== 'over') {
    const a = clamp(Math.min(G.banner.life, 2.2 - G.banner.life) * 3, 0, 1);
    ctx.globalAlpha = a;
    const y = H * 0.22;
    ctx.font = `800 ${clamp(U * 0.32, 13, 18)}px Nunito, ui-rounded, system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fillText(T('bannerPrefix', 'NOW ENTERING'), W / 2, y - clamp(U * 0.5, 18, 28));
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



// Distance swum, in "metres" (about 4 m per Julia-length).
function distance(g) { return Math.floor(g.scroll / Math.max(1, U)) * 2; }
function fmtDistance(m) { return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m} m`; }

// ── HUD ─────────────────────────────────────────────────────
let lastHud = '';
function updateHud(force) {
  if (!G) return;
  const metres = distance(G);
  const key = `${G.score}|${G.mult}|${G.lives}|${metres}`;
  if (!force && key === lastHud) return;
  lastHud = key;
  $('#score').textContent = G.score;
  $('#mult').textContent = G.mult > 1 ? `×${G.mult}` : '';
  $('#hearts').textContent = '❤️'.repeat(Math.max(0, G.lives)) + '🤍'.repeat(Math.max(0, C.lives - G.lives));
  $('#distance').textContent = fmtDistance(metres);
}

// ── Screens & flow ──────────────────────────────────────────
const screens = ['#register', '#start', '#over', '#boardScreen'];
function show(id) {
  screens.forEach((s) => { $(s).hidden = s !== id; });
  if (id) $(id).scrollTop = 0;
  refreshLiveBoard();
}

let pendingGame = null;   // promise of the server's gameId for this round

function startGame() {
  if (!api.player()) return show('#register');
  G = newGame();
  particles = []; floats = [];
  state = 'countdown'; countdown = 3.0;
  show(null);
  $('#hud').hidden = false;
  updateHud(true);
  sfx.count();
  // Ask the server for a round id while the countdown runs.
  pendingGame = api.start().then((r) => (r.ok ? r.gameId : null));
}

function endGame(reason) {
  if (state !== 'play') return;
  state = 'over';
  G.endReason = reason;
  sfx.end();
  const result = { score: G.score, countries: G.visited.size, stamps: G.stamps };
  const submitted = pendingGame.then((gameId) => api.submit(gameId, result));
  setTimeout(() => showResults(submitted), 700);
}

function goMenu() {
  state = 'menu'; G = null;
  $('#hud').hidden = true;
  if (!api.player()) return show('#register');
  renderPlayer();
  show('#start');
}

// ── Leaderboard ─────────────────────────────────────────────
const flagCache = {};
function flagDataUrl(name) {
  if (flagCache[name]) return flagCache[name];
  const c = document.createElement('canvas'); c.width = c.height = 44;
  const g = c.getContext('2d');
  g.translate(22, 22);
  g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.clip();
  paintFlag(g, name, 22);
  if (!flagsLoaded()) return c.toDataURL();
  return (flagCache[name] = c.toDataURL());
}

function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

let lastBoard = null;
function renderBoard(el, board) {
  if (!board || !board.ok) {
    if (!el.children.length) el.innerHTML = '<li class="empty">Can\'t reach the leaderboard right now.</li>';
    return;
  }
  const top = board.top.slice(0, C.leaderboardSize);
  if (!top.length) { el.innerHTML = '<li class="empty">No scores yet. Be the first!</li>'; return; }
  el.innerHTML = top.map((s) =>
    `<li class="${api.isMe(s) ? 'me' : ''}"><span class="n">${esc(s.username)}</span><span class="c">${s.countries} ${T('itemIcon', '🌍')}</span><span class="s">${s.score}</span></li>`
  ).join('');
  // more than 10 players: the list scrolls (see .board.scroll)
  el.classList.toggle('scroll', top.length > 10);
  const hint = el.nextElementSibling;
  if (hint && hint.classList.contains('scroll-hint')) {
    hint.hidden = top.length <= 10;
    hint.textContent = `Top ${top.length} · scroll for more ↓`;
  }
}
// Scroll a leaderboard list so the player's own row is in view.
function showMyRow(el) {
  const me = el.querySelector('.me');
  if (me && el.scrollHeight > el.clientHeight) el.scrollTop = me.offsetTop - el.clientHeight / 2 + me.offsetHeight / 2;
}

function renderBest(board) {
  const best = board && board.ok && board.top[0];
  $('#bestLine').textContent = best ? `🏆 Score to beat: ${best.score} by ${best.username}` : 'Be the first on the leaderboard!';
  if (board && board.ok) $('#boardMeta').textContent = `${board.players} player${board.players === 1 ? '' : 's'} registered · updates live`;
}

async function refreshLiveBoard() {
  const visible = ['#start', '#over', '#boardScreen'].some((s) => !$(s).hidden);
  if (!visible || document.hidden) return;
  const board = await api.leaderboard();
  if (board.ok) lastBoard = board;
  renderBest(lastBoard);
  if (!$('#boardScreen').hidden) renderBoard($('#fullBoard'), board.ok ? board : lastBoard);
  if (!$('#over').hidden && !submitting) renderBoard($('#overBoard'), board.ok ? board : lastBoard);
}
setInterval(refreshLiveBoard, Math.max(3, C.leaderboardRefreshSeconds) * 1000);
document.addEventListener('visibilitychange', refreshLiveBoard);

// ── Results ─────────────────────────────────────────────────
let submitting = false;
async function showResults(submitted) {
  const g = G;
  $('#hud').hidden = true;
  $('#overTitle').textContent = 'Game over: too much plastic! 🥤';
  $('#finalScore').textContent = g.score;
  const n = g.visited.size;
  $('#overStats').textContent = `${fmtDistance(distance(g))} swum · ${n} ${n === 1 ? T('itemOne', 'country') : T('itemMany', 'countries')} · ${g.stamps} stamps${g.stars ? ` · ${g.stars} ⭐` : ''}`;
  $('#chips').innerHTML = [...g.visited.keys()].map((c) => {
    const color = itemColor && itemColor(c);
    const mark = color ? `<i class="dot" style="background:${esc(color)}"></i>` : `<img alt="" src="${flagDataUrl(c)}">`;
    return `<span class="chip">${mark}${esc(c)}</span>`;
  }).join('');
  $('#rankLine').textContent = 'Saving your score…';
  $('#rankLine').className = 'rank';
  submitting = true;
  show('#over');

  const r = await submitted;
  submitting = false;
  if (r.ok) {
    const where = r.rank ? `#${r.rank} of ${r.players}` : '';
    if (!r.best) $('#rankLine').textContent = 'Collect stamps to get on the leaderboard!';
    else if (r.improved && r.rank === 1) $('#rankLine').textContent = '🥇 New high score! You\'re #1!';
    else if (r.improved) $('#rankLine').textContent = `🎉 New personal best! You're ${where}`;
    else $('#rankLine').textContent = `Your best is ${r.best}${where ? ` (${where})` : ''}. Beat it!`;
    lastBoard = { ok: true, players: r.players, top: r.top };
    renderBoard($('#overBoard'), lastBoard);
    showMyRow($('#overBoard'));
    renderBest(lastBoard);
  } else {
    $('#rankLine').className = 'rank warn';
    $('#rankLine').textContent = r.error === 'not_registered'
      ? 'Please register again to save scores.'
      : r.error === 'network'
        ? 'Couldn\'t save this score: no connection. Check your internet and play again!'
        : 'Couldn\'t save this score. Please tell the AIESEC team at the stand.';
    if (r.error === 'not_registered') api.signOut();
    refreshLiveBoard();
  }
}

// ── Registration ────────────────────────────────────────────
const regErrors = {
  invalid_username: 'Usernames are 2 to 18 letters, numbers, spaces, dots, dashes or underscores.',
  invalid_phone: 'Please enter a valid phone number, with country code (e.g. +351…).',
  consent_required: T('consentRequired', 'Please tick the box so we can contact you about your exchange.'),
  username_taken: 'That username is taken. Try another one!',
  phone_registered: 'This number is already registered with another username. Use that username to sign in.',
  network: 'No connection. Check your internet and try again.',
  server_error: 'Something went wrong on our side. Please try again.',
};
function regError(code) {
  $('#regError').textContent = regErrors[code] || regErrors.server_error;
  $('#regError').hidden = false;
}

$('#regForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#regError').hidden = true;
  const username = $('#regUser').value.replace(/\s+/g, ' ').trim();
  const phone = $('#regPhone').value.trim();
  const consent = $('#regConsent').checked;
  if (username.length < 2 || !/^[\p{L}\p{N} ._-]+$/u.test(username)) return regError('invalid_username');
  if (!/^\+?\d{7,15}$/.test(phone.replace(/[\s\-().]/g, '').replace(/^00/, '+'))) return regError('invalid_phone');
  if (!consent) return regError('consent_required');
  const btn = $('#regBtn');
  btn.disabled = true; btn.textContent = 'Signing you up…';
  const r = await api.register(username, phone, consent);
  btn.disabled = false; btn.textContent = 'Let\'s swim! 🐬';
  if (!r.ok) return regError(r.error);
  $('#regForm').reset();
  goMenu();
});

function renderPlayer() {
  const p = api.player();
  if (!p) return;
  $('#whoName').textContent = p.username;
  $('#whoBest').textContent = p.best ? ` · best ${p.best}` : '';
}

$('#switchBtn').addEventListener('click', () => {
  if (confirm('Switch player? The current player can\'t sign back in on this phone afterwards.')) {
    api.signOut(); goMenu();
  }
});

// ── Hero animation on the cards ─────────────────────────────
function renderHero() {
  const hero = document.querySelector('.screen:not([hidden]) .hero');
  if (!hero) return;
  const g = hero.getContext('2d'), w = hero.width, h = hero.height;
  g.clearRect(0, 0, w, h);
  const gx = w * 0.72, gy = h * 0.5, gr = h * 0.36;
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
  const a = time * 1.2;
  const jx = w * 0.36 + Math.sin(a) * w * 0.05, jy = h * 0.52 + Math.cos(a * 1.3) * h * 0.08;
  drawJulia(g, jx, jy, h * 0.36, Math.sin(a * 1.3) * -0.18, time);
  g.fillStyle = 'rgba(3,126,243,.35)';
  for (let i = 0; i < 4; i++) {
    const t2 = (time * 0.6 + i / 4) % 1;
    g.beginPath(); g.arc(jx + h * 0.42 + i * 6, jy - h * 0.1 - t2 * h * 0.4, 5 + i * 2, 0, Math.PI * 2); g.fill();
  }
}

// ── Wire up ─────────────────────────────────────────────────
$('#eventName').textContent = C.eventName;
// Texts that differ in the recruitment version (data-t="key" in index.html)
document.querySelectorAll('[data-t]').forEach((el) => { const v = C.texts[el.dataset.t]; if (v != null) el.innerHTML = v; });
if (C.texts.title) document.title = C.texts.title;
if (C.texts.description) document.querySelector('meta[name="description"]')?.setAttribute('content', C.texts.description);
$('#consentText').textContent = C.consentText;
$('#regPhone').placeholder = C.phonePlaceholder;
if (C.privacyUrl) { $('#privacyLink').href = C.privacyUrl; $('#privacyLink').hidden = false; }
$('#signups').innerHTML = (C.signupLinks || []).map((l) =>
  `<a class="signup-card${l.logo ? ' has-logo' : ''}" href="${esc(l.url)}" target="_blank" rel="noopener" style="--c:${esc(l.color || '#037EF3')}">`
  + (l.logo ? `<img src="${esc(l.logo)}" alt="${esc(l.label)}">` : `<b>${esc(l.label)}</b>`)
  + `<span>${esc(l.sub || '')}</span><i>Sign up →</i></a>`).join('');
$('#signupBox').hidden = !(C.signupLinks || []).length;
$('#demoNote').hidden = !api.demo;
$('#playBtn').addEventListener('click', startGame);
$('#againBtn').addEventListener('click', startGame);
$('#boardBtn').addEventListener('click', () => { renderBoard($('#fullBoard'), lastBoard); show('#boardScreen'); showMyRow($('#fullBoard')); });
document.querySelectorAll('.back').forEach((b) => b.addEventListener('click', goMenu));
$('#muteBtn').addEventListener('click', () => setMuted(!muted));
setMuted(muted);
brandReady.then(() => {
  document.querySelectorAll('[data-brand="logo"]').forEach((img) => {
    if (brand.logo) { img.src = brand.logo.src; img.closest('.brandbar').classList.add('has-logo'); }
  });
});
goMenu();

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
