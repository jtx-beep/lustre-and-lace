import type { Metadata } from "next";
import Link from "next/link";
import { getContent } from "@/lib/data/settings";

export const metadata: Metadata = { title: "FAQ" };

export default async function FaqPage() {
  const c = await getContent("faq");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: c.items.map((i) => ({ "@type": "Question", name: i.question, acceptedAnswer: { "@type": "Answer", text: i.answer } })),
  };
  return (
    <div className="container-x max-w-3xl pb-20 pt-10 sm:pt-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <h1 className="font-heading text-4xl leading-tight sm:text-5xl">{c.title}</h1>
      <div className="mt-10 divide-y divide-line border-y border-line">
        {c.items.map((item, i) => (
          <details key={i} className="group py-5" open={i === 0}>
            <summary className="flex min-h-8 cursor-pointer list-none items-start justify-between gap-6 font-heading text-xl">
              {item.question}
              <span aria-hidden className="mt-0.5 shrink-0 font-body text-2xl leading-none transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 max-w-2xl whitespace-pre-line text-muted">{item.answer}</p>
          </details>
        ))}
      </div>
      <p className="mt-10 text-muted">
        Still have a question? <Link href="/contact" className="text-ink underline underline-offset-4">Contact us</Link> and a stylist will reply.
      </p>
    </div>
  );
}
