import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useIsFocused } from "expo-router";
import { sleepChartOffset } from "../sleepChartOffset";
import { Pencil } from "lucide-react-native";
import { useNotebook } from "../../ui/notebook/Notebook";
import { notebookFonts } from "../../ui/notebook/tokens";
import { shiftSleepDate, sleepDurationText, type SleepDay } from "../sleepSessionModel";
import { sleepDisplayDate } from "./SleepEntryEditor";

export function SleepHistoryChart({ ready = true, days, selected, anchor, target, onSelect, onEditTarget }: { ready?: boolean; days: SleepDay[]; selected: string; anchor: string; target: number; onEditTarget: () => void; onSelect: (key: string) => void }) {
  const { colors } = useNotebook();
  const { fontScale } = useWindowDimensions();
  const focused = useIsFocused();
  const large = fontScale >= 1.5;
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offset = useRef<number | undefined>(undefined);
  const browsing = useRef(false);
  const [positioned, setPositioned] = useState<string | null>(null);
  const [contentWidth, setContentWidth] = useState(0);
  const dates = Array.from({ length: 14 }, (_, index) => shiftSleepDate(anchor, index - 13));
  const pilot = !!colors.pilot;
  const [viewport, setViewport] = useState(0);
  const minimum = large ? 100 : 44;
  const columns = Math.max(1, Math.min(dates.length, Math.floor(viewport / minimum)));
  const cell = pilot ? Math.max(minimum, viewport / columns) : large ? 100 : 56;
  const plot = large ? 200 : pilot ? 112 : 144;
  const targetLabel = sleepDurationText(target).replace(/ 00 min$/, "");
  const [targetHeight, setTargetHeight] = useState(44);
  const scale = Math.max(10, target + 1, ...days.filter((day) => dates.includes(day.dateKey)).map((day) => day.hours));
  const text = { color: colors.muted, fontFamily: notebookFonts.body, fontSize: 15 };
  const selectedIndex = pilot ? dates.indexOf(selected) : -1;
  const lastSelection = useRef<string | null>(null);
  const count = dates.length;
  const layoutKey = anchor + "/" + viewport + "/" + cell;
  useEffect(() => { offset.current = undefined; }, [anchor]);
  useEffect(() => { browsing.current = false; }, [focused, layoutKey]);
  useEffect(() => {
    // Android can restore a stale offset while switching tabs. Wait for both
    // measurements and issue one bounded scroll for the final column size.
    if (!focused || viewport <= 0 || Math.abs(contentWidth - cell * count) > 1) return;
    const frame = requestAnimationFrame(() => {
      const keepPosition = offset.current != null && lastSelection.current === selected;
      const x = sleepChartOffset(count, cell, viewport, keepPosition ? -1 : selectedIndex,
        offset.current);
      offset.current = x >= cell * count - viewport - 1 ? undefined : x;
      lastSelection.current = selected;
      scroll.current?.scrollTo({ x, animated: false });
      setPositioned(layoutKey);
    });
    return () => cancelAnimationFrame(frame);
  }, [focused, viewport, cell, count, selected, selectedIndex, contentWidth, layoutKey]);
  return <View style={{ gap: 12 }}>
    <View style={{ flexDirection: "row", paddingTop: pilot ? Math.max(0, targetHeight / 2 - plot * (1 - target / scale)) : 0 }}>
    <ScrollView ref={scroll} onLayout={event => setViewport(event.nativeEvent.layout.width)} horizontal
      onScroll={event => {
        if (!focused || !browsing.current) return;
        const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
        // Keep the latest night pinned across changes in the target label width.
        offset.current = contentOffset.x >= contentSize.width - layoutMeasurement.width - 1
          ? undefined : Math.max(0, contentOffset.x);
      }}
      scrollEventThrottle={16} showsHorizontalScrollIndicator={false}
      onScrollBeginDrag={() => { browsing.current = true; }}
      onMomentumScrollEnd={() => { browsing.current = false; }}
      onContentSizeChange={width => setContentWidth(width)} style={{ flex: 1, opacity: positioned === layoutKey ? 1 : 0 }}>
      <View style={{ flexDirection: "row", width: cell * dates.length }}>
        {pilot && selectedIndex >= 0 && <View pointerEvents="none" style={{ position: "absolute", left: cell * selectedIndex, width: cell, top: 0, bottom: 0, borderRadius: 9, backgroundColor: colors.accentSoft }} />}
        <View pointerEvents="none" style={{ position: "absolute", top: plot * (1 - target / scale), width: "100%", borderTopWidth: 1, borderStyle: "dashed", borderColor: pilot ? colors.muted : colors.border }} />
        {dates.map((date, index) => {
          const day = ready ? days.find((value) => value.dateKey === date) : undefined;
          return <Pressable key={date} accessibilityRole="button" accessibilityState={{ selected: date === selected }} accessibilityLabel={`${sleepDisplayDate(date)}: ${ready ? sleepDurationText(day?.hours ?? null) : "Not loaded"}`} onPress={() => onSelect(date)} style={{ width: cell, gap: 8, paddingHorizontal: 4, alignItems: "center", paddingBottom: 8 }}>
            <View style={{ height: plot, justifyContent: "flex-end", alignItems: "center" }}>
              {day ? <View style={{ width: large ? 32 : pilot ? 15 : 20, height: Math.max(2, day.hours / scale * plot), backgroundColor: date === selected ? colors.accent : pilot ? colors.muted : colors.border, borderRadius: pilot ? 9 : 2 }} /> : pilot ? <View style={{ width: 5, height: 5, opacity: ready ? 1 : 0, borderRadius: 3, backgroundColor: colors.muted }} /> : <View style={{ width: large ? 32 : 20, height: 8, opacity: ready ? 1 : 0, borderWidth: 1, borderColor: colors.border, borderRadius: 2 }} />}
            </View>
            <Text style={{ ...text, textAlign: "center", color: date === selected ? colors.accent : colors.muted }}>{!pilot && (index === 0 || date.endsWith("-01")) ? sleepDisplayDate(date).replace(/,?\s*\d{4}/, "") : Number(date.slice(-2))}</Text>
          </Pressable>;
        })}
      </View>
    </ScrollView>
      {pilot && <Pressable accessibilityRole="button" accessibilityLabel={`Edit sleep target, ${targetLabel}`}
        onLayout={event => setTargetHeight(event.nativeEvent.layout.height)}
        onPress={onEditTarget}
        style={{ alignSelf: "flex-start", top: plot * (1 - target / scale) - targetHeight / 2, minHeight: 44, minWidth: 44, maxWidth: "42%", paddingLeft: 6, gap: 4, flexDirection: "row", alignItems: "center" }}>
        <Text style={{ ...text, flexShrink: 1, fontFamily: notebookFonts.semibold, color: colors.accent }}>{targetLabel}</Text>
        <Pencil size={15} color={colors.accent} />
      </Pressable>}
    </View>
    {(!pilot || !ready) && <Text style={text}>{ready ? "Tap a date. The dashed line marks your target." : "Load this history before comparing dates."}</Text>}
  </View>;
}
