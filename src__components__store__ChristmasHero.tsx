/** Christmas hero details: snow and tiny ornaments falling over the picture. */

const ORNAMENTS = ["red", "star", "gold", "candy", "green", "red", "gold", "star", "green", "candy"] as const;

function Ornament({ kind }: { kind: (typeof ORNAMENTS)[number] }) {
  if (kind === "star") return <path d="M12 3l2.6 6 6.4.6-4.8 4.3 1.4 6.4L12 17l-5.6 3.3 1.4-6.4L3 9.6 9.4 9z" fill="#e8c063" />;
  if (kind === "candy")
    return (
      <>
        <path d="M9 21V8a4 4 0 0 1 8 0v2" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M9 21V8a4 4 0 0 1 8 0v2" fill="none" stroke="#c8242f" strokeWidth="3.4" strokeDasharray="2.6 3" />
      </>
    );
  const color = { red: "#c8242f", gold: "#d8a93f", green: "#2c8a58" }[kind];
  return (
    <>
      <path d="M12 5V2.5" stroke="#e8c063" strokeWidth="1.2" />
      <rect x="10" y="4" width="4" height="3" rx="0.8" fill="#e8c063" />
      <circle cx="12" cy="14" r="7.5" fill={color} />
      <path d="M4.8 13c4.6 2.4 9.8 2.4 14.4 0" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.1" />
      <ellipse cx="9.3" cy="10.6" rx="1.9" ry="1.3" fill="#fff" opacity="0.6" transform="rotate(-35 9.3 10.6)" />
    </>
  );
}

export function ChristmasHero() {
  return (
    <div data-deco aria-hidden className="deco-layer">
      {Array.from({ length: 44 }, (_, i) => {
        const size = 3 + (i % 4) * 1.5;
        const left = (i * 37 + 5) % 100;
        // Fainter on the copy side, so the words stay easy to read.
        const opacity = (0.45 + (i % 4) * 0.15) * (left < 45 ? 0.6 : 1);
        return (
          <span
            key={i}
            className="fall"
            style={{ left: `${left}%`, animationDuration: `${11 + (i % 7) * 2}s`, animationDelay: `${-((i * 3.7) % 23)}s`, ["--rest" as string]: `${(i * 23) % 95}%` }}
          >
            <span className="rounded-full bg-white" style={{ width: size, height: size, opacity, animationDelay: `${-(i % 6)}s` }} />
          </span>
        );
      })}
      {ORNAMENTS.map((kind, i) => (
        <span
          key={i}
          className="fall"
          style={{ left: `${(i * 31 + 6) % 97}%`, animationDuration: `${17 + (i % 5) * 3}s`, animationDelay: `${-((i * 5.3) % 27)}s`, ["--rest" as string]: `${(i * 29 + 12) % 90}%` }}
        >
          <svg viewBox="0 0 24 24" width={16 + (i % 3) * 4} height={16 + (i % 3) * 4} style={{ animationDelay: `${-(i % 6)}s` }}>
            <Ornament kind={kind} />
          </svg>
        </span>
      ))}
    </div>
  );
}
