# Connect Firebase (live leaderboard + player data), about 15 minutes

Use the **team Google account** that should own the player data. Everything here is on the
free *Spark* plan. You never need to enter a credit card.

## 1. Create the project
1. Go to https://console.firebase.google.com and click **Create a project** (or *Add project*).
2. Name it, e.g. `julia-world-swim`. Turn **Google Analytics off** (not needed) → **Create project**.

## 2. Create the database
1. Left menu: **Build → Firestore Database → Create database**.
2. Location: pick the one closest to you (e.g. `eur3 (europe-west)`). This can't be changed later.
3. Choose **Start in production mode** → **Create**.

## 3. Turn on sign-in
1. Left menu: **Build → Authentication → Get started**.
2. **Sign-in method** tab:
   - Click **Anonymous** → Enable → Save. (Every phone gets an invisible account, with no password for players.)
   - Click **Email/Password** → Enable (first switch only) → Save. (For your admin login.)
3. **Users** tab → **Add user**: enter the email and a strong password your team will use for
   the admin page. Then copy the **User UID** shown in the list (a long code like `kq3X…`).

## 4. Send Claude the connection details
1. Click the ⚙️ gear next to *Project Overview* → **Project settings**.
2. Under **Your apps**, click the **`</>`** (Web) icon. App nickname: `julia-web`. Leave
   "Firebase Hosting" unticked → **Register app**.
3. You'll see a block of code with `firebaseConfig`. You only need two values:
   `apiKey` and `projectId`.

Send Claude: **apiKey**, **projectId** and the **admin User UID** from step 3.
These are safe to share. The apiKey only identifies the project; the security rules decide what
anyone can do. Don't send the admin password.

## 5. Publish the security rules
Claude will give you `firebase/firestore.rules` with your admin UID already filled in.
1. **Firestore Database → Rules** tab.
2. Select all, delete, paste the rules → **Publish**.

## 6. Check it works
1. Open the game on your phone, register and play a round.
2. Open `…/admin.html` on your laptop and sign in with the admin email/password. You should see yourself.
3. Open `…/display.html`: your score is on the live leaderboard.

## At and after the event
- **Leads:** `admin.html` lists everyone with phone number and best score, sorted. **Download CSV** for your team.
- **Remove a fake or rude entry:** Firestore Database → Data → `scores` → find the player → ⋮ → Delete document.
  (Delete their `usernames` entry too to free the name.)
- **Reset for a new event:** delete the `scores`, `games`, `usernames` and `players` collections in
  Firestore Database → Data (download the CSV first!).

## Good to know
- **Privacy:** phone numbers sit in the private `players` collection. Only the player's own phone and
  your admin account can read them. Set `privacyUrl` in `config.js` and delete the data when you no longer need it.
- **One phone = one player.** Players stay signed in on their phone. If they clear their browser or
  switch phones, they register again with a new username.
- **Cheating:** the rules allow one score per round, require it to match the round's result, and cap
  points by time played. That stops casual tampering, not a determined programmer, so check the top few
  before giving priority.
- **Free plan limits:** 50,000 reads and 20,000 writes a day. A busy stand day uses a small fraction of that.
