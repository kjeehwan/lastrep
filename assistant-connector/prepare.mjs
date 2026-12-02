import { copyFile, mkdir } from "node:fs/promises";

const target = new URL("./generated/", import.meta.url);
await mkdir(target, { recursive: true });
await copyFile(new URL("../src/sharing/sharingContract.ts", import.meta.url), new URL("sharingContract.ts", target));
