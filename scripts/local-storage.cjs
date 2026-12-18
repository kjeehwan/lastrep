const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawn } = require("node:child_process");
const { parseArgs } = require("node:util");
const { checkReleaseWarnings, reportWarnings } = require("./android-warnings.cjs");
const { checkDex } = require("./android-quality.cjs");
const { GiB, checkPath, cleanup, formatBytes, freeBytes, readJson, relativeInside, sha256, treeBytes, writeJson } = require("./local-storage-files.cjs");

const packageId = "com.kjeehwan.lastrep";
const bundleRelative = "android/app/build/outputs/bundle/prodRelease/app-prod-release.aab";
const mappingRelative = "android/app/build/outputs/mapping/prodRelease/mapping.txt";
const releaseFolders = ["android/app/build", "android/app/.cxx"];
const versionNamePattern = /^[a-z0-9][a-z0-9._+-]{0,79}$/i;

function command(file, args, cwd = process.cwd()) {
  return execFileSync(file, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function location() {
  const workspace = path.resolve(command("git", ["rev-parse", "--show-toplevel"]));
  const commonGitDir = path.resolve(command("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"]));
  const project = path.dirname(commonGitDir);
  return { workspace, project, state: path.join(project, ".dev-tools") };
}

function ensureDirectory(project, directory) {
  checkPath(project, directory);
  fs.mkdirSync(directory, { recursive: true });
}

function releaseWorkspace(context) {
  const relative = relativeInside(context.state, context.workspace);
  if (relative.includes(path.sep) || !checkPath(context.project, context.workspace)) {
    throw new Error("Run this command from a dedicated Lastrep release worktree under .dev-tools.");
  }
}

function versionFrom(options) {
  if (!/^[1-9][0-9]{0,9}$/.test(options.version ?? "") || Number(options.version) > 2100000000) {
    throw new Error("Supply the intended Play version code with --version.");
  }
  return options.version;
}

function sessionFrom(options) {
  if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(options.session ?? "")) {
    throw new Error("Supply a QA session name with --session, using lower-case letters, numbers and hyphens.");
  }
  return options.session;
}

