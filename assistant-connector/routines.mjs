import { createHash, randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { parseSharedWorkoutPlan, SHARING_LIMITS } from "./generated/sharingContract.ts";

export const scope = "lastrep.routine-draft";
export const draftField = "assistantRoutineDraft";
export const routineIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);
const draftId = z.uuid();
const editId = z.string().regex(/^exercise-[1-9][0-9]*$/);
const title = z.string().trim().min(1).max(80);
const rest = z.number().int().min(0).max(3600);
const sets = z.array(z.strictObject({
  reps: z.string().max(4).default(""),
  weightKg: z.number().min(0).max(1500).nullable().default(null),
  targetRpe: z.number().min(6).max(10).nullable().default(null).describe("Canonical RPE. Convert RIR to 10 minus RIR."),
  setType: z.enum(["normal", "warmup", "failure", "drop", "top", "backoff"]).default("normal"),
  durationSec: z.number().min(0).max(86400).nullable().default(null),
  distanceKm: z.number().min(0).max(2000).nullable().default(null),
})).min(1).max(SHARING_LIMITS.sets);
const exercise = z.strictObject({
  name: z.string().trim().min(1).max(100),
  mode: z.enum(["resistance", "cardio"]),
  unit: z.enum(["kg", "lbs", "km", "mi"]),
  restSec: rest.default(90),
  tempo: z.string().max(20).default(""),
  cardioSessionType: z.enum(["steady", "intervals", "sprint", "recovery"]).optional(),
  cardioEffortLevel: z.enum(["easy", "moderate", "hard", "max"]).optional(),
  sets,
});
const edit = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("remove_exercise"), exerciseId: editId }),
  z.strictObject({ type: z.literal("set_rest"), exerciseId: editId, seconds: rest }),
  z.strictObject({ type: z.literal("rename_routine"), title }),
  z.strictObject({ type: z.literal("add_exercise"), exercise }),
  z.strictObject({ type: z.literal("replace_exercise"), exerciseId: editId, exercise }),
  z.strictObject({ type: z.literal("set_sets"), exerciseId: editId, sets }),
  z.strictObject({ type: z.literal("set_tempo"), exerciseId: editId, tempo: z.string().max(20) }),
  z.strictObject({ type: z.literal("reorder_exercises"), exerciseIds: z.array(editId).min(1).max(SHARING_LIMITS.exercises) }),
]);
const requestIdSchema = z.string().trim().min(1).max(100);
const withEmptyNotes = item => ({ ...item, instructions: "" });

export function routinePlan(routine, effortScale) {
  return parseSharedWorkoutPlan({
    version: 1,
    title: routine.name || "Routine",
    effortScale: effortScale === "rir" ? "rir" : "rpe",
    exercises: routine.exercises.map(exercise => {
      const mode = exercise.mode === "cardio" ? "cardio" : "resistance";
      return {
        name: exercise.name, mode,
        unit: mode === "cardio" ? (exercise.unit === "mi" ? "mi" : "km") : (exercise.unit === "lbs" ? "lbs" : "kg"),
        restSec: exercise.restSec ?? 90,
        tempo: exercise.tempo ?? "",
        instructions: "",
        targets: exercise.targets,
        groupTargets: exercise.groupTargets,
        cardioSessionType: exercise.cardioSessionType ?? undefined,
        cardioEffortLevel: exercise.cardioEffortLevel ?? undefined,
        sets: exercise.sets.map(set => ({
          weightKg: set.defaultWeightKg ?? null,
          reps: String(set.reps ?? ""),
          setType: set.setType ?? "normal",
          targetRpe: set.targetRpe ?? null,
          durationSec: set.defaultDurationSec ?? null,
          distanceKm: set.defaultDistanceKm ?? null,
        })),
      };
    }),
  });
}

const exerciseIds = plan => plan.exercises.map((_, index) => `exercise-${index + 1}`);
const labels = (plan, ids) => plan.exercises.map((exercise, index) => ({ id: ids[index], name: exercise.name }));

