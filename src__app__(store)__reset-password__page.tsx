import { AuthShell } from "@/components/store/AuthShell";
import { ResetPasswordForm } from "@/components/store/AuthForms";

export const metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Choose a new password" intro="Pick a password you don’t use anywhere else.">
      <ResetPasswordForm />
    </AuthShell>
  );
}
