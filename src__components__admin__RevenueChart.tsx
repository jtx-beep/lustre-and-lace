import { formatNaira } from "@/lib/pricing";

/** 30-day revenue bars. Single series, so one colour; exact values are in each bar's tooltip and the table below. */
export function RevenueChart({ days }: { days: { date: string; label: string; revenue: number; orders: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.revenue));
  const nice = (() => {
    const p = Math.pow(10, Math.floor(Math.log10(max)));
    const steps = [1, 2, 2.5, 5, 10].map((s) => s * p);
    return steps.find((s) => s * 4 >= max) ?? max;
  })();
  const top = nice * 4;
  const W = 720, H = 220, L = 56, B = 26, T = 8;
  const bw = (W - L) / days.length;
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const short = (v: number) => (v >= 1e6 ? `₦${(v / 1e6).toFixed(v % 1e6 ? 1 : 0)}m` : v >= 1e3 ? `₦${Math.round(v / 1e3)}k` : `₦${v}`);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Daily revenue for the last 30 days, peaking at ${formatNaira(max)}`}>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line x1={L} x2={W} y1={y(nice * i)} y2={y(nice * i)} stroke="#e6e0d9" strokeDasharray={i ? "3 4" : undefined} />
            <text x={L - 8} y={y(nice * i) + 4} textAnchor="end" fontSize="11" fill="#6f655d">{short(nice * i)}</text>
          </g>
        ))}
        {days.map((d, i) => {
          const h = (H - T - B) * (d.revenue / top);
          return (
            <g key={d.date}>
              <rect x={L + i * bw + bw * 0.18} y={y(d.revenue)} width={bw * 0.64} height={Math.max(0, h)} rx="2" fill={d.revenue ? "#8a6a3b" : "transparent"}>
                <title>{`${d.label}: ${formatNaira(d.revenue)} from ${d.orders} order${d.orders === 1 ? "" : "s"}`}</title>
              </rect>
              {i % 5 === 4 && <text x={L + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#6f655d">{d.label}</text>}
            </g>
          );
        })}
      </svg>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-ad-muted">Show as table</summary>
        <table className="mt-2 w-full text-left text-xs">
          <thead><tr className="text-ad-muted"><th className="py-1 font-normal">Day</th><th className="font-normal">Orders</th><th className="text-right font-normal">Revenue</th></tr></thead>
          <tbody>
            {days.filter((d) => d.orders).map((d) => (
              <tr key={d.date} className="border-t border-ad-line"><td className="py-1">{d.label}</td><td>{d.orders}</td><td className="text-right tabular-nums">{formatNaira(d.revenue)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
