import React, { useEffect, useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Lang } from "../../lib/i18n";
import { scheduleKeys, screenCopy } from "../../lib/home";
import { AppColors, contrastText } from "../../lib/theme";

export type ScheduleKey = typeof scheduleKeys[number];
const defaults: Record<ScheduleKey, [string, string]> = {
  school: ["09:00", "15:00"], work: ["09:00", "18:00"],
  training: ["18:00", "19:00"], sleep: ["23:00", "07:00"],
};
const copy = {
  en: { empty: "Set time", range: "Interval", single: "One time", from: "From", to: "To", clear: "Clear", done: "Done", next: "Next day", hours: "Hours", minutes: "Minutes", cancel: "Cancel" },
  ru: { empty: "Задать время", range: "Интервал", single: "Одно время", from: "С", to: "До", clear: "Очистить", done: "Готово", next: "Следующий день", hours: "Часы", minutes: "Минуты", cancel: "Отмена" },
  hy: { empty: "Նշել ժամը", range: "Միջակայք", single: "Մեկ ժամ", from: "Սկիզբ", to: "Ավարտ", clear: "Մաքրել", done: "Պատրաստ է", next: "Հաջորդ օրը", hours: "Ժամ", minutes: "Րոպե", cancel: "Չեղարկել" },
};
const two = (n: number) => String(n).padStart(2, "0");
const row = 44;

function parseTime(value: string) {
  const match = /^\s*([01]?\d|2[0-3]):([0-5]\d)(?:\s*[-–—]\s*([01]?\d|2[0-3]):([0-5]\d))?\s*$/.exec(value);
  return match && { start: two(+match[1]) + ":" + match[2], end: match[3] && two(+match[3]) + ":" + match[4] };
}

export function ScheduleField({ label, value, lang, colors, onPress }: {
  label: string; value: string; lang: Lang; colors: AppColors; onPress: () => void;
}) {
  const times = parseTime(value);
  const overnight = times?.end && times.end < times.start;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [
      styles.field, { backgroundColor: pressed ? colors.soft : colors.input, borderColor: colors.border },
    ]}>
      <Text style={{ color: colors.text, fontWeight: "600" }}>{label}</Text>
      <Text style={[styles.value, { color: value ? colors.text : colors.muted }]}>
        {value || copy[lang].empty}{overnight ? "  +1" : ""}
      </Text>
      <Text accessible={false} style={{ color: colors.muted, fontSize: 21 }}>›</Text>
    </Pressable>
  );
}

