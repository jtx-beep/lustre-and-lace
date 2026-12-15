import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/store/AuthShell";
import { SignInForm } from "@/components/store/AuthForms";
import { getSessionUser } from "@/lib/auth/session";
import { safeNext } from "@/lib/origin";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const user = await getSessionUser();
  if (user) redirect(user.role === "admin" && next === "/account" ? "/admin" : next);
  const demoHint = isSupabaseConfigured()
    ? null
    : process.env.DEMO_ADMIN_PASSWORD
      ? "Demo mode: the admin sign-in uses DEMO_ADMIN_EMAIL and DEMO_ADMIN_PASSWORD from the server’s environment."
      : "Demo mode: customer accounts are stored locally on this server.";
  return (
    <AuthShell
      title="Welcome back"
      intro="Sign in to track orders, save addresses and keep your wishlist across devices."
      footer={<>New here? <Link href={`/register?next=${encodeURIComponent(next)}`} className="text-ink underline underline-offset-4">Create an account</Link></>}
    >
      <SignInForm next={next} demoHint={demoHint} />
    </AuthShell>
  );
}
