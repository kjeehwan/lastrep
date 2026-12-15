const { spawnSync } = require("node:child_process");
const path = require("node:path");

// Gradle prints the script location on the preceding line. Kotlin includes it
// on the diagnostic itself. Don't attribute locationless warnings to the last task.
function collectWarnings(log) {
  const groups = { app: [], toolchain: [], compatibility: [], dependencies: [], other: [] };
  let location = "";
  const lines = log.split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    const header = /^(?:Build file|Settings file|Script) '(.+?)': line (\d+)/.exec(line);
    const source = location;
    location = header ? header[1] + ":" + header[2] : "";
    if (header || !/\b(?:deprecated|obsolete|deprecation)\b/i.test(line) ||
        /^\s*(?:at |\(Run with|Deprecated Gradle features|Note:|For more)/.test(line)) continue;
    // Repeated warnings from a script may only include a stack frame.
    const frame = /^\s+at .+?\((.+?\.gradle(?:\.kts)?:\d+)\)/.exec(lines[index + 1]);
    const file = (source || frame?.[1] || line).replaceAll("\\", "/");
    const detail = source || frame ? file : line;
    if (/without toolchain repositories/i.test(line)) groups.toolchain.push(detail);
    else if (/^WARNING: (?:The option setting 'android\.(?:builtInKotlin|newDsl)=false'|API '(?:application|test|unitTest|library)Variants')/.test(line)) groups.compatibility.push(detail);
    else if (/(?:^|\/)node_modules\//.test(file)) groups.dependencies.push(detail);
    else if (/(?:^|\/)android\/(?:(?:app\/)?(?:build|settings)\.gradle|app\/src\/)/.test(file)) groups.app.push(detail);
    else groups.other.push(detail);
  }
  return groups;
}

function reportWarnings(log) {
  const groups = collectWarnings(log);
  console.log("Android deprecation and obsolete API messages");
  for (const [key, messages] of Object.entries(groups)) {
    console.log("  " + key + ": " + messages.length);
    if (key === "dependencies" && messages.length) {
      const packages = messages.map(line => line.split("node_modules/").pop().match(/^(@[^/]+\/)?[^/]+/)?.[0] ?? "unknown");
      console.log("    " + [...new Set(packages)].sort().join(", "));
    } else {
      for (const message of new Set(messages)) console.log("    " + message);
    }
  }
}

function checkReleaseWarnings(workspace, version) {
  if (process.env.APP_VARIANT !== "prod" || process.env.NODE_ENV !== "production") {
    throw new Error("Load the production environment before versioned preflight.");
  }
  const args = [":app:bundleProdRelease", "--dry-run", "--offline", "--console=plain", "--warning-mode", "all"];
  const windows = process.platform === "win32";
  const result = spawnSync(windows ? process.env.ComSpec || "cmd.exe" : "./gradlew",
    windows ? ["/d", "/s", "/c", "gradlew.bat " + args.join(" ")] : args, {
      cwd: path.join(workspace, "android"), windowsHide: true, encoding: "utf8",
      env: { ...process.env, LASTREP_ANDROID_VERSION_CODE: version }, maxBuffer: 16 * 1024 * 1024,
    });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.stderr.write(result.stdout + result.stderr);
    throw new Error("Offline release Gradle dry run failed.");
  }
  reportWarnings(result.stdout + "\n" + result.stderr);
}

module.exports = { collectWarnings, reportWarnings, checkReleaseWarnings };
