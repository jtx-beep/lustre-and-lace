/* eslint-disable @next/next/no-img-element */
export function LogoMark({ className }: { className?: string }) {
  // An arch (the salon mirror) with a single flowing strand.
  return (
    <svg viewBox="0 0 40 48" className={className} fill="none" aria-hidden>
      <path d="M6 46V20a14 14 0 0 1 28 0v26" stroke="currentColor" strokeWidth="2.2" />
      <path d="M17 11c-5 8 7 12 2.5 20.5S23 42 25 46" stroke="var(--c-accent, #B8925A)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ name, logoUrl, className = "" }: { name: string; logoUrl: string | null; className?: string }) {
  if (logoUrl) return <img src={logoUrl} alt={name} className={`h-9 w-auto max-w-[180px] object-contain ${className}`} />;
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark className="h-8 w-7 shrink-0" />
      <span className="font-heading text-[1.35rem] leading-none tracking-tight">{name}</span>
    </span>
  );
}
