import Link from "next/link";
import { getContent } from "@/lib/data/settings";
import type { ContentKey } from "@/lib/content";

type PolicyKey = Extract<ContentKey, `policy_${string}`>;

const OTHERS: [PolicyKey, string, string][] = [
  ["policy_shipping", "/shipping", "Shipping"],
  ["policy_returns", "/returns", "Returns and refunds"],
  ["policy_privacy", "/privacy", "Privacy"],
  ["policy_terms", "/terms", "Terms"],
];

/** Renders policy text: "## " lines become headings, blank lines split paragraphs. No HTML is ever injected. */
export async function PolicyPage({ contentKey }: { contentKey: PolicyKey }) {
  const c = await getContent(contentKey);
  const blocks = c.body.split(/\n{2,}/).flatMap((block) => {
    const lines = block.split("\n");
    return lines[0].startsWith("## ")
      ? [{ h: lines[0].slice(3).trim() }, ...(lines.length > 1 ? [{ p: lines.slice(1).join("\n") }] : [])]
      : [{ p: block }];
  });
  return (
    <div className="container-x grid gap-10 pb-20 pt-10 sm:pt-14 lg:grid-cols-[1fr_15rem]">
      <article>
        <h1 className="font-heading text-4xl leading-tight sm:text-5xl">{c.title}</h1>
        {c.updated && <p className="mt-3 text-sm text-muted">Last updated {c.updated}</p>}
        <div className="prose-policy mt-8">
          {blocks.map((b, i) =>
            "h" in b ? <h2 key={i}>{b.h}</h2> : <p key={i} className="whitespace-pre-line">{b.p}</p>,
          )}
        </div>
      </article>
      <nav aria-label="Store policies" className="lg:pt-24">
        <h2 className="mb-3 text-sm font-medium text-muted">Store policies</h2>
        <ul className="space-y-1">
          {OTHERS.map(([k, href, label]) => (
            <li key={k}>
              <Link href={href} aria-current={k === contentKey ? "page" : undefined} className={`block rounded-lg py-2 ${k === contentKey ? "font-medium" : "text-muted hover:text-ink"}`}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
