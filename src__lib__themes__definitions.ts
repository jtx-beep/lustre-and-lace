import type { ThemeKey } from "../types.ts";

/** Fonts the theme editor can choose from. All are loaded with next/font; only the ones in use are downloaded. */
export const FONT_OPTIONS = {
  bodoni: { label: "Bodoni Moda", role: "display" },
  cormorant: { label: "Cormorant Garamond", role: "display" },
  playfair: { label: "Playfair Display", role: "display" },
  marcellus: { label: "Marcellus", role: "display" },
  fraunces: { label: "Fraunces", role: "display" },
  oswald: { label: "Oswald", role: "display" },
  jost: { label: "Jost", role: "text" },
  manrope: { label: "Manrope", role: "text" },
  outfit: { label: "Outfit", role: "text" },
  "dm-sans": { label: "DM Sans", role: "text" },
} as const;
export type FontKey = keyof typeof FONT_OPTIONS;
export const FONT_KEYS = Object.keys(FONT_OPTIONS) as FontKey[];

export const THEME_KEYS: ThemeKey[] = ["light", "dark", "christmas", "eid", "easter", "independence", "black_friday"];

export const THEME_NAMES: Record<ThemeKey, string> = {
  light: "Light",
  dark: "Dark",
  christmas: "Christmas",
  eid: "Eid",
  easter: "Easter",
  independence: "Nigerian Independence",
  black_friday: "Black Friday",
};

/** Themes whose campaign is a sale: featured products must carry a real, current reduction. */
export const SALE_THEMES: ThemeKey[] = ["black_friday"];

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  muted: string;
  primary: string;
  primaryText: string;
  secondary: string;
  secondaryText: string;
  accent: string;
  border: string;
  sale: string;
  heroBackground: string;
  heroText: string;
}

export const COLOR_FIELDS: { key: keyof ThemeColors; label: string; hint: string }[] = [
  { key: "primary", label: "Primary", hint: "Buttons and key highlights" },
  { key: "primaryText", label: "Text on primary", hint: "Button labels" },
  { key: "secondary", label: "Secondary", hint: "Feature bands and footer" },
  { key: "secondaryText", label: "Text on secondary", hint: "Copy inside bands" },
  { key: "accent", label: "Accent", hint: "Stars, small details, decorations" },
  { key: "background", label: "Background", hint: "Page background" },
  { key: "surface", label: "Surface", hint: "Cards and panels" },
  { key: "surfaceAlt", label: "Surface (alternate)", hint: "Image wells, inputs" },
  { key: "text", label: "Text", hint: "Headings and body copy" },
  { key: "muted", label: "Muted text", hint: "Secondary copy" },
  { key: "border", label: "Borders", hint: "Dividers and outlines" },
  { key: "sale", label: "Sale", hint: "Discount labels" },
  { key: "heroBackground", label: "Hero background", hint: "Homepage hero" },
  { key: "heroText", label: "Hero text", hint: "Homepage hero copy" },
];

export interface ThemeCampaign {
  enabled: boolean;
  title: string;
  message: string;
  /** Products featured in the campaign section. Only genuinely discounted items show savings. */
  productIds: string[];
  startsAt: string | null;
  endsAt: string | null;
  showCountdown: boolean;
  discountCode: string | null;
  flashSale: { enabled: boolean; title: string; endsAt: string | null; productIds: string[] };
}

export interface ThemeConfig {
  colors: ThemeColors;
  /** Light and Dark follow the brand colours from Store Settings unless the admin customises them here. */
  useBrandColors: boolean;
  fonts: { heading: FontKey; body: FontKey };
  radius: "sharp" | "soft" | "rounded";
  decorations: boolean;
  /** Seasonal homepage hero. Blank fields fall back to the hero in Content → Homepage. */
  hero: ThemeHero;
  banner: {
    enabled: boolean;
    kicker: string;
    title: string;
    message: string;
    imageUrl: string | null;
    ctaLabel: string;
    ctaHref: string;
  };
  announcement: { enabled: boolean; text: string; link: string | null };
  campaign: ThemeCampaign;
}

