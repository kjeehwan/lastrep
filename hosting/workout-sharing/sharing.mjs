const endpoint = "/api/workout-sharing";
export function sharingToken(search, pathname = "") {
  const values = new URLSearchParams(search).getAll("token");
  const pathToken = /^\/w\/([A-Za-z0-9_-]{32})$/.exec(pathname)?.[1];
  if (pathToken) return values.length ? null : pathToken;
  return values.length === 1 && /^(?:[a-f0-9]{64}|[A-Za-z0-9_-]{32})$/.test(values[0])
    ? values[0]
    : null;
}
const number = (value) =>
  new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(value);
export function setPrescription(set, exercise, scale) {
  const parts = [];
  if (exercise.mode === "cardio") {
    if (set.durationSec != null)
      parts.push(`${number(set.durationSec / 60)} min`);
    if (set.distanceKm != null)
      parts.push(
        `${number(set.distanceKm * (exercise.unit === "mi" ? 0.6213711922 : 1))} ${exercise.unit === "mi" ? "mi" : "km"}`,
      );
  } else {
    parts.push(
      set.weightKg == null
        ? `${set.reps} reps`
        : `${number(set.weightKg * (exercise.unit === "lbs" ? 2.20462262185 : 1))} ${exercise.unit} × ${set.reps}`,
    );
    if (set.targetRpe != null)
      parts.push(
        `${scale.toUpperCase()} ${number(scale === "rir" ? 10 - set.targetRpe : set.targetRpe)}`,
      );
  }
  return `${set.setType === "top" ? "Top \u00b7 " : set.setType === "backoff" ? "Back-off \u00b7 " : set.setType === "warmup" ? "W · " : set.setType === "drop" ? "Drop · " : set.setType === "failure" ? "Failure · " : ""}${parts.join(" · ")}`;
}
export async function loadSnapshot(token, fetcher = fetch, signal) {
  const response = await fetcher(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      data: { op: "snapshot", token, expectedUid: null, supportedPlanVersion: 2, supportsSetRoles: true },
    }),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
    signal,
  });
  const body = await response.json();
  if (!response.ok || body.error) {
    const error = new Error(
      body.error?.status === "NOT_FOUND" ? "unavailable" : "retry",
    );
    throw error;
  }
  const snapshot = body.result ?? body.data;
  if (!snapshot?.plan || !(snapshot.plan.version === 2 ? Array.isArray(snapshot.plan.days) && Array.isArray(snapshot.plan.routines) : Array.isArray(snapshot.plan.exercises)))
    throw new Error("retry");
  return snapshot;
}
export function renderSnapshot(doc, snapshot) {
  const add = (parent, tag, value, className) => {
    const node = doc.createElement(tag);
    node.textContent = value;
    if (className) node.className = className;
    parent.append(node);
    return node;
  };
  doc.getElementById("title").textContent = snapshot.plan.title;
  const kind = snapshot.plan.version === 2 ? "Shared program" : "Shared workout";
  doc.title = `${kind} · Lastrep`;
  const kindLabel = doc.getElementById("plan-kind");
  if (kindLabel) kindLabel.textContent = kind;
  const username = snapshot.sender.username?.trim().replace(/^@+/, "");
  const sender = username ? "@" + username : snapshot.sender.nickname?.trim() || "a Lastrep user";
  doc.getElementById("status").textContent = `From ${sender}`;
  const preview = doc.getElementById("preview");
  preview.replaceChildren();
  const renderExercises = (parent, plan) => {
  for (const exercise of plan.exercises) {
    const article = add(parent, "article", "");
    add(article, "h2", exercise.name);
    const targetsRow = add(article, "div", "", "guidance-row");
    if (exercise.mode !== "cardio") {
      const roles = [...new Set(exercise.sets.map(set => set.setType || "normal"))].filter(role => ["normal","top","backoff"].includes(role));
      for (const role of roles) {
        const targets = exercise.groupTargets?.[role] ?? exercise.targets;
        if (!targets) continue;
        const label = roles.length === 1 && role === "normal" ? "" : `${role === "top" ? "Top" : role === "backoff" ? "Back-off" : "Normal"} \u00b7 `;
        if (targets.minReps != null) add(targetsRow, "span", `${label}Target ${targets.minReps}\u2013${targets.maxReps} reps`, "guidance-badge");
        if (targets.targetRpe != null) add(targetsRow, "span", `${label}${plan.effortScale.toUpperCase()} ${number(plan.effortScale === "rir" ? 10-targets.targetRpe : targets.targetRpe)}`, "guidance-badge");
      }
    }
    const details = [
      exercise.restSec ? `Rest ${number(exercise.restSec)} sec` : "",
      exercise.tempo ? `Tempo ${exercise.tempo}` : "",
      exercise.cardioSessionType || "",
      exercise.cardioEffortLevel || "",
    ].filter(Boolean);
    const detailsRow = add(article, "div", "", "guidance-row");
    for (const detail of details) add(detailsRow, "span", detail, "guidance-badge");
    if (exercise.instructions) add(article, "p", exercise.instructions, "details instructions");
    const groups=[];
    for (const set of exercise.sets) {
      const key=JSON.stringify(set),last=groups[groups.length-1];
      if(last?.key===key)last.count++;else groups.push({key,set,count:1});
    }
    for (const {set,count} of groups)
      add(
        article,
        "p",
        `${count>1?`${count} sets · `:""}${setPrescription(set, exercise, plan.effortScale)}`,
        "prescription",
      );
  }
  };
  if (snapshot.plan.version === 2) {
    const program = snapshot.plan;
    const count = program.routines.length;
    add(preview, "p", `${program.days.length}-day cycle · ${count} ${count === 1 ? "routine" : "routines"}`, "details");
    program.days.forEach((day,index) => {
      const dayHeader = (parent, tag) => {
        const row=add(parent,tag,"","day-row");
        add(row,"span",String(index+1),"day-number");
        add(row,"span",day.title,"day-title");
      };
      if(day.type === "rest") { const row=add(preview,"div","","program-day rest-day");dayHeader(row,"div");return; }
      const routine=program.routines.find(r=>r.key===day.routineKey);
      if(!routine) return;
      const detail=add(preview,"details","","program-day");
      dayHeader(detail,"summary");
      renderExercises(detail,routine.plan);
    });
  } else renderExercises(preview,snapshot.plan);
  preview.hidden = false;
}
export async function startPage(doc, location, fetcher = fetch) {
  const token = sharingToken(location.search, location.pathname);
  const status = doc.getElementById("status"),
    open = doc.getElementById("open"),
    retry = doc.getElementById("retry");
  if (!token) {
    status.textContent =
      "This sharing link is unavailable. Ask the sender for a new link.";
    return;
  }
  retry.hidden = true;
  open.hidden = true;
  status.textContent = "Checking this sharing link…";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const snapshot = await loadSnapshot(token, fetcher, controller.signal);
    renderSnapshot(doc, snapshot);
    open.href = `intent://shared-workout?token=${token}#Intent;scheme=lastrep;package=com.kjeehwan.lastrep;S.browser_fallback_url=${encodeURIComponent("https://play.google.com/store/apps/details?id=com.kjeehwan.lastrep")};end`;
    open.hidden = false;
  } catch (error) {
    doc.getElementById("preview").hidden = true;
    status.textContent =
      error.message === "unavailable"
        ? "This sharing link has expired, was revoked, or is unavailable. Ask the sender for a new link."
        : "Couldn’t load this plan. Check your connection and try again.";
    retry.hidden = error.message === "unavailable";
  } finally {
    clearTimeout(timeout);
  }
  retry.onclick = () => {
    void startPage(doc, location, fetcher);
  };
}
if (typeof document !== "undefined") void startPage(document, window.location);
