const fs = require("node:fs");
const path = require("node:path");
const { Buffer } = require("node:buffer");
const { createHash } = require("node:crypto");

const GiB = 1024 ** 3;

function relativeInside(root, target) {
  const relative = path.relative(root, target);
  if (!relative || path.isAbsolute(relative) || relative === ".." || relative.startsWith(".." + path.sep)) {
    throw new Error(`Path is outside the permitted directory: ${target}`);
  }
  return relative;
}

function checkPath(root, target) {
  const relative = relativeInside(root, target);
  if (fs.lstatSync(root).isSymbolicLink() || path.relative(fs.realpathSync.native(root), root)) {
    throw new Error(`Cleanup root resolves through a link: ${root}`);
  }
  let current = root;
  for (const segment of relative.split(path.sep)) {
    current = path.join(current, segment);
    const stat = fs.lstatSync(current, { throwIfNoEntry: false });
    if (!stat) return false;
    if (stat.isSymbolicLink() || path.relative(fs.realpathSync.native(current), current)) {
      throw new Error(`Path resolves through a link: ${current}`);
    }
  }
  return true;
}

function treeBytes(target, rejectLinks = false) {
  const stat = fs.lstatSync(target, { throwIfNoEntry: false });
  if (!stat) return 0;
  if (stat.isSymbolicLink()) {
    if (rejectLinks) throw new Error(`Link inside cleanup target: ${target}`);
    return 0;
  }
  if (!stat.isDirectory()) return stat.size;
  return fs.readdirSync(target).reduce((size, entry) => size + treeBytes(path.join(target, entry), rejectLinks), 0);
}

function cleanup(root, targets, apply) {
  const planned = targets.filter((target) => checkPath(root, target)).map((target) => {
    if (!fs.lstatSync(target).isDirectory()) throw new Error(`Expected a generated directory: ${target}`);
    return { target, bytes: treeBytes(target, true) };
  });
  for (const { target, bytes } of planned) {
    if (apply && checkPath(root, target)) fs.rmSync(target, { recursive: true, force: false });
    console.log(`${apply ? "Removed" : "Would remove"} ${path.relative(root, target)} (${formatBytes(bytes)})`);
  }
}

function freeBytes(directory) {
  const volume = fs.statfsSync(directory, { bigint: true });
  return Number(volume.bavail * volume.bsize);
}

function formatBytes(bytes) {
  return `${(bytes / GiB).toFixed(2)} GiB`;
}

function sha256(file) {
  const input = fs.openSync(file, "r");
  const hash = createHash("sha256");
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  try {
    let read;
    while ((read = fs.readSync(input, buffer)) > 0) hash.update(buffer.subarray(0, read));
    return hash.digest("hex");
  } finally {
    fs.closeSync(input);
  }
}

function writeJson(file, value) {
  const staged = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(staged, JSON.stringify(value, null, 2) + "\n", { flag: "wx" });
  fs.renameSync(staged, file);
}

function readJson(file) {
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

module.exports = { GiB, checkPath, cleanup, formatBytes, freeBytes, readJson, relativeInside, sha256, treeBytes, writeJson };
