import Link from "next/link";
import { dashboardMetrics } from "@/lib/admin/metrics";
import { getStorefrontTheme, listSchedules } from "@/lib/data/theme";
import { upcomingSchedules } from "@/lib/themes/resolve";
import { THEME_NAMES } from "@/lib/themes/definitions";
import { formatNaira } from "@/lib/pricing";
import { isPaystackConfigured, paystackStatus } from "@/lib/env";
import { dataBackend } from "@/lib/db";
import { Badge, Card, Empty, PageHeader, Stat } from "@/components/admin/ui";
import { RevenueChart } from "@/components/admin/RevenueChart";
import { FulfilmentBadge, PaymentBadge } from "@/components/admin/status";

export const metadata = { title: { absolute: "Overview | Admin" } };

export default async function AdminOverview() {
  const now = new Date();
  const [m, theme, schedules] = await Promise.all([dashboardMetrics(now), getStorefrontTheme(), listSchedules()]);
  const next = upcomingSchedules(schedules, now).find((s) => Date.parse(s.starts_at) > now.getTime());
  const change = m.revenueChange;
  const ps = paystackStatus();

  return (
    <>
      <PageHeader title="Overview" description="The last 30 days at a glance. Sample orders from the demo seed are included." />

      {(dataBackend() === "demo" || !isPaystackConfigured()) && (
        <div className="mb-6 rounded-xl border border-[#ecd9b5] bg-[#fbf3e3] p-4 text-sm text-[#5e4614]">
          <p className="font-medium">Setup still needed</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {dataBackend() === "demo" && <li>Supabase isn’t connected: the store runs on a local demo data file. See README, “Supabase setup”.</li>}
            {ps === "missing" && <li>Paystack keys aren’t set: checkout places demo orders without payment. See README, “Paystack setup”.</li>}
            {ps === "live-blocked" && <li>A live Paystack key is set but live payments are blocked. Use a test key (sk_test_…) for this demo.</li>}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Revenue (30 days)" value={formatNaira(Math.round(m.revenue))} hint={change == null ? "Paid orders only" : `${change >= 0 ? "Up" : "Down"} ${Math.abs(Math.round(change * 100))}% on the 30 days before`} />
        <Stat label="Paid orders" value={String(m.paidOrders)} hint={`Average ${formatNaira(Math.round(m.aov))}`} />
        <Stat label="To fulfil" value={String(m.toFulfil)} hint="Paid, not yet shipped" />
        <Stat label="Low stock" value={String(m.lowStockCount)} hint="At or below threshold" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Revenue" description="Paid orders per day, last 30 days (Lagos time)" className="lg:col-span-2">
          <RevenueChart days={m.days} />
        </Card>
        <Card title="Storefront theme">
          <p className="text-2xl font-medium">{THEME_NAMES[theme.key]}</p>
          <p className="mt-1 text-sm text-ad-muted">
            {theme.source === "manual" ? "Manual override is on." : theme.source === "schedule" ? `Scheduled: ${theme.schedule?.name}` : "Default theme (no schedule is live)."}
          </p>
          {theme.campaign.live && theme.campaign.endsAt && (
            <p className="mt-3 text-sm">Campaign ends {new Date(theme.campaign.endsAt).toLocaleString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" })}</p>
          )}
          {next && (
            <p className="mt-3 text-sm text-ad-muted">
              Next: {next.name} ({THEME_NAMES[next.theme_key]}) from {new Date(next.starts_at).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium" })}
            </p>
          )}
          <Link href="/admin/themes" className="ad-btn ad-btn-outline mt-4">Manage themes</Link>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Recent orders" className="lg:col-span-2" actions={<Link href="/admin/orders" className="text-sm text-ad-brand hover:underline">All orders</Link>}>
          {m.recent.length === 0 ? (
            <Empty title="No orders yet" />
          ) : (
            <ul className="divide-y divide-ad-line">
              {m.recent.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 hover:bg-ad-bg/60 sm:flex-nowrap">
                    <span className="w-20 font-medium">{o.order_number}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-ad-muted">{o.full_name}</span>
                    <PaymentBadge s={o.payment_status} />
                    <FulfilmentBadge s={o.fulfilment_status} />
                    <span className="w-28 text-right text-sm tabular-nums">{formatNaira(o.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <div className="space-y-4">
          <Card title="Best sellers (30 days)">
            {m.top.length === 0 ? <p className="text-sm text-ad-muted">No paid orders in this period.</p> : (
              <ol className="space-y-2 text-sm">
                {m.top.map((t) => (
                  <li key={t.name} className="flex justify-between gap-3"><span className="truncate">{t.name}</span><span className="shrink-0 tabular-nums text-ad-muted">{t.units} sold</span></li>
                ))}
              </ol>
            )}
          </Card>
          <Card title="Low stock" actions={<Link href="/admin/products?stock=low" className="text-sm text-ad-brand hover:underline">View</Link>}>
            {m.lowStock.length === 0 ? <p className="text-sm text-ad-muted">Everything is well stocked.</p> : (
              <ul className="space-y-2 text-sm">
                {m.lowStock.map((l) => (
                  <li key={l.productId + l.variant} className="flex justify-between gap-3">
                    <Link href={`/admin/products/${l.productId}`} className="truncate hover:underline">{l.name}{l.variant ? `, ${l.variant}` : ""}</Link>
                    <Badge tone={l.stock === 0 ? "bad" : "warn"}>{l.stock === 0 ? "Out" : `${l.stock} left`}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
