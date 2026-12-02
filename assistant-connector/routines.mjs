import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { parseSharedWorkoutPlan } from "./generated/sharingContract.ts";

export const scope = "lastrep.routine-draft";
export const draftField = "assistantRoutineDraft";
export const routineIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);
const draftId = z.uuid();
const editId = z.string().regex(/^exercise-[1-9][0-9]*$/);
const edit = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("remove_exercise"), exerciseId: editId }),
  z.strictObject({ type: z.literal("set_rest"), exerciseId: editId, seconds: z.number().int().min(0).max(3600) }),
]);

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
  const { draftId: id, requestId, expectedRevision, changes } = input;
  const own = current?.connectionId === connectionId;
  if (id && (!own || id !== current.draftId)) throw new Error("This draft is unavailable.");
  const request = JSON.stringify({ draftId: id ?? null, expectedRevision, changes });
  const receipts = own ? current.receipts : [];
  const existing = receipts.find(receipt => receipt.id === requestId);
  if (existing) {
    if (existing.request !== request) throw new Error("Use a new request ID for different edits.");
    if (existing.revision === current.revision) return { draft: current, write: false };
    throw new Error("This request was already applied. Open the latest draft.");
  }
  if (!id && current?.status === "pending") throw new Error("Review the pending draft in Lastrep before starting another.");
  if (id && current.status !== "pending") throw new Error("This draft has been reviewed in Lastrep.");
  if (expectedRevision !== (id ? current.revision : 0)) throw new Error("The draft changed. Open its latest revision.");
  if (id && receipts.length >= 40) throw new Error("Review this draft in Lastrep before making more revisions.");

  const original = id ? current.original : source;
  const plan = structuredClone(id ? current.plan : source);
  const ids = id ? [...current.exerciseIds] : exerciseIds(source);
  for (const change of changes) {
    const index = ids.indexOf(change.exerciseId);
    if (index === -1) throw new Error("That exercise is unavailable in this draft.");
    if (change.type === "remove_exercise") {
      if (ids.length === 1) throw new Error("Keep at least one exercise in the draft.");
      ids.splice(index, 1);
      plan.exercises.splice(index, 1);
    } else plan.exercises[index].restSec = change.seconds;
  }
  const revision = expectedRevision + 1;
  return { write: true, draft: {
    connectionId, draftId: id ?? randomUUID(), revision, status: "pending", original,
    plan: parseSharedWorkoutPlan(plan), exerciseIds: ids,
    receipts: [...(id ? receipts : []), { id: requestId, request, revision }],
  } };
}

const draftResult = ({ draftId, revision, status, plan, exerciseIds: ids }) => ({
  draftId, revision, status, plan, exercises: labels(plan, ids),
});

export function createRoutineServer(access) {
  const server = new McpServer({ name: "lastrep-assistant-staging", version: "0.1.0" });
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
  register("get_routine", "Read the one Lastrep routine selected during linking and its exercise IDs.", {}, false,
    async () => {
      const plan = await access.readRoutine();
      return { plan, exercises: labels(plan, exerciseIds(plan)) };
    });
  register("get_routine_draft", "Read the current revision of the draft in this connection.", { draftId }, false,
    async args => draftResult(await access.readDraft(args.draftId)));
  register("revise_routine_draft",
    "Draft edits for the selected routine. For the first draft, omit draftId and use expectedRevision 0. For later edits, use its exact ID and revision. Reuse requestId for an identical retry. Users review and save in Lastrep.",
    {
      draftId: draftId.optional(), requestId: z.string().trim().min(1).max(100),
      expectedRevision: z.number().int().min(0), changes: z.array(edit).min(1).max(8),
    }, true, async args => draftResult(await access.reviseDraft(args)));
  return server;
}

export class RoutineAccessError extends Error {}
