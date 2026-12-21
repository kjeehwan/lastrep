# Lastrep product backlog

Last reviewed December 21, 2026

**Next action** - Review Nutrition with Impeccable. The v60 production
promotion was submitted. Confirm the outcome in Play before recording it as live.

### Next closed test

- [ ] Verify the highest Play code and EAS counter before preparing the build.
  The current pilot gate ends at v60. Add the confirmed build to the gate and
  update its tests during release preparation.
- [ ] On the Play build, check automatic Home B and Workout F3 on the pilot
  account, Current on an ordinary account and no appearance switch on either.
  Switch accounts with a draft and check the account-specific Home summary.
- [ ] Check recovery with TalkBack and compare the Home program action with
  Workout after a missed day. Recheck a partial check-in after reopening.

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
- [ ] **Impeccable reviews** — Work through the screens below in order. For each
  review, record the task attempted, actual tool used, observed friction,
  priority and any follow-up. Verify accepted fixes on the relevant device.
  - [x] Home and recovery - December 21 [pilot review](training-notebook-design.md#home-and-workout-pilot-december-21).
    The device review covers Lastrep Dev. Play verification is pending.
  - [ ] Nutrition
  - [ ] Sleep
  - [ ] Profile and health sync
  - [ ] Settings
  - [ ] Calendar and workout history
  - [ ] Sharing and Inbox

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
  or changes priority. Keep the next action at the top current.
- Link to the relevant PR, release checkpoint or test notes for completed work.
  Move finished release details to the release record when starting the next cycle.
- Distinguish local checks, device verification, merged code, deployment and
  Play availability. Keep personal data, credentials and temporary logs out.
- This file records plans. Follow [AGENTS.md](../AGENTS.md) for authorization
  and the [project overview](project-overview.md) for working procedures.