export function updateDraft(input, current, source, connectionId) {
  const { draftId: id, requestId, expectedRevision, changes, sourceVersion, newPlan } = input;
  const own = current?.connectionId === connectionId;
  if (id && (!own || id !== current.draftId)) throw new Error("This draft is unavailable.");
  const payload = JSON.stringify({ draftId: id ?? null, expectedRevision, changes, sourceVersion, newPlan });
  const request = createHash("sha256").update(payload).digest("base64url");
  const receipts = own ? current.receipts : [];
  const existing = receipts.find(receipt => receipt.id === requestId);
  if (existing) {
    if (existing.request !== request && existing.request !== payload) throw new Error("Use a new request ID for different edits.");
    if (existing.revision === current.revision) return { draft: current, write: false };
    throw new Error("This request was already applied. Open the latest draft.");
  }
  if (!id && current?.status === "pending") throw new Error("Review the pending draft in Lastrep before starting another.");
  if (id && current.status !== "pending") throw new Error("This draft has been reviewed in Lastrep.");
  if (expectedRevision !== (id ? current.revision : 0)) throw new Error("The draft changed. Open its latest revision.");
  if (id && receipts.length >= 40) throw new Error("Review this draft in Lastrep before making more revisions.");
  if (!id && !newPlan && source.version !== sourceVersion
      && (sourceVersion || changes.some(change => !["remove_exercise", "set_rest"].includes(change.type)))) {
    throw new Error("Read the selected routine again and include its current sourceVersion.");
  }

  const original = id ? current.original : newPlan ? null : source.plan;
  const plan = structuredClone(id ? current.plan : newPlan ?? original);
  const ids = id ? [...current.exerciseIds] : exerciseIds(plan);
  let nextExerciseId = current?.nextExerciseId && id ? current.nextExerciseId
    : Math.max(original?.exercises.length ?? 0, ...ids.map(value => Number(value.slice(9)))) + 1;
  for (const change of changes ?? []) {
    if (change.type === "rename_routine") { plan.title = change.title; continue; }
    if (change.type === "add_exercise") {
      ids.push(`exercise-${nextExerciseId++}`);
      plan.exercises.push(withEmptyNotes(change.exercise));
      continue;
    }
    if (change.type === "reorder_exercises") {
      const order = change.exerciseIds.map(value => ids.indexOf(value));
      if (order.length !== ids.length || order.includes(-1) || new Set(order).size !== ids.length) {
        throw new Error("Include each draft exercise ID exactly once.");
      }
      plan.exercises = order.map(index => plan.exercises[index]);
      ids.splice(0, ids.length, ...change.exerciseIds);
      continue;
    }
    const index = ids.indexOf(change.exerciseId);
    if (index === -1) throw new Error("That exercise is unavailable in this draft.");
    if (change.type === "remove_exercise") {
      if (ids.length === 1) throw new Error("Keep at least one exercise in the draft.");
      ids.splice(index, 1);
      plan.exercises.splice(index, 1);
    } else if (change.type === "set_rest") plan.exercises[index].restSec = change.seconds;
    else if (change.type === "replace_exercise") plan.exercises[index] = withEmptyNotes(change.exercise);
    else if (change.type === "set_sets") plan.exercises[index].sets = change.sets;
    else if (change.type === "set_tempo") plan.exercises[index].tempo = change.tempo;
  }
  const revision = expectedRevision + 1;
  return { write: true, draft: {
    connectionId, draftId: id ?? randomUUID(), revision, status: "pending", original,
    plan: parseSharedWorkoutPlan(plan), exerciseIds: ids, nextExerciseId,
    receipts: [...(id ? receipts : []), { id: requestId, request, revision }],
  } };
}

const draftResult = ({ draftId, revision, status, plan, exerciseIds: ids }) => ({
  draftId, revision, status, plan, exercises: labels(plan, ids),
});

export function createRoutineServer(access) {
  const server = new McpServer({ name: "lastrep-assistant", version: "0.2.0" });
  const register = (name, description, schema, write, handle) => server.registerTool(name, {
    description, inputSchema: z.strictObject(schema),
    annotations: { readOnlyHint: !write, destructiveHint: false, idempotentHint: true },
    _meta: { securitySchemes: [{ type: "oauth2", scopes: [scope] }] },
  }, async args => {
    try {
      return { content: [{ type: "text", text: JSON.stringify(await handle(args)) }] };
    } catch (error) {
      const message = error instanceof RoutineAccessError ? error.message : "Couldn't read or update the routine draft.";
      return { isError: true, content: [{ type: "text", text: message }] };
    }
  });
  register("get_routine", "Read the one Lastrep routine selected during linking, its exercise IDs, and its sourceVersion. Available only if an existing routine was shared.", {}, false,
    async () => {
      const { plan, version } = await access.readRoutine();
      return { plan, sourceVersion: version, exercises: labels(plan, exerciseIds(plan)) };
    });
  register("get_routine_draft", "Read the current revision of the draft in this connection.", { draftId }, false,
    async args => draftResult(await access.readDraft(args.draftId)));
  register("create_routine_draft", "Create a new routine draft when linked in Start a new routine draft mode. Use the user's goals from this conversation. Saving requires review in Lastrep.", {
    requestId: requestIdSchema, title, effortScale: z.enum(["rpe", "rir"]).default("rpe"),
    exercises: z.array(exercise).min(1).max(SHARING_LIMITS.exercises),
  }, true, async args => draftResult(await access.createDraft({ requestId: args.requestId, expectedRevision: 0,
    newPlan: { version: 1, title: args.title, effortScale: args.effortScale, exercises: args.exercises.map(withEmptyNotes) } })));
  register("revise_routine_draft",
    "For the first edit from a shared routine, call get_routine and include its sourceVersion with expectedRevision 0. For further edits to any draft, provide its draftId and expectedRevision. Reuse requestId for an identical retry. Users review and save in Lastrep.",
    {
      draftId: draftId.optional(), requestId: requestIdSchema, sourceVersion: z.string().max(40).optional(),
      expectedRevision: z.number().int().min(0), changes: z.array(edit).min(1).max(8),
    }, true, async args => draftResult(await access.reviseDraft(args)));
  return server;
}

export class RoutineAccessError extends Error {}
