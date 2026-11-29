import { StyleSheet } from "react-native";
import { controlHeight, radius, spacing, typeSize } from "./designMetrics";

export type ThemeMode = "system" | "light" | "dark";

export type Palette = {
  bg: string;
  card: string;
  text: string;
  muted: string;
  border: string;
  input: string;
  hero: string;
  soft: string;
};

export type ThemeTokens = Palette & {
  accent: string;
  accentSoft: string;
  success: string;
  warning: string;
  danger: string;
  shadow: string;
};

/** Convert HSL values to a CSS/RN hex color. Inputs are clamped safely. */
export function hslToHex(h: number, s = 82, l = 50): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const light = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);

  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return [0, 0, 0];

  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/** Blend colorA toward colorB by weightTowardB (0 = A, 1 = B). */
export function mix(
  colorA: string,
  weightTowardB = 0.5,
  colorB = "#1c1917"
): string {
  const t = Math.max(0, Math.min(1, weightTowardB));
  const [r1, g1, b1] = parseHex(colorA);
  const [r2, g2, b2] = parseHex(colorB);

  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);

  const toHex = (v: number) => v.toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Relative luminance used for accessible foreground decisions. */
export function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((v) => v / 255);
  const linear = (v: number) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);

  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** Pick a readable foreground for a dynamic accent. */
export function contrastText(background: string): string {
  const lightness = luminance(background) + 0.05;
  const whiteContrast = 1.05 / lightness;
  const blackContrast = lightness / 0.05;
  return whiteContrast >= blackContrast ? "#ffffff" : "#000000";
}

/** Produce the shared IronWill visual tokens from a single accent hue. */
export function createThemeTokens(
  accentHue: number,
  dark: boolean
): ThemeTokens {
  const accent = hslToHex(accentHue, 82, 50);

  if (dark) {
    return {
      bg: "#08090b",
      card: "#111318",
      text: "#f8fafc",
      muted: "#98a2b3",
      border: "#232832",
      input: "#0d1015",
      hero: "#0d1016",
      soft: mix(accent, 0.84, "#0b0d12"),
      accent,
      accentSoft: mix(accent, 0.68, "#0b0d12"),
      success: "#32d583",
      warning: "#fdb022",
      danger: "#f97066",
      shadow: "rgba(0,0,0,0.35)",
    };
  }

  return {
    bg: "#f4f6f8",
    card: "#ffffff",
    text: "#111827",
    muted: "#667085",
    border: "#e4e7ec",
    input: "#f8fafc",
    hero: "#111827",
    soft: mix(accent, 0.90, "#ffffff"),
    accent,
    accentSoft: mix(accent, 0.74, "#ffffff"),
    success: "#12b76a",
    warning: "#f79009",
    danger: "#f04438",
    shadow: "rgba(16,24,40,0.08)",
  };
}

type LegacyPalette = {
  heroSub: string;
  track: string;
  accent: string;
  onAccent: string;
};

export type AppColors = Palette & LegacyPalette & {
  glassBorder: string;
  softText: string;
};

export function getPalette(dark: boolean, accent: string): Palette & LegacyPalette {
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
    soft: mix(accent, dark ? 0.78 : 0.9, "#ffffff"),
    accent,
    onAccent: contrastText(accent),
  };
}

export function makeStyles(c: AppColors, accent: string) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: c.bg,
    },
    content: {
      paddingHorizontal: 16,
      paddingTop: 6,
      paddingBottom: 126,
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
    brandRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
    },
    brandMark: {
      width: 28,
      height: 28,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
    },
    brandMarkText: {
      color: "#ffffff",
      fontWeight: "900",
      fontSize: 15,
    },
    headerSubtitle: {
      color: c.muted,
      fontSize: 12,
      marginTop: 4,
      fontWeight: "600",
    },
    xpBadge: {
      minWidth: 54,
      paddingHorizontal: 9,
      paddingVertical: 7,
      borderRadius: 14,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    xpBadgeValue: {
      fontSize: 14,
      fontWeight: "900",
      lineHeight: 16,
      fontVariant: ["tabular-nums"],
    },
    xpBadgeLabel: {
      color: c.muted,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 0.8,
    },
    commandGrid: {
      flexDirection: "row",
      gap: 10,
      marginTop: 12,
    },
    commandMetric: {
      flex: 1,
      minHeight: 72,
      borderRadius: 18,
      borderWidth: 1,
      padding: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    commandIcon: {
      width: 34,
      height: 34,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
    },
    commandLabel: {
      color: c.muted,
      fontSize: 11,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 0.6,
    },
    commandValue: {
      fontSize: 20,
      fontWeight: "900",
      marginTop: 2,
      fontVariant: ["tabular-nums"],
    },
    quickActions: {
      flexDirection: "row",
      gap: 8,
      marginTop: 10,
      marginBottom: 4,
    },
    quickAction: {
      flex: 1,
      minHeight: 62,
      borderRadius: 17,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 6,
      paddingVertical: 8,
    },
    quickActionIcon: {
      color: accent,
      fontSize: 17,
      fontWeight: "900",
      marginBottom: 3,
    },
    quickActionText: {
      color: c.text,
      fontSize: 10,
      fontWeight: "800",
      textAlign: "center",
    },
    brand: {
      fontSize: 27,
      fontWeight: "900",
      color: c.text,
      letterSpacing: -0.9,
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
      color: "#ffffff",
      fontSize: 25,
      fontWeight: "800",
      letterSpacing: -0.4,
      marginTop: 10,
      marginBottom: 6,
    },
    heroDueText: {
      color: "#a8a29e",
      fontSize: 12,
      fontWeight: "600",
      marginBottom: 10,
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
      borderRadius: radius.card,
      padding: spacing.lg,
      marginBottom: spacing.lg,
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
      fontSize: typeSize.heading,
      letterSpacing: -0.2,
      marginBottom: spacing.md,
      color: c.text,
    },
    input: {
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.input,
      color: c.text,
      minHeight: controlHeight,
      borderRadius: radius.control,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      marginBottom: 10,
      fontSize: typeSize.input,
    },
    presetRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 10,
    },
    presetChip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: radius.pill,
      borderWidth: 1,
    },
    presetChipText: {
      fontSize: 12,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    button: {
      minHeight: controlHeight,
      justifyContent: "center",
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.control,
      alignItems: "center",
      marginTop: spacing.xs,
      backgroundColor: accent,
    },
    secondaryButton: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
    },
    secondaryButtonText: { color: c.text },
    pressed: { opacity: 0.8 },
    disabled: { opacity: 0.5 },
    buttonText: {
      color: c.onAccent,
      fontWeight: "800",
      fontSize: typeSize.body,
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
      fontSize: typeSize.body,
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
      left: 12,
      right: 12,
      bottom: 14,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      flexDirection: "row",
      padding: 5,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.1,
      shadowRadius: 18,
      elevation: 8,
    },
    navItem: {
      flex: 1,
      minHeight: controlHeight,
      paddingVertical: spacing.sm,
      paddingHorizontal: 2,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
    },
    navText: {
      fontSize: typeSize.caption,
      fontWeight: "600",
      color: c.muted,
    },
    navTextOn: {
      fontSize: typeSize.caption,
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
    achievementCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 16,
      borderWidth: 1,
    },
    profileTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    avatarBox: {
      width: 54,
      height: 54,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
  });
}
