import { Text, View } from "react-native";
import { Lang, tr } from "../../lib/i18n";
import { AppColors, makeStyles } from "../../lib/theme";
import { State, UI_COPY, buildBehaviorInsights } from "../../lib/home";
import { Card } from "./Shared";

export function StatsTab({
  s,
  pct,
  lang,
  styles,
  colors,
  accent,
}: {
  s: State;
  pct: number;
  lang: Lang;
  styles: ReturnType<typeof makeStyles>;
  colors: AppColors;
  accent: string;
}) {
  const copy = UI_COPY[lang] || UI_COPY.en;
  const totalDone = s.tasks.filter((t) => t.done).length;
  const insights = buildBehaviorInsights(s.tasks, lang);

  const metrics = [
    { label: tr(lang, "xp"), value: `${s.xp}` },
    { label: tr(lang, "level"), value: `${s.level ?? 1}/10` },
    { label: tr(lang, "streak"), value: `${s.streak}` },
    { label: copy.focusedMin, value: `${s.focusMinutes ?? 0}` },
  ];

  const badges = [
    { icon: "⚡", title: "First Step", unlocked: totalDone >= 1 },
    { icon: "🔥", title: "3-Day Streak", unlocked: s.streak >= 3 },
    { icon: "🎯", title: "Focus Master", unlocked: (s.focusMinutes ?? 0) >= 50 },
    { icon: "🏆", title: "Iron Will 100 XP", unlocked: s.xp >= 100 },
  ];

  return (
    <>
      <Card title={tr(lang, "discipline")} styles={styles}>
        <View style={styles.statHeroRow}>
          <Text style={[styles.big, { color: accent }]}>{pct}%</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.taskTitle}>{tr(lang, "todayShort")}</Text>
            <Text style={styles.small}>
              {tr(lang, "tasks")}: {totalDone}/{s.tasks.length}
            </Text>
          </View>
        </View>
        <View style={[styles.progress, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${pct}%`, backgroundColor: accent },
            ]}
          />
        </View>
      </Card>

      <View style={styles.statGrid}>
        {metrics.map((m) => (
          <View
            key={m.label}
            style={[
              styles.statTile,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.statValue, { color: accent }]}>{m.value}</Text>
            <Text style={styles.small} numberOfLines={1}>
              {m.label}
            </Text>
          </View>
        ))}
      </View>

      {/* AI Behavioral Mirror */}
      <Card title={copy.mirrorTitle} styles={styles}>
        {insights.length === 0 ? (
          <Text style={styles.muted}>{copy.mirrorNoData}</Text>
        ) : (
          insights.map((line, i) => (
            <View
              key={i}
              style={[
                styles.answer,
                {
                  backgroundColor: colors.soft,
                  marginTop: i === 0 ? 0 : 8,
                },
              ]}
            >
              <Text style={styles.text}>🪞 {line}</Text>
            </View>
          ))
        )}
      </Card>

      {/* Reward System Achievements */}
      <Card title={copy.achievements} styles={styles}>
        <View style={styles.badgeGrid}>
          {badges.map((b) => (
            <View
              key={b.title}
              style={[
                styles.achievementPill,
                {
                  borderColor: b.unlocked ? accent : colors.border,
                  backgroundColor: b.unlocked ? colors.soft : colors.input,
                  opacity: b.unlocked ? 1 : 0.45,
                },
              ]}
            >
              <Text style={{ fontSize: 18 }}>{b.icon}</Text>
              <Text
                style={[
                  styles.metaPillText,
                  { color: b.unlocked ? accent : colors.muted },
                ]}
              >
                {b.title}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <Card title={tr(lang, "mainDifference")} styles={styles}>
        <Text style={styles.text}>{tr(lang, "mainDifferenceText")}</Text>
      </Card>
    </>
  );
}
