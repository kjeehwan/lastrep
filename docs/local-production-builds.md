# Local Android production builds

Local production builds use the tracked Android project and the laptop's Android
toolchain. They do not start an EAS cloud build. A readiness check does not compile
an AAB or establish that its final contents are correct.

## Existing upload credentials

Use `eas credentials -p android`, select **production**, then
**credentials.json > Download credentials from EAS to credentials.json**.
Download the existing upload key; do not generate or replace it for a local build.
The default download produces `credentials.json` and
`credentials/android/keystore.jks`. Both locations are Git-ignored. Passwords
remain in the private credentials file, never tracked Gradle properties, command
arguments, documentation or build logs. Do not attach that file to a PR.

Gradle reads the root `credentials.json` for local production. An optional
`LASTREP_LOCAL_CREDENTIALS_FILE` can select another file; use an absolute path.
Relative `keystorePath` values inside the JSON are resolved against the repository
root, matching EAS's credentials format.

## Verify without building

Obtain the upload certificate's SHA-256 fingerprint from a previously accepted
production AAB, for example with `keytool -printcert -jarfile <previous.aab>`.
This is the AAB upload certificate; the Play-distributed APK can use a different
Play App Signing certificate.

From PowerShell at the repository root, set these values for the current process:

```powershell
$env:APP_VARIANT = 'prod'
$env:NODE_ENV = 'production'
$env:LASTREP_ANDROID_VERSION_CODE = '<intended version code>'
$env:LASTREP_EXPECTED_UPLOAD_CERT_SHA256 = '<previous AAB certificate SHA-256>'
Push-Location android
try {
    .\gradlew.bat :app:verifyLocalProductionSetup :app:validateSigningProdRelease --console=plain
    if ($LASTEXITCODE -ne 0) { throw 'Local production verification failed' }
} finally {
    Pop-Location
}
```

The verification task opens the private key with its passwords, compares the
certificate, checks package identity/version and confirms release optimization.
It prints no passwords. Local production release signing depends on this check.
Missing credentials, an absent/invalid version code or a mismatched certificate
stop the release. Dev releases retain their existing debug signing.

Before every local production build, check disk space and the Gradle release
task graph with the production environment loaded. This offline dry run does
not compile, sign, or allocate a version.

```powershell
npm.cmd run storage -- preflight --version $env:LASTREP_ANDROID_VERSION_CODE
if ($LASTEXITCODE -ne 0) { throw 'Release preflight failed' }
```

Review the warning summary. Investigate new app, toolchain and unclassified
messages before proceeding. The Android settings use the same Foojay resolver
as React Native for Gradle-managed JDKs. If the offline cache is incomplete,
resolve the missing dependency before retrying. Keep Expo's built-in Kotlin
and new DSL compatibility flags until the plugins support the change. Track
obsolete variant APIs and dependency Gradle syntax against upstream updates
before upgrading Gradle or AGP. Avoid patching installed packages.

The dry run only checks configuration. The build launcher uses full warning
mode and prints a second summary from the build log, including compiler
diagnostics for tasks that ran. Counts vary with the task cache. A successful
exit alone does not establish Gradle 10 compatibility. This check is separate
from Google Play's edge-to-edge guidance.

## Production release procedure

An actual AAB build remains a separate user-authorized step.

1. Confirm intended source, appropriate checks and a fresh Expo Doctor result.
   For health-import changes, compare the dev app's value with the source on a
   real phone before building, checking the source record interval and query
   range as well as permissions/display. For daily steps, include a running
   whole-day record whose end is later than now, compare the full local-day
   aggregate, and cover local midnight/DST boundaries. A nonempty count or an
   emulator record ending at now does not establish provider-total correctness.
   Keep actual health records/values out of tracked verification notes.
2. Recheck the latest Play version and EAS remote counter before choosing a
   version code. Direct Gradle builds do not increment EAS's remote counter.
   Coordinate the counter after a local release so a later cloud build cannot
   reuse a version already uploaded to Play. A rejected cloud request can reserve
   a counter value without creating an AAB.
3. Set `$env:EXPO_PUBLIC_WORKOUT_SHARING_URL = 'https://lastrep.web.app'` for
   production sharing links. EAS production builds receive this from `eas.json`;
   direct Gradle builds need the explicit value.
   Load/verify the production environment, including Firebase, Google sign-in and
   RevenueCat. Local `.env.local` can override other dotenv files. Do not assume
   a dev environment is suitable for production.
   For Android version codes 61 through 63, every signed-in account on the production
   package and Firebase project gets the redesign. The account flag
   `EXPO_PUBLIC_WORKOUT_V58_PILOT` applies only to builds 58–60. Keep the
   upload on closed testing until approval. Promoting the same bundle keeps
   the redesign for everyone. Check both the former pilot account and a
   second account on Play. Neither should see an appearance switch.
   The [appearance gate](../src/workouts/workoutLog/workoutAppearance.ts)
   defaults to the previous layout for unlisted codes. Review the gate and
   tests before changing codes. Rollback requires a replacement build.
4. Run `npm.cmd run postinstall` to apply the current compatibility patches. Do not run
   clean prebuild over this manually maintained native project.
