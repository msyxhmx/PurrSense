# PurrSense 🐱 — read your cat's face, on-device first

**Team TwoBrain · #BuildHybridAI (Firebase AI Logic Hybrid Inference) · iOS, Android and web**

Cats are experts at hiding pain. PurrSense lets any owner snap a photo of their cat and get a plain-English read on how its face looks. It runs on the phone first and uses the cloud only when it has to.

> PurrSense is a screening aid, not a veterinary diagnosis. It never names an illness or suggests medicine.

**Judges:** start with [`docs/TESTING.md`](docs/TESTING.md). Both the iOS and Android apps run with no setup in sample mode.

## Platform status

| Platform | Where | State |
|---|---|---|
| **iOS** (SwiftUI) | [`ios/`](ios/) | Current. Everything described below is in this app. |
| **Android** (Kotlin, Compose) | [`android/`](android/) | On `main`, in the same pastel design as iOS with the same rules (see below), plus sample mode. Tried on an emulator only, not on a real phone. Not ported: iOS's on-phone Apple Vision face check and background removal. |
| **Web** (Vite + React) | `web/` | **In progress.** Being built on the `web/app` branch and not on `main` yet. |

## What it does

Take a photo of your cat (or pick one) and PurrSense gives you:

- **Who** it is. It compares an on-device photo embedding with the embeddings of your registered cats (Apple Vision feature print on iOS, MediaPipe MobileNet-V3 on Android). A cat that matches none shows as "Unknown cat" with an *Add this cat* button.
- **Mood**: positive, neutral or negative. The research found no scientific basis for finer cat mood labels from a photo.
- **A pain score out of 10** on the **Feline Grimace Scale** (FGS), a published scale vets use. It looks at five facial parts (ears, eyes, muzzle, whiskers, head), each scored 0–2. 4 or more is the published threshold for a vet to check again.
- **Visible health signs**: eye discharge, squinting, nasal discharge, an unkempt coat.
- **A care note** in plain words.
- **A cloud Deep Check** by a larger Gemini model, only when the score is high or signs are visible.
- **A weekly trend** per cat, and the **TwoBrain trace**: for every step, whether it ran **On-device**, in the **Cloud**, or by a **Fixed rule**.

### The safeguards (iOS and Android)

A model that guesses is worse than no answer, so the app puts plain rules around it. They live in [`ios/PurrSense/Data/`](ios/PurrSense/Data/) and, ported to Kotlin, in [`android/app/src/main/java/dev/twobrain/purrsense/data/`](android/app/src/main/java/dev/twobrain/purrsense/data/). They are ordinary code, not AI. One difference: on iOS, Apple Vision checks the face on the phone before anything is sent. Android has no such check, so there the model's own answer decides whether a photo can be scored and the photo is sent to the cloud either way.

- **Pain offset 0.** The app used to add a +2 "safety margin" to the model's score, because Gemini tends to score cat pain low (about 2.4/10 low in a 2025 study). That made healthy cats read as possible pain on 7–67% of our own test photos, so the margin is now 0. The Remote Config key `gemini_pain_offset` still exists (default 0) if we need to change it. See *Known limitations*.
- **Two photos for "possible pain"** ([`PhotoCheck`](ios/PurrSense/Data/PhotoCheck.swift)). One photo can mislead: the same photo has scored 2 and 4 on two runs. A first photo at 4 or more is not called pain. The app asks for a second, different photo (it spots the same photo picked twice). Both must reach 4 for **Possible pain**. If they disagree, the result is **Not confirmed**. If the owner skips the second photo, the first is kept as **Not confirmed**.
- **Unscorable photos get no score** ([`Scorability`](ios/PurrSense/Data/Scorability.swift)). The FGS only works on an awake cat facing the camera. The app says why instead of making up a number: face not visible, face turned or tilted, looks asleep, grooming or eating, face partly covered, or too blurred. Apple Vision checks the face on the phone first, so a photo with no usable face is never uploaded. The model's own answers (asleep, covered, blurred) are checked in code afterwards.
- **A cat's usual face** ([`UsualFace`](ios/PurrSense/Data/UsualFace.swift)). Some cats always look sleepy or keep their ears a little apart. The owner can set a cat's usual face on its page, and the score counts only what goes beyond it ("Face 5 − 2 usual face = 3"). It is stored on the phone.
- **Questions for the owner** ([`OwnerCheck`](ios/PurrSense/Data/OwnerCheck.swift)). When a cat looks unwell, the app asks a few yes/no questions (breathing, collapse, peeing, eating, eyes, nose, vomiting, hiding). Fixed rules turn the answers into one of four outcomes: **Go to a vet now**, **Call your vet today**, **Keep watching**, or **Older photo**. The same answers always give the same advice. A vet has not reviewed these questions.
- **A check on the care note** ([`NoteCheck`](ios/PurrSense/Data/NoteCheck.swift)). The small on-device model has written letters, invented illnesses, and once took a cat called Latte for a coffee. A note is shown only if it passes the checks. Otherwise the app writes one from the facts. What to do next ("call your vet if it stays") is always added by code, never by the model.

