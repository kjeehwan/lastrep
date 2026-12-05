const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const { cleanup, relativeInside, sha256 } = require("./local-storage-files.cjs");
const { manifestVersion } = require("./local-storage.cjs");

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
test("release launcher and finalizer archive a signed fixture and remove only the dedicated outputs", {
  skip: process.platform !== "win32" || !bundle || !mapping || !bundletool,
}, (t) => {
  const root = fixture(t);
  git(root, "init");
  git(root, "-c", "user.name=Storage Test", "-c", "user.email=test@example.invalid", "commit", "--allow-empty", "-m", "Seed");
  const workspace = path.join(root, ".dev-tools/local-release");
  git(root, "worktree", "add", "--detach", workspace);
  write(workspace, "android/gradlew.bat", "@echo off\r\necho BUILD SUCCESSFUL\r\nexit /b 0\r\n");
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
  assert.match(run(workspace, ["build", "--version", "56"], env), /BUILD SUCCESSFUL/);
  const finish = ["finish", "--version", "56", "--bundletool", bundletool, "--verified-content"];
  assert.match(run(workspace, [...finish, "--dry-run"], env), /Would remove/);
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
