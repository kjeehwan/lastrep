const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const { cleanup, relativeInside, sha256 } = require("./local-storage-files.cjs");
const { manifestVersion, verifyRestGong } = require("./local-storage.cjs");
const { collectWarnings, checkReleaseWarnings } = require("./android-warnings.cjs");
const { dexReport, memoryReport } = require("./android-quality.cjs");

test("DEX review uses uncompressed size and each individual R8 exclusion", () => {
  const stats = { noOptimizationPercentage: 75, noShrinkingPercentage: 40, noObfuscationPercentage: 0 };
  const report = dexReport({ bytes: 10_000_001, stats });
  assert.deepEqual(report.coverage, { Optimization: 25, Shrinking: 60, Obfuscation: 100 });
  assert.equal(report.review, false);
  assert.equal(dexReport({ bytes: 10_000_000 }).review, false);
  assert.equal(dexReport({ bytes: 10_000_001 }).review, true);
  for (const noShrinkingPercentage of [75.01, -1, null]) {
    assert.equal(dexReport({ bytes: 11_000_000, stats: { ...stats, noShrinkingPercentage } }).review, true);
  }
  assert.throws(() => dexReport({ bytes: 0 }), /Missing DEX/);
});

test("memory samples keep anonymous RAM plus swap separate from graphics and PSS", () => {
  const status = "RssAnon:  2048 kB\r\nVmSwap:\t512 kB";
  const summary = "  Graphics:   1024  1024\n TOTAL PSS: 4096 TOTAL RSS: 7000 TOTAL SWAP PSS: 123";
  assert.deepEqual(memoryReport(status, summary), { anonPlusSwapMiB: 2.5, pssMiB: 4, graphicsPssMiB: 1 });
  assert.throws(() => memoryReport("RssAnon: 10 kB", summary), /VmSwap/);
  assert.throws(() => memoryReport(status, ""), /PSS/);
});

test("separate app, toolchain, compatibility and external warnings without guessing a source", () => {
  const groups = collectWarnings([
    "Build file 'D:\\lastrep\\android\\app\\build.gradle': line 43",
    "Properties should be assigned using =. The old syntax is deprecated.",
    "Using toolchain 'JDK 17' without toolchain repositories. This behavior has been deprecated.",
    "WARNING: The option setting 'android.newDsl=false' is deprecated.",
    "WARNING: API 'applicationVariants' is obsolete.",
    "Build file '/repo/node_modules/@expo/foo/android/build.gradle': line 17",
    "Properties syntax is deprecated.",
    "Another syntax is deprecated.",
    "  at build_fn.run(D:\\repo\\node_modules\\bar\\android\\build.gradle:14)",
    "w: file:///D:/repo/android/app/src/main/java/X.kt:12:1 function is deprecated.",
    "w: file:///repo/node_modules/mod/android/app/src/X.kt:3:1 function is deprecated.",
    "  (Run with --stacktrace to get the full stack trace of this deprecation warning.)",
    "Unidentified plugin is obsolete.",
    "Deprecated Gradle features were used in this build.",
  ].join("\r\n"));
  assert.equal(groups.app.length, 2);
  assert.equal(groups.toolchain.length, 1);
  assert.equal(groups.compatibility.length, 2);
  assert.equal(groups.dependencies.length, 3);
  assert.deepEqual(groups.other, ["Unidentified plugin is obsolete."]);
});

test("versioned preflight requires a production environment before launching Gradle", (t) => {
  const original = process.env.APP_VARIANT;
  t.after(() => {
    if (original === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = original;
  });
  process.env.APP_VARIANT = "dev";
  assert.throws(() => checkReleaseWarnings(".", "57"), /production environment/);
});

const cli = require.resolve("./local-storage.cjs");
const bundlePath = "android/app/build/outputs/bundle/prodRelease/app-prod-release.aab";
const mappingPath = "android/app/build/outputs/mapping/prodRelease/mapping.txt";

function fixture(t) {
  const temp = fs.realpathSync.native(os.tmpdir());
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(temp, "lastrep-storage-test-")));
  t.after(() => {
    relativeInside(temp, root);
    fs.rmSync(root, { recursive: true, force: true });
  });
  return root;
}

function git(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

function run(cwd, args, env = process.env, status = 0) {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd, env, encoding: "utf8" });
  assert.equal(result.status, status, result.error?.message ?? result.stderr);
  return result.stdout + result.stderr;
}

function write(root, relative, contents) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, contents);
  return file;
}

test("cleanup refuses siblings and nested symbolic links before deleting any candidate", (t) => {
  const root = fixture(t);
  const staged = path.join(root, "generated");
  const preserved = path.join(root, "evidence");
  write(root, "generated/file", "temporary");
  const evidence = write(root, "evidence/file", "safe");
  assert.throws(() => cleanup(staged, [preserved], true), /outside/);
  fs.symlinkSync(preserved, path.join(staged, "link"), process.platform === "win32" ? "junction" : "dir");
  assert.throws(() => cleanup(root, [staged], true), /Link inside/);
  assert.equal(fs.readFileSync(evidence, "utf8"), "safe");
  assert.ok(fs.existsSync(path.join(staged, "file")));
});