### Sample mode (iOS and Android)

Both apps can run on made-up cats and scripted results, with no network and no AI. A *Sample data* label shows on every screen that uses them. It lets anyone see the whole flow, including the second-photo step, the owner questions and the TwoBrain trace. It plays four scripted scans in order (Oyen, Kopi, Mochi, an unknown cat) and saves nothing. The photos are free-to-reuse photos of other cats (see [Credits](#credits-and-pre-existing-work)). Sample mode cannot show unscorable photos or real model output.

- **iOS:** starts when the app is built without `GoogleService-Info.plist`, or launched with `-sample`.
- **Android:** starts when the app is built without `google-services.json`, or when you tap **Try sample data** (in Settings, or on the "Not connected" card). **Use my own cats** in Settings leaves it.

## Why hybrid? (the "TwoBrain" design)

Each step runs where it makes the most sense, and the app shows which brain ran it.

| Step | Android (Gemini Nano) | iOS (Apple Foundation Models) | Why |
|---|---|---|---|
| Cat check + face check | — (the model's answer decides) | **On-device** (Apple Vision) | Photos without a usable face never leave the phone; only the cat crop is uploaded |
| See: mood + grimace (image) | **Hybrid**: on-device Nano, cloud fallback | **Cloud** (Apple's on-device model is text-only) | On Nano phones the daily check is private, instant, free and works offline |
| Who: identify the cat | **On-device** (MediaPipe embedding) | **On-device** (Apple Vision embedding) | Image embeddings identify cats better than text descriptions (85–89% vs about 54% in the research) |
| Care note, trend (text) | **Hybrid**, on-device first | **Hybrid**, on-device first | Private and free; checked by code before it is shown |
| Usual face, two-photo rule, owner questions, care-note check, escalate? | **Fixed rule** | **Fixed rule** | Explainable; the same input always gives the same output |
| Deep Check (image) | **Cloud** (larger Gemini) | **Cloud** | Only the rare worrying cases use the stronger, paid model |

Cat photos are **never stored in the cloud**. On both apps they stay on the phone; Firestore keeps only structured results (scores, mood, signs, note) and each cat's embedding vector.

## Firebase products used

- **Firebase AI Logic**: hybrid inference (`PREFER_ON_DEVICE` on Android, `HybridModel(primary: SystemLanguageModel, secondary: Gemini)` on iOS), plus cloud Gemini models
- **App Check**: required by AI Logic, and **enforced** in our project (see [App Check](#app-check-and-debug-tokens))
- **Authentication**: anonymous sign-in, no account friction
- **Cloud Firestore**: cats and readings per user, offline cache, security rules
- **Remote Config**: cloud model names, the alert threshold, the pain offset and the cat-match threshold, changeable without a release

All Firebase AI Logic calls are in one file per platform:
- Android: [`android/app/src/main/java/dev/twobrain/purrsense/ai/CatBrain.kt`](android/app/src/main/java/dev/twobrain/purrsense/ai/CatBrain.kt)
- iOS: [`ios/PurrSense/AI/CatBrain.swift`](ios/PurrSense/AI/CatBrain.swift)

## Repo layout

```
android/            Kotlin + Jetpack Compose app
ios/                SwiftUI app (XcodeGen project.yml)
web/                Vite + React web app (in progress, branch web/app)
firebase/           Firestore rules (+ rules-test/), Remote Config template
firebase.json       Firebase CLI config (deploy rules + remote config)
docs/TESTING.md     How judges can try the app
docs/DEVPOST_STORY.md  Devpost "About the project" draft
docs/PROPOSAL.md    Original proposal (early plan; the app has moved on)
docs/RESEARCH_HANDOFF.md  Research on better models
docs/file-map.html  Which files are frontend / backend and what each one does
```

There is no backend server: the backend is Firebase, configured by `firebase/` and `firebase.json`. Each app has a client logic layer (`ai/`, `data/`) and a UI layer (`ui/` on Android, `Views/` on iOS).

## Setup

### 1. Firebase project (the Firebase owner, once)

1. Create a Firebase project and open **AI Logic** → enable the **Gemini Developer API** (the apps use the Developer API backend, not Vertex AI).
2. Add an **Android app** (`dev.twobrain.purrsense`) and an **iOS app** (`dev.twobrain.purrsense`).
3. Enable **Authentication → Sign-in method → Anonymous**.
4. Create a **Firestore** database (Native mode, **Standard** edition, a region near your users; it can't be changed later). Start in *production mode*: the next step deploys the real rules.
5. Deploy the Firestore rules and the Remote Config template from `firebase/`. The project ID (`purrsense-19ddf`) is already set in `.firebaserc`:
   ```bash
   npm i -g firebase-tools && firebase login
   firebase deploy --only firestore:rules,remoteconfig
   ```
6. Optional: test the Firestore rules locally (needs Java 21+). It starts the emulator and checks that users can only reach their own data:
   ```bash
   cd firebase/rules-test && npm install && npm test
   ```
7. Add teammates under **Project settings → Users and permissions**, and share `google-services.json` (Android) and `GoogleService-Info.plist` (iOS) with them. These files are not in the repo.

### 2. App Check and debug tokens

Firebase AI Logic's App Check is **enforced** for our project and has no off switch. A request without a valid App Check token is rejected, so **every device and every fresh install needs its own debug token registered** before its AI calls work. Without one, scans fail with an error.

To register a token:

1. Run the app once with `google-services.json` / `GoogleService-Info.plist` in place.
2. Android (debug builds): in Logcat, look for `Firebase App Check debug token: <token>` (a failed request also logs `Failed to exchange debug token (<token>)`). iOS: look in the Xcode console for the line with "App Check debug token".
3. Open **Firebase console → App Check → Apps →** your app **→ Manage debug tokens** and add it.

Treat tokens like passwords: don't paste them in issues, chat or the repo. A debug token only works as long as it stays in the allow list, so remove ones you no longer need.

Judges do not have a registered token. How they get AI access is in [`docs/TESTING.md`](docs/TESTING.md).

### 3. iOS

Needs Xcode 26 and iOS 26 (Apple Foundation Models require it).

1. `brew install xcodegen && cd ios && xcodegen` (generates `PurrSense.xcodeproj`).
2. Open the project and run on a simulator or an iPhone. **With no config file it starts in sample mode.**
3. For real scans, add `GoogleService-Info.plist` to `ios/PurrSense/`, re-run `xcodegen`, run the app and register its debug token (see above).
4. On-device notes and trends need an iPhone with **Apple Intelligence** enabled. Other devices use the cloud for those steps.

### 4. Android

Needs **Java 21** to build. Android Studio's bundled Java 25 breaks Gradle 8.14 (the version in the wrapper). Point Gradle at a JDK 21, for example with Homebrew on a Mac:

```bash
brew install openjdk@21
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
cd android && ./gradlew assembleDebug
```

In Android Studio, set **Settings → Build Tools → Gradle → Gradle JDK** to 21.

1. Put `google-services.json` in `android/app/`. **Without it the app builds and starts in sample mode.**
2. Open `android/` in Android Studio and run on a device or emulator. For on-device inference use a Gemini Nano–capable phone (e.g. Pixel 9/10, Galaxy S25+; see the [ML Kit device list](https://developers.google.com/ml-kit/genai#prompt-device)). Any other device uses the cloud automatically.
3. **App Check depends on the build type.** Debug builds use the debug provider, so register the debug token (see above). Release builds use **Play Integrity**: the release signing key's SHA-256 must be added to the Android app in the Firebase console, and Play Integrity set up for apps installed outside Google Play.
4. Release builds are signed with a local keystore read from `PURRSENSE_KEYSTORE`, `PURRSENSE_KEYSTORE_PASSWORD`, `PURRSENSE_KEY_ALIAS` and `PURRSENSE_KEY_PASSWORD` (Gradle properties or environment variables). Keystores are never committed. Without them, `assembleRelease` builds an unsigned APK.
5. If Settings says Gemini Nano can be downloaded, tap **Download Gemini Nano** to fetch it.

### 5. Web

In progress on the `web/app` branch. Setup steps will go here when it lands.

## Known limitations

PurrSense is a screening aid, not a diagnosis. In this build:

- **Gemini still scores pain from the photo.** The score comes from a general-purpose model, not one trained on cat faces. A 2025 study found Gemini scored cat pain about 2.4 points low out of 10. We removed the +2 correction because it made healthy cats read as possible pain, so with offset 0 a cat in mild pain can be scored too low. The two-photo rule cuts false alarms; it does not fix misses. Even at offset 0, a healthy test cat still ended 19% of two-photo scans as possible pain (9% with her usual face set), so false alarms are reduced, not solved.
- **Nothing has been checked against vets.** No pain score or mood from this app has been compared with scores from vets on owner-taken photos. Published accuracy for automated grimace scoring is 66–78% on cats the model hasn't seen before.
- **The safeguards were tuned on very few photos.** The face check's limits come from 16 photos of one kitten, and the "healthy cats over-alert" numbers come from a handful of cats. The owner questions follow general veterinary advice but a vet has not reviewed them.
- **Cat recognition uses general-purpose image models.** They weren't trained to tell individual cats apart. Look-alike cats may be confused, and the 0.6 match threshold (`cat_id_min_similarity`) is a placeholder that hasn't been tuned.
- **Mood is a rough reading** (positive, neutral, negative only).
- **Android has no on-phone face check.** iOS stops photos with no usable face on the phone, before anything is uploaded. Android has no such check and sends the (resized) photo to the cloud whenever Gemini Nano isn't used.
- **The Deep Check can run out of quota.** It uses `gemini-3.8-flash` (Remote Config `cloud_deep_model`), whose free tier the Android tester reported as 20 requests a day. It ran out during testing, and the app then shows "Deep Check was not available" with the first reading intact, as designed. A busy day of judging could do the same.
- **iOS on-device AI is text-only.** Apple's on-device model can't read images, so the face reading always goes to the cloud (the cat crop only). On-device notes need an Apple Intelligence iPhone.
- **Usual face and owner answers stay on one phone.** They are not synced and are lost if the app is deleted.
- **Android was tried on an emulator only.** On a Medium Phone emulator (API 37, no Gemini Nano) the face reading and care notes ran in the cloud and cat recognition (the MediaPipe embedding) ran on the device. It has not been run on a real phone or on a Gemini Nano phone, so the on-device AI path and the release build with Play Integrity are untested.
- **The web app is not finished** and is not on `main`.
- **iOS is compiled in CI and tried in the simulator.** The [iOS build workflow](.github/workflows/ios-build.yml) builds for the simulator with signing turned off. We have not confirmed an end-to-end run on a physical iPhone.
- **AI needs an App Check token.** See above. Without one, only sample mode works.
- **The hybrid SDKs are experimental.** The code follows the Firebase docs as of Nov 2026. On-device output is capped at about 256 tokens and the input at about 4k, so prompts are compact.
- **First launch needs a connection** (anonymous sign-in and Remote Config). After that Firestore's offline cache lets on-device steps and history work offline.

The plan to replace Gemini as the scorer with on-device models is in [`docs/RESEARCH_HANDOFF.md`](docs/RESEARCH_HANDOFF.md).

## Credits and pre-existing work

- **Bundled model:** `android/app/src/main/assets/mobilenet_v3_small.tflite` is a MobileNet-V3 Small image embedder used through Google's **MediaPipe** Image Embedder (Apache-2.0). It was not trained by us. It is a general-purpose model, used for cat recognition on Android.
- **Libraries and services:** Firebase SDKs, MediaPipe Tasks (Android), Apple Vision and Foundation Models (iOS), and Google Gemini through Firebase AI Logic.
- **Feline Grimace Scale:** Evangelista et al., *Scientific Reports*, 2019. The Learn tab's face is our own drawing.
- **Sample photos:** four free-to-reuse photos from Wikimedia Commons (CC0 or public domain), used only in sample mode. Sources and authors are in [`ios/PurrSense/SamplePhotos/CREDITS.md`](ios/PurrSense/SamplePhotos/CREDITS.md). The cats named in sample mode and their readings are made up.

## License

[Apache 2.0](LICENSE)
