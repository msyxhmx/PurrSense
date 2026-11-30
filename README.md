# PurrSense 🐱 — read your cat's face, on-device first

**Team TwoBrain · #BuildHybridAI (Firebase AI Logic Hybrid Inference) · Android + iOS**

Cats are experts at hiding pain. PurrSense lets any owner snap a photo and get, in seconds:

- **Who** it is — recognises which of your registered cats is in the photo, by comparing on-device image embeddings (Apple Vision feature print on iOS, MediaPipe MobileNet-V3 on Android). These are general-purpose models for now; cats registered before this fall back to text descriptions.
- **Mood** — positive, neutral or negative (the research found no scientific basis for finer cat mood labels; pain comes from the grimace score)
- **Pain screening** — a score on the **Feline Grimace Scale** (FGS), a published scale vets use to spot pain in cats: 5 facial "action units" (ears, eyes, muzzle, whiskers, head), each scored 0–2, giving a total out of 10. A score of 4 or more is the published threshold for reassessing pain.
- **Visible health signs** — eye discharge, squinting, nasal discharge, an unkempt coat…
- **A safety margin on the pain score** — Gemini tends to under-score cat pain (about 2.4/10 low in a 2025 study), so the app adds 2 points (Remote Config `gemini_pain_offset`) before the ≥4 check. This is an interim fix; see [`docs/RESEARCH_HANDOFF.md`](docs/RESEARCH_HANDOFF.md).
- **A cloud Deep Check** — runs automatically only when the score crosses the threshold
- **Weekly trend** — a plain-English summary of each cat's history

> PurrSense is a screening aid, not a veterinary diagnosis.

## Why hybrid? (the "TwoBrain" design)

Each step runs where it makes the most sense, and the app shows which brain ran each step (the **TwoBrain trace**).

