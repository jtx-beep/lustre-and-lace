"use client";

import Image from "next/image";
import { useRef, useState } from "react";

export function ProductGallery({ images, name }: { images: { url: string; alt: string | null }[]; name: string }) {
  const [active, setActive] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  if (!images.length) return <div className="grid aspect-[4/5] place-items-center rounded-[var(--radius-media)] bg-surface-alt text-muted">No photo yet</div>;

  const go = (i: number) => {
    setActive(i);
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  return (
    <div className="md:sticky md:top-24">
      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / el.clientWidth);
          if (i !== active) setActive(i);
        }}
        className="-mx-5 flex snap-x snap-mandatory overflow-x-auto no-scrollbar sm:mx-0 sm:rounded-[var(--radius-media)]"
        aria-label={`${name} photos`}
      >
        {images.map((img, i) => (
          <div key={img.url + i} className="relative aspect-[4/5] w-full shrink-0 snap-center bg-surface-alt">
            <Image
              src={img.url}
              alt={img.alt ?? `${name}, photo ${i + 1}`}
              fill
              priority={i === 0}
              sizes="(min-width: 768px) 50vw, 100vw"
              quality={80}
              className="object-cover"
            />
          </div>
        ))}
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex gap-2" role="tablist" aria-label="Choose photo">
          {images.map((img, i) => (
            <button
              key={img.url + i}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`Show photo ${i + 1}`}
              onClick={() => go(i)}
              className={`relative aspect-square w-16 overflow-hidden rounded-xl bg-surface-alt ring-offset-2 ring-offset-bg transition ${i === active ? "ring-2 ring-ink" : "opacity-70 hover:opacity-100"}`}
            >
              <Image src={img.url} alt="" fill sizes="64px" quality={70} className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
