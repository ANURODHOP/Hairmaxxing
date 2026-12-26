# Hairmaxxing — Care Atelier

**Hairmaxxing** is a standalone **mobile-first Android app & installable PWA** built with **React Native, Expo Router, and TypeScript**.

> **Zero external backend required.** All hair scoring (`HairMaxxing-LocalNet-v1`), weekly progress reviews, daily protocols, streaks, and local persistence run directly on your phone. Firebase Authentication & Cloud Firestore (free Spark plan) are optional for Google Sign-In and multi-device sync.

---

## Downloads (Android APK)

Visit [**GitHub Releases**](https://github.com/ANURODHOP/Hairmaxxing/releases) to download the latest standalone Android APK:

| Platform | File | Notes |
|---|---|---|
| **Android** | `Hairmaxxing-v1.0.0.apk` | Standalone release APK — embeds the full app bundle & on-device ML weights (no Metro/server needed) |
| **Installable Web / PWA** | `myApp/dist` | Deploy anywhere static (Vercel / Netlify / GitHub Pages) and tap **Add to Home Screen** |

> **Sideload Tip:** On Android, download `Hairmaxxing-v1.0.0.apk`, tap to open, and allow *"Install from unknown sources"* for your browser/file manager if prompted.
>
> **Demo Checkout Notice:** Payments inside the app are simulated (`DemoCheckout`). No real money is charged.

---

## What Runs Without a Backend?

| Feature | Runs Offline / Zero Backend? | How It Works |
|---|---|---|
| **Three-Angle Hair Analysis** | Yes | On-device `HairMaxxing-LocalNet-v1` weights (`myApp/src/ml/hairModelWeights.ts` + pure-JS `jpeg-js` fallback in `localHairModel.ts`) |
| **6-Axis Radar & 12-Week Trajectory** | Yes | Calculated locally inside `myApp/src/services/localBackend.ts` |
| **Continue Offline (Guest Mode)** | Yes | Persists profile, scans, and daily tasks in `AsyncStorage` |
| **90-Day Protocol, Day Grid & Daily Checklist** | Yes | Full local storage persistence across app restarts |
| **Weekly Progress Review** | Yes | Generated locally when offline or when no Firestore snapshot exists |
| **Streak Tracker & Profile Editor** | Yes | Stored locally with instant BMI calculation & unit toggles |
| **Google Sign-In & Cloud Sync** *(optional)* | Requires internet | Uses Firebase Spark Auth + Firestore (`persistentLocalCache` enabled) |

---

## Project Architecture

```text
Hairmaxxing/
├── myApp/                        # Expo Router React Native (Android, iOS & Web/PWA)
│   ├── app/                      # File-based routes
│   ├── android/                  # Native Android Gradle project (generated)
│   ├── scripts/generate-pwa.js   # Generates manifest.json + Workbox sw.js
│   └── src/
│       ├── assets/               # Bespoke editorial photography & app assets
│       ├── components/           # AppShell, Primitives (Radar, Ring, Banner)
│       ├── ml/                   # Trained HairMaxxing-LocalNet-v1 weights & inference
│       ├── screens/              # Onboarding (Section A) & Warm Atelier workspace (Section B)
│       ├── services/             # Self-contained localBackend.ts & api.js adapter
│       └── theme/                # Warm Atelier tokens (tokens.ts) & legacy colors.js
├── backend/                      # Optional legacy Express/ML training scripts
└── package.json                  # Root build & Android APK scripts
```

---

## Build From Source

### Prerequisites

- Node.js 18+ and npm
- Java 17/21 and Android SDK (`ANDROID_HOME` set) for building the Android `.apk`

### 1. Install Dependencies

```bash
npm --prefix myApp install
```

### 2. Build Standalone Android Release `.apk`

```bash
npm run android:apk
```

Output:

```text
myApp/android/app/build/outputs/apk/release/app-release.apk
```

To build a Play Store **AAB** instead:

```bash
npm run android:bundle
```

### 3. Build Web / PWA Bundle

```bash
npm run build
```

Exports static routes + `manifest.json` + `sw.js` to `myApp/dist/`.

---

## Security

Never commit `.env` files, private keys, service-account JSON files, or release signing keystores. All builds run cleanly without embedding any secret API keys.

---

## Author

**Anurodh Prasai** — [GitHub](https://github.com/ANURODHOP/)