test("QA preview preserves files and repeated close keeps the evidence", (t) => {
  const root = fixture(t);
  git(root, "init");
  run(root, ["qa-start", "--session", "device-check"]);
  const temporary = write(root, ".dev-tools/qa-sessions/device-check/tmp/raw.txt", "discard");
  const evidence = write(root, ".dev-tools/qa-sessions/device-check/evidence/review.txt", "retain");
  assert.match(run(root, ["qa-close", "--session", "device-check"]), /Would remove tmp/);
  assert.ok(fs.existsSync(temporary));
  run(root, ["qa-close", "--session", "device-check", "--apply"]);
  run(root, ["qa-close", "--session", "device-check", "--apply"]);
  assert.equal(fs.existsSync(temporary), false);
  assert.equal(fs.readFileSync(evidence, "utf8"), "retain");
  assert.match(run(root, ["qa-close", "--session", "../device-check", "--apply"], process.env, 1), /session name/);
});

test("preflight refuses a build estimate over available space", (t) => {
  const root = fixture(t);
  git(root, "init");
  const output = run(root, ["preflight", "--estimate-gib", "1000000000"], process.env, 1);
  assert.match(output, /before starting this build/);
});

test("bundle metadata accepts the intended release and rejects debug and wrong versions", () => {
  const xml = '<manifest package="com.kjeehwan.lastrep" android:versionCode="56" android:versionName="1.0.1"><application android:debuggable="false" /></manifest>';
  assert.equal(manifestVersion(xml, "56"), "1.0.1");
  assert.throws(() => manifestVersion(xml, "57"), /unexpected package, version, or debug flag/);
  assert.throws(() => manifestVersion(xml.replace('"false"', '"true"'), "56"), /debug flag/);
  assert.throws(() => manifestVersion(xml.replace("kjeehwan", "example"), "56"), /unexpected package/);
});

const bundle = process.env.LASTREP_STORAGE_TEST_AAB;
const mapping = process.env.LASTREP_STORAGE_TEST_MAPPING;
const bundletool = process.env.LASTREP_STORAGE_TEST_BUNDLETOOL;
const missingGongBundle = process.env.LASTREP_STORAGE_TEST_MISSING_GONG_AAB;
test("reject a bundle missing the native gong even if bundletool exits successfully", {
  skip: !missingGongBundle || !bundletool,
}, () => {
  assert.throws(() => verifyRestGong(missingGongBundle, bundletool), /missing the default raw\/rest_gong/);
});
test("release launcher and finalizer archive a signed fixture and remove only the dedicated outputs", {
  skip: process.platform !== "win32" || !bundle || !mapping || !bundletool,
}, (t) => {
  const root = fixture(t);
  git(root, "init");
  git(root, "-c", "user.name=Storage Test", "-c", "user.email=test@example.invalid", "commit", "--allow-empty", "-m", "Seed");
  const workspace = path.join(root, ".dev-tools/local-release");
  git(root, "worktree", "add", "--detach", workspace);
  write(workspace, "android/gradlew.bat", [
    "@echo off",
    "echo %*",
    "echo WARNING: API 'libraryVariants' is obsolete.",
    "echo BUILD SUCCESSFUL",
    "exit /b 0", "",
  ].join("\r\n"));
  const output = write(workspace, bundlePath, "");
  fs.copyFileSync(bundle, output);
  const outputMapping = write(workspace, mappingPath, "");
  fs.copyFileSync(mapping, outputMapping);
  const appCache = write(workspace, "android/app/.cxx/cache", "remove");
  const devCache = write(root, "android/app/build/dev-cache", "retain");
  const keytool = execFileSync("keytool", ["-J-Duser.language=en", "-printcert", "-jarfile", bundle], { encoding: "utf8" });
  const fingerprint = keytool.match(/SHA256:\s*([0-9a-f:]+)/i)?.[1];
  assert.ok(fingerprint);
  const env = { ...process.env, APP_VARIANT: "prod", NODE_ENV: "production", EAS_BUILD: "false", LASTREP_EXPECTED_UPLOAD_CERT_SHA256: fingerprint };
  assert.match(run(workspace, ["preflight", "--version", "56"], env), /compatibility: 1/);
  const buildOutput = run(workspace, ["build", "--version", "56"], env);
  assert.match(buildOutput, /BUILD SUCCESSFUL/);
  assert.match(buildOutput, /compatibility: 1/);
  assert.match(buildOutput, /--warning-mode all/);
  const finish = ["finish", "--version", "56", "--bundletool", bundletool, "--verified-content"];
  const preview = run(workspace, [...finish, "--dry-run"], env);
  assert.match(preview, /Would remove/);
  assert.match(preview, /Uncompressed DEX bytes/);
  assert.ok(fs.existsSync(output));

  const record = path.join(root, ".dev-tools/local-builds/56/build.json");
  const verifiedRun = fs.readFileSync(record, "utf8");
  fs.writeFileSync(record, JSON.stringify({ ...JSON.parse(verifiedRun), fingerprint: "0".repeat(64) }));
  assert.match(run(workspace, finish, env, 1), /expected upload certificate/);
  assert.ok(fs.existsSync(output));
  fs.writeFileSync(record, verifiedRun);

  fs.appendFileSync(outputMapping, "changed");
  assert.match(run(workspace, finish, env, 1), /local mapping changed/);
  assert.ok(fs.existsSync(output));
  fs.copyFileSync(mapping, outputMapping);

  assert.match(run(workspace, finish, env), /Verified release archived/);
  const archive = path.join(root, ".dev-tools/releases/lastrep-1.0.1-v56");
  assert.equal(sha256(path.join(archive, "lastrep-1.0.1-v56.aab")), sha256(bundle));
  assert.equal(sha256(path.join(archive, "mapping.txt")), sha256(mapping));
  assert.match(fs.readFileSync(path.join(archive, "build.log"), "utf8"), /BUILD SUCCESSFUL/);
  assert.equal(fs.existsSync(appCache), false);
  assert.ok(fs.existsSync(devCache));
  assert.match(run(workspace, finish, env), /Already verified and archived/);
});
