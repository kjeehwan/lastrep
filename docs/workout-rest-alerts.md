# Android workout rest alerts

Rest timers use a native Android AlarmManager alarm and notification, so their
deadline does not depend on JavaScript running while another app is open or the
screen is locked. The notification channel is silent. When rest sounds are
enabled, Lastrep plays the bundled gong separately using media volume.
Tapping the notification requests the workout that started the timer. The link
carries an opaque token. The app checks the signed-in account and the local
draft after restoration, then resumes the workout with its saved edits and
clocks. A stale alert opens the Workout menu for a signed-in user. Lock-screen
public content says only that rest finished; exercise names remain private.

Keep a direct R.raw.rest_gong reference in the player and its prebuild template.
The v57 release lost the name-only resource during optimization even though
the separate JavaScript audio asset was present. Release verification checks
the default Android resource in the actual bundle. Check audibility on a phone
with the screen locked as well as in the foreground.

The first timer offers notification and Alarms & reminders setup. Declining
keeps the foreground timer usable. Enable background alerts remains available
in the rest popup when access is missing. This uses SCHEDULE_EXACT_ALARM, not
USE_EXACT_ALARM. Permission changes are refreshed when the app becomes active.

Pause, reset/skip, exercise deletion and workout completion/discard cancel their
alarms. Resume schedules the remaining duration. Account changes cancel all
alarms from the previous account. Native deadlines are persisted and consumed
once so native delivery and foreground completion cannot ring twice. Canceled
deadlines cannot be rearmed by a stale synchronization. Permission checks use
the latest timer state rather than a pre-start snapshot.

Force-stopping the app or rebooting can remove Android alarms. Reopening
reconciles future timers; already missed timers do not replay a late gong.
No continuous background service, background network work or full-screen
notification is introduced.

## December 19, 2026 Android 16 notification checks

The Play v58 review reproduced the notification opening Home after an Android
process restart. Lastrep Dev on Android 16 verified the fix with a disposable
Treadmill draft and local Firebase. The notification opened the editor while
the existing app process was alive and after Android ended the background
process. The cold test ended the process during rest and again after the alarm
receiver posted the notification, so tapping it had to start a fresh process.
The workout clock continued. Android recorded one audio playback per expiry.
An unmatched alert link opened the Workout menu with the draft still available.
Repeat these checks on the next Play-installed build.

## December 18, 2026 phone checks

Samsung Galaxy A51 5G (SM-A516N), Android 13, Lastrep Dev 1.0.1-dev
(ARM64 devDebug, December 15 APK). A disposable local account used a
15-second Treadmill timer in each check.

- **Skip** canceled the scheduled alarm. No notification or native playback
  appeared after the original deadline.
- **Music playing** produced one notification and one native playback start.
  The listener heard one gong and confirmed the music continued.
- **Screen locked, music paused** produced one notification and one native
  playback start. The listener heard one gong while locked. Neither event
  repeated after unlocking and returning to the workout.

Android reported a low-memory process exit while switching apps before the
music test. The saved draft reopened. No active timer spanned that restart.
Repeat these checks on the optimized Play build after verifying its resource table.

## Verification — October 28, 2026

- Android 16 emulator: alert delivered while Android Settings was foreground,
  and in a separate run while the screen was locked. Native notification state
  confirmed delivery at the deadline with the bundled gong channel. Returning
  to Workout retained the same notification creation/update time (no repost).
- Galaxy Android 13: alert delivered while Android Settings was foreground;
  returning to Workout did not repost it. Pause canceled the pending alarm,
  resume created a new deadline, and skip canceled it. The temporary exercise
  was removed and its original 90-second rest preference restored. No workout
  was saved, completed, or discarded during these tests.
- Emulator also verified running-timer Reset cancellation. Its 120-second rest
  preference was restored afterward.
- Notification state verifies configured sound and delivery, not a listener's
  subjective audibility. Device volume, silent mode and DND still apply.
- The user then confirmed a real set-completion timer alerted while listening
  to a Spotify podcast: vibration in vibration mode, and audible gong plus
  vibration in Sound mode. Notification volume was sufficient.
- The dev APK compiled and installed on both devices. Pure tests cover deadline
  stability, paused/deleted/reset timers, resumed deadlines and suppression of
  late/background foreground fallback sounds. Native verification checks
  registration, template parity, receiver privacy, permissions and gong asset.
- Final TypeScript, full lint, web export and native verification passed;
  the test suite passed 841 tests with 40 intentionally skipped.

The older phone test draft appeared empty after the APK restarts; the cause was
not established. The user confirmed it was a disposable test draft. This is not
claimed as diagnosed or fixed by the rest-alert change.