function records(context) {
  const directory = path.join(context.state, "local-builds");
  if (!checkPath(context.project, directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^[0-9]+$/.test(entry.name))
    .map((entry) => {
      const file = path.join(directory, entry.name, "build.json");
      return checkPath(context.project, file) ? readJson(file) : null;
    }).filter(Boolean);
}

function preflight(context, options) {
  const reserveGiB = Number(options["reserve-gib"] ?? 2);
  const estimatedGiB = Number(options["estimate-gib"] ?? 0);
  if (![reserveGiB, estimatedGiB].every((value) => Number.isFinite(value) && value >= 0)) {
    throw new Error("--reserve-gib and --estimate-gib must be nonnegative numbers.");
  }
  const available = freeBytes(context.workspace);
  const volume = path.parse(context.workspace).root;
  const observed = records(context).filter((run) => run.volume === volume && ["complete", "archived"].includes(run.status))
    .map((run) => run.peakUsedBytes).filter((bytes) => Number.isFinite(bytes));
  const peak = Math.max(0, ...observed);
  console.log(`${volume} free: ${formatBytes(available)}. Reserve: ${formatBytes(reserveGiB * GiB)}.`);
  if (observed.length) console.log(`Largest measured production build increase: ${formatBytes(peak)}.`);
  else console.log("No production build measurement yet. The first run will record one.");
  const required = Math.max(peak, estimatedGiB * GiB) + reserveGiB * GiB;
  console.log(`Required free space for this preflight: ${formatBytes(required)}.`);
  if (available < required) throw new Error(`Free ${formatBytes(required - available)} before starting this build.`);
  return { available, volume };
}

async function withBuildLock(context, action) {
  ensureDirectory(context.project, context.state);
  const lock = path.join(context.state, "local-build.lock");
  let handle;
  try {
    handle = fs.openSync(lock, "wx");
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    throw new Error(`A build or archive operation holds ${lock}. Check the recorded PID before clearing an interrupted run.`);
  }
  try {
    fs.writeFileSync(handle, `PID ${process.pid}\n`);
    return await action();
  } finally {
    fs.closeSync(handle);
    if (checkPath(context.project, lock)) fs.unlinkSync(lock);
  }
}

function releaseFiles(context) {
  return { bundle: path.join(context.workspace, bundleRelative), mapping: path.join(context.workspace, mappingRelative) };
}

function artifactHash(root, file) {
  if (!checkPath(root, file) || !fs.lstatSync(file).isFile() || !fs.statSync(file).size) {
    throw new Error(`Missing or empty release artifact: ${file}`);
  }
  return sha256(file);
}

async function build(context, options) {
  releaseWorkspace(context);
  if (process.platform !== "win32") throw new Error("The local production build launcher is for Windows.");
  const version = versionFrom(options);
  const fingerprint = (process.env.LASTREP_EXPECTED_UPLOAD_CERT_SHA256 ?? "").replaceAll(":", "").toLowerCase();
  if (process.env.APP_VARIANT !== "prod" || process.env.NODE_ENV !== "production" || process.env.EAS_BUILD === "true" ||
      !/^[a-f0-9]{64}$/.test(fingerprint)) throw new Error("Load the local production environment and expected upload certificate first.");
  return withBuildLock(context, async () => {
    const { available, volume } = preflight(context, options);
    const runs = records(context);
    if (runs.some((run) => run.workspace === context.workspace && run.status === "complete")) {
      throw new Error("Archive the completed build in this worktree before starting another build.");
    }
    if (runs.some((run) => run.version === version && ["complete", "archived"].includes(run.status))) {
      throw new Error("A build record already exists for this version.");
    }

    const directory = path.join(context.state, "local-builds", version);
    ensureDirectory(context.project, directory);
    const file = path.join(directory, "build.json");
    const attempt = (readJson(file)?.attempt ?? 0) + 1;
    const log = path.join(directory, `build-${attempt}.log`);
    const run = {
      version, volume, workspace: context.workspace, fingerprint, attempt, log: path.basename(log),
      commit: command("git", ["rev-parse", "HEAD"], context.workspace),
      dirty: Boolean(command("git", ["status", "--porcelain"], context.workspace)),
      startedAt: new Date().toISOString(), status: "running",
    };
    writeJson(file, run);
    const logHandle = fs.openSync(log, "wx");
    console.log(`Gradle log: ${log}`);
    let lowestFree = available;
    const sample = () => { lowestFree = Math.min(lowestFree, freeBytes(context.workspace)); };
    const sampleOrReport = () => {
      try { sample(); } catch (error) { console.error(`Disk sample failed: ${error.message}`); }
    };
    const timer = setInterval(sampleOrReport, 5000);
    let logError;
    const forward = (output) => (chunk) => {
      if (!logError) {
        try { fs.writeSync(logHandle, chunk); } catch (error) { logError = error; }
      }
      output.write(chunk);
    };
    try {
      const child = spawn(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", "gradlew.bat :app:bundleProdRelease --console=plain --warning-mode all"], {
        cwd: path.join(context.workspace, "android"), windowsHide: true,
        env: { ...process.env, LASTREP_ANDROID_VERSION_CODE: version },
        stdio: ["ignore", "pipe", "pipe"],
      });
      child.stdout.on("data", forward(process.stdout));
      child.stderr.on("data", forward(process.stderr));
      const exitCode = await new Promise((resolve, reject) => {
        child.on("error", reject);
        child.on("close", resolve);
      });
      if (exitCode !== 0) throw new Error(`Gradle failed (${exitCode ?? "interrupted"}). See ${log}.`);
      if (logError) throw new Error(`Could not write the build log: ${logError.message}`);
      const files = releaseFiles(context);
      run.bundleHash = artifactHash(context.workspace, files.bundle);
      run.mappingHash = artifactHash(context.workspace, files.mapping);
      run.logHash = sha256(log);
      run.status = "complete";
    } finally {
      clearInterval(timer);
      fs.closeSync(logHandle);
      try { reportWarnings(fs.readFileSync(log, "utf8")); }
      catch (error) { console.error("Review the raw Gradle log. Warning summary failed.", error.message); }
      if (run.status !== "complete") run.status = "failed";
      sampleOrReport();
      run.peakUsedBytes = available - lowestFree;
      run.finishedAt = new Date().toISOString();
      writeJson(file, run);
      console.log(`Measured build disk increase: ${formatBytes(run.peakUsedBytes)}.`);
    }
  });
}

function verifyRestGong(bundle, bundletool) {
  // A lookup for an absent resource exits successfully with an empty result.
  const resource = command("java", ["-jar", bundletool, "dump", "resources",
    `--bundle=${bundle}`, "--resource=raw/rest_gong", "--values"]);
  if (!/\braw\/rest_gong\b/.test(resource) || !/\(default\)\s*-\s*\[FILE\]\s+\S+/.test(resource)) {
    throw new Error("The release is missing the default raw/rest_gong audio resource. Do not upload it.");
  }
}