export interface ThemeHero {
  enabled: boolean;
  imageUrl: string | null;
  kicker: string;
  title: string;
  subtitle: string;
}

const noHero: ThemeHero = { enabled: false, imageUrl: null, kicker: "", title: "", subtitle: "" };

const emptyCampaign: ThemeCampaign = {
  enabled: false,
  title: "",
  message: "",
  productIds: [],
  startsAt: null,
  endsAt: null,
  showCountdown: false,
  discountCode: null,
  flashSale: { enabled: false, title: "Flash sale", endsAt: null, productIds: [] },
};

export const DEFAULT_THEMES: Record<ThemeKey, ThemeConfig> = {
  light: {
    colors: {
      background: "#F7F1E8",
      surface: "#FFFCF7",
      surfaceAlt: "#EFE5D6",
      text: "#2A1D16",
      muted: "#6E5F53",
      primary: "#B8925A",
      primaryText: "#241811",
      secondary: "#5C4F3C",
      secondaryText: "#F7F1E8",
      accent: "#B8925A",
      border: "#E3D6C4",
      sale: "#A3362B",
      heroBackground: "#1E1511",
      heroText: "#F7F1E8",
    },
    useBrandColors: true,
    fonts: { heading: "bodoni", body: "jost" },
    radius: "rounded",
    decorations: false,
    hero: noHero,
    banner: { enabled: false, kicker: "", title: "", message: "", imageUrl: null, ctaLabel: "Shop now", ctaHref: "/shop" },
    announcement: { enabled: false, text: "", link: null },
    campaign: emptyCampaign,
  },
  dark: {
    colors: {
      background: "#15110E",
      surface: "#1E1915",
      surfaceAlt: "#2A231D",
      text: "#F3EADF",
      muted: "#B5A595",
      primary: "#CFAE74",
      primaryText: "#1A130E",
      secondary: "#2E261F",
      secondaryText: "#F3EADF",
      accent: "#E3C48D",
      border: "#3A3028",
      sale: "#E58374",
      heroBackground: "#0F0C0A",
      heroText: "#F3EADF",
    },
    useBrandColors: false,
    fonts: { heading: "bodoni", body: "jost" },
    radius: "rounded",
    decorations: false,
    hero: noHero,
    banner: { enabled: false, kicker: "", title: "", message: "", imageUrl: null, ctaLabel: "Shop now", ctaHref: "/shop" },
    announcement: { enabled: false, text: "", link: null },
    campaign: emptyCampaign,
  },
  christmas: {
    colors: {
      background: "#FBF7F2",
      surface: "#FFFFFF",
      surfaceAlt: "#F1E9DF",
      text: "#2B1A17",
      muted: "#6D5A52",
      primary: "#9E1B26",
      primaryText: "#FFF8F0",
      secondary: "#1F4D3A",
      secondaryText: "#F6EFE4",
      accent: "#C9A24A",
      border: "#E6D9CB",
      sale: "#9E1B26",
      heroBackground: "#173126",
      heroText: "#FBF3E6",
    },
    useBrandColors: false,
    fonts: { heading: "playfair", body: "jost" },
    radius: "rounded",
    decorations: true,
    hero: {
      enabled: true,
      imageUrl: "/images/seasonal/christmas-hero.jpg",
      kicker: "The Christmas edit",
      title: "Holiday hair, ready before the 24th",
      subtitle: "Gift-ready units, festive colour and Lagos delivery that beats the rush. Order by 20 December.",
    },
    banner: {
      enabled: true,
      kicker: "The Christmas edit",
      title: "Gift yourself the hair you’ve been saving for",
      message: "Festive-ready units, styled and shipped from Lagos in time for the holidays.",
      imageUrl: "/images/seasonal/christmas-banner.jpg",
      ctaLabel: "Shop the Christmas edit",
      ctaHref: "/shop?sale=1",
    },
    announcement: { enabled: true, text: "Christmas delivery: order by 20 December for Lagos delivery before the 24th", link: "/shipping" },
    campaign: {
      ...emptyCampaign,
      enabled: true,
      title: "Christmas sale",
      message: "Selected units at their festive price while the season lasts.",
      showCountdown: true,
    },
  },
  eid: {
    colors: {
      background: "#F8F3E6",
      surface: "#FFFDF6",
      surfaceAlt: "#EDE4CC",
      text: "#1D2B24",
      muted: "#566359",
      primary: "#0F5B45",
      primaryText: "#FBF6E8",
      secondary: "#0B3B2E",
      secondaryText: "#F3E9CC",
      accent: "#C8A04B",
      border: "#E2D7BB",
      sale: "#8E2F25",
      heroBackground: "#0B3B2E",
      heroText: "#F8F0D8",
    },
    useBrandColors: false,
    fonts: { heading: "marcellus", body: "jost" },
    radius: "rounded",
    decorations: true,
    hero: {
      enabled: true,
      imageUrl: "/images/seasonal/eid-hero.jpg",
      kicker: "Eid Mubarak",
      title: "Graceful hair for every Eid gathering",
      subtitle: "Soft waves and sleek units, finished in time for prayers, visits and celebrations.",
    },
    banner: {
      enabled: true,
      kicker: "Eid Mubarak",
      title: "Celebrate in your most graceful look",
      message: "Soft waves, sleek bone straight and closure units chosen for the Eid table and beyond.",
      imageUrl: "/images/seasonal/eid-banner.jpg",
      ctaLabel: "Shop the Eid collection",
      ctaHref: "/shop?sale=1",
    },
    announcement: { enabled: true, text: "Eid Mubarak from all of us at Lustre & Lace", link: null },
    campaign: { ...emptyCampaign, enabled: true, title: "The Eid collection", message: "Pieces our stylists recommend for Eid celebrations.", showCountdown: false },
  },
  easter: {
    colors: {
      background: "#FBF8F3",
      surface: "#FFFFFF",
      surfaceAlt: "#F3EEF8",
      text: "#3A3040",
      muted: "#6B6173",
      primary: "#6F5BA7",
      primaryText: "#FFFFFF",
      secondary: "#F5E9B0",
      secondaryText: "#463B19",
      accent: "#E3A1B4",
      border: "#E9E1EE",
      sale: "#B23A5F",
      heroBackground: "#EFE7F6",
      heroText: "#3A3040",
    },
    useBrandColors: false,
    fonts: { heading: "fraunces", body: "outfit" },
    radius: "rounded",
    decorations: true,
    hero: {
      enabled: true,
      imageUrl: "/images/seasonal/easter-hero.jpg",
      kicker: "Easter weekend",
      title: "Fresh hair for a bright new season",
      subtitle: "Light, easy-wear units for church, brunch and long-weekend plans.",
    },
    banner: {
      enabled: true,
      kicker: "Easter refresh",
      title: "A fresh look for a new season",
      message: "Light, bouncy units for Easter Sunday, family visits and every brunch in between.",
      imageUrl: "/images/seasonal/easter-banner.jpg",
      ctaLabel: "Shop Easter picks",
      ctaHref: "/shop?sale=1",
    },
    announcement: { enabled: true, text: "Happy Easter: fresh styles are in", link: "/shop" },
    campaign: { ...emptyCampaign, enabled: true, title: "Easter picks", message: "Bright, easy-wear styles for the long weekend.", showCountdown: false },
  },
  independence: {
    colors: {
      background: "#F7FAF7",
      surface: "#FFFFFF",
      surfaceAlt: "#E8F2EA",
      text: "#0F2A1C",
      muted: "#4A6253",
      primary: "#008751",
      primaryText: "#FFFFFF",
      secondary: "#00603A",
      secondaryText: "#FFFFFF",
      accent: "#7FBF9B",
      border: "#D5E6DA",
      sale: "#B3261E",
      heroBackground: "#00603A",
      heroText: "#FFFFFF",
    },
    useBrandColors: false,
    fonts: { heading: "cormorant", body: "manrope" },
    radius: "rounded",
    decorations: true,
    hero: {
      enabled: true,
      imageUrl: "/images/seasonal/independence-hero.jpg",
      kicker: "Happy Independence Day",
      title: "Made for Nigerian queens",
      subtitle: "Celebrate 1 October in hair finished by hand in our Lekki studio.",
    },
    banner: {
      enabled: true,
      kicker: "Happy Independence Day",
      title: "Proudly Nigerian. Beautifully crowned.",
      message: "Celebrating 1 October with Lagos-made units and specials for our community.",
      imageUrl: "/images/seasonal/independence-banner.jpg",
      ctaLabel: "Shop Independence specials",
      ctaHref: "/shop?sale=1",
    },
    announcement: { enabled: true, text: "Happy Independence Day, Nigeria", link: null },
    campaign: { ...emptyCampaign, enabled: true, title: "Independence specials", message: "Specials to celebrate 1 October.", showCountdown: false },
  },
  black_friday: {
    colors: {
      background: "#0B0B0C",
      surface: "#161618",
      surfaceAlt: "#202024",
      text: "#FFFFFF",
      muted: "#A9A9B2",
      primary: "#FFD400",
      primaryText: "#0B0B0C",
      secondary: "#E11D2E",
      secondaryText: "#FFFFFF",
      accent: "#D4AF37",
      border: "#2C2C31",
      sale: "#FF4D4D",
      heroBackground: "#000000",
      heroText: "#FFFFFF",
    },
    useBrandColors: false,
    fonts: { heading: "oswald", body: "manrope" },
    radius: "soft",
    decorations: true,
    hero: {
      enabled: true,
      imageUrl: "/images/seasonal/black-friday-hero.jpg",
      kicker: "Black Friday is here",
      title: "Real reductions on real hair",
      subtitle: "Genuine savings on selected units while stock lasts. Prices go back up when the countdown ends.",
    },
    banner: {
      enabled: true,
      kicker: "Black Friday",
      title: "Our biggest hair event of the year",
      message: "Real reductions on bestselling units, bundles and closures, for a limited time only.",
      imageUrl: "/images/seasonal/black-friday-banner.jpg",
      ctaLabel: "Shop the deals",
      ctaHref: "/shop?sale=1",
    },
    announcement: { enabled: true, text: "Black Friday is live: real savings on selected units", link: "/shop?sale=1" },
    campaign: {
      ...emptyCampaign,
      enabled: true,
      title: "Black Friday deals",
      message: "Every price below is the item’s real price today; savings are worked out from its regular price.",
      showCountdown: true,
      flashSale: { enabled: false, title: "Flash sale", endsAt: null, productIds: [] },
    },
  },
};

