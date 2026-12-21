// Website content model (website_content table). Every key has a code default so the storefront
// always renders, and stored content is merged over it so new fields never break old rows.

export interface Cta {
  label: string;
  href: string;
}

export interface HomeContent {
  hero: { kicker: string; title: string; subtitle: string; imageUrl: string; primaryCta: Cta; secondaryCta: Cta };
  collections: {
    title: string;
    intro: string;
    items: { title: string; blurb: string; imageUrl: string; href: string }[];
  };
  bestsellers: { enabled: boolean; title: string; intro: string };
  newArrivals: { enabled: boolean; title: string; intro: string };
  offers: { enabled: boolean; title: string; intro: string };
  story: { enabled: boolean; title: string; body: string; imageUrl: string; secondaryImageUrl: string; cta: Cta };
  whyUs: { enabled: boolean; title: string; items: { icon: string; title: string; body: string }[] };
  reviews: { enabled: boolean; title: string };
  gallery: { enabled: boolean; title: string; handle: string; link: string; images: string[] };
  newsletter: { enabled: boolean; title: string; body: string };
}

export interface AboutContent {
  title: string;
  intro: string;
  imageUrl: string;
  paragraphs: string[];
  values: { title: string; body: string }[];
}

export interface ContactContent {
  title: string;
  intro: string;
  studioNote: string;
}

export interface FaqContent {
  title: string;
  items: { question: string; answer: string }[];
}

export interface FooterContent {
  blurb: string;
  note: string;
}

export interface PolicyContent {
  title: string;
  updated: string;
  /** Plain text. Lines starting with "## " become headings; blank lines separate paragraphs. */
  body: string;
}

export interface ContentMap {
  home: HomeContent;
  about: AboutContent;
  contact: ContactContent;
  faq: FaqContent;
  footer: FooterContent;
  policy_shipping: PolicyContent;
  policy_returns: PolicyContent;
  policy_privacy: PolicyContent;
  policy_terms: PolicyContent;
}
export type ContentKey = keyof ContentMap;

export const CONTENT_KEYS: ContentKey[] = [
  "home", "about", "contact", "faq", "footer", "policy_shipping", "policy_returns", "policy_privacy", "policy_terms",
];

export const CONTENT_LABELS: Record<ContentKey, string> = {
  home: "Homepage",
  about: "About us",
  contact: "Contact page",
  faq: "FAQ",
  footer: "Footer",
  policy_shipping: "Shipping policy",
  policy_returns: "Returns & refunds",
  policy_privacy: "Privacy policy",
  policy_terms: "Terms & conditions",
};

export const POLICY_SLUGS: Record<string, ContentKey> = {
  shipping: "policy_shipping",
  returns: "policy_returns",
  privacy: "policy_privacy",
  terms: "policy_terms",
};

