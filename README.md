# Julia's World Swim 🐬🌍

AIESEC stand game. Students **scan a QR code**, **register** with a username and phone
number, then help Julia the dolphin swim the world's oceans for 60 seconds: collect country
flag stamps and dodge plastic. Their best score goes on a **live leaderboard** shown on the stand
screen, and the top players get priority for an exchange.

| Page | For |
|---|---|
| `index.html` | Students' phones: register → play → see their rank |
| `display.html` | Stand TV/laptop/tablet: big QR code + live leaderboard |

## Setup checklist

1. **Hosting**: the repo deploys itself to GitHub Pages (see below).
2. **Live leaderboard**: follow [`backend/SETUP.md`](backend/SETUP.md) (Google Sheet, about 10 min)
   and paste the URL into `config.js` → `apiUrl`. Until then the game runs in **demo mode**
   (scores stay on each phone, nothing is sent anywhere).
3. **Artwork**: add to `assets/` (missing files fall back to the built-in drawings):
   - `assets/julia.png`: Julia **facing right**, transparent background, about 600 px wide
   - `assets/logo.png`: AIESEC logo for a white background
   - `assets/favicon.png`: browser tab icon (a drawn Julia is there for now)
4. **Settings** in `config.js`: event name, phone placeholder for your country, consent text,
   privacy notice link, round length.
5. At the stand, open `https://<your-site>/display.html` full screen (F11).

## Hosting on GitHub Pages

The workflow in `.github/workflows/pages.yml` publishes the site on every push to `main`.
One-time: repo **Settings → Pages → Source: GitHub Actions**.
Your game is then at `https://<user>.github.io/<repo>/` and the stand screen at `…/display.html`.

## Local testing

```bash
node tools/dev-server.js
```

- Game: http://localhost:8080/?api=/api (runs the real `backend/Code.gs` against an in-memory sheet)
- Stand screen: http://localhost:8080/display.html?api=/api
- Short rounds for testing: add `&seconds=10`
- `?api=` only works on localhost, so nobody can redirect registrations on the live site.

## Files

```
index.html, game.js     player app (registration, game, results)
display.html/.js/.css   stand screen
art.js                  shared drawings: Julia, flags, ocean
api.js                  talks to the backend (or demo mode)
config.js               ← your settings
style.css               look and layout
backend/Code.gs         Google Apps Script backend
tools/dev-server.js     local server with a fake Google Sheet
vendor/qrcode.js        QR generator (qrcode-generator, MIT)
```
