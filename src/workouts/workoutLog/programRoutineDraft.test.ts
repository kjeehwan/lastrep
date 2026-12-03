import { expect, it } from "vitest";
import { programRoutineDraft } from "./programRoutineDraft";
import { serializeWorkoutDraft } from "./workoutDraft";
import { switchDraftSlot } from "./workoutDraftSlots";
import type { Routine } from "./workoutLogModel";

it("preserves role targets through program loading and local draft serialization",()=>{
  const groupTargets={backoff:{minReps:8,maxReps:10,targetRpe:9}};
  const routine:Routine={id:"r",name:"Legs",createdAt:null,updatedAt:null,exercises:[{name:"Deadlift",mode:"resistance",groupTargets,sets:[{defaultWeightKg:130,reps:"8",setType:"top"},{defaultWeightKg:110,reps:"8",setType:"backoff"}]}]};
  const draft=programRoutineDraft(routine,{programId:"p",runId:"run",ordinal:0,dayNumber:1,scheduledDateKey:"2026-11-25",routineId:"r",title:"Legs"},()=>"new");
  const saved=JSON.parse(serializeWorkoutDraft(draft));
  expect(saved.exercises[0].groupTargets.backoff).toEqual(groupTargets.backoff);
  expect(saved.exercises[0].sets.map((set:any)=>[set.setType,set.done,set.rpe])).toEqual([["top",false,""],["backoff",false,""]]);
  saved.exercises[0].groupTargets.backoff.targetRpe=8;
  expect(routine.exercises[0].groupTargets!.backoff!.targetRpe).toBe(9);
});

it("starts a separate workout from a routine and parks the in-progress workout", () => {
  const routine: Routine = {
    id: "r", name: "Upper", createdAt: null, updatedAt: null,
    exercises: [
      { name: "Bench Press", mode: "resistance", unit: "lbs", restSec: 180, sets: [{ reps: "6", setType: "top", defaultWeightKg: 90 }] },
      { name: "Treadmill", mode: "cardio", zone: "2", sets: [{ reps: "", defaultDurationSec: 300 }] },
    ],
  };
  let id = 0;
  const previous = { workoutSlot: "single", sessionTitle: "Previous", exercises: [{ sets: [{ reps: "8", done: true }] }] };
  const result = switchDraftSlot({}, previous, "routine:new", programRoutineDraft(routine, null, () => String(++id)));
  expect(result.slots.single).toEqual(previous);
  expect(result.draft).toMatchObject({
    programLink: null, sessionTitle: "Upper", exerciseUnits: { "1": "lbs", "2": "km" },
    exercises: [
      { plannedRestSec: 180, sets: [{ setType: "top", weightKg: 90, done: false }] },
      { tempo: "2", sets: [{ durationSec: 300, done: false }] },
    ],
  });
});
