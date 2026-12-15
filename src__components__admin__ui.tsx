import Link from "next/link";

export function PageHeader({ title, description, actions, back }: { title: string; description?: string; actions?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 sm:mb-8">
      {back && <Link href={back.href} className="mb-2 inline-block text-sm text-ad-muted hover:text-ad-ink">← {back.label}</Link>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-heading text-[1.75rem] leading-tight sm:text-3xl">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-sm text-ad-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Card({ title, description, children, className = "", actions }: { title?: string; description?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <section className={`ad-card min-w-0 p-4 sm:p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="font-medium">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-ad-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

const TONES = {
  neutral: "bg-[#efebe6] text-ad-muted",
  ok: "bg-[#e4f0e8] text-ad-ok",
  warn: "bg-[#f8ecd6] text-ad-warn",
  bad: "bg-[#f7e2de] text-ad-bad",
  brand: "bg-ad-brand-soft text-ad-brand",
  info: "bg-[#e3ebf5] text-[#2c5282]",
} as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="ad-card p-4 sm:p-5">
      <p className="text-sm text-ad-muted">{label}</p>
      <p className="mt-1.5 text-2xl font-medium tabular-nums sm:text-[1.7rem]">{value}</p>
      {hint && <p className="mt-1 text-xs text-ad-muted">{hint}</p>}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-ad-line px-6 py-12 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-ad-muted">{children}</div>}
    </div>
  );
}

export function Field({ label, htmlFor, hint, error, children, className = "" }: { label: string; htmlFor: string; hint?: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="ad-label">{label}</label>
      {children}
      {error ? <p className="mt-1 text-xs text-ad-bad">{error}</p> : hint ? <p className="mt-1 text-xs text-ad-muted">{hint}</p> : null}
    </div>
  );
}