export const DEFAULT_CONTENT: ContentMap = {
  home: {
    hero: {
      kicker: "Human hair atelier, Lekki",
      title: "Hair that moves like it grew there",
      subtitle:
        "Raw and virgin human hair units, hand-finished in our Lekki studio. Bone straight, Burmese curls and lace that melts into every skin tone.",
      imageUrl: "/images/editorial/hero-waves.jpg",
      primaryCta: { label: "Shop all wigs", href: "/shop" },
      secondaryCta: { label: "Find your texture", href: "/shop?sort=bestsellers" },
    },
    collections: {
      title: "Shop by texture",
      intro: "Every unit is cut, plucked and styled to order. Start with the texture you love.",
      items: [
        { title: "Bone straight", blurb: "Silky, swing-ready and glass-shine", imageUrl: "/images/products/ginger-bone-straight.jpg", href: "/shop/bone-straight" },
        { title: "Burmese curly", blurb: "Deep, defined curls that last", imageUrl: "/images/products/burmese-deep-curl.jpg", href: "/shop/burmese-curly" },
        { title: "Frontal wigs", blurb: "13x4 and 13x6 HD lace", imageUrl: "/images/products/blonde-ombre-body-wave.jpg", href: "/shop/frontal-wigs" },
        { title: "Closure wigs", blurb: "Low-maintenance, glueless ready", imageUrl: "/images/products/closure-7x7-layers.jpg", href: "/shop/closure-wigs" },
      ],
    },
    bestsellers: { enabled: true, title: "Bestsellers", intro: "The units our Lagos clients reorder." },
    newArrivals: { enabled: true, title: "New arrivals", intro: "Freshly finished in the studio this month." },
    offers: { enabled: true, title: "Special offers", intro: "Real reductions on selected units, for a limited time." },
    story: {
      enabled: true,
      title: "New to wigs? We’ll walk you through it",
      body:
        "Choosing a unit can feel like a lot: lace types, densities, lengths. Book a free video consultation and one of our stylists will help you pick the right hair, colour and fit for your face, budget and lifestyle.",
      imageUrl: "/images/editorial/salon-styling.jpg",
      secondaryImageUrl: "/images/editorial/sleek-profile.jpg",
      cta: { label: "Book a free consultation", href: "/contact" },
    },
    whyUs: {
      enabled: true,
      title: "Why clients choose Lustre & Lace",
      items: [
        { icon: "gem", title: "100% human hair", body: "Raw and virgin hair, sourced in single-donor batches and checked strand by strand." },
        { icon: "scissors", title: "Custom finishing", body: "Plucking, bleached knots and a cut to your face shape before it leaves the studio." },
        { icon: "truck", title: "Fast Lagos delivery", body: "Same or next-day delivery in Lagos, and 2–7 working days across Nigeria." },
        { icon: "shield", title: "Secure payments", body: "Pay safely by card, bank transfer or USSD through Paystack." },
      ],
    },
    reviews: { enabled: true, title: "From our clients" },
    gallery: {
      enabled: true,
      title: "Worn by you",
      handle: "@lustreandlace",
      link: "https://instagram.com/",
      images: [
        "/images/editorial/gold-smile.jpg",
        "/images/editorial/natural-crown.jpg",
        "/images/products/honey-layered-body-wave.jpg",
        "/images/editorial/studio-pose.jpg",
        "/images/products/copper-bounce-wave.jpg",
        "/images/editorial/honey-gaze.jpg",
      ],
    },
    newsletter: {
      enabled: true,
      title: "First to know",
      body: "New drops, restocks and members-only offers. One or two emails a month, never more.",
    },
  },
  about: {
    title: "About Lustre & Lace",
    intro: "A Lagos hair atelier making human hair units that look, feel and move like your own.",
    imageUrl: "/images/editorial/salon-mirrors.jpg",
    paragraphs: [
      "Lustre & Lace began in a small Lekki apartment with one ring light, two mannequins and a promise: no synthetic blends sold as human hair, no surprises when the box arrives.",
      "Today our studio team sources raw and virgin hair in single-donor batches, then hand-finishes every unit: plucking hairlines, bleaching knots, customising lace and cutting to shape.",
      "We ship across Nigeria and still answer every WhatsApp message ourselves.",
    ],
    values: [
      { title: "Honest hair", body: "We describe every unit exactly as it is: origin, density, lace and length." },
      { title: "Made to last", body: "Properly cared for, our raw units last two years and more." },
      { title: "Here after delivery", body: "Free re-styling advice and an easy returns process." },
    ],
  },
  contact: {
    title: "Talk to a stylist",
    intro: "Questions about a unit, an order or which texture suits you? We reply within studio hours.",
    studioNote: "Studio visits and pickups are by appointment. Message us on WhatsApp to book a slot.",
  },
  faq: {
    title: "Frequently asked questions",
    items: [
      { question: "Is your hair 100% human hair?", answer: "Yes. Every unit we sell is made from human hair. Each product page lists the hair origin and grade." },
      { question: "How long does delivery take?", answer: "Lagos orders arrive in 1–2 working days (express same or next day). Other states take 2–7 working days depending on location." },
      { question: "Can I return a wig?", answer: "Unworn units with the lace uncut and all tags attached can be returned within 7 days of delivery. See our returns policy for details." },
      { question: "What is the difference between a closure and a frontal?", answer: "A closure covers a section at the front (4x4, 5x5 or 7x7) and is easier to maintain. A frontal runs ear to ear (13x4 or 13x6) for more parting freedom and ponytail styles." },
      { question: "How do I choose density?", answer: "180% gives a natural everyday look, 250% is full and glamorous. If you’re unsure, our stylists will help on WhatsApp." },
      { question: "Which payment methods do you accept?", answer: "Card, bank transfer and USSD through Paystack. Payments are confirmed on our servers before an order is processed." },
    ],
  },
  footer: {
    blurb: "Lustre & Lace is a Lagos human hair atelier: raw and virgin units, hand-finished and delivered across Nigeria.",
    note: "Demo store: products, prices and reviews are sample content.",
  },
  policy_shipping: {
    title: "Shipping policy",
    updated: "December 2026",
    body:
      "## Processing\nCustom finishing (plucking, bleaching knots, cutting) takes 1–2 working days before dispatch.\n\n## Delivery times\nLagos: 1–2 working days. Express delivery within Lagos is same or next day.\nOther states: 2–7 working days depending on your location.\n\n## Delivery fees\nFees are calculated at checkout from your state and city. Orders above the free-shipping threshold shown at checkout ship free with standard delivery.\n\n## Store pickup\nYou can collect your order from our Lekki studio by appointment.",
  },
  policy_returns: {
    title: "Returns and refunds",
    updated: "December 2026",
    body:
      "## Eligibility\nUnworn units with the lace uncut, hair unaltered and all tags attached can be returned within 7 days of delivery.\n\n## Not returnable\nCustomised units (coloured, cut or plucked to your request), bundles that have been opened, and accessories for hygiene reasons.\n\n## How to return\nMessage us on WhatsApp or email with your order number. We’ll confirm the return and the drop-off address.\n\n## Refunds\nOnce we receive and inspect the item, refunds are made to the original payment method within 5–10 working days.",
  },
  policy_privacy: {
    title: "Privacy policy",
    updated: "December 2026",
    body:
      "## What we collect\nYour name, email, phone number and delivery address when you place an order or create an account.\n\n## How we use it\nTo process and deliver your orders, contact you about them and, if you subscribe, send our newsletter.\n\n## Payments\nCard details are handled by Paystack and never stored on our servers.\n\n## Your rights\nYou can ask us to see, correct or delete your data at any time by emailing us.",
  },
  policy_terms: {
    title: "Terms and conditions",
    updated: "December 2026",
    body:
      "## Orders\nAn order is confirmed once payment has been verified. We may cancel and refund an order if an item is unavailable.\n\n## Pricing\nAll prices are in Nigerian Naira (₦) and include VAT where applicable. Sale prices apply only during the stated period.\n\n## Product images\nHair colour can look slightly different on screen. Every unit is photographed under studio lighting.\n\n## Contact\nQuestions about these terms? Email us using the address on our contact page.",
  },
};

function isObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/** Merge stored content over defaults (objects merge deeply, arrays and scalars replace). */
export function mergeContent<T>(base: T, stored: unknown): T {
  if (!isObject(stored) || !isObject(base)) return (stored === undefined || stored === null ? base : (stored as T));
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(stored)) {
    const b = (base as Record<string, unknown>)[k];
    if (v === undefined || v === null) continue;
    out[k] = isObject(b) && isObject(v) ? mergeContent(b, v) : v;
  }
  return out as T;
}
