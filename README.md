# One Family Web

A private, local-first household finance PWA for your whole family - React + TypeScript + Vite + Firebase, installable and offline-ready.

One Family tracks shared and personal expenses, budgets, accounts, credit-card spend targets, family households, and bill reminders. Data lives on your device (IndexedDB) and optionally syncs through **your own** Firebase project - no vendor account, no shared backend, no tracking.

## Highlights

- **Local-first** - works fully offline in the browser; cloud sync is optional.
- **Your Firebase, your data** - bring your own Firebase project (or stay 100% local with a local account).
- **Household sharing** - create or join a family with a code or QR, invite by email, share expenses.
- **Ledger** - add/edit/delete transactions, tags, notes, shared vs personal visibility, excluded expenses, duplicate and refund linking.
- **Budgets & insights** - overall and per-category budgets, donut/merchant views, 6-month trend with income bars, member split.
- **Accounts** - wallets, bank accounts, debit/credit cards, spend limits with billing cycles, balance-SMS history, per-card spend targets/limits (yearly, quarterly, half-yearly, monthly, custom).
- **Bills & reminders** - credit-card due cycles, custom monthly reminders, auto-detected recurring bills.
- **SMS import (paste)** - paste a bank/UPI SMS and parse it in the browser; AutoPay e-mandate and card-UPI alerts are supported. (Reading the SMS inbox directly is only possible in the companion Android app; synced entries show up here read-only.)
- **Smart extras** - learned merchant rules, custom categories with emoji, CSV export, JSON backup/restore, multiple currencies, light/dark/AMOLED themes with wallpapers.
- **PWA** - installable, service-worker cached, auto-updates.

## Tech stack

React 19 · TypeScript (strict) · Vite · Tailwind CSS v4 · Zustand · Dexie (IndexedDB) · Zod · Firebase JS SDK (Auth + Firestore, optional) · vite-plugin-pwa · Vitest · Playwright

## Quick start (no Firebase needed)

```bash
git clone <this repo>
cd onefamily-web
npm install
npm run dev
```

Open <http://localhost:5173> and pick **Try the demo** (or create a local account). Local accounts and the demo live entirely in this browser's IndexedDB - no setup, no network.

## Connect your own Firebase (optional)

Sync across devices by pointing the app at **your** Firebase project.

1. **Create a project** in the [Firebase Console](https://console.firebase.google.com/).
2. **Add a Web app**: Project settings -> Your apps -> Web (`</>`), then copy the `firebaseConfig` object.
3. **Enable sign-in**: Authentication -> Sign-in method -> enable **Google** (and/or Email/Password).
4. **Authorized domains**: Authentication -> Settings -> Authorized domains - add `localhost` and your hosting domain (e.g. `your-project.web.app`).
5. **Create Firestore**: Firestore Database -> Create database (production mode is fine). The app works with the `(default)` database or a named one.
6. **Deploy the security rules** from this repo's [`firestore.rules`](firestore.rules):
   ```bash
   firebase use your-project-id
   firebase deploy --only firestore:rules
   ```
   (Add a `firestore` block to `firebase.json` pointing at your database first - see [Deploy](#deploy).)
7. **Configure the app** with either:
   - a `.env` file (copy `.env.example` and fill in the `VITE_FIREBASE_*` values, plus `VITE_FIRESTORE_DATABASE_ID` if you use a named database), or
   - the in-app **Self-host Firebase** page from the sign-in screen (config is stored in this browser only).

Restart `npm run dev` after editing `.env`. The Firebase web config is public by design - access is enforced by your Firestore rules and Firebase Auth.

> **Tip:** you can also run the app against the Firebase Emulator Suite for development.

## Deploy

### Firebase Hosting

```bash
npm run build
firebase deploy --only hosting
```

`firebase.json` is preconfigured for an SPA: it serves `dist/`, rewrites every route to `index.html`, and sets cache headers for the service worker and hashed assets.

- If your project has more than one hosting site, add `"site": "your-site-id"` inside the `hosting` block.
- To deploy rules from this repo, add your database to `firebase.json`:
  ```json
  "firestore": [{ "database": "(default)", "rules": "firestore.rules" }]
  ```

### Any static server

The build output in `dist/` is plain static files. Serve it with an SPA fallback:

```nginx
server {
  listen 80;
  root /var/www/onefamily-web/dist;

  location / {
    try_files $uri $uri/ /index.html;
  }

  location /assets/ {
    add_header Cache-Control "public, max-age=31536000, immutable";
  }

  location = /sw.js {
    add_header Cache-Control "no-cache";
  }
}
```

Works the same on Netlify, Vercel, Cloudflare Pages, GitHub Pages (SPA fallback), or a Raspberry Pi - HTTPS is recommended for PWA install and camera access.

## Install as an app

Open the deployed site and use the browser's **Install app** / **Add to Home Screen** action. The service worker caches the app shell; ledger data stays in IndexedDB and Firestore's offline cache.

## Scripts

```bash
npm run dev         # Vite dev server
npm run build       # typecheck + production build (+ service worker)
npm run preview     # serve dist/ locally
npm run lint        # ESLint (type-aware)
npm test            # Vitest unit tests
npm run test:e2e    # Playwright E2E (npx playwright install once)
npm run format      # Prettier
npm run icons:subset  # regenerate the Material Symbols subset (needs Python + fonttools)
```

## Project structure

```text
src/
- app/        shell, navigation, router
- domain/     pure finance logic (models, periods, ledger, budgets, parsing, linking)
- data/       IndexedDB (Dexie) local store + optional Firebase adapters
- state/      Zustand stores (session, theme, preferences, ledger, dialogs)
- ui/         pages, components, settings, dialogs
- test/       Vitest setup and helpers
e2e/          Playwright specs
public/       PWA icons, favicon, robots.txt
scripts/      icon generation and font subsetting
firestore.rules / firestore.test.js   security rules + emulator tests
```

## Data & privacy

- Local mode keeps everything in IndexedDB in your browser. Nothing leaves the device.
- Cloud mode syncs to **your** Firebase project under your account; household documents are only readable by their members (see `firestore.rules`).
- There is no analytics or tracking. Crash reporting is a local toggle, off by default in behavior terms - nothing is sent anywhere.

## Troubleshooting

- **"Firebase is not configured yet"** - add `.env` values (restart the dev server) or use the Self-host page.
- **Google sign-in popup blocked / unauthorized domain** - allow popups, and add the domain under Authentication -> Settings -> Authorized domains.
- **`permission-denied` from Firestore** - the rules were not deployed to the right project/database, or you are not signed in.
- **New icon shows as text** - run `npm run icons:subset` (needs Python + `pip install fonttools brotli uharfbuzz`).
- **`EBADENGINE` warnings from npm** - the Firebase SDK declares a newer Node than installed; the browser runtime is unaffected. Use Node 22+.

## Contributing

Issues and pull requests are welcome. Please run `npm run lint`, `npm test`, and `npm run build` before sending a PR, and keep the domain layer (`src/domain`) free of React and browser dependencies so it stays unit-testable.

## License

[MIT](LICENSE)