5. Verify signing as above. Once the build is authorized, launch it with the
   [local storage workflow](#local-storage-workflow), which runs
   `:app:bundleProdRelease` for all configured architectures. Give the user the
   log path and wait for them to report completion.
6. Validate the resulting AAB's signature, package, version, non-debuggable
   manifest, SDKs, production configuration and required native patches. Archive
   the AAB with its R8 mapping, source/build details and checksums. Native runtime
   and billing acceptance still require the intended installation path.

EAS cloud builds retain Expo's credentials injection and remote version handling;
`EAS_BUILD=true` bypasses local-only configuration. Do not set that flag to bypass
checks during a real local release.

Reference: [Expo local production guide](https://docs.expo.dev/guides/local-app-production/).

## Local storage workflow

Run `npm.cmd run storage -- report` from any Lastrep checkout to see free space,
large entries under the primary checkout's `.dev-tools`, and managed build or QA
files awaiting review. Sizes are sums of file lengths, so sparse files and
hardlinks can make them larger than the space a deletion would recover.

### Build and archive

Reuse a dedicated release Git worktree directly under the primary checkout's
`.dev-tools`. From that worktree, after the normal production preflight and
with the production environment still loaded, run these PowerShell commands
with the intended version code. The first build can use an operator estimate
with `--estimate-gib`; later builds use the largest recorded increase on the
same volume. The default extra reserve is 2 GiB and can be changed with
`--reserve-gib`.

```powershell
npm.cmd run storage -- preflight --version $versionCode
if ($LASTEXITCODE -ne 0) { throw 'Release preflight failed' }
npm.cmd run storage -- build --version $versionCode
```

Calling preflight without a version checks disk space alone.
The build command repeats the disk preflight, prints Gradle output, and writes
a live log at `.dev-tools/local-builds/<version>/build-<attempt>.log` in the
primary checkout. The user can follow the absolute path printed by the
launcher with `Get-Content -LiteralPath $logPath -Tail 30 -Wait`. Wait for their
completion report before reviewing the AAB. The launcher records the largest
observed drop in free space on the checkout's volume, sampled every five seconds.
This measures the volume, so other writes or deletions on that volume can
affect the estimate.

After the build and the packaged-content review in step 6, run the finalizer
from the same worktree with the same version. Set `$bundletoolJar` to the local
bundletool JAR path. Add `--dry-run` to see the cleanup targets before committing
to cleanup.

```powershell
npm.cmd run storage -- finish --version $versionCode --bundletool $bundletoolJar --verified-content
```

The finalizer reports uncompressed DEX bytes and estimated R8 coverage on
initial verification, including a dry run. Review any missing or low figures
and follow the [Play and device checks](android-release-optimization.md#play-and-device-checks)
before promotion. The report is advisory and does not certify compliance.

The finalizer verifies the signature, upload certificate, bundle structure,
default Android rest gong resource, package, version and debug flag. Run it
before uploading. The separate JavaScript audio asset is insufficient for
background alerts. It writes the AAB, R8 mapping, build log,
source commit, and SHA-256 checksums under `.dev-tools/releases`. For an
intentionally dirty release worktree, archive the source patch and added files
as part of the source record. Continue recording the production configuration,
native patch checks and Play-installed review required by the release procedure.

After checking the archived hashes, the finalizer removes only the release
worktree's `android/app/build` and `android/app/.cxx`. The main checkout's
development cache and shared dependencies stay available. The build log and
failed outputs remain available for inspection after a build failure. Retry a
failed version with the same command to create a new attempt log. If a machine
shutdown leaves a build lock, check the PID in the lock and confirm Gradle has
stopped before clearing it. A normal command failure releases the lock.

### Disposable QA

Create a folder for a QA session before generating test APKs, diagnostics, or
disposable emulator state. The following commands use a representative name.

```powershell
npm.cmd run storage -- qa-start --session android-layout-check
npm.cmd run storage -- qa-close --session android-layout-check
npm.cmd run storage -- qa-close --session android-layout-check --apply
```

Put disposable files in the printed session folder's `tmp` directory. Put the
screenshots, logs, and reusable profile definitions that need to survive the
session in its `evidence` directory. Close the session's emulator, build and
capture processes before applying cleanup. The command without `--apply`
previews the temporary files that would be removed. The command with it
removes the temporary directory and keeps the evidence. For older files
outside a managed session, use the report to identify them before reviewing
whether they are still needed.

#### Windows headless tablet shutdown

For single-device Lastrep QA with Windows Android Emulator 36.5.10, add
`-feature -WiFiPacketStream` to the emulator launch arguments. In a
PowerShell `Start-Process` argument list these are two entries,
`'-feature', '-WiFiPacketStream'`. Keep this override local to the launch.
Do not edit the SDK or the user's global emulator settings. The December 30
and 31 QEMU crash dumps both point to `NetsimWifiTransport` during shutdown.
Disabling crash reporting alone did not prevent the failure.

Check the launch log for `WiFiPacketStream` overridden to `disabled`.
Verify the intended AVD with `adb -s <serial> shell getprop ro.boot.qemu.avd_name`
before input. After cleanup inside the guest, use
`adb -s <serial> shell reboot -p` and wait for QEMU and the shutdown helper
to exit before closing the QA session. The helper may hold logs open for
90 seconds. Check the QEMU exit code and new Windows application errors.

This workaround bypasses the simulated Wi-Fi packet transport. It is
unsuitable for verifying shared Wi-Fi between emulators. Recheck it when
the emulator version changes.