function verifiedVersionName(bundle, run, bundletool) {
  const jdkLanguage = ["-J-Duser.language=en", "-J-Duser.country=US"];
  if (!/jar verified\./i.test(command("jarsigner", [...jdkLanguage, "-verify", bundle]))) {
    throw new Error("The bundle signature did not verify.");
  }
  const cert = command("keytool", [...jdkLanguage, "-printcert", "-jarfile", bundle]).match(/SHA256:\s*([0-9a-f:]+)/i);
  if (cert?.[1].replaceAll(":", "").toLowerCase() !== run.fingerprint) {
    throw new Error("The bundle does not have the expected upload certificate.");
  }
  command("java", ["-jar", bundletool, "validate", `--bundle=${bundle}`]);
  verifyRestGong(bundle, bundletool);
  checkDex(bundle);
  const xml = command("java", ["-jar", bundletool, "dump", "manifest", `--bundle=${bundle}`]);
  return manifestVersion(xml, run.version);
}

function manifestVersion(xml, version) {
  const manifest = xml.match(/<manifest\b[^>]*>/)?.[0];
  const app = xml.match(/<application\b[^>]*>/)?.[0];
  const name = manifest?.match(/\sandroid:versionName="([^"]+)"/)?.[1];
  if (!versionNamePattern.test(name ?? "") || manifest.match(/\spackage="([^"]+)"/)?.[1] !== packageId ||
      manifest.match(/\sandroid:versionCode="([^"]+)"/)?.[1] !== version ||
      !app || /\sandroid:debuggable="(?!false")/.test(app)) {
    throw new Error("The archive bundle has an unexpected package, version, or debug flag.");
  }
  return name;
}

function checkArchive(directory, copies) {
  for (const { name, hash } of copies) {
    if (artifactHash(directory, path.join(directory, name)) !== hash) {
      throw new Error(`Archive checksum mismatch: ${name}`);
    }
  }
}

function finish(context, options) {
  releaseWorkspace(context);
  const version = versionFrom(options);
  if (!options["verified-content"] || !options.bundletool) {
    throw new Error("Complete the documented packaged-content checks and pass --verified-content and --bundletool.");
  }
  const bundletool = path.resolve(options.bundletool);
  return withBuildLock(context, () => {
    const runDir = path.join(context.state, "local-builds", version);
    const file = path.join(runDir, "build.json");
    const run = checkPath(context.project, file) ? readJson(file) : null;
    if (!run || run.version !== version || run.workspace !== context.workspace ||
        !/^build-[1-9][0-9]*\.log$/.test(run.log) || !["complete", "archived"].includes(run.status)) {
      throw new Error("No successful build record for this version and worktree.");
    }
    const outputs = releaseFiles(context);
    const archiveRoot = path.join(context.state, "releases");
    const originalBundle = checkPath(context.workspace, outputs.bundle);
    const archivedVersion = run.versionName;
    if (archivedVersion && !versionNamePattern.test(archivedVersion)) throw new Error("Invalid archived version name.");
    if (!originalBundle && !archivedVersion) throw new Error("Build output disappeared before archival.");
    if (run.status === "complete" && originalBundle && artifactHash(context.workspace, outputs.bundle) !== run.bundleHash) {
      throw new Error("The local bundle changed after the build.");
    }
    const versionName = archivedVersion ?? verifiedVersionName(outputs.bundle, run, bundletool);
    const prefix = `lastrep-${versionName}-v${version}`;
    const archive = path.join(archiveRoot, prefix);
    const copies = [
      { source: outputs.bundle, name: prefix + ".aab", hash: run.bundleHash },
      { source: outputs.mapping, name: "mapping.txt", hash: run.mappingHash },
      { source: path.join(runDir, run.log), name: "build.log", hash: run.logHash },
    ];
    if (run.status === "archived") {
      checkPath(context.project, archive);
      checkArchive(archive, copies);
      console.log(`Already verified and archived at ${archive}.`);
      return;
    }
    const originalMapping = checkPath(context.workspace, outputs.mapping);
    if ((!archivedVersion || originalMapping) && artifactHash(context.workspace, outputs.mapping) !== run.mappingHash) {
      throw new Error("The local mapping changed after the build.");
    }
    const targets = releaseFolders.map((folder) => path.join(context.workspace, folder));
    if (command("git", ["ls-files", "--", ...releaseFolders], context.workspace)) {
      throw new Error("The release output directory contains tracked files.");
    }
    if (options["dry-run"]) {
      console.log(`Would verify or create the archive at ${archive}.`);
      cleanup(context.workspace, targets, false);
      return;
    }

    ensureDirectory(context.project, archiveRoot);
    if (checkPath(context.project, archive)) {
      checkArchive(archive, copies);
    } else {
      const staging = fs.mkdtempSync(path.join(archiveRoot, ".stage-"));
      try {
        for (const { source, name } of copies) {
          checkPath(context.project, source);
          fs.copyFileSync(source, path.join(staging, name), fs.constants.COPYFILE_EXCL);
        }
        checkArchive(staging, copies);
        fs.writeFileSync(path.join(staging, "SHA256SUMS.txt"), copies.map(({ hash, name }) => `${hash}  ${name}\n`).join(""));
        writeJson(path.join(staging, "build.json"), { ...run, versionName });
        fs.renameSync(staging, archive);
      } finally {
        if (checkPath(context.project, staging)) cleanup(context.project, [staging], true);
      }
    }
    checkArchive(archive, copies);
    run.versionName = versionName;
    writeJson(file, run);
    cleanup(context.workspace, targets, true);
    writeJson(file, { ...run, status: "archived", archive });
    console.log(`Verified release archived at ${archive}.`);
  });
}

