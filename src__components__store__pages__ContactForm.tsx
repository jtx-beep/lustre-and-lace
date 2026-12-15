"use client";

import { useState } from "react";
import { whatsappLink } from "../WhatsAppButton";

/**
 * There is no mail service in this build, so the form composes the message and hands it to WhatsApp or the
 * visitor's email app. Nothing is stored or sent by the server.
 */
export function ContactForm({ whatsapp, email }: { whatsapp: string; email: string }) {
  const [error, setError] = useState<string | null>(null);
  const compose = (form: HTMLFormElement) => {
    const fd = new FormData(form);
    const name = String(fd.get("name") ?? "").trim();
    const topic = String(fd.get("topic") ?? "");
    const message = String(fd.get("message") ?? "").trim();
    if (!name || !message) {
      setError("Add your name and a message.");
      return null;
    }
    setError(null);
    return { subject: `${topic} from ${name}`, body: `Hello, I’m ${name}.\n\n${message}${fd.get("order") ? `\n\nOrder: ${fd.get("order")}` : ""}` };
  };
  return (
    <form className="space-y-5" onSubmit={(e) => e.preventDefault()} noValidate>
      <div>
        <label className="label" htmlFor="c-name">Your name</label>
        <input id="c-name" name="name" className="field" autoComplete="name" required />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="c-topic">Topic</label>
          <select id="c-topic" name="topic" className="field">
            <option>Product question</option>
            <option>Order enquiry</option>
            <option>Book a consultation</option>
            <option>Returns</option>
            <option>Something else</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="c-order">Order number <span className="font-normal text-muted">(optional)</span></label>
          <input id="c-order" name="order" className="field" placeholder="LL-10234" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="c-msg">Message</label>
        <textarea id="c-msg" name="message" rows={5} className="field !min-h-32" required />
      </div>
      {error && <p role="alert" className="text-sm text-sale">{error}</p>}
      <div className="flex flex-wrap gap-3">
        {whatsapp && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={(e) => {
              const m = compose(e.currentTarget.form!);
              if (m) window.open(whatsappLink(whatsapp, `${m.subject}\n\n${m.body}`), "_blank", "noopener");
            }}
          >
            Send on WhatsApp
          </button>
        )}
        {email && (
          <button
            type="button"
            className="btn btn-outline"
            onClick={(e) => {
              const m = compose(e.currentTarget.form!);
              if (m) window.location.href = `mailto:${email}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
            }}
          >
            Send by email
          </button>
        )}
      </div>
      <p className="text-xs text-muted">Your message opens in WhatsApp or your email app, ready to send. We don’t store it on this site.</p>
    </form>
  );
}
