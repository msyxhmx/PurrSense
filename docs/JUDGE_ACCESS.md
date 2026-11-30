# Judge access plan: AI features with App Check enforced

Written 30 Nov 2026 for Team TwoBrain. Submission deadline is 30 Nov, 2:00 PM PT; judging is 10–16 Dec.
Checklist issue: msyxhmx/PurrSense#9.

**The problem.** Firebase AI Logic on project `purrsense-19ddf` has App Check enforced. A judge's phone or browser has no registered debug token, so every AI call fails. Where we can, the fix is a real attestation provider, so a judge's genuine device or browser passes on its own, with nothing secret handed over. The contest rules limit what can be done and when (section 0).

This file lists steps for the project owner. It changes nothing by itself. Nothing in the Firebase, Google Play, Apple or Google Cloud consoles was changed while writing it (consoles were only read).

---

## 0. What the contest rules require

From the official rules at https://firebasehybridaihackathon.devpost.com/rules (read by a teammate in a browser on 30 Nov; the page blocks plain fetches, so re-read it if anything below matters to a decision):

- **Section 6, What to Create:** "Firebase AI Logic requires App Check; debug tokens are accepted in submissions." So using the debug provider in the submitted code is allowed. It does not mean publishing a token (section 3).
- **Section 6, Testing:** judges get access through "a link to a website, functioning demo, or a test build". Judges "are not required to test the Project and may choose to judge based solely on the text description, images, and video". No production API keys or live Google Cloud project secrets may appear in the repo, the form or the testing instructions.
- **Strongly encouraged, not required:** a URL to the project for testing. "A hosted project is highly encouraged."
- **Section 7, after the Submission Period ends (30 Nov, 2:00 PM PT):** "you may not make any changes or alterations to your Submission", and "Commits pushed to the code repository after the Submission Period ends will not be evaluated."

**What this means for the plan.** Everything the judges see must be final by **30 Nov, 2:00 PM PT**: the repo, the form, the testing instructions and every link in them. Nothing that depends on work after the deadline counts. That removes the TestFlight and App Attest plan for iOS (section 4.2) and leaves the web and Android routes as optional extras, worth doing only if they are live before the deadline. The video and the text carry the submission either way.

---

## 1. The plan in one page

| Platform | What judges get | Cost | Owner's time | Counts only if done before the deadline |
|---|---|---|---|---|
| **Web** | A hosted site with reCAPTCHA Enterprise (not v3). The rules call a hosted project "highly encouraged". | $0 | 30–60 min | Yes. Deploy to Firebase Hosting and finish App Check registration before 2:00 PM PT. |
| **Android** | A sideloaded release APK with Play Integrity set to "outside Google Play / device integrity" | $0 | about 1–2 h, including a test on a real phone | Yes. Only worth shipping if it passes the real-phone test (see 4.3). |
| **iOS** | The demo video (design and flow in sample mode), sample mode, and the code (debug provider) for judges who build from source. Paid Apple account: **open decision, deferred by Ilham**. | $0 | none beyond the sample-mode toggle | The toggle must be committed before the deadline. |

**Overall recommendation.**

1. **Before 2:00 PM PT today:** do Web and Android (both free), each only if it is live and tested before the deadline. The demo video carries the submission, since judges may judge from the text, images and video alone. The iOS part of the video shows the design and flow in sample mode, not real AI runs.
2. **iOS:** judge it through the video (design and flow in sample mode), sample mode, and a debug-provider build from source. The paid Apple account and App Attest are an **open decision, deferred by Ilham** (section 4.2). A TestFlight link after the deadline would be a change to the submission, which section 7 of the rules forbids. App Attest is an optional note for the future (section 4.2).
3. **Don't give any judge a debug token** (section 3).
4. **Freeze everything at 2:00 PM PT:** repo commits, form text, testing instructions, links. Put the final APK link (for example a GitHub Release) and the hosted URL in the testing instructions now.

**A finding that could change the plan.** Firebase's AI Logic page says unenforcing is possible until 21 Jan 2027 (section 5.1). The console for this project shows no such control. If a judge-ready AI experience on all three platforms matters more than protection until 21 Jan, that is the single biggest lever. It is the owner's call. Google calls it "strongly NOT recommended".

---

## 2. What the console showed today (read-only)

Checked 30 Nov in the owner's Firebase console, project `purrsense-19ddf`, Spark plan:

