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
