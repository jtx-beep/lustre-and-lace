import type { ThemeConfig } from "./definitions.ts";

const RADIUS = {
  sharp: { card: "2px", media: "2px", pill: "2px" },
  soft: { card: "8px", media: "10px", pill: "6px" },
  rounded: { card: "18px", media: "24px", pill: "999px" },
} as const;

/** Design tokens as CSS custom properties. One storefront, many looks: themes only change these values. */
export function themeCssVars(config: ThemeConfig): Record<string, string> {
  const c = config.colors;
  const r = RADIUS[config.radius];
  return {
    "--c-bg": c.background,
    "--c-surface": c.surface,
    "--c-surface-alt": c.surfaceAlt,
    "--c-text": c.text,
    "--c-muted": c.muted,
    "--c-primary": c.primary,
    "--c-on-primary": c.primaryText,
    "--c-secondary": c.secondary,
    "--c-on-secondary": c.secondaryText,
    "--c-accent": c.accent,
    "--c-border": c.border,
    "--c-sale": c.sale,
    "--c-hero": c.heroBackground,
    "--c-on-hero": c.heroText,
    "--f-heading": `var(--font-${config.fonts.heading})`,
    "--f-body": `var(--font-${config.fonts.body})`,
    "--r-card": r.card,
    "--r-media": r.media,
    "--r-pill": r.pill,
  };
}

export function cssVarsToString(vars: Record<string, string>): string {
  return Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
export function isHexColour(v: string): boolean {
  return HEX.test(v);
}

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}
function luminance(hex: string): number {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  const n = parseInt(h, 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
/** WCAG contrast ratio, used by the theme editor to warn about unreadable colour pairs. */
export function contrastRatio(a: string, b: string): number {
  if (!isHexColour(a) || !isHexColour(b)) return 21;
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
