import { StyleSheet } from "react-native";
export type ThemeMode = "light" | "dark" | "system";

export type Palette = {
  bg: string;
  card: string;
  text: string;
  muted: string;
  border: string;
  input: string;
  hero: string;
  heroSub: string;
  track: string;
  soft: string;
  accent: string;
  onAccent: string;
};

export function hslToHex(h: number, s = 82, l = 50) {
  const c = (1 - Math.abs((2 * l) / 100 - 1)) * (s / 100);
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l / 100 - c / 2;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return `#${[r, g, b]
    .map((v) =>
      Math.round((v + m) * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}

export function mix(hex: string, amount: number) {
  const n = hex.replace("#", "");
  const r = parseInt(n.slice(0, 2), 16),
    g = parseInt(n.slice(2, 4), 16),
    b = parseInt(n.slice(4, 6), 16);
  const target = amount < 0 ? 0 : 255;
  const p = Math.abs(amount);
  return `#${[r, g, b]
    .map((v) =>
      Math.round(v + (target - v) * p)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}

export function getPalette(dark: boolean, accent: string): Palette {
  return {
    bg: dark ? "#0c0a09" : "#f6f3ee",
    card: dark ? "#1c1917" : "#ffffff",
    text: dark ? "#fafaf9" : "#292524",
    muted: dark ? "#a8a29e" : "#78716c",
    border: dark ? "#292524" : "#e7e5e4",
    input: dark ? "#171412" : "#fafaf9",
    hero: dark ? "#141210" : "#1c1917",
    heroSub: "#d6d3d1",
    track: dark ? "#292524" : "#3f3a35",
    soft: mix(accent, dark ? 0.78 : 0.9),
    accent,
    onAccent: "#ffffff",
  };
}

export type AppColors = Palette & {
  onAccent: string;
  track: string;
  glassBorder: string;
};

export function makeStyles(c: AppColors, accent: string) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: c.bg,
    },
    content: {
      padding: 16,
      paddingBottom: 112,
    },
    header: {
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 8,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    headerRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    brand: {
      fontSize: 30,
      fontWeight: "900",
      color: c.text,
      letterSpacing: -0.6,
    },
    muted: {
      color: c.muted,
      fontSize: 13,
    },
    badge: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: c.soft,
    },
    badgeText: {
      fontWeight: "800",
      color: accent,
      fontVariant: ["tabular-nums"],
    },
    gear: {
      width: 42,
      height: 42,
      borderRadius: 21,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      alignItems: "center",
      justifyContent: "center",
    },
    hero: {
      borderRadius: 26,
      padding: 22,
      marginBottom: 14,
      backgroundColor: c.hero,
      borderWidth: 1,
      borderColor: c.glassBorder,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.16,
      shadowRadius: 20,
      elevation: 6,
    },
    heroTopRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    heroPctPill: {
      backgroundColor: "rgba(255,255,255,0.12)",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    heroPctText: {
      color: "#ffffff",
      fontWeight: "800",
      fontSize: 13,
      fontVariant: ["tabular-nums"],
    },
    kicker: {
      fontWeight: "800",
      fontSize: 11,
      letterSpacing: 0.9,
      color: accent,
    },
    heroTitle: {
      color: c.onAccent,
      fontSize: 25,
      fontWeight: "800",
      letterSpacing: -0.4,
      marginTop: 10,
      marginBottom: 12,
    },
    heroChips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    heroChip: {
      backgroundColor: "rgba(255,255,255,0.09)",
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
    },
    heroChipText: {
      color: "#e7e5e4",
      fontSize: 12,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    heroActionPill: {
      alignSelf: "flex-start",
      marginTop: 14,
      backgroundColor: "rgba(255,255,255,0.14)",
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
    },
    heroActionText: {
      color: "#ffffff",
      fontWeight: "700",
      fontSize: 13,
    },
    challengeHeadRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    progress: {
      height: 10,
      backgroundColor: c.track,
      borderRadius: 999,
      marginTop: 14,
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      backgroundColor: accent,
      borderRadius: 999,
    },
    card: {
      backgroundColor: c.card,
      borderRadius: 22,
      padding: 16,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: c.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.04,
      shadowRadius: 12,
      elevation: 2,
    },
    cardTitle: {
      fontWeight: "800",
      fontSize: 15,
      letterSpacing: -0.2,
      marginBottom: 12,
      color: c.text,
    },
    input: {
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.input,
      color: c.text,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 10,
      fontSize: 16,
    },
    presetRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 10,
    },
    presetChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
    },
    presetChipText: {
      fontSize: 12,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    button: {
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderRadius: 14,
      alignItems: "center",
      marginTop: 4,
      backgroundColor: accent,
    },
    buttonText: {
      color: c.onAccent,
      fontWeight: "800",
      fontSize: 15,
    },
    row: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 8,
    },
    energy: {
      flex: 1,
      height: 44,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
    },
    energyScaleLabels: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 6,
    },
    microLabel: {
      color: c.muted,
      fontSize: 11,
      fontWeight: "600",
    },
    small: {
      color: c.muted,
      fontSize: 13,
      marginTop: 6,
    },
    text: {
      fontSize: 15,
      lineHeight: 22,
      color: c.text,
    },
    task: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 13,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    checkbox: {
      width: 26,
      height: 26,
      borderRadius: 9,
      borderWidth: 1.5,
      borderColor: c.muted,
      alignItems: "center",
      justifyContent: "center",
    },
    taskTitle: {
      fontWeight: "700",
      fontSize: 15,
      color: c.text,
    },
    done: {
      textDecorationLine: "line-through",
      color: c.muted,
    },
    taskMetaRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
      marginTop: 6,
    },
    metaPill: {
      backgroundColor: c.input,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    metaPillText: {
      color: c.muted,
      fontSize: 12,
      fontWeight: "600",
      fontVariant: ["tabular-nums"],
    },
    answer: {
      padding: 14,
      borderRadius: 14,
      marginTop: 10,
      backgroundColor: c.soft,
    },
    big: {
      fontSize: 56,
      fontWeight: "900",
      color: accent,
      fontVariant: ["tabular-nums"],
    },
    nav: {
      position: "absolute",
      left: 14,
      right: 14,
      bottom: 14,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      flexDirection: "row",
      padding: 6,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.1,
      shadowRadius: 18,
      elevation: 8,
    },
    navItem: {
      flex: 1,
      paddingVertical: 8,
      paddingHorizontal: 4,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
    },
    navText: {
      fontSize: 11,
      fontWeight: "600",
      color: c.muted,
    },
    navTextOn: {
      fontSize: 11,
      color: c.onAccent,
      fontWeight: "800",
    },
    flashcard: {
      borderWidth: 1,
      borderRadius: 16,
      padding: 14,
      marginBottom: 10,
    },
    flashHead: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 6,
    },
    flashBadge: {
      fontWeight: "900",
      fontSize: 12,
      color: accent,
    },
    flashAnswer: {
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    statHeroRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
    },
    statGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
      marginBottom: 14,
    },
    statTile: {
      flexGrow: 1,
      flexBasis: "46%",
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      borderRadius: 20,
      padding: 16,
    },
    statValue: {
      fontSize: 28,
      fontWeight: "900",
      color: accent,
      fontVariant: ["tabular-nums"],
    },
    badgeGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    achievementPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 14,
      borderWidth: 1,
    },
  });
}
