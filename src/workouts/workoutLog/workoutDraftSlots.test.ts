import { describe, it, expect } from "vitest";
import { partitionDrafts, hasResumableWorkoutDraft, programDraftSlot, readDraftSlots, switchDraftSlot, refreshResumedWorkoutDate, serializeDraftSlot, workoutDraftContext, loadWorkoutDraftCache } from "./workoutDraftSlots";
import { newProgramRun, type ProgramRecord } from "../programFlow";
describe("workout path drafts", () => {
  const day3 = { programId: "split", runId: "run", ordinal: 2, dayNumber: 3, scheduledDateKey: "2026-12-19", routineId: "chest", title: "Chest + Triceps" };
  it.each(["active", "parked"])("preserves a %s draft as a separate workout when its program assignment changes", location => {
    const workoutSlot = programDraftSlot(day3.runId, day3.ordinal);
    const original = { workoutSlot, programLink: day3, sessionTitle: day3.title, exercises: [{ sets: [{ reps: "8", done: true }] }], elapsedSeconds: 150, workoutSaveId: "old-save" };
    const scheduled = { ...day3, routineId: "legs", title: "Anterior Legs" };
    const seed = { programLink: scheduled, sessionTitle: scheduled.title, exercises: [{ sets: [] }] };
    const result = switchDraftSlot(location === "parked" ? { [workoutSlot]: original } : {},
      location === "active" ? original : { workoutSlot: "other", exercises: [] }, workoutSlot, seed, () => "session:recovered");
    expect(result.draft).toEqual({ ...seed, workoutSlot });
    expect(result.slots[workoutSlot]).toBeUndefined();
    expect(result.slots["session:recovered"]).toEqual({ ...original, workoutSlot: "session:recovered", programLink: null, workoutSaveId: null });
    expect(result.preservedDraft).toBe(true);
  });
  it("refreshes a matching draft’s program date without losing existing edits", () => {
    const workoutSlot = programDraftSlot(day3.runId, day3.ordinal);
    const draft = { workoutSlot, programLink: day3, exercises: [{ sets: [{ reps: "8", done: true }] }] };
    const updated = { ...day3, scheduledDateKey: "2026-12-20" };
    const result = switchDraftSlot({}, draft, workoutSlot, { programLink: updated, exercises: [] }, () => "session:unused");
    expect(result.draft).toEqual({ ...draft, programLink: updated });
    expect(result.slots["session:unused"]).toBeUndefined();
  });
  it("keeps legacy and program drafts separate from unfinished routines", () => {
    const single = { exercises: [{}] };
    const builder = { exercises: [], routineBuilderMode: true, sessionTitle: "Push" };
    const program = { exercises: [{}], programLink: {} };
    expect(partitionDrafts({single, program, "builder:routine": builder, nested: builder})).toEqual({
      workouts: {single, program}, routines: {"builder:routine": builder, nested: builder},
    });
  });

  it("starts blank and can resume either workout after parking a second session", () => {
    const first = { workoutSlot: "single", exercises: [{name: "Row"}] };
    const fresh = switchDraftSlot({}, first, "session:2", {exercises: []});
    expect(fresh.draft.exercises).toEqual([]);
    const second = {...fresh.draft, exercises: [{name: "Curl"}]};
    const resume = switchDraftSlot(fresh.slots, second, "single", {});
    expect(resume.draft).toEqual(first);
    expect(resume.slots["session:2"]).toEqual(second);
  });
  it("waits for the complete current/parked cache instead of publishing a partial draft list", async () => {
    let finish!:(entries:[string,string|null][])=>void;
    let ready=false;
    const current={sessionTitle:"Back + Biceps",exercises:[]};
    const parked={"program:run:1":{sessionTitle:"Back + Biceps",exercises:[]}};
    const storage={multiGet:(keys:string[])=>{expect(keys).toEqual(["current","parked"]);return new Promise<[string,string|null][]>(resolve=>{finish=resolve;});}};
    const pending=loadWorkoutDraftCache(storage,"current","parked").then(value=>{ready=true;return value;});
    await Promise.resolve();
    expect(ready).toBe(false);
    finish([["current",JSON.stringify(current)],["parked",JSON.stringify(parked)]]);
    expect(await pending).toEqual({raw:JSON.stringify(current),slots:parked});
  });
  it("distinguishes same-named separate, current-program and previous-run drafts", () => {
    const program: ProgramRecord = { id: "p", name: "My split", runId: "new", status: "saved", updatedAt: 0,
      days: [{ type: "rest", routineId: null, title: "Rest" }, { type: "workout", routineId: "back", title: "Row" }] };
    const run = newProgramRun(program, "new", "2026-11-02");
    const data = { programs: [program], loaded: true, error: null, run };
    const draft = { sessionTitle: "Row", programLink: { programId: "p", runId: "new", ordinal: 1, dayNumber: 2, scheduledDateKey: "2026-11-03", routineId: "back" } };
    expect(workoutDraftContext({sessionTitle:draft.sessionTitle},data)).toBe("Separate workout");
    expect(workoutDraftContext(draft,data)).toBe("My split \u00b7 Day 2");
    expect(workoutDraftContext({...draft,programLink:{...draft.programLink,runId:"old"}},data)).toContain("Previous run");
    expect(workoutDraftContext(draft,{...data, programs: []})).toContain("Program removed");
    expect(workoutDraftContext(draft,{...data, programs: [], loaded: false})).toContain("Schedule unavailable");
    run.marks["1"] = { day: program.days[0] };
    expect(workoutDraftContext(draft,data)).toContain("Schedule changed");
  });
  it("a restarted run cannot restore an old run's unfinished workout", () => {
    const oldSlot=programDraftSlot("old",1),newSlot=programDraftSlot("new",0);
    const old={workoutSlot:oldSlot,sessionTitle:"Back + Biceps",exercises:[{name:"Row"}]};
    const next=switchDraftSlot({[oldSlot]:old},old,newSlot,{sessionTitle:"Chest + Triceps",exercises:[{name:"Bench"}]});
    expect(next.draft.sessionTitle).toBe("Chest + Triceps");
    expect(next.slots[oldSlot]).toEqual(old);
  });
  it("moves a resumed program draft to today before a fresh save timestamp can hide its old date", () => {
    const draft = {sessionDateText:"2026-11-02",draftSavedAt:Date.now(),programLink:{runId:"run",ordinal:0},exercises:[{sets:[{reps:"6",rpe:"8",done:true}]}]};
    const resumed = JSON.parse(serializeDraftSlot(refreshResumedWorkoutDate(draft,"2026-11-03")));
    expect(resumed.sessionDateText).toBe("2026-11-03");
    expect(resumed.exercises).toEqual(draft.exercises);
    expect(resumed.programLink).toEqual(draft.programLink);
    expect(draft.sessionDateText).toBe("2026-11-02");
  });
  it("keeps routine builders and today's or future workout dates", () => {
    for(const draft of [{sessionDateText:"2026-11-02",routineBuilderMode:true},{sessionDateText:"2026-11-03"},{sessionDateText:"2026-11-04"}]){
      expect(refreshResumedWorkoutDate(draft,"2026-11-03")).toBe(draft);
    }
  });
  it("keeps pending workouts on different days of a run separate", () => {
    const first = programDraftSlot("run", 0), next = programDraftSlot("run", 1);
    const source = {workoutSlot:first,exercises:[{name:"Bench"}]};
    const result = switchDraftSlot({}, source, next, {exercises:[{name:"Row"}]});
    expect(result.slots[first]).toEqual(source);
    expect(result.draft.workoutSlot).toBe(next);
    expect(result.draft.exercises).toEqual([{name:"Row"}]);
  });
  it("preserves a program draft and restores the independent standalone draft", () => {
    const single = { workoutSlot: "single", exercises: [{ name: "Squat", sets: [{ reps: "8", rpe: "9", done: true }] }] };
    const program = { workoutSlot: "program:run", exercises: [{ name: "Bench" }], programLink: { runId: "run" } };
    const switched = switchDraftSlot({ single }, program, "single", { exercises: [] });
    expect(switched.draft).toEqual(single);
    expect(switched.slots["program:run"]).toEqual(program);
    expect(program.programLink.runId).toBe("run");
  });
  it("keeps a routine builder draft and does not overwrite an existing destination", () => {
    const builder = { workoutSlot: "builder:program", routineBuilderMode: true, exercises: [{name:"Bench"}] };
    const existing = { workoutSlot: "program:run", exercises: [{ name: "Row" }] };
    const result = switchDraftSlot({ "program:run": existing }, builder, "program:run", { exercises: [] });
    expect(result.draft).toEqual(existing); expect(result.slots["builder:program"]).toEqual(builder);
  });
  it("refuses corrupted parked drafts instead of discarding them", () => {
    expect(() => readDraftSlots("broken")).toThrow(); expect(() => readDraftSlots("[]")).toThrow();
    expect(() => readDraftSlots(JSON.stringify({single:{exercises:[]},broken:{title:"Lost"}}))).toThrow();
  });
});

