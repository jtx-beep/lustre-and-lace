"use client";

import { useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { ActionResult } from "@/lib/admin/result";

export function SubmitButton({ children, pendingText = "Saving…", className = "ad-btn ad-btn-primary", name, value, pending: pendingProp }: { children: React.ReactNode; pendingText?: string; className?: string; name?: string; value?: string; pending?: boolean }) {
  const status = useFormStatus();
  const pending = pendingProp ?? status.pending;
  return (
    <button className={className} disabled={pending} name={name} value={value}>
      {pending ? pendingText : children}
    </button>
  );
}

/** Success or error line for an action result. Errors move focus so screen readers announce them. */
export function ResultMessage({ state }: { state: ActionResult }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.error) ref.current?.focus();
  }, [state]);
  if (state.error) return <p ref={ref} tabIndex={-1} role="alert" className="text-sm text-ad-bad outline-none">{state.error}</p>;
  if (state.ok && state.message) return <p role="status" className="text-sm text-ad-ok">{state.message}</p>;
  return null;
}

export function ConfirmButton({ children, message, className = "ad-btn ad-btn-danger", formAction }: { children: React.ReactNode; message: string; className?: string; formAction?: (fd: FormData) => void | Promise<void> }) {
  const { pending } = useFormStatus();
  return (
    <button
      className={className}
      disabled={pending}
      formAction={formAction}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {pending ? "Working…" : children}
    </button>
  );
}
