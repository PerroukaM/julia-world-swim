// Talks to the Google Apps Script backend (see backend/SETUP.md).
// With no apiUrl configured it runs in demo mode: everything stays on this device.
(() => {
'use strict';
const C = window.JULIA_CONFIG || {};
let apiUrl = C.apiUrl || '';
// Local testing only: ?api=/api points at tools/dev-server.js. Never honoured on a real
// domain, so nobody can send a link that sends registrations somewhere else.
const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const override = new URLSearchParams(location.search).get('api');
if (isLocal && override) apiUrl = override;

const KEY = 'julia-world-swim';
const store = {
  get: (k, d = null) => { try { return JSON.parse(localStorage.getItem(`${KEY}:${k}`)) ?? d; } catch (_) { return d; } },
  set: (k, v) => localStorage.setItem(`${KEY}:${k}`, JSON.stringify(v)),
  del: (k) => localStorage.removeItem(`${KEY}:${k}`),
};

async function call(payload, { retries = 2 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      // text/plain keeps this a "simple" request: Apps Script can't answer CORS preflights.
      const res = await fetch(apiUrl, {
        method: 'POST', redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err) {
      if (attempt >= retries) return { ok: false, error: 'network' };
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
}

// ── Demo mode (no backend) ──────────────────────────────────
const demo = {
  players: () => store.get('demo-players', []),
  save: (list) => store.set('demo-players', list),
  board() {
    const list = demo.players().filter((p) => p.best > 0).sort((a, b) => b.best - a.best);
    return { ok: true, players: demo.players().length, top: list.slice(0, 20).map((p) => ({ id: p.playerId.slice(0, 4), username: p.username, score: p.best, countries: p.countries })) };
  },
};

const api = {
  demo: !apiUrl,

  player: () => store.get('player'),
  signOut: () => store.del('player'),

  async register(username, phone, consent) {
    let r;
    if (api.demo) {
      const list = demo.players();
      const taken = list.find((p) => p.username.toLowerCase() === username.toLowerCase());
      if (taken) r = { ok: true, ...taken, returning: true };
      else {
        const p = { playerId: Math.random().toString(36).slice(2, 12), token: 'demo', username, best: 0, countries: 0 };
        list.push(p); demo.save(list); r = { ok: true, ...p };
      }
    } else {
      r = await call({ action: 'register', username, phone, consent });
    }
    if (r.ok) store.set('player', { playerId: r.playerId, token: r.token, username: r.username, best: r.best || 0 });
    return r;
  },

  async start() {
    const p = api.player();
    if (!p) return { ok: false, error: 'not_registered' };
    if (api.demo) return { ok: true, gameId: 'demo' };
    return call({ action: 'start', playerId: p.playerId, token: p.token });
  },

  async submit(gameId, result) {
    const p = api.player();
    if (!p) return { ok: false, error: 'not_registered' };
    let r;
    if (api.demo) {
      const list = demo.players();
      const me = list.find((x) => x.playerId === p.playerId);
      const improved = !!me && result.score > me.best;
      if (improved) { me.best = result.score; me.countries = result.countries; demo.save(list); }
      const b = demo.board();
      const best = me ? me.best : result.score;
      r = { ok: true, best, improved, rank: b.top.findIndex((x) => p.playerId.startsWith(x.id)) + 1 || null, players: b.players, top: b.top };
    } else {
      if (!gameId) return { ok: false, error: 'network' };
      r = await call({ action: 'submit', playerId: p.playerId, token: p.token, gameId, ...result });
    }
    if (r.ok) store.set('player', { ...p, best: r.best });
    return r;
  },

  async leaderboard() {
    if (api.demo) return demo.board();
    try {
      const res = await fetch(`${apiUrl}${apiUrl.includes('?') ? '&' : '?'}action=leaderboard`, { redirect: 'follow' });
      return await res.json();
    } catch (_) {
      return { ok: false, error: 'network' };
    }
  },

  isMe(entry) {
    const p = api.player();
    return !!p && !!entry && p.playerId.startsWith(entry.id) && p.username === entry.username;
  },

  store,
};

window.JuliaAPI = api;
})();