it("restores a workout unchanged after an independent routine builder round trip", () => {
  const workout = {workoutSlot:"program:run:3",sessionTitle:"Back",programLink:{runId:"run",ordinal:3},exercises:[{sets:[{reps:"8",rpe:"9",done:true}]}]};
  const opened = switchDraftSlot({}, workout, "builder:routine", {exercises:[{name:"Row"}],routineBuilderMode:true,routineBuilderReturnSlot:workout.workoutSlot});
  const persisted = JSON.parse(serializeDraftSlot(opened.draft));
  const returned = switchDraftSlot(opened.slots, persisted, persisted.routineBuilderReturnSlot, {exercises:[]});
  expect(returned.draft).toEqual(workout);
  expect(returned.slots["builder:routine"].routineBuilderReturnSlot).toBe(workout.workoutSlot);
});

it("does not offer or park an untouched routine builder but keeps user-entered content", () => {
  const empty={workoutSlot:"builder:routine",routineBuilderMode:true,sessionTitle:"",exercises:[]};
  expect(hasResumableWorkoutDraft(empty)).toBe(false);
  expect(hasResumableWorkoutDraft({...empty,sessionTitle:"  "})).toBe(false);
  expect(hasResumableWorkoutDraft({...empty,sessionTitle:"My routine"})).toBe(true);
  expect(hasResumableWorkoutDraft({...empty,exercises:[{name:"Bench"}]})).toBe(true);
  expect(switchDraftSlot({"builder:routine":empty},empty,"single",{exercises:[]}).slots).not.toHaveProperty("builder:routine");
});