- **App Check > APIs tab.** Firebase AI Logic is "Basic – Enforced", "Replay – Off". Last 7 days: 316 of 318 requests verified (99%). So the debug tokens already registered work. Cloud Firestore and Authentication are in monitoring only.
- **The AI Logic row's menu offers only "Show details".** There is no "Set up" or "Unenforce" control. Firestore and Authentication show a normal enforcement status.
- **App Check > Apps tab:**
  - Android `dev.twobrain.purrsense`: **Play Integrity, Registered.** This differs from the earlier note that no provider was registered. Someone registered it since. Whether it is set up for sideloaded installs is unknown (4.3 explains how to check).
  - iOS `PurrSense IOS`: not registered.
  - Web `PurrSense`: not registered.
- **Hosting** shows "Get started". Nothing is deployed yet. The default domains are expected to be `purrsense-19ddf.web.app` and `purrsense-19ddf.firebaseapp.com`. Confirm after the first deploy.
- The code at commit 553b03b installs the **debug** provider on both iOS (`PurrSenseApp.swift`) and Android (`PurrSenseApp.kt`). A judge install built that way fails, because each install makes its own debug token and nobody has registered it.

---

## 3. Why we never hand a judge a debug token

- A debug token **skips attestation entirely**. It never expires and cannot be limited to one device or one feature. Anyone who holds it can call Gemini through our project from a script, anywhere.
- Devpost testing instructions, videos and repos are read by many people, and often become public. We could not take the token back without deleting it, which would also break the judge it was given to.
- Firebase's own docs say to keep debug tokens out of public repos and production builds, and to delete a leaked one at once ([Android debug provider](https://firebase.google.com/docs/app-check/android/debug-provider), [web debug provider](https://firebase.google.com/docs/app-check/web/debug-provider)).
- Debug tokens are made per install, not per project. To "give one to a judge" we would have to bake a fixed token into the build, which the project rules forbid.
- The contest rules say "debug tokens are accepted in submissions". Read that as: the debug provider may stay in the submitted code. A judge who builds the app from source with their own Firebase project can register their own debug token there; without a Firebase config file the iOS app falls back to sample mode. It does not permit putting our token, or any key or project secret, in the repo, the form or the testing instructions (section 0).

**Safe alternative:** real attestation (Play Integrity, App Attest, reCAPTCHA Enterprise), as below. The judge's own genuine device or browser proves itself and nothing secret leaves the project.

---

## 4. Per-platform plans

### 4.1 Web: reCAPTCHA Enterprise

**Options considered**

| Option | Verdict |
|---|---|
| reCAPTCHA v3 | Still documented, but Firebase says "use reCAPTCHA Enterprise for new integrations". No deprecation date is given. Skip. |
| **reCAPTCHA Enterprise** | **Recommended.** Works on Spark. The Essentials tier is free for projects without billing, up to 10,000 assessments per calendar month per organization. Beyond that the API returns 429 until next month. On Spark only four score levels are available (0.1, 0.3, 0.7, 0.9). That does not matter for us. |
| Debug provider | Only for local development. Never for judges (section 3). |

Cost: **$0.** Judge traffic is tiny against 10,000 per month. One assessment is used per token refresh, and the default token lifetime is 1 hour.

**Console steps (owner, about 30–60 min)**

