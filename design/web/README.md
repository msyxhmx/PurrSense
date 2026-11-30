# PurrSense web: design mockup

A FigCraft mockup of the PurrSense web app, in the design language of Aqil's new iOS app.
iOS is the reference; this folder only adapts it for desktop Chrome (1440 wide) and a phone browser (390 wide).

- `purrsense-web.figcraft`: the design file. Pages: **Foundations** (type and colour), **Components**, **Desktop 1440**, **Phone 390**.
- `exports/`: one PNG per frame (desktop at 1x, phone at 2x).
- `tokens.json` (DTCG) and `tokens.css`: the design tokens, also loaded into the file as the `PurrSense` variable collection.
- `assets/`: the sample photos and cutouts (PNG/JPG copies of `ios/PurrSense/SamplePhotos/`), the mascot, 48 icons as SVG, and the drawn cat faces.
- `tools/catface.py`: a line-for-line port of `CatFace.draw` to SVG, so the web shows the same drawn cat (`python3 tools/catface.py out.svg ears eyes muzzle whiskers head [coat]`).

All cats and readings are the iOS sample data (`Data/SampleData.swift`), and every screen says "Sample data".

## Screens

| Export | Screen | iOS source |
|---|---|---|
| `01-home-desktop` | Home: worry banner, drop-a-photo card, Chrome AI banner, your cats | `Views/HomeView.swift` (`Banner`, `CatCard`, `AddTile`, `BrainTile`) |
| `02-scan-in-progress` | Scan in progress: five steps, each with an On-device / Cloud badge | `Views/ScanView.swift` (`ScanSkeleton`), `AppModel.swift` (`ScanStep`) |
| `03-result-desktop` | Result: score, verdict, two-photo check, triage, facts, care note, Deep Check, TwoBrain trace, the face with usual-face subtraction | `Views/ResultView.swift` (`TraceCard`, `TraceRow`, `DeepCard`, `UnitRow`, `ScoreSum`), `AskOwnerView.swift` (`TriageCard`) |
| `04a-needs-second-photo` | One more photo | `AskOwnerView.swift` (`SecondPhotoView`) |
| `04b-not-scored` | Not scored (asleep, plus the other reasons: covered, blurred, turned, busy, face hidden) | `ScanView.swift` (`NotScoredView`), `Data/Scorability.swift` |
| `04c-no-cat-found` | No cat face found | `ScanView.swift` (`ScanFailed`), `AppModel.swift` |
| `04d-ai-busy` | The AI is busy | `ScanView.swift` (`ScanFailed`), `AppModel.swift` (busy errors) |
| `05-cat-page` | Kopi's page: last reading, pain trend chart, this week, readings, usual face | `Views/CatViews.swift` (`CatDetailView`, `PainChart`), `UsualFaceView.swift` (`UsualFaceCard`) |
| `06-history` | History by day, plus a 2-week trend line per cat | `Views/HistoryView.swift` (`ReadingList`) |
| `07-usual-face` | Usual face editor | `Views/UsualFaceView.swift` (`UsualFaceEditor`) |
| `08-owner-questions` | How is Kopi? (owner questions) | `Views/AskOwnerView.swift`, `Data/OwnerCheck.swift` |
| `09-learn` | How cats show pain | `Views/LearnView.swift` |
| `10-settings` | Settings: TwoBrain, privacy, sample note | `Views/SettingsView.swift` |
| `11-chrome-ai-states` | Chrome AI banner: ready / can be added / using cloud AI | web only (replaces `BrainTile`) |
| `12-home-phone`, `13-result-phone` | Home and Result at 390 wide | `HomeView.swift`, `ResultView.swift` |
| `00-tokens` | Type and colour sheet | `Design/Theme.swift` |

## Tokens

