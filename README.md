# LeanCut STL

A mobile-first, installable single-page web application (PWA) tailored for an **eggetarian (no liquid milk)** fat-loss cut in the St. Louis area—combining daily macro tracking, a St. Louis **Protein-per-Dollar** grocery leaderboard, **≤15-minute meals**, a **store-grouped grocery list**, **multi-profile support**, **daily symptom check-ins**, and a **Gemini AI Nutrition & Symptom Coach** powered by your own editable free Google AI Studio key.

Zero build step. Zero backend. Zero npm/Node.js required. Ready for free **GitHub Pages** hosting.

---

## Features

1. **Today's Dashboard & Multi-Day History**
   - SVG circular progress rings for **Protein (`125g`)**, **Calories (`1,850 kcal`)**, **Fiber (`35g`)**, plus **Estimated Daily Food Cost** & live protein-per-dollar efficiency.
   - Pre-logged **Morning Anchor** (`25g` whey shake in water, `120 kcal`, `$1.00`) + one-click **New Day** reset.
   - **Multi-day date switcher & 7-day pill strip** so every past day stays saved for weekly trends and AI review.
   - **Daily Symptoms & Wellness Check-In** (Energy, Hunger Control, Digestion, Sleep, Workout, Symptom tags, Notes).
   - **InBody Body Composition Tracker** pre-seeded with Dec 26, 2026 baseline (`160.4 lb` | `65.9 lb SMM` | `27.0% BF` → Goal `<20% BF` / `~146 lb`) with inline SVG trend sparkline.
2. **St. Louis Protein-per-Dollar Leaderboard (`data/foods.json`)**
   - Covers 6 local stores: **Aldi** (St. Charles Rock Rd), **Walmart** (St. Charles Rock Rd), **Target** (St. Charles Rock Rd), **Schnucks**, **Costco** (Kirkland bulk), and **Tirupati Farmers Market** (Manchester Rd).
   - Automatically calculates **Protein per $1** and **Cost per 30g Protein** from package prices.
   - Filter by Store, Category, Prep Time (`0–15 min`), Search, and **Weekly Deals Only**; switch between Mobile Cards and Desktop Table.
3. **Quick Meals ≤15 min (`data/meals.json`)**
   - 10 practical eggetarian, strictly milk-free meals with macros, costs, prep instructions, **Log Today**, and **Add Ingredients** to Grocery List.
4. **Grocery List (By Store)**
   - Automatically groups items under all 6 local St. Louis stores with **in-store focus chips** (tap *Aldi* while walking through Aldi), persisted checkboxes, custom item entry, and **Clear Checked**.
5. **✨ Gemini AI Coach & Multi-Profile Support (`ai.js`)**
   - **Editable Free Google AI Studio Key (BYOK)**: stored strictly in your browser's `localStorage` (never committed to GitHub), with **Test Key & Fetch Live Models**, Global or Per-Profile key scope, and instant Clear/Edit.
   - **4 One-Tap AI Workflows**:
     - *Analyze Past Week & Symptoms* (audits last 7 days of food logs + symptoms + costs)
     - *Symptom Detective* (proactively asks targeted questions and correlates triggers with your logged foods)
     - *Build Tomorrow's STL Meal Plan* (hits targets in ≤15 min using active weekly deals)
     - *Budget & Protein/$ Optimizer*
   - **AI Natural-Language Food Logger**: describe what you ate in plain English inside `+ Log Meal → ✨ AI Describe` to auto-estimate macros and log in one tap.
   - **Multi-Profile Switcher**: create completely isolated profiles (stats, diet rules, targets, history, symptoms, grocery lists, AI chats) so friends/family or different training phases can use the same app.

---

## Project Structure

