"use client";

import { useState } from "react";

export function NewsletterForm({ source = "footer", tone = "light" }: { source?: string; tone?: "light" | "dark" }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  return (
    <form
      className="w-full max-w-md"
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setState("busy");
        try {
          const r = await fetch("/api/newsletter", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: fd.get("email"), source, company: fd.get("company") }) });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(d.error ?? "We couldn’t add you. Try again in a moment.");
          setState("done");
          setMsg(d.message ?? "You’re on the list.");
        } catch (err) {
          setState("error");
          setMsg((err as Error).message);
        }
      }}
    >
      {state === "done" ? (
        <p role="status" className="rounded-2xl border border-current/20 px-4 py-3 text-sm">{msg}</p>
      ) : (
        <>
          <label htmlFor={`nl-${source}`} className="sr-only">Email address</label>
          <div className="flex flex-col gap-2 xs:flex-row">
            <input id={`nl-${source}`} name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={`field flex-1 ${tone === "dark" ? "!border-white/25 !bg-white/10 !text-current placeholder:!text-current/60" : ""}`} />
            {/* Honeypot: real people never see or fill this. */}
            <input name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            <button className="btn btn-primary" disabled={state === "busy"}>{state === "busy" ? "Adding…" : "Subscribe"}</button>
          </div>
          {state === "error" && <p role="alert" className="mt-2 text-sm">{msg}</p>}
        </>
      )}
    </form>
  );
}