| Token | Value | From (`ios/PurrSense/Design/Theme.swift` unless noted) |
|---|---|---|
| `color/page` `paper` `surface` `sunk` `skeleton` | #F6F5F8 #FFFFFF #F5F4F8 #EBE9EF #E4E1E8 | `Theme.page`, `.paper`, `.surface`, `.sunk`, `.skeleton` |
| `color/ink` `ink2` `ink3` | #1C181C #4E484E #6B656C | `Theme.ink`, `.ink2`, `.ink3` |
| `color/line` `lineStrong` | #E9E6EC #CFCAD4 | `Theme.line`, `.lineStrong` |
| `color/accent` | #CA4A17 | `Theme.accent`: the one main action |
| `color/calm` / `calmTint` | #2F6B4F / #DDEBE2 | `Theme.calm`: "Looks fine", and On-device |
| `color/sign` / `signTint` | #7A5200 / #FAEBCB | `Theme.sign`: "Check signs", "Not confirmed" |
| `color/pain` / `painTint` | #A8231C / #FADEDB | `Theme.pain`: "Possible pain" |
| `color/pastel/*` | lilac #D4CCF0, sage #D2E0CA, peach #F6DFBE, sky #C9DEEC, stone #E5DCD5, pink #EBB9C3 | `Theme.pastels`, one per cat in the order added; sage / peach / pink also back a verdict (`Verdict.pastel`), stone backs unscored photos |
| `radius/card` `hero` `sheet` | 20 / 24 / 32 | `Theme.cardRadius`, `.heroRadius`, `.sheetRadius` |
| `radius/tile` `chip` `pill` | 12 / 8 / capsule | `PhotoGuide` pictures, `Skeleton`, `Capsule()` |
| `size/control` `touch` `roundIcon` | 56 / 44 / 48 | `PrimaryButtonStyle`, `Chip` and `BlackPill`, `RoundIcon` (`Components.swift`) |
| `size/column` / `desktopColumn` | 720 / 1200 | `pageColumn()` / web only |
| `space/*` | 4 8 12 16 20 24 32 48 | spacings used across the views |

Text styles (SF Pro Rounded, from `.fontDesign(.rounded)` in `RootView.swift`): Page 28 semibold (`Font.page`), Section 20 semibold (`Font.section`), Banner 22 semibold (`Banner`), Lead 20 (care notes and advice, `.title3`), Headline 17, Body 17, Subheadline 15 (and Strong), Footnote 13 (and Strong), Caption 12, Score 48 bold (`ResultView`). Web only: Display 40 and Score 72 for desktop titles and the result score. On the web, use `ui-rounded, "SF Pro Rounded", system-ui` with Nunito as the fallback outside Apple devices.

Effect style: Float shadow, ink at 10%, blur 16, y 8 (the `TabBar` shadow).

Components in the file: Button/Primary, Button/Quiet, BlackPill, Chip (On / Off / Off on sheet), Fact, VerdictTag (4 verdicts), **BrainBadge** (On-device / Cloud / Fixed rule), RoundIcon, SampleNote, Disclaimer, UnitRow (score 0/1/2), TraceRow (per brain), ChromeAIBanner (3 states), Web/TopBar (one variant per tab), Phone/TabBar, and 48 icons.

## Where the web differs from iOS

- **Navigation:** the floating bottom tab bar becomes a top bar on desktop: same white capsule and orange active pill, with labels on every tab. The phone width keeps the iOS bottom bar.
- **Drop a photo:** desktop Home and "One more photo" get a dashed drop zone with "Choose a photo" (orange) and "Use camera". iOS uses the camera first; on the web, upload is the main action.
- **SheetPage on desktop:** the colour-top-and-white-sheet pages (Result, states, cat page, Learn) become a pastel panel or banner beside or above white cards.
- **TwoBrain trace is prominent:** iOS shows it near the bottom of the result, folded closed. Here it is open, at the top of the right column on desktop and just under the score on the phone, with a coloured bar, a legend and a time for each step. Every step also carries a BrainBadge (new; iOS uses an icon only). The scan-in-progress screen shows the badges live too.
- **Two-photo check:** on desktop it sits in the result banner, with both thumbnails, not in a fact box.
- **Chrome AI banner:** replaces `BrainTile` with three states (ready, can be added, using cloud AI).
- **Phone width uses cloud AI:** Gemini Nano in Chrome is desktop only, so the phone Home shows "Using cloud AI", and the phone trace shows the care note and the other AI steps going to the cloud (3 of 6 on the phone).
- **Extras with the desktop space:** a live face preview in the usual-face editor, an "all five at a glance" grid on Learn, and a 2-week trend line per cat on History.
- **Not scored:** lists the other reasons a photo is refused (covered, blurred, turned, grooming or eating, face hidden), so one screen covers them all.
- **Sample result:** Kopi scores 4 today with a usual face (ears 1), so the result can show "Face 5 − 1 usual face = 4". The iOS sample data has no usual face.

## Assumptions to confirm before building

- **Cat check, crop and photo match run in the browser** (e.g. a small vision model). Only the care note and trends use Gemini Nano. If none of this runs on device, every badge becomes Cloud and the layout stays the same.
- **Reading the face goes to the cloud on every platform.** It is unconfirmed whether the Firebase web SDK can send photos to Gemini Nano.
- "No cat found" says the photo was checked on this computer and not sent. That holds only if the cat check really runs in the browser.