```text
├── index.html          # Semantic mobile-first 5-tab SPA & modals
├── styles.css          # Dark/Light CSS variables, rings, cards, responsive layout
├── ai.js               # Google AI Studio (Gemini) REST client & local 7-day analytics
├── app.js              # Multi-profile state, localStorage persistence, file:// fallback
├── manifest.json       # PWA manifest for Pixel "Install App / Add to Home Screen"
├── sw.js               # Network-first Service Worker (offline grocery store support)
├── icon.svg            # App icon & favicon
├── data/
│   ├── foods.json      # Editable St. Louis grocery staples & weekly deals
│   └── meals.json      # Editable <=15-min eggetarian meal templates
└── README.md
```

---

## Deploy for Free on GitHub Pages

1. **Create a new GitHub repository** (e.g., `leancut-stl`) on [github.com/new](https://github.com/new). Leave it empty (public repos get free GitHub Pages).
2. **Push these files** from this folder:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: LeanCut STL"
   git branch -M main
   git remote add origin https://github.com/<YOUR-USERNAME>/leancut-stl.git
   git push -u origin main
   ```
   *(Or drag-and-drop all files directly into the repository using GitHub's web UI: **Add file → Upload files**.)*
3. **Enable GitHub Pages**:
   - Open your repository on GitHub → **Settings** → **Pages** (left sidebar).
   - Under **Build and deployment → Source**, select **Deploy from a branch**.
   - Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
4. **Open your live app**:
   - Within 1–2 minutes, GitHub will show your live URL:
     `https://<YOUR-USERNAME>.github.io/leancut-stl/`
5. **Install on your Pixel Phone (Two Free Ways):**
   - **Option A — Instant Pixel WebAPK (Recommended, auto-updates):**
     Open `https://kasturisivasai.github.io/leancut-stl/` in Chrome on your Pixel and tap the **"Install App"** banner (or **⋮ → Install app**). Chrome installs a full-screen app icon straight into your Pixel App Drawer with no browser bar.
   - **Option B — Downloadable Android `.apk` File (Free via GitHub Actions):**
     Open your repository on GitHub → click the **Actions** tab → open the latest **"Build Android APK (LeanCut STL)"** run → download the **`LeanCut-STL-Android-APK`** zip, extract `LeanCut-STL.apk`, and tap to install on your Pixel phone!

---

## Setting Up Your Free Google AI Studio Key

1. Visit [aistudio.google.com/apikey](https://aistudio.google.com/apikey) and sign in with your Google account.
2. Click **Create API key** and copy the key (`AIza...`).
3. In LeanCut STL, go to the **✨ AI Coach** tab (or tap **⚙️ Settings** in the top-right):
   - Paste your key and click **Save & Test Key** (or **Test Key & Fetch Live Models**).
   - The app verifies your key directly with Google's Gemini API and loads the latest free-tier models available on your account.
4. **Sharing with another person?**
   - Tap the **Profile chip** in the header to create a separate profile with their own stats, diet rules, and targets.
   - In **Settings → Key Scope**, choose **Custom key for active profile only** if they want to plug in their own AI Studio key.

> **Security Note:** Never commit your API key into `index.html`, `app.js`, or any file in GitHub. Keeping it inside the app's Settings stores it solely in your browser's `localStorage`, and the JSON backup export automatically strips API keys before downloading.

---

## Updating Weekly Grocery Deals via GitHub

Whenever Aldi, Costco, Tirupati, Walmart, Target, or Schnucks runs a weekly special:
1. Open [`data/foods.json`](./data/foods.json) right in the GitHub web editor or GitHub mobile app.
2. Update `packagePrice`, toggle `"weeklyDeal": true`, and update `dealNote`.
3. Commit to `main`. GitHub Pages redeploys automatically in ~60 seconds, and LeanCut STL recalculates **Protein per $1** and **Cost per 30g Protein** on the fly.

---

## Running Locally

- **Instant offline open:** Double-click `index.html` to open directly via `file://` — the app automatically detects `file://` CORS restrictions and activates its synchronized inline dataset.
- **Local HTTP server (optional):** Run `python -m http.server 8000` in this folder and visit `http://localhost:8000`.
