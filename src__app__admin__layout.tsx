import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import { signOutAction } from "@/lib/auth/actions";
import { getStoreSettings } from "@/lib/data/settings";
import { dataBackend } from "@/lib/db";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const { business } = await getStoreSettings();
  return (
    <AdminShell userName={user.fullName ?? user.email} storeName={business.store_name} demo={dataBackend() === "demo"} signOut={signOutAction}>
      {children}
    </AdminShell>
  );
}
