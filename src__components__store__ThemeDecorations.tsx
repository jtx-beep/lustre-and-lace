import type { ThemeKey } from "@/lib/types";

/**
 * Subtle seasonal details. "page" is a thin ribbon under the header; "hero" sits behind hero copy.
 * Decorations are aria-hidden, never block clicks and can be switched off per theme in the admin.
 */
export function ThemeDecorations({ themeKey, placement }: { themeKey: ThemeKey; placement: "page" | "hero" }) {
  if (placement === "page") {
    const ribbons: Partial<Record<ThemeKey, string>> = {
      christmas: "linear-gradient(90deg, var(--c-primary) 0 33%, var(--c-accent) 33% 66%, var(--c-secondary) 66%)",
      eid: "repeating-linear-gradient(90deg, var(--c-accent) 0 14px, transparent 14px 20px)",
      easter: "linear-gradient(90deg, #d9cbee 0 25%, #f5e9b0 25% 50%, #f3c9d5 50% 75%, #cfe8d2 75%)",
      independence: "linear-gradient(90deg, #008751 0 33.3%, #ffffff 33.3% 66.6%, #008751 66.6%)",
      black_friday: "repeating-linear-gradient(135deg, var(--c-primary) 0 10px, #000 10px 20px)",
    };
    const bg = ribbons[themeKey];
    if (!bg) return null;
    return <div data-deco aria-hidden className="h-1.5 w-full" style={{ background: bg }} />;
  }

  switch (themeKey) {
    case "christmas":
      return (
        <div data-deco aria-hidden className="deco-layer">
          {Array.from({ length: 22 }).map((_, i) => (
            <span
              key={i}
              className="absolute block rounded-full bg-white/70"
              style={{
                left: `${(i * 37) % 100}%`,
                top: "-5%",
                width: 3 + (i % 3) * 2,
                height: 3 + (i % 3) * 2,
                opacity: 0.25 + (i % 4) * 0.12,
                animation: `ll-fall ${14 + (i % 6) * 3}s linear ${-(i * 1.7)}s infinite`,
              }}
            />
          ))}
          <svg className="absolute right-4 top-4 h-16 w-16 text-accent opacity-70 md:right-10 md:top-8 md:h-24 md:w-24" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.3">
            <path d="M32 4v56M4 32h56M12 12l40 40M52 12 12 52" />
            <circle cx="32" cy="32" r="6" />
          </svg>
        </div>
      );
    case "eid":
      return (
        <div data-deco aria-hidden className="deco-layer">
          <svg className="absolute inset-0 h-full w-full text-accent opacity-[0.12]" aria-hidden>
            <defs>
              <pattern id="eid-star" width="64" height="64" patternUnits="userSpaceOnUse">
                <path d="M32 6 39 20 54 18 46 32 54 46 39 44 32 58 25 44 10 46 18 32 10 18 25 20Z" fill="none" stroke="currentColor" strokeWidth="1.2" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#eid-star)" />
          </svg>
          <svg className="absolute right-6 top-6 h-16 w-16 text-accent md:right-12 md:top-10 md:h-24 md:w-24" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M40 8a24 24 0 1 0 16 38A20 20 0 1 1 40 8Z" />
          </svg>
        </div>
      );
    case "easter":
      return (
        <div data-deco aria-hidden className="deco-layer">
          {[
            ["8%", "14%", "#d9cbee", 46],
            ["86%", "18%", "#f5e9b0", 38],
            ["78%", "78%", "#f3c9d5", 54],
            ["14%", "82%", "#cfe8d2", 34],
          ].map(([l, t, c, s], i) => (
            <span key={i} className="absolute block opacity-70" style={{ left: l as string, top: t as string, width: s as number, height: (s as number) * 1.3, background: c as string, borderRadius: "50% 50% 50% 50% / 60% 60% 40% 40%" }} />
          ))}
        </div>
      );
    case "independence":
      return (
        <div data-deco aria-hidden className="deco-layer">
          <svg className="absolute inset-0 h-full w-full text-white opacity-[0.07]" aria-hidden>
            <defs>
              <pattern id="ng-adire" width="48" height="48" patternUnits="userSpaceOnUse">
                <circle cx="24" cy="24" r="10" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="24" cy="24" r="3" fill="currentColor" />
                <path d="M0 0h8M40 48h8M0 48h8M40 0h8" stroke="currentColor" strokeWidth="1.5" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#ng-adire)" />
          </svg>
        </div>
      );
    case "black_friday":
      return (
        <div data-deco aria-hidden className="deco-layer">
          <div className="absolute -right-16 top-8 rotate-45 bg-primary px-20 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-on-primary">Limited time</div>
        </div>
      );
    default:
      return null;
  }
}