1. **Firebase console > Hosting > Get started.** Deploy the web build (the `web/` session's job). Note the live domain(s).
2. **Google Cloud console**, project picker set to `purrsense-19ddf`, then open `https://console.cloud.google.com/security/recaptcha` (the docs call this page "Fraud Defense"). If prompted, **Enable** the reCAPTCHA Enterprise API.
   - If Google asks you to add a billing account, **stop**. Staying on Spark is the whole point. Tell the team and we fall back to reCAPTCHA v3 (`https://www.google.com/recaptcha/admin/create`, free, no billing, discouraged for new work).
3. **Create key.** Display name "PurrSense web". Platform: **Website**. Add the domains: `purrsense-19ddf.web.app` and `purrsense-19ddf.firebaseapp.com` (plus any custom domain). Leave "Use checkbox challenge" **unticked**. Click **Create key**, then copy the key ID. It is a public site key, so it is safe in the web build.
   - **Do not add `localhost`** to this key. Firebase says never to, for any key that goes to production.
4. **Firebase console > Security > App Check > Apps tab.** On the row **PurrSense (Web app)** click **Register**, choose **reCAPTCHA Enterprise**, paste the key ID, keep the default token lifetime (1 hour), **Save**.
5. Open the live site in a normal browser window (not logged in as the owner, not on localhost). Run one scan. Then check **App Check > APIs** and look for "Verified requests" rising for AI Logic.

**App change (described only; the web session owns the code).** Before the AI client is created, initialise App Check with the reCAPTCHA Enterprise provider and the key from a build-time environment variable. Turn on automatic token refresh. In local development only, use the debug provider with the debug token kept in an untracked local env file, never in the repo or the deployed build. Judges must use the hosted URL, because `localhost` will fail.

**Timing.** Counts only if it is deployed, registered and tested before 2:00 PM PT today. A site that goes live after the deadline is a change to the submission (rules section 7). If it can't be live in time, skip it and leave it out of the testing instructions, rather than list a link that isn't working. The web code that registers App Check must also be committed before the deadline.

---

### 4.2 iOS: video, sample mode and a source build (Apple account: open decision)

**Open decision, deferred by Ilham: whether to pay for an Apple Developer account and use App Attest.** It is not a "no". The facts for deciding later: App Attest through a TestFlight public link ($99 per year) cannot be part of this submission under the contest rules. It needs paid enrollment (Apple gives no timing, forum reports run from about 2 days to 2+ weeks), then Beta App Review, then a build that uses App Attest. All of that would land after the 2:00 PM PT deadline. Per rules section 7, the testing instructions cannot be edited after the deadline and commits pushed after it "will not be evaluated". The final submission can't depend on any of it.

**What judges get on iOS**

- The **demo video**. Its iOS part shows the design and flow in sample mode (a mockup), not real AI runs. The rules say judges may judge from the text, images and video alone.
- **Sample mode:** the app runs on built-in sample data and says "Sample data" on screen. It starts when `GoogleService-Info.plist` is missing (what a judge gets after cloning the repo, because the file is not committed) or with the `-sample` launch argument.
- **Source build with the debug provider:** the debug provider stays in the submitted code, which the rules allow ("debug tokens are accepted in submissions"). A judge who builds from source with their own Firebase project can register their own debug token. They never get ours (section 3).

**Options considered**

| Option | Verdict |
|---|---|
| **Video + sample mode + source build** | **Recommended.** $0, final before the deadline. |
| App Attest + TestFlight public link | Works technically, but only after the deadline, so it can't be part of the submission. Optional note below. |
| DeviceCheck provider | Also needs the paid account plus a private key you must create and upload. App Attest is the newer one. No reason to pick it. |
| Free Apple account | Cannot distribute builds. Apple's comparison page lists App Store Connect and TestFlight as membership features, and free-account installs are limited to your own devices and expire after 7 days. |
| Simulator with real attestation | **App Attest does not work in the Simulator.** Firebase's own sample code switches to the debug provider on simulators. Apple developer-forum answers agree: `isSupported` is false there. Apple's own `isSupported` documentation page did not load when I tried, so this rests on those two sources. |

**App change (described only; the iOS session owns the code), and it must be committed before 2:00 PM PT.**
- Add an in-app way to enter sample mode. Today it is only available by removing the config file or passing a launch argument. A judge running a prebuilt app or a simulator can't do either. A visible toggle or a "Try sample mode" button on first launch fixes that.
- Keep the debug provider as it is. Don't add App Attest to the submitted code unless it is finished and tested before the deadline. Untested code in the submission is worse than none.

**If the account decision is a yes (deferred; only matters after the contest, and not part of the submission).** For real iOS distribution: enroll at `https://developer.apple.com/programs/enroll/` ($99 per year, individual, legal name, two-factor on). In Xcode add the App Attest capability with the `production` entitlement and use the App Attest provider factory on real devices (the debug provider stays for the Simulator). In **Firebase console > Security > App Check > Apps tab** register **PurrSense IOS** with **App Attest**. Then upload through **App Store Connect > TestFlight > External Testing**, submit for Beta App Review, and enable a public link. TestFlight builds expire after 90 days, and testers need an iPhone with the TestFlight app. Cost recap: $99 per year, enrollment time uncertain (days to weeks), then Beta App Review. Do not do any of this expecting it to be judged.

**Timing.** Only the sample-mode toggle is needed, and only before the deadline.

---

### 4.3 Android: Play Integrity, sideloaded release APK

**What the docs say.** Firebase's Play Integrity provider "supports Android apps that are published on Google Play, outside Google Play, or both." The default setting, though, requires the `PLAY_RECOGNIZED` app label, which a sideloaded app can never get. For an app distributed only outside Google Play, Firebase's table says: PLAY_RECOGNIZED **not required**, LICENSED **not required**, minimum integrity **Device integrity** ([source](https://firebase.google.com/docs/app-check/android/play-integrity-provider)). Do not use the "Basic" level here. Firebase warns that Android 13+ users who did not install from Google Play can be denied on it.

**Options considered**

| Option | Verdict |
|---|---|
| **Sideloaded release APK + Play Integrity "outside Google Play / Device integrity"** | **Recommended.** $0, no Google review, same-day. |
| Google Play internal testing | $25 one-time fee plus identity checks (government ID; device verification with a real phone). Google does not state how long identity checks take. Internal testing allows up to 100 testers, added **by Google-account email**, and builds reach them within minutes. We do not know judges' emails in advance, so it fits poorly. |
| Closed testing, open testing, production | A personal account created after 13 Nov 2023 must run a closed test with at least 12 testers opted in for 14 continuous days before it can apply for production. That is at least 14 days plus Google's review of up to a week. Not feasible before judging and not needed. |
| Firebase App Distribution | Only delivers the build to testers by email invite. It does **not** supply attestation, so it does not solve App Check. |

**Not yet confirmed.** I found no Google source that says a sideload-only app works end-to-end with App Check, apart from Firebase's table above. A real-phone test is the proof (step 6). Judges on emulators will probably fail, since the required "device integrity" level is meant for genuine, certified devices. Say so in the testing instructions.

**Console steps (owner, about 1–2 h)**

1. **Pick one signing key for the judge APK.** The SHA-256 fingerprint of the signing certificate is what App Check checks. Debug keystores differ per machine, so the APK for judges must be built **once, release-signed, with one keystore**. Keep that keystore private (back it up, never commit it).
2. **Firebase console > Project settings (gear) > General > Your apps > Android `dev.twobrain.purrsense` > SHA certificate fingerprints > Add fingerprint.** Add the SHA-256 of that keystore.
3. **Firebase console > Security > App Check > Apps tab**, row `dev.twobrain.purrsense` (already "Play Integrity – Registered"). Open the row's menu and open its Play Integrity settings. Make sure the registered fingerprint matches the keystore in step 1, and set the advanced settings to: app recognition (`PLAY_RECOGNIZED`) **not required**, licensing (`LICENSED`) **not required**, minimum device integrity **Device integrity**. Save. (Labels in the console may be worded slightly differently from Firebase's page. I did not open this dialog, to avoid changing anything.)
4. **Google Cloud console > APIs & Services > Library > "Play Integrity API"**, project `purrsense-19ddf`. Check that it is **Enabled** (enable it if not). Per Google's setup page, an app that is only distributed outside Google Play cannot link a Cloud project in Play Console, so this is the route. The default quota for that case is 10,000 requests per day, far more than we need.
5. Build the release APK (the Android session owns the code change below), install it on a **real phone with Google Play services** that has **no** debug token registered, open the app, run a scan. In **App Check > APIs**, confirm verified requests rose for AI Logic.
6. **If it fails:** the fallback is the sample mode plus the demo video. Spending $25 and a verification wait on the Play Console would only help if judges' emails were known, so it is not recommended.
7. Upload the APK to a **GitHub Release** (or Drive) and put that link in the testing instructions. Do this before the deadline, and build the APK from the code that is committed at the deadline. A release or a commit after 2:00 PM PT will not count.

**App change (described only; the Android session owns the code).** Add the Play Integrity App Check dependency and, for release builds, install the Play Integrity provider factory instead of the debug one. Keep the debug provider only for debug builds, controlled by the build type. No tokens or keys in the repo.

**Timing.** Counts only if it is done and tested before 2:00 PM PT today, including the real-phone test. If the test fails or runs out of time, don't list the APK as a way to use the AI. Judges then use the video and sample mode. The $25 Play Console fee, ID checks, and the 12-testers rule do not apply to this plan.

---

## 5. Everything else Firebase offers

### 5.1 Can AI Logic's App Check enforcement be turned off?

- Docs ([AI Logic App Check page](https://firebase.google.com/docs/ai-logic/app-check)): Firebase auto-enforced App Check for AI Logic in all projects on **2 Nov 2026**. Unenforcing is "strongly NOT recommended", and is "only possible until **21 Jan 2027**", after which Firebase re-enforces it and "it can't be unenforced". The documented path: **Security > App Check > APIs tab > Firebase AI Logic row > Set up > Baseline protection: Unenforced (monitoring only)**.
- **This project's console shows no such control** (section 2). The docs and the console disagree. I could not tell why. Ask Firebase support, or look at the AI Logic page itself (**AI services > AI Logic**), which I did not check.
- If a control is found: unenforcing before judging would let every judge use AI on every platform, with no setup. The costs: the AI endpoint becomes open to any caller, and on Spark the free quota is the only cap. A scripted caller could use up the quota and break the demo during judging. The default per-user limit is 100 requests per minute.
- It is a time-limited escape hatch, not a plan. If used, switch enforcement back on after judging. Firebase re-enforces it automatically on 21 Jan 2027 anyway.
- The contest rules freeze the submission (repo, form, testing instructions). They say nothing I know of about Firebase console settings, so I can't say whether changing one during judging is allowed. They also say "debug tokens are accepted in submissions", so judges are expected to see enforced App Check. Ask the organisers before relying on this.

### 5.2 Limited-use tokens and replay protection

`useLimitedUseAppCheckTokens` makes each request use a one-time token (5-minute lifetime) and needs a real attestation provider underneath. It **does not remove** the need for Play Integrity, App Attest or reCAPTCHA. It is an extra layer, and it adds latency. **Keep Replay off** (it is off now).

### 5.3 Custom provider

A custom provider needs our own server to mint App Check tokens. That server would hand out tokens to anyone who asks, unless it is gated by a secret judge passcode. A passcode is a revocable shared secret, still a weak version of what section 3 rules out. It also needs a service-account key kept on a server and a worker or function to run it. Not recommended: more work, and weaker.

### 5.4 Sample mode as the fallback

- **iOS:** exists today and is the main route for judges on iOS (section 4.2). The app runs on built-in sample data and says "Sample data" on screen. It starts automatically when `GoogleService-Info.plist` is missing, or with the `-sample` launch argument. It lets judges see the UI, the scan flow with canned results, and the cat profiles.
- **Android and web:** I found no sample mode in the code at commit 553b03b (Android). Check with the Android session.
- **Does it give judges a meaningful experience?** Yes for design, flow and polish. **No** for what this hackathon is about: the Firebase AI Logic hybrid path (on-device when a local model exists, cloud otherwise) is exactly what sample mode bypasses. So pair it with the demo video. Where the web and Android routes (4.1, 4.3) can't be live before the deadline, sample mode plus the video is the whole judge experience, and the rules allow that.

---

## 6. Timeline

Everything is frozen at **30 Nov, 2:00 PM PT**. Anything after that is not part of the submission (section 0).

| When | What | Owner |
|---|---|---|
| **Now to 2:00 PM PT today** | **Web:** sections 4.1 steps 1–5, only if the web build can be deployed and tested in time. **Android:** 4.3 steps 1–7, including the real-phone test. **iOS:** the sample-mode toggle (4.2) committed. Demo video uploaded (iOS part in sample mode). Testing instructions finalised with only the links that work. | Owner, with the web, Android and iOS sessions for the code |
| **2:00 PM PT, 30 Nov** | Freeze. No commits, no edits to the form or instructions, no new releases. | Everyone |
| 10–16 Dec (judging) | Keep Hosting up and the APK link live. Don't change App Check settings during judging. | Owner |
| After judging | Open decision, deferred by Ilham: Apple enrollment and App Attest for real iOS distribution (4.2). If AI Logic was ever unenforced, switch enforcement back on. Firebase re-enforces it by itself on 21 Jan 2027. | Owner |

---

## 7. What to write in the testing instructions

For `docs/TESTING.md` to reuse. Replace the placeholders, and **delete any route that is not live and tested before the deadline.** No keys or secrets go in here.

> **Using the AI features.** PurrSense protects its Gemini calls with Firebase App Check, so the real AI features only work on genuine devices and on our hosted web page. You don't need to test the AI yourself: our demo video `<VIDEO LINK>` shows the app (the iOS part in sample mode). **Web:** open https://purrsense-19ddf.web.app in a normal browser (not localhost). Nothing to sign in to. **Android:** install the release APK from `<APK LINK>` on a physical phone with Google Play services (emulators are not supported by the integrity check). You may need to allow "install unknown apps" for your browser or file manager. **iOS:** the app runs in **Sample data** mode, which shows the full flow with canned results and says "Sample data" on screen. Use it from a simulator or a build from source. Real AI on iOS needs the debug App Check provider with your own Firebase project. We do not provide debug tokens, and no keys are needed.

If the web or Android route is not ready by the deadline, remove that sentence and keep the video plus sample mode.

---

## 8. What was confirmed and what wasn't

| Confirmed from official docs | Not confirmed |
|---|---|
| AI Logic auto-enforcement date, the 21 Jan 2027 cut-off, and the debug-provider rule | Why this project's console has no unenforce control |
| Play Integrity provider supports apps outside Google Play, with the setting table | That a sideloaded APK actually passes on a real phone (do the test); whether a Play Console app is needed |
| Play Console: $25 one-time fee, ID and device verification, 12 testers for 14 days for new personal accounts, internal testing up to 100 testers | How long Google's identity check takes; Malaysia eligibility (not stated on the pages read; check at sign-up) |
| Contest rules (section 0): read by a teammate on the Devpost rules page; I could not fetch that page myself (403) | Whether Firebase console settings may change during judging |
| App Attest needs the paid program, the production entitlement and iOS 14+ | Apple's own page on Simulator behaviour (the page didn't load; relied on Firebase sample code and developer-forum answers) |
| TestFlight: 10,000 external testers, public link, Beta App Review for the first build, 90-day build expiry | Enrollment and Beta App Review durations (Apple gives none; forum reports only) |
| reCAPTCHA Enterprise: free Essentials tier of 10,000 assessments per month, four score levels on Spark, domain list on the key | Whether `*.web.app` / `*.firebaseapp.com` need to be listed explicitly. The docs say to list each web app domain, so list them. |

**Things that may change** (none of the pages showed a "last updated" date): the 21 Jan 2027 unenforce cut-off, the reCAPTCHA free tier (it dropped from 1 million to 10,000 in April 2024), Play Console testing rules, the Apple fee, and the Beta App Review times. Re-check them if you read this after December 2026.

## Sources (all read 30 Nov 2026)

- Firebase AI Logic and App Check: https://firebase.google.com/docs/ai-logic/app-check
- AI Logic FAQ and troubleshooting: https://firebase.google.com/docs/ai-logic/faq-and-troubleshooting
- App Check, Play Integrity provider: https://firebase.google.com/docs/app-check/android/play-integrity-provider
- App Check, Android debug provider: https://firebase.google.com/docs/app-check/android/debug-provider
- Play Integrity API setup: https://developer.android.com/google/play/integrity/setup
- App Check, App Attest provider: https://firebase.google.com/docs/app-check/ios/app-attest-provider
- App Check, DeviceCheck provider: https://firebase.google.com/docs/app-check/ios/devicecheck-provider
- App Check, reCAPTCHA v3 provider: https://firebase.google.com/docs/app-check/web/recaptcha-provider
- App Check, reCAPTCHA Enterprise provider: https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider
- App Check, web debug and custom providers: https://firebase.google.com/docs/app-check/web/debug-provider, https://firebase.google.com/docs/app-check/web/custom-provider
- reCAPTCHA billing: https://docs.cloud.google.com/recaptcha/docs/billing-information
- Firebase pricing: https://firebase.google.com/pricing
- Google Play testing requirements for new personal accounts: https://support.google.com/googleplay/android-developer/answer/14151465
- Play Console sign-up, fee and verification: https://support.google.com/googleplay/android-developer/answer/6112435, https://support.google.com/googleplay/android-developer/answer/10788890, https://support.google.com/googleplay/android-developer/answer/14316361
- Play Console internal, closed and open tests: https://support.google.com/googleplay/android-developer/answer/9845334
- Apple Developer Program enrollment: https://developer.apple.com/programs/enroll/
- Apple membership comparison: https://developer.apple.com/support/compare-memberships/
- TestFlight, external testers: https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers
- TestFlight overview: https://developer.apple.com/help/app-store-connect/test-a-beta-version/overview-of-testflight
- App Attest and the Simulator (developer-forum answers, not Apple documentation): https://developer.apple.com/forums/thread/732459
- Apple enrollment waiting times (developer forums): https://developer.apple.com/forums/thread/844653
