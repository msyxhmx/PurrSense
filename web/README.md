# PurrSense web

The PurrSense app for desktop Chrome and phone browsers, built from the FigCraft mockup in `design/web/`.
Vite + React + TypeScript. The rules are a port of the iOS app (`ios/PurrSense/Data/`) and live in `src/core/`, with Vitest tests next to each file.

```bash
cd web
npm install
npm run dev      # http://localhost:5173
npm test         # the rules, the Firestore document shape and the scan flow
npm run build    # web/dist, served by Firebase Hosting (see firebase.json)
```

## Sample mode and live mode

With no Firebase config the app runs on **sample data**: three made-up cats, their readings, and seven sample scans (calm, high score with a second photo, signs, an unknown cat, asleep, no cat, AI busy). Every screen says "Sample data", and, as on iOS, sample mode only plays back sample photos, so a made-up result never looks like a reading of your own photo.

- `?ai=ready`, `?ai=download` or `?ai=cloud` shows the app in each Chrome AI state.
- `?sample` forces sample mode in a build that has a Firebase config.

Live mode starts when `web/.env.local` has the web app's Firebase config (see `.env.example`).

## Where each step runs (TwoBrain)

| Step | Where | How |
|---|---|---|
| Cat check + crop | On-device | MediaPipe Object Detector (EfficientDet-Lite0, COCO "cat"), retried with a margin as iOS does |
| Read the face (mood, grimace, signs) | Cloud | Gemini (`cloud_quick_model`), sent the cat crop only |
| Photo embedding, Who | On-device | MediaPipe Image Embedder with `public/models/mobilenet_v3_small.tflite`, the same model and settings as Android, so the vectors match |
| Who, for cats added without a photo | Hybrid | Firebase AI Logic, `PREFER_ON_DEVICE` |
| Care note, weekly trend | Hybrid | Firebase AI Logic, `PREFER_ON_DEVICE`: Gemini Nano in Chrome when it is there, Gemini in the cloud otherwise |
| Usual face, two-photo check, escalation, scorability | Fixed rule | `src/core/` |
| Deep Check | Cloud | Gemini (`cloud_deep_model`) on a larger crop |

The trace shows what really ran: hybrid answers report `inferenceSource`, and the badge comes from that. A note that fails `NoteCheck` is replaced by one built from the facts and shown as a fixed rule.

The EfficientDet model is fetched from Google's MediaPipe model bucket the first time a photo is checked; the MediaPipe WASM runtime is copied from the npm package into the build.

## Data

Firestore documents are written through `src/core/firestoreDoc.ts`, which keeps the shape `firebase/firestore.rules` asks for (whole-number scores, `brains` at 10 entries or fewer, `createdAt` in milliseconds). `firestoreDoc.test.ts` reads the rules file and checks the keys. Photos, the usual face and the owner's answers stay in this browser (IndexedDB and localStorage).

## Live mode setup (Firebase console, project `purrsense-19ddf`)

1. **Register the web app.** Project settings > General > Your apps > Add app > Web. Name it "PurrSense web" and tick Firebase Hosting. Copy the `firebaseConfig` values into `web/.env.local` using the names in `.env.example`.
2. **Anonymous sign-in.** Authentication > Sign-in method: check Anonymous is enabled (iOS and Android already use it).
3. **App Check debug token for local runs.** AI Logic enforces App Check. Run `npm run dev`, open the app in live mode and look in the browser console for `App Check debug token: …`. Then App Check > Apps > the web app > ⋮ > Manage debug tokens > Add, and paste it. Don't commit or share the token.
4. **reCAPTCHA for the hosted build.** Create a reCAPTCHA v3 key at https://www.google.com/recaptcha/admin with the hosting domains (`purrsense-19ddf.web.app`, `purrsense-19ddf.firebaseapp.com`, `localhost`). In App Check > Apps > the web app, register it with the reCAPTCHA provider and the secret key. Put the site key in `VITE_RECAPTCHA_SITE_KEY`.
5. **Deploy** (not done yet): `npm run build`, then `firebase deploy --only hosting` from the repo root.
