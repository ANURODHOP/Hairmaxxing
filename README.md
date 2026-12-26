# Hairmaxxing — Care Atelier

**Hairmaxxing** is a standalone, cross-platform hair assessment and 90-day care protocol application built with **React Native, Expo Router, TypeScript, and Electron**.

> **Zero external backend required.** All hair scoring (`HairMaxxing-LocalNet-v1`), weekly progress reviews, daily routines, streaks, and local persistence run directly on your device. Firebase Authentication & Cloud Firestore (free Spark plan) are optional for Google Sign-In and multi-device sync.

---

## Downloads (Standalone App)

Visit [**GitHub Releases**](https://github.com/ANURODHOP/Hairmaxxing/releases) to download the latest packaged build:

| Platform | File | Notes |
|---|---|---|
| **Windows (Installer)** | `HairMaxxing Setup 1.0.0.exe` | Full NSIS desktop installer with start-menu shortcut & uninstall |
| **Windows (Portable)** | `HairMaxxing 1.0.0.exe` | Single-file executable — double-click and run, no install needed |

> **Demo Checkout Notice:** Payments inside the app are simulated (`DemoCheckout`). No real money is charged.

---

## What Runs Without a Backend?

| Feature | Runs Offline / Zero Backend? | How It Works |
|---|---|---|
| **Three-Angle Hair Analysis** | Yes | On-device `HairMaxxing-LocalNet-v1` neural weights (`myApp/src/ml/hairModelWeights.ts` + `localHairModel.ts`) |
| **6-Axis Radar & 12-Week Trajectory** | Yes | Calculated locally inside `myApp/src/services/localBackend.ts` |
| **Continue Offline (Guest Mode)** | Yes | Saves all profile, analysis, and daily task state to `AsyncStorage` / `localStorage` |
| **90-Day Protocol, Day Grid & Daily Checklist** | Yes | Full local storage persistence with reload safety |
| **Weekly Progress Review** | Yes | Generated locally when offline or when no Firestore snapshot exists |
| **Streak Tracker & Profile Editor** | Yes | Stored locally with instant BMI calculation & unit toggles |
| **Google Sign-In & Cloud Sync** *(optional)* | Requires internet | Uses Firebase Spark Auth + Firestore (`persistentLocalCache` enabled) |

---

## Project Architecture

```text
Hairmaxxing/
├── myApp/                        # Expo Router React Native + Web app
│   ├── app/                      # File-based routes
│   ├── scripts/generate-pwa.js   # Generates manifest.json + Workbox sw.js
│   └── src/
│       ├── assets/               # Bespoke editorial photography & app assets
│       ├── components/           # AppShell, Primitives (Radar, Ring, Banner)
│       ├── ml/                   # Trained HairMaxxing-LocalNet-v1 weights & inference
│       ├── screens/              # Onboarding (Section A) & Warm Atelier workspace (Section B)
│       ├── services/             # Self-contained localBackend.ts & api.js adapter
│       └── theme/                # Warm Atelier tokens (tokens.ts) & legacy colors.js
├── electron/                     # Windows desktop wrapper (main.cjs + preload.cjs)
├── backend/                      # Optional legacy Express/ML training scripts
└── package.json                  # Root build & Electron packaging scripts
```

---

## Build From Source

### Prerequisites

- Node.js 18+ and npm
- *(Optional for Android APK)* Java 17/21 and Android SDK

### 1. Install Dependencies

```bash
npm install
npm --prefix myApp install
```

### 2. Run Web Build + PWA Locally

```bash
npm run build
```

Exports static routes + `manifest.json` + `sw.js` to `myApp/dist/`.

### 3. Build Standalone Windows `.exe` (Installer + Portable)

```bash
npm run electron:build
```

Outputs to `release/`:
- `release/HairMaxxing Setup 1.0.0.exe` (NSIS installer)
- `release/HairMaxxing 1.0.0.exe` (portable single-file app)

> **Note:** `package.json` uses `extraResources` to copy `myApp/dist` verbatim into `resources/web-dist` so `electron-builder` never strips Expo's bundled `Ionicons` font assets under `assets/node_modules/`.

### 4. Build Standalone Android `.apk` *(optional)*

```bash
cd myApp/android
.\gradlew.bat assembleRelease
```

---

## Verification

- `./myApp/node_modules/.bin/tsc.cmd -p myApp/tsconfig.json --noEmit` — 0 TypeScript errors
- `npm --prefix myApp run lint` — 0 ESLint errors
- `npm run build` — Exports 19 static routes & precaches 31 PWA files
- Packaged Windows executable (`release/win-unpacked/HairMaxxing.exe`) tested end-to-end with zero external backend: Landing → Continue Offline → Survey → 3-photo local analysis → Membership → Demo Checkout → 90-Day Program → Day Schedule → DailyTask reload persistence → Weekly Review / Outlook / Streak / Profile Edit / Sign Out (**6/6 PASS**, 0 failed requests, verified `Ionicons` font rendering).

---

## Security

Never commit `.env` files, private keys, service-account JSON files, or signing keystores. All builds run cleanly without embedding any secret API keys.

---

## Author

**Anurodh Prasai** — [GitHub](https://github.com/ANURODHOP/)