function qa(context, options, action) {
  const session = path.join(context.state, "qa-sessions", sessionFrom(options));
  const record = path.join(session, "session.json");
  if (action === "qa-start") {
    ensureDirectory(context.project, path.dirname(session));
    checkPath(context.project, session);
    fs.mkdirSync(session);
    fs.mkdirSync(path.join(session, "tmp"));
    fs.mkdirSync(path.join(session, "evidence"));
    writeJson(record, { openedAt: new Date().toISOString() });
    console.log(`QA session: ${session}`);
    return;
  }
  if (!checkPath(context.project, record)) throw new Error("Unknown QA session.");
  const previous = readJson(record);
  const apply = options.apply === true;
  cleanup(session, [path.join(session, "tmp")], apply);
  if (apply) writeJson(record, { ...previous, closedAt: previous.closedAt ?? new Date().toISOString() });
  console.log(`Retained evidence: ${path.join(session, "evidence")}`);
}

function report(context) {
  console.log(`Workspace free space: ${formatBytes(freeBytes(context.workspace))}.`);
  if (!checkPath(context.project, context.state)) return;
  const entries = fs.readdirSync(context.state).map((entry) => ({
    entry,
    bytes: treeBytes(path.join(context.state, entry)),
  })).sort((first, second) => second.bytes - first.bytes);
  console.log("Largest .dev-tools entries by file size:");
  entries.slice(0, 15).forEach(({ entry, bytes }) => console.log(`${formatBytes(bytes)}  ${entry}`));
  for (const run of records(context).filter((record) => record.status === "complete")) {
    console.log(`Version ${run.version} is ready for release verification and archival in ${run.workspace}.`);
  }
  const sessions = path.join(context.state, "qa-sessions");
  if (!checkPath(context.project, sessions)) return;
  for (const entry of fs.readdirSync(sessions, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const directory = path.join(sessions, entry.name);
    const size = treeBytes(path.join(directory, "tmp"));
    if (size) console.log(`QA session ${entry.name}: ${formatBytes(size)} of temporary files. Use qa-close to preview.`);
  }
}

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    version: { type: "string" }, session: { type: "string" }, bundletool: { type: "string" },
    "reserve-gib": { type: "string" }, "estimate-gib": { type: "string" }, "verified-content": { type: "boolean" },
    "dry-run": { type: "boolean" }, apply: { type: "boolean" },
  } });
  const [action = "report", extra] = positionals;
  const context = location();
  if (extra) throw new Error("Supply only one storage command.");
  switch (action) {
    case "report": return report(context);
    case "preflight":
      preflight(context, values);
      if (values.version !== undefined) checkReleaseWarnings(context.workspace, versionFrom(values));
      return;
    case "build": return build(context, values);
    case "finish": return finish(context, values);
    case "qa-start":
    case "qa-close": return qa(context, values, action);
    default: throw new Error("Use report, preflight, build, finish, qa-start, or qa-close.");
  }
}

if (require.main === module) main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

module.exports = { manifestVersion, verifyRestGong };