/** Deep-merge a stored (possibly partial or older) config over the code default for that theme. */
export function normaliseThemeConfig(key: ThemeKey, stored: unknown): ThemeConfig {
  const base = DEFAULT_THEMES[key];
  if (!stored || typeof stored !== "object") return structuredClone(base);
  const s = stored as Partial<ThemeConfig>;
  return {
    colors: { ...base.colors, ...(s.colors ?? {}) },
    useBrandColors: typeof s.useBrandColors === "boolean" ? s.useBrandColors : base.useBrandColors,
    fonts: {
      heading: s.fonts?.heading && s.fonts.heading in FONT_OPTIONS ? s.fonts.heading : base.fonts.heading,
      body: s.fonts?.body && s.fonts.body in FONT_OPTIONS ? s.fonts.body : base.fonts.body,
    },
    radius: s.radius === "sharp" || s.radius === "soft" || s.radius === "rounded" ? s.radius : base.radius,
    decorations: typeof s.decorations === "boolean" ? s.decorations : base.decorations,
    hero: { ...base.hero, ...(s.hero ?? {}) },
    banner: { ...base.banner, ...(s.banner ?? {}) },
    announcement: { ...base.announcement, ...(s.announcement ?? {}) },
    campaign: {
      ...base.campaign,
      ...(s.campaign ?? {}),
      productIds: Array.isArray(s.campaign?.productIds) ? s.campaign!.productIds : base.campaign.productIds,
      flashSale: { ...base.campaign.flashSale, ...(s.campaign?.flashSale ?? {}) },
    },
  };
}
