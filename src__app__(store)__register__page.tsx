import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/store/AuthShell";
import { RegisterForm } from "@/components/store/AuthForms";
import { getSessionUser } from "@/lib/auth/session";
import { safeNext } from "@/lib/origin";

export const metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getSessionUser()) redirect(next);
  return (
    <AuthShell
      title="Create your account"
      intro="Faster checkout, order tracking and a wishlist that follows you."
      footer={<>Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`} className="text-ink underline underline-offset-4">Sign in</Link></>}
    >
      <RegisterForm next={next} />
    </AuthShell>
  );
}
