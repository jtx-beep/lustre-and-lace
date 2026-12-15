"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Field, FormAlert } from "@/components/ui/Field";
import {
  signInAction, signUpAction, requestPasswordResetAction, updatePasswordAction, type FormState,
} from "@/lib/auth/actions";

function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={pending} className="btn btn-dark w-full">
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function SignInForm({ next, demoHint }: { next: string; demoHint: string | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signInAction, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error && <FormAlert kind="error">{state.error}</FormAlert>}
      <Field label="Email" name="email" type="email" autoComplete="email" required error={state.fields?.email} inputMode="email" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required error={state.fields?.password} />
      <div className="flex justify-end text-sm">
        <Link href="/forgot-password" className="text-muted underline-offset-4 hover:underline">Forgot your password?</Link>
      </div>
      <Submit pending={pending}>Sign in</Submit>
      {demoHint && <p className="text-center text-xs text-muted">{demoHint}</p>}
    </form>
  );
}

export function RegisterForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signUpAction, {});
  if (state.ok) return <FormAlert kind="success">{state.message}</FormAlert>;
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error && <FormAlert kind="error">{state.error}</FormAlert>}
      <Field label="Full name" name="full_name" autoComplete="name" required error={state.fields?.full_name} />
      <Field label="Email" name="email" type="email" autoComplete="email" required error={state.fields?.email} inputMode="email" />
      <Field label="Phone" name="phone" type="tel" autoComplete="tel" error={state.fields?.phone} inputMode="tel" hint="For delivery updates" />
      <Field label="Password" name="password" type="password" autoComplete="new-password" required error={state.fields?.password} hint="At least 8 characters" />
      <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" required error={state.fields?.confirm} />
      <Submit pending={pending}>Create account</Submit>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordResetAction, {});
  if (state.ok) return <FormAlert kind="success">{state.message}</FormAlert>;
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error && <FormAlert kind="error">{state.error}</FormAlert>}
      <Field label="Email" name="email" type="email" autoComplete="email" required error={state.fields?.email} inputMode="email" />
      <Submit pending={pending}>Send reset link</Submit>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(updatePasswordAction, {});
  if (state.ok)
    return (
      <div className="space-y-4">
        <FormAlert kind="success">{state.message}</FormAlert>
        <Link href="/account" className="btn btn-dark w-full">Go to your account</Link>
      </div>
    );
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error && <FormAlert kind="error">{state.error}</FormAlert>}
      <Field label="New password" name="password" type="password" autoComplete="new-password" required error={state.fields?.password} hint="At least 8 characters" />
      <Field label="Confirm new password" name="confirm" type="password" autoComplete="new-password" required error={state.fields?.confirm} />
      <Submit pending={pending}>Update password</Submit>
    </form>
  );
}
