import React from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { NotebookHeader } from "../../ui/notebook/NotebookHeader";
import { useNotebook } from "../../ui/notebook/Notebook";
import { AppGuideTip } from "../../onboarding/live/AppGuide";
import { routineSummary } from "./routineManagement";
import type { Routine } from "./workoutLogModel";
import type { createStyles } from "./workoutLogStyles";

type Props = {
  styles: ReturnType<typeof createStyles>;
  routines: Routine[];
  drafts: [string, Record<string, unknown>][];
  message: string | null;
  loading: boolean;
  failed: boolean;
  retry: () => void;
  close: () => void;
  build: (slot?: string) => void;
  preview: (routine: Routine) => void;
  actions: (routine: Routine) => void;
  apply?: (routine: Routine) => void;
};

export function RoutineLibrary({ styles, routines, drafts, message, loading, failed, retry, close, build, preview, actions, apply }: Props) {
  const { colors } = useNotebook();
  return <View style={{ flex: 1 }}>
    <NotebookHeader title="My routines" onBack={close} />
    <ScrollView contentContainerStyle={{ width: "100%", maxWidth: 800, alignSelf: "center", padding: 20, gap: 12 }}>
      <AppGuideTip topic="routines" id="routine-list" title="Templates for future workouts">
        Tap a routine to preview its sets. Use the menu beside its name to edit, rename, duplicate or delete it.
      </AppGuideTip>
      <TouchableOpacity accessibilityRole="button" style={styles.secondaryButton} onPress={() => build()}>
        <Text style={styles.linkText}>Create routine</Text>
      </TouchableOpacity>
      {message ? <Text accessibilityLiveRegion="polite" style={styles.modalText}>{message}</Text> : null}
      {drafts.length > 0 && <View style={{ gap: 8 }}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Drafts</Text>
        {drafts.map(([slot, draft]) => (
          <TouchableOpacity key={slot} accessibilityRole="button" style={styles.routineCard} onPress={() => build(slot)}>
            <Text style={styles.linkText}>{String(draft.sessionTitle || "Untitled routine")}</Text>
            <Text style={styles.muted}>{Array.isArray(draft.exercises) ? routineSummary(draft.exercises) + " · " : ""}Resume routine draft</Text>
          </TouchableOpacity>
        ))}
      </View>}
      <Text accessibilityRole="header" style={styles.sectionTitle}>Saved routines</Text>
      {failed ? <TouchableOpacity accessibilityRole="button" style={styles.secondaryButton} onPress={retry}>
        <Text style={styles.linkText}>Couldn’t refresh routines. Try again</Text>
      </TouchableOpacity> : loading ? <Text style={styles.muted}>Loading routines…</Text>
        : !routines.length && <Text style={styles.muted}>No routines saved yet.</Text>}
      {routines.map(routine => (
        <View key={routine.id} style={{ paddingBottom: 12, borderBottomWidth: 1, borderColor: colors.rule, gap: 8 }}>
          <View style={styles.routineCardHeader}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Preview ${routine.name}, ${routineSummary(routine.exercises)}`}
              style={{ flex: 1, minHeight: 44, gap: 4 }} onPress={() => preview(routine)}>
              <Text style={styles.pickerText}>{routine.name}</Text>
              <Text style={styles.muted}>{routineSummary(routine.exercises)}</Text>
              <Text numberOfLines={2} style={styles.muted}>{routine.exercises.map(ex => ex.name).join(" · ")}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Actions for ${routine.name}`}
              style={styles.iconButton} onPress={() => actions(routine)}>
              <Ionicons name="ellipsis-horizontal" size={20} color={colors.ink} />
            </TouchableOpacity>
          </View>
          {apply && <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Apply ${routine.name}`}
            style={styles.secondaryButton} onPress={() => apply(routine)}>
            <Text style={styles.linkText}>Apply routine</Text>
          </TouchableOpacity>}
        </View>
      ))}
      <TouchableOpacity accessibilityRole="button" style={styles.secondaryButton} onPress={close}>
        <Text style={styles.secondaryText}>Close</Text>
      </TouchableOpacity>
    </ScrollView>
  </View>;
}