function Wheel({ count, value, label, colors, onChange }: {
  count: number; value: number; label: string; colors: AppColors; onChange: (v: number) => void;
}) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const initial = useRef(value);
  const select = (v: number) => {
    scroll.current?.scrollTo({ y: row * v, animated: false });
    onChange(v);
  };
  return (
    <View accessible accessibilityLabel={label} accessibilityRole="adjustable"
      accessibilityValue={{ min: 0, max: count - 1, now: value }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) => select(Math.max(0, Math.min(count - 1, value + (nativeEvent.actionName === "increment" ? 1 : -1))))}
      style={{ width: 78, height: row * 3 }}>
      <ScrollView ref={scroll} showsVerticalScrollIndicator={false} snapToInterval={row}
        decelerationRate="fast" bounces={false} overScrollMode="never" scrollEventThrottle={16}
        onContentSizeChange={() => scroll.current?.scrollTo({ y: initial.current * row, animated: false })}
        onScroll={({ nativeEvent }) => onChange(Math.max(0, Math.min(count - 1, Math.round(nativeEvent.contentOffset.y / row))))}
        contentContainerStyle={{ paddingVertical: row }}>
        {Array.from({ length: count }, (_, i) => (
          <Pressable key={i} onPress={() => select(i)} style={styles.wheelRow}>
            <Text style={[styles.digit, { color: i === value ? colors.text : colors.muted, opacity: i === value ? 1 : 0.65 }]}>{two(i)}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

export function SchedulePicker({ name, value, lang, colors, accent, onClose, onApply }: {
  name: ScheduleKey; value: string; lang: Lang; colors: AppColors; accent: string;
  onClose: () => void; onApply: (value: string) => void;
}) {
  const parsed = parseTime(value);
  const [start, setStart] = useState(parsed?.start ?? defaults[name][0]);
  const [end, setEnd] = useState(parsed?.end || defaults[name][1]);
  const [range, setRange] = useState(!parsed || !!parsed.end);
  const [editingEnd, setEditingEnd] = useState(false);
  const t = copy[lang];
  const time = editingEnd ? end : start;
  const setTime = editingEnd ? setEnd : setStart;
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const transition = Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true });
    transition.start();
    return () => transition.stop();
  }, [opacity]);
  const option = (label: string, selected: boolean, press: () => void) => (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={press}
      style={[styles.option, { backgroundColor: selected ? colors.soft : colors.input, borderColor: selected ? accent : colors.border }]}>
      <Text style={{ color: selected ? colors.softText : colors.muted, fontWeight: "600", textAlign: "center" }}>{label}</Text>
    </Pressable>
  );
  return (
    <Animated.View accessibilityViewIsModal style={[styles.overlay, { opacity }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={t.cancel} onPress={onClose} style={StyleSheet.absoluteFill} />
      <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text accessibilityRole="header" style={{ color: colors.text, fontWeight: "700", fontSize: 20 }}>{screenCopy[lang][name]}</Text>
        <View style={styles.line}>
          {option(t.range, range, () => setRange(true))}
          {option(t.single, !range, () => { setRange(false); setEditingEnd(false); })}
        </View>
        {range && <View style={styles.line}>
          {option(t.from + "  " + start, !editingEnd, () => setEditingEnd(false))}
          {option(t.to + "  " + end + (end < start ? "\n" + t.next : ""), editingEnd, () => setEditingEnd(true))}
        </View>}
        <View key={String(editingEnd)} style={styles.wheels}>
          <View pointerEvents="none" style={[styles.band, { backgroundColor: colors.input }]} />
          <Wheel label={t.hours} colors={colors} count={24} value={+time.slice(0, 2)}
            onChange={v => setTime(prev => two(v) + prev.slice(2))} />
          <Text style={[styles.digit, { color: colors.muted }]}>:</Text>
          <Wheel label={t.minutes} colors={colors} count={60} value={+time.slice(3)}
            onChange={v => setTime(prev => prev.slice(0, 3) + two(v))} />
        </View>
        <View style={styles.line}>
          <Pressable accessibilityRole="button" style={styles.action} onPress={() => onApply("")}><Text style={{ color: colors.muted }}>{t.clear}</Text></Pressable>
          <Pressable accessibilityRole="button" style={[styles.action, { backgroundColor: accent }]} onPress={() => onApply(range ? start + " – " + end : start)}>
            <Text style={{ color: contrastText(accent), fontWeight: "700" }}>{t.done}</Text>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10, minHeight: 50, borderWidth: 1, borderRadius: 14, marginBottom: 8 },
  value: { flex: 1, textAlign: "right", fontVariant: ["tabular-nums"] },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", paddingHorizontal: 16 },
  panel: { width: "100%", maxWidth: 390, gap: 10, padding: 16, borderWidth: 1, borderRadius: 22 },
  line: { flexDirection: "row", gap: 8 },
  option: { flex: 1, minHeight: 44, padding: 6, justifyContent: "center", borderWidth: 1, borderRadius: 12 },
  wheels: { height: row * 3, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  wheelRow: { height: row, alignItems: "center", justifyContent: "center" },
  digit: { fontSize: 25, fontWeight: "600", fontVariant: ["tabular-nums"] },
  band: { position: "absolute", height: row, left: 0, right: 0, top: row, borderRadius: 10 },
  action: { flex: 1, minHeight: 44, borderRadius: 12, justifyContent: "center", alignItems: "center" },
});
