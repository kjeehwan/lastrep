# Android release optimization

## Configuration

Release variants enable R8 code shrinking/obfuscation and Android resource
shrinking through the tracked `android/gradle.properties`. The release build uses
`proguard-android-optimize.txt`, not the default file that disables optimization.
Debug variants remain unminified. Expo build-properties mirrors the release flags
in `app.base.json`; this project uses a tracked native project, so EAS builds use
the checked-in Gradle configuration. Do not run clean prebuild for this change.

The Gradle heap is 4 GB with a 1 GB metaspace limit. The initial optimized
verification attempt exhausted the previous 2 GB heap; its log dispatcher also
failed, leaving the console looking stuck. Use `--max-workers=4` for local release
verification when running several memory-heavy native compilers concurrently.

React Native, Reanimated, Worklets and Samsung Health already provide consumer
keep rules. Only redundant application-level rules were removed. Do not remove
library JNI/reflection rules or introduce global `-dontoptimize`, `-dontshrink`,
`-dontobfuscate` or `-ignorewarnings` directives to make a build pass.

Lastrep uses Google Play billing. The unused RevenueCat Amazon-store module is
excluded from app dependency configurations because its consumer rules include
a global `-dontoptimize`. Google Play billing and RevenueCat's core consumer rules
remain included. This configuration does not support Amazon distribution; revisit
the exclusion if that becomes a requirement.

## Release Verification

Before every new production AAB, run a fresh
`npx.cmd --yes expo-doctor@latest` against the source and dependencies that will
be built. Resolve unexpected failures, including Expo SDK patch mismatches,
then rerun Doctor and affected automated/native checks before starting the AAB.
Do not substitute historical Doctor results, other green checks or new install
exclusions. See `docs/expo-doctor-exceptions.md` for the existing intentional
native-config synchronization exception. This preflight requirement was added
on October 20, 2026 after EAS build 34 reported six SDK 57 patch mismatches.

Use the [local release workflow](local-production-builds.md) to build and
verify the production upload certificate, package and version before distribution.

Inspect the following build outputs:

- `android/app/build/outputs/bundle/prodRelease/app-prod-release.aab`
- `android/app/build/outputs/mapping/prodRelease/mapping.txt`
- `android/app/build/outputs/mapping/prodRelease/configuration.txt`
- `android/app/build/outputs/mapping/prodRelease/usage.txt`

The bundle should include `BUNDLE-METADATA/com.android.tools/r8.json` and the
obfuscation mapping under `BUNDLE-METADATA/com.android.tools.build.obfuscation/`.
Preserve the exact mapping for each published version. Do not substitute mapping
from a different build. Inspect the R8 metadata for actual optimization percentages;
merely enabling R8 is not proof that the Play threshold is met.

Test an optimized release build before rollout: cold launch, authentication,
navigation/animations, native workout inputs, health sync, barcode camera,
cloud profile photos and purchases/subscription restoration. A Metro debug-app
smoke test cannot validate release obfuscation. Check the uploaded bundle's
scores and mapping availability in Play Console before publishing it.

## Play and device checks

On Windows, run these from the checkout with the appropriate bundle and
connected phone. The memory command reads the running Play-installed app.
It does not start the app or interact with records.

```powershell
npm.cmd run quality:android -- dex $bundlePath
npm.cmd run quality:android -- memory $adbSerial
```

- Compare each uploaded version in Play Console under Latest releases and
  bundles. Sum uncompressed DEX bytes across modules. Above 10 MB, check each
  available optimization, shrinking and obfuscation figure against 25%.
  Local estimates subtract R8 exclusions from 100. Investigate discrepancies
  against Play, which can report different percentages or omit a metric.
- Record the app version, device RAM tier and Android version. Sample a settled
  cold Home, workout editor, exercise picker, charts, food searches, repeated
  scanner open/close, and a canceled photo preview. Use a disposable account
  for edits. Sample again after switching to music, locking for 30 seconds and
  returning. Compare the same screens and delays across builds. A PID change
  means a restart. Verify draft and timer recovery separately.
- Compare anonymous RSS plus swap across repeated cycles. PSS apportions
  shared memory and graphics PSS includes more than bitmaps. Never add these
  figures together. Investigate sustained growth, lost edits or missed alerts.
  If a device denies access to counters, record the gap and use Android vitals.
- Check Android vitals → Overview → Memory for both daily P90 metrics over
  seven days, by RAM tier and process state. A dash means unavailable. Local
  samples cannot establish compliance. See [Google's thresholds](https://support.google.com/googleplay/android-developer/answer/18852573).

### Play v57 baseline

December 19, 2026. One Android 13 phone in the 6 GB tier, one process,
no active timer. Approximate anonymous RSS plus swap in MiB, in test order.

| Check | MiB |
| --- | ---: |
| Settled Home after cold launch | 155 |
| Workout menu and history calendar | 171–188 |
| Nutrition and meal editor | 191–193 |
| Food search before query | 220 |
| First search and five further queries | 282–316 |
| Five scanner previews | 266–274 |
| After closing scanner | 261–269 |
| Home body composition chart after searches | 283 |
| Empty workout editor and exercise list | 292–315 |
| Spotify foreground after 8 seconds | 276 |
| Screen locked after 36 seconds | 276 |
| Return to same workout editor | 280 |
| Cropped profile photo preview | 335 |
| Profile after canceling the preview | 285 |

Photo graphics PSS rose from 29.4 to 83.7 MiB and settled at 29.9 MiB after
canceling. Graphics PSS returned to 33.4 MiB after each scanner dismissal. View counts
increased by four per dismissal across the short run. Check a longer sequence
if growth persists. Graphics PSS fell to 2.5 MiB in the background. The same
process survived. The first query used 301 MiB and the repeated query 282 MiB.
The food search module retains the catalog, derived index and loaded chunks
for the process lifetime. Separate expected caching from leaks with a heap
profile before changing the cache. No Android vitals P90 data was displayed.

Play reported High DEX optimization for v56 (22.7 MB, 62% obfuscation) and
v57 (18.9 MB, 53% obfuscation). Play omitted optimization and shrinking
percentages. Local v57 R8 estimates were 53.81% and 54.13% respectively.

### Local verification on October 12, 2026

`:app:bundleProdRelease --no-daemon --max-workers=4` succeeded in 6m 7s
after excluding the Amazon store. The resulting bundle's R8 8.12.14 metadata
reports optimization, obfuscation and shrinking enabled, with these scores
(100 minus each `no*Percentage` value):

- Obfuscation: 60.72%.
- Optimization: 60.49%.
- Shrinking: 60.87%.

All exceed the current 25% threshold. The bundle includes a non-empty ProGuard
mapping. Its merged configuration contains no global disabling directives and
no Amazon-store consumer rules. Recheck the actual EAS artifact before publishing;
these measurements apply to the local verification bundle, not an earlier AAB.

Lint, TypeScript, native registration checks and 165 tests passed; 14
emulator-dependent tests were skipped. Optimized-release device smoke testing
has not yet been performed.

## Scope

This batch does not change edge-to-edge APIs, portrait restrictions, native SDK
versions or the postponed dependency-risk follow-ups.

References:

- https://developer.android.com/topic/performance/app-optimization/enable-app-optimization
- https://developer.android.com/google/play/vitals/code-optimization
- https://github.com/RevenueCat/purchases-android/issues/3496
