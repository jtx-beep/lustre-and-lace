import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { getContent, getStoreSettings } from "@/lib/data/settings";
import { ContactForm } from "@/components/store/pages/ContactForm";
import { whatsappLink } from "@/components/store/WhatsAppButton";
import { WhatsAppIcon } from "@/components/store/brand-icons";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const [c, { business }] = await Promise.all([getContent("contact"), getStoreSettings()]);
  return (
    <div className="container-x pb-20 pt-10 sm:pt-14">
      <h1 className="font-heading text-4xl leading-tight sm:text-5xl">{c.title}</h1>
      <p className="mt-4 max-w-xl text-lg text-muted">{c.intro}</p>
      <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:gap-14">
        <aside className="space-y-6 lg:col-span-5">
          {business.whatsapp && (
            <a
              href={whatsappLink(business.whatsapp, `Hello ${business.store_name}, I have a question.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 rounded-[var(--radius-card)] bg-secondary p-5 text-on-secondary transition-opacity hover:opacity-95"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#1f7a4d] text-white"><WhatsAppIcon className="size-6" /></span>
              <span>
                <span className="block font-heading text-xl">Chat on WhatsApp</span>
                <span className="text-sm text-on-secondary/80">The fastest way to reach a stylist</span>
              </span>
            </a>
          )}
          <ul className="space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-5 text-[0.95rem]">
            <li className="flex gap-3"><Phone className="mt-1 size-4 shrink-0 text-accent" aria-hidden /><a href={`tel:${business.phone.replace(/\s/g, "")}`} className="hover:underline">{business.phone}</a></li>
            <li className="flex gap-3"><Mail className="mt-1 size-4 shrink-0 text-accent" aria-hidden /><a href={`mailto:${business.contact_email}`} className="break-all hover:underline">{business.contact_email}</a></li>
            <li className="flex gap-3"><MapPin className="mt-1 size-4 shrink-0 text-accent" aria-hidden /><span>{business.address}</span></li>
            <li className="flex gap-3"><Clock className="mt-1 size-4 shrink-0 text-accent" aria-hidden /><span>{business.service_hours}</span></li>
          </ul>
          {c.studioNote && <p className="text-sm text-muted">{c.studioNote}</p>}
        </aside>
        <section className="lg:col-span-7" aria-labelledby="msg-h">
          <h2 id="msg-h" className="mb-5 font-heading text-2xl">Send a message</h2>
          <ContactForm whatsapp={business.whatsapp} email={business.contact_email} />
        </section>
      </div>
    </div>
  );
}
