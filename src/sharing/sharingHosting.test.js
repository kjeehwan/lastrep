import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import {
  sharingToken,
  setPrescription,
  loadSnapshot,
  startPage,
  renderSnapshot,
} from "../../hosting/workout-sharing/sharing.mjs";

const token = "a".repeat(64);
const shortToken = "B".repeat(32);
const plan = {
  title: "<img src=x onerror=alert(1)>",
  effortScale: "rir",
  exercises: [
    {
      name: "Bench press",
      mode: "resistance",
      unit: "lbs",
      restSec: 90,
      tempo: "3-0-X-0",
      instructions: "<script>private</script>",
      sets: [
        { weightKg: 45.359237, reps: "8", targetRpe: 8, setType: "normal" },
      ],
    },
  ],
};
function documentFixture() {
  const node = (tag) => ({
    tag,
    textContent: "",
    hidden: true,
    children: [],
    append(child) {
      this.children.push(child);
    },
    replaceChildren() {
      this.children = [];
    },
  });
  const nodes = new Map(
    ["title", "status", "open", "retry", "preview"].map((key) => [
      key,
      node(key),
    ]),
  );
  return { getElementById: (id) => nodes.get(id), createElement: node };
}
describe("public sharing landing page", () => {
  it("permits indexing only the public information pages and lists no shared links in the sitemap", () => {
    const { headers } = JSON.parse(fs.readFileSync("firebase.json", "utf8")).hosting;
    const publicRule = headers.find(rule => rule.regex && rule.headers.some(h => h.key === "X-Robots-Tag"));
    const allowed = new RegExp(publicRule.regex);
    expect(publicRule.headers).toContainEqual({key:"X-Robots-Tag",value:"index, follow"});
    for (const path of ["/", "/index.html", "/privacy", "/privacy/", "/privacy/index.html", "/data-deletion", "/data-deletion/", "/data-deletion/index.html"]) expect(allowed.test(path),path).toBe(true);
    for (const path of ["/w/"+shortToken, "/shared-workout", "/shared-plan.html", "/api/workout-sharing", "/404.html", "/privacy-other", "/privacy/secret", "/unknown"]) expect(allowed.test(path),path).toBe(false);
    const defaultHeaders = headers.find(rule => rule.source === "**").headers;
    expect(defaultHeaders).toContainEqual({key:"X-Robots-Tag",value:"noindex, nofollow, noarchive"});
    expect(headers.indexOf(publicRule)).toBeGreaterThan(headers.findIndex(rule => rule.source === "**"));
    const sitemap = fs.readFileSync("hosting/workout-sharing/sitemap.xml", "utf8");
    expect([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match=>match[1])).toEqual(["https://lastrep.web.app/", "https://lastrep.web.app/privacy", "https://lastrep.web.app/data-deletion"]);
    expect(fs.readFileSync("hosting/workout-sharing/robots.txt", "utf8")).toContain("Sitemap: https://lastrep.web.app/sitemap.xml");
    expect(fs.readFileSync("hosting/workout-sharing/shared-plan.html", "utf8")).toContain('name="robots" content="noindex,nofollow,noarchive"');
  });
  it("keeps the app homepage separate from the generated shared-plan page", () => {
    const home = fs.readFileSync("hosting/workout-sharing/index.html", "utf8");
    const shared = fs.readFileSync("hosting/workout-sharing/shared-plan.html", "utf8").replaceAll("\r\n", "\n");
    const generated = fs.readFileSync("functions/src/sharingPageTemplate.ts", "utf8");
    expect(home).toContain('href="/privacy"');
    expect(home).toContain('href="/data-deletion"');
    expect(home).not.toContain('src="/sharing.mjs"');
    expect(generated).toContain(`export const sharingPageTemplate = ${JSON.stringify(shared)};`);
    expect(shared).toContain('id="preview"');
    expect(shared).not.toContain('class="hero"');
  });
  it("shows the saved username or the legacy nickname on external links", () => {
    const doc = documentFixture();
    renderSnapshot(doc, { sender: { nickname: "Demo", username: "before" }, plan });
    expect(doc.getElementById("status").textContent).toBe("From @before");
    renderSnapshot(doc, { sender: { nickname: "Demo" }, plan });
    expect(doc.getElementById("status").textContent).toBe("From Demo");
  });
  it("renders a program's day order, rest days and safely escaped routine details", async () => {
    const program = {version:2,kind:"program",title:"Four-day cycle",effortScale:"rir",days:[{type:"workout",title:"Chest",routineKey:"r1"},{type:"rest",title:"Rest",routineKey:null}],routines:[{key:"r1",plan}]};
    const snapshot={sender:{nickname:"Example"},plan:program},doc=documentFixture();
    const fetcher=vi.fn().mockResolvedValue({ok:true,json:async()=>({result:snapshot})});
    expect((await loadSnapshot(shortToken,fetcher)).plan.version).toBe(2);
    renderSnapshot(doc,snapshot);
    const preview=doc.getElementById("preview");
    expect(preview.children[0].textContent).toBe("2-day cycle · 1 routine");
    expect(preview.children[1].tag).toBe("details");expect(preview.children[1].children[0].children.map(n=>n.textContent)).toEqual(["1","Chest"]);
    expect(preview.children[1].children[1].children[0].textContent).toBe("Bench press");
    expect(preview.children[2].children[0].children.map(n=>n.textContent)).toEqual(["2","Rest"]);
    expect(doc.title).toBe("Shared program · Lastrep");
    renderSnapshot(doc, { ...snapshot, plan: { ...program, routines: [...program.routines, { key: "r2", plan }] } });
    expect(preview.children[0].textContent).toBe("2-day cycle · 2 routines");
  });
  it("shows exercise targets separately from set prescriptions using the chosen effort scale", () => {
    const doc = documentFixture();
    renderSnapshot(doc, { sender: { nickname: "Example" }, plan: { ...plan, exercises: [{ ...plan.exercises[0], targets: { minReps: 8, maxReps: 12, targetRpe: 8.5 } }] } });
    const article = doc.getElementById("preview").children[0];
    expect(article.children[1].children.map(n=>n.textContent)).toEqual(["Target 8–12 reps", "RIR 1.5"]);
    expect(article.children[2].children.map(n=>n.textContent)).toEqual(["Rest 90 sec", "Tempo 3-0-X-0"]);
    expect(article.children[1].children.every(n=>n.tag === "span")).toBe(true);
    expect(article.children.find(n=>n.className === "prescription").textContent).toContain("RIR 2");
  });
  it("accepts one opaque token and rejects ambiguous or executable input", () => {
    expect(sharingToken(`?token=${token}`)).toBe(token);
    expect(sharingToken("", `/w/${shortToken}`)).toBe(shortToken);
    expect(sharingToken(`?token=${token}`, `/w/${shortToken}`)).toBeNull();
    for (const search of [
      "",
      "?token=javascript:alert(1)",
      `?token=${token}&token=${token}`,
      `?token=${token}x`,
    ])
      expect(sharingToken(search)).toBeNull();
  });
  it("shows converted weights and target RIR without inventing omitted weights", () => {
    const exercise = plan.exercises[0];
    expect(setPrescription(exercise.sets[0], exercise, "rir")).toBe(
      "100 lbs × 8 · RIR 2",
    );
    expect(
      setPrescription(
        { ...exercise.sets[0], weightKg: null, setType: "warmup" },
        exercise,
        "rpe",
      ),
    ).toBe("W · 8 reps · RPE 8");
    expect(
      setPrescription(
        { durationSec: 90, distanceKm: 1.609344 },
        { mode: "cardio", unit: "mi" },
        "rpe",
      ),
    ).toBe("1.5 min · 1 mi");
  });
  it("requests only a public snapshot without credentials or a referrer", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({
          result: { plan, sender: { nickname: "Example" } },
        }),
      });
    await loadSnapshot(token, fetcher);
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({
      data: { op: "snapshot", token, expectedUid: null, supportedPlanVersion: 2, supportsSetRoles: true },
    });
    expect(fetcher.mock.calls[0][1]).toMatchObject({
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
    });
  });
  it("renders sender content as text and offers an explicit app launch only after loading", async () => {
    const doc = documentFixture();
    await startPage(doc, { search: "", pathname: `/w/${shortToken}` }, async () => ({
      ok: true,
      json: async () => ({ result: { plan, sender: { nickname: "Example" } } }),
    }));
    expect(doc.getElementById("title").textContent).toBe(plan.title);
    const article = doc.getElementById("preview").children[0];
    expect(article.children.find(n=>n.className === "details instructions").textContent).toContain(
      "<script>private</script>",
    );
    expect(doc.getElementById("open").hidden).toBe(false);
    expect(doc.getElementById("open").href).toContain(
      "package=com.kjeehwan.lastrep;",
    );
    expect(doc.getElementById("open").href).toContain(`token=${shortToken}#Intent;`);
  });
  it("distinguishes unavailable links from retryable network failures", async () => {
    for (const [status, retryHidden] of [
      ["NOT_FOUND", true],
      ["RESOURCE_EXHAUSTED", false],
    ]) {
      const doc = documentFixture();
      await startPage(doc, { search: `?token=${token}` }, async () => ({
        ok: false,
        json: async () => ({ error: { status } }),
      }));
      expect(doc.getElementById("open").hidden).toBe(true);
      expect(doc.getElementById("preview").hidden).toBe(true);
      expect(doc.getElementById("retry").hidden).toBe(retryHidden);
    }
    const doc = documentFixture(),
      fetcher = vi.fn();
    await startPage(doc, { search: "?token=invalid" }, fetcher);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("serves the association JSON without authentication or redirect and confines links to production", () => {
    const config = JSON.parse(fs.readFileSync("firebase.json", "utf8")).hosting;
    expect(config.public).toBe("hosting/workout-sharing");
    expect(config.target).toBe("sharing");
    const targets = JSON.parse(fs.readFileSync(".firebaserc", "utf8")).targets;
    expect(targets["lastrep-ebac5"].hosting.sharing).toEqual(["lastrep"]);
    const release = JSON.parse(fs.readFileSync("eas.json", "utf8")).build.production;
    expect(release.env.EXPO_PUBLIC_WORKOUT_SHARING_URL).toBe("https://lastrep.web.app");
    expect(config.rewrites).toEqual([
      {
        source: "/api/workout-sharing",
        function: { functionId: "workoutSharing", region: "asia-northeast3" },
      },
      { source: "/shared-workout", function: {functionId:"sharingPage",region:"asia-northeast3"} },
      { source: "/w/**", function: {functionId:"sharingPage",region:"asia-northeast3"} },
      { source: "/privacy", destination: "/privacy/index.html" },
      { source: "/data-deletion", destination: "/data-deletion/index.html" },
    ]);
    expect(config.ignore).not.toContain("**/.*");
    const association = JSON.parse(
      fs.readFileSync(`${config.public}/.well-known/assetlinks.json`, "utf8"),
    );
    expect(association).toHaveLength(1);
    expect(association[0].target.package_name).toBe("com.kjeehwan.lastrep");
    expect(association[0].target.sha256_cert_fingerprints[0]).toMatch(
      /^([A-F0-9]{2}:){31}[A-F0-9]{2}$/,
    );
    const manifest = fs.readFileSync(
      "android/app/src/prod/AndroidManifest.xml",
      "utf8",
    );
    expect(manifest).toContain('android:autoVerify="true"');
    for (const host of ["lastrep.web.app", "lastrep-ebac5.web.app"]) {
      expect(manifest).toContain(`android:host="${host}" android:path="/shared-workout"`);
      expect(manifest).toContain(`android:host="${host}" android:pathPrefix="/w/"`);
    }
    expect(
      fs.readFileSync("android/app/src/main/AndroidManifest.xml", "utf8"),
    ).not.toContain("lastrep-ebac5.web.app");
    const policies = config.headers.find(
      (rule) => rule.source === "**",
    ).headers;
    expect(policies).toContainEqual({
      key: "Referrer-Policy",
      value: "no-referrer",
    });
    expect(
      policies.find((p) => p.key === "Content-Security-Policy").value,
    ).toContain("frame-ancestors 'none'");
  });
});
