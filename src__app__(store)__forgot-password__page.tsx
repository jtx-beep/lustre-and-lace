import Link from "next/link";
import { AuthShell } from "@/components/store/AuthShell";
import { ForgotPasswordForm } from "@/components/store/AuthForms";

export const metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Reset your password" intro="Enter the email you registered with and we’ll send you a reset link." footer={<Link href="/login" className="underline underline-offset-4">Back to sign in</Link>}>
      <ForgotPasswordForm />
    </AuthShell>
  );
}
