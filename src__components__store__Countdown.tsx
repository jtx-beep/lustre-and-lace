"use client";

import { useEffect, useState } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/**
 * Counts down to the campaign's configured end. `serverNow` keeps the first client render identical to the
 * server's; after that the browser clock takes over. At zero it says the offer has ended (never resets).
 */
export function Countdown({ endsAt, serverNow, tone = "light" }: { endsAt: string; serverNow: string; tone?: "light" | "dark" }) {
  const end = Date.parse(endsAt);
  const [now, setNow] = useState(() => Date.parse(serverNow));
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = end - now;
  if (left <= 0) return <p className="text-sm">This offer has ended.</p>;
  const { d, h, m, s } = parts(left);
  const cells: [number, string][] = [[d, "days"], [h, "hrs"], [m, "min"], [s, "sec"]];
  const endLabel = new Date(end).toLocaleString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
  return (
    <div>
      <p className="sr-only">Offer ends {endLabel} Lagos time.</p>
      <div className="flex gap-2" aria-hidden>
        {cells.map(([v, l]) => (
          <div key={l} className={`min-w-[3.6rem] rounded-xl px-2 py-2 text-center ${tone === "dark" ? "bg-white/10" : "bg-surface"}`}>
            <span className="block font-heading text-2xl tabular-nums leading-none">{String(v).padStart(2, "0")}</span>
            <span className="mt-1 block text-[0.7rem] opacity-75">{l}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs opacity-75">Ends {endLabel} (Lagos time)</p>
    </div>
  );
}
