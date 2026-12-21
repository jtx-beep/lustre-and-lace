import type { Branding, BusinessInfo, ShippingSettings, ThemeControl } from "./types.ts";

export const DEFAULT_BUSINESS: BusinessInfo = {
  store_name: "Lustre & Lace",
  tagline: "Luxury human hair, Lagos",
  description: "A Lagos human hair atelier: raw and virgin units, hand-finished and delivered across Nigeria.",
  contact_email: "hello@lustreandlace.ng",
  whatsapp: "+2349000000000",
  phone: "+234 900 000 0000",
  address: "Studio 4, Admiralty Way, Lekki Phase 1, Lagos",
  service_hours: "Mon–Sat, 9am–7pm WAT",
  social: { instagram: "https://instagram.com/", tiktok: "https://tiktok.com/", facebook: "", x: "", youtube: "" },
};

export const DEFAULT_BRANDING: Branding = {
  logo_url: null,
  logo_dark_url: null,
  favicon_url: null,
  primary: "#B8925A",
  secondary: "#5C4F3C",
  accent: "#B8925A",
  heading_font: "bodoni",
  body_font: "jost",
  announcement: { enabled: true, text: "Free delivery in Lagos on orders over ₦350,000", link: "/shipping" },
};

export const DEFAULT_SHIPPING: ShippingSettings = {
  free_shipping_threshold: 350000,
  fallback_fee: null,
  fallback_eta: "5–7 working days",
  express: { enabled: true, label: "Express (Lagos)", extra_fee: 5000, states: ["Lagos"], eta: "Same or next working day" },
  pickup: { enabled: true, label: "Pick up at our Lekki studio", address: "Studio 4, Admiralty Way, Lekki Phase 1, Lagos", eta: "Ready in 1–2 working days" },
};

export const DEFAULT_THEME_CONTROL: ThemeControl = { mode: "auto", manual_theme: null, default_theme: "light" };
