import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getContent } from "@/lib/data/settings";

export const metadata: Metadata = { title: "About us" };

export default async function AboutPage() {
  const c = await getContent("about");
  return (
    <div className="pb-20">
      <section className="container-x grid items-center gap-10 pt-10 sm:pt-14 md:grid-cols-12">
        <div className="md:col-span-6">
          <h1 className="font-heading text-4xl leading-tight sm:text-6xl">{c.title}</h1>
          <p className="mt-5 max-w-lg text-lg text-muted">{c.intro}</p>
        </div>
        <div className="arch relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden bg-surface-alt md:col-span-5 md:col-start-8 md:max-w-none">
          <Image src={c.imageUrl} alt="" fill priority sizes="(min-width: 768px) 40vw, 90vw" quality={80} className="object-cover" />
        </div>
      </section>
      <section className="container-x mt-16 max-w-3xl space-y-5 text-[1.05rem] sm:mt-24">
        {c.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      </section>
      {c.values.length > 0 && (
        <section className="mt-16 bg-secondary py-14 text-on-secondary sm:mt-24 sm:py-20">
          <div className="container-x grid gap-10 md:grid-cols-3">
            {c.values.map((v) => (
              <div key={v.title} className="border-t border-on-secondary/25 pt-6">
                <h2 className="font-heading text-2xl">{v.title}</h2>
                <p className="mt-2 text-on-secondary/85">{v.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="container-x mt-16 flex flex-wrap items-center justify-between gap-5 sm:mt-24">
        <p className="max-w-lg font-heading text-2xl sm:text-3xl">Not sure which unit is right for you?</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/contact" className="btn btn-dark">Talk to a stylist</Link>
          <Link href="/shop" className="btn btn-outline">Browse the shop</Link>
        </div>
      </section>
    </div>
  );
}
