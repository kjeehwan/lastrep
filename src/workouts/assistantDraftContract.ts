import type { SharedWorkoutPlan } from "../sharing/sharingContract";

export const assistantDraftDemoProjectId = "demo-lastrep-assistant-review";
export const assistantDraftDemoField = "assistantRoutineDraftDemo";
export const assistantDraftStagingProjectId = "lastrep-assistant-staging";
export const assistantDraftField = "assistantRoutineDraft";

export type AssistantDraftOutcome = "pending" | "saved" | "discarded";
export type AssistantRoutineDraft = {
  draftId: string;
  revision: number;
  status: AssistantDraftOutcome;
  original: SharedWorkoutPlan | null;
  plan: SharedWorkoutPlan;
  exerciseIds?: string[];
};
