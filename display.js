// Stand screen: big QR code to the game + live leaderboard.
(() => {
'use strict';
const C = Object.assign({ leaderboardSize: 10, leaderboardRefreshSeconds: 8 }, window.JULIA_CONFIG || {});
const { REGIONS, drawJulia, drawBackground, makeBubbles, brand, brandReady } = window.JuliaArt;
const api = window.JuliaAPI;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── QR to the game ──────────────────────────────────────────
const gameUrl = C.gameUrl || new URL('./', location.href).href;
const qr = qrcode(0, 'M');
qr.addData(gameUrl); qr.make();
$('#qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
$('#gameUrl').textContent = gameUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');

brandReady.then(() => {
  const src = C.brand && C.brand.logo;
  if (brand.logo && src) {
    const img = document.querySelector('[data-brand="logo"]');
    img.src = brand.logo.src;
    img.closest('.brandbar').classList.add('has-logo');
  }
});

// ── Live leaderboard ────────────────────────────────────────
let previous = null;  // username -> score
function toast(text) {
  const el = $('#toast');
  el.textContent = text; el.hidden = false;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.hidden = true; }, 5000);
}

async function refresh() {
  const board = await api.leaderboard();
  $('#status').classList.toggle('off', !board.ok);
  $('#status').textContent = board.ok ? 'LIVE' : 'OFFLINE';
  if (!board.ok) { $('#meta').textContent = `Can't reach the leaderboard (${board.error}). Retrying…`; return; }
  const top = board.top.slice(0, C.leaderboardSize);
  const now = Object.fromEntries(top.map((s) => [s.username, s.score]));
  $('#board').innerHTML = top.length
    ? top.map((s) => {
      const fresh = previous && previous[s.username] !== s.score;
      return `<li class="${fresh ? 'fresh' : ''}"><span class="n">${esc(s.username)}</span><span class="c">${s.countries} 🌍</span><span class="s">${s.score}</span></li>`;
    }).join('')
    : '<li class="empty">No scores yet. Scan the code and be the first!</li>';
  if (previous && top[0] && previous[top[0].username] !== top[0].score) toast(`🥇 ${top[0].username} takes #1 with ${top[0].score}!`);
  previous = now;
  $('#meta').textContent = `${board.players} player${board.players === 1 ? '' : 's'} so far`;
}
refresh();
setInterval(refresh, Math.max(3, C.leaderboardRefreshSeconds) * 1000);

// ── Ocean background with Julia swimming past ───────────────
const canvas = $('#bg'), ctx = canvas.getContext('2d');
const view = { W: 0, H: 0, U: 0 };
const bubbles = makeBubbles(40);
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.W = canvas.clientWidth; view.H = canvas.clientHeight; view.U = Math.min(view.W, view.H) / 10;
  canvas.width = view.W * dpr; canvas.height = view.H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();

let t = 0, region = 0, prev = 0, blend = 1, regionT = 0, last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  regionT += dt;
  if (regionT > 10) { regionT = 0; prev = region; region = (region + 1) % REGIONS.length; blend = 0; }
  blend = Math.min(1, blend + dt / 3);
  for (const b of bubbles) { b.y -= b.s * dt; if (b.y < 0.05) { b.y = 1; b.x = Math.random(); } }
  drawBackground(ctx, view, bubbles, t, prev, region, blend, t * 50);
  // Julia crosses the bottom of the screen every 12 seconds
  const cycle = (t % 12) / 12;
  const s = view.U * 0.6;
  drawJulia(ctx, -s * 1.3 + cycle * (view.W + s * 4), view.H - view.U * 0.75 + Math.sin(t * 2) * view.U * 0.12, s, Math.cos(t * 2) * -0.12, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ── Background music (loops) ────────────────────────────────
// Browsers only start sound after someone clicks or presses a key on the page,
// so the button says "Tap for music" until the first click. Mute is remembered.
const MUSIC_SRC = 'assets/audio/take-off.mp3', MUSIC_VOL = 0.5;
const MUTE_KEY = 'julia-world-swim:stand-muted';
const btn = $('#musicBtn');
let muted = localStorage.getItem(MUTE_KEY) === '1';
let actx = null, gain = null, node = null, buffer = null;
const AC = window.AudioContext || window.webkitAudioContext;
if (AC) {
  actx = new AC();
  gain = actx.createGain(); gain.gain.value = muted ? 0 : MUSIC_VOL; gain.connect(actx.destination);
  fetch(MUSIC_SRC).then((r) => r.arrayBuffer()).then((d) => actx.decodeAudioData(d))
    .then((b) => { buffer = b; play(); }).catch(() => { btn.hidden = true; });
  actx.onstatechange = updateBtn;
} else btn.hidden = true;

function play() {
  if (!buffer || node || actx.state !== 'running') return updateBtn();
  node = actx.createBufferSource();
  node.buffer = buffer; node.loop = true;     // seamless repeat
  node.connect(gain); node.start();
  updateBtn();
}
function updateBtn() {
  const locked = actx && actx.state !== 'running' && !document.hidden;
  btn.textContent = locked ? '🔊 Tap for music' : muted ? '🔇 Music off' : '🔊 Music on';
  btn.classList.toggle('locked', !!locked);
  btn.setAttribute('aria-pressed', String(!muted && !locked));
}
function unlock() { if (actx && actx.state === 'suspended' && !document.hidden) actx.resume().then(play); }
['pointerdown', 'keydown', 'touchend'].forEach((ev) => addEventListener(ev, unlock, { passive: true }));
btn.addEventListener('click', () => {
  if (!actx) return;
  if (actx.state !== 'running') return unlock();   // first click just starts the music
  muted = !muted;
  localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  const now = actx.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(muted ? 0 : MUSIC_VOL, now + 0.4);
  updateBtn();
});
document.addEventListener('visibilitychange', () => {
  if (!actx) return;
  if (document.hidden) actx.suspend(); else actx.resume().then(play);
});
unlock();   // works straight away where the browser allows autoplay
updateBtn();

if (['localhost', '127.0.0.1'].includes(location.hostname)) {
  window.__standAudio = () => ({ state: actx && actx.state, playing: !!node, loop: node && node.loop,
    seconds: buffer && Math.round(buffer.duration), vol: gain && +gain.gain.value.toFixed(2), label: btn.textContent });
}
})();
