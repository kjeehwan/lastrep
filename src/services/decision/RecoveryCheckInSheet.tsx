import { AppGuideTip } from "../../onboarding/live/AppGuide";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Text, TouchableOpacity, View } from "react-native";
import Slider from "@react-native-community/slider";
import { useNotebook } from "../../ui/notebook/Notebook";
import type { PlannedWorkoutSummary } from "../../types/decision";
import { TodayPlanContextModal } from "./TodayPlanContextModal";
import { adjustRecoveryRating, androidRatingProps, ratingMidpoint, ratingValue } from "./recoveryRating";
import { emptyRecoveryRatings, loadRecoveryCheckIn, saveRecoveryCheckIn, type DailyRecoveryCheckIn } from "./recoveryCheckIn";

const noPlan: PlannedWorkoutSummary = { source: "none", title: null, exerciseNames: [] };

/** Home and Workout edit the same dated record. Nothing is written on Cancel. */
export function RecoveryCheckInSheet({ uid, plan = noPlan, onClose, onSaved, requiredForReview = false, embedded = false }: {
  embedded?: boolean;
  requiredForReview?: boolean;
  uid: string; plan?: PlannedWorkoutSummary; onClose: () => void;
  onSaved: (value: DailyRecoveryCheckIn) => void | Promise<void>;
}) {
  const { colors } = useNotebook();
  const compact = !!colors.pilot;
  const endpoints = { soreness: ["None", "Severe"], fatigue: ["Rested", "Exhausted"], motivation: ["Low", "High"] };
  const [initial, setInitial] = useState<DailyRecoveryCheckIn | null>(null);
  const [ratings, setRatings] = useState(emptyRecoveryRatings);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    void loadRecoveryCheckIn(uid).then(value => {
      if (!alive) return;
      setInitial(value); setRatings(value?.ratings ?? emptyRecoveryRatings()); setLoaded(true);
    }).catch(() => { if (alive) setError("Couldn't load your check-in. Try again."); });
    return () => { alive = false; };
  }, [uid, attempt]);
  return <TodayPlanContextModal embedded={embedded} loading={!loaded} visible context={initial?.context ?? null} plan={plan} saving={saving}
    title="Recovery check-in" saveLabel="Save check-in" saveError={error} onClose={onClose}
    intro={requiredForReview ? "Record today's soreness, fatigue and motivation before reviewing your workout. Add any pain or activity that may affect it." : compact ? "Your readiness score uses all three ratings and recent sleep." : undefined}
    onSave={context => {
      if (saving) return;
      if (requiredForReview && Object.values(ratings).some(value => value == null)) { setError("Record soreness, fatigue and motivation to review today's workout."); return; }
      const value: DailyRecoveryCheckIn = { dateKey: context.dateKey, ratings, context, painAnswered: true };
      setSaving(true); setError(null);
      void saveRecoveryCheckIn(uid, value).then(() => onSaved(value)).catch(() => {
        setError("Couldn't save your check-in. Your changes are still here. Try again.");
      }).finally(() => setSaving(false));
    }}>
    <AppGuideTip inDialog topic={["home", "plan"]} id="recovery-real" title="Record how you feel today">Adjust the ratings and add any pain areas or additional activity that may affect training. Save check-in updates today’s record, shared by Home and Today’s Plan. Cancel keeps the previous record.</AppGuideTip>
    {!loaded ? error ? <TouchableOpacity accessibilityRole="button" onPress={()=>{setError(null);setAttempt(value=>value+1);}}><Text style={{color:colors.accent,paddingVertical:16}}>Try again</Text></TouchableOpacity> : <ActivityIndicator color={colors.ink}/> : (["soreness", "fatigue", "motivation"] as const).map(key => <View key={key} style={{ paddingVertical: compact ? 8 : 12, gap: compact ? 2 : 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 44, gap: 8 }}>
      {compact ? <>
        <Text style={{ flex: 1, fontWeight: "600", color: requiredForReview && error && ratings[key] == null ? colors.danger : colors.ink, fontSize: 17 }}>
          {key[0].toUpperCase() + key.slice(1)}
        </Text>
        <Text style={{ color: colors.accent, fontSize: 16, fontWeight: "600" }}>{ratings[key] == null ? "Not rated" : ratings[key] + "/10"}</Text>
      </> : <>
      <Text style={{ flex: 1, color: requiredForReview && error && ratings[key] == null ? colors.danger : colors.ink, fontSize: 16 }}>{key[0].toUpperCase() + key.slice(1)}{requiredForReview && ratings[key] == null ? " (required)" : ""} · {ratings[key] == null ? "Not recorded" : `${ratings[key]}/10`}</Text>
      {ratings[key] == null && <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Set ${key} to 5 out of 10`}
        disabled={saving} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 4 }}
        onPress={() => setRatings(previous => ({ ...previous, [key]: 5 }))}>
        <Text style={{ color: colors.accent, fontWeight: "600" }}>Use 5/10</Text>
      </TouchableOpacity>}
      </>}
      </View>
      <View {...(Platform.OS === "android" ? androidRatingProps(key, ratings[key], saving, action =>
        setRatings(previous => ({ ...previous, [key]: adjustRecoveryRating(previous[key], action) }))
      ) : {})}>
        <Slider style={compact ? { height: 44 } : undefined} tapToSeek accessibilityLabel={key}
          importantForAccessibility={Platform.OS === "android" ? "no-hide-descendants" : "auto"}
          minimumValue={0} maximumValue={10} step={1} value={ratings[key] ?? ratingMidpoint} disabled={saving}
          minimumTrackTintColor={ratings[key] == null ? (compact ? colors.muted : colors.rule) : colors.accent} maximumTrackTintColor={compact ? colors.muted : colors.rule}
          thumbTintColor={ratings[key] == null ? colors.muted : colors.accent}
          accessibilityValue={ratingValue(ratings[key])}
          onSlidingComplete={value => setRatings(previous => ({ ...previous, [key]: value }))}
          onValueChange={value => setRatings(previous => ({ ...previous, [key]: value }))} />
      </View>
      {compact && <View style={{flexDirection:"row",justifyContent:"space-between"}}>
        {endpoints[key].map(label => <Text key={label} style={{color: colors.muted,fontSize:14}}>{label}</Text>)}
      </View>}
    </View>)}
  </TodayPlanContextModal>;
}
