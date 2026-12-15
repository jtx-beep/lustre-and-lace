import Link from "next/link";

export function SectionHeader({ title, intro, href, linkLabel, align = "split" }: { title: string; intro?: string; href?: string; linkLabel?: string; align?: "split" | "center" }) {
  if (align === "center") {
    return (
      <div className="mx-auto mb-8 max-w-xl text-center sm:mb-10">
        <h2 className="font-heading text-3xl leading-tight sm:text-4xl">{title}</h2>
        {intro && <p className="mt-3 text-muted">{intro}</p>}
      </div>
    );
  }
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mb-9">
      <div className="max-w-xl">
        <h2 className="font-heading text-3xl leading-tight sm:text-4xl">{title}</h2>
        {intro && <p className="mt-2 text-muted">{intro}</p>}
      </div>
      {href && (
        <Link href={href} className="text-sm font-medium underline decoration-primary decoration-2 underline-offset-[6px] hover:decoration-ink">
          {linkLabel ?? "View all"}
        </Link>
      )}
    </div>
  );
}
