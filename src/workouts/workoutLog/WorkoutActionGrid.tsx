import React from "react";
import { Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { BookOpen, FilePlus2, RotateCcw, Sparkles, Share2, Trash2 } from "lucide-react-native";
import { useNotebook, useNotebookStyles, notebookScreenSheet } from "../../ui/notebook/Notebook";
import type { NotebookColors } from "../../ui/notebook/tokens";

type Props = {
  versionF2?: boolean;
  hasWorkout: boolean;
  onRoutines: () => void;
  onCreate: () => void;
  onRepeat: () => void;
  onRecommend: () => void;
  onShare: () => void;
  onDiscard: () => void;
};

export function WorkoutActionGrid({ versionF2 = false, hasWorkout, onRoutines, onCreate, onRepeat, onRecommend, onShare, onDiscard }: Props) {
  const { colors } = useNotebook();
  const styles = useNotebookStyles(createStyles);
  const { fontScale } = useWindowDimensions();
  const columns = !hasWorkout || fontScale >= 1.5 ? 2 : 3;
  const actions = [
    { label: "My routines", name: "My routines", Icon: BookOpen, onPress: onRoutines },
    { label: "Create routine", name: "Create routine", Icon: FilePlus2, onPress: onCreate },
    { label: "Repeat workout", name: "Repeat workout", Icon: RotateCcw, onPress: onRepeat },
    { label: "Build workout", name: "Build workout", Icon: Sparkles, onPress: onRecommend },
    ...(hasWorkout ? [
      { label: "Share", name: "Share workout", Icon: Share2, onPress: onShare },
      { label: "Discard", name: "Discard workout", Icon: Trash2, onPress: onDiscard },
    ] : []),
  ];
  return <View style={[styles.grid, versionF2 && { gap: 4, paddingVertical: 6 }]}>
    {Array.from({ length: Math.ceil(actions.length / columns) }, (_, index) => <View key={index} style={[styles.row, versionF2 && { gap: 4 }]}>
      {Array.from({ length: columns }, (_, column) => {
        const action = actions[index * columns + column];
        if (!action) return <View key={column} style={styles.spacer} />;
        const destructive = action.name === "Discard workout";
        return <TouchableOpacity key={action.name} style={[styles.action, versionF2 && { justifyContent: "center", gap: 5, paddingHorizontal: 0, minHeight: 57 }]} accessibilityRole="button" accessibilityLabel={action.name} onPress={action.onPress}>
          <action.Icon accessible={false} size={versionF2 ? 21 : 24} strokeWidth={1.5} color={destructive ? colors.danger : colors.muted} />
          <Text style={[styles.label, destructive && { color: colors.danger }]}>{action.label}</Text>
        </TouchableOpacity>;
      })}
    </View>)}
  </View>;
}
const createStyles = (colors: NotebookColors) => notebookScreenSheet({
  grid: { gap: 24, paddingVertical: 16 },
  row: { flexDirection: "row", alignItems: "stretch", gap: 12 },
  spacer: { flex: 1 },
  action: { flex: 1, minWidth: 0, minHeight: 52, alignItems: "center", justifyContent: "flex-start", gap: 8, paddingHorizontal: 4 },
  label: { color: colors.ink, fontSize: 14, lineHeight: 20, textAlign: "center" },
});
