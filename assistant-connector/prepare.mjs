import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

const target = new URL("./generated/", import.meta.url);
await mkdir(target, { recursive: true });
await copyFile(new URL("../src/sharing/sharingContract.ts", import.meta.url), new URL("sharingContract.ts", target));
for (const asset of ["source-sans-3.ttf", "source-sans-3-semibold.ttf", "source-serif-4.ttf", "source-sans-3-LICENSE.txt", "source-serif-4-LICENSE.txt"]) {
  await copyFile(new URL("../assets/fonts/" + asset, import.meta.url), new URL(asset, target));
}
const wordmark = JSON.parse(await readFile(new URL("../src/branding/wordmarkGeometry.json", import.meta.url), "utf8"));
await writeFile(new URL("wordmark.svg", target), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${wordmark.header.viewBox}"><defs><linearGradient id="ink" x2="1" y2="1"><stop stop-color="#4a90e2"/><stop offset="1" stop-color="#7b61ff"/></linearGradient></defs><path d="${wordmark.path}" fill="url(#ink)"/></svg>`);
