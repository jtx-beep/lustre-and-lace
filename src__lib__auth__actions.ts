"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isSupabaseConfigured } from "../env";
import { supabaseForRequest } from "../supabase/server";
import { appOrigin, safeNext } from "../origin";
import { clearDemoSession, demoChangePassword, demoSignIn, demoSignUp, setDemoSession, readDemoSession } from "./demo-auth";

export interface FormState {
  ok?: boolean;
  error?: string;
  message?: string;
  fields?: Record<string, string>;
}

const fieldErrors = (e: z.ZodError) =>
  Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message]));

const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.");
const passwordSchema = z.string().min(8, "Use at least 8 characters.").max(72, "Use 72 characters or fewer.");

export async function signInAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.") }).safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };
  const next = safeNext(form.get("next"));
  if (isSupabaseConfigured()) {
    const supabase = await supabaseForRequest();
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) return { error: error.message === "Email not confirmed" ? "Confirm your email first: we sent you a link when you registered." : "That email and password don’t match an account." };
  } else {
    const id = await demoSignIn(parsed.data.email, parsed.data.password);
    if (!id) return { error: "That email and password don’t match an account." };
    await setDemoSession(id);
  }
  redirect(next);
}

export async function signUpAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({
      full_name: z.string().trim().min(2, "Enter your full name.").max(80),
      email: emailSchema,
      phone: z.string().trim().regex(/^[+0-9 ()-]{7,20}$/, "Enter a valid phone number.").or(z.literal("")),
      password: passwordSchema,
      confirm: z.string(),
    })
    .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords don’t match." })
    .safeParse(Object.fromEntries(["full_name", "email", "phone", "password", "confirm"].map((k) => [k, form.get(k) ?? ""])));
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };
  const { email, password, full_name, phone } = parsed.data;
  const next = safeNext(form.get("next"));

  if (isSupabaseConfigured()) {
    const supabase = await supabaseForRequest();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name, phone }, emailRedirectTo: `${await appOrigin()}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) return { error: error.message };
    if (!data.session) return { ok: true, message: `We’ve sent a confirmation link to ${email}. Open it to activate your account.` };
  } else {
    const res = await demoSignUp(email, password, full_name, phone || null);
    if ("error" in res) return { error: res.error };
    await setDemoSession(res.id);
  }
  redirect(next);
}

export async function signOutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await supabaseForRequest();
    await supabase.auth.signOut();
  } else {
    await clearDemoSession();
  }
  redirect("/");
}

export async function requestPasswordResetAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(form.get("email"));
  if (!parsed.success) return { fields: { email: parsed.error.issues[0].message } };
  if (!isSupabaseConfigured()) {
    return { error: "Password reset emails are sent by Supabase Auth, which isn’t connected in this demo yet. Ask the store admin to reset your account." };
  }
  const supabase = await supabaseForRequest();
  await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${await appOrigin()}/auth/callback?next=/reset-password` });
  // Same answer whether or not the account exists, so emails can’t be probed.
  return { ok: true, message: "If an account exists for that email, a reset link is on its way." };
}

export async function updatePasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({ password: passwordSchema, confirm: z.string() })
    .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords don’t match." })
    .safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };
  if (isSupabaseConfigured()) {
    const supabase = await supabaseForRequest();
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) return { error: "Your reset link has expired. Request a new one." };
  } else {
    const id = await readDemoSession();
    if (!id) return { error: "Sign in first to change your password." };
    await demoChangePassword(id, parsed.data.password);
  }
  return { ok: true, message: "Password updated." };
}
