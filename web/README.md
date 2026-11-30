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

App Check follows `docs/JUDGE_ACCESS.md`, section 4.1: reCAPTCHA Enterprise for the hosted build, the debug provider only under `npm run dev`. The production build never contains the debug token.

1. **Register the web app.** Firebase console > Project settings > General > Your apps > Add app > Web. Name it "PurrSense web" and tick Firebase Hosting. Copy the `firebaseConfig` values into `web/.env.local` using the names in `.env.example`.
2. **Anonymous sign-in.** Authentication > Sign-in method: check Anonymous is enabled (iOS and Android already use it).
3. **Debug token, for local runs only.** Run `npm run dev` and open the app. The browser console prints `App Check debug token: …`. Then go to App Check > Apps > the web app > ⋮ > Manage debug tokens > Add, and paste it. Put the same token in `VITE_APPCHECK_DEBUG_TOKEN` in `.env.local` so it stays the same. Don't commit or share it.
4. **reCAPTCHA Enterprise key, for the hosted build.**
   - In the Google Cloud console, with project `purrsense-19ddf` selected, open https://console.cloud.google.com/security/recaptcha and enable the reCAPTCHA Enterprise API if asked. If it asks for a billing account, stop and tell the team: the plan is to stay on Spark.
   - Create key: display name "PurrSense web", platform Website, domains `purrsense-19ddf.web.app` and `purrsense-19ddf.firebaseapp.com`. Leave "Use checkbox challenge" unticked. **Do not add `localhost`.** Copy the key ID into `VITE_RECAPTCHA_ENTERPRISE_KEY`.
   - Firebase console > Security > App Check > Apps: on the PurrSense web row click Register, choose reCAPTCHA Enterprise, paste the key ID, keep the 1-hour token lifetime, Save.
5. **Deploy** (not done yet): `npm run build`, then `firebase deploy --only hosting` from the repo root. Test the hosted URL in a normal window, then check App Check > APIs for verified AI Logic requests.
