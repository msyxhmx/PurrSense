<!--
DRAFT testing instructions for judges. Delete this comment before submitting.
Placeholders are marked 🔶. Search for 🔶 and resolve each one:
  Devpost rules: the submission can't be edited after 30 Nov 2:00 PM PT and later repo commits aren't evaluated, so every link must be final and working before then.
  🔶 APK        - only the release APK and its real-phone test are still open
  🔶 HOSTED     - the web app is on main but not deployed yet (planned at https://purrsense-19ddf.web.app)
  🔶 VIDEO      - what the final video shows
The steps were checked against the code on main at 245a85c. Nobody has run this script on a device yet; run it once before submitting.
-->

# Testing PurrSense

PurrSense (Team TwoBrain, #BuildHybridAI) takes a cat photo and gives a mood, a Feline Grimace Scale pain score out of 10, visible health signs, a care note, and a **TwoBrain trace** that shows which steps ran on the device, in the cloud, or by a fixed rule. It is a screening aid, not a diagnosis.

## What works with no setup

**Sample mode (iOS, Android and web)** needs no Firebase config and no account. If the app is built without `GoogleService-Info.plist` (iOS), `google-services.json` (Android) or `web/.env.local` (web), which are not in the repo, it opens in sample mode: made-up cats and scripted scan results, with a **Sample data** label on every screen that uses them. On the web, `?sample` at the end of the URL also opens it. You can see the whole flow, including the second-photo step, the questions for the owner, the Deep Check and the TwoBrain trace.

What sample mode **cannot** show: real AI output on your own cat photo. On iOS and Android it also cannot show the "this photo can't be scored" messages; the web sample mode has scripted "asleep" and "no cat" scans. For real output, see [AI access](#ai-access-real-scans).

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

**Sample mode** works on any Android device or emulator (Android 8.0 / API 26 or newer) with no setup. Build it from source without a `google-services.json` and it starts in sample mode. You need Android Studio and **JDK 21** (Android Studio's bundled Java 25 breaks Gradle 8.14); details are in the [README](../README.md#4-android). If a build has Firebase config, open **Settings** (the person icon on Home) and tap **Try sample data**, or use the same button on the "Not connected" card.

For the real AI on Android, see [AI access](#ai-access-real-scans) (a release APK, 🔶 APK [once its link exists; probably none]).

On-device AI needs a Gemini Nano phone (e.g. Pixel 9/10, Galaxy S25+); any other phone uses the cloud. We tried Android on an emulator only, not on a real phone.

### Web

**Hosted:** 🔶 HOSTED [not deployed yet; add the URL here, planned at https://purrsense-19ddf.web.app, or delete this line]. Add `?sample` to the URL for sample mode.

**From source** (sample mode, no setup; needs Node.js and npm):

```bash
git clone https://github.com/msyxhmx/PurrSense.git
cd PurrSense/web
npm install
npm run dev               # then open http://localhost:5173
```

It works in desktop Chrome and phone browsers. With no `web/.env.local` it starts in sample mode. **Settings** is the person icon at the top.

What runs where on the web: MediaPipe in the browser checks there is a cat, crops it and makes the photo embedding; Gemini in the cloud reads the face from the crop; the care note and trend use Gemini Nano in Chrome when the browser has it, and the cloud otherwise. App Check uses reCAPTCHA Enterprise on the hosted build, so a local build from source cannot make real AI calls without a debug token the team has registered.

## A 5-minute test script (sample mode, any platform)

Both apps play the same scans in a fixed order: Oyen, Kopi, Mochi, then a cat that isn't registered, then back to Oyen. The tabs are the same too. On Android, **Settings** is the person icon on Home, as on iOS.

On the **web**, the same steps work with two differences. **Scan** shows the sample photos and you pick one each time instead of getting the next in order: pick Oyen, Kopi, Mochi or "A cat you have not added". And the made-up numbers differ a little (for example, Kopi starts with a usual face already set), so in steps 4 and 7 follow what the screen says rather than the exact scores below. The web also has "Asleep (not scored)", "No cat in the photo" and "The AI is busy" samples.

1. **Home.** You see three cats (Oyen, Kopi, Mochi) and a *Sample data* label. The tab bar has Home, Scan, History and Learn.
2. **Learn (30 s).** Open **Learn**. Pick *Ears* and move the 0 / 1 / 2 control: the drawn face changes. This is the Feline Grimace Scale.
3. **A calm cat (1 min).** Open **Scan** → **Try a sample scan**. You see a short loading screen, then **Oyen: 0/10, "No strong pain signs"**, a positive mood, a care note, the breakdown of five face parts, and the **TwoBrain trace**. In the trace, look for the badges: the cat check and "Who" steps are on-device, "See" and "Deep Check" are cloud, and the rules are fixed rules.
4. **Pain needs two photos (1.5 min).** Scan again (**Scan** → **Try a sample scan**). This is **Kopi**, who scores 6/10.
   - You do **not** get a verdict yet. The app says *One more photo — This one scored 6/10*. One photo can mislead, so it asks for another.
   - Tap **Try a sample photo**. Then answer the few yes/no questions about how the cat is.
   - The result is **Possible pain** with **Two photos agree**, advice from your answers ("Go to a vet now", "Call your vet today" or "Keep watching"), and a **Deep Check** card. The trace now has a cloud *Deep Check* step and fixed-rule steps.
   - To see the other path, scan Kopi again and tap **I can't right now** instead. The result is **Not confirmed**, not "possible pain".
5. **Signs without high pain (30 s).** Scan again. **Mochi** scores low but has eye discharge. The app asks about the eye, then shows **Something to check** and runs the Deep Check because a sign is visible.
6. **An unknown cat (30 s).** Scan again. The cat doesn't match anyone, so the result says **Unknown cat** and offers **Add this cat**.
7. **A cat's usual face (1 min).** Open **Home** → **Kopi** → **Set usual face**. Set *Ears* to 2 and *Eyes* to 1, then **Save**. Scan until Kopi comes up again (the order repeats: Oyen, Kopi, …). This time the score is lower and no second photo is asked for, and the result's footnote reads *Face 6 − 3 usual face = 3*: only what goes beyond the cat's usual face counts.
8. **History and privacy (30 s).** Open **History** to see readings and the pain trend. Tap the **person icon** to open **Settings**: it lists what runs on your device and what goes to the cloud, and says cat photos stay on the device.

What to look for: the score is added up in code; the app asks for a second photo before it says "pain"; the trace says where every step ran; and every result carries a "screening aid, not a diagnosis" note.

## AI access (real scans)

Judges may judge from the text, images and video alone. **What we have checked with real AI: Android on an emulator, where the face reading ran in the cloud and cat recognition ran on the device. Nobody on the team has seen Gemini Nano run on any platform yet. iOS is shown in sample mode (canned results, not real AI).** 🔶 VIDEO [The video isn't made yet; reword this to say exactly what it shows.] To try the real AI yourself, there are two ways:

- **Web (hosted):** open 🔶 HOSTED `<HOSTED URL>` [planned at https://purrsense-19ddf.web.app; only once it is deployed and App Check is registered for it] in a normal browser (not localhost). Nothing to sign in to.
- **Android (release APK):** install the APK from 🔶 APK `<APK LINK>` [only once the real-phone test has passed; probably none, so delete this bullet if so] on a **physical phone with Google Play services**. Emulators are not supported by the integrity check. You may need to allow "install unknown apps" for your browser or file manager.
- **iOS:** run it from source in **sample mode** (steps above), which needs no setup and shows the whole flow and design with canned results. Sample mode is not real AI, and real iOS AI is not demonstrated in the video. It only runs on a device the team has registered with an App Check debug token. The iOS Simulator cannot run the real AI. We are not providing a TestFlight link.

PurrSense protects its Gemini calls with Firebase App Check, so the real AI features only work on genuine devices, our hosted page, or a device whose debug token the team has registered. **We don't publish debug tokens**, and no keys are needed. If the AI does not respond, the app shows "That photo could not be read. Check your connection and try again."

(Team: delete any bullet above that isn't true on the submission deadline. Source of the plan: [`docs/JUDGE_ACCESS.md`](JUDGE_ACCESS.md), adjusted for the Devpost rules.)

### Test script for real scans

When a device has AI access, add these to the script above:

1. **Home** → **Add a cat** with a clear, front-on photo of a cat to register it, then **Scan** → **Choose a photo** with a clear, front-on photo of a cat (both eyes in view). You should get a mood, a score, signs if any, a care note and the trace. "See" runs in the cloud (on a Gemini Nano Android phone it can run on the device) and "Who" runs on the device.
2. Try a photo where the cat is **asleep**, **turned away** or **mostly hidden**. The app should say why it can't score it (for example "Looks asleep" or "Face not visible") instead of giving a number. What is stopped before upload depends on the platform:
   - **iOS:** Apple Vision checks the face on the phone, so photos with no usable face are never uploaded.
   - **Web:** MediaPipe stops photos with no cat in the browser; for the rest, the cat crop is sent and the model's answer, checked by code, decides.
   - **Android:** nothing is stopped first; the resized photo is sent and the model's answer, checked by code, decides.
3. Pick the **same photo twice** when asked for a second photo. The app says it is the same photo and asks for a new one.

## What stays private

Cat photos stay on the device (on the web, in the browser). Firestore keeps only structured results (scores, mood, signs, note) and each cat's embedding vector. To read the face, iOS and web send Gemini the cat crop, not the whole photo; Android sends the whole photo, resized, unless Gemini Nano reads it on the phone. Nothing is sent for a sample scan.
