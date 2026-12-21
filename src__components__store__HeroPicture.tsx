"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/** Bundled pictures already known to be wide, so the first paint is right. Any other picture is measured once it loads. */
const WIDE = ["/images/seasonal/christmas-hair.jpg"];

/**
 * Full-section hero picture. Wide pictures cover the hero edge to edge; tall ones sit on the right and
 * fade into a blurred copy of themselves, so faces aren't cropped away on big screens.
 */
export function HeroPicture({ src }: { src: string }) {
  const img = useRef<HTMLImageElement>(null);
  const [wide, setWide] = useState(WIDE.includes(src));
  const measure = (el: HTMLImageElement | null) => {
    if (el?.naturalWidth && el.naturalHeight) setWide(el.naturalWidth / el.naturalHeight > 1.4);
  };
  useEffect(() => {
    // The picture may have finished loading before this component became interactive.
    if (img.current?.complete) measure(img.current);
  }, [src]);

  return (
    <div aria-hidden className={`absolute inset-0 -z-10 ${wide ? "hero-wide" : ""}`}>
      <Image data-preview-img="hero.image" src={src} alt="" fill sizes="320px" quality={70} className="scale-125 object-cover object-top blur-3xl" />
      <div className="hero-photo">
        <Image
          ref={img}
          onLoad={(e) => measure(e.currentTarget)}
          data-preview-img="hero.image"
          src={src}
          alt=""
          fill
          priority
          sizes={wide ? "(min-width: 768px) 100vw, 200vw" : "(min-width: 768px) 68vw, 100vw"}
          quality={80}
          className="object-cover"
        />
      </div>
      <div className="hero-shade" />
    </div>
  );
}
