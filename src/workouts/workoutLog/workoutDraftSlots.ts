/** Account-scoped parked drafts. A path switch saves its source before replacing the editor. */
import { normalizeProgramLink, programDayLink, sameProgramAssignment, type ProgramRecord, type ProgramRun } from "../programFlow";
export type DraftSlots = Record<string, Record<string, unknown>>;
export function partitionDrafts(slots: DraftSlots) {
  const workouts: DraftSlots = {};
  const routines: DraftSlots = {};
  for (const [slot, draft] of Object.entries(slots)) {
    (draft.routineBuilderMode ? routines : workouts)[slot] = draft;
  }
  return { workouts, routines };
}

/** Publish the current draft and parked drafts together, never as two partial lists. */
export async function loadWorkoutDraftCache(storage: {multiGet:(keys:string[])=>Promise<readonly (readonly [string,string|null])[]>}, currentKey:string, parkedKey:string) {
  const entries=await storage.multiGet([currentKey,parkedKey]);
  const values=new Map(entries);
  return {raw:values.get(currentKey)??null,slots:readDraftSlots(values.get(parkedKey)??null)};
}
export function mergeWorkoutDraftCache(raw: string | null, slots: DraftSlots) {
  const current = raw ? JSON.parse(raw) : null;
  const all = { ...slots };
  let activeSlot: string | null = null;
  if (current && hasResumableWorkoutDraft(current)) {
    const link = normalizeProgramLink(current.programLink);
    const slot = link ? programDraftSlot(link.runId, link.ordinal)
      : typeof current.workoutSlot === "string" ? current.workoutSlot : "single";
    activeSlot = slot;
    all[slot] = current;
  }
  return { all, activeSlot };
}

type DraftSchedule = { programs: ProgramRecord[]; loaded: boolean; error: string | null; run: ProgramRun | null };

// Keep the original slot and edits. Only a matching live assignment can be shown as current.
export function draftScheduleNotice(draft: Record<string, unknown>, data: DraftSchedule) {
  const link = normalizeProgramLink(draft.programLink);
  if (!link) return null;
  if (!data.loaded || data.error) return "Schedule unavailable";
  const program = data.programs.find(item => item.id === link.programId);
  if (!program || program.deleting) return "Program removed";
  if (program.runId !== link.runId) return "Previous run";
  if (data.run?.programId !== program.id || data.run.id !== link.runId) return "Schedule unavailable";
  return sameProgramAssignment(link, programDayLink(program, data.run, link.ordinal)) ? null : "Schedule changed";
}

export function workoutDraftContext(draft: Record<string, unknown>, data: DraftSchedule) {
  if (draft.routineBuilderMode) return "Routine draft";
  const link = normalizeProgramLink(draft.programLink);
  if (!link) return "Separate workout";
  const program = data.programs.find(item => item.id === link.programId);
  return [program?.name, `Day ${link.dayNumber}`, draftScheduleNotice(draft, data)].filter(Boolean).join(" \u00b7 ");
}
export const programDraftSlot=(runId:string,ordinal:number)=>`program:${runId}:${ordinal}`;
export const serializeDraftSlot=(draft:Record<string,unknown>,savedAt=Date.now())=>JSON.stringify({...draft,draftSavedAt:savedAt});
/** Resume unfinished sessions on today's date without changing their sets or program occurrence. */
export function refreshResumedWorkoutDate(draft: Record<string, unknown>, today: string) {
  const date = draft.sessionDateText;
  if (draft.routineBuilderMode || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date >= today) return draft;
  return { ...draft, sessionDateText: today };
}
export function readDraftSlots(raw: string | null): DraftSlots {
  if (!raw) return {};
  const value = JSON.parse(raw);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Saved workout drafts couldn't be read. They have been preserved.");
  if(Object.values(value).some(draft=>!draft||typeof draft!=="object"||Array.isArray(draft)||!Array.isArray((draft as Record<string,unknown>).exercises)))throw new Error("A saved workout draft couldn't be read. All drafts have been preserved.");
  return value;
}
export const inWorkoutBuilder = (slot: string) => slot.startsWith("builder:workout:");

export function switchDraftSlot(
  slots: DraftSlots, source: Record<string, unknown>, destination: string,
  seed: Record<string, unknown>, newStandaloneSlot?: () => string,
): { slots: DraftSlots; draft: Record<string, unknown>; preservedDraft?: boolean } {
  const sourceSlot = typeof source.workoutSlot === "string" ? source.workoutSlot : "single";
  const next = { ...slots };
  // Returning from a nested builder also restores a title-only or timer-only editor.
  if (hasResumableWorkoutDraft(source) || inWorkoutBuilder(destination)) next[sourceSlot] = source;
  else delete next[sourceSlot];
  const existing = next[destination];
  const scheduled = normalizeProgramLink(seed.programLink);
  if (existing && scheduled && newStandaloneSlot) {
    const saved = normalizeProgramLink(existing.programLink);
    if (sameProgramAssignment(saved, scheduled)) {
      return { slots: next, draft: { ...existing, programLink: scheduled } };
    }
    // The schedule owns the program slot. Keep the previous workout available separately.
    const standaloneSlot = newStandaloneSlot();
    delete next[destination];
    next[standaloneSlot] = {
      ...existing, workoutSlot: standaloneSlot, programLink: null, workoutSaveId: null,
    };
    return { slots: next, draft: { ...seed, workoutSlot: destination }, preservedDraft: true };
  }
  return { slots: next, draft: existing ?? { ...seed, workoutSlot: destination } };
}

/** Opening an untouched routine builder does not make it a resumable draft. */
export function hasResumableWorkoutDraft(draft: Record<string, unknown>) {
  return Boolean(Array.isArray(draft.exercises) && draft.exercises.length ||
    draft.routineBuilderMode && typeof draft.sessionTitle === "string" && draft.sessionTitle.trim());
}
