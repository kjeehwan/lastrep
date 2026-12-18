const { execFileSync } = require("node:child_process");
const path = require("node:path");

function dexReport({ bytes, stats }) {
  if (!Number.isSafeInteger(bytes) || bytes <= 0) throw new Error("Missing DEX files.");
  const coverage = {};
  for (const metric of ["Optimization", "Shrinking", "Obfuscation"]) {
    const excluded = stats?.["no" + metric + "Percentage"];
    coverage[metric] = Number.isFinite(excluded) && excluded >= 0 && excluded <= 100
      ? Number((100 - excluded).toFixed(2)) : null;
  }
  // R8 reports exclusions. These estimates are not Play's own percentages.
  const review = bytes > 10_000_000 && Object.values(coverage).some(value => value === null || value < 25);
  return { bytes, coverage, review };
}

function checkDex(bundle) {
  // Read the ZIP directory and the small R8 entry without unpacking the AAB.
  const result = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", String.raw`
    $ErrorActionPreference='Stop'
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip=[IO.Compression.ZipFile]::OpenRead($env:LASTREP_REPORT_AAB)
    try {
      $dex=$zip.Entries | Where-Object FullName -Match '^[^/]+/dex/[^/]+\.dex$'
      $entry=$zip.GetEntry('BUNDLE-METADATA/com.android.tools/r8.json')
      $stats=$null
      if ($entry) {
        $reader=[IO.StreamReader]::new($entry.Open())
        try { $stats=($reader.ReadToEnd() | ConvertFrom-Json).stats } finally { $reader.Dispose() }
      }
      @{bytes=($dex | Measure-Object Length -Sum).Sum;stats=$stats} | ConvertTo-Json -Compress
    } finally { $zip.Dispose() }
  `], { encoding: "utf8", env: { ...process.env, LASTREP_REPORT_AAB: path.resolve(bundle) } });
  const report = dexReport(JSON.parse(result));
  console.log("Uncompressed DEX bytes and estimated R8 coverage (%)", report);
  if (report.review) console.warn("Review missing or low R8 coverage in App bundle explorer before rollout.");
  return report;
}

function memoryReport(status, summary) {
  function read(text, pattern, field) {
    const match = text.match(pattern);
    if (!match) throw new Error("Unavailable memory counter: " + field);
    return Number(match[1]);
  }
  const anon = read(status, /^RssAnon:\s+(\d+)\s+kB/m, "RssAnon");
  const swap = read(status, /^VmSwap:\s+(\d+)\s+kB/m, "VmSwap");
  const pss = read(summary, /TOTAL PSS:\s+(\d+)/, "PSS");
  const graphics = read(summary, /^\s*Graphics:\s+(\d+)/m, "Graphics");
  const mib = kb => Number((kb / 1024).toFixed(1));
  return { anonPlusSwapMiB: mib(anon + swap), pssMiB: mib(pss), graphicsPssMiB: mib(graphics) };
}

function sampleMemory(serial) {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  const adb = sdk ? path.join(sdk, "platform-tools", "adb.exe") : "adb";
  const shell = (...args) => execFileSync(adb, ["-s", serial, "shell", ...args], { encoding: "utf8", timeout: 15000 }).trim();
  const pkg = "com.kjeehwan.lastrep";
  const info = shell("dumpsys", "package", pkg);
  const version = info.match(/\bversionCode=(\d+)/)?.[1];
  if (!version || !/\binstallerPackageName=com\.android\.vending\b/.test(info)) {
    throw new Error("Expected a Play-installed Lastrep release.");
  }
  const pid = shell("pidof", pkg);
  if (!/^\d+$/.test(pid)) throw new Error("Expected one running Lastrep process.");
  const status = shell("cat", "/proc/" + pid + "/status");
  const summary = shell("dumpsys", "meminfo", pid);
  if (shell("pidof", pkg) !== pid) throw new Error("Lastrep restarted during sampling.");
  console.log({ version, pid, ...memoryReport(status, summary) });
}

if (require.main === module) {
  const [mode, target] = process.argv.slice(2);
  if (mode === "memory" && target) sampleMemory(target);
  else if (mode === "dex" && target) checkDex(target);
  else throw new Error("Expected memory <adb-serial> or dex <bundle-path>");
}
module.exports = { checkDex, dexReport, memoryReport };
