import Link from "next/link";
import { Mail, MapPin, Phone, Clock } from "lucide-react";
import { Logo } from "./Logo";
import { FacebookIcon, InstagramIcon, TikTokIcon, XIcon, YouTubeIcon } from "./brand-icons";
import type { BusinessInfo } from "@/lib/types";

export function SiteFooter({ business, logoUrl, categories, blurb, note, demoMode }: {
  business: BusinessInfo;
  logoUrl: string | null;
  categories: { name: string; slug: string }[];
  blurb: string;
  note: string;
  demoMode: boolean;
}) {
  const social = [
    { href: business.social.instagram, label: "Instagram", Icon: InstagramIcon },
    { href: business.social.tiktok, label: "TikTok", Icon: TikTokIcon },
    { href: business.social.facebook, label: "Facebook", Icon: FacebookIcon },
    { href: business.social.x, label: "X", Icon: XIcon },
    { href: business.social.youtube, label: "YouTube", Icon: YouTubeIcon },
  ].filter((s) => s.href);
  return (
    <footer className="mt-auto bg-secondary text-on-secondary">
      <div className="container-x grid gap-10 py-14 md:grid-cols-12 md:py-16">
        <div className="md:col-span-4">
          <Logo name={business.store_name} logoUrl={logoUrl} />
          <p className="mt-4 max-w-sm text-sm leading-relaxed opacity-80">{blurb}</p>
          {social.length > 0 && (
            <ul className="mt-6 flex gap-1">
              {social.map(({ href, label, Icon }) => (
                <li key={label}>
                  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="grid size-11 place-items-center rounded-full opacity-85 hover:bg-white/10 hover:opacity-100">
                    <Icon className="size-5" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <nav className="md:col-span-3" aria-label="Shop">
          <h2 className="font-heading text-lg">Shop</h2>
          <ul className="mt-4 space-y-2.5 text-sm opacity-85">
            {categories.slice(0, 7).map((c) => (
              <li key={c.slug}><Link href={`/shop/${c.slug}`} className="hover:underline underline-offset-4">{c.name}</Link></li>
            ))}
          </ul>
        </nav>
        <nav className="md:col-span-2" aria-label="Help">
          <h2 className="font-heading text-lg">Help</h2>
          <ul className="mt-4 space-y-2.5 text-sm opacity-85">
            {[["/track-order", "Track an order"], ["/faq", "FAQ"], ["/shipping", "Shipping"], ["/returns", "Returns & refunds"], ["/privacy", "Privacy policy"], ["/terms", "Terms & conditions"], ["/about", "About us"]].map(([href, label]) => (
              <li key={href}><Link href={href} className="hover:underline underline-offset-4">{label}</Link></li>
            ))}
          </ul>
        </nav>
        <div className="md:col-span-3">
          <h2 className="font-heading text-lg">Visit or call</h2>
          <ul className="mt-4 space-y-3 text-sm opacity-85">
            <li className="flex gap-2.5"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />{business.address}</li>
            <li className="flex gap-2.5"><Phone className="mt-0.5 size-4 shrink-0" aria-hidden /><a href={`tel:${business.phone.replace(/\s/g, "")}`}>{business.phone}</a></li>
            <li className="flex gap-2.5"><Mail className="mt-0.5 size-4 shrink-0" aria-hidden /><a href={`mailto:${business.contact_email}`} className="break-all">{business.contact_email}</a></li>
            <li className="flex gap-2.5"><Clock className="mt-0.5 size-4 shrink-0" aria-hidden />{business.service_hours}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/15">
        <div className="container-x flex flex-col gap-2 py-5 text-xs opacity-75 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} {business.store_name}. All rights reserved.</p>
          <p>{note}{demoMode ? " Running in local demo mode (Supabase not connected)." : ""}</p>
        </div>
      </div>
    </footer>
  );
}
