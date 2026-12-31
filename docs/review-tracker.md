# Lastrep review tracker

Reconciled December 31, 2026. This is the single source for review status,
order and verification milestones. The [backlog](product-backlog.md) holds
dated evidence, release operations and product plans. Older handoffs and
inventory rows describe the state when written. Current user decisions take
precedence. IDs identify journeys and scores describe observed tasks out of 40.

## Next action

**Next, prepare v63 for closed testing.** The redesign now includes v63
on the production package and project. All 15 appearance tests passed.
On Play, verify recovery and empty workout review, then the installed-app
reset and [external sharing handoff](#08-external-sharing-recipient).
Reuse prior recipient coverage. The [reserved reset email check](#time-dependent-sign-off) passed.
Defer the uncoached Play health setup until an independent first-time
tester is available. Keep it open for the promotion decision.
The [Play v62 draft and rest checks](product-backlog.md#next-closed-test)
passed on the second account, including cold notification return and one
owner-confirmed gong. The test draft was discarded. Samsung Dev passed recovery
accessibility from Home and Workout and the empty workout review fix.
The fixes are absent from Play v62. Verify on the next closed
build before public sign-off. Compare missed-day actions when available.
The production EAS Android counter was updated from 61 to 62 and independently verified.

December 31 Samsung check confirmed Google Play installed production 1.0.1
(62). On the owner-confirmed pilot account, Android reported a cold launch
in 4,511 ms at 100% text. Home opened and Continue workout showed one saved
draft. Selecting it returned to the redesigned editor with the timer stopped.
The pilot check covered reopening only. The second account covered exact
values and elapsed time. Nutrition, Sleep, Profile and Settings opened. App
guide replay opened and Skip returned to Home. Checks used UI labels and
control bounds. No draft edits or permission changes were made.

The second account opened redesigned Home with Create routine and Start
workout. Workout showed Sharing, Start workout, Create routine, My routines,
My programs and Workout history. Neither screen exposed the pilot draft or
a layout switch. Home still offered Start workout after returning from Workout.
After the owner switched back to the pilot account, redesigned Home again
showed Continue workout. The return check left the draft unopened.

[PR #144](https://github.com/kjeehwan/lastrep/pull/144)
extended the production redesign to v62. All 13 focused tests and both
[CI jobs](https://github.com/kjeehwan/lastrep/actions/runs/52896144780) passed.
Attempt 1 launched December 31 on clean merge `295c5f7` after 19/19 enabled
Doctor checks, Android native, signing, storage and four-ABI path checks.
Build succeeded. Verified the signed AAB, production configuration, packaged
v62 appearance check, native modules and unchanged permissions. All three
archive hashes matched and temporary staging was removed. See
`.dev-tools/releases/lastrep-1.0.1-v62/checkpoint.md`.
Continue with the [Play checklist](product-backlog.md#next-closed-test).

**Larger typography.** [PR #143](https://github.com/kjeehwan/lastrep/pull/143)
merged into main at `4307671` from reviewed commit `7574583`. The changes
are absent from v61. Local Vitest passed 1,243 tests with 108 skipped.
The review reused the Samsung and native evidence below. Both
[quality and Firebase jobs](https://github.com/kjeehwan/lastrep/actions/runs/52894455828)
passed. Local main matches origin/main. Keep the public listing unchanged
until the matching app experience is publicly available.

**December 31 screenshots approved.** The [final gallery](../store-listing/screenshots-approved/index.html)
uses the approved phone images, current tablet Program, Home and Sharing,
and taller Workout, Plan, Nutrition, Sleep and Progress on both tablet sizes.
The 7-inch Dinner row is collapsed. The local archive
`store-listing/screenshots-approved.zip` contains only 24 RGB PNGs verified
byte-for-byte against the selected sources. All formats passed gallery
navigation, links and alt text checks at 390 and 1280 px in Edge.
The owner uploaded the screenshots in Play Console. The approved
[cream feature graphic](../store-listing/en-US-2026-11-05/feature-graphic.png)
matches Option A byte for byte. Keep the existing icon. Hold public listing
changes until the matching production release is live.
The original gallery, tablet comparisons
and v61 concept are archived locally in `.dev-tools/store-listing-archive/2026-12-31/`.
December 31 taller alternatives use longer emulator viewports at the same
600 and 800 dp widths. Compare two exercises, more Home content, five
suggestions, expanded meals, 14 nights and Weekly Trends. Program stays
unchanged. Sharing already reaches the 350 dp preview limit in SharingPlanPreview.
All 12 pairs passed size, image link and filter checks in Edge at 390 and
1280 px. The tablet-tall session closed after local fixture removal, logo
and display restoration and guest power-off. Sources retained in QA evidence.
The revised 7-inch taller meal image keeps Breakfast and Lunch expanded
and Dinner collapsed. The 10-inch file is unchanged (hash verified).
The 7-inch comparison passed Edge checks at 390 and 1280 px.
The approved phone set retains its 54 px bottom margin. All three formats
use 87% width and the smaller headline. The revised tablet sets crop out
the tab bar and isolate the dialogs from their dimmed backgrounds using
the saved native captures. Shorter panels leave more blue below than above.
The 10-inch rep suggestion sheet is especially shallow. No upload authorized.
December 31 tablet captures used one isolated Android 35 emulator at 288 dpi
with 600 and 800 dp widths, synthetic local records and production logo colors.
All 24 RGB PNGs passed size checks and gallery navigation at 390 and 1280 px
in Edge. Home alt text reflects 82% on tablets and 83% on phone. Both local
tablet accounts were removed, display size reset and temporary branding reverted.
The local tablet-next QA evidence folder contains the sources, original
gallery ZIP and revised `lastrep-focused.zip`.

The December 30 Windows dump recorded a fatal QEMU exit (0xc0000409, parameter 7).
One Android guest power-off via `adb shell reboot -p`
with crash reporting disabled and a 90-second shutdown allowance ended both
processes without a new QEMU or Crashpad application error or dump.
On December 31 at 12:07 KST the same shutdown procedure after the
tablet-meals capture produced a QEMU application error (PID 29580,
ucrtbase.dll + 0xa527e, 0xc0000409) and a dump. The disposable account
was already removed. Guest power-off is not a reliable fix.

**December 31 workaround verified for single-tablet QA.** Both recent dumps
had matching shutdown frames. The installed executable's type information
identifies the destructor as `android::qemu2::NetsimWifiTransport`.
Use the [per-launch Wi-Fi override](local-production-builds.md#windows-headless-tablet-shutdown).
Three Android 35 headless boots on 36.5.10 across 600 and 800 dp passed
Lastrep Dev startup, Android Wi-Fi validation, Metro HTTP via 10.0.2.2 and
ADB reverse, then guest power-off with QEMU exit 0 and no new Windows
application errors or crash dumps. The upstream defect and the older
December 19 COM failures remain unverified. No global changes.

The new Samsung captures show three rep suggestions, a three-item breakfast,
two exercise names and eight weekly weight averages. Images 4, 7 and 8 use
the 360 dp phone layout. The second exercise in 7 shows only the heading.
Display density restored. No permissions changed. All eight 1080 × 1920
opaque RGB exports in [the approved phone folder](../store-listing/screenshots-approved/phone/)
and gallery controls passed. See the [image descriptions](../store-listing/screenshots-approved/alt-text.json).
Two local sharing fixtures cleaned up. Nothing uploaded.
December 31 Samsung Dev captures use synthetic data, the approved Workout
crop and a wider view for the complete program and Home Readiness card.
The production Home gradient was visually confirmed. The temporary color
override was removed, the disposable account cleaned up and the three
1080 × 1920 opaque RGB files verified locally. Nothing uploaded.

The owner selected the
larger option in `.dev-tools/qa-sessions/type-five/evidence/index.html`.
December 31 local changes cover Home, Workout, Nutrition, Sleep and Profile.
Samsung Dev checks in `.dev-tools/qa-sessions/type-adopt/evidence/` cover
light at default width and dark at 360 dp with 100% and 150% text. Tabs fit,
Profile wraps the name and Nutrition stacks narrow meal details. Readiness
remained readable after scrolling. Calorie chart dates switch to day numbers
when space is tight and the target accounts for scaled label height.
Android arm64 Dev build, native verification, TypeScript and lint passed.
Phone scale and density restored. Local test data removed. No release made.

The original uses the selected closer crop B for the Workout opener. The
90% alternative includes its header and uses taller frames with less blue
padding to retain Day 7 and the full Readiness card.
December 31 local comparison in `.dev-tools/qa-sessions/listing61/evidence/workout.html`
uses one Samsung Dev light capture with synthetic Bench Press history and three
completed sets. A retains the app header and tabs. B enlarges the table by 27%.
Both 1080 × 1920 proofs omit the orange accent. Workout has no wordmark.
Use production blue-purple branding wherever the wordmark appears.
The new set reuses `type-adopt/evidence/light-workout.png` and shows the
matching Chest + Triceps session on Program and Home.
The earlier Workout comparison at `.dev-tools/qa-sessions/type61/evidence/compare.html`
was approved with the larger values.

December 31 typography review corrected the earlier raw style reading.
`notebookSheet` already raises Workout headers to 13 sp and Nutrition
history dates to 14 sp. Home chart labels also use that helper. Sleep and
Profile main text met the earlier baseline. The first adjustment increased
Last to 14 sp and inputs to 17 sp. The selected scale supersedes this with 15 and 18 sp.
Samsung Dev arm64 showed the populated Bench Press rows fitting at 100%
and stacked at 150%. Font scale restored and disposable local data removed.
Native verification, TypeScript and lint passed. The larger type shipped in
the v62 closed-test bundle. The uploaded v61 matches the original B capture.

PR #142 merged at `81e62ad`. CI, production preflight and all 19 enabled
Doctor checks passed. The signed AAB and mapping were verified and archived.
The owner reported uploading v61 for closed testing. The production Android
EAS counter was updated and independently confirmed at 61.
Keep the current public listing until the redesign is available publicly.
Once available to testers, start the [Play checks](product-backlog.md#next-closed-test)
with cold startup and the appearance of both accounts. Public promotion
requires separate approval. The
[Android follow-up](product-backlog.md#december-30-android-verification)
passed on Dev. Prefer the phone for non-disruptive checks. Use the
[verified launch settings](local-production-builds.md#windows-headless-tablet-shutdown)
for disposable single-tablet checks.

## December 30 Samsung startup and visual follow-up

- **Android startup fixed on Dev.** Request the native gesture module before
  the first root render so lazy loading cannot defer registry initialization.
  The existing Dev client reached authentication. A matching arm64 Dev debug
  rebuild passed repeated signed-out cold starts, a signed-in cold start with
  draft recovery, and scrolling and navigation in the workout editor.
  The exact dependency trigger remains unknown. Check cold starts on Play.
- **Design changes.** Authentication, password reset dialog and shared-plan
  entry follow the same palette as the tabs on v61 and isolated Android Dev.
  The gate only controls appearance. Earlier build restrictions remain.
  The Workout menu has the compact header. Four shortcuts use two columns,
  and six retain three columns at ordinary text sizes.
- **Broader review.** Compared 32 paired views in light and dark on the
  Samsung phone with a disposable local account. Covered all five tabs,
  Settings, public entry, unavailable shared link, calendar, sharing off,
  workout states, exercise and food pickers, sleep, targets and dialogs.
  Also sampled routines, program editor, history, keyboard and larger text.
  Use the prior journey evidence for flows beyond these visual states.
- **Two findings fixed.** Nutrition dialogs now use the theme heading.
  Checked manual entry, food details and Save this meal in both themes.
  A missing food module during a Dev refresh cleared after a clean Metro
  restart. Search returned results and the synthetic meal appeared in the
  diary. Home Readiness now stacks at 150% and showed full labels before and
  after scrolling. Confirmed ordinary and 130% text and 150% Workout controls.
- **Checks.** TypeScript, lint, Android native verification, web export and
  1,243 tests passed with 108 skipped. Restored System appearance, dark mode
  and 100% text. Signed out and verified empty local Auth and Firestore.
  No production build, release verification or iOS review in this pass.

## December 30 Samsung comparison and design consistency

- **Initial startup finding.** The installed Dev client crashed before sign-in on
  `cf42a0d`, including a clean dependency install. Android reported
  “Tried to access a non-existent registry” in `RNGestureHandlerRootHelper`.
  In a disposable copy, requesting `RNGestureHandlerModule` before mounting
  the root changed the missing module ID to 0 and allowed startup. The checks
  below used that diagnostic copy. See the follow-up above for the fix.
- **Weight passed.** Samsung Health → Health Connect → automatic foreground
  import on a disposable local account. The point measurement was inside the
  one-year query. Source minute, saved time, weight, one history row, Profile
  date and displayed kg matched. Turned off the test account's sync and
  removed its copy and account. Source records and OS grants unchanged.
  Direct Samsung SDK accuracy, other metrics, sleep and steps remain separate.
- **Consistency review.** A second synthetic account showed a common dark
  palette, type and bottom tabs across Home, Workout, Nutrition, Sleep and
  Profile. Also viewed Settings, Training, the empty workout editor, Add
  exercise and food search. Light mode was sampled and System restored.
  Workout menu uses a taller header than Nutrition, Sleep and Profile.
  The empty editor leaves Build workout alone below three shortcuts.
  Both initial findings were addressed in the follow-up.
- **Theme boundaries.** Code inspection found the base palette in sign-in,
  sign-up and shared plan entry (including /w links). Welcome redirects to Home.
  The follow-up extended the palette to entry screens. External reset
  branding remains separate.

## Time-dependent sign-off

**Reserved unused reset link rejected on December 31.**
[Lint follow-up complete](product-backlog.md#december-30-lint-follow-up).
[Keep Firebase’s default reset flow](product-backlog.md#december-30-reset-branding-decision).
The tester confirmed “Lastrep” in both the subject and body of the
December 30, 11:41 KST reset email. The December 31 screenshot showed
“Try resetting your password again” and an expired-or-already-used message.
No password form or direct retry button appeared. This satisfies the
reserved-link check. The page does not distinguish the two causes or
establish an exact expiry interval.
Do not contact Support, activate the custom page or add a mail service.
Gmail delivery, desktop reset, confirmation and new-password sign-in to
Home passed on Samsung Dev. Local Firebase restored. Reuse the [Auth emulator results](product-backlog.md#december-26-password-management-and-repeat-review)
for code reuse rejection. Keep Play checks tied to a build with this feature.

Keep cold starts, long outages and Samsung-specific recovery separate.
For future phone checks use minimum audible TalkBack and media volume
and the verified speech display method.
Reserve listening for audio-specific questions. Reuse the
[TB1 and TB2 listening checks](product-backlog.md#tb1-and-tb2-implementation-checkpoint)
and [focus and activation samples](product-backlog.md#verification-coverage).
Do not restart completed screens.
The Settings sign-out follow-up passed once after changing font size.

For each step identify the active caller, compare prior evidence with the
current path and record any uncovered task. Discuss new findings before
fixes. A gated pilot, undecided Premium offering or unavailable Play build
does not hold up the free app review. Record its trigger and continue.

## Numbered reviews

### 01–04 reviewed

| Journey | Implemented and verified | Remaining limits |
| --- | --- | --- |
| [01 Authentication](product-backlog.md#december-26-password-management-and-repeat-review) 27 → 35 → 36 | F1–4, form switching, password and keyboard on Dev emulator. [Phone](product-backlog.md#december-28-phone-verification) covered failure, retry and registration. | External reset at sign-off. Google chooser cancellation and a live Google-only account remain outside that sample. |
| [02 Onboarding](product-backlog.md#december-26-welcome-and-live-guide-repeat) 29 → 36 | O1–2, guide interruption, completion and reopening. [O3 fixed after scoring](product-backlog.md#december-28-skip-and-programs-follow-up). Clean and retry Dev runs and [local release timing and taps](product-backlog.md#december-30-release-responsiveness) passed. [Topic selection and replay](product-backlog.md#december-28-programs-repeat) checked. | Legacy account repair needs a separate decision. |
| [03 Routine management](product-backlog.md#december-27-routine-management-repeat) 23 → 34 | R1–3, create, edit, duplicate, rename, delete and parked drafts on emulator. [Phone sample](product-backlog.md#december-28-phone-verification) covered preview, start, cancel, update and one save after reconnect. | Partial phone coverage. Long libraries, dense menus and switching accounts mid-write remain limits. Reuse the management checks. |
| [04 Workout programs](product-backlog.md#december-28-programs-repeat) 27 → 33 | WP1–3 fixed within 04. Dev phone repeat covered missed-day actions, status, actual versus template, retry and deletion with same-name parked drafts. This supersedes the interrupted run. | Obsolete draft save and real midnight rollover lack direct evidence. Compare Home and Workout on Play. |

### 06 Exercise selection and history

**Reviewed, 26 → 34. E1–3 implemented. E4 fixed and verified on Android Dev.** The
[repeat](product-backlog.md#december-28-exercise-repeat) on Light emulator
and Dark Samsung covered search, custom creation, replacement and history.
Seated Cable Row appeared once, fifth in the sample. The aliases shared
Last and PR results without rewriting records. The score predates E4.
[Picker performance](product-backlog.md#december-30-exercise-picker-performance)
improved on Samsung DevRelease. Median press to first row layout fell
from 666 to 274 ms. Reuse this measurement for the current catalog.
[Preference isolation and read failure protection](product-backlog.md#december-30-workout-preferences)
passed synthetic storage tests. [Android Dev](product-backlog.md#december-30-android-verification)
confirmed two-way favorite updates, Off persistence and account isolation.

[E4 phone follow-up](product-backlog.md#december-29-replacement-keyboard-and-free-access)
verified low-field focus, clear, Cancel preserving edits and confirmed
replacement with the keyboard open in portrait and short landscape.
Sharing editor and enlarged text remain outside the sample.

### 05 Free access

**[Free-access comparison complete](product-backlog.md#december-29-replacement-keyboard-and-free-access).** The
[billing checkpoint](beta-billing-preparation-checkpoint-2026-11-13.md)
covers Beta access, the signed-in paywall redirect to Settings, signed-out
sign-in routing, inactive and manual Premium states and mocked restore.
The [December comparison](product-backlog.md#december-25-body-sync-and-settings-review)
covered Profile and Settings with display-only access changes. Current
`NEW_PURCHASES_ENABLED` is false and `app/paywall.tsx` still redirects.

No current upgrade prompt or unintended paid restriction found in the
traced paths. Reopen the redirect if its route or guard changes.
Existing customer Manage and Restore need non-Dev Play test access.
Offers, purchase and cancellation wait for product decisions and an enabled
test build. Premium benefits and prices are undecided.

### 07 Guidance and assistant drafts

| Path | Prior coverage | Specific gap or trigger |
| --- | --- | --- |
| Build workout | [Review](product-backlog.md#december-29-build-workout-and-assistant-access) and [G1–3 follow-up](product-backlog.md#december-29-build-workout-follow-up). Dev phone verified old/current loads, changed preview, draft explanations and cancellation. Unit tests covered stale and failed reads and retry. [Title wrapping fixed](product-backlog.md#december-29-workout-title-and-external-sharing). | Device outage at the cross-app milestone. [Set label verified at 130%](product-backlog.md#december-29-sharing-and-set-label-follow-up). |
| Today's Plan | [Native checks](workout-programs-native-review.md#verified-locally), [sheet follow-up](todays-plan-sheet-height-2026-11-07.md) and [guide](app-guide-phone-review-2026-11-23.md) cover deterministic guidance, recovery Save/Cancel, Apply, Undo, stale edits and training as planned. | Reuse unchanged behavior. Evaluate usefulness during real workouts. |
| Assistant draft access | [Dev phone](product-backlog.md#december-29-build-workout-and-assistant-access) verified hidden entry and direct link from Home returning to Workout when disabled. | Check invitation denial with the pilot enabled before widening access. |
| Claude pilot | [Staging evidence](assistant-connector-staging.md) includes connection, revision, separate-copy save, reconnect, revocation and account isolation. Setup changed afterward. | Before wider access, check current uncoached phone and computer setup, existing connector, browser fallback, cancel, reconnect, discard and latest-copy save with original intact. Confirm access and disclosures. |

### 08 External sharing recipient

**Substantial prior coverage.** [October workout checks](workout-sharing-contract.md#october-27-deployment-and-live-verification)
covered Chrome to native, signed-out return without automatic import, Keep
and Replace, repeat import, revoked and expired links. [Play v43](workout-sharing-contract.md#v43-play-review-and-ui-follow-up-october-27)
opened production links and applied a workout. [Program checks](program-sharing-native.md)
covered preview and independent copies. [Web checks](sharing-web-preview.md)
include invalid and expired previews. Inbox starts inside the app.

[December 29 targeted review](product-backlog.md#december-29-workout-title-and-external-sharing)
verified signed-out program return, duplicate saves, locating copies,
sender identity, browser retry and invalid and revoked links.
[S1 and S2 verified](product-backlog.md#december-29-sharing-and-set-label-follow-up)
on Android Dev and local Chrome respectively.
[TB9 and TB10](product-backlog.md#december-30-recipient-fixes-and-offline-recovery)
fixed and verified on Samsung for program day stops and reps without weights.
Keep actual distribution, install and return on a current Play build separate.

## Other reviewed journeys

The [score inventory](product-backlog.md#impeccable-review-inventory) and
[coverage matrix](product-backlog.md#verification-coverage) record the tasks
and devices. Reopen a task for a specific change, failure or missing condition.

| Journey and score | Covered work and remaining boundary |
| --- | --- |
| Workout menu 23 → 30 | Main choices reviewed separately from programs, routines and Build workout. |
| [Workout logging](product-backlog.md#december-22-follow-up-checks) 24 → 32 | F2 to F3, timer and draft changes, [failure and retry](product-backlog.md#december-28-phone-verification). Gym comfort and rest alerts remain open. |
| [Home and recovery](product-backlog.md#december-22-follow-up-checks) 23 → 31 | Active and parked workouts, recorded days and Home B. Play v62 account switching passed for draft visibility. The second account retained one rating and two blank ratings on reopening. |
| [Nutrition](product-backlog.md#december-22-follow-up-checks) 22 → 32 | N1 and N2 verified for averages and pending selections. Phone save recovery sampled. |
| [Sleep](product-backlog.md#december-22-follow-up-checks) 27 → 31 | Date, typed times, reminders and nap controls checked. Score predates later fixes. Dark enlarged-text follow-up remains unverified. |
| [Profile](product-backlog.md#december-25-profile-follow-up) 25 → 31 | Profile B editing, keyboard, Save and discard. Access messaging falls under 05. |
| [Settings](product-backlog.md#december-25-body-sync-and-settings-review) 29 → 28 → 31 | Rest controls, settings and access badge. Play subscription actions remain gated. |
| [Calendar and workout history](product-backlog.md#december-25-calendar-and-workout-history-review) 21 → 32 | Saved workouts, date edits and totals. Individual lift history belongs to 06. |
| [Sharing and Inbox](product-backlog.md#december-2526-sharing-and-inbox) 25 → 32 | Internal Dev delivery, cached data and account isolation. External recipients belong to 08. |
| [Health connection](product-backlog.md#december-26-health-connection-closeout) 24 → 31 | Android Dev steps 1–5 complete. [Automatic body import](product-backlog.md#december-26-automatic-body-import-verification) and [weight comparison via Health Connect](#december-30-samsung-comparison-and-design-consistency) passed. Uncoached Play setup with sharing off remains open. |

## Verification milestones

- [x] Before 04, investigate Home after Skip on clean and retry runs. [Findings](product-backlog.md#december-28-skip-and-programs) and O3 follow-up recorded.
- [x] Sampled TalkBack swipe order and announcement text using the [speech display](product-backlog.md#december-29-talkback-speech-display) through [TB9 and TB10](product-backlog.md#december-30-recipient-fixes-and-offline-recovery). Pronunciation, timing and exhaustive traversal remain separate.
- [x] [Device-level loss and recovery](product-backlog.md#december-30-recipient-fixes-and-offline-recovery) passed for a warm workout on Android 16 Dev. Verified draft, saved state and retry without duplicates. [Follow-up](product-backlog.md#december-30-android-verification) confirmed offline wording and exact bedtime reminder delivery, cancellation, sign-out and restoration after reboot.
- [x] [Reserved unused link rejected](#time-dependent-sign-off). [Default delivery, reset and return to Home passed](product-backlog.md#december-30-external-reset-delivery).
- [x] Measure O3 content and tap readiness and sample [local release responsiveness](product-backlog.md#december-30-release-responsiveness). Track [Play-specific checks](product-backlog.md#next-closed-test) separately.

## Parallel and deferred work

- [Play and gym](product-backlog.md#3-test-f3-and-review-usability) cover the redesign on both accounts, real strength and cardio sessions and Today's Plan feedback. The palette remains open.
- [Live review](product-backlog.md#2-review-the-live-app-and-backend) includes launch metrics and the due legacy backend retain-or-retire decision. Any production change requires separate authorization.
- [After the pilot](product-backlog.md#4-product-work-after-the-pilot) revisit Claude access, design, ChatGPT distribution, differentiation, localization and Premium at their documented triggers. [Maintenance](product-backlog.md#5-ongoing-maintenance-and-separate-follow-ups) stays separate.

## Updating this tracker

Start with Next action and the relevant row. Read its linked evidence and
verify the active implementation before repeating a check. Follow the
[review workflow](training-notebook-design.md#screen-review-workflow).
In the same change, append dated evidence to the backlog, update the row
with finding, disposition, implementation, verification and residual gap
or trigger, then set one next action above. Link handoffs here. Never
infer missing coverage from a blank score or promote Dev evidence to Play.
