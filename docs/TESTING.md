<!--
DRAFT testing instructions for judges. Delete this comment before submitting.
Placeholders are marked 🔶. Search for 🔶 and resolve each one:
  🔶 AI ACCESS  - fill from docs/JUDGE_ACCESS.md (judge-access plan)
  🔶 ANDROID    - depends on android/ios-parity landing, and on whether we give out an APK
  🔶 WEB        - depends on the web app landing
The iOS steps were checked against the code on main at 553b03b. Nobody has run this script on a device yet; run it once before submitting.
-->

# Testing PurrSense

PurrSense (Team TwoBrain, #BuildHybridAI) takes a cat photo and gives a mood, a Feline Grimace Scale pain score out of 10, visible health signs, a care note, and a **TwoBrain trace** that shows which steps ran on the device, in the cloud, or by a fixed rule. It is a screening aid, not a diagnosis.

## What works with no setup

**iOS sample mode** needs no Firebase config, no account and no network. If the app is built without `GoogleService-Info.plist` (which is not in the repo), it opens in sample mode: made-up cats and four scripted scan results, with a **Sample data** label on every screen that uses them. You can see the whole flow, including the second-photo step, the questions for the owner, the Deep Check and the TwoBrain trace.

What sample mode **cannot** show: real AI output on your own cat photo, and the "this photo can't be scored" messages. For those, see [AI access](#ai-access-real-scans).

The sample cats and readings are made up. The four photos are free-to-reuse photos of other cats (CC0 or public domain, from Wikimedia Commons); sources are in [`ios/PurrSense/SamplePhotos/CREDITS.md`](../ios/PurrSense/SamplePhotos/CREDITS.md). No cat pictured is known to be in pain.

## Install or open each platform

### iOS (recommended: complete app, no setup in sample mode)

You need a Mac with **Xcode 26** (the app needs iOS 26).

```bash
git clone https://github.com/msyxhmx/PurrSense.git
cd PurrSense/ios
brew install xcodegen     # skip if you already have it
xcodegen                  # creates PurrSense.xcodeproj
open PurrSense.xcodeproj
```

In Xcode choose an **iPhone simulator** (iOS 26) and press **Run**. It starts in sample mode.

To run it on a real iPhone, pick your device and set a signing team under *Signing & Capabilities*. Apple Intelligence (an iPhone 15 Pro or newer with Apple Intelligence turned on) lets the care note and trend run on the phone; without it those steps use the cloud.

### Android

🔶 ANDROID [Decide before submitting: either publish a debug APK for judges (and say where to get it), or keep these build steps. The Android app on `main` is the older design; the iOS design and rules are being ported on `android/ios-parity`. Say here which version judges get, and whether Android has a no-setup sample mode (iOS does; Android did not when this was written).]

Build steps: you need Android Studio and **JDK 21** (Android Studio's bundled Java 25 breaks Gradle 8.14). You also need `google-services.json` in `android/app/`, which is not in the repo, so a build from source needs the Firebase owner to share it. Details are in the [README](../README.md#4-android).

On-device AI needs a Gemini Nano phone (e.g. Pixel 9/10, Galaxy S25+). Any other phone uses the cloud.

### Web

🔶 WEB [A web app is in progress on the `web/app` branch. Add the live link, or the `npm` commands to run it, once it lands. If it is not ready, delete this section.]

## A 5-minute test script (iOS sample mode)

Sample scans play in a fixed order: Oyen, Kopi, Mochi, then a cat that isn't registered, then back to Oyen.

1. **Home.** You see three cats (Oyen, Kopi, Mochi) and a *Sample data* label. The tab bar has Home, Scan, History and Learn.
2. **Learn (30 s).** Open **Learn**. Pick *Ears* and move the 0 / 1 / 2 control: the drawn face changes. This is the Feline Grimace Scale.
3. **A calm cat (1 min).** Open **Scan** → **Try a sample scan**. You see a short loading screen, then **Oyen: 0/10, "No strong pain signs"**, a positive mood, a care note, the breakdown of five face parts, and the **TwoBrain trace**. In the trace, look for the badges: *Apple Vision* steps are on-device, "See" and "Deep Check" are cloud, and the rules are fixed rules.
4. **Pain needs two photos (1.5 min).** Scan again (**Scan** → **Try a sample scan**). This is **Kopi**, who scores 6/10.
   - You do **not** get a verdict yet. The app says *One more photo — This one scored 6/10*. One photo can mislead, so it asks for another.
   - Tap **Try a sample photo**. Then answer the few yes/no questions about how the cat is.
   - The result is **Possible pain** with **Two photos agree**, advice from your answers ("Go to a vet now", "Call your vet today" or "Keep watching"), and a **Deep Check** card. The trace now has a cloud *Deep Check* step and fixed-rule steps.
   - To see the other path, scan Kopi again and tap **I can't right now** instead. The result is **Not confirmed**, not "possible pain".
5. **Signs without high pain (30 s).** Scan again. **Mochi** scores low but has eye discharge. The app asks about the eye, then shows **Something to check** and runs the Deep Check because a sign is visible.
6. **An unknown cat (30 s).** Scan again. The cat doesn't match anyone, so the result says **Unknown cat** and offers **Add this cat**.
7. **A cat's usual face (1 min).** Open **Home** → **Kopi** → **Set usual face**. Set *Ears* to 2 and *Eyes* to 1, then **Save**. Scan until Kopi comes up again (the order repeats: Oyen, Kopi, …). This time the score is lower and no second photo is asked for, and the result's footnote reads *Face 6 − 3 usual face = 3*: only what goes beyond the cat's usual face counts.
8. **History and privacy (30 s).** Open **History** to see readings and the pain trend. On Home, tap the **person icon** (top left) to open **Settings**: it lists what runs on the iPhone and what goes to the cloud, and says cat photos stay on the phone.

What to look for: the score is added up in code; the app asks for a second photo before it says "pain"; the trace says where every step ran; and every result carries a "screening aid, not a diagnosis" note.

## AI access (real scans)

🔶 AI ACCESS [PLACEHOLDER: fill from `docs/JUDGE_ACCESS.md`.]

Why this section exists: Firebase AI Logic requires App Check and our project enforces it, with no way to turn it off. Real scans (your own photo, real model output) need an App Check debug token registered for the device. A judge's device does not have one, so without our help only sample mode works. Fill in below how a judge gets real AI access, for example:

- 🔶 what we provide (a pre-registered device or build, a recorded demo, or another route) and how a judge asks for it
- 🔶 the exact steps a judge follows, in order
- 🔶 what a judge sees if AI is not available (iOS shows "That photo could not be read. Check your connection and try again." and sample mode still works)

The video shows real scans on real devices, so the real flow can be judged even without access.

### Test script for real scans

When a device has AI access, add these to the script above:

1. **Home** → **Add a cat** with a clear, front-on photo of a cat to register it, then **Scan** → **Choose a photo** with a clear, front-on photo of a cat (both eyes in view). You should get a mood, a score, signs if any, a care note and the trace. "See" runs in the cloud and "Who" runs on the device.
2. Try a photo where the cat is **asleep**, **turned away** or **mostly hidden**. The app should say why it can't score it (for example "Looks asleep" or "Face not visible") instead of giving a number. Photos with no usable face are stopped on the phone and never uploaded.
3. Pick the **same photo twice** when asked for a second photo. The app says it is the same photo and asks for a new one.

## What stays private

Cat photos stay on the phone. Firestore keeps only structured results (scores, mood, signs, note) and each cat's embedding vector. The cat crop (not the whole photo) is sent to Gemini to read the face, and only when it is not a sample scan.