| Step | Android (Gemini Nano 4) | iOS (Apple Foundation Models) | Why |
|---|---|---|---|
| 0. Cat check + crop | — | **On-device** (Apple Vision) | Photos without a cat never leave the phone; only the cat crop is uploaded |
| 1. See: mood + grimace (image) | **Hybrid**: on-device Nano, falls back to cloud | Cloud (Apple's on-device model is text-only) | Daily check-ins are private, instant, free and work offline on Nano phones |
| 2. Who: identify the cat (image embedding) | **On-device** (MediaPipe) | **On-device** (Apple Vision) | Image embeddings identify cats far better than text descriptions (85–89% vs ~54% in the research); text matching remains only for cats registered earlier |
| 3. Care note (text) | **Hybrid**, on-device first | **Hybrid**, on-device first | Private and free |
| Escalate? | Rule: `FGS + pain offset ≥ threshold or signs` | same | Explainable; the threshold is tuned in Remote Config |
| 4. Deep Check (image) | **Cloud** (larger Gemini) | **Cloud** | Only the rare worrying cases use the stronger, paid model |
| Weekly trend (text) | **Hybrid**, on-device first | **Hybrid**, on-device first | Summarising your own history works offline |

The photo itself is **never stored** in the cloud. Firestore keeps only the structured results.

## Firebase products used

- **Firebase AI Logic** — hybrid inference (`PREFER_ON_DEVICE` on Android, `HybridModel(primary: SystemLanguageModel, secondary: Gemini)` on iOS), plus cloud Gemini models
- **App Check** — required by AI Logic (debug provider for the hackathon)
- **Authentication** — anonymous sign-in, no account friction
- **Cloud Firestore** — cats and readings per user, offline cache, security rules
- **Remote Config** — cloud model names and the grimace alert threshold, changeable without a release

All Firebase AI Logic calls are in one file per platform:
- Android: [`android/app/src/main/java/dev/twobrain/purrsense/ai/CatBrain.kt`](android/app/src/main/java/dev/twobrain/purrsense/ai/CatBrain.kt)
- iOS: [`ios/PurrSense/AI/CatBrain.swift`](ios/PurrSense/AI/CatBrain.swift)

## Repo layout

```
android/            Kotlin + Jetpack Compose app
ios/                SwiftUI app (XcodeGen project.yml)
firebase/           Firestore rules (+ rules-test/), Remote Config template
firebase.json       Firebase CLI config (deploy rules + remote config)
docs/PROPOSAL.md    Project proposal
docs/DEVPOST_STORY.md  Devpost "About the project" draft
docs/file-map.html  Which files are frontend / backend and what each one does
```

**File map:** [view the page](https://claude.ai/artifact/MYvr2zXZ4uxw92WThxmr71) (source: [`docs/file-map.html`](docs/file-map.html)). There is no backend server: the backend is Firebase, configured by `firebase/` and `firebase.json`. Each app has a client logic layer (`ai/`, `data/`) and a UI layer (`ui/` on Android, `Views/` on iOS).

> **Frontend design is not finalised.** The current screens are a first working version. Aqil and Ilham will do more research on the frontend design before it is settled, so expect `ui/` and `Views/` to change.

## Setup

### 1. Firebase project

One person on the team (the Firebase owner) sets up the project once. Everyone else only does the per-phone steps in **Everyone who runs the app** below.

**Firebase owner, once:**
1. Create a Firebase project and open **AI Logic** → enable the **Gemini Developer API** (the apps use the Developer API backend, not Vertex AI).
2. Add an **Android app** (`dev.twobrain.purrsense`) and an **iOS app** (`dev.twobrain.purrsense`).
3. Enable **Authentication → Sign-in method → Anonymous**.
4. Create a **Firestore** database (Native mode, **Standard** edition, pick a region near your users; the region can't be changed later). Start in *production mode*: step 6 deploys the real rules.
5. **App Check:** register both apps (Play Integrity for Android, App Attest for iOS) so you can add debug tokens later. AI Logic calls need App Check. Leave enforcement **off** until everyone's debug tokens are added, or every request is rejected.
6. Deploy the Firestore rules and the Remote Config template from `firebase/`. The project ID (`purrsense-19ddf`) is already set in `.firebaserc`:
   ```bash
   npm i -g firebase-tools && firebase login
   firebase deploy --only firestore:rules,remoteconfig
   ```
7. Optional: test the Firestore rules locally (needs Java 21+). This starts the emulator and checks that users can only reach their own data:
   ```bash
   cd firebase/rules-test && npm install && npm test
   ```
8. Add teammates under **Project settings → Users and permissions** so they can open the console.
9. Share `google-services.json` (Android) and `GoogleService-Info.plist` (iOS) with the team.

**Everyone who runs the app on a phone:**
1. Put the shared config file in place, as in the Android and iOS steps below.
2. Run the app once and copy the App Check debug token from logcat or the Xcode console.
3. Add it in **Firebase console → App Check → Manage debug tokens**, or send it to the Firebase owner. Every device and every fresh install has its own token; until it is added, AI calls fail on that device.

Teammates who only work on docs or research don't need any Firebase setup.

### 2. Android
1. Put `google-services.json` in `android/app/`.
2. Open `android/` in Android Studio and run on a device. For on-device inference, use a Gemini Nano–capable phone (e.g. Pixel 9/10, Galaxy S25+; see the [ML Kit device list](https://developers.google.com/ml-kit/genai#prompt-device)). Any other device uses the cloud automatically.
3. Copy the App Check debug secret from logcat ("Enter this debug secret into the allow list…") into **Firebase console → App Check → Manage debug tokens**.
4. If the home screen says *DOWNLOADABLE*, tap **Download** to fetch Gemini Nano.

### 3. iOS
1. `brew install xcodegen && cd ios && xcodegen` (generates `PurrSense.xcodeproj`).
2. Add `GoogleService-Info.plist` to `ios/PurrSense/`, then re-run `xcodegen`.
3. Run on a device with **Apple Intelligence enabled** for on-device text. Other devices fall back to the cloud.
4. Copy "App Check debug token" from the Xcode console into the Firebase console as above.

## Status / known gaps (hackathon build)
- The hybrid SDKs are **experimental**. The code follows the Firebase docs as of Nov 2026. The iOS docs show two spellings of the hybrid session API; the alternative is noted in `CatBrain.swift`.
- On-device output is capped at ~256 tokens and the input at ~4k, so prompts are compact. If the model's JSON can't be read, the app retries once (Android in the cloud, iOS with the same model), then tells the user to try again.
- First launch needs a connection (anonymous sign-in + Remote Config). After that, Firestore's offline cache lets on-device scans and history work offline.

## Known limitations

PurrSense is a screening aid, not a diagnosis. In this build:

- **Gemini still scores pain.** Gemini under-scores the Feline Grimace Scale by about 2.4 points out of 10 (Sci Rep 2025), so the app adds 2 points before the alert check. That is a correction for an average error, not a fix: an individual cat can still be scored too high or too low.
- **Nothing has been checked against vets.** No pain score or mood from this app has been compared with scores from vets on owner-taken photos. Published accuracy for automated grimace scoring is 66–78% on cats the model hasn't seen before.
- **Cat recognition uses general-purpose image models.** They weren't trained to tell individual cats apart. Look-alike cats may be confused, and the 0.6 match threshold (`cat_id_min_similarity`) is a placeholder that hasn't been tuned.
- **Mood is a rough reading.** It is positive, neutral or negative only, because there is no scientific basis for finer cat mood labels from a photo.
- **Android has no on-device cat check yet.** iOS crops the cat on the phone before anything is uploaded. Android sends the whole photo when it falls back to the cloud.
- **iOS is compiled in CI but not tested on a phone.** The [iOS build workflow](.github/workflows/ios-build.yml) builds for the simulator with signing turned off.

The plan to replace Gemini as the scorer with on-device models is in [`docs/RESEARCH_HANDOFF.md`](docs/RESEARCH_HANDOFF.md).

## License
[Apache 2.0](LICENSE)
