import { getStoreSettings } from "@/lib/data/settings";
import { dataBackend } from "@/lib/db";
import { paystackStatus } from "@/lib/env";
import { Badge, Card, PageHeader } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/SettingsForm";

export const metadata = { title: "Store settings" };

export default async function AdminSettings() {
  const { business, branding } = await getStoreSettings();
  const ps = paystackStatus();
  return (
    <>
      <PageHeader title="Store settings" description="Your business details and brand, used across the storefront, receipts and WhatsApp links." />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
        <SettingsForm business={business} branding={branding} />
        <Card title="Connections" description="These come from environment variables on the server, so they can’t be edited here.">
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3"><dt>Database</dt><dd>{dataBackend() === "supabase" ? <Badge tone="ok">Supabase</Badge> : <Badge tone="warn">Local demo file</Badge>}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt>Payments</dt><dd>{ps === "test" ? <Badge tone="ok">Paystack test mode</Badge> : ps === "live" ? <Badge tone="ok">Paystack live</Badge> : ps === "live-blocked" ? <Badge tone="bad">Live key blocked</Badge> : <Badge tone="warn">Not connected</Badge>}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-ad-muted">See the README for setting up Supabase and Paystack on Vercel.</p>
        </Card>
      </div>
    </>
  );
}
