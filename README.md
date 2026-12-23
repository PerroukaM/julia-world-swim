# Julia's World Swim 🐬🌍

AIESEC stand game. Students **scan a QR code**, **register** with a username and phone
number, then help Julia the dolphin swim the world's oceans in an **endless runner**: collect
country flag stamps, dodge plastic, and survive as long as possible while it keeps speeding up.
Their best score goes on a **live leaderboard** shown on the stand screen. Game over shows the
leaderboard and signup links for **Global Volunteer** and **Global Talent**; top players get priority.

| Page | For |
|---|---|
| `index.html` | Students' phones: register → play → see their rank |
| `display.html` | Stand TV/laptop/tablet: big QR code + live leaderboard |
| `admin.html` | Your team: every lead with phone number and best score, CSV download |

## Setup checklist

1. **Hosting**: the repo deploys itself to GitHub Pages (see below).
2. **Live leaderboard**: follow [`firebase/SETUP.md`](firebase/SETUP.md) (Firebase, about 15 min)
   and fill in `config.js` → `firebase`. Until then the game runs in **demo mode**
   (scores stay on each phone, nothing is sent anywhere).
3. **Artwork**: add to `assets/` (missing files fall back to the built-in drawings):
   - `assets/julia.png`: Julia **facing right**, transparent background, about 600 px wide
   - `assets/logo.png`: AIESEC logo for a white background
   - `assets/favicon.png`: browser tab icon (a drawn Julia is there for now)
4. **Settings** in `config.js`: event name, phone placeholder for your country, consent text,
   privacy notice link, Global Volunteer / Global Talent signup links.
5. At the stand, open `https://<your-site>/display.html` full screen (F11).

## Hosting on GitHub Pages

The workflow in `.github/workflows/pages.yml` publishes the site on every push to `main`.
One-time: repo **Settings → Pages → Source: GitHub Actions**.
Your game is then at `https://<user>.github.io/<repo>/` and the stand screen at `…/display.html`.

## Local testing

Uses the official Firebase emulators (needs Java):

```bash
npx firebase-tools emulators:start --only auth,firestore --project demo-julia
```

```bash
node tools/test-rules.js
```

```bash
python3 -m http.server 8000
```

- `test-rules.js` checks the security rules: privacy, unique usernames, one score per round, score caps.
- Game: http://localhost:8000/?emulator · stand: `/display.html?emulator` · admin: `/admin.html?emulator`
  (admin@example.com / secret123 after running the rules test)
- `?emulator` only works on localhost.

## Files

```
index.html, game.js     player app (registration, game, results)
display.html/.js/.css   stand screen
admin.html/.js          leads list for your team
art.js                  shared drawings: Julia, flags, ocean
api.js                  talks to Firebase (or demo mode)
config.js               ← your settings
style.css               look and layout
firebase/firestore.rules  database security rules
firebase/SETUP.md       Firebase setup guide
tools/test-rules.js     security rules tests
countries.js, assets/flags.webp  112 AIESEC countries + flag sprite (generated)
tools/countries.json    ← the country list: edit, then run tools/build-flags.js
tools/build-icons.js    ← redraws the tab/home-screen icons from Julia in art.js (curved body)
vendor/qrcode.js        QR generator (qrcode-generator, MIT)
```

Flags from [flag-icons](https://github.com/lipis/flag-icons) (MIT).
Music: “Take Off” by Luke Bergs & Waesto, from Free To Use Music (freetouse.com); credited in the game.

## Recruitment version (`/rec/`)

The same game at `…/julia-world-swim/rec/` (stand screen: `…/rec/display.html`), for recruitment:
Julia collects AIESEC values & skills instead of flags, the results screen links only to membership,
and it keeps its own players, leaderboard and history (Firestore collections starting with `rec_`).
Its words, texts and link are in `config.js` → `modes.rec`. The admin page has a tab for each version.
The deploy builds the `/rec/` pages with `tools/build-rec-pages.js`; locally run `node tools/build-rec-pages.js .`
