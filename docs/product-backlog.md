# Lastrep product backlog

Last reviewed December 31, 2026

**Current review status** — Use the [review tracker](review-tracker.md#next-action)
for the next action, open findings, deferred triggers and verification order.
The entries here preserve dated evidence and product and release plans.


**Production** — [v60 is live](#december-30-play-and-eas-version-check)
at full rollout. The owner confirmed v62 is available to closed testers.

### Next closed test

**Before building**

- [x] Resolve the [workout preference findings](#december-30-release-readiness)
  and verify account isolation and failed reads with [synthetic data](#december-30-workout-preferences).
- [x] Confirm [v60 promotion, highest Play code and EAS counter](#december-30-play-and-eas-version-check).
- [x] Review changes against main and [run the local CI checks](#december-30-v61-redesign-and-local-checks)
  including new untracked modules, tests and native templates.
- [x] Enable the redesign for all signed-in v61 testers. Keep package and
  project checks, separate assistant eligibility and existing billing rules.
- [x] Confirm intended files before committing and verify hosted CI on the
  PR. Recheck availability if another build or upload may have intervened.
- [x] Once authorized, follow the [release procedure](local-production-builds.md)
  for fresh Expo Doctor with the documented exception, versioned preflight,
  signing, optimized bundle and default rest gong verification. Archive the
  AAB and mapping before cleanup.

**Android checks completed before the build**

- [x] [Android 16 Dev follow-up](#december-30-android-verification) covered
  preference isolation, rest Off after reopening, offline save wording and
  bedtime delivery, cancellation, sign-out and reboot restoration.

**On the Play build**

The owner confirmed publication to closed testing. EAS Android version 62 was read back
after synchronization. The [Samsung check](review-tracker.md#next-action)
confirmed Google Play installed production v62 on December 31.

- [x] On the Play build, check automatic Home B and Workout F3 on both the
  former pilot and a second account, with no appearance switch on either.
  Sample Nutrition, Sleep, Profile, Settings and guide transitions.
  Switch accounts with a draft and check the account-specific Home summary.
  Home showed Continue workout, then Start workout on the second account,
  then Continue workout again on return. This verifies draft visibility only.
- [x] On December 31, Play v62 on Samsung saved a synthetic fatigue rating
  of 7/10 on the second account. Home changed Check in to Edit check-in.
  Reopening the sheet showed 7/10, with soreness and motivation still unrated.
  This was a sheet reopen, without restarting the process.
- [x] December 31 Samsung Play v62 recovery TalkBack sample completed with
  findings. Right swipes reached all three sliders in order. Speech display
  showed “70%, fatigue, 7 out of 10, Slider” but prefixed both unrated
  sliders with “50%” before their names and “Not recorded”. The underlying
  slider uses 5 for null in `RecoveryCheckInSheet.tsx`. Direct touch at
  each slider instead focused “Dismiss popup outside content”. Check the
  backdrop hit area separately from swipe traversal. Save check-in and
  Cancel omitted the button role, consistent with `TodayPlanContextModal.tsx`.
  No changes saved during this check. Verified TalkBack and speech display
  off, Phone permission and flags restored, probe and virtual input removed.
  Both active volumes were 1/15. Evidence in ignored
  `.dev-tools/qa-sessions/v62tb/` (speech0–4, 11, 16, 21).
- [x] December 31 Samsung Dev retest from Home. Branch `fix/recovery-talkback`
  gives Android a text-only adjustable control, keeps the recovery backdrop
  out of accessibility focus in Home and Workout, and identifies both
  footer buttons. Storage and the native touch slider are unchanged.
  TypeScript and lint passed. Vitest passed 1,250 including six new rating
  tests, with 108 skipped. Direct exploration reached all three sliders.
  Speech display gave Not recorded or 7 out of 10 without percentages and
  named both footer actions as buttons. Double-tap set soreness to 5.
  Up and down changed it to 6 then 5. Right swipes passed soreness and
  fatigue without duplicate slider stops. Native dragging, Save, reopening,
  Cancel and outside dismissal passed. Verified TalkBack and speech display
  off, Phone permission and flags restored, temporary probe, virtual input,
  port mappings and local demo account/data removed. Evidence retained in
  `.dev-tools/qa-sessions/recovery-tb62/evidence/`.
- [x] December 31 Samsung Dev, Workout → Review workout. Direct TalkBack
  exploration reached all three embedded sliders. Speech display gave
  Not recorded, 7 out of 10 and Not recorded without percentages and
  announced both button roles. A right swipe from soreness reached None.
  Partial Save showed the required ratings message. Cancel returned to
  Workout and reopening retained the original partial record. Restored
  settings and removed demo data and temporary tools. Evidence in
  `.dev-tools/qa-sessions/workout-tb62/evidence/`.
- [x] **Empty workout review, fixed locally December 31.** Completing the check-in saved
  ratings 3/7/8 in local Firestore. Today's Plan showed a load error twice,
  including Retry. In `app/(tabs)/workout/log.tsx`, `guidanceWorkout` set
  `exercises` to undefined for an empty workout. Firestore rejected
  `usage.decisions.lastResult.inputs.plannedWorkout.exercises` synchronously
  in `useWorkoutTodayPlan`. Adding one exercise returned Train as planned.
  The preference helper now omits the missing list and the optional result
  write runs in a separate async function. Samsung Dev repeated the same
  check-in and showed Check training readiness, then Train as planned with
  one exercise. Local Firestore retained the ratings, result and input hash
  for both reviews. The exercise list was absent for the empty workout and
  present for the populated one. A local mocked hook check kept the review
  visible on synchronous and asynchronous write failures and showed the
  error on read failure. TypeScript and lint passed, Vitest 1,252 passed
  and 108 skipped. Includes empty and populated preference regressions.
- [ ] Verify recovery and empty workout fixes on a subsequent Play build.
  They are absent from v62.
- [ ] Compare the Home program action with Workout after a missed day.
  December 31 source review confirmed Home and WorkoutProgramPanel use
  `programContinueOrdinal` to keep a missed workout pending. Reuse the
  [Dev missed-day result](#december-28-programs-repeat). Neither Play Home
  sample offered Continue program. Compare both actions when a program
  has a missed day on Play.
- [x] December 31 Samsung Play v62, second account. Android ended the
  background process. Continue workout restored 25 kg, 12 reps and the
  last edit (RPE 8). The running workout clock advanced from 1:32 to
  1:59 over about 28 seconds. Reset canceled the first 90-second rest.
  A second rest started 28 seconds later and the app process was killed
  in the background. No notification or playback at the canceled deadline.
  The second deadline produced one notification and one media playback,
  with one gong confirmed by the owner at 1/15. After ending the receiver
  process, tapping Rest finished cold-started the same editor at 5:03
  with all three inputs intact. No duplicate alert. Discarded the test
  draft, verified Start workout on Home and no pending rest alarm, and
  removed the temporary reader. Screen awake throughout the return check.
- [ ] Deferred until an independent first-time tester is available. Check Play
  health connection from a clean start with sharing off, without coaching.
  Use only approved records and permissions. Reuse the Samsung Dev import
  evidence and carry this gap into the promotion decision if still open.
- [ ] On Play v63, request a reset from the installed app with the email
  test account, follow the email and sign back in. Reuse the expiry check.
- [ ] For external sharing, use a synthetic link on a clean test device or
  profile with closed-test access. Follow the browser preview through Play
  installation, return to the link, sign in and locate the saved copy.
  Preserve the owner's installed app and drafts.
- [ ] Test existing-customer Manage and Restore when an
  eligible Play account is available. Keep new purchases disabled.

**Before public sign-off**

- [x] [Reserved unused reset link rejected](review-tracker.md#time-dependent-sign-off)
  on December 31. Firebase showed the expired-or-used message without a password form.
- [ ] Review closed-test results, crashes, ANRs, lost edits, missed alerts,
  account isolation and unresolved regressions. Obtain a separate promotion
  decision after the closed test. Promotion carries the redesign to everyone.

The v58 checklist below is historical. Its switch and release instructions
apply only to that build.

## 1. v58 closed-test baseline and rollout checks

Play Console and EAS both reported 57 on December 18. Recheck before building.
The order below reflects dependencies. A checked box covers only the stated
environment.

- [x] **Development app** — Verify the foreground rest notification and audible
  gong, cardio controls, swipe deletion, keyboard entry, draft persistence,
  title wrapping, Home resume and meal-time editing on the phone.
- [x] **Release verification tool** — Confirm the native resource check accepts
  archived v56 and rejects v57 even when bundletool exits successfully.
- [x] **Development app rest alerts** — [December 18 phone checks](workout-rest-alerts.md#december-18-2026-phone-checks)
  confirmed one gong and notification per expiry, uninterrupted music, no
  duplicate after unlock and silent cancellation. Repeat on the Play build.
- [x] **Pilot configuration** — Update the [appearance gate](../src/workouts/workoutLog/workoutAppearance.ts)
  and [build configuration](../src/workouts/workoutLog/WorkoutAppearanceControls.tsx)
  together. Current is the default. An existing opt-in carries forward to F3.
- [ ] **Pilot access on Play** — Verify the designated account can switch to
  F3, an ordinary account cannot, and switching preserves a draft. Confirm
  that a saved F2 preference opens F3 after the upgrade.
- [x] **Integrate the app changes** — PRs #126–131 merged through `9836e3e`.
  Expo Doctor passed all 19 enabled checks on that release source.
- [ ] **Compare Play memory and DEX** — Repeat the
  [v57 baseline](android-release-optimization.md#play-v57-baseline)
  on the Play-installed v58 build and check both P90 metrics when available.
  Profile nutrition catalog retention if repeated searches cause sustained growth.
- [ ] **Build and inspect the AAB** — Follow the [release procedure](local-production-builds.md).
  Confirm the highest Play code across tracks and drafts, coordinate EAS, run
  fresh Expo Doctor and versioned preflight, then verify the signed, optimized
  bundle includes the default Android `raw/rest_gong` resource. Archive the
  verified bundle and mapping before cleanup.
- [ ] **Closed test** — Install through Play. Repeat the [rest alert checks](workout-rest-alerts.md),
  pilot access checks and core workout flow. Recheck Home resume, meal-time
  editing, positive step imports and Android 15+ system-bar clearance.
  Record Play's edge-to-edge and R8 recommendations against the version Play
  actually reports. An absent report leaves their status unconfirmed.
- [ ] **Workout recovery on Android** — Android reclaimed cached processes on
  the test phone for Play v57 on December 16 and Lastrep Dev on December 18.
  The dev draft reopened, but no timer was running during that restart.
  On the optimized build, switch to music after editing a set and starting
  rest. Also test process recreation with a disposable draft. Verify the
  latest edit, elapsed time, single alert and return path. Investigate repeat
  reloads or growing memory use. Treat lost edits or missed alerts as blockers.
- [ ] **Public release decision** — Review closed-test results, crashes, ANRs
  and unresolved regressions. Decide whether the fixes are ready for public
  users and verify the intended pilot visibility before promotion.

## 2. Review the live app and backend

These checks can run while Play reviews the closed test.

| Work | Status | Completion evidence |
| --- | --- | --- |
| Public launch | Open | Record the date range, production version, installs, active use where available, crashes, ANRs, reviews and support feedback. Separate tester activity where possible. Turn actionable findings into tasks. |
| Legacy OpenAI backend | Follow-up due | Review the 30 days following the November 6 change, provider attempts and active client versions. Record a retain or retire decision using the [lifecycle runbook](legacy-ai-lifecycle-runbook.md). Check older-client support before removing the callable. |

## 3. Test F3 and review usability

Continue real-workout testing on the Play pilot. The
usability reviews can run alongside it. Keep the app-wide palette decision open.

- [ ] **F3 in the gym** — Compare Current and F3 during strength and cardio
  sessions. Record comfort in light and dark modes, readability, logging errors,
  rest alerts and how quickly frequently used actions can be reached.
- [ ] **Today's Plan** — Try the suggestions during a real session. Record which
  adjustments were useful, ignored or difficult to understand.
### Verification coverage

December 28 evidence snapshot. A phone check covers the tasks recorded in
the corresponding dated notes. A dash means no matching evidence was found.
Focus checks use Android accessibility actions with TalkBack enabled. They
do not establish spoken quality, gesture order or full screen-reader usability.
Network tests distinguish interrupted connections from simulated callbacks
and automated tests. Keep Play and release decisions separate.

| Review | Physical Android | TalkBack | Offline recovery |
| --- | --- | --- | --- |
| Home | Dec 28 | Start, Sharing, Calendar, Settings | Saved sleep visible during interruption |
| Workout choices | Dec 28 | Start, My routines, history | Covered through logging and routines |
| Workout logging | Dec 28 | Set completion, Finish, Save | Failed transaction, retry saved once |
| Nutrition | Dec 28 | Breakfast and its options | Manual entry pending then saved once |
| Sleep | Dec 28 | Date, target, planner, Record sleep | Simulated offline, retained and saved duration |
| Profile | Dec 28 | Edit profile | Simulated offline, retained and saved bio |
| Settings | Dec 28 | Appearance and Sign out | Simulated offline notice cleared, earlier switch retry |
| Calendar and workout history | Dec 28 | Today, populated date, details, close | Incomplete date recovered two workouts |
| Exercise history | Dec 28 | Title, set detail, close | Warm cache only, automated retry |
| Sharing and Inbox | Dec 26 | Tabs, requests and actions | Firestore disabled and restored |
| Health connection | Dec 26 | Consent switch | Simulated provider failures |
| Automatic body import | Dec 26 | Related consent only | Simulated connectivity events |
| 01 Authentication | Dec 28 | Form switch and recovery focus | Local Auth disconnected, then registered |
| 02 Welcome and guide | Dec 28 | Welcome, Show me, Skip, topics, Finish | Failed Skip, completion verified after retry |
| 03 Routine management | Dec 28 | Create, preview, start, update and cancel | Pending save completed once on reconnect |
| 04 Workout programs | Dec 28 | Unverified | Local Firestore interruption, rename retained and saved on retry |
| 06 Exercise selection and history | Dec 28 | Earlier history sample only | Local write failure simulated, retry added once. Device offline pending |

### December 28 phone verification

Android 13 Samsung SM-A516N, Lastrep Dev 1.0.1-dev (1), current Metro JS,
Dark 100%, two disposable local demo Firebase accounts. Supplemented the
existing reviews without rescoring. ADB labels, screenshots, local server
reads and a temporary native UiAutomation probe with Samsung TalkBack
enabled. Reused December 26 Sharing and health evidence within its stated
scope. Captures and probe results are local under
`.dev-tools/qa-sessions/catchup-dec28/evidence`.

- **01 and 02.** Interrupting the local Auth route showed a connection error.
  Switched forms, reentered the password and registered after restoration.
  Opened the topic chooser, started Create a routine and finished the guide
  with Firestore networking disabled. Guide navigation is local. On the
  second registration, Skip with the Firestore route unavailable showed a
  reconnect message. Server completion remained false until retry, then true.
  **O3 remains open.** Two early captures after retry showed Home tabs with
  blank content before Start workout appeared. This differs from the earlier
  spinner. Timing and tap impact on a release build remain unknown.
- **03 and logging.** Created a one-set routine. Save waited with zero
  records, then produced one on reconnect. Preview and Start loaded the
  exercise. Update from current workout → Cancel → Close returned to the
  workout with completion available. The SDK networking switch alone still
  allowed a workout transaction. Also removed the Dev Firestore port route
  on a second attempt. Save failed, the completed set remained, and the
  count stayed at one until retry produced exactly two workouts.
- **History and Home.** The cached 12-rep set opened during interruption.
  After reconnection the open calendar changed from History incomplete to
  two workouts. The day showed two sets. Home retained the saved sleep value.
- **Diary and Profile.** A manual 120 kcal breakfast waited during the
  interruption and appeared after reconnect, with one meal record. Simulated
  app connectivity events for Sleep, Profile, Home and Settings. Sleep kept
  7.5 hours and saved one session on retry. After a Dev reload, repeated
  Profile editing and verified the offline notice, retained bio and server
  value after Save. Settings showed the account/store notice and cleared it
  after recovery. Device Wi-Fi and cellular service stayed unchanged.
- **Scope.** Focus and activation samples only. No by-ear speech assessment,
  full swipe traversal, cold offline start, long outage, device-level
  network transition, production account, Play or external reset check.
  The phone routine pass targeted creation and cancellation. Edit, rename,
  duplicate and delete retain the December 27 emulator evidence. Cleared
  both synthetic accounts and their document trees, verified sign-out,
  restored accessibility state and removed temporary forwarding and probe.

### December 28 Skip and programs

Verified on the same Samsung Dev setup as above, Dark 100%, three new local
demo users, current Metro. Evidence in `.dev-tools/qa-sessions/skip-programs-dec28/evidence`.
Signed out, removed the three accounts and trees and restored forwarding.

**O3 P1, baseline.** Both clean and failed-then-retried Skip reproduced the earlier
tabs-only captures and December 26 spinner in sequence. Welcome embeds a
noninteractive HomeRoute. After the introduction transaction and cache attempt,
replace mounts another HomeRoute. It returns null pending auth, then Home
checks drafts on focus. First-use actions also depend on banner and history
reads. This explains the sequence without isolating individual delays.
Clean fresh7 showed Start workout around 5.7–6.3 s and tapping opened the
empty editor. Retry2–4 showed blank content and a tap at the eventual button
location did nothing. Retry5 showed the spinner, retry6 a button around
5.4–6.1 s, retry10 Get Started around 8.5–9.2 s. The button moved down
about 350 physical pixels and opened choices instead. Confirmed both routes
in home.tsx (startFromHome versus openWorkoutLog). Samples include ADB
overhead, not release timings. Recommend one stable destination and loading
space until eligibility resolves, retaining draft protection.

**04 verified comparison.** Single reviewer, cached Impeccable 0.1.42 Nielsen
rubric manually applied to ADB captures and labels. No independent review.
Same third account, F3 via useWorkoutPilot, Workout log mounts WorkoutProgramPanel.
Home and Workout have persistent tabs, fine rules, muted secondary sans text
and blue actions. My routines uses a full page with centered Back header
and top Create. My programs uses a dimmed bottom sheet, left title, right
close and bottom Create. The overlay suits short lists. Assignment puts Back
on the right. Seven default days push Save and Start below view. Day numbers
and schedule dates are less prominent than the workout title.

**Verified tasks.** Empty library, invalid Start, save incomplete draft,
reopen, assign a seeded routine alternating with Rest over four days,
cancel start, save and activate with a separate same-name workout parked.
Home continued the linked editor. Picker distinguished both drafts. Backdated
only the demo run one day. Continue loaded missed Day 1 with Today on Day 2.
Moved it to today's rest slot, checked server marks, stopped and resumed
Day 2. Back protected a rename. Interrupted Dev Firestore forwarding left
the edit intact and server unchanged. Retry saved PairTwo. Canceled then
confirmed deletion, checked empty library and server, reopened separate draft.

**Findings** (Nielsen order 2/3/3/3/3/2/3/3/2/3, 27/40).

- WP1 P1. Move left Day 1 Loaded with a check while Continue opened Day 2.
  Resume offered both. After deletion both still said Saved program.
  Identify changed or deleted assignments before resume and preserve edits.
  Changed assignment save offers separate logging in code only.
- WP2 P2. Details showed Day 2 Rest while Resume showed Press A. Label
  template versus current schedule and surface the actual next assignment.
- WP3 P2. Keep setup actions reachable and explain how to retry beyond
  "Connection failed." Review placement of Back in assignment.
- Unverified for 04: screen reader, ordinary access, Light, enlarged text,
  real midnight rollover and saving obsolete drafts. External handoff
  not applicable. Repeat pending agreement. Later milestones unchanged.

### December 28 Skip and programs follow-up

Same Samsung Dev, Dark 100%, current Metro, F3, two fresh local demo accounts.
Single reviewer using ADB labels and screenshots. Evidence in
`.dev-tools/qa-sessions/fixes-04-dec28/evidence`.

- **O3 fixed in sampled Dev paths.** Welcome now opens over the mounted Home.
  Initial eligibility waits for history and banner state unless a draft takes
  precedence. Clean and interrupted Skip both opened choices from Get Started.
  Retry captures retained Home at the same position. Recheck Show me, Settings
  replay and ordinary access. Keep release timing separate.
- **WP1 partial verification.** On a seeded four-day run with yesterday pending,
  moving Day 1 to Day 2 replaced Loaded with a schedule warning. Resume flagged
  the old draft before opening it. Continue opened Day 2. Slot keys and stored
  edits stay intact. Missing programs and unknown schedules have distinct labels.
  A system alert interrupted the delete check. Repeat delete, check the removed
  label and reopen a separately parked workout before scoring.
- **WP2 verified.** Details showed Day 2 Press A above the template's Day 2
  Rest. Stop, resume preview and Resume today agreed on Day 2 Press A.
- **WP3 verified at standard size.** Compared Workout choices, My routines,
  setup, assignment and editor. Shared dark surfaces, fine rules and blue
  actions retained. Assignment Back now sits left. The adaptive footer kept
  Save, Start and validation visible at seven days. A Firestore route failure
  preserved the rename and displayed retry guidance. Retry saved PairTwo.
  Check enlarged text and compact landscape. Repeat score held for missing
  tasks above. Later accessibility and release milestones remain separate.
- TypeScript, 408 regression checks and 11 isolated Firestore persistence
  tests passed. Signed out via the Dev runtime while the system alert stayed
  visible. Removed both synthetic accounts, document trees and forwarding.

### December 28 programs repeat

**33/40**, up from 27. Single reviewer, cached Impeccable Nielsen rubric,
ADB labels and screenshots. Scores in rubric order 3/4/4/3/3/4/3/3/3/3.
Same Samsung Dev build, Metro, F3 Dark, fresh local demo account, 100% and
130% text. Reused the preceding run for Move, stop, resume and rename,
and unchanged baseline setup and assignment logic. Additional evidence in
`.dev-tools/qa-sessions/finish04-dec28/evidence`.

- **WP1 verified.** Parked two Press A drafts with different set counts.
  Cancel kept Pair. Delete emptied My programs and removed the run on the
  local server while preserving the routine. Resume and the editor labeled
  the linked one-set draft Program removed. Separate workout reopened both
  30 kg x 8 sets. No workout was posted. Saving an obsolete draft was not
  exercised. The removed-program hint still points to My programs.
- **WP2 verified.** The dated next assignment above the repeating template
  matched Continue. The earlier moved-day and stopped-run comparisons
  establish why both labels matter.
- **WP3 verified.** Compared Workout choices, My routines, the program
  sheet, details and editor. Shared dark rules and blue controls stayed
  legible. At 130% the portrait footer kept both actions visible. The
  compact landscape sheet scrolled through Day 7 to both actions and
  showed validation next to Save. Long lists still require scrolling.
- **Guide follow-up.** Show me opened Explore Lastrep. Finished the guide,
  reopened Welcome from Settings and used Skip. A loading indicator was
  visible on entry to replay. Ordinary access is gated on this Dev demo.
  No external handoff applies. TalkBack and release milestones remain open.
- Restored portrait and 100% text, verified sign-out, removed the demo
  account and tree, removed forwarding and closed QA.

### December 28 exercise selection and history

**06 baseline 26/40.** One reviewer manually applied the cached Impeccable
Nielsen rubric (2/3/3/3/3/3/2/3/1/3). ADB labels, screenshots and a temporary
Dev runtime failure simulation. Samsung SM-A516N, Android 13, Dev 1.0.1-dev
(1), current Metro JS, fresh local demo account, Dark 100%. F3 via the
Workout layout provider and Dev demo gate. Local evidence in
`.dev-tools/qa-sessions/exercise06-dec28/evidence`.

**Verified comparison.** Empty editor, Add exercise, populated cards,
inline Replace and history sheet shared dark surfaces, fine rules, blue
selection and compact sans labels. The full picker centers its title and
keeps Add count above the keyboard. Removable chips remained visible across
queries. Inline Replace keeps the target in context but the keyboard left
only one result visible and there was no clear button. The history sheet
groups strength summaries above the chart and scrolls to dated sets with
Close visible. The different containers suit their tasks.

**Verified tasks.** Selected Bench Press and an uncatalogued name, returned
with both, removed a chip on another visit and backed out without adding.
New history said no completed records. Four synthetic sessions showed Last
85 kg x 6 at RPE 8, latest estimated 102 kg, best 108 kg and a PR on the
90 kg set. Reused December 25 range and older-page checks and October
search coverage. Cancel and close preserved 43 kg. Confirmed replacement
with Leg Press reset that exercise and kept Bench Press unchanged.

- **E1 P2.** An unmatched query left a blank list with or without the
  keyboard. The separate Custom exercise field required retyping. Explain
  no results and offer explicit selection of the typed name without creating
  a duplicate or changing a filter silently.
- **E2 P2.** A one-shot rejection of the account-scoped selection write
  left Add (1) unchanged and produced an uncaught Dev warning. No in-app
  recovery message. Restored the method and retried successfully once.
  Handle failed writes in submitSelection, keep choices and prevent repeated
  submission while pending. No device outage was simulated.
- **E3 P2.** Replace confirmation warns of reset but omits both names.
  Identify source and destination and add a clear control to inline search.
  Keep the existing reset warning and Cancel behavior.

**Unverified.** Ordinary access, Light, enlarged text, full screen reader,
device offline and release. External handoff does not apply. Four records
remained before cleanup. Verified sign-out, removed demo user, document tree
and forwarding, and closed QA. See the repeat below for implementation and verification.

### December 28 exercise repeat

**06 repeat 34/40**, previously 26. One reviewer, manual Impeccable Nielsen
rubric (4/3/4/3/4/3/3/3/4/3), ADB labels, screenshots and targeted runtime
checks. No independent scoring. Same Samsung SM-A516N Android 13, F3 Dark
100%, Dev 1.0.1-dev (1), current Metro JS, fresh local Firebase demo user.
Also tested Light 100% on a clean Android 16 Medium Phone emulator with the
Dev APK repacked using local x86_64 libraries and a cached catalog fixture.
Final filter, stale results and retry checks on the Samsung with its own
catalog. Captures in `.dev-tools/qa-sessions/fix06-dec28/evidence`.

- **E1 fixed in sampled paths.** For Dumbbell Incline Row the previous
  907-entry snapshot ranked Seated Cable Rows fifth and Seated Cable Row
  35th. Replaying it returned one entry in fifth place. The phone catalog
  also put it fifth, reachable by a short scroll without Show more. Both
  typed spellings ranked it first and the one-arm alternative stayed distinct.
  Chest filter recovery kept the query. A miss in All allowed explicit
  custom selection without retyping. Back canceled a pending selection.
- **History verified.** Only six reviewed spelling pairs share lookup keys.
  Source names, stored routines and workouts are unchanged. Both row spellings
  contributed to Last (80 kg x 6), latest estimated strength (96 kg) and best
  (108 kg from 90 kg x 6). A 150 kg wide-grip record stayed separate.
  The custom lift showed no completed records. Reused December 25 older-page
  coverage and tested mixed names across pages in Vitest.
- **E2 fixed.** A one-shot local selection write rejection left both chips
  and a readable retry prompt above search. Retry added each exercise once.
  No duplicate workout records. This was a storage simulation.
- **E3 fixed.** The inline field cleared to initial suggestions. Confirmation
  named both lifts. Cancel preserved 43 kg. Replace loaded 80 kg x 6 and
  retained the adjacent custom lift.
- **Comparison and E4 P2, open.** The full picker kept its header action,
  removable chips, group controls and custom action visible above the keyboard.
  Light and Dark retained the editor typography and ruled rows. Inline Replace
  retained context, but the keyboard could cover all results for a low field.
  Dismissing the keyboard revealed them. Review focus scrolling separately.
- **Limits.** The sharing editor uses the same merged catalog, verified in
  source only. No external handoff. Ordinary access, enlarged text, full
  TalkBack, cold offline and release builds remain unverified here. TypeScript
  passed. Full Vitest run 1,206 passed and 108 skipped. Verified sign-out
  and removed both test users, trees, temporary forwarding and emulators.

### December 29 replacement keyboard and free access

**06 E4 fixed and verified on Android Dev.** The inline search now asks
the workout scroll view for space below the focused input. The existing
focus helper recomputes after keyboard and viewport changes. Short wide
windows place matches beside the field and filters. Notes keep their
original behavior. Native set editing, search ranking, saved records and
the sharing modal's own scrolling are unchanged.

- Samsung SM-A516N, Dev 1.0.1-dev, current Metro, Dark, disposable local
  demo user. Starting with the field at y=1465, focus moved it to y=779.
  Two complete rows were visible above the portrait keyboard. In landscape,
  the query, filters and first complete result fit above the keyboard.
- Singular and plural queries returned one Seated Cable Row entry.
  Tapping with the keyboard open reached confirmation. Cancel kept Dumbbell
  Incline Row, the 43 kg edit and the query. Cleared and retyped in landscape,
  confirmed Replace and returned to the editor with Seated Cable Row.
- Evidence in `.dev-tools/qa-sessions/e4-dec29/evidence` includes
  `finalPortrait.png`, `afterCancel.png`, `finalLandscape.png` and
  `replaced.png`. Restored portrait lock, signed out, verified demo user
  and tree removal, removed temporary forwarding and closed QA. Sharing
  editor, enlarged text, iOS and release builds were outside this sample.
  TypeScript passed. Vitest passed 1,207 tests with 108 skipped.
  The previous 34/40 score stands as a pre-fix observation.

**05 free-access comparison complete.** Reused the
[billing checks](beta-billing-preparation-checkpoint-2026-11-13.md) and
[Profile and Settings comparison](#december-25-body-sync-and-settings-review).
Current source shows display badges on the profile surfaces. Settings
explains free beta access and undecided pricing. The upgrade branch remains
disabled, the paywall redirects to Settings and the purchase function also
checks the flag. No active app caller of the legacy decision quota store
was found. Development overrides are Dev-only. No new free-access issue
found in these paths. No fresh Play or transaction test. Existing subscriber
management and restore remain separate from decisions on new offers.

### December 29 Build workout and assistant access

**07 targeted review.** Verified on Samsung SM-A516N, Lastrep Dev 1.0.1-dev,
current Metro, F3 Dark, 100% text, fresh local Firebase demo account with no
prior workouts. Single reviewer using the cached Impeccable Nielsen rubric,
ADB labels and screenshots. Used foreground-checked screenshot coordinates
when a UI dump timed out during the running timer. Local evidence in
`.dev-tools/qa-sessions/build07-dec29/evidence`. No new journey score.

- **Verified comparison.** The empty editor, focus and length sheets,
  populated editor and replacement dialog kept the same dark palette,
  readable type and blue selected states. The sheets dim the header and
  tabs. Horizontal focus choices extend past the edge. The centered dialog
  separates a red outlined Replace workout from Cancel and lists exercises
  and counts. The editor shows title and set progress. The explanation is
  buried inside setup beside controls for the next proposal.
- **Verified tasks.** Auto → Quick immediately populated an empty session
  with Upper Pull, nine sets and no invented starting weight on Barbell Row.
  Completed 43 kg × 8. Chest → Extended preview listed five exercises and
  warned that one completed set would be lost. Cancel kept the set and the
  running rest timer. Explicit replacement with Chest → Standard showed
  Bench Press and 0 of 14 sets. Started fresh, then resumed the parked
  Chest workout with 14 sets. No workout posted.
- **G1 P1, stale adjustment, source only.** In `workout/log.tsx`,
  `loadLatestDecision` checks the timestamp type but accepts prior dates.
  `recommendWorkout` passes the cached adjustment to progression. An old
  Pull back can still lower suggested weights for known lifts. The repeat
  banner shares this state. Read the current account's applicable plan
  when building, ignore expired or unrelated adjustments and test rollover,
  newer decisions, account changes and stale requests. No incorrect weight
  was observed on the fresh account.
- **G2 P2, misleading explanation, verified.** On a new account the
  explanation claimed use of performance, effort and today's decision.
  After parking Chest, a new empty editor still showed its 14-set summary
  (`fresh.png`, `freshSummary.png`). The summary is component state while
  draft usage is restored by slot. Scope explanations to the applied workout,
  describe only inputs used and distinguish the original plan from edits.
- **G3 P3, remembered preview, verified.** Cancel kept the workout but
  reopening showed Chest and Extended selected beside the Auto Quick
  summary (`reopen.png`, `remembered.png`). Length is persisted before
  confirmation. Propose remembering choices on application only.
- **Assistant access verified within Dev scope.** No assistant entry on
  Workout choices. Opening the direct assistant-draft link from Home
  returned to Workout choices. This demo build disables the feature before
  the pilot invitation check. No live pilot denial or connector handoff
  tested. Reuse the earlier pilot and Today's Plan evidence.
- **Unverified.** Removing local Firestore forwarding briefly still returned
  a preview. No delayed or failed read was established. The source checks
  account, draft, focus and edits before applying. Cover failure, retry and
  late responses with a controlled test during G1. Full TalkBack, device
  loss and Play remain at their milestones. Signed out, verified removal
  of the demo account and tree, removed forwarding and closed QA.

### December 29 Build workout follow-up

**07 G1–3 fixed.** Same Samsung Dev, F3 Dark 100%, new disposable local
demo account. Light 130% for the restored draft sheet. Single reviewer,
cached Impeccable rubric, ADB labels and screenshots. Evidence in
`.dev-tools/qa-sessions/fix07-dec29/evidence`. Targeted repeat, no new
journey score.

- **G1 verified.** Build uses its profile read and the repeat banner uses
  the existing account listener. Removed the extra focus read. A decision
  must match the local day and ordered normalized exercise names. In Chest
  Standard with synthetic Bench Press history of 100 kg × 8 at RPE 8,
  yesterday's Pull back left 100 kg. Today's matching plan gave 90 kg.
  Switching to Maintain during confirmation blocked replacement and kept
  90 kg. Rebuilding gave 100 kg. Compare `oldApplied.png`, `todayApplied.png`,
  `changed.png` and `retry.png`.
- **G2 verified.** The optional original recommendation belongs to the local
  draft and stays separate from feedback and saved workout data. Old drafts
  need no migration. Auto Quick explained missing loads without claiming
  prior history. Starting fresh showed no summary. Resume restored Chest
  Standard and its original 14 sets. Rebuilding with history explained
  the starting weights and only showed an adjustment when used.
- **G3 verified.** Canceling Chest Extended kept Auto Quick, a completed
  43 kg × 8 set and the active rest countdown. Confirmed replacement switched
  to Chest Standard. Length preferences are written only on application.
- **Comparison.** Editor, focus and length sheets and confirmation kept
  the original hierarchy and contrast. The original recommendation is now
  labeled separately from the proposed focus. After restart, Light 130%
  kept the summary and both actions visible. Separate P3 layout observation
  in `large.png` — the editor title behind the sheet split “Recommended”
  mid-word. Revisit with workout header layout.
- **Limits and cleanup.** Controlled unit tests covered local midnight,
  malformed and unrelated plans, delayed results, failed reads, retry and
  draft restoration. Actual network loss and midnight on device, repeat
  banner rendering and live account switching were outside the phone run.
  TypeScript passed. Vitest passed 1,211 tests with 108 skipped. Restored
  System appearance and 100% font scale, signed out, verified the demo tree
  and user were removed, removed temporary forwarding and closed QA.

### December 29 workout title and external sharing

Samsung SM-A516N, Android Dev 1.0.1-dev, current Metro, local Firebase demo
accounts. Single reviewer using the cached Nielsen rubric, foreground-checked
ADB labels and screenshots. Evidence in
`.dev-tools/qa-sessions/title08-dec29/evidence`. Targeted checks only.

**Workout title P3 fixed.** In the F3 editor the timer now shares the date
row. Chest (Recommended) and its pencil fit on one full-width line in Dark
portrait and landscape at 100% and 130%. Both controls were reachable in
each case. Opened title editing in portrait and started the timer in
enlarged landscape. The earlier 130% screenshot showed a split word.
The separate Set column label still wraps mid-word at 130% in portrait
(`large.png`). Revisit the table when adjusting enlarged text. Routine
and nonpilot layouts retain their previous behavior.

**08 verified recipient paths.** Reused [earlier link checks](workout-sharing-contract.md#october-27-deployment-and-live-verification).
Compared the current browser page in local headless Chrome at 360 px with
the Dev phone's Dark 100% link route, preview sheets and saved libraries.
Used the same synthetic links and local callable, with no hosted changes.

- The browser and native preview both showed the sender's saved username.
  Expanded the browser's Press day to verify Bench Press. The rest day
  stayed separate. Simulated a failed workout preview request and recovered
  with Retry. Malformed and revoked links withheld Open in Lastrep.
- Signed-out program preview → sign in → same program. Confirmed zero
  imports before Save. View in My programs opened Harbor Cycle and its
  two-day template. Repeat Save showed Already saved. One program and
  one independent routine existed. No program was started.
- Saving Harbor Push opened My routines with both the new workout copy
  and Harbor Day from the program. Repeat Save opened the existing Harbor
  Push preview with Already saved. Still two routines, one program and
  zero posted workouts. Home retained Chest (Recommended), 14 planned sets.
- The browser grouped days under the plan title. Native sheets retained
  the exercise details and a distinct primary action. The library used
  the pilot typography and blue actions. Android showed an unavailable
  page for malformed links. A revoked program could not be imported.

**Findings to discuss before changes**

- **S1 P2.** Revoked program showed Shared workout in the error sheet,
  with Open shared plan still offered behind it (`revokedReady.png`).
  The link route validates token format, while the sheet learns availability.
  Use Shared plan until the type is known. Show one unavailable state for
  permanent failures and retain Retry for transient failures.
- **S2 P3.** Browser program summary reads “1 routines” while native
  correctly uses “1 routine”. Use singular for one and test both counts.

**Limits.** Browser and Dev deep links tested separately. Production
HTTPS handoff, install and return on a current Play build remain release
checks. Some Dev transitions showed loading before the final destination.
No release latency conclusion. Device offline and spoken TalkBack checks
remain scheduled. TypeScript and 38 focused tests passed. Restored font
and rotation, signed out, verified both fixture accounts, data trees,
links and snapshots were removed, removed forwarding and closed QA.

### December 29 sharing and Set label follow-up

**S1, S2 and Set label fixed.** Targeted repeat on Samsung SM-A516N,
Lastrep Dev 1.0.1-dev, current Metro, Dark, local Firebase demo accounts.
One reviewer using ADB labels and screenshots plus local headless Chrome.
Evidence in `.dev-tools/qa-sessions/sharing08-fix/evidence`.

- **S1 verified.** Direct links report a missing snapshot to the landing
  page for that token. A revoked program while signed out showed one Link
  unavailable page with Go to sign in. Opening a different, valid program
  returned to its preview after sign-in. For a second link, a temporary
  request limit showed Shared plan and Retry. Retry recovered after clearing
  the fixture limit. Revoking that link before Save returned to Link
  unavailable with Go to Home. No Open, Retry or Save remained. The preview
  over Home after sign-in keeps errors in the sheet if no landing page is
  active. That specific error branch was inspected in source only.
- **S2 verified.** At 360 px, Chrome rendered “1 routine” and “2 routines”
  with expandable days, no horizontal overflow and no Open action for a
  revoked link. Local files and emulator responses only. No deployment.
- **Set verified.** The portrait Bench Press header fitted Set on one line
  at 100% and 130% without moving the input or completion columns. The
  label can shrink within its existing column. Compare `normal.png` and
  `large.png` with the prior title review's `large.png`.
- **Separate follow-up.** During cleanup after font changes, tapping the
  enabled Settings Sign out row did not show confirmation. Restarting Dev
  restored it. Cause unconfirmed. Recheck after a configuration change
  during the next disposable Settings pass.
- TypeScript passed. Focused tests passed 27, full Vitest passed 1,211
  with 108 skipped. Verified sign-out, original font and rotation, removal
  of demo accounts, data trees, links, snapshots and forwarding. QA closed.
  Spoken TalkBack and device-level connectivity remain separate milestones.

### December 29 Samsung TalkBack swipes

Partial milestone on Samsung Android 13, Lastrep Dev 1.0.1-dev (1),
local demo Firebase, 100% font. A temporary Android virtual touchscreen
sent right swipes with Samsung TalkBack on. A probe read accessibility
focus after each gesture. Direct shell swipes opened the keyboard and
were excluded. The user listened on the phone. These are sampled sequences.

- **Clear by ear.** Sign-in, Home, workout menu and program editor.
  Email and password each had a label stop and a field stop. Home header
  and five tabs followed visual order. Workout choices ran from Start
  workout through Workout history. Program name, Days, minus, 7, plus
  and Day 1 followed in order. Save and Start were sampled separately.
- **TB1, exercise selection.** Back, Add exercise, Add count, Search,
  All and Favorites followed in order. Each of the first two results led
  to a star with only an icon glyph. The user heard no favorite action.
  In `app/(tabs)/workout/add-exercise.tsx`, both favorite and exercise
  selection use different icons without accessible state. Give the star
  an exercise-specific action and expose each toggle's state. Verify both
  directions and the selected count by ear. Custom exercise led to Select.
- **TB2, set entry.** The title, exercise history and actions received
  focus. Set 1 traversed options, prior record, kg, reps, RPE and completion.
  The user heard “6–10, edit box” without RPE. `WorkoutExerciseCards` passes
  the range to the native row. `WorkoutSetListView.kt` sets the field hint
  to that range and its content description to “Set 1, RPE”. Check the spoken
  name with empty and populated values, RIR and routine targets after a fix.
  RIR and targets were not listened to in this pass.
- **Replacement.** Replace exercise, Close, Search to replace and All
  followed in order. Sit-Up led to Jackknife Sit-Up. No replacement applied.
- **Settings follow-up.** Changed font from 100% to 130% and back. Home
  showed the single-exercise draft. Reopened Settings, tapped Sign out once,
  saw confirmation and signed out. Earlier failure did not recur. Verified
  TalkBack off, phone permission and flags restored, font restored, temporary
  input device and forwarding removed, demo account and data deleted. QA closed.
- **Still open.** Finish swipe and listening samples for routines,
  workout save and history, nutrition, sleep, profile, Settings, calendar,
  sharing including 08, and health entry points. Reuse earlier activation
  evidence. Device-level offline recovery remains next. The ARM-only Dev
  APK failed to load React Native on x86_64 before testing. Use an x86_64
  Dev build for that pass. No release verification performed.

#### TB1 and TB2 implementation checkpoint

Resumed December 29 on the installed Samsung Dev build. Keep the earlier
listening results for sign-in, Home, the workout menu and program editor.
Welcome swipes reached the title, Skip introduction, supporting copy,
Show me and Skip. The user confirmed hearing the favorite control as
checked on the first exercise and unchecked on the second.
The user heard RPE on the empty field and confirmed the 6–10 range on a
slower replay. Done (“Set 1 completion”) clearly communicated the action
and unchecked state. Both reported defects passed the listening check.
Populated RPE, RIR and routine targets have no spoken confirmation.
Signed out, removed the disposable account, data and forwarding, and
verified TalkBack off and the phone permission restored.

- TB1 exercise and favorite checkboxes exposed independent checked states
  and exercise names. Verified all four combinations, Add count, removal
  label and checked then unchecked rows on Samsung with a disposable account.
- TB2 native effort accessibility hints include set, scale and range without
  changing visible hints. Focused nodes showed RPE 6–10 with empty text
  replaced by the named hint and entered 8 preserved. Switching to RIR
  showed 2 and an empty second row with named 0–4 hint. Restored RPE.
  Routine target speech remains unverified.
- TypeScript, native consistency, 113 focused tests and Dev ARM64 build
  passed. Full suite passed 1,211 with 108 skipped. Installed Dev only.
  Signed out, removed temporary account, data and forwarding, verified
  TalkBack off and phone permission restored.

### December 29 TalkBack speech display

Samsung TalkBack 13.5.02.8 on Android 13, Lastrep Dev, synthetic local
account. Developer settings already used VERBOSE. Filtered TalkBack process
logs did not yield the expected phrases. Under Advanced settings, Developer
settings, temporarily enable Display speech output. Capture the screen via
ADB about half a second after each virtual touchscreen gesture and compare
the overlay with accessibility focus. Check the full frame if the overlay
is long or clipped. Local scripts and examples are in
`.dev-tools/qa-sessions/speech-dec29/evidence`. Use the displayed text for
routine checks. It cannot establish pronunciation or audible interruptions.

- Calibrated against prior listening. The overlay identified both exercises
  and their checked and unchecked favorites. It gave the set number, RPE,
  6–10 and edit box, and identified the unchecked completion checkbox.
  After completing the set, the overlay announced checked.
- Swipes reached Finish after Sharing and Save as routine after Add exercise.
  The routine dialog exposed the name field, Cancel and Save. The workout
  dialog reported one of one set, optional title, edit box, Cancel and
  Save workout. The workout saved and Continue returned to Home.
- **TB3 before the fix.** Finish announced its button role. Add exercise and Save as
  routine announced only their names and list context. The two dialogs'
  Cancel and save actions also omitted the role. See the follow-up below.
- Remaining samples include history and calendar, nutrition, sleep, profile,
  Settings, sharing including 08 and health entry points. Reuse prior coverage.
  Signed out, removed demo data, account and forwarding. Verified TalkBack
  and Display speech output off, original phone permission restored and
  temporary input removed. Logging level unchanged.

### December 29 button roles and history

- **TB3 fixed and verified.** Added button roles to six touchables in
  `app/(tabs)/workout/log.tsx`. Handlers, disabled states and layout were
  unchanged. On Samsung Dev with a local demo account, direct focus set
  starting points and subsequent right swipes reached Add exercise, Save
  as routine, both Cancel controls, Save and Save workout. The TalkBack
  speech display identified all six as buttons. Canceled routine creation
  and saved a one-set workout. TypeScript and 21 focused tests passed.
  Full Vitest passed 1,211 with 108 skipped.
- **Calendar and workout history.** The workout history route opens Home's
  CalendarOverlay. Swipes covered Today, Close, month navigation, then
  December 28–30. The selected day announced today and one workout. Both
  neighboring dates reported zero. The day sheet reached Close, title,
  Edit details, expanded summary, exercise, set number and 10 reps.
- **Minor finding.** The expanded summary's announcement included the
  decorative chevron glyph from `src/home/WorkoutDay.tsx`. Its effect on
  pronunciation is unknown. Consider hiding that icon from accessibility
  while retaining the text, button role, expansion state and hint.
- Evidence under `.dev-tools/qa-sessions/tb3-dec29/evidence`. TalkBack
  volume was set to the user's requested minimum (1/15 while active).
  Media was restored to 7/15. Signed out, removed the local data, account,
  forwarding and temporary input. Verified original permission flags,
  TalkBack off and speech display off. Next are Nutrition and Sleep,
  then Profile, Settings, sharing including 08 and health entry points.

### December 29 history chevron, Nutrition and Sleep

Samsung Android 13, Lastrep Dev, disposable local demo. See the speech
display captures in `.dev-tools/qa-sessions/speech2-dec29/evidence`.
Direct focus established starting points. Right swipes tested the following
controls. Evidence covers displayed announcement text, not audio quality.

- **History fixed.** In `src/home/WorkoutDay.tsx`, the summary now uses its
  visible metrics and details as the accessible name. The decorative icon
  is excluded. Expanded and collapsed announcements retained the set count,
  time, duration, phase, button role and correct action hint with no glyph.
  TypeScript, eight focused history tests and full Vitest passed (1,211
  passed, 108 skipped).
- **TB4, Nutrition roles.** The three diary date controls, Search foods,
  Scan barcode, Enter food manually and the manual editor's Cancel and
  Add food omitted the button role. Confirmed in the Nutrition index,
  meal search and `ManualFoodEditor.tsx`. Breakfast, its options, Add food
  on the diary and disabled Add (0) on search announced correctly.
- **TB5, dates.** Choose diary date and Choose sleep date omitted the
  visible date. In `SleepEntryEditor.tsx`, the bedtime and wake date
  buttons also omitted their individual dates. Include each current date
  in its own control. The Sleep chart separately identified the selected
  day. Next sleep date correctly announced disabled on today.
- **TB6, empty inputs.** Focus on the manual name and Fat fields read
  placeholder examples without the field names. Check the remaining
  nutrient fields sharing the same renderer. Bedtime, wake time, duration
  and the planner wake input likewise announced examples alone. Bedtime
  and Wake time labels both preceded the two edit boxes. Verify names,
  units or format and entered values separately after any fix.
- Sleep target, Record sleep and Plan bedtime had button roles. Sleep times
  announced selected. Save session, Cancel, reminder switch off and Done
  were clear. No reminder, meal or sleep record was changed.
- TalkBack verified at 1/15 while active. Media lowered from 7 to 1/15
  after a loud shutdown announcement. The exact shutdown audio route is
  unconfirmed. Keep both low during future checks. Signed out, removed
  account, data, forwarding and temporary input. Verified original phone
  permission and flags, TalkBack off and speech display off.

### December 30 Nutrition, Sleep, Profile and Settings

Samsung Android 13, Lastrep Dev with current Metro JS and a disposable
local account. Direct focus set starting points for swipe sequences.
TalkBack speech display captures are under
`.dev-tools/qa-sessions/tb456-dec30/evidence`. This checks announcement
text, not pronunciation. Reuse earlier behavioral and activation evidence.

- **TB4 fixed.** All eight Nutrition actions announced button roles.
  Search foods also announced disabled with an empty query. Preserved
  handlers and enabled states.
- **TB5 fixed.** Diary and Sleep date buttons included Today and Dec 30.
  The diary label changed to Dec 29 after Previous. The sleep editor
  distinguished bedtime on Dec 29 from wake time on Dec 30. Next sleep
  date remained disabled on Today.
- **TB6 fixed.** Linked inputs to visible labels in ManualFoodEditor,
  SleepEntryEditor and BedtimePlanner. Empty name, nutrient, sleep time,
  duration and planner inputs identified their purpose and relevant units.
  The first filled calorie sample announced 375 and the example 420.
  Suppressing placeholders while populated left just 375 and Calories
  (kcal). The planner announced 06:30 and Wake time. Canceled entries.
- **Profile.** Swipe order covered Edit profile and Choose username through
  Health sync. The editor reached Bio, the save instructions, Done and Cancel.
  **TB7 open.** Username had two adjacent button stops for the same action.
  The identity editor uses ProfileRow in `src/profile/ProfileNotebookControls.tsx`,
  where both label and value invoke the same handler. Preserve touch targets
  and any separate help action when consolidating focus.
  **TB8 open.** The empty Bio input announced its example without the field
  name. ProfileField supplies a label prop but does not link the visible
  label. Check both empty and populated Bio. Preserve hidden-label callers.
- **Settings.** Appearance, rest alert and sound help, both enabled switches,
  Android notification settings, sharing help, sharing off, username state,
  App guide, Report a problem, Change password and Sign out read as expected.
  No settings toggled. This does not cover recipient or health flows.
- TypeScript passed. Focused tests passed 242 with 42 skipped. Full Vitest
  passed 1,211 with 108 skipped. Verified sign-out, demo account and data
  removal, no forwarding or virtual input, original phone permission flags,
  TalkBack and speech display off. Media and saved TalkBack volume are 1/15.
  QA closed. No deployment or release check.

### December 30 Edit profile, sharing and health

Samsung Android 13, Lastrep Dev, disposable local account, TalkBack
speech display at 1/15. Local evidence under
`.dev-tools/qa-sessions/tb78-dec30/evidence`.

- **TB7 fixed.** ProfileRow retains the label's tap handler but exposes
  the value button as the single combined action. Help stays separate.
  Swiping from Add photo reached one Username action and then Bio.
  Both sides still opened the username editor by touch.
- **TB8 fixed.** ProfileField links its visible label to the input.
  Hidden-label callers keep the prior fallback. Bio exposed its name
  with the empty example and again with DemoBio, without a competing
  placeholder. Canceled without saving. TypeScript passed, 106 Profile
  tests passed and full Vitest passed 1,211 with 108 skipped.
- **Health sync and Sharing.** Sleep, body composition and steps announced
  their off state, switch role and details-first hint. The connection help
  button was reachable. Inbox announced selected, Requests and Sent read as
  tabs, followed by the sharing-off explanation and Open settings. No health
  or sharing permissions changed. Reuse earlier populated Inbox evidence.
- **08 fixture.** Numeric reps in a synthetic set failed local snapshot
  parsing. Using the contract's string reps passed validation and returned
  HTTP 200 with both days. The failed preview does not establish an app
  defect. Removed both local fixtures, sender, recipient account and data,
  and closed the QA session. The evidence directory contains reusable scripts
  without generated credentials. For a fresh local fixture use `retry.cjs`
  and `openretry.py` in a new disposable session.
- USB approval restored. See the completed recipient check below.

### December 30 recipient preview

Samsung Android 13, Lastrep Dev, local demo Firebase, corrected synthetic
two-day program. TalkBack speech display captures are under
`.dev-tools/qa-sessions/recipient-dec30/evidence`. Direct focus established
starting points for swipe sequences. The sender and cycle summary read
correctly. The routine opened, read Bench Press and eight reps, and returned
to the program. Sign in to use this program and Save to My programs both
read as buttons. Sign-in returned to the same preview. No import or external
delivery. Reuse prior save checks. Play install and return remain separate.

- **TB9 fixed below.** In SharingProgramPreview the training day button announced
  only Day 1 and Training, omitting the visible Bench Press summary. The rest
  day split into two stops, “2” and “Rest”. Give each day one descriptive
  stop, retaining the button role only for days that open a routine.
- **TB10 fixed below.** SharingPlanPreview used the visual placeholder in the
  announcement “Set 1, — kg, 8 reps” when weights were excluded. Omit the
  absent load and its unit while retaining the set and reps. This is text
  evidence only. Dash pronunciation was not tested.
- **Offline follow-up.** After the prior USB interruption and removal of the
  disposable account, Dev still showed Home with profile not loaded. The
  first run logged Firestore 12.9.0 assertion 3c6b with
  `auth/network-request-failed`. It did not recur after a clean signed-out
  launch. Reproduce separately with an intact disposable account before
  attributing a cause. This is distinct from the earlier malformed fixture.
- Verified sign-out, removed the local user and data, synthetic sender,
  snapshot, link and forwarding. TalkBack and speech display off, phone
  permission and flags restored, temporary input removed, both volumes 1/15.
  QA closed.

### December 30 recipient fixes and offline recovery

- **TB9 and TB10 verified.** Samsung Android 13 Dev, local signed-out
  preview. TalkBack speech display showed “Day 1: Training, Bench Press,
  Button”, then “Day 2: Rest” as one stop without a button role, then the
  sign-in button. Opening the routine and swiping from Reps gave “Set 1,
  8 reps”. Visible cells and shared data are unchanged. Set labels skip
  absent measurements and targets and keep actual zeroes. TypeScript passed,
  sharing tests passed 69 with 8 skipped, full suite passed 1,212 with
  108 skipped. Speech display checks cover text and swipe order only.
  Restored TalkBack, speech display, permission flags and forwarding,
  retained both volumes at 1/15 and removed synthetic sharing data.
- **Device-level recovery passed for a warm workout.** Android 16 x86_64
  Dev on a disposable emulator with local demo Firebase over 10.0.2.2.
  Disabled public captive portal validation for the isolated network.
  Only Metro used ADB forwarding. Airplane mode removed the default
  network and the Firebase host became unreachable. The offline banner
  appeared. Save failed with Firestore unavailable. Local storage retained
  the completed 40 kg × 10 Bench Press set and workout ID. Zero workouts
  existed after reconnect until one manual retry wrote one matching ID
  and cleared the set from the active draft. During a second outage the
  calendar opened the saved workout with one set and 400 kg volume.
  Still one server workout after reconnect. No 3c6b assertion or auth
  network failure observed with the account intact. This does not resolve
  the earlier interrupted session with a deleted account. Cold starts,
  extended outages, Samsung network behavior and release remain separate.
- **Offline save wording fixed below.** The finish dialog hides the offline
  banner. The failure only asks the user to try again. Consider explaining
  that the workout is still on this device and to reconnect before retrying
  when offline. Keep unrelated failures separate.
- Signed out, removed the local user and data, restored network settings
  and removed forwarding. Windows reported crashpad_handler.exe exception
  0x80000003 during emulator shutdown. Its parent chain led to the test
  emulator. Investigate before another local emulator session. Evidence
  under `.dev-tools/qa-sessions/verify-dec30/evidence`.

### December 30 offline save message and emulator shutdown

The workout log now shows “Your workout is still on this device.
Reconnect and try again.” for recognized network failures after the
local write succeeds and before the remote save completes. Other errors
retain the generic message. A change of account suppresses the stale
failure dialog. No changes to storage, save IDs or retry behavior.
The draft suite passed 13 tests, TypeScript passed and full Vitest passed
1,215 with 108 skipped. Reuse the device recovery evidence above. Check
the new wording once during the next scheduled Android workout pass.

Windows recorded the same crashpad_handler.exe exception and address
on December 29 and 30. The December 30 process tree led to the Android
emulator. No crash dump was available in its local report database.
Emulator 36.5.10 confirmed `-crash-report-mode disabled` in a help-only
invocation. Use that flag for the next disposable Windows emulator
session and check shutdown for recurrence. This disables emulator crash
reporting for that launch only. The underlying cause and effectiveness
during shutdown remain unverified. No global settings changed.

### December 30 external reset delivery

The tester registered a dedicated email/password account on Play v60.
That build lacks Forgot password. Samsung Dev connected to production
Firebase with temporary in-memory auth after a previous production
session resurfaced on the initial switch. The tester confirmed the
reset email arrived in Gmail. The link opened Firebase's hosted reset
form in a desktop browser for the expected account. The tester submitted
a new password and saw “Password changed”. The tester returned to Samsung
Dev and reached Home with the new password. Verified sign-out, stopped the
temporary production connection and verified the signed-out local demo.
QA closed. Expiry remains open. Use a fresh unused link, since previously
issued links may already be invalid after the successful password change.

**Branding finding for discussion.** The email uses lowercase “lastrep”.
The hosted form shows the account and a generic Save button with no
Lastrep identity or visible password requirements before typing.
The success page says the new password can be used but does not name
Lastrep or direct the user back to the app. Consider “Open Lastrep on
your phone and sign in with your new password.”

### December 30 branded reset

Local implementation only. The new account-action.html uses the existing
wordmark, fonts, paper and dark palette. It checks the link before displaying
the form, explains the six-character minimum and directs the user back to
Lastrep after success. Firebase Auth REST uses the project's Hosting init
configuration. Only this page adds the Identity Toolkit connection to CSP.
Other email actions go to the original Firebase handler because the
[action URL is shared](https://firebase.google.com/docs/auth/custom-email-handler).

Nine focused tests passed. Local Chromium mobile preview and Auth emulator
covered short input, reset, sign-in and rejection of reuse. Expiry was
simulated. Hosting init metadata was stubbed and Windows URL separators
normalized in the local harness. Test account removed and session closed.
Full regression suite and live verification pending. Preview in
`.dev-tools/qa-sessions/reset-web-dec30/evidence/reset-preview.png`.

Before rollout, review unrelated Hosting changes including sharing.mjs,
back up current template and URL and obtain approval. Publish the page
first on the lastrep site, verify headers, init metadata and routing,
then apply the [template and action URL](password-reset-template.json)
in Firebase Auth. Check other email actions, fresh Gmail reset, return
and unused link expiry. Restore the old action URL and template first
if rollback is needed. Keep the page available for outstanding links.

### December 30 reset rollout review

Read-only production review confirmed project lastrep-ebac5, site lastrep,
Hosting init metadata and the default Firebase account action URL. Live
version 51610d57a2878adb did not include the new page. Matched all 27 site
files against live compressed hashes, including byte comparisons for the
two policy pages. Existing rewrites and headers matched. An isolated
Hosting copy keeps the live sharing.mjs, excluding the uncommitted sender
and routine-count changes. Four reset files and the route-specific CSP
are the only additions. Previous template and callback, proposed settings,
manifest and isolated release are in ignored local QA evidence under
`.dev-tools/qa-sessions/reset-review-dec30/evidence`. Recheck live version
and template before applying. Never publish the evidence directory.

Full Vitest passed 1,224 with 108 skipped. TypeScript passed. Repository
lint failed on react-hooks/refs in add-exercise.tsx at line 240 plus seven
Home and Workout warnings. These app changes are outside the static site
package. Resolved in the [December 30 lint follow-up](#december-30-lint-follow-up).

### December 30 reset Hosting release

Approved Hosting and Auth rollout. Rechecked live version, old template,
callback and all 27 original assets before the isolated Hosting deployment.
Published lastrep version 1f54a9981f09666c with 31 public files. Verified
the four new files, page-specific CSP, no-store and no-referrer headers,
Hosting init project, homepage, sharing script, policy pages and Android
asset links. The live page cleared the query string and displayed recovery
instructions after Firebase rejected a synthetic invalid code. A synthetic
verification link routed to the original Firebase handler, intercepted at
the destination. No actual verification email or expired link tested.

Firebase Auth returned HTTP 400 EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED on the
combined update and independently on the callback and reset template.
Readback confirmed the original callback and template remained active.
The hosted page is available but absent from new reset emails. No change
to the app, mail provider, account data or other email templates. The
[support request](firebase-reset-support.md) was drafted and never sent.

### December 30 reset branding decision

Keep Firebase’s working default email and hosted handler. Skip Support.
Keep the published custom page inactive. Revisit customization if Firebase
allows the changes or Lastrep independently needs another email service.
Branding is outside the release gates.

Verified that Google sign-in is enabled, both reset email fields use
`%APP_NAME%`, and the default action URL remains configured. Updated only
the Google Auth Platform app name from “lastrep” to “Lastrep” and confirmed
it after reloading the project’s Branding page. OAuth publishing status
remained Testing. The [Firebase placeholder rules](https://firebase.google.com/docs/auth/customize-auth-emails)
indicate the public-facing OAuth name supplies the email value. Firebase
accepted the December 30 reset request at 11:41 KST. The tester confirmed
“Lastrep” in the subject and body of the delivered email. Capitalization
passed. The unused-link expiry check remains open.

### December 30 lint follow-up

Resolved the Exercise selection lint error and seven Home and Workout
warnings. The empty search state now passes an element directly to the
list. Custom selection still checks the submission guard on press.
Home keeps history in kcal and derives rounded chart points for the
selected unit so switching units updates the chart without another fetch.
Workout's profile subscription depends on the auth instance and active
user and retains its stale-account check. Consolidated duplicate imports
and removed an unused import.

Focused tests passed 135, including unit conversion, missing days and
recorded zeroes. Full Vitest passed 1,225 with 108 skipped. Repository
lint, TypeScript and whitespace checks passed. No device or release
verification in this pass.

### December 30 release responsiveness

Samsung SM-A516N, Android 13, dark mode, default font scale. Local
DevRelease with Hermes and R8, separate package, test signing and local
Firebase emulators. These samples do not establish Play behavior or
production network latency. Cold activity launches took 1,804 ms after
install and 842 and 944 ms after clearing QA data. Activity launch time
does not measure readiness for input.

Phone timestamps bracket each injected tap. Ranges use both ends of that
interval against recorded frames with fully visible content.

| O3 run | Skip to Home | Start workout tap after Home | Tap to workout choices |
| --- | --- | --- | --- |
| Clean | 451–535 ms | Separate recording | 425–548 ms |
| Clean, early tap | 470–558 ms | 142–254 ms | 321–433 ms |
| Retry, early tap | 487–594 ms | 124–235 ms | 339–450 ms |

Get Started and Start workout appeared together with stable button bounds.
No empty Home appeared. One tap opened the expected choices each time.
These samples establish successful early taps without locating the first
possible tap. Interrupting Firestore left onboarding incomplete and showed
the reconnect message. Retry completed onboarding after reconnection.

Exercise names became readable 926–1,044 ms after Add exercise and
864–974 ms on reopening. With recording off, Android flagged 1 of 31
frames as janky (95th percentile 27 ms). Frame statistics alone cannot
measure the wait before rendering or establish recording overhead.
Profile tap, navigation, catalog preparation and first row display before
choosing a fix. A custom search selection showed Add (1) and disabled
Already selected. Back exited without adding it.

Local evidence in `.dev-tools/qa-sessions/o3-release-dec30/evidence`
includes tap times, frame sheets and frame statistics. Removed all three
disposable accounts and their data, QA package, proxy, reverse routes and
temporary build files. Existing Dev and production apps remained installed.

### December 30 exercise picker performance

Follow-up to [release responsiveness](#december-30-release-responsiveness).
The workout editor and Add exercise picker both merged and indexed the
same public catalog. They now reuse the result by provider array identity.
Empty and missing data share a built-in fallback. A refreshed array gets
a fresh index, and a weak key lets obsolete snapshots be collected.
Keep provider snapshots immutable. No user data enters the cache.
Search ranking, record identity, storage and selection behavior are unchanged.

Samsung SM-A516N, separate DevRelease package, local Firebase, same
disposable user and loaded public catalog. Temporary markers in both
builds measured the first opening and two reopens without recording.

| Interval in ms | Before | After |
| --- | --- | --- |
| First render entry through index lookup | 419, 423, 405 | 0.7, 0.7, 0.6 |
| Press handler to first row layout | 666, 672, 647 | 274, 268, 274 |

Median layout time fell 59%. This excludes touch dispatch and the rest
of the transition. A separate recorded reopen showed readable names
421–536 ms after the tap, previously 864–974 ms. The timing range brackets
the input command. These samples do not establish a 500 ms upper bound
or measure first download, production or other devices.

The phone retained a favorite across reopening, filtered favorites, and
returned Seated Cable Row for the plural query. The 110 focused tests,
TypeScript and lint passed. Full Vitest passed 1,227 with 108 skipped.
Removed the QA install, demo user and data, and temporary reverse routes.
Local timings and frames are in `.dev-tools/qa-sessions/picker-dec30/evidence`.

### December 30 release readiness

Focused review against local main at `64c9151` on `fix/auth-form-switch`.
The working tree included 115 changed tracked files and 62 untracked paths.
The findings below also exist on main. They are code paths identified by
inspection. No personal device storage was read and no account leak or
loss was observed in the device samples.

1. **Account isolation.** When a UID has no saved values, the
   [picker](../app/%28tabs%29/workout/add-exercise.tsx#L107) and
   [editor](../app/%28tabs%29/workout/log.tsx#L1123) read ownerless legacy
   favorites. The [rest preference loader](../app/%28tabs%29/workout/log.tsx#L1307)
   does the same. The editor can then copy another person's preferences
   into the current account. Recommend leaving unowned data untouched and
   using scoped keys only. Older users without scoped values would need to
   reselect favorites and rest times. Workouts and drafts are separate.
2. **Failed reads.** The editor resets state on a storage or parsing error
   and marks the UID hydrated in both finally blocks. The effects at
   lines 1290 and 1341 can then persist empty values. Mark successful reads
   explicitly, ignore stale results and avoid writing during initialization.
   Verify two UIDs, legacy-only data, failed reads, malformed values, retry,
   rapid account changes and persistence after deliberate edits.

Other areas sampled included draft slot and program assignment checks,
account changes in meal selection and sharing, password reauthentication,
health import eligibility, native reminder ownership and the public exercise
index. The native templates match the corresponding Android files after
package substitution. The pilot gate currently accepts only 58–60.
Purchases remain disabled. No new Premium decision is needed.

Reuse the [latest test results](#december-30-exercise-picker-performance).
Android native verification, local Expo web export and tracked diff
whitespace checks passed. Full CI and Play verification remain open.
The earlier sleep check restored a wake time with reminders off. It does
not establish delivery. See the [release checklist](#next-closed-test)
for missing device, build and sign-off evidence. The [tracker](review-tracker.md)
retains narrower coverage limits and separate live backend work.

### December 30 workout preferences

Closed both [release review findings](#december-30-release-readiness) in code.
The workout stack now shares favorites between editor and picker. The
editor also uses the same account-scoped storage logic for rest times.
Existing UID keys are unchanged. Ownerless values stay untouched. Users
who only have those values will need to select their preferences again.
Rest Off (zero) survives a reload. Routine-specific rest times stay separate.

Initialization never writes. A failed or malformed read blocks edits to
that preference and retries on focus or an attempted edit. A persistent
malformed value stays protected and has no automatic repair. Accepted
writes finish in order on the original key. Returning to that account
waits for pending writes. A failed final save restores the last saved
preference and reports the failure.

Eleven synthetic storage tests cover two accounts, returning during a
write, stale reads, signed-out access, aliases, deliberate edits, zero,
malformed data, retry and rollback. Full Vitest passed 1,238 with 108
skipped. TypeScript, lint and Expo web export passed. No Android run of
these changes yet. The earlier picker measurements predate this fix.

### December 30 Android verification

Android 16 x86_64 Dev, disposable emulator, two synthetic accounts and
local demo Firebase. The connected Samsung was not used for these tests.

- **Workout preferences passed.** Marked 3/4 Sit-Up in the picker,
  confirmed the favorite in the editor and removed it there. The picker
  reflected the removal. Set it again and selected rest Off. After reboot
  and sign-out, B saw no favorite and the default 90 seconds. B saved 60.
  Returning to A showed the favorite, Off selected and 00:00. Separate UID
  keys retained A's zero and B's 60. Reuse the [storage failure tests](#december-30-workout-preferences).
- **Offline message passed.** Airplane mode removed the emulator's default
  network. Save displayed “Your workout is still on this device. Reconnect
  and try again.” Local storage retained one completed set. Restored the
  network and retried once. The save succeeded with one server workout.
- **Bedtime passed with notifications and exact alarms allowed.** With
  wake 21:14, target seven hours and lead 30 minutes, the background
  reminder appeared at 13:44 for 14:14 bedtime. Android scheduled the
  following day. Disabling cleared both the notification and pending alarm.
  Re-enabled and rebooted. The boot receiver restored the next exact alarm
  before opening Lastrep. Sign-out removed it and cleared the owner. B
  and returning A had no enabled reminder. Inexact scheduling, permission
  denial, Samsung power management and Play behavior remain unverified.
- **Environment.** System UI briefly stopped responding during the emulator
  reboot. Windows recorded no new crashpad_handler.exe event with emulator
  crash reporting disabled. During shutdown Windows logged event 1000 for
  the matching qemu-system-x86_64-headless.exe process in ucrtbase.dll,
  exception 0xc0000409. A local Windows dump exists. Cause unresolved.
  Prefer a physical device for non-disruptive checks and investigate
  shutdown before further disposable Windows emulator runs.
- Verified removal of both demo accounts and data, temporary forwarding,
  QA app and build files. Emulator and temporary Metro exited. Local
  evidence in `.dev-tools/qa-sessions/android-followup-dec30/evidence`.
  No new Lastrep blocker observed in these samples. Outstanding gates are
  in the [closed test checklist](#next-closed-test).

### December 30 Play and EAS version check

Read-only check at approximately 14:00 KST for Lastrep
(`com.kjeehwan.lastrep`, Expo `@kjeehwan/lastrep`). Play Console showed
production 60 (1.0.1) available on Google Play at 100% rollout from
December 21, 2026. Closed Alpha was at 60 and internal testing at 56.
Open testing had not started. All app bundles showed 60 as the highest
upload. No higher draft or pending release was visible in the track
listings or Publishing overview.

`eas.cmd build:version:get --platform android --profile production --non-interactive`
returned 60. Candidate 61 is unreserved. No pilot gate, release or
counter changed. Follow [local version coordination](local-production-builds.md)
if building locally. The working tree changes are outside the v60 evidence.

### December 30 v61 redesign and local checks

The agreed v61 closed test includes every signed-in tester. Play controls
distribution. The app checks build code, package, Firebase project, current
account and emulator state. Builds 58–60 retain the account restriction.
Unlisted codes still use the prior layout. Explicitly decide whether to
carry the redesign forward before building a different code. There is no
remote switch. A rollback needs a replacement build.

The root layout supplies the palette to Home, Workout, Nutrition, Sleep,
Profile, Settings, onboarding welcome and related dialogs. This includes
layout-specific behavior such as the Home schedule and meal reordering.
The workout editor retains its existing routine and completion conditions.
Assistant invitations, billing and data access are independent. No change
to v60 distribution or stored user data.

Local Windows verification used an isolated copy of 1,178 tracked and
untracked source paths against main at `64c9151`. All matched after checks
and before this documentation update. Included new modules, native
templates, hosting files and tests. Reuse the [risk review](#december-30-release-readiness)
and [Android results](#december-30-android-verification).

- Clean installs, compatibility patches, backend compilation, lint,
  TypeScript, Android native verification and web export passed. Reordered
  an import and removed an unused Home memo dependency. Converted points
  already change with the energy unit.
- Eleven appearance tests passed. The first full run had a legacy fallback
  timeout and a mock call-count failure during concurrent checks. Focused
  rerun passed 31. Full rerun passed 1,241 with 108 skipped without changing
  test assertions or timeouts.
- Firebase boundary runner passed 107 with no skips. Two sharing rules
  tests outside its filename discovery passed separately. Consider adding
  `src/sharing/sharingRules.test.ts` to that runner. Assistant connector
  passed five with no skips using temporary localhost port substitutions
  in the test copy because the default ports were occupied.
- Local evidence in `.dev-tools/qa-sessions/v61-ci-dec30/evidence`.
  Hosted CI, fresh production preflight, signed bundle and distribution
  checks remain open. No version reservation, upload or promotion.

### Verification milestones

The [live milestone checklist](review-tracker.md#verification-milestones)
uses the coverage matrix above and the dated evidence below.

### Impeccable review inventory

December 26 reconciliation of current routes and callers, local Impeccable
report targets and the dated notes below, with follow-ups through December 28.
These stable IDs and task descriptions preserve the original scope. Use the
[tracker](review-tracker.md) for current order and later dispositions.

Follow the [screen review workflow](training-notebook-design.md#screen-review-workflow).
For each ID record baseline → prioritized findings → agreed fixes → Android
verification → repeat critique. Compare the entry and adjacent screens on
the same account and presentation. Log the task, actual tool or fallback,
build, device, theme, text scale, failure and recovery evidence. Agree on
scope before edits. Repeat the original and adjacent tasks and give each
finding a disposition. Scores are descriptive. A dash means this inventory
has no entry for that stage. Earlier task-level verification may still apply.

| ID and journey | Baseline task and implementation boundary | Baseline / findings | Agreed fixes | Android | Repeat |
| --- | --- | --- | --- | --- | --- |
| 01 Authentication | Signed-out launch → Sign up ↔ Sign in via `AuthNotebookForm`. Check keyboard, visibility, invalid input, duplicate account, Google cancellation, retry, Back and returning sign-in. [Migration checks](auth-notebook-migration.md) predate this review. | 27/40, F1–F4 | F1–F4 implemented | Dev emulator | 35 → 36/40, external handoff pending |
| 02 Onboarding | Follow `resolveOnboardingDestination` into `WelcomeScreen`. Start or skip, interrupt, resume a real task, finish and reopen App guide from Settings. Compare a returning account. [Earlier phone review](app-guide-phone-review-2026-11-23.md) spans several revisions. Legacy steps and practice redirect to Welcome. | 29/40, O1–O2 | O1–O2 implemented | Dev emulator | 36/40, O3 follow-up |
| 03 Routine management | Workout choices → My routines and builder in `workout/log.tsx`. Create from empty and from a session, preview, edit, load over a draft, cancel, update on finish and delete. Verify saved and in-progress work separately. | 23/40, R1–R3 | R1–R3 implemented | Dev emulator | 34/40, phone pending |
| 04 Workout programs | Home and Workout → `WorkoutProgramPanel`. Build, assign routines and rest days, schedule, start, miss a day, resume, edit, stop and delete. Check conflicts with a parked workout. The two reports keyed to this file reviewed the main menu. See [earlier program checks](workout-programs-native-review.md). | 27/40, WP1–3 | Implemented | Dev phone | 33/40, [repeat](#december-28-programs-repeat) |
| 05 Premium and paywall | Compare Profile access with Settings → Beta access. `NEW_PURCHASES_ENABLED` is false and `app/paywall.tsx` redirects to Settings. Review messaging and redirect now. Non-Dev builds still offer Manage subscription and Restore purchases for existing customers. Check those with Play test access. Offers and new purchase or cancellation flows need an enabled test build. | — | — | — | — |
| 06 Exercise selection and history | Logger → Add exercise, search, custom creation, replace and return. Compare Last, history, chart, PR and older pages for new and established lifts. The December 25 correction tested data retrieval. Calendar covers whole workouts. | 26/40, E1–3 | Implemented | Dev phone and emulator | [34/40](#december-28-exercise-repeat), E4 open |
| 07 Guidance and assistant drafts | Compare local recommendations and deterministic Today's Plan (`useWorkoutTodayPlan`) through review, Apply, Undo and stale edits. Separately follow eligible accounts into `workout/assistant-draft`, connection, revision, save or discard. Check unavailable access. The old AI route redirects to the logger. | — | — | — | — |
| 08 External sharing recipient | Open synthetic hosted workout and program links in a browser, with and without the app. Follow `w/[token]` → shared workout, sign-in return, preview, save twice and locate the copy. Try invalid, revoked and expired links. Compare [web preview](sharing-web-preview.md) with native outcomes. Inbox coverage starts inside Lastrep. | — | — | — | — |

**Reviewed journeys** — Baseline and repeat evidence, out of 40. Keep the
dated follow-ups below for individual fixes and limits. Revisit nested tasks
such as timer, Finish, meal entry, body entry and account actions with their
parent when affected. Parent scores cover only the tasks actually observed.

| Journey | Baseline → repeat | Scope and evidence |
| --- | --- | --- |
| Workout menu | 23 → 30 | December 12–14 main Workout page, separate from program management |
| Workout logging | 24 → 32 | F2 → F3, December 22 follow-up and timer wording |
| Home and recovery | 23 → 31 | [Pilot](training-notebook-design.md#home-and-workout-pilot-december-21) and December 22 draft and averages follow-up |
| Nutrition | 22 → 32 | Diary B, food logging, recorded days and pending selections |
| Sleep | 27 → 31 | Journal B, date selection, manual time and reminder follow-ups |
| Profile | 25 → 31 | December 23–25 Profile B and edit checks |
| Settings | 29 → 28 → 31 | December 25 expanded comparison and pilot follow-up |
| Calendar and workout history | 21 → 32 | December 25 saved workout review |
| Sharing and Inbox | 25 → 32 | December 25–26 populated, offline and account-switch checks |
| Health connection | 24 → 31 | [Steps 1–5 complete on Android Dev](#december-26-health-connection-closeout). Source comparison and Play first use remain separate. |

Count redirect aliases once. The hidden Community tab, development billing
tools and unused template routes have no ordinary entry in this review.

### December 26 authentication baseline

**01 · 27/40 at baseline.** One reviewer, cached Impeccable
native critique and Nielsen rubric, local snapshot for `AuthNotebookForm`.
Android 16 phone emulator, x86_64 Lastrep Dev 1.0.1-dev (1), current Metro JS,
disposable local Firebase account. Light at 100% and 150%. ADB label checks
and screenshots. Scores in rubric order were 3, 4, 2, 3, 2, 3, 2, 4, 2, 2.

Sign up and Sign in shared the wordmark, paper, serif heading, labeled fields,
spacing and primary button. Welcome kept the hierarchy over Home. Empty email
and short password gave inline errors. The keyboard left the password and
length error visible at 100%. Correction reached Welcome and Skip opened Home.
At 150%, duplicate feedback wrapped above Sign up with Sign in still reachable.
An incorrect password retained the fields. After resetting the synthetic
password in the Auth emulator, retry opened Home. Back returned to the launcher.

| Finding | Observed friction | Proposed scope |
| --- | --- | --- |
| F1 P1 | Reveal password → Sign in → Create an account → Back twice exposed the original password again. | Mask on leaving the screen and on backgrounding. Test both modes. |
| F2 P2 | Both links push routes. A second blank Sign up hid the original form and its error until Back twice. | Bound the switch to one pair and preserve the entry destination, including shared links. |
| F3 P2 | Duplicate registration suggested signing in, then Sign in required retyping the address. | Retain only the email across modes in memory. Keep credentials out of navigation parameters. |
| F4 P2 | Incorrect credentials offered no recovery or help beyond retry. | Decide password recovery separately from navigation fixes. |

41 focused auth and onboarding tests passed. Removed the test account and
document, closed the emulator and restored the original phone APK output.
Google chooser cancellation, offline retry, dark mode, TalkBack, physical phone
and Play were unchecked this round. Welcome and Skip cover only entry into 02.

### December 26 authentication follow-up

**01 · 35/40.** Same reviewer and Impeccable 4.13.8 native rubric, Android 16
x86_64 Dev emulator, local Firebase fixture. Scores in order were 4, 4, 4, 4,
4, 4, 3, 4, 2, 2. Both entry routes now mount `AuthScreen`. The mode stays
local to the route, so the original caller remains beneath it. No credentials
enter navigation parameters. The existing provider and onboarding decisions
share one session handler.

- F1 fixed in exercised paths. Light 100% showed a revealed password masked
  after Home and resume. Switching modes cleared the password and error.
- F2 fixed. Repeated switches and Back returned to one clean entry form,
  then the launcher. F3 fixed. Duplicate registration → Sign in retained the
  email in both directions and on Back.
- Dark 150% kept the same fields and reachable actions. Email sign-in with
  a disposable Auth account without a profile reached Welcome. Google,
  external link return, offline, TalkBack, physical phone and Play remain unchecked.
- F4 open. Consider a reset link from Sign in and a separate Settings change
  after reauthentication for password accounts. Never email a password.
- TypeScript and focused lint passed. After a wordmark timeout during concurrent
  emulator work, the full suite passed with three workers, 1,192 passed and
  105 skipped. Removed the local fixture and restored the phone APK output.

### December 26 authentication design comparison

**Verified on Android Dev.** Same reviewer, Impeccable 4.13.8 native rubric,
ADB labels and screenshots. Android 16 x86_64 Dev 1.0.1-dev (1), local
Firebase emulator, Light 100%. Followed one disposable registration from
signed-out entry through Welcome and Skip to Home, Settings, Profile, Workout
choices, Nutrition and Sleep. Reused the earlier Sign in and dark captures.
The Workout menu comparison does not cover the active set editor.

- **Verified hierarchy and layout.** Sign up and Welcome have 26-point Source
  Serif 4 headings, Source Sans 3 body text, warm paper, ink buttons and
  20-unit insets. Full-width fields and actions align. No tabs on signed-out
  forms and a focused modal on Welcome are intentional. Pilot destinations
  use tighter grouped rows, semibold sans headings, navy text and blue actions.
  Settings groups and Profile summaries share the pilot hierarchy. Nutrition
  and Sleep emphasize daily totals and dates. Workout choices use ruled rows.
- **Unresolved visual transition.** Signed-out entry has no pilot identity.
  After registration, `/onboarding/welcome` still sits outside the root pilot
  route list. Welcome and its embedded Home show the base serif design and
  ink actions. Skip switches to the pilot Home layout and blue Start workout.
  That change of layout behind the dialog is visible. Decide whether Welcome
  should inherit the eligible account palette and Home before changing it.
  No app-wide palette decision or production gate change here.
- **Limits.** The earlier 35/40 describes the auth tasks on that build.
  It does not certify pilot consistency. Ordinary signed-in styling was
  inspected in source only. The Dev demo account automatically gets the pilot.

### December 26 password management and repeat review

**01 · 36/40 for native tasks.** Same reviewer, cached Impeccable 4.13.8
native rubric, Android 16 x86_64 Dev 1.0.1-dev (1), local Firebase emulators.
Light 100% and Dark 150%. Scores 4, 4, 4, 3, 4, 4, 3, 4, 3, 3.

- **Verified design.** Compared Sign in with Sign up, reset and Welcome, and
  Settings with Account actions and Change password. Recovery uses the base
  accent below the solid Sign in action. The Settings dialog inherits pilot
  typography and colors. Both use labeled notebook fields and a scrollable
  card. At 150% the keyboard initially covered actions. After using the shared
  keyboard-aware frame, the focused confirmation and both actions fit.
  F5, the signed-in visual transition, is tracked as O2 below.
- **Verified tasks.** Reused F1–F3 switch and background evidence. F4 now
  offers a Firebase reset link. Cancel, invalid email, email carryover and
  matching registered/unknown confirmation were checked. The Auth emulator
  accepted the code once and rejected reuse. Signing in with the reset
  password reached Home. Settings rejected incorrect current credentials,
  supported cancellation and confirmed a change followed by successful sign-in.
  Rapid ADB input transposed synthetic characters in one field. Paced input
  passed. Retest rapid typing and autofill on a phone.
- **Code and tests.** Existing Firebase Auth only. No new password storage,
  Firestore data, third-party transfer or navigation parameters. Reviewed
  `doc/privacy.md` and the hosted policy source for existing account and
  authentication coverage. Tests cover linked and Google-only providers,
  validation, service errors, session replacement and sign-out during
  reauthentication. TypeScript and lint passed with six existing Home and
  Workout warnings. Full suite 1,199 passed, 105 skipped.
- **Unverified.** Real inbox, hosted reset page, expired link and mail-client
  return, Google chooser, live Google-only account, offline device, TalkBack,
  phone and Play. No live Play Console declaration check. Before rollout,
  repeat the external handoff with a disposable account and uncoached tester.

### December 26 Welcome and live guide baseline

**02 · 29/40.** Same native reviewer and conditions as 01 above. Scores
2, 4, 4, 2, 2, 3, 3, 3, 2, 4. Local snapshots for both reviews.

- **Verified tasks.** Fresh registration → Skip → Home, returning sign-in,
  Settings → App guide → Show me, topic selection, tab interruption and
  return, empty routine builder, Dismiss tip, Finish and Back. A separate
  clean registration used Show me → Explore Home and recovery → Finish.
  The chooser scrolled to the last topic at 150%. No routine was saved.
- **O1 P1, incomplete registration.** After sign-out and registration of
  another disposable account in the same app session, Home opened without
  Welcome. The new user document had only `workoutProgramsMigrated: true`
  and `activeWorkoutProgramId: null`. Home and Workout call
  `useWorkoutPrograms`. Its migration can create an absent user document.
  `createOnboardingUser` preserves existing documents and interprets absent
  onboarding as complete. This explains the observed state, though exact
  write order was not traced. Prevent migration from creating account shells.
  Review recovery for partial records separately, protecting existing profiles,
  programs and legacy accounts without onboarding progress.
- **O2 P2, design.** See the [matched comparison](#december-26-authentication-design-comparison).
  Dark 150% replay also changed from pilot Settings to serif Welcome over
  the base Home, then back to a sans-serif chooser and pilot Home. The guide
  bar remained available after changing tabs and its tip updated in the
  builder. Consider inheriting the signed-in pilot appearance on Welcome
  while retaining the signed-out base design.
- **Limits.** No external handoff in the selected topics. Interrupted cloud
  writes, offline retry, ordinary signed-in rendering, TalkBack and physical
  phone are unverified. No onboarding changes or account repair in this review.

### December 26 Welcome and live guide repeat

**02 · 36/40.** Same reviewer and cached Impeccable 4.13.8 native rubric.
Android 16 Dev 1.0.1-dev (1) emulator, demo Firebase, ADB labels and screenshots,
Light 100% and Dark 150%. Scores 3, 4, 4, 4, 4, 3, 3, 4, 3, 4.

- **O1 fixed for new registrations.** Program migration checks the account
  again after reading and exits without writing when no profile exists.
  Registration owns initial profile creation. A later migration can inspect
  the saved profile. First registration → Skip, then two sign-outs followed
  by Create an account each reached Welcome. Verified separate profiles,
  pending versus completed progress, cold restart before completion, Show me,
  Home and recovery, Finish, Settings replay and Back. An earlier restart
  attempt sent Back during a Dev menu transition and completed the introduction.
  The clean restart check used no Back input.
- **O2 and authentication F5 fixed for the pilot.** Welcome and its Home
  background now inherit the signed-in route palette. Semibold sans headings,
  blue emphasis and grouped Home rows matched settled Home, Settings and the
  live guide. Full-width actions and Close remained reachable at 150%.
  Signed-out entry retains its base styling. Reused the baseline for the
  unmodified topic list and routine tip. No external handoff here.
- **O3 P2, observe on phone.** After Skip, Home briefly showed a spinner in
  place of Get Started before the same content returned. Check whether this
  interferes with tapping on a slower device. Ordinary signed-in presentation
  was checked in source only. Physical phone, TalkBack, offline retry and Play
  remain unverified.
- **Historical data.** No account repair or backfill. The migration flags
  alone cannot distinguish every incomplete registration from an older
  account. Establish separate evidence and authorization before any repair.
- TypeScript passed. Lint had six existing Home and Workout warnings. Full
  suite 1,199 passed, 108 skipped. Isolated Firestore and focused tests passed
  56/56, including concurrent missing-profile reads, subsequent migration,
  legacy schedule copying and active program preservation. The local emulator
  required an English JVM locale and waiting for its listener before testing.
  Removed the three disposable profiles and Auth users and restored the APK.

### December 26 routine management baseline

**Verified setup.** One reviewer manually applied the cached Impeccable native
Nielsen rubric using ADB labels and screenshots. Single-context fallback,
no independent assessment. Android 16 Medium Phone emulator, Dev 1.0.1-dev
(1) repacked with local x86_64 debug libraries, current Metro JS, fresh demo
Firebase account. Signed-in Dev emulator access selects F3 in useWorkoutPilot.

**Verified comparison.** Light 100% on the same account. Home, Workout choices,
My routines, preview, builder and active editor shared warm paper, dark sans
headings, blue actions and fixed tabs. The centered choices header and divided
rows gave way to rounded sheets above the tabs with grouped previews and
outlined returns. The active editor used a left title, tighter margins and
compact tools. The centered builder kept a full note field and wider margins.
The editor explicitly excludes builder mode from its compact layout. Dark
150% stacked the inputs and kept Save reachable by scrolling after reload.

**Verified tasks.** Created a 12-rep template from empty, previewed and started
it, duplicated the set and saved a second template after a blank-name error
and retry. Canceling Apply kept two sets. Confirmed replacement restored one.
Local Firestore confirmed the two saved templates survived R1. Updating the
second from the workout changed two sets to one. Canceled deletion, then
confirmed and verified removal. Finishing saved 15 reps while the template
held 12 until Update routine was confirmed. The separate draft reopened at 12.

**Findings for discussion**

- **R1 P1.** Update from current workout → Cancel → Close left Routine builder
  open. Back removed workout resume and exposed Resume routine draft instead.
  In log.tsx openEditRoutineModal enables builder mode and Cancel leaves it
  enabled. Keep the workout in its original mode and test every dismissal.
- **R2 P2.** Choices → My routines offered preview and start. Only the editor
  exposed update and delete. Make management discoverable from choices and
  show the proposed set changes before overwriting a template.
- **R3 P2.** The builder retained date, timer and Done controls alongside
  Discard routine draft above the exercise. Clarify which controls affect
  future sessions and give saving greater prominence.

**Unverified** physical phone, TalkBack, ordinary account, offline write retry
and Play. External handoff and repeat reconciliation are **not applicable**.
Baseline judgment **23/40** (2, 3, 1, 2, 2, 2, 3, 3, 3, 2). No fixes agreed.

### December 27 routine management repeat

**Verified setup and comparison.** Same reviewer, manual cached Impeccable
native rubric, single-context fallback. ADB labels, screenshots and local
Firestore checks on a fresh synthetic account. Matched the baseline Android
16 Medium Phone, Dev 1.0.1-dev (1) with local x86_64 libraries and current
Metro JS. F3 Light 100% and Dark 150%. Compared Home, Workout choices,
My routines and the builder in both, plus the active session in Light.
The library now shares the centered header, horizontal rules, sans type and
tab spacing of choices. Drafts use shaded groups, saved rows use dividers
and blue emphasizes actions. Preview and action sheets retain their bounded
layout. The active workout keeps its compact tools and left header.

- **R1 verified.** Cancel, Android Back and outside dismissal returned to the
  library. Closing it preserved the workout. With one completed set, Cancel
  and successful update both preserved the running timer, checkmark and
  second set. Resume after reload retained all three. The name dialog no
  longer changes builder mode. Confirmed deletion cancellation and deletion.
- **R2 verified.** Created from empty, previewed and started. Duplicated,
  renamed and edited from choices. Back parked the edit separately. Firestore
  retained the old values until resume and Save changes updated only the copy.
  Unfinished edits blocked deletion. From a workout, discarded a nested edit
  and recovered the session. Blank name → correction → Save as routine passed.
  The finish comparison showed two saved sets versus one completed. Firestore
  showed one logged set and two template sets until explicit update. The
  proposed template now captures units and rest before clearing the editor.
- **R3 verified.** Create and Edit show counts, rest duration and effort
  targets without date, phase, timer or completion controls. Draft discard
  moved to overflow. At 150%, the inputs stacked, Duplicate last set wrapped
  and Save changes remained reachable by scrolling. Verified target RPE 8
  in preview and storage. An earlier transient notice shifted the set rows.
  Builder feedback now follows the rows.
- **Additional finding fixed.** Apply originally replaced a two-set plan
  with the last workout’s one set. Canceled replacement retained completed
  work. On confirmed replacement after the fix, both saved sets (12 and 9)
  loaded. Apply and Append share preview mapping. Deload keeps history.

**Checks and limits.** TypeScript passed, focused lint had two existing
duplicate-import warnings. Full suite 1,203 passed, 108 skipped. Emulator
evidence retained under `.dev-tools/qa-sessions/routines-dec27/evidence`.
Physical phone, TalkBack, ordinary account, account switching mid-write,
offline retry, long libraries and Play remain unverified. Append, cardio
and deload have code or unit evidence only in this pass. External handoff
is not applicable. **34/40** (3, 4, 4, 4, 3, 3, 4, 3, 3, 3). Dense update
summaries and menu discoverability deserve phone review.

### December 25–26 Sharing and Inbox

- [x] Native Impeccable baseline 25/40. Kept the stable sheet and notebook
  palette. Locked recipients and weight inclusion during submission, added
  sender-specific Block confirmation, and separated listener failure and retry
  from empty results. Retain previous rows only for the same account, tab,
  page size and retention window. No backend or storage contract change.
- [x] Added sharing-off guidance, a Settings shortcut, 44 dp tabs, unread and
  receipt labels, Open plan after acceptance, duplicate-save feedback, link
  retry, recipient-limit guidance and nested Back navigation.
- [x] Android Dev with local demo services. Inspected empty Inbox in Light,
  Dark and Light at 150% text. Checked Requests and Sent navigation. TypeScript
  passed and the full suite passed 1,172 tests with 105 skipped.
- [x] December 26 repeat review 32/40. Matched the live demo UID and local
  emulators. Android Dev covered populated lists, long names at 150%, acceptance,
  nested previews, repeated program and routine saves, Block cancellation,
  interrupted Functions and retry, a delayed simulated send, delayed emulator
  link, weight exclusion, chooser cancellation and explicit revocation.
  Corrected request accessibility semantics, separated confirmation buttons
  and disabled Send again when sharing is off. Rechecked all three on the phone.
  Removed fixtures and restored counts, text scale and USB routes. No external sends.
- [x] TypeScript passed. Full suite 1,174 passed and 105 skipped. The focused
  suite with isolated Firestore passed 99 tests. Account change during send
  persistence and retry isolation were tested with mocked authentication.
- [x] December 26 follow-up on all four review items. At 150% text, verified
  multi-person receipt counts, the seven-day Decline explanation and guidance
  after interrupting Block. Saving the same workout twice opened the original
  routine preview with one copy in Firestore. Back returned to My routines
  without starting a workout. A short-lived, account-scoped navigation token
  resolves the returned routine ID. Missing or unavailable copies fall back to
  the library. No new persisted state or backend changes.
- [x] Disabled Firestore networking on Android Dev. Inbox identified cached
  rows and refreshed when the connection returned, including after server-side
  fixture cleanup. A separate in-memory Firebase client on the phone switched
  between two disposable Auth emulator accounts. The original listener lost
  access, the second account reconnected and the first regained access on
  return. The primary app session stayed signed in. TypeScript and 1,178 tests
  passed with 105 skipped. The focused suite passed 103 with isolated Firestore.
- [x] December 26 Android Dev closeout. TalkBack focused tabs, unread and
  Sent rows, a request summary and its separate Accept, Decline and Block
  buttons. Android recorded successful TalkBack speech playback. Pronunciation
  was not assessed by ear. Restored accessibility and permission settings.
  Verified both emulator logins before signing out. Switched accounts and
  back through the app UI. The second Inbox was empty, the first recovered
  its rows and all 43 existing draft values matched. Removed temporary rows
  and restored counts. TypeScript and 1,178 tests passed with 105 skipped.
  Removed a test file BOM and rechecked Sharing (68 passed, 8 skipped).

### December 25 exercise history correction

- [x] Android Dev, local demo. Reproduced blank Last and empty exercise history
  with Leg Press at positions 21, 66 and 126. Verified 95 kg × 6 at RPE 8 in
  Last, the unchanged 80 kg × 10 prescription and the oldest PR (144 kg
  estimated 1RM). A second run with 23 matching sessions verified chart range
  switching and Show older sessions. Both temporary datasets were removed.
- The initial 20 records still feed Repeat, recommendations and routine defaults.
  The editor shares 50-record pages across exercises. Legacy workouts have no
  searchable exercise-name field, so an unseen exercise or full progress history
  can require scanning all workouts. Revisit indexing if read cost warrants it.
  Cache, retry and account cursor checks are automated. Personal accounts and
  the Play build were not tested.
- Dev observation — After a code refresh during testing, Resume listed a
  separate copy of the demo program draft. The extra test copy was discarded.
  Recheck if this occurs outside development refreshes.

### December 25 Calendar and workout history review

21 → 32/40, same reviewer, Android Dev with local demo data. Repeat review
covered Light and Dark at 100% and Dark at 150%. Scope excludes individual
exercise history and previous program runs.

- [x] P1 — Verified the 121st workout on August 1. The open sheet subscribes
  to its six visible weeks independently of Home's latest 120 workouts.
  Cached results alone never confirm an empty date. Unit tests cover retry,
  timeout, stale callbacks, account changes and dates spanning the old limit.
- [x] P2/P3 — Verified compact mixed-day rows, cardio metrics, named sets,
  selected markers, stable month controls, Today, edit cancellation and Back.
  Moving a workout to November 30 preserved 5 PM and cleared December 17.
  The keyboard left duration labels visible at 150%. Demo workouts removed,
  Light and 100% restored. No live outage, TalkBack or Play check.
- [x] Repeat review P3 — The month heading opens a year and month chooser in
  history and date editing. Verified a jump from December 2026 to November
  2023 and Back during editing on Android Dev.
- [x] Repeat review P3 — Daily totals include only metrics contributed by two
  or more sessions. Verified a run and a lift at 100% and 150% in Light.
  Removed both demo workouts and restored 100% text.

### December 22 native review follow-up

Impeccable 4.13.8 native rubric, same reviewer with earlier reports available.
The context launcher could not create its cache. Used local references and
the cached Windows engine for report storage. Physical Android, Lastrep Dev,
local demo account, light theme. No TalkBack or enlarged text run this round.
Scores reflect different builds and sample states, especially Home (Play v60
to Dev). The review does not establish Play behavior.

| Screen | Score out of 40 | Evidence and remaining work |
| --- | --- | --- |
| Nutrition B | 22 → 32 | Two selections survived Back and Resume. N1 high — one day of 1,156 kcal gave a 165 kcal daily average. Average recorded days, show coverage, and avoid the latest-point fallback outside the chart. N2 — protect pending selections when deleting a slot by menu or swipe. |
| Home B | 23 → 31 | Calorie detail correctly counted one day. H1 — compare active and saved draft eligibility after a cold start. Home offered Continue program until Workout resumed Anterior Legs. H2 — show recorded calorie days beside the average as for sleep. |
| Workout logging F2 → F3 | 24 → 32 | Resumed the draft, inspected history access, Add exercise and sharing preview. Replacement and Finish safeguards reviewed in code. W1 — distinguish the loaded day from Today in the compact strip. W2 — test clearer Start wording. Main Workout menu has its own earlier 23 → 30 review. |
| Sleep | 27 baseline | Planner and coverage were clear. S1 high — tapping Dec 21 changed the chart while the diary and entry action stayed on Dec 22. Align the dates and verify before saving. S2 — expose manual time inputs without requiring a scroll below the dial. |

### December 22 follow-up checks

- The local Windows launcher now finds its verified engine through a sibling
  hard link. Context loading passed. The earlier scores remain unchanged.
- Nutrition and Home both showed 1,156 kcal for one of seven days. Empty
  dates no longer contribute zero. The selected total comes from that day's
  diary even outside the chart. Pending food selections block swipe and menu
  deletion of that slot across dates.
- Home checks active and parked workouts, keeps the active one first and
  checks program completion before offering a draft. This can add Firestore
  reads on focus for linked drafts. The guidance parser remains date-limited.
  Home opened the same Anterior Legs session seen in Workout. F3 distinguished
  Loaded from Today and labeled Start timer.
- Sleep bar selection changed the summary and new entry date together without
  shifting the chart on the test phone. Typed 23:00 and 07:00 gave eight
  hours. Canceled without saving. Repeat with enlarged text and dark mode.
- Sleep B scored 31/40 before the second round of fixes. On the demo phone,
  entering 700 and tapping Done restored 07:00 on reopening with reminders
  off. Blank entry errors appeared above Save. For a 13:00–13:30 nap both
  handles moved independently and the timed duration appeared once.

### December 23 Profile baseline

Impeccable native critique, one reviewer, 25/40. Local demo on Android at
110% text, Light walkthrough and Dark visual checks. All 100 Profile unit
tests passed. Availability and Light mode restored. No live sync tested.

- Save and leave and Discard and leave applied the right value but stayed
  on Profile when switching to Sleep. Metro reported an unfocused navigation
  request. Verify every tab, cancellation, failed saves and single navigation.
- Body fat of 101% blocked Done with no visible error until keyboard dismissal.
  Keep the error visible and bring the invalid field into view.
- Make pending edits distinct from immediate sync changes. Give Save more
  emphasis than Discard. Clarify photo and bio editing and conditional sync help.
- Open Units at the selected setting. Let calculator users supply missing
  weight without losing their place or entered values.
- Keep simple rows and switches. Reduce repeated phase and missing values.
  Compare compact rows with a summary and focused editors in both pilot themes.
  Repeat with empty and populated profiles, keyboard and enlarged text.

### December 23 Profile usability follow-up

- Local demo phone, Light, 110% text. Save and Discard reached Sleep,
  Keep editing retained the draft, Save reached Home and Discard reached
  Workout and Nutrition. Restored four days per week.
- Verified the visible 101% error above Done with the keyboard open,
  direct Food energy choices, calculator estimate and cancellation with
  missing weight, and first-use sync help. No live permission changes.
- Calculator weight joins the existing Body composition draft on Done.
  Cancel reverts it. Profile Save remains the write boundary.
- 140 Profile and Health tests passed, including simulated save failure,
  retry and stale prompts. Repeat after design work in both themes.

### December 23 Profile B

- Shared pilot palette and six summary rows. The existing section editors
  retain Profile drafts. Username changes use the sharing service and have
  a separate confirmation before releasing an existing name.
- Android dev demo, Light at 110%. Opened all six sections, returned to
  the overview, and verified a draft bio survived opening and closing Username.
  Cancel restored the original bio. No username was claimed or changed.
- Android dev demo with a username. Checked rename review and cancellation,
  Home to Health sync and both Profile guide topics. The guide title sometimes
  updated seconds before the content. Recheck before attributing this to release builds.
  At 150% in Dark, entered a bio and weight, verified both summaries and
  discarded the unsaved drafts. Restored Light and 110%. Local disposable
  account checked username creation and rename separately. 22 focused tests
  passed including pilot eligibility.

### December 25 Profile follow-up

- Repeat native critique scored 31/40, up from 25/40. Confirmed standard
  continuous Profile with the pilot disabled locally on the demo phone.
  Restored the original pilot file and verified the hash. No Play check.
- Guide title appeared over the previous screen for several seconds on both
  Home to Profile and Profile to Health sync. The guide dispatches before
  navigation and Profile defers opening the section. Production timing unknown.
  Coordinate the title with the destination and reset the topic on Back.
- Guide labels now follow the displayed destination. Verified Profile and
  Health sync topics and Back on Android Dev. Opening the guide and switching
  tabs can still take seconds. Check latency on a release build.
- Verified the bio save cue and body fat validation with the keyboard at 150%,
  Food energy focus and leaving for Sleep after both Save and Discard on a
  local demo account. Restored the bio and text scale.

### December 26 health connection review

**Step 1 complete. Baseline 24/40.** One reviewer using the locally cached
Impeccable 4.13.8 native critique and Nielsen rubric. The task was to connect a health
app, import the first measurement and diagnose a missing result. This score
covers the journey, not the entire Profile screen.

- Android Dev ARM64 rebuild, Samsung SM-A516N, Android 13, local
  demo account, Light, 100% text, Profile B. Used android_check.py, Android
  hierarchy and in-memory screen captures. Followed Home → Connect health
  data → Health sync → Back → Profile overview → Home. No switches changed.
  The first-use screen showed three off switches. Prior Android checks below
  establish provider delivery and repeat behavior with disposable accounts.
  They did not test whether a new user could complete setup unaided.
- Code review covered the optional guide, continuous Profile route, consent,
  permission requests, return, manual sync, automatic body import and errors.
  No fresh install, new permission test, Dark, enlarged text or TalkBack run.
- Home gives the workout priority and groups connection with
  secondary tasks. Profile keeps the same warm background, navy type, fine
  rules and tabs. Its centered header and bold section title fit the detail
  view. Row spacing separates the switches clearly. The blue help link is easy
  to spot, but the only inline setup instruction says changes apply immediately.
  Keep the layout. The main friction is knowing what to do next.

| Nielsen heuristic | /4 | Evidence |
| --- | ---: | --- |
| System status | 2 | Permission warnings are visible. Import dates sit inside About. |
| Match with user expectations | 2 | Home diagnoses sleep access before the user picks a data type. |
| User control | 3 | Optional guide, Not now, separate switches and a disconnect confirmation that explains retention. |
| Consistency | 3 | Home and guide converge on Health sync. Back from the Home shortcut first shows Profile overview. |
| Error prevention | 2 | A missing source write grant can look like a completed setup. |
| Recognition | 2 | The guide names the permissions action. Outside the guide the user must discover it after consent. |
| Efficiency | 3 | Direct entry, automatic body checks and manual Sync now. |
| Visual simplicity | 3 | Clear groups and readable labels. The first step lacks emphasis. |
| Error recovery | 2 | Incomplete grants have retry guidance. Empty imports give little direction. |
| Help | 2 | Useful source guidance lives separately from the point of failure. |

**Prioritized findings**

1. **P1 — Home can give a false diagnosis.** On the demo phone Home said
   sleep permission was disconnected even though the native check had found
   sleep access. In `app/(tabs)/home.tsx`, missing preferences, a failed check
   and missing sleep access share this message. Revoked body or steps access
   alone does not trigger it. Separate setup, failed checks and missing grants
   for enabled types. Keep saved sleep visible independently.
2. **P1 — The first handoff omits the action that opens Android.** In
   `app/(tabs)/profile/index.tsx`, Turn on sync stores the choice. It does
   not request permission. The separate Health Connect permissions button
   appears afterward. `src/health/healthSyncHelp.ts` tells users to allow
   access when prompted. Name the next action at that point, skip it if
   already granted, and explain when to return and tap Sync now. The current
   handler can also request direct Samsung access after Health Connect succeeds.
3. **P2 — No data leaves the user guessing.** The source app must write
   to Health Connect and Lastrep must be allowed to read. Put the existing
   source help beside an empty result. Distinguish no available records,
   unchanged data, a failed check and the last saved import. Do not infer
   another app's permission state from an empty read.
4. **P2 — Verify switch semantics.** Android exposed two clickable Switch
   nodes with the same label and bounds for Sync body composition. The label
   helper rejected an ambiguous tap. Check actual TalkBack focus and activation
   before changing the first-consent wrapper. Duplicate speech is unconfirmed.

**Resume after the usage reset.** In step 2, make Health Connect the production
path for status, permission requests, automatic imports and Sync now. Keep
direct Samsung support available for approved testing. In step 3, address the
setup and feedback findings above. In step 4, verify clean setup from Home and
the guide, cancellation, return, missing source data, first and repeat imports,
revocation, retry, account and draft isolation, both themes, enlarged text
and TalkBack. Include sleep and steps, run regressions and repeat the score.
In step 5, document results and close out. No implementation in this review.

### December 26 health connection closeout

**Steps 2–5 complete on Android Dev. Repeat critique 31/40, up from 24/40.**
Same reviewer and cached Impeccable 4.13.8 native rubric. Repeated the
Home → Health sync task, guide entry and missing-result recovery. Scores
in the baseline table's order are 3, 3, 4, 3, 3, 3, 3, 3, 3, 3.

- Production and ordinary Dev builds now use Health Connect. The JS bridge
  only exposes direct Samsung access in a debug runtime with the Dev package
  and explicit Metro opt-in (`EXPO_PUBLIC_TEST_SAMSUNG_HEALTH=1`). No new
  permissions, account fields, provider transfers or changes to stored history.
  Leave the flag unset for production-path checks. The earlier Samsung
  provider test below used the pre-gate Dev path.
- Home and Profile share one read-grant query per check. Home distinguishes
  first use, disabled choices, missing enabled types and check failure. Profile
  shows the next action and keeps the last body import date separate from
  current access. The app guide and help explain source writes, Lastrep reads
  and return to Sync now. Empty results offer troubleshooting. The two
  on-device follow-ups removed duplicate denial guidance and stale sync results
  on re-entry. The Android dialog now uses the installed app name.
- Android 13, SM-A516N, rebuilt Dev client with updated JS. Local demo and
  disposable accounts. Light and Dark at 100%, Light at 150%. Home and Profile
  kept the notebook typography, spacing and tabs. Permission setup and Sync now
  take turns as primary actions. Enlarged consent copy scrolled above reachable
  controls. TalkBack on, native accessibility probe. Before the fix only one
  of two labeled switches was important for accessibility. Afterward one
  labeled switch took focus, opened consent and allowed cancellation.
- Used the actual Android Health Connect settings handoff, including Cancel,
  App permissions → Lastrep Dev and return. Simulated grants, failures and
  provider records in memory for first consent, partial denial, grant recovery,
  revocation, empty sleep, steps, body import, duplicate sync, Retry and
  Disconnect. Saw one saved entry after a repeat and retained it on disconnect.
  Rechecked the original demo login, 43 draft fingerprints and original read
  grants. Removed disposable data, overrides and USB routes. A cleanup probe
  referenced a lazy module too early. Cold launch and Home verification passed.
- TypeScript passed. Lint passed with six existing Home and Workout warnings.
  Full Vitest 1,191 passed, 105 skipped. Isolated Firestore and focused health,
  sleep, body, Home and Profile tests passed 368/368.
- Limits: no new Play build, no live provider mutations in this round, no
  independent uncoached first-time participant. Earlier real-device import
  evidence follows. Before expanding access, repeat on Play with a new tester,
  including setup from a source app with sharing initially off.

### December 26 automatic body import verification

- [x] Rebuilt and installed ARM64 devDebug in place. The Samsung silent-read
  flag changed from false to true. The native permission probe rejected
  without opening a resolution screen. Health Connect reported existing
  access. No permission requests or writes to health providers.
- [x] Disposable emulator account on the phone. Substituted synthetic reader
  responses and account opt-in in memory. Signed-in startup imported Samsung
  data. A repeated manual sync returned unchanged and kept one entry.
  After simulating an expired interval and unavailable Samsung permission,
  a foreground return imported Health Connect weight, fat and lean mass.
  The previous skeletal muscle value stayed separate. Profile refreshed.
- [x] Simulated offline and online events during an open Profile edit.
  The draft stayed at 88.8 kg through a new import. Cancel revealed 73.5 kg
  in Profile and Home. Three distinct measurements persisted. Restored the
  original login, verified all 43 existing draft values and removed fixtures.
- [x] Android native checks, TypeScript and 142 focused tests passed with
  isolated Firestore using an English JVM locale. Full suite passed 1,178
  with 105 skipped. Lint passed with six existing Home and Workout warnings.
- [x] Live Health Connect, Android Dev and a disposable local emulator
  account. With the three body read grants removed, the automatic check
  skipped without a prompt or saved measurement. Restoring the grants and
  signing in with empty history triggered an automatic import. Repeating
  sync returned unchanged with one entry. Removed the imported copy and
  verified the original permission set, including unchanged sleep and steps.
- [x] Live Samsung Health, Android Dev. The unregistered Dev package
  initially returned a policy error without opening a resolution screen.
  With temporary Data SDK read testing and body composition access, a
  fresh local account imported automatically from Samsung without Health
  Connect fallback. A manual repeat returned unchanged with one entry.
  Removed both disposable accounts and their imported copies. Reopened
  Samsung Health settings and verified Lastrep Dev read access was off.
  Turned Data SDK developer mode off and hid the extra menu. The SDK
  then reported a signature mismatch for Dev. This test does not establish
  production package or signing eligibility.
- Dev tooling note. Reopening the Metro launcher URL with a running
  React context caused one Expo Dev Launcher crash during cleanup. A cold
  launch and ordinary foreground return passed. Resume the existing activity
  directly when it is running.

### December 25 body sync and Settings review

- Android now checks for body measurements on signed-in startup, foreground
  return and online recovery. The tab layout owns the session. Sync now
  bypasses the 60-minute interval and shares a pending provider read. No
  background timer, new data fields, step changes or sleep changes.
- Home uses its existing history listener. Profile waits for a committed
  snapshot and a clean draft before updating measurement fields. A native
  Samsung resolution screen is now limited to explicit permission requests.
  Clients without the silent-read flag use Health Connect for automatic checks.
- TypeScript and lint passed with four existing Home warnings. Vitest passed
  1,144 tests with 105 skipped. All four body persistence tests passed
  separately against the local Firestore emulator.
- Settings Impeccable baseline was 29/40 on Android Dev, Light at 110%.
  After the two P2 fixes, Sharing and both rest switches measured about
  56 × 58 dp. Verified a sound switch edge tap and drag back to on. The tabs
  dim behind Appearance, Terms and sign-out. Tapping the covered tab area
  dismissed Appearance without navigating. Android Back closed Terms and
  Stay signed in canceled sign-out. Checked switches and Appearance in Dark
  at 150% and restored Light at 110%. TalkBack and iOS remain unverified.
  The P3 follow-up grouped Appearance and timer controls under Preferences
  and separated Sign out from Delete account with a rule under Account actions.
  Both timer switches and the Android notification link fit on the first
  screen in Light at 110% and 150%. A temporary simulated delay and failure
  showed loading indicators followed by an inline retry. Try again restored
  both native switch values. Removed the fixture and verified the file hash.
  Sign out did not open its dialog during the Dev refresh session. After
  a full JS reload at 110% it opened and Stay signed in canceled normally.
  Cause unconfirmed. Recheck after configuration changes on a release build.
  Restored Light and 110%.
- The broader Settings reassessment scored 28/40 using the Impeccable
  native rubric. Compared Home, Profile, Nutrition, Sleep and Settings
  on the same Dev demo account at 110% in Light and Dark. The original
  29/40 review missed the pilot mismatch, so the scores measure different
  scopes. The four earlier fixes remain in place.
- Settings pilot follow-up scored 31/40. Compared Profile B and the other
  pilot screens with the new identity block, compact header, Preferences
  group, secondary headings and switches. Checked Android Dev in Light
  at 100% and 110% and Dark at 110%, 130% and 150%. Checked Terms Back,
  Appearance and outside dismissal, sign-out cancellation and sound switch
  edge tap and drag. Verified ordinary styling on the same demo account
  with the gate temporarily disabled. Restored the gate, verified the hash
  and confirmed the pilot returned. Left Light at 100% as requested.
  TypeScript and lint passed with four prior Home warnings. Vitest passed
  1,150 tests with 105 skipped. TalkBack, real photos, live permission
  changes and release account routing remain unverified.
- Profile B and pilot Settings now share an informational Free/Premium badge.
  Settings uses a smaller avatar and name with email underneath. Checked
  Free and a display-only Premium fixture on both screens in Light at 100%,
  plus Dark at 150% with a long synthetic name. Removed the fixture and
  verified the source hash. No account access or purchase changes. Restored
  Light and 100%. TypeScript and lint passed with four existing Home warnings.
  Vitest passed 1,152 tests with 105 skipped.

## 4. Product work after the pilot

| Priority | Work | Status and next decision |
| --- | --- | --- |
| 1 | Claude routine drafting | Pilot work exists. Verify the [first-use walkthrough](assistant-connector-staging.md) on phone and computer, including existing connectors, cancellation, reconnect, revisions and saving a copy. Confirm live access and disclosures before widening availability. |
| 2 | App-wide design | Await F3 feedback and usability findings. Decide what to retain from Current and F3, document the chosen colors and typography in the [design guide](training-notebook-design.md), then plan any rollout by screen. |
| 3 | ChatGPT integration | Earlier tests used a controlled setup. Verify which intended consumer accounts can create and revise drafts, how users connect, and what happens to an existing Claude connection. Decide the distribution path before promising availability. |
| 4 | Competitive differentiation | Evaluate the gym findings. One candidate is comparing the same lift across diet phases alongside body weight and effort. Check older routine matching and whether the comparison saves lifters time before building it. |
| 5 | Localization | Deferred. Use demand and support capacity to select the first additional language. Cover the app, listing, units, dates and number entry. |
| 6 | Premium and subscriptions | Deferred. Keep the public app free for now. Decide feature boundaries, prices and existing-user treatment before [billing validation](beta-billing-preparation-checkpoint-2026-11-13.md) and updated disclosures. |

**Ideas awaiting a scope decision** — Creating or revising full programs,
offering feedback on logged workouts and tailoring suggestions to training
goals, diet phases or nutrition would go beyond the routine pilot. Define the
minimum data, consent and user review needed for each proposed capability.

## 5. Ongoing maintenance and separate follow-ups

| Work | When to revisit | Next check |
| --- | --- | --- |
| Health data accuracy | Next consented phone check | Compare steps, sleep and body measurements with the source for matching dates. Keep permission status, import time and saved records distinct. See [Health Connect guidance](health-connect-permissions-guidance.md). |
| Gradle and Android dependencies | Each release and before major upgrades | Review the warning summaries. Recheck Expo compatibility settings and upstream plugin support before changing them. |
| Dependency advisories | Parent package updates or new exposure | Repeat the [dependency review](dependency-security-audit.md) and record which findings remain relevant. |
| Architecture | When changing the affected feature | Reassess the [architecture backlog](architecture-cleanup-backlog.md), especially workout draft transitions, sleep history costs and shared account data. Use current measurements to choose work. |
| Galaxy Watch and Samsung Health | Personal troubleshooting, paused | Compare a new phone meal or measurement and a new watch sleep record across devices. Separate new synchronization from historical backfill. This is independent of the Lastrep release. |

## Maintaining this file

- Update the review date and affected entries when work finishes, is deferred,
  or changes priority. Keep review status and the single next action in
  the [review tracker](review-tracker.md).
- Link to the relevant PR, release checkpoint or test notes for completed work.
  Move finished release details to the release record when starting the next cycle.
- Distinguish local checks, device verification, merged code, deployment and
  Play availability. Keep personal data, credentials and temporary logs out.
- This file records plans. Follow [AGENTS.md](../AGENTS.md) for authorization
  and the [project overview](project-overview.md) for working procedures.
