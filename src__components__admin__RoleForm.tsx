"use client";

import { setRoleAction } from "@/lib/admin/customer-actions";
import { useActionForm } from "./useActionForm";
import { ResultMessage } from "./FormBits";

export function RoleForm({ id, role, name, self }: { id: string; role: "admin" | "customer"; name: string; self: boolean }) {
  const { state, pending, onSubmit } = useActionForm(setRoleAction);
  const next = role === "admin" ? "customer" : "admin";
  if (self) return <p className="text-sm text-ad-muted">This is your account. Another admin can change your access.</p>;
  return (
    <form
      onSubmit={(e) => {
        const msg = next === "admin"
          ? `Give ${name} full admin access? They will be able to see every order and customer, change prices and settings.`
          : `Remove admin access from ${name}? They keep their customer account.`;
        if (!window.confirm(msg)) return e.preventDefault();
        onSubmit(e);
      }}
      className="space-y-2"
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="role" value={next} />
      <button className={next === "admin" ? "ad-btn ad-btn-outline" : "ad-btn ad-btn-danger"} disabled={pending}>
        {pending ? "Saving…" : next === "admin" ? "Make admin" : "Remove admin access"}
      </button>
      <ResultMessage state={state} />
    </form>
  );
}
