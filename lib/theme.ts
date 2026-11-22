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
export function hslToHex(h: number, s: number, l: number): string {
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
  return luminance(background) > 0.42 ? "#101828" : "#ffffff";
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
