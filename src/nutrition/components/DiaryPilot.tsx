import React, { useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { ChevronDown, ChevronUp, Ellipsis, Plus } from "lucide-react-native";
import { useNotebook } from "../../ui/notebook/Notebook";
import { notebookFonts } from "../../ui/notebook/tokens";

type Amount = { title: string; value: number; target: number | null; unit: string };
const number = (n: number) => Math.round(n).toLocaleString();
const semi = notebookFonts.semibold;
const body = notebookFonts.body;

function Progress({ amount, tone, share }: { amount: Amount; tone: string; share?: number }) {
  const { colors } = useNotebook();
  const { title, value, target, unit } = amount;
  const delta = target == null ? null : Math.round(target) - Math.round(value);
  const secondary = { color: colors.muted, fontFamily: body, fontSize: 16 };
  return <View style={{ flex: share, gap: 4 }}>
    <Text style={{ fontFamily: semi, color: colors.ink, fontSize: 17 }}>{title}</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 4 }}>
      <Text style={{ fontFamily: semi, color: colors.ink, fontSize: 29 }}>{number(value)}</Text>
      <Text style={secondary}>{target == null ? unit : `/ ${number(target)} ${unit}`}</Text>
    </View>
    {target != null && target > 0 && delta != null && <>
      <View style={{ backgroundColor: colors.rule, height: 5, borderRadius: 3, overflow: "hidden", marginVertical: 3 }}>
        <View style={{ height: 5, backgroundColor: tone, width: `${Math.min(100, Math.max(0, value / target * 100))}%` }} />
      </View>
      <Text style={secondary}>{delta === 0 ? "Target reached" : `${number(Math.abs(delta))} ${unit} ${delta > 0 ? "left" : "over"}`}</Text>
    </>}
  </View>;
}

export function DiarySummary({ energy, protein, setup, breakdown }: {
  energy: Amount; protein: Amount; setup: React.ReactNode; breakdown: React.ReactNode;
}) {
  const { colors, dark } = useNotebook();
  const { width, fontScale } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const stacked = Math.min(width, 760) - 90 < 270 * fontScale;
  return <View style={{ backgroundColor: colors.surface, paddingHorizontal: 16, paddingTop: 14,
    borderWidth: 1, borderColor: colors.rule, borderRadius: 12 }}>
    <View style={{ flexDirection: stacked ? "column" : "row", gap: 16, paddingBottom: 12 }}>
      <Progress amount={energy} tone={colors.accent} share={stacked ? undefined : 55} />
      <Progress amount={protein} tone={dark ? "#B4A2FF" : "#7773B2"} share={stacked ? undefined : 45} />
    </View>
    {setup}
    {breakdown && <>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
        style={{ minHeight: 48, flexDirection: "row", alignItems: "center", borderTopColor: colors.rule, borderTopWidth: 1 }}>
        <Text style={{ flex: 1, color: colors.accent, fontFamily: semi, fontSize: 17 }}>Macro breakdown</Text>
        {expanded ? <ChevronUp size={20} color={colors.accent} /> : <ChevronDown size={20} color={colors.accent} />}
      </Pressable>
      {expanded && <View style={{ gap: 14, paddingBottom: 14 }}>{breakdown}</View>}
    </>}
  </View>;
}

type RowProps = {
  label: string; time: string; energy: string; protein: number; foods: string[];
  expanded: boolean; toggle: () => void; onOpen: () => void; onTime: () => void;
  onOptions: () => void; add: React.ReactNode; reorder: boolean;
  up?: () => void; down?: () => void; macros: React.ReactNode;
};

export function DiaryMealRow(props: RowProps) {
  const { colors } = useNotebook();
  const { fontScale, width } = useWindowDimensions();
  const { label, foods, expanded, reorder } = props;
  const filled = foods.length > 0;
  const large = width - 152 < 220 * fontScale;
  const action = { minHeight: 48, minWidth: 48, alignItems: "center", justifyContent: "center" } as const;
  const secondary = { color: colors.muted, fontFamily: body, fontSize: 16 };
  const link = { color: colors.accent, fontFamily: semi, fontSize: 17 };
  const title = <Text style={{ color: colors.ink, fontFamily: semi, fontSize: 21 }}>{label}</Text>;
  return <View style={{ borderTopWidth: 1, borderTopColor: colors.rule, paddingVertical: 9 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      {reorder ? <>
        <View style={{ flex: 1 }}>{title}</View>
        <Pressable style={action} accessibilityRole="button" accessibilityLabel={`Move ${label} up`} disabled={!props.up} onPress={props.up}>
          <ChevronUp size={22} color={props.up ? colors.accent : colors.rule} />
        </Pressable>
        <Pressable style={action} accessibilityRole="button" accessibilityLabel={`Move ${label} down`} disabled={!props.down} onPress={props.down}>
          <ChevronDown size={22} color={props.down ? colors.accent : colors.rule} />
        </Pressable>
      </> : <>
        <Pressable accessibilityRole="button" accessibilityState={filled ? { expanded } : undefined}
          onPress={filled ? props.toggle : props.onOpen}
          style={{ flex: 1, minHeight: 48, flexDirection: large ? "column" : "row", gap: 4,
            justifyContent: "center", alignItems: large ? "stretch" : "center" }}>
          <View style={!large && { flex: 1 }}>
            {title}
            {filled && <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 3 }}>
              <Text style={secondary}>{props.time} · {foods.length} {foods.length === 1 ? "item" : "items"}</Text>
              {expanded ? <ChevronUp color={colors.muted} size={16}/> : <ChevronDown color={colors.muted} size={16}/>}
            </View>}
          </View>
          {filled && <View style={{ alignItems: large ? "flex-start" : "flex-end", flexShrink: 1 }}>
            <Text style={{ fontFamily: semi, color: colors.ink, fontSize: 17 }}>{props.energy}</Text>
            <Text style={secondary}>{number(props.protein)} g protein</Text>
          </View>}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Options for ${label}`} onPress={props.onOptions} style={action}>
          <Ellipsis color={colors.muted} size={20} />
        </Pressable>
        {props.add}
      </>}
    </View>
    {expanded && filled && !reorder && <View style={{ paddingTop: 8, gap: 6 }}>
      {foods.map((name, index) => <Text key={index} style={{ fontFamily: body, color: colors.ink, fontSize: 17 }}>{name}</Text>)}
      {props.macros}
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 12 }}>
        <Pressable accessibilityRole="button" style={action} onPress={props.onTime}><Text style={link}>Edit time</Text></Pressable>
        <Pressable accessibilityRole="button" style={action} onPress={props.onOpen}><Text style={link}>View meal</Text></Pressable>
      </View>
    </View>}
  </View>;
}

export function DiaryAddIcon() {
  const { colors } = useNotebook();
  return <View style={{ alignItems: "center", justifyContent: "center", minHeight: 48, minWidth: 48, paddingHorizontal: 6,
    backgroundColor: colors.accentSoft, borderRadius: 10 }}>
    <Plus size={21} color={colors.accent} />
  </View>;
}
